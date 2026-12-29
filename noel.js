/* ================= Saison de Noël 2026 : le Faux Père Noël =================
   Un imposteur gros et gras, le nombril à l'air dans un costume trop petit, a pris la place du Père Noël.
   Boss commun à tout le club : chaque partie (vraie partie entre potes ou combat contre lui dans l'appli)
   lui enlève des points de vie. Il faut le mettre K.O. avant le 24 décembre au soir pour sauver Noël.

   Données : noel_coups/{id} = {degats, type:"partie"|"combat", jour (1..24), owner, at} — un coup par partie, jamais modifié.
   PV restants = PV de départ − somme de tous les coups (requête d'agrégation, lecture publique).
   Calendrier de l'Avent : un bonus par jour (24 h), et l'endroit concerné est entouré en rouge avec un petit « x2 ».
   Du 20 au 24 : « Boost de Noël », multiplicateur calculé chaque matin pour qu'il tombe au plus tard le 24. */
(()=>{
/* page chargée en partie (réseau coupé pendant le chargement) : le script principal d'index.html n'a pas tourné,
   rien de ce fichier ne peut marcher ; on s'arrête sans erreur (YAMS-CLUB-9). */
if(typeof DEFAULTS==="undefined")return;
const PV=250000;                 // points de vie de départ
const CAP_JOUEUR=400;            // dégâts max par joueur et par partie (avant bonus) : limite la triche
const PV2=500000;                // phase 2 : PV du colosse, une fois les 250 000 premiers tombés
const CAP_SOIN=400;              // phase 2 : un combat gagné par le colosse lui rend ses points (400 max)
const PROJ="yams-club";
const FS=`${String(window.YAMS_API||"").replace(/\/$/,"")}/v1/projects/${PROJ}/databases/(default)/documents`; // API REST du serveur Yam's Club (même format que Firestore)
const AGG=`${FS}:runAggregationQuery`;
const K_RAGE="yams_noel_colosse",K_APERCU="yams_noel_colosse_apercu",K_RAGE_VU="yams_noel_colosse_vu",K_MINE="yams_noel_mes_coups",K_Q="yams_noel_file",K_SHARE="yams_noel_partage",K_OPEN="yams_noel_cases",K_BOOST="yams_noel_boost",K_DEAD="yams_noel_ko",K_WIN_VU="yams_noel_victoire_vue";
const E=s=>typeof esc==="function"?esc(s):String(s);
const ga=(n,p)=>{try{if(window.gtag)gtag("event",n,p||{})}catch(e){}};
const rd=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}};
const wr=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const fmt=n=>Math.max(0,Math.round(n)).toLocaleString("fr-FR");

/* ---------- date de Paris (yams_noel_test = "2026-12-05" pour essayer avant l'heure, sans rien écrire) ---------- */
/* aperçu avant l'ouverture (5 taps sur le post-it de l'accueil) : ignoré dès que décembre est vraiment là */
const REAL=()=>{try{return new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Paris",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())}catch(e){return""}};
const TEST=()=>{try{const t=localStorage.getItem("yams_noel_test");return/^\d{4}-\d{2}-\d{2}$/.test(t||"")&&REAL()<"2026-12-01"?t:null}catch(e){return null}};
function paris(){const t=TEST();if(t){const[y,m,d]=t.split("-").map(Number);return{y,m,d}}
  try{const s=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Paris",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());const[y,m,d]=s.split("-").map(Number);return{y,m,d}}
  catch(e){const n=new Date();return{y:n.getFullYear(),m:n.getMonth()+1,d:n.getDate()}}}
const day=()=>{const p=paris();return p.y===2026&&p.m===12?p.d:0};   // 0 hors décembre 2026
const active=()=>{const d=day();return d>=1&&d<=24};                  // on peut taper
const visible=()=>day()>=1;                                            // le bloc reste affiché jusqu'au 31 (résultat)
const hoursLeft=()=>{if(TEST())return Math.max(0,(24-day())*24+12);const end=Date.UTC(2026,11,24,23,0,0);return Math.max(0,(end-Date.now())/36e5)};

/* ---------- calendrier de l'Avent : un bonus par jour ----------
   t = type, x = multiplicateur, k = case de la feuille (pour « case »). */
const CAL={
  1:{t:"parties",x:2,titre:"Vraies parties x2",txt:"Pour l'ouverture, chaque vraie partie entre potes fait <b>double dégâts</b>."},
  2:{t:"case",k:"yams",x:2,titre:"Yam's x2",txt:"Un <b>Yam's</b> ou plus dans la partie et tous les dégâts sont <b>doublés</b>."},
  3:{t:"combat",x:2,titre:"Combat x2",txt:"Les combats contre le Faux Père Noël dans l'appli font <b>double dégâts</b>."},
  4:{t:"case",k:"grande",x:2,titre:"Grande suite x2",txt:"Une <b>grande suite</b> dans la partie double les dégâts."},
  5:{t:"joueurs4",x:2,titre:"À 4 ou plus x2",txt:"Une partie à <b>4 joueurs ou plus</b> fait double dégâts. Ramène du monde !"},
  6:{t:"partage",x:3,titre:"Partage x3",txt:"Aujourd'hui, partager l'appli <b>triple</b> tes dégâts pendant 24 h (au lieu de doubler)."},
  7:{t:"case",k:"full",x:2,titre:"Full x2",txt:"Un <b>full</b> dans la partie double les dégâts."},
  8:{t:"prime",x:2,titre:"Prime x2",txt:"Si quelqu'un décroche la <b>prime</b> (63 sur les cases 1 à 6), dégâts doublés."},
  9:{t:"parties",x:2,titre:"Vraies parties x2",txt:"Chaque vraie partie entre potes fait <b>double dégâts</b>."},
  10:{t:"case",k:"carre",x:2,titre:"Carré x2",txt:"Un <b>carré</b> dans la partie double les dégâts."},
  11:{t:"membres",x:2,titre:"Membres x2",txt:"Chaque joueur <b>avec un compte</b> fait double dégâts. Les invités, crée-toi un compte !"},
  12:{t:"case",k:"yams",x:2,titre:"Yam's x2",txt:"Un <b>Yam's</b> ou plus dans la partie et tous les dégâts sont <b>doublés</b>."},
  13:{t:"combat",x:2,titre:"Combat x2",txt:"Les combats contre le Faux Père Noël font <b>double dégâts</b>."},
  14:{t:"case",k:"petite",x:2,titre:"Petite suite x2",txt:"Une <b>petite suite</b> dans la partie double les dégâts."},
  15:{t:"joueurs4",x:2,titre:"À 4 ou plus x2",txt:"Une partie à <b>4 joueurs ou plus</b> fait double dégâts."},
  16:{t:"score250",x:2,titre:"250 points x2",txt:"Chaque joueur qui fait <b>250 points ou plus</b> fait double dégâts."},
  17:{t:"parties",x:2,titre:"Vraies parties x2",txt:"Chaque vraie partie entre potes fait <b>double dégâts</b>."},
  18:{t:"membres",x:2,titre:"Membres x2",txt:"Chaque joueur <b>avec un compte</b> fait double dégâts."},
  19:{t:"case",k:"yams",x:3,titre:"Yam's x3",txt:"Un <b>Yam's</b> dans la partie et les dégâts sont <b>triplés</b> !"},
  20:{t:"boost",titre:"Boost de Noël",txt:"Dernière ligne droite : <b>tous les dégâts</b> sont multipliés."},
  21:{t:"boost",titre:"Boost de Noël",txt:"Dernière ligne droite : <b>tous les dégâts</b> sont multipliés."},
  22:{t:"boost",titre:"Boost de Noël",txt:"Plus que 3 jours : <b>tous les dégâts</b> sont multipliés."},
  23:{t:"boost",titre:"Boost de Noël",txt:"Avant-veille de Noël : <b>tous les dégâts</b> sont multipliés."},
  24:{t:"boost",titre:"Boost de la nuit de Noël",txt:"C'est ce soir ou jamais : <b>tous les dégâts</b> sont multipliés. Sauvez Noël !"}};
const today=()=>{const d=day();return d>=1&&d<=24?{d,...CAL[d],x:CAL[d].t==="boost"?boostX(d):CAL[d].x}:null};

/* ---------- partage : dégâts x2 (x3 le 6) pendant 24 h, sur ce téléphone ---------- */
const shareOn=()=>rd(K_SHARE,0)>Date.now();
const shareX=()=>!shareOn()?1:(day()===6?3:2);

/* ---------- dégâts d'une partie ----------
   sheet : [{n, v:[13 cases dans l'ordre ALL], prime}], totals : [t], acc : [bool compte] (même ordre). */
function hitOf(kind,sheet,totals,acc){
  const b=today(),ki=b&&b.k&&typeof ALL!=="undefined"?ALL.indexOf(b.k):-1,mult=[];let base=0,sum=0;
  const any=f=>sheet.some(f);
  let gm=1;
  if(b){
    if(b.t==="boost")gm=b.x;
    if(b.t==="parties"&&kind==="partie")gm=b.x;
    if(b.t==="combat"&&kind==="combat")gm=b.x;
    if(b.t==="case"&&ki>=0&&any(p=>(p.v||[])[ki]>0))gm=b.x;
    if(b.t==="joueurs4"&&kind==="partie"&&sheet.length>=4)gm=b.x;
    if(b.t==="prime"&&any(p=>(p.prime|0)>0))gm=b.x;
  }
  const per=[];
  totals.forEach((t,i)=>{let d=Math.max(0,Math.min(CAP_JOUEUR,t|0));base+=d;
    if(b&&b.t==="membres"&&acc[i])d*=b.x;
    if(b&&b.t==="score250"&&(t|0)>=250)d*=b.x;
    sum+=d;per.push(d)});
  const perPlayer=sum>base;
  if(gm>1)mult.push(`${b.titre}`);
  if(perPlayer)mult.push(b.titre);
  const sx=shareX();if(sx>1)mult.push(`Partage x${sx}`);
  /* part de chaque joueur (pour le classement des dégâts) : comptes et invités, chacun sous son pseudo */
  const j=sheet.slice(0,12).map((p,i)=>({n:cleanN(p.n),d:Math.round(per[i]*gm*sx),m:!!acc[i]})).filter(x=>x.n&&x.d>0);
  return{degats:Math.round(sum*gm*sx),base,mult,j}}
/* pseudo affiché : sans le suffixe technique des invités (« Léa#guest » → « Léa ») */
const cleanN=n=>String(n??"").replace(/#.*$/,"").trim().slice(0,30);

/* ---------- état partagé : PV restants ---------- */
let TOTAL=null,LOADING=false,LAST=0;
const mine=()=>rd(K_MINE,{t:0,ids:[]});
const queue=()=>rd(K_Q,[]);
const pendingDmg=()=>queue().reduce((a,c)=>a+(c.degats|0),0);
/* dégâts nets du club (les soins du colosse sont des coups négatifs, type "soin") ; phase 2 dès que les 250 000 premiers PV sont tombés,
   et elle le reste sur ce téléphone même si des soins font repasser le total en dessous */
const net=()=>(TOTAL||0)+pendingDmg();
const real2=()=>{if(net()>=PV&&TOTAL!=null){if(!rd(K_RAGE,0))wr(K_RAGE,1);return true}return!!rd(K_RAGE,0)};
/* aperçu (5 taps sur le Père Noël de l'accueil) : le colosse en avance sur ce téléphone seulement, PV pleins, aucun soin enregistré */
const preview=()=>!real2()&&!!rd(K_APERCU,0);
const phase=()=>real2()||rd(K_APERCU,0)?2:1;
const pvMax=()=>phase()===2?PV2:PV;
/* K.O. final : les 250 000 + 500 000 PV sont tombés. Retenu sur ce téléphone : plus aucun coup ni soin n'est envoyé ensuite.
   WINP : aperçu de la victoire (bouton du bloc pendant l'aperçu du colosse), en mémoire seulement */
let WINP=false;
const dead=()=>{if(TOTAL!=null&&real2()&&net()>=PV+PV2){if(!rd(K_DEAD,0))wr(K_DEAD,1);return true}return!!rd(K_DEAD,0)};
const won=()=>dead()||(WINP&&preview());
const pvLeft=()=>won()?0:phase()===2?(preview()?PV2:Math.max(0,Math.min(PV2,PV+PV2-net()))):Math.max(0,PV-net());
async function agg(filters){
  const where=filters.length?{compositeFilter:{op:"AND",filters:filters.map(([f,op,v])=>({fieldFilter:{field:{fieldPath:f},op,value:{integerValue:String(v)}}}))}}:undefined;
  const sq={from:[{collectionId:"noel_coups"}]};if(where)sq.where=filters.length===1?where.compositeFilter.filters[0]:where;
  const r=await fetch(AGG,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({structuredAggregationQuery:{structuredQuery:sq,aggregations:[{alias:"t",sum:{field:{fieldPath:"degats"}}}]}})});
  if(!r.ok)throw new Error("agg "+r.status);const j=await r.json();const f=((j[0]||{}).result||{}).aggregateFields||{};const v=f.t||{};
  return Number(v.integerValue||v.doubleValue||0)}
async function load(force){
  if(!visible()||LOADING||(!force&&Date.now()-LAST<300000))return;LOADING=true;
  loadRank(force);
  try{TOTAL=await agg([]);LAST=Date.now();const d=day();if(d>=20&&d<=24)await prepBoost(d);paint();if(dead())wr(K_RAGE_VU,1);else rageCheck();winCheck()}catch(e){}finally{LOADING=false}}
/* Boost du 20 au 24 : calculé une fois par jour d'après ce qui reste et le rythme des 7 derniers jours,
   pour que le boss tombe au plus tard le 24 (entre x2 et x10). Même calcul sur tous les téléphones (données d'avant aujourd'hui). */
async function prepBoost(d){const c=rd(K_BOOST,{});if(c.d===d&&c.x)return;
  try{const before=await agg([["jour","LESS_THAN",d]]),last7=await agg([["jour","GREATER_THAN_OR_EQUAL",d-7],["jour","LESS_THAN",d]]);
    const left=(before>=PV||rd(K_RAGE,0)?PV+PV2:PV)-before,pace=last7/7,days=25-d;
    if(pace<500)return; /* pas assez de parties pour juger le rythme : on garde le boost prévu */
    const x=left<=0?2:Math.max(2,Math.min(10,Math.ceil(left/(pace*days))));wr(K_BOOST,{d,x});paint()}catch(e){}}
function boostX(d){const c=rd(K_BOOST,{});return c.d===d&&c.x?c.x:({20:2,21:3,22:3,23:4,24:5})[d]}

/* ---------- classement des dégâts : cumul de chaque joueur, toutes parties confondues ----------
   Chaque coup garde la part de chaque joueur (j : [{n pseudo, d dégâts, m compte ?}]). Les comptes et les invités sont
   comptés à part (un invité « Léa » ne prend pas les dégâts du compte Léa). Lecture publique.
   Économie de lectures : le téléphone garde le classement et la date du dernier coup lu (yams_noel_rk) ; il ne lit tous les coups
   qu'une fois, puis seulement les coups arrivés depuis (requête sur « at »). Relu au plus toutes les 5 min, ou à la demande. */
const DOCS=`${FS}/noel_coups`;
const QRY=`${FS}:runQuery`;
const K_RK="yams_noel_rk",RK_V=1;
/* rattachements (administrateur) : les dégâts d'un invité ajoutés à un compte, au moment d'afficher le classement.
   Les coups en base ne sont pas modifiés et le cache des téléphones reste valable (aucune lecture en plus).
   Clé = nom de l'invité normalisé (pkey), valeur = pseudo exact du compte. */
const RATTACHE={"james":"Jamesisgood"};
function rkList(){const out=new Map();
  for(const[k,e]of RKM){let key=k,x={...e};
    if(!e.m){const a=RATTACHE[k.slice(2)];if(a){key="a:"+keyN(a);x={n:a,m:true,d:e.d,c:e.c}}}
    const o=out.get(key);if(o){o.d+=x.d;o.c+=x.c}else out.set(key,x)}
  return[...out.values()].sort((a,b)=>b.d-a.d||a.n.localeCompare(b.n))}
let RK=null,RK_AT=0,RK_LOAD=false,RK_ERR=false,RKM=null,RK_LAST=null,RK_EDGE=[];
const keyN=n=>typeof pkey==="function"?pkey(n):String(n).trim().toLowerCase();
const fv=x=>{if(!x)return null;if("integerValue"in x)return+x.integerValue;if("doubleValue"in x)return+x.doubleValue;if("booleanValue"in x)return x.booleanValue;if("stringValue"in x)return x.stringValue;
  if("timestampValue"in x)return x.timestampValue;
  if("arrayValue"in x)return(x.arrayValue.values||[]).map(fv);if("mapValue"in x){const o={};for(const[k,v]of Object.entries(x.mapValue.fields||{}))o[k]=fv(v);return o}return null};
const tsMs=t=>{const v=Date.parse(t||"");return isNaN(v)?0:v};
/* ajoute un coup au cumul et retient le plus récent (les coups qui ont exactement la date la plus récente sont gardés à part
   pour ne pas les recompter à la lecture suivante, qui repart de cette date incluse) */
function addCoup(d){const id=String(d.name||"").split("/").pop(),f=d.fields||{},at=fv(f.at);
  if(at&&RK_LAST&&tsMs(at)===tsMs(RK_LAST)&&RK_EDGE.includes(id))return;
  const deg=fv(f.degats)|0;
  for(const x of fv(f.j)||[]){const nm=cleanN(x&&x.n);if(!nm)continue;const v=Math.max(0,Math.min(deg,x.d|0));if(!v)continue;
    const k=(x.m?"a:":"g:")+keyN(nm);let e=RKM.get(k);if(!e){e={n:nm,m:!!x.m,d:0,c:0};RKM.set(k,e)}e.d+=v;e.c++}
  if(at){const t=tsMs(at);if(!RK_LAST||t>tsMs(RK_LAST)){RK_LAST=at;RK_EDGE=[id]}else if(t===tsMs(RK_LAST)&&!RK_EDGE.includes(id))RK_EDGE.push(id)}}
function rkSave(){wr(K_RK,{v:RK_V,p:PROJ,at:RK_LAST,edge:RK_EDGE.slice(-50),m:[...RKM.entries()]})}
function rkRestore(){const c=rd(K_RK,null);if(!c||c.v!==RK_V||c.p!==PROJ||!c.at||!Array.isArray(c.m))return false;
  try{RKM=new Map(c.m);RK_LAST=c.at;RK_EDGE=Array.isArray(c.edge)?c.edge:[];RK=rkList();return true}catch(e){RKM=null;RK_LAST=null;RK_EDGE=[];return false}}
/* première fois sur ce téléphone : tous les coups (page par page) */
async function readAll(){RKM=new Map();RK_LAST=null;RK_EDGE=[];let tok="",n=0;
  do{const r=await fetch(`${DOCS}?pageSize=300&mask.fieldPaths=degats&mask.fieldPaths=j&mask.fieldPaths=at${tok?"&pageToken="+encodeURIComponent(tok):""}`);
    if(!r.ok)throw new Error("rank "+r.status);const js=await r.json();
    for(const d of js.documents||[])addCoup(d);
    tok=js.nextPageToken||""}while(tok&&++n<40)}
/* ensuite : seulement les coups arrivés depuis le dernier lu (date incluse, les déjà comptés sont écartés) */
async function readNew(){let n=0;
  for(;;){const sq={from:[{collectionId:"noel_coups"}],select:{fields:[{fieldPath:"degats"},{fieldPath:"j"},{fieldPath:"at"}]},
      where:{fieldFilter:{field:{fieldPath:"at"},op:"GREATER_THAN_OR_EQUAL",value:{timestampValue:RK_LAST}}},orderBy:[{field:{fieldPath:"at"},direction:"ASCENDING"}],limit:300};
    const r=await fetch(QRY,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({structuredQuery:sq})});
    if(!r.ok)throw new Error("rank+ "+r.status);const js=await r.json();
    const docs=(Array.isArray(js)?js:[]).map(x=>x&&x.document).filter(Boolean),before=RK_LAST;
    for(const d of docs)addCoup(d);
    if(docs.length<300||RK_LAST===before||++n>=40)break}}
async function loadRank(force){
  if(!visible()||RK_LOAD||(!force&&RK&&Date.now()-RK_AT<300000))return;RK_LOAD=true;
  try{if(!RKM&&!rkRestore())RKM=null;
    if(RKM&&RK_LAST)await readNew();else await readAll();
    rkSave();
    RK=rkList();RK_AT=Date.now();
    if(typeof avNeed==="function")try{avNeed(RK.slice(0,100).filter(x=>x.m).map(x=>x.n),()=>{paint();const sh=document.getElementById("sheet");if(sh&&!sh.inert&&document.getElementById("noelRankAll"))openRank()})}catch(e){}
    RK_ERR=false;paint();if(typeof refreshBar==="function")try{refreshBar()}catch(e){}const sh=document.getElementById("sheet");if(sh&&!sh.inert&&document.getElementById("noelRankAll"))openRank()}
  catch(e){if(!RK&&!RK_ERR){RK_ERR=true;paint()}}finally{RK_LOAD=false}}
rkRestore(); /* classement de la dernière visite affiché tout de suite, complété par les nouveaux coups */
const meN=()=>typeof meName==="function"?meName():null;
const myRow=()=>{const me=meN();return me&&RK?RK.findIndex(x=>x.m&&keyN(x.n)===keyN(me)):-1};
const head=x=>x.m&&typeof avHead==="function"?avHead(x.n):`<span class="rav ini" aria-hidden="true">${E((x.n[0]||"?").toUpperCase())}</span>`;
const row=(x,i,me)=>`<li class="${i===me?"moi":""}"><b>${i+1}</b>${head(x)}<span class="nm">${E(x.n)}${x.m?"":` <small class="nrk-inv">invité</small>`}</span><em>${fmt(x.d)}</em></li>`;
function rankBox(){
  if(!RK)return`<div class="nrk" id="noelRank" role="button" tabindex="0"><div class="nrk-h"><span>Top dégâts</span></div><p class="nrk-e">${RK_ERR?"Classement indisponible pour le moment.":"Chargement…"}</p></div>`;
  if(!RK.length)return`<div class="nrk" id="noelRank" role="button" tabindex="0"><div class="nrk-h"><span>Top dégâts</span></div><p class="nrk-e">Personne ne l'a encore touché. Le premier coup est pour toi !</p></div>`;
  /* sur ordinateur, la carte prend toute la hauteur de la colonne : le top s'allonge (10 lignes, déjà en mémoire, aucune lecture en plus) */
  const me=myRow(),n=typeof isDesk==="function"&&isDesk()?10:3;
  return`<div class="nrk" id="noelRank" role="button" tabindex="0" aria-label="Voir le classement des dégâts"><div class="nrk-h"><span>Top dégâts</span><span class="arr">Tout voir →</span></div>
    <ol>${RK.slice(0,n).map((x,i)=>row(x,i,me)).join("")}</ol>${me>n-1?`<p class="nrk-me">Toi : <b>${me+1}<sup>e</sup></b> · ${fmt(RK[me].d)} dégâts</p>`:""}</div>`}
function openRank(){if(typeof openSheet!=="function")return;const me=myRow();
  let line="";if(me===0)line=`<p class="nrk-me">Tu es <b>1<sup>er</sup></b>. Personne ne lui a fait plus mal que toi… pour l'instant.</p>`;
  else if(me>0){const nx=RK[me-1],gap=nx.d-RK[me].d+1;line=`<p class="nrk-me">Tu es <b>${me+1}<sup>e</sup></b>. Encore <b>${fmt(gap)} dégâts</b> pour passer devant <b>${E(nx.n)}</b>.</p>`}
  else if(meN())line=`<p class="nrk-me">Tu n'as pas encore touché le Faux Père Noël. Une partie ou un combat et tu entres au classement.</p>`;
  const body=!RK?`<p class="hint">${RK_ERR?"Classement indisponible pour le moment. Réessaie dans un instant.":"Chargement…"}</p>`:!RK.length?`<p class="hint">Personne ne l'a encore touché.</p>`:`<ol class="rank nrkall">${RK.slice(0,100).map((x,i)=>row(x,i,me)).join("")}</ol>`;
  const html=`${typeof CLOSE==="string"?CLOSE:""}<h3 id="sheetTitle">Classement des dégâts</h3><div class="sub" id="noelRankAll">Dégâts cumulés sur le Faux Père Noël, toutes parties confondues : vos vraies parties (les points de chaque joueur, bonus compris) et les combats dans l'appli.</div>${line}${body}${typeof showIntro==="function"?`<button class="replay" id="noelReplay">Revoir la présentation de la saison</button>`:""}`;
  openSheet(html,null,true);
  const rp=document.getElementById("noelReplay");if(rp)rp.onclick=()=>{if(typeof closeSheet==="function")closeSheet();showIntro()}}

/* ---------- envoi d'un coup (une seule fois par partie, gardé sur le téléphone tant que Firebase n'a pas confirmé) ---------- */
function addMine(id,deg){const m=mine();if(m.ids.includes(id))return false;m.ids.push(id);m.ids=m.ids.slice(-300);m.t+=deg;wr(K_MINE,m);return true}
async function flush(){if(!active()||TEST()||typeof DB==="undefined"||!DB||navigator.onLine===false)return;
  const q=queue();if(!q.length)return;const uid=typeof fbUid==="function"?await fbUid():null;if(!uid)return;
  for(const c of q){
    const doc={degats:c.degats,type:c.type,jour:c.jour,owner:uid,at:firebase.firestore.FieldValue.serverTimestamp()};
    if(Array.isArray(c.j)&&c.j.length)doc.j=c.j.slice(0,12).map(x=>({n:cleanN(x.n),d:Math.max(1,Math.min(c.degats,x.d|0)),m:!!x.m}));
    try{await DB.collection("noel_coups").doc(c.id).set(doc);done(c.id)}
    catch(e){const code=e&&e.code;if(code==="permission-denied"||code==="already-exists")done(c.id)}}
  load(true)}
function done(id){wr(K_Q,queue().filter(x=>x.id!==id))}
/* phase 2 : le colosse a gagné un combat, il récupère les points qu'il a marqués (coup négatif, sans détail par joueur) */
function heal(id,pts){const v=Math.max(0,Math.min(CAP_SOIN,pts|0));if(!active()||!real2()||dead()||!v||TEST())return 0;
  const q=queue();if(q.some(x=>x.id===id))return 0;q.push({id,type:"soin",jour:day(),degats:-v,j:[]});wr(K_Q,q.slice(-50));
  paint();flush();ga("noel_soin",{pv:v,jour:day()});return v}
/* animation de la transformation : une fois par téléphone (rejouable depuis le bloc), sur l'accueil (pas pendant une partie ou un combat) */
function rageCheck(){if(!real2()||rd(K_RAGE_VU,0)||typeof window.showRage!=="function")return;
  const st=document.getElementById("story"),sh=document.getElementById("sheet");
  if(!document.getElementById("noelBox")||(st&&!st.hidden)||(sh&&!sh.inert)||document.querySelector(".sov"))return;
  window.showRage().then(()=>wr(K_RAGE_VU,1))} /* vue = refermée : si l'appli est quittée pendant l'animation, elle revient à la prochaine ouverture */
/* écran de victoire : une fois par téléphone (rejouable depuis le bloc), sur l'accueil, comme la transformation */
function winCheck(){if(!dead()||rd(K_WIN_VU,0)||typeof window.showWin!=="function")return;
  const st=document.getElementById("story"),sh=document.getElementById("sheet");
  if(!document.getElementById("noelBox")||(st&&!st.hidden)||(sh&&!sh.inert)||document.querySelector(".sov"))return;
  window.showWin().then(()=>wr(K_WIN_VU,1))}
function hit(id,type,h){if(!active()||!h.degats||dead())return null;
  if(TEST())return h; /* aperçu : on montre le coup, rien n'est enregistré */
  if(!addMine(id,h.degats))return null;
  const q=queue();q.push({id,type,jour:day(),degats:Math.min(type==="combat"?8000:type==="enligne"?CAP_JOUEUR:100000,h.degats),j:h.j||[]});wr(K_Q,q.slice(-50));
  paint();flush();ga("noel_coup",{type,degats:h.degats,jour:day()});return h}
window.addEventListener("online",flush);

/* ---------- API utilisée par la feuille (index.html) et le mode histoire (story.js) ---------- */
window.Noel={
  active,visible,today,
  /* fin d'une vraie partie : d = gameData() (ranking + sheet), acc = joueurs avec compte (ordre de la feuille) */
  gameHit(gid,d,acc){if(!active()||!d||!d.sheet)return null;const sh=d.sheet,tot=sh.map(p=>{const r=(d.ranking||[]).find(x=>x.n===p.n);return r?r.t:0});
    const h=hitOf("partie",sh,tot,acc||[]);const r=hit("p_"+gid,"partie",h);if(r)popHit(r);return r},
  /* fin d'un combat contre le Faux Père Noël : sheet = feuille du joueur ({k:valeur}), score = total, prime */
  fightHit(score,scores,prime){if(!active())return null;const v=typeof ALL!=="undefined"?ALL.map(k=>Math.max(0,scores[k]|0)):[];
    const uid=(typeof Acc!=="undefined"&&Acc.user&&Acc.user.uid)||"x",n=typeof meName==="function"?meName():"";
    const h=hitOf("combat",[{n,v,prime}],[score],[true]);return hit("c_"+uid.slice(0,20)+Date.now().toString(36),"combat",h)},
  /* fin d'une partie en ligne (au moins 2 vrais joueurs) : chaque téléphone envoie son propre coup, ses points bruts (400 max), sans bonus */
  onlineHit(room,score,name){if(!active()||!/^[A-Z0-9]{6}$/.test(String(room||"")))return null;
    const uid=((typeof Acc!=="undefined"&&Acc.user&&Acc.user.uid)||"x").replace(/[^A-Za-z0-9]/g,"").slice(0,20)||"x",d=Math.max(0,Math.min(CAP_JOUEUR,score|0));if(!d)return null;
    return hit("o_"+room+"_"+uid,"enligne",{degats:d,base:d,mult:["Partie en ligne"],j:[{n:cleanN(name),d,m:true}]})},
  top:()=>RK&&RK.length?{n:RK[0].n,d:RK[0].d,m:RK[0].m}:null,
  pvLeft:()=>pvLeft(),PV,PV2,pvMax:()=>pvMax(),phase:()=>phase(),rage:()=>{if(window.showRage)window.showRage()},
  /* fin d'un combat gagné par le colosse (phase 2) : ses points lui reviennent en PV */
  fightHeal(pts){const uid=((typeof Acc!=="undefined"&&Acc.user&&Acc.user.uid)||"x").replace(/[^A-Za-z0-9]/g,"").slice(0,20)||"x";return heal("s_"+uid+Date.now().toString(36),pts)},
  hoursLeft:()=>hoursLeft(),
  /* K.O. final : won = le boss est tombé (le combat devient celui des lutins contre le vrai Père Noël), myDmg = mes dégâts de la saison */
  won:()=>won(),myDmg:()=>myRow()>=0?RK[myRow()].d:mine().t,
  html:()=>boxHTML(),bind:()=>bindBox(),load,share:(btn,ctx)=>shareApp(btn,ctx),shareLabel:()=>shareLabel(true),openRank:()=>{ga("noel_classement_ouvert");openRank();loadRank(true)}};

/* ---------- bloc sur l'accueil ---------- */
const HEAD="story/noel_head_sprite.png",SPRITE="story/noel_sprite.png",SPRITE2="story/noel_colosse.png",SPRITE3="story/intro_vrai.png";
function boxHTML(){if(!visible())return"";load();
  const d=day(),b=today(),ph=phase(),MX=pvMax(),left=pvLeft(),pct=Math.max(0,Math.min(100,left/MX*100)),dead=left<=0,m=mine(),w=won(),top=w&&RK&&RK.length?RK[0]:null;
  const st=w?`<p class="nmsg win">🎄 <b>Noël est sauvé !</b> Le colosse est K.O. : le vrai Père Noël a retrouvé son costume et il est reparti en traîneau. Merci à tout le club.</p>
      ${top?`<p class="nmsg nbonnet">🎅 Le <b>bonnet de Noël</b> est pour <b>${E(cleanN(top.n))}</b>, n°1 des dégâts : il le porte sur son avatar.</p>`:""}`
    :dead?`<p class="nmsg win">🎄 <b>Noël est sauvé !</b> ${ph===2?"Même en colosse, le Faux Père Noël est K.O.":"Le Faux Père Noël est K.O."} Merci à tout le club.</p>`
    :!active()?`<p class="nmsg">Il a tenu jusqu'au bout… il reste ${fmt(left)} PV. Les cadeaux sont dans sa hotte. Rendez-vous l'an prochain !</p>`
    :ph===2?`<p class="nmsg">Mis au tapis, il s'est fait piquer par une aiguille du sapin : le voilà <b>colosse</b> ! Chaque combat qu'il gagne lui rend ses points. Achevez-le avant le <b>24 au soir</b>.</p>`
    :`<p class="nmsg">Un imposteur a volé le costume. Faites-lui perdre tous ses PV avant le <b>24 au soir</b> pour sauver Noël !</p>`;
  const hl=hoursLeft(),j=Math.floor(hl/24);
  const pre=TEST()?`<p class="npre">Aperçu avant l'ouverture : tes coups compteront pour de vrai à partir du 1er décembre.</p>`:"";
  return`<div class="noelbox${w?" won":dead?" dead":""}${ph===2&&!w?" rage":""}" id="noelBox">${pre}
    <img class="nsprite" src="${w?SPRITE3:ph===2?SPRITE2:SPRITE}" alt="" aria-hidden="true">
    <small>Saison de Noël · ${w?(preview()?"aperçu de la victoire":"victoire du club"):ph===2?(preview()?"aperçu de la phase 2":"phase 2"):"boss du club"}</small><h2>${w?"Le Père Noël est de retour":ph===2?"Le Père Noël colosse":"Le Faux Père Noël"}</h2>${st}
    ${w?"":`<div class="nhp" id="noelHp" role="img" aria-label="Points de vie : ${fmt(left)} sur ${fmt(MX)}"><i style="width:${pct.toFixed(2)}%"></i><b>${fmt(left)} <small>/ ${fmt(MX)} PV</small></b></div>`}
    <div class="nmeta">${active()&&!w?`<span>${j?`J-${j}`:`Plus que ${Math.ceil(hl)} h`}</span>`:""}<span>Tes dégâts : <b>${fmt(myRow()>=0?RK[myRow()].d:m.t)}</b></span>${shareOn()?`<span class="nsh">Partage x${shareX()} actif</span>`:""}</div>
    ${active()&&b&&!w?`<button class="ncal" id="noelCal" type="button"><span class="nd">${d}</span><span><small>Calendrier de l'Avent</small><b>${E(b.titre)}${b.t==="boost"?` x${b.x}`:""}</b></span><span class="arr" aria-hidden="true">→</span></button>`:""}
    ${active()&&!dead?`<div class="nbtns"><button class="nfight" id="noelFight" type="button">L'affronter</button><button class="nshare" id="noelShare" type="button">${shareLabel()}</button></div>
    <p class="nhint">Chaque partie compte : vos vraies parties entre potes (les points de chaque joueur, ${CAP_JOUEUR} max) et les combats contre lui ici.</p>`:""}
    ${w?`<p class="nmsg nlutins">En attendant, l'<b>Association des lutins, travailleurs non rémunérés du Père Noël</b> a besoin de toi : va lui réclamer leurs étrennes aux dés.</p>
    <div class="nbtns"><button class="nfight" id="noelFight" type="button">Défendre les lutins</button></div>
    <button class="nreplay" id="noelWin" type="button">Revoir la victoire</button>`
    :ph===2?`<button class="nreplay" id="noelRage" type="button">Revoir sa transformation</button>${preview()?`<button class="nreplay" id="noelWinP" type="button">Aperçu de la victoire</button>`:""}`:""}
    ${rankBox()}
  </div>`}
/* 5 taps sur le Père Noël : aperçu du colosse sur ce téléphone (5 taps de plus pour revenir) */
let taps=[],WCHK=false;
function tapSanta(){const t=Date.now();taps=taps.filter(x=>t-x<2500);taps.push(t);if(taps.length<5||real2())return;taps=[];
  const on=!rd(K_APERCU,0);wr(K_APERCU,on?1:0);WINP=false;paint();ga("noel_colosse_apercu",{on:on?"oui":"non"});
  if(on){if(window.showRage)window.showRage()}else if(typeof toast==="function")toast("Aperçu du colosse terminé")}
function paint(){const el=document.getElementById("noelBox");if(!el)return;el.outerHTML=boxHTML();bindBox()}
function bindBox(){const f=document.getElementById("noelFight");if(f)f.onclick=()=>{ga("noel_combat_ouvert");if(window.storyGo)storyGo(3)};
  const s=document.getElementById("noelShare");if(s)s.onclick=()=>shareApp(s);
  const c=document.getElementById("noelCal");if(c)c.onclick=openCal;
  const rg=document.getElementById("noelRage");if(rg)rg.onclick=()=>{if(window.showRage)window.showRage()};
  const wn=document.getElementById("noelWin");if(wn)wn.onclick=()=>{if(window.showWin)window.showWin()};
  const wp=document.getElementById("noelWinP");if(wp)wp.onclick=()=>{WINP=true;paint();ga("noel_victoire_apercu");if(window.showWin)window.showWin()};
  if(!WCHK){WCHK=true;setTimeout(()=>{WCHK=false;winCheck()},600)} /* retour sur l'accueil après le coup de grâce */
  const sp=document.querySelector("#noelBox .nsprite");if(sp)sp.onclick=tapSanta;
  const r=document.getElementById("noelRank");if(r){r.onclick=()=>{ga("noel_classement_ouvert");openRank();loadRank(true)};r.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();r.click()}}}
  marks()}
/* partage : page /noel/ (aperçu « Aide-nous à sauver Noël » dans les messageries), texte avec les PV restants et tes dégâts.
   ctx.deg = dégâts du combat qu'on vient de finir (bouton de fin de combat). Bonus : dégâts x2 (x3 le 6) pendant 24 h sur ce téléphone. */
const shareLabel=long=>shareOn()?"Partager encore":`Partager · dégâts x${day()===6?3:2}${long?" pendant 24 h":""}`;
async function shareApp(btn,ctx){const url=location.origin+location.pathname.replace(/[^/]*$/,"")+"noel/";
  const left=pvLeft(),me=myRow(),my=me>=0?RK[me].d:mine().t,deg=ctx&&ctx.deg|0;
  const text=left<=0?"On a sauvé Noël au Yam's Club 🎄 Le Faux Père Noël est K.O. ! Viens jouer avec nous 🎲"
    :phase()===2?(deg?`Je viens de coller ${fmt(deg)} dégâts au Père Noël colosse 💪🎅 Il s'est transformé et il lui reste ${fmt(left)} PV : viens m'aider à l'achever au Yam's Club avant le 24 !`
      :`Le Faux Père Noël s'est transformé en colosse 💪🎅 Il lui reste ${fmt(left)} PV${my?` (je lui en ai déjà mis ${fmt(my)})`:""}. Viens m'aider à l'achever au Yam's Club : chaque partie compte 🎲`)
    :deg?`Je viens de coller ${fmt(deg)} dégâts au Faux Père Noël 🎅💥 Il lui reste ${fmt(left)} PV : viens m'aider à sauver Noël au Yam's Club avant le 24 !`
    :`Un imposteur a volé le costume du Père Noël 🎅 Il lui reste ${fmt(left)} PV${my?` (je lui en ai déjà mis ${fmt(my)})`:""}. Viens m'aider à le mettre K.O. au Yam's Club : chaque partie compte 🎲`;
  const ok=how=>{const was=shareOn();wr(K_SHARE,Date.now()+864e5);ga("noel_partage",{methode:how,depuis:deg?"combat":"accueil"});
    if(typeof toast==="function")toast(was?"Merci ! Ton bonus repart pour 24 h":`Merci ! Tes dégâts sont x${shareX()} pendant 24 h`);
    if(btn)btn.textContent=how==="lien"?"Lien copié ! Bonus activé":`Bonus x${shareX()} activé · merci !`;paint()};
  try{if(navigator.share){await navigator.share({title:"Aide-nous à sauver Noël · Yam's Club",text,url});ok("partage");return}}
  catch(e){if(e&&e.name==="AbortError")return}
  finally{if(navigator.share&&window.__yamsApresPartage)window.__yamsApresPartage()}
  try{await navigator.clipboard.writeText(text+" "+url);ok("lien")}catch(e){if(typeof toast==="function")toast("Partage indisponible")}}

/* ---------- calendrier de l'Avent ---------- */
function openCal(){if(typeof openSheet!=="function")return;const d=day(),op=rd(K_OPEN,[]);if(!op.includes(d)){op.push(d);wr(K_OPEN,op)}
  const b=today();ga("noel_calendrier",{jour:d});
  const doors=Array.from({length:24},(_,i)=>{const n=i+1,c=CAL[n],past=n<d,now=n===d;
    return`<div class="ndoor${past?" past":now?" now":" lock"}"><b>${n}</b>${past||now?`<small>${E(c.titre)}${c.t==="boost"&&now?` x${b.x}`:""}</small>`:`<svg class="gift" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="9" width="18" height="12" rx="1"/><path d="M12 9v12M3 13h18M12 9c-2-4-6-3-5 0M12 9c2-4 6-3 5 0"/></svg>`}</div>`}).join("");
  openSheet(`${typeof CLOSE==="string"?CLOSE:""}<h3 id="sheetTitle">Calendrier de l'Avent</h3>
    <div class="ntoday"><img src="${HEAD}" alt=""><div><small>Aujourd'hui · ${d} décembre · pendant 24 h</small><b>${E(b.titre)}${b.t==="boost"?` x${b.x}`:""}</b><p>${b.txt}</p><p class="sub">L'endroit concerné est entouré en rouge avec un petit « x${b.x} ».</p></div></div>
    <div class="ngrid">${doors}</div>
    <p class="hint">Partager l'appli double aussi tes dégâts pendant 24 h.</p>`,null,true)}

/* ---------- repères « x2 » : l'endroit du bonus du jour entouré en rouge ---------- */
function targets(b){const out=[];const add=el=>{if(el)out.push(el)};
  const row=k=>{document.querySelectorAll(`#app button[data-k="${k}"],#app td.cell[data-k="${k}"]`).forEach(c=>{const tr=c.closest("tr");if(tr)add(tr.querySelector("th"))});
    document.querySelectorAll(`#story .sc[data-k="${k}"],#turn [data-pick="${k}"],#app [data-pick="${k}"]`).forEach(add)};
  const rowTxt=re=>document.querySelectorAll("#app tr").forEach(tr=>{const th=tr.querySelector("th");if(th&&re.test(th.textContent))add(th)});
  switch(b.t){
    case"parties":add(document.getElementById("cCreate"));add(document.getElementById("go"));break;
    case"combat":add(document.getElementById("noelFight"));break;
    case"case":row(b.k);break;
    case"joueurs4":case"membres":add(document.getElementById("plist"));break;
    case"partage":add(document.getElementById("noelShare"));break;
    case"prime":rowTxt(/prime/i);break;
    case"score250":rowTxt(/^\s*total\s*$/i);break;
    case"boost":add(document.getElementById("noelHp"));break}
  return out}
let markT=0;
function marks(){cancelAnimationFrame(markT);markT=requestAnimationFrame(()=>{
  const b=active()?today():null,want=new Set(b?targets(b):[]);
  document.querySelectorAll(".nx2").forEach(el=>{if(!want.has(el)){el.classList.remove("nx2");el.removeAttribute("data-x")}});
  want.forEach(el=>{el.classList.add("nx2");el.setAttribute("data-x","x"+b.x)})})}
new MutationObserver(ms=>{if(!visible())return;if(ms.some(m=>[...m.addedNodes].some(n=>n.nodeType===1&&!(n.classList&&n.classList.contains("noelpop")))))marks()})
  .observe(document.documentElement,{childList:true,subtree:true});

/* ---------- coup porté : bandeau « −1 234 PV » (ne bloque rien, part tout seul) ---------- */
function popHit(h){const el=document.createElement("div");el.className="noelpop";el.setAttribute("role","status");
  el.innerHTML=`<img src="${HEAD}" alt=""><div><b>−${fmt(h.degats)} PV</b><small>au Faux Père Noël${h.mult.length?" · "+h.mult.map(E).join(" · "):""}</small><small>Il lui reste ${fmt(pvLeft())} PV</small></div>`;
  document.body.appendChild(el);setTimeout(()=>el.classList.add("off"),5200);setTimeout(()=>el.remove(),5800)}
window.noelPop=popHit;

/* au démarrage : envoie les coups en attente, charge les PV */
setTimeout(()=>{flush();load(true)},1500);
setInterval(()=>{if(!document.hidden&&document.getElementById("noelBox"))load()},60000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden){flush();load()}});
})();
