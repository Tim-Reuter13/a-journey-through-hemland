import sys;sys.path.insert(0,'/home/claude/moc')
import numpy as np,json,collections
from bvh import load
FI=['13_17','13_18','14_01','14_02','14_03','15_13','17_10','79_08','80_10']
def rel(m,j): G=m['G'][:,m['ix'][j]];return G[1:]@G[0].T
def yawp(R): return np.arctan2(R[...,0,2],R[...,2,2]),-np.arcsin(np.clip(R[...,1,2],-1,1)),np.arctan2(R[...,1,0],R[...,1,1])
def sm(a,k):
    w=np.hanning(k+2)[1:-1];w/=w.sum();return np.apply_along_axis(lambda x:np.convolve(np.pad(x,(k//2,k//2),'edge'),w,'valid'),0,a)
out=collections.defaultdict(list);alle=[]
for f in FI:
    m=load(f'/tmp/moc/una/data/{int(f[:2]):03d}/{f}.bvh');P=m['P'][1:];ix=m['ix'];dt=m['dt'];n=len(P);pe=rel(m,'Hips');ch=rel(m,'Spine1');hy=np.unwrap(yawp(pe)[0]);cy,cp,cr=yawp(ch);cy=np.unwrap(cy);fl=np.percentile(np.minimum(P[:,ix['LeftToeBase'],1],P[:,ix['RightToeBase'],1]),10)
    H={s:sm(P[:,ix[s+'HandIndex1']],7) for s in('Left','Right')}
    for s in('Left','Right'):
        sg=1 if s=='Left' else -1;h=H[s];o='Right' if s=='Left' else 'Left';ext=np.linalg.norm(h-P[:,ix['Spine1']],axis=1);v=np.gradient(h,dt,axis=0);sp=np.linalg.norm(v,axis=1);i=80
        while i<n-70:
            if not(ext[i]==ext[max(0,i-18):i+19].max() and sp[i-20:i+1].max()>3.6): i+=1;continue
            pk=i-20+sp[i-20:i+1].argmax();a=pk
            while a>pk-55 and sp[a]>0.9: a-=1
            c=min(i,pk+max(1,int((i-pk)*.7)));e=min(n-1,i+46);hip=P[a,ix['Hips']].copy();d=h[c]-hip;an=np.arctan2(d[0],d[2]);C,S=np.cos(-an),np.sin(-an);R=np.array([[C,0,S],[0,1,0],[-S,0,C]]);hip[1]=fl
            T=np.arange(a*dt,e*dt,0.02);t=np.arange(n)*dt;I=lambda x:np.stack([np.interp(T,t,x[:,k]) for k in range(x.shape[1])],1) if x.ndim>1 else np.interp(T,t,x)
            q=(I(h)-hip)@R.T;q[:,0]*=sg;sh=P[:,ix[s+'Arm']];el=P[:,ix[s+'ForeArm']];ha=P[:,ix[s+'Hand']];ax=ha-sh;ax/=np.linalg.norm(ax,axis=1)[:,None];po=el-sh;po-=ax*(po*ax).sum(1)[:,None];po/=np.maximum(.03,np.linalg.norm(po,axis=1))[:,None];po=I(po)@R.T;po[:,0]*=sg
            B=(I(P[:,ix['Hips']])-hip)@R.T;B[:,0]*=sg;tc=(c-a)*dt;hh=sg*(I(hy)-hy[a]);cc=sg*(I(cy)-cy[a]);st=q[0];k=int(round(tc/.02));en=q[min(k,len(q)-1)];L=np.linalg.norm(en-st);u=((q[:k+1]-st)@(en-st))/L**2;dv=(q[:k+1]-st)-np.outer(u,en-st);bx=dv[np.abs(dv[:,0]).argmax(),0];by=dv[np.abs(dv[:,1]).argmax(),1];mn=q[:k+1,1].min()
            back=-(q[:k+1]-st)[:,2].min()
            r=dict(f=f,s=s,a=a,c=c,an=an,i=i,tc=round(tc,3),L=L,bx=bx,by=by,h0=st[1],h1=en[1],mn=mn,sp=sp[i-20:i+1].max(),z=en[2],back=back,D=np.concatenate([q,po,hh[:,None],cc[:,None],(I(cp)-cp[a])[:,None],sg*(I(cr)-cr[a])[:,None],(B[:,1]-B[0,1])[:,None],(B[:,2]-B[0,2])[:,None]],1))
            if en[2]>.35 and .08<tc<.7 and L>.3: alle.append((f,s,a,c,an))
            if en[2]>.5 and .1<tc<.62 and L>.35:
                fd=[P[a,ix[q+'Foot']][0]*np.sin(an)+P[a,ix[q+'Foot']][2]*np.cos(an) for q in (s,o)];vor=fd[0]-fd[1]; r['vor']=round(vor,2)
                if vor>.08 or (abs(vor)<=.08 and s=='Left'): k_='leber' if en[1]<1.02 else 'haken' if bx>.06 else 'jab'
                else: k_='koerper' if en[1]<1.05 else 'aufwaerts' if mn<.8 else 'schwinger' if bx>.12 and L>.85 else 'hakenR' if bx>.085 else 'ueberhand' if by>.095 else 'gerade'
                out[k_].append(r)
            i+=30
db={}
for k,S in out.items():
    S.sort(key=lambda r:-r['sp']);mx={'jab':10,'gerade':12}.get(k,7);S=S[:mx];print(k,len(out[k]),[(r['f'],r['s'][0],r['vor'],float(round(r['sp'],1)),float(round(r['bx'],2)),float(round(r['h1'],2))) for r in S]);db[k]=[[r['tc'],[[int(round(x*500)) for x in row] for row in r['D']],r['f'],r['a'],r['s'][0]] for r in S]
def pack(D): # Differenzen je Kanal, base36-frei: einfache Ganzzahlen
    A=np.array(D);A[1:]=A[1:]-A[:-1];return ' '.join(map(str,A.T.flatten()))
js='''// Echte Fausthiebe: Bahn der Faust, Ellbogen, Hüfte und Rumpf aus Aufnahmen von sechs Boxern.
// The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
// BVH-Umwandlung: B. Hahne (cgspeed). Aufnahmen 13_17, 13_18, 14_01–03, 15_13, 17_10, 79_08, 80_10.
// Je Schlag: [Sekunden bis zum Treffer, Bilder, Werte, Aufnahme, Beginn darin in Sekunden, Hand]. 50 Bilder je Sekunde, 12 Kanäle, als Differenzen in 1/500:
// Faust x (nach außen), y, z | Ellbogenrichtung x, y, z | Hüftdrehung | Brustdrehung | Beuge vor | Beuge seitlich | Hüfte tiefer | Hüfte vor
const D = {
'''
for k in db: js+=f"  {k}: ["+', '.join(f"[{t}, {len(D)}, '{pack(D)}', '{f}', {a/120:.3f}, '{s0}']" for t,D,f,a,s0 in db[k])+'],\n'
js+='''};
const C = 12, cache = {};
export const ECHT = k => cache[k] || (cache[k] = (D[k] || []).map(([tc, n, s, clip, t0, hand]) => { const a = Float32Array.from(s.split(' '), Number); for (let c = 0; c < C; c++) for (let i = 1; i < n; i++) a[c * n + i] += a[c * n + i - 1]; for (let i = 0; i < a.length; i++) a[i] /= 500; return { tc, n, a, dauer: (n - 1) / 50, clip, t0, hand }; }));
// Wert eines Kanals zur Zeit t, weich zwischen den Bildern
export function wert(c, k, t) { const x = Math.max(0, Math.min(c.n - 1.001, t * 50)), i = x | 0, u = x - i, o = k * c.n, p1 = c.a[o + i], p2 = c.a[o + i + 1], p0 = i ? c.a[o + i - 1] : p1, p3 = i + 2 < c.n ? c.a[o + i + 2] : p2; return p1 + 0.5 * u * (p2 - p0 + u * (2 * p0 - 5 * p1 + 4 * p2 - p3 + u * (3 * (p1 - p2) + p3 - p0))); }
'''
open('/home/claude/npc/src/hiebdaten.js','w').write(js);print(len(js))

import pickle;pickle.dump(alle,open('/home/claude/moc/faust.pkl','wb'));print(len(alle),collections.Counter(a[0] for a in alle))
