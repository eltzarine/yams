/* Base de documents (remplace Firestore) : collections et documents JSON dans SQLite.
   - chemin d'un document : « parties/g123 », « direct/ABCD/joueurs/u42 » ; sa collection : tout sauf le dernier segment
   - dates : { "__t": millisecondes } (comme les Timestamp de Firestore)
   - écritures groupées et atomiques, avec les transformations du serveur (date du serveur, incrément, maximum)
   - écoutes en direct : chaque écriture prévient les abonnés de la collection touchée */

export const isTs = v => !!v && typeof v === "object" && !Array.isArray(v) && typeof v.__t === "number" && Object.keys(v).length === 1;
export const isMap = v => !!v && typeof v === "object" && !Array.isArray(v) && !isTs(v) && !isSentinel(v);
export const isSentinel = v => !!v && typeof v === "object" && !Array.isArray(v) && typeof v.__sv === "string";
export const collOf = path => path.split("/").slice(0, -1).join("/");
export const idOf = path => path.split("/").pop();
const SEG = /^[^/]{1,200}$/;
export function validDocPath(p) { const s = String(p || "").split("/"); return s.length >= 2 && s.length % 2 === 0 && s.every(x => SEG.test(x) && x !== "." && x !== ".."); }
export function validCollPath(p) { const s = String(p || "").split("/"); return s.length >= 1 && s.length % 2 === 1 && s.every(x => SEG.test(x) && x !== "." && x !== ".."); }
const FIELD = /^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*$/;

export function getField(d, f) { let o = d; for (const k of f.split(".")) { if (!isMap(o) || !(k in o)) return undefined; o = o[k]; } return o; }
function setField(d, f, v) { const ks = f.split("."); let o = d; for (const k of ks.slice(0, -1)) { if (!isMap(o[k])) o[k] = {}; o = o[k]; } if (v === undefined) delete o[ks.at(-1)]; else o[ks.at(-1)] = v; }

/* ordre des valeurs comme Firestore : null < booléens < nombres < dates < textes < listes < objets */
function rank(v) { if (v === null || v === undefined) return 0; if (typeof v === "boolean") return 1; if (typeof v === "number") return 2; if (isTs(v)) return 3; if (typeof v === "string") return 4; if (Array.isArray(v)) return 5; return 6; }
export function cmp(a, b) {
  const ra = rank(a), rb = rank(b); if (ra !== rb) return ra - rb;
  if (ra === 1 || ra === 2) return (a > b) - (a < b);
  if (ra === 3) return a.__t - b.__t;
  if (ra === 4) return a < b ? -1 : a > b ? 1 : 0;
  if (ra === 5) { for (let i = 0; i < Math.min(a.length, b.length); i++) { const c = cmp(a[i], b[i]); if (c) return c; } return a.length - b.length; }
  if (ra === 6) return JSON.stringify(a) < JSON.stringify(b) ? -1 : JSON.stringify(a) > JSON.stringify(b) ? 1 : 0;
  return 0;
}
const eq = (a, b) => cmp(a, b) === 0 && rank(a) === rank(b);
function match(d, [f, op, v]) {
  const x = getField(d, f);
  if (op === "in") return x !== undefined && Array.isArray(v) && v.some(y => eq(x, y));
  if (op === "array-contains") return Array.isArray(x) && x.some(y => eq(y, v));
  if (x === undefined) return false;
  if (op === "!=") return !eq(x, v);
  if (rank(x) !== rank(v)) return false; // Firestore ne compare que des valeurs du même type
  const c = cmp(x, v);
  return op === "==" ? c === 0 : op === "<" ? c < 0 : op === "<=" ? c <= 0 : op === ">" ? c > 0 : op === ">=" ? c >= 0 : false;
}

/* résout les valeurs spéciales d'une écriture (date du serveur, incrément, maximum) */
function resolve(v, now, old) {
  if (isSentinel(v)) {
    if (v.__sv === "ts") return { __t: now };
    if (v.__sv === "inc") return (typeof old === "number" ? old : 0) + Number(v.n || 0);
    if (v.__sv === "max") return typeof old === "number" ? Math.max(old, Number(v.n)) : Number(v.n);
    if (v.__sv === "del") return undefined;
    throw Object.assign(new Error("valeur"), { code: "invalid-argument" });
  }
  if (Array.isArray(v)) return v.map(x => resolve(x, now));
  if (isMap(v)) { const o = {}; for (const [k, x] of Object.entries(v)) { const r = resolve(x, now, old && isMap(old) ? old[k] : undefined); if (r !== undefined) o[k] = r; } return o; }
  return v;
}

export class Store {
  constructor(db) {
    this.db = db; this.subs = new Map(); // collection → Set(abonnement)
    db.exec(`CREATE TABLE IF NOT EXISTS docs (path TEXT PRIMARY KEY, coll TEXT NOT NULL, data TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS docs_coll ON docs(coll);`);
    this.q = {
      get: db.prepare("SELECT data,created,updated FROM docs WHERE path=?"),
      coll: db.prepare("SELECT path,data,created,updated FROM docs WHERE coll=?"),
      put: db.prepare("INSERT INTO docs(path,coll,data,created,updated) VALUES(?,?,?,?,?) ON CONFLICT(path) DO UPDATE SET data=excluded.data,updated=excluded.updated"),
      del: db.prepare("DELETE FROM docs WHERE path=?"),
      expired: db.prepare("SELECT path FROM docs WHERE json_extract(data,'$.expireAt.__t') < ? LIMIT 500"),
    };
  }
  get(path) { const r = this.q.get.get(path); return r ? { path, exists: true, data: JSON.parse(r.data), created: Number(r.created), updated: Number(r.updated) } : { path, exists: false, data: null }; }
  /* requête : where [[champ, op, valeur]], orderBy [[champ, "asc"|"desc"]], limit, startAt/after non utilisés par l'appli */
  query(coll, { where = [], orderBy = [], limit = 0 } = {}) {
    let rows = this.q.coll.all(coll).map(r => ({ path: r.path, data: JSON.parse(r.data), created: Number(r.created), updated: Number(r.updated) }));
    rows = rows.filter(r => where.every(w => match(r.data, w)));
    // comme Firestore : un document sans le champ de tri n'apparaît pas ; tri par défaut sur l'identifiant
    for (const [f] of orderBy) rows = rows.filter(r => getField(r.data, f) !== undefined);
    const ineq = where.find(w => ["<", "<=", ">", ">=", "!="].includes(w[1]));
    const order = orderBy.length ? orderBy.slice() : ineq ? [[ineq[0], "asc"]] : [];
    rows.sort((a, b) => { for (const [f, d] of order) { const c = cmp(getField(a.data, f), getField(b.data, f)); if (c) return d === "desc" ? -c : c; } return idOf(a.path) < idOf(b.path) ? -1 : idOf(a.path) > idOf(b.path) ? 1 : 0; });
    if (limit > 0) rows = rows.slice(0, limit);
    return rows.map(r => ({ ...r, exists: true }));
  }
  /* écritures : [{type:"set", path, data, merge?, mergeFields?}, {type:"update", path, data (champs à points)}, {type:"delete", path},
     {type:"create", path, data}]. check(op, path, before, after) lève une erreur si refusé. Tout ou rien. */
  commit(writes, check, now = Date.now()) {
    /* heure de l'écriture toujours croissante (comme request.time de Firestore) : deux écritures de la même milliseconde ne partagent pas la même date */
    now = this.lastNow = Math.max(now, (this.lastNow || 0) + 1);
    const touched = new Map(), state = new Map();
    const cur = p => state.has(p) ? state.get(p) : (() => { const d = this.get(p); return d.exists ? d.data : null; })();
    const plan = [];
    for (const w of writes) {
      if (!validDocPath(w.path)) throw Object.assign(new Error("chemin"), { code: "invalid-argument" });
      const before = cur(w.path);
      let after;
      if (w.type === "delete") after = null;
      else if (w.type === "update") {
        if (!before) throw Object.assign(new Error("absent"), { code: "not-found" });
        after = structuredClone(before);
        for (const [f, v] of Object.entries(w.data || {})) { if (!FIELD.test(f)) throw Object.assign(new Error("champ"), { code: "invalid-argument" }); setField(after, f, resolve(v, now, getField(before, f))); }
      } else if (w.type === "set" || w.type === "create") {
        if (w.type === "create" && before) throw Object.assign(new Error("existe"), { code: "already-exists" });
        if (!isMap(w.data)) throw Object.assign(new Error("donnees"), { code: "invalid-argument" });
        if (w.merge && before) {
          after = structuredClone(before);
          const deep = (dst, src, old) => { for (const [k, v] of Object.entries(src)) { if (isMap(v) && !isSentinel(v)) { if (!isMap(dst[k])) dst[k] = {}; deep(dst[k], v, old && old[k]); } else { const r = resolve(v, now, old ? old[k] : undefined); if (r === undefined) delete dst[k]; else dst[k] = r; } } };
          deep(after, w.data, before);
        } else after = resolve(w.data, now, before || undefined);
      } else throw Object.assign(new Error("type"), { code: "invalid-argument" });
      if (after && JSON.stringify(after).length > 1_000_000) throw Object.assign(new Error("taille"), { code: "invalid-argument" });
      if (check) check(w.type === "delete" ? "delete" : before ? "update" : "create", w.path, before, after, now);
      state.set(w.path, after); plan.push(w.path);
    }
    this.db.exec("BEGIN");
    try {
      for (const p of new Set(plan)) {
        const d = state.get(p);
        if (d) this.q.put.run(p, collOf(p), JSON.stringify(d), now, now); else this.q.del.run(p);
        touched.set(collOf(p), true);
      }
      this.db.exec("COMMIT");
    } catch (e) { this.db.exec("ROLLBACK"); throw e; }
    for (const c of touched.keys()) this.notify(c);
    return { now, paths: [...new Set(plan)] };
  }
  /* ménage : les documents dont expireAt est passé (comme la règle TTL de Firestore) */
  sweep(now = Date.now()) {
    const rows = this.q.expired.all(now); if (!rows.length) return 0;
    const colls = new Set();
    this.db.exec("BEGIN"); try { for (const r of rows) { this.q.del.run(r.path); colls.add(collOf(r.path)); } this.db.exec("COMMIT"); } catch (e) { this.db.exec("ROLLBACK"); throw e; }
    for (const c of colls) this.notify(c);
    return rows.length;
  }
  /* écoute : fn() est rappelée après chaque écriture dans la collection */
  listen(coll, fn) {
    if (!this.subs.has(coll)) this.subs.set(coll, new Set());
    const set = this.subs.get(coll); set.add(fn);
    return () => { set.delete(fn); if (!set.size) this.subs.delete(coll); };
  }
  notify(coll) { const set = this.subs.get(coll); if (set) for (const fn of [...set]) { try { fn(); } catch (e) { console.error("écoute", e); } } }
}
