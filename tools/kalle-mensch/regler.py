# Sprechende Gesichtsregler: Richtung im Raum der Scan-Gesichter, die genau ein Maß ändert und die übrigen festhält
import numpy as np,json
Z=np.load('zw.npz',allow_pickle=True);hv=Z['hv'];ID=Z['ID'][:28];lm=eval([l for l in open('reg.py') if l.startswith('lm=')][0][3:]);hz={int(x):i for i,x in enumerate(hv)};L=lambda k:hz[lm[k]];x,y,z=0,1,2
P=np.zeros((len(hv),3));P[[hz[int(v)] for v in Z['HV']]]=Z['P'][:int(Z['nH'])]
ohr=np.flatnonzero(abs(P[:,0])>.082)
def d(*t): return lambda D:sum(w*D[L(k),a] for k,a,w in t)
M=[('Gesicht länger',d((27,y,1),(8,y,-1)),.010),('Kiefer breiter',d((12,x,1),(4,x,-1),(11,x,.5),(5,x,-.5)),.012),('Kinn vor',d((8,z,1),(57,z,-.6)),.005),('Wangenknochen',d((15,x,1),(1,x,-1),(14,x,.5),(2,x,-.5)),.010),('Augen größer',d((43,y,.5),(44,y,.5),(47,y,-.5),(46,y,-.5)),.0022),('Augenabstand',d((42,x,1),(39,x,-1)),.004),('Augen schräg',d((45,y,1),(42,y,-1)),.0022),('Brauen vorstehend',d((24,z,1),(23,z,.5),(43,z,-1.5)),.004),('Nase länger',d((27,y,1),(33,y,-1)),.006),('Nase breiter',d((35,x,1),(31,x,-1)),.0050),('Nase vor',d((30,z,1),(33,z,-.3),(27,z,-.7)),.005),('Nasenrücken',d((28,z,1),(29,z,.6),(27,z,-.8),(30,z,-.8)),.0024),('Mund breiter',d((54,x,1),(48,x,-1)),.0070),('Lippen voller',d((51,y,1),(62,y,-1),(66,y,1),(57,y,-1)),.0044),('Ohren abstehend',lambda D:np.abs(D[ohr,0]*np.sign(P[ohr,0])).mean() if 0 else (D[ohr,0]*np.sign(P[ohr,0])).mean(),.0035)]
A=np.array([[f(ID[i]) for i in range(28)] for _,f,_ in M]);S=np.array([s for *_,s in M]);B=A/S[:,None]
G=B.T@np.linalg.inv(B@B.T+np.eye(len(M))*.06);out=[]
for j,(n,_,s) in enumerate(M):
    v=G[:,j];nn=np.linalg.norm(v);v=v*min(1,2.6/nn);print(n,'Norm',nn.round(2),'Wirkung',(B@v)[j].round(2));out.append(dict(t=n,v=v.round(3).tolist()))
open('/home/claude/npc/daten/regler.json','w').write(json.dumps(out,ensure_ascii=False,separators=(',',':')))
