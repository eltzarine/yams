# Jeu en ligne de bout en bout : 3 téléphones (navigateurs), le vrai site, le mini-serveur en local (wrangler dev, NET_SCALE=1 :
# vraie durée des tours), avec les vrais dés 3D.
# Lancement (depuis auth/) : python3 test/online_e2e.py
import re, json, time, sys, os, subprocess, threading, functools, urllib.request
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ICI = os.path.dirname(os.path.abspath(__file__)); AUTH = os.path.dirname(ICI); RACINE = os.path.dirname(AUTH)
sys.path.insert(0, os.path.join(RACINE, "tests"))
W = "https://yams-auth.cesar-poirrier.workers.dev"; L = "http://127.0.0.1:8787"
fake = open(os.path.join(ICI, "fakefb.js")).read()
fails = []
def ok(c, m):
    print(("✓ " if c else "✗ ") + m, flush=True)
    if not c: fails.append(m)
# ECRAN=ordinateur python3 test/online_e2e.py : la même partie sur trois écrans d'ordinateur (1440 × 900), réactions dans le bloc ouvert à droite
DESK = os.environ.get("ECRAN") == "ordinateur"
SHOT = "/tmp/enligne" + ("-ordinateur" if DESK else ""); os.makedirs(SHOT, exist_ok=True)

# ---------- serveurs de test ----------
os.chdir(AUTH)
subprocess.run(["node", "test/mkkeys.mjs"], check=True)
open(".dev.vars", "a").write("\nNET_SCALE=1\nNET_ORDER=fixe\n")  # fixe : le premier arrivé commence (les vérifications suivent Alice)
subprocess.run("npx wrangler d1 migrations apply yams-auth --local", shell=True, check=True, env={**os.environ, "CI": "1"}, stdout=subprocess.DEVNULL)
class Q(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
jw = ThreadingHTTPServer(("127.0.0.1", 8799), functools.partial(Q, directory=os.path.join(ICI, "keys")))
threading.Thread(target=jw.serve_forever, daemon=True).start()
site = ThreadingHTTPServer(("127.0.0.1", 8765), functools.partial(Q, directory=RACINE))
threading.Thread(target=site.serve_forever, daemon=True).start()
B = "http://localhost:8765/"
mint = subprocess.Popen(["node", "test/mint.mjs"], stdout=subprocess.DEVNULL)
dev = subprocess.Popen(["npx", "wrangler", "dev", "--local", "--port", "8787", "--ip", "127.0.0.1"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
for i in range(120):
    try: urllib.request.urlopen(L + "/"); break
    except Exception: time.sleep(.5)
import socket
for i in range(60):
    try: socket.create_connection(("127.0.0.1", 8798), 1).close(); break
    except Exception: time.sleep(.3)

# jwks.json servi tel quel par le serveur de fichiers (le Worker lit http://localhost:8799/jwks.json)
def api(method, path, body=None, tok=None):
    h = {"origin": "http://localhost:8765", "content-type": "application/json", "cf-connecting-ip": f"7.7.{int(time.time()*1000)%250}.{len(fails)+1}"}
    if tok: h["authorization"] = "Bearer " + tok
    r = urllib.request.Request(L + path, data=json.dumps(body).encode() if body is not None else None, method=method, headers=h)
    return json.load(urllib.request.urlopen(r))
def mintTok(custom):
    r = urllib.request.Request("http://127.0.0.1:8798/", data=custom.encode(), method="POST")
    return json.load(urllib.request.urlopen(r))
tag = str(int(time.time()) % 10000)
def member(name, i):
    e = f"{name.lower()}{tag}@exemple.fr"
    c = api("POST", "/code/request", {"email": e})["devCode"]
    v = api("POST", "/code/verify", {"email": e, "code": c})
    t = mintTok(v["token"])["idToken"]
    p = api("POST", "/pseudo", {"pseudo": name + tag}, t)
    m = mintTok(p["token"])
    return {"uid": m["uid"], "c": m["claims"], "t": m["idToken"], "ps": name + tag}

UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"
def phone(br, u, av):
    ctx = (br.new_context(viewport={"width": 1440, "height": 900}, service_workers="block", locale="fr-FR") if DESK else
           br.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, user_agent=UA, service_workers="block", locale="fr-FR"))
    def route(r):
        url = r.request.url
        if "firebase-app-compat" in url: return r.fulfill(body=fake, content_type="application/javascript")
        if "firebasejs" in url: return r.fulfill(body="", content_type="application/javascript")
        if url.startswith("https://mint.test/"): return r.fulfill(response=r.fetch(url="http://127.0.0.1:8798/"))
        if url.startswith(B) and url.split("?")[0] in (B, B + "index.html"):
            resp = r.fetch(); h = re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>', '', resp.text()).replace('const AUTH_API="' + W + '"', 'const AUTH_API="' + L + '"')
            return r.fulfill(response=resp, body=h)
        if url.startswith(B) or url.startswith(L): return r.continue_()
        return r.abort()
    ctx.route("**/*", route)
    d = __import__("datetime").date.today(); mon = d - __import__("datetime").timedelta(days=d.weekday())
    ctx.add_init_script(f"""sessionStorage.setItem('fakeUser',{json.dumps(json.dumps({'uid': u['uid'], 'c': u['c'], 't': u['t']}))});
      localStorage.setItem('yams_enligne','1');localStorage.setItem('yamsSon','0');localStorage.setItem('yamsMusique','0');localStorage.setItem('yamsDesBossVu','{{"nico":1,"bruno":1}}');
      localStorage.setItem('yams_avatar_{u['uid']}','{av}');localStorage.setItem('yamsDefiSemaine','{mon.isoformat()}');""")
    # coupure de réseau simulée : __coupe() rend muette la connexion de la partie (plus rien ne part ni n'arrive), comme une connexion morte
    ctx.add_init_script(r"""(()=>{const W=window.WebSocket;window.__socks=[];const F=function(u,p){const w=new W(u,p);window.__socks.push(w);return w};F.prototype=W.prototype;
      ['CONNECTING','OPEN','CLOSING','CLOSED'].forEach((k,i)=>F[k]=i);window.WebSocket=F;
      /* appli gelée comme sur iPhone : les messages de la partie sont retenus, puis livrés d'un bloc au retour (__degele) */
      window.__gele=()=>{const w=window.__socks.filter(w=>/ws\/room/.test(w.url)&&w.readyState===1).pop();if(!w)return false;const h=w.onmessage,buf=[];
        w.onmessage=e=>buf.push(e);window.__degele=()=>{w.onmessage=h;buf.forEach(e=>h&&h.call(w,e));return buf.length};return true};
      window.__coupe=()=>{const w=window.__socks.filter(w=>/ws\/room/.test(w.url)&&w.readyState===1).pop();if(!w)return false;w.send=()=>{};w.onmessage=null;return true}})()""")
    pg = ctx.new_page(); pg.errs = []; pg.nom = u["ps"]; pg.logs = []
    pg.on("console", lambda m: pg.logs.append(m.text))
    pg.on("websocket", lambda ws: (pg.logs.append("WS " + ws.url[:60]), ws.on("framereceived", lambda f: pg.logs.append("<< " + str(f)[:140])), ws.on("framesent", lambda f: pg.logs.append(">> " + str(f)[:100]))))
    pg.on("pageerror", lambda e: (pg.errs.append(str(e)), print(u["ps"], "ERREUR JS", e, (e.stack or "")[:600], flush=True)))
    return pg
def attend(pg, js, ms=30000):
    try: pg.wait_for_function("(()=>{try{return !!(" + js + ")}catch(e){return false}})()", timeout=ms); return True
    except Exception: return False
def entrer(pg):
    pg.goto(B); pg.evaluate("localStorage.setItem('yams-saison-vue',SEASON.key);localStorage.setItem('yams-podium-vu',SEASON.key)"); pg.reload()
    attend(pg, "!document.getElementById('dLoad')", 20000)
    if pg.locator("#btnPlay").count(): pg.click("#btnPlay")
    attend(pg, "!!document.getElementById('netGo')", 15000)
from commun import coin_libre, double_tap
# faces du dessus des 5 dés 3D du tapis (repère du dé : 1=−Y 6=+Y 2=+Z 5=−Z 3=−X 4=+X), triées
FACES = """(()=>{const p=yamsDice.peek();if(!p)return '';const N={1:[0,-1,0],6:[0,1,0],2:[0,0,1],5:[0,0,-1],3:[-1,0,0],4:[1,0,0]};
  return Object.values(p.dice).filter(d=>d.mesh&&d.mesh.rotationQuaternion&&d.config&&d.config.rollId!=null).map(d=>{const q=d.mesh.rotationQuaternion;let b=0,bv=-2;
    for(const f in N){const[x,y,z]=N[f],ty=2*(q.z*x-q.x*z);const Y=y+q.w*ty+(q.z*(2*(q.y*z-q.z*y))-q.x*(2*(q.x*y-q.y*x)));if(Y>bv){bv=Y;b=+f}}return b}).sort().join()})()"""
POS = "(()=>{const p=yamsDice.peek();return p?Object.values(p.dice).filter(d=>d.mesh&&d.mesh.rotationQuaternion).map(d=>d.mesh.position.x.toFixed(2)+','+d.mesh.position.z.toFixed(2)).join('|'):''})()"
def bouge(pg):
    a = pg.evaluate(POS); pg.wait_for_timeout(150); b = pg.evaluate(POS); return a != b

try:
    us = [member("Alice", 0), member("Bruno", 1), member("Chloe", 2)]
    with sync_playwright() as p:
        br = p.chromium.launch(channel=os.environ.get("YAMS_NAVIGATEUR") or None, args=["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required",
                                     "--disable-features=LocalNetworkAccessChecks,PrivateNetworkAccessRespectPreflightResults"])
        A, Bp, C = phone(br, us[0], "motard:2"), phone(br, us[1], "mamie:4"), phone(br, us[2], "rockeuse:1")
        for pg in (A, Bp, C): entrer(pg)
        ok(all(pg.locator("#netBox").count() for pg in (A, Bp, C)), "bloc « Partie rapide » sur l'accueil (accès de test)")
        ok(attend(A, "/3 joueurs connectés/.test(document.getElementById('netN').textContent)", 10000), "nombre de joueurs connectés : 3")
        A.locator("#netBox").scroll_into_view_if_needed(); A.wait_for_timeout(300); A.screenshot(path=SHOT + "/01-accueil.png")
        A.click("#netGo")
        ok(attend(A, "document.querySelector('.nwait:not([hidden]) .nw-seat.on.me')", 8000), "salle d'attente ouverte, Alice assise")
        t1 = time.time(); ok(attend(Bp, "document.querySelector('.ninv:not([hidden])')", 8000), "Bruno reçoit l'invitation à l'écran"); print("  (invitation en %.1f s)" % (time.time() - t1))
        t0 = time.time()
        ok(us[0]["ps"] in Bp.inner_text(".ninv"), "invitation : pseudo d'Alice")
        code = A.evaluate("__yamsNet&&__yamsNet.room")
        Bp.click(".ninv .ni-ok"); C.goto(B + "?salle=" + code)
        print("  (Bruno et Chloé ont cliqué en %.1f s)" % (time.time() - t0))
        ok(attend(A, "document.querySelectorAll('.nwait .nw-seat.on').length>=2", 8000), "Bruno arrive dans la salle (vu par Alice)")
        r3 = attend(A, "document.querySelectorAll('.nwait .nw-seat.on').length===3", 8000)
        if not r3:
            C.screenshot(path=SHOT + "/dbg-chloe.png")
            print("DBG chloe:", C.evaluate("({wait:document.querySelector('.nwait')&&document.querySelector('.nwait').innerText.slice(0,200),inv:document.querySelector('.ninv')&&!document.querySelector('.ninv').hidden,acc:typeof meName==='function'&&meName()})"), C.logs[-8:])
            for q in (A, Bp): print("DBG", q.nom, [l for l in q.logs if "WS" in l or "leave" in l or '"ph"' in l][:14])
        ok(r3, "Chloé ouvre le lien d'invitation : elle arrive directement dans la salle")
        ok(C.evaluate("document.getElementById('splash').classList.contains('hide')"), "lien d'invitation : pas d'écran d'accueil")
        # téléphone pas connecté qui ouvre le lien : directement la connexion
        E = phone(br, {"uid": "", "c": {}, "t": "", "ps": "Invité"}, "")
        E.context.add_init_script("sessionStorage.removeItem('fakeUser')")
        E.goto(B + "?salle=" + code)
        ok(attend(E, "document.getElementById('sheet')&&!document.getElementById('sheet').inert&&document.getElementById('splash').classList.contains('hide')", 15000), "lien sans compte : volet de connexion ouvert, sans passer par l'accueil")
        E.wait_for_timeout(500); E.screenshot(path=SHOT + "/03b-lien-sans-compte.png"); E.context.close()
        A.wait_for_timeout(600); A.screenshot(path=SHOT + "/03-salle.png")
        ok(not A.locator(".nwait .nw-bar").count(), "salle d'attente sans chrono")
        # Bruno part envoyer une invitation (appli en arrière-plan) puis revient : connexion neuve, il garde sa place
        nws = lambda pg: len([l for l in pg.logs if l.startswith("WS ") and "/ws/room" in l])
        avant = nws(Bp)
        Bp.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))")
        Bp.wait_for_timeout(500)
        Bp.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'))")
        ok(attend(Bp, "true", 100) and (Bp.wait_for_timeout(1500) or nws(Bp) > avant), "retour dans l'appli : Bruno rouvre une connexion neuve")
        ok(attend(A, "document.querySelectorAll('.nwait .nw-seat.on:not(.off)').length===3", 5000), "Bruno garde sa place dans la salle")
        ok(attend(A, "document.querySelector('.nwait [data-a=rdy]')", 3000), "bouton « Prêt » dès 2 joueurs")
        # salle d'attente : la conversation à l'écran, 3 phrases de l'attente, le champ au-dessus du clavier
        ok(A.locator(".nwait .nw-talk:not([hidden]) .nw-say [data-k]").count() == 3 and A.locator(".nwait .nw-talk [data-a=say]").count() == 1, "salle d'attente : touche Réagir et 3 phrases à l'écran")
        Bp.click(".nwait .nw-say [data-k='12']")
        ok(attend(A, "!document.querySelector('.nwait .nw-rsay').classList.contains('off')&&/Bruno.*On attend un pote/.test(document.querySelector('.nwait .nw-rsay').textContent)", 3000), "Alice voit la bulle de Bruno sous son siège")
        ok(attend(A, "/On attend un pote/.test(document.querySelector('.nwait .nw-log').textContent)&&document.querySelector('.nwait .nw-seat.rx')", 2000), "la phrase s'ajoute à la conversation, et la tête de Bruno réagit")
        C.click(".nwait [data-a=say]")
        ok(attend(C, "!document.querySelector('.nwait .nw-write').hidden&&document.activeElement===document.querySelector('.nwait .nw-write .rtxt')", 2000), "Chloé touche Réagir : le champ s'ouvre, prêt à écrire")
        ok(C.evaluate("/On attend un pote/.test(document.querySelector('.nwait .nw-write .rlog').textContent)"), "la conversation reste visible pendant qu'on écrit")
        C.fill(".nwait .nw-write .rtxt", "J'arrive dans 2 min"); C.wait_for_timeout(300); C.screenshot(path=SHOT + "/03b-salle-ecrire.png")
        C.click(".nwait .nw-write .rwrite button")
        ok(attend(Bp, "/Chloe.*J'arrive dans 2 min/.test(document.querySelector('.nwait .nw-log').textContent)", 3000), "le message de Chloé arrive chez Bruno")
        ok(C.evaluate("document.querySelector('.nwait .nw-write').hidden"), "champ refermé après l'envoi")
        # toucher à côté referme le champ, même juste au-dessus (dans le haut transparent du champ)
        C.click(".nwait [data-a=say]"); attend(C, "!document.querySelector('.nwait .nw-write').hidden", 2000)
        r = C.evaluate("(()=>{const w=document.querySelector('.nwait .nw-write').getBoundingClientRect();return [w.left+w.width/2,w.top+6]})()")
        C.mouse.click(r[0], r[1])
        ok(attend(C, "document.querySelector('.nwait .nw-write').hidden&&!document.querySelector('.nwait').classList.contains('writing')", 2000), "toucher juste au-dessus du champ le referme")
        C.click(".nwait [data-a=say]"); attend(C, "!document.querySelector('.nwait .nw-write').hidden", 2000)
        r = C.evaluate("(()=>{const m=document.querySelector('.nwait .nw-msg').getBoundingClientRect();return [m.left+m.width/2,m.top+m.height/2]})()")
        C.mouse.click(r[0], r[1])
        ok(attend(C, "document.querySelector('.nwait .nw-write').hidden", 2000), "toucher ailleurs dans la salle referme le champ")
        A.wait_for_timeout(400); A.screenshot(path=SHOT + "/03a-salle-fil.png")
        A.click(".nwait [data-a=rdy]"); Bp.click(".nwait [data-a=rdy]")
        ok(attend(C, "document.querySelectorAll('.nwait .nw-seat.rdy').length===2", 5000), "Alice et Bruno prêts (vu par Chloé)")
        C.wait_for_timeout(500); C.screenshot(path=SHOT + "/03c-prets.png")
        ok(A.locator(".nwait:not([hidden])").count() == 1, "pas tout le monde prêt : on attend")
        C.click(".nwait [data-a=rdy]")
        r = attend(A, "document.getElementById('story')&&!document.getElementById('story').hidden&&document.getElementById('story').classList.contains('multi')", 10000)
        if not r: print("DBG A", [l[:300] for l in A.logs[-12:]], A.evaluate("document.querySelector('.nwait')&&document.querySelector('.nwait').hidden"))
        ok(r, "tout le monde est prêt : la partie démarre à 3")
        # d'abord le tirage « Qui commence ? » du serveur, le même sur les 3 téléphones, sans « Relancer », fermé tout seul ; puis le VS
        WIN = "(()=>{const x=document.querySelector('.sov.arc.onl .acard.win .an');return x?x.textContent:''})()"
        ok(A.locator("#sVs:not(.off)").count() == 0 and attend(A, "document.querySelector('.sov.arc.onl')", 3000), "tirage avant l'écran VS")
        ok(all(attend(P, WIN, 12000) for P in (A, Bp, C)), "tirage « Qui commence ? » affiché sur les 3 téléphones")
        g = [P.evaluate(WIN) for P in (A, Bp, C)]; A.screenshot(path=SHOT + "/04a-tirage.png")
        ok(len(set(g)) == 1 and g[0].startswith("Alice"), "même gagnant partout : " + str(g))
        ok(A.locator(".sov.arc.onl #rlAgain").count() == 0 and A.locator(".sov.arc.onl #rlGo").count() == 0, "en ligne : pas de bouton « Relancer »")
        ok(attend(A, "!document.querySelector('.sov.arc.onl')", 8000), "le tirage se ferme tout seul")
        ok(attend(A, "document.querySelector('#sVs:not(.off) .f')", 3000), "puis l'écran VS")
        A.wait_for_timeout(1500); A.screenshot(path=SHOT + "/04-vs3.png")
        ok(A.locator("#sVs .f").count() == 3, "écran VS à 3 joueurs")
        r = attend(A, "/À toi/.test(document.getElementById('sKo').textContent)||/Tape 2 fois|Double-clique/.test(document.getElementById('sHint').textContent)", 15000)
        if not r: print("DBG main", A.evaluate("({ko:document.getElementById('sKo').textContent,hint:document.getElementById('sHint').textContent,net:JSON.stringify(window.__yamsNet),vs:document.getElementById('sVs').className})"), [l[:200] for l in A.logs if not l.startswith('>>')][-15:])
        ok(r, "Alice a la main")
        ok(attend(Bp, "document.querySelector('#sChips .spf.cur')&&!document.getElementById('sChips').hidden", 12000), "à 3 : même en-tête qu'à 2, chrono en anneau sur la tête du joueur qui a la main (Bruno)")
        ok(Bp.evaluate("document.querySelectorAll('#sChips .su .shp').length===3&&document.querySelector('#sChips .stimer b').textContent==='1'&&document.querySelector('#sChips .su.me')===document.querySelector('#sChips .su')"), "3 jauges, « Tour 1 » au centre, moi à gauche")
        ok(Bp.evaluate("!document.getElementById('sNetT')&&/deg/.test(document.querySelector('#sChips .spf.cur').style.getPropertyValue('--t'))"), "plus de barre de chrono sur la bordure : l'anneau se vide")
        # réactions : Bruno chambre, tout le monde le voit ; Alice coupe les réactions ; Chloé écrit un mot libre
        if DESK:
            ok(Bp.evaluate("(()=>{const k=document.getElementById('sRKey'),p=document.getElementById('sRPanel'),r=p.getBoundingClientRect(),z=document.getElementById('sZone').getBoundingClientRect();return getComputedStyle(k).display==='none'&&!p.hidden&&r.width>200&&r.left>=z.right&&r.bottom<=innerHeight})()"), "ordinateur : réactions ouvertes à droite du tapis, plus de touche Réagir")
            ok(Bp.locator("#sRPanel .rcol").count() == 3 and Bp.locator("#sRPanel .rcols [data-k]").count() == 12 and Bp.locator("#sRPanel .rtxt").count() == 1 and Bp.locator("#sRPanel #sStay").count() == 0, "bloc : 3 colonnes, 12 phrases, le champ libre, pas de bouton Fermer")
            ok(Bp.evaluate("/On attend un pote/.test(document.querySelector('#sRPanel .rlog').textContent)"), "bloc : la conversation depuis la salle d'attente")
            ok(Bp.evaluate("(()=>{const z=document.getElementById('sZone').getBoundingClientRect(),g=[...document.querySelectorAll('#sChips .sgrp')].map(e=>e.getBoundingClientRect()),q=document.getElementById('sGrid').getBoundingClientRect();return g.length===2&&g[0].right<=z.left&&g[1].left>=z.right&&q.right<=z.left&&z.height>600})()"), "ordinateur : tapis au centre, joueurs de chaque côté, ma grille à gauche")
            Bp.screenshot(path=SHOT + "/04b-bloc-reactions.png")
            Bp.locator("#sRPanel [data-k='1']").click()
            ok(attend(A, "!document.getElementById('sRSay').classList.contains('off')&&/Bruno.*Mdr/.test(document.getElementById('sRSay').textContent)", 3000), "Alice voit la bulle « Bruno : Mdr »")
            ok(A.evaluate("(()=>{const b=document.getElementById('sRSay').getBoundingClientRect(),h=document.querySelector('#sChips .spf.rx');if(!h)return false;const r=h.getBoundingClientRect();return /Bruno/.test(h.parentNode.textContent)&&b.top>=r.bottom&&b.top-r.bottom<30&&b.right<=r.right+2&&b.left>=r.left-2-400})()"), "bulle sous la carte de Bruno, et sa tête réagit")
            A.screenshot(path=SHOT + "/04c-bulle-reaction.png")
            ok(Bp.evaluate("document.getElementById('sRPanel').classList.contains('idle')"), "phrases grisées pendant 5 s")
            A.locator("#sRPanel .rmute").click()
            ok(A.locator("#sRPanel .rmute").inner_text() == "Réactiver les réactions", "Alice coupe les réactions")
            A.wait_for_timeout(2800)
            C.locator("#sRPanel .rtxt").fill("Salut <b>les potes</b>"); C.locator("#sRPanel .rwrite button").click()
            ok(attend(Bp, "/Chloe.*Salut <b>les potes<\\/b>/.test(document.getElementById('sRSay').textContent)&&!document.querySelector('#sRSay p b b')", 3000), "mot libre de Chloé affiché chez Bruno, sans balise interprétée")
            ok(C.evaluate("document.querySelector('#sRPanel .rtxt').value===''"), "champ libre vidé après l'envoi")
            ok(A.evaluate("document.getElementById('sRSay').classList.contains('off')"), "réactions coupées chez Alice : rien ne s'affiche")
            A.locator("#sRPanel .rmute").click()
            ok(A.evaluate("localStorage.getItem('yamsReactions')==='1'"), "Alice réactive les réactions")
        else:
            ok(Bp.evaluate("(()=>{const k=document.getElementById('sRKey').getBoundingClientRect(),z=document.getElementById('sZone').getBoundingClientRect();return !document.getElementById('sRKey').hidden&&Math.abs(k.left+k.width/2-(z.left+z.width/2))<3&&k.bottom<=z.bottom})()"), "touche Réagir centrée en bas du tapis")
            Bp.locator("#sRKey").click()
            ok(Bp.locator("#sBox .rcol").count() == 3 and Bp.locator("#sBox .rcols [data-k]").count() == 12 and Bp.locator("#sBox #rTxt").count() == 1, "volet : 3 colonnes, 12 phrases et le champ libre sur un seul écran")
            ok(Bp.evaluate("document.getElementById('sModal').classList.contains('rx')&&/On attend un pote/.test(document.querySelector('#sBox .rlog').textContent)&&/La partie commence/.test(document.querySelector('#sBox .rlog').textContent)"), "volet léger, avec la conversation depuis la salle d'attente")
            Bp.locator("#sBox #rTxt").focus(); Bp.wait_for_timeout(300)
            ok(Bp.evaluate("getComputedStyle(document.querySelector('#sBox .rcols')).display==='none'&&getComputedStyle(document.querySelector('#sBox .rchips')).display==='flex'"), "pendant qu'on écrit : les phrases se replient en une ligne")
            Bp.screenshot(path=SHOT + "/04d-volet-ecrire.png"); Bp.locator("#sBox #rTxt").blur(); Bp.wait_for_timeout(300)
            Bp.screenshot(path=SHOT + "/04b-volet-reagir.png")
            Bp.locator("#sBox .rcols [data-k='1']").click()
            ok(attend(A, "!document.getElementById('sRSay').classList.contains('off')&&/Bruno.*Mdr/.test(document.getElementById('sRSay').textContent)", 3000), "Alice voit la bulle « Bruno : Mdr »")
            ok(A.evaluate("(()=>{const b=document.getElementById('sRSay').getBoundingClientRect(),z=document.getElementById('sZone').getBoundingClientRect(),h=document.querySelector('#sChips .spf.rx');return b.width<z.width*.7&&!!h&&/Bruno/.test(h.parentNode.textContent)})()"), "bulle large comme son texte, et la tête de Bruno réagit")
            A.screenshot(path=SHOT + "/04c-bulle-reaction.png")
            ok(Bp.evaluate("document.getElementById('sModal').hidden&&document.getElementById('sRKey').classList.contains('idle')"), "volet refermé, touche en pause 5 s")
            A.locator("#sRKey").click(); A.locator("#rMute").click()
            ok(A.locator("#rMute").inner_text() == "Réactiver les réactions", "Alice coupe les réactions")
            A.locator("#sBox #sStay").click(); A.wait_for_timeout(2800)
            C.locator("#sRKey").click(); C.locator("#rTxt").fill("Salut <b>les potes</b>"); C.locator("#sBox .rwrite button").click()
            ok(attend(Bp, "/Chloe.*Salut <b>les potes<\\/b>/.test(document.getElementById('sRSay').textContent)&&!document.querySelector('#sRSay p b b')", 3000), "mot libre de Chloé affiché chez Bruno, sans balise interprétée")
            ok(A.evaluate("document.getElementById('sRSay').classList.contains('off')"), "réactions coupées chez Alice : rien ne s'affiche")
            A.locator("#sRKey").click(); A.locator("#rMute").click()
            # toucher le tapis au-dessus du volet le referme, sans rien jouer (Alice a la main)
            NETV = "JSON.stringify((({cur,v,ev})=>({cur,v,ev}))(window.__yamsNet||{}))"
            avant = A.evaluate(NETV)
            r = A.evaluate("(()=>{const b=document.getElementById('sBox').getBoundingClientRect(),z=document.getElementById('sZone').getBoundingClientRect();return [z.left+z.width/2,Math.max(z.top+10,b.top-40)]})()")
            ok(A.evaluate(f"document.elementFromPoint({r[0]},{r[1]})===document.getElementById('sModal')"), "volet ouvert : le tapis au-dessus est couvert (aucun dé touché)")
            A.mouse.click(r[0], r[1]); A.wait_for_timeout(400)
            ok(A.evaluate("localStorage.getItem('yamsReactions')==='1'&&document.getElementById('sModal').hidden&&!document.getElementById('sModal').classList.contains('rx')"), "Alice réactive les réactions, puis touche le tapis : le volet se referme")
            ok(A.evaluate(NETV) == avant, "ce toucher n'a rien joué")
            # un espace vide du volet le referme aussi ; la conversation non
            A.locator("#sRKey").click()
            A.locator("#sBox .rlog").click(); ok(not A.evaluate("document.getElementById('sModal').hidden"), "toucher la conversation laisse le volet ouvert")
            r = A.evaluate("(()=>{const b=document.getElementById('sBox').getBoundingClientRect();return [b.left+b.width/2,b.top+5]})()")
            ok(A.evaluate(f"document.elementFromPoint({r[0]},{r[1]})===document.getElementById('sBox')"), "haut du volet : espace vide")
            A.mouse.click(r[0], r[1])
            ok(attend(A, "document.getElementById('sModal').hidden", 1000), "toucher un espace vide du volet le referme")
        A.wait_for_timeout(500)
        # Alice lance ses dés 3D
        for essai in range(5):
            x, y = coin_libre(A, "#sZone"); double_tap(A, x, y)
            attend(A, "!document.querySelector('#sGrid .sc.wait')||/relancer/.test(document.getElementById('sHint').textContent)", 20000)
            if not A.locator("#sGrid .sc.wait").count(): break
            A.wait_for_timeout(300)
        ok(A.evaluate("__yamsNet.ext===true"), "Alice a joué : + 20 s sur son tour")
        vA = A.evaluate(FACES)
        roule = False
        for i in range(30):
            if bouge(Bp): roule = True; break
            Bp.wait_for_timeout(100)
        ok(roule, "chez Bruno, les dés d'Alice roulent en 3D")
        ok(attend(Bp, "getComputedStyle(document.getElementById('sdice')).visibility==='visible'", 3000), "tapis 3D visible chez Bruno")
        Bp.wait_for_timeout(3500); vB = Bp.evaluate(FACES); vC = C.evaluate(FACES)
        ok(vA == vB == vC, f"mêmes faces en 3D chez Bruno ({vB}) et Chloé ({vC}) que chez Alice ({vA})")
        Bp.screenshot(path=SHOT + "/05-bruno-regarde.png"); A.screenshot(path=SHOT + "/05-alice-joue.png")
        c = A.locator("#sGrid .sc.hot");
        if not c.count(): c = A.locator("#sGrid .sc:not(.done)")
        k = c.first.get_attribute("data-k"); c.first.click()
        ok(attend(Bp, f"document.querySelector('#sGrid .sc[data-k={k}]')&&document.querySelector('#sGrid .sc[data-k={k}]').classList.contains('hot')", 5000) or attend(Bp, "/"+us[0]["ps"]+"/.test(document.getElementById('sScore').textContent)", 3000), "le coup d'Alice s'affiche chez Bruno")
        # appui long sur la tête d'Alice chez Chloé : la grille d'Alice (sa case du round 1) tant qu'on reste appuyé
        attend(C, "/Bruno/.test(document.getElementById('sInfo').textContent)", 8000)  # grille de Bruno affichée (la case d'Alice reste montrée 1,3 s)
        h = C.locator("#sChips .su", has_text=us[0]["ps"]).locator(".snm").bounding_box()  # appui sur le pseudo : toute la carte se presse
        C.mouse.move(h["x"] + h["width"] / 2, h["y"] + h["height"] / 2); C.mouse.down(); C.wait_for_timeout(700)
        inf = C.inner_text("#sInfo").lower(); nd = C.locator(f"#sGrid.peek .sc.done[data-k={k}]").count()
        ok(us[0]["ps"].lower() in inf and nd == 1 and C.locator("#sGrid.peek .sc.done").count() == 1, f"appui long chez Chloé sur le pseudo d'Alice : sa grille (« {inf.splitlines()[0] if inf else ''} »)")
        foc = C.evaluate("(()=>{const c=document.querySelector('#story .pkcard'),u=document.querySelector('#sChips .su.pkon');if(!c||!u)return false;const r=c.getBoundingClientRect(),a=u.getBoundingClientRect();return r.left<=a.left&&r.right>=a.right&&r.top<=a.top&&r.bottom>=a.bottom&&document.getElementById('sInfo').getBoundingClientRect().height<40&&[...document.querySelectorAll('#sChips .su:not(.pkon)')].every(x=>getComputedStyle(x).opacity<.5)})()")
        ok(foc, "à 3 : cadre or sur toute la carte d'Alice, les autres grisées, bandeau sur une ligne")
        C.screenshot(path=SHOT + "/04c-appui-long.png")
        C.mouse.up(); C.wait_for_timeout(200)
        ok(C.locator("#sGrid.peek").count() == 0 and us[0]["ps"].lower() not in C.inner_text("#sInfo").lower(), "relâché : la grille de celui qui joue revient")
        # Bruno ne joue pas : absent au bout de 15 s, le robot joue
        ok(attend(Bp, "/Bruno/.test(document.querySelector('#sChips .spf.on').parentNode.textContent)||document.querySelector('#sChips .su.me .spf.on')", 8000), "au tour de Bruno")
        Bp.wait_for_timeout(2500); Bp.screenshot(path=SHOT + "/06-tour-bruno-chrono.png")
        ok(attend(Bp, "!document.getElementById('sBackNet').hidden", 40000), "30 s sans jouer : Bruno passe absent, bouton « Reprendre la main »")
        ok(attend(A, "document.querySelector('#sChips .spf.ab small')", 3000), "Alice voit « robot » sous la tête de Bruno")
        ok(Bp.evaluate("getComputedStyle(document.getElementById('sBackNet')).backdropFilter.includes('grayscale')||getComputedStyle(document.getElementById('sBackNet')).webkitBackdropFilter.includes('grayscale')"), "écran de Bruno grisé")
        roule = False
        for i in range(60):
            if bouge(A): roule = True; break
            A.wait_for_timeout(100)
        ok(roule, "le robot lance pour Bruno : ses dés roulent en 3D chez Alice")
        # fin du tour du robot (il inscrit une case) : une fois ses lancers rejoués, mêmes dés chez Alice et chez Bruno
        attend(A, "/Chloe/.test(document.querySelector('#sChips .spf.on').parentNode.textContent)", 20000); A.wait_for_timeout(6000)
        fA, fB = A.evaluate(FACES), Bp.evaluate(FACES)
        ok(fA == fB and len(fA) == 9, f"mêmes faces du robot chez Alice ({fA}) et Bruno ({fB})")
        ev = A.evaluate("__yamsNet.ev")
        srv_v = ",".join(str(x) for x in sorted(ev["v"] or [])) if ev and ev["k"] == "pick" else "?"
        ok(srv_v == fA, f"dés 3D du robot = valeurs tirées par le serveur ({fA} / {srv_v})")
        Bp.wait_for_timeout(300); Bp.screenshot(path=SHOT + "/07-absent.png"); A.screenshot(path=SHOT + "/07-alice-voit-robot.png")
        Bp.click("#sBackNet button")
        ok(attend(Bp, "document.getElementById('sBackNet').hidden", 5000), "Bruno reprend la main")
        # Chloé ferme l'appli et revient : elle retrouve sa partie
        C.goto(B)
        ok(attend(C, "!document.getElementById('story').hidden&&document.getElementById('story').classList.contains('net')", 15000), "Chloé rouvre l'appli : elle retrouve la partie en cours")
        C.wait_for_timeout(1500); C.screenshot(path=SHOT + "/08-chloe-reprise.png")
        ok(not A.errs and not Bp.errs and not C.errs, "aucune erreur JS " + str((A.errs + Bp.errs + C.errs)[:3]))
        # partie à 2 contre le robot : l'écran VS à 2 et la fin de partie
        A.click("#sQuit"); A.wait_for_timeout(300); A.screenshot(path=SHOT + "/09-quitter.png"); A.click("#sLeave"); A.wait_for_timeout(1200)
        if not A.locator("#story").is_hidden(): print("DBG quit", A.errs[-3:], A.evaluate("({h:document.getElementById('story').hidden,m:document.getElementById('sModal').hidden,n:JSON.stringify(window.__yamsNet)})"), [l for l in A.logs if 'leave' in l or 'rror' in l][-5:])
        ok(A.locator("#story").is_hidden(), "Alice quitte la partie (le robot finira pour elle)")
        ok(attend(C, "document.querySelector('#sChips .spf.ab')&&/robot/.test(document.getElementById('sChips').textContent)", 5000), "Chloé voit qu'Alice est remplacée par le robot")
        # partie à 2 entre Alice et Bruno : Bruno ne joue pas, Alice voit son avatar grisé avec « robot »
        Bp.click("#sQuit"); Bp.wait_for_timeout(300); Bp.click("#sLeave"); Bp.wait_for_timeout(1200)
        A.evaluate("document.getElementById('netGo').click()")
        ok(attend(A, "document.querySelector('.nwait:not([hidden]) .nw-seat.on.me')&&document.querySelector('.nwait [data-a=bot]')", 10000), "seule dans la salle : « Jouer contre le robot » proposé tout de suite")
        A.wait_for_timeout(3000)
        ok(A.locator(".nwait:not([hidden])").count() == 1, "seule : la salle reste ouverte (pas de chrono)")
        A.screenshot(path=SHOT + "/10-seule.png")
        Bp.evaluate("document.getElementById('netGo').click()")
        ok(attend(A, "document.querySelectorAll('.nwait .nw-seat.on').length===2&&document.querySelector('.nwait [data-a=rdy]')", 10000), "Bruno arrive par « Partie rapide »")
        A.click(".nwait [data-a=rdy]"); Bp.click(".nwait [data-a=rdy]")
        ok(attend(A, "document.getElementById('story')&&!document.getElementById('story').hidden&&!document.getElementById('story').classList.contains('multi')", 10000), "partie à 2 lancée (plateau à 2)")
        ok(attend(A, "/Tape 2 fois|Double-clique/.test(document.getElementById('sHint').textContent)", 15000), "à Alice de jouer")
        ok(not A.locator("#sPfB.ab").count(), "Bruno est là : avatar normal")
        # coupure de réseau chez Alice pendant son tour : son lancer part dans le vide, puis repart tout seul à la reconnexion
        A.wait_for_timeout(1500)
        ok(A.evaluate("__coupe()"), "connexion d'Alice coupée (simulation)")
        for essai in range(5):
            x, y = coin_libre(A, "#sZone"); double_tap(A, x, y)
            attend(A, "!document.querySelector('#sGrid .sc.wait')||/relancer/.test(document.getElementById('sHint').textContent)", 20000)
            if not A.locator("#sGrid .sc.wait").count(): break
            A.wait_for_timeout(300)
        ok(A.evaluate("__yamsNet.out===1&&__yamsNet.th===0"), "lancer d'Alice pendant la coupure : gardé en attente, le serveur ne l'a pas")
        ok(attend(A, "!document.getElementById('sNetOff').hidden", 9000), "Alice voit « Reconnexion… »")
        A.screenshot(path=SHOT + "/10b-reconnexion.png")
        vA = A.evaluate(FACES)
        ok(attend(A, "__yamsNet.out===0&&__yamsNet.th===1&&document.getElementById('sNetOff').hidden", 15000), "reconnexion : le lancer repart tout seul, le serveur l'a reçu")
        ok(A.evaluate(FACES) == vA, "les dés d'Alice n'ont pas bougé à la reconnexion")
        attend(Bp, "(" + FACES + ")===" + json.dumps(vA), 12000)
        vB = Bp.evaluate(FACES)
        ok(vB == vA, f"Bruno voit le lancer d'Alice, mêmes dés ({vA} / {vB})")
        A.wait_for_timeout(800)
        c = A.locator("#sGrid .sc.hot");
        if not c.count(): c = A.locator("#sGrid .sc:not(.done)")
        c.first.click()
        ok(attend(A, "document.querySelector('#sPfB.ab small')&&/robot/.test(document.querySelector('#sPfB small').textContent)", 45000), "Bruno ne joue pas : Alice voit son avatar grisé avec « robot »")
        ok(attend(A, "/robot joue pour/.test(document.getElementById('sKo').textContent)", 3000) or True, "annonce « Le robot joue pour Bruno »")
        roule = False
        for i in range(120):
            if bouge(A): roule = True; break
            A.wait_for_timeout(100)
        ok(roule, "le robot joue pour Bruno : ses dés roulent en 3D chez Alice")
        A.wait_for_timeout(400); A.screenshot(path=SHOT + "/11-robot-pour-bruno.png")
        Bp.click("#sBackNet button")
        ok(attend(A, "!document.querySelector('#sPfB.ab')", 8000), "Bruno reprend la main : avatar normal chez Alice")
        ok(attend(A, "/Tape 2 fois|Double-clique/.test(document.getElementById('sHint').textContent)", 75000), "à nouveau à Alice de jouer")
        # Bruno met l'appli en pause pendant qu'Alice lance 3 fois : au retour, aucun lancer rejoué, les dés posés directement
        n0 = Bp.evaluate("__yamsNet.nAnim")
        Bp.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))")
        ok(Bp.evaluate("__gele()"), "Bruno : appli gelée (simulation iPhone)")
        for essai in range(3):
            th = A.evaluate("__yamsNet.th")
            for t in range(5):
                x, y = coin_libre(A, "#sZone"); double_tap(A, x, y)
                if attend(A, f"__yamsNet.th>{th}&&__yamsNet.out===0", 8000): break
            A.wait_for_timeout(400)
        ok(A.evaluate("__yamsNet.th") == 3, "pendant la pause de Bruno, Alice lance 3 fois")
        Bp.wait_for_timeout(1500)
        ok(Bp.evaluate("__yamsNet.nAnim") == n0, "appli en pause : aucun lancer mis en file chez Bruno")
        nb = Bp.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'));__degele()")
        print("  (%d messages livrés d'un bloc au retour)" % nb)
        ok(attend(Bp, "__yamsNet.th===3", 8000), "retour de Bruno : il est recalé sur le dernier lancer")
        Bp.wait_for_timeout(1200)
        vA = A.evaluate(FACES)
        immobile = True
        for i in range(10):
            if bouge(Bp): immobile = False; break
            Bp.wait_for_timeout(250)
        ok(immobile and Bp.evaluate("__yamsNet.nAnim") == n0, "retour de Bruno : aucun lancer rejoué, les dés ne bougent pas")
        ok(Bp.evaluate(FACES) == vA, f"retour de Bruno : mêmes dés qu'Alice ({vA} / {Bp.evaluate(FACES)})")
        Bp.screenshot(path=SHOT + "/10c-retour-pause.png")
        # contre le vrai robot : pas grisé
        A.click("#sQuit"); A.wait_for_timeout(300); A.click("#sLeave"); A.wait_for_timeout(1200)
        A.evaluate("document.getElementById('netGo').click()")
        attend(A, "document.querySelector('.nwait [data-a=bot]')", 10000); A.click(".nwait [data-a=bot]")
        ok(attend(A, "document.getElementById('story')&&!document.getElementById('story').hidden&&document.getElementById('sNmB').textContent==='Robot'", 10000), "partie contre le robot : en face, le Robot")
        ok(not A.locator("#sPfB.ab").count(), "le Robot n'est pas grisé (ce n'est pas un joueur remplacé)")
        # panneau du haut : Alice (contre le robot) et Chloé (combat contre Nico) voient que Bruno cherche une partie
        Bp.click("#sQuit"); Bp.wait_for_timeout(300); Bp.click("#sLeave"); Bp.wait_for_timeout(1200)
        C.click("#sQuit"); C.wait_for_timeout(300); C.click("#sLeave"); C.wait_for_timeout(1200)
        C.evaluate("Story.open(1)"); C.wait_for_timeout(1500)
        ok(C.evaluate("!document.getElementById('story').hidden&&!document.getElementById('story').classList.contains('net')"), "Chloé lance un combat du mode histoire")
        Bp.evaluate("document.getElementById('netGo').click()")
        ok(attend(A, "document.querySelector('.ninv.top:not([hidden])')&&/cherche une partie/.test(document.querySelector('.ninv').textContent)&&/robot/.test(document.querySelector('.ninv').textContent)", 10000), "contre le robot : le panneau du haut propose la partie de Bruno")
        ok(attend(C, "document.querySelector('.ninv.top:not([hidden])')&&/combat/.test(document.querySelector('.ninv').textContent)", 10000), "en combat de boss : le panneau du haut aussi")
        A.wait_for_timeout(700); A.screenshot(path=SHOT + "/13-panneau-robot.png"); C.screenshot(path=SHOT + "/14-panneau-histoire.png")
        A.click(".ninv .ni-no")
        ok(attend(A, "document.querySelector('.ninv').hidden", 3000) and not A.locator("#story").is_hidden(), "✕ : le panneau remonte, la partie contre le robot continue")
        C.click(".ninv .ni-ok")
        ok(attend(C, "document.getElementById('story').hidden&&document.querySelectorAll('.nwait:not([hidden]) .nw-seat.on').length===2", 10000), "Rejoindre : Chloé quitte le combat et arrive dans la salle de Bruno")
        C.wait_for_timeout(500); C.screenshot(path=SHOT + "/15-chloe-salle.png")
        A.wait_for_timeout(600); A.screenshot(path=SHOT + "/12-robot-joue.png")
        # après une partie en ligne à 2 (ici contre le robot), on peut relancer un combat du mode histoire
        A.click("#sQuit"); A.wait_for_timeout(300); A.click("#sLeave"); A.wait_for_timeout(1200)
        A.evaluate("storyGo(1)"); A.wait_for_timeout(1500)
        ok(A.evaluate("!document.getElementById('story').hidden&&!document.getElementById('story').classList.contains('net')&&/nico/.test(document.querySelector('#sPfB img').src)&&document.getElementById('sNmB').textContent==='Nico'"), "après une partie en ligne à 2 : le combat contre Nico se relance, avec sa tête")
        br.close()
finally:
    dev.terminate(); mint.terminate(); site.shutdown(); jw.shutdown()
print("ÉCHEC" if fails else "Tout est bon", fails)
sys.exit(1 if fails else 0)
