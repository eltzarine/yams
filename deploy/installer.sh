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

echo "== pare-feu"
ufw default deny incoming >/dev/null && ufw default allow outgoing >/dev/null
ufw allow OpenSSH >/dev/null && ufw allow 80/tcp >/dev/null && ufw allow 443 >/dev/null && ufw --force enable >/dev/null

echo
echo "Fini. Reste à faire :"
echo " 1. remplir $E (clé Brevo, adresse d'expédition)"
echo " 2. première mise en ligne depuis GitHub (workflow « Mise en ligne (VPS) »)"
echo " 3. terminer l'installation de Matomo : STATS_OUVERT=oui dans $E, docker compose up -d, puis https://stats.yamsclub.fr (base : mariadb, utilisateur matomo, mot de passe dans .env)"
