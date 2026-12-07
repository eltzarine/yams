/* Serveur Yam's Club (VPS) : un seul processus Node derrière Caddy (https).
   - comptes : code par e-mail, Face ID, pseudo (code de auth/src/index.js, repris tel quel)
   - sessions des joueurs (src/auth.js), base de documents + règles (src/store.js, src/rules.js, src/dbapi.js)
   - jeu en ligne : salon et salles (auth/src/online.js, repris tel quel sur src/cf.js)
   - API REST Firestore minimale pour online.js et noel.js (src/fsrest.js)
   Configuration par variables d'environnement (voir serveur/README.md). */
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
const rest = fsRest({ store, sessions }), api = dbApi({ store });

/* ---------- code des comptes et du jeu en ligne (Cloudflare) ---------- */
const { default: worker, Lobby, Room } = await import(path.join(ROOT, "auth/src/index.js"));
const self = `http://127.0.0.1:${PORT}`;
const env = {
  DB: d1(db), FIREBASE_SERVICE_ACCOUNT: keys.serviceAccount, FIREBASE_PROJECT: PROJECT,
  ID_JWKS_URL: `${self}/auth/jwks`, ID_ISSUER: ISSUER,
  FS_BASE: E.FS_BASE || `${self}/v1`, FS_TOKEN_URL: E.FS_TOKEN_URL || `${self}/oauth2/token`, // remplaçables pour les tests (faux Firestore)
  ORIGINS: ORIGINS.join(","), RP_ID: E.RP_ID || "yamsclub.fr",
  BREVO_API_KEY: E.BREVO_API_KEY || "", MAIL_FROM: E.MAIL_FROM || "", MAIL_FROM_NAME: E.MAIL_FROM_NAME || "Yam's Club",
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
  return (req.socket.remoteAddress === "127.0.0.1" || req.socket.remoteAddress === "::1") && xf ? xf : req.socket.remoteAddress || "local";
};
const isLocal = req => ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress) && !req.headers["x-forwarded-for"];
function cors(req) {
  const o = req.headers.origin || "";
  return ORIGINS.includes(o) ? { "access-control-allow-origin": o, vary: "origin", "access-control-allow-methods": "GET,POST,OPTIONS",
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
  const f = path.join(STATIC, p); if (!f.startsWith(STATIC)) return false;
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) return false;
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream", "cache-control": "no-cache" });
  fs.createReadStream(f).pipe(res); return true;
}

/* ---------- requêtes ---------- */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost"), c = cors(req);
  try {
    if (req.method === "OPTIONS" && (url.pathname === "/db" || url.pathname.startsWith("/auth/") || url.pathname.startsWith("/v1/")))
      { res.writeHead(c["access-control-allow-origin"] ? 204 : 403, c); return res.end(); }
    if (url.pathname === "/sante") return sendJson(res, 200, { ok: true, service: "yams", ws: wss.clients.size });
    if (url.pathname === "/auth/jwks") return sendJson(res, 200, { keys: [keys.jwk] });
    if (url.pathname === "/oauth2/token" && req.method === "POST") {
      if (!isLocal(req)) return sendJson(res, 403, { error: "local" });
      const form = new URLSearchParams(String(await readBody(req, 20000)));
      return sendJson(res, 200, await sessions.serviceToken(form.get("assertion")));
    }
    if (url.pathname.startsWith("/auth/") && req.method === "POST") {
      if (req.headers.origin && !c["access-control-allow-origin"]) return sendJson(res, 403, { ok: false, error: "origine" });
      const body = JSON.parse(String(await readBody(req, 20000)) || "{}");
      if (url.pathname === "/auth/token") return sendJson(res, 200, await sessions.exchange(body.token), c);
      if (url.pathname === "/auth/refresh") return sendJson(res, 200, await sessions.refresh(body.refreshToken), c);
      if (url.pathname === "/auth/logout") { sessions.logout(body.refreshToken); return sendJson(res, 200, { ok: true }, c); }
      if (url.pathname === "/auth/forget") { const u = await sessions.verify(bearer(req)); if (!u) return sendJson(res, 401, { error: "session" }, c);
        if (!sessions.pseudoOf(u.uid)) sessions.dropUser(u.uid); return sendJson(res, 200, { ok: true }, c); }
      return sendJson(res, 404, { error: "introuvable" }, c);
    }
    if (url.pathname === "/db" && req.method === "POST") {
      if (req.headers.origin && !c["access-control-allow-origin"]) return sendJson(res, 403, { error: "origine" });
      const user = await sessions.verify(bearer(req));
      const body = JSON.parse(String(await readBody(req)) || "{}");
      return sendJson(res, 200, api.http(user, body), c);
    }
    if (url.pathname.startsWith("/v1/")) {
      const body = req.method === "POST" ? JSON.parse(String(await readBody(req)) || "{}") : {};
      const out = await rest(req, url, body);
      if (out) return sendJson(res, 200, out, c);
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
setInterval(() => { try { sessions.cleanup(); } catch (e) { } }, 6 * 3600e3).unref();
/* liens morts : un ping toutes les 30 s */
setInterval(() => { for (const ws of wss.clients) { if (ws.dead) { ws.terminate(); continue; } ws.dead = true; try { ws.ping(); } catch (e) { } } }, 30e3).unref();
wss.on("connection", ws => { ws.on("pong", () => { ws.dead = false; }); });

server.listen(PORT, HOST, () => console.log(`yams : http://${HOST}:${PORT} (données : ${DATA})`));
const stop = () => { server.close(); try { db.close(); } catch (e) { } process.exit(0); };
process.on("SIGTERM", stop); process.on("SIGINT", stop);
export { server, db, store, sessions };
