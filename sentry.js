/* Signalement des erreurs à Sentry (projet yams-club, données en Europe), sans le SDK de 70 ko.
   Seulement sur yamsclub.fr : ni en local, ni pendant les tests, ni sur l'ancienne adresse.
   Aucune donnée de joueur : ni pseudo, ni compte, ni adresse IP (Sentry la jette), ni paramètres d'adresse.
   Au plus 10 erreurs par ouverture de l'appli, chaque erreur identique n'est envoyée qu'une fois.
   Aucune lecture Firestore. */
(function () {
  var DSN = "https://222b04fd035f5cb9f3208c118f35571e@o4512539758493696.ingest.de.sentry.io/4512566642540624";
  if (!/^(www\.)?yamsclub\.fr$/.test(location.hostname)) return;
  var m = DSN.match(/^https:\/\/([^@]+)@([^/]+)\/(\d+)$/);
  var URL_ENV = "https://" + m[2] + "/api/" + m[3] + "/envelope/?sentry_key=" + m[1] + "&sentry_version=7";
  var vus = {}, envoyes = 0;
  /* Bruits du navigateur, sans effet pour le joueur : boucle de ResizeObserver (avertissement de Chrome/Safari),
     contexte WebGL des dés perdu quand iOS met l'appli en veille (le moteur des dés le rétablit seul au retour). */
  var BRUITS = /ResizeObserver loop|Unable to create (vertex|index) buffer|WebGL context (was )?lost/i;
  function id() { var s = ""; for (var i = 0; i < 32; i++) s += "0123456789abcdef"[Math.random() * 16 | 0]; return s; }
  function pile(err) {
    var st = err && err.stack ? String(err.stack).split("\n") : [];
    var frames = [];
    st.forEach(function (l) {
      var r = l.match(/(?:at\s+(?:(.*?)\s+\()?|^(.*?)@)(.*?):(\d+):(\d+)\)?\s*$/);
      if (r) frames.push({ function: r[1] || r[2] || "?", filename: r[3].split("?")[0], lineno: +r[4], colno: +r[5], in_app: r[3].indexOf(location.origin) === 0 });
    });
    return frames.reverse(); /* Sentry veut l'appel le plus récent en dernier */
  }
  function envoyer(type, valeur, err) {
    if (BRUITS.test(String(valeur))) return;
    var cle = type + "|" + valeur;
    if (vus[cle] || envoyes >= 10) return;
    vus[cle] = 1; envoyes++;
    var ev = {
      event_id: id(), timestamp: Date.now() / 1000, platform: "javascript", level: "error",
      release: (typeof PAGE_VERSION === "string" && /^v\d+$/.test(PAGE_VERSION)) ? "yams@" + PAGE_VERSION : undefined,
      environment: "production",
      request: { url: location.origin + location.pathname, headers: { "User-Agent": navigator.userAgent } },
      tags: { service: "appli", installee: String(!!(window.matchMedia && matchMedia("(display-mode: standalone)").matches) || !!navigator.standalone) },
      exception: { values: [{ type: type, value: String(valeur).slice(0, 500), stacktrace: { frames: pile(err) } }] }
    };
    var corps = JSON.stringify({ event_id: ev.event_id, sent_at: new Date().toISOString() }) + "\n" + JSON.stringify({ type: "event" }) + "\n" + JSON.stringify(ev);
    try { fetch(URL_ENV, { method: "POST", body: corps, keepalive: true, mode: "no-cors" }).catch(function () {}); } catch (e) { /* jamais d'erreur à cause du signalement */ }
  }
  window.addEventListener("error", function (e) {
    if (!e.error && !e.message) return; /* image ou script introuvable : pas une erreur de code */
    if (e.message === "Script error." || e.message === "Script error") return; /* script d'un autre site, sans détail */
    envoyer((e.error && e.error.name) || "Error", e.message || String(e.error), e.error);
  });
  window.addEventListener("unhandledrejection", function (e) {
    var r = e.reason;
    if (r && r.name === "AbortError") return;
    envoyer((r && r.name) || "UnhandledRejection", (r && r.message) || String(r), r);
  });
  window.yamsSignaler = function (err) { envoyer((err && err.name) || "Error", (err && err.message) || String(err), err); };
})();
