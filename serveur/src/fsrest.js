/* Partie de l'API REST de Firestore encore utilisée telle quelle :
   - par le jeu en ligne (auth/src/online.js, compte de service) : :batchGet et :commit (classement en ligne, primes, fiches de partie) ;
   - par la saison de Noël (noel.js, lecture publique) : :runAggregationQuery (somme des dégâts), :runQuery (coups depuis une date)
     et la liste paginée d'une collection.
   Même format de requête et de réponse que Google, sur notre base. Les lectures publiques passent par les règles. */
import { isTs, isMap, idOf, validCollPath } from "./store.js";
import { canList, canRead, canWrite } from "./rules.js";

export function fromRest(v) {
  if (!v || typeof v !== "object") return null;
  if ("nullValue" in v) return null;
  if ("booleanValue" in v) return !!v.booleanValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("stringValue" in v) return String(v.stringValue);
  if ("timestampValue" in v) return { __t: Date.parse(v.timestampValue) };
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(fromRest);
  if ("mapValue" in v) return fields(v.mapValue.fields);
  return null;
}
export const fields = f => Object.fromEntries(Object.entries(f || {}).map(([k, x]) => [k, fromRest(x)]));
export function toRest(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === "string") return { stringValue: v };
  if (isTs(v)) return { timestampValue: new Date(v.__t).toISOString() };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toRest) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toRest(x)])) } };
}
const pick = (d, mask) => { if (!mask || !mask.length) return d; const o = {}; for (const f of mask) { const k = f.split(".")[0]; if (k in d) o[k] = d[k]; } return o; };
const OPS = { EQUAL: "==", LESS_THAN: "<", LESS_THAN_OR_EQUAL: "<=", GREATER_THAN: ">", GREATER_THAN_OR_EQUAL: ">=", NOT_EQUAL: "!=", IN: "in", ARRAY_CONTAINS: "array-contains" };
function filters(w) {
  if (!w) return [];
  if (w.fieldFilter) { const op = OPS[w.fieldFilter.op]; if (!op) throw Object.assign(new Error("filtre"), { status: 400 }); return [[w.fieldFilter.field.fieldPath, op, fromRest(w.fieldFilter.value)]]; }
  if (w.compositeFilter && w.compositeFilter.op === "AND") return w.compositeFilter.filters.flatMap(filters);
  throw Object.assign(new Error("filtre"), { status: 400 });
}

export function fsRest({ store, sessions }) {
  const root = (p) => `projects/${p}/databases/(default)/documents`;
  const docOut = (name, d) => ({ name, fields: toRest(d.data).mapValue.fields, createTime: new Date(d.created || 0).toISOString(), updateTime: new Date(d.updated || 0).toISOString() });
  /* requête structurée → { coll, where, orderBy, limit } */
  const structured = (parent, sq) => {
    const from = (sq.from || [])[0]; if (!from || !from.collectionId || from.allDescendants) throw Object.assign(new Error("from"), { status: 400 });
    const coll = (parent ? parent + "/" : "") + from.collectionId;
    if (!validCollPath(coll)) throw Object.assign(new Error("collection"), { status: 400 });
    return { coll, where: filters(sq.where), orderBy: (sq.orderBy || []).map(o => [o.field.fieldPath, o.direction === "DESCENDING" ? "desc" : "asc"]),
      limit: Math.min(Number(sq.limit && (sq.limit.value ?? sq.limit)) || 0, 1000), mask: sq.select ? (sq.select.fields || []).map(f => f.fieldPath) : null };
  };
  /* chemin après « /v1/projects/{p}/databases/(default)/documents » */
  return async function handle(req, url, body) {
    const m = /^\/v1\/projects\/([^/]+)\/databases\/\(default\)\/documents(\/[^:]*)?(?::(\w+))?$/.exec(decodeURIComponent(url.pathname));
    if (!m) return null;
    const [, proj, sub = "", verb] = m, base = root(proj), parent = sub.replace(/^\//, "");
    const tok = (/^Bearer (.+)$/.exec(req.headers.authorization || "") || [])[1];
    const svc = tok ? await sessions.isService(tok) : false;
    const user = !svc && tok ? await sessions.verify(tok) : null;
    const now = new Date().toISOString();

    if (req.method === "POST" && verb === "batchGet") {
      const mask = body.mask ? body.mask.fieldPaths : null;
      return (body.documents || []).slice(0, 500).map(name => {
        const p = String(name).slice(base.length + 1), d = store.get(p);
        if (!svc && !canRead(user, p, d.data, false)) throw Object.assign(new Error("permission"), { status: 403 });
        return d.exists ? { found: docOut(name, { ...d, data: pick(d.data, mask) }), readTime: now } : { missing: name, readTime: now };
      });
    }
    if (req.method === "POST" && verb === "commit") {
      if (!svc) throw Object.assign(new Error("permission"), { status: 403 });
      const writes = (body.writes || []).map(w => {
        if (w.delete) return { type: "delete", path: String(w.delete).slice(base.length + 1) };
        const u = w.update || {}, path = String(u.name).slice(base.length + 1), data = fields(u.fields);
        const tr = {};
        for (const t of w.updateTransforms || []) {
          if (t.setToServerValue) tr[t.fieldPath] = { __sv: "ts" };
          else if (t.increment) tr[t.fieldPath] = { __sv: "inc", n: fromRest(t.increment) };
          else if (t.maximum) tr[t.fieldPath] = { __sv: "max", n: fromRest(t.maximum) };
        }
        if (w.updateMask) { const part = {}; for (const f of w.updateMask.fieldPaths || []) { const k = f.split(".")[0]; if (k in data) part[k] = data[k]; else part[k] = { __sv: "del" }; } return { type: "set", path, merge: true, data: { ...part, ...tr } }; }
        if (Object.keys(tr).length) return [{ type: "set", path, data }, { type: "set", path, merge: true, data: tr }];
        return { type: "set", path, data };
      }).flat();
      const r = store.commit(writes, null);
      return { writeResults: writes.map(() => ({ updateTime: new Date(r.now).toISOString() })), commitTime: new Date(r.now).toISOString() };
    }
    if (req.method === "POST" && verb === "runQuery") {
      const q = structured(parent, body.structuredQuery || {});
      if (!svc && !canList(user, q.coll)) throw Object.assign(new Error("permission"), { status: 403 });
      const docs = store.query(q.coll, q);
      if (!docs.length) return [{ readTime: now }];
      return docs.map(d => ({ document: docOut(`${base}/${d.path}`, { ...d, data: pick(d.data, q.mask) }), readTime: now }));
    }
    if (req.method === "POST" && verb === "runAggregationQuery") {
      const sa = body.structuredAggregationQuery || {}, q = structured(parent, sa.structuredQuery || {});
      if (!svc && !canList(user, q.coll)) throw Object.assign(new Error("permission"), { status: 403 });
      const docs = store.query(q.coll, q), out = {};
      for (const a of sa.aggregations || []) {
        const alias = a.alias || "field_1";
        if (a.count) out[alias] = { integerValue: String(docs.length) };
        else if (a.sum) { const f = a.sum.field.fieldPath; let s = 0, dbl = false; for (const d of docs) { const v = d.data[f]; if (typeof v === "number") { s += v; if (!Number.isInteger(v)) dbl = true; } } out[alias] = dbl ? { doubleValue: s } : { integerValue: String(s) }; }
        else if (a.avg) { const f = a.avg.field.fieldPath, xs = docs.map(d => d.data[f]).filter(v => typeof v === "number"); out[alias] = xs.length ? { doubleValue: xs.reduce((x, y) => x + y, 0) / xs.length } : { nullValue: null }; }
      }
      return [{ result: { aggregateFields: out }, readTime: now }];
    }
    /* liste paginée d'une collection (par identifiant) */
    if (req.method === "GET" && !verb && validCollPath(parent)) {
      if (!svc && !canList(user, parent)) throw Object.assign(new Error("permission"), { status: 403 });
      const size = Math.max(1, Math.min(Number(url.searchParams.get("pageSize")) || 100, 300)), after = url.searchParams.get("pageToken") || "";
      const mask = url.searchParams.getAll("mask.fieldPaths");
      const all = store.query(parent, {}).filter(d => !after || idOf(d.path) > after);
      const page = all.slice(0, size);
      return { documents: page.map(d => docOut(`${base}/${d.path}`, { ...d, data: pick(d.data, mask.length ? mask : null) })), ...(all.length > size ? { nextPageToken: idOf(page.at(-1).path) } : {}) };
    }
    /* écriture d'un document (PATCH : création ou mise à jour, avec updateMask.fieldPaths pour ne toucher que ces champs ; DELETE) */
    if ((req.method === "PATCH" || req.method === "DELETE") && !verb) {
      const p = parent, mask = url.searchParams.getAll("updateMask.fieldPaths");
      let w;
      if (req.method === "DELETE") w = { type: "delete", path: p };
      else { const data = fields(body.fields); if (mask.length) { const part = {}; for (const f of mask) { const k = f.split(".")[0]; part[k] = k in data ? data[k] : { __sv: "del" }; } w = { type: "set", path: p, merge: true, data: part }; } else w = { type: "set", path: p, data }; }
      try { store.commit([w], svc ? null : (op, path, before, after, t) => { if (!canWrite(user, op, path, before, after, t)) throw Object.assign(new Error("permission"), { status: 403 }); }); }
      catch (e) { if (e.status) throw e; throw Object.assign(new Error(e.code || "erreur"), { status: e.code === "not-found" ? 404 : 400 }); }
      if (req.method === "DELETE") return {};
      return docOut(`${base}/${p}`, store.get(p));
    }
    if (req.method === "GET" && !verb) {
      const p = parent, d = store.get(p);
      if (!svc && !canRead(user, p, d.data, false)) throw Object.assign(new Error("permission"), { status: 403 });
      if (!d.exists) throw Object.assign(new Error("absent"), { status: 404 });
      return docOut(`${base}/${p}`, d);
    }
    throw Object.assign(new Error("introuvable"), { status: 404 });
  };
}
