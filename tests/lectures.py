# Budget de lectures Firestore : l'offre gratuite donne 50 000 lectures par jour pour tout le club.
# Le 1er déc. 2026, le classement des dégâts de Noël relisait tous les coups toutes les 2 min sur chaque téléphone : quota épuisé à 19h40.
# Ce test compte les documents lus par un téléphone (SDK Firebase et requêtes REST) et échoue si une nouveauté :
#   - relit en fond pendant que l'accueil reste ouvert (minuterie qui relit la base),
#   - relit en entier une collection qui grandit à chaque ouverture de l'appli.
# Les seuils sont volontairement larges : ils laissent passer les petites lectures, pas les relectures complètes.
import json,re
from playwright.sync_api import sync_playwright
from commun import *

N_COUPS=400            # coups de Noël déjà en base (une fin de saison chargée)
BUDGET_FOND=60         # lectures max en 30 min d'accueil ouvert, sans rien toucher
BUDGET_REOUVERTURE=80  # lectures max à la 2e ouverture de l'appli (la 1re peut tout lire une fois)

# compteur de lectures, branché sur le SDK Firebase (get, onSnapshot) et sur les requêtes REST vers Firestore
COMPTEUR="""(()=>{const L=window.__lect={total:0,par:{}};const add=(k,n)=>{n=Math.max(1,n|0);L.total+=n;L.par[k]=(L.par[k]||0)+n};
  const of=fetch;window.fetch=async function(u,o){const r=await of.apply(this,arguments);try{const s=String(u&&u.url||u);
    if(/firestore\\.googleapis\\.com/.test(s)){const j=await r.clone().json();
      if(/runAggregationQuery/.test(s))add('rest:somme',1);
      else if(/:runQuery/.test(s))add('rest:requete',(Array.isArray(j)?j:[]).filter(x=>x&&x.document).length);
      else add('rest:liste:'+s.split('/documents/')[1].split('?')[0],(j.documents||[]).length)}}catch(e){}return r};
  const patch=()=>{const F=window.firebase&&firebase.firestore;if(!F||!F.Query||F.__lect)return false;F.__lect=1;
    const Q=F.Query.prototype,D=F.DocumentReference.prototype,nom=x=>{try{return x._delegate&&x._delegate._query?x._delegate._query.path.segments.join('/'):(x.path||'?')}catch(e){return'?'}};
    const qg=Q.get;Q.get=function(){const k='get:'+nom(this);return qg.apply(this,arguments).then(s=>{add(k,s.size);return s})};
    const dg=D.get;D.get=function(){const k='get:'+this.path.split('/')[0];return dg.apply(this,arguments).then(s=>{add(k,1);return s})};
    const wrap=(orig,doc)=>function(...a){const k='ecoute:'+(doc?this.path.split('/')[0]:nom(this));let first=true;
      const cnt=s=>{if(doc)add(k,1);else{add(k,first?s.size:s.docChanges().length);}first=false};
      const i=a.findIndex(x=>typeof x==='function'||(x&&typeof x.next==='function'));
      if(i>=0){if(typeof a[i]==='function'){const f=a[i];a[i]=s=>{cnt(s);return f(s)}}else{const o=a[i],n=o.next.bind(o);a[i]={...o,next:s=>{cnt(s);return n(s)}}}}
      return orig.apply(this,a)};
    Q.onSnapshot=wrap(Q.onSnapshot,false);D.onSnapshot=wrap(D.onSnapshot,true);return true};
  const t=setInterval(()=>{if(patch())clearInterval(t)},5)})();"""

def lect(pg):return pg.evaluate("window.__lect?{total:__lect.total,par:__lect.par}:{total:0,par:{}}")

# les coups de Noël en base (comme en fin de saison), écrits d'un coup en mode administrateur
def J(n,d):return {"arrayValue":{"values":[{"mapValue":{"fields":{"n":sval(n),"d":{"integerValue":str(d)},"m":{"booleanValue":True}}}}]}}
w=[]
for i in range(N_COUPS):
    w.append({"update":{"name":f"projects/{P}/databases/(default)/documents/noel_coups/c_test{i:04d}abcdef",
        "fields":{"degats":{"integerValue":"100"},"type":sval("combat"),"jour":{"integerValue":"1"},"owner":sval("u"+str(i%9)),
                  "at":{"timestampValue":f"2026-12-01T{8+i//60:02d}:{i%60:02d}:00Z"},"j":J("Joueur"+str(i%9),100)}}})
for k in range(0,len(w),200):
    req=urllib.request.Request(FS[:-1]+":commit",data=json.dumps({"writes":w[k:k+200]}).encode(),method="POST",headers={"content-type":"application/json","authorization":"Bearer owner"})
    try:urllib.request.urlopen(req);st=200
    except urllib.error.HTTPError as e:st=e.code;print(e.read().decode()[:300])
    ok(st==200,f"coups de Noël en base ({k+200 if k+200<N_COUPS else N_COUPS}/{N_COUPS})")

with sync_playwright() as p:
    br=navigateur(p);pg=telephone(br,"Lectures",avant=DEFI+COMPTEUR)
    # Noël lit Firestore en REST (adresse de production) : on la renvoie vers l'émulateur pour compter de vraies réponses
    def vers_emulateur(r):
        u=r.request.url.replace("https://firestore.googleapis.com/v1/projects/yams-gaillon/","http://127.0.0.1:8085/v1/projects/%s/"%P)
        try:resp=r.fetch(url=u);r.fulfill(response=resp,headers={**resp.headers,"access-control-allow-origin":"*"})
        except Exception:r.abort()
    pg.route(re.compile(r"https://firestore\.googleapis\.com/"),vers_emulateur)
    pg.clock.install()
    pg.goto(APP);pg.evaluate(SEEN);pg.reload()
    pg.wait_for_timeout(4000)
    noel=pg.evaluate("!!(window.Noel&&Noel.visible())")
    a=lect(pg);print("1re ouverture :",a,flush=True)
    if noel:ok(pg.locator("#noelRank li").count()>0,"Noël : le classement des dégâts s'affiche (1re ouverture)")
    # 30 min d'accueil ouvert, sans rien toucher (minuterie de l'appli déroulée minute par minute)
    for _ in range(30):
        pg.clock.fast_forward(60000);pg.wait_for_timeout(250)
    b=lect(pg);fond=b["total"]-a["total"]
    detail={k:b["par"].get(k,0)-a["par"].get(k,0) for k in b["par"] if b["par"].get(k,0)!=a["par"].get(k,0)}
    print("30 min d'accueil :",fond,detail,flush=True)
    ok(fond<=BUDGET_FOND,f"30 min d'accueil ouvert : {fond} lectures (budget {BUDGET_FOND}) {detail}")
    # 2e ouverture de l'appli (le téléphone a déjà tout lu une fois)
    pg.reload();pg.wait_for_timeout(4000)
    c=lect(pg);print("2e ouverture :",c,flush=True)
    ok(c["total"]<=BUDGET_REOUVERTURE,f"2e ouverture de l'appli : {c['total']} lectures (budget {BUDGET_REOUVERTURE}) {c['par']}")
    if noel:
        ok(pg.locator("#noelRank li").count()>0,"Noël : le classement des dégâts s'affiche (2e ouverture)")
        ok(c["total"]<N_COUPS/2,f"2e ouverture : les {N_COUPS} coups de Noël ne sont pas relus")
    ok(not pg.errs,"aucune erreur JS")
    br.close()
fin("lectures")
