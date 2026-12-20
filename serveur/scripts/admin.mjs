// Petites opérations d'administration sur la base du VPS (remplacent les workflows « Renommer un compte » et « Changer l'avatar »).
//   node --import ./src/register.js scripts/admin.mjs renommer <uid> <nouveau pseudo>
//   node --import ./src/register.js scripts/admin.mjs avatar <pseudo> <perso:n° de tenue>   (ex. pistolero:0)
//   node --import ./src/register.js scripts/admin.mjs bonnet <pseudo> [oui|non]             (bonnet de Noël du vainqueur du boss)
// MODE=ecrire pour écrire (par défaut : essai, rien n'est changé). DATA_DIR : dossier des données (./donnees par défaut).
// Le téléphone du joueur reprend le pseudo ou l'avatar tout seul à sa prochaine ouverture de l'appli.
import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { cleanPseudo, normPseudo } from "../../auth/src/index.js";

const [cmd, a, ...rest] = process.argv.slice(2), ECRIRE = process.env.MODE === "ecrire";
const db = new DatabaseSync(path.join(path.resolve(process.env.DATA_DIR || "./donnees"), "yams.db"));
db.exec("PRAGMA busy_timeout=5000;");
const stop = m => { console.error(m); process.exit(1); };

if (cmd === "renommer") {
  if (!/^u[A-Za-z0-9]{1,40}$/.test(a || "")) stop("uid invalide");
  const u = db.prepare("SELECT uid,pseudo FROM users WHERE uid=?").get(a); if (!u) stop("compte introuvable");
  const c = cleanPseudo(rest.join(" ")); if (c.error) stop("pseudo refusé : " + c.error);
  const pris = db.prepare("SELECT uid FROM users WHERE pseudo_norm=? AND uid<>?").get(normPseudo(c.pseudo), a); if (pris) stop("pseudo déjà pris par " + pris.uid);
  console.log(`${a} : ${u.pseudo} → ${c.pseudo}`);
  if (!ECRIRE) { console.log("Essai : rien d'écrit."); process.exit(0); }
  db.prepare("UPDATE users SET pseudo=?,pseudo_norm=? WHERE uid=?").run(c.pseudo, normPseudo(c.pseudo), a);
  console.log("Pseudo enregistré.");
} else if (cmd === "avatar") {
  const av = String(rest[0] || "").trim();
  if (!a || !/^[a-z]{2,12}:[0-5](\+noel)?$/.test(av)) stop("usage : admin.mjs avatar <pseudo> <perso:n° de tenue>  (ex. pistolero:0, ou pistolero:0+noel avec le bonnet de Noël)");
  const found = db.prepare("SELECT path,data FROM docs WHERE coll='joueurs'").all().map(r => ({ path: r.path, d: JSON.parse(r.data) }))
    .filter(r => String(r.d.pseudo || "").toLowerCase() === a.toLowerCase());
  if (found.length !== 1) stop(`${found.length} compte(s) avec le pseudo « ${a} » : rien n'est changé.` + found.map(f => "\n  " + f.path).join(""));
  const f = found[0]; console.log(`${f.d.pseudo} (${f.path.split("/")[1]}) : ${f.d.avatar || "(aucun)"} → ${av}`);
  if (!ECRIRE) { console.log("Essai : rien d'écrit."); process.exit(0); }
  db.prepare("UPDATE docs SET data=?,updated=? WHERE path=?").run(JSON.stringify({ ...f.d, avatar: av }), Date.now(), f.path);
  console.log("Avatar enregistré.");
} else if (cmd === "bonnet") {
  // bonnet de Noël du vainqueur du boss : posé sur l'avatar actuel du compte (« oui », par défaut) ou retiré (« non »)
  const on = String(rest[0] || "oui").trim().toLowerCase() !== "non";
  if (!a) stop("usage : admin.mjs bonnet <pseudo> [oui|non]");
  const found = db.prepare("SELECT path,data FROM docs WHERE coll='joueurs'").all().map(r => ({ path: r.path, d: JSON.parse(r.data) }))
    .filter(r => String(r.d.pseudo || "").toLowerCase() === a.toLowerCase());
  if (found.length !== 1) stop(`${found.length} compte(s) avec le pseudo « ${a} » : rien n'est changé.` + found.map(f => "\n  " + f.path).join(""));
  const f = found[0], base = String(f.d.avatar || "").replace(/\+noel$/, "");
  if (!/^[a-z]{2,12}:[0-5]$/.test(base)) stop(`${f.d.pseudo} n'a pas encore choisi d'avatar : rien n'est changé.`);
  const av = base + (on ? "+noel" : ""); console.log(`${f.d.pseudo} (${f.path.split("/")[1]}) : ${f.d.avatar} → ${av}`);
  if (!ECRIRE) { console.log("Essai : rien d'écrit."); process.exit(0); }
  db.prepare("UPDATE docs SET data=?,updated=? WHERE path=?").run(JSON.stringify({ ...f.d, avatar: av }), Date.now(), f.path);
  console.log("Avatar enregistré.");
} else stop("commandes : renommer <uid> <pseudo> | avatar <pseudo> <perso:n> | bonnet <pseudo> [oui|non]");
