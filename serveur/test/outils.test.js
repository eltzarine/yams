// Scripts d'administration : recopie des données depuis Firestore (un serveur du club en mode test joue Firestore) et admin.mjs
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import net from "node:net";

const CWD = new URL("..", import.meta.url).pathname;
const libre = () => new Promise(r => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
const SRC = fs.mkdtempSync(path.join(os.tmpdir(), "yams-src-")), DST = fs.mkdtempSync(path.join(os.tmpdir(), "yams-dst-"));
const PORT = await libre();
const srv = spawn(process.execPath, ["--import", "./src/register.js", "--disable-warning=ExperimentalWarning", "src/main.js"], { cwd: CWD, stdio: "ignore",
  env: { ...process.env, PORT: String(PORT), DATA_DIR: SRC, TEST_ADMIN: "1", ORIGINS: "http://localhost" } });
after(() => { srv.kill(); fs.rmSync(SRC, { recursive: true, force: true }); fs.rmSync(DST, { recursive: true, force: true }); });
for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/sante`)).ok) break; } catch (e) { } await new Promise(r => setTimeout(r, 100)); }
const FS = `http://127.0.0.1:${PORT}/v1/projects/yams-club/databases/(default)/documents`;
const S = v => ({ stringValue: v }), I = v => ({ integerValue: String(v) });
const run = (script, env, args = []) => execFileSync(process.execPath, ["--import", "./src/register.js", "--disable-warning=ExperimentalWarning", script, ...args],
  { cwd: CWD, env: { ...process.env, DATA_DIR: DST, ...env }, encoding: "utf8" });

test("importer : documents (dates, tableaux, objets), plusieurs pages, comptes ; parties en cours laissées", async () => {
  const writes = [];
  for (let i = 0; i < 320; i++) writes.push({ update: { name: `projects/yams-club/databases/(default)/documents/noel_coups/c${i}`, fields: { degats: I(i), at: { timestampValue: "2026-12-03T10:00:00Z" } } } });
  writes.push({ update: { name: "projects/yams-club/databases/(default)/documents/joueurs/uAbc", fields: { pseudo: S("César"), avatar: S("pistolero:1") } } });
  writes.push({ update: { name: "projects/yams-club/databases/(default)/documents/parties/p1", fields: { winner: S("César"), top: I(250),
    ranking: { arrayValue: { values: [{ mapValue: { fields: { n: S("César"), t: I(250) } } }] } } } } });
  writes.push({ update: { name: "projects/yams-club/databases/(default)/documents/direct/K7P2Q", fields: { players: { arrayValue: {} } } } });
  const r = await fetch(FS + ":commit", { method: "POST", headers: { authorization: "Bearer owner", "content-type": "application/json" }, body: JSON.stringify({ writes }) });
  assert.equal(r.status, 200, await r.text());
  const comptes = path.join(DST, "comptes.json");
  fs.writeFileSync(comptes, JSON.stringify([{ results: [{ uid: "uAbc", email: "c@x.fr", pseudo: "César", pseudo_norm: "cesar", created: 1700000000 }], success: true }]));
  assert.match(run("scripts/importer.mjs", { FS_SOURCE: FS, COMPTES: comptes, ESSAI: "1" }), /Essai.*1 comptes.*320 noel_coups/);
  const out = run("scripts/importer.mjs", { FS_SOURCE: FS, COMPTES: comptes });
  assert.match(out, /Recopié : 1 comptes · 1 parties · 1 joueurs .* 320 noel_coups · 322 documents/);
  const db = new DatabaseSync(path.join(DST, "yams.db"));
  const doc = p => { const x = db.prepare("SELECT data FROM docs WHERE path=?").get(p); return x && JSON.parse(x.data); };
  assert.deepEqual(doc("parties/p1"), { winner: "César", top: 250, ranking: [{ n: "César", t: 250 }] });
  assert.deepEqual(doc("noel_coups/c7"), { degats: 7, at: { __t: Date.parse("2026-12-03T10:00:00Z") } });
  assert.equal(doc("direct/K7P2Q"), undefined);
  assert.equal(db.prepare("SELECT pseudo FROM users WHERE uid='uAbc'").get().pseudo, "César");
  db.close();
});

test("admin : renommer et avatar (essai puis écriture)", () => {
  assert.match(run("scripts/admin.mjs", {}, ["renommer", "uAbc", "Cesario"]), /César → Cesario\nEssai/);
  run("scripts/admin.mjs", { MODE: "ecrire" }, ["renommer", "uAbc", "Cesario"]);
  assert.match(run("scripts/admin.mjs", { MODE: "ecrire" }, ["avatar", "césar", "barman:2"]), /pistolero:1 → barman:2/);
  const db = new DatabaseSync(path.join(DST, "yams.db"));
  assert.equal(db.prepare("SELECT pseudo FROM users WHERE uid='uAbc'").get().pseudo, "Cesario");
  assert.equal(JSON.parse(db.prepare("SELECT data FROM docs WHERE path='joueurs/uAbc'").get().data).avatar, "barman:2");
  db.close();
});
