/* Règles d'accès à la base, reprises une à une des anciennes règles Firestore (mêmes conditions, même sens). Testées par tests/regles.test.mjs.
   read(auth, path, data, list) et write(auth, op, path, before, after, now) : true si autorisé.
   auth = { uid, pseudo } (session vérifiée) ou null. Les dates sont { __t: ms } ; « == request.time » devient « == now ». */
import { isTs, isMap } from "./store.js";

const str = (v, max) => typeof v === "string" && v.length <= max;
const int = v => Number.isInteger(v);
const keysOnly = (d, ks) => Object.keys(d).every(k => ks.includes(k));
const has = (d, k) => Object.prototype.hasOwnProperty.call(d, k);
const isNow = (v, now) => isTs(v) && v.__t === now;
const H = 3600e3, D = 24 * H;

function partieValide(d) {
  return keysOnly(d, ["date", "winner", "top", "ranking", "sheet", "createdAt", "owner"])
    && str(d.date, 40) && str(d.winner, 40)
    && int(d.top) && d.top >= 0 && d.top <= 1200
    && Array.isArray(d.ranking) && d.ranking.length >= 1 && d.ranking.length <= 12
    && (!has(d, "sheet") || (Array.isArray(d.sheet) && d.sheet.length <= 12));
}
function directValide(d, now) {
  return keysOnly(d, ["players", "hote", "scores", "settings", "started", "last", "updatedAt", "expireAt"])
    && (!has(d, "expireAt") || (isTs(d.expireAt) && d.expireAt.__t <= now + 2 * D))
    && (!has(d, "hote") || d.hote === null || str(d.hote, 16))
    && Array.isArray(d.players) && d.players.length >= 1 && d.players.length <= 12
    && isMap(d.scores) && Object.keys(d.scores).length <= 12
    && isMap(d.settings)
    && typeof d.started === "boolean"
    && (d.last === null || d.last === undefined || isMap(d.last))
    && isNow(d.updatedAt, now);
}
function joueurValide(d, now) {
  return keysOnly(d, ["pseudo", "compte", "uid", "at", "expireAt"])
    && (!has(d, "expireAt") || (isTs(d.expireAt) && d.expireAt.__t <= now + 2 * D))
    && typeof d.pseudo === "string" && d.pseudo.length >= 1 && d.pseudo.length <= 30
    && typeof d.compte === "boolean"
    && isNow(d.at, now);
}
const commeCompte = (d, a) => d.compte === true && !!a && d.uid === a.uid && d.pseudo === a.pseudo;
const commeInvite = d => d.compte === false && !has(d, "uid") && /^[^#]{1,22}#guest$/.test(d.pseudo);
function invValide(d, a, now) {
  return keysOnly(d, ["code", "hote", "hoteUid", "at", "expireAt"])
    && (!has(d, "expireAt") || (isTs(d.expireAt) && d.expireAt.__t <= now + H))
    && typeof d.code === "string" && /^[A-Z0-9]{4,8}$/.test(d.code)
    && d.hoteUid === a.uid && d.hote === a.pseudo
    && isNow(d.at, now);
}
function bossValide(n) {
  return isMap(n) && keysOnly(n, ["battu", "record", "parties", "victoires", "dernieres"])
    && typeof n.battu === "boolean"
    && int(n.record) && n.record >= 0 && n.record <= 1200
    && int(n.parties) && n.parties >= 0
    && int(n.victoires) && n.victoires >= 0 && n.victoires <= n.parties
    && Array.isArray(n.dernieres) && n.dernieres.length <= 20;
}
function ligneValide(d, a, now) {
  return keysOnly(d, ["pseudo", "record", "battu", "at", "updatedAt"])
    && typeof d.pseudo === "string" && d.pseudo === a.pseudo
    && int(d.record) && d.record >= 0 && d.record <= 1200
    && typeof d.battu === "boolean"
    && isTs(d.at) && isNow(d.updatedAt, now);
}
const monCompte = (a, uid) => !!a && a.uid === uid && typeof a.pseudo === "string";
/* fenêtre de la saison de Noël : du 30 nov. 23h UTC (1er déc. minuit à Paris) au 24 déc. 23h UTC */
const NOEL_DEBUT = Date.UTC(2026, 10, 30, 23), NOEL_FIN = Date.UTC(2026, 11, 24, 23);
const COUP_ID = /^(p_g[a-z0-9]{6,24}|c_[A-Za-z0-9]{1,20}[a-z0-9]{6,12}|o_[A-Z0-9]{6}_[A-Za-z0-9]{1,20}|s_[A-Za-z0-9]{1,20}[a-z0-9]{6,12})$/;
function coupValide(id, d, a, now) {
  if (!a || !COUP_ID.test(id)) return false;
  if (!keysOnly(d, ["degats", "type", "jour", "owner", "at", "j"])) return false;
  if (has(d, "j") && !(Array.isArray(d.j) && d.j.length <= 12)) return false;
  if (d.owner !== a.uid || !isNow(d.at, now) || now < NOEL_DEBUT || now >= NOEL_FIN) return false;
  if (!int(d.jour) || d.jour < 1 || d.jour > 24 || !int(d.degats)) return false;
  if (d.type === "soin") return id.startsWith("s_") && d.degats <= -1 && d.degats >= -400 && !has(d, "j");
  if (d.degats < 1) return false;
  return (d.type === "partie" && id.startsWith("p_") && d.degats <= 100000)
    || (d.type === "combat" && id.startsWith("c_") && d.degats <= 8000)
    || (d.type === "enligne" && id.startsWith("o_") && d.degats <= 400);
}

/* lecture d'un document (list = dans une requête sur la collection) */
export function canRead(a, path, data, list) {
  const s = path.split("/"), c = s[0];
  if (s.length === 2) {
    if (["parties", "joueurs", "classement_enligne", "classement_nico", "classement_bruno", "noel_coups"].includes(c)) return true;
    if (c === "direct") return !list; // une partie en direct se lit avec son code, jamais en liste
    if (c === "invitations") return !!a && (a.uid === s[1] || !data || data.hoteUid === a.uid);
    if (c === "histoire") return monCompte(a, s[1]);
    return false;
  }
  if (s.length === 4 && c === "direct" && s[2] === "joueurs") return true;
  return false;
}
/* requête sur une collection : autorisée seulement si la règle ne dépend pas du contenu de chaque document */
export function canList(a, coll) {
  const s = coll.split("/");
  if (s.length === 1) return ["parties", "joueurs", "classement_enligne", "classement_nico", "classement_bruno", "noel_coups"].includes(s[0]);
  return s.length === 3 && s[0] === "direct" && s[2] === "joueurs";
}

export function canWrite(a, op, path, before, after, now) {
  const s = path.split("/"), c = s[0], id = s[1];
  if (s.length === 2) switch (c) {
    case "parties":
      if (op === "create") return !!a && /^g[a-z0-9]{6,24}$/.test(id) && partieValide(after) && after.owner === a.uid && isNow(after.createdAt, now);
      if (op === "update") return !!a && before.owner === a.uid && partieValide(after) && after.owner === before.owner
        && JSON.stringify(after.createdAt) === JSON.stringify(before.createdAt) && isTs(before.createdAt) && now < before.createdAt.__t + 2 * D;
      if (op === "delete") return !!a && !!before && before.owner === a.uid && isTs(before.createdAt) && now < before.createdAt.__t + 2 * D;
      return false;
    case "direct":
      if (op === "delete") return true;
      return /^[A-Z0-9]{4,8}$/.test(id) && directValide(after, now);
    case "invitations":
      if (!a) return false;
      if (op === "create") return a.uid !== id && invValide(after, a, now);
      if (op === "update") {
        if (a.uid !== id) return invValide(after, a, now);
        const ch = new Set([...Object.keys(before), ...Object.keys(after)].filter(k => JSON.stringify(before[k]) !== JSON.stringify(after[k])));
        return [...ch].every(k => k === "refus") && after.refus === true;
      }
      if (op === "delete") return a.uid === id || (!!before && before.hoteUid === a.uid);
      return false;
    case "joueurs":
      if (op === "delete") return !!a && a.uid === id;
      return !!a && a.uid === id && keysOnly(after, ["pseudo", "updatedAt", "avatar", "version", "appli"])
        && (!has(after, "avatar") || (typeof after.avatar === "string" && /^[a-z]{2,12}:[0-5](\+noel)?$/.test(after.avatar)
          // le bonnet de Noël (« +noel ») est donné par le club (scripts/admin.mjs) : le joueur peut le garder en changeant d'habitué, pas se le donner
          && (!after.avatar.endsWith("+noel") || (!!before && typeof before.avatar === "string" && before.avatar.endsWith("+noel")))))
        // version de l'appli sur le téléphone (« v168 ») et appli installée ou non : pour l'audit
        && (!has(after, "version") || (typeof after.version === "string" && /^v[0-9]{1,4}$/.test(after.version)))
        && (!has(after, "appli") || typeof after.appli === "boolean")
        && typeof after.pseudo === "string" && after.pseudo === a.pseudo && isNow(after.updatedAt, now);
    case "histoire":
      if (op === "delete") return monCompte(a, id);
      return monCompte(a, id) && keysOnly(after, ["nico", "bruno", "updatedAt"]) && bossValide(after.nico)
        && (!has(after, "bruno") || bossValide(after.bruno)) && isNow(after.updatedAt, now);
    case "classement_nico": case "classement_bruno":
      if (op === "delete") return monCompte(a, id);
      if (!monCompte(a, id) || !ligneValide(after, a, now)) return false;
      if (op === "create") return isNow(after.at, now);
      return after.record >= before.record && (after.record === before.record ? JSON.stringify(after.at) === JSON.stringify(before.at) : isNow(after.at, now));
    case "noel_coups":
      return op === "create" && coupValide(id, after, a, now);
    default: return false; // parties_enligne, classement_enligne : écrits par le serveur seul
  }
  if (s.length === 4 && c === "direct" && s[2] === "joueurs") {
    const code = s[1], jid = s[3];
    if (op === "delete") return false;
    if (!joueurValide(after, now)) return false;
    if (op === "create") return /^[A-Z0-9]{4,8}$/.test(code)
      && ((commeCompte(after, a) && jid === a.uid) || (commeInvite(after) && /^g[a-z0-9]{16}$/.test(jid)));
    return (before.compte === false && /^g[a-z0-9]{16}$/.test(jid) && (commeInvite(after) || commeCompte(after, a)))
      || (before.compte === true && commeCompte(after, a) && before.uid === a.uid);
  }
  return false;
}
