import json,numpy as np,os
G='/home/claude/zuujis-cc0/polyhaven-'
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def quat(q):
    x,y,z,w=q;return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]],np.float32)
def lade(rep,name,res='1k'):
    d=f'{G}{rep}/{name}/{res}/';J=json.load(open(f'{d}{name}_{res}.gltf'));B={}
    def acc(i):
        a=J['accessors'][i];v=J['bufferViews'][a['bufferView']];b=v['buffer']
        if b not in B:B[b]=np.memmap(d+J['buffers'][b]['uri'],np.uint8,'r')
        t=CT[a['componentType']];c=NC[a['type']];o=v.get('byteOffset',0)+a.get('byteOffset',0);st=v.get('byteStride',0);n=a['count']
        if st and st!=c*np.dtype(t).itemsize:
            r=np.lib.stride_tricks.as_strided(np.frombuffer(B[b],t,count=(n-1)*st//np.dtype(t).itemsize+c,offset=o),(n,c),(st,np.dtype(t).itemsize)).copy()
        else:r=np.frombuffer(B[b],t,count=n*c,offset=o).reshape(n,c)
        if a.get('normalized'):r=r.astype(np.float32)/np.iinfo(t).max
        return r
    out=[];par={}
    for i,nd in enumerate(J['nodes']):
        for c in nd.get('children',[]):par[c]=i
    def tr(i,p):
        while i is not None:
            nd=J['nodes'][i]
            s=np.array(nd.get('scale',[1,1,1]),np.float32);R=quat(nd.get('rotation',[0,0,0,1]));t=np.array(nd.get('translation',[0,0,0]),np.float32);p=(p[0]*s@R.T+t,p[1]@R.T);i=par.get(i)
        return p
    for i,nd in enumerate(J['nodes']):
        if 'mesh' not in nd:continue
        for p in J['meshes'][nd['mesh']]['primitives']:
            A=p['attributes'];P,N=tr(i,(acc(A['POSITION']).astype(np.float32),acc(A['NORMAL']).astype(np.float32)));U=acc(A.get('TEXCOORD_0',A.get('TEXCOORD_1'))).astype(np.float32) if any(k.startswith('TEXCOORD') for k in A) else np.zeros((len(P),2),np.float32);m=p.get('material',0);tt=J['materials'][m]['pbrMetallicRoughness'].get('baseColorTexture',{}).get('extensions',{}).get('KHR_texture_transform')
            if tt:U=U*np.array(tt.get('scale',[1,1]),np.float32)+np.array(tt.get('offset',[0,0]),np.float32)
            out.append(dict(name=nd.get('name',''),mat=m,P=P,N=N,U=U,I=acc(p['indices']).reshape(-1,3).astype(np.int64)))
    def bild(m,art):
        M=J['materials'][m];q=M['pbrMetallicRoughness'];t={'diff':q.get('baseColorTexture'),'arm':q.get('metallicRoughnessTexture'),'nor':M.get('normalTexture')}[art]
        if not t:return None
        return d+J['images'][J['textures'][t['index']]['source']]['uri']
    return J,out,bild
