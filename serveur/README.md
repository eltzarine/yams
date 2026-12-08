# Serveur du Yam's Club (VPS OVH)

Un seul serveur Node remplace Firebase (Auth + Firestore), le Worker Cloudflare (comptes, D1, jeu en ligne) et GitHub Pages.
Sur le VPS, tout tourne en conteneurs Docker (`Dockerfile` à la racine, `deploy/compose.yml`) :

```
caddy       https (Let's Encrypt) + le site    yamsclub.fr, renvois vers api. et stats.
serveur     ce dossier (Node)                  api.yamsclub.fr : comptes, base SQLite, jeu en ligne (WebSocket)
sauvegarde  même image que serveur             copie de la base chaque nuit dans /srv/yams/sauvegardes (14 jours)
matomo      + mariadb                          stats.yamsclub.fr : statistiques de visite sans cookie
```

Données dans des volumes Docker (`yams_donnees` pour la base et les clés, `yams_caddy_data` pour les certificats, `yams_matomo`, `yams_mariadb`) :
une mise à jour reconstruit les conteneurs sans y toucher. Changer de serveur : installer Docker, recopier `/srv/yams` et les volumes, `docker compose up -d`.

| Fichier | Rôle |
| --- | --- |
| `src/main.js` | serveur HTTP + WebSocket, branche tout le reste |
| `src/store.js` | base de documents SQLite (même rangement que Firestore, écoutes en direct) |
| `src/rules.js` | règles d'accès, reprises une à une des anciennes règles Firestore |
| `src/auth.js` | sessions (jeton de 1 h + jeton de renouvellement), clés de signature (`donnees/keys.json`) |
| `src/dbapi.js` | `POST /db` et `/ws/db`, utilisés par `fb.js` dans l'appli |
| `src/fsrest.js` | API REST de Firestore (Noël côté appli, jeu en ligne côté serveur) |
| `src/cf.js`, `src/d1.js` | imitent les Durable Objects et D1 : `auth/src/` tourne sans changement |
| `src/menage.js` | ménage de la base (parties en cours abandonnées, invitations expirées), chaque heure |
| `scripts/` | `importer.mjs` (bascule), `admin.mjs` (renommer, avatar), `menage.mjs`, `sauvegarde.mjs` |

Données : `yams.db` + `keys.json` (à ne jamais perdre ni publier), dans le volume `yams_donnees`.

Lancer tout le club en local avec Docker : dans `deploy/`, un `.env` avec `DOMAINE=localhost`, `MATOMO_DB_PASSWORD=…`,
puis `docker compose up -d --build` (https://localhost, certificat local).

Lancer seulement le serveur en local : `npm ci && STATIC_DIR=.. ORIGINS=http://127.0.0.1:8080 DEV_ECHO_CODE=1 npm start` puis http://127.0.0.1:8080
(`DEV_ECHO_CODE` renvoie le code de connexion dans la réponse au lieu de l'envoyer par e-mail : jamais en production).

## Préparer (sans toucher à l'appli actuelle)

1. **Domaine** : acheter `yamsclub.fr` chez OVH, puis zone DNS : `A` (et `AAAA`) pour `yamsclub.fr`, `www`, `api`, `stats` vers l'adresse du VPS.
2. **Clé de déploiement** (sur ton ordinateur) : `ssh-keygen -t ed25519 -f yams-deploy -N ""`.
3. **VPS** (une fois, en SSH) :
   ```
   git clone https://github.com/eltzarine/yams /tmp/yams
   sudo bash /tmp/yams/deploy/installer.sh "$(cat yams-deploy.pub)"
   ```
   (installe Docker, le pare-feu, l'utilisateur `deploy`, et prépare `/srv/yams/app/deploy/.env`)
4. **Secrets GitHub** (Settings > Secrets and variables > Actions) : `VPS_HOST`, `VPS_SSH_KEY` (contenu de `yams-deploy`),
   `VPS_KNOWN_HOSTS` (`ssh-keyscan -t ed25519 <adresse du VPS>`).
5. **Réglages** : dans `/srv/yams/app/deploy/.env`, pour les e-mails : chez Brevo,
   authentifier le domaine `yamsclub.fr` (enregistrements DNS donnés par Brevo), puis `BREVO_API_KEY` et `MAIL_FROM=club@yamsclub.fr`.
6. **Matomo** : mettre `STATS_OUVERT=oui` dans le `.env` (`docker compose up -d`), puis terminer l'installation sur https://stats.yamsclub.fr (serveur de base `mariadb`, utilisateur `matomo`, mot de passe `MATOMO_DB_PASSWORD` du `.env`), site n° 1 « Yam's Club »,
   anonymisation des IP (2 octets), dimensions de visite n° 1 `mode_appli` et n° 2 `role`.
7. **Essai** : Actions > « Mise en ligne (VPS) » > Run workflow sur la branche : le site part sur yamsclub.fr avec une base vide,
   pour essayer sans rien changer à l'appli actuelle.

## Basculer (un soir calme, ~30 min)

1. Monter `VERSION` dans `sw.js` (les téléphones prennent la nouvelle version).
2. Settings > Pages > Source : « GitHub Actions » (l'ancienne adresse ne sert plus qu'à rediriger).
3. Recopier les données (l'appli actuelle continue de tourner pendant ce temps) :
   ```
   npx wrangler d1 execute yams-auth --remote --json --command "SELECT uid,email,pseudo,pseudo_norm,created FROM users" > comptes.json
   scp comptes.json deploy@<vps>:/tmp/
   ssh deploy@<vps>
   cd /srv/yams/app/deploy && docker compose stop serveur
   docker compose run --rm -v /tmp/comptes.json:/tmp/comptes.json:ro -e COMPTES=/tmp/comptes.json -e FIREBASE_SERVICE_ACCOUNT='…' \
     serveur node --disable-warning=ExperimentalWarning scripts/importer.mjs      # -e ESSAI=1 d'abord pour compter
   docker compose start serveur && rm /tmp/comptes.json
   ```
4. Fusionner la pull request : tests, serveur, site, puis redirection de l'ancienne adresse.
5. Vérifier : https://yamsclub.fr, connexion par code, une partie classique par QR code, une partie en ligne, le classement de Noël.

Pour les joueurs : les comptes, pseudos, avatars, parties et classements sont repris. Chacun se reconnecte **une fois** par code
(Face ID est lié à l'ancienne adresse : à réactiver dans le volet Compte). L'appli installée à l'ancienne adresse s'ouvre sur yamsclub.fr d'elle-même ;
la réinstaller depuis yamsclub.fr pour avoir la nouvelle icône.

Après une semaine sans souci : supprimer le Worker Cloudflare et la base D1, passer Firebase en lecture seule puis le supprimer,
retirer les secrets `CLOUDFLARE_*`, `FIREBASE_SERVICE_ACCOUNT`, `BREVO_API_KEY`, `MAIL_FROM` de GitHub.

## Mises à jour automatiques

- **Système du VPS** (Ubuntu, Docker) : correctifs de sécurité installés chaque nuit, redémarrage à 4 h si besoin (réglé par `installer.sh`).
- **Images des conteneurs** (Node, Caddy, Matomo, MariaDB) : retéléchargées chaque lundi à 4 h 30 par `deploy.yml`, tests compris.
  Les versions majeures restent fixées (`node:22`, `caddy:2`, `matomo:5`, `mariadb:11`) : on les change à la main, après essai.
- **Le code du club** : à chaque push sur `main`, après les tests.

## Administration

Actions > « Administration (VPS) » : renommer un compte, changer un avatar, ménage, sauvegarde immédiate (essai coché par défaut).
Sur le VPS (`cd /srv/yams/app/deploy`) : état `docker compose ps`, journal `docker compose logs -f serveur`.
Restaurer une sauvegarde : `docker compose stop serveur`, puis
`docker compose run --rm -v /srv/yams/sauvegardes:/s serveur sh -c 'cp /s/yams-AAAA-MM-JJ.db /donnees/yams.db && rm -f /donnees/yams.db-wal /donnees/yams.db-shm'`,
puis `docker compose start serveur`.
