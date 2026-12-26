# Fotohaut in das ICT-Layout backen: links Gesicht (ICT-Kachel), rechts Hinterkopf
import numpy as np,mh,cv2,sys,glob,os
from scipy.spatial import cKDTree
from sicht import *
R=np.load('reg.npz');X=R['X'];TM=R['TM'];TT=R['TT'];D=np.load('ict.npz',allow_pickle=True);n=D['n'];vt=D['vt'];F=D['f'];FT=D['ft'];S=1024
def karte(sel,G=S): # Position und Normale je Texel
    f=F[sel];ft=FT[sel];t=tris(f);tt=tris(ft);uv=vt[tt]-np.floor(vt[tt].mean((1),keepdims=True));P=np.full((G,G,3),np.nan,np.float32)
    for a,b in zip(t,uv):
        p=b*[G,G];p[:,1]=G-p[:,1];x0,y0=np.maximum(np.floor(p.min(0)-1.5),0).astype(int);x1,y1=np.minimum(np.ceil(p.max(0)+1.5),G-1).astype(int);gx,gy=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5);d=(p[1,0]-p[0,0])*(p[2,1]-p[0,1])-(p[1,1]-p[0,1])*(p[2,0]-p[0,0])
        if abs(d)<1e-9: continue
        s=((gx-p[0,0])*(p[2,1]-p[0,1])-(gy-p[0,1])*(p[2,0]-p[0,0]))/d;q=((p[1,0]-p[0,0])*(gy-p[0,1])-(p[1,1]-p[0,1])*(gx-p[0,0]))/d;e=2.2/max(1,np.sqrt(abs(d)));ok=(s>-e)&(q>-e)&(s+q<1+e)
        if ok.any(): W=(1-s-q)[...,None]*n[a[0]]+s[...,None]*n[a[1]]+q[...,None]*n[a[2]];sub=P[y0:y1+1,x0:x1+1];sub[ok]=W[ok]
    return P
i=np.arange(len(F));PF=karte(i<9230,696);PB=karte((i>=9230)&(i<11144),500)
# nächster Punkt auf dem angepassten MakeHuman-Kopf
r=np.random.default_rng(0);k=60;b=r.random((len(TM),k,2));fl=b.sum(2)>1;b[fl]=1-b[fl];w=np.stack([1-b.sum(2),b[...,0],b[...,1]],2);Pp=np.einsum('tki,tij->tkj',w,X[TM]).reshape(-1,3);uv=np.einsum('tki,tij->tkj',w,mh.VT[TT]).reshape(-1,2);tri=np.repeat(np.arange(len(TM)),k);T=cKDTree(Pp)
def nah(Q):
    d,j=T.query(Q,k=6,workers=2);o=np.zeros((len(Q),2),np.float32);best=np.full(len(Q),1e9)
    for c in range(6):
        t=tri[j[:,c]];A,B,C=X[TM[t,0]],X[TM[t,1]],X[TM[t,2]];e0,e1,e2=B-A,C-A,Q-A;a=(e0*e0).sum(1);bb=(e0*e1).sum(1);cc=(e1*e1).sum(1);d0=(e0*e2).sum(1);d1=(e1*e2).sum(1);den=a*cc-bb*bb+1e-12;s=np.clip((cc*d0-bb*d1)/den,0,1);q=np.clip((a*d1-bb*d0)/den,0,1);sm=np.maximum(1,s+q);s/=sm;q/=sm;p=A+e0*s[:,None]+e1*q[:,None];dd=((p-Q)**2).sum(1);g=dd<best;best[g]=dd[g];U=mh.VT[TT[t]];z=U[:,0]*(1-s-q)[:,None]+U[:,1]*s[:,None]+U[:,2]*q[:,None];o[g]=z[g]
    return o
UV=[]
for P in(PF,PB):
    ok=~np.isnan(P[...,0]);u=np.full(P.shape[:2]+(2,),-1,np.float32);u[ok]=nah(P[ok]);UV.append(u)
KP=[(P-np.array([0,3.614325,7.99481]))*.009858768+np.array([0,1.667,.0735]) for P in(PF,PB)]
HLX=np.array([[0,1.7265],[.3,1.729],[.62,1.7335],[.85,1.722],[1.02,1.7],[1.14,1.668],[1.3,1.648],[1.5,1.652],[1.62,1.689],[1.95,1.689],[2.12,1.64],[2.4,1.607],[3.1416,1.6]])
ssf=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def nacken(K): x,y,z=K[...,0],K[...,1],K[...,2];return np.nan_to_num(ssf(-.004,.014,np.interp(np.arctan2(abs(x)/.075,(z+.004)/.095),HLX[:,0],HLX[:,1])-y)*ssf(.045,.01,z)*(1-ssf(.076,.082,abs(x))*(y>1.61)))
NM=[nacken(K).astype(np.float32) for K in KP]
np.savez('uvkarte.npz',f=UV[0],b=UV[1],pf=PF)
def spruenge(u): # wo die Fotokoordinate springt, wird die Stelle aus der Umgebung ergänzt
    ok=u[...,0]>=0;m=np.zeros(ok.shape,np.uint8)
    for ax in(0,1): d=np.abs(np.diff(u,axis=ax)).max(2)*2048;b=np.minimum.reduce([ok[1:],ok[:-1]]) if ax==0 else np.minimum.reduce([ok[:,1:],ok[:,:-1]]);j=((d>14)&b);(m[1:] if ax==0 else m[:,1:])[j]=1
    return cv2.dilate(m,np.ones((5,5),np.uint8))
SPR=[spruenge(u) for u in UV];SPR[1][:]=0;SPR[0][225:425,262:442]=0;SPR[0][430:505,341:365]=1;print('Sprungpunkte',SPR[0].sum())
def backe(datei):
    im=cv2.imread(datei);h=im.shape[0];o=[]
    for u in UV:
        ok=u[...,0]>=0;a=cv2.remap(im,(u[...,0]*h-.5).astype(np.float32),((1-u[...,1])*h-.5).astype(np.float32),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE);m=(~ok).astype(np.uint8);a[~ok]=0;a=cv2.inpaint(cv2.resize(a,(512,512),interpolation=cv2.INTER_AREA),cv2.resize(m,(512,512),interpolation=cv2.INTER_NEAREST),4,cv2.INPAINT_TELEA) if 0 else a
        # Rand nach außen ziehen
        k=np.ones((3,3),np.uint8);mm=ok.astype(np.uint8)
        for _ in range(12):
            g=cv2.dilate(mm,k);z=cv2.dilate(a,k);nw=(g>0)&(mm==0);a[nw]=z[nw];mm=g
        o.append(a)
    o[0]=cv2.inpaint(o[0],SPR[0],4,cv2.INPAINT_TELEA)
    return o

Q='/home/claude/quellen/';A=Q+'makehuman-custom/makehuman/data/skins/textures/';B=Q+'fashioncraft/assets/avatars/skins/'
HAUT=dict(m1=A+'young_lightskinned_male_diffuse2.png',m2=A+'young_lightskinned_male_diffuse.png',m3=A+'middleage_lightskinned_male_diffuse.png',m4=A+'old_lightskinned_male_diffuse.png',m5=A+'old_lightskinned_male_diffuse2.png',m6=B+'young_asian_male.jpg',m7=A+'young_darkskinned_male_diffuse.png',m8=B+'middleage_african_male.jpg',m9=A+'old_darkskinned_male_diffuse.png',
 f1=A+'young_lightskinned_female_diffuse3.png',f2=A+'young_lightskinned_female_diffuse2.png',f3=A+'middleage_lightskinned_female_diffuse.png',f4=A+'old_lightskinned_female_diffuse.png',f5=A+'old_lightskinned_female_diffuse2.png',f6=B+'young_asian_female.jpg',f7=A+'young_darkskinned_female_diffuse.png',f8=A+'old_darkskinned_female_diffuse.png')
if __name__=='__main__':
    os.makedirs('/home/claude/npc/daten/haut',exist_ok=True);tot=0
    for k,f in HAUT.items():
        im=cv2.imread(f);a,b=backe(f)
        hals=np.median(im[90:150,700:880].reshape(-1,3),0)
        for i_,(t,(x,y,s)) in enumerate(((a,(1344,496,704)),(b,(1464,1200,508)))):
            tf=t.astype(np.float32);bl_=cv2.GaussianBlur(tf,(0,0),9);m_=cv2.GaussianBlur(NM[i_],(0,0),2)[...,None];ok_=(t.sum(2)>0)[...,None];t[:]=np.where(ok_,np.clip(tf*(1-m_)+(hals+(tf-bl_)*.35)*m_,1,255),t).astype(np.uint8)
            m=(t.sum(2)==0).astype(np.uint8);sm=cv2.resize(t,(128,128),interpolation=cv2.INTER_AREA);mm=cv2.resize(m,(128,128),interpolation=cv2.INTER_NEAREST);sm=cv2.inpaint(sm,cv2.dilate(mm,np.ones((3,3),np.uint8)),3,cv2.INPAINT_TELEA);g=cv2.resize(sm,(t.shape[1],t.shape[0]),interpolation=cv2.INTER_LINEAR);t[m>0]=g[m>0];im[y:y+s,x:x+s]=cv2.copyMakeBorder(t,4,4,4,4,cv2.BORDER_REPLICATE)
        # gemalten Brauenschatten auf dem Oberlid zurücknehmen
        g_=im[496:1200,1344:2048].astype(np.float32);yy,xx=np.mgrid[0:704,0:704].astype(np.float32);m=np.zeros((704,704),np.float32)
        for cx in(277,427): m=np.maximum(m,np.exp(-(((xx-cx)/84)**4+((yy-146)/38)**4)))
        we=cv2.GaussianBlur(g_,(0,0),13);zi=cv2.GaussianBlur(g_,(0,0),70);st=np.median(g_[180:260,120:200].reshape(-1,3),0);zl=(st*.55+zi.mean((0,1))*.0+cv2.GaussianBlur(g_,(0,0),40)*.45);kk=np.clip(zl/np.maximum(we,1),.85,2.2);g_*=1+(kk-1)*(m*.97)[...,None];im[496:1200,1344:2048]=np.clip(g_,0,255).astype(np.uint8)
        im[1530:,1960:]=im[5,5];o=f'/home/claude/npc/daten/haut/{k}.webp';cv2.imwrite(o,im,[cv2.IMWRITE_WEBP_QUALITY,84]);tot+=os.path.getsize(o)
        for nm,s in((k,2048),): pass
        l=(im[300:500,600:760].reshape(-1,3).mean(0)/255)**2.2;print(k,os.path.getsize(o)//1024,'KB',l[::-1].round(3))
    print(tot//1024);cv2.imwrite('/tmp/b1.jpg',np.hstack([cv2.imread(f'/home/claude/npc/daten/haut/{k}.webp')[496:1000,1344:] for k in('m3','m7','f4')]))
