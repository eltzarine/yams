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

## Commits

Au nom d'eltzarine uniquement (`eltzarine <eltzarine@users.noreply.github.com>`), sans ligne « Co-Authored-By » ni mention de Claude ou de la session.
