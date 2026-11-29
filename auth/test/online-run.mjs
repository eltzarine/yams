// Lance les tests du jeu en ligne : clés de test, faux Firebase (JWKS), serveur local, puis test/online.mjs
import { spawn, execSync } from "child_process";
import http from "http";
import fs from "fs";
execSync("node test/mkkeys.mjs", { stdio: "inherit" });
fs.appendFileSync(".dev.vars", "\nNET_SCALE=0.1\n");
const jwks = fs.readFileSync("test/keys/jwks.json");
const srv = http.createServer((q, r) => { r.writeHead(200, { "content-type": "application/json" }); r.end(jwks); }).listen(8799);
execSync("npx wrangler d1 migrations apply yams-auth --local", { stdio: "inherit", env: { ...process.env, CI: "1" } });
const dev = spawn("npx", ["wrangler", "dev", "--local", "--port", "8787", "--ip", "127.0.0.1"], { stdio: ["ignore", "pipe", "pipe"] });
let log = ""; dev.stdout.on("data", d => log += d); dev.stderr.on("data", d => log += d);
for (let i = 0; i < 120; i++) { try { const r = await fetch("http://127.0.0.1:8787/"); if (r.ok) break; } catch (e) { } await new Promise(r => setTimeout(r, 500)); }
const t = spawn("node", ["test/online.mjs"], { stdio: "inherit" });
const code = await new Promise(r => t.on("exit", r));
if (code) console.log(log.split("\n").filter(l => /error|Error|✘/.test(l)).slice(-30).join("\n"));
dev.kill(); srv.close(); process.exit(code);
