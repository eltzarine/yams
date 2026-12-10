/* Tests complets du jeu en ligne (auth/test/online.mjs) sur le serveur du VPS : faux Firestore pour noter les écritures
   du classement, serveur Node avec NET_SCALE=0.1 (tout va 10 fois plus vite), puis le fichier de tests d'origine. */
import { spawn } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const PORT = 18900, FAKE = 18901, DIR = fs.mkdtempSync(path.join(os.tmpdir(), "yams-online-"));
const writes = [], primes = {}, reads = [];
const fake = http.createServer(async (q, r) => { let b = ""; for await (const c of q) b += c;
  if (q.url === "/token") { r.end(JSON.stringify({ access_token: "tok", expires_in: 3600 })); return; }
  if (q.url === "/writes") { r.end(JSON.stringify(writes)); return; }
  if (q.url.endsWith(":batchGet")) { const d = JSON.parse(b || "{}"); reads.push(d);
    r.end(JSON.stringify((d.documents || []).map(n => primes[n] ? { found: { name: n, fields: primes[n] } } : { missing: n }))); return; }
  const body = JSON.parse(b || "{}");
  (body.writes || []).forEach(w => { const f = w.update && w.update.fields; if (f && f.prime) primes[w.update.name] = { prime: f.prime, primeAt: f.primeAt, primeS: f.primeS }; });
  writes.push({ url: q.url, auth: q.headers.authorization, body }); r.end("{}"); }).listen(FAKE);
const root = new URL("../..", import.meta.url).pathname;
const srv = spawn(process.execPath, ["--import", "./src/register.js", "--disable-warning=ExperimentalWarning", "src/main.js"], { cwd: path.join(root, "serveur"),
  env: { ...process.env, PORT: String(PORT), DATA_DIR: DIR, ORIGINS: "http://localhost:8765", DEV_ECHO_CODE: "1", RP_ID: "localhost", NET_SCALE: "0.1", NET_ORDER: "fixe",
    FS_BASE: `http://127.0.0.1:${FAKE}/v1`, FS_TOKEN_URL: `http://127.0.0.1:${FAKE}/token` }, stdio: ["ignore", "pipe", "pipe"] });
let log = ""; srv.stdout.on("data", d => log += d); srv.stderr.on("data", d => log += d);
for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/sante`)).ok) break; } catch (e) { } await new Promise(r => setTimeout(r, 100)); }
const t = spawn(process.execPath, ["test/online.mjs"], { cwd: path.join(root, "auth"), stdio: "inherit",
  env: { ...process.env, YAMS_B: `http://127.0.0.1:${PORT}`, YAMS_FAKE: `http://127.0.0.1:${FAKE}`, NODE_PATH: path.join(root, "serveur/node_modules") } });
const code = await new Promise(r => t.on("exit", r));
if (code) console.log(log.split("\n").filter(l => /rror|✘/.test(l)).slice(-30).join("\n"));
srv.kill(); fake.close(); fs.rmSync(DIR, { recursive: true, force: true }); process.exit(code);
