# Schläge und Tritte in den Aufnahmen finden
import sys;sys.path.insert(0,'/home/claude/moc')
import numpy as np
from bvh import load
W='/tmp/moc/una'
def sm(a,k):
    w=np.hanning(k+2)[1:-1];w/=w.sum();return np.apply_along_axis(lambda x:np.convolve(np.pad(x,(k//2,k//2),'edge'),w,'valid'),0,a)
def yawR(R): return np.unwrap(np.arctan2(R[:,0,2],R[:,2,2]))
def tritte(f):
    m=load(f'{W}/data/{int(f.split("_")[0]):03d}/{f}.bvh');P=m['P'][1:];ix=m['ix'];dt=m['dt'];n=len(P);out=[]
    fl=np.percentile(np.minimum(P[:,ix['LeftToeBase'],1],P[:,ix['RightToeBase'],1]),10)
    for s in('Left','Right'):
        o='Right' if s=='Left' else 'Left';h=sm(P[:,ix[s+'Foot']],7);hip=P[:,ix['Hips']];ext=np.linalg.norm(h-P[:,ix[s+'UpLeg']],axis=1);hor=np.linalg.norm((h-hip)[:,[0,2]],axis=1);sp=np.linalg.norm(np.gradient(h,dt,axis=0),axis=1);y=h[:,1]-fl;i=40
        while i<n-40:
            if not(y[i]>.33 and hor[i]>.42 and hor[i]==hor[max(0,i-24):i+25].max() and sp[max(0,i-30):i+1].max()>3): i+=1;continue
            a=i
            while a>max(0,i-110) and not(y[a]<.13 and sp[a]<.6): a-=1
            e=i
            while e<min(n-1,i+130) and not(y[e]<.13 and sp[e]<.6): e+=1
            d=h[i]-hip[i];out.append(dict(f=f,s=s,a=a,c=i,e=e,h=round(y[i],2),weit=round(hor[i],2),sp=round(sp[max(0,i-30):i+1].max(),1),an=np.arctan2(d[0],d[2]),sup=round(np.linalg.norm((P[e,ix[o+'Foot']]-P[a,ix[o+'Foot']])[[0,2]]),2),tc=round((i-a)*dt,2),dur=round((e-a)*dt,2)));i=e+10
    return out
def schwert(f):
    m=load(f'{W}/data/{int(f.split("_")[0]):03d}/{f}.bvh');P=m['P'][1:];ix=m['ix'];dt=m['dt'];n=len(P);h=sm(P[:,ix['RightHand']],9);sp=np.linalg.norm(np.gradient(h,dt,axis=0),axis=1);out=[];i=30
    fl=np.percentile(np.minimum(P[:,ix['LeftToeBase'],1],P[:,ix['RightToeBase'],1]),10);LR=np.linalg.norm(P[:,ix['LeftHand']]-P[:,ix['RightHand']],axis=1)
    while i<n-30:
        if not(sp[i]>2.6 and sp[i]==sp[max(0,i-30):i+31].max()): i+=1;continue
        a=i
        while a>0 and sp[a]>.8: a-=1
        e=i
        while e<n-1 and sp[e]>.8: e+=1
        out.append((f,'t',round(i*dt,2),'v',round(sp[i],1),'hoehe',round(h[a,1]-fl,2),'->',round(h[e,1]-fl,2),'weg',round(np.linalg.norm(h[e]-h[a]),2),'dauer',round((e-a)*dt,2),'zweih',round(LR[i],2)));i=e+10
    return out
if __name__=='__main__':
    for f in '74_03 74_04 74_05 74_06 75_16 113_13 111_19 141_14 143_24 144_05 144_10 135_01 135_04 135_07 135_11 86_01 86_06 86_08'.split():
        for r in tritte(f): print(r['f'],r['s'][0],'c',round(r['c']/120,1),'h',r['h'],'weit',r['weit'],'v',r['sp'],'tc',r['tc'],'dur',r['dur'],'standbein',r['sup'],end=' | ')
        print()
    for f in('02_05','02_07','02_08','02_09'):
        for r in schwert(f): print(*r[1:],end=' | ')
        print()
