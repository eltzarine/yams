// Lance les tests du jeu en ligne : clés de test, faux Firebase (JWKS), serveur local, puis test/online.mjs
import { spawn, execSync } from "child_process";
import http from "http";
import fs from "fs";
execSync("node test/mkkeys.mjs", { stdio: "inherit" });
fs.appendFileSync(".dev.vars", "\nNET_SCALE=0.1\nNET_ORDER=fixe\nFS_TOKEN_URL=http://127.0.0.1:8797/token\nFS_BASE=http://127.0.0.1:8797/v1\nWANTED_APERCU=1\n");
/* faux Firestore : on note les écritures du classement */
const writes = [];
const fake = http.createServer(async (q, r) => { let b = ""; for await (const c of q) b += c;
  if (q.url === "/token") { r.end(JSON.stringify({ access_token: "tok", expires_in: 3600 })); return }
  if (q.url === "/writes") { r.end(JSON.stringify(writes)); return }
  if (q.url === "/primes") { r.end(JSON.stringify(primes)); return }
  /* primes (saison Wanted) : le faux Firestore garde prime/primeAt/primeS de chaque fiche écrite et les rend en lecture (batchGet) */
  if (q.url.endsWith(":batchGet")) { const d = JSON.parse(b || "{}"); reads.push(d);
    r.end(JSON.stringify((d.documents || []).map(n => primes[n] ? { found: { name: n, fields: primes[n] } } : { missing: n }))); return }
  const body = JSON.parse(b || "{}");
  (body.writes || []).forEach(w => { const f = w.update && w.update.fields; if (f && f.prime) primes[w.update.name] = { prime: f.prime, primeAt: f.primeAt, primeS: f.primeS }; });
  writes.push({ url: q.url, auth: q.headers.authorization, body }); r.end("{}") }).listen(8797);
const primes = {}, reads = [];
const jwks = fs.readFileSync("test/keys/jwks.json");
const srv = http.createServer((q, r) => { r.writeHead(200, { "content-type": "application/json" }); r.end(jwks); }).listen(8799);
execSync("npx wrangler d1 migrations apply yams-auth --local", { stdio: "inherit", env: { ...process.env, CI: "1" } });
const dev = spawn("npx", ["wrangler", "dev", "--local", "--port", "8787", "--ip", "127.0.0.1"], { stdio: ["ignore", "pipe", "pipe"] });
let log = ""; dev.stdout.on("data", d => log += d); dev.stderr.on("data", d => log += d);
for (let i = 0; i < 120; i++) { try { const r = await fetch("http://127.0.0.1:8787/"); if (r.ok) break; } catch (e) { } await new Promise(r => setTimeout(r, 500)); }
const t = spawn("node", ["test/online.mjs"], { stdio: "inherit" });
const code = await new Promise(r => t.on("exit", r));
if (code) console.log(log.split("\n").filter(l => /error|Error|✘/.test(l)).slice(-30).join("\n"));
dev.kill(); srv.close(); fake.close(); process.exit(code);
