// Change l'avatar d'un compte (joueurs/{uid}.avatar), retrouvé par son pseudo (sans tenir compte des majuscules).
// Lancé à la main par le workflow « Changer l'avatar d'un compte ». MODE=essai (par défaut) affiche sans rien écrire.
// L'appli reprend l'avatar du compte à la prochaine ouverture (il passe devant celui gardé sur le téléphone).
import { SignJWT, importPKCS8 } from "jose";

const PSEUDO = String(process.argv[2] || "").trim(), AV = String(process.argv[3] || "").trim(), ECRIRE = process.env.MODE === "ecrire";
if (!PSEUDO || !/^[a-z]{2,12}:[0-5]$/.test(AV)) { console.error("usage : avatar.mjs <pseudo> <perso:n° de tenue>  (ex. pistolero:0)"); process.exit(1); }
const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || "{}");
if (!sa.private_key || !sa.project_id) { console.error("FIREBASE_SERVICE_ACCOUNT manquant"); process.exit(1); }
const key = await importPKCS8(sa.private_key, "RS256");
const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/datastore" })
  .setProtectedHeader({ alg: "RS256", kid: sa.private_key_id }).setIssuer(sa.client_email)
  .setAudience("https://oauth2.googleapis.com/token").setIssuedAt().setExpirationTime("10m").sign(key);
const tr = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }) });
const tok = await tr.json(); if (!tr.ok) { console.error("jeton", tok); process.exit(1); }
const BASE = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/(default)/documents`;
const H = { "content-type": "application/json", authorization: "Bearer " + tok.access_token };

const found = []; let t = "";
do { const r = await fetch(`${BASE}/joueurs?pageSize=300&mask.fieldPaths=pseudo&mask.fieldPaths=avatar${t ? "&pageToken=" + t : ""}`, { headers: H }); const j = await r.json();
  if (!r.ok) throw new Error("joueurs : " + JSON.stringify(j).slice(0, 300));
  for (const d of j.documents || []) { const p = d.fields?.pseudo?.stringValue || ""; if (p.toLowerCase() === PSEUDO.toLowerCase()) found.push({ name: d.name, uid: d.name.split("/").pop(), p, av: d.fields?.avatar?.stringValue || "(aucun)" }) }
  t = j.nextPageToken || "" } while (t);
if (found.length !== 1) { console.error(`${found.length} compte(s) avec le pseudo « ${PSEUDO} » : rien n'est changé.`); found.forEach(f => console.error(`  ${f.uid} ${f.p}`)); process.exit(1); }
const f = found[0];
console.log(`${f.p} (${f.uid}) : ${f.av} → ${AV}`);
if (!ECRIRE) { console.log("Essai : rien d'écrit."); process.exit(0); }
const r = await fetch(`https://firestore.googleapis.com/v1/${f.name}?updateMask.fieldPaths=avatar&currentDocument.exists=true`, { method: "PATCH", headers: H,
  body: JSON.stringify({ fields: { avatar: { stringValue: AV } } }) });
if (!r.ok) { console.error("écriture : " + (await r.text()).slice(0, 300)); process.exit(1); }
console.log("Avatar enregistré.");
