// Ménage de la base à la main (le serveur le fait déjà toutes les heures). Sur le VPS : cd serveur && node scripts/menage.mjs
// Variables : DATA_DIR (dossier des données, ./donnees par défaut) ; MENAGE_ESSAI=1 pour compter sans rien effacer.
import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { menage, texte } from "../src/menage.js";
const db = new DatabaseSync(path.join(path.resolve(process.env.DATA_DIR || "./donnees"), "yams.db"));
db.exec("PRAGMA busy_timeout=5000;");
const essai = process.env.MENAGE_ESSAI === "1";
console.log(texte(menage(db, { essai }), essai));
