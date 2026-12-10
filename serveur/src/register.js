/* Le code du jeu en ligne (auth/src/online.js) importe « cloudflare:workers » : on le redirige vers notre
   équivalent Node (src/cf.js), sans toucher à ce code partagé. */
import { register } from "node:module";
register("./hooks.js", import.meta.url);
