# Outils communs aux tests de bout en bout accueil.py et histoire.py : le site servi en local, le vrai SDK Firebase
# (même version que le site) branché sur les émulateurs Firestore + Auth, un téléphone (iPhone-like) par contexte Playwright.
import re,json,os,sys,threading,functools,urllib.request
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
ICI=os.path.dirname(os.path.abspath(__file__));RACINE=os.path.dirname(ICI)
FB=os.path.join(ICI,"node_modules","firebase")+"/"
# un projet Firebase de test par fichier (demo-accueil, demo-histoire) : les tests peuvent tourner en même temps sans se gêner
P="demo-"+os.path.splitext(os.path.basename(sys.argv[0]))[0]
class Silencieux(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
srv=ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Silencieux,directory=RACINE))
threading.Thread(target=srv.serve_forever,daemon=True).start()
APP=f"http://127.0.0.1:{srv.server_address[1]}/"
FS=f"http://127.0.0.1:8085/v1/projects/{P}/databases/(default)/documents/"
# connexion d'un compte de test sans le mini-serveur : jeton signé « none », accepté par l'émulateur Auth
patch='''(function(){const oi=firebase.initializeApp.bind(firebase);firebase.initializeApp=function(c){const a=oi(c);firebase.firestore().useEmulator("127.0.0.1",8085);firebase.auth().useEmulator("http://127.0.0.1:9099",{disableWarnings:true});return a};
const b=o=>btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/=+$/,"").replace(/\\+/g,"-").replace(/\\//g,"_");
window.__login=async(uid,pseudo)=>{const t=Math.floor(Date.now()/1000);const tok=b({alg:"none",typ:"JWT"})+"."+b({iss:"x@x",sub:"x@x",aud:"https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit",iat:t,exp:t+3600,uid,claims:{pseudo}})+".";await firebase.auth().signInWithCustomToken(tok)};})();'''
# saison et podium déjà vus (sinon leurs écrans animés passent devant)
# défi de l'accueil déjà réussi cette semaine : « Entrer au Yam's Club » est affiché d'office
DEFI="(()=>{const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));localStorage.setItem('yamsDefiSemaine',d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'))})();"
SEEN="localStorage.setItem('yams-saison-vue',SEASON.key);localStorage.setItem('yams-podium-vu',SEASON.key);"
fails=[]
def ok(c,m):
    print(("✓ " if c else "✗ ")+m,flush=True)
    if not c:fails.append(m)
def rq(method,path,body=None):
    r=urllib.request.Request(FS+path,data=json.dumps(body).encode() if body is not None else None,method=method,headers={"content-type":"application/json","authorization":"Bearer owner"})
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
def navigateur(p):
    # WebGL logiciel (SwiftShader) : les dés 3D tournent aussi sur les machines sans carte graphique
    return p.chromium.launch(**({"executable_path":os.environ["CHROME_BIN"]} if os.environ.get("CHROME_BIN") else {}),
        args=["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader","--autoplay-policy=no-user-gesture-required",
              "--disable-features=LocalNetworkAccessChecks,PrivateNetworkAccessRespectPreflightResults"])
IPHONE="Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"
def telephone(br,nom,avant="",ua=None,ordinateur=False,dezoome=False,brave=False):
    """Un téléphone : 390×844 tactile, service worker bloqué, Firebase sur les émulateurs, erreurs JS relevées dans pg.errs.
    avant : script lancé avant ceux de la page (faux partage, etc.) ; ua : navigateur annoncé (IPHONE pour Safari sur iPhone) ;
    ordinateur : un écran d'ordinateur 1440×900 à la souris à la place du téléphone (version ordinateur, ordinateur.py) ;
    dezoome : le téléphone affiche la page en 980 px de large (« version ordinateur » du navigateur) : l'appli la remet à sa taille par un zoom ;
    brave : « version ordinateur » de Brave sur un téléphone de 390 px : la balise viewport est ignorée (page de 980 px dézoomée
    pour tenir dans l'écran) et screen.width donne la taille de la fenêtre au lieu de celle de l'écran (protection anti-pistage)"""
    ctx=br.new_context(**({"viewport":{"width":1440,"height":900}} if ordinateur else {"viewport":{"width":980,"height":2122},"screen":{"width":390,"height":844},"device_scale_factor":.8,"is_mobile":True,"has_touch":True} if dezoome else {"viewport":{"width":390,"height":844},"device_scale_factor":2,"is_mobile":True,"has_touch":True}),
        service_workers="block",locale="fr-FR",permissions=["clipboard-read","clipboard-write"],**({"user_agent":ua} if ua else {}))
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
                if brave:h=re.sub(r'<meta name="viewport"[^>]*>','',h)
                return r.fulfill(response=resp,body=h)
            return r.continue_()
        return r.abort() # rien vers l'extérieur (Google Analytics, polices…)
    ctx.route(lambda url: not (url.startswith("http://127.0.0.1:8085") or url.startswith("http://127.0.0.1:9099")),route)
    # décor animé de Noël figé pendant les tests : sur les machines sans carte graphique (GitHub), le ciel qui scintille et la neige
    # redessinent tout l'écran en continu, les dés 3D ralentissent (dés cassés, 2 taps trop espacés). Le jeu, lui, n'est pas modifié.
    ctx.add_init_script("document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='html.noeldeco .splash{background-image:none!important}html.noeldeco .splash::before,html.noeldeco .splash::after{animation:none!important;background-image:none!important}';document.head.appendChild(s)})")
    if brave:ctx.add_init_script("for(const k of['width','availWidth'])Object.defineProperty(Screen.prototype,k,{get:()=>innerWidth});for(const k of['height','availHeight'])Object.defineProperty(Screen.prototype,k,{get:()=>innerHeight})")
    if avant:ctx.add_init_script(avant)
    pg=ctx.new_page();pg.errs=[]
    pg.on("pageerror",lambda e:(pg.errs.append(str(e)),print(nom,"ERREUR JS",e,flush=True)))
    return pg
def fin(nom):
    srv.shutdown()
    if fails:print(nom+" : ÉCHEC",fails);sys.exit(1)
    print(nom+" : OK")

# les 5 dés du tapis 3D (accueil ou combat, c'est le même tapis) : identifiant, valeur, position à l'écran, teinte (base, on = gardé, win, ko)
# le tapis visible : celui du combat s'il est ouvert (le combat peut avoir son propre tapis si celui de l'accueil a tardé à charger)
DES="""async()=>{const b=await yamsDice.ready(),st=document.getElementById('story'),inS=st&&!st.hidden;
  const w=inS&&(globalThis.__yamsWorlds||[]).map(x=>x.yamsPeek()).find(x=>x.canvas&&x.canvas.closest&&x.canvas.closest('#sdice'));
  const p=w||yamsDice.peek();if(!p)return[];const hp=yamsDice.peek(),rs=b&&hp&&p.canvas===hp.canvas?b.getRollResults()[0]:null,vals=rs?rs.rolls:[];
  const m=p.scene.getTransformMatrix().m,cv=p.canvas,cr=cv.getBoundingClientRect(),W=cr.width,H=cr.height; /* taille à l'écran (page zoomée comprise) */
  const pr=(x,y,z)=>{const X=x*m[0]+y*m[4]+z*m[8]+m[12],Y=x*m[1]+y*m[5]+z*m[9]+m[13],w=x*m[3]+y*m[7]+z*m[11]+m[15];return[(X/w+1)/2*W+cr.left,(1-Y/w)/2*H+cr.top]};
  return Object.values(p.dice).filter(d=>d.mesh&&d.mesh.rotationQuaternion&&d.config&&d.config.rollId!=null).map(d=>{const o=d.mesh.position,
    e=d.mesh.getBoundingInfo().boundingBox.extendSize,h=Math.max(e.x,e.y,e.z)*Math.abs(d.mesh.scaling.x)||.33,c=pr(o.x,o.y+h,o.z),
    r=vals.find(r=>r.rollId===d.config.rollId),cc=d.mesh.instancedBuffers&&d.mesh.instancedBuffers.customColor;
    return{id:d.config.rollId,v:r?r.value:0,x:c[0],y:c[1],k:cc&&cc.__k||"base",pos:[o.x,o.y,o.z]}})}"""
def des(pg):return pg.evaluate(DES)
def coin_libre(pg,zone):
    """un point du tapis loin de tous les dés (pour taper 2 fois sans toucher un dé)"""
    b=pg.locator(zone).bounding_box();ds=des(pg);best=None;vp=pg.viewport_size or {"width":390,"height":844}
    for i in range(1,10):
        for j in range(1,10):
            x=b["x"]+b["width"]*i/10;y=b["y"]+b["height"]*j/10
            if not (0<x<vp["width"] and 0<y<vp["height"]):continue
            d=min([((x-a["x"])**2+(y-a["y"])**2)**.5 for a in ds] or [999])
            if not best or d>best[0]:best=(d,x,y)
    return best[1],best[2]
def ordi(pg):
    """écran d'ordinateur (mêmes seuils que les styles) : on y joue à la souris"""
    vp=pg.viewport_size or {"width":390,"height":844};return vp["width"]>=1024 and vp["height"]>=600
def tap1(pg,x,y):(pg.mouse.click if ordi(pg) else pg.touchscreen.tap)(x,y)
def double_tap(pg,x,y):
    tap1(pg,x,y);pg.wait_for_timeout(120);tap1(pg,x,y)  # le jeu attend les 2 taps à moins de 420 ms l'un de l'autre
