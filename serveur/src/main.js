/* Serveur Yam's Club (VPS) : un seul processus Node derrière Caddy (https).
   - comptes : code par e-mail, Face ID, pseudo (code de auth/src/index.js, repris tel quel)
   - sessions des joueurs (src/auth.js), base de documents + règles (src/store.js, src/rules.js, src/dbapi.js)
   - jeu en ligne : salon et salles (auth/src/online.js, repris tel quel sur src/cf.js)
   - API REST Firestore minimale pour online.js et noel.js (src/fsrest.js)
   Configuration par variables d'environnement (voir serveur/README.md). */
import { menage, texte } from "./menage.js";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { WebSocketServer } from "ws";
import { d1 } from "./d1.js";
import { Namespace, doTables } from "./cf.js";
import { Store } from "./store.js";
import { loadKeys, Sessions, PROJECT, ISSUER } from "./auth.js";
import { fsRest } from "./fsrest.js";
import { dbApi } from "./dbapi.js";

const E = process.env;
const PORT = Number(E.PORT || 8080), HOST = E.HOST || "127.0.0.1";
const DATA = path.resolve(E.DATA_DIR || "./donnees");
const ROOT = path.resolve(new URL("../..", import.meta.url).pathname);
/* erreurs du serveur envoyées à Sentry (projet yams-club) en production seulement ; une DSN n'est pas un secret */
const SENTRY_PROD = "https://222b04fd035f5cb9f3208c118f35571e@o4512539758493696.ingest.de.sentry.io/4512566642540624";
const ORIGINS = String(E.ORIGINS || "https://yamsclub.fr").split(",").map(s => s.trim()).filter(Boolean);
fs.mkdirSync(DATA, { recursive: true });

/* ---------- base SQLite (un seul fichier) ---------- */
const db = new DatabaseSync(path.join(DATA, "yams.db"));
db.exec("PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;");
for (const f of fs.readdirSync(path.join(ROOT, "auth/migrations")).filter(f => f.endsWith(".sql")).sort()) db.exec(fs.readFileSync(path.join(ROOT, "auth/migrations", f), "utf8"));
doTables(db);
const store = new Store(db);
const keys = await loadKeys(DATA);
const sessions = new Sessions(db, keys);
/* mode test (TEST_ADMIN=1, jamais en production) : « Bearer owner » = administrateur, connexion d'un compte de test, compteur de lectures */
const TEST = E.TEST_ADMIN === "1";
if (TEST) { const isSvc = sessions.isService.bind(sessions); sessions.isService = async t => t === "owner" || isSvc(t); }
const lectures = { total: 0, par: {} };
const compte = (k, n) => { if (!TEST) return; n = Math.max(1, n | 0); lectures.total += n; lectures.par[k] = (lectures.par[k] || 0) + n; };
const rest = fsRest({ store, sessions }), api = dbApi({ store, compte });

/* ---------- code des comptes et du jeu en ligne (Cloudflare) ---------- */
const { default: worker, Lobby, Room } = await import(path.join(ROOT, "auth/src/index.js"));
const self = `http://127.0.0.1:${PORT}`;
const env = {
  DB: d1(db), FIREBASE_SERVICE_ACCOUNT: keys.serviceAccount, FIREBASE_PROJECT: PROJECT,
  ID_JWKS_URL: `${self}/auth/jwks`, ID_ISSUER: ISSUER,
  FS_BASE: E.FS_BASE || `${self}/v1`, FS_TOKEN_URL: E.FS_TOKEN_URL || `${self}/oauth2/token`, // remplaçables pour les tests (faux Firestore)
  ORIGINS: ORIGINS.join(","), RP_ID: E.RP_ID || "yamsclub.fr",
  BREVO_API_KEY: E.BREVO_API_KEY || "", MAIL_FROM: E.MAIL_FROM || "", MAIL_FROM_NAME: E.MAIL_FROM_NAME || "Yam's Club", SENTRY_DSN: E.SENTRY_DSN ?? ((E.RP_ID || "yamsclub.fr") === "yamsclub.fr" ? SENTRY_PROD : ""),
  ...(E.DEV_ECHO_CODE ? { DEV_ECHO_CODE: E.DEV_ECHO_CODE } : {}), ...(E.NET_SCALE ? { NET_SCALE: E.NET_SCALE } : {}),
  ...(E.NET_ORDER ? { NET_ORDER: E.NET_ORDER } : {}), ...(E.WANTED_DAY ? { WANTED_DAY: E.WANTED_DAY } : {}),
};
env.LOBBY = new Namespace("lobby", Lobby, db, env);
env.ROOM = new Namespace("room", Room, db, env);
env.LOBBY.resume(); env.ROOM.resume();
const ctx = { waitUntil: p => { Promise.resolve(p).catch(e => console.error("tâche", e)); }, passThroughOnException() { } };

/* ---------- utilitaires HTTP ---------- */
const clientIp = req => {
  const xf = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim(); // posé par Caddy
  /* adresse du joueur posée par Caddy : crue seulement si la requête vient de Caddy (même machine, ou réseau Docker avec TRUST_PROXY=1) */
  const proxy = ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress) || E.TRUST_PROXY === "1";
  return proxy && xf ? xf : req.socket.remoteAddress || "local";
};
const isLocal = req => ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress) && !req.headers["x-forwarded-for"];
function cors(req) {
  const o = req.headers.origin || "";
  return ORIGINS.includes(o) ? { "access-control-allow-origin": o, vary: "origin", "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "access-control-allow-headers": "content-type,authorization", "access-control-max-age": "86400" } : {};
}
function sendJson(res, status, data, h = {}) {
  const b = JSON.stringify(data);
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...h });
  res.end(b);
}
function readBody(req, max = 1_000_000) {
  return new Promise((ok, ko) => {
    const parts = []; let n = 0;
    req.on("data", c => { n += c.length; if (n > max) { ko(Object.assign(new Error("taille"), { status: 413, code: "taille" })); req.destroy(); } else parts.push(c); });
    req.on("end", () => ok(Buffer.concat(parts))); req.on("error", ko);
  });
}
const bearer = req => (/^Bearer (.+)$/.exec(req.headers.authorization || "") || [])[1];
function toRequest(req, body) {
  const h = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (v != null && !["cf-connecting-ip", "x-uid", "x-pseudo", "x-av", "x-w", "host"].includes(k)) h.set(k, Array.isArray(v) ? v.join(", ") : String(v));
  h.set("cf-connecting-ip", clientIp(req));
  return new Request(`http://${req.headers.host || "localhost"}${req.url}`, { method: req.method, headers: h, body: body && body.length && req.method !== "GET" && req.method !== "HEAD" ? body : undefined });
}
async function pipeResponse(r, res) {
  const h = {}; r.headers.forEach((v, k) => { h[k] = v; });
  res.writeHead(r.status, h); res.end(Buffer.from(await r.arrayBuffer()));
}

/* ---------- fichiers du site (tests et secours : en production, Caddy les sert) ---------- */
const STATIC = E.STATIC_DIR ? path.resolve(E.STATIC_DIR) : null;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json",
  ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav", ".woff2": "font/woff2", ".ico": "image/x-icon" };
function serveStatic(req, res, url) {
  let p = decodeURIComponent(url.pathname); if (p.endsWith("/")) p += "index.html";
  const f = path.join(STATIC, p); if (!f.startsWith(STATIC + path.sep) || f.startsWith(DATA)) return false;
  /* jamais le code du serveur, les tests ni les fichiers cachés (STATIC_DIR = racine du dépôt en local et en test) */
  if (/^\/(serveur|auth|tests|deploy|outils|node_modules)(\/|$)|\/\./.test(p)) return false;
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) return false;
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream", "cache-control": "no-cache" });
  fs.createReadStream(f).pipe(res); return true;
}

/* identités anonymes : 30 par adresse IP et par heure au plus */
const anonHits = new Map();
function anonOk(ip) { const h = Math.floor(Date.now() / 3600e3), k = ip + "|" + h, n = (anonHits.get(k) || 0) + 1; anonHits.set(k, n); if (anonHits.size > 5000) anonHits.clear(); return n <= 30; }

/* ---------- requêtes ---------- */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost"), c = cors(req);
  try {
    if (req.method === "OPTIONS" && (url.pathname === "/db" || url.pathname.startsWith("/auth/") || url.pathname.startsWith("/v1/")))
      { res.writeHead(c["access-control-allow-origin"] ? 204 : 403, c); return res.end(); }
    if (url.pathname === "/sante") return sendJson(res, 200, { ok: true, service: "yams", ws: wss.clients.size });
    if (url.pathname === "/auth/jwks") return sendJson(res, 200, { keys: [keys.jwk] });
    if (TEST && url.pathname === "/test/login" && req.method === "POST") {
      const b = JSON.parse(String(await readBody(req)) || "{}"), uid = String(b.uid), pseudo = b.pseudo ? String(b.pseudo) : null;
      db.prepare("INSERT INTO users(uid,email,created) VALUES(?,?,?) ON CONFLICT(uid) DO NOTHING").run(uid, uid.toLowerCase() + "@test.local", Math.floor(Date.now() / 1000));
      if (pseudo) db.prepare("UPDATE users SET pseudo=?,pseudo_norm=? WHERE uid=?").run(pseudo, pseudo.toLowerCase() + "#" + uid, uid);
      const { SignJWT, importPKCS8 } = await import("jose"), sa = JSON.parse(keys.serviceAccount);
      const token = await new SignJWT({ uid, claims: pseudo ? { pseudo } : {} }).setProtectedHeader({ alg: "RS256" }).setIssuer(sa.client_email).setSubject(sa.client_email)
        .setAudience("https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit").setIssuedAt().setExpirationTime("1h").sign(await importPKCS8(sa.private_key, "RS256"));
      return sendJson(res, 200, { token }, c);
    }
    if (TEST && url.pathname === "/test/lectures") { if (req.method === "POST") { lectures.total = 0; lectures.par = {}; } return sendJson(res, 200, lectures, c); }
    if (url.pathname === "/oauth2/token" && req.method === "POST") {
      if (!isLocal(req)) return sendJson(res, 403, { error: "local" });
      const form = new URLSearchParams(String(await readBody(req, 20000)));
      return sendJson(res, 200, await sessions.serviceToken(form.get("assertion")));
    }
    if (url.pathname.startsWith("/auth/") && req.method === "POST") {
      if (req.headers.origin && !c["access-control-allow-origin"]) return sendJson(res, 403, { ok: false, error: "origine" });
      const body = JSON.parse(String(await readBody(req, 20000)) || "{}");
      if (url.pathname === "/auth/token") return sendJson(res, 200, await sessions.exchange(body.token), c);
      if (url.pathname === "/auth/anon") { if (!anonOk(clientIp(req))) return sendJson(res, 429, { ok: false, error: "trop" }, c); return sendJson(res, 200, await sessions.anon(), c); }
      if (url.pathname === "/auth/refresh") return sendJson(res, 200, await sessions.refresh(body.refreshToken), c);
      if (url.pathname === "/auth/logout") { sessions.logout(body.refreshToken); return sendJson(res, 200, { ok: true }, c); }
      if (url.pathname === "/auth/forget") { const u = await sessions.verify(bearer(req)); if (!u) return sendJson(res, 401, { error: "session" }, c);
        if (u.uid.startsWith("a") || !sessions.pseudoOf(u.uid)) sessions.dropUser(u.uid); return sendJson(res, 200, { ok: true }, c); }
      return sendJson(res, 404, { error: "introuvable" }, c);
    }
    if (url.pathname === "/db" && req.method === "POST") {
      if (req.headers.origin && !c["access-control-allow-origin"]) return sendJson(res, 403, { error: "origine" });
      const user = await sessions.verify(bearer(req));
      const body = JSON.parse(String(await readBody(req)) || "{}");
      return sendJson(res, 200, api.http(user, body), c);
    }
    if (url.pathname.startsWith("/v1/")) {
      const body = req.method === "POST" || req.method === "PATCH" ? JSON.parse(String(await readBody(req)) || "{}") : {};
      const out = await rest(req, url, body);
      if (out) {
        if (TEST && req.method !== "PATCH" && req.method !== "DELETE") { const v = /:(\w+)$/.exec(url.pathname); const k = "rest:" + (v ? v[1] : "liste");
          compte(k, Array.isArray(out) ? out.filter(x => x && (x.document || x.found || x.result)).length : out.documents ? out.documents.length : 1); }
        return sendJson(res, 200, out, c);
      }
    }
    if (STATIC && req.method === "GET" && !["/", "/me", "/pseudo/check"].includes(url.pathname) && serveStatic(req, res, url)) return;
    if (STATIC && req.method === "GET" && url.pathname === "/" && !req.headers.origin && serveStatic(req, res, url)) return;
    /* tout le reste : routes des comptes (auth/src/index.js) */
    const body = req.method === "POST" ? await readBody(req, 25000) : null;
    return pipeResponse(await worker.fetch(toRequest(req, body), env, ctx), res);
  } catch (e) {
    if (e instanceof SyntaxError) return sendJson(res, 400, { ok: false, error: "requete" }, c);
    if (e && e.status) return sendJson(res, e.status, { ok: false, error: e.code || e.message }, c);
    console.error("erreur", e && e.stack || e);
    return sendJson(res, 500, { ok: false, error: "serveur" }, c);
  }
});

/* ---------- WebSockets : base en direct (/ws/db), salon et salles du jeu en ligne ---------- */
const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024, handleProtocols: p => p.has("yams") ? "yams" : false });
server.on("upgrade", async (req, sock, head) => {
  const url = new URL(req.url, "http://localhost");
  try {
    if (url.pathname === "/ws/db") {
      const o = req.headers.origin; if (o && !ORIGINS.includes(o)) { sock.end("HTTP/1.1 403 Forbidden\r\n\r\n"); return; }
      return wss.handleUpgrade(req, sock, head, ws => api.socket(ws, t => sessions.verify(t)));
    }
    if (url.pathname === "/ws/lobby" || url.pathname === "/ws/room") {
      const r = await worker.fetch(toRequest(req, null), env, ctx);
      if (r.status !== 101 || !r.webSocket) { sock.end(`HTTP/1.1 ${r.status} ${http.STATUS_CODES[r.status] || ""}\r\nconnection: close\r\n\r\n`); return; }
      const peer = r.webSocket.peer;
      return wss.handleUpgrade(req, sock, head, ws => { if (peer.owner) peer.owner.bind(peer, ws); else ws.close(1011, "salle"); });
    }
    sock.end("HTTP/1.1 404 Not Found\r\n\r\n");
  } catch (e) { console.error("websocket", e); try { sock.end("HTTP/1.1 500 Internal Server Error\r\n\r\n"); } catch (_) { } }
});

/* ---------- ménage régulier ---------- */
setInterval(() => { try { store.sweep(); env.ROOM.sweep(); } catch (e) { console.error("ménage", e); } }, 10 * 60e3).unref();
setInterval(() => { try { const b = menage(db, { notify: c => store.notify(c) }); if (Object.values(b).some(Boolean)) console.log(texte(b)); } catch (e) { console.error("ménage", e); } }, 3600e3).unref();
setInterval(() => { try { sessions.cleanup(); } catch (e) { } }, 6 * 3600e3).unref();
/* liens morts : un ping toutes les 30 s */
setInterval(() => { for (const ws of wss.clients) { if (ws.dead) { ws.terminate(); continue; } ws.dead = true; try { ws.ping(); } catch (e) { } } }, 30e3).unref();
wss.on("connection", ws => { ws.on("pong", () => { ws.dead = false; }); });

server.listen(PORT, HOST, () => console.log(`yams : http://${HOST}:${PORT} (données : ${DATA})`));
const stop = () => { server.close(); try { db.close(); } catch (e) { } process.exit(0); };
process.on("SIGTERM", stop); process.on("SIGINT", stop);
export { server, db, store, sessions };
