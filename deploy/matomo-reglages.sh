#!/usr/bin/env bash
# Réglages de Matomo derrière Caddy, à relancer sans risque après chaque mise en ligne (rien tant que Matomo n'est pas installé) :
# https assumé (Caddy fait le https), vraie adresse des visiteurs (X-Forwarded-For posé par Caddy), fuseau de Paris et euros pour le site n° 1.
cd "$(dirname "$0")"
docker compose exec -T -u www-data matomo sh -c '[ -f config/config.ini.php ] || exit 0
  ./console config:set "General.assume_secure_protocol=1" "General.force_ssl=1" "General.proxy_client_headers[]=\"HTTP_X_FORWARDED_FOR\"" >/dev/null && echo "Matomo : réglages https et proxy ok"'
docker compose exec -T mariadb sh -c 'mariadb -umatomo -p"$MARIADB_PASSWORD" matomo -e "UPDATE matomo_site SET timezone=\"Europe/Paris\", currency=\"EUR\" WHERE idsite=1 AND (timezone<>\"Europe/Paris\" OR currency<>\"EUR\")" 2>/dev/null' || true
