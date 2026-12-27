# Gescannte Bäume (Millionen Dreiecke) → wenige Karten mit Fotobild: Zweige in Haufen, je Haufen drei gekreuzte Karten; dazu Fernbild
import sys,json,numpy as np,cv2
from PIL import Image
from gltf import lade
from probe import male
from scipy.cluster.vq import kmeans2
import ctypes
MO=ctypes.CDLL('/tmp/libmo.so');MO.meshopt_simplify.restype=ctypes.c_size_t
def einfach(P,I,ziel,err=.05):
    P=np.ascontiguousarray(P,np.float32);U,inv=np.unique(np.round(P*2e4).astype(np.int64),axis=0,return_inverse=True);first=np.zeros(len(U),np.int64);first[inv.ravel()[::-1]]=np.arange(len(P))[::-1];J=first[inv.ravel()[I.ravel()]].astype(np.uint32);D=np.zeros(len(J),np.uint32);e=ctypes.c_float();v=lambda a:a.ctypes.data_as(ctypes.c_void_p)
    n=MO.meshopt_simplify(v(D),v(J),ctypes.c_size_t(len(J)),v(P),ctypes.c_size_t(len(P)),ctypes.c_size_t(12),ctypes.c_size_t(ziel*3),ctypes.c_float(err),ctypes.c_uint(0),ctypes.byref(e))
    if n>ziel*3*1.5 and err>.1:
        MO.meshopt_simplifySloppy.restype=ctypes.c_size_t;n=MO.meshopt_simplifySloppy(v(D),v(J),ctypes.c_size_t(len(J)),v(P),ctypes.c_size_t(len(P)),ctypes.c_size_t(12),None,ctypes.c_size_t(int(ziel*3*1.15)),ctypes.c_float(1.),ctypes.byref(e))
    return D[:n].reshape(-1,3).astype(np.int64)
def einfach2(P,N,U,I,ziel):
    # Punkte nur verschmelzen, wenn Ort, Normale und UV gleich sind: Nähte im Bild bleiben erhalten
    P=np.ascontiguousarray(P,np.float32);k=np.concatenate([np.round(P*2e4),np.round(N*24),np.round(U*4096)],1).astype(np.int64);_,erst,inv=np.unique(k,axis=0,return_index=True,return_inverse=True);J=erst[inv.ravel()[I.ravel()]].astype(np.uint32);D=np.zeros(len(J),np.uint32);e=ctypes.c_float();v=lambda a:a.ctypes.data_as(ctypes.c_void_p);z=ctypes.c_size_t;A=np.ascontiguousarray(np.concatenate([N,U],1),np.float32);W=np.array([.12,.12,.12,1.,1.],np.float32);MO.meshopt_simplifyWithAttributes.restype=z
    for opt,err,grenze in ((0,.08,1.25),(32,.15,1.6),(32,.6,9e9)):
        n=MO.meshopt_simplifyWithAttributes(v(D),v(J),z(len(J)),v(P),z(len(P)),z(12),v(A),z(20),v(W),z(5),None,z(int(ziel)*3),ctypes.c_float(err),ctypes.c_uint(opt),ctypes.byref(e))
        if n<=ziel*3*grenze:break
    return D[:n].reshape(-1,3).astype(np.int64)
def tex(bild,m):
    f=bild(m,'diff')
    if not f:return np.full((1,1,4),255,np.uint8)
    a=np.asarray(Image.open(f).convert('RGB'));al=np.full(a.shape[:2],255,np.uint8)
    if 'twig' in f:
        n=np.asarray(Image.open(bild(m,'nor')).convert('RGB')).astype(int);h=np.bincount((n[...,0]>>2)*4096+(n[...,1]>>2)*64+(n[...,2]>>2),None if 0 else None) if 0 else None
        q=(n//4).reshape(-1,3);k=q[:,0]*4096+q[:,1]*64+q[:,2];u,c=np.unique(k,return_counts=True);g=u[c.argmax()];bg=np.array([g//4096,(g//64)%64,g%64])*4+2;d=np.abs(n-bg).sum(-1);al=np.where(d>22,255,0).astype(np.uint8)
        if 'pine' in f:al=np.where(a.astype(int).sum(-1)>54,255,0).astype(np.uint8)
    return np.ascontiguousarray(np.dstack([a,al]))
def back(rep,name,node,ziel,K,dichte,W,H,skal=1.0,farbe=(1,1,1)):
    J,O,bild=lade(rep,name);T=[tex(bild,m) for m in range(len(J['materials']))];Q=[o for o in O if o['name']==node];mn=[m['name'] for m in J['materials']]
    nu=np.concatenate([o['P'] for o in Q]);st=[o for o in Q if 'trunk' in mn[o['mat']]];zw=[o for o in Q if 'trunk' not in mn[o['mat']]]
    basis=st[0]['P'] if st else nu;c=np.array([np.median(basis[basis[:,1]<np.percentile(basis[:,1],12),0]),0,np.median(basis[basis[:,1]<np.percentile(basis[:,1],12),2])],np.float32)
    y0=nu[:,1].min()
    cat=lambda L,k:np.concatenate([o[k][o['I']] for o in L]);P=(cat(zw,'P')-c)*skal;N=cat(zw,'N');U=cat(zw,'U');M=np.concatenate([np.full(len(o['I']),o['mat']) for o in zw]);C=P.mean(1)
    # Schatten im Inneren der Krone
    r=np.hypot(C[:,0],C[:,2]);hb=np.clip((C[:,1]/ (C[:,1].max()+1e-3)*24).astype(int),0,24);rm=np.array([np.percentile(r[hb==i],96) if (hb==i).sum()>50 else 1. for i in range(25)]);X=np.clip(.34+.72*(r/np.maximum(rm[hb],.15))**1.1,.3,1.05);un=np.zeros(len(C))
    twig=np.array(['twig' in mn[m] for m in M]);rng=np.random.default_rng(3);ti=np.flatnonzero(twig);sub=C[rng.choice(ti,min(60000,len(ti)),False)];cen,_=kmeans2(sub,K,iter=25,minit='++',seed=4);lab=np.empty(len(C),int)
    for i in range(0,len(C),200000):lab[i:i+200000]=((C[i:i+200000,None]-cen[None])**2).sum(-1).argmin(1)
    karten=[];SS=3;masse=False;AUF=[]
    def karte(sel,a,b,n,d,px,ganz=None):
        nonlocal_=0
        Pp,Nn,Uu,Mm,Xx=(P[sel],N[sel],U[sel],M[sel],X[sel]) if ganz is None else ganz;m=Pp.reshape(-1,3);u=m@a;v=m@b;lo=[np.percentile(u,.3)-.03,np.percentile(v,.3)-.03];hi=[np.percentile(u,99.7)+.03,np.percentile(v,99.7)+.03]
        if ganz is not None:lo=[u.min()-.02,max(0,v.min())];hi=[u.max()+.02,v.max()+.02]
        w,h=max(6,int((hi[0]-lo[0])*px)),max(6,int((hi[1]-lo[1])*px))
        if masse:return dict(w=w,h=h)
        s=px*SS;R=np.empty_like(Pp);R[...,0]=(Pp@a-lo[0])*s;R[...,1]=(hi[1]-Pp@b)*s;R[...,2]=Pp@n;NN=np.stack([Nn@a,Nn@b,Nn@n],-1)
        rgb,nr,z,x=male(R.reshape(-1,9),NN.reshape(-1,9),Uu.reshape(-1,6),Mm,Xx,T,w*SS,h*SS);al=(z>-1e8).astype(np.float32);f=(rgb.astype(np.float32)/255)**2.2*x[...,None]*np.array(farbe,np.float32);f=f*al[...,None]
        A=cv2.resize(al,(w,h),interpolation=cv2.INTER_AREA);F=cv2.resize(f,(w,h),interpolation=cv2.INTER_AREA)/np.maximum(A,1e-3)[...,None];return dict(w=w,h=h,rgb=F,a=A,o=d,lo=lo,hi=hi,ax=a,ay=b,n=n)
    for k in range(K):
        s=np.flatnonzero(lab==k)
        if len(s)<200:continue
        ce=C[s].mean(0);ra=np.array([ce[0],0,ce[2]]);l=np.linalg.norm(ra);ra=ra/l if l>.25 else np.array([1,0,0.]);up=np.array([0,1.,0]);ta=np.cross(up,ra)
        cv=np.cov((C[s]-ce).T);ew,ev=np.linalg.eigh(cv);nn=ev[:,0];nn=nn if nn[1]>0 else -nn;nn=nn*.6+up*.4;nn/=np.linalg.norm(nn);a=ta-nn*(ta@nn);a/=np.linalg.norm(a);b=np.cross(nn,a)
        AUF+=[(s,a,b,nn,ce,1.),(s,ta,up,ra,ce,1.),(s,ra,up,-ta,ce,.8)]
    # Fernbild: ganzer Baum aus drei Richtungen
    Pg=(cat(Q,'P')-c)*skal;Cg=Pg.mean(1);rg=np.hypot(Cg[:,0],Cg[:,2]);Xg=np.clip(.40+.65*rg/2.,.4,1.);G=(Pg,cat(Q,'N'),cat(Q,'U'),np.concatenate([np.full(len(o['I']),o['mat']) for o in Q]),Xg);hoch=nu[:,1].max()*skal;fern=[];AUFF=[]
    for i in range(3):
        w=i*np.pi/3;a=np.array([np.cos(w),0,np.sin(w)]);n=np.array([-np.sin(w),0,np.cos(w)]);n=np.cross(a,[0,1,0]);AUFF.append((None,a,np.array([0,1.,0]),n,np.zeros(3),min(46,500/hoch),G))
    def passt(d):
        L=sorted([karte(*q[:5],q[5]*d) for q in AUF]+[karte(*q) for q in AUFF],key=lambda k:-k['h']);x=y=zh=1
        for k in L:
            if x+k['w']+2>W:x=1;y+=zh+2;zh=0
            if y+k['h']+1>H or k['w']+2>W:return False
            x+=k['w']+2;zh=max(zh,k['h'])
        return True
    masse=True
    while not passt(dichte):dichte*=.96
    masse=False;print('Dichte',round(dichte,1),'px/m');karten=[karte(*q[:5],q[5]*dichte) for q in AUF];fern=[karte(*q) for q in AUFF]
    alle=karten+fern;alle_i=sorted(range(len(alle)),key=lambda i:-alle[i]['h']);A=np.zeros((H,W,4),np.float32);x=y=zh=1
    for i in alle_i:
        k=alle[i]
        if x+k['w']+2>W:x=1;y+=zh+2;zh=0
        if y+k['h']+1>H:raise SystemExit(f'Atlas voll {name} {i} {len(alle)}')
        A[y:y+k['h'],x:x+k['w'],:3]=k['rgb'];A[y:y+k['h'],x:x+k['w'],3]=k['a'];k['uv']=[x/W,1-(y+k['h'])/H,(x+k['w'])/W,1-y/H];x+=k['w']+2;zh=max(zh,k['h'])
    print(name,node,'Karten',len(karten),'Höhe',y+zh,'von',H)
    m=(A[...,3]>.08).astype(np.uint8);_,L=cv2.distanceTransformWithLabels(1-m,cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL);ys,xs=np.nonzero(m);id_=L[ys,xs];mp=np.zeros((L.max()+1,2),int);mp[id_]=np.c_[ys,xs];rgb=A[mp[L][...,0],mp[L][...,1],:3];im=np.dstack([(np.clip(rgb,0,1)**(1/2.2)*255),np.clip(A[...,3]*255,0,255)]).astype(np.uint8)
    def netz(L,mitte):
        V=[];NN=[];UU=[];II=[]
        for k in L:
            o=k['o'];n=k['n'];d=(o@n) if mitte else 0
            for (i,j) in ((0,0),(1,0),(1,1),(0,1)):
                p=k['ax']*(k['lo'][0],k['hi'][0])[i]+k['ay']*(k['lo'][1],k['hi'][1])[j]+n*d;V.append(p);q=np.array([p[0],0,p[2]]);h=hoch*.45;v=np.array([p[0]*1.,(p[1]-h)*.35+.55,p[2]*1.]);NN.append(v/np.linalg.norm(v));UU.append([k['uv'][0 if i==0 else 2],k['uv'][1 if j==0 else 3]])
            b=len(V)-4;II+=[b,b+1,b+2,b,b+2,b+3]
        return np.array(V,np.float32),np.array(NN,np.float32),np.array(UU,np.float32),np.array(II,np.uint32)
    stam=None
    if st:
        o=st[0];I=einfach2(o['P'],o['N'],o['U'],o['I'],ziel);use,inv=np.unique(I,return_inverse=True);stam=((o['P'][use]-c).astype(np.float32)*skal,o['N'][use].astype(np.float32),o['U'][use].astype(np.float32),inv.ravel().astype(np.uint32));tx=Image.open(bild(o['mat'],'diff')).convert('RGB').resize((512,512),Image.LANCZOS)
    return im,netz(karten,True),netz(fern,False),stam,(tx if st else None),hoch
if __name__=='__main__':
    import gzip
    aus=sys.argv[1];K=[];daten=b''
    def leg(a):
        global daten
        while len(daten)%4:daten+=b'\0'
        o=len(daten);daten+=a.tobytes();return [o,int(a.size)]
    for nm,arg in [('tanne1',('models-nature-2','fir_tree_01','fir_tree_01_a_LOD0',700,44,90,1024,2048,1.25,(.62,.74,.66))),('tanne2',('models-nature-2','fir_tree_01','fir_tree_01_b_LOD0',600,34,90,1024,1536,1.3,(.60,.73,.68))),('tanne3',('models-nature','fir_sapling_medium','fir_sapling_medium_a_LOD0',10,34,100,1024,1536,1.0,(.60,.76,.66))),('kiefer1',('models-nature-4','pine_tree_01','pine_tree_01_a_LOD0',700,44,90,1024,2048,1.2,(1.15,1.2,1.05)))]:
        im,na,fe,st,tx,h=back(*arg);Image.fromarray(im).save(f'{aus}/{nm}.webp',quality=82,method=6)
        if tx:tx.save(f'{aus}/{nm}_stamm.webp',quality=80,method=6)
        K.append(dict(n=nm,h=float(h),nah=[leg(x) for x in na],fern=[leg(x) for x in fe],stamm=[leg(x) for x in st] if st else None))
    J=json.dumps(K).encode();J+=b' '*(-len(J)%4);open(f'{aus}/wald.gz','wb').write(gzip.compress(np.uint32(len(J)).tobytes()+J+daten,9,mtime=0))
