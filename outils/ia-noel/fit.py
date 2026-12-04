import numpy as np, json, itertools
V=np.fromfile("V.bin",dtype=np.float32).reshape(8192,64)
# sommes atteignables du haut pour chaque masque du haut
reach={}
for um in range(64):
    s={0}
    for f in range(6):
        if um>>f&1: s={min(63,a+c*(f+1)) for a in s for c in range(6)}
    reach[um]=s
rows=[];y=[]
for mask in range(8191):  # sans la feuille pleine
    um=mask&63; lm=mask>>6
    for up in reach[um]:
        rows.append((mask,up)); y.append(V[mask,up])
rows=np.array(rows); y=np.array(y,dtype=np.float64)
mask=rows[:,0]; up=rows[:,1]
lo=np.array([((~mask)>>(6+k))&1 for k in range(7)]).T.astype(float)  # case du bas libre
# G[upper open mask][up] = moyenne des résidus ; alternance
openU=(~mask)&63
cell=openU*64+up
a=np.zeros(7)
for it in range(30):
    r=y-lo@a
    G=np.zeros(4096); cnt=np.zeros(4096)
    np.add.at(G,cell,r); np.add.at(cnt,cell,1); G=np.where(cnt>0,G/np.maximum(cnt,1),0)
    r2=y-G[cell]
    a,*_=np.linalg.lstsq(lo,r2,rcond=None)
err=y-lo@a-G[cell]
print("a",np.round(a,2),"rmse",np.sqrt((err**2).mean()),"max",abs(err).max())
json.dump({"a":a.tolist(),"G":G.tolist(),"cnt":cnt.tolist()},open("fit.json","w"))
