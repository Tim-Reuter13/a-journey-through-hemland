import numpy as np
def load(p):
    L=open(p).read().split('\n'); names=[];par=[];off=[];chan=[];st=[];i=0;end=False
    while not L[i].strip().startswith('MOTION'):
        t=L[i].split()
        if t:
            if t[0] in('ROOT','JOINT'): names.append(t[1]);par.append(st[-1] if st else -1);cur=len(names)-1;end=False
            elif t[0]=='End': names.append(names[cur]+'_end');par.append(cur);chan.append([]);cur=len(names)-1
            elif t[0]=='{': st.append(cur)
            elif t[0]=='}': st.pop(); cur=st[-1] if st else 0
            elif t[0]=='OFFSET': off.append([float(x) for x in t[1:4]])
            elif t[0]=='CHANNELS': chan.append(t[2:])
        i+=1
    n=int(L[i+1].split()[1]);dt=float(L[i+2].split()[2]);D=np.array([[float(x) for x in l.split()] for l in L[i+3:i+3+n]])
    N=len(names);G=np.zeros((n,N,3,3));P=np.zeros((n,N,3));c=0
    def R(ax,a):
        a=np.radians(a);C,S=np.cos(a),np.sin(a);M=np.zeros((n,3,3));k='XYZ'.index(ax);M[:,k,k]=1;u,v=(k+1)%3,(k+2)%3;M[:,u,u]=C;M[:,v,v]=C;M[:,u,v]=-S;M[:,v,u]=S;return M
    for j in range(N):
        loc=np.tile(np.array(off[j]),(n,1));M=np.tile(np.eye(3),(n,1,1))
        for h in chan[j]:
            v=D[:,c];c+=1
            if h.endswith('position'): loc[:,'XYZ'.index(h[0])]=v if par[j]<0 else loc[:,'XYZ'.index(h[0])]+v
            else: M=M@R(h[0],v)
        if par[j]<0: G[:,j]=M;P[:,j]=loc
        else: G[:,j]=G[:,par[j]]@M;P[:,j]=P[:,par[j]]+(G[:,par[j]]@loc[...,None])[...,0]
    ix={a:i for i,a in enumerate(names)}
    # auf 1,78 m normieren: Beinlänge
    leg=np.linalg.norm(np.array(off[ix['LeftLeg']]))+np.linalg.norm(np.array(off[ix['LeftFoot']]))
    return dict(n=n,dt=dt,P=P*(0.86/leg),G=G,ix=ix,par=par,names=names)
