/* ================= Saison Wanted (janvier 2027) =================
   Chasseurs de primes : la prime de chaque joueur (ses jetons) monte quand il gagne en ligne, il encaisse 1 de la prime
   de chaque adversaire battu. Tout le monde part à 5 ; sous 3, la prime remonte de 1 par jour jusqu'à 3.
   Le serveur tient les primes (classement_enligne/{uid} : prime, primeAt, primeS) : ce fichier ne fait qu'afficher.
   - Activée en janvier 2027 (heure de Paris), ou avant en aperçu : 5 taps sur le post-it de l'entrée (yams_wanted_apercu).
   - Aucune lecture Firestore en plus : les primes viennent du classement en ligne déjà chargé (loadNRank, 200 fiches au plus,
     une fois par minute au plus), y compris la mienne pour le bouton compte.
   Affichage : prime dans le bouton compte (étoile de shérif), carte de saison sur l'accueil (avis WANTED du n°1),
   volet « Les plus recherchés », ligne du volet Compte, présentation de la saison, passage des primes en fin de partie. */
(()=>{
/* page chargée en partie (réseau coupé pendant le chargement) : le script principal d'index.html n'a pas tourné,
   rien de ce fichier ne peut marcher ; on s'arrête sans erreur (YAMS-CLUB-9). */
if(typeof DEFAULTS==="undefined")return;
const AK="yams_wanted_apercu",IK="yams_wanted_intro";
const day=()=>{try{return new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Paris",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())}catch(e){return new Date().toISOString().slice(0,10)}};
const live=()=>day().slice(0,7)==="2027-01";
const on=()=>!!window.YAMS_WANTED;
const preview=()=>on()&&!live();
/* même calcul que le serveur (auth/src/online.js, primeOf) */
const SEASON=()=>day()<"2027-01-01"?"apercu":"2027-01";
const dayN=d=>Math.floor(Date.parse(d+"T12:00:00Z")/864e5);
function primeOf(x){if(!x||x.sk!==SEASON()||!Number.isInteger(x.pm))return 5;let p=Math.max(0,x.pm);
  if(p<3&&x.pa)p=Math.min(3,p+Math.max(0,dayN(day())-dayN(x.pa)));return p}
const E=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ga=(n,p)=>{try{if(window.gtag)gtag("event",n,p||{})}catch(e){}};

/* ---------- dessins ---------- */
const px=(rows,pal)=>{let r="";rows.forEach((row,y)=>[...row].forEach((c,x)=>{if(pal[c])r+=`<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${pal[c]}"/>`}));return r};
const HAT=["......XXXX......",".....XXXXXX.....","....XXXXXXXX....","....BBBBBBBB....","XX..XXXXXXXX..XX","DXXXXXXXXXXXXXXD",".DDXXXXXXXXXXDD.","...DDDDDDDDDD..."];
const hat=(w,lbl)=>`<svg viewBox="0 0 16 8" width="${w}" height="${Math.round(w/2)}" shape-rendering="crispEdges" ${lbl?`role="img" aria-label="${E(lbl)}"`:`aria-hidden="true"`}>${px(HAT,{X:"#A86B32",B:"#3A2210",D:"#6E4219"})}</svg>`;
const STAR_P="M12.0 2.0 L14.8 7.2 L20.7 7.0 L17.6 12.0 L20.7 17.0 L14.8 16.8 L12.0 22.0 L9.2 16.8 L3.3 17.0 L6.4 12.0 L3.3 7.0 L9.2 7.2Z";
const star=()=>`<svg class="wsi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="${STAR_P}"/><circle cx="12" cy="12" r="2.6"/></svg>`;
let gid=0;
const starG=cls=>{const id="wg"+(++gid);return`<svg class="${cls||""}" viewBox="0 0 30 30" aria-hidden="true"><defs><radialGradient id="${id}" cx="35%" cy="30%"><stop offset="0" stop-color="#FFF6B0"/><stop offset=".55" stop-color="#FFD23F"/><stop offset="1" stop-color="#C98A12"/></radialGradient></defs><path d="M15 3L18.4 9.1L25.4 9L21.8 15L25.4 21L18.4 20.9L15 27L11.6 20.9L4.6 21L8.2 15L4.6 9L11.6 9.1Z" fill="url(#${id})" stroke="#7A4A06" stroke-width="1.2" stroke-linejoin="round"/>${[[15,3],[25.4,9],[25.4,21],[15,27],[4.6,21],[4.6,9]].map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="2" fill="url(#${id})" stroke="#7A4A06" stroke-width="1"/>`).join("")}<circle cx="15" cy="15" r="4" fill="none" stroke="#9A6408" stroke-width="1.3"/></svg>`};
const avOf=(code,size,name)=>{const sv=code&&window.YamsAvatar?YamsAvatar.svg(code,size):"";return sv||`<span class="wini">${E(String(name||"?")[0].toUpperCase())}</span>`};

/* ---------- données : le classement en ligne déjà chargé ---------- */
let mine=null; /* ma prime juste après une partie (avant le prochain rechargement du classement) */
function list(){const R=window.netRank&&netRank.get();if(!R)return null;
  return R.map(x=>({...x,pr:primeOf(x)})).sort((a,b)=>b.pr-a.pr||b.v-a.v||a.d-b.d)}
function uid(){try{return Acc.user&&Acc.pseudo?Acc.user.uid:null}catch(e){return null}}
function me(){const u=uid();if(!u)return null;const L=list();const i=L?L.findIndex(x=>x.u===u):-1;
  return{p:mine!=null?mine:i>=0?L[i].pr:L?5:null,rank:i>=0?i+1:null}}
function load(force){if(on()&&window.netRank&&(force||!netRank.get()))netRank.load(true)}
function headOf(n){try{return typeof avHead==="function"?avHead(n):""}catch(e){return""}}
function avCodeOf(n){try{return typeof AVS!=="undefined"&&typeof pkey==="function"?AVS.get(pkey(n)):null}catch(e){return null}}

/* ---------- bouton compte : étoile + prime, en léger ---------- */
function tkn(){if(!on())return"";const m=me();if(!m||m.p==null)return"";return`<span class="tkn" aria-label="Prime : ${m.p}">${star()}<b>${m.p}</b></span>`}
function paintTkn(){document.querySelectorAll("#btnAcct,#sAcct").forEach(b=>{const old=b.querySelector(".tkn"),h=tkn();
  if(old&&!h){old.remove();return}if(!h)return;const t=document.createElement("span");t.innerHTML=h;const n=t.firstChild;
  if(old){if(!old.dataset.anim)old.replaceWith(n)}else{const an=b.querySelector(".an");if(an)an.after(n);else b.appendChild(n)}})}

/* ---------- bandeau de saison ---------- */
function left(){const end=Date.UTC(2027,0,31,23,0),ms=Math.max(0,end-Date.now()),mins=Math.floor(ms/60000);return{d:Math.floor(mins/1440),h:Math.floor(mins/60)%24,m:mins%60}}
function bar(){const L=list(),t=L&&L[0],l=left();
  return`<button class="sbar west" id="seasonBar" data-season><span class="mk">${hat(34)}</span><span class="nm"><b>Wanted</b> <small>${t?`· ${E(t.p)} ✶ ${t.pr}`:"· chasse aux primes"}</small></span><span class="j" aria-label="Fin dans ${l.d} jour${l.d>1?"s":""}">J-${l.d}</span></button>`}

/* ---------- carte de l'accueil ---------- */
function html(){if(!on())return"";load();const L=list(),t=L&&L[0],m=me(),l=left();
  const pre=preview()?`<p class="npre">Aperçu de la saison de janvier : les primes gagnées maintenant repartent à 5 le 1er janvier.</p>`:"";
  return`<div class="noelbox westbox" id="westBox">${pre}
    <div class="wmini" aria-hidden="true"><b>WANTED</b>${t?avOf(avCodeOf(t.p),58,t.p):`<span class="wsil">?</span>`}<span>✶ ${t?t.pr:5}</span></div>
    <small>Saison Wanted · chasse aux primes</small><h2>Le meilleur chasseur du comté</h2>
    <p class="nmsg">${t?`<b>${E(t.p)}</b> est le plus recherché du comté. Bats-le en ligne pour encaisser sa prime&nbsp;!`:"Tout le monde part avec une prime de 5. Chaque victoire en ligne te fait encaisser la prime de tes adversaires."}</p>
    <div class="nmeta"><span>${l.d?`J-${l.d}`:`Plus que ${l.h} h`}</span>${m&&m.p!=null?`<span>Ta prime : <b>✶ ${m.p}</b>${m.rank?` · ${m.rank}<sup>${m.rank>1?"e":"er"}</sup>`:""}</span>`:`<span>Connecte-toi pour avoir ta prime</span>`}</div>
    <div class="nbtns"><button class="nfight" id="westGo" type="button">Partir en chasse</button><button class="nshare" id="westRank" type="button">Les plus recherchés</button></div>
    <div class="nbtns wduel"><button class="nshare" id="westDuel" type="button">Défier les deux cowboys</button></div>
  </div>`}
function bind(){const g=document.getElementById("westGo");if(g)g.onclick=()=>{ga("wanted_chasse");if(window.netQuick)netQuick()};
  const d=document.getElementById("westDuel");if(d)d.onclick=()=>{ga("western_combat_ouvert");if(window.storyGo)storyGo(5)}; /* combat à trois contre le Pistolero et le Gringo (story.js, CH 5) */
  const r=document.getElementById("westRank");if(r)r.onclick=()=>{ga("wanted_classement");openRank();load(true)}}
function refresh(){const b=document.getElementById("westBox");if(b){b.outerHTML=html();bind()}
  const sb=document.getElementById("seasonBar");if(sb&&sb.classList.contains("west")){const x=document.createElement("div");x.innerHTML=bar();sb.replaceWith(x.firstChild)}
  paintTkn();if(document.getElementById("wantedAll"))openRank()}

/* ---------- volet « Les plus recherchés » ---------- */
function openRank(){if(typeof openSheet!=="function")return;const L=list(),u=uid();
  const row=(x,i)=>`<li${x.u===u?' class="me"':""}><b>${i+1}</b>${headOf(x.p)}<span>${E(x.p)}</span><i class="nr-vd">${x.v} V · ${x.d} D</i><em class="tk">${star()}${x.pr}</em></li>`;
  let body;
  if(!L)body=`<p class="hint">Chargement…</p>`;
  else if(!L.length)body=`<p class="hint">Personne n'a encore joué en ligne. Lance une partie rapide !</p>`;
  else{const w=L[0];if(typeof avNeed==="function")avNeed(L.slice(0,40).map(x=>x.p),()=>{if(document.getElementById("wantedAll"))openRank()});
    body=`<div class="wposter"><div class="wt">WANTED</div><div class="wa">${avOf(avCodeOf(w.p),96,w.p)}</div><div class="wn">${E(w.p)}</div><div class="wp"><small>Prime</small>${star()}<b>${w.pr}</b></div><div class="wv">${w.v} victoire${w.v>1?"s":""} · ${w.d} défaite${w.d>1?"s":""}</div></div>
    ${L.length>1?`<ol class="rank nrk">${L.slice(1).map((x,i)=>row(x,i+1)).join("")}</ol>`:""}`}
  openSheet(`${typeof CLOSE==="string"?CLOSE:""}<h3 id="sheetTitle">Les plus recherchés</h3><div class="sub" id="wantedAll">Ta prime monte à chaque victoire en ligne : tu encaisses 1 de la prime de chaque adversaire battu. Tout le monde part à 5 ; sous 3, ta prime remonte de 1 par jour jusqu'à 3.${preview()?" Aperçu : les primes repartent à 5 le 1er janvier.":""}</div>${body}`,null,true)}

/* ---------- ligne du volet Compte ---------- */
function accRow(){if(!on())return"";const m=me();if(!m||m.p==null)return"";
  return`<button class="accrow tok" id="accPrime" type="button"><span>${star()}Ta prime : ${m.p}</span><small>${m.rank?`${m.rank}<sup>${m.rank>1?"e":"er"}</sup> plus recherché ›`:"Les plus recherchés ›"}</small></button>`}
function bindAcc(sh){const b=sh&&sh.querySelector("#accPrime");if(b)b.onclick=()=>{openRank();load(true)}}

/* ---------- présentation de la saison ---------- */
const TW=["..t.tt.t..",".tTt..tTt.","t.tTttT.tt","tT..tt..Tt","t.TttTtt.t",".tt.T..tt.","..ttt.tt.."];
const CAC=["..G...","..G..G","G.G..G","G.GGGG","GGG...","..G...","..G...","..G..."];
function scene(){const sky=["#2B1238","#4A1C3E","#7A2A3A","#B4442F","#E0702E","#F2A13B"];let sc="";sky.forEach((c,i)=>sc+=`<rect x="0" y="${i*9}" width="160" height="9.2" fill="${c}"/>`);
  let sun="";for(let y=-11;y<=0;y++){const w=Math.round(Math.sqrt(144-y*y));sun+=`<rect x="${80-w}" y="${54+y}" width="${2*w}" height="1.02" fill="#FFE07A"/>`}
  const mesa=(x,w,h,c)=>`<rect x="${x}" y="${66-h}" width="${w}" height="${h}" fill="${c}"/><rect x="${x-3}" y="${66-h+4}" width="${w+6}" height="${h-4}" fill="${c}"/><rect x="${x-6}" y="${66-h+9}" width="${w+12}" height="${h-9}" fill="${c}"/>`;
  const ground=`<rect x="0" y="54" width="160" height="12" fill="#8E3B2A"/>`+mesa(12,22,22,"#5A2333")+mesa(118,30,18,"#5A2333")+mesa(60,14,12,"#6B2A35")+`<rect x="0" y="66" width="160" height="34" fill="#C7843F"/><rect x="0" y="66" width="160" height="2" fill="#A86B32"/>`+[[8,74],[30,88],[70,80],[100,92],[140,77],[52,95]].map(p=>`<rect x="${p[0]}" y="${p[1]}" width="5" height="1" fill="#A86B32"/>`).join("");
  const cactus=(x,y)=>`<g transform="translate(${x} ${y}) scale(2.2)">${px(CAC,{G:"#3E6B2E"})}</g>`;
  return`<svg class="wsky" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true">${sc}<g class="wsun">${sun}</g>${ground}${cactus(140,58)}${cactus(6,62)}</svg>`}
/* ---------- le duel (présentation) : deux chasseurs de primes en pixel art, dans le style de Nico et du Père Bruno ----------
   Le Pistolero (tête de son avatar, tenue de Jasminou) gagne, le Gringo tombe. Sprites de 32 × 46 cases générés par
   outils/duel/sprites.py (st debout, wk marche, sh tir, cr accroupi ; ghat : le chapeau du Gringo, à part pour qu'il s'envole). */
const CB={"pst":[["................................","..........aaaaaaaaaaaa..........",".........abbbbbbbbbbbba.........",".......aabbbcbbddbbcbbbaa.......","......abbbbcbbbddbbbcbbbba......","......abbbbbbbddddbbbbbbba......","......abbbbbddddddddbbbbba......",".....abbbeeeeeddddeeeeebbba.....",".....abbbddddddddddddddbbba.....",".....abfdaaaaddddddaaaadfba.....",".....abfdddgdaddddadgdddfba.....",".....abfddfffddffddfffddfba.....",".....abbdddddddffdddddddbba.....","......abdddddaaaaaadddddba......",".......adddddahhhhaddddda.......","........adddddaaaaddddda........",".........adddddddddddda.........",".........aaafddddddfaaa.........",".....aaaaiiiijkkkkjiiiiaaaa.....","....akiilllliiikkiiilllliika....","....akiilmlliiikkiiillmliika....","....akiilmllijjkkjjillmliika....","....akiilmlliiikkiiillmliika....","....akiilmlliiikkiiillmliika....","....akiilmllijjkkjjillmliika....","....akiilmlliiikkiiillmliika....","....akiilmlliiikkiiillmliika....","....akiilmllijjkkjjillmliika....","....akiilmlliiikkiiillmliika....","....adddlllliiikkiiillllddda....","....adddgggggggnngggggggddda....","....addfgggggggnngggggggooda....",".....aaaaapqppppapqpppprooa.....",".........apqppppapqpppprrra.....",".........apqppppapqpppprrra.....",".........apqppppapqpppprrra.....",".........apqppppapqppppaaa......",".........apqppppapqppppa........",".........apqppppapqppppa........",".........apqppppapqppppa........",".........apqppppapqppppa........",".........apqppppapqppppa........","........asssssssasssssssa.......","........asssssssasssssssa.......","........asssssssasssssssa.......",".........aaaaaaa.aaaaaaa........"],{"a":"#1a0d06","b":"#261b15","c":"#33241c","d":"#ecc196","e":"#1b130f","f":"#c8946a","g":"#2b1a10","h":"#ffffff","i":"#d39a1f","j":"#efe6cf","k":"#a8770f","l":"#6e4219","m":"#8a5a2c","n":"#e8c25a","o":"#5b6068","p":"#2e3550","q":"#454e72","r":"#4a2a14","s":"#3b2412"}],"pwk":[["................................","..........aaaaaaaaaaaa..........",".........abbbbbbbbbbbba.........",".......aabbbcbbddbbcbbbaa.......","......abbbbcbbbddbbbcbbbba......","......abbbbbbbddddbbbbbbba......","......abbbbbddddddddbbbbba......",".....abbbeeeeeddddeeeeebbba.....",".....abbbddddddddddddddbbba.....",".....abfdaaaaddddddaaaadfba.....",".....abfdddgdaddddadgdddfba.....",".....abfddfffddffddfffddfba.....",".....abbdddddddffdddddddbba.....","......abdddddaaaaaadddddba......",".......adddddahhhhaddddda.......","........adddddaaaaddddda........",".........adddddddddddda.........",".........aaafddddddfaaa.........",".....aaaaiiiijkkkkjiiiiaaaa.....","....akiilllliiikkiiilllliika....","....akiilmlliiikkiiillmliika....","....akiilmllijjkkjjillmliika....","....akiilmlliiikkiiillmliika....","....akiilmlliiikkiiillmliika....","....akiilmllijjkkjjillmliika....","....akiilmlliiikkiiillmliika....","....akiilmlliiikkiiillmliika....","....akiilmllijjkkjjillmliika....","....akiilmlliiikkiiillmliika....","....adddlllliiikkiiillllddda....","....adddgggggggnngggggggddda....","....addfgggggggnngggggggooda....",".....aaaaapppppppppppppqooa.....",".........apppppppppppppqqqa.....","........aapppppppppppppqqqa.....",".......aprppppaaaaaprppppqa.....",".......aprppppa...aprppppa......",".......aprppppa...aprppppa......",".......aprppppa...aprppppa......",".......aprppppa...aprppppa......",".......aprppppa...aprppppa......","......aaprppppa...aprppppaa.....",".....assssssssa...assssssssa....",".....assssssssa...assssssssa....",".....assssssssa...assssssssa....","......aaaaaaaa.....aaaaaaaa....."],{"a":"#1a0d06","b":"#261b15","c":"#33241c","d":"#ecc196","e":"#1b130f","f":"#c8946a","g":"#2b1a10","h":"#ffffff","i":"#d39a1f","j":"#efe6cf","k":"#a8770f","l":"#6e4219","m":"#8a5a2c","n":"#e8c25a","o":"#5b6068","p":"#2e3550","q":"#4a2a14","r":"#454e72","s":"#3b2412"}],"psh":[["................................","..........aaaaaaaaaaaa..........",".........abbbbbbbbbbbba.........",".......aabbbcbbddbbcbbbaa.......","......abbbbcbbbddbbbcbbbba......","......abbbbbbbddddbbbbbbba......","......abbbbbddddddddbbbbba......",".....abbbeeeeeddddeeeeebbba.....",".....abbbddddddddddddddbbba.....",".....abfdaaaaddddddaaaadfba.....",".....abfdddgdaddddadgdddfba.....",".....abfddfffddffddfffddfba.....",".....abbdddddddffdddddddbbaa...a","......abdddddaaaaaadddddhhhhaaah",".......adddddaiiiiadddddahjhjjjj","........adddddaaaadddddaahhhhhhh",".........addddddddddddadddhhhaaa",".........aaafddddddfaaadddhhha..",".....aaaakkkklmmmmlkkkkdddnna...","....amkkooookkkmmkkkooodddnna...","....amkkopookkkmmkkkoopfddnna...","....amkkopookllmmllkoopmmanqa...","....amkkopookkkmmkkkoopoa.aa....","....amkkopookkkmmkkkoopoa.......","....amkkopookllmmllkoopoa.......","....amkkopookkkmmkkkoopoa.......","....amkkopookkkmmkkkoopoa.......","....amkkopookllmmllkoopoa.......","....amkkopookkkmmkkkoopoa.......","....adddooookkkmmkkkooooa.......","....adddgggggggrrggggggga.......","....addfgggggggrrgggggggaa......",".....aaaaastssssastssssqqqa.....",".........astssssastssssqqqa.....",".........astssssastssssqqqa.....",".........astssssastssssqqqa.....",".........astssssastssssaaa......",".........astssssastssssa........",".........astssssastssssa........",".........astssssastssssa........",".........astssssastssssa........",".........astssssastssssa........","........auuuuuuuauuuuuuua.......","........auuuuuuuauuuuuuua.......","........auuuuuuuauuuuuuua.......",".........aaaaaaa.aaaaaaa........"],{"a":"#1a0d06","b":"#261b15","c":"#33241c","d":"#ecc196","e":"#1b130f","f":"#c8946a","g":"#2b1a10","h":"#5b6068","i":"#ffffff","j":"#9aa0a8","k":"#d39a1f","l":"#efe6cf","m":"#a8770f","n":"#7a4a22","o":"#6e4219","p":"#8a5a2c","q":"#4a2a14","r":"#e8c25a","s":"#2e3550","t":"#454e72","u":"#3b2412"}],"pcr":[["................................","................................","................................","................................","................................","..........aaaaaaaaaaaa..........",".........abbbbbbbbbbbba.........",".......aabbbcbbddbbcbbbaa.......","......abbbbcbbbddbbbcbbbba......","......abbbbbbbddddbbbbbbba......","......abbbbbddddddddbbbbba......",".....abbbeeeeeddddeeeeebbba.....",".....abbbddddddddddddddbbba.....",".....abfdaaaaddddddaaaadfba.....",".....abfdddgdaddddadgdddfba.....",".....abfddfffddffddfffddfba.....",".....abbdddddddffdddddddbba.....","......abdddddaaaaaadddddba......",".......adddddahhhhaddddda.......","........adddddaaaaddddda........",".........adddddddddddda.........",".........aaafddddddfaaa.........",".....aaaaiiiijkkkkjiiiiaaaa.....","....akiilllliiikkiiilllliika....","....akiilmlliiikkiiillmliika....","....akiilmllijjkkjjillmliika....","....akiilmlliiikkiiillmliika....","....akiilmlliiikkiiillmliika....","....akiilmllijjkkjjillmliika....","....akiilmlliiikkiiillmliika....","....akiilmlliiikkiiillmliika....","....akiilmllijjkkjjillmliika....","....akiilmlliiikkiiillmliika....","....adddlllliiikkiiillllddda....","....adddgggggggnngggggggddda....","....addfgggggggnngggggggooda....",".....aaappppppppppppppppooa.....",".......appppppppppppppppqqa.....",".......appppppppppppppppqqa.....","......aappppppppppppppppqqa.....",".....apppppppaaaaaapppppppa.....",".....apppppppa....apppppppa.....",".....apppppppa....apppppppa.....","....arrrrrrrra....arrrrrrrra....","....arrrrrrrra....arrrrrrrra....",".....aaaaaaaa......aaaaaaaa....."],{"a":"#1a0d06","b":"#261b15","c":"#33241c","d":"#ecc196","e":"#1b130f","f":"#c8946a","g":"#2b1a10","h":"#ffffff","i":"#d39a1f","j":"#efe6cf","k":"#a8770f","l":"#6e4219","m":"#8a5a2c","n":"#e8c25a","o":"#5b6068","p":"#2e3550","q":"#4a2a14","r":"#3b2412"}],"gst":[["................................","................................","................................","................................","................................","................................","................................","........aaaaaaaaaaaaaaaa........",".......abbbbbbbbbbbbbbbba.......",".......abbbbbbbbbbbbbbbba.......","......acbddddbbbbbbddddbca......","......acbbbbbbbbbbbbbbbbca......","......acbbaeabbbbbbaeabbca......","......abbbbbbbbccbbbbbbbba......",".......abbbbbbbccbbbbbbba.......",".......abbffffffffffffbba.......",".......abffbbbbbbbbbbffba.......","........abgbgbgbgbgbgbaa........",".....aaaahhhhijjjjihhhhaaaa.....","....ajhhkkkkhhhjjhhhkkkkhhja....","....ajhhklkkhhhjjhhhkklkhhja....","....ajhhklkkhiijjiihkklkhhja....","....ajhhklkkhhhjjhhhkklkhhja....","....ajhhklkkhhhjjhhhkklkhhja....","....ajhhklkkhiijjiihkklkhhja....","....ajhhklkkhhhjjhhhkklkhhja....","....ajhhklkkhhhjjhhhkklkhhja....","....ajhhklkkhiijjiihkklkhhja....","....ajhhklkkhhhjjhhhkklkhhja....","....ammmkkkkhhhjjhhhkkkkmmma....","....ammmnnnnnnnjjnnnnnnnmmma....","....ammonnnnnnnjjnnnnnnnppma....",".....aaaaaqrqqqqaqrqqqqsppa.....",".........aqrqqqqaqrqqqqsssa.....",".........aqrqqqqaqrqqqqsssa.....",".........aqrqqqqaqrqqqqsssa.....",".........aqrqqqqaqrqqqqaaa......",".........aqrqqqqaqrqqqqa........",".........aqrqqqqaqrqqqqa........",".........aqrqqqqaqrqqqqa........",".........aqrqqqqaqrqqqqa........",".........aqrqqqqaqrqqqqa........","........adddddddaddddddda.......","........adddddddaddddddda.......","........adddddddaddddddda.......",".........aaaaaaa.aaaaaaa........"],{"a":"#1a0d06","b":"#d9a27a","c":"#b07a52","d":"#2a1a10","e":"#ffffff","f":"#3a2210","g":"#9a6a48","h":"#8a3a2a","i":"#d9b26a","j":"#6a2a1e","k":"#1e1a1c","l":"#3a3438","m":"#ecc196","n":"#2b1a10","o":"#c8946a","p":"#5b6068","q":"#5a4a3a","r":"#74624e","s":"#4a2a14"}],"gwk":[["................................","................................","................................","................................","................................","................................","................................","........aaaaaaaaaaaaaaaa........",".......abbbbbbbbbbbbbbbba.......",".......abbbbbbbbbbbbbbbba.......","......acbddddbbbbbbddddbca......","......acbbbbbbbbbbbbbbbbca......","......acbbaeabbbbbbaeabbca......","......abbbbbbbbccbbbbbbbba......",".......abbbbbbbccbbbbbbba.......",".......abbffffffffffffbba.......",".......abffbbbbbbbbbbffba.......","........abgbgbgbgbgbgbaa........",".....aaaahhhhijjjjihhhhaaaa.....","....ajhhkkkkhhhjjhhhkkkkhhja....","....ajhhklkkhhhjjhhhkklkhhja....","....ajhhklkkhiijjiihkklkhhja....","....ajhhklkkhhhjjhhhkklkhhja....","....ajhhklkkhhhjjhhhkklkhhja....","....ajhhklkkhiijjiihkklkhhja....","....ajhhklkkhhhjjhhhkklkhhja....","....ajhhklkkhhhjjhhhkklkhhja....","....ajhhklkkhiijjiihkklkhhja....","....ajhhklkkhhhjjhhhkklkhhja....","....ammmkkkkhhhjjhhhkkkkmmma....","....ammmnnnnnnnjjnnnnnnnmmma....","....ammonnnnnnnjjnnnnnnnppma....",".....aaaaaqqqqqqqqqqqqqrppa.....",".........aqqqqqqqqqqqqqrrra.....","........aaqqqqqqqqqqqqqrrra.....",".......aqsqqqqaaaaaqsqqqqra.....",".......aqsqqqqa...aqsqqqqa......",".......aqsqqqqa...aqsqqqqa......",".......aqsqqqqa...aqsqqqqa......",".......aqsqqqqa...aqsqqqqa......",".......aqsqqqqa...aqsqqqqa......","......aaqsqqqqa...aqsqqqqaa.....",".....adddddddda...adddddddda....",".....adddddddda...adddddddda....",".....adddddddda...adddddddda....","......aaaaaaaa.....aaaaaaaa....."],{"a":"#1a0d06","b":"#d9a27a","c":"#b07a52","d":"#2a1a10","e":"#ffffff","f":"#3a2210","g":"#9a6a48","h":"#8a3a2a","i":"#d9b26a","j":"#6a2a1e","k":"#1e1a1c","l":"#3a3438","m":"#ecc196","n":"#2b1a10","o":"#c8946a","p":"#5b6068","q":"#5a4a3a","r":"#4a2a14","s":"#74624e"}],"gsh":[["................................","................................","................................","................................","................................","................................","................................","........aaaaaaaaaaaaaaaa........",".......abbbbbbbbbbbbbbbba.......",".......abbbbbbbbbbbbbbbba.......","......acbddddbbbbbbddddbca......","......acbbbbbbbbbbbbbbbbca......","......acbbaeabbbbbbaeabbcaaa...a","......abbbbbbbbccbbbbbbbffffaaaf",".......abbbbbbbccbbbbbbbafgfgggg",".......abbhhhhhhhhhhhhbbafffffff",".......abhhbbbbbbbbbbhhbbbfffaaa","........abibibibibibibabbbfffa..",".....aaaajjjjkllllkjjjjbbbmma...","....aljjnnnnjjjlljjjnnnbbbmma...","....aljjnonnjjjlljjjnnopbbmma...","....aljjnonnjkkllkkjnnollamqa...","....aljjnonnjjjlljjjnnona.aa....","....aljjnonnjjjlljjjnnona.......","....aljjnonnjkkllkkjnnona.......","....aljjnonnjjjlljjjnnona.......","....aljjnonnjjjlljjjnnona.......","....aljjnonnjkkllkkjnnona.......","....aljjnonnjjjlljjjnnona.......","....arrrnnnnjjjlljjjnnnna.......","....arrrsssssssllsssssssa.......","....arrpsssssssllsssssssaa......",".....aaaaatuttttatuttttqqqa.....",".........atuttttatuttttqqqa.....",".........atuttttatuttttqqqa.....",".........atuttttatuttttqqqa.....",".........atuttttatuttttaaa......",".........atuttttatutttta........",".........atuttttatutttta........",".........atuttttatutttta........",".........atuttttatutttta........",".........atuttttatutttta........","........adddddddaddddddda.......","........adddddddaddddddda.......","........adddddddaddddddda.......",".........aaaaaaa.aaaaaaa........"],{"a":"#1a0d06","b":"#d9a27a","c":"#b07a52","d":"#2a1a10","e":"#ffffff","f":"#5b6068","g":"#9aa0a8","h":"#3a2210","i":"#9a6a48","j":"#8a3a2a","k":"#d9b26a","l":"#6a2a1e","m":"#7a4a22","n":"#1e1a1c","o":"#3a3438","p":"#c8946a","q":"#4a2a14","r":"#ecc196","s":"#2b1a10","t":"#5a4a3a","u":"#74624e"}],"gcr":[["................................","................................","................................","................................","................................","................................","................................","........aaaaaaaaaaaaaaaa........",".......abbbbbbbbbbbbbbbba.......",".......abbbbbbbbbbbbbbbba.......","......acbddddbbbbbbddddbca......","......acbbbbbbbbbbbbbbbbca......","......acbbaeabbbbbbaeabbca......","......abbbbbbbbccbbbbbbbba......",".......abbbbbbbccbbbbbbba.......",".......abbffffffffffffbba.......",".......abffbbbbbbbbbbffba.......","........abgbgbgbgbgbgbaa........",".....aaaahhhhijjjjihhhhaaaa.....","....ajhhkkkkhhhjjhhhkkkkhhja....","....ajhhklkkhhhjjhhhkklkhhja....","....ajhhklkkhiijjiihkklkhhja....","....ajhhklkkhhhjjhhhkklkhhja....","....ajhhklkkhhhjjhhhkklkhhja....","....ajhhklkkhiijjiihkklkhhja....","....ajhhklkkhhhjjhhhkklkhhja....","....ajhhklkkhhhjjhhhkklkhhja....","....ajhhklkkhiijjiihkklkhhja....","....ajhhklkkhhhjjhhhkklkhhja....","....ammmkkkkhhhjjhhhkkkkmmma....","....ammmnnnnnnnjjnnnnnnnmmma....","....ammonnnnnnnjjnnnnnnnppma....",".....aaaqqqqqqqqqqqqqqqqppa.....",".......aqqqqqqqqqqqqqqqqrra.....",".......aqqqqqqqqqqqqqqqqrra.....","......aaqqqqqqqqqqqqqqqqrra.....",".....aqqqqqqqaaaaaaqqqqqqqa.....",".....aqqqqqqqa....aqqqqqqqa.....",".....aqqqqqqqa....aqqqqqqqa.....","....adddddddda....adddddddda....","....adddddddda....adddddddda....",".....aaaaaaaa......aaaaaaaa.....","................................","................................","................................","................................"],{"a":"#1a0d06","b":"#d9a27a","c":"#b07a52","d":"#2a1a10","e":"#ffffff","f":"#3a2210","g":"#9a6a48","h":"#8a3a2a","i":"#d9b26a","j":"#6a2a1e","k":"#1e1a1c","l":"#3a3438","m":"#ecc196","n":"#2b1a10","o":"#c8946a","p":"#5b6068","q":"#5a4a3a","r":"#4a2a14"}],"ghat":[["........aaaaaaaaaaaaaa..........",".......abbbbbbbbbbbbbba.........","......abbbbbcbbbbbbbbbba........","......abbbbbbbbbbbbbbbba........","......adddddddddddddddda........",".aaaaaabbbbbbbbbbbbbbbbaaaaaa...","abbbbbbbbbbbbbbbbbbbbbbbbbbbba..",".aaaaaaaaaaaaaaaaaaaaaaaaaaaa..."],{"a":"#1a0d06","b":"#2a2226","c":"#4a4046","d":"#8a1c1c"}]};
const pxr=(rows,pal)=>{let r="";rows.forEach((row,y)=>{let x=0;while(x<row.length){const c=row[x];if(c==="."){x++;continue}let e=x;while(row[e+1]===c)e++;
  r+=`<rect x="${x}" y="${y}" width="${e-x+1.02}" height="1.02" fill="${pal[c]}"/>`;x=e+1}});return r};
function cowboy(i,name){const k=i?"g":"p",fr=f=>`<g class="f ${f}">${pxr(...CB[k+f])}</g>`;
  return`<div class="wcb c${i}" data-f="st"><svg viewBox="0 0 32 46" width="80" height="115" shape-rendering="crispEdges"${i?' class="flip"':""}>${fr("st")}${fr("wk")}${fr("sh")}${fr("cr")}</svg><span class="wtag">${E(name)}</span></div>`
    +(i?`<svg class="what flip" viewBox="0 0 32 8" width="80" height="20" shape-rendering="crispEdges">${pxr(...CB.ghat)}</svg>`:"")}
/* déroulé (ms) : marche 200–1600, face à face, tir 2700, chute, l'étoile tombe 3000–3300, le gagnant y va 3500–4500, la ramasse 4700, elle monte en insigne 4900–5500 */
function duel(sc,fast){const A=sc.querySelector(".wcb.c0"),B=sc.querySelector(".wcb.c1"),J=sc.querySelector(".wjet"),F=sc.querySelector(".wflash"),H=sc.querySelector(".what");
  if(!A||!B||!J)return;const W=sc.clientWidth,ax=W/2-150,bx=W/2+30,fl=(el,f)=>el.dataset.f=f,T=[],at=(ms,fn)=>T.push(setTimeout(()=>{if(sc.isConnected)fn()},ms));
  const Hh=sc.clientHeight,top=Hh-30-115;A.style.left=ax+"px";B.style.left=bx+"px";if(H){H.style.left=bx+"px";H.style.top=top+"px"}F.style.left=(ax+67)+"px";F.style.top=(top+22)+"px";
  const sx=bx+6,starAt=(x,y,o)=>({transform:`translate(${x}px,${y}px)`+(o||"")}),ease="cubic-bezier(.3,.7,.4,1)";
  if(fast){B.style.transform="rotate(90deg)";B.querySelector(".wtag").style.opacity=0;if(H)H.style.transform="translate(95px,92px) rotate(20deg)";return}
  const walk=(el,from,ms)=>{let n=0;const id=setInterval(()=>{if(!sc.isConnected)return clearInterval(id);fl(el,n++%2?"st":"wk")},180);setTimeout(()=>{clearInterval(id);fl(el,"st")},ms)};
  A.animate([{transform:"translateX(-170px)"},{transform:"none"}],{duration:1400,delay:200,fill:"backwards"});
  [B,H].forEach(el=>el&&el.animate([{transform:"translateX(170px)"},{transform:"none"}],{duration:1400,delay:200,fill:"backwards"}));
  at(200,()=>{walk(A,0,1400);walk(B,0,1400)});
  at(2550,()=>fl(A,"sh"));at(2700,()=>{F.animate([{opacity:0,transform:"scale(.3)"},{opacity:1,transform:"scale(1.2)",offset:.2},{opacity:0,transform:"scale(1)"}],{duration:260,fill:"both"})});
  at(2660,()=>fl(B,"sh"));
  at(2760,()=>{B.animate([{transform:"none"},{transform:"rotate(-8deg)",offset:.25},{transform:"rotate(90deg)"}],{duration:520,easing:"cubic-bezier(.5,0,.8,.6)",fill:"forwards"});B.querySelector(".wtag").animate([{opacity:1},{opacity:0}],{duration:300,fill:"forwards"});
    if(H)H.animate([{transform:"none"},{transform:"translate(30px,-46px) rotate(-160deg)",offset:.45},{transform:"translate(95px,92px) rotate(20deg)"}],{duration:900,easing:"ease-in",fill:"forwards"})});
  at(2900,()=>fl(B,"st"));
  /* l'étoile : jaillit de la poitrine du perdant, rebondit au sol devant lui */
  const gy=Hh-30-26,cy=gy-20;
  at(3000,()=>J.style.opacity=1);J.animate([starAt(sx+85,cy,"scale(.4) rotate(0deg)"),starAt(sx+20,cy-50,"scale(1) rotate(200deg)"),starAt(sx-8,gy,"scale(1) rotate(360deg)"),starAt(sx-14,gy-14,"scale(1) rotate(400deg)"),starAt(sx-18,gy,"scale(1) rotate(420deg)")],{duration:560,delay:3000,fill:"both",easing:"ease-in"});
  /* le gagnant marche jusqu'à elle, se baisse, la ramasse ; elle monte et devient l'insigne */
  const ex=sx-69-ax;
  at(3500,()=>{walk(A,0,1000);A.animate([{transform:"none"},{transform:`translateX(${ex}px)`}],{duration:1000,fill:"forwards"})});
  at(4520,()=>fl(A,"cr"));
  const hx=ax+ex+51,hy=top+86-13;
  at(4700,()=>{const tx=W/2-13,ty=71;J.getAnimations().forEach(a=>a.cancel());
    J.animate([starAt(sx-18,gy),starAt(hx,hy,"scale(1.1)"),starAt(hx,hy-20,"scale(1.3) rotate(30deg)"),starAt(tx,ty,"scale(3.6) rotate(720deg)")],{duration:850,delay:0,fill:"both",easing:ease,composite:"replace"}).finished.then(()=>{J.style.opacity=0}).catch(()=>{})});
  at(4920,()=>fl(A,"st"));at(5200,()=>A.querySelector(".wtag").animate([{opacity:1},{opacity:0}],{duration:300,fill:"forwards"}))}
function intro(){return new Promise(done=>{if(typeof overlay!=="function")return done();
  const l=left(),p2=n=>String(n).padStart(2,"0");
  const o=overlay(`<div class="in"><p class="kick w-u0">${preview()?"Aperçu · ":""}Nouvelle saison · janvier 2027</p>
    <div class="wscene" aria-hidden="true">${scene()}
      ${cowboy(0,"Le Pistolero")}${cowboy(1,"Le Gringo")}<i class="wflash"></i><span class="wjet">${starG()}</span>
      <b class="wbang">BANG !</b>
      <div class="wtw"><svg viewBox="0 0 10 7" width="44" height="31" shape-rendering="crispEdges">${px(TW,{t:"#B88A4A",T:"#7A5428"})}</svg></div>
      <div class="wbadge">${starG("wst")}<span class="wrib">Meilleur chasseur de primes du comté</span></div></div>
    <h1 class="w-u1">Saison<br>Wanted</h1>
    <p class="lead w-u2">Le comté cherche son <b>meilleur chasseur de primes</b>. Tout le monde part avec une prime de 5. Chaque victoire en ligne te fait encaisser la prime de tes adversaires.</p>
    <p class="cdl w-u2">Fin de la chasse dans</p>
    <div class="cd"><div class="w-p1"><b class="g">${l.d}</b><small>jour${l.d>1?"s":""}</small></div><div class="w-p2"><b>${p2(l.h)}</b><small>heures</small></div><div class="w-p3"><b>${p2(l.m)}</b><small>minutes</small></div></div>
    <div class="tip w-u3"><span>${hat(40)}</span><span>La plus grosse prime le 31 au soir est sacrée. Et le classement du mois continue : le leader porte le chapeau.</span></div>
    <div class="grow"></div>
    <button class="go w-u4" id="introGo">Partir en chasse</button>
    <button class="again w-u4" id="introAgain">Revoir l’animation</button></div>`);
  o.classList.add("west");
  try{localStorage.setItem(IK,SEASON())}catch(e){}
  /* la musique du duel (calée sur l'animation), puis la boucle western ; l'animation part quand la musique est prête (au plus 1,2 s d'attente) */
  const sc=o.querySelector(".wscene"),fast=matchMedia("(prefers-reduced-motion: reduce)").matches;let went=false,withMusic=false;
  const go=()=>{if(went||!o.isConnected)return;went=true;o.classList.add("go");duel(sc,fast);if(!withMusic)setTimeout(()=>{if(o.isConnected)bang()},2700)};
  music.start(o,()=>{withMusic=true;go()});setTimeout(go,1200);
  o.querySelector("#introGo").onclick=()=>{closeOverlay(o);done()};
  o.querySelector("#introAgain").onclick=()=>{o.remove();if(typeof unlockPage==="function")unlockPage();intro().then(done)};
  o.querySelector("#introGo").focus({preventScroll:true});
  ga("saison_presentation",{saison:"wanted",apercu:preview()?"oui":"non"})})}
const introSeen=()=>{try{return localStorage.getItem(IK)===SEASON()}catch(e){return true}};

/* ---------- sons ---------- */
/* musique de la présentation : musique/western/duel.mp3 puis la boucle du match (1 s → 31 s), coupée à la fermeture.
   Son des effets coupé (yams-son) ou musique coupée dans les réglages du jeu (yamsMusique) : pas de musique. */
const music={buf:{},src:[],
  get(n){if(this.buf[n])return Promise.resolve(this.buf[n]);const a=typeof audioCtx==="function"&&audioCtx();if(!a)return Promise.reject();
    return fetch("story/musique/western/"+n+".mp3").then(r=>{if(!r.ok)throw new Error("son "+r.status);return r.arrayBuffer()}).then(b=>new Promise((ok,ko)=>{const p=a.decodeAudioData(b,ok,ko);if(p&&p.catch)p.catch(()=>{})})).then(x=>this.buf[n]=x)},
  play(n,vol,loop,fade){const a=audioCtx();if(!a||!this.buf[n])return null;const s=a.createBufferSource(),g=a.createGain(),t=a.currentTime;s.buffer=this.buf[n];
    if(loop){s.loop=true;s.loopStart=1;s.loopEnd=31}g.gain.setValueAtTime(fade?.0001:vol,t);if(fade)g.gain.exponentialRampToValueAtTime(vol,t+fade);
    s.connect(g).connect(a.destination);s.start(t,loop?1:0);const h={s,g};this.src.push(h);return h},
  start(o,ready){let on=true;try{on=localStorage.getItem("yamsMusique")!=="0"}catch(e){}const a=on&&typeof audioCtx==="function"&&audioCtx();
    if(!a||a.state!=="running")return;
    this.get("duel").then(()=>{if(!o.isConnected)return;const d=this.play("duel",.9);if(!d)return;ready();
      this.get("match").catch(()=>{});d.s.onended=()=>{if(o.isConnected&&!o.classList.contains("hide"))this.play("match",.35,true,1.2)}}).catch(()=>{});
    const stop=()=>{const a=AC;this.src.forEach(({s,g})=>{try{const t=a.currentTime;g.gain.cancelScheduledValues(t);g.gain.setValueAtTime(g.gain.value,t);g.gain.linearRampToValueAtTime(0,t+.4);s.stop(t+.45)}catch(e){}});this.src=[]};
    new MutationObserver((m,obs)=>{if(!o.isConnected||o.classList.contains("hide")){obs.disconnect();stop()}}).observe(document.body,{childList:true,subtree:false});
    new MutationObserver((m,obs)=>{if(o.classList.contains("hide")){obs.disconnect();stop()}}).observe(o,{attributes:true,attributeFilter:["class"]})}};
function bang(){if(typeof tone!=="function")return;tone(110,0,.18,"square",.12);tone(70,.02,.25,"sawtooth",.08)}
function coin(){if(typeof tone!=="function")return;tone(1568,0,.08,"square",.05);tone(2093,.07,.22,"square",.05)}

/* ---------- passage des primes en fin de partie ----------
   pr = { place: { a: avant, n: après } } (envoyé par le serveur), win = place du gagnant, at(i) = élément de la tête du joueur i.
   Une étoile part de chaque perdant qui avait encore une prime, file vers le gagnant ; le compteur du bouton compte suit. */
function pass(pr,win,meI,at){return new Promise(done=>{
  if(!pr||win==null||!pr[win]){done();return}
  const from=Object.keys(pr).map(Number).filter(i=>i!==win&&pr[i].a>pr[i].n),to=at(win);
  if(!from.length||!to){done();return}
  const R=e=>{const r=e.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]},b=R(to),fx=[];
  const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pop=(xy,txt,cl,dl)=>{const p=document.createElement("div");p.className="tkpop "+cl;p.textContent=txt;p.style.left=Math.max(34,Math.min(innerWidth-34,xy[0]))+"px";p.style.top=(xy[1]+46)+"px";document.body.appendChild(p);fx.push(p);
    p.animate([{opacity:0,transform:"translate(-50%,-30%) scale(.6)"},{opacity:1,transform:"translate(-50%,-90%) scale(1.15)",offset:.25},{opacity:1,transform:"translate(-50%,-130%) scale(1)",offset:.75},{opacity:0,transform:"translate(-50%,-170%) scale(1)"}],{duration:1100,delay:dl,fill:"both",easing:"ease-out"})};
  const gain=pr[win].n-pr[win].a;let last=0;
  from.forEach((i,k)=>{const el=at(i);if(!el)return;const a=R(el),D=300+k*180,mx=(a[0]+b[0])/2,my=Math.max(a[1],b[1])+190;last=D;
    pop(a,"−1","m",D+150);if(!reduce)el.animate([{transform:"scale(1)"},{transform:"scale(.88)",offset:.4},{transform:"scale(1)"}],{duration:350,delay:D+180});
    const c=document.createElement("div");c.className="tkfly";c.innerHTML=starG();document.body.appendChild(c);fx.push(c);
    c.animate(reduce?[{left:a[0]+"px",top:a[1]+"px",opacity:1},{left:b[0]+"px",top:b[1]+"px",opacity:0}]:[{left:a[0]+"px",top:a[1]+"px",transform:"scale(.2) rotateY(0deg)",opacity:0,offset:0},{left:a[0]+"px",top:(a[1]+8)+"px",transform:"scale(1.1) rotateY(180deg)",opacity:1,offset:.18},{left:mx+"px",top:my+"px",transform:"scale(2.4) rotateY(540deg)",opacity:1,offset:.6},{left:b[0]+"px",top:b[1]+"px",transform:"scale(.9) rotateY(900deg)",opacity:1,offset:.95},{left:b[0]+"px",top:b[1]+"px",transform:"scale(.3) rotateY(900deg)",opacity:0,offset:1}],{duration:900,delay:D+250,fill:"both",easing:"cubic-bezier(.45,.05,.35,1)"});
    setTimeout(coin,D+1100)});
  pop(b,"+"+gain,"p",last+1080);
  if(!reduce)to.animate([{transform:"scale(1)",filter:"brightness(1)"},{transform:"scale(1.18)",filter:"brightness(1.6)",offset:.35},{transform:"scale(1)",filter:"brightness(1)"}],{duration:450,delay:last+1100});
  /* mon compteur : il descend au départ de mon étoile (perdant), ou monte à l'arrivée (gagnant) */
  const my=pr[meI];
  if(my&&my.a!==my.n){const mi=from.indexOf(meI),t=meI===win?last+1150:300+Math.max(0,mi)*180+250;
    setTimeout(()=>{mine=my.n;document.querySelectorAll("#sAcct .tkn,#btnAcct .tkn").forEach(k=>{const n=k.querySelector("b");if(n)n.textContent=my.n;
      k.classList.remove("up","down");void k.offsetWidth;k.classList.add(meI===win?"up":"down")});if(!document.querySelector("#sAcct .tkn"))paintTkn()},t)}
  setTimeout(()=>{fx.forEach(e=>e.remove());done()},last+1700)})}
function after(n){mine=n;paintTkn()}

/* ---------- aperçu : 5 taps sur le post-it de l'entrée ---------- */
function toggle(){let was=false;try{was=localStorage.getItem(AK)==="1";was?localStorage.removeItem(AK):localStorage.setItem(AK,"1");localStorage.removeItem(IK)}catch(e){return null}
  ga("wanted_apercu",{ouvert:was?"non":"oui"});return!was}

window.Wanted={on,live,preview,html,bind,bar,load,refresh,openRank,accRow,bindAcc,tkn,paintTkn,intro,introSeen,pass,after,toggle,hat,star,
  primeOf,word:()=>on()?"Bonus":"Prime"};
/* police western (titres de la saison seulement) */
if(on()&&!document.getElementById("ryeFont")){const l=document.createElement("link");l.id="ryeFont";l.rel="stylesheet";l.href="https://fonts.googleapis.com/css2?family=Rye&display=swap";document.head.appendChild(l)}
})();
