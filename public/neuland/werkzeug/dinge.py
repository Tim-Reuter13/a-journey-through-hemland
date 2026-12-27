# Gescannte Dinge vereinfachen und in eine Datei packen; Bilder als WebP
import sys,json,gzip,numpy as np,os
from PIL import Image
from gltf import lade
from karten import MO,ctypes
def einfach2(P,N,U,I,ziel):
    # Punkte nur verschmelzen, wenn Ort, Normale und UV gleich sind: Nähte im Bild bleiben erhalten
    P=np.ascontiguousarray(P,np.float32);k=np.concatenate([np.round(P*2e4),np.round(N*24),np.round(U*4096)],1).astype(np.int64);_,erst,inv=np.unique(k,axis=0,return_index=True,return_inverse=True);J=erst[inv.ravel()[I.ravel()]].astype(np.uint32);D=np.zeros(len(J),np.uint32);e=ctypes.c_float();v=lambda a:a.ctypes.data_as(ctypes.c_void_p);z=ctypes.c_size_t;A=np.ascontiguousarray(np.concatenate([N,U],1),np.float32);W=np.array([.12,.12,.12,1.,1.],np.float32);MO.meshopt_simplifyWithAttributes.restype=z
    for opt,err,grenze in ((0,.08,1.25),(32,.15,1.6),(32,.6,9e9)):
        n=MO.meshopt_simplifyWithAttributes(v(D),v(J),z(len(J)),v(P),z(len(P)),z(12),v(A),z(20),v(W),z(5),None,z(int(ziel)*3),ctypes.c_float(err),ctypes.c_uint(opt),ctypes.byref(e))
        if n<=ziel*3*grenze:break
    return D[:n].reshape(-1,3).astype(np.int64)
aus=sys.argv[1];os.makedirs(aus,exist_ok=True);daten=bytearray();K=[]
def leg(a):
    while len(daten)%4:daten.append(0)
    o=len(daten);daten.extend(a.tobytes());return [o,int(a.size)]
def packe(teile,lods,mitte):
    P=np.concatenate([t['P'] for t in teile]);lo=P.min(0);hi=P.max(0)
    c=np.array([(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2],np.float32) if mitte else np.zeros(3,np.float32);out=[]
    for z in lods:
        ges=sum(len(t['I']) for t in teile);V=[];N=[];U=[];I=[];b=0
        for t in teile:
            J=t['I'] if ges<=z else einfach2(t['P'],t['N'],t['U'],t['I'],max(8,int(len(t["I"])*z/ges)));use,inv=np.unique(J,return_inverse=True)
            if len(J)==0:continue
            # Kante aus getrennten Punkten: Normalen/UV der alten Punkte bleiben
            V.append(t['P'][use]-c);N.append(t['N'][use]);U.append(t['U'][use]);I.append(inv.reshape(-1).astype(np.uint32)+b);b+=len(use)
        V=np.concatenate(V);N=np.concatenate(N);U=np.concatenate(U);I=np.concatenate(I);mi=V.min(0);sz=np.maximum(V.max(0)-mi,1e-5);q=np.round((V-mi)/sz*65535).astype(np.uint16);n=np.clip(np.round(N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-6)*127),-127,127).astype(np.int8);q4=np.zeros((len(q),4),np.uint16);q4[:,:3]=q;n4=np.zeros((len(n),4),np.int8);n4[:,:3]=n
        out.append(dict(p=leg(q4),n=leg(n4),u=leg(U.astype(np.float32)),i=leg(I.astype(np.uint16) if b<65536 else I),w=2 if b<65536 else 4,mi=[float(x) for x in mi],sz=[float(x) for x in sz],t=len(I)//3))
    return out,[float(x) for x in (hi-lo)]
def ding(name,rep,quelle,lods,gr=512,filt=None,einzeln=False,mitte=True,ton=None,entf=0.,alpha=False,q=82):
    J,O,bild=lade(rep,quelle);O=[o for o in O if filt is None or any(f in o['name'] for f in filt)];mats=sorted({o['mat'] for o in O});tx={}
    for m in mats:
        fn=f'{name}_{mats.index(m)}' if len(mats)>1 else name
        d=Image.open(bild(m,'diff')).convert('RGB') if bild(m,'diff') else Image.new('RGB',(4,4),(200,200,200));a=np.asarray(d).astype(np.float32)/255
        if entf:g=a@np.array([.3,.6,.1],np.float32);a=a*(1-entf)+g[...,None]*entf
        if ton:a=a*np.array(ton,np.float32)
        a=np.clip(a*255,0,255).astype(np.uint8);w,h=d.size;zg=(gr,max(4,gr*h//w))
        if alpha:
            n=np.asarray(Image.open(bild(m,'nor')).convert('RGB')).astype(int);qq=(n//4).reshape(-1,3);k=qq[:,0]*4096+qq[:,1]*64+qq[:,2];u,c=np.unique(k,return_counts=True);g=u[c.argmax()];bg=np.array([g//4096,(g//64)%64,g%64])*4+2;al=np.where(np.abs(n-bg).sum(-1)>20,255,0).astype(np.uint8)
            if alpha=='dunkel':al=np.where(np.asarray(d).astype(int).sum(-1)>40,255,0).astype(np.uint8)
            import cv2
            f=cv2.resize(a.astype(np.float32)*(al[...,None]/255.),zg,interpolation=cv2.INTER_AREA);A=cv2.resize(al.astype(np.float32)/255,zg,interpolation=cv2.INTER_AREA);rgb=f/np.maximum(A,.02)[...,None];Image.fromarray(np.dstack([np.clip(rgb,0,255),A*255]).astype(np.uint8)).save(f'{aus}/{fn}.webp',quality=q,method=6)
        else:Image.fromarray(a).resize(zg,Image.LANCZOS).save(f'{aus}/{fn}.webp',quality=q,method=6)
        hat=[1,0,0]
        if bild(m,'nor') and not alpha:Image.open(bild(m,'nor')).convert('RGB').resize(zg,Image.LANCZOS).save(f'{aus}/{fn}_n.webp',quality=88,method=6);hat[1]=1
        if bild(m,'arm') and not alpha:Image.open(bild(m,'arm')).convert('RGB').resize((zg[0]//2,zg[1]//2),Image.LANCZOS).save(f'{aus}/{fn}_a.webp',quality=80,method=6);hat[2]=1
        tx[m]=[fn,hat[1],hat[2],1 if alpha else 0]
    namen=sorted({o['name'] for o in O}) if einzeln else [None];V=[]
    for nn in namen:
        T=[]
        for m in mats:
            t=[dict(P=o['P'],N=o['N'],U=o['U'],I=o['I']) for o in O if o['mat']==m and (nn is None or o['name']==nn)]
            if t:T.append((m,t))
        alleP=np.concatenate([x['P'] for _,t in T for x in t]);lo=alleP.min(0);hi=alleP.max(0);c=np.array([(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2],np.float32)
        ges=sum(len(x['I']) for _,t in T for x in t);tl=[]
        for m,t in T:
            for x in t:x['P']=x['P']-(c if mitte else 0)
            ant=sum(len(x['I']) for x in t)/ges;l,_=packe(t,[max(12,int(z*ant)) for z in lods],False);tl.append(dict(m=tx[m],l=l))
        V.append(dict(n=nn or name,g=[float(x) for x in (hi-lo)],t=tl));print(name,nn,[sum(k['l'][i]['t'] for k in tl) for i in range(len(lods))],np.round(hi-lo,2))
    K.append(dict(n=name,v=V))
def schreibe(f):
    J=json.dumps(K,separators=(',',':')).encode();J+=b' '*(-len(J)%4);open(f'{aus}/{f}.gz','wb').write(gzip.compress(np.uint32(len(J)).tobytes()+J+bytes(daten),9,mtime=0));print(f,os.path.getsize(f'{aus}/{f}.gz'));K.clear();daten.clear()
F='models-furniture';C='models-containers-and-storage';E='models-food-and-kitchen';N='models-nature';N3='models-nature-3';N5='models-nature-5'
if len(sys.argv)<3 or 's' in sys.argv[2]:
    ding('bett',F,'GothicBed_01',[9000],1024);ding('schrank',F,'GothicCabinet_01',[7000]);ding('kommode',F,'GothicCommode_01',[3500]);ding('stuhl',F,'WoodenChair_01',[5000]);ding('tisch',F,'WoodenTable_01',[900],1024);ding('hocker',F,'wooden_stool_01',[2500]);ding('schemel',F,'wooden_stool_02',[2000]);ding('regal',F,'wooden_bookshelf_worn',[4000]);ding('bank',F,'painted_wooden_bench',[900],entf=.5,ton=(.8,.75,.7))
    ding('laterne','models-lighting','wooden_lantern_01',[4500]);ding('kerze','models-lighting','wooden_candlestick',[2500],256);ding('leuchter','models-lighting','brass_candleholders',[3500],256,filt=['_02'])
    ding('fass',C,'wine_barrel_01',[3500,700]);ding('eimer',C,'wooden_bucket_01',[2500],256);ding('zuber',C,'wooden_bucket_02',[3000]);ding('kiste',C,'wooden_crate_01',[2500,500]);ding('kiste2',C,'wooden_crate_02',[2500],entf=.1);ding('truhe',C,'treasure_chest',[9000]);ding('korb',C,'wicker_basket_01',[5000])
    ding('schild','models-weapons','kite_shield',[3500]);ding('dolch','models-weapons','ornate_medieval_dagger',[2500],256);ding('spiegel','models-decor-and-art','ornate_mirror_01',[5000]);ding('axt','models-tools-and-equipment','wooden_axe',[1500],256)
    ding('kelch',E,'brass_goblets',[1500],256,filt=['_01']);ding('topf',E,'brass_pot_01',[2000],256);ding('krug',E,'ceramic_pot',[1800],256);ding('schale',E,'wooden_bowl_01',[1500],256);ding('teller',E,'carved_wooden_plate',[900],256);ding('apfel',E,'food_apple_01',[500],256);schreibe('schiff')
if len(sys.argv)<3 or 'i' in sys.argv[2]:
    ding('tor','models-architecture','large_castle_door',[6000,1200]);ding('feuer','models-architecture','stone_fire_pit',[2500])
    ding('fels1',N5,'rock_moss_set_01',[2600,420],1024,einzeln=True,entf=.25);ding('fels2',N5,'rock_moss_set_02',[1500,260],1024,einzeln=True,entf=.25);ding('fels3',N,'boulder_01',[3500,500],1024,entf=.55,ton=(.85,.88,.92))
    ding('klippe1',N3,'namaqualand_cliff_01',[8000,1500],1024,entf=.62,ton=(.66,.70,.76));ding('klippe2',N3,'namaqualand_cliff_02',[11000,1800],1024,entf=.62,ton=(.68,.70,.75));ding('klippe3',N3,'mountainside',[10000,1800],1024,entf=.55,ton=(.78,.80,.84));ding('klippe4',N5,'rock_face_01',[5000,900],1024,entf=.45,ton=(.72,.75,.78))
    ding('stumpf1',N5,'tree_stump_01',[3500,500]);ding('stumpf2',N5,'tree_stump_02',[3500,500]);ding('stamm1',N,'dead_tree_trunk',[2500,400]);ding('stamm2',N,'dead_tree_trunk_02',[4000,600]);ding('wurzel',N5,'root_cluster_01',[4500,700]);ding('ast',N,'dry_branches_medium_01',[900],256,einzeln=True)
    ding('farn',N,'fern_02',[9000],512,einzeln=True,alpha=True);ding('gras','models-nature-2','grass_medium_02',[9000],512,einzeln=True,alpha='dunkel');ding('koggen','models-vehicles-and-transport','dutch_ship_medium',[45000,6000],1024);schreibe('insel')
