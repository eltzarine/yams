# Site eltzarine.github.io (rattrapage du déménagement)

Depuis que yamsclub.fr est le domaine du dépôt `yams`, GitHub redirige lui-même `eltzarine.github.io/yams/*`
vers yamsclub.fr, avant que le code de déménagement de l'appli puisse tourner. Les données gardées sur le téléphone
(session, invité, partie en cours, histoire, parties pas encore envoyées) restent sur l'origine `https://eltzarine.github.io`.

Ces fichiers vont dans un dépôt **eltzarine/eltzarine.github.io** (site utilisateur GitHub Pages, branche `main`, racine,
**sans** domaine personnalisé) : ses pages sont servies sur la même origine que l'ancienne appli, sans redirection.

- `recup.html` : lit les clés « yams… » et la session Firebase, repart sur yamsclub.fr avec `#demenagement=…`.
- `index.html` : renvoie la racine vers yamsclub.fr.

Côté appli (`index.html` du dépôt yams) : un téléphone qui arrive sur yamsclub.fr sans aucune clé « yams… » vérifie
que `recup.html` répond (marqueur `yams-recup-v1`), puis y fait un seul aller-retour. Jusqu'à fin février 2027.
