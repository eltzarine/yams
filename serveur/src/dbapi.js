/* Accès de l'appli à la base (remplace le SDK Firestore côté serveur) :
   - POST /db : { op: "get", path } | { op: "query", coll, where, orderBy, limit } | { op: "commit", writes }
   - WebSocket /ws/db : écoutes en direct d'un document ou d'une requête (bornée), poussées à chaque changement.
   Session : en-tête Authorization (HTTP) ou message { t: "auth", token } (WebSocket). Les règles s'appliquent à tout. */
import { validDocPath, validCollPath, collOf, idOf } from "./store.js";
import { canRead, canList, canWrite } from "./rules.js";

const MAX_LIMIT = 1000, MAX_SUBS = 60;
export const err = (status, code) => Object.assign(new Error(code), { status, code });

function cleanQuery(q) {
  if (!q || !validCollPath(q.coll)) throw err(400, "invalid-argument");
  const where = Array.isArray(q.where) ? q.where.slice(0, 10) : [], orderBy = Array.isArray(q.orderBy) ? q.orderBy.slice(0, 4) : [];
  for (const w of where) if (!Array.isArray(w) || typeof w[0] !== "string" || !["==", "<", "<=", ">", ">=", "!=", "in", "array-contains"].includes(w[1])) throw err(400, "invalid-argument");
  for (const o of orderBy) if (!Array.isArray(o) || typeof o[0] !== "string" || !["asc", "desc"].includes(o[1] || "asc")) throw err(400, "invalid-argument");
  const limit = Math.max(0, Math.min(Number(q.limit) || MAX_LIMIT, MAX_LIMIT));
  return { coll: q.coll, where, orderBy, limit };
}
const out = d => ({ id: idOf(d.path), path: d.path, data: d.data });

export function dbApi({ store, compte = () => { } }) {
  function get(user, path) {
    if (!validDocPath(path)) throw err(400, "invalid-argument");
    const d = store.get(path);
    if (!canRead(user, path, d.data, false)) throw err(403, "permission-denied");
    compte("get:" + path.split("/")[0], 1);
    return { id: idOf(path), path, exists: d.exists, data: d.data };
  }
  function query(user, q) {
    q = cleanQuery(q);
    if (!canList(user, q.coll)) throw err(403, "permission-denied");
    const docs = store.query(q.coll, q).map(out); compte("requete:" + q.coll.split("/")[0], docs.length);
    return { docs };
  }
  function commit(user, writes) {
    if (!Array.isArray(writes) || !writes.length || writes.length > 500) throw err(400, "invalid-argument");
    const ws = writes.map(w => ({ type: w.type, path: String(w.path || ""), data: w.data, merge: !!w.merge }));
    try {
      const r = store.commit(ws, (op, path, before, after, now) => { if (!canWrite(user, op, path, before, after, now)) throw err(403, "permission-denied"); });
      return { ok: true, now: r.now };
    } catch (e) {
      if (e.status) throw e;
      if (e.code === "not-found") throw err(404, "not-found");
      if (e.code === "already-exists") throw err(409, "already-exists");
      if (e.code === "invalid-argument") throw err(400, "invalid-argument");
      throw e;
    }
  }
  function http(user, body) {
    if (body.op === "get") return get(user, body.path);
    if (body.op === "query") return query(user, body);
    if (body.op === "commit") return commit(user, body.writes);
    throw err(400, "invalid-argument");
  }

  /* une connexion WebSocket : ses écoutes, réévaluées après chaque écriture dans leur collection */
  function socket(ws, verify) {
    let user = null; const subs = new Map();
    const send = o => { try { if (ws.readyState === 1) ws.send(JSON.stringify(o)); } catch (e) { } };
    const stop = id => { const s = subs.get(id); if (s) { s.off(); subs.delete(id); } };
    function start(id, m) {
      if (subs.size >= MAX_SUBS) return send({ t: "err", id, code: "resource-exhausted" });
      let coll, run;
      try {
        if (m.doc) { if (!validDocPath(m.doc)) throw err(400, "invalid-argument"); coll = collOf(m.doc); run = () => { const r = get(user, m.doc); return { doc: { exists: r.exists, data: r.data } }; }; }
        else { const q = cleanQuery(m.q); coll = q.coll; run = () => query(user, q); }
      } catch (e) { return send({ t: "err", id, code: e.code || "invalid-argument" }); }
      let last = null, pending = false;
      const push = () => {
        if (pending) return; pending = true;
        setImmediate(() => {
          pending = false; if (!subs.has(id)) return;
          try { const r = run(), j = JSON.stringify(r); if (j !== last) { last = j; send({ t: "snap", id, ...r }); } }
          catch (e) { send({ t: "err", id, code: e.code || "internal" }); stop(id); }
        });
      };
      subs.set(id, { off: store.listen(coll, push), push });
      push();
    }
    ws.on("message", async raw => {
      let m; try { m = JSON.parse(String(raw)); } catch (e) { return; }
      if (!m || typeof m !== "object") return;
      if (m.t === "auth") { user = await verify(m.token); for (const s of subs.values()) s.push(); return send({ t: "auth", ok: !!user || !m.token }); }
      if (m.t === "sub" && typeof m.id === "string" && m.id.length <= 40) { stop(m.id); return start(m.id, m); }
      if (m.t === "unsub") return stop(m.id);
      if (m.t === "ping") return send({ t: "pong" });
    });
    ws.on("close", () => { for (const id of [...subs.keys()]) stop(id); });
  }
  return { http, socket, get, query, commit };
}
