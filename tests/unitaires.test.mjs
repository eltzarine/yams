// Tests unitaires : calcul des points, jeu des boss (Nico, Père Bruno), pouvoirs du chapitre 2.
// Le vrai code du site (index.html et story/story.js) est chargé tel quel dans Node, avec un faux navigateur minimal :
// rien n'est recopié, donc un changement de règle dans le jeu est testé sans toucher à ce fichier.
// Lancé par « npm test » (voir package.json), ou seul : node unitaires.test.mjs
import fs from "fs";
import vm from "vm";

const racine = new URL("../", import.meta.url);
const html = fs.readFileSync(new URL("index.html", racine), "utf8");
const histoire = fs.readFileSync(new URL("story/story.js", racine), "utf8");

let n = 0, f = 0;
const t = (m, c) => { n++; if (c) console.log("✓", m); else { f++; console.log("✗", m) } };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ---------- faux navigateur ---------- */
// élément « tout-terrain » : chaque propriété existe, chaque appel marche (le jeu dessine dans le vide)
const tout = () => { const cible = function () {}; return new Proxy(cible, {
  get: (o, k) => k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : k in o ? o[k] : (o[k] = tout()),
  set: (o, k, v) => { o[k] = v; return true }, apply: () => tout() }) };
const stock = new Map([["yamsSon", "0"], ["yamsMusique", "0"]]); // sons et musique coupés
const ctx = {
  console, URLSearchParams, URL, setTimeout, clearTimeout, setInterval, clearInterval, performance, structuredClone,
  requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
  document: tout(), navigator: {}, location: { search: "", origin: "http://test", pathname: "/" },
  localStorage: { getItem: k => stock.has(k) ? stock.get(k) : null, setItem: (k, v) => stock.set(k, String(v)), removeItem: k => stock.delete(k) },
  addEventListener: () => {}, removeEventListener: () => {}, matchMedia: () => ({ matches: false, addEventListener() {} }),
};
ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx;
vm.createContext(ctx);

/* ---------- règles de la feuille : le bloc « calcul » d'index.html ---------- */
const debut = html.indexOf("const UPPER="), fin = html.indexOf("/* ---------- rendu ---------- */");
if (debut < 0 || fin < 0) throw new Error("index.html : bloc des règles introuvable (const UPPER= … /* ---------- rendu ---------- */)");
vm.runInContext(html.slice(debut, fin) + "\nglobalThis.__F={S,compute,totals,counts,hasRun,DEFAULTS,ALL};", ctx, { filename: "index.html (règles)" });
const F = ctx.__F;

/* ---------- mode histoire : story.js, avec un accès de test aux fonctions internes ---------- */
const ancre = "window.Story={open,close};";
if (!histoire.includes(ancre)) throw new Error("story.js : « " + ancre + " » introuvable");
const crochet = `globalThis.__H={G,botPick,botKeep,NIA,gain,usable,power,divine,myThrow,best,total,pts,
  setCH:c=>{CH=c},setBox:b=>{box=b},setToss:x=>{toss=x},setRoot:r=>{root=r}};`;
vm.runInContext(histoire.replace(ancre, crochet + ancre), ctx, { filename: "story/story.js" });
const H = ctx.__H;
H.setRoot(tout());

// hasard reproductible : les mêmes « parties au hasard » à chaque lancement
let graine = 20261129;
const alea = () => { graine = (graine * 1103515245 + 12345) % 2147483648; return graine / 2147483648 };
vm.runInContext("Math", ctx).random = alea;
const de = () => 1 + Math.floor(alea() * 6);

/* ================= 1. Calcul des points ================= */
const reg = s => { F.S.settings = { ...F.DEFAULTS, ...s } };
const p = (k, d) => F.compute(k, d).pts;
reg({});
t("les 1 à 6 : nombre de dés × valeur", p("un", [1, 1, 3, 4, 1]) === 3 && p("six", [6, 6, 6, 6, 2]) === 24 && p("trois", [1, 2, 4, 5, 6]) === 0);
t("brelan = somme des dés (3 identiques ou plus)", p("brelan", [4, 4, 4, 2, 1]) === 15 && p("brelan", [5, 5, 5, 5, 5]) === 25 && p("brelan", [4, 4, 2, 2, 1]) === 0);
t("carré = somme des dés (4 identiques ou plus)", p("carre", [3, 3, 3, 3, 6]) === 18 && p("carre", [3, 3, 3, 6, 6]) === 0);
t("full fixe 25 (3 + 2), et un Yam's compte comme full", p("full", [2, 2, 5, 5, 5]) === 25 && p("full", [6, 6, 6, 6, 6]) === 25 && p("full", [2, 2, 2, 5, 6]) === 0 && p("full", [2, 2, 2, 2, 5]) === 0);
t("petite suite 30 (4 dés qui se suivent, dans le désordre)", p("petite", [4, 1, 3, 2, 6]) === 30 && p("petite", [3, 4, 5, 6, 6]) === 30 && p("petite", [1, 2, 3, 5, 6]) === 0);
t("grande suite 40 (1-5 ou 2-6), et elle vaut aussi la petite", p("grande", [5, 4, 3, 2, 1]) === 40 && p("grande", [2, 3, 4, 5, 6]) === 40 && p("grande", [1, 2, 3, 4, 6]) === 0 && p("petite", [2, 3, 4, 5, 6]) === 30);
t("Yam's 50 (5 identiques)", p("yams", [4, 4, 4, 4, 4]) === 50 && p("yams", [4, 4, 4, 4, 3]) === 0);
t("chance = somme des dés", p("chance", [1, 2, 3, 4, 6]) === 16 && p("chance", [6, 6, 6, 6, 6]) === 30);
reg({ fullMode: "somme", petite: 25, grande: 35, yams: 60 });
t("réglages de la partie : full à la somme, suites et Yam's modifiés", p("full", [2, 2, 5, 5, 5]) === 19 && p("petite", [1, 2, 3, 4, 4]) === 25 && p("grande", [1, 2, 3, 4, 5]) === 35 && p("yams", [1, 1, 1, 1, 1]) === 60);
reg({});
F.S.scores = { 0: { un: 3, deux: 6, trois: 9, quatre: 12, cinq: 15, six: 18, brelan: 20, full: 25, chance: 22 }, 1: { un: 3, deux: 6, trois: 9, quatre: 12, cinq: 15, six: 12 } };
const t0 = F.totals(0), t1 = F.totals(1);
t("prime +37 dès 63 pile en haut", t0.haut === 63 && t0.prime === 37 && t0.manque === 0 && t0.bas === 67 && t0.total === 167);
t("pas de prime à 57, il manque 6", t1.haut === 57 && t1.prime === 0 && t1.manque === 6 && t1.total === 57);
reg({ seuil: 50, prime: 20 });
t("seuil et prime réglables", F.totals(1).prime === 20 && F.totals(1).total === 77);
reg({});
t("case barrée (0) comptée sans erreur", (F.S.scores = { 0: { yams: 0, chance: 12 } }, F.totals(0).total === 12));

/* ================= 2. Le jeu des boss ================= */
// faux tapis : 5 dés avec un identifiant chacun, comme dice-box
let prochainId = 0;
const tapis = { rolls: [] };
const poser = vals => { tapis.rolls = vals.map(v => ({ value: v, rollId: prochainId++ })); H.G.vals = vals.slice() };
H.setBox({ getRollResults: () => [tapis], clear() {}, roll: async () => {}, reroll: async () => {} });
const ids = () => tapis.rolls.map(r => r.rollId);
const valeurs = l => l.map(id => tapis.rolls.find(r => r.rollId === id).value);

H.setCH(2); // Père Bruno : ne fait pas d'erreurs volontaires, ses choix sont prévisibles
poser([3, 3, 3, 3, 3]);
t("garde tout avec un Yam's quand la case est libre", H.botKeep(H.G.vals, {}, 1) === null);
poser([1, 2, 3, 4, 5]);
t("garde tout avec une grande suite", H.botKeep(H.G.vals, {}, 1) === null);
poser([2, 3, 4, 5, 2]);
const k1 = H.botKeep(H.G.vals, {}, 1);
t("petite suite, grande libre : garde les 4 dés de la suite", Array.isArray(k1) && eq(valeurs(k1).sort(), [2, 3, 4, 5]));
poser([6, 6, 2, 6, 1]);
const k2 = H.botKeep(H.G.vals, {}, 1);
t("sinon garde les dés les plus nombreux", Array.isArray(k2) && eq(valeurs(k2), [6, 6, 6]));
poser([5, 5, 5, 5, 5]);
t("prend le Yam's quand il le fait", H.botPick({}, H.G.vals) === "yams");
t("Yam's déjà pris : prend une autre case avec des points", (k => k !== "yams" && H.pts(k, H.G.vals) > 0)(H.botPick({ yams: 50 }, H.G.vals)));
const plein = Object.fromEntries(F.ALL.map(k => [k, 0])); delete plein.un;
t("dernière case libre : la prend, même à 0", (poser([6, 6, 6, 6, 5]), H.botPick(plein, H.G.vals) === "un"));

// 300 parties complètes au hasard, Nico (avec ses erreurs du tuto) puis Bruno
for (const ch of [1, 2]) {
  H.setCH(ch); let toutBon = true, scoresOk = true, gardeOk = true, total = 0;
  for (let partie = 0; partie < 150; partie++) {
    const sc = {};
    for (let tour = 0; tour < 13; tour++) {
      poser([de(), de(), de(), de(), de()]);
      for (let lancer = 1; lancer < 3; lancer++) {
        const garde = H.botKeep(H.G.vals, sc, lancer);
        if (garde === null) break;
        if (!garde.every(id => ids().includes(id))) gardeOk = false;
        poser(tapis.rolls.map(r => garde.includes(r.rollId) ? r.value : de()));
      }
      const k = H.botPick(sc, H.G.vals);
      if (!k || sc[k] != null || !F.ALL.includes(k)) toutBon = false;
      sc[k] = H.pts(k, H.G.vals);
      if (sc[k] !== p(k, H.G.vals)) scoresOk = false;
    }
    if (Object.keys(sc).length !== 13) toutBon = false;
    total += H.total(sc);
  }
  const nom = ch === 1 ? "Nico" : "Père Bruno";
  t(`${nom}, 150 parties au hasard : 13 cases différentes, jamais une case déjà prise`, toutBon);
  t(`${nom} : ne garde que des dés présents sur le tapis`, gardeOk);
  t(`${nom} : points inscrits = points de la feuille`, scoresOk);
  t(`${nom} : score moyen plausible (${Math.round(total / 150)})`, total / 150 > 100 && total / 150 < 300);
}

// Faux Père Noël (chapitre 3) : stratégie optimale (NIA), mêmes points que la feuille, plus fort que Nico et Bruno
{ let memes = true;
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) for (let c = 1; c <= 6; c++) for (let d = 1; d <= 6; d++) for (let e = 1; e <= 6; e++) {
    const v = [a, b, c, d, e]; F.ALL.forEach((k, i) => { if (H.NIA.pt(i, v) !== p(k, v)) memes = false }) }
  t("Père Noël : ses points = ceux de la feuille, sur les 7 776 lancers", memes); }
H.setCH(3);
H.G.nia = H.NIA.turn({}); poser([4, 4, 4, 4, 4]);
t("Père Noël : garde tout avec un Yam's quand la case est libre", H.botKeep(H.G.vals, {}, 0) === null && H.botPick({}, H.G.vals) === "yams");
H.G.nia = H.NIA.turn({}); poser([6, 6, 2, 6, 1]);
t("Père Noël : avec trois 6, garde les trois 6", (k => Array.isArray(k) && eq(valeurs(k), [6, 6, 6]))(H.botKeep(H.G.vals, {}, 0)));
{ let toutBon = true, gardeOk = true, scoresOk = true, total = 0; const N = 150;
  for (let partie = 0; partie < N; partie++) {
    const sc = {};
    for (let tour = 0; tour < 13; tour++) {
      H.G.nia = H.NIA.turn(sc); poser([de(), de(), de(), de(), de()]);
      for (let n = 0; n < 2; n++) { // n = lancers faits − 1, comme dans botTurn
        const garde = H.botKeep(H.G.vals, sc, n);
        if (garde === null) break;
        if (!garde.every(id => ids().includes(id))) gardeOk = false;
        poser(tapis.rolls.map(r => garde.includes(r.rollId) ? r.value : de()));
      }
      const k = H.botPick(sc, H.G.vals);
      if (!k || sc[k] != null || !F.ALL.includes(k)) toutBon = false;
      sc[k] = H.pts(k, H.G.vals); if (sc[k] !== p(k, H.G.vals)) scoresOk = false;
    }
    if (Object.keys(sc).length !== 13) toutBon = false;
    total += H.total(sc);
  }
  H.G.nia = null;
  t("Père Noël, 150 parties au hasard : 13 cases différentes, jamais une case déjà prise", toutBon);
  t("Père Noël : ne garde que des dés présents sur le tapis", gardeOk);
  t("Père Noël : points inscrits = points de la feuille", scoresOk);
  t(`Père Noël : joue fort, au moins 230 de moyenne (${Math.round(total / N)} ; 247 en théorie)`, total / N >= 230);
}

/* ================= 3. Pouvoirs du chapitre 2 ================= */
H.setCH(2);
const neuf = () => { H.G.pw = { me: { gel: 0, rel: 0, qua: 0, dbl: 0 }, bot: { gel: 0, rel: 0, qua: 0, dbl: 0 } } };
const gagne = vals => { neuf(); H.G.phase = "me"; poser(vals); H.gain("me"); return Object.keys(H.G.pw.me).filter(k => H.G.pw.me[k]) };
t("full → geler un dé", eq(gagne([2, 2, 6, 6, 6]), ["gel"]));
t("petite suite → relancer un dé", eq(gagne([1, 2, 3, 4, 6]), ["rel"]));
t("grande suite → 4e lancer (pas en plus la relance)", eq(gagne([2, 3, 4, 5, 6]), ["qua"]));
t("Yam's → double garanti (pas en plus le gel du full)", eq(gagne([4, 4, 4, 4, 4]), ["dbl"]));
t("brelan ou rien → aucun pouvoir", eq(gagne([4, 4, 4, 1, 2]), []) && eq(gagne([1, 2, 4, 5, 1]), []));
neuf(); H.G.pw.me.gel = 1; poser([3, 3, 5, 5, 5]); H.gain("me");
t("jamais deux fois le même pouvoir", H.G.pw.me.gel === 1);
neuf(); poser([3, 3, 5, 5, 5]); H.gain("bot");
t("Bruno gagne ses pouvoirs de son côté", H.G.pw.bot.gel === 1 && H.G.pw.me.gel === 0);

const etat = o => Object.assign(H.G, { phase: "me", busy: false, hold: false, pending: null, extra: false, dbl: false, throws: 1, react: false, arm: null, reactN: 0 }, o);
neuf(); H.G.pw.me.qua = 1; H.G.pw.me.dbl = 1;
etat({ throws: 2 });
t("4e lancer : seulement après le 3e lancer", !H.usable("qua") && (etat({ throws: 3 }), H.usable("qua")));
H.power("qua");
t("4e lancer utilisé : un lancer en plus, pouvoir consommé", H.G.extra === true && H.G.pw.me.qua === 0 && !H.usable("qua"));
etat({ throws: 1 });
t("double garanti : avant le 3e lancer", H.usable("dbl") && (etat({ throws: 3 }), !H.usable("dbl")));
etat({ throws: 1 }); H.power("dbl");
t("double garanti utilisé : actif pour le prochain lancer, pouvoir consommé", H.G.dbl === true && H.G.pw.me.dbl === 0);

H.G.locked = new Set(); H.G.frozen = new Set(); poser([1, 2, 3, 4, 5]);
etat({ phase: "bot", react: true, reactN: 0 }); H.G.pw.me.gel = 1;
t("geler : possible juste après un lancer de Bruno", H.usable("gel"));
etat({ phase: "bot", react: true, reactN: 2 });
t("geler : plus possible après son 2e lancer", !H.usable("gel"));
etat({ phase: "bot", react: true, reactN: 0 }); H.G.locked = new Set(ids().slice(0, 3)); H.G.frozen = new Set(ids().slice(3));
t("geler : impossible quand tous ses dés sont gardés ou gelés", !H.usable("gel"));

// dé gelé : jamais relancé au tour du joueur
let relances = null;
H.setToss(async l => { relances = l; poser(tapis.rolls.map(r => l.includes(r.rollId) ? de() : r.value)); return { v: H.G.vals, broken: false } });
neuf(); poser([1, 2, 3, 4, 5]); const gel = ids()[4], garde = ids()[0];
etat({ throws: 1 }); H.G.locked = new Set([garde]); H.G.frozen = new Set([gel]);
await H.myThrow();
t("dé gelé et dé gardé ne sont pas relancés", Array.isArray(relances) && relances.length === 3 && !relances.includes(gel) && !relances.includes(garde));

// double garanti : après le lancer, au moins deux dés identiques parmi les dés lancés
let okDouble = true;
for (let i = 0; i < 25; i++) {
  neuf(); H.G.locked = new Set(); H.G.frozen = new Set(); etat({ throws: 1 });
  poser([1, 2, 3, 5, 6]); // lancer sans paire : le pouvoir relance un dé à la fois jusqu'à en obtenir une
  H.setToss(async l => { poser(tapis.rolls.map(r => l.includes(r.rollId) ? de() : r.value)); return { v: H.G.vals, broken: false } });
  await H.divine(ids());
  const c = {}; if (!H.G.vals.some(v => (c[v] = (c[v] || 0) + 1) >= 2)) okDouble = false;
}
t("double garanti : 25 essais, toujours au moins une paire", okDouble);

/* ---------- jeu en ligne : le serveur compte les mêmes points que la feuille, sur tous les lancers possibles ---------- */
const R = await import(new URL("auth/src/regles.js", racine));
let pareil = true;
F.S.settings = { ...F.DEFAULTS };
for (let x = 0; x < 7776; x++) { const v = [0, 1, 2, 3, 4].map(i => 1 + Math.floor(x / 6 ** i) % 6);
  for (const k of F.ALL) if (R.pts(k, v) !== F.compute(k, v).pts) { pareil = false; break } }
t("en ligne : mêmes points que la feuille sur les 7776 lancers", pareil);
t("en ligne : mêmes cases que la feuille", eq([...R.ALL].sort(), [...F.ALL].sort()));
let robotOk = true;
for (let i = 0; i < 300; i++) { const sc = {}; const libres = R.ALL.filter(() => Math.random() < .6); R.ALL.forEach(k => { if (!libres.includes(k)) sc[k] = 0 });
  if (!libres.length) continue; const v = R.dice(5), k = R.botPick(sc, v), keep = R.botKeep(v, sc);
  if (sc[k] != null || (keep && !R.within(keep, v))) robotOk = false }
t("en ligne : le robot choisit toujours une case libre et garde des dés sortis", robotOk);

const P = (ps, chance, o = {}) => ({ uid: "u" + ps, ps, sc: { chance }, ...o });
let res = R.results({ p: [P("a", 20), P("b", 25), P("c", 25)], ev: { k: "end" } });
t("classement en ligne : égalité en tête = victoire pour les deux", eq(res.map(x => x.win), [false, true, true]));
res = R.results({ p: [P("a", 30, { left: true }), P("b", 10), P("r", 29, { bot: true })], ev: { k: "end" } });
t("classement en ligne : partir = défaite, robot ignoré", eq(res.map(x => [x.ps, x.win]), [["a", false], ["b", true]]));
{ const p = [P("a", 20), P("b", 25), P("c", 25)];
  res = R.results({ p, msw: 2, ev: { k: "end", msw: 2 } });
  t("saison Wanted : égalité départagée en mort subite = un seul gagnant", eq(res.map(x => x.win), [false, false, true])); }
console.log(`\n${n - f}/${n} tests unitaires réussis`);
process.exit(f ? 1 : 0);
