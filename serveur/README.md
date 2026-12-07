# Serveur du Yam's Club (VPS OVH)

Un seul serveur Node remplace Firebase (Auth + Firestore), le Worker Cloudflare (comptes, D1, jeu en ligne) et GitHub Pages.

```
yamsclub.fr        Caddy → fichiers du site (/srv/yams/site)
api.yamsclub.fr    Caddy → Node 127.0.0.1:8080 (ce dossier) : comptes, base, jeu en ligne (WebSocket)
stats.yamsclub.fr  Caddy → Matomo (PHP + MariaDB)
```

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

Données : `donnees/yams.db` (+ `keys.json`, à ne jamais perdre ni publier). Sauvegarde chaque nuit à 4 h 30 dans `/srv/yams/sauvegardes` (14 jours).

Lancer en local : `npm ci && STATIC_DIR=.. ORIGINS=http://127.0.0.1:8080 DEV_ECHO_CODE=1 npm start` puis http://127.0.0.1:8080
(`DEV_ECHO_CODE` renvoie le code de connexion dans la réponse au lieu de l'envoyer par e-mail : jamais en production).

## Préparer (sans toucher à l'appli actuelle)

1. **Domaine** : acheter `yamsclub.fr` chez OVH, puis zone DNS : `A` (et `AAAA`) pour `yamsclub.fr`, `www`, `api`, `stats` vers l'adresse du VPS.
2. **Clé de déploiement** (sur ton ordinateur) : `ssh-keygen -t ed25519 -f yams-deploy -N ""`.
3. **VPS** (une fois, en SSH) :
   ```
   git clone https://github.com/eltzarine/yams /tmp/yams
   sudo ACME_EMAIL=ton@adresse.fr bash /tmp/yams/deploy/installer.sh "$(cat yams-deploy.pub)"
   ```
4. **Secrets GitHub** (Settings > Secrets and variables > Actions) : `VPS_HOST`, `VPS_SSH_KEY` (contenu de `yams-deploy`),
   `VPS_KNOWN_HOSTS` (`ssh-keyscan -t ed25519 <adresse du VPS>`).
5. **E-mails** : chez Brevo, authentifier le domaine `yamsclub.fr` (enregistrements DNS donnés par Brevo), puis remplir
   `/etc/yams/yams.env` (`BREVO_API_KEY`, `MAIL_FROM=club@yamsclub.fr`).
6. **Matomo** : terminer l'installation sur https://stats.yamsclub.fr (base : `/etc/yams/matomo-db.txt`), site n° 1 « Yam's Club »,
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
   sudo systemctl stop yams
   cd /srv/yams/app/serveur && sudo -u yams FIREBASE_SERVICE_ACCOUNT='…' COMPTES=/tmp/comptes.json DATA_DIR=/srv/yams/donnees \
     node --disable-warning=ExperimentalWarning scripts/importer.mjs        # ESSAI=1 d'abord pour compter
   sudo systemctl start yams && rm /tmp/comptes.json
   ```
4. Fusionner la pull request : tests, serveur, site, puis redirection de l'ancienne adresse.
5. Vérifier : https://yamsclub.fr, connexion par code, une partie classique par QR code, une partie en ligne, le classement de Noël.

Pour les joueurs : les comptes, pseudos, avatars, parties et classements sont repris. Chacun se reconnecte **une fois** par code
(Face ID est lié à l'ancienne adresse : à réactiver dans le volet Compte). L'appli installée à l'ancienne adresse s'ouvre sur yamsclub.fr d'elle-même ;
la réinstaller depuis yamsclub.fr pour avoir la nouvelle icône.

Après une semaine sans souci : supprimer le Worker Cloudflare et la base D1, passer Firebase en lecture seule puis le supprimer,
retirer les secrets `CLOUDFLARE_*`, `FIREBASE_SERVICE_ACCOUNT`, `BREVO_API_KEY`, `MAIL_FROM` de GitHub.

## Administration

Actions > « Administration (VPS) » : renommer un compte, changer un avatar, ménage, sauvegarde immédiate (essai coché par défaut).
Journal du serveur : `journalctl -u yams -f`. Restaurer une sauvegarde : arrêter `yams`, copier `yams-AAAA-MM-JJ.db` en `donnees/yams.db`, relancer.
