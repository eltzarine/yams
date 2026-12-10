/* - « cloudflare:workers » → notre équivalent Node (src/cf.js)
   - les dépendances du code partagé (auth/src : jose, @simplewebauthn/server) sont prises dans serveur/node_modules */
const SERVEUR = new URL("../package.json", import.meta.url).href;
export async function resolve(spec, ctx, next) {
  if (spec === "cloudflare:workers") return { url: new URL("./cf.js", import.meta.url).href, shortCircuit: true };
  if (ctx.parentURL && ctx.parentURL.includes("/auth/src/") && !spec.startsWith(".") && !spec.startsWith("node:") && !spec.startsWith("/") && !spec.includes(":"))
    return next(spec, { ...ctx, parentURL: SERVEUR });
  return next(spec, ctx);
}
