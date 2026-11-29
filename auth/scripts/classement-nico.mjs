// Remplit le classement public contre Nico (classement_nico/{uid}) à partir des fiches privées histoire/{uid}.
// Pour chaque compte qui a déjà affronté Nico : pseudo (joueurs/{uid}), record, ✓ s'il l'a battu.
// Garde le meilleur des deux si une ligne existe déjà. Sans risque à relancer.
// Lancé à la main par le workflow « Remplir le classement Nico ».
// Tests : FS_BASE=http://127.0.0.1:8085/v1/projects/demo-yams/databases/(default)/documents (émulateur, sans compte de service).
import { SignJWT, importPKCS8 } from "jose";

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

const fiches = await list("histoire");
const pseudos = Object.fromEntries((await list("joueurs")).map(d => [id(d), fields(d).pseudo]));
const lignes = Object.fromEntries((await list("classement_nico")).map(d => [id(d), fields(d)]));
let ajout = 0, maj = 0, rien = 0, sans = 0;
for (const d of fiches) {
  const u = id(d), n = fields(d).nico || {}, rec = Math.max(0, Math.min(1200, n.record | 0));
  if (!rec) { rien++; continue }
  const ps = typeof pseudos[u] === "string" && pseudos[u] ? pseudos[u].slice(0, 30) : null;
  if (!ps) { sans++; console.log(`::warning::${u} : pas de pseudo public, ignoré`); continue }
  const cur = lignes[u], old = cur ? cur.record | 0 : -1, best = Math.max(rec, old), battu = !!n.battu || !!(cur && cur.battu);
  // date du record : celle gardée si le record ne change pas, sinon la partie du record dans les 20 dernières, sinon maintenant
  const g = (n.dernieres || []).filter(x => x && (x.s | 0) === best && x.d).sort((a, b) => String(a.d).localeCompare(String(b.d)))[0];
  const at = cur && best === old && cur.at ? cur.at : g && !isNaN(Date.parse(g.d)) ? new Date(g.d).toISOString() : new Date().toISOString();
  if (cur && cur.pseudo === ps && best === old && !!cur.battu === battu) { rien++; continue }
  const body = { fields: { pseudo: { stringValue: ps }, record: { integerValue: String(best) }, battu: { booleanValue: battu },
    at: { timestampValue: at }, updatedAt: { timestampValue: new Date().toISOString() } } };
  const r = await fetch(`${BASE}/classement_nico/${u}`, { method: "PATCH", headers: H, body: JSON.stringify(body) });
  if (!r.ok) { console.error(u, await r.text()); process.exit(1) }
  cur ? maj++ : ajout++; console.log(`${ps} : ${best}${battu ? " ✓" : ""}${cur ? " (mis à jour)" : ""}`);
}
console.log(`Fiches lues : ${fiches.length} · ajoutés : ${ajout} · mis à jour : ${maj} · inchangés ou sans partie : ${rien} · sans pseudo : ${sans}`);
