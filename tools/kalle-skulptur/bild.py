import subprocess,sys
from PIL import Image
A={'klei':[(231,0,.88,0,3.6,y,.05,31) for y in(0,.9,3.14,1.57)],'schuh':[(192,.1,.06,.03,.9,y,.35,22) for y in(0,.9,1.57,3.14)],'kopf':[(7,0,1.655,.02,.62,y,.0,26) for y in(0,.6,1.57,-.35)],'gesicht':[(7,0,1.63,.05,.45,0,0,20),(2,0,1.645,.03,.5,.5,0,20),(2,0,1.60,.08,.25,.2,0,16),(2,.075,1.662,-.01,.3,1.4,.05,14)],'rumpf':[(7,0,1.25,0,2.2,y,.02,27) for y in(0,.8,3.14,2.4)],'arm':[(7,.34,1.22,0,1.3,y,0,24) for y in(0,.9,-2.4,1.6)],'hand':[(4,.585,.94,0,.55,y,p,24) for y,p in((0,0),(1.57,.7),(-1.57,-.6),(-.8,-.2))]}
k=sys.argv[1];lk=sys.argv[2] if len(sys.argv)>2 else '0';W=int(sys.argv[3]) if len(sys.argv)>3 else 520;H=int(W*1.15);S=Image.new('RGB',(W*4,H))
for i,(w,x,y,z,d,yw,p,f) in enumerate(A[k]):
    subprocess.run(['./schau',str(w),'/tmp/s.ppm',str(W),str(H)]+[str(q) for q in(x,y,z,d,yw,p,f,lk)],check=True);S.paste(Image.open('/tmp/s.ppm'),(i*W,0))
S.save(f'/tmp/sk_{k}.png')
