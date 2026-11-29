// Renomme un compte (administrateur) : génère la requête SQL pour la base D1 des comptes.
// Usage : node scripts/renommer.mjs <uid> <nouveau pseudo>  → écrit /tmp/renommer.sql
// Le téléphone du joueur prend le nouveau pseudo tout seul à sa prochaine ouverture de l'appli (GET /me).
import { writeFileSync } from "node:fs";
import { cleanPseudo, normPseudo } from "../src/index.js";
const [uid, ...rest] = process.argv.slice(2);
if (!/^u[A-Za-z0-9]{10,40}$/.test(uid || "")) { console.error("uid invalide"); process.exit(1); }
const c = cleanPseudo(rest.join(" "));
if (c.error) { console.error("pseudo refusé : " + c.error); process.exit(1); }
const q = s => "'" + s.replace(/'/g, "''") + "'";
writeFileSync("/tmp/renommer.sql",
  `SELECT uid, pseudo AS ancien_pseudo FROM users WHERE uid=${q(uid)};\n` +
  `UPDATE users SET pseudo=${q(c.pseudo)}, pseudo_norm=${q(normPseudo(c.pseudo))} WHERE uid=${q(uid)};\n` +
  `SELECT uid, pseudo AS nouveau_pseudo FROM users WHERE uid=${q(uid)};\n`);
console.log(`${uid} → ${c.pseudo}`);
