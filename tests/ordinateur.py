# Version ordinateur (à partir de 1024 px de large), de bout en bout sur un écran 1440×900 à la souris :
# accueil (piste centrée, Espace pour lancer), menu en colonnes de même hauteur sans défilement, « Rejoindre » et « Qui joue ? »
# dans le bloc du milieu, partie classique sans onglets (tour à gauche, tableau à droite), combat (tapis au centre, joueurs autour,
# Espace / 1 à 5 / Échap), puis retour à la taille d'un téléphone : rien ne doit rester de la version ordinateur.
# Lancé par « npm test » (voir tous.py), sur les émulateurs Firebase. Le jeu en ligne sur ordinateur : ECRAN=ordinateur python3 auth/test/online_e2e.py
import sys,os,time;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from commun import *
from playwright.sync_api import sync_playwright
def attend(pg,js,ms=20000):
    try:pg.wait_for_function(js,timeout=ms);return True
    except Exception:return False
R="(s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return{l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height,d:getComputedStyle(e).display}})"
def rect(pg,sel):return pg.evaluate(R+"("+json.dumps(sel)+")")
SANS_DEFIL="document.documentElement.scrollHeight<=innerHeight+1"
with sync_playwright() as p:
    br=navigateur(p)
    pg=telephone(br,"Ordinateur",avant=DEFI,ordinateur=True);pg.goto(APP);pg.evaluate(SEEN);pg.reload()
    # ---------- accueil ----------
    ok(attend(pg,"!document.getElementById('dLoad')",30000),"accueil chargé")
    z=rect(pg,".splash .piste");po=rect(pg,".splash .postwrap");en=rect(pg,"#btnPlay")
    ok(abs((z["l"]+z["r"])/2-720)<3 and .6<z["w"]/z["h"]<.76,f"piste centrée, aux proportions du téléphone ({z['w']:.0f}×{z['h']:.0f})")
    ok(po["r"]<=z["l"] and en["l"]>=z["r"],"post-it à gauche de la piste, « Entrer au Yam's Club » à droite")
    ok(pg.evaluate("/Double-clique/.test(document.getElementById('feltMsg').textContent)"),"consigne à la souris : « Double-clique ou Espace »")
    EV="(window._paq||[]).filter(e=>e[0]==='trackEvent'&&(e[2]==='lancer_accueil'||e[2]==='lancer_casse')).length"
    pg.keyboard.press("Space")
    ok(attend(pg,EV+">0",20000),"Espace lance les dés de l'accueil")
    # ---------- menu ----------
    pg.click("#btnPlay")
    try:pg.get_by_text("Jouer en invité").click(timeout=4000)
    except Exception:pass
    ok(attend(pg,"document.getElementById('cCreate')&&document.getElementById('app').classList.contains('hub')",15000),"menu en version ordinateur")
    pg.wait_for_timeout(800)
    COLS="[...document.querySelectorAll('#app .hubrow>.hubcol')].map(e=>{const r=e.getBoundingClientRect();return[r.left,r.top,r.right,r.bottom]})"
    c=pg.evaluate(COLS);n=len(c)
    ok(n in(2,3) and all(abs(x[1]-c[0][1])<2 and abs(x[3]-c[0][3])<2 for x in c) and all(c[i][2]<=c[i+1][0] for i in range(n-1)),f"{n} colonnes côte à côte, calées en haut et en bas")
    ok(pg.evaluate(SANS_DEFIL) and c[0][3]<=900,"le menu tient sur l'écran, sans défilement de page")
    ok(rect(pg,"#cRank")["d"]=="none" and pg.evaluate("!!document.querySelector('.hubcol.mid #rkp')&&!!document.querySelector('.hubcol:last-child .arcband')"),"classement du mois ouvert sous Classique (plus de bouton), arcade à droite")
    mid=rect(pg,".hubcol.mid")
    pg.click("#cJoin");attend(pg,"document.getElementById('sheet').classList.contains('open')",5000);pg.wait_for_timeout(400);sh=rect(pg,"#sheet")
    ok(pg.evaluate("document.getElementById('sheet').classList.contains('mid')") and abs(sh["l"]-mid["l"])<2 and abs(sh["w"]-mid["w"])<2 and abs(sh["t"]-mid["t"])<2,"« Rejoindre » s'ouvre sur le bloc du milieu")
    pg.keyboard.press("Escape");pg.wait_for_timeout(400)
    pg.click("#cRank",force=True) if False else pg.evaluate("openRanking()");attend(pg,"(()=>{const r=document.getElementById('sheet').getBoundingClientRect();return Math.abs(r.right-innerWidth)<2&&r.left<innerWidth-300})()",5000);sh=rect(pg,"#sheet")
    ok(not pg.evaluate("document.getElementById('sheet').classList.contains('mid')") and abs(sh["r"]-1440)<2 and abs(sh["h"]-900)<2,"les autres volets s'ouvrent à droite, sur toute la hauteur")
    pg.keyboard.press("Escape");pg.wait_for_timeout(400)
    # ---------- Qui joue ? dans le bloc du milieu ----------
    pg.click("#cCreate");pg.wait_for_timeout(600)
    ok(pg.evaluate("!!document.querySelector('.hubcol.mid #btnBack')&&document.querySelectorAll('#app .hubrow>.hubcol').length===%d&&!!document.querySelector('.hubcol:last-child .arcband')"%n) and pg.evaluate(SANS_DEFIL),"« Créer une partie » : seul le bloc du milieu change")
    pg.click("#btnBack");pg.wait_for_timeout(400)
    ok(pg.evaluate("!!document.querySelector('.hubcol.mid .choice')"),"« Retour » remet la carte Classique")
    pg.click("#cCreate");pg.wait_for_timeout(600);pg.click("#addP");ins=pg.locator("#plist input")
    for i,nm in enumerate(["Alice","Bruno","Chloe"][:ins.count()]):
        if not ins.nth(i).get_attribute("readonly"):ins.nth(i).fill(nm)
    pg.click("#go");pg.wait_for_timeout(1200)
    for _ in range(4):
        if pg.locator(".sov").count():pg.mouse.click(720,450);pg.wait_for_timeout(1200)
    # ---------- partie classique ----------
    ok(attend(pg,"document.getElementById('app').classList.contains('duo')&&!!document.querySelector('#turn .tcard')",10000),"partie classique en version ordinateur")
    t=rect(pg,"#turn .tcard");sc=rect(pg,"#app .scroller")
    ok(rect(pg,"#app .tabs")["d"]=="none" and sc["d"]!="none" and t["w"]>300,"plus d'onglets : le tour et le tableau sont affichés ensemble")
    ok(t["r"]<=sc["l"] and abs(t["t"]-sc["t"])<3 and t["b"]>=sc["b"]-3,"le tour du joueur à gauche, le tableau à droite, à la même hauteur")
    ok(pg.evaluate(SANS_DEFIL),"la partie tient sur l'écran, sans défilement")
    for f in (4,4,4,2,6):pg.locator('#turn .facebtn[data-face="%d"]'%f).click();pg.wait_for_timeout(100)
    pg.locator('#turn .tc[data-pick="quatre"]').click();pg.wait_for_timeout(300);pg.click("#tOk");pg.wait_for_timeout(600)
    ok(pg.evaluate("!!document.querySelector('#turn .tcard')&&[...document.querySelectorAll('#app td.cell button')].some(b=>b.textContent==='12')"),"score inscrit : le tableau se met à jour, le tour du joueur suivant reste affiché")
    # ---------- retour à la taille d'un téléphone ----------
    pg.set_viewport_size({"width":390,"height":844});pg.wait_for_timeout(600)
    ok(pg.evaluate("(()=>{const a=document.getElementById('app');return !a.classList.contains('duo')&&!a.classList.contains('hub')&&getComputedStyle(a.querySelector('.tabs')).display!=='none'&&getComputedStyle(a.querySelector('.scroller')).display==='none'&&getComputedStyle(document.getElementById('turn')).position==='static'})()"),"fenêtre réduite à la taille d'un téléphone : onglets de retour, rien de la version ordinateur")
    pg.set_viewport_size({"width":1440,"height":900});pg.wait_for_timeout(600)
    ok(pg.evaluate("document.getElementById('app').classList.contains('duo')"),"fenêtre agrandie : version ordinateur de retour")
    # ---------- combat (mode histoire) ----------
    pg.evaluate("Story.open(1)")
    ok(attend(pg,"(()=>{const s=document.getElementById('story');return s&&!s.hidden&&!document.getElementById('sVs').classList.contains('off')})()",20000),"écran VS")
    pg.wait_for_timeout(1500);pg.keyboard.press("Space")
    ok(attend(pg,"document.getElementById('sVs').classList.contains('off')",8000),"Espace passe l'écran VS")
    ok(attend(pg,"/Double-clique|Tape 2 fois/.test(document.getElementById('sHint').textContent)",25000),"à moi de jouer")
    z=rect(pg,"#sZone");me=rect(pg,"#sPfMe");bo=rect(pg,"#sPfB");g=rect(pg,"#sGrid")
    ok(abs((z["l"]+z["r"])/2-720)<3 and z["h"]>600 and .6<z["w"]/z["h"]<.76,f"tapis au centre, aux proportions du téléphone ({z['w']:.0f}×{z['h']:.0f})")
    ok(me["r"]<=z["l"] and bo["l"]>=z["r"] and g["r"]<=z["l"] and g["b"]<=900,"moi à gauche, l'adversaire à droite, ma grille en bas à gauche")
    # Espace lance ; on attend la fin du lancer (« … pour relancer » ou la grille prête) ; un dé cassé se relance avec Espace
    PRET="!document.querySelector('#sGrid .sc.wait')||/relancer/.test(document.getElementById('sHint').textContent)"
    lance=False
    for _ in range(4):
        pg.keyboard.press("Space");fini=attend(pg,PRET,30000);pg.wait_for_timeout(800)
        if fini and not pg.evaluate("/cassé/i.test(document.getElementById('sHint').textContent+document.getElementById('sSay').textContent)") and len(des(pg))==5:lance=True;break
    ok(lance,"Espace lance les dés du combat")
    def gardes():return [x for x in des(pg) if x["k"]=="on"]
    def attend_gardes(n):
        for _ in range(20):
            g=gardes()
            if len(g)==n:return g
            pg.wait_for_timeout(250)
        return gardes()
    pg.keyboard.press("1");on=attend_gardes(1);d=des(pg)
    ok(len(on)==1 and on[0]["x"]==min(x["x"] for x in d),"touche 1 : le dé le plus à gauche est gardé"+("" if len(on)==1 else " — consigne : "+pg.evaluate("document.getElementById('sHint').textContent+' | '+document.getElementById('sSay').textContent")[:160]+f" | dés {[x['k'] for x in d]}"))
    pg.keyboard.press("1")
    ok(not attend_gardes(0),"touche 1 encore : il est relâché")
    pg.click("#sGear");attend(pg,"(()=>{const r=document.getElementById('sBox').getBoundingClientRect();return Math.abs(r.right-innerWidth)<2})()",5000);b=rect(pg,"#sBox") # le volet glisse depuis la droite (lent sur GitHub)
    ok(not pg.evaluate("document.getElementById('sModal').hidden") and abs(b["r"]-1440)<2 and abs(b["h"]-900)<2,"volet du combat à droite, sur toute la hauteur")
    pg.keyboard.press("Escape");pg.wait_for_timeout(300)
    ok(pg.evaluate("document.getElementById('sModal').hidden"),"Échap ferme le volet")
    ok(not pg.errs,"aucune erreur JavaScript")
fin("Ordinateur")
