/* ================= Mode histoire =================
   Chapitre 1 : Nico, le patron du Parvis (bar de bikers), t'apprend à jouer.
   Combat en 13 tours contre un bot, avec les dés 3D de l'accueil (dice-box).
   Utilise les règles de la feuille (compute, counts, hasRun, UPPER, LOWER, ALL, DEFAULTS) avec les réglages par défaut. */
(()=>{
/* page chargée en partie (réseau coupé pendant le chargement) : le script principal d'index.html n'a pas tourné,
   rien de ce fichier ne peut marcher ; on s'arrête sans erreur (YAMS-CLUB-9). */
if(typeof DEFAULTS==="undefined")return;
const PKEY="yams_histoire";
const TKEY="yams_histoire_conseils";
const BOSSES=[{id:"nico",nom:"Nico",court:"Nico",titre:"Le patron",lieu:"Le Parvis · bar de bikers",sprite:"story/nico_sprite.png",head:"story/nico_head_sprite.png"},
  {id:"bruno",nom:"Père Bruno",court:"Bruno",titre:"Le prêtre",lieu:"L'église · le Yam's des dieux",sprite:"story/bruno_sprite.png",head:"story/bruno_head_sprite.png",stage:"story/eglise.webp"},
  /* saison de Noël (décembre) : boss commun à tout le club, chaque point marqué contre lui lui enlève des PV (noel.js) */
  {id:"noel",nom:"Faux Père Noël",court:"Faux Noël",titre:"L'imposteur",lieu:"La nuit de Noël · sous le sapin",sprite:"story/noel_sprite.png",head:"story/noel_head_sprite.png",stage:"story/noel_stage.png"}];
/* phase 2 de Noël (ses 250 000 PV tombés) : le même boss en colosse vert, qui récupère ses points quand il gagne */
const NOEL1={...BOSSES[2]},NOEL2={...BOSSES[2],nom:"Père Noël colosse",court:"Colosse",titre:"Le colosse",sprite:"story/noel_colosse.png",head:"story/noel_colosse_head.png"};
/* le boss du club est K.O. : en attendant la saison suivante, le combat de Noël oppose le joueur au vrai Père Noël,
   pour l'Association des lutins, travailleurs non rémunérés (aucun dégât, aucun soin, rien d'écrit en base) */
const NOEL3={...BOSSES[2],nom:"Père Noël",court:"Père Noël",titre:"Le patron des lutins",lieu:"La nuit de Noël · piquet de grève des lutins",sprite:"story/intro_vrai.png",head:"story/noel_vrai_head.png"};
const lutins=()=>!!(window.Noel&&Noel.won&&Noel.won());
const rage=()=>!lutins()&&!!(window.Noel&&Noel.phase&&Noel.phase()===2);
/* saison western (janvier) : combat à trois, le joueur contre le Pistolero et le Gringo (IA), chacun pour soi (CH 5).
   Les 6 combinaisons du bas sont des contrats : le premier qui en inscrit une avec des points la prend, les deux autres
   « prennent une balle » et cette case leur est barrée (0). Les cases 1 à 6 et la chance restent à chacun. Le plus de points gagne.
   Le Pistolero joue avec l'IA optimale du Père Noël, le Gringo comme Nico (sans ses erreurs). Rien n'est lu ni écrit en base.
   Sprites tirés du duel de présentation : outils/duel/png.py. */
const COW=[{id:"pistolero",nom:"Le Pistolero",court:"Pistolero",titre:"Le plus rapide du comté",lieu:"Le Far West · la grand-rue",sprite:"story/pistolero_sprite.png",head:"story/pistolero_head.png",stage:"story/western_stage.png"},
  {id:"gringo",nom:"Le Gringo",court:"Gringo",titre:"Le mauvais perdant",lieu:"Le Far West · la grand-rue",sprite:"story/gringo_sprite.png",head:"story/gringo_head.png",stage:"story/western_stage.png"}];
const CONTRATS=["brelan","carre","full","petite","grande","yams"];
/* chapitre en cours : 1 = Nico (tuto), 2 = Père Bruno (débloqué quand on a battu Nico) */
let CH=1;let NB={id:"net",nom:"",court:"",titre:"",lieu:"",sprite:"",head:""};const B=()=>CH===4?NB:CH===5?COW[G.bi||0]:BOSSES[CH-1]; /* CH 4 = jeu en ligne, CH 5 = les deux cowboys */
const C2KEY="yams_chapitre2";
/* chapitre 2 ouvert quand Nico est battu (ou déjà ouvert pendant la phase de test) */
const ch2On=()=>{try{if(view().battu)return true}catch(e){}try{return localStorage.getItem(C2KEY)==="1"}catch(e){return false}};
const prog=()=>{try{return JSON.parse(localStorage.getItem(PKEY)||"{}")||{}}catch(e){return{}}};
const saveProg=p=>{try{localStorage.setItem(PKEY,JSON.stringify(p))}catch(e){}};
const tipsOn=()=>{try{return localStorage.getItem(TKEY)!=="0"}catch(e){return true}};
const me=()=>{try{const n=typeof meName==="function"?meName():null;return n||"Toi"}catch(e){return"Toi"}};
const E=s=>typeof esc==="function"?esc(s):String(s);
const ga=(n,p)=>{try{if(window.gtag)gtag("event",n,p||{})}catch(e){}};
const ST={...DEFAULTS};
const pts=(k,v)=>{const save=S.settings;S.settings=ST;try{return compute(k,v).pts}finally{S.settings=save}};
const SHORT={un:"1",deux:"2",trois:"3",quatre:"4",cinq:"5",six:"6",brelan:"Brelan",carre:"Carré",full:"Full",chance:"Chance",petite:"P. suite",grande:"G. suite",yams:"Yam's"};
const SAY={un:"les 1",deux:"les 2",trois:"les 3",quatre:"les 4",cinq:"les 5",six:"les 6",brelan:"Brelan",carre:"Carré",full:"Full",chance:"Chance",petite:"Petite suite",grande:"Grande suite",yams:"Yam's"};
const ROWS=[["un","deux","trois","quatre","cinq","six"],["brelan","carre","full","chance"],["petite","grande","yams"]];
const GEAR=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>`;
const RICON=`<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 4h18v12H11l-5 4.5V16H3z"/></svg>`;
const XICON=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`;

/* ---------- progression liée au compte : histoire/{uid} dans Firestore ----------
   Fiche du compte : { nico:{battu,record,parties,victoires,dernieres:[{id,d,s,n}] (20 max)}, bruno:{même forme}, updatedAt }.
   Le record compte aussi les défaites. La progression déjà sur le téléphone (yams_histoire, d'avant les comptes)
   est donnée une seule fois, au premier compte qui se connecte ici (prog().owner = son uid), en gardant le meilleur (Nico seulement).
   Hors connexion : les combats finis attendent dans yams_histoire_q_<uid> (b:"bruno" pour le chapitre 2) et partent à la prochaine synchro. */
const CKEY=(u,bs)=>"yams_histoire_c_"+(bs==="bruno"?"bruno_":"")+u,QKEY=u=>"yams_histoire_q_"+u;
const bossOf=g=>g&&g.b==="bruno"?"bruno":"nico";
const rd=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k)||"null");return v==null?d:v}catch(e){return d}};
const wr=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const uid=()=>{try{return typeof meName==="function"&&meName()&&Acc.user?Acc.user.uid:null}catch(e){return null}};
const blank=()=>({battu:false,record:0,parties:0,victoires:0,dernieres:[]});
const clean=n=>{const b=blank();n=n&&typeof n==="object"?n:{};
  return{battu:!!n.battu,record:Math.max(0,Math.min(1200,n.record|0)),parties:Math.max(0,n.parties|0),victoires:Math.max(0,n.victoires|0),dernieres:Array.isArray(n.dernieres)?n.dernieres.slice(0,20):b.dernieres}};
/* ajoute les combats finis de ce boss (les plus récents en tête), sans doublon */
const addGames=(n,games,bs)=>{games.forEach(g=>{if(bossOf(g)!==(bs||"nico")||n.dernieres.some(x=>x.id===g.id))return;n.parties++;if(g.s>g.n){n.victoires++;n.battu=true}
  n.record=Math.max(n.record,g.s);n.dernieres.unshift({id:g.id,d:g.d,s:g.s,n:g.n})});n.dernieres=n.dernieres.slice(0,20);n.victoires=Math.min(n.victoires,n.parties);return n};
/* ce que l'accueil affiche : la fiche du compte connecté, sinon (Nico) la progression du téléphone si personne ne l'a encore prise */
const view=(bs="nico")=>{const u=uid();if(u){const n=addGames(clean(rd(CKEY(u,bs),null)),rd(QKEY(u),[]).slice().reverse(),bs);if(bs!=="nico")return n;
    const p=prog();if(!p.owner&&(p.nico==="win"||p.best)){n.battu=n.battu||p.nico==="win";n.record=Math.max(n.record,p.best|0)}return n}
  if(bs!=="nico")return blank();
  const p=prog();return p.owner?blank():{...blank(),battu:p.nico==="win",record:p.best|0}};
let syncing=null,synced=null;
async function sync(){const u=uid();if(!u||typeof DB==="undefined"||!DB)return;if(syncing)return syncing;
  syncing=(async()=>{const ref=DB.collection("histoire").doc(u),q=rd(QKEY(u),[]),p=prog(),claim=!p.owner&&(p.nico==="win"||p.best);
    const snap=await ref.get({source:"server"}),d=snap.exists?snap.data()||{}:{};
    /* bruno : si la fiche du serveur n'en a pas encore (ou l'a perdue), on repart de ce que le téléphone connaît */
    const n=clean(d.nico),m=clean(d.bruno||rd(CKEY(u,"bruno"),null)),before=JSON.stringify([d.nico?clean(d.nico):null,d.bruno?clean(d.bruno):null]);
    if(claim){n.battu=n.battu||p.nico==="win";n.record=Math.max(n.record,p.best|0)}
    addGames(n,q.slice().reverse(),"nico");addGames(m,q.slice().reverse(),"bruno");
    const out={nico:n,updatedAt:firebase.firestore.FieldValue.serverTimestamp()};if(m.parties||d.bruno)out.bruno=m;
    if(JSON.stringify([n,out.bruno||null])!==before||!snap.exists)await ref.set(out);
    wr(CKEY(u),n);wr(CKEY(u,"bruno"),m);
    const left=rd(QKEY(u),[]).filter(g=>!q.some(x=>x.id===g.id));wr(QKEY(u),left);
    if(claim){const p2=prog();p2.owner=u;saveProg(p2);ga("histoire_progression_rattachee")}
    synced=u;paintBox();pushRank(u,n,"nico");pushRank(u,m,"bruno");return true})().catch(()=>false).then(ok=>{syncing=null;
    if(ok&&uid()===u&&rd(QKEY(u),[]).length)sync()}); /* un combat fini pendant l'envoi part juste après */
  return syncing}
/* combat fini : rangé dans la file du compte, puis envoyé */
function record(a,b,bs){const u=uid();if(!u)return;
  const q=rd(QKEY(u),[]),g={id:"h"+Date.now().toString(36)+Math.random().toString(36).slice(2,6),d:new Date().toISOString(),s:a|0,n:b|0};if(bs==="bruno")g.b="bruno";
  q.push(g);wr(QKEY(u),q.slice(-50));sync()}
/* ---------- classements publics : classement_nico/{uid} et classement_bruno/{uid} = {pseudo,record,battu,at,updatedAt} ----------
   Écrits après chaque synchro de la fiche (record, défaites comprises). « at » = moment du record : à égalité,
   le premier arrivé passe devant. Lus par tous (100 meilleurs), rechargés au plus une fois par minute. */
const RKEY=(u,bs)=>"yams_histoire_r_"+(bs==="bruno"?"bruno_":"")+u;
const RNOM={nico:{le:"Nico",court:"Nico"},bruno:{le:"le Père Bruno",court:"Bruno"}};
const RANK={nico:null,bruno:null},rankAt={nico:0,bruno:0},rankBusy={nico:false,bruno:false};
async function pushRank(u,n,bs){try{if(!n.record||typeof meName!=="function")return;const ps=meName();if(!ps)return;
  const last=rd(RKEY(u,bs),null);if(last&&last.pseudo===ps&&last.record>=n.record&&(last.battu||!n.battu))return;
  const ref=DB.collection("classement_"+bs).doc(u),now=firebase.firestore.FieldValue.serverTimestamp();
  const s=await ref.get({source:"server"}),cur=s.exists?s.data()||{}:null,old=cur?cur.record|0:-1,rec=Math.max(n.record,old);
  await ref.set({pseudo:ps,record:rec,battu:!!n.battu||!!(cur&&cur.battu),at:cur&&rec===old&&cur.at?cur.at:now,updatedAt:now});
  wr(RKEY(u,bs),{pseudo:ps,record:rec,battu:!!n.battu||!!(cur&&cur.battu)});loadRank(true,bs)}catch(e){}}
function loadRank(force,bs="nico"){if(typeof DB==="undefined"||!DB||rankBusy[bs])return;if(!force&&Date.now()-rankAt[bs]<60000)return;
  rankBusy[bs]=true;rankAt[bs]=Date.now();
  DB.collection("classement_"+bs).orderBy("record","desc").limit(100).get().then(q=>{
    RANK[bs]=q.docs.map(d=>{const x=d.data()||{};return{u:d.id,p:String(x.pseudo||"").slice(0,30),r:Math.max(0,Math.min(1200,x.record|0)),b:!!x.battu,t:x.at&&x.at.toMillis?x.at.toMillis():Date.now()}})
      .filter(x=>x.p&&x.r>0).sort((a,b)=>b.r-a.r||a.t-b.t);
    if(typeof window.avNeed==="function")window.avNeed(RANK[bs].map(x=>x.p),()=>{paintBox();if(rankOpen(bs))openRank(bs)});
    paintBox();if(rankOpen(bs))openRank(bs)}).catch(()=>{}).then(()=>{rankBusy[bs]=false})}
const rankOpen=bs=>{const s=document.getElementById("sheet");return!!(s&&!s.inert&&document.getElementById(bs+"Rank"))};
const place=i=>(i+1)+(i?"e":"er");
const rankRow=(x,i,u,bs)=>`<li${x.u===u?' class="me"':""}><b>${i+1}</b>${typeof window.avHead==="function"?window.avHead(x.p):""}<span>${E(x.p)}${x.b?`<i class="sb-ok" title="A battu ${RNOM[bs].court}">✓</i>`:""}</span><em>${x.r}</em></li>`;
/* top 3 dans le bloc du chapitre, + ta place si tu es plus loin */
const rankBox=(bs="nico")=>{loadRank(false,bs);const R=RANK[bs];if(!R||!R.length)return"";const u=uid(),i=u?R.findIndex(x=>x.u===u):-1;
  return`<div class="sb-rank" id="${bs==="nico"?"storyRank":"storyRank2"}" role="button" tabindex="0" aria-label="Voir tout le classement contre ${RNOM[bs].le}"><span class="sb-rt">Classement</span>
  <ol>${R.slice(0,3).map((x,k)=>rankRow(x,k,u,bs)).join("")}${i>3?'<li class="gap">…</li>':""}${i>2?rankRow(R[i],i,u,bs):""}</ol>
  <span class="sb-more">Voir tout →</span></div>`};
function openRank(bs="nico"){if(typeof openSheet!=="function")return;const R=RANK[bs],u=uid(),i=u&&R?R.findIndex(x=>x.u===u):-1;
  const body=!R?`<p class="hint">Chargement…</p>`:!R.length?`<p class="hint">Personne n'a encore affronté ${RNOM[bs].le}. À toi l'honneur !</p>`
    :`<ol class="rank">${R.map((x,k)=>rankRow(x,k,u,bs)).join("")}</ol>${i<0&&u&&view(bs).record?`<p class="hint">Tu n'es pas encore dans les ${R.length} premiers.</p>`:""}`;
  openSheet(`${typeof CLOSE==="string"?CLOSE:""}<h3 id="sheetTitle">Classement contre ${RNOM[bs].le}</h3><div class="sub" id="${bs}Rank">Meilleur score de chaque joueur, défaites comprises. ✓ = a battu ${RNOM[bs].court}. À égalité, le premier arrivé passe devant.</div>${body}`,null,true);
  ga("histoire_classement_ouvert",{boss:bs})}
/* fin de combat : ta place et le prochain joueur à dépasser (d'après ton record, la nouvelle partie comprise) */
const rankLine=(bs="nico")=>{const u=uid(),R=RANK[bs];if(!u||!R)return"";const best=view(bs).record;if(!best)return"";
  const others=R.filter(x=>x.u!==u),mine=R.find(x=>x.u===u),t=mine&&mine.r===best?mine.t:Date.now();
  const ahead=others.filter(x=>x.r>best||(x.r===best&&x.t<t)),k=ahead.length;
  if(!k)return`<p class="srank1">Classement : <b>1er</b>. Personne ne fait mieux contre ${RNOM[bs].le}… pour l'instant.</p>`;
  const nx=ahead[k-1],gap=nx.r-best+1;
  return`<p class="srank1">Classement : <b>${place(k)}</b>. Encore <b>${gap} point${gap>1?"s":""}</b> pour passer devant <b>${E(nx.p)}</b>.</p>`};
function paintBox(){const el=document.getElementById("storyBox");if(!el||!window.storyHTML)return;el.outerHTML=storyHTML();if(window.bindStory)bindStory()}
window.addEventListener("online",()=>{if(uid())sync()});

/* ---------- bloc sur l'accueil ---------- */
window.storyHTML=()=>{const v=view(),won=v.battu,b=BOSSES[0],c2=BOSSES[1],w2=view("bruno");
  return`<div class="storywrap" id="storyBox"><div class="storybox" id="storyCh1"><img class="sb-sprite" src="${b.sprite}" alt="" aria-hidden="true">
  <small>Mode histoire · Chapitre 1</small><h2>${b.nom}</h2>
  <p>${won?`Nico est battu. Il t'envoie te confesser chez le <b>Père Bruno</b>, chapitre 2.`:`Le patron du <b>Parvis</b> t'apprend à jouer. Bats-le pour gagner ta place au club et débloquer le chapitre 2.`}</p>
  <button id="storyGo" type="button">${won?"Revanche":"Jouer l'histoire"}</button>${won?`<span class="sb-done">✓ Battu${v.record?" · record "+v.record:""}</span>`:v.record?`<span class="sb-done">Record ${v.record}</span>`:""}${rankBox()}</div>
  ${ch2On()?`<div class="storybox ch2"><img class="sb-sprite" src="${c2.sprite}" alt="" aria-hidden="true">
  <small>Mode histoire · Chapitre 2</small><h2>${c2.nom}</h2>
  <p>À l'église, le Père Bruno a trouvé par le Saint-Esprit <b>le Yam's des dieux</b> : on y joue avec des pouvoirs.</p>
  <button id="storyGo2" type="button">${w2.battu?"Revanche":"Jouer le chapitre 2"}</button>${w2.battu?`<span class="sb-done">✓ Battu${w2.record?" · record "+w2.record:""}</span>`:w2.record?`<span class="sb-done">Record ${w2.record}</span>`:""}${rankBox("bruno")}</div>`:""}${westHTML()}${netHTML()}</div>`};
/* saison western (janvier, ou aperçu des 5 taps) : le combat à trois contre les deux cowboys, sous le Père Bruno */
const westHTML=()=>window.Wanted&&Wanted.on()?`<div class="storybox west3b"><img class="sb-sprite" src="${COW[1].sprite}" alt="" aria-hidden="true"><img class="sb-sprite b2" src="${COW[0].sprite}" alt="" aria-hidden="true">
  <small>Saison western</small><h2>Les deux cowboys</h2>
  <p>Chacun pour soi : le premier qui réussit une combinaison la prend, les autres prennent une <b>balle</b>.</p>
  <button id="storyGo5" type="button">Les défier</button></div>`:"";
/* l'histoire se joue avec un compte : sans connexion, même parcours que « Me connecter », puis le combat s'ouvre */
const needLogin=()=>{try{return ACC_ON&&typeof meName==="function"&&!meName()}catch(e){return false}};
const go=ch=>{
  if(needLogin()&&typeof accTap==="function"){ga("histoire_connexion_demandee");if(window.loginThen)loginThen(()=>{if(!needLogin()){ga("histoire_connexion_ok");open(ch)}});accTap();return}
  open(ch)};
window.storyGo=ch=>go(ch);
window.bindStory=()=>{if(window.netBind)netBind();const b=document.getElementById("storyGo");if(b)b.onclick=e=>{e.stopPropagation();go(1)};
  const b2=document.getElementById("storyGo2");if(b2)b2.onclick=()=>go(2);
  const b5=document.getElementById("storyGo5");if(b5)b5.onclick=()=>{ga("western_combat_ouvert",{depuis:"arcade"});go(5)};
  [["storyRank","nico"],["storyRank2","bruno"]].forEach(([id,bs])=>{const rk=document.getElementById(id);if(!rk)return;
    rk.onclick=e=>{e.stopPropagation();openRank(bs);loadRank(true,bs)};
    rk.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();rk.click()}}});
};
/* connexion / déconnexion pendant le combat : pastille à jour, et retour à l'accueil si on n'est plus connecté */
window.storyAcct=()=>{try{netAcct()}catch(e){}const u=uid();if(u&&synced!==u)sync();else if(!u&&synced){synced=null;paintBox()}
  if(!root||root.hidden)return;if(needLogin())return close();names()};

/* ---------- écran de combat ---------- */
let root=null,box=null,boxP=null;
const G={phase:"off",turn:1,throws:0,me:{},bot:{},locked:new Set(),broken:new Set(),pending:null,busy:false,lastTap:0,tapT:0,vals:[],tut:0};
/* version ordinateur : mêmes seuils que story.css ; à la souris, les consignes parlent de clic (window.mouseWords, index.html) */
const DESK=window.matchMedia("(min-width:1024px) and (min-height:600px)"),MOUSE=window.matchMedia("(hover:hover) and (pointer:fine)");
const mw=t=>typeof window.mouseWords==="function"?window.mouseWords(t):t;
const $=s=>root.querySelector(s);

function build(){
  root=document.createElement("div");root.className="story";root.id="story";root.hidden=true;root.setAttribute("role","dialog");root.setAttribute("aria-label","Mode histoire");
  const b=BOSSES[0];
  root.innerHTML=`<div class="scr">
  <header class="stop"><h1 class="brand"><img src="${typeof LOGO==="string"?LOGO:"logo-yams-club.webp"}" alt="Yam’s Club" width="1086" height="362"></h1>
    <button class="sib acct on" id="sAcct" type="button"><span class="sui" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg></span><span class="an"></span></button>
    <button class="sib" id="sGear" type="button" aria-label="Réglages" title="Réglages">${GEAR}</button>
    <button class="sib" id="sQuit" type="button" aria-label="Quitter le combat" title="Quitter">${XICON}</button></header>
  <section class="shud" aria-label="Score">
    <div class="spf" id="sPfMe"><div class="ini"></div></div>
    <div class="sside"><div class="shp"><i id="sBarMe"></i><b id="sScMe">0</b></div><div class="snm sark" id="sNmMe"></div><div class="sreact" id="sReact" hidden><i></i></div></div>
    <div class="stimer"><small>Tour</small><b class="sark" id="sTour">1</b></div>
    <div class="sside r"><div class="shp"><i id="sBarB"></i><b id="sScB">0</b></div><div class="snm sark" id="sNmB">${b.nom}</div></div>
    <div class="spf" id="sPfB"><img src="${b.head}" alt="${b.nom}"></div>
  </section>
  <section class="shud m" id="sChips" hidden aria-label="Joueurs"></section>
  <section class="szone" id="sZone" aria-label="Piste de dés">
    <em class="nbonus" id="sNetB" hidden>+20 s</em>
    <div class="noff" id="sNetOff" hidden role="status"><i></i>Reconnexion…</div>
    <div class="sfelt"></div><img class="swm" src="logo-yams-club.webp" alt="" aria-hidden="true"><div class="spiste"></div>
    <div class="sdice" id="sdice"></div>
    <div class="ssay off" id="sSay"><p></p></div><div class="ssay rsay off" id="sRSay"><p></p></div>
    <div class="sscore sark" id="sScore"></div>
    <div class="shint" id="sHint"></div>
    <div class="shudl" id="sHud" role="img" hidden></div>
    <div class="sfx" id="sFx" aria-hidden="true"></div><div class="sfz" id="sFz" aria-hidden="true"></div>
    <div class="spow l" id="sPowMe" hidden></div><div class="spow r" id="sPowB" hidden></div>
    <button class="pk rkey" id="sRKey" type="button" hidden aria-label="Réagir">${RICON}</button>
  </section>
  <div class="sinfo" id="sInfo"></div>
  <section class="sgrid" id="sGrid"></section>
  <div class="srpanel" id="sRPanel" hidden></div>
  <div class="svs off" id="sVs"></div>
  <div class="nabs" id="sBackNet" hidden><div><p>Le robot joue pour toi</p><button class="sbtn gold" type="button">Reprendre la partie</button></div></div>
  <div class="sko" id="sKo"></div>
  <div class="smodal" id="sModal" hidden><div class="box" id="sBox"></div></div>
  </div>`;
  document.body.appendChild(root);
  $("#sQuit").onclick=askQuit;$("#sAcct").onclick=()=>{if(typeof accTap==="function")accTap()};$("#sGear").onclick=gear;
  $("#sZone").addEventListener("click",tap);$("#sBackNet button").addEventListener("click",e=>{e.stopPropagation();ga("enligne_retour");NET.wantBack=true;rsend({t:"back"});backBar()});
  $("#sPowMe").addEventListener("click",e=>{e.stopPropagation();const k=e.target.closest("[data-p]");if(k)power(k.dataset.p)});
  $("#sPowB").addEventListener("click",e=>e.stopPropagation());$("#sRKey").addEventListener("click",e=>{e.stopPropagation();reactOpen()});
  /* volet Réagir (téléphone) : un toucher hors des boutons, du champ et de la conversation le referme, sans rien jouer sur le tapis */
  $("#sModal").addEventListener("click",e=>{if($("#sModal").classList.contains("rx")&&!e.target.closest("button,input,label,form,.rlog"))reactShut()});
  if(window.visualViewport)visualViewport.addEventListener("resize",kbLift);["pointerdown","touchend","click"].forEach(ev=>root.addEventListener(ev,()=>{revive();audio();if(musicOn())ctx()},{passive:true}));
  $("#sGrid").addEventListener("click",e=>{const c=e.target.closest(".sc");if(c&&G.phase==="me"&&PEEK==null)choose(c.dataset.k)});
  /* appui long sur une tête : voir la grille de ce joueur tant qu'on reste appuyé (relâcher n'importe où la referme) */
  root.addEventListener("pointerdown",peekOn);["pointerup","pointercancel","blur"].forEach(ev=>window.addEventListener(ev,peekOff));
  root.addEventListener("contextmenu",e=>{if(cardPf(e.target))e.preventDefault()});
  $("#sVs").addEventListener("click",()=>{if(G.phase==="vs"&&mus.want==="entree")mus.play("match",.6);skipVs()});
  document.addEventListener("keydown",keys);
}

function open(ch){
  if(!root)build();
  if(NET.open)netClose();root.classList.remove("net","multi");$("#sVs").className="svs off";$("#sdice").style.visibility="";
  if(ch)CH=ch;if(CH===3)Object.assign(BOSSES[2],lutins()?NOEL3:rage()?NOEL2:NOEL1);G.bi=0;const b=B();
  root.classList.toggle("multi",CH===5);root.classList.toggle("west3",CH===5);$("#sChips").hidden=CH!==5;
  if(b.stage)root.style.setProperty("--stage",`url("${new URL(b.stage,location.href).href}")`);else root.style.removeProperty("--stage");
  $("#sNmB").textContent=b.court;$("#sPfB").innerHTML=`<img src="${b.head}" alt="${b.nom}">`; /* tête du boss reposée à chaque combat : une partie en ligne à 2 l'avait remplacée par l'avatar de l'adversaire */
  $("#sPowMe").hidden=$("#sPowB").hidden=CH!==2;fxOff();
  names();
  root.hidden=false;document.documentElement.classList.add("story-on");
  G.gen=(G.gen||0)+1;Object.assign(G,{phase:"vs",turn:1,throws:0,me:{},bot:{},busy:false,vals:[],tut:0,warned:false,warnK:null,pending:null,botLast:null,t0:Date.now(),rollMs:[],nBroken:0,
    pw:{me:{gel:0,rel:0,qua:0,dbl:0},bot:{gel:0,rel:0,qua:0,dbl:0}},frozen:new Set(),extra:false,dbl:false,arm:null,react:false,hold:false,atk:false,
    bots:[{},{}],bi:0,shot:[new Set(),new Set(),new Set()],own:{},first:0,nia:null});if(CH===5){G.bot=G.bots[0];G.first=Math.floor(Math.random()*3)}G.locked.clear();G.broken.clear();paintPow();
  paintHud();grid();say("");hint("");hud();
  mus.pos=0;mus.load();mus.play("entree");
  /* tapis vide à chaque combat : on attend un éventuel lancer encore en cours (combat quitté en plein lancer), puis on vide */
  inflight=inflight.then(()=>{if(box)try{box.clear()}catch(e){}});
  if(CH===5)draw5();else vs();const gen=G.gen;Promise.resolve(initDice()).then(bx=>{if(bx&&G.gen===gen&&G.phase!=="off")skinOn(b.id)});ga("histoire_debut",{boss:b.id});busy();
}
/* avatar « habitué » du joueur s'il en a choisi un, sinon son initiale */
const myAv=s=>typeof window.myAvatarSVG==="function"?window.myAvatarSVG(s):"";
function names(){const n=me(),av=myAv(34);$("#sAcct .an").textContent=n;$("#sAcct").setAttribute("aria-label","Mon compte : "+n);if(window.Wanted)setTimeout(()=>Wanted.paintTkn(),0);
  $("#sAcct > span:first-child").outerHTML=av?`<span class="sav">${myAv(26)}</span>`:`<span class="sui" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg></span>`;
  $("#sPfMe").innerHTML=av?`<div class="av">${av}</div>`:`<div class="ini">${E((n[0]||"?").toUpperCase())}</div>`;$("#sNmMe").textContent=n}
function close(){document.querySelectorAll(".sov.arc.onl").forEach(x=>x.remove()); /* tirage en ligne encore affiché */
  if(NET.open)netClose();
  G.phase="off";clearTimeout(peekT);PEEK=null;fxOff();unfreeze();skinOff();if(G.reactGo)G.reactGo();mus.stop(.4);root.hidden=true;
  if(shared){const f=inflight;shareQ=shareQ.then(()=>f).then(()=>window.yamsDice.give());shared=false;box=null;boxP=null} /* rend le tapis à l'accueil une fois le lancer en cours fini */
document.documentElement.classList.remove("story-on");$("#sModal").hidden=true;
  if(typeof render==="function")render(); /* rafraîchit le bloc histoire de l'accueil */
  busy();
}

/* ---------- écran VS (calé sur le riff d'entrée de 5,2 s : VS à 3,35 s, fin à 4,9 s), puis « Ready ? Fight ! », puis « À toi ! » ---------- */
let vsT=0;
function vs(){const b=B(),n=me(),v=$("#sVs");if(CH===5)return vs5();
  v.innerHTML=`<div class="f"><div class="big">${myAv(150)?`<div class="av">${myAv(150)}</div>`:`<div class="ini">${E((n[0]||"?").toUpperCase())}</div>`}</div><b class="sark">${E(n)}</b><small>Le bleu</small></div>
  <b class="sark">VS</b>
  <div class="f"><small>${b.lieu}</small><img class="sprite" src="${b.sprite}" alt="${b.nom}"><b class="sark">${b.nom}</b><small>${b.titre}</small></div>`;
  v.classList.remove("off");clearTimeout(vsT);vsT=setTimeout(skipVs,4900)}
function skipVs(){if(G.phase!=="vs")return;clearTimeout(vsT);$("#sVs").classList.add("off");G.phase="ready";
  voice("rf"); /* un seul fichier : « Ready ? » à 0,1 s, « Fight ! » à 1,8 s */
  vsT=setTimeout(()=>{if(G.phase!=="ready")return;ko("Round 1","Ready ?");
  vsT=setTimeout(()=>{if(G.phase!=="ready")return;ko(CH===4?NP().length+" joueurs":CH===5?"Chacun pour soi":B().court+" vs "+me(),"Fight !");sfx.bell1();
    vsT=setTimeout(()=>{if(G.phase==="ready")CH===4?netGo():CH===5?play5(G.first):startMyTurn()},1000)},1700)},100)}
/* le texte est retiré dès la fin de son animation : sinon Safari (iPhone) le rejoue quand l'écran tremble */
let koT=0;function ko(small,big){const k=$("#sKo");if(big==="À toi !")voice("yt"); /* « your turn » : en ligne et en mode histoire, coupé avec les autres sons */
clearTimeout(koT);k.innerHTML=`<div><small>${small}</small><b class="sark">${big}</b></div>`;k.classList.remove("go");void k.offsetWidth;k.classList.add("go");
  koT=setTimeout(()=>{k.classList.remove("go");k.innerHTML=""},1700)}

/* ---------- textes ---------- */
let sayT=0;
function say(html,ms,force){const s=$("#sSay");clearTimeout(sayT);if(!html||(!tipsOn()&&!ms&&!force)||(CH===4&&!force)){s.classList.add("off");return}
  s.querySelector("p").innerHTML=mw(html);s.classList.remove("off");if(ms)sayT=setTimeout(()=>s.classList.add("off"),ms)}
function hint(t){$("#sHint").textContent=mw(t)||""}
/* lancers du tour : un point par lancer (4 avec le pouvoir « 4e lancer »), plein quand il est fait ; le détail est lu par les lecteurs d'écran */
function hud(){paintPow();const h=$("#sHud");if(G.phase!=="me"&&G.phase!=="bot"||!G.throws&&G.phase!=="me"){h.hidden=true;return}h.hidden=false;
  const n=CH===4&&NET.s&&NET.s.ms?1:G.extra?4:3;h.innerHTML=Array.from({length:n},(_,i)=>`<i class="${i<G.throws?"":"off"}"></i>`).join("");
  h.setAttribute("aria-label",G.pending?"Dé cassé : relance":`${G.phase==="bot"?B().court+" : ":""}lancer ${G.throws} sur ${n}`);h.classList.toggle("ko",!!G.pending||G.broken.size>0)}
let popT=0;function pop(t){const s=$("#sScore");clearTimeout(popT);s.textContent=t;s.classList.remove("on");void s.offsetWidth;s.classList.add("on");popT=setTimeout(()=>{s.classList.remove("on");s.textContent=""},1700)}

/* ---------- scores ---------- */
const primeOf=sc=>UPPER.reduce((a,u)=>a+(sc[u[0]]||0),0)>=+ST.seuil?+ST.prime:0;
const total=sc=>{const h=UPPER.reduce((a,u)=>a+(sc[u[0]]||0),0);return h+(h>=+ST.seuil?+ST.prime:0)+LOWER.reduce((a,l)=>a+(sc[l[0]]||0),0)};
/* jauge d'un score : largeur en % de 260 points ; --n = nombre de chiffres, pour que le jaune les couvre toujours tous */
const gaugeCss=v=>`width:${Math.min(100,v/2.6)}%;--n:${String(v).length}`;
function paintHud(){const a=total(G.me),b=total(G.bot);
  $("#sScMe").textContent=a;$("#sScB").textContent=b;$("#sBarMe").style.cssText=gaugeCss(a);$("#sBarB").style.cssText=gaugeCss(b);
  const msOn=CH===4&&NET.s&&NET.s.ms;$("#sTour").textContent=msOn?"":Math.min(13,G.turn);$("#sTour").previousElementSibling.textContent=msOn?"Mort subite":"Tour";root.classList.toggle("ms",!!msOn);
  $("#sPfMe").classList.toggle("on",G.phase==="me");$("#sPfB").classList.toggle("on",G.phase==="bot");if(CH===5)chips5()}
function best(sc,v){let k=null,p=0;ALL.forEach(c=>{if(sc[c]!=null)return;const x=pts(c,v);if(x>p){p=x;k=c}});return k?{k,p}:null}
const upper=sc=>UPPER.reduce((a,u)=>a+(sc[u[0]]||0),0);
/* appui long sur la tête d'un joueur : sa grille remplace la grille affichée tant qu'on reste appuyé (lecture seule, rien n'est lu en base).
   PEEK = "me" (ma tête), "b" (le boss ou l'adversaire à 2) ou le numéro du joueur dans la partie en ligne (têtes à 3 ou 4). */
let PEEK=null,peekT=0;
function peekOf(){if(PEEK==null)return null;const s=NET.s,net=CH===4&&s&&s.p;
  if(CH===5&&typeof PEEK==="number")return PEEK?{sc:G.bots[PEEK-1],lbl:"Grille de "+COW[PEEK-1].court,bot:true,i:PEEK}:{sc:G.me,lbl:"Ta grille",bot:false,i:0};
  if(PEEK==="me"||net&&PEEK===NET.me)return{sc:G.me,lbl:"Ta grille",bot:false};
  if(PEEK==="b")return{sc:G.bot,lbl:"Grille de "+(CH===4&&opp()?opp().ps:B().court),bot:true};
  const p=net&&s.p[PEEK];return p?{sc:p.sc||{},lbl:"Grille de "+p.ps,bot:true}:null}
/* la tête montre-t-elle déjà la grille affichée ? (ma grille hors du tour adverse, ou la grille de celui qui joue) */
function peekSame(k){const s=NET.s,bot=G.phase==="bot";if(CH===5)return k===0?!bot:bot&&G.bi===k-1;
  if(k==="me"||CH===4&&s&&k===NET.me)return!bot;if(k==="b")return bot;return bot&&s&&s.cur===k}
/* toute la carte se presse, pas seulement la tête : tête + jauge + pseudo (le rectangle du cadre or) */
function cardPf(t){if(!t||!t.closest||!root.contains(t))return null;const su=t.closest(".su");if(su)return su.querySelector(".spf");
  const sd=t.closest(".shud:not(.m)>.sside");if(sd)return $(sd.classList.contains("r")?"#sPfB":"#sPfMe");return t.closest(".spf")}
function peekOn(e){const pf=cardPf(e.target);if(!pf||e.button>0)return;
  const k=pf.id==="sPfMe"?"me":pf.id==="sPfB"?"b":pf.dataset.i!=null?+pf.dataset.i:null;if(k==null||G.phase==="off")return;
  clearTimeout(peekT);peekT=setTimeout(()=>{if(peekSame(k))return;PEEK=k;grid();try{navigator.vibrate&&navigator.vibrate(12)}catch(_){}},380)}
function peekOff(){clearTimeout(peekT);if(PEEK==null)return;PEEK=null;grid()}
/* la tête appuyée et toute sa carte (tête, jauge, pseudo) : cadre or posé par-dessus, le reste de la barre grisé */
function peekPf(){return PEEK==null?null:typeof PEEK==="number"?root.querySelector(`#sChips .spf[data-i="${PEEK}"]`):$(PEEK==="me"?"#sPfMe":"#sPfB")}
function peekCard(){root.querySelectorAll(".pkon").forEach(x=>x.classList.remove("pkon"));let c=root.querySelector(".pkcard");const pf=peekPf();root.classList.toggle("pking",!!pf);
  if(!pf){if(c)c.remove();return}
  const els=pf.closest(".su")?[pf.closest(".su")]:[pf,pf.id==="sPfB"?root.querySelector(".shud:not(.m)>.sside.r"):root.querySelector(".shud:not(.m)>.sside:not(.r)")];
  els.forEach(x=>x&&x.classList.add("pkon"));pf.classList.add("pkon");
  if(!c){c=document.createElement("div");c.className="pkcard";c.setAttribute("aria-hidden","true");root.appendChild(c)}
  const R=root.getBoundingClientRect(),rs=els.filter(Boolean).map(x=>x.getBoundingClientRect()),d=6,
    l=Math.min(...rs.map(r=>r.left))-d,t=Math.min(...rs.map(r=>r.top))-d,r=Math.max(...rs.map(r=>r.right))+d,b=Math.max(...rs.map(r=>r.bottom))+d;
  Object.assign(c.style,{left:(l-R.left)+"px",top:(t-R.top)+"px",width:(r-l)+"px",height:(b-t)+"px"})}
const peekHead=()=>{const pf=peekPf(),h=pf&&pf.querySelector("img,svg,.av,.ini,.nav");return h?`<i class="pkh" aria-hidden="true">${h.outerHTML}</i>`:""};
function grid(){const pk=peekOf(),isBot=pk?pk.bot:G.phase==="bot",sc=pk?pk.sc:isBot?G.bot:G.me,who=pk&&pk.i!=null?pk.i:isBot?G.bi+1:0,v=G.vals,can=!pk&&!isBot&&G.phase==="me"&&G.throws>0&&!G.pending&&v.length===5,hot=can?best(G.me,v):null;
  const h=upper(sc),left=Math.max(0,+ST.seuil-h),upDone=UPPER.every(u=>sc[u[0]]!=null);
  $("#sGrid").classList.toggle("peek",!!pk);$("#sInfo").classList.toggle("peek",!!pk);peekCard();
  /* appui long : bandeau sur une ligne (tête, « Grille de X » coupé par « … » si trop long, prime en court) */
  if(pk)$("#sInfo").innerHTML=`<span>${peekHead()}<em>${E(pk.lbl)}</em></span><span>${h>=+ST.seuil?`${window.Wanted?Wanted.word():"Prime"} +${ST.prime} ✓`:upDone?`${window.Wanted?Wanted.word():"Prime"} ratée`:`1 à 6 : <b>${h}</b>/${ST.seuil}`}</span>`;
  else $("#sInfo").innerHTML=`<span class="${isBot?"bot":""}">${pk?pk.lbl:isBot?"Grille de "+B().court:"Ta grille"}</span><span>${h>=+ST.seuil?`<b>${window.Wanted?Wanted.word():"Prime"} +${ST.prime} ✓</b>`:upDone?`${window.Wanted?Wanted.word():"Prime"} ratée (${h}/${ST.seuil})`:`1 à 6 : <b>${h}</b>/${ST.seuil} · encore <b>${left}</b> pour +${ST.prime}`}</span>`;
  $("#sGrid").classList.toggle("bot",isBot);
  $("#sGrid").innerHTML=ROWS.map(r=>`<div class="srow" style="grid-template-columns:repeat(${r.length},minmax(0,1fr))">${r.map(k=>{
    const done=sc[k]!=null,val=done?sc[k]:can?pts(k,v):"·";
    const cl=pk?(done?"done":"wait"):isBot&&G.botLast===k?"hot":done?"done":hot&&hot.k===k?"hot":!can?"wait":val===0?"z":"";
    const sh=CH===5&&G.shot[who]&&G.shot[who].has(k)?G.own[k]:null,ct=CH===5&&!done&&CONTRATS.includes(k); /* combat à trois : case barrée par une balle, contrat encore à prendre */
    if(sh!=null)return`<button type="button" class="sc done shot" data-k="${k}" aria-label="${SAY[k]} : pris par ${sh?COW[sh-1].court:"toi"}"><span>${SHORT[k]}</span><b>${sh?`<img src="${COW[sh-1].head}" alt="">`:"✕"}</b></button>`;
    return`<button type="button" class="sc ${cl}${ct?" ct":""}" data-k="${k}" aria-label="${SAY[k]} : ${val}"><span>${SHORT[k]}</span><b>${val}</b></button>`}).join("")}</div>`).join("")}

/* ---------- dés 3D (même moteur et mêmes réglages que l'accueil) ---------- */
/* le monde 3D du tapis du combat (l'accueil a le sien) : on le retrouve par son canvas */
let myWorld=null,shared=false,shareQ=Promise.resolve();const peek=()=>{if(shared)return window.yamsDice.peek();if(!myWorld)myWorld=(globalThis.__yamsWorlds||[]).find(w=>{const c=w.yamsPeek().canvas;return c&&c.closest&&c.closest("#sdice")})||null;const w=myWorld||(!globalThis.__yamsWorlds&&globalThis.__yamsWorld);return w&&w.yamsPeek()}; /* repli : ancien fichier de dés encore en cache */
const rolls=()=>{const r=box&&box.getRollResults()[0];return r?r.rolls:[]};
const allIds=()=>rolls().map(x=>x.rollId);
const live=()=>{const p=peek();return p?Object.values(p.dice).filter(d=>d.mesh&&d.mesh.rotationQuaternion&&d.config&&d.config.rollId!=null):[]};
/* toucher → coordonnées du canevas, dans les mêmes unités que geo() : quand la page est zoomée (téléphone en « version ordinateur »,
   zoom du navigateur…), clientX et getBoundingClientRect sont grossis par le zoom mais pas clientWidth */
const tapXY=(e,cv)=>{const r=cv.getBoundingClientRect(),k=cv.clientWidth/(r.width||1);return[(e.clientX-r.left)*k,(e.clientY-r.top)*k]};
const geo=d=>{const p=peek(),m=p.scene.getTransformMatrix().m,cv=p.canvas,W=cv.clientWidth,H=cv.clientHeight;
  const pr=(x,y,z)=>{const X=x*m[0]+y*m[4]+z*m[8]+m[12],Y=x*m[1]+y*m[5]+z*m[9]+m[13],w=x*m[3]+y*m[7]+z*m[11]+m[15];return[(X/w+1)/2*W,(1-Y/w)/2*H]};
  const q=d.mesh.rotationQuaternion,o=d.mesh.position;
  const rot=(x,y,z)=>{const tx=2*(q.y*z-q.z*y),ty=2*(q.z*x-q.x*z),tz=2*(q.x*y-q.y*x);return[x+q.w*tx+(q.y*tz-q.z*ty),y+q.w*ty+(q.z*tx-q.x*tz),z+q.w*tz+(q.x*ty-q.y*tx)]};
  const ax=[rot(1,0,0),rot(0,1,0),rot(0,0,1)];let k=0;ax.forEach((a,i)=>{if(Math.abs(a[1])>Math.abs(ax[k][1]))k=i});
  const up=ax[k].map(v=>v*Math.sign(ax[k][1])),side=ax[(k+1)%3];
  const e=d.mesh.getBoundingInfo().boundingBox.extendSize,h=Math.max(e.x,e.y,e.z)*Math.abs(d.mesh.scaling.x)||.33;
  const floor=Math.min(...live().map(x=>x.mesh.position.y));
  const t=[o.x+up[0]*h,o.y+up[1]*h,o.z+up[2]*h],c=pr(...t),s=pr(t[0]+side[0]*h,t[1]+side[1]*h,t[2]+side[2]*h);
  return{x:c[0],y:c[1],size:2*Math.hypot(s[0]-c[0],s[1]-c[1]),flat:Math.abs(up[1]),lift:(o.y-floor)/h}};
/* ---------- dés du boss : flammes animées chez Nico, croix latines qui scintillent chez le Père Bruno ----------
   Même tapis et même thème « yams » que l'accueil : on remplace seulement l'image des faces (et le relief pour les croix)
   des matériaux yams_light / yams_dark, image après image ; tout est remis comme avant en quittant le combat.
   Images : dice/assets/themes/yams/nico (12 images, 12/s) et dice/assets/themes/yams/bruno (16 images, 14/s + relief des croix). */
const DKEY="yamsDesBoss"; /* « 0 » = dés classiques (réglage « Dés du boss ») */
const bossDiceOn=()=>{try{return localStorage.getItem(DKEY)!=="0"}catch(e){return true}};
const NKEY="yamsDesBossVu"; /* bulle « Nouveau » déjà vue, par boss : {"nico":1,"bruno":1} */
const SKIN={nico:{n:12,fps:12,deco:true},bruno:{n:16,fps:14,bump:"relief.png"},noel:{n:10,fps:6,deco:true}}; /* noel : boules de Noël qui scintillent */
/* Nico : sur un dé teinté (gardé, gagnant, cassé…), les flammes gardent leurs couleurs (juste teintées) et seuls les points
   (noirs, peu colorés) prennent la couleur foncée du dé. Copie du matériau avec ce réglage, posée sur le dé le temps du combat. */
const DECO=`float yTint=step(0.03,distance(vColor,vec3(0.984,0.973,0.945)));
  float ySat=max(baseColor.r,max(baseColor.g,baseColor.b))-min(baseColor.r,min(baseColor.g,baseColor.b));float yDeco=smoothstep(0.22,0.42,ySat);
  vec3 yPip=mix(baseColor.rgb,mix(pow(vColor,vec3(2.0))*0.55,baseColor.rgb*mix(vec3(1.0),vColor,0.65),yDeco),yTint);baseColor.rgb=mix(vColor.rgb,yPip,baseColor.a);`;
const skin={id:null,orig:null,tex:{},raf:0,i:0,last:0};
function skinTex(o,url,scene){const t=new o.constructor(url,scene,false,o.invertY!=null?o.invertY:o._invertY);
  t.hasAlpha=o.hasAlpha;t.wrapU=o.wrapU;t.wrapV=o.wrapV;return t}
function skinOn(id){const cfg=SKIN[id],p=peek();if(!cfg||!p||!bossDiceOn()){skinOff();return}
  let mats=p.scene.materials.filter(m=>/^yams_(light|dark)$/.test(m.name)&&m.diffuseTexture);if(!mats.length)return;
  if(skin.id)skinOff();
  skin.orig=mats.map(m=>[m,m.diffuseTexture,m.bumpTexture]);skin.id=id;skin.meshes=[];
  const o=mats[0].diffuseTexture;
  if(cfg.deco){if(!skin.deco||skin.deco.scene!==p.scene){skin.deco={scene:p.scene,m:new Map()};
      mats.forEach(m=>{const c=m.clone(m.name+"_deco");c.AddAttribute("customColor");c.Fragment_Custom_Diffuse(DECO);skin.deco.m.set(m,c)})}
    /* les dés d'un nouveau lancer peuvent être recréés avec le matériau d'origine : on le remplace avant chaque image */
    const swap=()=>{p.scene.meshes.forEach(x=>{const c=!x.sourceMesh&&skin.deco.m.get(x.material);if(c){skin.meshes.push([x,x.material]);x.material=c}})};
    swap();skin.obs=p.scene.onBeforeRenderObservable.add(swap);skin.scene=p.scene;
    mats=[...skin.deco.m.values()]}
  let T=skin.tex[id];
  if(!T||T.scene!==p.scene){const dir=new URL(`dice/assets/themes/yams/${id}/`,new URL(".",location.href)).href;
    T=skin.tex[id]={scene:p.scene,fr:Array.from({length:cfg.n},(_,i)=>skinTex(o,dir+`f${String(i).padStart(2,"0")}.webp`,p.scene)),
      bump:cfg.bump&&mats[0].bumpTexture?skinTex(mats[0].bumpTexture,dir+cfg.bump,p.scene):null}}
  skin.i=0;skin.last=0;cancelAnimationFrame(skin.raf);
  const tick=ts=>{if(skin.id!==id)return;skin.raf=requestAnimationFrame(tick);
    if(ts-skin.last<1000/cfg.fps)return;skin.last=ts;
    const t=T.fr[skin.i];if(!t.isReady())return; /* on garde l'image d'avant tant que la suivante n'est pas chargée */
    mats.forEach(m=>{m.diffuseTexture=t;if(T.bump&&T.bump.isReady())m.bumpTexture=T.bump});skin.i=(skin.i+1)%cfg.n;
    if(!G.busy&&!document.hidden)try{p.scene.render()}catch(e){}}; /* pendant un lancer, dice-box dessine déjà */
  skin.raf=requestAnimationFrame(tick)}
function skinOff(){cancelAnimationFrame(skin.raf);skin.id=null;if(skin.obs){skin.scene.onBeforeRenderObservable.remove(skin.obs);skin.obs=null}
  if(skin.orig)skin.orig.forEach(([m,d,b])=>{m.diffuseTexture=d;m.bumpTexture=b});skin.orig=null;
  (skin.meshes||[]).forEach(([x,m])=>{x.material=m});skin.meshes=[]}
/* dé cassé : penché de plus de 12° ou posé sur un autre dé (même règle que l'accueil) */
const isBroken=d=>{const g=geo(d);return g.flat<.978||g.lift>1};
const TINT={base:"#FBF8F1",on:"#86AAD6",ko:"#F0A49A",win:"#F3CF5E",ice:"#A9DEFF",dim:"#77716A",tgg:"#E4F7FF",tgr:"#FFB7AC"};
const tint=(d,kind)=>{const b=d.mesh.instancedBuffers;if(!b||!b.customColor)return;const h=TINT[kind];if(b.customColor.__k===kind)return;
  const c=new b.customColor.constructor(parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255);c.__k=kind;b.customColor=c};
let rq=0;
function paintDice(win){const p=peek();if(!p)return;live().forEach(d=>{const id=d.config.rollId;
    tint(d,G.arm?(targetable(id)?(G.arm==="gel"?"tgg":"tgr"):"dim"):G.frozen.has(id)?"ice":G.broken.has(id)?"ko":G.locked.has(id)?"on":win&&win.has(id)?"win":"base")});
  paintFz();
  cancelAnimationFrame(rq);if(G.busy)return; /* pendant un lancer, dice-box dessine déjà : pas de second rendu */
  let n=0;const f=()=>{if(G.busy)return;p.scene.render();if(++n<24)rq=requestAnimationFrame(f)};f()}
/* le combat emprunte le tapis 3D de l'accueil (un seul moteur 3D pour toute l'appli) ; tapis à lui seulement si l'accueil n'en a pas */
function initDice(){
  if(boxP)return boxP;
  if(window.yamsDice)return boxP=(shareQ=shareQ.then(()=>window.yamsDice.take($("#sdice")))).then(b=>{
    if(!b){boxP=null;return ownDice()}
    if(G.phase==="off"){window.yamsDice.give();boxP=null;return null} /* combat déjà quitté */
    shared=true;box=b;return b});
  return ownDice()}
function ownDice(){
  let gl=false;try{const c=document.createElement("canvas");gl=!!(c.getContext("webgl2")||c.getContext("webgl"))}catch(e){}
  if(!gl){noDice();return boxP=Promise.resolve(null)}
  const base=new URL(".",location.href);
  return boxP=import("../dice/dice-box.es.min.js").then(async({default:DiceBox})=>{
    box=new DiceBox({container:"#sdice",origin:base.origin,assetPath:base.pathname+"dice/assets/",offscreen:!1,delay:0,
      theme:"yams",themeColor:TINT.base,scale:5,insetPx:62,wallH:1.5,startingHeight:7,shadowTransparency:.65,lightIntensity:1.05,
      gravity:2.2,mass:3,throwForce:4,spinForce:4,restitution:.05,friction:.9,linearDamping:.6,angularDamping:.55});
    await box.init();return box}).catch(e=>{console.warn("dés 3D indisponibles",e);noDice();return null})}
function noDice(){const z=$("#sZone");if(z.querySelector(".snod3"))return;const d=document.createElement("div");d.className="snod3";
  d.textContent="Le mode histoire a besoin des dés 3D, indisponibles sur cet appareil.";z.appendChild(d)}
/* lance les dés donnés (rollId) et renvoie les 5 valeurs */
let inflight=Promise.resolve();
async function toss(ids){if(G.busy)return null;G.busy=true;const gen=G.gen,prev=inflight;let fin;inflight=new Promise(r=>fin=r);
  try{await prev}catch(e){}if(gen!==G.gen){fin();G.busy=false;return null}
  const b=await initDice();if(!b){fin();G.busy=false;return null}cancelAnimationFrame(rq);const tR=performance.now();G.broken.clear();rattle();hookImpacts();recStart();
  try{const rs=b.getRollResults()[0];
    /* toujours 5 dés sur le tapis : si un lancer a été interrompu (appli quittée, erreur), on vide le tapis avant de relancer les 5 */
    if(rs&&rs.rolls.length===5&&live().length===5&&b.getRollResults().length===1)await b.reroll(rs.rolls.filter(r=>ids.includes(r.rollId)),{remove:true});
    else{try{b.clear()}catch(e){}G.locked.clear();await b.roll("5dpip")}
    if(gen!==G.gen)return null; /* combat quitté pendant le lancer */
    if(live().length!==5||rolls().length!==5){try{b.clear()}catch(e){}G.locked.clear();await b.roll("5dpip")} /* jamais plus de 5 dés */
    live().forEach(d=>{if(ids.includes(d.config.rollId)&&isBroken(d))G.broken.add(d.config.rollId)});
    G.vals=rolls().map(r=>r.value);if(CH===4)G.lastTr=recStop();G.rollMs&&G.rollMs.push(Math.round(performance.now()-tR));if(G.broken.size){G.nBroken++;sfx.broken();buzz(60)}
    return{v:G.vals,broken:G.broken.size>0}}catch(e){try{b.clear()}catch(_){}return null}finally{if(gen===G.gen)G.busy=false;fin()}}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
/* Nico ne reste jamais bloqué : si un lancer échoue, il réessaie */
async function tossRetry(ids){for(let i=0;i<4;i++){const r=await toss(ids);if(r||G.phase!=="bot")return r;await wait(400)}return null}
/* mesures envoyées avec la fin ou l'abandon : durée de la partie et vitesse des lancers (repère les téléphones qui rament) */
function stats(){const r=G.rollMs||[],moy=r.length?Math.round(r.reduce((x,y)=>x+y,0)/r.length):0;
  return{duree_s:Math.round((Date.now()-(G.t0||Date.now()))/1000),lancers:r.length,lancer_moyen_ms:moy,lancer_max_ms:r.length?Math.max(...r):0,des_casses:G.nBroken||0}}
const issue=(a,b)=>a>b?"gagne":a===b?"egalite":"perdu";

/* ---------- sons : vrais bruits de dés (mêmes fichiers que l'accueil) + coups façon Street Fighter fabriqués avec Web Audio ----------
   Réglage partagé avec l'accueil (bouton haut-parleur, clé yamsSon). Respecte le mode silencieux de l'iPhone. */
const SKEY="yamsSon";let actx=null,master=null,lastAny=0,noiseBuf=null;const BUF={felt:[],click:[],rf:[],yt:[]};
const soundOn=()=>{try{return localStorage.getItem(SKEY)!=="0"}catch(e){return true}};
const MKEY="yamsMusique";
const musicOn=()=>{try{return localStorage.getItem(MKEY)!=="0"}catch(e){return true}};
const audio=()=>soundOn()?ctx():null;
/* contexte audio commun aux bruitages et à la musique. Au retour dans l'appli, l'iPhone peut le laisser « interrompu » :
   on le relance quel que soit son état et, s'il refuse encore après un toucher, on le recrée (les sons déjà chargés sont réutilisés). */
function ctx(){
  if(!actx){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
    try{if(navigator.audioSession)navigator.audioSession.type="ambient"}catch(e){}
    actx=new AC();master=actx.createGain();master.gain.value=.85;master.connect(actx.destination);
    const base=new URL(".",location.href).pathname;
    const get=(list,name,n)=>{for(let i=1;i<=n;i++)fetch(base+`dice/sounds/${name}${i}.mp3`).then(r=>{if(!r.ok)throw new Error("son "+r.status);return r.arrayBuffer()}).then(b=>new Promise((ok,ko)=>{const p=actx.decodeAudioData(b,ok,ko);if(p&&p.catch)p.catch(()=>{})})).then(x=>list.push(x)).catch(()=>{})};
    if(!BUF.felt.length){get(BUF.felt,"surface_felt",7);get(BUF.click,"dicehit_plastic",5)}
    [["rf","ready-fight"],["yt","your-turn"]].forEach(([n,f])=>{if(!BUF[n].length)fetch(base+`story/voix/${f}.mp3`).then(r=>{if(!r.ok)throw new Error("son "+r.status);return r.arrayBuffer()}).then(b=>new Promise((ok,ko)=>{const p=actx.decodeAudioData(b,ok,ko);if(p&&p.catch)p.catch(()=>{})})).then(x=>BUF[n].push(x)).catch(()=>{})});
    mbus=actx.createGain();mbus.connect(actx.destination);
    noiseBuf=actx.createBuffer(1,actx.sampleRate*.6,actx.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
  if(actx.state!=="running")actx.resume().catch(()=>{});return actx}
/* Safari iPhone : après être sorti de l'appli, le contexte peut se dire « running » tout en restant muet.
   Au premier toucher après un retour, on le recrée donc systématiquement (les sons chargés sont réutilisés, la musique reprend où elle était). */
let wasHidden=false;
function hardReset(){const old=actx;try{old.close()}catch(e){}actx=null;mus.cur=null;roomIn=null;["felt","click","rf","yt"].forEach(k=>BUF[k].length=0);ctx();mus.resume()}
function revive(){if(!actx)return;if(wasHidden){wasHidden=false;return hardReset()}if(actx.state==="running")return;const old=actx;old.resume().catch(()=>{});
  setTimeout(()=>{if(actx!==old||old.state==="running")return;try{old.close()}catch(e){}actx=null;mus.cur=null;ctx();mus.resume()},350)}
document.addEventListener("visibilitychange",()=>{if(!actx)return;if(document.hidden){wasHidden=true;mus.pauseAt();actx.suspend().catch(()=>{})}else actx.resume().catch(()=>{})});

/* ---------- musique : riff d'entrée, boucle de match, fin de match. Bouton « Musique » dans les réglages (clé yamsMusique). ---------- */
let mbus=null,roomIn=null;const MBUF={};
const mus={cur:null,want:null,pos:0,
  /* chaque chapitre a sa musique (chapitre 2 : orgue d'église façon arcade, dans musique/eglise/ ; Noël : grelots 8-bit, dans musique/noel/) */
  /* saison Wanted (salle Wanted, ou saison/aperçu ouvert sur ce téléphone) : guitare twang et sifflet, dans musique/western/ */
  key(n){if(CH===5)return"western/"+n;if(CH===4&&(NET.s&&NET.s.w||window.Wanted&&Wanted.on()))return"western/"+n;if(CH===3&&rage())return"noel-horreur/"+n; /* colosse : Noël d'horreur */const c=CH===4?({eglise:2,noel:3}[NET.s&&NET.s.stage]||1):CH;return(c===2?"eglise/":c===3?"noel/":"")+n},
  load(){const base=new URL(".",location.href).pathname;["entree","match","victoire","defaite"].forEach(n=>{const k=this.key(n);if(MBUF[k]||MBUF[k]===0)return;MBUF[k]=0;
    fetch(base+`story/musique/${k}.mp3`).then(r=>{if(!r.ok)throw new Error("son "+r.status);return r.arrayBuffer()}).then(b=>new Promise((ok,ko)=>{const p=ctx().decodeAudioData(b,ok,ko);if(p&&p.catch)p.catch(()=>{})})).then(x=>{MBUF[k]=x;if(mus.want===n&&!mus.cur&&mus.key(n)===k)mus.play(n)}).catch(()=>{delete MBUF[k]})})},
  vol:{entree:.42,match:.2,victoire:.42,defaite:.42},
  play(n,fadeIn){this.want=n;this.stop(.25,true);if(!musicOn()||root.hidden)return;const a=ctx(),b=MBUF[this.key(n)];if(!a||!b)return this.load();
    const s=a.createBufferSource(),g=a.createGain();s.buffer=b;const t=a.currentTime,v=this.vol[n];
    g.gain.setValueAtTime(fadeIn?.0001:v,t);if(fadeIn)g.gain.exponentialRampToValueAtTime(v,t+fadeIn);
    let off=0;if(n==="match"){s.loop=true;s.loopStart=1;s.loopEnd=31;off=1+(this.pos||0)%30}
    s.connect(g).connect(mbus);s.start(t,off);this.cur={s,g,n,t0:t-(off-(n==="match"?1:0))};
    s.onended=()=>{if(this.cur&&this.cur.s===s){this.cur=null;if(n==="entree"&&this.want==="entree")this.play("match",1)}}},
  stop(fade,keepWant){const c=this.cur;if(!keepWant)this.want=null;if(!c)return;this.cur=null;const a=actx;if(!a)return;const t=a.currentTime;
    try{c.g.gain.cancelScheduledValues(t);c.g.gain.setValueAtTime(c.g.gain.value,t);c.g.gain.linearRampToValueAtTime(0,t+(fade||.2));c.s.stop(t+(fade||.2)+.02)}catch(e){}},
  pauseAt(){const c=this.cur;if(c&&c.n==="match"&&actx&&actx.state==="running")this.pos=actx.currentTime-c.t0},
  resume(){if(this.want==="match"&&!this.cur){this.pauseAt();this.play("match",.8)}}};
const play=(list,vol,rate)=>{const a=audio();if(!a||!list.length)return false;const s=a.createBufferSource();s.buffer=list[Math.random()*list.length|0];
  s.playbackRate.value=rate||(.92+Math.random()*.16);const g=a.createGain();g.gain.value=vol;s.connect(g).connect(master);s.start(a.currentTime+Math.random()*.008);return true};
const clack=v=>{const a=audio();if(!a)return;const now=a.currentTime;if(now-lastAny<.03)return;lastAny=now;play(BUF.felt,.25+.55*Math.max(.1,Math.min(1,v)))};
const rattle=()=>{for(let i=0;i<3;i++)setTimeout(()=>play(BUF.click,.12+Math.random()*.08),i*70+Math.random()*30)};
const track={};let hooked=false;
function hookImpacts(){const p=peek();if(hooked||!p||!p.scene)return;hooked=true;
  p.scene.onAfterRenderObservable.add(()=>{if(!soundOn()||root.hidden)return;const t=performance.now();
    Object.values(p.dice).forEach(d=>{if(!d.mesh||!d.config)return;const id=d.config.rollId,o=d.mesh.position,q=track[id];
      if(o.y<-50){delete track[id];return}if(q&&q.x===o.x&&q.y===o.y&&q.z===o.z)return;
      if(!q){track[id]={x:o.x,y:o.y,z:o.z,t,s:0,last:0};return}
      const dt=(t-q.t)/1000;if(dt<=0||dt>.3){Object.assign(q,{x:o.x,y:o.y,z:o.z,t,s:0});return}
      const s=Math.hypot(o.x-q.x,o.y-q.y,o.z-q.z)/dt;if(q.s>1.2&&s<q.s*.55&&t-q.last>70){clack(q.s/9);q.last=t}
      Object.assign(q,{x:o.x,y:o.y,z:o.z,t,s})})})}
/* ---------- ring de boxe : gant (avec un peu de salle), cloche, foule ---------- */
function room(){const a=actx;if(roomIn&&roomIn.context===a)return roomIn;const i=a.createGain(),d=a.createDelay(),fb=a.createGain(),lp=a.createBiquadFilter();
  d.delayTime.value=.09;fb.gain.value=.3;lp.type="lowpass";lp.frequency.value=2200;i.connect(master);i.connect(d);d.connect(lp).connect(fb).connect(d);lp.connect(master);return roomIn=i}
function env(g,t,v,att,dec){g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+att);g.gain.exponentialRampToValueAtTime(.0001,t+att+dec)}
function nz(at,o){const a=audio();if(!a||!noiseBuf)return;const t=a.currentTime+at,n=a.createBufferSource();n.buffer=noiseBuf;const f=a.createBiquadFilter();f.type=o.type;f.frequency.setValueAtTime(o.f,t);if(o.f2)f.frequency.exponentialRampToValueAtTime(o.f2,t+o.att+o.dec);f.Q.value=o.q||.9;
  const g=a.createGain();env(g,t,o.v,o.att,o.dec);n.loop=true;n.connect(f).connect(g).connect(o.out||master);n.start(t);n.stop(t+o.att+o.dec+.05)}
function tn(at,o){const a=audio();if(!a)return;const t=a.currentTime+at,s=a.createOscillator();s.type="sine";s.frequency.setValueAtTime(o.f,t);if(o.f2)s.frequency.exponentialRampToValueAtTime(o.f2,t+o.att+o.dec);
  const g=a.createGain();env(g,t,o.v,o.att,o.dec);s.connect(g).connect(o.out||master);s.start(t);s.stop(t+o.att+o.dec+.05)}
function glove(at,v){if(!audio())return;nz(at,{type:"highpass",f:2200,v:v*.7,att:.001,dec:.035,out:room()});nz(at,{type:"bandpass",f:1100,q:.8,v,att:.002,dec:.08,out:room()});
  tn(at,{f:240,f2:90,v:v*1.1,att:.002,dec:.12,out:room()});tn(at,{f:110,f2:50,v:v*1.2,att:.002,dec:.15})}
function bell(at,v){[1,2.76,5.4].forEach((m,i)=>tn(at,{f:880*m,v:v/(i+1.5),att:.002,dec:1.1-i*.3}))}
function crowd(at,dur,v){nz(at,{type:"bandpass",f:600,f2:900,q:.5,v,att:dur*.5,dec:dur*.6})}
/* sons identiques à l'accueil : clic pour garder / lâcher un dé, petit carillon de combinaison après le lancer */
function beep(f,dur,type,vol,at){const a=audio();if(!a)return;const t=a.currentTime+(at||0),o=a.createOscillator();o.type=type||"triangle";o.frequency.setValueAtTime(f,t);
  const g=a.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol||.08,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g).connect(master);o.start(t);o.stop(t+dur+.02)}
function voice(n){if(audio())play(BUF[n],1,1)}
const sfx={
  light:()=>glove(0,.45),
  medium:()=>{glove(0,.45);glove(.13,.45)},
  heavy:()=>{glove(0,.5);glove(.1,.5);bell(.22,.25)},
  super:()=>{[0,.12,.24].forEach(t=>glove(t,.5));bell(.36,.3);bell(.62,.3);crowd(.3,1.4,.35)},
  tap:()=>glove(0,.32),
  lock:()=>{if(!play(BUF.click,.22,1.05))beep(900,.04,"sine",.08)},
  unlock:()=>{if(!play(BUF.click,.14,.8))beep(600,.04,"sine",.06)},
  combo:p=>{const b=p>=50?880:p>=25?698:587;beep(b,.12,"triangle",.07);beep(b*1.5,.18,"triangle",.06,.08)},
  miss:()=>nz(0,{type:"bandpass",f:600,f2:2500,q:2,v:.25,att:.04,dec:.14}),
  bell1:()=>bell(0,.28),
  broken:()=>{const a=audio();if(!a)return;const t=a.currentTime,o=a.createOscillator();o.type="sine";o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(90,t+.25);
    const g=a.createGain();g.gain.setValueAtTime(.12,t);g.gain.exponentialRampToValueAtTime(.001,t+.25);o.connect(g).connect(master);o.start(t);o.stop(t+.3)},
  ko:()=>{bell(0,.32);bell(.3,.32);bell(.6,.32);crowd(.1,1.6,.4)}};
/* bon coup : bruitage, tremblement et annonce selon la combinaison */
function hit(k,p,mine){if(!p){if(mine)sfx.miss();return}let lvl="tap";
  if(k==="yams")lvl="super";else if(k==="grande"||k==="carre"||k==="full")lvl="heavy";else if(k==="petite"||p>=25)lvl="medium";else if(p>=18)lvl="light";
  sfx[lvl]();if(lvl==="tap")return;
  if(lvl!=="light"){const sc=root.querySelector(".scr");sc.classList.remove("shake","shake2");void sc.offsetWidth;sc.classList.add(lvl==="super"?"shake2":"shake")}
  buzz(lvl==="super"?[30,40,30,40,80]:lvl==="heavy"?[30,40,60]:30);
  if(lvl==="super")setTimeout(()=>ko(mine?"Super combo":B().court,"Yam's !"),300);
  else if(lvl==="heavy"&&mine)setTimeout(()=>ko(SAY[k],"Combo !"),250)}

/* ---------- première fois avec les dés d'un boss : halo doré sur la roue des réglages + bulle, une fois par boss ----------
   Au « À toi ! » du round 1, avant le premier conseil du boss ; part au premier toucher ou après 6 s, puis le conseil s'affiche. */
function newDice(then){const id=B().id,g=$("#sGear");let seen={};try{seen=JSON.parse(localStorage.getItem(NKEY)||"{}")||{}}catch(e){}
  if(!SKIN[id]||!bossDiceOn()||seen[id]||!g){then();return}
  seen[id]=1;try{localStorage.setItem(NKEY,JSON.stringify(seen))}catch(e){}ga("histoire_des_boss_bulle",{boss:id});
  const r=g.getBoundingClientRect(),t=document.createElement("div");t.className="snew";t.setAttribute("role","status");
  t.innerHTML="<b>Nouveau</b> : les dés aux couleurs du boss. Tu préfères les classiques ? C'est ici.";
  const R=Math.max(8,innerWidth-r.right-40);t.style.top=(r.bottom+10)+"px";t.style.right=R+"px";
  t.style.setProperty("--ax",Math.max(8,innerWidth-R-(r.left+r.width/2)-7)+"px"); /* pointe de la bulle sous la roue */
  root.appendChild(t);g.classList.add("glow");let done=false;
  const end=()=>{if(done)return;done=true;clearTimeout(tm);removeEventListener("pointerdown",end,true);g.classList.remove("glow");t.classList.add("off");setTimeout(()=>t.remove(),300);if(G.phase!=="off")then()};
  const tm=setTimeout(end,6000);setTimeout(()=>addEventListener("pointerdown",end,true),200)}

/* ---------- tour du joueur ---------- */
function startMyTurn(msIntro){G.phase="me";G.throws=0;G.vals=[];G.locked.clear();G.broken.clear();G.pending=null;unfreeze();G.extra=false;G.dbl=false;G.atk=false;G.hold=false;paintDice();paintHud();grid();hud();paintPow();
  if(CH===4){NET.resume=false;
    if(NET.s&&NET.s.ms){hint("Un seul lancer : le plus gros total gagne");if(msIntro)setTimeout(()=>{if(G.phase==="me"&&!G.throws&&NET.s&&NET.s.ms)ko("Mort subite","À toi !")},2300);else ko("Mort subite","À toi !")}
    else{hint("Tape 2 fois pour lancer");ko("Round "+G.turn,"À toi !")}
    /* on attend la fin du lancer de l'adversaire à l'écran, puis le tapis repart à vide pour mes vrais dés */
    G.hold=true;RQ.then(()=>{if(G.phase!=="me")return;try{box&&box.clear()}catch(e){}NET.slots=null;G.hold=false});return}
  if(CH===2){hint("Tape 2 fois pour lancer");ko("Round "+G.turn,"À toi !");
    if(G.turn===1)setTimeout(()=>newDice(()=>say("Bienvenue dans la maison du Seigneur ! Ici on joue au <b>Yam's des dieux</b> : un full, une suite ou un Yam's te donnent un <b>pouvoir</b>.",4200,true)),900);return}
  hint("Tape 2 fois pour lancer");
  if(CH===5){ko("Round "+G.turn,"À toi !");
    if(!G.told5){G.told5=true;setTimeout(()=>say("Ici, les <b>combinaisons du bas</b> sont des contrats : le premier qui en réussit une la prend, les autres prennent une <b>balle</b> et la case leur est barrée.",5200,true),900)}
    else say("");return}
  if(CH===3){ko("Round "+G.turn,"À toi !");
    if(G.turn===1)setTimeout(()=>say(lutins()?"Ho ho ho ! Les lutins veulent être <b>payés</b> ? Ils ont déjà le gîte, le couvert et les grelots !":rage()?"GRRR ! Une aiguille du sapin… et me voilà <b>colosse</b> ! Si je gagne, tes points, je les <b>mange</b> !":"Ho ho ho ! Cette année, les cadeaux c'est pour <b>moi</b>. Chaque point que tu marques me fait mal… enfin, un peu.",4200,true),900);
    else if(G.turn===7)say(lutins()?"Un treizième mois… et puis quoi encore, des RTT ?":rage()?"Mon costume a déjà craqué de partout, alors fais attention à toi !":"Arrête, mon costume craque déjà assez comme ça !",3000,true);
    else say("");return}
  if(G.turn===1){ko("Tuto · Round 1","À toi !");setTimeout(()=>newDice(()=>{if(G.phase==="me"&&G.turn===1&&!G.throws)say("Bienvenue au <b>Parvis</b>, le bleu ! Tape 2 fois sur le tapis pour lancer les dés.")}),900)}
  else{ko("Round "+G.turn,"À toi !");
    if(G.turn===2)say("À toi. Garde les dés qui t'arrangent et vise une case libre.");
    else if(G.turn===3)say("Les cases du haut : fais au moins <b>63</b> en tout sur 1 à 6 et tu touches <b>+37</b> de prime.");
    else say("")}}
async function myThrow(){if(G.busy||G.hold||G.phase!=="me"||G.throws>=3&&!G.pending&&!G.extra)return;
  const xtra=G.throws>=3&&G.extra&&!G.pending;
  const ids=G.pending||(G.throws===0||NET.resume&&CH===4?(allIds().length===5?allIds():[0,1,2,3,4]):allIds().filter(id=>!G.locked.has(id)&&!G.frozen.has(id)));
  if(!ids.length){say("Tous tes dés sont gardés : choisis une case en bas.");return}
  hint("");if(G.throws===0)G.locked.clear();paintDice();paintPow();
  let r=await toss(ids);if(!r||G.phase!=="me")return;
  if(!r.broken&&G.dbl){G.dbl=false;G.hold=true;paintPow();r=await divine(ids)||r;G.hold=false;if(G.phase!=="me")return}
  if(r.broken){G.pending=ids;paintDice();grid();hud();hint("Tape 2 fois pour relancer");say("<b>Dé cassé !</b> Un dé est penché ou monté sur un autre : tape 2 fois pour relancer ce lancer.",0,true);return}
  if(G.pending)say("");G.pending=null;if(xtra)G.extra=false;else G.throws++;const v=r.v;
  if(CH===4){NET.resume=false;netRoll()}
  if(CH===4&&NET.s&&NET.s.ms){const t=v.reduce((a,b)=>a+b,0);G.phase="wait";paintDice();grid();hud();hint("Ton total : "+t);pop("Total "+t);sfx.combo(Math.min(50,t*2));return}
  const bt=best(G.me,v),win=new Set();
  if(bt){pop(`+${bt.p} ${SAY[bt.k]}`);winIds(bt.k,win);setTimeout(()=>sfx.combo(bt.p),350)}
  paintDice(win);grid();hud();paintHud();paintPow();
  if(CH===2){gain("me");if(G.throws<3)await botStrike();else hint(G.pw.me.qua?"4e lancer à gauche, ou choisis ta case":"");return}
  if(G.throws>=3){hint("");say(G.turn===1?"Plus de lancer ! Touche une case en bas. La <b>dorée</b> rapporte le plus.":"Plus de lancer : choisis une case.")}
  else{hint("");
    if(G.turn===1&&G.throws===1)say(bt?`${SAY[bt.k]} possible ! Touche les dés à <b>garder</b> (ils passent en bleu), puis tape 2 fois pour relancer les autres.`:"Touche les dés à <b>garder</b> (ils passent en bleu), puis tape 2 fois pour relancer les autres.");
    else if(G.turn===1&&G.throws===2)say("Encore un lancer, ou prends tout de suite une case en bas. La <b>dorée</b> rapporte le plus.");
    else if(G.turn>3)say("")}}
function winIds(k,set){const rs=rolls(),u=UPPER.find(x=>x[0]===k);
  if(u)rs.filter(r=>r.value===u[2]).forEach(r=>set.add(r.rollId));
  else if(k==="brelan"||k==="carre"){const c=counts(rs.map(r=>r.value)),n=[6,5,4,3,2,1].find(n=>c[n]>=(k==="carre"?4:3));rs.filter(r=>r.value===n).forEach(r=>set.add(r.rollId))}
  else rs.forEach(r=>set.add(r.rollId))}
/* garder ou relâcher un dé (au toucher, ou au clavier sur ordinateur) */
function holdDie(hit){G.lastTap=0;clearTimeout(G.tapT);
  if(G.frozen.has(hit)){sfx.miss();say("Ce dé est <b>gelé</b> : tu le gardes jusqu'à la fin du tour.",1800,true);return}
  if(G.locked.has(hit)){G.locked.delete(hit);sfx.unlock()}else{G.locked.add(hit);sfx.lock()}paintDice();if(CH===4)netHold();
  if(G.turn===1&&G.throws===1&&G.locked.size===1)say("C'est ça ! Garde ceux que tu veux, puis <b>tape 2 fois</b> pour relancer le reste.")}
/* clavier (ordinateur) : Espace = lancer (ou passer l'écran VS), 1 à 5 = garder un dé, de gauche à droite sur le tapis, Échap = fermer le volet */
function keys(e){if(!root||root.hidden||e.repeat||e.metaKey||e.ctrlKey||e.altKey)return;const t=e.target,sh=document.getElementById("sheet");
  if((t&&/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName||""))||(sh&&!sh.inert))return;
  if(!$("#sModal").hidden){if(e.key==="Escape"){const b=$("#sBox").querySelector("#sStay,#sOk");if(b){e.preventDefault();b.click()}}return}
  if(e.key===" "||e.code==="Space"){e.preventDefault();if(G.phase==="vs")return $("#sVs").click();
    if(G.phase==="me"&&!G.busy&&!G.hold&&box){G.lastTap=0;clearTimeout(G.tapT);myThrow()}return}
  if(/^[1-5]$/.test(e.key)&&G.phase==="me"&&!G.busy&&!G.hold&&box&&G.throws>0&&(G.throws<3||G.extra)&&!G.pending&&peek()){
    const ds=live().map(d=>({id:d.config.rollId,x:geo(d).x})).sort((a,b)=>a.x-b.x)[+e.key-1];if(ds){e.preventDefault();holdDie(ds.id)}}}
function tap(e){if(G.arm&&G.phase==="bot"&&!G.busy&&box)return aim(e);
  if(G.phase!=="me"||G.busy||G.hold||!box)return;
  if(G.throws>0&&(G.throws<3||G.extra)&&!G.pending){const p=peek();if(p){const[x,y]=tapXY(e,p.canvas);let hit=null,bd=1e9;
    live().forEach(d=>{const g=geo(d),dist=Math.hypot(g.x-x,g.y-y);if(dist<g.size*.7&&dist<bd){bd=dist;hit=d.config.rollId}});
    if(hit!=null)return holdDie(hit)}}
  const now=Date.now();clearTimeout(G.tapT);
  if(now-G.lastTap<420){G.lastTap=0;return myThrow()}
  G.lastTap=now;G.tapT=setTimeout(()=>{if(G.lastTap&&(G.throws<3||G.extra))hint("Encore un tap pour lancer")},430)}
function choose(k){if(G.phase!=="me"||G.busy||G.hold||!G.throws||G.pending||G.me[k]!=null||G.vals.length!==5)return;
  if(CH===4)return netChoose(k);
  const p=pts(k,G.vals),bt=best(G.me,G.vals);
  if(CH===1&&G.turn<=2&&bt&&bt.p>p&&!G.warned){G.warned=true;say(`Hé, le bleu ! <b>${SAY[bt.k]}</b> te rapporte ${bt.p}. Touche encore pour confirmer ${SAY[k]}.`,0,true);G.warnK=k;return}
  if(CH===1&&G.warned&&G.warnK!==k&&G.turn<=2&&bt&&bt.p>p){G.warnK=k;say(`<b>${SAY[bt.k]}</b> te rapporte ${bt.p}. Touche encore pour confirmer ${SAY[k]}.`,0,true);return}
  G.warned=false;G.warnK=null;
  const hadPrime=upper(G.me)>=+ST.seuil;G.me[k]=p;pop(p?`+${p} ${SAY[k]}`:`${SAY[k]} rayé`);hit(k,p,true); /* le coup part quand on inscrit sa case */
  if(!hadPrime&&upper(G.me)>=+ST.seuil)setTimeout(()=>{ko("Cases 1 à 6",(window.Wanted?Wanted.word():"Prime")+" +"+ST.prime);sfx.heavy()},500);ga("histoire_case",{tour:G.turn,case:k,points:p});
  G.phase="wait";G.extra=false;G.dbl=false;unfreeze();grid();paintHud();hud();
  if(CH===5){const hitN=p&&CONTRATS.includes(k)?shoot(0,k):0;say(p?"":"Case rayée : elle reste libre pour les autres.",p?0:2200);setTimeout(()=>next5(0),hitN?2000:1100);return}
  if(CH===2)say(p?"":"Le Seigneur pardonne… pas les cases rayées.",p?0:2200);
  else say(p?(G.turn===1?"Pas mal ! À moi maintenant, regarde et apprends…":""):"Rayer une case, ça arrive. Choisis bien laquelle !",p?0:2200);
  setTimeout(botTurn,1100)}

/* ---------- IA du Faux Père Noël : la stratégie optimale du Yam's ----------
   Calculée hors ligne (programmation dynamique sur toutes les feuilles possibles : 13 cases × total du haut) pour les règles par défaut
   (prime 37 à 63, full 25, petite 30, grande 40, Yam's 50) : en moyenne 247 points, contre 216 pour le jeu de Nico sans ses erreurs.
   La valeur d'une feuille = NIA_LO (cases du bas encore libres) + NIA_G (cases du haut libres × total du haut, prime à venir comprise).
   À chaque lancer, le Père Noël essaie toutes les façons de garder ses dés et prend celle qui rapporte le plus en moyenne
   (points de la case + valeur de la feuille qui reste), en calculant exactement les lancers restants du tour. */
const NIA_LO=[24.31,14.75,20.27,31.79,25.64,11.37,29.22]; /* brelan, carré, full, petite, grande, Yam's, chance */
const NIA_T="0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E0E1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1j1k2M4h6c7J1j1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z1z20202j2j595973737e7e1z3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3F3G3M3f4G5K6X7I8A8b8m8x8_903F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2F2J2J2J3535355b5b5b7Q7Q7Q7x7x7x2F3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3c3d3j3_4N4s5o6q7S7n8X8x93989G9J9K9L3a3s3s3s3s3s3s3s3s3s3s3s3s3s3s3s3s3s3s3s3s3s3s3s3s3s3s3s3s3s3s3s3s3s3s3s3s3s3s3s3s3t3t3u3-414L4h54636R7O7x898x939J9Q9U9a9c9d9e9e3s525252525252525252525252525252525252525252525252525252525252525252535355595G5U5r6K6_7j8M8z9U9qADASAaAgAkAmApApAqAqAqAq522Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2Z2d2d2d2d3U3U3U3U616161617p7p7p7p8F8F8F8F2Z3x3x3x3x3x3x3x3x3x3x3x3x3x3x3x3x3x3x3x3x3x3x3x3x3x3x3x3x3x3x3x3x3x3x3x3x3x3x3x3z3-40464O4n535L6E7H7r838D8x9J9R9T9W9d9g9g9h9i3x4D4D4D4D4D4D4D4D4D4D4D4D4D4D4D4D4D4D4D4D4D4D4D4D4D4D4D4D4D4D4D4D4D4D4D4D4D4F4F4N4N4l4l5T5T6d6d7s7s8X8X9M9M9i9i9r9r9x9x9z9z9-9-4D5R5R5R5R5R5R5R5R5R5R5R5R5R5R5R5R5R5R5R5R5R5R5R5R5R5R5R5R5R5S5T5V5Y5g5r676S6y7W8B8j9J9iA0AHAdArAyB2B5B8B9BBBCBCBDBDBDBD5R4X4X4X4X4X4X4X4X4X4X4X4X4X4X4X4X4X4X4X4X4X4X4X4X4X4X4X4X4X4X4X4X4Y4Y4Z4g4h4j555S5V5t6w7B7H8E8l8o8y9i9n9qA1A8A9ABAGAHAHAIAJAJAJ4X5o5o5o5o5o5o5o5o5o5o5o5o5o5o5o5o5o5o5o5o5o5o5o5o5o5o5o5p5p5r5u5z646H6c6z7J7t8V919L9qAGAXAhA_BCBJBMBRBUBWBXBYBZBZBaBaBaBa5o65656565656565656565656565656565656565656565656565656667686C6G6O6a6p7A7X818R909T9lAGAaAtB1BMBSBbBgBjBmBpBqBrBsBsBsBtBtBtBt7F7F7F7F7F7F7F7F7F7F7F7F7F7G7H7J7M7S7b7n828O8o9H9mAFB8BTBoC4CeClCqC-C_D02u2u2u2u2u2u2u2u2u2u2u2u2u2u2u2u2u2u2u2u2u2u2u2u2u2u2u2u2u2u2u2u2u2u2u2u2u2u2-2-2-2-2-3v3v3v3v3v6T6T6T6T6T8C8C8C8C8C8b8b8b8b8b2u4J4J4J4J4J4J4J4J4J4J4J4J4J4J4J4J4J4J4J4J4J4J4J4J4J4J4J4J4J4J4J4J4J4J4K4M4O4P4U4n5C5U5b5n6f7j8I8S8V8f9L9j9r9r9s9v9_A1A1A2A3A44J4a4a4a4a4a4a4a4a4a4a4a4a4a4a4a4a4a4a4a4a4a4a4a4a4a4a4a4a4a4a4a4a4c4c4f4l4m56585b5u627174878H8g8y8_9k9mA2A5A8ADADAIAJAKALALAMAM4a5q5q5q5q5q5q5q5q5q5q5q5q5q5q5q5q5q5q5q5q5q5q5q5q5q5r5s5t5v5z646F6V6m767W808e989gA3AHAXAjB1BEBLBQBTBVBXBYBaBaBbBbBcBcBc5q4u4u4u4u4u4u4u4u4u4u4u4u4u4u4u4u4u4u4u4u4u4u4u4u4u4u4u4u4v4w4w5153555U5V5s6G6H7L7S7h8e8g999J9MA5A7ACAQAQAWAYAZAdAdAeAfAfAgAgAg4u6B6B6B6B6B6B6B6B6B6B6B6B6B6D6I6T6u7U8O9OABAmB7BcBlBsBvBxByByBz6T6T6T6T6T6T6T6T6T6T6T6T6T6T6T6T6T6T6U6U6U6U6V6W6X6b6f6k6z737Q7j7-8b8q9Q9pA3AbAlB5BJBRBmBqBzC2C4C9CACCCDCDCECFCF7f7f7f7f7f7f7f7f7g7i7n7-8N8z9nAiBVC7CaCuD9DHDMDQ5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5E5E5E5G5N5P5P5R5r6E6G6H6f7l808086919X9a9b9kATAYAYAaAmAsAtAtAvAzA-A-A-A-A_A_6Z6Z6Z6Z6Z6Z6Z6Z6Z6Z6Z6Z6Z6Z6Z6Z6Z6Z6Z6Z6a6a6c6f6k6p6u747Q7m7_8C8j9M9rA3ADAfB4BJBPBVBoB_C4C6C9CDCFCHCICICJCK6r6r6r6r6r6r6r6r6r6r6r6r6r6r6r6r6r6s6s6u6v6y6-757A7N7Z7q8B8P8w999nA1APAbB1BMBWBlBqC8CCCMCOCSCUCXCZCaCb828282828284898S98AEBTCLD2DSDhDm7A7A7A7A7A7A7A7A7A7A7A7A7A7B7B7C7D7E7I7M7R7X7j7x898Q8k9D9U9lAFAfAtB3BTBlB-C5CCCVCaCdCkCoCqCs8Q8Q8Q8Q8Q8Q8S8V8d8s9G9rAZBLC0CdD4DUDiDyE28j8j8j8j8j8k8k8k8l8m8n8p8s8v90979I9U9kA1AJAhB0BPBlC2CPCiCzDADRDdDoDxE1EA9s9vAMC2E3FA3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3I3I3I3I3I3I4I4I4I4I4I4I6s6s6s6s6s6s8Y8Y8Y8Y8Y8Y8u8u8u8u8u8u3B4e4e4e4e4e4e4e4e4e4e4e4e4e4e4e4e4e4e4e4e4e4e4e4e4e4e4e4e4e4g4i4k4l4m4r595c5w60606C72878h8s8s8u929iA4ABABACADAFAKANANANANAOAP4e4v4v4v4v4v4v4v4v4v4v4v4v4v4v4v4v4v4v4v4v4v4v4v4v4v4w4w4y4y4_4_57575V5V5_5_6T6T7R7R8W8W93939M9MA4A4AOAOAUAUAYAYAdAdAfAfAgAgAhAh4v6B6B6B6B6B6B6B6B6B6B6B6B6B6B6B6B6B6B6B6B6B6C6C6E6F6I6M6T6e6v787R7j808T929WA2AOAbAoAzB6BOBbBhBnBpBrBsBuBvBwBxBxByBz5C5C5C5C5C5C5C5C5C5C5C5C5C5C5C5C5C5C5C5C5C5D5D5D5G5G5G5Q5Q5Q5t5t5t6f6f6f7q7q7q9292929h9h9hATATATAlAlAlAtAtAtAyAyAyA-A-A-A-6X6X6X6X6X6X6X6X6X6X6X6X6X6X6X6X6X6Y6Y6Z6a6d6g6l6s717F7V7j848Q8q9L9nA0AWAtB0BBBOBVBmBzC2C4C9CBCCCECGCHCI6q6q6q6q6q6q6q6q6q6q6q6q6q6q6q6q6q6r6s6t6v6z71777I7R7g7y8A8Z8-9G9nA8AMAtB1BIBWBhBpC6CACJCNCQCUCVCWCYCZ8080808080818181828384878A8F8M8X8k8z9E9Y9tAHAiB6BVBsC8CRCrD0DADXDbDk5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Z5Z5b5b5i5i5o5o6D6D6c6c727287878T8T9P9P9u9uA5A5ApApAvAvB5B5BBBBBEBEBHBHBJ6v6v6v6v6v6v6v6v6v6v6v6v6v6v6w6w6x6y6-71767A7G7R7i7-8E8R8k9C9lA8ANAZA-BIBXBhBnBuC9CLCQCSCVCYCaCcCe7B7B7B7B7B7B7B7B7B7B7B7C7C7D7D7F7F7K7K7U7U7m7m8D8D8l8l9T9TAEAEApApBPBPBsBsC9C9CWCWCiCiCpCpCt8Q8Q8Q8Q8Q8Q8R8S8T8V8Y8c8i8q8-9B9R9jA0AKAhB5BTBrCACQCgCwD8DTDbDqE27W7W7W7W7W7W7W7W7X7X7X7Z7a7b7e7j7l7t838A8M8j8u979d9wA4AcAyB6BKBoBtC7COCSCYCsCvCyD38n8n8n8o8o8p8q8r8u8x8_959C9N9Z9pA2AMAgB0BNBmC1CMChCxD6DNDaDkD_ED959595969697999B9D9H9M9U9c9n9_AFAUApB7BSBnC8CNClC_DGDRDjDrE2EBAGARB5CXE8FC5u5u5u5u5u5u5u5u5u5u5u5u5u5u5v5v5v5v5x63656565696b6z6_6_707R8W8n8n8n8s9nAGAJAJAKASBBBFBGBGBHBSBYBZBZBZ7H7H7H7H7H7H7H7H7H7H7I7I7J7J7L7O7U7Z7b7f7r8C8Z8n8s8_9WA9AeAqAuA_BQBrC3C7CACFCYCkCqCrCsCx7Z7Z7Z7Z7Z7Z7Z7a7a7a7b7c7d7g7j7n7s7y888J8Z8p939G9i9xATAkB0BEBNBnC1CECNCWCaCtCwD4D68p8p8p8q8r8s8u8x8_939A9I9S9g9xACAVAnB6BUBsCDCYClCzD9DODnDvEE7u7u7u7u7u7v7v7w7x7y8081868D8G8T8f8l979M9WA0A9ARA_B8BSBgBmCCCTCWCnCsCwDE9B9B9D9G9N9Y9rAHAoBSC6CkDEDbE2EI9V9W9X9Z9c9f9j9p9vA4AFARAiAxBDBZBpCACTCjD4DHDXDlDvE9AnB4BqC-EEF98E8F8F8H8H8I8J8N8R8V8Y8d8r939F9M9a9tANAbAkAxBPBnBzC6CCCbCsD4D79b9e9g9j9n9u9-A4ADASAkA-BBBPBmCACVCjCvDCDXDnDxEF9y9_A2A7ADAKATAdAsB3BLBYBuC8CWClD1DGDYDqE0BQBqCWDNEHF1ATAZAgApAzB9BNBcBsC9CPCgC_DHDVDjCCCdD6DhEGEpD0DGDWDoE3EMFH";
const NIA=(()=>{let R=null;
  const K=["un","deux","trois","quatre","cinq","six","brelan","carre","full","petite","grande","yams","chance"];
  const cnt=d=>{const c=[0,0,0,0,0,0,0];for(const x of d)c[x]++;return c},fact=n=>n<2?1:n*fact(n-1),key=d=>d.join("");
  function pt(i,d){const c=cnt(d);if(i<6)return c[i+1]*(i+1);const mx=Math.max(...c),s=d.reduce((a,b)=>a+b,0);let r=0,l=0;for(let v=1;v<=6;v++){r=c[v]?r+1:0;l=Math.max(l,r)}
    switch(i){case 6:return mx>=3?s:0;case 7:return mx>=4?s:0;case 8:{const t=c.filter(x=>x).sort().join("");return t==="23"||t==="5"?25:0}
      case 9:return l>=4?30:0;case 10:return l>=5?40:0;case 11:return mx===5?50:0;default:return s}}
  function init(){const MS=[],ID=new Map(),G=new Float32Array(4096),B="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_";
    (function gen(d,m){ID.set(key(d),MS.length);MS.push(d);if(d.length<5)for(let v=m;v<=6;v++)gen([...d,v],v)})([],1);
    const prob=d=>{const c=cnt(d);let p=fact(d.length);for(let v=1;v<=6;v++)p/=fact(c[v]);return p/Math.pow(6,d.length)};
    const FIN=MS.map((d,i)=>i).filter(i=>MS[i].length===5);
    const OUT=MS.map(d=>MS.filter(o=>o.length===5-d.length).map(o=>[ID.get(key([...d,...o].sort())),prob(o)]));
    const SUB=[];FIN.forEach(i=>{const d=MS[i],s=new Set();for(let m=0;m<31;m++)s.add(ID.get(key(d.filter((_,j)=>m>>j&1))));SUB[i]=[...s]});
    const PT=[];FIN.forEach(i=>{PT[i]=K.map((_,k)=>pt(k,MS[i]))});
    /* table : pour chaque ensemble de cases du haut libres, une valeur par total du haut atteignable (2 caractères, au dixième, décalée de 20) */
    let p=0;for(let o=0;o<64;o++){let s=new Set([0]);for(let f=0;f<6;f++)if(!(o>>f&1)){const t=new Set();for(const a of s)for(let c=0;c<6;c++)t.add(Math.min(63,a+c*(f+1)));s=t}
      [...s].sort((a,b)=>a-b).forEach(u=>{G[o*64+u]=(B.indexOf(NIA_T[p])*64+B.indexOf(NIA_T[p+1]))/10-20;p+=2})}
    R={MS,ID,FIN,OUT,SUB,PT,G}}
  /* valeur de ce qui reste à jouer : feuille pleine = 0 */
  const fut=(mask,up)=>{if(mask===8191)return 0;let v=R.G[((~mask)&63)*64+up];for(let k=0;k<7;k++)if(!(mask>>(6+k)&1))v+=NIA_LO[k];return v};
  /* sc : feuille du Père Noël {case:points}. Renvoie keep(dés, lancers faits) → valeurs à garder (null = il s'arrête) et pick(dés) → case */
  function turn(sc){if(!R)init();const{MS,ID,FIN,OUT,SUB,PT}=R;let mask=0,up=0;K.forEach((k,i)=>{if(sc[k]!=null){mask|=1<<i;if(i<6)up+=sc[k]}});up=Math.min(63,up);
    const best=i=>{const p=PT[i];let bk=-1,bv=-1e9;for(let k=0;k<13;k++){if(mask>>k&1)continue;let nu=up,b=0;if(k<6){nu=up+p[k];if(nu>=63){if(up<63)b=37;nu=63}}
      const v=p[k]+b+fut(mask|1<<k,nu);if(v>bv){bv=v;bk=k}}return[bk,bv]};
    const E3=new Map(FIN.map(i=>[i,best(i)[1]])),c3=new Map(),c2=new Map();let E2=null;
    const ex=(E,c,j)=>{if(!c.has(j)){let s=0;for(const[t,p]of OUT[j])s+=p*E.get(t);c.set(j,s)}return c.get(j)};
    const keepOf=(E,c,i)=>{let bj=i,bv=E.get(i);for(const j of SUB[i]){const v=ex(E,c,j);if(v>bv+1e-9){bv=v;bj=j}}return[bj,bv]};
    const id=v=>ID.get(key([...v].sort((a,b)=>a-b)));
    return{keep(v,n){const i=id(v);let j;if(n>=2)j=keepOf(E3,c3,i)[0];else{if(!E2)E2=new Map(FIN.map(i=>[i,keepOf(E3,c3,i)[1]]));j=keepOf(E2,c2,i)[0]}return j===i?null:MS[j].slice()},
      pick(v){return K[best(id(v))[0]]}}}
  return{turn,pt}})();

/* ---------- tour de Nico (bot, niveau tuto) ---------- */
const SACRIFICE=["un","yams","deux","grande","trois","petite","carre","full","quatre","brelan","cinq","six","chance"];
function botKeep(v,sc,n){const c=counts(v),rs=rolls(),open=k=>sc[k]==null;
  if(G.nia){const k=G.nia.keep(v,n+1);if(k===null)return null;const keep=[];k.forEach(x=>{const r=rs.find(r=>r.value===x&&!keep.includes(r.rollId));if(r)keep.push(r.rollId)});return keep} /* Faux Père Noël : stratégie optimale */
  if(open("yams")&&Math.max(...c)===5)return null;
  if(open("grande")&&hasRun(c,5))return null;
  if(open("full")&&pts("full",v)>0)return null;
  if((open("grande")||open("petite"))&&hasRun(c,4)){if(!open("grande"))return null;
    const s=[1,2,3].find(s=>[0,1,2,3].every(i=>c[s+i]));const keep=[];[0,1,2,3].forEach(i=>{const r=rs.find(r=>r.value===s+i&&!keep.includes(r.rollId));if(r)keep.push(r.rollId)});return keep}
  if(CH===1){if(Math.random()<.35&&n<2)return[];if(n===1&&Math.random()<.3)return null} /* niveau tuto : Nico se trompe parfois */
  let val=0,cnt=0;for(let f=6;f>=1;f--){const w=c[f]+(open(UPPER[f-1][0])?.3:0);if(w>cnt){cnt=w;val=f}}
  return rs.filter(r=>r.value===val).map(r=>r.rollId)}
function botPick(sc,v){if(G.nia)return G.nia.pick(v);let bk=null,bv=-1;ALL.forEach(k=>{if(sc[k]!=null)return;let p=pts(k,v);if(p<=0)return;
    const u=UPPER.find(x=>x[0]===k);let s=p;if(u)s=p+(counts(v)[u[2]]>=3?8:0)-u[2];if(k==="chance")s=p-14;if(s>bv){bv=s;bk=k}});
  return bk||SACRIFICE.find(k=>sc[k]==null)}
async function botTurn(){if(G.phase==="off")return;G.phase="bot";G.throws=0;G.nia=CH===3||CH===5&&G.bi===0?NIA.turn(G.bot):null;G.locked.clear();unfreeze();G.botLast=null;paintHud();grid();hint("");paintPow();
  ko("Round "+G.turn,"À "+B().court+" !");await wait(1200);if(G.phase!=="bot")return;
  if(CH===1&&G.turn===1)say("Je regarde ce qui sort, je garde le meilleur et je relance le reste.",3000);
  let bdbl=false;if(CH===2&&G.pw.bot.dbl&&G.turn>2&&Math.random()<.6){G.pw.bot.dbl--;bdbl=true;paintPow();ko("Père Bruno","Double garanti");sfx.heavy();await wait(1100);if(G.phase!=="bot")return}
  let ids=allIds().length===5?allIds():[0,1,2,3,4];
  for(let n=0;n<4;n++){paintDice();let r=await tossRetry(ids);if(!r||G.phase!=="bot")return;
    for(let k=0;r.broken&&k<4;k++){paintDice();await wait(900);if(G.phase!=="bot")return;r=await tossRetry(ids);if(!r||G.phase!=="bot")return}
    if(bdbl){bdbl=false;r=await divine(ids,true)||r;if(G.phase!=="bot")return}
    if(CH===2)gain("bot");
    G.broken.clear();G.throws=Math.min(3,n+1);hud();paintDice();await wait(700);if(G.phase!=="bot")return;
    if(CH===2&&n<3){await react(n);if(G.phase!=="bot")return}
    const v=G.vals;
    if(n>=2){ /* 4e lancer de Bruno : seulement si son meilleur coup est faible */
      if(n===2&&CH===2&&G.pw.bot.qua){const bt=best(G.bot,v);if(!bt||bt.p<20){const keep=botKeep(v,G.bot,1)||[];
        G.pw.bot.qua--;paintPow();ko("Père Bruno","4e lancer !");sfx.heavy();G.locked=new Set([...keep,...G.frozen]);paintDice();await wait(1000);if(G.phase!=="bot")return;
        ids=allIds().filter(id=>!G.locked.has(id));if(ids.length)continue}}
      break}
    let keep=botKeep(v,G.bot,n);if(keep===null&&!G.frozen.size)break;
    G.locked=new Set([...(keep||allIds()),...G.frozen]);paintDice();await wait(650);ids=allIds().filter(id=>!G.locked.has(id));if(!ids.length)break}
  if(G.phase!=="bot")return;
  const k=botPick(G.bot,G.vals),p=pts(k,G.vals);G.bot[k]=p;G.botLast=k;grid();if(p)hit(k,p,false);const w=new Set();if(p)winIds(k,w);G.locked.clear();unfreeze();paintDice(w);
  pop(p?`${B().court} +${p} ${SAY[k]}`:`${B().court} raye ${SAY[k]}`);paintHud();
  if(CH===1&&G.turn===1)say(`J'ai pris <b>${SAY[k]}</b> pour ${p}. Chaque case ne sert qu'une fois : 13 tours, 13 cases.`,3200);
  const hitN=CH===5&&p&&CONTRATS.includes(k)?shoot(G.bi+1,k):0;
  await wait(hitN?2300:1700);if(G.phase!=="bot")return;
  if(CH===5){G.botLast=null;return next5(G.bi+1)}
  if(G.turn>=13)return end();
  G.botLast=null;G.turn++;startMyTurn()}

/* ---------- combat à trois contre les cowboys (saison western) ---------- */
const sheet5=i=>i?G.bots[i-1]:G.me;
const open5=i=>ALL.some(k=>sheet5(i)[k]==null);
/* tirage « Qui commence ? » (le même qu'en ligne), puis l'écran VS */
function draw5(){const gen=G.gen,nm=[me(),COW[0].court,COW[1].court],img=c=>`<img src="${c.head}" alt="" style="width:100%;height:100%;image-rendering:pixelated">`;
  if(!window.openArcadeDraw)return vs5();G.phase="draw";
  openArcadeDraw(nm,{winner:G.first,bare:true,heads:[myAv(72)||`<span>${E((nm[0][0]||"?").toUpperCase())}</span>`,img(COW[0]),img(COW[1])]}).then(()=>{if(G.gen===gen&&G.phase==="draw")vs5()})}
function vs5(){const n=me(),v=$("#sVs");
  const f=(h,nm,sub,i,cl)=>`<div class="f${cl||""}" style="--i:${i}">${h}<b class="sark">${E(nm)}</b><small>${sub}</small></div>`;
  v.className="svs nv n3 west3";
  v.innerHTML=f(`<div class="big">${myAv(150)?`<div class="av">${myAv(150)}</div>`:`<div class="ini">${E((n[0]||"?").toUpperCase())}</div>`}</div>`,n,"L'étranger",0," me")
    +COW.map((c,i)=>f(`<img class="sprite" src="${c.sprite}" alt="${c.nom}">`,c.nom,c.titre,i+1)).join("")+`<b class="sark vsx">VS</b>`;
  v.classList.remove("off");G.phase="vs";clearTimeout(vsT);vsT=setTimeout(skipVs,4900)}
/* têtes des trois joueurs (même en-tête qu'en ligne à 3) : moi à gauche, les deux cowboys à droite */
function chips5(){const el=$("#sChips");if(!el)return;el.hidden=false;const n=me(),cur=G.phase==="me"?0:G.phase==="bot"?G.bi+1:-1;
  const P=[{nm:n,pf:myAv(34)?`<div class="av">${myAv(34)}</div>`:`<div class="ini">${E((n[0]||"?").toUpperCase())}</div>`},...COW.map(c=>({nm:c.court,pf:`<img src="${c.head}" alt="${c.nom}">`}))];
  const unit=(i,r)=>{const t=total(sheet5(i)),side=`<div class="sside${r?" r":""}"><div class="shp"><i style="${gaugeCss(t)}"></i><b>${t}</b></div><div class="snm sark">${E(P[i].nm)}</div></div>`,
      pf=`<div class="spf${i===cur?" on":""}" data-i="${i}">${P[i].pf}</div>`;return`<div class="su${i?"":" me"}">${r?side+pf:pf+side}</div>`};
  el.innerHTML=`<div class="sgrp">${unit(0)}</div><div class="stimer"><small>Tour</small><b class="sark">${Math.min(13,G.turn)}</b></div><div class="sgrp s">${unit(1,1)}${unit(2,1)}</div>`;
  if(PEEK!=null)peekCard()}
/* contrat réussi : les autres prennent une balle, la case leur est barrée (seulement s'ils ne l'ont pas déjà remplie) */
function shoot(who,k){const hit=[];[0,1,2].forEach(i=>{if(i===who)return;const sc=sheet5(i);if(sc[k]!=null)return;sc[k]=0;G.shot[i].add(k);hit.push(i)});
  G.own[k]=who;if(!hit.length)return 0;
  const nm=i=>i?COW[i-1].court:"toi";
  setTimeout(()=>{if(G.phase==="off"||G.phase==="end")return;bang();ko(`${SAY[k]} : ${hit.length>1?"double balle":"balle pour "+nm(hit[0])}`,"Pan !");root.classList.remove("pan");void root.offsetWidth;root.classList.add("pan");paintHud();grid()},650);
  if(hit.includes(0)&&who)setTimeout(()=>{if(G.phase==="bot")say(`${COW[who-1].court} t'a pris le <b>${SAY[k]}</b> : la case est barrée.`,2400,true)},700);
  return hit.length}
function bang(){if(!audio())return;nz(0,{type:"highpass",f:700,v:.6,att:.001,dec:.16});nz(0,{type:"lowpass",f:400,v:.5,att:.002,dec:.35});tn(0,{f:120,f2:45,v:.25,att:.002,dec:.3});nz(.25,{type:"bandpass",f:1800,f2:600,q:3,v:.08,att:.01,dec:.5})}
/* à qui le tour : dans l'ordre (toi, Pistolero, Gringo) en partant de celui qui a commencé ; celui qui n'a plus de case passe ; fini quand plus personne n'en a */
function play5(i){if(G.phase==="off")return;if(i===0)return startMyTurn();G.bi=i-1;G.bot=G.bots[G.bi];botTurn()}
function next5(from){if(G.phase==="off"||G.phase==="end")return;const rel=i=>(i-G.first+3)%3;
  for(let d=1;d<=3;d++){const i=(from+d)%3;if(!open5(i))continue;if(rel(i)<=rel(from))G.turn++;return play5(i)}
  end()}
function end5(){const P=[me(),...COW.map(c=>c.court)],T=[0,1,2].map(i=>total(sheet5(i))),top=Math.max(...T),ord=[0,1,2].sort((x,y)=>T[y]-T[x]||x-y);
  const won=T[0]===top&&T.filter(t=>t===top).length===1,tie=T[0]===top&&!won,place=1+T.filter(t=>t>T[0]).length;
  const nC=i=>CONTRATS.filter(k=>G.own[k]===i).length,w=ord[0];G.botLast=null;peekOff();grid(); /* à la fin, ma grille (pas celle du dernier cowboy qui a joué) */
  ga("western_combat_fin",{gagne:won?"oui":"non",place,score:T[0],pistolero:T[1],gringo:T[2],contrats:nC(0),balles:G.shot[0].size});
  ko(won?"Le comté est à toi":"Fin du duel",won?"K.O. !":tie?"Égalité":"Perdu");if(won)sfx.ko();else sfx.heavy();
  mus.stop(.8);setTimeout(()=>{if(G.phase==="end")mus.play(won?"victoire":"defaite")},700);
  const q=won?[COW[0],"« Joli tir, l'étranger. La prochaine fois, c'est moi qui dégaine le premier. »"]
    :w===2?[COW[1],"« Ha ! Même le Pistolero mord la poussière ! Et toi avec, l'étranger ! »"]:[COW[0],"« Trop lent, l'ami. Dans ce comté, c'est moi qui fais la loi. »"];
  setTimeout(()=>{modal(`<h3 class="sark">${won?"Victoire !":tie?"Égalité":"Perdu…"}</h3>
    <p>${won?"Les deux cowboys ont mordu la poussière. Tu es le plus rapide du comté.":tie?"Personne ne tombe : vous finissez à égalité.":`Tu finis <b>${place}<sup>e</sup></b>. ${E(P[w])} remporte le duel.`}</p>
    <div class="sres s3">${ord.map(i=>`<div${i?"":' class="me"'}><small>${E(P[i])}</small>${T[i]}<em>${nC(i)} contrat${nC(i)>1?"s":""}</em></div>`).join("")}</div>
    <div class="snico"><img src="${q[0].head}" alt=""><p>${q[1]}</p></div>
    <button class="sbtn gold" id="sAgain" type="button">${won?"Rejouer":"Revanche"}</button><button class="sbtn" id="sBack" type="button">Retour au club</button>`,
    m=>{m.querySelector("#sAgain").onclick=()=>{ga("western_revanche");$("#sModal").hidden=true;open(5)};m.querySelector("#sBack").onclick=()=>close()})},1800)}

/* ---------- fin du combat ---------- */
function end(){G.phase="end";fxOff();paintHud();hud();hint("");say("");paintPow();const a=total(G.me),b=total(G.bot),won=a>b,p=prog();
  if(CH===2)return end2(a,b,won);
  if(CH===3)return end3(a,b,won);
  if(CH===5)return end5();
  if(uid())record(a,b,"nico");else if(won){p.nico="win";p.best=Math.max(p.best||0,a);saveProg(p)}
  ga("histoire_fin",{boss:"nico",gagne:won?"oui":"non",resultat:issue(a,b),score:a,boss_score:b,ecart:a-b,...stats()});
  ko(won?"Nico est battu":"Fin du combat",won?"K.O. !":a===b?"Égalité":"Perdu");if(won)sfx.ko();else sfx.heavy();
  mus.stop(.8);setTimeout(()=>{if(G.phase==="end")mus.play(won?"victoire":"defaite")},700);
  setTimeout(()=>{modal(`<h3 class="sark">${won?"Victoire !":a===b?"Égalité":"Perdu…"}</h3>
    <p>${won?"« T'as triché, c'est pas possible… Va te confesser chez le <b>Père Bruno</b>, t'en as bien besoin ! » Le chapitre 2 est débloqué.":"« Reviens quand tu veux, le bleu. » Nico t'attend pour la revanche."}</p>
    <div class="sres"><div><small>${E(me())}</small>${a}</div><div><small>Nico</small>${b}</div></div>${rankLine()}
    <div class="snico"><img src="${BOSSES[0].head}" alt=""><p>${won?"« Partage ton score et je t'offre un verre au Parvis ! »":"« Partage ton score, que tout le Parvis sache qui paie la tournée ! »"}</p></div>
    <button class="sbtn gold" id="sShare" type="button">${won?"Partager mon score":"Partager ma honte"}</button>
    <button class="sbtn" id="sAgain" type="button">${won?"Rejouer":"Revanche"}</button><button class="sbtn" id="sBack" type="button">Retour au club</button>`,
    m=>{m.querySelector("#sShare").onclick=e=>share(e.currentTarget,a,b,won);m.querySelector("#sAgain").onclick=()=>{ga("histoire_revanche",{resultat:issue(a,b)});$("#sModal").hidden=true;open(1)};m.querySelector("#sBack").onclick=()=>{ga("histoire_retour_club",{resultat:issue(a,b)});close()}})},1800)}
/* combat de Noël : ton score part en dégâts sur le Faux Père Noël (avec les bonus du jour) */
function end3(a,b,won){
  if(lutins()){ga("noel_lutins_fin",{gagne:won?"oui":"non",score:a,boss_score:b});
    ko(won?"Les lutins te disent merci":"Fin de la négociation",won?"Gagné !":"Raté !");if(won)sfx.ko();else sfx.heavy();
    mus.stop(.8);setTimeout(()=>{if(G.phase==="end")mus.play(won?"victoire":"defaite")},700);
    setTimeout(()=>{modal(`<h3 class="sark">${won?"Victoire !":a===b?"Égalité":"Perdu…"}</h3>
      <p>${won?`Tu as arraché <b>${a} étrennes</b> pour l'Association des lutins, travailleurs non rémunérés du Père Noël.`:a===b?"Match nul : la négociation reprend demain, les lutins restent en grève.":"Le Père Noël garde sa hotte fermée : les lutins attendront encore leurs étrennes."}</p>
      <div class="sres"><div><small>${E(me())}</small>${a}</div><div><small>Père Noël</small>${b}</div></div>
      <div class="snico"><img src="${BOSSES[2].head}" alt=""><p>${won?"« Bon, bon… Je leur paierai les heures sup'. En papillotes. »":"« Ho ho ho ! Retour à l'atelier, et sans pause chocolat ! »"}</p></div>
      <button class="sbtn" id="sAgain" type="button">${won?"Rejouer":"Renégocier"}</button><button class="sbtn" id="sBack" type="button">Retour au club</button>`,
      m=>{m.querySelector("#sAgain").onclick=()=>{$("#sModal").hidden=true;open(3)};m.querySelector("#sBack").onclick=()=>close()})},1800);return}
  const big=rage(),h=window.Noel?Noel.fightHit(a,G.me,primeOf(G.me)):null,soin=big&&b>a&&window.Noel?Noel.fightHeal(b):0,left=window.Noel?Noel.pvLeft():0;
  ga("noel_combat_fin",{gagne:won?"oui":"non",score:a,boss_score:b,degats:h?h.degats:0});
  ko(h?"−"+h.degats.toLocaleString("fr-FR")+" PV":"Fin du combat",won?"K.O. !":"Touché !");if(won)sfx.ko();else sfx.heavy();
  mus.stop(.8);setTimeout(()=>{if(G.phase==="end")mus.play(won?"victoire":"defaite")},700);
  setTimeout(()=>{modal(`<h3 class="sark">${won?"Victoire !":a===b?"Égalité":"Perdu…"}</h3>
    <p>${h?`Tu as infligé <b>${h.degats.toLocaleString("fr-FR")} dégâts</b> au ${big?"Père Noël colosse":"Faux Père Noël"}${h.mult.length?` (${h.mult.map(E).join(", ")})`:""}.`:"La saison de Noël est terminée : ce combat ne compte plus."}${soin?` Mais il a gagné : il <b>récupère ${soin} PV</b>.`:""}</p>
    <div class="sres"><div><small>${E(me())}</small>${a}</div><div><small>${big?"Colosse":"Faux Noël"}</small>${b}</div></div>
    ${window.Noel?`<p class="srank1">Il lui reste <b>${left.toLocaleString("fr-FR")} PV</b>. ${left>0?"Tout le club tape, continue !":"Noël est sauvé !"}</p>`:""}
    <div class="snico"><img src="${BOSSES[2].head}" alt=""><p>${big?(won?"« GRRR… Même en colosse ?! Mon nombril… »":"« HO HO HOOO ! Tes points, je les mange ! »"):won?"« Aïe ! Mon nombril… Tu vas me le payer. »":"« Ho ho ho ! Les cadeaux restent dans ma hotte ! »"}</p></div>
    ${window.Noel&&left>0?`<button class="sbtn gold" id="sShare" type="button">${E(Noel.shareLabel())}</button>`:""}
    <button class="sbtn" id="sAgain" type="button">Retaper</button><button class="sbtn" id="sBack" type="button">Retour au club</button>`,
    m=>{const sb=m.querySelector("#sShare");if(sb)sb.onclick=e=>{if(window.Noel)Noel.share(e.currentTarget,{deg:h?h.degats:0})};m.querySelector("#sAgain").onclick=()=>{$("#sModal").hidden=true;open(3)};m.querySelector("#sBack").onclick=()=>close()})},1800)}
async function share(btn,a,b,won,bs){const app=location.origin+location.pathname.replace(/[^/]*$/,""),br=bs==="bruno";
  /* victoire : page « J'ai battu … », défaite : page « … m'a mis une raclée » (chacune son aperçu dans les messageries et sa campagne de suivi) */
  const url=app+(br?"bruno":"nico")+(won?"/":"-gagne/");
  const res=issue(a,b),text=br?(won?`J'ai battu le Père Bruno au Yam's des dieux : ${a} à ${b} au Yam's Club ! Amen 🙏 À ton tour 🎲`:`Le Père Bruno m'a mis une raclée divine : ${a} à ${b} au Yam's Club 🙏 Viens me venger 🎲`)
    :won?`J'ai battu Nico au Parvis : ${a} à ${b} au Yam's Club ! À ton tour 🎲`:`Nico m'a mis une raclée au Parvis : ${a} à ${b} au Yam's Club 💪 Viens me venger 🎲`;
  const sent=(methode,etat)=>ga("histoire_partage",{boss:br?"bruno":"nico",gagne:won?"oui":"non",resultat:res,score:a,methode,etat});
  /* après la fenêtre de partage, iOS (appli installée) peut laisser la page trop courte : bande noire au milieu de l'écran */
  try{if(navigator.share){await navigator.share({title:"Yam's Club",text,url});sent("partage","envoye");btn.textContent=br?(won?"Amen ! La bonne parole est partie":"Confession envoyée. Tu es pardonné"):won?"Merci ! Ton verre t'attend":"Envoyé. Assume, maintenant";return}}
  catch(e){if(e&&e.name==="AbortError"){sent("partage","annule");return}}
  finally{if(navigator.share&&window.__yamsApresPartage)window.__yamsApresPartage()}
  try{await navigator.clipboard.writeText(text+" "+url);sent("copie","envoye");btn.textContent="Copié ! Colle-le où tu veux"}catch(e){sent("copie","echec");btn.textContent="Partage indisponible"}}
function modal(html,bind){const m=$("#sModal"),bx=$("#sBox");bx.innerHTML=html;m.classList.remove("rx");m.hidden=false;if(bind)bind(bx);const f=bx.querySelector("button");if(f)f.focus({preventScroll:true})} /* sans défilement : sinon le volet, encore hors écran, est remonté au milieu puis redescend */
function askQuit(){if(CH===4&&G.phase!=="end"&&G.phase!=="off")return netQuit();if(G.phase==="end"||(G.phase==="vs"||G.phase==="draw"||G.phase==="ready")&&!G.throws&&G.turn===1&&!Object.keys(G.me).length){G.phase="off";clearTimeout(vsT);return close()}
  modal(`<h3 class="sark">Quitter le combat ?</h3><p>Tu abandonnes ce combat contre ${B().court}.</p>
  <button class="sbtn red" id="sLeave" type="button">Quitter le combat</button><button class="sbtn" id="sStay" type="button">Continuer le combat</button>`,
  m=>{m.querySelector("#sStay").onclick=()=>{$("#sModal").hidden=true};m.querySelector("#sLeave").onclick=()=>{ga("histoire_abandon",{boss:B().id,tour:G.turn,score:total(G.me),boss_score:total(G.bot),ecart:total(G.me)-total(G.bot),...stats()});close()}})}
function gear(){modal(`<h3 class="sark">Réglages</h3>
  <label class="stog">Conseils de Nico<input type="checkbox" id="sTips" ${tipsOn()?"checked":""}></label>
  <label class="stog">Musique<input type="checkbox" id="sMus" ${musicOn()?"checked":""}></label>
  <label class="stog">Son des dés et bruitages<input type="checkbox" id="sSnd" ${soundOn()?"checked":""}></label>
  <label class="stog">Dés du boss<input type="checkbox" id="sDes" ${bossDiceOn()?"checked":""}></label>
  <ul class="srules"><li>13 tours chacun, 3 lancers maximum par tour.</li><li>${mw("Touche un dé pour le garder, tape 2 fois sur le tapis pour lancer.")}${MOUSE.matches?" Au clavier : Espace pour lancer, 1 à 5 pour garder un dé (de gauche à droite).":""}</li><li>Prime de ${ST.prime} si tu fais ${ST.seuil} ou plus sur les cases 1 à 6.</li><li>Full ${ST.fullFixe}, petite suite ${ST.petite}, grande suite ${ST.grande}, Yam's ${ST.yams}.</li>${CH===2?`<li><b>Pouvoirs</b> : fais la combinaison pendant ton tour (pas besoin de l'inscrire), un seul de chaque à la fois. Full = geler un dé de Bruno, petite suite = relancer un de ses dés, grande suite = 4e lancer, Yam's = double garanti au prochain lancer.</li><li>Les attaques (rouge) se jouent au tour de Bruno, juste après un de ses lancers, sur un dé qu'il n'a pas gardé.</li>`:""}</ul>
  <button class="sbtn gold" id="sOk" type="button">OK</button>`,
  m=>{m.querySelector("#sMus").onchange=e=>{try{localStorage.setItem(MKEY,e.target.checked?"1":"0")}catch(_){}
    if(!e.target.checked){mus.pauseAt();mus.stop(.3)}else if(G.phase==="me"||G.phase==="bot"){mus.play("match",.8)}};
    m.querySelector("#sSnd").onchange=e=>{try{localStorage.setItem(SKEY,e.target.checked?"1":"0")}catch(_){}if(e.target.checked)sfx.light()};m.querySelector("#sTips").onchange=e=>{try{localStorage.setItem(TKEY,e.target.checked?"1":"0")}catch(_){}if(!e.target.checked)say("")};m.querySelector("#sDes").onchange=e=>{try{localStorage.setItem(DKEY,e.target.checked?"1":"0")}catch(_){}ga("histoire_des_boss",{actif:e.target.checked?"oui":"non"});
      if(e.target.checked&&G.phase!=="off")skinOn(B().id);else skinOff();paintDice()};
    m.querySelector("#sOk").onclick=()=>{$("#sModal").hidden=true}})}
/* ---------- chapitre 2 : pouvoirs du Yam's des dieux ----------
   On gagne un pouvoir en faisant la combinaison pendant son tour (sans avoir à l'inscrire), un seul de chaque à la fois : full = geler un dé adverse, petite suite = relancer un dé adverse,
   grande suite = 4e lancer, Yam's = au moins un double au prochain lancer. Attaques (rouge) : au tour de l'adversaire, juste après un
   de ses lancers, sur un dé qu'il n'a pas gardé ; un dé gelé ne peut plus être relancé jusqu'à la fin de son tour. Boosts (vert) : à son tour. */
const PNAME={gel:"Geler un dé",rel:"Relancer un dé",qua:"4e lancer",dbl:"Double garanti"};
const PSTEP=["gel","rel","qua","dbl"];
const SV=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const PICON={
  gel:SV('<path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5"/>'),
  rel:SV('<rect x="1.5" y="6.5" width="11" height="11" rx="3"/><circle cx="7" cy="12" r="1.4" fill="currentColor" stroke="none"/><text x="13.5" y="12.5">+1</text>'),
  qua:SV('<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M18.4 2.6v4.2h-4.2"/><text x="8.6" y="15.6" style="font-size:10px">4</text>'),
  dbl:SV('<rect x="1.5" y="8" width="10" height="10" rx="2.5"/><rect x="12.5" y="4" width="10" height="10" rx="2.5"/><circle cx="4.5" cy="11" r="1.1" fill="currentColor" stroke="none"/><circle cx="8.5" cy="15" r="1.1" fill="currentColor" stroke="none"/><circle cx="15.5" cy="7" r="1.1" fill="currentColor" stroke="none"/><circle cx="19.5" cy="11" r="1.1" fill="currentColor" stroke="none"/>')};
const valOf=id=>{const r=rolls().find(x=>x.rollId===id);return r?r.value:0};
const targetable=id=>G.phase==="bot"&&!G.locked.has(id)&&!G.frozen.has(id);
const anyTarget=()=>allIds().some(targetable);
function usable(k){if(G.busy)return false;
  if(k==="gel")return G.react&&!G.arm&&G.reactN<2&&anyTarget();
  if(k==="rel")return G.react&&!G.arm&&anyTarget();
  if(k==="qua")return G.phase==="me"&&!G.hold&&G.throws>=3&&!G.pending&&!G.extra;
  if(k==="dbl")return G.phase==="me"&&!G.hold&&!G.pending&&!G.dbl&&(G.throws<3||G.extra);return false}
function paintPow(){if(!root||CH!==2||!G.pw)return;
  const side=who=>{const key=k=>{const n=G.pw[who][k],st=!n?"empty":who==="bot"?"idle":G.arm===k?"armed":usable(k)?"ready":"idle";
      const lab=(who==="bot"?"Bruno : ":"")+PNAME[k]+(n?` (${n})`:" — pas encore gagné")+(st==="ready"?" — utilisable":st==="armed"?" — activé":"");
      const a=who==="me"?`button type="button"`:`span role="img"`;
      return`<${a} class="pk ${k==="gel"||k==="rel"?"atk":"self"} ${st}" data-p="${k}" aria-label="${lab}">${PICON[k]}${n?`<b>${n}</b>`:""}</${who==="me"?"button":"span"}>`};
    return`<em class="pg atk">ATQ</em>${key("gel")}${key("rel")}<i class="psep"></i><em class="pg self">BOOST</em>${key("qua")}${key("dbl")}`};
  $("#sPowMe").innerHTML=side("me");$("#sPowB").innerHTML=side("bot")}
function gain(who){const v=G.vals;if(v.length!==5)return;const c=counts(v),mx=Math.max(...c);let w=null;
  if(mx===5)w="dbl";else if(hasRun(c,5))w="qua";else if(hasRun(c,4))w="rel";else if(pts("full",v)>0)w="gel";
  if(!w||G.pw[who][w])return; /* un seul de chaque pouvoir à la fois */
  G.pw[who][w]=1;paintPow();ga("histoire_pouvoir_gagne",{qui:who,pouvoir:w});
  setTimeout(()=>{if(G.phase==="off")return;ko(who==="me"?"Pouvoir gagné":"Bruno gagne un pouvoir",PNAME[w]);sfx.combo(50)},700)}
function power(k){if(CH!==2||!G.pw||!G.pw.me[k])return;
  if(G.arm===k){G.arm=null;fxOff();paintDice();paintPow();hint("");if(G.reactGo)G.reactGo();return} /* retouche = annuler */
  if(!usable(k)){sfx.miss();return}
  ga("histoire_pouvoir",{pouvoir:k,tour:G.turn});
  if(k==="qua"){G.pw.me.qua--;G.extra=true;ko("Grande suite","4e lancer !");sfx.heavy();hint("Tape 2 fois pour lancer");hud();paintPow();return}
  if(k==="dbl"){G.pw.me.dbl--;G.dbl=true;ko("Yam's des dieux","Double garanti");sfx.heavy();hint("Tape 2 fois pour lancer");paintPow();return}
  clearTimeout(G.reactT);G.arm=k;$("#sReact").hidden=true;fxOn(k);paintDice();paintPow();
  hint(k==="gel"?"Touche un dé de Bruno à geler":"Choisis un dé libre à relancer")}
/* fenêtre de réaction après un lancer de Bruno : fine ligne sous ta barre de vie */
async function react(n){if(!((G.pw.me.gel&&n<2)||G.pw.me.rel)||!anyTarget())return;
  G.react=true;G.reactN=n;paintPow();const bar=$("#sReact"),i=bar.firstElementChild;bar.hidden=false;
  i.style.transition="none";i.style.width="100%";void i.offsetWidth;i.style.transition="width 2.6s linear";i.style.width="0%";
  if(G.turn<=3)hint("Réagis : touche un pouvoir rouge !");
  await new Promise(res=>{G.reactGo=()=>{G.reactGo=null;clearTimeout(G.reactT);res()};G.reactT=setTimeout(()=>{if(!G.arm&&G.reactGo)G.reactGo()},2700)});
  G.react=false;G.arm=null;bar.hidden=true;hint("");fxOff();paintDice();paintPow()}
/* attaque visée : on touche un dé de Bruno */
async function aim(e){const p=peek();if(!p)return;const[x,y]=tapXY(e,p.canvas);let hitId=null,bd=1e9;
  live().forEach(d=>{const g=geo(d),dist=Math.hypot(g.x-x,g.y-y);if(dist<g.size*.7&&dist<bd){bd=dist;hitId=d.config.rollId}});
  if(hitId==null)return;
  if(!targetable(hitId)){sfx.miss();say(G.frozen.has(hitId)?"Ce dé est déjà gelé.":"Dé <b>bloqué</b> : Bruno l'a gardé, on n'y touche pas.",1600,true);return}
  const k=G.arm;G.pw.me[k]--;G.arm=null;hint("");
  if(k==="gel"){G.frozen.add(hitId);fxOff();sfx.lock();iceHit();ko("Vent glacial","Gelé !");paintDice();paintPow();ga("histoire_attaque",{pouvoir:"gel",tour:G.turn});
    await wait(800);if(G.reactGo)G.reactGo();return}
  paintDice();paintPow();let r=await toss([hitId]);if(r&&r.broken)r=await toss([hitId]);fxOff();ko("Temps arrêté","Relancé !");sfx.medium();paintDice();paintPow();
  ga("histoire_attaque",{pouvoir:"rel",tour:G.turn});await wait(700);if(G.reactGo)G.reactGo()}
/* Bruno attaque après un de tes lancers (une fois par tour au plus) */
async function botStrike(){if(G.atk||G.phase!=="me")return;const free=allIds().filter(id=>!G.locked.has(id)&&!G.frozen.has(id));if(!free.length)return;
  const useGel=G.pw.bot.gel>0&&Math.random()<.5,useRel=!useGel&&G.pw.bot.rel>0&&Math.random()<.5;if(!useGel&&!useRel)return;
  G.atk=true;G.hold=true;paintPow();const bt=best(G.me,G.vals),win=new Set();if(bt)winIds(bt.k,win);
  if(useGel){const c=free.filter(id=>!win.has(id)),pool=(c.length?c:free).sort((a,b)=>valOf(a)-valOf(b)),id=pool[0];
    G.pw.bot.gel--;paintPow();fxOn("gel");ko("Père Bruno","Vent glacial !");say("Que le froid du Seigneur fige ce dé !",2200,true);await wait(1500);if(G.phase!=="me")return;
    G.frozen.add(id);fxOff();iceHit();paintDice(win)}
  else{const c=free.filter(id=>win.has(id)),pool=c.length?c:free,id=pool[Math.random()*pool.length|0];
    G.pw.bot.rel--;paintPow();fxOn("rel");ko("Père Bruno","Le temps s'arrête");say("Pardonne-moi, mon enfant…",2000,true);await wait(1700);if(G.phase!=="me")return;
    let r=await toss([id]);if(r&&r.broken)r=await toss([id]);fxOff();if(G.phase!=="me")return;
    const b2=best(G.me,G.vals),w2=new Set();if(b2){pop(`+${b2.p} ${SAY[b2.k]}`);winIds(b2.k,w2)}paintDice(w2);grid();gain("me")}
  G.hold=false;hud();paintPow()}
/* double garanti : le double doit sortir parmi les dés qu'on vient de lancer (ou, si on n'en lance qu'un, avec un dé déjà posé).
   Le moteur physique ne choisit pas les faces : tant que ce n'est pas le cas, un des dés lancés est relancé « guidé par le Saint-Esprit ». */
async function divine(ids,bot){const v=id=>valOf(id);
  /* un dé relancé change d'identifiant : les dés lancés sont ceux qui ne sont ni gardés ni gelés */
  const thrown=()=>allIds().filter(id=>!G.locked.has(id)&&!G.frozen.has(id));
  const ok=()=>{if(G.vals.length!==5)return true;const t=thrown();if(!t.length)return true;
    if(t.length>=2){const c={};return t.some(id=>(c[v(id)]=(c[v(id)]||0)+1)>=2)}
    return allIds().some(id=>id!==t[0]&&v(id)===v(t[0]))};
  if(ok())return null;
  ko(bot?"Père Bruno":"Yam's des dieux","Saint-Esprit");fxOn("holy");let r=null;const gen=G.gen;
  for(let i=0;i<20&&!ok();i++){const t=thrown(),id=t.length>=2?t[1+i%(t.length-1)]:t[0]; /* un dé lancé sert d'ancre, on relance les autres */
    await wait(120);if(gen!==G.gen)return null;r=await toss([id]);if(!r)break;if(r.broken){r=await toss([...G.broken]);if(!r)break}}
  fxOff();return r}
/* effets : vent glacial, temps arrêté (musique coupée, tic-tac), lumière divine */
let tickT=0;
function fxOn(k){fxOff();G.fx=k;root.classList.add(k==="gel"?"frozen":k==="rel"?"tstop":"holy");const fx=$("#sFx");
  if(k==="gel"){fx.innerHTML=`<div class="sfrost"><i class="fz-tint"></i><i class="fz-patch"></i><i class="fz-cry"></i><i class="fz-wind b"></i><i class="fz-wind"></i><i class="fz-snow b"></i><i class="fz-snow"></i></div>
    <div class="sgel sark">VENT GLACIAL<small>${G.phase==="bot"?"Choisis le dé à geler":"Bruno gèle un de tes dés"}</small></div>`;
    nz(0,{type:"bandpass",f:450,f2:1400,q:.6,v:.2,att:.5,dec:1.8});nz(.6,{type:"bandpass",f:900,f2:500,q:.7,v:.14,att:.4,dec:1.4})}
  else if(k==="rel"){fx.innerHTML=`<div class="stic sark">TIC… TAC…<small>Le temps est arrêté</small></div>`;mus.pauseAt();mus.stop(.15,true);
    let t=false;tickT=setInterval(()=>{t=!t;beep(t?1250:900,.05,"square",.05)},500)}
  else{fx.innerHTML=`<div class="sholy"></div>`;bell(0,.18)}}
function fxOff(){if(!root)return;root.classList.remove("frozen","tstop","holy");const fx=$("#sFx");if(fx)fx.innerHTML="";clearInterval(tickT);
  const was=G.fx;G.fx=null;if(was==="rel"&&G.phase!=="off"&&G.phase!=="end"&&musicOn())mus.resume()}
function iceHit(){[0,.05,.11].forEach((t,i)=>tn(t,{f:2600-i*500,f2:1400,v:.09,att:.002,dec:.25}));nz(0,{type:"highpass",f:3000,v:.15,att:.002,dec:.2})}
/* dé gelé : coque de glace en 3D dans la scène (copie agrandie du dé, matière glace translucide, accrochée au dé)
   + teinte glacée du dé + petite pastille flocon au-dessus */
const shells=new Map();let iceMatS=null;
function iceMat(sc){if(iceMatS&&iceMatS.getScene()===sc)return iceMatS;const S=sc.materials.find(m=>m.getClassName()==="StandardMaterial");if(!S)return null;
  const m=new S.constructor("yamsIce",sc),C3=S.diffuseColor.constructor;m.diffuseColor=new C3(.74,.9,1);m.emissiveColor=new C3(.2,.4,.58);m.specularColor=new C3(1,1,1);m.specularPower=110;
  m.alpha=.42;m.backFaceCulling=true;return iceMatS=m}
function shellOn(d){const id=d.config.rollId,o=shells.get(id);if(o&&o.die===d.mesh&&!o.sh.isDisposed())return;if(o)try{o.sh.dispose()}catch(e){}
  const src=d.mesh.sourceMesh,sc=d.mesh.getScene(),m=src&&iceMat(sc);if(!m)return;let sh;try{sh=src.clone("yamsIce"+id,null,true)}catch(e){return}if(!sh)return;
  sh.setEnabled(true);sh.isVisible=true;sh.isPickable=false;sh.material=m;sh.parent=d.mesh;sh.position.set(0,0,0);sh.rotationQuaternion=null;
  sh.rotation.set(.13,.22,-.09);sh.scaling.set(1.3,1.22,1.34);try{sh.receiveShadows=false}catch(e){}shells.set(id,{sh,die:d.mesh})}
function shellOff(id,burst){const o=shells.get(id);if(!o)return;shells.delete(id);const sh=o.sh;if(!burst||sh.isDisposed()){try{sh.dispose()}catch(e){}return}
  /* la glace éclate : la coque gonfle et s'efface */
  const m=sh.material.clone("yamsIceOut");sh.material=m;const p=peek(),t0=performance.now();iceHit();
  const f=()=>{const k=Math.min(1,(performance.now()-t0)/320);sh.scaling.set(1.3+k*.5,1.22+k*.5,1.34+k*.5);m.alpha=.42*(1-k);try{p&&p.scene.render()}catch(e){}
    if(k<1)requestAnimationFrame(f);else{try{sh.dispose();m.dispose()}catch(e){}}};f()}
function unfreeze(){const burst=G.phase!=="off";[...shells.keys()].forEach(id=>shellOff(id,burst&&G.frozen.has(id)));if(G.frozen)G.frozen.clear();paintFz()}
function paintFz(){const z=root&&$("#sFz");if(!z)return;const fr=G.frozen||new Set();
  [...shells.keys()].forEach(id=>{if(!fr.has(id))shellOff(id,false)});
  if(!fr.size){z.innerHTML="";return}const p=peek();if(!p)return;
  const ds=live().filter(d=>fr.has(d.config.rollId));ds.forEach(shellOn);
  const zr=$("#sZone").getBoundingClientRect(),cr=p.canvas.getBoundingClientRect(),k=p.canvas.clientWidth/(cr.width||1);
  z.innerHTML=ds.map(d=>{const g=geo(d),x=(cr.left-zr.left)*k+g.x,y=(cr.top-zr.top)*k+g.y;
    return`<span class="fzb" style="left:${x+g.size*.55}px;top:${y-g.size*.85}px">${PICON.gel}</span>`}).join("")}
function end2(a,b,won){if(uid())record(a,b,"bruno");loadRank(true,"bruno");ga("histoire_fin",{boss:"bruno",gagne:won?"oui":"non",resultat:issue(a,b),score:a,boss_score:b,ecart:a-b,...stats()});
  ko(won?"Bruno est battu":"Fin du combat",won?"K.O. !":a===b?"Égalité":"Perdu");if(won)sfx.ko();else sfx.heavy();
  mus.stop(.8);setTimeout(()=>{if(G.phase==="end")mus.play(won?"victoire":"defaite")},700);
  setTimeout(()=>{modal(`<h3 class="sark">${won?"Victoire !":a===b?"Égalité":"Perdu…"}</h3>
    <p>${won?"Tu as battu le Père Bruno au Yam's des dieux.":"Le Père Bruno garde le Yam's des dieux… pour l'instant."}</p>
    <div class="sres"><div><small>${E(me())}</small>${a}</div><div><small>Bruno</small>${b}</div></div>${rankLine("bruno")}
    <div class="snico"><img src="${BOSSES[1].head}" alt=""><p>${won?"« Amen ! Partage ta victoire, mon enfant, que la bonne parole se répande ! »":"« Confesse-toi au monde entier, mon enfant, ça soulage l'âme. »"}</p></div>
    <button class="sbtn gold" id="sShare" type="button">${won?"Partager mon score":"Confesser ma défaite"}</button>
    <button class="sbtn" id="sAgain" type="button">${won?"Rejouer":"Revanche"}</button><button class="sbtn" id="sBack" type="button">Retour au club</button>`,
    m=>{m.querySelector("#sShare").onclick=e=>share(e.currentTarget,a,b,won,"bruno");m.querySelector("#sAgain").onclick=()=>{ga("histoire_revanche",{boss:"bruno",resultat:issue(a,b)});$("#sModal").hidden=true;open(2)};m.querySelector("#sBack").onclick=()=>close()})},1800)}

/* ================= Jeu en ligne (2 à 4 joueurs) =================
   La partie est hébergée sur le serveur (yams-auth, Durable Objects) : salle d'attente sans chrono (bouton « Prêt »), tours de 30 s,
   robot à la place d'un absent, reprise si on revient. Le joueur qui a la main lance ses dés 3D et envoie les valeurs ;
   les autres voient ses dés à plat sur le tapis. Même écran que le mode histoire (CH = 4) : même en-tête de 2 à 4 joueurs,
   chrono du tour en anneau autour de la tête du joueur qui a la main, réactions entre joueurs (touche dans le rebord).
   Pendant la phase de test : visible seulement avec ?enligne=1 (ou un lien d'invitation ?salle=…). */
const NKEY_ON="yams_enligne",NKEY_ROOM="yams_net_room";
const netOn=()=>{try{return localStorage.getItem(NKEY_ON)!=="0"}catch(e){return true}}; /* ouvert à tous ; ?enligne=0 le masque sur ce téléphone */
const WSB=()=>(typeof AUTH_API==="string"?AUTH_API:String(window.YAMS_API||"")).replace(/^http/,"ws");
const STAGE={parvis:"story/parvis.png",eglise:"story/eglise.webp",noel:"story/noel_stage.png",western:"story/western_stage.png"};
/* saison western (salle Wanted, ou saison/aperçu ouvert sur ce téléphone, comme la musique) : rue du Far West au crépuscule */
const netStage=s=>s.w||window.Wanted&&Wanted.on()?"western":s.stage;
let iEl=null;
const NET={out:[],outKey:"",wantBack:false,rx:0,ping:0,lob:null,lobT:0,lobN:null,lobTry:0,room:null,ws:null,wsTry:0,s:null,me:-1,off:0,turnKey:"",open:false,timer:0,inv:null,want:null,pend:null,flat:false,vsAt:0,rollGen:0,nAnim:0,mood:{},reactAt:0,rsayT:0,log:[]};
const myUid=()=>{try{return Acc.user&&meName()?Acc.user.uid:null}catch(e){return null}};
const myAvCode=()=>{try{return Acc.avatar||""}catch(e){return""}};
const avSvg=(code,size,name,mood)=>{const sv=code&&window.YamsAvatar?YamsAvatar.svg(code,size,mood):"";
  return sv?`<span class="nav">${sv}</span>`:`<span class="nav ini">${E(String(name||"?")[0].toUpperCase())}</span>`};
async function idTok(){try{const a=typeof fbAuth==="function"&&fbAuth(),u=a&&a.currentUser;return u&&myUid()?await u.getIdToken():null}catch(e){return null}}
const saveRoom=id=>{try{id?localStorage.setItem(NKEY_ROOM,JSON.stringify({id,u:myUid(),t:Date.now()})):localStorage.removeItem(NKEY_ROOM)}catch(e){}};
const savedRoom=()=>{try{const r=JSON.parse(localStorage.getItem(NKEY_ROOM)||"null");return r&&r.u===myUid()&&Date.now()-r.t<2*3600e3?r.id:null}catch(e){return null}};
const sNow=()=>Date.now()+NET.off;

/* ---------- salon : nombre de joueurs connectés et invitations ---------- */
async function lobby(){if(!netOn()||document.hidden||NET.lob)return;
  const tok=await idTok(),av=myAvCode();if(NET.lob||document.hidden)return;
  let ws;try{ws=new WebSocket(WSB()+"/ws/lobby"+(av?"?av="+encodeURIComponent(av):""),tok?["yams",tok]:["yams"])}catch(e){return}
  NET.lob=ws;ws.uid=myUid();
  ws.onopen=()=>{NET.lobTry=0;busy();if(NET.want==="quick"&&ws.uid){NET.want=null;lsend({t:"quick"})}};
  ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(_){return}
    if(m.t==="n"){NET.lobN=m.n;paintN()}
    else if(m.t==="go")joinRoom(m.room,m.deja);
    else if(m.t==="inv")showInv(m);
    else if(m.t==="inv-off"&&NET.inv&&NET.inv.room===m.room)hideInv();
    else if(m.t==="err"&&m.e==="compte")askLogin(quick)};
  ws.onclose=()=>{if(NET.lob===ws)NET.lob=null;if(document.hidden||!netOn())return;clearTimeout(NET.lobT);NET.lobT=setTimeout(lobby,Math.min(30000,2000*2**NET.lobTry++))}}
function lobbyReset(){const w=NET.lob;NET.lob=null;if(w)try{w.close()}catch(e){}lobby()}
const lsend=o=>{if(NET.lob&&NET.lob.readyState===1)NET.lob.send(JSON.stringify(o))};
/* contre un robot (partie rapide contre le Robot, ou combat du mode histoire) : on reste invitable, par le panneau du haut */
const vsBot=()=>!!(root&&!root.hidden&&(NET.open?NET.s&&NET.s.p.some(p=>p.bot):!NET.room));
const busy=()=>{const b=!!(NET.room||(root&&!root.hidden)),bot=b&&vsBot();lsend({t:"busy",b,bot});if(!bot&&iEl&&iEl.classList.contains("top"))hideInv()};
function paintN(){const el=document.getElementById("netN");if(!el)return;const n=NET.lobN;
  el.textContent=n==null?"connexion…":n+" joueur"+(n>1?"s":"")+" connecté"+(n>1?"s":"")}
document.addEventListener("visibilitychange",()=>{if(!netOn())return;
  /* appli en arrière-plan : la connexion de la partie n'est plus écoutée (sinon, au retour, iOS livre d'un bloc tout ce qui
     est arrivé pendant la pause et le tapis rejoue chaque lancer en retard) ; au retour, une connexion neuve recale tout */
  if(document.hidden){const w=NET.lob;NET.lob=null;if(w)try{w.close()}catch(e){}if(NET.ws)NET.ws.stale=true}
  else{lobby();roomFresh()}});
/* retour dans l'appli (après le partage d'une invitation, une autre appli, l'écran verrouillé) : sur iPhone, la connexion
   peut sembler ouverte alors qu'elle est morte. On en rouvre toujours une neuve. */
addEventListener("pageshow",e=>{if(e.persisted&&netOn()){lobbyReset();roomFresh()}});
addEventListener("online",()=>{if(netOn())roomFresh()}); /* le réseau revient : connexion neuve tout de suite */
function roomFresh(){if(NET.room&&!document.hidden)roomWs()}

/* ---------- partie rapide ---------- */
const askLogin=fn=>{if(typeof accTap!=="function")return;if(window.loginThen)loginThen(()=>{if(myUid()){lobbyReset();setTimeout(fn,600)}});accTap()};
function quick(){ga("enligne_partie_rapide");if(!myUid())return askLogin(quick);
  if(NET.room)return waitUI();
  if(!NET.lob||NET.lob.readyState!==1||NET.lob.uid!==myUid()){NET.want="quick";if(!NET.lob||NET.lob.readyState>1||NET.lob.uid!==myUid())lobbyReset();waitUI(true);return}
  waitUI(true);lsend({t:"quick"})}
function joinRoom(id,deja){if(!/^[A-Z0-9]{6}$/.test(id||""))return;if(NET.room&&NET.room!==id)leaveRoom(true);if(NET.room!==id)logReset();
  NET.room=id;NET.want=null;saveRoom(id);hideInv();busy();if(deja)ga("enligne_salle_rejointe");roomWs();waitUI(true)}
async function roomWs(){if(!NET.room)return;
  /* l'ancienne connexion est lâchée tout de suite, avant d'attendre le jeton : plus aucun message en retard n'arrive au plateau */
  const old=NET.ws;if(old){NET.ws=null;try{old.close()}catch(e){}}
  const id=NET.room,tok=await idTok();if(!tok){if(!myUid())askLogin(()=>joinRoom(id));return}
  if(NET.room!==id)return;if(NET.ws&&NET.ws.readyState<2)try{NET.ws.close()}catch(e){}
  const av=myAvCode();const ws=new WebSocket(WSB()+"/ws/room?id="+id+(av?"&av="+encodeURIComponent(av):"")+(window.Wanted&&Wanted.on()?"&w=1":""),["yams",tok]);NET.ws=ws;let first=true;
  /* réseau faible : une connexion qui ne s'ouvre pas en 6 s est abandonnée et on en retente une (sinon elle peut pendre une minute) */
  const to=setTimeout(()=>{if(NET.ws!==ws||ws.readyState!==0)return;ga("enligne_connexion_lente");NET.wsTry++;try{ws.close()}catch(e){}if(NET.room&&!document.hidden)roomWs()},WS_OPEN_MS);
  ws.onopen=()=>{clearTimeout(to);NET.wsTry=0;NET.rx=Date.now();rsend({t:"ping"});pingOn()};
  ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(_){return}if(NET.ws!==ws||ws.stale)return;NET.rx=Date.now();
    if(m.t==="s"){const f=first;first=false;onState(m,f)}else if(m.t==="r")reactShow(m);else if(m.t==="err")roomErr(m.e)};
  ws.onclose=()=>{clearTimeout(to);if(NET.ws!==ws||!NET.room||document.hidden)return;setTimeout(()=>{if(NET.ws===ws&&NET.room)roomWs()},Math.min(8000,600*2**NET.wsTry++))}}
const WS_OPEN_MS=6000,WS_DEAD_MS=10000,WS_LAG_MS=7000;
/* ping toutes les 5 s : le serveur sait qu'on est là, et sans réponse depuis 10 s on rouvre une connexion neuve */
function pingOn(){clearInterval(NET.ping);NET.ping=setInterval(()=>{if(!NET.room||!NET.ws){clearInterval(NET.ping);return}if(document.hidden)return;
  if(NET.ws.readyState===1&&Date.now()-NET.rx>WS_DEAD_MS){ga("enligne_reconnexion");roomWs();return}rsend({t:"ping"})},5000)}
/* la connexion ne répond plus (ou se rouvre) : on le dit au joueur au lieu de le laisser jouer dans le vide */
const netLag=()=>!!(NET.open&&NET.room&&NET.s&&NET.s.ph==="play"&&(!NET.ws||NET.ws.readyState!==1||Date.now()-NET.rx>WS_LAG_MS));
const rsend=o=>{if(NET.ws&&NET.ws.readyState===1){NET.ws.send(JSON.stringify(o));return true}return false};
function leaveRoom(silent){if(!NET.room)return;rsend({t:"leave"});logReset();clearInterval(NET.ping);const w=NET.ws;NET.ws=null;NET.room=null;NET.s=null;saveRoom(null);setTimeout(()=>{try{w&&w.close()}catch(e){}},300);
  clearInterval(NET.timer);waitOff();busy();if(!silent)paintBox()}
function roomErr(e){const id=NET.room;NET.room=null;clearInterval(NET.ping);NET.s=null;saveRoom(null);try{NET.ws&&NET.ws.close()}catch(_){}NET.ws=null;waitOff();busy();
  ga("enligne_salle_refusee",{raison:e});
  if(typeof toast==="function")toast(e==="pleine"?"Cette partie est déjà complète.":e==="finie"?"Cette salle est fermée.":"Cette partie a déjà commencé. Lance une partie rapide !")}

/* ---------- état reçu du serveur ---------- */
function onState(m,first){const prev=NET.s,s=m.s;NET.s=s;NET.me=m.me;NET.off=m.now-Date.now();
  if(m.me<0){roomErr("lancee");return}
  if(s.ph==="wait"||s.ph==="seul"){
    /* « … a rejoint la salle » dans la conversation (pas au premier état reçu : on découvre la salle) */
    if(prev&&!first&&(prev.ph==="wait"||prev.ph==="seul"))s.p.forEach((p,i)=>{if(i!==NET.me&&!prev.p.some(q=>q.ps===p.ps))logSys(p.ps+" a rejoint la salle")});
    return waitUI()}
  waitOff();
  if(s.ph==="end"&&!NET.open){saveRoom(null);NET.room=null;clearInterval(NET.ping);try{NET.ws.close()}catch(e){}NET.ws=null;busy();
    if(s.ev&&s.ev.expire&&typeof toast==="function")toast("Salle fermée : la partie n'a pas commencé en 15 min.");return}
  if(!NET.open)return openNet(s);
  backTry();
  /* premier état d'une connexion neuve, coup déjà reçu (sync) ou refusé (nack) : on se recale, sans rien rejouer */
  if(first||m.sync||m.nack)return netResync(prev,s,!!m.nack);
  qAck(s);
  if(prev&&prev.seq===s.seq){chips();backBar();return} /* seule la présence d'un joueur a changé */
  netEvent(prev,s)}
/* ---------- coups en attente et recalage après une coupure ----------
   Chaque lancer et chaque case reste en attente tant que le serveur ne l'a pas confirmé. Après une reconnexion, ce qui
   n'est pas arrivé repart dans l'ordre (le serveur reconnaît un coup déjà reçu à son numéro et ne le rejoue pas). */
const tkey=s=>s?s.rd+":"+s.cur+(s.ms?":"+s.ms.n:""):"";
function qPush(o){const k=tkey(NET.s);if(NET.outKey!==k){NET.out=[];NET.outKey=k}NET.out.push(o);rsend(o)}
function qAck(s){if(!NET.out.length)return;
  if(NET.outKey!==tkey(s)||s.cur!==NET.me||s.p[NET.me].ab){NET.out=[];return} /* mon tour est passé, ou le robot l'a pris */
  NET.out=NET.out.filter(o=>o.t!=="roll"||o.n>s.th)}
function netResync(prev,s,nack){G.netPicked=false;NET.rollGen++;
  if(nack)NET.out=[];else qAck(s);
  if(G.phase==="vs"||G.phase==="draw"||G.phase==="ready"){syncScores();chips();return}
  if(s.ph==="end"){NET.out=[];clearTimeout(NET.nxT);return netTurn()}
  const mine=iAct(s),same=!!(prev&&prev.seq===s.seq);
  /* le serveur n'a pas tout reçu : mes coups repartent, mon écran ne bouge pas */
  if(mine&&NET.out.length){NET.out.forEach(o=>rsend(o));if(G.phase==="me"&&G.throws&&!G.pending)netHold();chips();backBar();return}
  if(mine&&G.phase==="me"&&G.throws===s.th){chips();backBar();return} /* déjà d'accord avec le serveur */
  if(!mine&&same&&G.phase!=="me"&&G.phase!=="wait"){chips();backBar();return}
  /* sinon le plateau repart de l'état du serveur : à qui le tour, les dés sortis, les cases */
  clearTimeout(NET.nxT);NET.turnKey="";netTurn(true);
  if(!iAct(s)&&s.th>0){const v=s.v.slice(),h=(s.h||[]).slice(),cur=s.cur;play3d(()=>NET.s&&NET.s.cur===cur?snap(jobBank(v,h)):null).then(()=>{if(!NET.open||!NET.s||NET.s.cur!==cur)return;grid();hud();chips()})}}
/* « Reprendre la partie » : redemandé à chaque nouvel état tant que le serveur ne m'a pas rendu la main */
function backTry(){if(!NET.wantBack)return;const s=NET.s,pl=s&&s.p[NET.me];if(!pl||!pl.ab||pl.left||s.ph!=="play"){NET.wantBack=false;return}rsend({t:"back"})}

/* ---------- salle d'attente : pas de chrono, chacun touche « Prêt » (dès 2 joueurs), inviter par message ----------
   La conversation s'affiche directement (fil, touche Réagir, 3 phrases de l'attente) ; la touche ouvre le champ au-dessus du
   clavier. Le squelette n'est construit qu'une fois : un nouvel état ne redessine que le message, les sièges et les boutons,
   pour ne jamais effacer un message en cours d'écriture. */
let wEl=null;
const WAIT_K=12; /* les 3 phrases de l'attente : numéros 12 à 14 de REACTS */
function waitBuild(){wEl=document.createElement("div");wEl.className="nwait";wEl.setAttribute("role","dialog");wEl.setAttribute("aria-label","Salle d'attente");
  const say=`<div class="nw-say">${RFLAT.slice(WAIT_K).map((r,j)=>`<button class="rb" type="button" data-k="${WAIT_K+j}">${r[0]}</button>`).join("")}</div>`;
  wEl.innerHTML=`<img class="nw-logo" src="${typeof LOGO==="string"?LOGO:"logo-yams-club.webp"}" alt="Yam’s Club" width="1086" height="362"><div class="nw-box"><small>Jouer en ligne</small><h2 class="sark">Partie rapide</h2><p class="nw-msg"></p>
    <div class="nw-seats"></div><div class="ssay rsay off nw-rsay"><p></p></div>
    <div class="nw-talk" hidden><div class="rlog nw-log" aria-live="polite"></div><div class="nw-row"><button class="pk rkey" data-a="say" type="button" aria-label="Écrire un message">${RICON}</button>${say}</div></div>
    <div class="nw-btns"></div></div>
    <div class="nw-write" hidden><div class="rlog" aria-live="polite"></div>${say}
      <form class="rwrite"><label><input class="rtxt" type="text" maxlength="${REACT_LEN}" autocomplete="off" enterkeyhint="send" placeholder="Écris ton message…" aria-label="Ton message"><span class="rcnt">0/${REACT_LEN}</span></label>
      <button class="sbtn gold" type="submit" aria-label="Envoyer">${RSEND}</button></form></div>`;
  document.body.appendChild(wEl);if(window.visualViewport)visualViewport.addEventListener("resize",kbLift);
  const wr=wEl.querySelector(".nw-write"),inp=wr.querySelector(".rtxt"),cnt=wr.querySelector(".rcnt");
  wEl.addEventListener("click",e=>{const b=e.target.closest("[data-a],[data-k]");
    /* champ ouvert : tout toucher hors du champ, des 3 phrases et de la conversation le referme (« Prêt ! », « Annuler »… font quand même leur action) */
    if(!wr.hidden&&!e.target.closest(".nw-write form,.nw-write [data-k],.nw-write .rlog"))waitWrite(false);
    if(!b)return;
    if(b.dataset.k!=null){if(reactWait())return;reactSend({k:+b.dataset.k});waitWrite(false);return}
    const a=b.dataset.a;
    if(a==="say")waitWrite(true);
    else if(a==="inv")invite(b);else if(a==="rdy"){const me=NET.s&&NET.s.p[NET.me];const v=!(me&&me.rdy);ga(v?"enligne_pret":"enligne_pas_pret");rsend({t:"ready",b:v})}
    else if(a==="bot"){ga("enligne_robot");rsend({t:"bot"})}else if(a==="x"){ga("enligne_annule");leaveRoom()}});
  inp.oninput=()=>{cnt.textContent=inp.value.length+"/"+REACT_LEN};
  wr.querySelector("form").onsubmit=e=>{e.preventDefault();const x=inp.value.trim();if(!x||reactWait())return;reactSend({x});inp.value="";cnt.textContent="0/"+REACT_LEN;waitWrite(false)}}
/* champ au-dessus du clavier (sur iPhone, le clavier recouvre le bas de la page sans la redimensionner) */
function waitWrite(on){const wr=wEl.querySelector(".nw-write");wr.hidden=!on;wEl.classList.toggle("writing",on);
  if(on){logPaint();wr.querySelector(".rtxt").focus({preventScroll:true})}else{wr.querySelector(".rtxt").blur();wr.style.bottom=""}kbLift()}
function waitUI(searching){if(!wEl)waitBuild();
  const s=NET.s&&(NET.s.ph==="wait"||NET.s.ph==="seul")?NET.s:null,ps=s?s.p:[],me=s&&ps[NET.me],here=ps.filter(p=>p.on),seul=!!s&&here.length<2,nR=here.filter(p=>p.rdy).length;
  wEl.classList.toggle("seul",seul);wEl.classList.toggle("west",netStage(s||{})==="western"); /* salle Wanted : la rue du Far West derrière la salle d'attente */
  wEl.querySelector(".nw-msg").textContent=!s?"Recherche d'une partie…":seul?"En attente d'adversaires. Invite tes potes, ou joue contre le robot en attendant."
    :me&&me.rdy?`Tu es prêt. On lance dès que tout le monde l'est (${nR}/${here.length}).`:mw(`Touche « Prêt » quand tu veux lancer la partie (${nR}/${here.length} prêts).`);
  wEl.querySelector(".nw-seats").innerHTML=[0,1,2,3].map(i=>{const p=ps[i];return p?`<div class="nw-seat on${i===NET.me?" me":""}${p.rdy&&p.on?" rdy":""}${p.on?"":" off"}" data-i="${i}">${avSvg(p.av,56,p.ps,moodOf(i))}<b>${E(i===NET.me?"Toi":p.ps)}</b><em>${!p.on?"hors ligne":p.rdy?"✓ prêt":"…"}</em></div>`:`<div class="nw-seat"><span class="nav q">?</span><b>…</b></div>`}).join("");
  /* la conversation dès qu'un autre joueur est là */
  const talk=wEl.querySelector(".nw-talk");talk.hidden=ps.length<2;if(talk.hidden&&wEl.classList.contains("writing"))waitWrite(false);
  wEl.querySelector(".nw-btns").innerHTML=`${s&&!seul?`<button class="sbtn${me&&me.rdy?"":" gold"} nw-rdy" data-a="rdy" type="button">${me&&me.rdy?"Je ne suis plus prêt":"Prêt !"}</button>`:""}
    ${s&&seul&&ps.length===1?`<button class="sbtn gold" data-a="bot" type="button">Jouer contre le robot</button>`:""}
    <button class="sbtn" data-a="inv" type="button">Inviter par message</button>
    <button class="sbtn ghost" data-a="x" type="button">Annuler</button>`;
  wEl.hidden=false;document.documentElement.classList.add("story-on")}
function waitOff(){if(wEl){if(wEl.classList.contains("writing"))waitWrite(false);wEl.hidden=true;if(!root||root.hidden)document.documentElement.classList.remove("story-on")}}
async function invite(btn){const id=NET.room;if(!id)return;const url=location.origin+location.pathname.replace(/[^/]*$/,"")+"?salle="+id;
  const text=`${me()} t'invite à une partie de Yam's en ligne (2 à 4 joueurs). Viens, on t'attend 🎲`;
  try{if(navigator.share){await navigator.share({title:"Yam's Club",text,url});ga("enligne_invitation",{methode:"partage"});return}}catch(e){if(e&&e.name==="AbortError")return}
  finally{if(navigator.share&&window.__yamsApresPartage)window.__yamsApresPartage();setTimeout(roomFresh,400)}
  try{await navigator.clipboard.writeText(text+" "+url);btn.textContent="Lien copié !";ga("enligne_invitation",{methode:"copie"})}catch(e){btn.textContent="Code : "+id}}

/* ---------- invitation reçue (écran des joueurs connectés) ----------
   Sur l'accueil : bandeau en bas, 1 min. Pendant une partie contre le robot ou un combat du mode histoire : panneau qui
   descend du haut, « Rejoindre » (la partie en cours s'arrête) ou ✕ (plus reproposé pour cette salle), sans limite de temps. */
let iT=0;const iNo=new Set();
function showInv(m){const top=vsBot();if(!top&&(NET.room||(root&&!root.hidden)))return;if(top&&iNo.has(m.room))return;NET.inv=m;
  if(!iEl){iEl=document.createElement("div");iEl.className="ninv";iEl.setAttribute("role","alertdialog");document.body.appendChild(iEl);
    iEl.addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(!b||!NET.inv)return;const r=NET.inv.room,t=iEl.classList.contains("top");
      if(b.dataset.a==="ok"){ga(t?"enligne_panneau_rejoint":"enligne_invitation_acceptee",t?{depuis:NET.open?"robot":"histoire"}:undefined);hideInv();
        if(t){if(NET.open)rsend({t:"leave"});setTimeout(()=>{close();joinRoom(r,true)},NET.open?150:0)}else joinRoom(r,true)}
      else{if(t){iNo.add(r);ga("enligne_panneau_ferme")}else ga("enligne_invitation_refusee");hideInv()}})}
  iEl.classList.toggle("top",top);
  iEl.innerHTML=top?`${avSvg(m.av,40,m.from)}<div class="ni-t"><b>${E(m.from||"Un joueur")}</b> cherche une partie en ligne<small>Quitte ${NET.open?"le robot":"ce combat"} pour jouer contre un vrai joueur</small></div>
    <button class="ni-ok" data-a="ok" type="button">Rejoindre</button><button class="ni-no" data-a="no" type="button" aria-label="Fermer">✕</button>`
    :`${avSvg(m.av,40,m.from)}<div class="ni-t"><b>${E(m.from||"Un joueur")}</b> lance une partie rapide en ligne</div>
    <button class="ni-ok" data-a="ok" type="button">Rejoindre</button><button class="ni-no" data-a="no" type="button" aria-label="Refuser">✕</button><i class="ni-bar"></i>`;
  clearTimeout(iT);
  if(!top){const left=Math.max(1000,m.until-sNow());const bar=iEl.querySelector(".ni-bar");bar.style.transition="none";bar.style.width="100%";void bar.offsetWidth;bar.style.transition=`width ${left}ms linear`;bar.style.width="0%";iT=setTimeout(hideInv,left)}
  else ga("enligne_panneau_vu",{depuis:NET.open?"robot":"histoire"});
  iEl.hidden=false;iEl.classList.remove("in");void iEl.offsetWidth;iEl.classList.add("in");sfx.combo(30)}
function hideInv(){NET.inv=null;clearTimeout(iT);if(iEl)iEl.hidden=true}

/* ---------- écran de jeu ---------- */
const NP=()=>NET.s?NET.s.p:[];
const opp=()=>{const p=NP();return p.length===2?p[1-NET.me]:null};
const iAct=s=>s&&s.ph==="play"&&s.cur===NET.me&&!s.p[NET.me].ab;
function openNet(s){if(!root)build();loadSeed();CH=4;NET.open=true;NET.turnKey="";NET.flat=false;
  root.style.setProperty("--stage",`url("${new URL(STAGE[netStage(s)]||STAGE.parvis,location.href).href}")`);
  $("#sPowMe").hidden=$("#sPowB").hidden=true;fxOff();
  root.classList.add("net");root.classList.toggle("multi",s.p.length>2);
  names();const o=opp();if(o){$("#sNmB").textContent=o.ps;$("#sPfB").innerHTML=avSvg(o.av,34,o.ps)}
  root.hidden=false;document.documentElement.classList.add("story-on");busy();
  G.gen=(G.gen||0)+1;Object.assign(G,{phase:"vs",drew:false,turn:s.rd,throws:0,me:{...s.p[NET.me].sc},bot:o?{...o.sc}:{},busy:false,vals:[],tut:0,warned:false,warnK:null,pending:null,botLast:null,t0:Date.now(),rollMs:[],nBroken:0,
    pw:{me:{},bot:{}},frozen:new Set(),extra:false,dbl:false,arm:null,react:false,hold:false,atk:false});G.locked.clear();G.broken.clear();
  NB.court=o?o.ps:"";paintHud();grid();say("");hint("");hud();chips();
  mus.pos=0;mus.load();
  NET.slots=null;NET.fresh=true;play3d(()=>null); /* tapis vidé puis 5 dés posés en coulisse, prêts pour revoir les lancers des autres */
  clearInterval(NET.timer);NET.timer=setInterval(netTick,250);
  /* partie qui vient de démarrer : écran VS ; reprise en cours de partie : directement sur le plateau */
  const fresh=s.rd===1&&s.cur===0&&s.th===0&&Object.keys(s.p[0].sc).length===0&&s.dl-sNow()>TURN-1500;
  if(fresh&&NET.log.length)logSys("La partie commence");
  ga("enligne_partie_debut",{joueurs:s.p.length,reprise:fresh?"non":"oui"});
  if(fresh){netDraw(s,()=>{mus.play("entree");netVs(NET.s||s)})}else{mus.play("match",.8);$("#sVs").classList.add("off");netGo()}}
const TURN=30000,BONUS=20000;
function netVs(s){const v=$("#sVs"),ps=s.p,n=ps.length;
  const f=(p,i)=>`<div class="f${i===NET.me?" me":""}" style="--i:${i}"><div class="big">${avSvg(p.av,150,p.ps)}</div><b class="sark">${E(p.ps)}</b><small>${p.bot?"Robot":i===NET.me?"Toi":"En ligne"}</small></div>`;
  v.className="svs"+(n>2?" nv n"+n:"");
  v.innerHTML=n===2?`${f(ps[NET.me],NET.me)}<b class="sark">VS</b>${f(ps[1-NET.me],1-NET.me)}`
    :`${ps.map(f).join("")}<b class="sark vsx">VS</b>`;
  v.classList.remove("off");G.phase="vs";clearTimeout(vsT);vsT=setTimeout(skipVs,4900)}
/* partie en ligne qui démarre : d'abord le tirage « Qui commence ? » (fait par le serveur, rejoué à l'identique sur chaque
   téléphone, sans « Relancer »), puis l'écran VS */
function netDraw(s,then){const ps=s.p,n=ps.length;$("#sVs").classList.add("off");
  if(G.drew||n<2||!window.openArcadeDraw)return then();
  G.drew=true;G.phase="draw";const gen=G.gen,dw=((s.dw|0)%n+n)%n,pre=ps.map((_,i)=>ps[(i-dw+n)%n]); /* ordre de la salle avant le tirage */
  ga("enligne_tirage",{joueurs:n});
  openArcadeDraw(pre.map(p=>p.ps),{winner:dw,bare:true,heads:pre.map(p=>avSvg(p.av,72,p.ps))}).then(()=>{if(G.gen===gen&&G.phase==="draw"&&NET.open)then()})}
function netGo(){G.phase="watch0";netTurn(true)}
/* bascule le plateau sur le tour en cours (le mien ou celui d'un autre) */
function netTurn(force){const s=NET.s;if(!s||!NET.open)return;if(s.ph==="end")return netEnd();
  const key=tkey(s),pl=s.p[s.cur],fresh=key!==NET.turnKey;NET.turnKey=key;G.turn=s.rd;
  syncScores();
  /* saison Wanted, égalité : mort subite (bandeau, puis un lancer chacun) */
  const msNew=!!(s.ms&&NET.msN!==s.ms.n);if(s.ms)NET.msN=s.ms.n;
  if(msNew){ko(s.ms.n>1?"Encore égalité !":"Égalité !","Mort subite");sfx.heavy();ga("enligne_mort_subite",{n:s.ms.n})}
  if(s.ms&&iAct(s)&&s.th>0){G.phase="wait";G.throws=1;G.vals=s.v.slice();hint("Ton total : "+s.v.reduce((a,b)=>a+b,0));grid();hud();paintHud();chips();backBar();return}
  if(iAct(s)){NB.court=opp()?opp().ps:"";
    if(fresh||force||G.phase!=="me"){
      if(s.ms){startMyTurn(msNew);chips();backBar();return}
      if(s.th>0){G.phase="me";G.throws=s.th;G.vals=s.v.slice();G.locked.clear();G.pending=null;NET.resume=true;G.hold=true;NET.rollGen++;play3d(()=>snap(jobBank(s.v,[]))).then(()=>{G.hold=false});ko("Round "+s.rd,"À toi !");hint("Choisis une case ou tape 2 fois pour tout relancer");grid();hud();paintHud()}
      else startMyTurn()}}
  else{G.phase="bot";NB.court=pl.ps;G.throws=s.th;G.vals=s.v.slice();if(s.p.length>2||!opp())G.bot={...pl.sc};
    if((fresh||force)&&s.ms){G.botLast=null;if(!msNew)ko("Mort subite",pl.ab?"Le robot lance pour "+(s.cur===NET.me?"toi":pl.ps):"À "+pl.ps+" !");hint("Un seul lancer chacun : le plus gros total gagne")}
    else if(fresh||force){G.botLast=null;ko("Round "+s.rd,pl.bot?"Robot":s.cur===NET.me?"Le robot joue pour toi":pl.ab?"Le robot joue pour "+pl.ps:"À "+pl.ps+" !");hint("")}
    $("#sdice").style.visibility="";netTint();grid();hud();paintHud()}
  chips();backBar()}
function syncScores(){const s=NET.s,o=opp();G.me={...s.p[NET.me].sc};if(o)G.bot={...o.sc}}
function netEvent(prev,s){const ev=s.ev||{},pl=s.p[ev.p];
  if(prev&&s.ext&&!prev.ext&&prev.rd===s.rd&&prev.cur===s.cur)bonusFx();
  if(G.phase==="vs"||G.phase==="draw"||G.phase==="ready"){syncScores();chips();return}
  /* seul le dernier lancer reçu est joué : un lancer dépassé (arrivé en rafale, ou encore en file) est sauté */
  if(ev.k==="roll"&&ev.p!=null&&!(iAct(s)&&ev.p===NET.me)){const v=s.v.slice(),h=(s.h||[]).slice(),sc={...s.p[ev.p].sc},th=s.th,g=++NET.rollGen;
    play3d(()=>{if(g!==NET.rollGen)return null;const j=ev.tr?jobHuman(ev.tr):jobBank(v,h);if(j)j.g=g;return j}).then(()=>{if(g!==NET.rollGen||!NET.open||NET.s.cur!==ev.p)return;G.throws=th;G.vals=v;
      if(NET.s&&NET.s.ms){const t=v.reduce((a,b)=>a+b,0);pop(`${pl.ps} : ${t}`);hint(`${pl.ps} fait ${t}`);setTimeout(()=>sfx.combo(Math.min(50,t*2)),350);grid();hud();chips();return}
      const bt=best(sc,v);if(bt){pop(`${pl.ps} · ${SAY[bt.k]} ?`);setTimeout(()=>sfx.combo(bt.p),350)}grid();hud();chips()});return}
  /* dés gardés (un joueur, ou le robot juste avant de relancer) : teintés une fois le lancer en cours fini à l'écran */
  if(ev.k==="hold"&&!(iAct(s)&&ev.p===NET.me)){RQ.then(()=>netTint());return}
  if(ev.k==="pick"||((ev.k==="end"||ev.k==="ms")&&ev.last)){const e=ev.k==="pick"?ev:ev.last,who=s.p[e.p];
    if(e.p!==NET.me||!G.netPicked){G.vals=e.v;G.botLast=e.c;NB.court=who.ps;
      if(e.p===NET.me){G.me={...who.sc};G.phase="wait"}else{G.bot={...who.sc};G.phase="bot"}
      hit(e.c,e.pts,e.p===NET.me);pop(e.pts?`${who.ps} +${e.pts} ${SAY[e.c]}`:`${who.ps} raye ${SAY[e.c]}`);grid();paintHud()}
    G.netPicked=false;chips();
    clearTimeout(NET.nxT);NET.nxT=setTimeout(()=>netTurn(),ev.k==="end"?600:ev.k==="ms"?1500:1300);return}
  if(ev.k==="absent"&&ev.p===NET.me&&prev&&!prev.p[NET.me].ab){if(G.phase==="me"){G.phase="wait";say("Trop tard : 30 s sont passées, le robot finit ton tour.",3000,true)}hint("");sfx.miss()}
  if(ev.k==="end")return netTurn();
  netTurn()}
/* mes coups partent au serveur */
const heldVals=()=>rolls().filter(r=>G.locked.has(r.rollId)).map(r=>r.value);
function netRoll(){const tr=G.lastTr;G.lastTr=null;if(G.throws===1)bankAdd(tr);qPush({t:"roll",n:G.throws,v:G.vals.slice(),h:heldVals(),tr:tr||undefined})}
function netHold(){rsend({t:"hold",h:heldVals()})}
function netChoose(k){if(!iAct(NET.s))return;const p=pts(k,G.vals),had=upper(G.me)>=+ST.seuil;G.me[k]=p;G.netPicked=true;
  pop(p?`+${p} ${SAY[k]}`:`${SAY[k]} rayé`);hit(k,p,true);if(!had&&upper(G.me)>=+ST.seuil)setTimeout(()=>{ko("Cases 1 à 6",(window.Wanted?Wanted.word():"Prime")+" +"+ST.prime);sfx.heavy()},500);
  G.phase="wait";grid();paintHud();hud();hint("");qPush({t:"pick",k,n:G.throws,rd:NET.s.rd});ga("enligne_case",{tour:G.turn,case:k,points:p})}
/* ---------- dés des autres joueurs, en 3D ----------
   Celui qui lance enregistre le trajet de ses 5 dés (position + rotation, ~25 images/s) et l'envoie avec son lancer :
   chez les autres, les mêmes dés refont exactement le même lancer. Le robot (lancé par le serveur) n'a pas de téléphone :
   on rejoue un vrai lancer enregistré (lancers.js, ou un des miens) en tournant chaque dé sur lui-même dès le départ
   pour qu'il retombe sur la face tirée par le serveur. Les valeurs viennent toujours du hasard (dés physiques ou serveur).
   Faces du dé du thème « yams » (repère du dé) : 1 = −Y, 6 = +Y, 2 = +Z, 5 = −Z, 3 = −X, 4 = +X. */
const NORMAL={1:[0,-1,0],6:[0,1,0],2:[0,0,1],5:[0,0,-1],3:[-1,0,0],4:[1,0,0]};
const qrot=(q,v)=>{const[x,y,z]=v,tx=2*(q[1]*z-q[2]*y),ty=2*(q[2]*x-q[0]*z),tz=2*(q[0]*y-q[1]*x);return[x+q[3]*tx+(q[1]*tz-q[2]*ty),y+q[3]*ty+(q[2]*tx-q[0]*tz),z+q[3]*tz+(q[0]*ty-q[1]*tx)]};
const qmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const qnorm=q=>{const n=Math.hypot(...q)||1;return q.map(x=>x/n)};
/* face du dessus d'un dé orienté par q */
function upFace(q){let best=0,bv=-2;for(const f of[1,2,3,4,5,6]){const y=qrot(q,NORMAL[f])[1];if(y>bv){bv=y;best=f}}return best}
/* rotation (dans le repère du dé) qui amène la normale u sur v (faces d'un cube : 0°, 90° ou 180°) */
function qFromTo(u,v){const d=u[0]*v[0]+u[1]*v[1]+u[2]*v[2];if(d>.99)return[0,0,0,1];
  if(d<-.99){const ax=Math.abs(u[0])<.5?[1,0,0]:[0,1,0];return[ax[0],ax[1],ax[2],0]}
  const c=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],s=Math.SQRT1_2;return[c[0]*s,c[1]*s,c[2]*s,s]}
const byId=(a,b)=>a.config.rollId-b.config.rollId;
const dq=d=>{const q=d.mesh.rotationQuaternion;return[q.x,q.y,q.z,q.w]};
/* taille du tapis en unités du monde 3D (les téléphones n'ont pas tous la même largeur) */
function dims(){const p=peek();if(!p)return{};const m=p.scene.getTransformMatrix().m,cv=p.canvas,W=cv.clientWidth,H=cv.clientHeight;
  const pr=(x,y,z)=>{const X=x*m[0]+y*m[4]+z*m[8]+m[12],Y=x*m[1]+y*m[5]+z*m[9]+m[13],w=x*m[3]+y*m[7]+z*m[11]+m[15];return[(X/w+1)/2*W,(1-Y/w)/2*H]};
  const a=pr(0,0,0),b=pr(1,0,0);return{w:W,h:H,k:Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])*100)/100}}
const half=d=>d&&d.k?[Math.max(1,(d.w/2-62)/d.k),Math.max(1,(d.h/2-62)/d.k)]:null;
/* enregistrement de mon lancer */
let REC=null;
function recStart(){if(CH!==4)return;recStop();const p=peek();if(!p)return;REC={f:[],p,t0:performance.now()};REC.o=p.scene.onAfterRenderObservable.add(()=>recFrame(false))}
function recFrame(force){const R=REC;if(!R)return;const t=Math.round(performance.now()-R.t0),L=R.f[R.f.length-1];
  if(!force&&(t>6000||L&&t-L[0]<38))return;const ds=live().sort(byId);if(ds.length!==5)return;
  const fr=[t];ds.forEach(d=>{const o=d.mesh.position,q=d.mesh.rotationQuaternion;fr.push(Math.round(o.x*100),Math.round(o.y*100),Math.round(o.z*100),Math.round(q.x*1e3),Math.round(q.y*1e3),Math.round(q.z*1e3),Math.round(q.w*1e3))});
  if(L&&L[0]>=t)R.f.pop();R.f.push(fr)}
function recStop(){const R=REC;if(!R)return null;try{R.p.scene.onAfterRenderObservable.remove(R.o)}catch(e){}recFrame(true);REC=null;
  return R.f.length>1?{f:R.f,...dims()}:null}
/* un lancer où les 5 dés sont partis sert ensuite de modèle pour le robot */
const BANK=[];
function bankAdd(tr){if(!tr||tr.f.length<3)return;const a=tr.f[0],z=tr.f[tr.f.length-1];
  for(let j=0;j<5;j++){const o=1+7*j;if(Math.hypot(a[o]-z[o],a[o+2]-z[o+2])<30)return}BANK.push(tr);if(BANK.length>16)BANK.shift()}
function bank(){const seed=window.YAMS_LANCERS||[];return BANK.length?BANK.concat(seed):seed}
function loadSeed(){if(window.YAMS_LANCERS||loadSeed.on)return;loadSeed.on=1;const s=document.createElement("script");s.src="story/lancers.js";s.async=true;document.head.appendChild(s)}
/* le tapis doit avoir ses 5 dés (premier lancer invisible si besoin) */
let RQ=Promise.resolve();NET.slots=null;NET.still=[0,0,0,0,0];
async function ready3d(){const b=await initDice();if(!b)return null;try{await inflight}catch(e){}if(live().length===5&&!NET.fresh)return b;NET.fresh=false;
  const d=$("#sdice");d.style.visibility="hidden";G.busy=true;try{try{b.clear()}catch(e){}await b.roll("5dpip")}catch(e){}finally{G.busy=false;d.style.visibility=""}
  NET.slots=live().sort(byId).map(x=>upFace(dq(x)));NET.still=[0,0,0,0,0];return b}
const play3d=mk=>(RQ=RQ.then(async()=>{const b=await ready3d();if(!b||!NET.open)return;const job=mk();if(job)await anim(job)}).catch(e=>console.warn("dés 3D",e)));
function trackOf(tr,j){const o=1+7*j;return tr.f.map(fr=>[fr[0],fr[o]/100,fr[o+1]/100,fr[o+2]/100,fr[o+3]/1e3,fr[o+4]/1e3,fr[o+5]/1e3,fr[o+6]/1e3])}
function scaleOf(tr){const a=half(tr),b=half(dims());return a&&b?[b[0]/a[0],b[1]/a[1]]:[1,1]}
/* lancer d'un autre joueur : tel quel */
function jobHuman(tr){const[sx,sz]=scaleOf(tr),tracks=[0,1,2,3,4].map(j=>({i:j,fr:trackOf(tr,j),R:null}));
  return{tracks,sx,sz,after(){NET.slots=tracks.map(t=>upFace(qnorm(t.fr[t.fr.length-1].slice(4))));
    NET.still=tracks.map(t=>{const a=t.fr[0],z=t.fr[t.fr.length-1];return Math.hypot(a[1]-z[1],a[3]-z[3])<.05?1:0})}}}
/* lancer du robot (ou reprise) : un vrai lancer enregistré, chaque dé tourné pour finir sur la valeur tirée par le serveur */
function jobBank(vals,held){const B=bank();const ms=live().sort(byId);if(!B.length||ms.length!==5)return null;
  const slots=NET.slots||ms.map(d=>upFace(dq(d))),stat=[],used=new Set();
  (held||[]).forEach(v=>{let i=slots.findIndex((x,k)=>x===v&&!used.has(k)&&NET.still[k]);if(i<0)i=slots.findIndex((x,k)=>x===v&&!used.has(k));if(i>=0){used.add(i);stat.push(i)}});
  const movers=[0,1,2,3,4].filter(i=>!used.has(i)),left=vals.slice();stat.forEach(i=>{const k=left.indexOf(slots[i]);if(k>=0)left.splice(k,1)});
  const sp=stat.map(i=>[ms[i].mesh.position.x,ms[i].mesh.position.z]);
  /* le modèle et les dés du modèle qui passent le plus loin des dés gardés */
  let pick=null;B.slice().sort(()=>Math.random()-.5).slice(0,10).forEach(tr=>{const[sx,sz]=scaleOf(tr),last=tr.f[tr.f.length-1];
    const ds=[0,1,2,3,4].map(j=>{const o=1+7*j;let dmin=99;tr.f.forEach((fr,n)=>{if(n%2)return;sp.forEach(([x,z])=>{dmin=Math.min(dmin,Math.hypot(fr[o]/100*sx-x,fr[o+2]/100*sz-z))})});return{j,dmin}})
      .sort((a,b)=>b.dmin-a.dmin).slice(0,movers.length);const sc=ds.length?Math.min(...ds.map(d=>d.dmin)):99;
    if(!pick||sc>pick.sc)pick={tr,ds,sc,sx,sz}});
  if(!pick)return null;
  const tracks=movers.map((i,n)=>{const fr=trackOf(pick.tr,pick.ds[n].j),qf=qnorm(fr[fr.length-1].slice(4)),want=left[n]||1;
    return{i,fr,R:qFromTo(NORMAL[want],NORMAL[upFace(qf)])}});
  return{tracks,sx:pick.sx,sz:pick.sz,after(){const s2=slots.slice();tracks.forEach((t,n)=>{s2[t.i]=left[n]||1});NET.slots=s2;NET.still=[0,1,2,3,4].map(i=>used.has(i)?1:0)}}}
/* lecture : on pose chaque dé image par image (interpolé), le moteur ne simule rien.
   Le temps avance d'au plus 100 ms par image : si le téléphone saute des images, le dé ralentit au lieu de sauter en avant.
   Un lancer « posé » (recalage) ou dépassé par un lancer plus récent va directement à sa position finale. */
const snap=j=>{if(j)j.snap=true;return j};
function anim(job){const p=peek(),ms=live().sort(byId);if(!p||ms.length!==5)return Promise.resolve();
  const dur=Math.max(...job.tracks.map(t=>t.fr[t.fr.length-1][0]));if(!job.snap){rattle();NET.nAnim++}
  return new Promise(res=>{let t=0,last=performance.now();const step=()=>{const now=performance.now();t+=Math.min(100,now-last);last=now;
    if(job.snap||(job.g!=null&&job.g!==NET.rollGen))t=dur;
    job.tracks.forEach(tr=>{const m=ms[tr.i].mesh,f=tr.fr;let a=0;while(a<f.length-2&&f[a+1][0]<=t)a++;const A=f[a],Bf=f[Math.min(a+1,f.length-1)],u=Bf[0]>A[0]?Math.min(1,Math.max(0,(t-A[0])/(Bf[0]-A[0]))):1;
      const L=k=>A[k]+(Bf[k]-A[k])*u;m.position.set(L(1)*job.sx,L(2),L(3)*job.sz);
      let q=[A[4],A[5],A[6],A[7]],q2=[Bf[4],Bf[5],Bf[6],Bf[7]];if(q[0]*q2[0]+q[1]*q2[1]+q[2]*q2[2]+q[3]*q2[3]<0)q2=q2.map(x=>-x);
      q=qnorm(q.map((x,k)=>x+(q2[k]-x)*u));if(tr.R)q=qmul(q,tr.R);m.rotationQuaternion.set(q[0],q[1],q[2],q[3])});
    try{p.scene.render()}catch(e){}
    if(t<dur&&NET.open)requestAnimationFrame(step);else{job.after();netTint();res()}};step()})}
/* teintes : dés gardés en bleu, combinaison en or (comme sur son téléphone) */
function netTint(){const s=NET.s,ms=live().sort(byId);if(!s||ms.length!==5||iAct(s)&&G.phase==="me")return;const sl=NET.slots||[];
  const held=new Set(),hv=(s.h||[]).slice();[1,0].forEach(pref=>{for(let i=0;i<5;i++){if(held.has(i)||!!NET.still[i]!==!!pref)continue;const k=hv.indexOf(sl[i]);if(k>=0){hv.splice(k,1);held.add(i)}}});
  const win=new Set(),pl=s.p[s.cur],bt=s.th&&pl?best(pl.sc,s.v):null;if(bt){const u=UPPER.find(x=>x[0]===bt.k);for(let i=0;i<5;i++)if(!u||sl[i]===u[2])win.add(i)}
  ms.forEach((d,i)=>tint(d,held.has(i)?"on":win.has(i)&&s.th?"win":"base"));const p=peek();let n=0;const f=()=>{try{p.scene.render()}catch(e){}if(++n<6)requestAnimationFrame(f)};f()}
/* tête d'un joueur dans l'en-tête : à 2, les deux têtes de l'écran de combat ; à 3 ou 4, celles de l'en-tête à plusieurs */
const pfOf=i=>NP().length>2?root.querySelector(`#sChips .spf[data-i="${i}"]`):$(i===NET.me?"#sPfMe":"#sPfB");
const ringOff=keep=>root.querySelectorAll(".spf.cur").forEach(e=>{if(e!==keep)e.classList.remove("cur","hot")});
/* chrono du tour : anneau autour de la tête du joueur qui a la main, qui se vide ; orange sous 10 s */
function netTick(){const s=NET.s,off=$("#sNetOff");if(off)off.hidden=!netLag();
  const cur=s&&s.ph==="play"&&G.phase!=="vs"&&G.phase!=="draw"&&G.phase!=="ready"&&!s.p[s.cur].ab?pfOf(s.cur):null;ringOff(cur);if(!cur)return;
  const tot=TURN+(s.ext?BONUS:0),left=Math.max(0,Math.min(tot,s.dl-sNow()));
  cur.classList.add("cur");cur.classList.toggle("hot",left<10000);cur.style.setProperty("--t",(left/tot*360)+"deg")}
/* il a joué pendant ses 30 s : + 20 s (une fois par tour), petit « +20 s » en haut du tapis */
let bonusT=0;function bonusFx(){const e=$("#sNetB");clearTimeout(bonusT);e.hidden=true;void e.offsetWidth;e.hidden=false;bonusT=setTimeout(()=>{e.hidden=true},1600)}
/* à 3 ou 4 joueurs : le même en-tête qu'à 2 (tête, jauge, pseudo), en plus serré. Moi à gauche, puis les autres dans l'ordre des tours, « Tour » au centre. */
function chips(){const el=$("#sChips");if(!el)return;const s=NET.s;oppAb();reactKey();if(!s||s.p.length<3){el.hidden=true;return}el.hidden=false;
  const n=s.p.length,ord=s.p.map((_,k)=>(NET.me+k)%n),nl=n>3?2:1; /* de gauche à droite dans l'ordre des tours, en partant de moi */
  const unit=(i,r)=>{const p=s.p[i],m=moodOf(i),gone=!p.bot&&(p.ab||!p.on),
      side=`<div class="sside${r?" r":""}"><div class="shp"><i style="${gaugeCss(p.tot)}"></i><b>${p.tot}</b></div><div class="snm sark">${E(p.ps)}</div></div>`,
      pf=`<div class="spf${i===s.cur&&s.ph==="play"?" on":""}${gone?" ab":""}${m?" rx":""}${m==="cache"?" dip":""}" data-i="${i}">${avSvg(p.av,34,p.ps,m)}${gone?`<small>${p.ab?"robot":"hors ligne"}</small>`:""}</div>`;
    return`<div class="su${i===NET.me?" me":""}">${r?side+pf:pf+side}</div>`};
  el.innerHTML=`<div class="sgrp${nl>1?" s":""}">${ord.slice(0,nl).map(i=>unit(i)).join("")}</div><div class="stimer"><small>${s.ms?"Mort subite":"Tour"}</small><b class="sark">${s.ms?"":Math.min(13,s.rd)}</b></div><div class="sgrp s">${ord.slice(nl).map(i=>unit(i,1)).join("")}</div>`;
  netTick();if(PEEK!=null)peekCard()}
/* à 2 joueurs : l'adversaire remplacé par le robot (ou hors ligne) a son avatar grisé, avec « robot » dessous */
function oppAb(){const pf=$("#sPfB");if(!pf||!root||!root.classList.contains("net"))return;const o=NET.s&&opp(),ab=!!(o&&!o.bot&&o.ab),off=!!(o&&!o.bot&&!o.ab&&!o.on);
  pf.classList.toggle("ab",ab||off);let t=pf.querySelector("small");
  if(ab||off){if(!t){t=document.createElement("small");pf.appendChild(t)}t.textContent=ab?"robot":"hors ligne"}else if(t)t.remove()}
/* revenu après une absence : bouton pour reprendre la main */
function backBar(){const b=$("#sBackNet"),s=NET.s,pl=s&&s.p[NET.me];const show=!!(pl&&pl.ab&&!pl.left&&s.ph==="play");b.hidden=!show;
  if(!show)NET.wantBack=false;const bt=b.querySelector("button");if(bt)bt.textContent=NET.wantBack?"Reprise…":"Reprendre la partie"}
function netEnd(){if(G.phase==="end")return;G.phase="end";clearInterval(NET.timer);ringOff();$("#sNetOff").hidden=true;NET.out=[];NET.wantBack=false;
  const s=NET.s,rank=(s.ev&&s.ev.rank&&s.ev.rank.length?s.ev.rank:s.p.map((_,i)=>i).sort((a,b)=>s.p[b].tot-s.p[a].tot)),place=rank.indexOf(NET.me),stay=s.p.filter(x=>!x.bot&&!x.left),top=stay.length?Math.max(...stay.map(x=>x.tot)):-1,mine=s.p[NET.me],won=s.msw!=null?s.msw===NET.me&&!(s.ev&&s.ev.abandon):!mine.left&&mine.tot===top&&!(s.ev&&s.ev.abandon);
  /* saison Wanted : mort subite (msr = total du lancer de chaque ex æquo) et primes (pr = avant / après, calculées par le serveur) */
  const msr=s.ev&&s.ev.msr||null,msw=s.msw,pr=s.pr&&s.pr[NET.me]||null;
  const msTxt=msw==null||!msr?"":won?`Égalité à ${top}, tu gagnes la mort subite <b>${msr[msw]}</b> à <b>${Math.max(...Object.keys(msr).filter(k=>+k!==msw).map(k=>msr[k]))}</b>.`
    :msr[NET.me]!=null?`Égalité à ${top}, ${E(s.p[msw].ps)} gagne la mort subite <b>${msr[msw]}</b> à <b>${msr[NET.me]}</b>.`:"";
  const prTxt=!pr?"":pr.n>pr.a?`<p class="nbt">${window.Wanted?Wanted.star():""}Prime encaissée +${pr.n-pr.a} <small>· ta prime : ${pr.n}</small></p>`
    :pr.n<pr.a?`<p class="nbt down">${window.Wanted?Wanted.star():""}−${pr.a-pr.n} <small>· ta prime baisse à ${pr.n}</small></p>`
    :won?`<p class="nbt"><small>Tes adversaires n'avaient plus de prime à encaisser.</small></p>`:`<p class="nbt down"><small>Ta prime est à 0 : elle remonte de 1 par jour jusqu'à 3.</small></p>`;
  /* saison de Noël : une vraie partie en ligne (au moins 2 joueurs) enlève tes points bruts au Faux Père Noël, envoyés par ton téléphone */
  const nh=window.Noel&&(s.h0||0)>=2&&!(s.ev&&s.ev.abandon)&&!mine.left?Noel.onlineHit(NET.room,mine.tot,mine.ps):null;
  saveRoom(null);busy();paintHud();chips();hud();hint("");say("");
  ga("enligne_partie_fin",{joueurs:s.p.length,place:place+1,score:s.p[NET.me].tot,abandon:s.ev&&s.ev.abandon?"oui":"non"});
  ko(won?"Victoire":"Fin de partie",won?"K.O. !":(place+1)+(place?"e":"er"));if(won)sfx.ko();else sfx.heavy();
  mus.stop(.8);setTimeout(()=>{if(G.phase==="end")mus.play(won?"victoire":"defaite")},700);
  /* primes : l'étoile passe des perdants au gagnant (sur les têtes du haut), puis le volet de fin */
  const headEl=i=>s.p.length>2?document.querySelector(`#sChips .spf[data-i="${i}"]`):document.querySelector(i===NET.me?"#sPfMe":"#sPfB");
  const passP=s.pr&&window.Wanted&&!(s.ev&&s.ev.abandon)?new Promise(r=>setTimeout(()=>Wanted.pass(s.pr,s.msw!=null?s.msw:rank[0],NET.me,headEl).then(r),700)):Promise.resolve();
  Promise.all([passP,new Promise(r=>setTimeout(r,1800))]).then(()=>{if(G.phase!=="end")return;if(pr&&window.Wanted)Wanted.after(pr.n);modal(`<h3 class="sark">${won?(msw==null&&stay.filter(x=>x.tot===top).length>1?"Égalité !":"Victoire !"):"Perdu…"}</h3>
    <p>${s.ev&&s.ev.abandon?"Partie arrêtée : tout le monde est parti.":msTxt||(won?"Tu as battu tout le monde en ligne.":`Tu finis ${place+1}${place?"e":"er"} sur ${s.p.length}.`)}</p>
    <ol class="nrank">${rank.map((i,k)=>{const p=s.p[i];return`<li${i===NET.me?' class="me"':""}><b>${k+1}</b>${avSvg(p.av,30,p.ps)}<span class="nm">${E(p.ps)}</span><em>${p.tot}${msr&&msr[i]!=null?` <small class="nms">· ${msr[i]}</small>`:""}</em></li>`}).join("")}</ol>
    ${prTxt}
    ${nh?`<p class="nhit"><b>−${nh.degats} PV</b> au Faux Père Noël</p>`:""}
    <p class="srank1" id="nBilan">${(s.h0||0)>=2?"Classement en ligne : mise à jour…":"Partie contre le robot : elle ne compte pas au classement."}</p>
    <button class="sbtn gold" id="nAgain" type="button">Rejouer en ligne</button>${s.ev&&s.ev.abandon?"":`<button class="sbtn" id="nShare" type="button">Partager le résultat</button>`}<button class="sbtn" id="sBack" type="button">Retour au club</button>`,
    m=>{const sh=m.querySelector("#nShare");if(sh)sh.onclick=()=>shareResult(s,rank,sh);if((s.h0||0)>=2)setTimeout(()=>loadNRank(true,()=>bilan()),2500);m.querySelector("#nAgain").onclick=()=>{ga("enligne_rejouer");$("#sModal").hidden=true;netClose();close();setTimeout(quick,300)};m.querySelector("#sBack").onclick=()=>{netClose();close()}})})}
/* partage du résultat d'une partie en ligne : une image avec les joueurs, leurs scores et le nom du vainqueur (+ lien du club) */
async function shareResult(s,rank,btn){
  const old=btn.textContent;btn.disabled=true;btn.textContent="Préparation…";
  try{const blob=await resultImage(s,rank),url=location.origin+location.pathname.replace(/[^/]*$/,""),w=s.p[rank[0]];
    const top=s.p[rank[0]].tot,tie=rank.filter(i=>s.p[i].tot===top).length>1;
    const text=tie?`Égalité au Yam's Club en ligne 🎲 Viens nous départager !`:`${w.ps} remporte la partie en ligne au Yam's Club avec ${top} points 🏆🎲 Viens jouer !`;
    const file=new File([blob],"yams-club-resultat.png",{type:"image/png"});
    if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],text:text+" "+url});ga("enligne_partage",{methode:"image"})}
    else if(navigator.share){await navigator.share({title:"Yam's Club",text,url});ga("enligne_partage",{methode:"texte"})}
    else{const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);ga("enligne_partage",{methode:"image_telechargee"})}
    btn.textContent="Partagé !"}
  catch(e){btn.textContent=e&&e.name==="AbortError"?old:"Partage indisponible"}
  finally{btn.disabled=false;if(window.__yamsApresPartage)window.__yamsApresPartage()}}
function loadImg(src){return new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=src})}
async function resultImage(s,rank){
  const W=1080,H=1350,c=document.createElement("canvas");c.width=W;c.height=H;const x=c.getContext("2d");
  try{await Promise.all(['400 60px "Bungee"','600 40px "Barlow Condensed"','700 40px "Barlow Condensed"'].map(f=>document.fonts.load(f)))}catch(e){}
  const noel=!!(window.Noel&&Noel.visible());
  /* fond : nuit du club, tapis vert au centre, rebord cuir */
  const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,noel?"#0d1230":"#141018");g.addColorStop(1,noel?"#1b1036":"#24160f");x.fillStyle=g;x.fillRect(0,0,W,H);
  if(noel){x.fillStyle="rgba(255,255,255,.75)";for(let i=0;i<90;i++){const r=(i*9301+49297)%233280/233280,q=(i*4021+1301)%7919/7919;x.fillRect(Math.round(r*W),Math.round(q*H),i%7?3:5,i%7?3:5)}}
  const rr=(X,Y,w,h,r)=>{x.beginPath();x.moveTo(X+r,Y);x.arcTo(X+w,Y,X+w,Y+h,r);x.arcTo(X+w,Y+h,X,Y+h,r);x.arcTo(X,Y+h,X,Y,r);x.arcTo(X,Y,X+w,Y,r);x.closePath()};
  x.fillStyle="#5a3218";rr(60,420,W-120,H-580,44);x.fill();x.fillStyle="#1d5a36";rr(84,444,W-168,H-628,30);x.fill();
  x.setLineDash([14,10]);x.strokeStyle="rgba(244,225,190,.55)";x.lineWidth=3;rr(72,432,W-144,H-604,38);x.stroke();x.setLineDash([]);
  const logo=await loadImg(noel?"logo-noel.webp":"logo-yams-club.webp");if(logo){const lw=440,lh=lw*logo.height/logo.width;x.drawImage(logo,(W-lw)/2,34,lw,lh)}
  const top=s.p[rank[0]].tot,tie=rank.filter(i=>s.p[i].tot===top).length>1,ark=(t,X,Y,sz,al)=>{x.font=`400 ${sz}px "Bungee",sans-serif`;x.textAlign=al||"center";x.lineJoin="round";
    x.lineWidth=10;x.strokeStyle="#4a1404";x.strokeText(t,X,Y+8);x.fillStyle="#c4320a";x.fillText(t,X,Y+6);x.strokeText(t,X,Y);x.fillStyle="#ffd64a";x.fillText(t,X,Y)};
  const fit=(t,max,sz)=>{x.font=`400 ${sz}px "Bungee",sans-serif`;while(sz>40&&x.measureText(t).width>max){sz-=4;x.font=`400 ${sz}px "Bungee",sans-serif`}return sz};
  const t1=tie?"ÉGALITÉ !":"VICTOIRE DE",t2=tie?"":String(s.p[rank[0]].ps).toUpperCase();
  if(tie)ark(t1,W/2,330,96);else{ark(t1,W/2,262,56);ark(t2,W/2,360,fit(t2,W-160,88))}
  /* joueurs */
  const n=rank.length,zone=H-628-60,rowH=Math.min(190,zone/n),y0=444+30+(zone-rowH*n)/2;
  for(let k=0;k<n;k++){const p=s.p[rank[k]],Y=y0+k*rowH,win=p.tot===top;
    x.fillStyle=win?"rgba(255,214,74,.2)":"rgba(0,0,0,.28)";rr(120,Y,W-240,rowH-22,22);x.fill();if(win){x.strokeStyle="rgba(255,214,74,.75)";x.lineWidth=4;rr(120,Y,W-240,rowH-22,22);x.stroke()}
    const cy=Y+(rowH-22)/2;x.textAlign="left";x.font='400 52px "Bungee",sans-serif';x.fillStyle=win?"#ffd64a":"#c8b48f";x.fillText(String(k+1),150,cy+19);
    const av=p.av&&window.YamsAvatar?YamsAvatar.svg(p.av,110):"",A=Math.min(110,rowH-50);
    const im=av?await loadImg("data:image/svg+xml;charset=utf-8,"+encodeURIComponent(av)):null;
    if(im){x.imageSmoothingEnabled=false;x.drawImage(im,220,cy-A/2,A,A)}else{x.fillStyle="rgba(255,255,255,.14)";rr(220,cy-A/2,A,A,16);x.fill();x.fillStyle="#eadfc8";x.textAlign="center";x.font=`600 ${A*.5}px "Barlow Condensed",sans-serif`;x.fillText(String(p.ps||"?")[0].toUpperCase(),220+A/2,cy+A*.18)}
    x.textAlign="left";x.fillStyle=win?"#fff":"#eadfc8";let fs=58;x.font=`700 ${fs}px "Barlow Condensed",sans-serif`;let nm=String(p.ps||"");while(x.measureText(nm).width>W-240-220-A-200&&nm.length>3)nm=nm.slice(0,-2)+"…";
    x.fillText(nm+(p.bot?" 🤖":""),220+A+28,cy+20);
    x.textAlign="right";x.font='400 64px "Bungee",sans-serif';x.fillStyle=win?"#ffd64a":"#f4efe3";x.fillText(String(p.tot),W-150,cy+24)}
  x.textAlign="center";x.font='600 34px "Barlow Condensed",sans-serif';x.fillStyle="#eadfc8";x.fillText("PARTIE EN LIGNE · REJOINS LE CLUB ET VIENS JOUER",W/2,H-86);
  x.font='700 32px "Barlow Condensed",sans-serif';x.fillStyle="#ffd64a";x.fillText(location.host+location.pathname.replace(/[^/]*$/,""),W/2,H-34);
  return await new Promise(r=>c.toBlob(r,"image/png"))}
function netClose(){logReset();clearInterval(NET.timer);clearTimeout(NET.nxT);NET.open=false;NET.out=[];NET.outKey="";NET.wantBack=false;const w=NET.ws;NET.ws=null;NET.room=null;NET.s=null;saveRoom(null);try{w&&w.close()}catch(e){}
  clearInterval(NET.ping);const pf=$("#sPfB");if(pf){pf.classList.remove("ab");const t=pf.querySelector("small");if(t)t.remove()}
  if(root){root.classList.remove("net","multi");ringOff();reactOff();$("#sdice").style.visibility="";$("#sChips").hidden=true;$("#sNetB").hidden=true;$("#sNetOff").hidden=true;$("#sBackNet").hidden=true;$("#sVs").className="svs off"}busy()}
/* ---------- réactions : chambrer, bravo, se vanter, ou un mot libre ----------
   Touche dans le rebord du bas du tapis → volet léger (on voit le plateau dessous) : la conversation en haut, les 12 phrases,
   un champ libre (40 caractères). En salle d'attente : la conversation à l'écran, 3 phrases de l'attente. Le serveur relaie
   à la salle (une réaction toutes les 5 s par joueur), rien n'est gardé côté serveur. Chez tout le monde : bulle sous la tête
   du joueur, qui change d'expression. « Couper les réactions » (clé yamsReactions) masque celles des autres sur ce téléphone.
   La conversation (NET.log) reste sur le téléphone, de la salle d'attente à la fin de la partie : 50 lignes au plus. */
const REACT_KEY="yamsReactions",REACT_MS=5000,REACT_LEN=40,REACT_SHOW=2600,LOG_MAX=50;
/* [texte, humeur de la tête] : l'ordre donne le numéro envoyé au serveur (ne pas le changer sans REACT_N dans auth/src/online.js).
   Les 3 premières colonnes (12 phrases) en partie, la 4e (3 phrases, numéros 12 à 14) en salle d'attente. */
const REACTS=[["Chambrer",[["Dés pourris ?","clin"],["Mdr","rire"],["Un mouchoir ?","pleure"],["Réveille-toi…","baille"]]],
  ["Bravo",[["Bravo !","sourire"],["Joli coup","clin"],["Chapeau bas","cache"],["Santé !","sourire"]]],
  ["Se vanter",[["Trop facile","lunettes"],["Prends des notes","clin"],["Le talent","lunettes"],["Le roi, c'est moi","couronne"]]],
  ["Attendre",[["On attend un pote","clin"],["On lance ?","sourire"],["J'arrive !","parle"]]]];
const RFLAT=REACTS.flatMap(c=>c[1]),RGAME=REACTS.slice(0,3),rcat=k=>REACTS.findIndex((c,i)=>k<REACTS.slice(0,i+1).reduce((n,x)=>n+x[1].length,0));
const RSEND=`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;
const reactOn=()=>{try{return localStorage.getItem(REACT_KEY)!=="0"}catch(e){return true}};
const moodOf=i=>{const m=NET.mood[i];return m&&m.until>Date.now()?m.m:null};
const reactWait=()=>{if(Date.now()-NET.reactAt<REACT_MS){sfx.miss();return true}return false};
/* ---- la conversation : une ligne par réaction (tous du même côté, du plus ancien au plus récent), plus « … a rejoint la salle » ---- */
function logPush(e){NET.log.push(e);if(NET.log.length>LOG_MAX)NET.log.splice(0,NET.log.length-LOG_MAX);logPaint()}
const logSys=t=>logPush({sys:t});
function logPaint(){const h=NET.log.map(e=>e.sys?`<div class="rl sys">${E(e.sys)}</div>`
    :`<div class="rl${e.me?" me":""}">${avSvg(e.av,18,e.ps)}<span><b>${E(e.me?"Toi":e.ps)}</b>${e.c>=0?`<i class="c${e.c}">${REACTS[e.c][0]}</i>`:""}<br>${E(e.t)}</span></div>`).join("");
  document.querySelectorAll(".rlog").forEach(l=>{if(l.offsetParent===null){l.innerHTML=h;delete l.dataset.seen;return}
    const end=l.scrollHeight-l.scrollTop-l.clientHeight<40;l.innerHTML=h;if(end||!l.dataset.seen){l.scrollTop=l.scrollHeight;l.dataset.seen=1;requestAnimationFrame(()=>{l.scrollTop=l.scrollHeight})}})}
function logReset(){NET.log=[];document.querySelectorAll(".rlog").forEach(l=>{l.innerHTML="";delete l.dataset.seen})}
/* la touche n'apparaît que face à au moins un autre vrai joueur encore dans la partie */
function reactKey(on){const s=NET.s,show=!!(on!==false&&NET.open&&s&&s.p.some((p,i)=>i!==NET.me&&!p.bot&&!p.left)),pn=$("#sRPanel");$("#sRKey").hidden=!show;
  /* ordinateur : le même contenu, ouvert en permanence en bas à droite (affiché par story.css au-delà de 1024 px) */
  if(show&&!pn.firstChild){pn.innerHTML=reactHTML(false);reactBind(pn,()=>{});logPaint()}pn.hidden=!show}
function reactOff(){clearTimeout(NET.rsayT);NET.mood={};reactKey(false);root.querySelectorAll(".spf.rx,.spf.dip").forEach(e=>e.classList.remove("rx","dip"));$("#sRKey").classList.remove("idle");$("#sRPanel").classList.remove("idle");$("#sRSay").classList.add("off");kbLift()}
/* clavier du téléphone : le volet (ou le champ de la salle d'attente) remonte au-dessus */
function kbLift(){const v=window.visualViewport,m=document.getElementById("sModal"),kb=v?Math.max(0,innerHeight-v.height-v.offsetTop):0;if(m)m.style.paddingBottom=!m.hidden&&kb?kb+"px":"";
  const w=wEl&&wEl.querySelector(".nw-write");if(w)w.style.bottom=!w.hidden&&kb?kb+"px":""}
/* la conversation, les 12 phrases (repliées en une ligne qui défile pendant qu'on écrit), le champ libre et « Couper les réactions » :
   dans le volet (téléphone) ou dans le bloc ouvert en permanence (ordinateur) */
function reactHTML(close){let n=0;return`<div class="rlog" aria-live="polite"></div><div class="rcols">${RGAME.map(([t,l],c)=>`<div class="rcol c${c}"><em>${t}</em>${l.map(r=>`<button class="rb" type="button" data-k="${n++}">${r[0]}</button>`).join("")}</div>`).join("")}</div>
  ${close?`<div class="rchips">${RGAME.flatMap((c,ci)=>c[1].map(r=>[r[0],ci])).map(([t,ci],k)=>`<button class="rb c${ci}" type="button" data-k="${k}">${t}</button>`).join("")}</div>`:""}
  <form class="rwrite"><label><input ${close?'id="rTxt" ':""}class="rtxt" type="text" maxlength="${REACT_LEN}" autocomplete="off" enterkeyhint="send" placeholder="Écris ton message…" aria-label="Ton message"><span class="rcnt">0/${REACT_LEN}</span></label>
    <button class="sbtn gold" type="submit" aria-label="Envoyer">${RSEND}</button></form>
  <div class="rfoot"><button ${close?'id="rMute" ':""}class="rmute" type="button"></button>${close?`<button class="rmute rclose" id="sStay" type="button">Fermer</button>`:""}</div>`}
function reactBind(m,shut){const inp=m.querySelector(".rtxt"),cnt=m.querySelector(".rcnt"),mute=m.querySelector(".rmute"),label=()=>{mute.textContent=reactOn()?"Couper les réactions":"Réactiver les réactions"};label();
  m.querySelectorAll(".rcols,.rchips").forEach(x=>x.onclick=e=>{const b=e.target.closest("[data-k]");if(b&&!reactWait()){reactSend({k:+b.dataset.k});shut()}});
  m.querySelector(".rwrite").onsubmit=e=>{e.preventDefault();const x=inp.value.trim();if(x&&!reactWait()){reactSend({x});inp.value="";cnt.textContent="0/"+REACT_LEN;shut()}};
  inp.oninput=()=>{cnt.textContent=inp.value.length+"/"+REACT_LEN};
  /* téléphone : pendant qu'on écrit, les phrases se replient et la conversation prend la place */
  if(!DESK.matches){inp.onfocus=()=>{m.classList.add("typing");logPaint()};inp.onblur=()=>setTimeout(()=>{if(document.activeElement!==inp)m.classList.remove("typing")},150)}
  mute.onclick=()=>{const on=!reactOn();try{localStorage.setItem(REACT_KEY,on?"1":"0")}catch(e){}ga(on?"enligne_reactions_reactivees":"enligne_reactions_coupees");document.querySelectorAll(".rmute:not(.rclose)").forEach(x=>{x.textContent=on?"Couper les réactions":"Réactiver les réactions"})};
  const st=m.querySelector("#sStay");if(st)st.onclick=shut}
function reactOpen(){if(reactWait())return;
  modal(reactHTML(true),m=>reactBind(m,reactShut));$("#sModal").classList.add("rx");logPaint()}
function reactShut(){const a=document.activeElement;if(a&&a.blur&&$("#sModal").contains(a))a.blur();$("#sModal").hidden=true;$("#sModal").classList.remove("rx");kbLift()}
function reactSend(o){if(!rsend({t:"react",...o}))return;NET.reactAt=Date.now();
  const idle=document.querySelectorAll("#sRKey,#sRPanel,.nwait .nw-talk,.nwait .nw-write");idle.forEach(x=>x.classList.add("idle"));setTimeout(()=>idle.forEach(x=>x.classList.remove("idle")),REACT_MS);
  ga("enligne_reaction",o.k!=null?{type:REACTS[rcat(o.k)][0],phrase:RFLAT[o.k][0]}:{type:"Mot libre"})}
/* tête d'un joueur redessinée avec son humeur du moment (ou revenue à la normale) ; « cache » : elle plonge dans son cadre */
function faceOf(i){const p=NP()[i],m=moodOf(i);if(!p)return;
  if(!NET.open){const st=wEl&&wEl.querySelector(`.nw-seat[data-i="${i}"]`);if(st){st.querySelector(".nav").outerHTML=avSvg(p.av,56,p.ps,m);st.classList.toggle("rx",!!m)}return}
  const pf=pfOf(i);if(!pf)return;const h=pf.querySelector(".nav:not(.ini),.av");
  if(h&&p.av&&window.YamsAvatar)h.innerHTML=YamsAvatar.svg(p.av,34,m);pf.classList.toggle("rx",!!m);pf.classList.toggle("dip",m==="cache")}
/* réaction reçue (la mienne aussi, renvoyée par le serveur) : une ligne dans la conversation, bulle sous la tête du joueur et expression, 2,6 s */
function reactShow(m){const p=NP()[m.p],waiting=!NET.open&&NET.s&&NET.s.ph==="wait";if(!p||!NET.open&&!waiting||m.p!==NET.me&&!reactOn())return;
  const r=m.k!=null?RFLAT[m.k]:[String(m.x||"").slice(0,REACT_LEN),"parle"];if(!r||!r[0])return;
  logPush({ps:p.ps,av:p.av,me:m.p===NET.me,t:r[0],c:m.k!=null?rcat(m.k):-1});
  NET.mood[m.p]={m:r[1],until:Date.now()+REACT_SHOW};faceOf(m.p);setTimeout(()=>{if(NET.open||NET.s&&NET.s.ph==="wait")faceOf(m.p)},REACT_SHOW+50);
  if(m.p!==NET.me)sfx.light();
  if(waiting){const b=wEl.querySelector(".nw-rsay"),st=wEl.querySelector(`.nw-seat[data-i="${m.p}"]`),box=wEl.querySelector(".nw-box");if(!st)return;
    b.querySelector("p").innerHTML=`${E(m.p===NET.me?"Toi":p.ps)} : <b>${E(r[0])}</b>`;b.classList.remove("off");
    const z=box.getBoundingClientRect(),h=st.querySelector(".nav").getBoundingClientRect(),x=h.left+h.width/2-z.left,w=b.offsetWidth,l=Math.max(0,Math.min(x-24,z.width-w));
    b.style.top=(h.bottom-z.top+10)+"px";b.style.left=l+"px";b.style.setProperty("--ax",Math.max(6,Math.min(x-l-9,w-24))+"px");
    clearTimeout(NET.rsayT);NET.rsayT=setTimeout(()=>b.classList.add("off"),REACT_SHOW);return}
  const b=$("#sRSay"),pf=pfOf(m.p);b.querySelector("p").innerHTML=`${E(p.ps)} : <b>${E(r[0])}</b>`;b.classList.remove("off");
  /* la bulle se cale sous la tête : sa pointe vise le milieu de l'avatar, sans sortir du tapis */
  if(pf){const z=$("#sZone").getBoundingClientRect(),h=pf.getBoundingClientRect(),x=h.left+h.width/2-z.left,w=b.offsetWidth;
    /* ordinateur : les cartes joueur sont de chaque côté du tapis, la bulle sort juste sous la carte de celui qui parle */
    const desk=DESK.matches,l=desk?(h.left<z.left?h.left-z.left:h.right-z.left-w):Math.max(12,Math.min(x-24,z.width-12-w));
    b.style.top=desk?(h.bottom-z.top+12)+"px":"";b.style.left=l+"px";b.style.setProperty("--ax",Math.max(6,Math.min(x-l-9,w-24))+"px")}
  clearTimeout(NET.rsayT);NET.rsayT=setTimeout(()=>b.classList.add("off"),REACT_SHOW)}

/* pour les tests automatiques : image de partage d'un résultat en ligne */
try{window.__yamsResultImg=resultImage}catch(e){}
/* lecture seule pour les tests automatiques : dernier état reçu du serveur */
try{Object.defineProperty(window,"__yamsNet",{get:()=>NET.s?JSON.parse(JSON.stringify({room:NET.room,out:NET.out.length,lag:netLag(),th:NET.s.th,ext:NET.s.ext,v:NET.s.v,cur:NET.s.cur,me:NET.me,ev:NET.s.ev&&{k:NET.s.ev.k,v:NET.s.ev.v},nAnim:NET.nAnim})):null})}catch(e){}
function netQuit(){modal(`<h3 class="sark">Quitter la partie ?</h3><p>Le robot jouera à ta place jusqu'à la fin de la partie.</p>
  <button class="sbtn red" id="sLeave" type="button">Quitter la partie</button><button class="sbtn" id="sStay" type="button">Continuer la partie</button>`,
  m=>{m.querySelector("#sStay").onclick=()=>{$("#sModal").hidden=true};m.querySelector("#sLeave").onclick=()=>{ga("enligne_abandon",{tour:G.turn});rsend({t:"leave"});setTimeout(()=>{netClose();close()},150)}})}

/* ---------- bloc sur l'accueil ---------- */
const netHTML=()=>netOn()?`<div class="storybox net" id="netBox"><span class="nb-beta">Bêta</span><div class="nb-ic" aria-hidden="true">${[0,1,2,3].map(i=>`<i style="--i:${i}"></i>`).join("")}</div>
  <small>En ligne · <i class="nb-dot"></i><span id="netN"></span></small><h2>Partie rapide</h2>
  <p>De 2 à 4 joueurs, tours de 30 s. On lance quand tout le monde est prêt.</p>
  <button id="netGo" type="button">Trouver des adversaires</button><div id="netRank">${nRankBox()}</div></div>`:"";
window.netBind=()=>{const b=document.getElementById("netGo");if(b)b.onclick=e=>{e.stopPropagation();quick()};paintN();lobby();loadNRank();bindNRank()};
/* ---------- classement en ligne : victoires / défaites, meilleur score en avant ----------
   classement_enligne/{uid} = {pseudo,victoires,defaites,parties,record}, écrit par le serveur à la fin de chaque partie
   (au moins 2 joueurs humains). Trié par victoires, puis le moins de défaites, puis le record. */
let NRANK=null,nrAt=0,nrBusy=false;
function loadNRank(force,then){if(typeof DB==="undefined"||!DB||nrBusy)return;if(!force&&Date.now()-nrAt<60000)return;nrBusy=true;nrAt=Date.now();
  DB.collection("classement_enligne").orderBy("parties","desc").limit(200).get().then(q=>{
    NRANK=q.docs.map(d=>{const x=d.data()||{};return{u:d.id,p:String(x.pseudo||"").slice(0,30),v:Math.max(0,x.victoires|0),d:Math.max(0,x.defaites|0),r:Math.max(0,Math.min(1200,x.record|0)),
      pm:Number.isInteger(x.prime)?x.prime:null,pa:typeof x.primeAt==="string"?x.primeAt:null,sk:typeof x.primeS==="string"?x.primeS:null}}) /* primes : saison Wanted (wanted.js) */
      .filter(x=>x.p).sort((a,b)=>b.v-a.v||a.d-b.d||b.r-a.r);
    if(typeof window.avNeed==="function")window.avNeed(NRANK.map(x=>x.p),paintNRank);paintNRank();if(then)then()}).catch(()=>{}).then(()=>{nrBusy=false})}
const nrRow=(x,i,u)=>`<li${x.u===u?' class="me"':""}><b>${i+1}</b>${typeof window.avHead==="function"?window.avHead(x.p):""}<span>${E(x.p)}</span><i class="nr-vd">${x.v} V · ${x.d} D</i><em title="Meilleur score">★ ${x.r}</em></li>`;
function nRankBox(){if(!NRANK||!NRANK.length)return"";const u=myUid(),i=u?NRANK.findIndex(x=>x.u===u):-1;
  return`<div class="sb-rank nr" id="netRankBox" role="button" tabindex="0" aria-label="Voir tout le classement en ligne"><span class="sb-rt">Classement en ligne</span>
  <ol>${NRANK.slice(0,3).map((x,k)=>nrRow(x,k,u)).join("")}${i>3?'<li class="gap">…</li>':""}${i>2?nrRow(NRANK[i],i,u):""}</ol><span class="sb-more">Voir tout →</span></div>`}
function paintNRank(){const el=document.getElementById("netRank");if(el){el.innerHTML=nRankBox();bindNRank()}if(window.Wanted&&Wanted.on())Wanted.refresh();
  const sh=document.getElementById("netRankAll");if(sh)openNRank()}
function bindNRank(){const rk=document.getElementById("netRankBox");if(!rk)return;rk.onclick=e=>{e.stopPropagation();openNRank();loadNRank(true)};
  rk.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();rk.click()}}}
function openNRank(){if(typeof openSheet!=="function")return;const u=myUid();
  const body=!NRANK?`<p class="hint">Chargement…</p>`:!NRANK.length?`<p class="hint">Personne n'a encore fini de partie en ligne. Lance une partie rapide !</p>`
    :`<ol class="rank nrk">${NRANK.map((x,k)=>nrRow(x,k,u)).join("")}</ol>`;
  openSheet(`${typeof CLOSE==="string"?CLOSE:""}<h3 id="sheetTitle">Classement en ligne</h3><div class="sub" id="netRankAll">Victoires et défaites des parties en ligne à 2 joueurs ou plus (pas contre le robot). Quitter une partie compte comme une défaite. ★ = meilleur score.</div>${body}`,null,true);
  ga("enligne_classement_ouvert")}
/* fin de partie : ton bilan en ligne */
function bilan(){const el=document.getElementById("nBilan"),u=myUid();if(!el||!NRANK)return;const i=NRANK.findIndex(x=>x.u===u);if(i<0){el.textContent="";return}
  const x=NRANK[i];el.innerHTML=`En ligne : <b>${x.v}</b> victoire${x.v>1?"s":""} · <b>${x.d}</b> défaite${x.d>1?"s":""} · record <b>${x.r}</b> · <b>${i+1}${i?"e":"er"}</b> au classement`}
/* au démarrage : lien d'invitation (?salle=…), accès de test (?enligne=1), partie en cours à reprendre */
(()=>{const q=new URLSearchParams(location.search),sal=(q.get("salle")||"").toUpperCase(),on=q.get("enligne");
  if(on!=null)try{on==="0"?localStorage.setItem(NKEY_ON,"0"):localStorage.removeItem(NKEY_ON)}catch(e){}
  /* lien d'invitation : pas d'écran d'accueil ni de présentation de saison, directement la connexion puis la salle */
  if(/^[A-Z0-9]{6}$/.test(sal)){try{localStorage.removeItem(NKEY_ON);if(typeof SEASON!=="undefined"&&SEASON){localStorage.setItem("yams-saison-vue",SEASON.key);localStorage.setItem("yams-podium-vu",SEASON.key)}}catch(e){}
    NET.pend=sal;ga("enligne_lien_invitation");try{if(window.splashGo)splashGo()}catch(e){}}
  if(on!=null||sal){q.delete("salle");q.delete("enligne");try{history.replaceState(null,"",location.pathname+(q.toString()?"?"+q:"")+location.hash)}catch(e){}}})();
function netAcct(){if(!netOn())return;const u=myUid();
  if(NET.lob&&NET.lob.uid!==u)lobbyReset();else lobby();
  if(!u){if(NET.pend&&Acc.ready&&!NET.askedPend){NET.askedPend=true;askLogin(()=>netAcct());setTimeout(()=>{if(typeof toast==="function")toast("Connecte-toi pour rejoindre la partie 🎲")},400)}return}
  if(NET.pend){const id=NET.pend;NET.pend=null;return joinRoom(id)}
  if(!NET.room){const id=savedRoom();if(id){NET.room=id;busy();roomWs()}}}

window.Story={open,close};
/* saison Wanted (wanted.js) : primes lues dans le classement en ligne déjà chargé, « Partir en chasse » = partie rapide */
window.netRank={load:f=>loadNRank(!!f||!NRANK),get:()=>NRANK};window.netQuick=()=>quick();
})();
/* l'accueil a pu s'afficher avant ce script : on le redessine pour faire apparaître le bloc histoire */
if(document.getElementById("cCreate")&&!document.getElementById("storyBox")&&typeof render==="function")render();
