# Consignes de développement — Yam's Club

## Budget de lectures Firestore (à lire avant toute nouveauté qui lit la base)

Le projet Firebase est sur l'offre gratuite : **50 000 lectures par jour pour tout le club**, remises à zéro à minuit heure du Pacifique (9h à Paris).
Quand le quota est épuisé, les classements, l'historique, les parties classiques par QR code et les invitations ne marchent plus jusqu'au lendemain.

Incident du 1er déc. 2026 : le classement des dégâts de Noël relisait **tous** les coups (`noel_coups`) toutes les 2 min sur chaque téléphone.
Un seul téléphone resté sur l'accueil lisait ~12 000 documents par heure avec 400 coups. Quota épuisé à 19h40. Corrigé en v141.

Règles :

1. **Chiffrer avant de proposer.** Pour chaque lecture : documents lus × fréquence × nombre de joueurs, aujourd'hui **et** quand les données auront grossi (fin de saison, 2 à 3 fois plus de joueurs). Donner ce chiffre avec la proposition.
2. **Jamais de relecture complète d'une collection qui grandit.** Lire seulement le nouveau (requête sur une date, cache sur le téléphone, comme `loadRank` dans `noel.js`), ou un seul document de totaux tenu par le serveur, ou une requête d'agrégation (`sum`, `count` : 1 lecture par tranche de 1 000 documents).
3. **Pas de minuterie qui relit la base en fond.** Relire à l'ouverture de l'appli, à l'ouverture d'un écran ou après une action du joueur, avec un délai minimum (5 min pour ce qui n'est qu'affiché).
4. **Toujours une limite** (`limit()`) sur les requêtes de classement et de liste.
5. **Écouteurs (`onSnapshot`) seulement sur des documents ou requêtes petites et bornées** : chaque document qui change est relu par chaque téléphone qui écoute.
6. **Rester sous ~20 % du quota gratuit** (10 000 lectures par jour) pour garder de la marge les soirs de forte affluence.
7. **Après la mise en ligne**, regarder le lendemain la courbe des lectures (console Firebase → Firestore → Utilisation).

Le test `tests/lectures.py` compte les documents lus par un téléphone (SDK et REST) avec 400 coups de Noël en base.
Il bloque la mise en ligne si l'accueil ouvert 30 min dépasse 60 lectures, ou si la 2e ouverture de l'appli dépasse 80 lectures.
Toute nouvelle collection qui grandit doit y être ajoutée (des documents en base + vérifier qu'elle n'est pas relue en entier).

Saison Wanted (janvier 2027, `wanted.js`) : **aucune lecture en plus côté téléphone** (les primes sont lues dans le classement en ligne déjà chargé par `loadNRank`). Côté serveur, une lecture par joueur humain (`batchGet` de `classement_enligne`) à la fin de chaque partie en ligne classée d'une salle Wanted, soit 2 à 4 lectures par partie.

## Commits

Au nom d'eltzarine uniquement (`eltzarine <eltzarine@users.noreply.github.com>`), sans ligne « Co-Authored-By » ni mention de Claude ou de la session.

## Version ordinateur

À partir de 1024 px de large (et 600 px de haut), l'appli passe en version ordinateur. En dessous, rien ne change : le téléphone reste la référence.

- **Styles** : un seul bloc `@media (min-width:1024px) and (min-height:600px)` à la fin des styles d'`index.html` (accueil, menu `.wrap.hub`, partie classique `.wrap.duo`, volets à droite) et un à la fin de `story/story.css` (tapis au centre, joueurs autour).
- **Code** : `isDesk()` (`index.html`) et `DESK` (`story/story.js`) utilisent les mêmes seuils. Ils servent seulement là où la mise en page ne suffit pas : colonnes du menu (`hubRow`), classement du mois ouvert (`rankPanelHTML`), tour toujours affiché à côté du tableau (`turnShown`), « Rejoindre » posé sur le bloc du milieu (`sheetOnMid`), réactions ouvertes en permanence (`#sRPanel`), bulles de réaction sous les cartes.
- **Souris et clavier** : `mouseWords()` remplace « tape / touche » par « clique » quand l'écran se pilote à la souris. Espace lance les dés, 1 à 5 garde un dé (de gauche à droite), Échap ferme un volet.
- **Pas de nouveau composant** : les mêmes cartes, grilles, volets et classements que sur téléphone, seulement replacés. Tout changement de l'écran de jeu doit être vérifié dans les deux tailles.
- **Tests** : `tests/ordinateur.py` (lancé par `npm test`) et, pour le jeu en ligne, `ECRAN=ordinateur python3 test/online_e2e.py` depuis `auth/`.
