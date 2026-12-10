#!/bin/sh
# Rassemble les fichiers publics du site dans un dossier (par défaut _site) : seulement ce que les téléphones téléchargent,
# jamais serveur/, auth/, tests/. Utilisé par la mise en ligne (deploy.yml). Vérifie que tout ce que le service worker
# met en cache est bien publié (un seul fichier manquant bloque les téléphones sur l'ancienne version).
set -euo pipefail
cd "$(dirname "$0")/.."
D="${1:-_site}"; rm -rf "$D"; mkdir -p "$D"
cp -r index.html manifest.json sw.js fb.js qrcode.js jsqr.js webauthn.js sentry.js avatars.js noel.js wanted.js icons dice \
  logo-yams-club.webp logo-noel.webp piste.webp ciel-etoiles.svg neige-fine.svg neige.svg des-chargement.webp story \
  nico og-club.jpg og-nico.jpg nico-gagne og-nico-gagne.jpg bruno og-bruno.jpg bruno-gagne og-bruno-gagne.jpg noel og-noel.jpg \
  mentions-legales donnees-personnelles cgu legal.css sitemap.xml robots.txt favicon.ico 404.html "$D"/
# version du service worker gravée dans la page (diagnostic « Version affichée »)
v=$(sed -n 's/^const VERSION = "yams-\(v[0-9]*\)";.*/\1/p' sw.js)
[ -n "$v" ] || { echo "VERSION introuvable dans sw.js"; exit 1; }
sed -i "s/__YAMS_PAGE_VERSION__/$v/" "$D/index.html"
manque=0
for f in $(sed -n '/^const SHELL/,/^];/p' sw.js | grep -o '"\./[^"]*"' | tr -d '"'); do
  [ "$f" = "./" ] && continue
  [ -e "$D/${f#./}" ] || { echo "$f est dans sw.js mais n'est pas publié (ajoute-le dans outils/construire-site.sh)"; manque=1; }
done
# tout fichier du site cité par une page publiée (icône, image de partage, feuille de style, page liée, sitemap) doit être publié lui aussi
# (10 déc. 2026 : favicon.ico était cité par toutes les pages mais absent de la liste ci-dessus, donc introuvable en ligne)
for page in $(find "$D" -name '*.html' -not -path "$D/dice/*") "$D/sitemap.xml" "$D/manifest.json"; do
  for f in $(grep -oE '(href|src|content)="(https://yamsclub\.fr)?/[^"#?]*|<loc>https://yamsclub\.fr/[^<]*|"src": *"[^"]*' "$page" | sed -E 's#^.*(yamsclub\.fr/|="/|"src": *")##'); do
    [ -z "$f" ] && continue
    [ -e "$D/$f" ] || { echo "$f est cité par ${page#$D/} mais n'est pas publié (ajoute-le dans outils/construire-site.sh)"; manque=1; }
  done
done
exit $manque
