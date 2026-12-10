# Images du Yam's Club (construites sur le VPS par « docker compose up --build », voir deploy/compose.yml) :
#   serveur  le serveur du club (Node) : comptes, base SQLite, jeu en ligne
#   caddy    https automatique + le site (fichiers publics seulement) + renvois vers le serveur et Matomo

# ---- fichiers publics du site ----
FROM alpine:3.22 AS site
WORKDIR /src
COPY . .
ARG DOMAINE=yamsclub.fr
# adresse du serveur gravée dans la page : api.<DOMAINE> (ex. api.test.yamsclub.fr pour le VPS de test)
RUN sh outils/construire-site.sh /site && sed -i -E "s#(https|wss)://(api|stats)\.yamsclub\.fr#\1://\2.${DOMAINE}#g" /site/index.html \
 && if [ "$DOMAINE" = yamsclub.fr ]; then echo "# production : indexée" > /site/robots.caddy; \
    else printf 'User-agent: *\nDisallow: /\n' > /site/robots.txt \
      && sed -i 's#<head>#<head><meta name="robots" content="noindex, nofollow">#' /site/index.html \
      && echo 'header X-Robots-Tag "noindex, nofollow"' > /site/robots.caddy; fi

# ---- serveur du club ----
FROM node:22-alpine AS serveur
# SEMAINE (année-semaine, posée par les workflows) : les correctifs d'Alpine sont repris au moins chaque semaine
ARG SEMAINE=
WORKDIR /app/serveur
COPY serveur/package.json serveur/package-lock.json ./
# npm ne sert qu'à l'installation : retiré ensuite (moins de code dans l'image, et ses propres failles avec)
RUN echo "correctifs $SEMAINE" && apk upgrade --no-cache \
 && npm ci --omit=dev --no-audit --no-fund && npm cache clean --force \
 && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /usr/local/lib/node_modules/corepack /usr/local/bin/corepack /root/.npm
COPY serveur/ ./
COPY auth/src/ /app/auth/src/
COPY auth/migrations/ /app/auth/migrations/
RUN mkdir -p /donnees /sauvegardes && chown node:node /donnees /sauvegardes
USER node
ENV NODE_ENV=production DATA_DIR=/donnees SAUVEGARDES=/sauvegardes PORT=8080 HOST=0.0.0.0 TRUST_PROXY=1
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s CMD wget -qO- http://127.0.0.1:8080/sante >/dev/null || exit 1
CMD ["node", "--import", "./src/register.js", "--disable-warning=ExperimentalWarning", "src/main.js"]

# ---- Caddy + site ----
FROM caddy:2-alpine AS caddy
ARG SEMAINE=
RUN echo "correctifs $SEMAINE" && apk upgrade --no-cache
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=site /site /srv/site
RUN mv /srv/site/robots.caddy /etc/caddy/robots.caddy

# ---- Matomo, avec les correctifs Debian du jour (l'image officielle n'est pas toujours reconstruite à temps) ----
FROM matomo:5-apache AS matomo
ARG SEMAINE=
RUN echo "correctifs $SEMAINE" && apt-get update -q && DEBIAN_FRONTEND=noninteractive apt-get -yq upgrade \
 && rm -rf /var/lib/apt/lists/*
