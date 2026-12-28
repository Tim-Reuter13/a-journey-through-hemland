// Rechnet daten/auge/*.webp vor: Irisfasern, Lederhaut und Hautrelief aus Humanoit (MIT). Danach mit Pillow gepackt (Iris 2×2 Muster 1,2,4,6: Struktur, Schatten, Höhe).
import fs from 'node:fs';
const H='/tmp/bk/';
const {irisFibres,fibreSize}=await import(H+'portrait/iris-fibres.js');
const {reliefTile}=await import(H+'skin/relief-tile.js');
const P=[1,2,4,6];
for(const p of P){const d=await irisFibres(p);fs.writeFileSync('iris'+p+'.raw',Buffer.from(d));}
for(const i of [2,5])fs.writeFileSync('relief'+i+'.raw',Buffer.from(reliefTile(i,512)));
const {scleraMaps}=await import(H+'portrait/sclera.js');const s=await scleraMaps();fs.writeFileSync('sklera.raw',Buffer.from(s.base));
