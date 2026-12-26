# MakeHuman-Kopf auf den gescannten ICT-Kopf legen, damit die Fotohaut auf den Scan passt
import numpy as np,mh,cv2,sys
from scipy.interpolate import RBFInterpolator
from scipy.spatial import cKDTree
from sicht import *
D=np.load('ict.npz',allow_pickle=True);n=D['n'];m=D['m'];sk=np.isin(m,['M_Face','M_BackHead']);Fs=D['f'][sk];fi=np.arange(len(m))[sk]<11144;FI=Fs[fi]  # nur Haut außen (Gesicht 0..9229, Hinterkopf 9230..11143)
TI=tris(FI);NI=normalen(n,TI)
v=mh.mensch()[:mh.NK];kf=mh.KOERPER;kt=mh.KT;uvm=mh.VT[kt].mean(1);ry=v[kf][:,:,1].mean(1);kopf=(((uvm[:,0]>.63)&(uvm[:,1]>.145)&(uvm[:,1]<.84)&(ry>6.0))|((uvm[:,0]<.76)&(uvm[:,1]>.5)&(uvm[:,0]>.15)&(ry>5.9)))&(np.abs(v[kf][:,:,0]).max(1)<1.7);KF=kf[kopf];KT=kt[kopf];TM=tris(KF);TT=tris(KT)
def treff(V,T,axis,a,b,sg=1): # Strahl entlang Achse: äußerster Punkt bei (a,b)
    o=[(1,2,0),(0,2,1),(0,1,2)][axis];P=V[T];u=P[:,:,o[0]];w=P[:,:,o[1]];d=(u[:,1]-u[:,0])*(w[:,2]-w[:,0])-(w[:,1]-w[:,0])*(u[:,2]-u[:,0]);d=np.where(abs(d)<1e-12,1e-12,d)
    s=((a-u[:,0])*(w[:,2]-w[:,0])-(b-w[:,0])*(u[:,2]-u[:,0]))/d;t=((u[:,1]-u[:,0])*(b-w[:,0])-(w[:,1]-w[:,0])*(a-u[:,0]))/d;ok=(s>=-1e-3)&(t>=-1e-3)&(s+t<=1.001);z=P[:,0,axis]*(1-s-t)+P[:,1,axis]*s+P[:,2,axis]*t
    if not ok.any(): return None
    z=(z[ok]*sg).max()*sg;q=np.zeros(3);q[o[0]]=a;q[o[1]]=b;q[axis]=z;return q
lm=[1225,1888,1052,367,1719,1722,2199,1447,966,3661,4390,3927,3924,2608,3272,4088,3443,268,493,1914,2044,1401,3615,4240,4114,2734,2509,978,4527,4942,4857,1140,2075,1147,4269,3360,1507,1542,1537,1528,1518,1511,3742,3751,3756,3721,3725,3732,5708,5695,2081,0,4275,6200,6213,6346,6461,5518,5957,5841,5702,5711,5533,6216,6207,6470,5517,5966]
# ICT-Nummer (linke Seite, x>0) → MakeHuman-Punkt in der Vorderansicht
W={27:(0,8.20),28:(0,8.09),29:(0,7.98),30:(0,7.85),33:(0,7.715),34:(.06,7.735),35:(.125,7.745),45:(.447,8.195),42:(.168,8.185),43:(.26,8.225),44:(.38,8.228),47:(.26,8.157),46:(.38,8.157),54:(.243,7.495),64:(.21,7.505),53:(.16,7.548),52:(.07,7.578),51:(0,7.568),63:(.10,7.513),62:(0,7.510),66:(0,7.500),65:(.10,7.506),55:(.17,7.437),56:(.10,7.408),57:(0,7.395),8:(0,7.105),9:(.15,7.115),10:(.29,7.17),11:(.41,7.27),12:(.545,7.45),13:(.61,7.62),22:(.115,8.42),23:(.235,8.455),24:(.375,8.455),25:(.49,8.42),26:(.575,8.33)}
A=[];B=[];mir={27:27,28:28,29:29,30:30,33:33,51:51,57:57,62:62,66:66,8:8,34:32,35:31,45:36,42:39,43:38,44:37,47:40,46:41,54:48,64:60,53:49,52:50,63:61,65:67,55:59,56:58,9:7,10:6,11:5,12:4,13:3,22:21,23:20,24:19,25:18,26:17}
for k,(x,y) in W.items():
    q=treff(v,TM,2,x,y)
    if q is None: print('daneben',k);continue
    A.append(q);B.append(n[lm[k]])
    if x: A.append(q*[-1,1,1]);B.append(n[lm[mir[k]]])
for (z,y),(zi,yi) in {(.49,8.275):(0.0,3.2),(.352,8.08):(-1.6,1.9),(.55,7.765):(1.55,-1.95),(.578,7.955):(1.25,.05),(.60,8.17):(.78,2.45),(.44,8.0):(-.45,.8),(.50,8.09):(.3,1.6),(.3,8.6):(-1.5,6.),(.9,8.6):(5.,6.),(.9,8.0):(5.2,.6),(.8,7.55):(3.6,-3.9),(-.1,7.7):(-4.6,-2.4),(-.25,8.4):(-6.,4.)}.items():
    a=treff(v,TM,0,y,z) if 0 else treff(v,TM,0,y,z);b=treff(n,TI,0,yi,zi)
    if a is None or b is None: print('Seite daneben',z,y);continue
    A+=[a,a*[-1,1,1]];B+=[b,b*[-1,1,1]]
for y,yi,sg in((8.95,10.,1),(8.6,6.8,1),(8.4,4.,-1),(8.8,8.8,-1),(7.6,-4.6,-1),(7.2,-8.6,-1)):
    A.append(treff(v,TM,2,0,y,sg));B.append(treff(n,TI,2,0,yi,sg))
A.append(treff(v,TM,1,0,.45));B.append(treff(n,TI,1,0,1.8))
A=np.array(A);B=np.array(B);print(len(A),'Landmarken');rb=RBFInterpolator(A,B,kernel='thin_plate_spline',smoothing=1e-4,degree=1);u=np.unique(TM);X=v.copy()*0;X[u]=rb(v[u]).astype(np.float32)
nb=[[] for _ in range(len(v))]
for f in KF:
    for i in range(4): nb[f[i]].append(f[(i+1)%4]);nb[f[(i+1)%4]].append(f[i])
from scipy.sparse import coo_matrix
r=np.concatenate([[i]*len(set(nb[i])) for i in u]);c=np.concatenate([list(set(nb[i])) for i in u]);S=coo_matrix((np.ones(len(r)),(r.astype(int),c.astype(int))),(len(v),len(v))).tocsr();S=S.multiply(1/np.maximum(1,np.asarray(S.sum(1)))).tocsr()
tr=cKDTree(n[np.unique(TI)]);uI=np.unique(TI)
for it in range(14):
    N=normalen(X,TM);d,k=tr.query(X[u],k=12);q=uI[k];al=(NI[q]*N[u][:,None]).sum(2);co=d+3*np.clip(.6-al,0,2);j=co.argmin(1);z=q[np.arange(len(u)),j];g=(al[np.arange(len(u)),j]>.35)&(d[np.arange(len(u)),j]<1.6)
    dv=np.zeros_like(X);pl=((n[z]-X[u])*NI[z]).sum(1,keepdims=True)*NI[z];dv[u]=np.where(g[:,None],pl*.8+(n[z]-X[u])*.1,0)
    for _ in range(max(1,6-it//2)): dv=.35*dv+.65*(S@dv)
    X=X+dv.astype(np.float32)
np.savez('reg.npz',X=X,TM=TM,TT=TT)
L_=[bild(n,TI,None,y,mitte=(0,-1,0),hoehe=30) for y in(0,-1.57)]+[bild(X,TM,None,y,mitte=(0,-1,0),hoehe=30) for y in(0,-1.57)];reihe(L_).save('/tmp/v5.png')
