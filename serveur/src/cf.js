/* Équivalent Node des objets Cloudflare utilisés par le jeu en ligne (auth/src/online.js) :
   DurableObject (stockage persistant dans SQLite, alarmes, WebSockets avec pièce jointe), WebSocketPair,
   et Response avec le statut 101 (passage en WebSocket). Un seul processus : chaque objet (le salon, chaque salle)
   existe une fois en mémoire et traite ses événements un par un, comme chez Cloudflare. */

export class DurableObject {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }
}

/* ---------- Response qui accepte 101 (le serveur HTTP fait ensuite le passage en WebSocket) ---------- */
const NativeResponse = globalThis.Response;
class Resp extends NativeResponse {
  constructor(body, init = {}) {
    if (init && init.status === 101) {
      super(null, { ...init, status: 200 });
      Object.defineProperty(this, "status", { value: 101 });
      this.webSocket = init.webSocket || null;
    } else super(body, init);
  }
}
globalThis.Response = Resp;

/* ---------- WebSocket côté serveur ---------- */
export class ServerSocket {
  constructor() { this.readyState = 0; this.real = null; this.out = []; this.att = null; this.tags = []; this.owner = null; }
  attach(real) {
    this.real = real;
    for (const m of this.out) { try { real.send(m); } catch (e) { } }
    this.out = [];
  }
  send(m) {
    if (this.readyState !== 1) throw new Error("fermée");
    if (this.real) this.real.send(m); else this.out.push(m);
  }
  close(code, reason) {
    if (this.readyState >= 2) return;
    this.readyState = 3;
    try { this.real && this.real.close(code || 1000, reason || ""); } catch (e) { }
    if (this.owner) this.owner._drop(this);
  }
  serializeAttachment(v) { this.att = v == null ? null : JSON.parse(JSON.stringify(v)); }
  deserializeAttachment() { return this.att == null ? null : JSON.parse(JSON.stringify(this.att)); }
}
export class WebSocketPair {
  constructor() {
    const server = new ServerSocket(), client = { peer: server };
    this[0] = client; this[1] = server;
  }
}
globalThis.WebSocketPair = WebSocketPair;

/* ---------- stockage et alarmes ---------- */
function storage(db, ns, id, obj) {
  const kv = { get: db.prepare("SELECT val FROM do_kv WHERE ns=? AND id=? AND key=?"),
    put: db.prepare("INSERT INTO do_kv(ns,id,key,val) VALUES(?,?,?,?) ON CONFLICT(ns,id,key) DO UPDATE SET val=excluded.val"),
    del: db.prepare("DELETE FROM do_kv WHERE ns=? AND id=? AND key=?"),
    delAll: db.prepare("DELETE FROM do_kv WHERE ns=? AND id=?"),
    alarmGet: db.prepare("SELECT at FROM do_alarm WHERE ns=? AND id=?"),
    alarmSet: db.prepare("INSERT INTO do_alarm(ns,id,at) VALUES(?,?,?) ON CONFLICT(ns,id) DO UPDATE SET at=excluded.at"),
    alarmDel: db.prepare("DELETE FROM do_alarm WHERE ns=? AND id=?") };
  return {
    async get(k) { const r = kv.get.get(ns, id, k); return r ? JSON.parse(r.val) : undefined; },
    async put(k, v) { kv.put.run(ns, id, k, JSON.stringify(v)); },
    async delete(k) { kv.del.run(ns, id, k); return true; },
    async deleteAll() { kv.delAll.run(ns, id); kv.alarmDel.run(ns, id); obj._timer(null); },
    async getAlarm() { const r = kv.alarmGet.get(ns, id); return r ? Number(r.at) : null; },
    async setAlarm(t) { t = Number(t instanceof Date ? t.getTime() : t); kv.alarmSet.run(ns, id, t); obj._timer(t); },
    async deleteAlarm() { kv.alarmDel.run(ns, id); obj._timer(null); },
  };
}

class Instance {
  constructor(ns, id) {
    this.ns = ns; this.id = id; this.sockets = new Set(); this.queue = Promise.resolve(); this.tm = null;
    const self = this;
    this.ctx = {
      id: { toString: () => id, name: id },
      storage: storage(ns.db, ns.name, id, this),
      acceptWebSocket(ws, tags) { ws.readyState = 1; ws.tags = tags || []; ws.owner = self; self.sockets.add(ws); },
      getWebSockets(tag) { return [...self.sockets].filter(w => w.readyState === 1 && (!tag || w.tags.includes(tag))); },
      blockConcurrencyWhile(fn) { const p = self.queue.then(() => fn()); self.queue = p.catch(() => { }); return p; },
      waitUntil() { },
    };
    this.obj = new ns.cls(this.ctx, ns.env);
  }
  /* événements traités un par un (fetch, messages, fermetures, alarmes) */
  run(fn) { const p = this.queue.then(fn); this.queue = p.catch(e => console.error(`[${this.ns.name}:${this.id}]`, e && e.stack || e)); return p; }
  _timer(t) {
    if (this.tm) { clearTimeout(this.tm); this.tm = null; }
    if (t == null) return;
    this.tm = setTimeout(() => {
      this.tm = null;
      this.run(async () => { this.ctx.storage && this.ns.db.prepare("DELETE FROM do_alarm WHERE ns=? AND id=? AND at<=?").run(this.ns.name, this.id, Date.now() + 5);
        if (this.obj.alarm) await this.obj.alarm(); });
    }, Math.max(0, Math.min(t - Date.now(), 2 ** 31 - 1)));
  }
  _drop(ws) { this.sockets.delete(ws); }
  /* branché par le serveur HTTP une fois le passage en WebSocket fait */
  bind(server, real) {
    server.attach(real);
    real.on("message", (data, isBin) => {
      if (server.readyState !== 1) return;
      const msg = isBin ? data : data.toString();
      this.run(() => this.obj.webSocketMessage && this.obj.webSocketMessage(server, msg));
    });
    const gone = (code, reason) => {
      const was = server.readyState; server.readyState = 3; this.sockets.delete(server);
      if (was === 1) this.run(() => this.obj.webSocketClose && this.obj.webSocketClose(server, code || 1006, String(reason || ""), code === 1000));
    };
    real.on("close", (code, reason) => gone(code, reason));
    real.on("error", () => { if (server.readyState === 1) { server.readyState = 3; this.sockets.delete(server); this.run(() => this.obj.webSocketError ? this.obj.webSocketError(server) : this.obj.webSocketClose && this.obj.webSocketClose(server, 1006, "erreur", false)); } });
  }
}

/* Espace de noms (env.LOBBY, env.ROOM) : get(idFromName(x)) renvoie l'objet lui-même, ses méthodes s'appellent directement */
export class Namespace {
  constructor(name, cls, db, env) { this.name = name; this.cls = cls; this.db = db; this.env = env; this.live = new Map(); }
  idFromName(n) { return String(n); }
  instance(id) {
    let it = this.live.get(id);
    if (!it) { it = new Instance(this, id); this.live.set(id, it); }
    return it;
  }
  get(id) {
    const it = this.instance(String(id)), o = it.obj;
    return new Proxy(o, { get: (t, k) => k === "fetch" ? (req => it.run(() => t.fetch(req))) : (typeof t[k] === "function" ? t[k].bind(t) : t[k]) });
  }
  /* au démarrage : les objets qui avaient une alarme en attente (parties en cours) reprennent */
  resume() {
    for (const r of this.db.prepare("SELECT id,at FROM do_alarm WHERE ns=?").all(this.name)) this.instance(r.id)._timer(Number(r.at));
  }
  /* une salle finie et vide n'a plus besoin d'être gardée en mémoire */
  sweep() {
    for (const [id, it] of this.live) if (!it.sockets.size && !it.tm && id !== "main") this.live.delete(id);
  }
}

export function doTables(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS do_kv (ns TEXT NOT NULL, id TEXT NOT NULL, key TEXT NOT NULL, val TEXT NOT NULL, PRIMARY KEY(ns,id,key));
CREATE TABLE IF NOT EXISTS do_alarm (ns TEXT NOT NULL, id TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(ns,id));`);
}
