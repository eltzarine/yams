# Le serveur du club (serveur/, Node) lancé pour un fichier de test : base SQLite neuve dans un dossier temporaire,
# le site servi par le même serveur, mode test (« Bearer owner » = administrateur, POST /test/login, compteur de lectures).
import os,sys,socket,subprocess,tempfile,time,atexit,urllib.request,shutil
ICI=os.path.dirname(os.path.abspath(__file__));RACINE=os.path.dirname(ICI);DONNEES=None;SERVEUR=os.path.join(RACINE,"serveur")
def port_libre():
    s=socket.socket();s.bind(("127.0.0.1",0));p=s.getsockname()[1];s.close();return p
def lancer(env_plus=None):
    port=port_libre();donnees=tempfile.mkdtemp(prefix="yams-test-");app=f"http://127.0.0.1:{port}"
    env=dict(os.environ,PORT=str(port),HOST="127.0.0.1",DATA_DIR=donnees,STATIC_DIR=RACINE,TEST_ADMIN="1",DEV_ECHO_CODE="1",
             ORIGINS=app,RP_ID="127.0.0.1",**(env_plus or {}))
    log=open(os.path.join(donnees,"serveur.log"),"w")
    pr=subprocess.Popen(["node","--import","./src/register.js","--disable-warning=ExperimentalWarning","src/main.js"],cwd=SERVEUR,env=env,stdout=log,stderr=subprocess.STDOUT)
    def stop():
        pr.terminate()
        try:pr.wait(5)
        except Exception:pr.kill()
        if os.environ.get("GARDER_LOG"):print("journal du serveur :",log.name)
        else:shutil.rmtree(donnees,ignore_errors=True)
    atexit.register(stop)
    for _ in range(100):
        try:
            urllib.request.urlopen(app+"/sante",timeout=1);break
        except Exception:
            if pr.poll() is not None:print(open(log.name).read());sys.exit("serveur arrêté au démarrage")
            time.sleep(.1)
    global DONNEES;DONNEES=donnees
    return app+"/"
