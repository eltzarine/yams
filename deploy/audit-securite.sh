#!/usr/bin/env bash
# Audit de sécurité du VPS du club, lancé depuis GitHub Actions après la mise en ligne de test (vps-test.yml).
#   bash deploy/audit-securite.sh <domaine> <ip>     ex. bash deploy/audit-securite.sh test.yamsclub.fr 51.178.30.6
# Attaque depuis l'extérieur (ports, TLS, en-têtes, fichiers cachés, accès à la base sans compte, CORS, WebSocket, taille des envois),
# puis contrôle de l'intérieur par SSH (hôtes « vps » et « vpsroot » de ~/.ssh/config) : pare-feu, SSH, fail2ban, mises à jour,
# conteneurs, signes d'infection. Écrit un résumé ✓ / ✗ (aussi dans le résumé du workflow) ; code 1 si un contrôle échoue.
set -u   # sans pipefail : « curl | grep -q » serait compté comme un échec quand grep s'arrête au premier résultat
D="$1"; IP="$2"; S="https://$D"; A="https://api.$D"; ST="https://stats.$D"
ok=0; ko=0; RES=""
pass() { ok=$((ok+1)); RES+="| ✓ | $1 |"$'\n'; echo "✓ $1"; }
fail() { ko=$((ko+1)); RES+="| ✗ | $1 |"$'\n'; echo "✗ $1"; }
check() { local nom="$1"; shift; if "$@" >/dev/null 2>&1; then pass "$nom"; else fail "$nom"; fi; }
code() { curl -s -o /dev/null -w '%{http_code}' --max-time 15 "$@"; }
hdr() { curl -sI --max-time 15 "$1" | tr -d '\r'; }

echo "== Ports ouverts (toutes les adresses TCP, depuis Internet)"
ports=$(sudo nmap -Pn -sS -p- --min-rate 3000 -T4 "$IP" -oG - 2>/dev/null | grep -o '[0-9]*/open' | cut -d/ -f1 | sort -n | tr '\n' ' ')
echo "ouverts : $ports"
[ "$ports" = "22 80 443 " ] && pass "seuls 22 (SSH), 80 et 443 sont ouverts" || fail "ports ouverts inattendus : $ports"

echo "== TLS"
tls=$(nmap -Pn -p443 --script ssl-enum-ciphers "$D" 2>/dev/null)
echo "$tls" | grep -E "TLSv1\.[0-3]:|least strength" || true
if echo "$tls" | grep -qE "TLSv1\.0:|TLSv1\.1:|SSLv"; then fail "vieux protocoles TLS 1.0/1.1 acceptés"; else pass "TLS 1.2 et 1.3 seulement"; fi
echo "$tls" | grep -q "least strength: A" && pass "chiffrements notés A" || fail "chiffrements faibles (note < A)"
check "http:// renvoie vers https://" bash -c "curl -sI --max-time 15 http://$D/ | grep -qi '^location: https://'"
check "certificat valide (www, api, stats)" bash -c "for h in $D www.$D api.$D stats.$D; do curl -s -o /dev/null --max-time 15 https://\$h/ || exit 1; done"
check "l'adresse IP seule ne sert pas le site" bash -c "! curl -sk --max-time 10 https://$IP/ | grep -q 'Yam'"

echo "== En-têtes et indexation"
H=$(hdr "$S/")
for h in "strict-transport-security" "x-content-type-options: nosniff" "x-frame-options: sameorigin" "permissions-policy" "content-security-policy: frame-ancestors"; do
  echo "$H" | grep -qi "^$h" && pass "site : en-tête $h" || fail "site : en-tête $h manquant"
done
echo "$H" | grep -qi "^server:" && fail "site : en-tête Server affiché" || pass "site : version du serveur cachée"
if [ "$D" != yamsclub.fr ]; then
  echo "$H" | grep -qi "^x-robots-tag: noindex, nofollow" && pass "site de test : X-Robots-Tag noindex, nofollow" || fail "site de test : X-Robots-Tag manquant"
  curl -s --max-time 15 "$S/robots.txt" | grep -q "^Disallow: /$" && pass "site de test : robots.txt interdit tout" || fail "site de test : robots.txt autorise les robots"
  curl -s --max-time 15 "$S/" | grep -q '<meta name="robots" content="noindex, nofollow">' && pass "site de test : balise meta noindex" || fail "site de test : balise meta noindex absente"
fi
hdr "$A/sante" | grep -qi "^x-robots-tag: noindex" && pass "api : noindex" || fail "api : noindex manquant"
[ "$(code "$ST/")" = 403 ] && pass "Matomo fermé (403) tant qu'il n'est pas installé" || echo "  (Matomo ouvert : STATS_OUVERT=oui)"
hdr "$ST/" | grep -qi "^x-robots-tag: noindex" && pass "stats : noindex" || fail "stats : noindex manquant"

echo "== Fichiers qui ne doivent jamais sortir"
for p in /.env /deploy/.env /.git/config /Dockerfile /serveur/package.json /auth/src/index.js /tests/ /donnees/yams.db \
         "/..%2f..%2fetc/passwd" "/%2e%2e/%2e%2e/etc/passwd" "/dice/" "/story/"; do
  c=$(code --path-as-is "$S$p"); [ "$c" = 200 ] && fail "site : $p accessible (200)" || pass "site : $p refusé ($c)"
done
for p in "/..%2f..%2fetc/passwd" "/donnees/yams.db" "/.env"; do
  c=$(code --path-as-is "$A$p"); [ "$c" = 200 ] && fail "api : $p accessible" || pass "api : $p refusé ($c)"
done

echo "== Serveur du club sans compte (attaques sur la base et les comptes)"
c=$(code -X POST "$A/oauth2/token" -d x=1); [ "$c" = 403 ] && pass "api : jeton de service refusé depuis Internet" || fail "api : /oauth2/token répond $c"
c=$(code -X POST "$A/test/login" -H 'content-type: application/json' -d '{}'); [ "$c" = 404 ] || [ "$c" = 403 ] && pass "api : mode test désactivé" || fail "api : /test/login répond $c"
r=$(curl -s --max-time 15 -X POST "$A/db" -H 'content-type: application/json' -H 'authorization: Bearer owner' \
  -d '{"op":"commit","writes":[{"op":"set","path":"classement_enligne/pirate","data":{"pseudo":"pirate","victoires":999}}]}')
echo "$r" | grep -qi '"ok":true' && fail "api : « Bearer owner » écrit dans la base" || pass "api : faux jeton administrateur refusé"
r=$(curl -s --max-time 15 -X POST "$A/db" -H 'content-type: application/json' \
  -d '{"op":"commit","writes":[{"op":"set","path":"joueurs/pirate","data":{"pseudo":"pirate"}}]}')
echo "$r" | grep -qi '"ok":true' && fail "api : écriture sans compte acceptée" || pass "api : écriture sans compte refusée"
c=$(code -X PATCH "$A/v1/projects/yams-gaillon/databases/(default)/documents/joueurs/pirate" -H 'content-type: application/json' -d '{"fields":{"pseudo":{"stringValue":"x"}}}')
[ "$c" = 200 ] && fail "api REST : écriture sans compte acceptée" || pass "api REST : écriture sans compte refusée ($c)"
r=$(curl -s --max-time 15 -X POST "$A/db" -H 'content-type: application/json' -d "{\"op\":\"query\",\"coll\":\"joueurs' OR 1=1 --\",\"limit\":5}")
echo "$r" | grep -q '"pseudo"' && fail "api : injection SQL dans le nom de collection" || pass "api : injection SQL sans effet"
c=$(head -c 2000000 /dev/zero | tr '\0' a | curl -s -o /dev/null -w '%{http_code}' --max-time 20 -X POST "$A/db" -H 'content-type: application/json' --data-binary @-)
[ "$c" = 413 ] && pass "api : envoi de 2 Mo refusé (413)" || fail "api : envoi de 2 Mo → $c"
curl -sI --max-time 15 -X OPTIONS "$A/db" -H 'origin: https://pirate.example' -H 'access-control-request-method: POST' | grep -qi '^access-control-allow-origin' \
  && fail "api : CORS ouvert à un autre site" || pass "api : CORS fermé aux autres sites"
curl -sI --max-time 15 -X OPTIONS "$A/db" -H "origin: $S" -H 'access-control-request-method: POST' | grep -qi "^access-control-allow-origin: $S" \
  && pass "api : CORS ouvert au site du club" || fail "api : CORS fermé au site du club"
ws=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 --http1.1 "$A/ws/db" -H 'connection: Upgrade' -H 'upgrade: websocket' \
  -H 'sec-websocket-version: 13' -H 'sec-websocket-key: dGhlIHNhbXBsZSBub25jZQ==' -H 'origin: https://pirate.example')
[ "$ws" = 101 ] && fail "api : WebSocket ouvert à un autre site" || pass "api : WebSocket refusé à un autre site ($ws)"
n429=0; for i in $(seq 1 40); do [ "$(code -X POST "$A/auth/anon" -H 'content-type: application/json' -d '{}')" = 429 ] && n429=$((n429+1)); done
[ "$n429" -gt 0 ] && pass "api : comptes invités limités ($n429 refus sur 40 demandes rapides)" || fail "api : 40 comptes invités créés sans limite"

echo "== Intérieur du VPS"
R=$(ssh -o ConnectTimeout=15 vpsroot 'sudo bash -s' <<'IN'
echo "UFW"; ufw status verbose | sed -n '1,4p'; ufw status | grep -E "ALLOW|LIMIT" | awk '{print $1}' | sort -u | tr '\n' ' '; echo
echo "SSHD"; sshd -T 2>/dev/null | grep -E '^(passwordauthentication|permitrootlogin|kbdinteractiveauthentication|maxauthtries) '
echo "F2B"; fail2ban-client status sshd 2>/dev/null | grep -E "Currently banned|Total failed" | tr -s ' \t' ' '
echo "MAJ"; apt-get -s upgrade 2>/dev/null | grep -c '^Inst.*security'; systemctl is-enabled unattended-upgrades; [ -f /var/run/reboot-required ] && echo reboot || echo noreboot
echo "ECOUTE"; ss -Hltnu | awk '{print $1, $5}' | grep -vE '127\.0\.0\.(1|53)|\[::1\]|127\.0\.0\.54|:68$' | sort -u
echo "SUID"; find / -xdev -perm -4000 -type f 2>/dev/null | grep -vE '^/(usr/(bin|lib|libexec|sbin)|snap|var/lib/(containerd|docker))/' | head
echo "TMPEXE"; find /tmp /var/tmp /dev/shm -type f -perm -u+x 2>/dev/null | grep -v installer.sh | head
echo "CRON"; ls /etc/cron.d /var/spool/cron/crontabs 2>/dev/null | tr '\n' ' '; echo
echo "CPU"; ps -eo pcpu,comm --sort=-pcpu | sed -n '2,4p' | tr -s ' '
echo "CLES"; for f in /home/*/.ssh/authorized_keys /root/.ssh/authorized_keys; do [ -f "$f" ] && echo "$f $(grep -c . "$f")"; done
echo "ECHECS"; journalctl -u ssh --since -24h 2>/dev/null | grep -cE 'Invalid user|Failed password|authentication failure'
echo "CONTENEURS"; docker ps --format '{{.Names}} {{.Ports}}' | grep -oE '0\.0\.0\.0:[0-9]+' | sort -u | tr '\n' ' '; echo
for c in $(docker ps -q); do docker inspect -f '{{.Name}} priv={{.HostConfig.Privileged}} user={{.Config.User}} sock={{range .Mounts}}{{if eq .Source "/var/run/docker.sock"}}OUI{{end}}{{end}}' "$c"; done
IN
)
echo "$R"
sec() { echo "$R" | sed -n "/^$1\$/,/^[A-Z][A-Z0-9]\+\$/p" | sed '1d;$d'; }
echo "$R" | grep -q "Status: active" && pass "pare-feu actif" || fail "pare-feu inactif"
echo "$R" | grep -q "deny (incoming)" && pass "pare-feu : tout refusé par défaut en entrée" || fail "pare-feu : entrée non refusée par défaut"
echo "$R" | grep -q "^passwordauthentication no" && pass "SSH : mots de passe refusés (clés seulement)" || fail "SSH : mots de passe acceptés"
echo "$R" | grep -q "^permitrootlogin no" && pass "SSH : root interdit" || fail "SSH : root autorisé"
echo "$R" | grep -q "Total failed" && pass "fail2ban surveille SSH ($(echo "$R" | grep -o 'Total failed: [0-9]*'), $(echo "$R" | grep -o 'Currently banned: [0-9]*'))" || fail "fail2ban absent"
m=$(sec MAJ | sed -n 1p); [ "${m:-1}" = 0 ] && pass "aucun correctif de sécurité en attente" || fail "$m correctif(s) de sécurité en attente"
sec MAJ | grep -q "^enabled" && pass "mises à jour automatiques actives" || fail "mises à jour automatiques inactives"
sec MAJ | grep -q "^reboot$" && echo "  redémarrage en attente (correctif du noyau) : fait automatiquement à 4 h" || pass "pas de redémarrage en attente"
e=$(sec ECOUTE | awk '{print $2}' | grep -oE '[0-9]+$' | sort -un | tr '\n' ' '); [ "$e" = "22 80 443 " ] && pass "services à l'écoute : 22, 80, 443 seulement" || fail "services à l'écoute : $e"
[ -z "$(sec SUID)" ] && pass "aucun programme SUID suspect" || fail "programmes SUID hors système : $(sec SUID | tr '\n' ' ')"
[ -z "$(sec TMPEXE)" ] && pass "aucun exécutable dans /tmp, /var/tmp, /dev/shm" || fail "exécutables dans /tmp : $(sec TMPEXE | tr '\n' ' ')"
echo "  tâches planifiées : $(sec CRON)"
echo "  plus gros consommateurs de CPU : $(sec CPU | tr '\n' ';')"
k=$(sec CLES | tr '\n' ';'); echo "  clés SSH : $k"
echo "$k" | grep -qE "/root/[^ ]* [1-9]" && fail "clé SSH pour root" || pass "aucune clé SSH pour root"
echo "  tentatives SSH ratées sur 24 h : $(sec ECHECS)"
[ "$(sec CONTENEURS | sed -n 1p)" = "0.0.0.0:443 0.0.0.0:80 " ] && pass "conteneurs : seul Caddy est exposé (80, 443)" || fail "conteneurs exposés : $(sec CONTENEURS | sed -n 1p)"
echo "$R" | grep -q "priv=true" && fail "conteneur privilégié" || pass "aucun conteneur privilégié"
echo "$R" | grep -q "sock=OUI" && fail "socket Docker monté dans un conteneur" || pass "socket Docker monté nulle part"
echo "$R" | grep -q "^/yams-serveur-1 .*user=node" && pass "serveur du club : tourne sans droits root" || fail "serveur du club : tourne en root"

{ echo "### Audit de sécurité ($D) : $ok ✓, $ko ✗"; echo; echo "| | contrôle |"; echo "|---|---|"; printf '%s' "$RES"; } >> "${GITHUB_STEP_SUMMARY:-/dev/null}"
echo; echo "Bilan : $ok contrôles réussis, $ko échoués"
[ "$ko" = 0 ]
