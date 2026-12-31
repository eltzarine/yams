# Lance les tests de bout en bout (chacun avec son serveur du club et une base neuve), en quatre files en même temps pour aller plus vite :
# les anciens tests (règles, parcours, classement, budget de lectures, ménage) d'un côté, l'accueil, le mode histoire (dés 3D, plus lents) et la version ordinateur de l'autre.
# Appelé par « npm test » ; chaque ligne affichée est préfixée par sa file. Échoue si un seul test échoue.
import subprocess,sys,threading,time
FILES={"base":"node regles.test.mjs && python3 parcours.py && python3 classement.py && python3 lectures.py && python3 menage.py",
       "accueil":"python3 accueil.py && python3 western.py","histoire":"python3 histoire.py","ordinateur":"python3 ordinateur.py"}
codes={};verrou=threading.Lock()
def file(nom,cmd):
    t=time.time();pr=subprocess.Popen(cmd,shell=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,bufsize=1)
    for l in pr.stdout:
        with verrou:print(f"[{nom}] {l}",end="",flush=True)
    codes[nom]=pr.wait()
    with verrou:print(f"[{nom}] {'OK' if not codes[nom] else 'ÉCHEC'} en {time.time()-t:.0f} s",flush=True)
th=[threading.Thread(target=file,args=kv) for kv in FILES.items()];[x.start() for x in th];[x.join() for x in th]
ko=[n for n,c in codes.items() if c]
print("Tous les tests : "+("ÉCHEC ("+", ".join(ko)+")" if ko else "OK"));sys.exit(1 if ko else 0)
