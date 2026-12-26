import numpy as np,ctypes
from PIL import Image
L=ctypes.CDLL('/home/claude/werk/rast.so');P=np.ctypeslib.ndpointer
L.rast.argtypes=[P(np.float32),P(np.float32),P(np.float32),ctypes.c_int,P(np.int32),ctypes.c_int,ctypes.c_int,P(np.float32),P(np.uint8)]
def tris(f): # Vierecke (−1 = Dreieck) → Dreiecke
    a=f[:,[0,1,2]];b=f[f[:,3]>=0][:,[0,2,3]];return np.concatenate([a,b]).astype(np.int32)
def normalen(v,t):
    n=np.zeros_like(v,dtype=np.float64);fn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]])
    for k in range(3): 
        for j in range(3): n[:,j]+=np.bincount(t[:,k],fn[:,j],len(v))
    return (n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)).astype(np.float32)
def bild(v,t,farbe=None,yaw=0,W=400,H=480,mitte=None,hoehe=None,ns=None):
    v=np.asarray(v,np.float32);t=np.ascontiguousarray(t,np.int32);n=normalen(v,t) if ns is None else ns;c,s=np.cos(yaw),np.sin(yaw);R=np.array([[c,0,-s],[0,1,0],[s,0,c]],np.float32);m=np.array(mitte if mitte is not None else (v.max(0)+v.min(0))/2,np.float32);h=hoehe or np.ptp(v[:,1])*1.08
    q=(v-m)@R.T;k=H/h;p=np.stack([W/2+q[:,0]*k,H/2-q[:,1]*k,q[:,2]],1).astype(np.float32);f=np.full_like(v,.62) if farbe is None else np.asarray(farbe,np.float32);f=f if farbe is not None else np.tile(np.array([[.62,.42,.33]],np.float32),(len(v),1))
    z=np.full(W*H,-1e9,np.float32);o=np.full((H*W*3),58,np.uint8);L.rast(np.ascontiguousarray(p),np.ascontiguousarray((n@R.T).astype(np.float32)),np.ascontiguousarray(f),len(t),t,W,H,z,o);return Image.fromarray(o.reshape(H,W,3))
def reihe(L_,sp=4):
    W,H=L_[0].size;S=Image.new('RGB',(W*sp,H*((len(L_)+sp-1)//sp)))
    for i,b in enumerate(L_): S.paste(b,(i%sp*W,i//sp*H))
    return S
