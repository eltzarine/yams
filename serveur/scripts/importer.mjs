// Bascule : recopie les données de Firebase (Firestore) et des comptes (base D1 du mini-serveur Cloudflare) dans la base du VPS.
// À lancer UNE fois, serveur arrêté, au moment de la bascule (les nouveautés écrites sur Firebase après ne sont pas reprises).
//
//   1. Comptes : npx wrangler d1 execute yams-auth --remote --json --command "SELECT uid,email,pseudo,pseudo_norm,created FROM users" > comptes.json
//   2. FIREBASE_SERVICE_ACCOUNT='{...}' COMPTES=comptes.json DATA_DIR=./donnees node --disable-warning=ExperimentalWarning scripts/importer.mjs
//      ESSAI=1 pour tout lire et compter sans rien écrire.
//
// Collections reprises : celles qui durent (historique, profils, mode histoire, classements, Noël). Les parties en cours (direct, invitations)
// et les salles en ligne ne sont pas reprises : elles durent quelques minutes. Les clés Face ID non plus : elles sont liées à l'ancienne
// adresse du site, chaque joueur se reconnecte une fois par code puis réactive Face ID.
// Coût côté Firebase : une lecture par document recopié (quelques milliers au plus), une seule fois.
// Tests : FS_SOURCE=<adresse …/documents> (un autre serveur du club en mode test, « Bearer owner ») à la place du compte de service.
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { SignJWT, importPKCS8 } from "jose";
import { fields } from "../src/fsrest.js";
import { Store } from "../src/store.js";

export const COLLECTIONS = ["parties", "joueurs", "histoire", "parties_enligne", "classement_enligne", "classement_nico", "classement_bruno", "noel_coups"];
const ESSAI = process.env.ESSAI === "1";

let BASE = process.env.FS_SOURCE, H = { authorization: "Bearer owner" };
if (!BASE) {
  const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || "{}");
  if (!sa.private_key || !sa.project_id) { console.error("FIREBASE_SERVICE_ACCOUNT manquant"); process.exit(1); }
  const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/datastore" })
    .setProtectedHeader({ alg: "RS256", kid: sa.private_key_id }).setIssuer(sa.client_email)
    .setAudience("https://oauth2.googleapis.com/token").setIssuedAt().setExpirationTime("10m").sign(await importPKCS8(sa.private_key, "RS256"));
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }) });
  const t = await r.json(); if (!r.ok) { console.error("jeton", t); process.exit(1); }
  BASE = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/(default)/documents`; H.authorization = "Bearer " + t.access_token;
}
BASE = BASE.replace(/\/$/, "");

const DATA = path.resolve(process.env.DATA_DIR || "./donnees"); fs.mkdirSync(DATA, { recursive: true });
const db = new DatabaseSync(path.join(DATA, "yams.db"));
db.exec("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;");
const ROOT = new URL("../..", import.meta.url).pathname;
for (const f of fs.readdirSync(path.join(ROOT, "auth/migrations")).filter(f => f.endsWith(".sql")).sort()) db.exec(fs.readFileSync(path.join(ROOT, "auth/migrations", f), "utf8"));
new Store(db); // crée la table des documents si besoin

// ---- comptes ----
let comptes = [];
if (process.env.COMPTES) {
  const j = JSON.parse(fs.readFileSync(process.env.COMPTES, "utf8"));
  comptes = Array.isArray(j) ? (j[0] && Array.isArray(j[0].results) ? j[0].results : j) : [];
} else console.log("COMPTES non donné : comptes non repris");
const insU = db.prepare("INSERT INTO users(uid,email,pseudo,pseudo_norm,created) VALUES(?,?,?,?,?) ON CONFLICT(uid) DO UPDATE SET email=excluded.email,pseudo=excluded.pseudo,pseudo_norm=excluded.pseudo_norm");

// ---- documents ----
const insD = db.prepare("INSERT INTO docs(path,coll,data,created,updated) VALUES(?,?,?,?,?) ON CONFLICT(path) DO UPDATE SET data=excluded.data,created=excluded.created,updated=excluded.updated");
const bilan = {};
async function liste(coll) {
  const out = []; let t = "";
  do {
    const r = await fetch(`${BASE}/${coll}?pageSize=300${t ? "&pageToken=" + encodeURIComponent(t) : ""}`, { headers: H }); const j = await r.json();
    if (!r.ok) throw new Error(coll + " : " + JSON.stringify(j).slice(0, 300));
    out.push(...(j.documents || [])); t = j.nextPageToken || "";
  } while (t);
  return out;
}
const docs = [];
for (const c of COLLECTIONS) { const l = await liste(c); bilan[c] = l.length; docs.push(...l); }

if (!ESSAI) {
  db.exec("BEGIN");
  try {
    for (const u of comptes) insU.run(String(u.uid), String(u.email), u.pseudo ?? null, u.pseudo_norm ?? null, Number(u.created) || Math.floor(Date.now() / 1000));
    for (const d of docs) {
      const p = d.name.replace(/^.*?\/documents\//, "");
      insD.run(p, p.split("/").slice(0, -1).join("/"), JSON.stringify(fields(d.fields)), Date.parse(d.createTime) || Date.now(), Date.parse(d.updateTime) || Date.now());
    }
    db.exec("COMMIT");
  } catch (e) { db.exec("ROLLBACK"); throw e; }
}
console.log((ESSAI ? "Essai (rien écrit) : " : "Recopié : ") + `${comptes.length} comptes · ` + Object.entries(bilan).map(([k, v]) => `${v} ${k}`).join(" · ") + ` · ${docs.length} documents en tout`);
