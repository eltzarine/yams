/* Yam's Club — remplaçant du SDK Firebase (compat) dans le navigateur, branché sur le serveur du VPS.
   L'appli garde son code : window.firebase.initializeApp / firestore() / auth() avec la même forme qu'avant,
   limitée à ce qu'elle utilise (collection, doc, where, orderBy, limit, get, set, update, delete, onSnapshot,
   FieldValue.serverTimestamp, Timestamp ; sessions par jeton, identité anonyme).
   Serveur : window.YAMS_API (ex. https://api.yamsclub.fr). Lectures et écritures : POST /db ; écoutes : WebSocket /ws/db. */
(function () {
  "use strict";
  const API = () => String(window.YAMS_API || "").replace(/\/$/, "");
  const K = "yams_session";
  const fail = (code, msg) => Object.assign(new Error(msg || code), { code, name: "FirebaseError" });

  /* ---------- valeurs : dates et valeurs spéciales ---------- */
  class Timestamp {
    constructor(seconds, nanoseconds) { this.seconds = seconds; this.nanoseconds = nanoseconds || 0; }
    static fromMillis(ms) { return new Timestamp(Math.floor(ms / 1000), Math.round((ms % 1000) * 1e6)); }
    static fromDate(d) { return Timestamp.fromMillis(d.getTime()); }
    static now() { return Timestamp.fromMillis(Date.now()); }
    toMillis() { return this.seconds * 1000 + Math.round(this.nanoseconds / 1e6); }
    toDate() { return new Date(this.toMillis()); }
    valueOf() { return String(this.toMillis()).padStart(16, "0"); }
    isEqual(o) { return o instanceof Timestamp && o.toMillis() === this.toMillis(); }
    toJSON() { return { seconds: this.seconds, nanoseconds: this.nanoseconds }; }
  }
  class Sentinel { constructor(sv, n) { this.__sv = sv; if (n !== undefined) this.n = n; } }
  const FieldValue = { serverTimestamp: () => new Sentinel("ts"), increment: n => new Sentinel("inc", n), delete: () => new Sentinel("del") };
  function enc(v) {
    if (v instanceof Timestamp) return { __t: v.toMillis() };
    if (v instanceof Date) return { __t: v.getTime() };
    if (v instanceof Sentinel) return v.n === undefined ? { __sv: v.__sv } : { __sv: v.__sv, n: v.n };
    if (Array.isArray(v)) return v.map(enc);
    if (v && typeof v === "object") { const o = {}; for (const k of Object.keys(v)) if (v[k] !== undefined) o[k] = enc(v[k]); return o; }
    return v;
  }
  function dec(v) {
    if (Array.isArray(v)) return v.map(dec);
    if (v && typeof v === "object") {
      const ks = Object.keys(v);
      if (ks.length === 1 && ks[0] === "__t" && typeof v.__t === "number") return Timestamp.fromMillis(v.__t);
      const o = {}; for (const k of ks) o[k] = dec(v[k]); return o;
    }
    return v;
  }

  /* ---------- sessions (remplace Firebase Authentication) ---------- */
  let S = null; try { S = JSON.parse(localStorage.getItem(K) || "null"); } catch (e) { S = null; }
  const keep = () => { try { S ? localStorage.setItem(K, JSON.stringify(S)) : localStorage.removeItem(K); } catch (e) { } };
  const authListeners = new Set(), tokenListeners = new Set();
  let user = null;
  function mkUser() {
    if (!S) return null;
    return {
      uid: S.uid, isAnonymous: !!S.anon, providerData: [],
      async getIdToken(force) { return token(force); },
      async getIdTokenResult(force) { const t = await token(force); return { token: t, claims: { ...(S && S.claims || {}) } }; },
      async delete() {
        const t = await token().catch(() => null);
        await fetch(API() + "/auth/forget", { method: "POST", headers: { "content-type": "application/json", ...(t ? { authorization: "Bearer " + t } : {}) }, body: "{}" }).catch(() => { });
        setSession(null);
      },
    };
  }
  function setSession(s) {
    const before = S && S.uid;
    S = s; keep(); user = mkUser();
    tokenListeners.forEach(f => { try { f(); } catch (e) { } });
    if ((S && S.uid) !== before) authListeners.forEach(f => { try { f(user); } catch (e) { } });
  }
  user = mkUser();
  async function post(path, body, tok) {
    let r;
    try { r = await fetch(API() + path, { method: "POST", headers: { "content-type": "application/json", ...(tok ? { authorization: "Bearer " + tok } : {}) }, body: JSON.stringify(body || {}) }); }
    catch (e) { throw fail("unavailable", "réseau"); }
    let d = {}; try { d = await r.json(); } catch (e) { }
    if (!r.ok) throw fail(d.error || (r.status === 403 ? "permission-denied" : r.status === 401 ? "unauthenticated" : "unavailable"));
    return d;
  }
  let refreshing = null;
  async function token(force) {
    if (!S) return null;
    if (!force && S.idToken && S.exp - Date.now() > 300000) return S.idToken;
    if (!refreshing) refreshing = (async () => {
      try {
        const d = await post("/auth/refresh", { refreshToken: S.refreshToken });
        S = { ...S, idToken: d.idToken, claims: d.claims || {}, exp: Date.now() + (d.expiresIn || 3600) * 1000 }; keep(); user = mkUser();
        tokenListeners.forEach(f => { try { f(); } catch (e) { } });
      } catch (e) { if (e.code === "session" || e.code === "compte" || e.code === "unauthenticated") setSession(null); else throw e; }
      finally { refreshing = null; }
    })();
    await refreshing;
    return S ? S.idToken : null;
  }
  const auth = {
    get currentUser() { return user; },
    onAuthStateChanged(f) { authListeners.add(f); setTimeout(() => { if (authListeners.has(f)) f(user); }, 0); return () => authListeners.delete(f); },
    onIdTokenChanged(f) { tokenListeners.add(f); setTimeout(() => f(user), 0); return () => tokenListeners.delete(f); },
    async signInWithCustomToken(t) {
      const d = await post("/auth/token", { token: t });
      setSession({ uid: d.uid, anon: false, claims: d.claims || {}, idToken: d.idToken, refreshToken: d.refreshToken, exp: Date.now() + (d.expiresIn || 3600) * 1000 });
      return { user };
    },
    async signInAnonymously() {
      if (S && S.anon) return { user };
      const d = await post("/auth/anon", {});
      setSession({ uid: d.uid, anon: true, claims: {}, idToken: d.idToken, refreshToken: d.refreshToken, exp: Date.now() + (d.expiresIn || 3600) * 1000 });
      return { user };
    },
    async signOut() {
      const rt = S && S.refreshToken; setSession(null);
      if (rt) post("/auth/logout", { refreshToken: rt }).catch(() => { });
    },
  };

  /* ---------- base : lectures et écritures ---------- */
  const cache = new Map(); // dernières réponses (hors connexion : une lecture normale rend la dernière valeur connue)
  async function call(body, source) {
    const key = JSON.stringify(body);
    try {
      const d = await post("/db", body, await token().catch(() => null));
      if (body.op !== "commit") cache.set(key, d);
      return d;
    } catch (e) {
      if (e.code === "unavailable" && source !== "server" && cache.has(key)) return cache.get(key);
      throw e;
    }
  }
  class DocumentSnapshot {
    constructor(ref, exists, data) { this.ref = ref; this.id = ref.id; this.exists = !!exists; this._d = exists ? dec(data) : undefined; this.metadata = { hasPendingWrites: false, fromCache: false }; }
    data() { return this._d === undefined ? undefined : clone(this._d); }
    get(f) { let o = this._d; for (const k of String(f).split(".")) { if (!o || typeof o !== "object") return undefined; o = o[k]; } return o; }
  }
  function clone(v) { if (v instanceof Timestamp) return new Timestamp(v.seconds, v.nanoseconds); if (Array.isArray(v)) return v.map(clone); if (v && typeof v === "object") { const o = {}; for (const k in v) o[k] = clone(v[k]); return o; } return v; }
  class QuerySnapshot {
    /* prev : contenu de l'écoute au tour d'avant (id → JSON) pour docChanges() */
    constructor(q, docs, prev) {
      this.query = q; this.docs = docs.map(d => new DocumentSnapshot(new DocRef(d.path), true, d.data)); this.size = this.docs.length; this.empty = !this.size;
      this.metadata = { hasPendingWrites: false, fromCache: false };
      const now = new Map(docs.map(d => [d.path, JSON.stringify(d.data)])), ch = [];
      this.docs.forEach((doc, i) => { const was = prev && prev.get(doc.ref.path); if (was === undefined) ch.push({ type: "added", doc, oldIndex: -1, newIndex: i }); else if (was !== now.get(doc.ref.path)) ch.push({ type: "modified", doc, oldIndex: i, newIndex: i }); });
      if (prev) for (const [p, j] of prev) if (!now.has(p)) ch.push({ type: "removed", doc: new DocumentSnapshot(new DocRef(p), true, JSON.parse(j)), oldIndex: -1, newIndex: -1 });
      this._ch = ch; this._now = now;
    }
    forEach(f, t) { this.docs.forEach(f, t); }
    docChanges() { return this._ch.slice(); }
  }
  const autoId = () => { const a = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789", r = crypto.getRandomValues(new Uint8Array(20)); let s = ""; for (const x of r) s += a[x % 62]; return s; };
  class DocRef {
    constructor(path) { this.path = path; this.id = path.split("/").pop(); }
    get parent() { return new Query(this.path.split("/").slice(0, -1).join("/")); }
    collection(n) { return new Query(this.path + "/" + n); }
    async get(o) { const d = await call({ op: "get", path: this.path }, o && o.source); return new DocumentSnapshot(this, d.exists, d.data); }
    async set(data, o) { await call({ op: "commit", writes: [{ type: "set", path: this.path, data: enc(data), merge: !!(o && (o.merge || o.mergeFields)) }] }); }
    async update(data) { await call({ op: "commit", writes: [{ type: "update", path: this.path, data: enc(data) }] }); }
    async delete() { await call({ op: "commit", writes: [{ type: "delete", path: this.path }] }); }
    onSnapshot(a, b) { const next = typeof a === "function" ? a : a && a.next, err = typeof a === "function" ? b : a && a.error;
      return live.sub({ t: "sub", doc: this.path }, m => next && next(new DocumentSnapshot(this, m.doc.exists, m.doc.data)), err); }
    isEqual(o) { return o instanceof DocRef && o.path === this.path; }
  }
  class Query {
    constructor(coll, w, o, l) { this.path = coll; this.id = coll.split("/").pop(); this._w = w || []; this._o = o || []; this._l = l || 0; }
    doc(id) { return new DocRef(this.path + "/" + (id || autoId())); }
    where(f, op, v) { return new Query(this.path, [...this._w, [String(f), op, enc(v)]], this._o, this._l); }
    orderBy(f, d) { return new Query(this.path, this._w, [...this._o, [String(f), d === "desc" ? "desc" : "asc"]], this._l); }
    limit(n) { return new Query(this.path, this._w, this._o, n); }
    _q() { return { coll: this.path, where: this._w, orderBy: this._o, limit: this._l }; }
    async get(o) { const d = await call({ op: "query", ...this._q() }, o && o.source); return new QuerySnapshot(this, d.docs); }
    async add(data) { const r = this.doc(); await r.set(data); return r; }
    onSnapshot(a, b) { const next = typeof a === "function" ? a : a && a.next, err = typeof a === "function" ? b : a && a.error;
      let prev = null;
      return live.sub({ t: "sub", q: this._q() }, m => { const sn = new QuerySnapshot(this, m.docs, prev); prev = sn._now; next && next(sn); }, err); }
  }

  /* ---------- écoutes en direct : une seule connexion, reprise automatique ---------- */
  const live = (() => {
    let ws = null, n = 0, wait = 1000, timer = null, alive = 0;
    const subs = new Map();
    const send = o => { try { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); } catch (e) { } };
    async function hello() { send({ t: "auth", token: await token().catch(() => null) }); for (const [id, s] of subs) send({ ...s.msg, id }); }
    function open() {
      if (ws || !subs.size || !API()) return;
      try { ws = new WebSocket(API().replace(/^http/, "ws") + "/ws/db"); } catch (e) { ws = null; return retry(); }
      ws.onopen = () => { wait = 1000; alive = Date.now(); hello(); };
      ws.onmessage = e => {
        alive = Date.now(); let m; try { m = JSON.parse(e.data); } catch (_) { return; }
        const s = m.id && subs.get(m.id); if (!s) return;
        if (m.t === "snap") { try { s.next(m); } catch (x) { console.error(x); } }
        else if (m.t === "err") { subs.delete(m.id); s.err && s.err(fail(m.code)); }
      };
      ws.onclose = () => { ws = null; retry(); };
      ws.onerror = () => { };
    }
    function retry() { if (timer || !subs.size) return; timer = setTimeout(() => { timer = null; open(); }, wait); wait = Math.min(wait * 2, 30000); }
    tokenListeners.add(() => { if (ws && ws.readyState === 1) hello(); });
    addEventListener("online", () => { wait = 1000; if (!ws) open(); });
    document.addEventListener("visibilitychange", () => { if (!document.hidden && ws && Date.now() - alive > 45000) { try { ws.close(); } catch (e) { } } else if (!document.hidden && !ws) open(); });
    setInterval(() => send({ t: "ping" }), 25000);
    return {
      sub(msg, next, err) {
        const id = "s" + (++n); subs.set(id, { msg, next, err });
        if (ws && ws.readyState === 1) send({ ...msg, id }); else open();
        return () => { if (subs.delete(id)) send({ t: "unsub", id }); };
      },
    };
  })();

  const db = {
    collection: p => new Query(String(p)),
    doc: p => new DocRef(String(p)),
    enablePersistence: () => Promise.resolve(),
    settings() { },
  };
  const firestore = Object.assign(() => db, { FieldValue, Timestamp, Query, CollectionReference: Query, DocumentReference: DocRef, DocumentSnapshot, QuerySnapshot });
  const apps = [];
  window.firebase = {
    apps, SDK_VERSION: "yams",
    initializeApp(cfg) { const app = { name: "[DEFAULT]", options: cfg || {} }; if (!apps.length) apps.push(app); return apps[0]; },
    firestore, auth: () => auth,
  };
})();
