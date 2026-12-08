#!/usr/bin/env bash
# Prépare le VPS OVH (Ubuntu 24.04) pour le Yam's Club en conteneurs. À lancer une fois, en root, sur le VPS :
#   sudo bash installer.sh "ssh-ed25519 AAAA… clé publique de déploiement"
# Sans risque à relancer. Installe Docker, le pare-feu, l'utilisateur « deploy » (mises en ligne depuis GitHub) et prépare deploy/.env.
# Le club démarre à la première mise en ligne (workflow « Mise en ligne (VPS) ») : docker compose up -d --build.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "à lancer en root (sudo)"; exit 1; }
CLE="${1:-}"
export DEBIAN_FRONTEND=noninteractive

echo "== Docker"
if ! command -v docker >/dev/null; then
  apt-get update -q && apt-get install -yq ca-certificates curl
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc && chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" > /etc/apt/sources.list.d/docker.list
  apt-get update -q && apt-get install -yq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
apt-get install -yq rsync ufw unattended-upgrades fail2ban >/dev/null

echo "== mises à jour automatiques du système"
# correctifs de sécurité d'Ubuntu et de Docker installés chaque nuit ; redémarrage à 4 h si un correctif l'exige
# (les conteneurs repartent seuls : restart: unless-stopped). Les images des conteneurs, elles, sont rafraîchies chaque lundi par deploy.yml.
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'U'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT::Periodic::AutocleanInterval "7";
U
cat > /etc/apt/apt.conf.d/52yams-upgrades <<'U'
Unattended-Upgrade::Origins-Pattern { "origin=Docker"; };
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "04:00";
Unattended-Upgrade::Remove-Unused-Dependencies "true";
U
timedatectl set-timezone Europe/Paris
# journaux des conteneurs limités (sinon ils remplissent le disque de 40 Go)
[ -f /etc/docker/daemon.json ] || { echo '{"log-driver":"local","log-opts":{"max-size":"20m","max-file":"5"}}' > /etc/docker/daemon.json; systemctl restart docker; }

echo "== utilisateur deploy et dossiers"
id deploy >/dev/null 2>&1 || useradd --create-home --shell /bin/bash deploy
usermod -aG docker deploy
mkdir -p /srv/yams/app/deploy /srv/yams/sauvegardes
chown -R deploy:deploy /srv/yams/app
chown 1000:1000 /srv/yams/sauvegardes && chmod 700 /srv/yams/sauvegardes  # 1000 = utilisateur « node » des conteneurs
if [ -n "$CLE" ]; then
  install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
  grep -qxF "$CLE" /home/deploy/.ssh/authorized_keys 2>/dev/null || echo "$CLE" >> /home/deploy/.ssh/authorized_keys
  chown deploy:deploy /home/deploy/.ssh/authorized_keys && chmod 600 /home/deploy/.ssh/authorized_keys
fi

echo "== réglages (/srv/yams/app/deploy/.env)"
E=/srv/yams/app/deploy/.env
if [ ! -f "$E" ]; then
  cat > "$E" <<V
# Réglages secrets du club. Après un changement : cd /srv/yams/app/deploy && docker compose up -d
DOMAINE=${DOMAINE:-yamsclub.fr}
BREVO_API_KEY=
MAIL_FROM=
MAIL_FROM_NAME=Yam's Club
MATOMO_DB_PASSWORD=$(openssl rand -base64 24 | tr -d '/+=')
V
  chown deploy:deploy "$E" && chmod 600 "$E"
fi

echo "== SSH : clés seulement, pas de root, fail2ban"
# mot de passe refusé en SSH (il reste utilisable sur la console KVM d'OVH en secours) ; 10- passe avant 50-cloud-init.conf
cat > /etc/ssh/sshd_config.d/10-yams.conf <<'S'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
X11Forwarding no
MaxAuthTries 3
LoginGraceTime 30
AllowUsers ubuntu deploy
S
sshd -t && systemctl reload ssh
# 5 échecs en 10 min = adresse bannie 1 h (SSH)
cat > /etc/fail2ban/jail.d/yams.local <<'F'
[sshd]
enabled = true
backend = systemd
maxretry = 5
findtime = 10m
bantime = 1h
F
systemctl enable --now fail2ban >/dev/null 2>&1 && systemctl restart fail2ban

echo "== signal de vie Sentry (toutes les 5 min)"
# Le VPS envoie toutes les 5 min « ok » à la sonde Sentry « serveur-yams » (projet yams-club) si les conteneurs serveur et caddy tournent
# et que le disque est rempli à moins de 90 %, sinon « error ». S'il se tait (VPS éteint, réseau coupé), Sentry prévient aussi.
# Environnement « test » sur test.yamsclub.fr, « production » sinon. Adresse publique : elle ne permet que d'envoyer ce signal.
cat > /usr/local/bin/yams-signal <<'S'
#!/bin/sh
cd /srv/yams/app/deploy 2>/dev/null || exit 0
etat=ok
for s in serveur caddy; do [ -n "$(docker compose ps --status running -q "$s" 2>/dev/null)" ] || etat=error; done
disque=$(df --output=pcent / | tail -1 | tr -dc 0-9)
[ "${disque:-0}" -ge 90 ] && etat=error
env=production; grep -q '^DOMAINE=test\.' .env 2>/dev/null && env=test
[ -f /etc/yams-environnement ] && env=$(cat /etc/yams-environnement)
curl -fsS -m 10 -o /dev/null "https://o4512539758493696.ingest.de.sentry.io/api/4512566642540624/cron/serveur-yams/222b04fd035f5cb9f3208c118f35571e/?status=$etat&environment=$env" || true
S
chmod 755 /usr/local/bin/yams-signal
case "${DOMAINE:-yamsclub.fr}" in test.*) echo test > /etc/yams-environnement ;; *) echo production > /etc/yams-environnement ;; esac
cat > /etc/systemd/system/yams-signal.service <<'S'
[Unit]
Description=Signal de vie du Yam's Club vers Sentry
[Service]
Type=oneshot
ExecStart=/usr/local/bin/yams-signal
S
cat > /etc/systemd/system/yams-signal.timer <<'S'
[Unit]
Description=Signal de vie du Yam's Club vers Sentry toutes les 5 min
[Timer]
OnBootSec=2min
OnUnitActiveSec=5min
[Install]
WantedBy=timers.target
S
systemctl daemon-reload && systemctl enable --now yams-signal.timer >/dev/null 2>&1

echo "== vérification des mises à jour (chaque matin à 5 h, sonde Sentry « maj-yams »)"
cat > /usr/local/bin/yams-verif-maj <<'SCRIPT'
#!/bin/sh
# Chaque matin à 5 h : la mise à jour automatique de la nuit s'est-elle bien passée ? Le résultat part à la sonde Sentry SONDE.
# « error » si aucune mise à jour automatique n'a tourné depuis 26 h, si la dernière a signalé une erreur,
# ou si un redémarrage exigé par une mise à jour est encore en attente (le redémarrage automatique de la nuit n'a pas eu lieu).
DSN="${SENTRY_DSN:-}"
[ -n "$DSN" ] || DSN=$(sed -n 's/^SENTRY_DSN=//p' "${REGLAGES:-/dev/null}" 2>/dev/null | tail -1)
[ -n "$DSN" ] || exit 0
cle=$(printf '%s' "$DSN" | sed -n 's#^https://\([0-9a-f]*\)@.*#\1#p')
hote=$(printf '%s' "$DSN" | sed -n 's#^https://[0-9a-f]*@\([^/]*\)/.*#\1#p')
projet=$(printf '%s' "$DSN" | sed -n 's#.*/\([0-9]*\)$#\1#p')
LOG=${JOURNAL_MAJ:-/var/log/unattended-upgrades/unattended-upgrades.log}
etat=ok; raison="mise à jour de la nuit bien passée"
limite=$(date -d '-26 hours' '+%Y-%m-%d %H:%M:%S')
dernier=$(grep -E '^[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9:]{8}' "$LOG" 2>/dev/null | tail -1 | cut -c1-19)
if [ -z "$dernier" ] || [ "$dernier" \< "$limite" ]; then
  etat=error; raison="aucune mise à jour automatique depuis 26 h"
else
  jour=$(printf '%s' "$dernier" | cut -c1-10)
  if grep "^$jour" "$LOG" | grep -qE ' ERROR |Traceback|dpkg returned an error'; then etat=error; raison="la mise à jour du $jour a signalé une erreur"; fi
fi
[ -f "${FICHIER_REDEMARRAGE:-/var/run/reboot-required}" ] && { etat=error; raison="redémarrage exigé par une mise à jour encore en attente"; }
logger -t verif-maj "$etat : $raison" 2>/dev/null || true
echo "$etat : $raison"
[ -n "${A_BLANC:-}" ] && exit 0
curl -fsS -m 15 -o /dev/null "https://$hote/api/$projet/cron/$SONDE/$cle/?status=$etat" || true
SCRIPT
chmod 755 /usr/local/bin/yams-verif-maj
cat > /etc/systemd/system/yams-verif-maj.service <<'S'
[Unit]
Description=Vérification de la mise à jour automatique de la nuit (Sentry)
[Service]
Type=oneshot
Environment=SENTRY_DSN=https://222b04fd035f5cb9f3208c118f35571e@o4512539758493696.ingest.de.sentry.io/4512566642540624 SONDE=maj-yams
ExecStart=/usr/local/bin/yams-verif-maj
S
cat > /etc/systemd/system/yams-verif-maj.timer <<'S'
[Unit]
Description=Vérification des mises à jour chaque matin à 5 h
[Timer]
OnCalendar=*-*-* 05:00:00
Persistent=true
[Install]
WantedBy=timers.target
S
systemctl daemon-reload && systemctl enable --now yams-verif-maj.timer >/dev/null 2>&1

echo "== pare-feu"
ufw default deny incoming >/dev/null && ufw default allow outgoing >/dev/null
ufw allow OpenSSH >/dev/null && ufw allow 80/tcp >/dev/null && ufw allow 443 >/dev/null && ufw --force enable >/dev/null

echo
echo "Fini. Reste à faire :"
echo " 1. remplir $E (clé Brevo, adresse d'expédition)"
echo " 2. première mise en ligne depuis GitHub (workflow « Mise en ligne (VPS) »)"
echo " 3. terminer l'installation de Matomo : STATS_OUVERT=oui dans $E, docker compose up -d, puis https://stats.yamsclub.fr (base : mariadb, utilisateur matomo, mot de passe dans .env)"
