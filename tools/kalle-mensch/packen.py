# Fertige Datei für das Spiel: daten/mensch2.gz (Netz, Gewichte, Muskeln, Masken, Formen, Mimik)
import numpy as np,json,struct,gzip,subprocess,mh
from matplotlib.path import Path
from sicht import *
Z=np.load('zw.npz',allow_pickle=True);P,IX,UV,TEIL,kan,HV,hv,BV,NV,KD,BD,ID,NN,KOR,CF,CD,Eh=[Z[k] for k in('P','IX','UV','TEIL','kan','HV','hv','BV','NV','KD','BD','ID','NN','KOR','CF','CD','Eh')];EX=[str(x) for x in Z['EX']];nH=int(Z['nH']);NAMEN=[str(x) for x in Z['NAMEN']];n=len(P);hz={int(x):i for i,x in enumerate(hv)};H2=np.array([hz[int(x)] for x in HV]);N2=np.array([hz[int(x)] for x in NV])
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));schnitt=lambda p:p[...,1]-(1.535-.35*(p[...,2]+.005))
BN="pelvis spine chest head jaw uarmL farmL handL thighL shinL footL uarmR farmR handR thighR shinR footR uarmLx farmLx thighLx shinLx uarmRx farmRx thighRx shinRx".split()+[f'f{s}{i}{t}' for s in'LR' for i in'0123T' for t in'ab']+['schL','schR'];NB=len(BN);MN=22
def gew(p,t):
    np.concatenate([p,np.full((len(p),1),t)],1).astype(np.float32).tofile('/tmp/g.in');subprocess.run(['./gew','/tmp/g.in','/tmp/g.out'],check=True,stdout=subprocess.DEVNULL);o=np.fromfile('/tmp/g.out',np.float32).reshape(len(p),-1);return o[:,:NB],o[:,NB:NB+MN]
w0,mus=gew(P,0);w2,_=gew(P,2);w3,_=gew(P,3);x,y,z=P.T;ax=abs(x);armteil=(ax>.24)|((y>1.02));k=np.where(armteil,1,ss(.955,1.02,y))[:,None];k=np.where((ax>.26)[:,None],1,k);W=w0*k+w2*(1-k);k=((1-ss(.10,.165,y))*(ax<.26))[:,None];W=W*(1-k)+w3*k
hd=ss(-.05,.042,schnitt(P))*(ax<.14)*(y>1.44);W[:,3]+=W[:,4];W[:,4]=0;q=(ax<.14)&(y>1.44);W[q,3]=0;W[q]*=((1-hd[q])/np.maximum(1e-6,W[q].sum(1)))[:,None];W[q,3]+=hd[q];ist=np.arange(n)<nH;W[ist&(TEIL!=0)]=0;W[ist&(TEIL!=0),3]=1
from scipy.sparse import coo_matrix,csr_matrix
T=kan[IX];r=np.concatenate([T[:,0],T[:,1],T[:,2]]*2);s=np.concatenate([T[:,1],T[:,2],T[:,0],T[:,2],T[:,0],T[:,1]]);G=coo_matrix((np.ones(len(r)),(r,s)),(n,n)).tocsr();G.data[:]=1;G=csr_matrix(G.multiply(1/np.maximum(1,np.asarray(G.sum(1)))))
qy=-((ax-.183)*np.sin(.7)-(y-1.43)*np.cos(.7));hand=(ax>.4)&(qy<-.55);frei=~hand&(y<1.50)
for _ in range(5): A=.5*W+.5*(G@W);W=np.where(frei[:,None],A[kan],W)
for _ in range(3): A=.5*W+.5*(G@W);W=np.where((hand&(qy>-.66))[:,None],A[kan],W)
W/=W.sum(1,keepdims=True)
print('Bauch',mus[:,17:22].max(0))
NN=NN.astype(np.float64);mus[TEIL!=0]=0;mus[y>1.60]=0
vorn=ss(.02,.06,z)*ss(.25,.6,NN[:,2])*(TEIL==0);qu=ss(.004,.014,ax)*ss(.064,.050,ax);fu=lambda a,b:ss(a,a+.011,y)*ss(b,b-.011,y);mus[:,19]=np.maximum(mus[:,19],vorn*qu*np.maximum(fu(1.186,1.236),np.maximum(fu(1.136,1.187),fu(1.086,1.137)*.95)));mus[:,20]=np.maximum(mus[:,20],vorn*qu*fu(.985,1.087)*.8)
Pa=np.stack([ax,y,z],1);best=np.full(n,9.)
for a,b in(((.062,1.615,-.012),(.052,1.535,.016)),((.052,1.535,.016),(.012,1.462,.034))):
    a,b=np.array(a),np.array(b);t=np.clip(((Pa-a)@(b-a))/((b-a)@(b-a)),0,1);best=np.minimum(best,np.linalg.norm(Pa-a-t[:,None]*(b-a),axis=1))
mus[:,21]=np.exp(-(best/.0135)**2)*(TEIL==0)*(y<1.61)*(y>1.45)
for _ in range(4): mus=(.4*mus+.6*(G@mus))[kan]
# Weiche Gradienten der Muskelbäuche
NN=NN.astype(np.float64);tx=np.cross(NN,np.where((abs(NN[:,1])<.9)[:,None],[0,1,0],[1,0,0]));tx/=np.linalg.norm(tx,axis=1,keepdims=True)+1e-9;ty=np.cross(NN,tx);od=np.argsort(-mus,1)[:,:2];Gc=G.tocoo();ok=Gc.data>0;gi,gj=Gc.row,Gc.col
def grad(m):
    d=P[gj]-P[gi];u=(d*tx[gi]).sum(1);v=(d*ty[gi]).sum(1);q=1/(u*u+v*v+1e-8);f=mus[gj,m[gi]]-mus[gi,m[gi]];b=lambda a:np.bincount(gi,a,n);a0,a1,a2,b0,b1=b(u*u*q),b(u*v*q),b(v*v*q),b(u*f*q),b(v*f*q);D=a0*a2-a1*a1;D=np.where(D>1e-6,D,np.inf);return (tx*((b0*a2-b1*a1)/D)[:,None]+ty*((b1*a0-b0*a1)/D)[:,None])[kan]
g1,g2=grad(od[:,0]),grad(od[:,1]);mw=np.take_along_axis(mus,od,1);mi=od+np.where(x>0,0,MN)[:,None]
# Verdeckung und Dicke
aussen=np.isin(TEIL,(0,))
f=open('/tmp/s.in','wb');I2=IX;f.write(struct.pack('<ii',n,len(I2)));f.write(P.astype(np.float32).tobytes());f.write(NN.astype(np.float32).tobytes());f.write(I2.astype(np.int32).tobytes());f.close();subprocess.run(['./strahlen','/tmp/s.in','/tmp/s.out'],check=True);so=np.fromfile('/tmp/s.out',np.float32).reshape(n,2);ao=so[kan,0];dick=so[kan,1]
for _ in range(1): ao=(.6*ao+.4*(G@ao))[kan];dick=(.5*dick+.5*(G@dick))[kan]
gm=(TEIL==0)&(z>.03)&(ax<.066)&(y>1.56);dick=np.where(gm,np.maximum(dick,.62),dick)
# Masken am Kopf
D=np.load('ict.npz',allow_pickle=True);lm=eval([l for l in open('reg.py') if l.startswith('lm=')][0][3:]);vt=D['vt'];uvv=np.zeros((len(D['n']),2));fa=D['m']=='M_Face';f_,t_=D['f'][fa],D['ft'][fa];uvv[f_[f_>=0]]=vt[t_[f_>=0]]
aus=Path(uvv[[lm[i] for i in range(48,60)]]);inn=np.isin(np.arange(len(D['n'])),f_[f_>=0]);lip=np.zeros(n);vv=HV;im=aus.contains_points(uvv[vv],radius=.002)&(TEIL[:nH]==0)&(uvv[vv].sum(1)>0);lip[:nH]=im;lip=(.5*lip+.5*(G@lip))[kan];lip[(TEIL==4)&(z>.088)]=1
A=P[lm[8]] if 0 else None;K=P
ro=.8*np.exp(-(((ax-.042)**2+(y-1.630)**2+(z-.078)**2)/.017**2))+.9*np.exp(-((ax**2+(y-1.632)**2+(z-.121)**2)/.012**2))
nag=np.zeros(n)
from mh import VG,Q
# Nägel: aus der Fotohaut (Nagelflächen in MakeHuman sind eigene Flächenstreifen) – Lage über Fingerendglieder
FI=[(.031,-.642,.045,.040,.085),(.0105,-.642,.050,.045,.02),(-.0105,-.642,.047,.042,-.045),(-.031,-.636,.036,.033,-.12)]
qx=(ax-.183)*np.cos(.7)+(y-1.43)*np.sin(.7);ql=-((ax-.183)*np.sin(.7)-(y-1.43)*np.cos(.7));qz=z+.01
for zz,yy,l1,l2,sp in FI:
    ll=l1+l2;a=np.stack([qx-.0005,ql-yy,qz-zz],1);d=np.array([0,-np.cos(sp),np.sin(sp)]);t=a@d;s_=a-t[:,None]*d;nx=NN[:,0]*np.sign(x)*np.cos(.7)+NN[:,1]*np.sin(.7);g=ss(ll-.0125,ll-.0105,t)*ss(.0060,.0045,abs(s_[:,2]))*ss(.30,.55,nx)*(ax>.45);nag=np.maximum(nag,g)
b01=lambda a:np.clip(np.round(a*255),0,255).astype(np.uint8)
zon=np.stack([b01(lip),b01(nag),b01(np.clip(ro,0,1)),b01(dick),b01(ao),TEIL.astype(np.uint8)])
o4=np.argsort(-W,1)[:,:4];w4=np.take_along_axis(W,o4,1);w4/=w4.sum(1,keepdims=True);wq=np.round(w4*255).astype(int);wq[:,0]+=255-wq.sum(1);o4=np.where(wq>0,o4,0)
i8=lambda g:np.round(np.clip(g/100,-1,1)*127).astype(np.int8)
# Lidränder für die Wimpern: Hautring direkt außen am Lidspalt
sock=set(np.unique(D['f'][(D['m']=='M_BackHead')][D['f'][(D['m']=='M_BackHead')].min(1)>=13294]).tolist());sk=D['f'][D['m']=='M_BackHead'];sk=sk[(np.where(sk<0,99999,sk).max(1)>=13294)&(np.where(sk<0,99999,sk).max(1)<=14061)];se=set(sk[sk>=0].tolist());fs=set(f_[f_>=0].tolist());rand=se&fs;print('Lidrand',len(rand))
KK=P[:nH];hv0={int(v):i for i,v in enumerate(HV)};lid={}
nbr={}
for q in f_:
    q=[int(a) for a in q if a>=0]
    for i in range(len(q)): nbr.setdefault(q[i],set()).add(q[(i+1)%len(q)]);nbr.setdefault(q[(i+1)%len(q)],set()).add(q[i])
r1=set(b for a in rand for b in nbr.get(a,()))-rand;r2=set(b for a in r1 for b in nbr[a])-rand-r1
pos=lambda v:P[hv0[v]]
for s,nm in((1,'L'),(-1,'R')):
    a=[v for v in rand if pos(v)[0]*s>0];p=np.array([pos(v) for v in a]);i,j=(p[:,0]*s).argmin(),(p[:,0]*s).argmax();li=lambda v:p[i,1]+(pos(v)[0]-p[i,0])/(p[j,0]-p[i,0])*(p[j,1]-p[i,1])
    print(nm,len(a),p.min(0),p.max(0));R=[v for v in r1 if pos(v)[0]*s>0]
    for ob in(1,0): L=sorted([v for v in R if (pos(v)[1]>li(v))==bool(ob)],key=lambda v:pos(v)[0]*s);lid[nm+'ou'[1-ob]]=[hz[v] for v in L]
print({k:len(v) for k,v in lid.items()})
# ── Schreiben ──
out=[];teile=[]
def ab(name,a): a=np.ascontiguousarray(a);b=a.tobytes();b+=b'\0'*(-len(b)%4);teile.append([name,a.dtype.str[1:],a.size]);out.append(b)
def dq(a,spalten): a=a.reshape(-1,spalten).astype(np.int64);return np.concatenate([a[:1],a[1:]-a[:-1]]).astype(np.int16) # Differenzen je Spalte, nach Spalten sortiert
def ds(name,a,spalten): ab(name,dq(a,spalten).T)
ab('ix',np.concatenate([[IX.ravel()[0]],np.diff(IX.ravel().astype(np.int64))]).astype(np.int16) if 0 else (np.diff(np.concatenate([[0],IX.ravel().astype(np.int64)]))&65535).astype(np.uint16))
ab('h2',H2.astype(np.uint16));ab('bv',BV.astype(np.uint16));ab('n2',N2.astype(np.uint16));ab('kan',(np.arange(n)-kan).astype(np.uint16) if (np.arange(n)-kan).min()>=0 else kan.astype(np.uint16))
ds('uv',np.round(UV*32767),2);ab('zon',zon);ab('si',o4.astype(np.uint8).T);ab('sw',wq.astype(np.uint8).T);ab('mi',mi.astype(np.uint8).T);ab('mw',b01(np.clip(mw,0,1)).T);ab('mg',np.concatenate([i8(g1),i8(g2)],1).T)
hp=np.zeros((len(hv),3));hp[H2]=P[:nH];SP=4e-5;ds('hp',np.round((hp-[0,.9,0])/SP),3)
ab('cf',(np.diff(np.concatenate([[0],CF.ravel()]))&65535).astype(np.uint16));CVv=Z['CF'];import runpy
CV=np.load('kaefig.npy') if 0 else None
base=Z['cv'];ds('cv',np.round((base-[0,.9,0])/SP),3)
kq=np.flatnonzero(np.abs(KOR).max(1)>1e-5);ab('ki',kq.astype(np.uint16));ds('kv',np.round(KOR[kq]/2e-5),3)
SF=1e-5;ds('cd',np.round(np.concatenate(list(CD),1)/SF),CD.shape[0]*3)
tv=np.zeros(len(hv),int);tv[H2]=TEIL[:nH];weich=np.flatnonzero(~np.isin(tv,(6,7)));fest=np.isin(tv,(6,7));ab('wi',weich.astype(np.uint16))
ds('kd',np.round(np.concatenate(list(KD[:,weich]),1)/SF),KD.shape[0]*3);kf=KD[:,fest].mean(1);NI=28;ds('id',np.round(np.concatenate(list(ID[:NI][:,weich]),1)/SF),NI*3);idf=ID[:NI][:,fest].mean(1)
ei=[];ev=[];eb=[0];nam=[];SE=4e-6
for k,e in zip(EX,Eh):
    if k.startswith('Pupil') or k in('jawForward',): continue
    g=np.flatnonzero(np.linalg.norm(e,axis=1)>5e-5);nam.append(k);ei.append(np.diff(np.concatenate([[0],g])).astype(np.uint16));ev.append(dq(np.round(e[g]/SE),3).T.ravel());eb.append(eb[-1]+len(g))
ab('ei',np.concatenate(ei));ab('ev',np.concatenate(ev));print('Mimikpunkte',eb[-1])
H=dict(n=n,nH=nH,nB=len(BV),nhv=len(hv),bones=BN,teile=teile,formen=NAMEN,ni=NI,ex=nam,eb=eb,kf=kf.round(6).tolist(),idf=idf.round(6).tolist(),augen=Z['Ae'][:,:NI].round(6).tolist(),lid=lid,sp=SP,sf=SF,se=SE,kanrel=bool((np.arange(n)-kan).min()>=0),nc=len(base))
j=json.dumps(H,separators=(',',':')).encode();j+=b' '*(-len(j)%4);b=struct.pack('<I',len(j))+j+b''.join(out);open('mensch2.bin','wb').write(b);g=gzip.compress(b,9);open('mensch2.gz','wb').write(g);print(len(b),len(g))
for (a,_,_),q in zip(teile,out): print(a,len(q),len(gzip.compress(q,6)))
col=np.tile([[.62,.42,.33]],(n,1)).astype(np.float32);c1=col.copy();c1[:,0]=lip;c1[:,1]=nag;c1[:,2]=np.clip(ro,0,1);c2=np.repeat(ao[:,None],3,1).astype(np.float32);c3=np.repeat(dick[:,None],3,1).astype(np.float32);rg=np.random.default_rng(1).random((NB,3));c4=(W@rg).astype(np.float32);c5=np.clip(mus@np.random.default_rng(2).random((MN,3)),0,1).astype(np.float32)
L_=[bild(P,IX,c1,.3,W=460,H=560,mitte=(0,1.65,0),hoehe=.33)]+[bild(P,IX,c,.3,W=460,H=560,mitte=(0,1.65,0),hoehe=.33) for c in(c2,c3)]+[bild(P,IX,c4,0,W=460,H=560,mitte=(0,.9,0),hoehe=1.9),bild(P,IX,c5,0,W=460,H=560,mitte=(0,1.3,0),hoehe=.8),bild(P,IX,c5,3.14,W=460,H=560,mitte=(0,1.3,0),hoehe=.8),bild(P,IX,c1,-1.57,W=460,H=560,mitte=(-.58,.95,0),hoehe=.25),bild(P,IX,c4,1.57,W=460,H=560,mitte=(.58,.95,0),hoehe=.25)];reihe(L_).save('/tmp/v11.png')
