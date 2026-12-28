# Zum Veröffentlichen: packen.py <ziel> kopiert das Spiel, fasst alle Module zu einer Datei zusammen (esbuild) und schreibt
# die Vorlade-Zeilen in index.html. Das Spiel lädt immer spiel.js: nach jeder Änderung in src/ oder mensch/ neu packen.
import hashlib,os,re,shutil,subprocess,sys
W=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));Z=sys.argv[1];ES=os.environ.get('ESBUILD','/opt/npm-tools/node_modules/.bin/esbuild')
# Ziel = Spielordner: an Ort und Stelle packen. Niemals den Ordner leeren, in dem die Quellen liegen.
hier=os.path.realpath(Z)==os.path.realpath(W)
if not hier:
    if (os.path.realpath(W)+os.sep).startswith(os.path.realpath(Z)+os.sep):sys.exit('Ziel enthält die Quellen, Abbruch')
    shutil.rmtree(Z,ignore_errors=True);os.makedirs(Z)
    for f in ('index.html','style.css','sw.js','README.md','src','mensch','vendor','daten','bau','werkzeug'):
        (shutil.copytree if os.path.isdir(f'{W}/{f}') else shutil.copy)(f'{W}/{f}',f'{Z}/{f}',**({'ignore':shutil.ignore_patterns('__pycache__')} if os.path.isdir(f'{W}/{f}') else {}))
h=hashlib.sha1()
for d,_,F in sorted(os.walk(f'{Z}/daten')):
    for f in sorted(F):h.update(f.encode());h.update(open(f'{d}/{f}','rb').read())
v=h.hexdigest()[:8]
subprocess.run([ES,f'{W}/src/haupt.js','--bundle','--minify','--format=esm','--target=es2022',f'--alias:three={W}/vendor/three.module.min.js','--log-level=error',f'--outfile={Z}/spiel.js'],check=True,cwd=W)
c=hashlib.sha1(open(f'{Z}/spiel.js','rb').read()).hexdigest()[:8]
D=['meer.wasm','ding/schiff.gz'];B=['schaum.webp','himmel/gold.webp','foto/holz.webp','foto/holz_n.webp','foto/sack.webp']
K=[f"<script>window.FASSUNG='{v}';{{const f=window.fetch;window.fetch=(u,o)=>f(typeof u==='string'&&u.startsWith('daten/')&&!u.includes('?')?u+'?v='+FASSUNG:u,o)}}if('serviceWorker' in navigator&&isSecureContext)navigator.serviceWorker.register('./sw.js').catch(()=>{{}})</script>",f'<link rel="modulepreload" href="./spiel.js?v={c}">']
K+=[f'<link rel="preload" as="fetch" crossorigin href="daten/{d}?v={v}">' for d in D]
s=open(f'{Z}/index.html').read();s=re.sub(r'<script type="importmap">.*?</script>','\n'.join(K),s,flags=re.S);s=s.replace('src="./src/haupt.js"',f'src="./spiel.js?v={c}"');assert 'spiel.js?v=' in s
# Schon gepackte index.html: nur die Fassungen nachziehen, sonst bekommen Wiederkehrer das alte Programm
s=re.sub(r"FASSUNG='\w+'",f"FASSUNG='{v}'",s);s=re.sub(r'spiel\.js\?v=\w+',f'spiel.js?v={c}',s);s=re.sub(r'(href="daten/[^"?]+\?v=)\w+',lambda m:m.group(1)+v,s)
open(f'{Z}/index.html','w').write(s);print('Fassung',v,'Programm',c,os.path.getsize(f'{Z}/spiel.js')//1024,'KB')
