// Rattrapage : ajoute au classement des dégâts du Faux Père Noël les parties en ligne jouées avant que l'appli ne le fasse
// (1er décembre 2026 au matin). Pour chaque partie classée (au moins 2 humains, pas abandonnée) de parties_enligne,
// chaque joueur resté jusqu'au bout enlève ses points bruts (400 max, sans bonus) : coup noel_coups/o_{salle}_{compte},
// le même identifiant que celui que l'appli crée elle-même → jamais compté deux fois (création seulement s'il n'existe pas).
// Lancé à la main par le workflow « Noël : rattraper les parties en ligne ». MODE=essai (par défaut) liste sans rien écrire.
// Tests : FS_BASE=http://127.0.0.1:8085/v1/projects/demo-yams/databases/(default)/documents (émulateur, sans compte de service).
import { SignJWT, importPKCS8 } from "jose";

const ECRIRE = process.env.MODE === "ecrire", DEBUT = Date.parse("2026-11-30T23:00:00Z"), FIN = Date.parse(process.env.FIN || "2026-12-24T23:00:00Z");
let BASE = process.env.FS_BASE, H = { "content-type": "application/json", authorization: "Bearer owner" };
if (!BASE) {
  const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || "{}");
  if (!sa.private_key || !sa.project_id) { console.error("FIREBASE_SERVICE_ACCOUNT manquant"); process.exit(1); }
  const key = await importPKCS8(sa.private_key, "RS256");
  const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/cloud-platform" })
    .setProtectedHeader({ alg: "RS256", kid: sa.private_key_id }).setIssuer(sa.client_email)
    .setAudience("https://oauth2.googleapis.com/token").setIssuedAt().setExpirationTime("10m").sign(key);
  const tr = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }) });
  const tok = await tr.json(); if (!tr.ok) { console.error("jeton", tok); process.exit(1); }
  BASE = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/(default)/documents`;
  H.authorization = "Bearer " + tok.access_token;
}
const val = x => { if (!x) return undefined; const [k, v] = Object.entries(x)[0];
  if (k === "integerValue") return +v; if (k === "mapValue") return Object.fromEntries(Object.entries(v.fields || {}).map(([a, b]) => [a, val(b)]));
  if (k === "arrayValue") return (v.values || []).map(val); if (k === "nullValue") return null; return v };
const fields = d => Object.fromEntries(Object.entries(d.fields || {}).map(([a, b]) => [a, val(b)]));
async function list(col) { const out = []; let t = "";
  do { const r = await fetch(`${BASE}/${col}?pageSize=300${t ? "&pageToken=" + t : ""}`, { headers: H }); const j = await r.json();
    if (!r.ok) throw new Error(col + " : " + JSON.stringify(j).slice(0, 300)); out.push(...(j.documents || [])); t = j.nextPageToken || "" } while (t);
  return out }
const id = d => d.name.split("/").pop();
const S = v => ({ stringValue: v }), I = v => ({ integerValue: String(v) });

const deja = new Set((await list("noel_coups")).map(id));
const parties = (await list("parties_enligne")).map(d => fields(d)).filter(p => { const t = Date.parse(p.date); return t >= DEBUT && t < FIN })
  .sort((a, b) => a.date.localeCompare(b.date));
let nb = 0, total = 0, ignorees = 0, doublons = 0; const parJoueur = {};
for (const p of parties) {
  if ((p.humains | 0) < 2 || p.abandon) { ignorees++; console.log(`· ${p.date} ${p.salle} : ignorée (${p.abandon ? "abandon" : "contre le robot"})`); continue }
  for (const j of p.joueurs || []) {
    if (j.robot || j.quitte || !j.uid) continue;
    const u = String(j.uid).replace(/[^A-Za-z0-9]/g, "").slice(0, 20), cid = `o_${p.salle}_${u}`, d = Math.max(0, Math.min(400, j.score | 0));
    if (!d || !/^[A-Z0-9]{6}$/.test(p.salle) || !u) continue;
    if (deja.has(cid)) { doublons++; console.log(`· ${p.date} ${p.salle} ${j.ps} : déjà compté`); continue }
    const jour = Math.min(24, Math.max(1, new Date(Date.parse(p.date) + 3600e3).getUTCDate()));
    console.log(`+ ${p.date} ${p.salle} ${j.ps} : ${d} dégâts`);
    nb++; total += d; parJoueur[j.ps] = (parJoueur[j.ps] || 0) + d;
    if (!ECRIRE) continue;
    const r = await fetch(`${BASE}:commit`, { method: "POST", headers: H, body: JSON.stringify({ writes: [{
      update: { name: `${BASE.replace(/^.*?\/projects\//, "projects/")}/noel_coups/${cid}`, fields: { degats: I(d), type: S("enligne"), jour: I(jour), owner: S(String(j.uid).slice(0, 128)),
        j: { arrayValue: { values: [{ mapValue: { fields: { n: S(String(j.ps).slice(0, 30)), d: I(d), m: { booleanValue: true } } } }] } } } },
      updateTransforms: [{ fieldPath: "at", setToServerValue: "REQUEST_TIME" }], currentDocument: { exists: false } }] }) });
    if (!r.ok) { const t = await r.text(); if (/ALREADY_EXISTS|FAILED_PRECONDITION/.test(t)) { doublons++; nb--; total -= d; parJoueur[j.ps] -= d; continue } throw new Error("écriture " + cid + " : " + t.slice(0, 300)) }
  }
}
console.log(`\n${parties.length} partie(s) en ligne depuis le 1er décembre · ${ignorees} ignorée(s) · ${doublons} déjà comptée(s)`);
console.log(`${ECRIRE ? "Ajouté" : "À ajouter (essai, rien d'écrit)"} : ${nb} coup(s), ${total} dégâts`);
for (const [n, d] of Object.entries(parJoueur).sort((a, b) => b[1] - a[1])) console.log(`  ${n} : ${d}`);
