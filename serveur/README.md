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

## Où on en est (9 déc. 2026)

- Le VPS du club (`vps-284d68fa.vps.ovh.net`, 51.178.30.6, Gravelines) est installé **en test** : https://test.yamsclub.fr,
  `api.test`, `stats.test` (Matomo installé). `.env` du VPS : `DOMAINE=test.yamsclub.fr`.
- Le vrai club tourne encore sur GitHub Pages (yamsclub.fr) + Firebase + Worker Cloudflare.
- `.github/workflows/vps-test.yml` : chaque push sur la branche de cette pull request réinstalle et met à jour le VPS de test
  (installer.sh, code, secrets Brevo, conteneurs, Matomo, audit de sécurité 58 contrôles, scan des images). Un commit dont le message
  contient `[import-test]` répète la migration (comptes D1 + documents Firebase, en lecture seule) dans la base de test.
  Ce workflow s'arrête de lui-même dès que le VPS est en production.
- Secrets GitHub utilisés : `VPS_HOST`, `VPS_SSH_KEY` (clé « yamsclub-deploy », utilisateurs `ubuntu` puis `deploy`), `BREVO_API_KEY`,
  `MAIL_FROM`, `FIREBASE_SERVICE_ACCOUNT`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`. L'empreinte SSH du VPS est lue à la connexion.

## Basculer (heures creuses, 4 h – 7 h, ~30 min ; éviter 5 h : mises à jour du VPS)

La veille : baisser à 300 s le TTL des enregistrements `yamsclub.fr` (A, AAAA) et `www` (CNAME), pour que le changement passe en 5 min.

1. **DNS** (OVH, zone `yamsclub.fr`) — ne toucher ni à `test`, `api.test`, `stats.test`, `www.test`, ni aux MX, SPF, DKIM, DMARC, Brevo :
   - `yamsclub.fr` : remplacer les 4 `A` GitHub (185.199.108–111.153) par **un** `A 51.178.30.6`, supprimer les 4 `AAAA` GitHub (2606:50c0:800x::153) ;
   - `www` : remplacer le `CNAME eltzarine.github.io.` par `A 51.178.30.6` ;
   - ajouter `api` et `stats` : `A 51.178.30.6` ; TTL 300 partout ; puis rafraîchir la zone.
2. **Fusionner la pull request** dans `main` : les tests passent, `pages.yml` met l'ancienne adresse en simple redirection.
   `deploy.yml` ne touche pas au VPS tant qu'il est en test.
3. **Actions > « Bascule vers le VPS » > Run workflow**, taper `BASCULE`. Le workflow vérifie les DNS, met la base de test de côté
   (`/srv/yams/sauvegardes/test-avant-bascule-*.db`), passe `DOMAINE=yamsclub.fr`, recopie comptes et documents (Firebase et D1 en lecture seule),
   reconstruit les conteneurs (certificats Let's Encrypt de yamsclub.fr, www, api, stats), règle Matomo et vérifie que tout répond.
4. **Vérifier** : https://yamsclub.fr, connexion par code (e-mail de do-not-reply@yamsclub.fr), une partie classique par QR code,
   une partie en ligne, le classement de Noël, https://stats.yamsclub.fr.
5. Dans GitHub > Settings > Pages : retirer le domaine `yamsclub.fr` (eltzarine.github.io/yams redirige alors via la page de `pages.yml`).

**Revenir en arrière** (si ça ne marche pas) : remettre les DNS de l'étape 1 comme avant ; l'ancien site tourne toujours sur Firebase.
Ce qui a été joué sur le VPS entre-temps n'est pas recopié dans Firebase.

Pour les joueurs : les comptes, pseudos, avatars, parties et classements sont repris. Chacun se reconnecte **une fois** par code
(Face ID est à réactiver dans le volet Compte). Les données restées sur eltzarine.github.io sont rattrapées par `recup.html` (v172).

Après une semaine sans souci : supprimer le Worker Cloudflare et la base D1, passer Firebase en lecture seule puis le supprimer,
retirer les secrets `CLOUDFLARE_*` et `FIREBASE_SERVICE_ACCOUNT` de GitHub, supprimer `vps-test.yml` et les enregistrements DNS `*.test`.

## Mises à jour automatiques

- **Système du VPS** (Ubuntu, Docker) : correctifs de sécurité installés chaque nuit, redémarrage à 4 h si besoin (réglé par `installer.sh`).
- **Images des conteneurs** (Node, Caddy, Matomo, MariaDB) : retéléchargées chaque lundi à 4 h 30 par `deploy.yml`, tests compris (après la bascule).
  Les versions majeures restent fixées (`node:22`, `caddy:2`, `matomo:5`, `mariadb:11`) : on les change à la main, après essai.
- **Le code du club** : à chaque push sur `main`, après les tests.

## Administration

Actions > « Administration (VPS) » : renommer un compte, changer un avatar, ménage, sauvegarde immédiate (essai coché par défaut).
Sur le VPS (`cd /srv/yams/app/deploy`) : état `docker compose ps`, journal `docker compose logs -f serveur`.
Restaurer une sauvegarde : `docker compose stop serveur`, puis
`docker compose run --rm -v /srv/yams/sauvegardes:/s serveur sh -c 'cp /s/yams-AAAA-MM-JJ.db /donnees/yams.db && rm -f /donnees/yams.db-wal /donnees/yams.db-shm'`,
puis `docker compose start serveur`.
