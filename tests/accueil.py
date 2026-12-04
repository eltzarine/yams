# Accueil de bout en bout, avec les vrais dés 3D : chargement, « Tape 2 fois », dés gardés, 3 lancers, défi 1 (20 pts),
# bouton « Entrer au Yam's Club », puis partage d'une partie en direct (réparation de la bande noire de l'iPhone).
# Lancé par « npm test » (voir package.json), sur les émulateurs Firebase.
import sys,os,time;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from commun import *
from playwright.sync_api import sync_playwright
TXT="document.getElementById('splash').innerText"
def attend(pg,js,ms=20000):
    try:pg.wait_for_function(js,timeout=ms);return True
    except Exception:return False
def lancer(pg):
    """double tap sur un coin libre du tapis, attend la fin du lancer (un dé cassé est relancé) ; renvoie le texte affiché.
    On suit les lancers terminés (événements lancer_accueil / lancer_casse du jeu) plutôt que le texte à l'écran :
    après un dé cassé le texte ne change pas, et retaper trop tôt ou trop tard lançait un lancer de trop sur les machines lentes."""
    EV="(()=>{const l=(window.dataLayer||[]).filter(e=>e[0]==='event'&&(e[1]==='lancer_accueil'||e[1]==='lancer_casse'));return[l.length,l.length?l[l.length-1][1]:'']})()"
    t=""
    for _ in range(12): # CI lente : les dés cassés y sont plus fréquents, et les 2 taps peuvent arriver trop espacés
        n0=pg.evaluate(EV)[0]
        x,y=coin_libre(pg,"#dice3d");double_tap(pg,x,y)
        fini=attend(pg,f"{EV}[0]>{n0}",12000)
        pg.wait_for_timeout(600);t=pg.evaluate(TXT)
        if fini and pg.evaluate(EV)[1]=="lancer_accueil":return t
        # pas parti (2 taps trop espacés) ou dé cassé : on retape 2 fois
    return t
def garder(pg,d):pg.touchscreen.tap(d["x"],d["y"]);pg.wait_for_timeout(250)
with sync_playwright() as p:
    br=navigateur(p)
    # ---------- 5. Accueil ----------
    pg=telephone(br,"Accueil");pg.goto(APP);pg.evaluate(SEEN);pg.reload();t0=time.time()
    ok(attend(pg,"!document.getElementById('dLoad')",30000),f"petite barre de chargement terminée ({time.time()-t0:.1f} s)")
    ok("d3" in pg.get_attribute("#splash","class"),"dés 3D chargés (WebGL)")
    ok("TAPE 2 FOIS" in pg.inner_text("#feltMsg").upper(),"« Tape 2 fois pour lancer » sur le tapis")
    ok("défi 1/20" in pg.inner_text("#postit").lower() and "20 pts" in pg.inner_text("#postit").lower(),"post-it du défi 1 : 20 pts pour entrer")
    ok("locked" in pg.get_attribute("#btnPlay","class"),"bouton « Entrer au Yam's Club » verrouillé avant le défi")
    x,y=coin_libre(pg,"#dice3d");pg.touchscreen.tap(x,y);pg.wait_for_timeout(700)
    ok("Encore un tap" in pg.evaluate(TXT),"un seul tap : « Encore un tap pour lancer »")
    pg.wait_for_timeout(500);t=lancer(pg);ds=des(pg)
    ok(("Lancer 1/3" in t or "réussi" in t) and len(ds)==5 and all(1<=d["v"]<=6 for d in ds),"tape 2 fois : 5 dés lancés, lancer 1/3 "+str([d["v"] for d in ds]))
    ok(pg.locator("#feltMsg.off").count()==1,"message « Tape 2 fois » effacé pendant le jeu")
    d0=ds[0];garder(pg,d0);ds=des(pg)
    ok(next(d for d in ds if d["id"]==d0["id"])["k"]=="on","toucher un dé : il passe en bleu (gardé)")
    t=lancer(pg);ds=des(pg);g=[d for d in ds if d["id"]==d0["id"]]
    ok(("Lancer 2/3" in t or "réussi" in t) and g and g[0]["v"]==d0["v"],"dé gardé : pas relancé, même valeur "+repr(t[-60:])+" "+str([(d["id"],d["v"]) for d in ds])+" gardé "+str((d0["id"],d0["v"])))
    ok(sum(1 for d in ds if d["id"]!=d0["id"])==4,"les 4 autres dés relancés")
    t=lancer(pg)
    ok("rejouer" in t.lower() or "réussi" in t.lower(),"3e lancer : fin du tour, « Tape 2 fois pour rejouer » "+repr(t[-60:]))
    ok(pg.locator("#dScore").inner_text().startswith("+"),"meilleure combinaison affichée ("+pg.locator("#dScore").inner_text()+")")
    # défi 1 : on garde les 6 (un brelan de 6 fait déjà 20) jusqu'à le réussir, 12 tours maximum
    reussi="locked" not in pg.get_attribute("#btnPlay","class");tours=1
    while not reussi and tours<12:
        tours+=1;t=lancer(pg)
        for _ in range(2):
            if "locked" not in pg.get_attribute("#btnPlay","class") or "Lancer" not in t:break
            for d in des(pg):
                if d["v"]==6 and d["k"]!="on":garder(pg,d)
            t=lancer(pg)
        reussi="locked" not in pg.get_attribute("#btnPlay","class")
    ok(reussi,f"défi 1 réussi en {tours} tour(s) : bouton « Entrer au Yam's Club » débloqué")
    # un lancer chanceux peut valider le défi 2 dans la foulée (brelan) : le post-it est alors déjà au défi 3
    ok(attend(pg,"/Défi ([2-9]|1\\d|20)\\/20/i.test(document.getElementById('postit').innerText)",8000),"post-it suivant : défi 2/20 (ou plus loin) "+pg.inner_text("#postit")[:14])
    pg.click("#btnPlay");pg.wait_for_timeout(1500)
    if pg.locator("#pcGuest").count():pg.click("#pcGuest");pg.wait_for_timeout(1500)
    ok(pg.locator("#cCreate").count()==1 and pg.locator("#storyBox").count()==1,"entrée au club : créer une partie et mode histoire")
    pg.reload();ok(attend(pg,"!document.getElementById('dLoad')",30000) and "locked" not in pg.get_attribute("#btnPlay","class"),"défi gardé sur le téléphone après rechargement")
    ok(not pg.errs,"accueil : aucune erreur JavaScript")
    # ---------- 6. Téléphone en « version ordinateur » (page dézoomée, remise à sa taille par un zoom) : toucher un dé le garde ----------
    # bug du 4 déc. 2026 (téléphone de Vincent) : le toucher était comparé aux dés sans tenir compte du zoom, aucun dé ne se gardait
    # Brave (téléphone de Vincent) : screen.width ment (taille de la fenêtre), la page restait minuscule ; l'échelle de la page le trahit (règle C)
    for nom,opt in (("page dézoomée",{"dezoome":True}),("Brave en version ordinateur",{"brave":True})):
        Z=telephone(br,nom,**opt);Z.goto(APP);Z.evaluate(SEEN);Z.reload()
        ok(attend(Z,"!document.getElementById('dLoad')",30000) and Z.evaluate("document.documentElement.style.zoom")!="",nom+" : zoom appliqué ("+Z.evaluate("document.documentElement.style.zoom")+")")
        for _ in range(4): # un lancer qui réussit le défi termine le tour (dés plus gardables) : on relance
            lancer(Z);ds=des(Z)
            for d in ds:garder(Z,d)
            ds=des(Z)
            if len(ds)==5 and all(d["k"]=="on" for d in ds):break
        ok(len(ds)==5 and all(d["k"]=="on" for d in ds),nom+" : toucher chaque dé le garde "+str([d["k"] for d in ds]))
        ok(not Z.errs,nom+" : aucune erreur JavaScript");Z.context.close()
    # ---------- 7. Partage d'une partie en direct sur iPhone (appli installée) ----------
    # Faux partage iOS : à la fermeture de la fenêtre de partage, la page devient plus courte que l'écran (le bug de la bande noire)
    # et le reste tant que la page n'est pas remesurée (corps masqué puis réaffiché, ce que fait la réparation).
    IOS="""Object.defineProperty(navigator,'standalone',{get:()=>true});let court=false;window.__partages=[];
    Object.defineProperty(window,'innerHeight',{get:()=>court?700:screen.height});
    Object.defineProperty(navigator,'share',{configurable:true,value:async d=>{__partages.push(d);await new Promise(r=>setTimeout(r,300));court=true}});
    addEventListener('DOMContentLoaded',()=>new MutationObserver(l=>{if(l.some(m=>/display: none/.test(m.oldValue||'')||document.body.style.display==='none'))court=false}).observe(document.body,{attributes:true,attributeFilter:['style'],attributeOldValue:true}));"""
    rq("PATCH","joueurs/uC",{"fields":{"pseudo":sval("César")}})
    A=telephone(br,"iPhone",IOS,IPHONE);A.goto(APP);A.evaluate(SEEN+DEFI);A.reload();attend(A,"!document.getElementById('dLoad')",30000)
    A.evaluate("__login('uC','César')");A.wait_for_timeout(1500)
    A.click("#btnPlay");A.wait_for_timeout(1800);A.click("#cCreate");A.wait_for_selector(".joinbox",timeout=10000);A.wait_for_timeout(800)
    ok(A.evaluate("__yamsBande().manque")==0,"iPhone : page à la bonne hauteur avant le partage")
    A.click("#btnJoinQR");A.wait_for_selector("#sheet #share",timeout=8000);A.click("#sheet #share");A.wait_for_timeout(1800)
    pt=A.evaluate("__partages")
    ok(len(pt)==1 and "?partie=" in pt[0].get("url",""),"« Envoyer le lien » ouvre le partage avec le lien de la partie")
    b=A.evaluate("__yamsBande()")
    ok(b["reparations"]>=1 and b["manque"]==0,"après le partage : page remesurée, plus de bande noire "+str(b))
    ok(not A.errs,"iPhone : aucune erreur JavaScript")
    br.close()
fin("Accueil")
