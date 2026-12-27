# Gesten, Gefühle, Gespräche und Tänze aus CMU-Aufnahmen an die Bewegungsdatenbank anhängen
import sys,pickle,json,struct,os,numpy as np
sys.argv=sys.argv[:1]
import mm
G=[('lachen','80_44',.4,7.6),('lachen','14_17',1.0,7.0),('lachen','14_17',8.6,13.2),('weinen','80_46',.9,12.6),('weinen','80_45',.9,12.6),('winken','113_27',.2,2.7),('winken','13_26',7.6,11.6),
('zeigen','13_26',3.6,7.8),('zeigen','13_26',15.6,20.6),('achsel','113_16',2.3,5.6),('gaehnen','113_23',.4,7.2),('strecken','83_22',5.0,14.6),('strecken','111_32',.2,5.2),
('reden','19_08',.8,5.6),('reden','19_08',5.4,10.0),('reden','19_08',9.9,13.8),('reden','19_08',13.4,17.2),('reden','18_08',9.4,14.0),
('streit','18_10',.9,6.2),('streit','18_10',11.4,14.6),('streit','19_10',.6,5.2),('streit','19_10',11.6,14.6),('streit','18_11',1.2,6.8),('streit','18_11',7.0,11.6),('streit','19_11',.6,6.4),('streit','19_11',6.8,12.8),
('tanz','113_04',.1,7.4),('tanz','60_12',.3,13.4),('tanz','111_05',.1,7.4),('huhn','18_15',.1,12.6),('werfen','113_24',.3,4.4),('aufwaermen','14_06',3.4,13.6),('aufwaermen','14_06',25.6,36.0),('umsehen','77_05',.1,4.2)]
A=[q for q in pickle.load(open('mm.pkl','rb')) if q['art']!='x'];C={}
for lab,n,a,b in G:
    if n not in C: C[n]=mm.clip(n,'x')
    q=C[n];f=q['dt'];i,j=int(a/f),min(q['n'],int(b/f));D=q['D'][i:j].copy();A.append(dict(ereig=[],name=lab,D=D,n=len(D),art='x',stil=0,dt=f));print(lab,n,len(D),'Tempo',np.hypot(D[:,32],D[:,33]).mean().round(2),'Becken',D[:,1].min().round(2),D[:,1].max().round(2))
SK=2000;out=bytearray();kopf=[]
for q in A:
    D=q['D'].copy();D=np.concatenate([D[:,:-3],(D[:,-3:-2]+2*D[:,-2:-1]+4*D[:,-1:])/SK],1);I=np.round(D*SK).astype(np.int64);d=I.copy();d[1:]=np.diff(I,axis=0);d2=d.copy();d2[2:,:-1]=np.diff(d[1:,:-1],axis=0);z=np.where(d2>=0,2*d2,-2*d2-1).T.ravel()
    for x in z.tolist():
        while x>127: out.append(x&127|128);x>>=7
        out.append(x)
    kopf.append([q['name'],q['n'],q['stil'],q['art']]+([q['ereig']] if q['ereig'] else []))
H=json.dumps(dict(sk=SK,sp=I.shape[1],fps=mm.FPS,clips=kopf),separators=(',',':')).encode();Z='/home/claude/npc/daten/bewegung.bin';open(Z,'wb').write(struct.pack('<I',len(H))+H+bytes(out));print(os.path.getsize(Z))
