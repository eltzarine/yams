/* Sessions des joueurs (remplace Firebase Authentication).
   Le code des comptes (auth/src/index.js) fabrique toujours un « jeton personnalisé » signé par notre clé ;
   l'appli l'échange ici contre :
   - un jeton de session (1 h, signé RS256, sub = uid, pseudo = pseudo validé), vérifié par le serveur à chaque requête ;
   - un jeton de renouvellement (opaque, gardé sur le téléphone) pour en obtenir un neuf sans redemander de code.
   La clé est créée au premier démarrage dans le dossier des données (keys.json, jamais dans le dépôt). */
import { generateKeyPair, exportPKCS8, exportJWK, importPKCS8, importJWK, SignJWT, jwtVerify } from "jose";
import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const PROJECT = "yams-club";
export const ISSUER = "yams-club";
const CUSTOM_AUD = "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit";
const ID_TTL = 3600, REFRESH_TTL = 365 * 86400;

export async function loadKeys(dir) {
  const f = path.join(dir, "keys.json");
  if (!fs.existsSync(f)) {
    const { privateKey, publicKey } = await generateKeyPair("RS256", { modulusLength: 2048, extractable: true });
    const kid = randomBytes(8).toString("hex");
    fs.writeFileSync(f, JSON.stringify({ kid, pkcs8: await exportPKCS8(privateKey), jwk: { ...(await exportJWK(publicKey)), kid, alg: "RS256", use: "sig" } }), { mode: 0o600 });
  }
  const k = JSON.parse(fs.readFileSync(f, "utf8"));
  return {
    kid: k.kid, jwk: k.jwk, priv: await importPKCS8(k.pkcs8, "RS256"), pub: await importJWK(k.jwk, "RS256"),
    /* « compte de service » attendu par auth/src/index.js et online.js (FIREBASE_SERVICE_ACCOUNT) */
    serviceAccount: JSON.stringify({ project_id: PROJECT, client_email: "serveur@" + PROJECT, private_key: k.pkcs8, private_key_id: k.kid }),
  };
}

const sha = s => createHash("sha256").update(s).digest("base64url");

export class Sessions {
  constructor(db, keys) {
    this.db = db; this.keys = keys;
    db.exec(`CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, uid TEXT NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL, anon INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS sessions_uid ON sessions(uid);`);
  }
  async idToken(uid, pseudo) {
    return new SignJWT(pseudo ? { pseudo } : {}).setProtectedHeader({ alg: "RS256", kid: this.keys.kid, typ: "JWT" })
      .setIssuer(ISSUER).setAudience(PROJECT).setSubject(uid).setIssuedAt().setExpirationTime(Math.floor(Date.now() / 1000) + ID_TTL).sign(this.keys.priv);
  }
  pseudoOf(uid) { const r = this.db.prepare("SELECT pseudo FROM users WHERE uid=?").get(uid); return r ? r : null; }
  /* jeton personnalisé (fabriqué par le code des comptes) → session */
  async exchange(custom) {
    let p;
    try { ({ payload: p } = await jwtVerify(String(custom || ""), this.keys.pub, { audience: CUSTOM_AUD, issuer: "serveur@" + PROJECT })); }
    catch (e) { throw Object.assign(new Error("jeton"), { status: 401, code: "jeton" }); }
    const uid = String(p.uid || ""); if (!/^[A-Za-z0-9]{6,40}$/.test(uid)) throw Object.assign(new Error("jeton"), { status: 401, code: "jeton" });
    const user = this.pseudoOf(uid);
    if (!user) throw Object.assign(new Error("compte"), { status: 401, code: "compte" });
    const pseudo = (p.claims && p.claims.pseudo) || null;
    const refresh = randomBytes(32).toString("base64url"), t = Math.floor(Date.now() / 1000);
    this.db.prepare("INSERT INTO sessions(hash,uid,created,expires) VALUES(?,?,?,?)").run(sha(refresh), uid, t, t + REFRESH_TTL);
    return { uid, claims: pseudo ? { pseudo } : {}, idToken: await this.idToken(uid, pseudo), refreshToken: refresh, expiresIn: ID_TTL };
  }
  /* identité anonyme (joueur sans compte) : prouve quel téléphone a créé une partie, pour qu'il puisse la corriger */
  async anon() {
    const uid = "a" + randomBytes(15).toString("base64url").replace(/[-_]/g, "x").slice(0, 20);
    const refresh = randomBytes(32).toString("base64url"), t = Math.floor(Date.now() / 1000);
    this.db.prepare("INSERT INTO sessions(hash,uid,created,expires,anon) VALUES(?,?,?,?,1)").run(sha(refresh), uid, t, t + REFRESH_TTL);
    return { uid, claims: {}, idToken: await this.idToken(uid, null), refreshToken: refresh, expiresIn: ID_TTL };
  }
  /* renouvellement : le pseudo est relu dans la base (un renommage passe tout seul) */
  async refresh(token) {
    const r = this.db.prepare("SELECT uid,expires,anon FROM sessions WHERE hash=?").get(sha(String(token || "")));
    if (!r || r.expires < Date.now() / 1000) throw Object.assign(new Error("session"), { status: 401, code: "session" });
    if (r.anon) return { uid: r.uid, claims: {}, idToken: await this.idToken(r.uid, null), expiresIn: ID_TTL };
    const user = this.pseudoOf(r.uid);
    if (!user) { this.db.prepare("DELETE FROM sessions WHERE uid=?").run(r.uid); throw Object.assign(new Error("compte"), { status: 401, code: "compte" }); }
    return { uid: r.uid, claims: user.pseudo ? { pseudo: user.pseudo } : {}, idToken: await this.idToken(r.uid, user.pseudo), expiresIn: ID_TTL };
  }
  logout(token) { this.db.prepare("DELETE FROM sessions WHERE hash=?").run(sha(String(token || ""))); }
  dropUser(uid) { this.db.prepare("DELETE FROM sessions WHERE uid=?").run(uid); }
  /* jeton de session → { uid, pseudo } ou null */
  async verify(tok) {
    if (!tok) return null;
    try {
      const { payload } = await jwtVerify(tok, this.keys.pub, { issuer: ISSUER, audience: PROJECT });
      return { uid: String(payload.sub), pseudo: typeof payload.pseudo === "string" ? payload.pseudo : null };
    } catch (e) { return null; }
  }
  /* compte de service (online.js) : l'assertion signée par notre clé donne un jeton d'accès à la base, sans règles */
  async serviceToken(assertion) {
    try { await jwtVerify(String(assertion || ""), this.keys.pub, { issuer: "serveur@" + PROJECT }); }
    catch (e) { throw Object.assign(new Error("assertion"), { status: 401, code: "assertion" }); }
    const t = await new SignJWT({ svc: true }).setProtectedHeader({ alg: "RS256", kid: this.keys.kid }).setIssuer(ISSUER).setAudience("service").setSubject("serveur")
      .setIssuedAt().setExpirationTime("1h").sign(this.keys.priv);
    return { access_token: t, expires_in: 3600, token_type: "Bearer" };
  }
  async isService(tok) {
    try { const { payload } = await jwtVerify(String(tok || ""), this.keys.pub, { issuer: ISSUER, audience: "service" }); return payload.svc === true; }
    catch (e) { return false; }
  }
  cleanup() { this.db.prepare("DELETE FROM sessions WHERE expires<?").run(Math.floor(Date.now() / 1000)); }
}
