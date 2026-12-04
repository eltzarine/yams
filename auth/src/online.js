/* Yam's — jeu en ligne, hébergé sur le serveur (Cloudflare Durable Objects, offre gratuite)
   - Lobby (un seul, « main ») : joueurs connectés à l'appli (nombre affiché), salles d'attente ouvertes, invitations.
   - Room (une par partie) : salle d'attente sans chrono (2 à 4 joueurs, départ quand tous les joueurs connectés sont prêts,
     salle fermée au bout de 15 min), puis la partie : tours de 30 s, robot pour les absents,
     reprise de la partie si le joueur revient. L'état est gardé dans le stockage de l'objet : rien ne dépend d'un téléphone.
   Le joueur qui a la main lance ses dés 3D sur son téléphone et envoie les valeurs ; le serveur vérifie, compte les points
   et prévient tout le monde. Le robot tire ses dés ici.
   Réactions (chambrer, bravo, se vanter, ou un mot libre) : simplement relayées aux téléphones de la salle, jamais gardées.
   Saison Wanted (janvier 2027, ou aperçu débloqué sur un téléphone de la salle : s.w) : chaque joueur a une prime (jetons) ;
   le gagnant encaisse 1 de la prime de chaque adversaire, et une égalité se départage en mort subite (un lancer chacun). */
import { DurableObject } from "cloudflare:workers";
import { SignJWT, importPKCS8 } from "jose";
import { ALL, pts, total, botKeep, botPick, within, dice, results } from "./regles.js";

export const TURN_MS = 30000;   // durée d'un tour
export const BONUS_MS = 20000;  // + 20 s si le joueur a joué pendant ses 30 s (une fois par tour)
export const LOBBY_MS = 900000; // salle d'attente : fermée au bout de 15 min si la partie n'a pas commencé
export const INV_MS = 60000;    // invitation affichée chez les joueurs connectés
export const PING_MS = 15000;   // sans nouvelles d'un téléphone qui envoie des pings depuis 15 s : hors ligne (connexion morte)
export const BEAT_MS = 5000;    // en salle d'attente, on revérifie qui est encore là toutes les 5 s
export const VS_MS = 13500;     // écran VS + tirage « Qui commence ? » + « Ready ? Fight ! » avant le premier tour
export const NEXT_MS = 1800;    // pause après une case inscrite (le coup s'affiche chez tout le monde)
export const BOT_MS = 3200;     // entre deux lancers du robot (le temps de voir ses dés rouler chez tout le monde)
export const BOT_HOLD_MS = 1000; // le robot montre les dés qu'il garde (en bleu chez tout le monde), puis relance les autres
export const REACT_MS = 5000;   // une réaction toutes les 5 s par joueur
export const REACT_N = 15, REACT_LEN = 40; // phrases toutes faites (12 en jeu + 3 en salle d'attente : numéro), ou mot libre de 40 caractères au plus
export const MAX_P = 4, ROUNDS = 13;
export const MS_NEXT = 2600;    // mort subite : le temps de voir le total d'un lancer avant le joueur suivant
export const MS_INTRO = 2500;   // mort subite : bandeau « Égalité ! Mort subite » avant le premier lancer
export const PRIME0 = 5, PRIME_MIN = 3; // prime de départ ; à moins de 3, elle remonte de 1 par jour jusqu'à 3
const STAGES = ["parvis", "eglise", "noel"];
const KEEP_END = 3600000;       // une partie finie est effacée au bout d'une heure
/* tests : NET_SCALE=0.1 fait tout passer 10 fois plus vite */
let K = 1; const ms = x => Math.round(x * K); const scale = env => { K = Number(env.NET_SCALE || 1) || 1; };

const ROOM_RE = /^[A-Z0-9]{6}$/;
export const roomId = () => { const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", r = crypto.getRandomValues(new Uint8Array(6)); return [...r].map(x => a[x % a.length]).join(""); };
const okVals = v => Array.isArray(v) && v.length === 5 && v.every(x => Number.isInteger(x) && x >= 1 && x <= 6);
const okHeld = h => Array.isArray(h) && h.length <= 5 && h.every(x => Number.isInteger(x) && x >= 1 && x <= 6);
const send = (ws, o) => { try { ws.send(JSON.stringify(o)); } catch (e) { } };
const parse = m => { try { return typeof m === "string" && m.length < 60000 ? JSON.parse(m) : null; } catch (e) { return null; } };
/* trajet des dés 3D d'un lancer (pour le revoir chez les autres) : images [t, puis x,y,z,qx,qy,qz,qw × 5 dés], entiers */
const okTr = tr => !!tr && typeof tr === "object" && Array.isArray(tr.f) && tr.f.length >= 2 && tr.f.length <= 240
  && tr.f.every(fr => Array.isArray(fr) && fr.length === 36 && fr.every(x => Number.isInteger(x) && Math.abs(x) < 100000))
  && ["w", "h", "k"].every(k => tr[k] == null || (typeof tr[k] === "number" && tr[k] >= 0 && tr[k] < 10000));
const accept101 = client => new Response(null, { status: 101, webSocket: client, headers: { "sec-websocket-protocol": "yams" } });
const dec = x => { try { return x ? decodeURIComponent(x) : null; } catch (e) { return null; } };
/* journal du serveur (Cloudflare, Observability) : qui s'est connecté, qui a perdu la connexion, quel chrono a sauté */
const log = (k, o) => { try { console.log(JSON.stringify({ k, ...o })); } catch (e) { } };
/* mot libre d'une réaction : une seule ligne, sans caractères de contrôle, 40 caractères au plus */
const okTxt = x => typeof x === "string" ? x.replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, " ").replace(/\s+/g, " ").trim().slice(0, REACT_LEN) : "";
const same = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => x === b[i]);
const who = req => ({ uid: req.headers.get("x-uid") || null, ps: dec(req.headers.get("x-pseudo")), av: req.headers.get("x-av") || null, w: req.headers.get("x-w") === "1" });
/* ---------- saison Wanted ----------
   Clé de saison des primes : « apercu » en décembre 2026 (essais avec l'aperçu débloqué), « 2027-01 » en janvier 2027,
   rien ensuite (plus de primes). Une fiche d'une autre clé repart à 5 : tout le monde repart à 5 le 1er janvier. */
export const parisDay = (t = Date.now()) => { try { return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t)); } catch (e) { return new Date(t).toISOString().slice(0, 10); } };
export const primeSeason = (t = Date.now(), env = {}) => { const d = env.WANTED_DAY || parisDay(t); return d < "2027-01-01" ? (env.WANTED_APERCU === "1" ? "apercu" : null) : d < "2027-02-01" ? "2027-01" : null; }; // aperçu de décembre désactivé (WANTED_APERCU=1 pour les tests)
export const wantedLive = (t = Date.now(), env = {}) => primeSeason(t, env) === "2027-01";
const dayN = d => Math.floor(Date.parse(d + "T12:00:00Z") / 864e5);
/* prime actuelle d'une fiche : 5 si elle est d'une autre saison ; sous 3, +1 par jour passé depuis la dernière mise à jour (jusqu'à 3) */
export function primeOf(f, season, today) {
  if (!f || f.primeS !== season || !Number.isInteger(f.prime)) return PRIME0;
  let p = Math.max(0, f.prime);
  if (p < PRIME_MIN && f.primeAt) p = Math.min(PRIME_MIN, p + Math.max(0, dayN(today) - dayN(f.primeAt)));
  return p;
}

/* ======================= Lobby ======================= */
export class Lobby extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); scale(env);
    ctx.blockConcurrencyWhile(async () => { this.rooms = (await ctx.storage.get("rooms")) || {}; });
  }
  open() { return this.ctx.getWebSockets().filter(w => w.readyState === 1); }
  count() { const u = new Set(); let anon = 0; for (const w of this.open()) { const a = w.deserializeAttachment() || {}; if (a.uid) u.add(a.uid); else anon++; } return u.size + anon; }
  async fetch(req) {
    const p = new WebSocketPair(), [client, server] = Object.values(p), me = who(req);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ uid: me.uid, ps: me.ps, av: me.av, busy: false });
    send(server, { t: "n", n: this.count() });
    await this.later();
    return accept101(client);
  }
  /* le nombre de connectés part au plus une fois par seconde */
  async later() { if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + 1000); }
  async alarm() { const n = this.count(); for (const w of this.open()) send(w, { t: "n", n }); this.prune(); }
  prune() {
    const t = Date.now(); let ch = false;
    for (const [id, r] of Object.entries(this.rooms)) if (r.end < t) { delete this.rooms[id]; ch = true; }
    if (ch) this.ctx.storage.put("rooms", this.rooms);
  }
  async webSocketMessage(ws, msg) {
    const m = parse(msg), a = ws.deserializeAttachment() || {};
    if (!m) return;
    if (m.t === "busy") {
      /* bot : il joue contre le robot (partie rapide) ou contre un boss du mode histoire. Il reste invitable : un panneau
         lui propose de rejoindre une vraie partie. S'il commence à l'instant et qu'une salle attend déjà quelqu'un, on la lui propose. */
      const was = a.bot; a.busy = !!m.b; a.bot = !!m.bot; ws.serializeAttachment(a);
      if (a.bot && !was && a.uid) { this.prune(); const r = this.best(a.uid); if (r) send(ws, { t: "inv", room: r[0], from: r[1].host, av: r[1].av, until: Date.now() + ms(INV_MS) }); }
      return;
    }
    if (m.t === "quick") {
      if (!a.uid) return send(ws, { t: "err", e: "compte" });
      this.prune();
      const t = Date.now();
      /* une salle déjà ouverte par d'autres : on y entre directement (la plus remplie d'abord) */
      const r = this.best(a.uid);
      if (r) return send(ws, { t: "go", room: r[0], deja: true });
      const id = roomId();
      this.rooms[id] = { n: 0, on: 0, u: [], open: true, until: t + ms(LOBBY_MS), end: t + ms(LOBBY_MS) + 5000, host: a.ps, av: a.av };
      await this.ctx.storage.put("rooms", this.rooms);
      send(ws, { t: "go", room: id });
      /* invitation sur l'écran des joueurs connectés qui ne sont pas déjà en partie (ou qui jouent contre le robot / un boss) */
      for (const w of this.open()) {
        if (w === ws) continue; const b = w.deserializeAttachment() || {};
        if (b.uid && (!b.busy || b.bot) && b.uid !== a.uid) send(w, { t: "inv", room: id, from: a.ps, av: a.av, until: t + ms(INV_MS) });
      }
    }
  }
  /* salle d'attente ouverte où il y a quelqu'un de connecté (la plus remplie d'abord) */
  best(uid) {
    const t = Date.now();
    return Object.entries(this.rooms).filter(([, r]) => r.open && r.n < MAX_P && (r.on ?? r.n) > 0 && !(r.u || []).includes(uid) && r.until - t > ms(2500))
      .sort((x, y) => (y[1].on ?? y[1].n) - (x[1].on ?? x[1].n) || x[1].until - y[1].until)[0];
  }
  async webSocketClose(ws) { try { ws.close(); } catch (e) { } this.later(); }
  async webSocketError(ws) { this.later(); }
  /* appelé par chaque salle quand elle change : places prises, fermée (partie lancée, finie) */
  async roomState(id, st) {
    const r = this.rooms[id] || (this.rooms[id] = { end: Date.now() + ms(LOBBY_MS) + 5000 });
    Object.assign(r, st);
    if (!r.open) {
      delete this.rooms[id];
      for (const w of this.open()) send(w, { t: "inv-off", room: id });
    }
    await this.ctx.storage.put("rooms", this.rooms);
  }
}

/* ======================= Room ======================= */
const blank = (id) => ({ id, ph: "new", until: 0, p: [], cur: 0, rd: 1, th: 0, v: [], h: [], dl: 0, bot: 0, stage: STAGES[0], seq: 0, ev: null, end: 0 });

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); scale(env);
    ctx.blockConcurrencyWhile(async () => { this.s = (await ctx.storage.get("s")) || null; });
  }
  async fetch(req) {
    const url = new URL(req.url), id = url.searchParams.get("id"), me = who(req);
    const p = new WebSocketPair(), [client, server] = Object.values(p);
    if (!this.s) this.s = blank(id);
    const s = this.s;
    this.ctx.acceptWebSocket(server, [me.uid]);
    server.serializeAttachment({ uid: me.uid, pg: 0 });
    let i = s.p.findIndex(x => x.uid === me.uid);
    log("connexion", { salle: s.id, ps: me.ps, ph: s.ph, retour: i >= 0 });
    /* reconnexion en cours de partie : rien n'a changé dans la partie, donc pas de nouvel état (sinon tout le monde
       rejouerait le dernier coup). Il reçoit l'état actuel, marqué « sync » ; les autres le revoient juste en ligne. */
    if (i >= 0 && (s.ph === "play" || s.ph === "end")) {
      if (s.ph === "play") s.p[i].rc = (s.p[i].rc || 0) + 1; // fiche de la partie : reconnexions
      if (me.av && s.p[i].av !== me.av) s.p[i].av = me.av;
      await this.ctx.storage.put("s", s);
      this.broadcast(server);
      return accept101(client);
    }
    if (i < 0) {
      const fermee = !(s.ph === "new" || s.ph === "wait" || s.ph === "seul");
      if (fermee || s.p.length >= MAX_P) {
        send(server, { t: "err", e: fermee ? (s.ph === "end" ? "finie" : "lancee") : "pleine" });
        server.close(4000, "fermee");
        return accept101(client);
      }
      s.p.push({ uid: me.uid, ps: me.ps, av: me.av, sc: {}, ab: false, bot: false, rdy: false });
      if (me.w && (wantedLive(Date.now(), this.env) || this.env.WANTED_APERCU === "1")) s.w = true; // aperçu de décembre désactivé (sauf WANTED_APERCU=1, tests) : seulement en janvier 2027
      if (s.ph === "new") { s.ph = "wait"; s.until = Date.now() + ms(LOBBY_MS); }
      i = s.p.length - 1;
      s.ev = { k: "join", p: i };
    } else if (me.av && s.p[i].av !== me.av) s.p[i].av = me.av;
    await this.commit(true);
    return accept101(client);
  }
  humans() { return this.s.p.filter(x => !x.bot); }
  /* joueurs vraiment là : une connexion ouverte et, pour les téléphones qui envoient des pings, un ping il y a moins de 15 s
     (sur iPhone, une connexion mise en pause peut rester « ouverte » sans que plus rien ne passe) */
  online() { const u = new Set(), t = Date.now(); for (const w of this.ctx.getWebSockets()) if (w.readyState === 1) { const a = w.deserializeAttachment() || {}; if (a.uid && (!a.pg || t - a.pg < ms(PING_MS))) u.add(a.uid); } return u; }
  /* salle d'attente : la partie démarre quand tous les joueurs connectés (au moins 2) sont prêts */
  maybeStart() {
    const s = this.s; if (s.ph !== "wait") return false;
    const on = this.online(), here = this.humans().filter(x => on.has(x.uid));
    if (here.length < 2 || !here.every(x => x.rdy)) return false;
    s.p = s.p.filter(x => x.bot || on.has(x.uid)); // ceux qui ne sont plus là ne partent pas dans la partie
    this.start(); return true;
  }
  pub(on) {
    const s = this.s;
    return { id: s.id, ph: s.ph, until: s.until, cur: s.cur, rd: s.rd, th: s.th, v: s.v, h: s.h, dl: s.dl, ext: !!s.ext, h0: s.h0 || 0, dw: s.dw || 0, stage: s.stage, seq: s.seq, ev: s.ev,
      w: !!s.w, ms: s.ms || null, msw: s.msw ?? null, pr: s.pr || null,
      p: s.p.map(x => ({ ps: x.ps, av: x.av, sc: x.sc, ab: x.ab, bot: x.bot, left: !!x.left, rdy: !!x.rdy, on: x.bot || on.has(x.uid), tot: total(x.sc) })) };
  }
  broadcast(sync) {
    const on = this.online(), base = this.pub(on), now = Date.now();
    this.lastOn = [...on].sort().join();
    for (const w of this.ctx.getWebSockets()) {
      if (w.readyState !== 1) continue; const a = w.deserializeAttachment() || {};
      send(w, { t: "s", s: base, me: this.s.p.findIndex(x => x.uid === a.uid), now, ...(w === sync ? { sync: true } : {}) });
    }
  }
  async commit(lobby) {
    const s = this.s; s.seq++;
    const rank = s.ph === "end" && !s.ranked && (s.h0 || 0) >= 2;
    if (rank) s.ranked = true;
    /* fin d'une partie qui a vraiment commencé : sa fiche part dans la même écriture que le classement */
    /* saison Wanted : les primes sont lues (une lecture par joueur) et calculées avant d'annoncer la fin, pour que chaque
       téléphone affiche tout de suite le passage des primes ; elles partent ensuite avec le classement */
    let res = rank ? results(s) : [], primes = null;
    if (rank && s.w && !(s.ev && s.ev.abandon)) {
      try { primes = await primesDe(this.env, s, res); if (primes) s.pr = primes.pub; } catch (e) { console.log("primes", e && e.message); }
    }
    const fiche = s.ph === "end" && s.t0 && !s.logged ? (s.logged = true, ficheDe(s, rank)) : null;
    await this.ctx.storage.put("s", s);
    if (rank || fiche) this.ctx.waitUntil(rankWrite(this.env, res, fiche, primes).catch(e => console.log("classement", e && e.message)));
    await this.schedule();
    this.broadcast();
    if (lobby) await this.toLobby();
  }
  async toLobby() {
    const s = this.s, open = s.ph === "wait", on = this.online();
    try { await this.env.LOBBY.get(this.env.LOBBY.idFromName("main")).roomState(s.id, { n: s.p.length, on: s.p.filter(x => on.has(x.uid)).length, u: s.p.map(x => x.uid), open, until: s.until, end: s.until + 5000 }); } catch (e) { console.log("lobby", e && e.message); }
  }
  async schedule() {
    const s = this.s; let t = 0;
    if (s.ph === "wait") t = Math.min(s.until, Date.now() + ms(BEAT_MS));
    else if (s.ph === "seul") t = Date.now() + 50; // ancienne phase « seul » : on repasse en salle d'attente
    else if (s.ph === "play") t = s.nx || s.bot || s.dl;
    else if (s.ph === "end") t = s.end + KEEP_END;
    if (t) await this.ctx.storage.setAlarm(Math.max(t, Date.now() + 50)); else await this.ctx.storage.deleteAlarm();
  }
  start() {
    const s = this.s;
    s.ph = "play"; s.stage = STAGES[crypto.getRandomValues(new Uint8Array(1))[0] % STAGES.length];
    if (wantedLive(Date.now(), this.env)) s.w = true;
    s.h0 = s.p.filter(x => !x.bot).length; // joueurs humains au départ (le classement ne compte que les parties à 2 humains ou plus)
    s.t0 = Date.now(); // début de la partie (fiche parties_enligne)
    /* qui commence : tiré au sort à chaque partie. L'ordre de la salle tourne pour que le gagnant joue en premier
       (on garde l'ordre d'arrivée, juste décalé) ; dw = place du gagnant dans l'ordre d'avant, pour que tous les
       téléphones rejouent le même tirage. NET_ORDER=fixe (tests) : le premier arrivé commence. */
    const n = s.p.length, w = this.env.NET_ORDER === "fixe" ? 0 : crypto.getRandomValues(new Uint32Array(1))[0] % n;
    s.p = s.p.slice(w).concat(s.p.slice(0, w)); s.dw = w;
    s.cur = 0; s.rd = 1; this.turn(ms(VS_MS));
    s.ev = { k: "start" };
  }
  turn(extra) {
    const s = this.s, t = Date.now();
    s.th = 0; s.v = []; s.h = []; s.ext = false; s.bk = null;
    s.dl = t + extra + ms(TURN_MS);
    s.bot = s.p[s.cur].ab ? t + extra + ms(1200) : 0;
  }
  next() {
    const s = this.s;
    s.cur++; if (s.cur >= s.p.length) { s.cur = 0; s.rd++; }
    if (s.rd > ROUNDS) return this.msStart() || this.finish();
    /* plus personne de vivant à la table : on arrête là */
    if (this.humans().every(x => x.ab) && !this.humans().some(x => this.online().has(x.uid))) return this.finish(true);
    this.turn(ms(NEXT_MS));
  }
  /* saison Wanted : égalité au meilleur total entre joueurs restés jusqu'au bout (2 humains ou plus au départ) → mort subite.
     Chaque ex æquo lance une fois les 5 dés (dans l'ordre de la partie), le plus gros total gagne ; encore égalité : on relance. */
  msStart() {
    const s = this.s; if (!s.w || (s.h0 || 0) < 2 || s.ms) return false;
    const cand = s.p.map((x, i) => i).filter(i => !s.p[i].bot && !s.p[i].left);
    if (cand.length < 2) return false;
    const top = Math.max(...cand.map(i => total(s.p[i].sc))), q = cand.filter(i => total(s.p[i].sc) === top);
    if (q.length < 2) return false;
    s.rd = ROUNDS + 1; s.ms = { q, r: {}, n: 1 }; s.cur = q[0]; this.turn(ms(NEXT_MS + MS_INTRO));
    s.ev = { k: "ms", n: 1, last: s.ev && s.ev.k === "pick" ? s.ev : null };
    log("mort_subite", { salle: s.id, joueurs: q.map(i => s.p[i].ps).join(", "), total: top });
    return true;
  }
  /* un lancer de mort subite : on note le total, le joueur suivant joue après MS_NEXT */
  msRoll(v, tr) { const s = this.s; this.roll(v, [], tr); s.ms.r[s.cur] = v.reduce((a, b) => a + b, 0); s.ev.ms = s.ms.r[s.cur]; s.bot = 0; s.nx = Date.now() + ms(MS_NEXT); }
  msNext() {
    const s = this.s, m = s.ms; s.nx = 0;
    const nxt = m.q.find(i => m.r[i] == null);
    if (nxt != null) { s.cur = nxt; this.turn(ms(300)); s.ev = { k: "msturn", p: nxt }; return; }
    const best = Math.max(...m.q.map(i => m.r[i])), w = m.q.filter(i => m.r[i] === best);
    if (w.length === 1) { s.msw = w[0]; s.msr = m.r; return this.finish(); }
    s.ms = { q: w, r: {}, n: m.n + 1, prev: m.r }; s.cur = w[0]; this.turn(ms(NEXT_MS + MS_INTRO)); s.ev = { k: "ms", n: s.ms.n, again: true };
  }
  finish(abandon) {
    const s = this.s; s.ph = "end"; s.end = Date.now(); s.bot = 0; s.dl = 0; s.nx = 0;
    const rank = s.p.map((x, i) => ({ i, t: total(x.sc) })).sort((a, b) => (b.i === s.msw) - (a.i === s.msw) || b.t - a.t);
    s.ev = { k: "end", rank: rank.map(r => r.i), abandon: !!abandon, last: s.ev && s.ev.k === "pick" ? s.ev : null, ...(s.msw != null ? { msw: s.msw, msr: s.msr } : {}) };
    log("fin", { salle: s.id, abandon: !!abandon, scores: s.p.map(x => x.ps + " " + total(x.sc)).join(", ") });
  }
  roll(v, h, tr) { const s = this.s; s.v = v; s.h = h; s.th++; s.ev = { k: "roll", p: s.cur, th: s.th }; if (tr) s.ev.tr = { f: tr.f, w: tr.w, h: tr.h, k: tr.k }; }
  pick(k) {
    const s = this.s, pl = s.p[s.cur], p = pts(k, s.v);
    pl.sc[k] = p; pl.lp = { rd: s.rd, k }; s.ev = { k: "pick", p: s.cur, c: k, pts: p, v: s.v.slice() };
    this.next();
  }
  /* un coup du robot : lancer, ou inscrire la meilleure case */
  botStep() {
    const s = this.s, pl = s.p[s.cur];
    if (s.ms) { if (s.th === 0) this.msRoll(dice(5)); else s.bot = 0; return; }
    if (s.th === 0) { this.roll(dice(5), []); s.bot = Date.now() + ms(BOT_MS); return; }
    /* relance des dés qu'il vient de garder (montrés au coup d'avant) */
    if (s.bk) { const keep = s.bk; s.bk = null; this.roll([...keep, ...dice(5 - keep.length)], keep); s.bot = Date.now() + ms(BOT_MS); return; }
    const keep = s.th >= 3 ? null : botKeep(s.v, pl.sc);
    if (keep === null || keep.length === 5) { s.bot = 0; return this.pick(botPick(pl.sc, s.v)); }
    /* comme un joueur : d'abord les dés gardés (en bleu chez tout le monde), puis le lancer des autres. Sans ça, les dés
       en bleu étaient ceux gardés au lancer d'avant : le robot semblait relancer ses dés bloqués et garder les autres. */
    s.h = keep; s.bk = keep; s.ev = { k: "hold", p: s.cur }; s.bot = Date.now() + ms(BOT_HOLD_MS);
  }
  async alarm() {
    const s = this.s; if (!s) return;
    const t = Date.now();
    if (s.ph === "seul") { s.ph = "wait"; s.until = t + ms(LOBBY_MS); return this.commit(true); }
    if (s.ph === "wait") {
      /* 15 min sans que la partie commence : la salle ferme */
      if (t >= s.until - 20) { s.ph = "end"; s.end = t; s.ev = { k: "end", rank: [], abandon: true, expire: true }; return this.commit(true); }
      /* un joueur ne répond plus (ou revient) : tout le monde le voit, et la partie peut démarrer sans lui */
      const on = [...this.online()].sort().join();
      if (on !== this.lastOn) { if (this.maybeStart()) return this.commit(true); this.broadcast(); await this.toLobby(); }
      return this.schedule();
    }
    if (s.ph === "end" && t >= s.end + KEEP_END - 20) { await this.ctx.storage.deleteAll(); this.s = null; return; }
    if (s.ph !== "play") return this.schedule();
    const pl = s.p[s.cur];
    if (s.nx) { if (t >= s.nx - 20) { this.msNext(); return this.commit(); } return this.schedule(); }
    if (s.bot && t >= s.bot - 20) { this.botStep(); return this.commit(); }
    if (!pl.ab && t >= s.dl - 20) {
      /* 30 s écoulées : le joueur passe absent, le robot finit son tour (avec les dés déjà sortis) */
      pl.ab = true; pl.to = (pl.to || 0) + 1; s.ev = { k: "absent", p: s.cur }; s.bot = t + ms(600);
      log("chrono", { salle: s.id, ps: pl.ps, rd: s.rd, lancers: s.th, enligne: this.online().has(pl.uid) });
      return this.commit();
    }
    return this.schedule();
  }
  async webSocketMessage(ws, msg) {
    const m = parse(msg), s = this.s; if (!m || !s) return;
    const a = ws.deserializeAttachment() || {}, i = s.p.findIndex(x => x.uid === a.uid), pl = s.p[i];
    if (m.t === "ping") {
      const back = a.pg && Date.now() - a.pg >= ms(PING_MS); // il ne répondait plus : il revient
      a.pg = Date.now(); ws.serializeAttachment(a); send(ws, { t: "pong", now: a.pg });
      if (back) this.broadcast();
      return;
    }
    if (!pl) return;
    const mine = s.ph === "play" && i === s.cur && !pl.ab;
    switch (m.t) {
      case "roll": {
        /* n = numéro du lancer dans le tour. Un lancer déjà reçu, renvoyé après une coupure : on confirme, sans le rejouer.
           Un lancer en avance (le précédent s'est perdu) est refusé : le téléphone se recale sur le serveur. */
        if (mine && m.n != null && m.n === s.th && same(m.v, s.v)) return this.nack(ws, true);
        if (s.ms) { /* mort subite : un seul lancer, les 5 dés */
          if (!mine || s.th > 0 || s.nx || !okVals(m.v)) return this.nack(ws, false, m);
          this.msRoll(m.v, okTr(m.tr) ? m.tr : null); return this.commit();
        }
        if (mine && m.n != null && m.n !== s.th + 1) return this.nack(ws, false, m);
        if (!mine || s.th >= 3 || !okVals(m.v) || !okHeld(m.h)) return this.nack(ws, false, m);
        const h = s.th === 0 ? [] : m.h;
        if (s.th > 0 && !within(h, s.v)) return this.nack(ws, false, m);   // un dé gardé ne change pas
        if (!within(h, m.v)) return this.nack(ws, false, m);
        this.bonus(); this.roll(m.v, h, okTr(m.tr) ? m.tr : null); return this.commit();
      }
      case "hold": {
        if (!mine || s.ms || !s.th || !okHeld(m.h) || !within(m.h, s.v)) return;
        this.bonus(); s.h = m.h; s.ev = { k: "hold", p: i }; return this.commit();
      }
      case "pick": {
        /* case déjà inscrite pour ce round, renvoyée après une coupure : on confirme. Si le serveur n'a pas reçu
           le dernier lancer (n = nombre de lancers vus par le joueur), la case est refusée : pas de points sur d'anciens dés. */
        if (m.rd != null && pl.lp && pl.lp.rd === m.rd && pl.lp.k === m.k) return this.nack(ws, true);
        if (s.ms) return this.nack(ws, false, m);
        if (mine && m.n != null && m.n !== s.th) return this.nack(ws, false, m);
        if (!mine || !s.th || !ALL.includes(m.k) || pl.sc[m.k] != null) return this.nack(ws, false, m);
        this.pick(m.k); return this.commit();
      }
      case "react": {
        /* relayée telle quelle à toute la salle, en salle d'attente comme en partie : rien n'est écrit, pas de nouvel état */
        const k = Number.isInteger(m.k) && m.k >= 0 && m.k < REACT_N ? m.k : null, x = k == null ? okTxt(m.x) : "", t = Date.now();
        if (s.ph === "new" || pl.left || k == null && !x || a.rt && t - a.rt < ms(REACT_MS)) return;
        a.rt = t; ws.serializeAttachment(a);
        for (const w of this.ctx.getWebSockets()) if (w.readyState === 1) send(w, { t: "r", p: i, ...(k == null ? { x } : { k }) });
        return;
      }
      case "back": {
        if (!pl.ab || pl.left) return;
        pl.ab = false; pl.bk = (pl.bk || 0) + 1; s.ev = { k: "back", p: i }; log("retour", { salle: s.id, ps: pl.ps, rd: s.rd });
        /* revenu pendant son propre tour avant que le robot ait lancé : il reprend la main */
        if (s.ph === "play" && i === s.cur && s.th === 0) { s.bot = 0; s.dl = Math.max(s.dl, Date.now() + ms(15000)); }
        return this.commit();
      }
      case "ready": {
        if (s.ph !== "wait") return;
        pl.rdy = !!m.b; s.ev = { k: "ready", p: i };
        this.maybeStart(); return this.commit(true);
      }
      case "bot": {
        if ((s.ph !== "seul" && s.ph !== "wait") || this.humans().length !== 1) return;
        s.p.push({ uid: "bot", ps: "Robot", av: null, sc: {}, ab: true, bot: true });
        this.start(); return this.commit(true);
      }
      case "leave": {
        if (s.ph === "wait" || s.ph === "seul") {
          s.p.splice(i, 1); s.ev = { k: "leave" };
          if (!s.p.length) { s.ph = "end"; s.end = Date.now(); } else this.maybeStart();
          return this.commit(true);
        }
        if (s.ph === "play") {
          pl.ab = true; pl.left = true; s.ev = { k: "absent", p: i }; log("quitte", { salle: s.id, ps: pl.ps, rd: s.rd });
          if (s.ms && s.ms.q.includes(i)) { /* parti pendant la mort subite : il perd, les autres continuent (seul restant : il gagne) */
            s.ms.q = s.ms.q.filter(x => x !== i); delete s.ms.r[i];
            if (s.ms.q.length === 1) { s.msw = s.ms.q[0]; s.msr = s.ms.r; this.finish(); return this.commit(); }
            if (i === s.cur && !s.nx) { s.nx = Date.now() + ms(300); s.bot = 0; }
          } else
          if (i === s.cur && !s.bot) s.bot = Date.now() + ms(600);
          if (this.humans().every(x => x.left)) this.finish(true);
          return this.commit();
        }
        return;
      }
    }
  }
  /* il joue : 20 s de plus pour finir son tour (une seule fois par tour) */
  bonus() { const s = this.s; if (!s.ext) { s.ext = true; s.dl += ms(BONUS_MS); } }
  /* réponse à un seul téléphone : l'état actuel, « sync » (coup déjà reçu) ou « nack » (coup refusé : il se recale) */
  nack(ws, sync, m) {
    const on = this.online(), a = ws.deserializeAttachment() || {}, s = this.s, i = s.p.findIndex(x => x.uid === a.uid);
    if (!sync && m && s.p[i]) s.p[i].nk = (s.p[i].nk || 0) + 1;
    if (!sync && m) log("refus", { salle: s.id, ps: s.p[i] && s.p[i].ps, coup: m.t, n: m.n, lancers: s.th, rd: s.rd, main: i === s.cur, absent: !!(s.p[i] && s.p[i].ab) });
    send(ws, { t: "s", s: this.pub(on), me: i, now: Date.now(), ...(sync ? { sync: true } : { nack: true }) });
  }
  async webSocketClose(ws, code, reason, clean) {
    try { ws.close(); } catch (e) { }
    const s = this.s; if (!s) return;
    const a = ws.deserializeAttachment() || {};
    { const pl = s.p.find(x => x.uid === a.uid); log("coupure", { salle: s.id, ps: pl && pl.ps, ph: s.ph, code, propre: !!clean, autre: this.online().has(a.uid) }); }
    if (this.online().has(a.uid)) return; // encore connecté ailleurs
    { const pl = s.p.find(x => x.uid === a.uid); if (pl && s.ph === "play") { pl.cp = (pl.cp || 0) + 1; await this.ctx.storage.put("s", s); } }
    /* salle d'attente : il garde sa place (appli mise de côté le temps d'envoyer l'invitation, réseau coupé…) et apparaît
       hors ligne ; la partie peut démarrer sans lui. Seul « Annuler » libère la place. */
    if (s.ph === "wait") { if (this.maybeStart()) return this.commit(true); this.broadcast(); return this.toLobby(); }
    this.broadcast();
  }
  async webSocketError(ws) { return this.webSocketClose(ws, 0, "erreur", false); }
}

/* ======================= Classement en ligne =======================
   classement_enligne/{uid} = { pseudo, victoires, defaites, parties, record, updatedAt } dans Firestore, écrit par le serveur seul
   (compte de service : les règles interdisent toute écriture depuis l'appli). Une partie compte quand elle a commencé avec
   au moins 2 joueurs humains. Victoire = meilleur total parmi ceux restés jusqu'au bout (égalité : victoire pour chacun) ;
   avoir quitté la partie = défaite. Record = meilleur score en ligne. */
const TOKEN_URL = "https://oauth2.googleapis.com/token";
let fsTok = null;
async function fsToken(env) {
  if (fsTok && fsTok.exp > Date.now() + 60000) return fsTok.t;
  const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT || "{}"); if (!sa.private_key) return null;
  const key = await importPKCS8(sa.private_key, "RS256"), now = Math.floor(Date.now() / 1000);
  const jwt = await new SignJWT({ scope: "https://www.googleapis.com/auth/datastore" }).setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(sa.client_email).setSubject(sa.client_email).setAudience(TOKEN_URL).setIssuedAt(now).setExpirationTime(now + 3600).sign(key);
  const r = await fetch(env.FS_TOKEN_URL || TOKEN_URL, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: "grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=" + jwt, signal: AbortSignal.timeout(8000) });
  const d = await r.json(); if (!d.access_token) throw new Error("jeton " + r.status);
  fsTok = { t: d.access_token, exp: Date.now() + (d.expires_in || 3600) * 1000 }; return fsTok.t;
}
const fsDoc = env => { const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT || "{}"), proj = env.FIREBASE_PROJECT || sa.project_id; return `projects/${proj}/databases/(default)/documents`; };
/* ======================= Primes (saison Wanted) =======================
   classement_enligne/{uid} : prime (entier), primeAt (jour de Paris de la dernière mise à jour), primeS (clé de saison).
   Fin d'une partie classée : une lecture par joueur humain (batchGet), puis le gagnant encaisse 1 de la prime de chaque
   adversaire qui en a encore (un perdant à 0 ne donne rien). Quitter la partie = perdant. pub = { place: { a: avant, n: après } }. */
export async function primesDe(env, s, res) {
  const season = primeSeason(Date.now(), env); if (!season) return null;
  const wins = res.filter(r => r.win); if (wins.length !== 1) return null;
  const tok = await fsToken(env); if (!tok) return null;
  const doc = fsDoc(env), today = env.WANTED_DAY || parisDay();
  const r = await fetch(`${env.FS_BASE || "https://firestore.googleapis.com/v1"}/${doc}:batchGet`, { method: "POST",
    headers: { authorization: "Bearer " + tok, "content-type": "application/json" },
    body: JSON.stringify({ documents: res.map(x => `${doc}/classement_enligne/${x.uid}`), mask: { fieldPaths: ["prime", "primeAt", "primeS"] } }), signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error("lecture primes " + r.status);
  let got = []; try { got = await r.json(); } catch (e) { got = []; }
  const fiches = {}; (Array.isArray(got) ? got : []).forEach(g => { if (g && g.found) { const f = g.found.fields || {};
    fiches[g.found.name.split("/").pop()] = { prime: f.prime ? Number(f.prime.integerValue) : null, primeAt: f.primeAt ? f.primeAt.stringValue : null, primeS: f.primeS ? f.primeS.stringValue : null }; } });
  const before = Object.fromEntries(res.map(x => [x.uid, primeOf(fiches[x.uid], season, today)])), after = { ...before }, w = wins[0].uid;
  res.forEach(x => { if (x.uid !== w && before[x.uid] > 0) { after[x.uid]--; after[w]++; } });
  const pub = {}; s.p.forEach((x, i) => { if (!x.bot && before[x.uid] != null) pub[i] = { a: before[x.uid], n: after[x.uid] }; });
  return { season, today, after, pub };
}
export async function rankWrite(env, res, fiche, primes) {
  if (!res.length && !fiche) return;
  const tok = await fsToken(env); if (!tok) return;
  const doc = fsDoc(env);
  const writes = res.map(r => ({
    update: { name: `${doc}/classement_enligne/${r.uid}`, fields: { pseudo: { stringValue: String(r.ps || "").slice(0, 30) },
      ...(primes && primes.after[r.uid] != null ? { prime: { integerValue: String(primes.after[r.uid]) }, primeAt: { stringValue: primes.today }, primeS: { stringValue: primes.season } } : {}) } },
    updateMask: { fieldPaths: ["pseudo", ...(primes && primes.after[r.uid] != null ? ["prime", "primeAt", "primeS"] : [])] },
    updateTransforms: [
      { fieldPath: r.win ? "victoires" : "defaites", increment: { integerValue: "1" } },
      { fieldPath: "parties", increment: { integerValue: "1" } },
      { fieldPath: "record", maximum: { integerValue: String(Math.max(0, Math.min(1200, r.score | 0))) } },
      { fieldPath: "updatedAt", setToServerValue: "REQUEST_TIME" }],
  }));
  if (fiche) writes.push({ update: { name: `${doc}/parties_enligne/${fiche.id}`, fields: fsVal(fiche.d).mapValue.fields },
    updateTransforms: [{ fieldPath: "createdAt", setToServerValue: "REQUEST_TIME" }] });
  const r = await fetch(`${env.FS_BASE || "https://firestore.googleapis.com/v1"}/${doc}:commit`, { method: "POST",
    headers: { authorization: "Bearer " + tok, "content-type": "application/json" }, body: JSON.stringify({ writes }), signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error("firestore " + r.status + " " + (await r.text()).slice(0, 200));
}

/* ======================= Fiche de chaque partie en ligne =======================
   parties_enligne/{salle}_{début} dans Firestore, écrite par le serveur seul en fin de partie, dans la même écriture que
   le classement (pas de requête en plus pour une partie classée ; une seule pour une partie contre le robot). Sert à l'audit :
   durée, joueurs, scores, et la qualité de la partie (reconnexions, coupures, tours joués par le robot à la place d'un absent,
   coups refusés, retours). Les règles Firestore interdisent toute lecture ou écriture depuis l'appli. */
const n0 = x => x | 0;
export function ficheDe(s, classee) {
  const fin = s.end || Date.now(), stay = s.p.filter(x => !x.left), top = stay.length ? Math.max(...stay.map(x => total(x.sc))) : -1;
  const ab = !!(s.ev && s.ev.abandon);
  return { id: `${s.id}_${s.t0}`, d: {
    salle: s.id, date: new Date(s.t0).toISOString(), fin: new Date(fin).toISOString(), duree_s: Math.max(0, Math.round((fin - s.t0) / 1000)),
    decor: s.stage || "", tours: Math.min(n0(s.rd), ROUNDS), humains: n0(s.h0), robot: s.p.some(x => x.bot), classee: !!classee, abandon: ab,
    joueurs: s.p.map(x => ({ ps: String(x.ps || "").slice(0, 30), uid: x.bot ? "" : String(x.uid || ""), robot: !!x.bot, score: total(x.sc),
      gagne: s.msw != null ? s.p[s.msw] === x && !ab : !x.left && total(x.sc) === top && !ab, quitte: !!x.left,
      ...(s.msr && s.msr[s.p.indexOf(x)] != null ? { mort_subite: s.msr[s.p.indexOf(x)] } : {}), ...(s.pr && s.pr[s.p.indexOf(x)] ? { prime: s.pr[s.p.indexOf(x)].n } : {}), cases: Object.keys(x.sc || {}).length,
      tours_robot: n0(x.to), reconnexions: n0(x.rc), coupures: n0(x.cp), refus: n0(x.nk), retours: n0(x.bk) })) } };
}
function fsVal(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === "string") return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(fsVal) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fsVal(x)])) } };
}
