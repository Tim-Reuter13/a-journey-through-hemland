# Fotostoffe (Poly Haven, CC0): Farbe + Bild aus Normale xy und Rauheit
import sys,subprocess,numpy as np
from PIL import Image
aus=sys.argv[1]
for n,r,q,g in [('holz','wood-3','rough_wood',1024),('moebel','wood-4','wood_table_worn',512),('schindel','stone-4','roof_slates_02',1024),('mauer','stone-3','rock_wall_08',1024),('rinde','wood-3','pine_bark',512),('granit','stone-2','mossy_rock',1024),('fels','stone-2','lichen_rock',1024),('moos','ground-and-terrain-2','forest_leaves_02',1024),('wiese','ground-and-terrain-2','forrest_ground_01',1024),('kies','ground-and-terrain-2','ganges_river_pebbles',1024),('matsch','ground-and-terrain-4','mud_forest',1024),('pfad','ground-and-terrain-4','rocky_trail',1024),('schnee','ground-and-terrain-5','snow_02',512),('sack','textiles-and-leather-2','hessian_230',512)]:
    d=f'/home/claude/zuujis-cc0/polyhaven-textures-{r}';fs=subprocess.run(['git','-C',d,'ls-tree','-r','--name-only','HEAD',f'{q}/1k/'],capture_output=True,text=True).stdout.split();w=lambda *k:next((f for f in fs if any(x in f for x in k)),None)
    D,N,R=w('_diff_','_diffuse_','_col_'),w('_nor_gl_','_normal_gl_'),w('_rough_','_roughness_');A=w('_arm_');subprocess.run(['/tmp/hol.sh','textures-'+r]+[x for x in (D,N,R,A) if x],capture_output=True)
    Image.open(f'{d}/{D}').convert('RGB').resize((g,g),Image.LANCZOS).save(f'{aus}/{n}.webp',quality=80,method=6)
    nn=np.asarray(Image.open(f'{d}/{N}').convert('RGB').resize((g,g),Image.LANCZOS)).copy();ro=np.asarray(Image.open(f'{d}/{A}').convert('RGB').resize((g,g),Image.LANCZOS))[...,1] if A else np.asarray(Image.open(f'{d}/{R}').convert('L').resize((g,g),Image.LANCZOS));nn[...,2]=ro;Image.fromarray(nn).save(f'{aus}/{n}_n.webp',quality=86,method=6);print(n,D,bool(A))
