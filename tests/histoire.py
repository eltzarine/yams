# Mode histoire de bout en bout, avec les vrais dés 3D : un combat complet contre Nico (13 tours), l'écran de fin,
# le partage du score (et la réparation de la bande noire de l'iPhone qui suit), la copie du lien quand le partage
# n'existe pas, la revanche, le retour au club, et le score enregistré sur le compte (Firestore).
# Lancé par « npm test » (voir package.json), sur les émulateurs Firebase.
import sys,os,time,re;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from commun import *
from playwright.sync_api import sync_playwright
# faux partage du téléphone : on note ce qui est partagé, et chaque appel de la réparation iPhone d'après partage
ESPION="""window.__partages=[];window.__reparations=0;
Object.defineProperty(navigator,'share',{configurable:true,writable:true,value:async d=>{__partages.push(d)}});
Object.defineProperty(window,'__yamsApresPartage',{configurable:true,get(){return()=>{__reparations++}},set(f){}});
localStorage.setItem('yamsSon','0');localStorage.setItem('yamsMusique','0');
/* combat de 13 tours avec les dés classiques (les flammes animées des dés de Nico sont très lentes sans carte graphique) ;
   les dés du boss sont essayés plus bas, pendant la revanche */
if(!sessionStorage.getItem('desBoss'))localStorage.setItem('yamsDesBoss','0');localStorage.setItem('yamsDesBossVu','{"nico":1,"bruno":1}');
/* test plus rapide : les pauses du jeu (annonces, tour de Nico) durent 4 fois moins ; la physique des dés ne change pas */
const _st=window.setTimeout;window.setTimeout=(f,ms,...a)=>_st(f,ms>=300?ms/4:ms,...a);"""
def attend(pg,js,ms=30000):
    try:pg.wait_for_function(js,timeout=ms);return True
    except Exception:return False
with sync_playwright() as p:
    br=navigateur(p)
    rq("PATCH","joueurs/uL",{"fields":{"pseudo":sval("Léo")}})
    pg=telephone(br,"Léo",ESPION);pg.goto(APP);pg.evaluate(SEEN+DEFI);pg.reload();attend(pg,"!document.getElementById('dLoad')")
    pg.evaluate("__login('uL','Léo')");pg.wait_for_timeout(1500);pg.click("#btnPlay");pg.wait_for_selector("#storyGo",timeout=10000)
    ok("jouer l'histoire" in pg.inner_text("#storyGo").lower(),"bloc « Mode histoire · Chapitre 1 » sur l'accueil")
    pg.click("#storyGo");pg.wait_for_selector("#story:not([hidden])",timeout=10000)
    ok("Léo" in pg.inner_text("#sAcct") and pg.inner_text("#sNmB")=="Nico","combat ouvert : Léo contre Nico")
    pg.wait_for_timeout(800);pg.evaluate("document.getElementById('sVs').click()");t0=time.time()  # passe l'écran « VS » s'il est encore là
    casse=0
    for tour in range(1,14):
        ok_tour=attend(pg,f"document.getElementById('sTour').textContent==='{tour}'&&!document.getElementById('sGrid').classList.contains('bot')&&/Tape 2 fois pour lancer/.test(document.getElementById('sHint').textContent)",60000)
        if not ok_tour:ok(False,f"tour {tour} : à moi de jouer");break
        if tour==2:  # appui long sur la carte de Nico (sa jauge, pas sa tête) : sa grille (sa case du tour 1) tant qu'on reste appuyé, puis retour à la mienne
            b=pg.locator(".shud:not(.m)>.sside.r .shp").bounding_box();pg.mouse.move(b["x"]+b["width"]/2,b["y"]+b["height"]/2);pg.mouse.down();pg.wait_for_timeout(700)
            info=pg.inner_text("#sInfo");nd=pg.locator("#sGrid.peek .sc.done").count()
            pg.locator("#sGrid .sc:not(.done)").first.dispatch_event("click");pg.wait_for_timeout(200)
            attend(pg,"getComputedStyle(document.getElementById('sPfMe')).opacity<.5",3000)  # grisé en fondu (0,15 s), lent sur la CI
            foc=pg.evaluate("(()=>{const c=document.querySelector('#story .pkcard'),a=document.getElementById('sPfB').getBoundingClientRect(),b=document.querySelector('.shud>.sside.r').getBoundingClientRect(),i=document.getElementById('sInfo');if(!c)return'pas de cadre';const r=c.getBoundingClientRect();return[r.left<=Math.min(a.left,b.left),r.right>=Math.max(a.right,b.right),r.top<=a.top,r.bottom>=a.bottom,i.classList.contains('peek'),i.getBoundingClientRect().height<40,getComputedStyle(document.getElementById('sPfMe')).opacity<.5,!!i.querySelector('.pkh img')].join()})()")
            ok(foc=="true,true,true,true,true,true,true,true","focus : cadre or sur toute la carte de Nico, ma carte grisée, bandeau sur une ligne avec sa tête ("+foc+")")
            pg.screenshot(path="/tmp/appui-long-telephone.png")
            ok("nico" in info.lower() and nd==1,f"appui long sur Nico : sa grille avec sa case du tour 1 (« {info.splitlines()[0] if info else ''} », {nd} case)")
            pg.mouse.up();pg.wait_for_timeout(200)
            ok(pg.locator("#story .pkcard,#story .pkon,#story.pking").count()==0,"relâché : plus de cadre ni de grisé")
            ok("ta grille" in pg.inner_text("#sInfo").lower() and pg.locator("#sGrid.peek").count()==0 and pg.locator("#sGrid .sc.done").count()==1,"relâché : ma grille revient, rien n'a été inscrit pendant l'appui")
        for essai in range(5):  # un lancer ; s'il casse (dé penché ou monté sur un autre), on le relance
            x,y=coin_libre(pg,"#sZone");double_tap(pg,x,y)
            attend(pg,"!document.querySelector('#sGrid .sc.wait')||/relancer/.test(document.getElementById('sHint').textContent)",20000)
            if not pg.locator("#sGrid .sc.wait").count():break
            casse+=1;pg.wait_for_timeout(300)
        c=pg.locator("#sGrid .sc.hot")
        if not c.count():c=pg.locator("#sGrid .sc:not(.done)")  # rien ne rapporte : on raye une case
        k=c.first.get_attribute("data-k");c.first.click();pg.wait_for_timeout(300)
        if tour==1:ok(pg.locator(f"#sGrid .sc[data-k='{k}'].done").count()==1 or pg.locator("#sGrid.bot").count()==1,"tour 1 : case inscrite, Nico joue ensuite")
    ok(attend(pg,"!document.getElementById('sModal').hidden&&document.getElementById('sShare')",60000),f"13 tours joués ({time.time()-t0:.0f} s, {casse} lancer(s) cassé(s) relancé(s))")
    me,nico=[int(x) for x in pg.eval_on_selector_all("#sBox .sres div","e=>e.map(x=>x.lastChild.textContent.trim())")]
    won=me>nico;print("   score",me,"à",nico,flush=True)
    titre=pg.inner_text("#sBox h3")
    ok(titre==("Victoire !" if won else "Égalité" if me==nico else "Perdu…"),"écran de fin : "+titre)
    ok(int(pg.inner_text("#sScMe"))==me and int(pg.inner_text("#sScB"))==nico,"score de fin = score affiché en haut")
    ok(pg.locator("#sBox #sAgain").count()==1 and pg.locator("#sBox #sBack").count()==1,"boutons Rejouer / Revanche et Retour au club")
    # ---------- partage ----------
    pg.click("#sShare");pg.wait_for_timeout(800);pt=pg.evaluate("__partages")
    page="nico/" if won else "nico-gagne/"
    ok(len(pt)==1 and pt[0]["url"].endswith(page) and f"{me} à {nico}" in pt[0]["text"],"partage : bon lien ("+page+") et score dans le message")
    ok(pg.evaluate("__reparations")>=1,"partage : réparation de la bande noire iPhone lancée après la fenêtre de partage")
    ok(pg.inner_text("#sShare")!=("Partager mon score" if won else "Partager ma honte"),"bouton de partage : message de remerciement")
    pg.evaluate("navigator.share=undefined");pg.click("#sShare");pg.wait_for_timeout(800)
    cp=pg.evaluate("navigator.clipboard.readText().catch(e=>'erreur '+e)")
    ok("copié" in pg.inner_text("#sShare").lower() and page in cp and f"{me} à {nico}" in cp,"sans partage : lien et score copiés ("+pg.inner_text("#sShare")+" / "+cp[-40:]+")")
    # ---------- image de partage d'une partie en ligne (joueurs, scores, vainqueur) ----------
    t=pg.evaluate("""async()=>{const H=YamsAvatar.HABITUES;const s={p:[{ps:'Cesar',tot:277,av:H[0].id+':2'},{ps:'Jojo',tot:209},{ps:'Laurie69',tot:212,av:H[3].id+':1'}]};
      const b=await __yamsResultImg(s,[0,2,1]);const r=new FileReader();return await new Promise(ok=>{r.onload=()=>ok({n:b.size,u:r.result});r.readAsDataURL(b)})}""")
    ok(t["n"]>20000,"partage en ligne : image du résultat générée ("+str(t["n"]//1024)+" Ko)")
    open("/tmp/partage_enligne.png","wb").write(__import__("base64").b64decode(t["u"].split(",")[1]))
    # ---------- enregistrement sur le compte ----------
    pg.wait_for_timeout(2500)
    d,st=rq("GET","histoire/uL");n=fields(d).get("nico",{}) if st==200 else {}
    ok(st==200 and n.get("record")==me and n.get("parties")==1 and n.get("battu")==won,"combat enregistré sur le compte de Léo "+str({k:n.get(k) for k in ("record","parties","victoires","battu")}))
    d,st=rq("GET","classement_nico/uL");f=fields(d) if st==200 else {}
    ok(st==200 and f.get("pseudo")=="Léo" and f.get("record")==me,"Léo au classement contre Nico avec "+str(f.get("record")))
    # ---------- revanche, puis retour au club ----------
    pg.evaluate("sessionStorage.setItem('desBoss','1');localStorage.setItem('yamsDesBoss','1')")  # dés de Nico (flammes) pour la revanche
    pg.click("#sAgain");pg.wait_for_timeout(1200)
    ok(pg.inner_text("#sTour")=="1" and pg.inner_text("#sScMe")=="0" and pg.locator("#sModal[hidden]").count()==1,"revanche : nouveau combat, tour 1, 0 point")
    pg.evaluate("document.getElementById('sVs').click()")
    pret=attend(pg,"/Tape 2 fois pour lancer/.test(document.getElementById('sHint').textContent)",60000);t1=time.time()
    for essai in range(5):  # les flammes animées sont lentes sans carte graphique : on laisse jusqu'à 1 min par essai
        x,y=coin_libre(pg,"#sZone");double_tap(pg,x,y)
        attend(pg,"!document.querySelector('#sGrid .sc.wait')||/relancer/.test(document.getElementById('sHint').textContent)",60000)
        if not pg.locator("#sGrid .sc.wait").count():break
    etat=f"prêt={pret}, {essai+1} essai(s), {time.time()-t1:.0f} s, consigne « {pg.inner_text('#sHint')} », dés={len(des(pg))}, cases en attente={pg.locator('#sGrid .sc.wait').count()}, hud « {pg.inner_text('#sHud')} »"
    ok(not pg.locator("#sGrid .sc.wait").count() and len(des(pg))==5,"dés de Nico (flammes) : lancer joué normalement ("+etat+")")
    pg.click("#sQuit");pg.wait_for_timeout(800)
    ok(pg.locator("#sModal:not([hidden]) #sLeave").count()==1,"quitter en plein combat : confirmation demandée")
    pg.click("#sLeave");pg.wait_for_timeout(1200)
    ok(pg.locator("#story[hidden]").count()==1 and pg.locator("#storyGo").count()==1,"combat abandonné : retour au club")
    ok(str(me) in pg.inner_text("#storyBox"),"accueil : record de "+str(me)+" affiché sur le bloc Nico")
    ok(not pg.errs,"mode histoire : aucune erreur JavaScript")
    br.close()
fin("Histoire")
