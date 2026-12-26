# Kleidung (MakeHuman CC0: T-Shirt + Jeans) an alle Körperformen angepasst, in Kalles Bindepose, dazu die Schuhe aus dem eigenen Netz
import numpy as np,mh,json,struct,gzip,cv2,os
import koerper2 as K2
from kleid import *
from sicht import *
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix,csr_matrix
from scipy.sparse.csgraph import connected_components
Z=np.load('zw.npz',allow_pickle=True);P0=Z['P'];IX=Z['IX'];kan=Z['kan'];NAMEN=[str(x) for x in Z['NAMEN']]
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
F0=dict(basis=(1,0,.5,.5),frau=(0,0,.5,.5),mk=(1,0,1,.5),ms=(1,0,0,.5),md=(1,0,.5,1),mn=(1,0,.5,0),fk=(0,0,1,.5),fs=(0,0,0,.5),fd=(0,0,.5,1),fn=(0,0,.5,0),ma=(1,1,.5,.5),fa=(0,1,.5,.5),asia=(1,0,.5,.5,(0,1,0)),afrika=(1,0,.5,.5,(0,0,1)))
def posek(v,p,W): # beliebige Punkte p mit MakeHuman-Gewichten W in die Bindepose
    n0,W0=mh.NK,K2.Wm;V2=np.concatenate([v[:mh.NK],p]);mh.NK=len(V2);K2.Wm=np.concatenate([W0,W])
    # Gelenke stehen hinter den Körperpunkten: eigene Lesefunktion
    g0=mh.gel;mh.gel=lambda _,n:g0(v,n);o=K2.pose(V2);mh.gel=g0;mh.NK=n0;K2.Wm=W0;return K2.hals(o[n0:])
k=Kleid('male_casualsuit06');f=np.where(k.f<0,k.f[:,:1],k.f);r=np.concatenate([f[:,i] for i in range(4)]);s=np.concatenate([f[:,(i+1)%4] for i in range(4)]);_,l=connected_components(coo_matrix((np.ones(len(r)),(r,s)),(len(k.v),)*2));big=np.argsort(-np.bincount(l))[:2]
print('Bindungen auf Körper',(k.i.max(),mh.NK))
hand=lambda i:np.where(i<mh.NK,i,0)
Wc=(K2.Wm[hand(k.i)]*np.clip(k.w,0,None)[:,:,None]).sum(1)
if (k.i>=mh.NK).any(): # Bindung an Hilfspunkte: Gewichte vom nächsten Körperpunkt
    tr=cKDTree(ROHb:=mh.mensch()[:mh.NK]);d,j=tr.query(k.an(mh.mensch()),k=4);w=1/(d+.02)**2;w/=w.sum(1,keepdims=True);Wc=(K2.Wm[j]*w[...,None]).sum(1)
Wc/=Wc.sum(1,keepdims=True)
sh=[];
for n,a in F0.items(): v=mh.mensch(*a);sh.append(posek(v,k.an(v),Wc))
sh=np.stack(sh);BN="pelvis spine chest head jaw uarmL farmL handL thighL shinL footL uarmR farmR handR thighR shinR footR uarmLx farmLx thighLx shinLx uarmRx farmRx thighRx shinRx".split()
buf=open('mensch2.bin','rb').read();L=struct.unpack('<I',buf[:4])[0];HH=json.loads(buf[4:4+L]);at=4+L;A={}
for nm,t,c in HH['teile']: A[nm]=np.frombuffer(buf,t,c,at);at+=(A[nm].nbytes+3)//4*4
nP=HH['n'];SI=A['si'].reshape(4,-1).T;SW=A['sw'].reshape(4,-1).T/255.;NB=len(HH['bones']);W=np.zeros((nP,NB));np.add.at(W,(np.repeat(np.arange(nP),4),SI.ravel()),SW.ravel());haut=np.flatnonzero((A['zon'].reshape(6,-1)[5]==0)&(P0[:,1]>.05));tb=cKDTree(P0[haut]);NN=normalen(P0,kan[IX].astype(np.int32))[kan]
out=[];teile=[];H=dict(teile=teile,formen=NAMEN,bones=HH['bones'],stuecke={})
def ab(name,a): a=np.ascontiguousarray(a);b=a.tobytes();b+=b'\0'*(-len(b)%4);teile.append([name,a.dtype.str[1:],int(a.size)]);out.append(b)
dq=lambda a,s:(lambda a:np.concatenate([a[:1],a[1:]-a[:-1]]).astype(np.int16).T)(np.round(a).reshape(-1,s).astype(np.int64))
L_=[]
for name,c in zip(('shirt','hose'),big):
    m=np.flatnonzero(l==c);re=np.full(len(k.v),-1);re[m]=np.arange(len(m));fs=l[f[:,0]]==c;ff=re[f[fs]];ft=np.where(k.ft[fs]<0,k.ft[fs][:,:1],k.ft[fs]);p=sh[:,m].copy()
    # außen halten: mindestens 4 mm vor der Haut der Grundform
    d,j=tb.query(p[0],k=5);w=1/(d+.004)**2;w/=w.sum(1,keepdims=True);q=(P0[haut][j]*w[...,None]).sum(1);nn=(NN[haut][j]*w[...,None]).sum(1);nn/=np.linalg.norm(nn,axis=1,keepdims=True);h=((p[0]-q)*nn).sum(1);print(name,len(m),len(ff),'Abstand mm',(np.percentile(h,[0,5,50,95,100])*1000).round(1));hub=np.maximum(0,(.0045 if name=='hose' else .006)-h)
    p+= (nn*hub[:,None])[None]
    T=tris(np.where(k.f[fs]<0,-1,re[k.f[fs]]) if 0 else np.c_[ff[:,:3],np.where(k.f[fs][:,3]<0,-1,ff[:,3])]);TU=tris(np.c_[ft[:,:3],np.where(k.f[fs][:,3]<0,-1,ft[:,3])])
    # Punkte je UV verdoppeln (Nähte), kan → Simulationspunkt
    key={};RV=[];RU=[];I=[]
    for a,b in zip(T,TU):
        for x,y in zip(a,b):
            if (x,y) not in key: key[(x,y)]=len(RV);RV.append(x);RU.append(k.vt[y])
            I.append(key[(x,y)])
    wq=(W[haut][j]*w[...,None]).sum(1);wq[:,3]*=0 if name=='hose' else 1
    r=np.concatenate([T[:,0],T[:,1],T[:,2]]*2);s=np.concatenate([T[:,1],T[:,2],T[:,0],T[:,2],T[:,0],T[:,1]]);G=coo_matrix((np.ones(len(r)),(r,s)),(len(m),)*2).tocsr();G.data[:]=1;G=csr_matrix(G.multiply(1/np.maximum(1,np.asarray(G.sum(1)))))
    for _ in range(4): wq=.5*wq+.5*(G@wq)
    o=np.argsort(-wq,1)[:,:4];w4=np.take_along_axis(wq,o,1);w4/=w4.sum(1,keepdims=True);w8=np.round(w4*255).astype(int);w8[:,0]+=255-w8.sum(1);o=np.where(w8>0,o,0)
    ab(name+'_t',np.array(I).astype(np.uint16));ab(name+'_v',np.array(RV).astype(np.uint16));ab(name+'_u',np.round(np.array(RU)%1.0001*65535).astype(np.uint16));ab(name+'_p',dq((p[0]-[0,.9,0])/4e-5,3));ab(name+'_d',dq(np.concatenate(list(p[1:]-np.stack([p[1] if n[0]=='f' and n!='frau' else p[0] for n in NAMEN])),1)/1e-5,len(NAMEN)*3));ab(name+'_si',o.astype(np.uint8));ab(name+'_sw',w8.astype(np.uint8));ab(name+'_h',haut[j[:,0]].astype(np.uint16));H['stuecke'][name]=dict(n=len(m),nr=len(RV),nt=len(I)//3)
    L_+=[(np.concatenate([P0,p[0]]),np.concatenate([IX,T+len(P0)]),len(P0)),(np.concatenate([P0,p[1]]),np.concatenate([IX*0,T+len(P0)]),len(P0)),(np.concatenate([P0,p[NAMEN.index('md')+1]]),np.concatenate([IX*0,T+len(P0)]),len(P0))]
# Schuhe
b=gzip.open('/home/claude/werk/alt/mensch.gz').read();Lh=struct.unpack('<I',b[:4])[0];h=json.loads(b[4:4+Lh]);n=h['n'];at=4+Lh;ix=np.cumsum(np.frombuffer(b,np.uint16,h['i'],at).astype(np.int64))&65535;at+=2*(h['i']+(h['i']&1));p=(np.cumsum(np.frombuffer(b,np.uint16,n*6,at).reshape(n,6).astype(np.int64),0)&65535)*2/65535-np.array([1,0,1]*2);at+=n*12;nr=((np.cumsum(np.frombuffer(b,np.uint16,n*6,at).reshape(n,6).astype(np.int64),0)&65535).astype(np.uint16).astype(np.int16))/8191;at+=n*12;si=np.frombuffer(b,np.uint8,n*4,at).reshape(n,4);sw=np.frombuffer(b,np.uint8,n*4,at+n*4).reshape(n,4);v0,vn,i0,inn=h['teile'][3]
ab('schuh_t',(ix[i0:i0+inn]-v0).astype(np.uint16));ab('schuh_p',np.round((p[v0:v0+vn,:3]-[0,.9,0])/4e-5).astype(np.int16));ab('schuh_n',np.round(nr[v0:v0+vn,:3]*32767).astype(np.int16));ab('schuh_si',si[v0:v0+vn]);ab('schuh_sw',sw[v0:v0+vn]);H['stuecke']['schuh']=dict(n=vn,nt=inn//3);H['schuhbones']=h['bones']
j=json.dumps(H,separators=(',',':')).encode();j+=b' '*(-len(j)%4);b=struct.pack('<I',len(j))+j+b''.join(out);open('/home/claude/npc/daten/kleider.gz','wb').write(gzip.compress(b,9));print(len(b),os.path.getsize('/home/claude/npc/daten/kleider.gz'))
# Texturen
S=C+'male_casualsuit06/male_casualsuit06_';d=cv2.imread(S+'diffuse.png')[:,:,:3];g=cv2.imread(S+'normal.png')[:,:,:3];a=cv2.imread(S+'ao.png',0)
sat=d.max(2).astype(int)-d.min(2);m=((sat>12)|(np.abs(d[:,:,1].astype(int)-207)>26)).astype(np.uint8);m[840:]=0;d=cv2.inpaint(d,cv2.dilate(m,np.ones((13,13))),5,cv2.INPAINT_TELEA);d[1960:,1700:]=207;g[1960:,1700:]=(255,128,128)
os.makedirs('/home/claude/npc/daten/stoff',exist_ok=True);cv2.imwrite('/home/claude/npc/daten/stoff/farbe.webp',cv2.resize(d,(1536,1536),interpolation=3),[cv2.IMWRITE_WEBP_QUALITY,84]);g=g.copy();a[a<70]=np.maximum(a[a<70],70);g[:,:,0]=a;cv2.imwrite('/home/claude/npc/daten/stoff/relief.webp',cv2.resize(g,(1024,1024),interpolation=3),[cv2.IMWRITE_WEBP_QUALITY,92]);print([os.path.getsize('/home/claude/npc/daten/stoff/'+x)//1024 for x in os.listdir('/home/claude/npc/daten/stoff')])
bl=[]
for v,t,o in L_:
    c=np.tile([[.62,.42,.33]],(len(v),1)).astype(np.float32);c[o:]=[.25,.35,.6];bl.append(bild(v,t,c,.4,W=460,H=560,mitte=(0,.95,0) if len(bl)>2 else (0,1.25,0),hoehe=2. if len(bl)>2 else .9))
reihe(bl,3).save('/tmp/v13.png')
