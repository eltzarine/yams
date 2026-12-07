#!/usr/bin/env bash
# Prépare le VPS OVH (Ubuntu 24.04) pour le Yam's Club. À lancer une fois, en root, sur le VPS :
#   sudo ACME_EMAIL=adresse@pour.lets.encrypt bash installer.sh "ssh-ed25519 AAAA… clé publique de déploiement"
# Sans risque à relancer (ne recrée pas ce qui existe déjà).
# Installe : Node 22, Caddy (https), PHP + MariaDB pour Matomo, pare-feu, utilisateurs « yams » (le serveur) et « deploy » (mises en ligne),
# le service yams, la sauvegarde de chaque nuit. N'importe aucune donnée : ça, c'est serveur/scripts/importer.mjs au moment de la bascule.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "à lancer en root (sudo)"; exit 1; }
CLE="${1:-}"; ACME_EMAIL="${ACME_EMAIL:-}"
ICI="$(cd "$(dirname "$0")" && pwd)"
export DEBIAN_FRONTEND=noninteractive

echo "== paquets"
apt-get update -q
apt-get install -yq curl gnupg ca-certificates ufw rsync unzip sqlite3 debian-keyring debian-archive-keyring apt-transport-https \
  php8.3-fpm php8.3-mysql php8.3-curl php8.3-gd php8.3-xml php8.3-mbstring php8.3-zip php8.3-intl mariadb-server unattended-upgrades
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt-get install -yq nodejs
fi
if ! command -v caddy >/dev/null; then
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -q && apt-get install -yq caddy
fi

echo "== utilisateurs et dossiers"
id yams >/dev/null 2>&1 || useradd --system --home /srv/yams --shell /usr/sbin/nologin yams
id deploy >/dev/null 2>&1 || useradd --create-home --shell /bin/bash deploy
mkdir -p /srv/yams/app /srv/yams/site /srv/yams/donnees /srv/yams/sauvegardes /etc/yams
chown deploy:deploy /srv/yams/app /srv/yams/site
chown yams:yams /srv/yams/donnees /srv/yams/sauvegardes && chmod 700 /srv/yams/donnees /srv/yams/sauvegardes
if [ -n "$CLE" ]; then
  install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
  grep -qxF "$CLE" /home/deploy/.ssh/authorized_keys 2>/dev/null || echo "$CLE" >> /home/deploy/.ssh/authorized_keys
  chown deploy:deploy /home/deploy/.ssh/authorized_keys && chmod 600 /home/deploy/.ssh/authorized_keys
fi
# « deploy » peut seulement relancer le serveur et lancer les scripts d'admin en tant que « yams »
cat > /etc/sudoers.d/yams-deploy <<'S'
deploy ALL=(root) NOPASSWD: /usr/bin/systemctl restart yams, /usr/bin/systemctl is-active yams
deploy ALL=(yams) NOPASSWD:SETENV: /usr/bin/node
S
chmod 440 /etc/sudoers.d/yams-deploy && visudo -cf /etc/sudoers.d/yams-deploy

echo "== réglages du serveur (/etc/yams/yams.env)"
if [ ! -f /etc/yams/yams.env ]; then
  cat > /etc/yams/yams.env <<'V'
# Réglages secrets du serveur du club (lus par yams.service). Après un changement : sudo systemctl restart yams
ORIGINS=https://yamsclub.fr
RP_ID=yamsclub.fr
# envoi des codes de connexion par e-mail (Brevo) : clé API et adresse d'expédition validée chez Brevo
BREVO_API_KEY=
MAIL_FROM=
MAIL_FROM_NAME=Yam's Club
V
fi
chown root:yams /etc/yams/yams.env && chmod 640 /etc/yams/yams.env

echo "== Matomo (stats.yamsclub.fr)"
if [ ! -d /var/www/matomo ]; then
  curl -fsSL https://builds.matomo.org/matomo-latest.zip -o /tmp/matomo.zip && unzip -q /tmp/matomo.zip -d /var/www/ && rm -f /tmp/matomo.zip "/var/www/How to install Matomo.html"
  chown -R www-data:www-data /var/www/matomo
fi
if [ ! -f /etc/yams/matomo-db.txt ]; then
  MDP=$(openssl rand -base64 24 | tr -d '/+=')
  mysql -e "CREATE DATABASE IF NOT EXISTS matomo; CREATE USER IF NOT EXISTS 'matomo'@'localhost' IDENTIFIED BY '$MDP'; GRANT ALL ON matomo.* TO 'matomo'@'localhost'; FLUSH PRIVILEGES;"
  printf 'base : matomo\nutilisateur : matomo\nmot de passe : %s\n' "$MDP" > /etc/yams/matomo-db.txt && chmod 600 /etc/yams/matomo-db.txt
fi
# rapports Matomo calculés chaque heure (plutôt qu'à chaque ouverture du tableau de bord)
echo '5 * * * * www-data /usr/bin/php /var/www/matomo/console core:archive --url=https://stats.yamsclub.fr/ > /dev/null 2>&1' > /etc/cron.d/matomo-archive

echo "== services"
install -m 644 "$ICI/Caddyfile" /etc/caddy/Caddyfile
mkdir -p /etc/systemd/system/caddy.service.d
printf '[Service]\nEnvironment=ACME_EMAIL=%s\n' "$ACME_EMAIL" > /etc/systemd/system/caddy.service.d/acme.conf
install -m 644 "$ICI/yams.service" "$ICI/yams-sauvegarde.service" "$ICI/yams-sauvegarde.timer" /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now yams-sauvegarde.timer
systemctl enable yams
systemctl reload-or-restart caddy

echo "== pare-feu"
ufw allow OpenSSH >/dev/null && ufw allow 80/tcp >/dev/null && ufw allow 443/tcp >/dev/null && ufw --force enable >/dev/null

echo
echo "Fini. Reste à faire :"
echo " 1. remplir /etc/yams/yams.env (clé Brevo, adresse d'expédition)"
echo " 2. première mise en ligne depuis GitHub (workflow « Mise en ligne »), qui démarre le serveur"
echo " 3. terminer l'installation de Matomo sur https://stats.yamsclub.fr (identifiants de la base : /etc/yams/matomo-db.txt)"
