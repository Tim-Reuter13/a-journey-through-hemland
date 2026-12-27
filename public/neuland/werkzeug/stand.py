# Vor dem Veröffentlichen: Fassung der Daten berechnen und die Vorlade-Zeilen in index.html schreiben
import hashlib,os,re,sys
W=sys.argv[1] if len(sys.argv)>1 else '.';h=hashlib.sha1()
for d,_,F in sorted(os.walk(f'{W}/daten')):
    for f in sorted(F):h.update(f.encode());h.update(open(f'{d}/{f}','rb').read())
v=h.hexdigest()[:8];gesehen=[]
def geh(p):
    if p in gesehen:return
    gesehen.append(p)
    for q in re.findall(r"(?:import|export)[^'\";]*?from\s*'(\.[^']+)'",open(f'{W}/{p}').read()):geh(os.path.normpath(os.path.join(os.path.dirname(p),q)))
geh('src/haupt.js');M=['vendor/three.module.min.js','vendor/three.core.min.js']+gesehen
D=['meer.wasm','kern.wasm','mensch2.gz','lod.gz','kleider.gz','bewegung.gz','aufstehen.gz','ding/schiff.gz']
Z=['<!-- vorab -->',f"<script>window.FASSUNG='{v}';{{const f=window.fetch;window.fetch=(u,o)=>f(typeof u==='string'&&u.startsWith('daten/')&&!u.includes('?')?u+'?v='+FASSUNG:u,o)}}if('serviceWorker' in navigator&&isSecureContext)navigator.serviceWorker.register('./sw.js').catch(()=>{{}})</script>"]
Z+=[f'<link rel="modulepreload" href="./{m}">' for m in M]+[f'<link rel="preload" as="fetch" crossorigin href="daten/{d}?v={v}">' for d in D]+['<!-- /vorab -->']
s=open(f'{W}/index.html').read();b='\n'.join(Z)
s=re.sub(r'<!-- vorab -->.*?<!-- /vorab -->',lambda m:b,s,flags=re.S) if '<!-- vorab -->' in s else re.sub(r'(<script type="importmap">.*?</script>)',lambda m:m.group(1)+'\n'+b,s,count=1)
open(f'{W}/index.html','w').write(s);print(v,len(M),'Module')
