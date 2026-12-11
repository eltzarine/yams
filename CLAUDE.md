# Consignes de développement — Yam's Club

## Serveur du club (VPS OVH)

L'appli, les comptes, la base et le jeu en ligne tournent sur un seul serveur Node (`serveur/`) sur le VPS OVH, en conteneurs Docker
(`Dockerfile`, `deploy/compose.yml` : serveur, Caddy, Matomo + MariaDB, sauvegarde) :
`yamsclub.fr` (site), `api.yamsclub.fr` (serveur), `stats.yamsclub.fr` (Matomo). Mode d'emploi : `serveur/README.md`.

- **Base** : SQLite (`serveur/src/store.js`), documents rangés comme dans Firestore. Les règles d'accès sont dans `serveur/src/rules.js`
  (une fonction par collection) et testées cas par cas par `tests/regles.test.mjs` : toute nouvelle collection y ajoute ses règles et ses tests.
- **Côté appli** : `fb.js` imite le SDK Firebase compat (`firebase.firestore()`, `firebase.auth()`) : le code de l'appli s'écrit comme avant.
  `noel.js` utilise l'API REST de Firestore, servie à l'identique par le serveur (`serveur/src/fsrest.js`).
- **Comptes et jeu en ligne** : `auth/src/` (ancien Worker Cloudflare) est repris tel quel par le serveur (`serveur/src/cf.js` imite les
  Durable Objects, `serveur/src/d1.js` la base D1).
- **Statistiques** : Matomo sans cookie ; `gtag("event", nom, infos)` reste la façon d'envoyer un événement.
- **Mise en ligne** : chaque push sur `main` lance les tests puis `deploy.yml` (code envoyé, `docker compose up -d --build`). Administration : workflow « Administration (VPS) ».

## Charge du serveur (à lire avant toute nouveauté qui lit la base)

Plus de quota Firebase, mais un petit serveur (2 processeurs, 4 Go) pour tout le club : chaque lecture coûte du temps de calcul,
et une nouveauté qui relit tout sur chaque téléphone peut le saturer un soir d'affluence.

Incident du 1er déc. 2026 (encore sur Firebase) : le classement des dégâts de Noël relisait **tous** les coups (`noel_coups`) toutes les 2 min sur
chaque téléphone. Un seul téléphone resté sur l'accueil lisait ~12 000 documents par heure avec 400 coups. Corrigé en v141.

Règles :

1. **Chiffrer avant de proposer.** Pour chaque lecture : documents lus × fréquence × nombre de joueurs, aujourd'hui **et** quand les données auront grossi (fin de saison, 2 à 3 fois plus de joueurs). Donner ce chiffre avec la proposition.
2. **Jamais de relecture complète d'une collection qui grandit.** Lire seulement le nouveau (requête sur une date, cache sur le téléphone, comme `loadRank` dans `noel.js`), ou un seul document de totaux tenu par le serveur, ou une requête d'agrégation (`sum`, `count`).
3. **Pas de minuterie qui relit la base en fond.** Relire à l'ouverture de l'appli, à l'ouverture d'un écran ou après une action du joueur, avec un délai minimum (5 min pour ce qui n'est qu'affiché).
4. **Toujours une limite** (`limit()`) sur les requêtes de classement et de liste.
5. **Écouteurs (`onSnapshot`) seulement sur des documents ou requêtes petites et bornées** : chaque écriture fait relire l'écoute par le serveur, pour chaque téléphone qui écoute.

Le test `tests/lectures.py` compte les documents lus par un téléphone avec 400 coups de Noël en base.
Il bloque la mise en ligne si l'accueil ouvert 30 min dépasse 60 lectures, ou si la 2e ouverture de l'appli dépasse 80 lectures.
Toute nouvelle collection qui grandit doit y être ajoutée (des documents en base + vérifier qu'elle n'est pas relue en entier).

Saison Wanted (janvier 2027, `wanted.js`) : **aucune lecture en plus côté téléphone** (les primes sont lues dans le classement en ligne déjà chargé par `loadNRank`). Côté serveur, une lecture par joueur humain (`batchGet` de `classement_enligne`) à la fin de chaque partie en ligne classée d'une salle Wanted, soit 2 à 4 lectures par partie.

## Tests

`npm test` dans `tests/` (unitaires, règles, parcours, accueil, histoire, ordinateur, lectures, ménage), `npm test && node test/online-run.mjs`
dans `serveur/`, `node test/api.mjs` dans `auth/` (comptes). Chaque test de bout en bout lance son propre serveur avec une base neuve
(`tests/serveur_test.py`). Navigateur : `CHROME_BIN=<chemin de chromium>` si Playwright ne trouve pas le sien.

## Aucune mention de Claude

Rien sur GitHub ne doit mentionner Claude :
- **Branches** : jamais de préfixe `claude/`. Nommer la branche d'après son sujet, en minuscules avec des tirets (ex. `accueil-phrase`).
- **Commits** : au nom d'eltzarine uniquement (`eltzarine <eltzarine@users.noreply.github.com>`), sans ligne « Co-Authored-By », sans lien ni mention de session, et sans le mot « Claude » dans le message.
- **Pull requests** : ni dans le titre, ni dans la description (pas de « Generated with Claude Code »).
- **Fichiers** : ni dans les commentaires, ni dans la documentation, ni dans les textes affichés.

Seule exception : le code qui appelle une API ou un nom technique qui contient ce mot (ex. `window.claude`, un nom de modèle) reste tel quel.

## Version ordinateur

À partir de 1024 px de large (et 600 px de haut), l'appli passe en version ordinateur. En dessous, rien ne change : le téléphone reste la référence.

- **Styles** : un seul bloc `@media (min-width:1024px) and (min-height:600px)` à la fin des styles d'`index.html` (accueil, menu `.wrap.hub`, partie classique `.wrap.duo`, volets à droite) et un à la fin de `story/story.css` (tapis au centre, joueurs autour).
- **Code** : `isDesk()` (`index.html`) et `DESK` (`story/story.js`) utilisent les mêmes seuils. Ils servent seulement là où la mise en page ne suffit pas : colonnes du menu (`hubRow`), classement du mois ouvert (`rankPanelHTML`), tour toujours affiché à côté du tableau (`turnShown`), « Rejoindre » posé sur le bloc du milieu (`sheetOnMid`), réactions ouvertes en permanence (`#sRPanel`), bulles de réaction sous les cartes.
- **Souris et clavier** : `mouseWords()` remplace « tape / touche » par « clique » quand l'écran se pilote à la souris. Espace lance les dés, 1 à 5 garde un dé (de gauche à droite), Échap ferme un volet.
- **Pas de nouveau composant** : les mêmes cartes, grilles, volets et classements que sur téléphone, seulement replacés. Tout changement de l'écran de jeu doit être vérifié dans les deux tailles.
- **Tests** : `tests/ordinateur.py` (lancé par `npm test`) et, pour le jeu en ligne, `ECRAN=ordinateur python3 test/online_e2e.py` depuis `auth/` (même serveur de test).
