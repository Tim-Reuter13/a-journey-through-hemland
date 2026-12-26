import numpy as np,json,re,os,itertools
Q='/home/claude/quellen/';M=Q+'makehuman/makehuman/data/'
V=[];F=[];FT=[];VT=[];G=[];g='';
for l in open(M+'3dobjs/base.obj'):
    if l.startswith('v '):V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('vt '):VT.append([float(x) for x in l.split()[1:3]])
    elif l.startswith('g '):g=l.split()[1]
    elif l.startswith('f '):
        p=[x.split('/') for x in l.split()[1:]];F.append([int(q[0])-1 for q in p]);FT.append([int(q[1])-1 for q in p]);G.append(g)
V=np.array(V,np.float32);F=np.array(F);FT=np.array(FT);VT=np.array(VT,np.float32);G=np.array(G);KOERPER=F[G=='body'];KT=FT[G=='body'];NK=KOERPER.max()+1
T={}
def ziel(n):
    if n not in T:
        d=np.zeros_like(V);f=M+'targets/'+n+'.target'
        for l in open(f):
            if l[0]!='#' and l.strip(): a=l.split();d[int(a[0])]=[float(x) for x in a[1:4]]
        T[n]=d
    return T[n]
def mensch(g=1.,alt=.0,mus=.5,gew=.5,rasse=(1,0,0),extra={}): # g 1 Mann 0 Frau, alt 0 jung(25) 1 alt(70+), mus/gew 0..1 (.5 Mittel)
    v=V.copy();gg={'male':g,'female':1-g};aa={'young':1-alt,'old':alt};d=lambda x,a,b:{a:max(0,1-2*x),'average'+b:1-abs(2*x-1),'max'+b:max(0,2*x-1)}
    mm=d(mus,'minmuscle','muscle');ww=d(gew,'minweight','weight')
    for (a,x),(b,y) in itertools.product(gg.items(),aa.items()):
        if x*y==0: continue
        for r,z in zip(('caucasian','asian','african'),rasse):
            if z: v+=ziel(f'macrodetails/{r}-{a}-{b}')*(x*y*z)
        for (c,m),(e,w) in itertools.product(mm.items(),ww.items()):
            if m*w: v+=ziel(f'macrodetails/universal-{a}-{b}-{c}-{e}')*(x*y*m*w)
    for k,w in extra.items(): v+=ziel(k)*w
    return v
VG=json.load(open(Q+'mpfb2/src/mpfb/data/mesh_metadata/basemesh_vertex_groups.json'))
def grp(n): return np.concatenate([np.arange(a,b+1) for a,b in VG[n]]) if isinstance(VG[n][0],list) else np.array(VG[n])
def gel(v,n): return v[grp('joint-'+n)].mean(0)
