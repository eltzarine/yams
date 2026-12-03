/* Règles du Yam's côté serveur (jeu en ligne) : les mêmes que la feuille avec les réglages par défaut
   (index.html : DEFAULTS, compute). Un test vérifie que les deux donnent les mêmes points sur tous les lancers possibles. */
export const DEF = { seuil: 63, prime: 37, petite: 30, grande: 40, yams: 50, fullFixe: 25 };
export const UPPER = ["un", "deux", "trois", "quatre", "cinq", "six"];
export const LOWER = ["brelan", "carre", "full", "petite", "grande", "yams", "chance"];
export const ALL = [...UPPER, ...LOWER];

export function counts(d) { const c = [0, 0, 0, 0, 0, 0, 0]; d.forEach(v => c[v]++); return c; }
export function hasRun(c, len) { let run = 0; for (let v = 1; v <= 6; v++) { run = c[v] ? run + 1 : 0; if (run >= len) return true; } return false; }
const sum = d => d.reduce((a, b) => a + b, 0);

export function pts(k, d) {
  const c = counts(d), mx = Math.max(...c), s = sum(d), u = UPPER.indexOf(k);
  if (u >= 0) return c[u + 1] * (u + 1);
  switch (k) {
    case "brelan": return mx >= 3 ? s : 0;
    case "carre": return mx >= 4 ? s : 0;
    case "full": { const t = c.filter(x => x).sort().join(""); return t === "23" || t === "5" ? DEF.fullFixe : 0; }
    case "petite": return hasRun(c, 4) ? DEF.petite : 0;
    case "grande": return hasRun(c, 5) ? DEF.grande : 0;
    case "yams": return mx === 5 ? DEF.yams : 0;
    case "chance": return s;
  }
  return 0;
}
export const upper = sc => UPPER.reduce((a, k) => a + (sc[k] || 0), 0);
export const total = sc => { const h = upper(sc); return h + (h >= DEF.seuil ? DEF.prime : 0) + LOWER.reduce((a, k) => a + (sc[k] || 0), 0); };

/* ---------- robot : joue à la place d'un joueur absent (même jeu que Nico, sans ses erreurs de tuto) ---------- */
const SACRIFICE = ["un", "yams", "deux", "grande", "trois", "petite", "carre", "full", "quatre", "brelan", "cinq", "six", "chance"];
/* valeurs à garder avant le prochain lancer, ou null = on s'arrête là et on inscrit */
export function botKeep(v, sc) {
  const c = counts(v), open = k => sc[k] == null;
  if (open("yams") && Math.max(...c) === 5) return null;
  if (open("grande") && hasRun(c, 5)) return null;
  if (open("full") && pts("full", v) > 0) return null;
  if ((open("grande") || open("petite")) && hasRun(c, 4)) {
    if (!open("grande")) return null;
    const s = [1, 2, 3].find(s => [0, 1, 2, 3].every(i => c[s + i]));
    return [0, 1, 2, 3].map(i => s + i);
  }
  let val = 0, cnt = 0;
  for (let f = 6; f >= 1; f--) { const w = c[f] + (open(UPPER[f - 1]) ? .3 : 0); if (w > cnt) { cnt = w; val = f; } }
  return v.filter(x => x === val);
}
export function botPick(sc, v) {
  let bk = null, bv = -1;
  ALL.forEach(k => {
    if (sc[k] != null) return; const p = pts(k, v); if (p <= 0) return;
    const u = UPPER.indexOf(k); let s = p;
    if (u >= 0) s = p + (counts(v)[u + 1] >= 3 ? 8 : 0) - (u + 1);
    if (k === "chance") s = p - 14;
    if (s > bv) { bv = s; bk = k; }
  });
  return bk || SACRIFICE.find(k => sc[k] == null);
}
/* h (valeurs gardées) est-il contenu dans v ? */
export function within(h, v) { const c = counts(v); for (const x of h) { if (!c[x]) return false; c[x]--; } return true; }
function d6() { const b = new Uint8Array(1); do crypto.getRandomValues(b); while (b[0] >= 252); return 1 + (b[0] % 6); } // sans biais
export const dice = n => Array.from({ length: n }, d6);

/* classement en ligne : victoire = meilleur total parmi ceux restés jusqu'au bout (égalité : victoire pour chacun), quitter = défaite.
   Saison Wanted : une égalité se départage en mort subite (s.msw = place du gagnant), il n'y a plus qu'un gagnant. */
export function results(s) {
  const humans = s.p.filter(x => !x.bot), stay = humans.filter(x => !x.left);
  const top = stay.length ? Math.max(...stay.map(x => total(x.sc))) : -1, ab = !!(s.ev && s.ev.abandon);
  return humans.map(x => ({ uid: x.uid, ps: x.ps, score: total(x.sc),
    win: !ab && (s.msw != null ? s.p[s.msw] === x : !x.left && total(x.sc) === top) }));
}
