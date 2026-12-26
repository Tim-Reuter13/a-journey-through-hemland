import sys;sys.path.insert(0,'/home/claude/moc')
import numpy as np,glob,json
from bvh import load
K=4;T=np.linspace(0,1,64,endpoint=False)
def rel(m,j): G=m['G'][:,m['ix'][j]];return G[1:]@G[0].T
def Ry(a): c,s=np.cos(a),np.sin(a);return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def eul(R): # YXZ: yaw,pitch,roll
    return np.arctan2(R[...,0,2],R[...,2,2]),-np.arcsin(np.clip(R[...,1,2],-1,1)),np.arctan2(R[...,1,0],R[...,1,1])
rows=[]
for f in sorted(glob.glob('/tmp/moc/una/data/*/*.bvh')):
    b=f.split('/')[-1][:-4];
    if b[:2] not in('07','08','09','16','35','39','12') or b=='07_12':continue
    m=load(f);ix=m['ix'];P=m['P'][1:];dt=m['dt'];n=len(P);d=P[-1,ix['Hips']]-P[0,ix['Hips']];
    if np.linalg.norm(d[[0,2]])<1.8:continue
    psi=np.arctan2(d[0],d[2]);R=Ry(-psi);Q=P@R.T;hp=Q[:,ix['Hips']]
    # Aufsetzen: Ferse/Zehe am weitesten vorn gegenüber der Hüfte
    def strikes(s):
        z=Q[:,ix[s+'Foot'],2]-hp[:,2];return [i for i in range(8,n-8) if z[i]==z[max(0,i-25):i+26].max() and z[i]>.15]
    SL,SR=strikes('Left'),strikes('Right');cyc=[('L',a,c) for a,c in zip(SL,SL[1:])]+[('R',a,c) for a,c in zip(SR,SR[1:])]
    pel=rel(m,'Hips');che=rel(m,'Spine1');hea=rel(m,'Head');pel=np.einsum('ij,njk->nik',R,pel)@R.T;che=np.einsum('ij,njk->nik',R,che)@R.T;hea=np.einsum('ij,njk->nik',R,hea)@R.T
    for side,a,c in cyc:
        L=(c-a)*dt
        if not .45<L<1.6:continue
        t=a+T*(c-a);I=lambda x:np.stack([np.interp(t,np.arange(n),x[:,k]) for k in range(x.shape[1])],1) if x.ndim>1 else np.interp(t,np.arange(n),x)
        mir=1 if side=='L' else -1;v=(hp[c,2]-hp[a,2])/L
        near,far=('Left','Right') if side=='L' else ('Right','Left')
        yw,pi,ro=eul(pel);cr=np.einsum('nji,njk->nik',pel,che);cy,cp,crr=eul(cr);hy,hpi,hro=eul(np.einsum('nji,njk->nik',che,hea))
        z=hp[:,2]-np.interp(np.arange(n),[a,c],[hp[a,2],hp[c,2]]);x=hp[:,0]-np.interp(np.arange(n),[a,c],[hp[a,0],hp[c,0]])
        D=dict(yaw=mir*I(yw),pit=I(pi),rol=mir*I(ro),cy=mir*I(cy),cp=I(cp),cr=mir*I(crr),lat=mir*I(x),y=I(hp[:,1]),vor=I(z))
        for nm,s in(('n',near),('f',far)):
            sg=1 if s=='Left' else -1
            u=Q[:,ix[s+'ForeArm']]-Q[:,ix[s+'Arm']];w=Q[:,ix[s+'Hand']]-Q[:,ix[s+'ForeArm']];u/=np.linalg.norm(u,axis=1)[:,None];w/=np.linalg.norm(w,axis=1)[:,None]
            uc=np.einsum('nji,nj->ni',che,u);D['ax'+nm]=I(-np.arcsin(np.clip(uc[:,2],-1,1)));D['az'+nm]=I(sg*np.arctan2(uc[:,0],-uc[:,1]));D['ae'+nm]=I(np.arccos(np.clip((u*w).sum(1),-1,1)))
        # Fuß der nahen Seite: Höhe Knöchel, Neigung
        ft=Q[:,ix[near+'ToeBase']]-Q[:,ix[near+'Foot']];ft0=(m['P'][0,ix[near+'ToeBase']]-m['P'][0,ix[near+'Foot']]);p0=np.arctan2(-ft0[1],np.hypot(ft0[0],ft0[2]))
        D['fp']=I(np.arctan2(-ft[:,1],np.hypot(ft[:,0],ft[:,2]))-p0);D['fh']=I(Q[:,ix[near+'Foot'],1]);D['fz']=I(Q[:,ix[near+'Foot'],2]-hp[:,2]);D['th']=I(Q[:,ix[near+'ToeBase'],1])
        rows.append((b,v,1/L,D))
rows.sort(key=lambda r:r[1])
for r in rows: print(r[0],f"v{r[1]:.2f} f{r[2]:.2f} yaw±{np.ptp(r[3]['yaw'])/2:.3f} rol±{np.ptp(r[3]['rol'])/2:.3f} cy±{np.ptp(r[3]['cy'])/2:.3f} bob±{np.ptp(r[3]['y'])/2*100:.1f}cm lat±{np.ptp(r[3]['lat'])/2*100:.1f} arm±{np.ptp(r[3]['axn'])/2:.2f} m{np.mean(r[3]['axn']):.2f} ell{np.mean(r[3]['aen']):.2f}±{np.ptp(r[3]['aen'])/2:.2f} pit{np.mean(r[3]['pit']):.2f} cp{np.mean(r[3]['cp']):.2f}")
import pickle;pickle.dump(rows,open('/home/claude/moc/gang.pkl','wb'))
