/* Ancienne adresse du Yam's Club (eltzarine.github.io/yams) : ce service worker remplace celui de l'appli installée.
   Il efface l'ancienne version gardée sur le téléphone, envoie chaque page ouverte vers yamsclub.fr puis se retire. */
self.addEventListener("install", () => self.skipWaiting());
const cible = u => { const x = new URL(u); return "https://yamsclub.fr/" + x.pathname.replace(/^\/yams\/?/, "") + x.search + x.hash; };
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) await caches.delete(k);
  await self.clients.claim();
  for (const c of await self.clients.matchAll({ type: "window" })) { try { await c.navigate(cible(c.url)); } catch (_) { } }
  await self.registration.unregister();
})()));
self.addEventListener("fetch", e => { if (e.request.mode === "navigate") e.respondWith(Response.redirect(cible(e.request.url), 302)); });
