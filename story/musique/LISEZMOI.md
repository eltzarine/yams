# Musiques de l'histoire (Nico au Parvis)

Composées et synthétisées pour le Yam's Club (guitares, basse et batterie générées par programme) : aucune reprise ni échantillon extérieur, donc libres de droit.

- `entree.mp3` : riff joué à l'écran VS.
- `match.mp3` : boucle de 30 s pendant le match. Le fichier contient 1 s de fin de boucle avant et 1 s de début après : on boucle de 1 s à 31 s, ce qui reste sans couture même si le décodeur décale un peu le début.
- `victoire.mp3`, `defaite.mp3` : fins de match.

## Noël (le Faux Père Noël, décembre) — dossier `noel/`

Synthétisées par programme (onde carrée 8-bit, basse triangle, grelots, glockenspiel), même découpage que ci-dessus.
Mélodies du domaine public : *Jingle Bells* (J. L. Pierpont, 1857) pour l'entrée et le match, *We Wish You a Merry Christmas* (traditionnel) pour la victoire.

## Western (saison Wanted, janvier 2027) — dossier `western/`

Composées et synthétisées par programme (`western/compose.py` : guitare twang en Karplus-Strong, sifflet, harmonica, basse au galop, bois et coup de fouet), mélodies originales : libres de droit.
Jouées dans les parties en ligne d'une salle Wanted (ou quand la saison, ou son aperçu, est ouverte sur le téléphone). Même découpage que ci-dessus (boucle de 1 s à 31 s, 128 bpm).
`duel.mp3` : musique de la présentation de la saison (le duel des deux cowboys, `duel()` dans wanted.js), calée sur l'animation : marche, face à face, coup de feu à 2,7 s, étoile ramassée à 4,7 s, fanfare ; la boucle du match suit en fond jusqu'à la fermeture.

## Noël d'horreur (phase 2 : le Père Noël colosse) — dossier `noel-horreur/`

Synthétisées par programme (`noel-horreur/compose.py` : 8-bit, boîte à musique désaccordée, nappe grave, battements de cœur, cloches dissonantes, grognement), sans échantillon.
Mélodie du domaine public : *Jingle Bells* (J. L. Pierpont, 1857), passée en do mineur. Jouées dans les combats contre le colosse. Même découpage (boucle de 1 s à 31 s, 128 bpm).
`rage.mp3` : musique de l'animation de la transformation (`showRage()` dans index.html), calée dessus : Jingle Bells en 8-bit, la bande ralentit au K.O. (1,5 s), piqûre (2,9 s), cœur qui s'emballe, impact de la transformation (4,3 s), grognement, puis l'air en mineur ; la boucle du match suit en fond.
