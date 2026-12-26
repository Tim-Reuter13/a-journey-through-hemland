import pickle,numpy as np,json
rows=pickle.load(open('/home/claude/moc/gang.pkl','rb'))
G=[('w1',.9,1.12,None),('w2',1.13,1.33,('35','16')),('w3',1.38,1.5,None),('w4',1.6,1.81,('08',)),('r1',2.7,3.2,None),('r2',3.3,3.65,None),('r3',4,5,None)]
T=np.linspace(0,1,64,endpoint=False);out=[]
for nm,a,b,pre in G:
    S=[r for r in rows if a<=r[1]<=b and (not pre or r[0][:2] in pre) and r[0][:2]!='39' and r[0]!='08_05']
    # Bodenkontakt: Zehenhöhe nahe Minimum und Fuß steht in der Welt still
    A=[]
    for bn,v,f,D in S:
        fz=D['fz'];vz=np.gradient(np.concatenate([fz,fz,fz]))[64:128]*64*f+v;con=(np.abs(vz)<0.45*max(1,v/2))&(D['th']<D['th'].min()+.04)
        idx=np.where(con)[0];idx=np.where(idx>48,idx-64,idx);s0=idx.min()/64;s1=idx.max()/64;A.append((s0,s1,v,f))
    A=np.array(A);s0,s1=(.03,.63) if nm[0]=='w' else (.07,.42);v=np.mean(A[:,2]);f=np.mean(A[:,3])
    M={k:np.mean([D[k] for _,_,_,D in S],0) for k in S[0][3]};
    sh=s0;R=lambda x:np.interp((T+sh)%1,np.append(T,1),np.append(x,x[0]))
    M={k:R(x) for k,x in M.items()};M['fz']=M['fz'];
    # Symmetrisieren: ferne Seite ist nahe Seite um einen halben Zyklus versetzt
    half=lambda x:np.roll(x,-32)
    for k in('ax','az','ae'): M[k]=(M[k+'n']+half(M[k+'f']))/2
    for k in('yaw','rol','cy','cr','lat'): x=M[k]-M[k].mean();M[k]=(x-half(x))/2
    for k in('pit','cp','y','vor'): x=M[k]-M[k].mean();M[k]=(x+half(x))/2
    print(nm,len(S),f"v{v:.2f} f{f:.2f} Kontakt {s0:.3f}..{s1:.3f} stand {s1-s0:.2f}",'fp',np.round(M['fp'][::8],2),'fh',np.round(M['fh'][::8],3),'fz',np.round(M['fz'][::8],2))
    def F(x,K=5): c=np.fft.rfft(x)/64;return [round(float(c[0].real),4)]+[round(float(q),4) for k in range(1,K+1) for q in(2*c[k].real,-2*c[k].imag)]
    out.append(dict(n=nm,v=round(float(v),2),f=round(float(f),2),st=round(float(s1-s0),3),**{k:F(M[k]) for k in('yaw','rol','cy','cr','lat','pit','cp','y','vor','ax','az','ae','fp','fh')}))
json.dump(out,open('/home/claude/moc/gang.json','w'))
print(len(json.dumps(out)))
