// Les règles du serveur du club (serveur/src/rules.js) testées sans navigateur ni émulateur : même écriture que
// @firebase/rules-unit-testing + firebase/firestore (initializeTestEnvironment, setDoc, getDoc…), mais chaque appel passe
// par la vraie API du serveur (dbApi : règles + base SQLite en mémoire). Utilisé par regles.test.mjs.
import { DatabaseSync } from "node:sqlite";
import { Store } from "../serveur/src/store.js";
import { dbApi } from "../serveur/src/dbapi.js";

class Ts { constructor(ms) { this.ms = ms; } static fromMillis(ms) { return new Ts(ms); } static now() { return new Ts(Date.now()); } toMillis() { return this.ms; } }
export const Timestamp = Ts;
const SV = Symbol("sv");
export const serverTimestamp = () => ({ [SV]: "ts" });
function enc(v) {
  if (v instanceof Ts) return { __t: v.ms };
  if (v instanceof Date) return { __t: v.getTime() };
  if (v && v[SV]) return { __sv: v[SV] };
  if (Array.isArray(v)) return v.map(enc);
  if (v && typeof v === "object") { const o = {}; for (const k of Object.keys(v)) if (v[k] !== undefined) o[k] = enc(v[k]); return o; }
  return v;
}
export async function initializeTestEnvironment() {
  const db = new DatabaseSync(":memory:"), api = dbApi({ store: new Store(db) });
  const ctx = user => ({ api, user });
  return {
    unauthenticatedContext: () => ({ firestore: () => ctx(null) }),
    authenticatedContext: (uid, claims = {}) => ({ firestore: () => ctx({ uid, pseudo: typeof claims.pseudo === "string" ? claims.pseudo : null }) }),
    async cleanup() { db.close(); },
  };
}
export const doc = (c, path) => ({ c, path });
export const collection = (c, path) => ({ c, path });
const run = f => Promise.resolve().then(f);
export const setDoc = (r, data, o) => run(() => r.c.api.commit(r.c.user, [{ type: "set", path: r.path, data: enc(data), merge: !!(o && o.merge) }]));
export const updateDoc = (r, data) => run(() => r.c.api.commit(r.c.user, [{ type: "update", path: r.path, data: enc(data) }]));
export const deleteDoc = r => run(() => r.c.api.commit(r.c.user, [{ type: "delete", path: r.path }]));
const dec = v => Array.isArray(v) ? v.map(dec) : v && typeof v === "object" ? (typeof v.__t === "number" && Object.keys(v).length === 1 ? new Ts(v.__t) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, dec(x)]))) : v;
export const getDoc = r => run(() => { const d = r.c.api.get(r.c.user, r.path); return { exists: () => d.exists, data: () => d.exists ? dec(d.data) : undefined }; });
export const getDocs = r => run(() => r.c.api.query(r.c.user, { coll: r.path }));
export const assertSucceeds = p => p;
export const assertFails = p => p.then(() => { throw new Error("accepté alors qu'il devait être refusé"); }, e => { if (e.code !== "permission-denied" && e.code !== "not-found") throw e; return e; });
