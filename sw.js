/* Yam's Club — service worker (installation + hors connexion) */
const VERSION = "yams-v186";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./qrcode.js",
  "./avatars.js",
  "./noel.js",
  "./wanted.js",
  "./fb.js",
  "./logo-noel.webp",
  "./jsqr.js",
  "./webauthn.js",
  "./sentry.js",
  "./logo-yams-club.webp",
  "./piste.webp",
  "./ciel-etoiles.svg",
  "./neige-fine.svg",
  "./neige.svg",
  "./des-chargement.webp",
  "./story/story.css",
  "./story/story.js",
  "./story/parvis.png",
  "./story/nico_sprite.png",
  "./story/nico_head_sprite.png",
  "./story/eglise.webp",
  "./story/bruno_sprite.png",
  "./story/bruno_head_sprite.png",
  "./story/noel_sprite.png",
  "./story/noel_head_sprite.png",
  "./story/noel_stage.png",
  "./story/western_stage.png",
  "./story/pistolero_sprite.png",
  "./story/pistolero_head.png",
  "./story/gringo_sprite.png",
  "./story/gringo_head.png",
  "./story/noel_colosse.png",
  "./story/noel_colosse_head.png",
  "./story/noel_vrai_head.png",
  "./story/fin_traineau.png",
  "./story/intro_vrai.png",
  "./story/intro_voleur.png",
  "./story/intro_ko.png",
  "./story/intro_costume.png",
  "./story/intro_poele.png",
  "./story/musique/entree.mp3",
  "./story/musique/match.mp3",
  "./story/musique/victoire.mp3",
  "./story/musique/defaite.mp3",
  "./story/musique/eglise/entree.mp3",
  "./story/musique/eglise/match.mp3",
  "./story/musique/eglise/victoire.mp3",
  "./story/musique/eglise/defaite.mp3",
  "./story/musique/noel/entree.mp3",
  "./story/musique/noel/match.mp3",
  "./story/musique/noel/victoire.mp3",
  "./story/musique/noel/defaite.mp3",
  "./story/musique/noel-horreur/entree.mp3",
  "./story/musique/noel-horreur/match.mp3",
  "./story/musique/noel-horreur/victoire.mp3",
  "./story/musique/noel-horreur/defaite.mp3",
  "./story/musique/noel-horreur/rage.mp3",
  "./story/musique/western/entree.mp3",
  "./story/musique/western/match.mp3",
  "./story/musique/western/victoire.mp3",
  "./story/musique/western/defaite.mp3",
  "./story/musique/western/duel.mp3",
  "./story/voix/ready-fight.mp3",
  "./story/voix/your-turn.mp3",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png"
];
// Fichiers externes gardés en cache pour jouer sans réseau
const CDN = ["https://fonts.googleapis.com/", "https://fonts.gstatic.com/"];

self.addEventListener("install", event => {
  // pas de skipWaiting ici : la nouvelle version attend qu'on touche « Mettre à jour »
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(SHELL.map(u => new Request(u, { cache: "reload" })))));
});

self.addEventListener("message", event => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Cache d'abord, mis à jour en arrière-plan
function staleWhileRevalidate(event, request) {
  return caches.open(VERSION).then(cache =>
    cache.match(request).then(hit => {
      const network = fetch(request).then(res => {
        if (res.ok || res.type === "opaque") cache.put(request, res.clone());
        return res;
      });
      if (hit) { event.waitUntil(network.catch(() => {})); return hit; }
      return network;
    })
  );
}

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Page : toujours la version installée ; la nouvelle n'arrive qu'en touchant « Mettre à jour »
  if (req.mode === "navigate") {
    // pages légales : vraies pages du site, pas l'appli
    if (/\/(mentions-legales|donnees-personnelles|cgu)\/?$/.test(url.pathname)) return;
    event.respondWith(
      caches.open(VERSION).then(c => c.match("./index.html")).then(hit => hit || fetch(req))
    );
    return;
  }

  // Fichiers de l'appli : ceux de la version installée
  if (url.origin === self.location.origin) {
    event.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req)));
    return;
  }

  // SDK Firebase et polices
  if (CDN.some(p => req.url.startsWith(p))) {
    event.respondWith(staleWhileRevalidate(event, req));
  }
  // Le reste (base Firestore, Analytics) passe directement par le réseau
});
