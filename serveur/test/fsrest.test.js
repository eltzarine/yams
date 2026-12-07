/* API REST Firestore (écritures du jeu en ligne) : masque de champs, incrément, maximum, date du serveur */
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { Store } from "../src/store.js";
import { fsRest } from "../src/fsrest.js";

const store = new Store(new DatabaseSync(":memory:"));
const rest = fsRest({ store, sessions: { isService: async t => t === "svc", verify: async () => null } });
const D = "projects/yams-club/databases/(default)/documents";
const req = (verb, body) => rest({ method: "POST", headers: { authorization: "Bearer svc" } }, new URL(`http://x/v1/${D}:${verb}`), body);
const line = (uid, win, score, prime) => ({
  update: { name: `${D}/classement_enligne/${uid}`, fields: { pseudo: { stringValue: uid.toUpperCase() }, ...(prime != null ? { prime: { integerValue: String(prime) } } : {}) } },
  updateMask: { fieldPaths: ["pseudo", ...(prime != null ? ["prime"] : [])] },
  updateTransforms: [{ fieldPath: win ? "victoires" : "defaites", increment: { integerValue: "1" } }, { fieldPath: "parties", increment: { integerValue: "1" } },
    { fieldPath: "record", maximum: { integerValue: String(score) } }, { fieldPath: "updatedAt", setToServerValue: "REQUEST_TIME" }] });

test("classement en ligne : deux parties cumulées", async () => {
  await req("commit", { writes: [line("ua", true, 250, 6), line("ub", false, 200, 4), { update: { name: `${D}/parties_enligne/ABC_1`, fields: { salle: { stringValue: "ABC" } } }, updateTransforms: [{ fieldPath: "createdAt", setToServerValue: "REQUEST_TIME" }] }] });
  await req("commit", { writes: [line("ua", false, 220), line("ub", true, 300)] });
  const a = store.get("classement_enligne/ua").data, b = store.get("classement_enligne/ub").data;
  assert.deepEqual([a.victoires, a.defaites, a.parties, a.record, a.prime], [1, 1, 2, 250, 6]);
  assert.deepEqual([b.victoires, b.defaites, b.parties, b.record], [1, 1, 2, 300]);
  assert.equal(typeof a.updatedAt.__t, "number");
  assert.equal(store.get("parties_enligne/ABC_1").data.salle, "ABC");
  assert.equal(typeof store.get("parties_enligne/ABC_1").data.createdAt.__t, "number");
  const g = await req("batchGet", { documents: [`${D}/classement_enligne/ua`, `${D}/classement_enligne/zz`], mask: { fieldPaths: ["prime"] } });
  assert.equal(g[0].found.fields.prime.integerValue, "6"); assert.equal(g[0].found.fields.pseudo, undefined); assert.ok(g[1].missing);
});

test("Noël : somme filtrée et coups depuis une date", async () => {
  const t0 = Date.UTC(2026, 11, 5);
  store.commit([1, 2, 3].map(i => ({ type: "set", path: `noel_coups/p_g00000${i}`, data: { degats: 100 * i, jour: 4 + i, at: { __t: t0 + i * 1000 }, type: "partie", owner: "u", j: [] } })));
  const pub = (verb, body) => rest({ method: "POST", headers: {} }, new URL(`http://x/v1/${D}:${verb}`), body);
  const s = await pub("runAggregationQuery", { structuredAggregationQuery: { structuredQuery: { from: [{ collectionId: "noel_coups" }], where: { fieldFilter: { field: { fieldPath: "jour" }, op: "LESS_THAN", value: { integerValue: "7" } } } }, aggregations: [{ alias: "t", sum: { field: { fieldPath: "degats" } } }] } });
  assert.equal(s[0].result.aggregateFields.t.integerValue, "300");
  const q = await pub("runQuery", { structuredQuery: { from: [{ collectionId: "noel_coups" }], select: { fields: [{ fieldPath: "degats" }, { fieldPath: "at" }] },
    where: { fieldFilter: { field: { fieldPath: "at" }, op: "GREATER_THAN_OR_EQUAL", value: { timestampValue: new Date(t0 + 2000).toISOString() } } }, orderBy: [{ field: { fieldPath: "at" }, direction: "ASCENDING" }], limit: 300 } });
  assert.deepEqual(q.map(x => x.document.fields.degats.integerValue), ["200", "300"]);
  assert.equal(q[0].document.fields.jour, undefined);
  const l = await rest({ method: "GET", headers: {} }, new URL(`http://x/v1/${D}/noel_coups?pageSize=2&mask.fieldPaths=degats`), {});
  assert.equal(l.documents.length, 2); assert.ok(l.nextPageToken);
  await assert.rejects(pub("commit", { writes: [] }), e => e.status === 403);
});
