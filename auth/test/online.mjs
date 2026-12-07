// Tests du jeu en ligne en local (wrangler dev, NET_SCALE=0.1 : tout va 10 fois plus vite)
// Lancement : node test/online-run.mjs (démarre les clés, le serveur local, puis ce fichier)
import { SignJWT, importPKCS8, jwtVerify, importJWK } from "jose";
import fs from "fs";
const B = process.env.YAMS_B || "http://127.0.0.1:8787", W = B.replace(/^http/, "ws"), O = "http://localhost:8765";
const NODE = !!process.env.YAMS_B; // serveur du VPS (serveur/) : la session s'obtient en échangeant le jeton auprès du serveur
const sa = NODE ? null : JSON.parse(fs.readFileSync("test/keys/sa.json"));
const saPub = NODE ? null : await importJWK(JSON.parse(fs.readFileSync("test/keys/sa_pub.jwk")), "RS256");
const idKey = NODE ? null : await importPKCS8(fs.readFileSync("test/keys/id_priv.pem", "utf8"), "RS256");
let fails = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const call = async (method, path, body, token) => {
  const r = await fetch(B + path, { method, headers: { origin: O, "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}), "cf-connecting-ip": "9.9." + (Math.random() * 200 | 0) + "." + (Math.random() * 200 | 0) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, ...(await r.json()) };
};
async function idTokenFrom(custom) {
  if (NODE) return (await call("POST", "/auth/token", { token: custom })).idToken;
  const { payload } = await jwtVerify(custom, saPub, { issuer: sa.client_email, audience: "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit" });
  return new SignJWT({ ...(payload.claims || {}) }).setProtectedHeader({ alg: "RS256", kid: "idk1" }).setIssuer("test-issuer").setAudience("yams-gaillon").setSubject(payload.uid).setIssuedAt().setExpirationTime("1h").sign(idKey);
}
const tag = Date.now() % 100000;
async function member(name) {
  const email = `${name.toLowerCase()}${tag}@exemple.fr`;
  const c = (await call("POST", "/code/request", { email })).devCode;
  const v = await call("POST", "/code/verify", { email, code: c });
  let t = await idTokenFrom(v.token);
  const p = await call("POST", "/pseudo", { pseudo: name + tag }, t);
  return { ps: name + tag, token: await idTokenFrom(p.token) };
}
/* client WebSocket : garde le dernier état et les messages reçus */
function client(path, token, av) {
  return new Promise((res, rej) => {
    const ws = new WebSocket(W + path + (av ? (path.includes("?") ? "&" : "?") + "av=" + av : ""), token ? ["yams", token] : ["yams"]);
    const c = { ws, msgs: [], s: null, me: -1, send: o => ws.send(JSON.stringify(o)), closed: false };
    ws.onmessage = e => { const m = JSON.parse(e.data); c.msgs.push(m); if (m.t === "s") { c.s = m.s; c.me = m.me; } };
    ws.onopen = () => res(c); ws.onerror = e => rej(e); ws.onclose = () => { c.closed = true; };
  });
}
const until = async (f, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return true; await wait(40); } return false; };

const a = await member("Alice"), b = await member("Bruno"), c = await member("Chloe"), d = await member("Dede"), e = await member("Eve");

/* ---------- salon : nombre de connectés, partie rapide, invitations ---------- */
const anon = await client("/ws/lobby");
ok(await until(() => anon.msgs.some(m => m.t === "n")), "salon : on reçoit le nombre de joueurs connectés (sans compte aussi)");
const la = await client("/ws/lobby", a.token, "biker:2"), lb = await client("/ws/lobby", b.token), lc = await client("/ws/lobby", c.token);
ok(await until(() => anon.msgs.filter(m => m.t === "n").pop()?.n >= 4), "salon : le nombre monte avec les connexions");
anon.send({ t: "quick" });
ok(await until(() => anon.msgs.some(m => m.t === "err" && m.e === "compte")), "partie rapide refusée sans compte");
lc.send({ t: "busy", b: true });
await wait(100);
la.send({ t: "quick" });
ok(await until(() => la.msgs.some(m => m.t === "go")), "partie rapide : une salle est ouverte");
const room = la.msgs.find(m => m.t === "go").room;
ok(/^[A-Z0-9]{6}$/.test(room), "code de salle à 6 caractères");
ok(await until(() => lb.msgs.some(m => m.t === "inv" && m.room === room && m.from === a.ps)), "invitation reçue par un joueur connecté");
await wait(200);
ok(!lc.msgs.some(m => m.t === "inv"), "pas d'invitation pour un joueur déjà en partie");
ok(!la.msgs.some(m => m.t === "inv"), "pas d'invitation pour soi-même");

/* ---------- salle : sans compte refusé, entrées, démarrage ---------- */
const refus = await new Promise(r => { const w = new WebSocket(W + "/ws/room?id=" + room, ["yams"]); w.onopen = () => r("ouvert"); w.onerror = () => r("refus"); w.onclose = () => r("refus"); });
ok(refus === "refus", "salle refusée sans compte");
const ra = await client("/ws/room?id=" + room, a.token, "biker:2");
ok(await until(() => ra.s && ra.s.ph === "wait" && ra.s.p.length === 1 && ra.me === 0), "l'hôte est dans la salle d'attente");
ok(ra.s.p[0].av === "biker:2" && ra.s.p[0].ps === a.ps, "avatar et pseudo de l'hôte");
/* un autre joueur qui fait « partie rapide » entre automatiquement dans cette salle */
await wait(150);
lb.send({ t: "quick" });
ok(await until(() => lb.msgs.some(m => m.t === "go" && m.room === room && m.deja)), "partie rapide : on rejoint la salle déjà ouverte");
const rb = await client("/ws/room?id=" + room, b.token);
ok(await until(() => ra.s.p.length === 2 && rb.me === 1), "deuxième joueur ajouté (vu par l'hôte)");
/* réactions dès la salle d'attente : les 3 phrases de l'attente (12 à 14) et le mot libre */
{
  const rs = c => c.msgs.filter(m => m.t === "r");
  await until(() => rb.s && rb.s.ph === "wait");
  rb.send({ t: "react", k: 12 });
  ok(await until(() => rs(ra).length === 1) && rs(ra)[0].p === 1 && rs(ra)[0].k === 12 && ra.s.ph === "wait", "salle d'attente : réaction relayée (phrase de l'attente)");
  ra.send({ t: "react", k: 15 });
  await wait(150); ok(!rs(rb).some(m => m.k === 15), "salle d'attente : numéro au-delà des 15 phrases ignoré");
  ra.msgs = ra.msgs.filter(m => m.t !== "r"); rb.msgs = rb.msgs.filter(m => m.t !== "r");
}
await wait(3500);
ok(ra.s.ph === "wait", "pas de chrono : la salle attend toujours au bout de 30 s (3 s ici)");
ra.send({ t: "ready", b: true });
ok(await until(() => rb.s.p[0].rdy === true), "Alice est prête (vu par Bruno)");
await wait(300); ok(ra.s.ph === "wait", "un seul joueur prêt : on attend");
rb.send({ t: "ready", b: true });
ok(await until(() => ra.s.ph === "play", 1500), "tout le monde est prêt : la partie se lance à 2");
ok(["parvis", "eglise", "noel", "western"].includes(ra.s.stage), "décor tiré au hasard");
ok(ra.s.cur === 0 && ra.s.rd === 1 && ra.s.th === 0, "Alice commence, round 1");
ok(ra.s.dw === 0 && rb.s.dw === 0 && ra.s.p[0].ps === rb.s.p[0].ps, "tirage « Qui commence ? » transmis à tous (NET_ORDER=fixe : le premier arrivé)");
ok(await until(() => lb.msgs.some(m => m.t === "inv-off" && m.room === room)), "invitation retirée quand la partie démarre");
const late = await client("/ws/room?id=" + room, c.token);
ok(await until(() => late.msgs.some(m => m.t === "err" && m.e === "lancee")), "impossible d'entrer dans une partie lancée");

/* ---------- réactions : relayées à la salle, jamais gardées ---------- */
{
  const rs = c => c.msgs.filter(m => m.t === "r"), seq = ra.s.seq;
  ra.send({ t: "react", k: 1 });
  ok(await until(() => rs(ra).length === 1 && rs(rb).length === 1) && rs(rb)[0].p === 0 && rs(rb)[0].k === 1, "réaction relayée à toute la salle, avec le joueur et le numéro de la phrase");
  ra.send({ t: "react", k: 2 });
  await wait(150); ok(rs(rb).length === 1, "une réaction toutes les 5 s par joueur (0,5 s ici) : la deuxième est ignorée");
  rb.send({ t: "react", x: "  Salut\n les   potes  " + "!".repeat(60) });
  ok(await until(() => rs(ra).length === 2) && rs(ra)[1].p === 1 && rs(ra)[1].x.startsWith("Salut les potes !") && rs(ra)[1].x.length === 40, "mot libre : une ligne, 40 caractères au plus");
  await wait(550);
  ra.send({ t: "react", k: 99 }); ra.send({ t: "react", x: " \n " }); rb.send({ t: "react", k: -1 });
  await wait(150); ok(rs(ra).length === 2 && rs(rb).length === 2, "numéro inconnu ou mot vide : rien n'est relayé");
  ok(ra.s.seq === seq, "une réaction ne change pas l'état de la partie");
}
/* ---------- tour : contrôles du serveur ---------- */
rb.send({ t: "roll", v: [1, 2, 3, 4, 5], h: [] });
await wait(150); ok(ra.s.th === 0, "un joueur qui n'a pas la main ne peut pas lancer");
ra.send({ t: "pick", k: "chance" });
await wait(150); ok(ra.s.p[0].sc.chance == null, "pas de case sans avoir lancé");
const dl0 = ra.s.dl;
ra.send({ t: "roll", v: [6, 6, 6, 2, 1], h: [] });
ok(await until(() => ra.s.th === 1 && rb.s.v.join() === "6,6,6,2,1"), "lancer reçu par tout le monde");
ok(ra.s.ext && ra.s.dl - dl0 === 2000, "il a joué : + 20 s sur son tour (2 s ici)");
ra.send({ t: "hold", h: [6, 6, 6] });
ok(await until(() => rb.s.h.join() === "6,6,6"), "dés gardés visibles chez les autres");
ra.send({ t: "roll", v: [5, 5, 6, 3, 1], h: [6, 6, 6] });
await wait(150); ok(ra.s.th === 1, "triche refusée : les dés gardés ne peuvent pas changer");
ra.send({ t: "roll", v: [6, 6, 6, 6, 3], h: [6, 6, 6] });
ok(await until(() => ra.s.th === 2), "relance avec les dés gardés");
ok(ra.s.dl - dl0 === 2000, "le bonus ne compte qu'une fois par tour");
ra.send({ t: "pick", k: "six" });
ok(await until(() => ra.s.p[0].sc.six === 24 && ra.s.cur === 1), "case inscrite, points comptés par le serveur, au suivant");
ok(rb.s.ev.k === "pick" && rb.s.ev.c === "six" && rb.s.ev.pts === 24, "le coup est annoncé à tous");
ok(ra.s.p[0].tot === 24, "total calculé par le serveur");

/* ---------- absent : 30 s (3 s ici) puis le robot joue ---------- */
ok(await until(() => rb.s.p[1].ab && rb.s.ev && (rb.s.ev.k === "absent" || rb.s.th > 0), 4500), "Bruno ne joue pas : il passe absent");
ok(await until(() => Object.keys(rb.s.p[1].sc).length === 1 && rb.s.cur === 0, 4000), "le robot a joué son tour");
/* Bruno revient : il reprend au tour suivant */
rb.send({ t: "back" });
ok(await until(() => !ra.s.p[1].ab), "Bruno est revenu");
ra.send({ t: "roll", v: [1, 1, 2, 2, 2], h: [] });
await until(() => ra.s.th === 1);
ra.send({ t: "pick", k: "full" });
ok(await until(() => ra.s.cur === 1 && ra.s.p[0].sc.full === 25), "full à 25");
await wait(300);
ok(!rb.s.p[1].ab && rb.s.th === 0, "Bruno a la main, le robot ne joue pas à sa place");
rb.send({ t: "roll", v: [1, 2, 3, 4, 6], h: [] });
await until(() => rb.s.th === 1);
rb.send({ t: "pick", k: "petite" });
ok(await until(() => rb.s.p[1].sc.petite === 30 && rb.s.cur === 0), "Bruno joue lui-même : petite suite 30");

/* ---------- reconnexion : téléphone fermé puis rouvert ---------- */
rb.ws.close();
await wait(200);
ok(await until(() => ra.s.p[1].on === false), "Bruno déconnecté (vu par Alice)");
const seq0 = ra.s.seq, nA = ra.msgs.length;
const rb2 = await client("/ws/room?id=" + room, b.token);
ok(await until(() => rb2.s && rb2.me === 1 && rb2.s.ph === "play" && rb2.s.p[1].sc.petite === 30), "Bruno retrouve sa partie en cours");
ok(rb2.msgs.find(m => m.t === "s").sync === true, "reconnexion : l'état reçu est marqué « sync » (rien à rejouer)");
ok(await until(() => ra.s.p[1].on === true) && ra.s.seq === seq0, "reconnexion : les autres le revoient en ligne, sans nouvel état (le dernier coup n'est pas rejoué)");
ok(!ra.msgs.slice(nA).some(m => m.sync || m.nack), "reconnexion : pas de « sync » pour les autres");

/* ---------- coups renvoyés après une coupure : numérotés, jamais joués deux fois ---------- */
ra.send({ t: "roll", n: 2, v: [3, 3, 3, 1, 2], h: [] });
ok(await until(() => ra.msgs.some(m => m.nack)) && ra.s.th === 0, "lancer n° 2 alors que le n° 1 s'est perdu : refusé, le téléphone se recale");
ra.send({ t: "roll", n: 1, v: [3, 3, 3, 1, 2], h: [] });
ok(await until(() => ra.s.th === 1), "lancer n° 1 reçu");
const seq1 = ra.s.seq, nS = ra.msgs.filter(m => m.sync).length;
ra.send({ t: "roll", n: 1, v: [3, 3, 3, 1, 2], h: [] });
ok(await until(() => ra.msgs.filter(m => m.sync).length === nS + 1) && ra.s.th === 1 && ra.s.seq === seq1, "le même lancer renvoyé : confirmé, pas rejoué");
const nN = ra.msgs.filter(m => m.nack).length;
ra.send({ t: "pick", k: "trois", n: 2, rd: ra.s.rd });
ok(await until(() => ra.msgs.filter(m => m.nack).length === nN + 1) && ra.s.p[0].sc.trois == null, "case choisie sur un lancer que le serveur n'a pas reçu : refusée (pas de points sur d'anciens dés)");
const rdA = ra.s.rd;
ra.send({ t: "pick", k: "trois", n: 1, rd: rdA });
ok(await until(() => ra.s.p[0].sc.trois === 9 && ra.s.cur === 1), "case inscrite avec son numéro de lancer");
const seq2 = ra.s.seq, nS2 = ra.msgs.filter(m => m.sync).length;
ra.send({ t: "pick", k: "trois", n: 1, rd: rdA });
ok(await until(() => ra.msgs.filter(m => m.sync).length === nS2 + 1) && ra.s.seq === seq2 && ra.s.cur === 1, "la même case renvoyée : confirmée, pas rejouée");

/* ---------- abandon : Alice quitte, Bruno quitte → partie close ---------- */
ra.send({ t: "leave" });
ok(await until(() => rb2.s.p[0].ab && rb2.s.p[0].left), "Alice a quitté : le robot joue pour elle");
rb2.send({ t: "leave" });
ok(await until(() => rb2.s.ph === "end" || ra.closed), "tout le monde est parti : partie close");
const fw = async () => (await (await fetch((process.env.YAMS_FAKE || "http://127.0.0.1:8797") + "/writes")).json());
ok(await until(() => true) && (await (async () => { for (let i = 0; i < 40; i++) { if ((await fw()).length) return true; await wait(100) } return false })()), "fin de partie à 2 joueurs : classement écrit par le serveur");
const w1 = (await fw())[0], ws1 = w1.body.writes;
const rk1 = ws1.filter(x => /classement_enligne/.test(x.update.name)), fi1 = ws1.find(x => /parties_enligne/.test(x.update.name));
ok(w1.auth === "Bearer tok" && rk1.length === 2, "une ligne par joueur dans classement_enligne");
ok(rk1.every(x => x.updateTransforms[0].fieldPath === "defaites"), "partie quittée : défaite pour chacun");
const F1 = fi1 && fi1.update.fields, J1 = F1 && F1.joueurs.arrayValue.values.map(v => v.mapValue.fields);
ok(!!fi1 && ws1.length === 3, "fiche de la partie dans la même écriture que le classement");
ok(F1 && F1.classee.booleanValue === true && F1.abandon.booleanValue === true && F1.humains.integerValue === "2" && F1.robot.booleanValue === false
  && /^\d{4}-\d\d-\d\dT/.test(F1.date.stringValue) && fi1.updateTransforms[0].fieldPath === "createdAt", "fiche : date, abandon, partie classée");
ok(J1 && J1.length === 2 && J1.every(j => j.quitte.booleanValue === true && j.gagne.booleanValue === false) && J1.some(j => j.ps.stringValue === a.ps)
  && J1.some(j => +j.refus.integerValue >= 2) && J1.some(j => +j.reconnexions.integerValue >= 1), "fiche : joueurs, coups refusés et reconnexions comptés");
ok(rk1.some(x => x.update.fields.pseudo.stringValue === a.ps) && rk1.every(x => x.updateTransforms.some(t => t.fieldPath === "record")), "pseudo et record envoyés");

/* ---------- 4 joueurs : prêts, et un téléphone qui ne répond plus ne bloque pas le départ ---------- */
const go4 = await client("/ws/lobby", d.token), le = await client("/ws/lobby", e.token);
const lc2 = await client("/ws/lobby", c.token);
go4.send({ t: "quick" });
await until(() => go4.msgs.some(m => m.t === "go"));
const r4 = go4.msgs.find(m => m.t === "go").room;
const p1 = await client("/ws/room?id=" + r4, d.token);
await until(() => p1.s && p1.s.p.length === 1);
const p2 = await client("/ws/room?id=" + r4, e.token), p3 = await client("/ws/room?id=" + r4, c.token);
await until(() => p1.s.p.length === 3);
p1.send({ t: "ready", b: true });
await wait(200);
ok(p1.s.ph === "wait", "à 3, un seul prêt : on attend");
const p4 = await client("/ws/room?id=" + r4, a.token);
ok(await until(() => p1.s.p.length === 4), "4e joueur assis");
await wait(300); ok(p1.s.ph === "wait", "à 4, pas de départ automatique : on attend que tout le monde soit prêt");
const p5 = await client("/ws/room?id=" + r4, b.token);
ok(await until(() => p5.msgs.some(m => m.t === "err")), "5e joueur refusé");
/* Chloé (p3) envoie un ping puis plus rien : connexion morte (iPhone en pause) */
p3.send({ t: "ping" });
ok(await until(() => p3.msgs.some(m => m.t === "pong")), "ping : le serveur répond");
p2.send({ t: "ready", b: true }); p4.send({ t: "ready", b: true });
for (let i = 0; i < 30 && p1.s.ph === "wait"; i++) { p1.send({ t: "ping" }); p2.send({ t: "ping" }); p4.send({ t: "ping" }); await wait(100); }
ok(await until(() => p1.s.ph === "play", 4000), "Chloé ne répond plus : la partie démarre sans elle");
ok(p1.s.p.length === 3 && !p1.s.p.some(x => x.ps === c.ps), "partie à 3, sans Chloé");
ok(await until(() => p3.me === -1), "Chloé n'est pas dans la partie (elle verra « déjà commencé »)");

/* ---------- seul au bout de 30 s : robot ---------- */
lc2.send({ t: "quick" });
await until(() => lc2.msgs.some(m => m.t === "go"));
const rs = lc2.msgs.find(m => m.t === "go").room;
const solo = await client("/ws/room?id=" + rs, c.token);
ok(await until(() => solo.s && solo.s.ph === "wait"), "salle d'attente ouverte");
solo.send({ t: "ready", b: true });
await wait(3500);
ok(solo.s.ph === "wait", "seul, même prêt et au bout de 30 s (3 s ici) : la salle reste ouverte");
solo.send({ t: "bot" });
ok(await until(() => solo.s.ph === "play" && solo.s.p[1].bot && solo.s.p[1].ps === "Robot"), "partie contre le robot");

/* ---------- contre le robot (ou un boss) : on reste invitable, pour rejoindre une vraie partie ---------- */
lc2.send({ t: "busy", b: true, bot: true });
lb.send({ t: "busy", b: true });
await wait(150);
le.send({ t: "quick" });
ok(await until(() => le.msgs.some(m => m.t === "go")), "Eve ouvre une salle");
const r5 = le.msgs.filter(m => m.t === "go").pop().room;
ok(await until(() => lc2.msgs.some(m => m.t === "inv" && m.room === r5)), "Chloé, contre le robot, reçoit l'invitation");
await wait(200);
ok(!lb.msgs.some(m => m.t === "inv" && m.room === r5), "Bruno, en vraie partie, ne la reçoit pas");
const re5 = await client("/ws/room?id=" + r5, e.token);
await until(() => re5.s && re5.s.p.length === 1);
await wait(200);
go4.send({ t: "busy", b: true, bot: true });
ok(await until(() => go4.msgs.some(m => m.t === "inv" && m.room === r5)), "Dédé lance un combat : la salle qui attend déjà lui est proposée tout de suite");
re5.send({ t: "leave" });

/* ---------- partie complète : 13 tours, fin et classement ---------- */
for (let n = 0; n < 13; n++) {
  await until(() => solo.s.cur === 0 && solo.s.th === 0 && solo.s.ph === "play", 8000);
  const libre = ["un", "deux", "trois", "quatre", "cinq", "six", "brelan", "carre", "full", "petite", "grande", "yams", "chance"].find(k => solo.s.p[0].sc[k] == null);
  solo.send({ t: "roll", v: [6, 6, 6, 6, 6], h: [] });
  await until(() => solo.s.th === 1);
  solo.send({ t: "pick", k: libre });
  await until(() => solo.s.p[0].sc[libre] != null);
}
ok(await until(() => solo.s.ph === "end", 10000), "fin de partie après 13 tours chacun");
ok(Object.keys(solo.s.p[0].sc).length === 13 && Object.keys(solo.s.p[1].sc).length === 13, "13 cases remplies pour chacun");
/* le robot montre ses dés gardés (hold) avant chaque relance, et ce sont bien eux qui restent */
{ const st = solo.msgs.filter(m => m.t === "s").map(m => m.s); let n = 0, bad = 0;
  st.forEach((x, i) => { if (!x.ev || x.ev.k !== "roll" || x.ev.p !== 1 || x.th < 2) return; n++;
    const hd = st.slice(0, i).reverse().find(y => y.ev), cnt = a => a.reduce((c, v) => (c[v] = (c[v] || 0) + 1, c), {});
    const kept = cnt(x.h), had = cnt(hd ? hd.v : []), now = cnt(x.v);
    if (!hd || hd.ev.k !== "hold" || hd.ev.p !== 1 || JSON.stringify(hd.h) !== JSON.stringify(x.h) || hd.th !== x.th - 1
      || Object.keys(kept).some(v => kept[v] > (had[v] || 0) || kept[v] > (now[v] || 0))) bad++; });
  ok(n > 0 && bad === 0, `robot : dés gardés montrés avant chaque relance (${n} relances, ${bad} sans)`); }
ok(solo.s.ev.k === "end" && solo.s.ev.rank.length === 2, "classement de fin envoyé");
await wait(500);
ok(!(await fw()).some(w => w.body.writes.some(x => /classement_enligne/.test(x.update.name) && x.update.fields.pseudo.stringValue === c.ps)), "partie contre le robot : ne compte pas au classement");
const fiR = (await fw()).flatMap(w => w.body.writes).find(x => /parties_enligne/.test(x.update.name) && x.update.fields.robot.booleanValue === true
  && x.update.fields.joueurs.arrayValue.values.some(v => v.mapValue.fields.ps.stringValue === c.ps));
ok(!!fiR && fiR.update.fields.classee.booleanValue === false && fiR.update.fields.tours.integerValue === "13"
  && fiR.update.fields.joueurs.arrayValue.values.every(v => v.mapValue.fields.cases.integerValue === "13"), "partie contre le robot : fiche écrite (non classée, 13 tours)");
/* ---------- saison Wanted : égalité → mort subite, puis primes ---------- */
{
  const f = await member("Fanny"), g = await member("Gus");
  const id = "W" + Array.from({ length: 5 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.random() * 32 | 0]).join("");
  const rf = await client("/ws/room?id=" + id + "&w=1", f.token), rg = await client("/ws/room?id=" + id + "&w=1", g.token);
  ok(await until(() => rf.s && rf.s.p.length === 2 && rf.s.w === true), "Wanted : salle marquée (téléphone avec la saison)");
  rf.send({ t: "ready", b: true }); rg.send({ t: "ready", b: true });
  ok(await until(() => rf.s.ph === "play"), "Wanted : la partie démarre");
  ok(rf.s.stage === "western", "Wanted : décor Far West pour toute la salle");
  const CASES = ["un", "deux", "trois", "quatre", "cinq", "six", "brelan", "carre", "full", "petite", "grande", "yams", "chance"];
  for (let r = 0; r < 13; r++) for (const [c, me] of [[rf, 0], [rg, 1]]) {
    await until(() => c.s.cur === me && c.s.rd === r + 1 && c.s.th === 0 && !c.s.nx, 8000);
    c.send({ t: "roll", n: 1, v: [6, 6, 6, 6, 6], h: [] }); await until(() => c.s.th === 1);
    c.send({ t: "pick", k: CASES[r], n: 1, rd: r + 1 }); await until(() => c.s.p[me].sc[CASES[r]] != null);
  }
  ok(await until(() => rf.s.ms && rf.s.ev.k === "ms"), "égalité au total : mort subite annoncée (pas de victoire partagée)");
  ok(rf.s.ph === "play" && rf.s.cur === 0 && rf.s.ms.q.join() === "0,1" && rf.s.rd === 14, "mort subite : les deux ex æquo, Fanny lance en premier");
  rf.send({ t: "pick", k: "chance", n: 1, rd: 14 });
  ok(await until(() => rf.msgs.some(m => m.nack)), "mort subite : pas de case à inscrire");
  await until(() => rf.s.dl - Date.now() < 3000 || true); await wait(450);
  rf.send({ t: "roll", n: 1, v: [1, 2, 1, 1, 1], h: [] });
  ok(await until(() => rf.s.ms.r[0] === 6 && rf.s.ev.ms === 6), "mort subite : lancer de Fanny, total 6");
  rf.send({ t: "roll", n: 2, v: [6, 6, 6, 6, 6], h: [] });
  ok(await until(() => rf.msgs.filter(m => m.nack).length >= 2) && rf.s.ms.r[0] === 6, "mort subite : un seul lancer");
  ok(await until(() => rg.s.cur === 1 && rg.s.th === 0, 4000), "mort subite : au tour de Gus");
  rg.send({ t: "roll", n: 1, v: [6, 6, 5, 6, 6], h: [] });
  ok(await until(() => rf.s.ph === "end", 4000), "mort subite : fin de partie");
  ok(rf.s.ev.msw === 1 && rf.s.msw === 1 && rf.s.ev.rank[0] === 1 && rf.s.ev.msr[1] === 29, "Gus gagne la mort subite (29 à 6), premier du classement de fin");
  ok(rf.s.pr && rf.s.pr[0].a === 5 && rf.s.pr[0].n === 4 && rf.s.pr[1].a === 5 && rf.s.pr[1].n === 6, "primes : 5 chacun au départ, Gus encaisse 1 de Fanny (6 / 4)");
  await wait(600);
  const wr = (await fw()).flatMap(w => w.body.writes || []).filter(x => /classement_enligne/.test(x.update.name));
  const pf = wr.find(x => x.update.fields.pseudo.stringValue === f.ps), pg = wr.find(x => x.update.fields.pseudo.stringValue === g.ps);
  ok(pf && pg && pf.update.fields.prime.integerValue === "4" && pg.update.fields.prime.integerValue === "6" && pg.update.fields.primeS.stringValue === "apercu"
    && pf.updateMask.fieldPaths.includes("prime"), "primes écrites avec le classement (clé « apercu » en décembre)");
  ok(pg.updateTransforms.some(t => t.fieldPath === "victoires") && pf.updateTransforms.some(t => t.fieldPath === "defaites"), "classement en ligne : victoire pour Gus, défaite pour Fanny");
  const fi = (await fw()).flatMap(w => w.body.writes || []).find(x => /parties_enligne\/W/.test(x.update.name) && x.update.name.includes(id));
  const jf = fi && fi.update.fields.joueurs.arrayValue.values.map(v => v.mapValue.fields);
  ok(jf && jf[1].gagne.booleanValue === true && jf[0].gagne.booleanValue === false && jf[1].mort_subite.integerValue === "29" && jf[1].prime.integerValue === "6", "fiche de la partie : gagnant de la mort subite, son lancer et sa prime");
  /* revanche : Fanny gagne, les primes repartent de la fiche écrite */
  const id2 = "W" + Array.from({ length: 5 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.random() * 32 | 0]).join("");
  const sf = await client("/ws/room?id=" + id2 + "&w=1", f.token), sg = await client("/ws/room?id=" + id2, g.token);
  await until(() => sf.s && sf.s.p.length === 2); sf.send({ t: "ready", b: true }); sg.send({ t: "ready", b: true });
  await until(() => sf.s.ph === "play");
  for (let r = 0; r < 13; r++) for (const [c, me] of [[sf, 0], [sg, 1]]) {
    await until(() => c.s.cur === me && c.s.rd === r + 1 && c.s.th === 0, 8000);
    c.send({ t: "roll", n: 1, v: me ? [1, 1, 2, 3, 4] : [6, 6, 6, 6, 6], h: [] }); await until(() => c.s.th === 1);
    c.send({ t: "pick", k: CASES[r], n: 1, rd: r + 1 }); await until(() => c.s.p[me].sc[CASES[r]] != null);
  }
  ok(await until(() => sf.s.ph === "end", 4000) && !sf.s.ms, "revanche : pas d'égalité, pas de mort subite");
  ok(sf.s.pr && sf.s.pr[0].a === 4 && sf.s.pr[0].n === 5 && sf.s.pr[1].a === 6 && sf.s.pr[1].n === 5, "revanche : primes relues (4 et 6), Fanny encaisse 1 de Gus");
}
/* ---------- hors saison Wanted : une égalité reste une victoire pour chacun ---------- */
{
  const h1 = await member("Hugo"), h2 = await member("Ines");
  const id = "Z" + Array.from({ length: 5 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.random() * 32 | 0]).join("");
  const x1 = await client("/ws/room?id=" + id, h1.token), x2 = await client("/ws/room?id=" + id, h2.token);
  await until(() => x1.s && x1.s.p.length === 2); ok(x1.s.w === false, "sans la saison : salle normale");
  x1.send({ t: "ready", b: true }); x2.send({ t: "ready", b: true }); await until(() => x1.s.ph === "play");
  ok(x1.s.stage !== "western", "sans la saison : décor habituel");
  const CASES = ["un", "deux", "trois", "quatre", "cinq", "six", "brelan", "carre", "full", "petite", "grande", "yams", "chance"];
  for (let r = 0; r < 13; r++) for (const [c, me] of [[x1, 0], [x2, 1]]) {
    await until(() => c.s.cur === me && c.s.rd === r + 1 && c.s.th === 0, 8000);
    c.send({ t: "roll", n: 1, v: [5, 5, 5, 5, 5], h: [] }); await until(() => c.s.th === 1);
    c.send({ t: "pick", k: CASES[r], n: 1, rd: r + 1 }); await until(() => c.s.p[me].sc[CASES[r]] != null);
  }
  ok(await until(() => x1.s.ph === "end", 4000) && !x1.s.ms && x1.s.pr == null, "sans la saison : égalité sans mort subite ni primes");
}
console.log(fails ? `\n${fails} échec(s)` : "\nTout est bon");
process.exit(fails ? 1 : 0);
