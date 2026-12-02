# Classement contre Nico (accueil + classement complet), avec le vrai SDK Firebase (même version que le site) branché sur les émulateurs
# Firestore + Auth et les vraies règles. Lancé par « npm test » (voir package.json).
import re,json,os,sys,threading,functools,urllib.request
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ICI=os.path.dirname(os.path.abspath(__file__));RACINE=os.path.dirname(ICI)
FB=os.path.join(ICI,"node_modules","firebase")+"/";P="demo-yams"
class Silencieux(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
srv=ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Silencieux,directory=RACINE))
threading.Thread(target=srv.serve_forever,daemon=True).start()
APP=f"http://127.0.0.1:{srv.server_address[1]}/"
FS=f"http://127.0.0.1:8085/v1/projects/{P}/databases/(default)/documents/"
patch='''(function(){const oi=firebase.initializeApp.bind(firebase);firebase.initializeApp=function(c){const a=oi(c);firebase.firestore().useEmulator("127.0.0.1",8085);firebase.auth().useEmulator("http://127.0.0.1:9099",{disableWarnings:true});return a};
const b=o=>btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/=+$/,"").replace(/\\+/g,"-").replace(/\\//g,"_");
window.__login=async(uid,pseudo)=>{const t=Math.floor(Date.now()/1000);const tok=b({alg:"none",typ:"JWT"})+"."+b({iss:"x@x",sub:"x@x",aud:"https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit",iat:t,exp:t+3600,uid,claims:{pseudo}})+".";await firebase.auth().signInWithCustomToken(tok)};})();'''
fails=[]
def ok(c,m):
    print(("✓ " if c else "✗ ")+m)
    if not c:fails.append(m)
def rq(method,path,body=None,owner=True):
    h={"content-type":"application/json"}
    if owner:h["authorization"]="Bearer owner"
    r=urllib.request.Request(FS+path,data=json.dumps(body).encode() if body is not None else None,method=method,headers=h)
    try:return json.load(urllib.request.urlopen(r)),200
    except urllib.error.HTTPError as e:return e.read().decode()[:200],e.code
def sval(x):return {"stringValue":x}
def fields(doc):
    def v(x):
        k,val=next(iter(x.items()))
        if k=="arrayValue":return [v(i) for i in val.get("values",[])]
        if k=="mapValue":return {a:v(b) for a,b in val.get("fields",{}).items()}
        if k=="integerValue":return int(val)
        return val
    return {a:v(b) for a,b in doc.get("fields",{}).items()}
for uid,ps in [("uJ","Jojo"),("uA","César")]:rq("PATCH","joueurs/"+uid,{"fields":{"pseudo":sval(ps)}})
# défi de l'accueil déjà réussi cette semaine : le bouton « Entrer au Yam's Club » est affiché d'office
DEFI="(()=>{const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));localStorage.setItem('yamsDefiSemaine',d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'))})()"
SEEN="localStorage.setItem('yams-saison-vue',SEASON.key);localStorage.setItem('yams-podium-vu',SEASON.key);"+DEFI
with sync_playwright() as p:
    br=p.chromium.launch(**({"executable_path":os.environ["CHROME_BIN"]} if os.environ.get("CHROME_BIN") else {}),args=["--no-sandbox","--disable-features=LocalNetworkAccessChecks,PrivateNetworkAccessRespectPreflightResults"])
    def mk(name,**kw):
        ctx=br.new_context(**({"viewport":{"width":390,"height":844},"device_scale_factor":2,"is_mobile":True,"has_touch":True,"service_workers":"block"}|kw))
        def route(r):
            u=r.request.url
            m=re.search(r"firebasejs/10\.12\.2/(firebase-[a-z]+-compat\.js)$",u)
            if m:
                body=open(FB+m.group(1)).read()
                if "auth-compat" in u:body+="\n"+patch
                return r.fulfill(body=body,content_type="application/javascript")
            if u.startswith(APP):
                if u.split("?")[0] in (APP,APP+"index.html"):
                    resp=r.fetch();h=re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>','',resp.text()).replace('projectId: "yams-gaillon"','projectId: "%s"'%P)
                    return r.fulfill(response=resp,body=h)
                return r.continue_()
            return r.abort()
        ctx.route(lambda url: not (url.startswith("http://127.0.0.1:8085") or url.startswith("http://127.0.0.1:9099")),route);pg=ctx.new_page();pg.errs=[]
        pg.on("pageerror",lambda e:(pg.errs.append(str(e)),print(name,"PAGEERR",e)))
        return pg
    T=lambda ms:{"timestampValue":__import__("datetime").datetime.utcfromtimestamp(ms/1000).isoformat()+"Z"}
    for i,(u,ps,r,b) in enumerate([("u1","Julie",241,True),("u2","Marco",198,True),("u3","Bob",198,False),("u4","Zoé",160,False)]):
        rq("PATCH","classement_nico/"+u,{"fields":{"pseudo":sval(ps),"record":{"integerValue":str(r)},"battu":{"booleanValue":b},"at":T(1.7e12+i*1000),"updatedAt":T(1.7e12)}})
    nico={"mapValue":{"fields":{"battu":{"booleanValue":False},"record":{"integerValue":"150"},"parties":{"integerValue":"2"},"victoires":{"integerValue":"0"},"dernieres":{"arrayValue":{}}}}}
    for i,(u,ps,r,b) in enumerate([("u1","Julie",300,True),("u2","Marco",210,False)]):
        rq("PATCH","classement_bruno/"+u,{"fields":{"pseudo":sval(ps),"record":{"integerValue":str(r)},"battu":{"booleanValue":b},"at":T(1.7e12+i*1000),"updatedAt":T(1.7e12)}})
    bruno={"mapValue":{"fields":{"battu":{"booleanValue":False},"record":{"integerValue":"120"},"parties":{"integerValue":"1"},"victoires":{"integerValue":"0"},"dernieres":{"arrayValue":{}}}}}
    rq("PATCH","histoire/uT",{"fields":{"nico":nico,"bruno":bruno}})
    pg=mk("Tom");pg.goto(APP);pg.evaluate(SEEN)
    # chapitre 2 ouvert, et un combat contre Bruno (180 à 200) qui attend dans la file du téléphone
    pg.evaluate("""localStorage.setItem('yams_chapitre2','1');localStorage.setItem('yams_histoire_q_uT',JSON.stringify([{id:'hb1',d:'2026-11-29T21:00:00Z',s:180,n:200,b:'bruno'}]))""")
    pg.reload();pg.wait_for_timeout(1500)
    pg.evaluate("__login('uT','Tom')");pg.wait_for_timeout(1500)
    pg.click("#btnPlay");pg.wait_for_timeout(3500)
    d,st=rq("GET","classement_nico/uT");f=fields(d) if st==200 else {}
    ok(st==200 and f.get("pseudo")=="Tom" and f.get("record")==150,"record de Tom publié au classement "+str(f))
    pg.wait_for_selector("#storyRank",timeout=8000)
    txt=pg.inner_text("#storyRank");print(txt)
    rows=pg.eval_on_selector_all("#storyRank li","e=>e.map(x=>[...x.children].filter(c=>!c.classList.contains('rav')).map(c=>c.innerText).join(' ').replace(/\\s+/g,' ').trim()||x.innerText.trim())")
    ok(pg.eval_on_selector_all("#storyRank li .rav","e=>e.length")>=3,"classement Nico : tête (ou initiale) devant chaque joueur")
    ok(rows[0].startswith("1 Julie") and rows[1].startswith("2 Marco") and rows[2].startswith("3 Bob"),"top 3 du plus haut au plus bas, égalité au premier arrivé "+str(rows))
    ok(any(r.startswith("5 Tom") for r in rows),"Tom voit sa place (5e)")
    pg.locator("#storyRank").scroll_into_view_if_needed();pg.screenshot(path="/tmp/classement_accueil.png")
    pg.click("#storyRank");pg.wait_for_timeout(1200)
    ok(pg.locator("#sheet #nicoRank").count()==1 and pg.locator("#sheet .rank li").count()==5,"classement complet ouvert (5 joueurs)")
    pg.screenshot(path="/tmp/classement_complet.png")
    # ---- chapitre 2 : fiche, classement et bloc du Père Bruno ----
    d,st=rq("GET","histoire/uT");f=fields(d) if st==200 else {}
    ok(f.get("bruno",{}).get("record")==180 and f.get("bruno",{}).get("parties")==2 and f.get("nico",{}).get("record")==150 and f.get("nico",{}).get("parties")==2,"combat contre Bruno rangé dans sa fiche, Nico intact "+str(f))
    d,st=rq("GET","classement_bruno/uT");f=fields(d) if st==200 else {}
    ok(st==200 and f.get("pseudo")=="Tom" and f.get("record")==180,"record de Tom publié au classement Bruno "+str(f))
    pg.evaluate("closeSheet()");pg.wait_for_timeout(600)
    pg.wait_for_selector("#storyRank2",timeout=8000)
    rows2=pg.eval_on_selector_all("#storyRank2 li","e=>e.map(x=>x.innerText.replace(/\\s+/g,' ').trim())")
    ok(len(rows2)==3 and "Julie" in rows2[0] and "Marco" in rows2[1] and "Tom" in rows2[2],"bloc Bruno : top 3 "+str(rows2))
    ok("Record 180" in pg.inner_text("#storyBox .storybox.ch2"),"bloc Bruno : record affiché")
    pg.locator("#storyRank2").scroll_into_view_if_needed();pg.screenshot(path="/tmp/classement_bruno.png")
    pg.click("#storyRank2");pg.wait_for_timeout(1200)
    ok(pg.locator("#sheet #brunoRank").count()==1 and pg.locator("#sheet .rank li").count()==3,"classement complet Bruno ouvert (3 joueurs)")
    # ---- saison de Noël : classement des dégâts sur le Faux Père Noël (cumul par joueur, comptes et invités à part) ----
    pg.evaluate("closeSheet()");pg.wait_for_timeout(400)
    if pg.evaluate("!!(window.Noel&&Noel.visible())"):
        I=lambda n:{"integerValue":str(n)}
        def J(*xs):return {"arrayValue":{"values":[{"mapValue":{"fields":{"n":sval(n),"d":I(d),"m":{"booleanValue":m}}}} for n,d,m in xs]}}
        TS=lambda t:{"timestampValue":"2026-12-01T"+t+"Z"}
        docs=[{"name":"x/p_g1","fields":{"degats":I(900),"at":TS("10:00:00.000000"),"j":J(("Jojo",500,True),("Léa",400,False))}},
              {"name":"x/p_g2","fields":{"degats":I(700),"at":TS("11:00:00.000000"),"j":J(("Jojo",300,True),("César",400,True))}},
              {"name":"x/c_uA1","fields":{"degats":I(250),"at":TS("12:00:00.000000"),"j":J(("César",99999,True))}},  # part plus grosse que le coup : ramenée au coup
              {"name":"x/p_g3","fields":{"degats":I(100),"at":TS("09:00:00.000000")}}]                               # ancien coup sans détail : ignoré
        appels={"tous":0,"nouveaux":0}
        def tous(r):appels["tous"]+=1;r.fulfill(body=json.dumps({"documents":docs}),content_type="application/json")
        pg.route(re.compile(r"documents/noel_coups\?"),tous)
        # lecture des seuls nouveaux coups : le dernier coup déjà compté (même date) revient, il ne doit pas être recompté
        neufs=[{"document":docs[2]},{"document":{"name":"x/o_ABCDEF_uZ","fields":{"degats":I(300),"at":TS("13:00:00.000000"),"j":J(("Jojo",300,True))}}}]
        def nouveaux(r):appels["nouveaux"]+=1;b=json.loads(r.request.post_data or "{}");appels["filtre"]=json.dumps(b.get("structuredQuery",{}).get("where",{}));r.fulfill(body=json.dumps(neufs),content_type="application/json")
        pg.route(re.compile(r"documents:runQuery"),nouveaux)
        pg.evaluate("Noel.load(true)");pg.wait_for_timeout(1200)
        rows=pg.locator("#noelRank li").all_inner_texts()
        ok(len(rows)==3 and rows[0].startswith("1") and "Jojo" in rows[0] and "800" in rows[0],"Noël : top dégâts, Jojo 1er avec 800 "+str(rows))
        ok(len(rows)==3 and "César" in rows[1] and "650" in rows[1],"Noël : part ramenée au coup (César 650) "+str(rows))
        ok(len(rows)==3 and "Léa" in rows[2] and "invité" in rows[2].lower(),"Noël : les invités figurent au classement "+str(rows))
        # deuxième chargement : seulement les coups arrivés depuis le dernier lu (pas de relecture complète)
        pg.evaluate("Noel.load(true)");pg.wait_for_timeout(1200)
        rows=pg.locator("#noelRank li").all_inner_texts()
        ok(appels["tous"]==1 and appels["nouveaux"]==1,"Noël : la 2e mise à jour ne lit que les nouveaux coups "+str(appels))
        ok("12:00:00" in appels.get("filtre",""),"Noël : la lecture repart du dernier coup lu "+appels.get("filtre",""))
        ok(len(rows)==3 and "Jojo" in rows[0] and "1 100" in rows[0].replace("\u202f"," ").replace("\xa0"," ") and "César" in rows[1] and "650" in rows[1],"Noël : nouveau coup ajouté, l'ancien pas recompté "+str(rows))
        ok(pg.evaluate("(JSON.parse(localStorage.getItem('yams_noel_rk'))||{}).at||''").startswith("2026-12-01T13:00"),"Noël : classement gardé sur le téléphone")
        pg.locator("#noelRank").scroll_into_view_if_needed();pg.screenshot(path="/tmp/noel_classement.png")
        pg.click("#noelRank");pg.wait_for_timeout(900)
        ok(pg.locator("#sheet #noelRankAll").count()==1 and pg.locator("#sheet .nrkall li").count()==3,"Noël : classement complet des dégâts ouvert")
        pg.screenshot(path="/tmp/noel_classement_complet.png");pg.evaluate("closeSheet()");pg.wait_for_timeout(400)
        jb,jn=pg.evaluate("[document.querySelector('#seasonBar .j').textContent,Math.floor(Noel.hoursLeft()/24)]")
        ok(jn==0 or jb=="J-"+str(jn),"Noël : le bandeau compte jusqu'au 24 au soir ("+jb+", carte J-"+str(jn)+")")
        sb=pg.locator("#seasonBar .nm").inner_text().replace("\u202f"," ").replace("\xa0"," ")
        ok("Jojo" in sb and "1 100" in sb,"Noël : le bandeau affiche le 1er des dégâts ("+sb+")")
        pg.click("#seasonBar");pg.wait_for_timeout(900)
        ok(pg.locator("#sheet #noelRankAll").count()==1,"Noël : le bandeau de saison ouvre le classement des dégâts")
        pg.evaluate("closeSheet()");pg.wait_for_timeout(400)
    # ---- bouton « Classement » (bloc Classique) : classement du mois, sans saison, sans heure ni jour ----
    if pg.locator("#cRank").count():
        pg.click("#cRank");pg.wait_for_timeout(900)
        t=pg.locator("#sheet").inner_text()
        ok(pg.locator("#sheet .srank li").count()>=1 or "Aucune partie ce mois-ci" in t,"Classement : volet du mois ouvert")
        # avec des parties du mois (injectées) : podium, cases, liste, et toujours ni heure ni jour
        pg.evaluate("""closeSheet();const d=new Date(SEASON.start.getTime()+86400e3*1.5).toISOString();
          HIST=[{id:'t1',date:d,winner:'Vin\\'s',top:312,ranking:[{n:"Vin's",t:312},{n:'Dede',t:250}],sheet:null},
                {id:'t2',date:d,winner:'Laly',top:280,ranking:[{n:'Laly',t:280},{n:'Jojo#guest',t:190}],sheet:null}];openRanking()""")
        pg.wait_for_timeout(700);t=pg.locator("#sheet").inner_text()
        ok(pg.locator("#sheet .srank li").count()==3 and "Vin's" in pg.locator("#sheet .srank li").first.inner_text(),"Classement : podium du mois, Vin's 1er")
        ok("Parties jouées" in t and "Parties du mois" in t,"Classement : cases et liste des parties")
        ok("Saison" not in t and "Fin dans" not in t and pg.locator("#sheet #seasonReplay").count()==0,"Classement : aucun élément de saison")
        ok(not re.search(r"\d{1,2}[:h]\d{2}",t) and not re.search(r"\b(lun|mar|mer|jeu|ven|sam|dim)\.",t) and "Meilleur score le" not in t,"Classement : ni heure ni jour ("+t[:200].replace("\n"," | ")+")")
        pg.screenshot(path="/tmp/classement_bouton.png");pg.evaluate("closeSheet()");pg.wait_for_timeout(400)
    ok(not pg.errs,"aucune erreur JS")
    # ---- téléphone en « version pour ordinateur » (page de 980 px sur un écran de 360) : le zoom de rattrapage ne doit pas
    # grossir la hauteur des volets, sinon le haut sort de l'écran et on ne peut plus faire défiler (saison, classements, compte…) ----
    po=mk("Ordi",viewport={"width":980,"height":1967},screen={"width":360,"height":800},device_scale_factor=1,is_mobile=False,
          user_agent="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36")
    po.goto(APP);po.evaluate(SEEN);po.wait_for_timeout(800)
    MES="""async()=>{const sh=document.getElementById('sheet');
      sh.insertAdjacentHTML('beforeend',Array.from({length:80},(_,i)=>'<p style="margin:0;height:40px">ligne '+i+'</p>').join(''));
      await new Promise(r=>setTimeout(r,500));const b=sh.getBoundingClientRect();sh.scrollTop=400;
      return {zoom:document.documentElement.style.zoom,top:Math.round(b.top),bas:Math.round(b.bottom),ecran:innerHeight,defile:sh.scrollTop}}"""
    po.evaluate("openHist()");po.wait_for_timeout(600);m=po.evaluate(MES)
    ok(m["zoom"]=="2.45","version ordinateur sur téléphone : zoom de rattrapage appliqué "+str(m))
    ok(m["top"]>=0 and m["bas"]<=m["ecran"]+1,"volet Saison : tient dans l'écran "+str(m))
    ok(m["defile"]==400,"volet Saison : défile "+str(m))
    po.screenshot(path="/tmp/saison_version_ordinateur.png")
    # écran de présentation de la saison : pas plus haut que l'écran (rien à faire défiler)
    po.evaluate("closeSheet()");po.wait_for_timeout(500)
    po.evaluate("document.getElementById('sheet').innerHTML='';openHist()");po.wait_for_timeout(600)
    po.click("#seasonReplay");po.wait_for_timeout(900)
    s=po.evaluate("(()=>{const o=document.querySelector('.sov'),i=o&&o.querySelector('.in');if(!i)return null;return {h:Math.round(i.getBoundingClientRect().height),ecran:innerHeight,contenu:o.scrollHeight,boite:o.clientHeight}})()")
    ok(bool(s) and s["h"]<=s["ecran"]+1,"présentation de la saison : à la hauteur de l'écran "+str(s))
    po.screenshot(path="/tmp/saison_presentation_version_ordinateur.png")
    ok(not po.errs,"version ordinateur : aucune erreur JS")
    br.close()
srv.shutdown()
if fails:print("Classement : ÉCHEC",fails);sys.exit(1)
print("Classement : OK")
