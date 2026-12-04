const F=require("./fit.json");const B="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_";
// sommes atteignables du haut (même calcul que dans le jeu)
const reach=um=>{let s=new Set([0]);for(let f=0;f<6;f++)if(um>>f&1){const t=new Set();for(const a of s)for(let c=0;c<6;c++)t.add(Math.min(63,a+c*(f+1)));s=t}return[...s].sort((a,b)=>a-b)};
let out="",n=0,maxerr=0;
for(let o=0;o<64;o++){const um=63&~o;for(const u of reach(um)){const i=o*64+u;if(!F.cnt[i])throw "trou "+o+" "+u;const q=Math.round((F.G[i]+20)*10);if(q<0||q>4095)throw "hors "+q;out+=B[q>>6]+B[q&63];n++}}
console.log(n,out.length);require("fs").writeFileSync("table.txt",out);console.log(JSON.stringify(F.a.map(x=>+x.toFixed(2))))
