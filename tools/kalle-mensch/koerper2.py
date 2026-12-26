# MakeHuman-Körper in Kalles Bindepose bringen; Fassungen für den Character Creator
import numpy as np,mh,json
from sicht import *
WJ=json.load(open(mh.Q+'mpfb2/src/mpfb/data/rigs/standard/weights.default.json'))['weights'];BN=[b for b in WJ if WJ[b]];Wm=np.zeros((mh.NK,len(BN)),np.float32)
for i,b in enumerate(BN):
    a=np.array(WJ[b]);ok=a[:,0]<mh.NK;Wm[a[ok,0].astype(int),i]=a[ok,1]
Wm/=np.maximum(1e-6,Wm.sum(1,keepdims=True))
sA,cA=np.sin(.7),np.cos(.7);SKL=.10236
def arm(q,s): q=np.asarray(q,float);return np.array([s*(.183+q[0]*cA-q[1]*sA),1.43+q[0]*sA+q[1]*cA,q[2]-.01])
FI=[(.031,-.642,.045,.040),(.0105,-.642,.050,.045),(-.0105,-.642,.047,.042),(-.031,-.636,.036,.033)];TA=np.array([-.006,-.585,.034]);TD=np.array([-.1494,-.7871,.5984])
def rahmen(y,z): y=y/np.linalg.norm(y);x=np.cross(y,z);x/=np.linalg.norm(x);return np.stack([x,y,np.cross(x,y)],1)
def pose(v): # v in MakeHuman-Einheiten (dm), alle Punkte
    g=lambda n:mh.gel(v,n);boden=v[:mh.NK,1].min();G={};O=np.array([0,-boden*SKL,-.012]);base=lambda p:np.asarray(p)*SKL+O;dy=0.
    k=(1.53-.93)/((g('neck')[1]-g('l-upper-leg')[1])*SKL);y0=g('l-upper-leg')[1]
    def rumpf(p): q=base(p);q[...,1]=.93+(np.asarray(p)[...,1]-y0)*SKL*k;return q
    T={}
    def seg(a,b,A,B,hz,HZ,quer=1.): # Knochen a→b wird A→B; hz/HZ: zweite Achse zur Drehung um die Längsachse
        R0=rahmen(a-b,hz);R1=rahmen(A-B,HZ);l=np.linalg.norm(A-B)/np.linalg.norm(a-b);S=np.diag([SKL*quer,l,SKL*quer]);M=R1@S@R0.T;return lambda p:(p-a)@M.T+A
    out={}
    for s,S in((1,'L'),(-1,'R')):
        q=S.lower()+'-';z=np.array([0,0,1.]);J=lambda n:g(q+n);sh,el,ha=J('shoulder'),J('elbow'),J('hand');k1,k4=J('finger-2-1'),J('finger-5-1');hz=k1-k4
        P=lambda y:arm((0,y,0),s);HZ=np.array([0,0,1.]);ez=np.cross(sh-el,np.cross(el-ha,sh-el));ez=ez if np.linalg.norm(ez)>1e-3 else z
        beug=np.cross(ha-el,sh-el);beug=np.cross(sh-el,beug)*-1 # Beugerichtung → vorn (+z)
        T['upperarm01.'+S]=T['upperarm02.'+S]=seg(sh,el,P(0),P(-.29),-beug if beug@z<0 else beug,HZ);T['lowerarm01.'+S]=seg(el,ha,P(-.29),P(-.55),hz*.55+(-beug if beug@z<0 else beug)/np.linalg.norm(beug)*.45*np.linalg.norm(hz),HZ);T['lowerarm02.'+S]=seg(el,ha,P(-.29),P(-.55),hz,HZ)
        mk=(k1+k4+J('finger-3-1')+J('finger-4-1'))/4;hand=seg(ha,mk,P(-.55),arm((.0005,-.640,0),s),hz,HZ,.98);T['wrist.'+S]=hand
        for i in range(1,5): T[f'metacarpal{i}.{S}']=hand
        for i in range(4):
            a,b,c,d=[J(f'finger-{i+2}-{n}') for n in(1,2,3,4)];zz,yy,l1,l2=FI[i];sp=[.085,.02,-.045,-.12][i];di=np.array([0,-np.cos(sp),np.sin(sp)]);A=np.array([.0005,yy,zz]);B=A+di*l1;C=B+di*l2*.54;E=B+di*l2;q3=[arm(x,s) for x in(A,B,C,E)]
            for j,(x,y,X,Y) in enumerate(((a,b,q3[0],q3[1]),(b,c,q3[1],q3[2]),(c,d,q3[2],q3[3]))): T[f'finger{i+2}-{j+1}.{S}']=seg(x,y,X,Y,hz,HZ,.98)
        a,b,c,d=[J(f'finger-1-{n}') for n in(1,2,3,4)];X=np.array([.8,-.01,.6]);tdir=TD/np.linalg.norm(TD);A=TA;q3=[arm(x,s) for x in(A-tdir*.0,A+tdir*.045,A+tdir*.079)]
        # Daumen: Grundglied MH 1-1→1-2 liegt im Ballen, 1-2→1-3→1-4 sind die sichtbaren Glieder
        ndn=np.cross(b-c,hz);NDN=np.cross(q3[0]-q3[1],arm((0,0,1),s)-arm((0,0,0),s));T['finger1-2.'+S]=seg(b,c,q3[0],q3[1],ndn,NDN,.98);T['finger1-3.'+S]=seg(c,d,q3[1],q3[2],ndn,NDN,.98);T['finger1-1.'+S]=seg(a,b,hand(a),q3[0],np.cross(a-b,hz),np.cross(hand(a)-q3[0],HZ),.98)
        hi,kn,an=J('upper-leg'),J('knee'),J('ankle');x=.095*s
        T['upperleg01.'+S]=T['upperleg02.'+S]=seg(hi,kn,np.array([x,.93,0]),np.array([x,.505,.004]),z,z,1.0);T['lowerleg01.'+S]=T['lowerleg02.'+S]=seg(kn,an,np.array([x,.505,.004]),np.array([x,.085,-.012]),z,z,1.0)
        t0=J('foot-1');fd=(t0-an)*[1,0,1];fd/=np.linalg.norm(fd);an_y=(an[1]-boden)*SKL;R=rahmen(np.array([0,1,0.]),fd);R1=rahmen(np.array([0,1,0.]),np.array([.10*s,0,1.])/np.hypot(.1,1));Mf=R1@np.diag([SKL,SKL*.085/an_y,SKL])@R.T;fuss=lambda p,Mf=Mf,an=an,x=x:(p-an)@Mf.T+np.array([x,.085,-.012])
        for b in BN:
            if b.endswith('.'+S) and (b.startswith('foot') or b.startswith('toe')): T[b]=fuss
        for b in('clavicle.','shoulder01.'):
            d=arm((0,0,0),s)-rumpf(sh);T[b+S]=lambda p,d=d,f=(.45 if b[0]=='c' else .9):rumpf(p)+d*f
    p=v[:mh.NK].astype(np.float64);o=np.zeros_like(p)
    for i,b in enumerate(BN):
        w=Wm[:,i];z=w>0
        if z.any(): o[z]+=w[z,None]*T.get(b,rumpf)(p[z])
    return o.astype(np.float32)
def hals(p): # MakeHuman steht mit Rumpf und Hals weiter vorn als Kalles Skelett
    ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));p=p.copy();y=p[...,1];p[...,2]-=.042*ss(1.34,1.53,y)+.027*ss(.78,1.0,y)*(1-ss(1.36,1.47,y))*(1-ss(.165,.225,np.abs(p[...,0])));return p
if __name__=='__main__':
    t=tris(mh.KOERPER);L_=[]
    for q,y in(((1,0,.5,.5),0),((1,0,1,.5),0),((1,0,.8,.5),3.14),((1,0,.6,.5),1.57),((0,0,.6,.45),0),((1,0,.5,1),0),((1,1,.4,.6),0),((1,0,.3,.1),0)): L_.append(bild(pose(mh.mensch(*q)),t,None,y,W=460,H=620,mitte=(0,.9,0),hoehe=1.9))
    p=pose(mh.mensch());c=arm((0,-.62,0),1);L_+=[bild(p,t,None,y,W=460,H=620,mitte=c,hoehe=.34) for y in(0,-1.57,1.57,3.14)];reihe(L_).save('/tmp/v6.png');print(p.min(0),p.max(0))
