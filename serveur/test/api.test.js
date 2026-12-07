/* Tests du serveur : comptes, sessions, base + règles, écoutes en direct, API REST de Noël, salon du jeu en ligne.
   Lance un vrai serveur sur un port libre avec une base vide (dossier temporaire). */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import WebSocket from "ws";

const PORT = 18000 + Math.floor(Math.random() * 1000), B = `http://127.0.0.1:${PORT}`, O = "http://localhost:8765";
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), "yams-"));
let srv;
before(async () => {
  srv = spawn(process.execPath, ["--import", "./src/register.js", "--disable-warning=ExperimentalWarning", "src/main.js"], {
    cwd: new URL("..", import.meta.url).pathname, env: { ...process.env, PORT: String(PORT), DATA_DIR: DIR, ORIGINS: O, DEV_ECHO_CODE: "1", RP_ID: "localhost", NET_SCALE: "0.1" }, stdio: ["ignore", "pipe", "pipe"] });
  srv.stderr.on("data", d => process.stderr.write(d));
  for (let i = 0; i < 50; i++) { try { if ((await fetch(B + "/sante")).ok) return; } catch (e) { } await new Promise(r => setTimeout(r, 100)); }
  throw new Error("serveur pas démarré");
});
after(() => { srv.kill(); fs.rmSync(DIR, { recursive: true, force: true }); });

const call = async (method, p, body, tok, ip = "1.1.1." + Math.floor(Math.random() * 250)) => {
  const r = await fetch(B + p, { method, headers: { origin: O, "content-type": "application/json", "x-forwarded-for": ip, ...(tok ? { authorization: "Bearer " + tok } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, ...(await r.json()) };
};
const db = (tok, body) => call("POST", "/db", body, tok);
const ts = { __sv: "ts" };

async function account(nick) {
  const email = `t${Date.now()}${Math.random().toString(36).slice(2, 6)}@ex.fr`;
  const c = await call("POST", "/code/request", { email });
  const v = await call("POST", "/code/verify", { email, code: c.devCode });
  let s = await call("POST", "/auth/token", { token: v.token });
  if (nick) { const p = await call("POST", "/pseudo", { pseudo: nick }, s.idToken); s = await call("POST", "/auth/token", { token: p.token }); }
  return { uid: v.uid, ...s };
}

test("comptes et sessions", async () => {
  const a = await account();
  assert.ok(a.idToken && a.refreshToken && a.uid);
  let r = await call("GET", "/me", null, a.idToken);
  assert.equal(r.uid, a.uid);
  r = await call("POST", "/auth/token", { token: "faux" }); assert.equal(r.status, 401);
  const b = await account("Zoé" + (Date.now() % 10000));
  assert.ok(b.claims.pseudo.startsWith("Zoé"));
  r = await call("POST", "/auth/refresh", { refreshToken: b.refreshToken });
  assert.equal(r.claims.pseudo, b.claims.pseudo); assert.ok(r.idToken);
  await call("POST", "/auth/logout", { refreshToken: b.refreshToken });
  r = await call("POST", "/auth/refresh", { refreshToken: b.refreshToken }); assert.equal(r.status, 401);
});

test("base : règles des parties, profils, histoire", async () => {
  const a = await account("Alice" + (Date.now() % 10000)), b = await account("Bob" + (Date.now() % 10000));
  const partie = { date: "2026-12-07T20:00:00.000Z", winner: "Alice", top: 250, ranking: [{ n: "Alice", s: 250 }], owner: a.uid, createdAt: ts };
  let r = await db(null, { op: "commit", writes: [{ type: "set", path: "parties/gabc1234", data: partie }] });
  assert.equal(r.status, 403, "sans session : refusé");
  r = await db(a.idToken, { op: "commit", writes: [{ type: "set", path: "parties/gabc1234", data: partie }] });
  assert.equal(r.ok, true);
  r = await db(b.idToken, { op: "commit", writes: [{ type: "set", path: "parties/gabc1234", data: { ...partie, owner: b.uid } }] });
  assert.equal(r.status, 403, "la partie d'un autre : refusé");
  r = await db(a.idToken, { op: "commit", writes: [{ type: "set", path: "parties/gabc1234", data: { ...partie, top: 5000 } }] });
  assert.equal(r.status, 403, "score impossible : refusé");
  r = await db(null, { op: "get", path: "parties/gabc1234" });
  assert.equal(r.exists, true); assert.equal(r.data.top, 250); assert.equal(typeof r.data.createdAt.__t, "number");
  r = await db(null, { op: "query", coll: "parties", orderBy: [["top", "desc"]], limit: 3 });
  assert.equal(r.docs.length, 1);
  r = await db(null, { op: "query", coll: "direct" }); assert.equal(r.status, 403, "lister les parties en direct : refusé");
  r = await db(a.idToken, { op: "commit", writes: [{ type: "set", path: "joueurs/" + a.uid, data: { pseudo: a.claims.pseudo, updatedAt: ts, avatar: "routier:0" } }] });
  assert.equal(r.ok, true);
  r = await db(a.idToken, { op: "commit", writes: [{ type: "set", path: "joueurs/" + a.uid, data: { pseudo: "Autre", updatedAt: ts } }] });
  assert.equal(r.status, 403, "pseudo différent de celui du compte : refusé");
  r = await db(null, { op: "query", coll: "joueurs", where: [["pseudo", "in", [a.claims.pseudo]]] });
  assert.equal(r.docs.length, 1);
  const boss = { battu: true, record: 300, parties: 2, victoires: 1, dernieres: [] };
  r = await db(a.idToken, { op: "commit", writes: [{ type: "set", path: "histoire/" + a.uid, data: { nico: boss, updatedAt: ts } }] });
  assert.equal(r.ok, true);
  r = await db(b.idToken, { op: "get", path: "histoire/" + a.uid }); assert.equal(r.status, 403, "histoire d'un autre : illisible");
  r = await db(a.idToken, { op: "commit", writes: [{ type: "set", path: "classement_nico/" + a.uid, data: { pseudo: a.claims.pseudo, record: 300, battu: true, at: ts, updatedAt: ts } }] });
  assert.equal(r.ok, true);
  r = await db(a.idToken, { op: "commit", writes: [{ type: "set", path: "classement_nico/" + a.uid, data: { pseudo: a.claims.pseudo, record: 200, battu: true, at: ts, updatedAt: ts } }] });
  assert.equal(r.status, 403, "record qui baisse : refusé");
});

test("partie en direct : écoute en temps réel et joueurs qui rejoignent", async () => {
  const a = await account("Hote" + (Date.now() % 10000));
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws/db`, { headers: { origin: O } });
  const msgs = []; ws.on("message", m => msgs.push(JSON.parse(String(m))));
  await new Promise(r => ws.on("open", r));
  ws.send(JSON.stringify({ t: "sub", id: "1", q: { coll: "direct/ABCD/joueurs" } }));
  ws.send(JSON.stringify({ t: "sub", id: "2", doc: "direct/ABCD" }));
  await new Promise(r => setTimeout(r, 150));
  assert.deepEqual(msgs.find(m => m.id === "1").docs, []);
  assert.equal(msgs.find(m => m.id === "2").doc.exists, false);
  let r = await db(a.idToken, { op: "commit", writes: [{ type: "set", path: "direct/ABCD", data: { players: ["Hote"], hote: "Hote", scores: {}, settings: {}, started: false, last: null, updatedAt: ts, expireAt: { __t: Date.now() + 3600e3 } } }] });
  assert.equal(r.ok, true);
  r = await db(null, { op: "commit", writes: [{ type: "set", path: "direct/ABCD/joueurs/gabcdefghijklmnop", data: { pseudo: "Léa#guest", compte: false, at: ts } }] });
  assert.equal(r.ok, true);
  await new Promise(r => setTimeout(r, 150));
  assert.equal(msgs.filter(m => m.id === "2").at(-1).doc.exists, true);
  assert.equal(msgs.filter(m => m.id === "1").at(-1).docs[0].data.pseudo, "Léa#guest");
  ws.close();
});

test("saison de Noël : API REST (somme, requête par date, liste)", async () => {
  const P = "/v1/projects/yams-club/databases/(default)/documents";
  let r = await fetch(B + P + ":runAggregationQuery", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ structuredAggregationQuery: { structuredQuery: { from: [{ collectionId: "noel_coups" }] }, aggregations: [{ alias: "t", sum: { field: { fieldPath: "degats" } } }] } }) });
  let j = await r.json(); assert.equal(j[0].result.aggregateFields.t.integerValue, "0");
  r = await fetch(B + P + "/noel_coups?pageSize=300&mask.fieldPaths=degats"); j = await r.json(); assert.deepEqual(j.documents, []);
  r = await fetch(B + P + ":commit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ writes: [] }) });
  assert.equal(r.status, 403, "écriture REST sans compte de service : refusée");
});

test("jeu en ligne : salon (nombre de connectés)", async () => {
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws/lobby`, ["yams"], { headers: { origin: O } });
  const m = await new Promise((ok, ko) => { ws.on("message", d => ok(JSON.parse(String(d)))); ws.on("error", ko); setTimeout(() => ko(new Error("délai")), 3000); });
  assert.equal(m.t, "n"); assert.ok(m.n >= 1);
  ws.close();
});
