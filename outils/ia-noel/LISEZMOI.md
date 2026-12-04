# IA du Faux Père Noël (story/story.js, `NIA`)

Recalcul de la table `NIA_LO` / `NIA_T` si les règles par défaut changent (prime, full, suites, Yam's) :

1. `gcc -O3 -o dp dp.c -lm && ./dp` : stratégie optimale exacte (5 s), écrit `V.bin` (espérance des points restants pour chaque feuille : 13 cases × total du haut). Espérance de départ : 247,3 points.
2. `python3 fit.py` : résume `V.bin` en 7 valeurs pour les cases du bas + une table (cases du haut libres × total du haut) dans `fit.json`. Le jeu obtenu reste à ~1 point de l'optimal.
3. `node enc.js` : écrit `table.txt` (la chaîne `NIA_T`) et affiche `NIA_LO`, à recopier dans story.js.

Le test « Père Noël : joue fort » de `tests/unitaires.test.mjs` vérifie la moyenne sur 150 parties.
