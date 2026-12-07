// Sauvegarde de la base : une copie cohérente (VACUUM INTO, possible serveur allumé) + les clés de signature, gardées 14 jours.
// Variables : DATA_DIR (données), SAUVEGARDES (dossier des copies), GARDER_JOURS (14 par défaut).
// Restaurer : arrêter le serveur, copier yams-AAAA-MM-JJ.db en donnees/yams.db (et keys.json), relancer.
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
const DATA = path.resolve(process.env.DATA_DIR || "./donnees"), OUT = path.resolve(process.env.SAUVEGARDES || "./sauvegardes");
const GARDER = Number(process.env.GARDER_JOURS || 14);
fs.mkdirSync(OUT, { recursive: true, mode: 0o700 });
const jour = new Date().toISOString().slice(0, 10), f = path.join(OUT, `yams-${jour}.db`);
fs.rmSync(f, { force: true });
const db = new DatabaseSync(path.join(DATA, "yams.db")); db.exec("PRAGMA busy_timeout=10000;");
db.prepare("VACUUM INTO ?").run(f); db.close();
fs.chmodSync(f, 0o600);
if (fs.existsSync(path.join(DATA, "keys.json"))) fs.copyFileSync(path.join(DATA, "keys.json"), path.join(OUT, "keys.json"));
const limite = Date.now() - GARDER * 86400e3;
for (const x of fs.readdirSync(OUT)) if (/^yams-\d{4}-\d{2}-\d{2}\.db$/.test(x) && fs.statSync(path.join(OUT, x)).mtimeMs < limite) fs.rmSync(path.join(OUT, x));
console.log(`Sauvegarde : ${f} (${Math.round(fs.statSync(f).size / 1024)} Ko)`);
