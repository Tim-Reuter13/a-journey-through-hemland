import numpy as np,glob,os
F='/home/claude/quellen/ICT-FaceKit/FaceXModel/'
def v(f): return np.array([l.split()[1:4] for l in open(f) if l.startswith('v ')],np.float32)
n=v(F+'generic_neutral_mesh.obj');vt=[];fa=[];fg=[];g='';mt=''
for l in open(F+'generic_neutral_mesh.obj'):
    if l.startswith('vt '):vt.append([float(x) for x in l.split()[1:3]])
    elif l.startswith('usemtl'):mt=l.split()[1]
    elif l.startswith('f '):
        p=[tuple(int(q)-1 for q in x.split('/')[:2]) for x in l.split()[1:]];fa.append(p)
        fg.append(mt)
ex=sorted(os.path.basename(f)[:-4] for f in glob.glob(F+'*.obj') if not os.path.basename(f).startswith(('identity','generic')))
E=np.stack([v(F+e+'.obj')-n for e in ex]);I=np.stack([v(F+f'identity{i:03d}.obj')-n for i in range(100)])
np.savez('ict.npz',n=n,vt=np.array(vt,np.float32),E=E,ex=ex,I=I,f=np.array([[q[0] for q in p]+[-1]*(4-len(p)) for p in fa]),ft=np.array([[q[1] for q in p]+[-1]*(4-len(p)) for p in fa]),m=np.array(fg))
print(n.shape,n[:26719].min(0),n.max(0),len(fa),set(fg),ex);print('Identität RMS',np.sqrt((I**2).sum(2).mean(1))[:12])
