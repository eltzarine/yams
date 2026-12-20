// Règles de la base : chaque cas autorisé ou refusé, sur les règles du serveur du club (serveur/src/rules.js, lancé par « npm test »)
import { initializeTestEnvironment, assertSucceeds, assertFails, doc, setDoc, updateDoc, deleteDoc, getDoc, getDocs, collection, serverTimestamp, Timestamp } from "./regles-serveur.mjs";
const rules = "";
let n = 0, f = 0;
const t = async (m, p) => { n++; try { await p; console.log("✓", m) } catch (e) { f++; console.log("✗", m, e.message) } };

// ---------- Joueurs qui rejoignent une partie ----------
{
const env=await initializeTestEnvironment({projectId:"demo-regles1",firestore:{rules,host:"127.0.0.1",port:8085}});
const anon=env.unauthenticatedContext().firestore();
const lea=env.authenticatedContext("uL",{pseudo:"Léa"}).firestore();
const tom=env.authenticatedContext("uT",{pseudo:"Tom"}).firestore();
const G="gabcdefghij012345";const P="direct/K7P2Q/joueurs/";
await t("invité crée",assertSucceeds(setDoc(doc(anon,P+G),{pseudo:"Léa#guest",compte:false,at:serverTimestamp()})));
await t("invité sans #guest refusé",assertFails(setDoc(doc(anon,P+"gzzzzzzzzzzzzzzzz"),{pseudo:"Léa",compte:false,at:serverTimestamp()})));
await t("invité avec # dans le nom refusé",assertFails(setDoc(doc(anon,P+"gzzzzzzzzzzzzzzzz"),{pseudo:"A#b#guest",compte:false,at:serverTimestamp()})));
await t("invité se faisant passer pour compte refusé",assertFails(setDoc(doc(anon,P+"gyyyyyyyyyyyyyyyy"),{pseudo:"Tom",compte:true,uid:"uT",at:serverTimestamp()})));
await t("lecture publique",assertSucceeds(getDocs(collection(anon,"direct/K7P2Q/joueurs"))));
await t("compte crée le sien",assertSucceeds(setDoc(doc(tom,P+"uT"),{pseudo:"Tom",compte:true,uid:"uT",at:serverTimestamp()})));
await t("compte avec faux pseudo refusé",assertFails(setDoc(doc(tom,P+"uT"),{pseudo:"Marina",compte:true,uid:"uT",at:serverTimestamp()})));
await t("compte au nom d'un autre uid refusé",assertFails(setDoc(doc(tom,P+"uX"),{pseudo:"Tom",compte:true,uid:"uT",at:serverTimestamp()})));
await t("invité change de nom",assertSucceeds(setDoc(doc(anon,P+G),{pseudo:"Lé#guest".replace("Lé#","Lé#").replace("Lé#guest","Lea#guest"),compte:false,at:serverTimestamp()})));
await t("invité devient son compte",assertSucceeds(setDoc(doc(lea,P+G),{pseudo:"Léa",compte:true,uid:"uL",at:serverTimestamp()})));
await t("compte ne redevient pas invité",assertFails(setDoc(doc(anon,P+G),{pseudo:"X#guest",compte:false,at:serverTimestamp()})));
await t("autre compte ne prend pas la place",assertFails(setDoc(doc(tom,P+G),{pseudo:"Tom",compte:true,uid:"uT",at:serverTimestamp()})));
await t("champ en trop refusé",assertFails(setDoc(doc(anon,P+"gwwwwwwwwwwwwwwww"),{pseudo:"Z#guest",compte:false,at:serverTimestamp(),x:1})));
await t("direct toujours OK",assertSucceeds(setDoc(doc(anon,"direct/K7P2Q"),{players:["a"],scores:{},settings:{},started:false,last:null,updatedAt:serverTimestamp()})));
await t("direct avec hôte",assertSucceeds(setDoc(doc(anon,"direct/K7P2Q"),{players:["a"],hote:"César",scores:{},settings:{},started:false,last:null,updatedAt:serverTimestamp()})));
await t("direct avec hôte trop long refusé",assertFails(setDoc(doc(anon,"direct/K7P2Q"),{players:["a"],hote:"x".repeat(40),scores:{},settings:{},started:false,last:null,updatedAt:serverTimestamp()})));
await t("direct hôte null",assertSucceeds(setDoc(doc(anon,"direct/K7P2Q"),{players:["a"],hote:null,scores:{},settings:{},started:false,last:null,updatedAt:serverTimestamp()})));
await env.cleanup();
}

// ---------- Invitations ----------
{
const env=await initializeTestEnvironment({projectId:"demo-regles2",firestore:{rules,host:"127.0.0.1",port:8085}});
const ces=env.authenticatedContext("uA",{pseudo:"César"}).firestore();
const jo=env.authenticatedContext("uJ",{pseudo:"Jojo"}).firestore();
const tom=env.authenticatedContext("uT",{pseudo:"Tom"}).firestore();
const anon=env.unauthenticatedContext().firestore();
const inv=(h,u,c="K7P2Q")=>({code:c,hote:h,hoteUid:u,at:serverTimestamp()});
await t("hôte lit une invitation inexistante (écoute)",assertSucceeds(getDoc(doc(ces,"invitations/uJ"))));
await t("hôte invite Jojo",assertSucceeds(setDoc(doc(ces,"invitations/uJ"),inv("César","uA"))));
await t("non connecté ne peut pas inviter",assertFails(setDoc(doc(anon,"invitations/uX"),inv("César","uA"))));
await t("usurper le nom de l'hôte refusé",assertFails(setDoc(doc(tom,"invitations/uX"),inv("César","uT"))));
await t("s'inviter soi-même refusé",assertFails(setDoc(doc(ces,"invitations/uA"),inv("César","uA"))));
await t("Jojo lit son invitation",assertSucceeds(getDoc(doc(jo,"invitations/uJ"))));
await t("un tiers ne lit pas l'invitation",assertFails(getDoc(doc(tom,"invitations/uJ"))));
await t("non connecté ne lit pas",assertFails(getDoc(doc(anon,"invitations/uJ"))));
await t("Jojo ne peut pas modifier le code",assertFails(updateDoc(doc(jo,"invitations/uJ"),{code:"ZZZZZ"})));
await t("Jojo refuse",assertSucceeds(updateDoc(doc(jo,"invitations/uJ"),{refus:true})));
await t("hôte voit le refus",assertSucceeds(getDoc(doc(ces,"invitations/uJ"))));
await t("un tiers ne supprime pas",assertFails(deleteDoc(doc(tom,"invitations/uJ"))));
await t("hôte supprime",assertSucceeds(deleteDoc(doc(ces,"invitations/uJ"))));
await t("ré-invitation puis Jojo supprime (accepte)",assertSucceeds(setDoc(doc(ces,"invitations/uJ"),inv("César","uA")).then(()=>deleteDoc(doc(jo,"invitations/uJ")))));
await env.cleanup();
}

// ---------- Historique, directs, effacement ----------
{
const env=await initializeTestEnvironment({projectId:"demo-regles3",firestore:{rules,host:"127.0.0.1",port:8085}});
const anon=env.unauthenticatedContext().firestore();
const a1=env.authenticatedContext("anon1",{firebase:{sign_in_provider:"anonymous"}}).firestore();
const a2=env.authenticatedContext("anon2",{firebase:{sign_in_provider:"anonymous"}}).firestore();
const g=(owner,top=150)=>({date:"2026-11-24T21:00:00Z",winner:"César",top,ranking:[{n:"César",t:top}],owner,createdAt:serverTimestamp()});
const exp=h=>Timestamp.fromMillis(Date.now()+h*3600e3);
const live=(x={})=>({players:["a"],scores:{},settings:{},started:false,last:null,updatedAt:serverTimestamp(),expireAt:exp(24),...x});
await t("partie sans identité refusée",assertFails(setDoc(doc(anon,"parties/gabcdef1"),g("x"))));
await t("partie avec identité anonyme acceptée",assertSucceeds(setDoc(doc(a1,"parties/gabcdef1"),g("anon1"))));
await t("partie au nom d'un autre refusée",assertFails(setDoc(doc(a1,"parties/gabcdef2"),g("anon2"))));
await t("score > 1200 refusé",assertFails(setDoc(doc(a1,"parties/gabcdef3"),g("anon1",1500))));
await t("le créateur corrige",assertSucceeds(setDoc(doc(a1,"parties/gabcdef1"),{top:160,winner:"César",ranking:[{n:"César",t:160}]},{merge:true})));
await t("un autre ne corrige pas",assertFails(setDoc(doc(a2,"parties/gabcdef1"),{top:999},{merge:true})));
await t("un autre ne supprime pas",assertFails(deleteDoc(doc(a2,"parties/gabcdef1"))));
await t("sans compte ne supprime pas",assertFails(deleteDoc(doc(anon,"parties/gabcdef1"))));
await t("historique lisible par tous",assertSucceeds(getDocs(collection(anon,"parties"))));
await t("le créateur supprime",assertSucceeds(deleteDoc(doc(a1,"parties/gabcdef1"))));
await t("direct créé avec expireAt",assertSucceeds(setDoc(doc(anon,"direct/K7P2Q"),live())));
await t("direct lu avec son code",assertSucceeds(getDoc(doc(anon,"direct/K7P2Q"))));
await t("lister les directs refusé",assertFails(getDocs(collection(anon,"direct"))));
await t("expireAt trop lointain refusé",assertFails(setDoc(doc(anon,"direct/K7P2Q"),live({expireAt:exp(24*30)}))));
await t("joueur rejoint avec expireAt",assertSucceeds(setDoc(doc(anon,"direct/K7P2Q/joueurs/gabcdefghij012345"),{pseudo:"Léa#guest",compte:false,at:serverTimestamp(),expireAt:exp(24)})));
await t("liste des joueurs d'une partie (hôte)",assertSucceeds(getDocs(collection(anon,"direct/K7P2Q/joueurs"))));
await env.cleanup();
}
// ---------- Mode histoire : fiche du compte ----------
{
const env=await initializeTestEnvironment({projectId:"demo-regles4",firestore:{rules,host:"127.0.0.1",port:8085}});
const anon=env.unauthenticatedContext().firestore();
const tom=env.authenticatedContext("uT",{pseudo:"Tom"}).firestore();
const lea=env.authenticatedContext("uL",{pseudo:"Léa"}).firestore();
const anonyme=env.authenticatedContext("uA").firestore(); // identité anonyme du téléphone, sans pseudo
const nico=(o={})=>({battu:true,record:212,parties:3,victoires:1,dernieres:[{id:"h1",d:"2026-11-26T18:00:00Z",s:212,n:180}],...o});
const fiche=(o={},x={})=>({nico:nico(o),updatedAt:serverTimestamp(),...x});
await t("compte crée sa fiche",assertSucceeds(setDoc(doc(tom,"histoire/uT"),fiche())));
await t("compte lit sa fiche",assertSucceeds(getDoc(doc(tom,"histoire/uT"))));
await t("compte met à jour sa fiche",assertSucceeds(setDoc(doc(tom,"histoire/uT"),fiche({parties:4,record:230}))));
await t("autre compte ne lit pas",assertFails(getDoc(doc(lea,"histoire/uT"))));
await t("autre compte n'écrit pas",assertFails(setDoc(doc(lea,"histoire/uT"),fiche())));
await t("sans connexion refusé",assertFails(getDoc(doc(anon,"histoire/uT"))));
await t("identité anonyme refusée",assertFails(setDoc(doc(anonyme,"histoire/uA"),fiche())));
await t("record hors normes refusé",assertFails(setDoc(doc(tom,"histoire/uT"),fiche({record:5000}))));
await t("plus de victoires que de parties refusé",assertFails(setDoc(doc(tom,"histoire/uT"),fiche({victoires:9,parties:2}))));
await t("plus de 20 parties gardées refusé",assertFails(setDoc(doc(tom,"histoire/uT"),fiche({dernieres:Array(21).fill({id:"h",d:"x",s:1,n:2})}))));
await t("champ en trop refusé",assertFails(setDoc(doc(tom,"histoire/uT"),fiche({},{x:1}))));
await t("date imposée refusée",assertFails(setDoc(doc(tom,"histoire/uT"),fiche({},{updatedAt:Timestamp.fromMillis(0)}))));
await t("fiche avec le Père Bruno",assertSucceeds(setDoc(doc(tom,"histoire/uT"),fiche({},{bruno:nico({record:283,parties:1,victoires:1})}))));
await t("fiche Bruno hors normes refusée",assertFails(setDoc(doc(tom,"histoire/uT"),fiche({},{bruno:nico({record:5000})}))));
await t("fiche Bruno avec champ en trop refusée",assertFails(setDoc(doc(tom,"histoire/uT"),fiche({},{bruno:{...nico(),x:1}}))));
await t("fiche sans Nico refusée",assertFails(setDoc(doc(tom,"histoire/uT"),{bruno:nico(),updatedAt:serverTimestamp()})));
await t("compte efface sa fiche",assertSucceeds(deleteDoc(doc(tom,"histoire/uT"))));
await env.cleanup();
}
// ---------- Classement public contre Nico ----------
{
const env=await initializeTestEnvironment({projectId:"demo-regles5",firestore:{rules,host:"127.0.0.1",port:8085}});
const anon=env.unauthenticatedContext().firestore();
const tom=env.authenticatedContext("uT",{pseudo:"Tom"}).firestore();
const lea=env.authenticatedContext("uL",{pseudo:"Léa"}).firestore();
const anonyme=env.authenticatedContext("uA").firestore();
const C="classement_nico/";
const L=(o={})=>({pseudo:"Tom",record:212,battu:true,at:serverTimestamp(),updatedAt:serverTimestamp(),...o});
await t("classement : compte crée sa ligne",assertSucceeds(setDoc(doc(tom,C+"uT"),L())));
await t("classement : lecture publique",assertSucceeds(getDocs(collection(anon,"classement_nico"))));
const at0=(await getDoc(doc(tom,C+"uT"))).data().at;
await t("classement : même record, date gardée",assertSucceeds(setDoc(doc(tom,C+"uT"),L({at:at0}))));
await t("classement : même record, date changée refusée",assertFails(setDoc(doc(tom,C+"uT"),L())));
await t("classement : record battu, nouvelle date",assertSucceeds(setDoc(doc(tom,C+"uT"),L({record:240}))));
await t("classement : record qui baisse refusé",assertFails(setDoc(doc(tom,C+"uT"),L({record:100}))));
await t("classement : faux pseudo refusé",assertFails(setDoc(doc(lea,C+"uL"),L({pseudo:"Tom"}))));
await t("classement : ligne d'un autre refusée",assertFails(setDoc(doc(lea,C+"uT"),L({pseudo:"Léa"}))));
await t("classement : sans pseudo refusé",assertFails(setDoc(doc(anonyme,C+"uA"),L({pseudo:"X"}))));
await t("classement : hors normes refusé",assertFails(setDoc(doc(lea,C+"uL"),L({pseudo:"Léa",record:5000}))));
await t("classement : date imposée refusée",assertFails(setDoc(doc(lea,C+"uL"),L({pseudo:"Léa",at:Timestamp.fromMillis(0)}))));
await t("classement : champ en trop refusé",assertFails(setDoc(doc(lea,C+"uL"),{...L({pseudo:"Léa"}),x:1})));
await t("classement : un autre ne supprime pas",assertFails(deleteDoc(doc(lea,C+"uT"))));
await t("classement : compte supprime sa ligne",assertSucceeds(deleteDoc(doc(tom,C+"uT"))));
const CB="classement_bruno/";
await t("classement Bruno : compte crée sa ligne",assertSucceeds(setDoc(doc(tom,CB+"uT"),L({record:283}))));
await t("classement Bruno : lecture publique",assertSucceeds(getDocs(collection(anon,"classement_bruno"))));
await t("classement Bruno : record qui baisse refusé",assertFails(setDoc(doc(tom,CB+"uT"),L({record:100}))));
await t("classement Bruno : faux pseudo refusé",assertFails(setDoc(doc(lea,CB+"uL"),L({pseudo:"Tom"}))));
await t("classement Bruno : ligne d'un autre refusée",assertFails(setDoc(doc(lea,CB+"uT"),L({pseudo:"Léa"}))));
await t("classement Bruno : compte supprime sa ligne",assertSucceeds(deleteDoc(doc(tom,CB+"uT"))));
// classement du jeu en ligne : écrit seulement par le mini-serveur
await t("classement en ligne : lecture publique",assertSucceeds(getDocs(collection(anon,"classement_enligne"))));
await t("classement en ligne : un compte ne peut pas écrire sa ligne",assertFails(setDoc(doc(tom,"classement_enligne/uT"),{pseudo:"Tom",victoires:99,defaites:0,parties:99,record:300})));
// profil public d'un compte : pseudo + avatar « habitué du bar »
await t("profil : pseudo + avatar",assertSucceeds(setDoc(doc(tom,"joueurs/uT"),{pseudo:"Tom",avatar:"routier:2",updatedAt:serverTimestamp()})));
await t("profil : sans avatar",assertSucceeds(setDoc(doc(tom,"joueurs/uT"),{pseudo:"Tom",updatedAt:serverTimestamp()})));
await t("profil : avatar invalide refusé",assertFails(setDoc(doc(tom,"joueurs/uT"),{pseudo:"Tom",avatar:"<svg>",updatedAt:serverTimestamp()})));
await t("profil : se donner le bonnet de Noël refusé",assertFails(setDoc(doc(tom,"joueurs/uT"),{pseudo:"Tom",avatar:"routier:2+noel",updatedAt:serverTimestamp()})));
await t("profil : n° de tenue hors liste refusé",assertFails(setDoc(doc(tom,"joueurs/uT"),{pseudo:"Tom",avatar:"routier:9",updatedAt:serverTimestamp()})));
await t("profil : version de l'appli",assertSucceeds(setDoc(doc(tom,"joueurs/uT"),{pseudo:"Tom",version:"v168",appli:true,updatedAt:serverTimestamp()})));
await t("profil : version invalide refusée",assertFails(setDoc(doc(tom,"joueurs/uT"),{pseudo:"Tom",version:"<b>",updatedAt:serverTimestamp()})));
await t("profil : appli non booléen refusé",assertFails(setDoc(doc(tom,"joueurs/uT"),{pseudo:"Tom",appli:"oui",updatedAt:serverTimestamp()})));
await t("profil : champ inconnu refusé",assertFails(setDoc(doc(tom,"joueurs/uT"),{pseudo:"Tom",avatar:"mamie:0",x:1,updatedAt:serverTimestamp()})));
await t("profil : celui d'un autre refusé",assertFails(setDoc(doc(tom,"joueurs/uL"),{pseudo:"Tom",avatar:"mamie:0",updatedAt:serverTimestamp()})));
// saison de Noël : coups au Faux Père Noël (acceptés seulement du 1er au 24 décembre 2026, heure de Paris)
{const now=Date.now(),open=now>=Date.UTC(2026,10,30,23)&&now<Date.UTC(2026,11,24,23);
const coup=(db,id,d)=>setDoc(doc(db,"noel_coups/"+id),{degats:1234,type:"partie",jour:5,owner:"uT",at:serverTimestamp(),...d});
await t("noël : lecture publique des coups",assertSucceeds(getDocs(collection(anon,"noel_coups"))));
await t(open?"noël : coup d'une partie accepté":"noël : coup refusé hors saison",(open?assertSucceeds:assertFails)(coup(tom,"p_gabc123xyz",{})));
await t("noël : coup sans connexion refusé",assertFails(coup(anon,"p_gzzz999zzz",{owner:"x"})));
await t("noël : coup au nom d'un autre refusé",assertFails(coup(tom,"p_gyyy888yyy",{owner:"uL"})));
await t("noël : dégâts trop gros refusés",assertFails(coup(tom,"p_gxxx777xxx",{degats:500000})));
await t("noël : combat trop gros refusé",assertFails(coup(tom,"c_uTmmmm0000aa",{type:"combat",degats:9000})));
await t("noël : champ inconnu refusé",assertFails(coup(tom,"p_gwww666www",{x:1})));
await t("noël : coup d'une partie en ligne (400 max)",(open?assertSucceeds:assertFails)(coup(tom,"o_AB12CD_uT",{degats:312,type:"enligne",j:[{n:"Tom",d:312,m:true}]})));
await t("noël : partie en ligne au-delà de 400 refusée",assertFails(coup(tom,"o_AB12CE_uT",{degats:401,type:"enligne"})));
await t("noël : coup avec la part de chaque joueur",(open?assertSucceeds:assertFails)(coup(tom,"p_gpartsabc12",{j:[{n:"Tom",d:600,m:true},{n:"Léa",d:634,m:false}]})));
await t("noël : 12 joueurs max dans le détail",assertFails(coup(tom,"p_gpartsabc13",{j:Array.from({length:13},(_,i)=>({n:"J"+i,d:1,m:false}))})));
await t("noël : soin du colosse accepté (coup négatif, 400 max)",(open?assertSucceeds:assertFails)(coup(tom,"s_uTsoin0001aa",{type:"soin",degats:-312})));
await t("noël : soin de plus de 400 refusé",assertFails(coup(tom,"s_uTsoin0002aa",{type:"soin",degats:-401})));
await t("noël : soin avec détail par joueur refusé",assertFails(coup(tom,"s_uTsoin0003aa",{type:"soin",degats:-100,j:[{n:"Tom",d:1,m:true}]})));
await t("noël : dégâts négatifs hors soin refusés",assertFails(coup(tom,"c_uTneg00001aa",{type:"combat",degats:-50})));
await t("noël : soin positif refusé",assertFails(coup(tom,"s_uTsoin0004aa",{type:"soin",degats:50})));
await t("noël : coup jamais modifié",assertFails(updateDoc(doc(tom,"noel_coups/p_gabc123xyz"),{degats:99999})));
await t("noël : coup jamais effacé",assertFails(deleteDoc(doc(tom,"noel_coups/p_gabc123xyz"))));}
await env.cleanup();
}
console.log(`Règles : ${n - f}/${n}`);
if (f) process.exit(1);
