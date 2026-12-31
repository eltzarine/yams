# Saison western : combat à trois contre le Pistolero et le Gringo (story.js, CH 5), avec les vrais dés 3D.
# Carte de saison (aperçu de janvier) → bouton « Défier les deux cowboys » → tirage, VS, puis une partie complète :
# les contrats (combinaisons du bas) pris par l'un sont barrés chez les autres, chacun garde ses cases 1 à 6 et sa chance,
# l'écran de fin classe les trois joueurs. Rien n'est lu en base pendant le combat.
import sys,os,time;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from commun import *
from playwright.sync_api import sync_playwright
AVANT="""localStorage.setItem('yamsSon','0');localStorage.setItem('yamsMusique','0');localStorage.setItem('yams_wanted_apercu','1');
const _st=window.setTimeout;window.setTimeout=(f,ms,...a)=>_st(f,ms>=300?ms/4:ms,...a);"""
CONTRATS=["brelan","carre","full","petite","grande","yams"]
def attend(pg,js,ms=30000):
    try:pg.wait_for_function(js,timeout=ms);return True
    except Exception:return False
ECRAN=os.environ.get("ECRAN","telephone")
with sync_playwright() as p:
    br=navigateur(p)
    rq("PATCH","joueurs/uW",{"fields":{"pseudo":sval("Wyatt")}})
    pg=telephone(br,"Wyatt",AVANT,ordinateur=ECRAN=="ordinateur");pg.goto(APP)
    pg.evaluate(SEEN+DEFI+"localStorage.setItem('yams_wanted_intro',localStorage.getItem('yams_wanted_intro')||'apercu')");pg.reload();attend(pg,"!document.getElementById('dLoad')")
    pg.evaluate("__login('uW','Wyatt')");pg.wait_for_timeout(1500);pg.click("#btnPlay")
    ok(attend(pg,"document.getElementById('westDuel')",10000),"carte Wanted : bouton « Défier les deux cowboys »")
    pg.evaluate("document.querySelectorAll('.wintro,.sov').forEach(x=>x.remove())")
    pg.click("#westDuel");pg.wait_for_selector("#story:not([hidden])",timeout=10000)
    ok(pg.locator("#story.multi.west3 #sChips:not([hidden]) .su").count()==3,"combat ouvert : trois têtes (toi, Pistolero, Gringo)")
    # tirage « Qui commence ? » puis VS : on passe
    for _ in range(40):
        ph=pg.evaluate("document.querySelector('#sVs:not(.off)')?1:0")
        if ph:pg.evaluate("document.getElementById('sVs').click()");break
        pg.mouse.click(5,5);pg.wait_for_timeout(250)
    t0=time.time();mes=0;casse=0
    for n in range(40):
        st=attend(pg,"(!document.getElementById('sModal').hidden&&document.getElementById('sAgain'))||(!document.getElementById('sGrid').classList.contains('bot')&&/(2 fois|Double-clique ou Espace) pour lancer/.test(document.getElementById('sHint').textContent))",90000)
        if not st:ok(False,f"coup {n+1} : à moi de jouer ou fin");break
        if pg.locator("#sAgain").count() and not pg.locator("#sModal[hidden]").count():break
        if mes==0:pg.screenshot(path=f"/tmp/western-{ECRAN}-jeu.png")
        for essai in range(5):
            x,y=coin_libre(pg,"#sZone");double_tap(pg,x,y)
            attend(pg,"!document.querySelector('#sGrid .sc.wait')||/relancer/.test(document.getElementById('sHint').textContent)",20000)
            if not pg.locator("#sGrid .sc.wait").count():break
            casse+=1;pg.wait_for_timeout(300)
        c=pg.locator("#sGrid .sc.hot")
        if not c.count():c=pg.locator("#sGrid .sc:not(.done)")
        c.first.click();mes+=1;pg.wait_for_timeout(300)
    ok(attend(pg,"!document.getElementById('sModal').hidden&&document.getElementById('sAgain')",90000),f"partie finie en {mes} coups à moi ({time.time()-t0:.0f} s, {casse} lancer(s) relancé(s))")
    pg.wait_for_timeout(600);pg.screenshot(path=f"/tmp/western-{ECRAN}-fin.png")
    S=pg.evaluate("""(()=>{const t=[...document.querySelectorAll('#sBox .sres div')].map(d=>+d.childNodes[1].textContent);return t})()""")
    ok(len(S)==3 and S==sorted(S,reverse=True),f"écran de fin : trois joueurs classés ({S})")
    sh=pg.eval_on_selector_all("#sGrid .sc.shot","e=>e.map(x=>x.dataset.k)")
    ok(all(k in CONTRATS for k in sh),f"balles seulement sur les combinaisons du bas ({', '.join(sh) or 'aucune'})")
    ok(pg.locator("#sGrid .sc:not(.done)").count()==0,"ma grille est pleine à la fin")
    titre=pg.inner_text("#sBox h3");print("   ",titre,S,flush=True)
    pg.click("#sBack");ok(attend(pg,"document.getElementById('story').hidden",5000),"retour au club")
fin("western")
