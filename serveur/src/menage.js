/* Ménage de la base (remplace le workflow nocturne « Ménage Firestore ») :
   - directs inactifs depuis plus de 24 h, avec les joueurs qui les ont rejoints
   - joueurs rejoints restés seuls (direct déjà supprimé) depuis plus de 24 h
   - invitations de plus de 10 minutes
   Ne touche jamais à l'historique (« parties ») ni aux profils de comptes (« joueurs/{uid} » à la racine).
   Lancé par le serveur toutes les heures, ou à la main : node scripts/menage.mjs (MENAGE_ESSAI=1 pour compter sans effacer). */
const JOUR = 24 * 3600e3, INVITATION = 10 * 60e3;
const ts = (data, champ) => { const v = data && data[champ]; return v && typeof v.__t === "number" ? v.__t : 0; };

export function menage(db, { essai = false, now = Date.now(), notify } = {}) {
  const vieux = now - JOUR, bilan = { directs: 0, "joueurs rejoints": 0, invitations: 0 }, del = [];
  const lire = coll => db.prepare("SELECT path,data FROM docs WHERE coll=?").all(coll).map(r => ({ path: r.path, data: JSON.parse(r.data) }));
  const directs = new Map(lire("direct").map(d => [d.path, d]));
  // 1) directs inactifs et tous leurs joueurs
  for (const d of directs.values()) if (ts(d.data, "updatedAt") < vieux) {
    del.push(d.path); bilan.directs++;
    for (const j of lire(d.path + "/joueurs")) { del.push(j.path); bilan["joueurs rejoints"]++; }
  }
  // 2) joueurs dont le direct n'existe plus : seulement ceux de plus de 24 h
  const orphelins = db.prepare("SELECT DISTINCT coll FROM docs WHERE coll LIKE 'direct/%/joueurs'").all().map(r => r.coll);
  for (const c of orphelins) if (!directs.has(c.slice(0, -"/joueurs".length)))
    for (const j of lire(c)) if (ts(j.data, "at") < vieux) { del.push(j.path); bilan["joueurs rejoints"]++; }
  // 3) invitations expirées
  for (const d of lire("invitations")) if (ts(d.data, "at") < now - INVITATION) { del.push(d.path); bilan.invitations++; }
  if (!essai && del.length) {
    const st = db.prepare("DELETE FROM docs WHERE path=?"), colls = new Set();
    db.exec("BEGIN"); try { for (const p of del) { st.run(p); colls.add(p.split("/").slice(0, -1).join("/")); } db.exec("COMMIT"); } catch (e) { db.exec("ROLLBACK"); throw e; }
    if (notify) for (const c of colls) notify(c);
  }
  return bilan;
}
export const texte = (bilan, essai) => (essai ? "Essai (rien effacé) : " : "Ménage fait : ") + Object.entries(bilan).map(([k, v]) => `${v} ${k}`).join(", ");
