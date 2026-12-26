# Baut den ganzen Menschen: gescannter ICT-Kopf + MakeHuman-Körper, in Kalles Bindepose, mit allen Formen für den Creator
import numpy as np,mh,json,struct,subprocess,gzip,cv2
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix,csr_matrix
from matplotlib.path import Path
from koerper2 import pose,arm
from sicht import *
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));SKI=.009858768;ICT0=np.array([0,3.614325,7.99481]);EYE=np.array([.0315,1.667,.0735]);AUF=np.array([0,1.667,.0735])
ZI=lambda q:(q-ICT0)*SKI+AUF
from koerper2 import hals
schnitt=lambda p:p[...,1]-(1.535-.35*(p[...,2]+.005))
# ── Formen ──
F0=dict(basis=(1,0,.5,.5),frau=(0,0,.5,.5),mk=(1,0,1,.5),ms=(1,0,0,.5),md=(1,0,.5,1),mn=(1,0,.5,0),fk=(0,0,1,.5),fs=(0,0,0,.5),fd=(0,0,.5,1),fn=(0,0,.5,0),ma=(1,1,.5,.5),fa=(0,1,.5,.5),asia=(1,0,.5,.5,(0,1,0)),afrika=(1,0,.5,.5,(0,0,1)));NAMEN=list(F0)[1:]
ROH={k:mh.mensch(*a) for k,a in F0.items()};PO={k:hals(pose(v)) for k,v in ROH.items()}
bez=lambda k:'frau' if k[0]=='f' and k!='frau' else 'basis'
DC=np.stack([PO[k]-PO[bez(k)] for k in NAMEN]);BC=PO['basis']
# ── Käfig: Körperflächen unterhalb des Schnitts ──
kf,kt=mh.KOERPER,mh.KT;c=schnitt(BC[kf]);ins=(mh.VT[kt][:,:,0].mean(1)>.63)&(mh.VT[kt][:,:,1].mean(1)>.145)&(mh.VT[kt][:,:,1].mean(1)<.84);w=(c.min(1)<.03)&~(ins&(BC[kf][:,:,1].min(1)>1.45));CF=kf[w];CT=kt[w];u=np.unique(CF);re=np.full(mh.NK,-1);re[u]=np.arange(len(u));CF=re[CF];CV=BC[u];CD=DC[:,u]
def unterteile(F,nv): # Reihenfolge: Punkte, Kanten (nach erstem Auftreten), Flächen
    E={};fe=np.zeros_like(F);ef=[];ev=[]
    for i,f in enumerate(F):
        for j in range(4):
            a,b=int(f[j]),int(f[(j+1)%4]);k=(a,b) if a<b else (b,a)
            if k not in E: E[k]=len(ev);ev.append(k);ef.append([])
            fe[i,j]=E[k];ef[E[k]].append(i)
    return np.array(ev),fe,ef
EV,FE,EF=unterteile(CF,len(CV));ne=len(EV);nf=len(CF);nv=len(CV)
def cc(P): # Catmull-Clark einer Verschiebung/Position (n,3)
    fp=P[CF].mean(1);rand=np.array([len(x)<2 for x in EF]);f0=np.array([x[0] for x in EF]);f1=np.array([x[-1] for x in EF]);mid=P[EV].mean(1);ep=np.where(rand[:,None],mid,(mid*2+fp[f0]+fp[f1])/4)
    R=np.zeros((nv,3));Q=np.zeros((nv,3));n=np.zeros(nv);m=np.zeros(nv);rb=np.zeros((nv,3));rn=np.zeros(nv)
    np.add.at(Q,CF.ravel(),np.repeat(fp,4,0));np.add.at(n,CF.ravel(),1)
    for s in(0,1): np.add.at(R,EV[:,s],mid);np.add.at(m,EV[:,s],1);np.add.at(rb,EV[rand][:,s],mid[rand]);np.add.at(rn,EV[rand][:,s],1)
    n=np.maximum(n,1);m=np.maximum(m,1);vp=(Q/n[:,None]+2*R/m[:,None]+(n[:,None]-3)*P)/n[:,None];vp=np.where(rn[:,None]>0,P*.5+rb/np.maximum(rn,1)[:,None]*.5,vp);return np.concatenate([vp,ep,fp]).astype(np.float32)
FV=cc(CV);UVq=mh.VT[CT];ff=[];fu=[]
for i in range(nf):
    q=UVq[i];mi=q.mean(0)
    for j in range(4): ff.append([CF[i,j],nv+FE[i,j],nv+ne+i,nv+FE[i,j-1]]);fu.append([q[j],(q[j]+q[(j+1)%4])/2,mi,(q[j]+q[j-1])/2])
ff=np.array(ff);fu=np.array(fu,np.float32)
# ── Kopf ──
D=np.load('ict.npz',allow_pickle=True);n=D['n'];M=D['m'];fi=np.arange(len(M));I=D['I'];E=D['E'];EX=[str(x) for x in D['ex']];K=ZI(n).astype(np.float32);f=D['f'];ft=D['ft'];vt=D['vt']
haut=np.isin(M,['M_Face','M_BackHead'])&(fi<11144);ck=schnitt(K);teil=np.zeros(len(M),int)-1;teil[haut]=0;teil[(fi>=11144)&(M=='M_BackHead')]=4;fa_=f.max(1);teil[(teil==4)&(f.min(1)>=13294-0)]=8
alle4=(M=='M_BackHead')&(fi>=11144);teil[alle4]=np.where(np.where(f[alle4]<0,1e9,f[alle4]).min(1)>=13294,8,4);teil[M=='M_GumsTongue']=7;teil[M=='M_Teeth']=6
fm=np.where(f<0,f[:,:1],f);ok=(teil>=0)&((teil>0)|(ck[fm].min(1)>0));f,ft,M,teil,fi=f[ok],ft[ok],M[ok],teil[ok],fi[ok]
# kleine Inseln am Schnitt weg: nur der größte zusammenhängende Hautteil bleibt (hier unnötig, Schnitt ist glatt)
# Ausgabepunkte: (Punkt, UV)
A0,A1=np.array([1344,496,704]),np.array([1464,1200,508]) # Kacheln im Atlas (Bildpunkte, von oben)
def atlas(uv,k): a=A0 if k==0 else A1;q=uv-np.floor(uv.mean(0) if 0 else [k,0]);return np.array([(a[0]+4+q[0]*(a[2]-8))/2048,(a[1]+4+(1-q[1])*(a[2]-8))/2048])
key={};HV=[];HU=[];HT=[];HI=[]
for a,b,t,m in zip(f,ft,teil,M):
    r=[]
    for x,y in zip(a,b):
        if x<0: continue
        k=(int(x),int(y) if t==0 else -1,t)
        if k not in key: key[k]=len(HV);HV.append(x);HU.append(atlas(vt[y],0 if m=='M_Face' else 1) if t==0 else np.zeros(2));HT.append(t)
        r.append(key[k])
    HI.append(r[:3]); 
    if len(r)==4: HI.append([r[0],r[2],r[3]])
HV=np.array(HV);HU=np.array(HU,np.float32);HT=np.array(HT);HI=np.array(HI);nH=len(HV);print('Kopf',nH,len(HI))
# ── Körper an den Hals anlegen ──
hs=np.unique(f[teil==0]);TIi=tris(D['f'][haut]);NIi=normalen(K,TIi);ui=np.unique(TIi);tr=cKDTree(K[ui])
def anhalsen(p,w):
    d,k=tr.query(p,k=8);q=ui[k];W=1/(d+1e-4)**2;W/=W.sum(1,keepdims=True);z=(K[q]*W[...,None]).sum(1);nn=(NIi[q]*W[...,None]).sum(1);nn/=np.linalg.norm(nn,axis=1,keepdims=True);z=p-nn*((p-z)*nn).sum(1,keepdims=True);return p+(z-p)*w[:,None]
cb=schnitt(FV);wb=ss(-.055,-.004,cb)*(np.abs(FV[:,0])<.14)*(FV[:,1]>1.40);KOR=np.zeros_like(FV);g=wb>0;KOR[g]=anhalsen(FV[g],wb[g])-FV[g];FB=FV+KOR
bl=schnitt(FB)[ff].max(1)<-.007;ff,fu=ff[bl],fu[bl]
# größten Zusammenhang behalten
from scipy.sparse.csgraph import connected_components
r=np.concatenate([ff[:,i] for i in range(4)]);s=np.concatenate([ff[:,(i+1)%4] for i in range(4)]);_,lab=connected_components(coo_matrix((np.ones(len(r)),(r,s)),(len(FV),)*2));g=np.bincount(lab[ff[:,0]]).argmax();b=lab[ff[:,0]]==g;print('Körperinseln weg',(~b).sum());ff,fu=ff[b],fu[b]
key={};BV=[];BU=[];BI=[]
for a,b in zip(ff,fu):
    r=[]
    for x,y in zip(a,b):
        k=(int(x),int(round(y[0]*4096)),int(round(y[1]*4096)))
        if k not in key: key[k]=len(BV);BV.append(x);BU.append([y[0],1-y[1]])
        r.append(key[k])
    BI+=[[r[0],r[1],r[2]],[r[0],r[2],r[3]]]
BV=np.array(BV);BU=np.array(BU,np.float32);BI=np.array(BI)
# ── Naht am Hals ──
def schleife(T,kan):
    e={}
    for t in T:
        for i in range(3): a,b=int(kan[t[i]]),int(kan[t[(i+1)%3]]);e[(a,b)]=1
    nx={a:b for (a,b) in e if (b,a) not in e};al=[];off=set(nx)
    while off:
        a=next(iter(off));L=[a];off.discard(a)
        while nx[L[-1]]!=a and nx[L[-1]] in off: L.append(nx[L[-1]]);off.discard(L[-1])
        al.append(L)
    return al
hk={};kanH=np.array([hk.setdefault(int(x),i) for i,x in enumerate(HV)]);T0=HI[HT[HI[:,0]]==0];AL=schleife(T0,kanH);LH=min(AL,key=lambda L:K[HV[L]][:,1].mean());bk={};kanB=np.array([bk.setdefault(int(x),i) for i,x in enumerate(BV)]);LB=max(schleife(BI,kanB),key=lambda L:FB[BV[L]][:,1].mean());print('Schleifen',len(LH),len(LB))
PH=K[HV];PB=FB[BV]
wi=lambda p:np.arctan2(p[:,0],p[:,2]+.012)
def ordnen(L,P):
    if np.median(np.diff(wi(P[L])))<0: L=L[::-1]
    i=wi(P[L]).argmin();L=L[i:]+L[:i];a=np.maximum.accumulate(wi(P[L]));return L,a
LH,aH=ordnen(LH,PH);LB,aB=ordnen(LB,PB)
# neue Punkte: Kopfrand mit Körper-UV; UV aus der Rumpfinsel (nächster Körperpunkt, plus Übergang)
dH=[];tb=cKDTree(PB[LB]);NV=[];NU=[]
for x in LH: d,j=tb.query(PH[x]);NV.append(HV[x]);NU.append(BU[LB[j]])
nn0=len(NV);BO=nH;NO=nH+len(BV);S=[];i=j=0;A=len(LH);B=len(LB)
while i<A or j<B:
    ai=aH[(i+1)%A]+(2*np.pi if i+1>=A else 0);aj=aB[(j+1)%B]+(2*np.pi if j+1>=B else 0);h=NO+i%A;b=BO+LB[j%B]
    if j>=B or(i<A and ai<aj): S.append([h,NO+(i+1)%A,b]);i+=1
    else: S.append([h,BO+LB[(j+1)%B],b]);j+=1
S=np.array(S);P=np.concatenate([PH,PB,K[np.array(NV)]]).astype(np.float32);N0=len(P);print('Naht',len(S))
fn=np.cross(P[S[:,1]]-P[S[:,0]],P[S[:,2]]-P[S[:,0]]);aus=(P[S].mean(1)-[0,0,-.012])*[1,0,1]
if (fn*aus).sum()<0: S=S[:,[0,2,1]]
UV=np.concatenate([HU,BU,np.array(NU,np.float32)]);IX=np.concatenate([HI,BI+BO,S]);TEIL=np.concatenate([HT,np.zeros(len(BV)+nn0,int)])
kan=np.concatenate([kanH,kanB+BO,np.array(LH)]) # verschweißt für Normalen
# Ausrichtung prüfen
print('Volumen',(np.cross(P[IX[:,0]],P[IX[:,1]])*P[IX[:,2]]).sum()/6)
def norm(P): 
    w=normalen(P,kan[IX].astype(np.int32));return w[kan]
NN=norm(P)
# ── MakeHuman-Gesichtsformen auf den Scan übertragen ──
R=np.load('reg.npz');X=ZI(R['X']);TM=R['TM'];mitte=X[TM].mean(1);tm=cKDTree(mitte)
def bary(Q):
    d,j=tm.query(Q,k=12);best=np.full(len(Q),1e9);o=np.zeros((len(Q),3),int);W=np.zeros((len(Q),3))
    for c in range(12):
        t=TM[j[:,c]];A_,B_,C_=X[t[:,0]],X[t[:,1]],X[t[:,2]];e0,e1,e2=B_-A_,C_-A_,Q-A_;a=(e0*e0).sum(1);bb=(e0*e1).sum(1);cc_=(e1*e1).sum(1);d0=(e0*e2).sum(1);d1=(e1*e2).sum(1);den=a*cc_-bb*bb+1e-18;s=np.clip((cc_*d0-bb*d1)/den,0,1);q=np.clip((a*d1-bb*d0)/den,0,1);sm=np.maximum(1,s+q);s/=sm;q/=sm;p=A_+e0*s[:,None]+e1*q[:,None];dd=((p-Q)**2).sum(1);g=dd<best;best[g]=dd[g];o[g]=t[g];W[g]=np.stack([1-s-q,s,q],1)[g]
    return o,W
hv=np.unique(HV);hz={int(x):i for i,x in enumerate(hv)};Ph=K[hv];teilv=np.full(len(n),-1);teilv[HV]=HT;tv=teilv[hv];o,W=bary(Ph);nr=len(hv)
r=[];s=[]
for t in(D['f'][:]):
    q=[hz[int(x)] for x in t if x>=0 and int(x) in hz]
    if len(q)<3: continue
    for i in range(len(q)): r+=[q[i],q[(i+1)%len(q)]];s+=[q[(i+1)%len(q)],q[i]]
G=coo_matrix((np.ones(len(r)),(r,s)),(nr,nr)).tocsr();G.data[:]=1;G=csr_matrix(G.multiply(1/np.maximum(1,np.asarray(G.sum(1)))))
hi=tv==0;tk=cKDTree(Ph[hi]);hidx=np.flatnonzero(hi);lid=[1052+0];LMe=[3661,4390,3927,3924,2608,3272];LMe2=[1147,4269,3360]
augen=np.array([hz[x] for x in (3661,4390,3927,3924,2608,3272)]);MO=[1507,1542,1537,1528,1518,1511,3742,3751,3756,3721,3725,3732]
ch=schnitt(Ph);wk=ss(.0,.055,ch);KD=[]
BD=np.stack([cc(d) for d in CD]);hoch=ss(-.10,-.01,schnitt(FB))*(np.abs(FB[:,0])<.2)*(FB[:,1]>1.36);BD[:,:,1]*=(1-.92*hoch)[None];wn=1-ss(.004,.055,ch);rb_=np.unique(ff[schnitt(FB)[ff].max(1)>-.05]);tn=cKDTree(FB[rb_]);nd,nj=tn.query(Ph,k=6);nw=1/(nd+.002)**2;nw/=nw.sum(1,keepdims=True)
for i,k in enumerate(NAMEN):
    d=(DC[i][o]*W[...,None]).sum(1);
    for _ in range(10): z=.5*d+.5*(G@d);d=np.where(hi[:,None],z,d)
    au=np.r_[d[augen]];au=(au.mean(0)+au.mean(0)*[-1,1,1])/2;d=d-au*wk[:,None]
    q,j=tk.query(Ph[~hi],k=6);w=1/(q+1e-4)**2;w/=w.sum(1,keepdims=True);d[~hi]=(d[hidx[j]]*w[...,None]).sum(1);mu=d[[hz[x] for x in MO if x in hz]].mean(0)*[0,1,1];zz=np.isin(tv,(6,7,4));d[zz]=np.where((tv[zz]==4)[:,None],d[zz]*.6+mu*.4,mu);KD.append((d+((BD[i][rb_[nj]]*nw[...,None]).sum(1)-d)*wn[:,None]).astype(np.float32))
KD=np.stack(KD) # Formen×Kopfpunkte

NI_=44;ID=(I[:NI_][:,hv]*SKI*wk[None,:,None]).astype(np.float32);
ob=ID.copy() # Augenmitte: Höhe/Tiefe der Augen bleibt (Blicksteuerung), seitlich darf sie wandern
np.savez('zw.npz',P=P,IX=IX,UV=UV,TEIL=TEIL,kan=kan,HV=HV,hv=hv,BV=BV,NV=np.array(NV),KD=KD,BD=BD,ID=ID,nH=nH,NN=NN,KOR=KOR,CF=CF,CD=CD,cv=CV,EX=EX,Eh=(E[:,hv]*SKI*wk[None,:,None]).astype(np.float32),NAMEN=NAMEN,Ae=np.stack([I[:NI_,21451:23021].mean(1),I[:NI_,23021:24591].mean(1)])*SKI,lash=K[25351:26719],lashE=(E[:,25351:26719]*SKI).astype(np.float32),lashI=(I[:NI_,25351:26719]*SKI).astype(np.float32))
if __name__=='__main__':
    L_=[bild(P,IX,None,y,W=460,H=560,mitte=(0,1.56,0),hoehe=.56,ns=NN) for y in(0,.8,1.57,3.14)]
    hz2=np.array([hz[int(x)] for x in HV]);nz=np.array([hz[int(x)] for x in NV])
    def mit(kopf,koerper): q=P.copy();q[:nH]+=kopf[hz2];q[nH:nH+len(BV)]+=koerper[BV];q[nH+len(BV):]+=kopf[nz];return q
    rg=np.random.default_rng(3)
    for k in(('frau',),('ma',),('asia',),('afrika',),('md',),('mk',),('frau','fa'),('frau','fd')):
        a=sum(KD[NAMEN.index(x)] for x in k);b=sum(BD[NAMEN.index(x)] for x in k);q=mit(a,b);L_.append(bild(q,IX,None,.5,W=460,H=560,mitte=(0,1.60,0),hoehe=.45,ns=norm(q)))
    for i in range(4): a=np.tensordot(rg.normal(size=NI_)*.8,ID,1);q=mit(a,BD[0]*0);L_.append(bild(q,IX,None,.4,W=460,H=560,mitte=(0,1.65,0),hoehe=.33,ns=norm(q)))
    reihe(L_).save('/tmp/v9.png');print(len(P),len(IX))
