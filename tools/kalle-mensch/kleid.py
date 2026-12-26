import numpy as np,mh,cv2
C=mh.Q+'makehuman-custom/makehuman/data/clothes/'
def obj(f):
    v=[];vt=[];F=[];FT=[]
    for l in open(f):
        if l.startswith('v '): v.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('vt '): vt.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('f '):
            p=[x.split('/') for x in l.split()[1:]];a=[int(q[0])-1 for q in p];b=[int(q[1])-1 for q in p]
            if len(a)==3:a.append(-1);b.append(-1)
            F.append(a);FT.append(b)
    return np.array(v,np.float32),np.array(vt,np.float32),np.array(F),np.array(FT)
def mhclo(f):
    S={};R=[];on=False
    for l in open(f):
        a=l.split()
        if not a: continue
        if a[0] in('x_scale','y_scale','z_scale'): S[a[0][0]]=(int(a[1]),int(a[2]),float(a[3]))
        if a[0]=='verts': on=True;continue
        if on:
            if a[0] in('weights','delete_verts','material','obj_file'): break
            try: x=[float(q) for q in a]
            except ValueError: break
            R.append([x[0],x[0],x[0],1,0,0,0,0,0] if len(x)==1 else (x+[0]*9)[:9])
    R=np.array(R);return S,R[:,:3].astype(int),R[:,3:6].astype(np.float32),R[:,6:9].astype(np.float32)
class Kleid:
    def __init__(s,n): s.v,s.vt,s.f,s.ft=obj(C+f'{n}/{n}.obj');s.S,s.i,s.w,s.d=mhclo(C+f'{n}/{n}.mhclo');s.n=n
    def an(s,v): # v: alle MakeHuman-Punkte → Kleidpunkte
        k=[abs(v[s.S[a][0],j]-v[s.S[a][1],j])/s.S[a][2] if a in s.S else 1. for j,a in enumerate('xyz')];return (v[s.i]*s.w[:,:,None]).sum(1)+s.d*np.array(k,np.float32)
    def farbe(s): # Farbe je Eckpunkt aus der Textur
        im=cv2.imread(C+f'{s.n}/{s.n}_diffuse.png')[:,:,:3];h,w=im.shape[:2];o=np.zeros((len(s.v),3),np.float32);uv=s.vt[s.ft[:,:3].ravel()]%1;o[s.f[:,:3].ravel()]=(im[np.clip(((1-uv[:,1])*h).astype(int),0,h-1),np.clip((uv[:,0]*w).astype(int),0,w-1)][:,::-1]/255.)**2.2;return o
if __name__=='__main__':
    from sicht import *
    L_=[]
    for n,g in(('male_casualsuit01',1),('male_casualsuit04',1),('male_casualsuit06',1),('female_casualsuit01',0),('female_casualsuit02',0),('female_sportsuit01',0)):
        k=Kleid(n);v=mh.mensch(g);p=k.an(v);L_+= [bild(p,tris(k.f),k.farbe(),y,W=380,H=480) for y in(0,3.14)]
        im=cv2.imread(C+f'{n}/{n}_diffuse.png');print(n,im.shape,len(k.v))
    reihe(L_,6).save('/tmp/v7.png')
