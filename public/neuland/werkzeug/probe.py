import sys,ctypes,numpy as np
from PIL import Image
from gltf import lade
L=ctypes.CDLL('./rast.so')
class Tex(ctypes.Structure):_fields_=[('d',ctypes.c_void_p),('w',ctypes.c_int),('h',ctypes.c_int)]
def male(P,N,U,M,X,T,W,H):
    P=np.ascontiguousarray(P,np.float32);N=np.ascontiguousarray(N,np.float32);U=np.ascontiguousarray(U,np.float32);M=np.ascontiguousarray(M,np.uint8);X=np.ascontiguousarray(X,np.float32)
    A=(Tex*len(T))(*[Tex(t.ctypes.data,t.shape[1],t.shape[0]) for t in T]);rgb=np.zeros((H,W,3),np.uint8);nr=np.zeros((H,W,3),np.int8);z=np.full((H,W),-1e9,np.float32);x=np.zeros((H,W),np.float32);v=lambda a:a.ctypes.data_as(ctypes.c_void_p)
    L.rast(v(P),v(N),v(U),v(M),v(X),ctypes.c_long(len(P)),A,W,H,v(rgb),v(nr),v(z),v(x));return rgb,nr,z,x
if __name__=='__main__':
    S=Image.new('RGB',(2400,900),(120,130,140))
    for k,(r,n) in enumerate([('models-nature-2','fir_tree_01'),('models-nature-4','pine_tree_01')]):
        J,O,bild=lade(r,n);T=[np.asarray(Image.open(bild(m,'diff')).convert('RGBA')) if bild(m,'diff') else np.zeros((1,1,3),np.uint8) for m in range(len(J['materials']))]
        names=sorted({o['name'] for o in O})
        for j,nm in enumerate(names):
            q=[o for o in O if o['name']==nm];print(nm,[(o['mat'],len(o['I'])) for o in q])
            P=np.concatenate([o['P'][o['I']] for o in q]);N=np.concatenate([o['N'][o['I']] for o in q]);U=np.concatenate([o['U'][o['I']] for o in q]);M=np.concatenate([np.full(len(o['I']),o['mat']) for o in q])
            mi=P.reshape(-1,3).min(0);ma=P.reshape(-1,3).max(0);s=880/14.;c=(mi+ma)/2;Q=P.copy();Q[...,0]=(P[...,0]-c[0])*s+200;Q[...,1]=890-(P[...,1])*s;Q[...,2]=P[...,2]
            rgb,nr,z,x=male(Q.reshape(-1,9),N.reshape(-1,9),U.reshape(-1,6),M,np.zeros(len(M)),T,400,900);im=Image.fromarray(rgb);S.paste(im,((k*3+j)*400,0),Image.fromarray(((z>-1e8)*255).astype(np.uint8)))
    S.save('/tmp/baum.jpg',quality=90)
