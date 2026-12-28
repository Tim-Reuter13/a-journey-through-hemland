// Der Boden der Insel: gemalte Karte von Tritt, Schlamm, Stroh und Pflaster, zwölf Bodenarten, die nach Höhe ineinander
// greifen, nasser Strand, dazu lose Steine rund um die Kamera.
import * as THREE from 'three';
import { rausch, NOISE } from '../mensch/haut.js';
import { nass } from '../mensch/stoffe.js';
import { foto, bildnis } from './foto.js';
import { BRAND, brandU } from './brand.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, lerp, smoothstep } = THREE.MathUtils;
let sd = 90210; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
export const KARTE = { x: -50, z: -68, b: 116, n: 1024 };

// ── Gemalte Karte ── R Tritt (getretene Erde), G Schlamm (ab 0,8 steht Wasser), B Stroh und Späne, A Pflaster
export class Karte {
  constructor() { this.L = [0, 1, 2, 3].map(() => { const c = document.createElement('canvas'); c.width = c.height = KARTE.n; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, KARTE.n, KARTE.n); return x; }); const s = this.tupf = document.createElement('canvas'); s.width = s.height = 64; const g = s.getContext('2d'), G = g.createRadialGradient(32, 32, 0, 32, 32, 32); G.addColorStop(0, 'rgba(255,255,255,1)'); G.addColorStop(0.55, 'rgba(255,255,255,.62)'); G.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = G; g.fillRect(0, 0, 64, 64); }
  fleck(k, x, z, r, a = 1, q = 1, w = 0) { const s = KARTE.n / KARTE.b, c = this.L[k]; c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'lighten'; c.translate((x - KARTE.x) * s, (z - KARTE.z) * s); c.rotate(w); c.drawImage(this.tupf, -r * s, -r * s * q, 2 * r * s, 2 * r * s * q); c.restore(); }
  // Weg aus vielen Tupfen: Breite b, Stärke a, zittert um wackel
  weg(k, P, b, a = 1, wackel = 0.2, luecke = 0) { for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / (b * 0.22)); for (let j = 0; j <= n; j++) { if (luecke && Math.sin(j * 0.7 + i * 3 + bx) < luecke - 1) continue; const t = j / n; this.fleck(k, lerp(ax, bx, t) + (rnd() - 0.5) * wackel, lerp(az, bz, t) + (rnd() - 0.5) * wackel, b * (0.8 + rnd() * 0.4), a * (0.88 + rnd() * 0.12)); } } }
  wolke(k, x, z, r, n, a = 0.7) { for (let i = 0; i < n; i++) { const w = rnd() * 6.28, e = r * Math.sqrt(rnd()); this.fleck(k, x + Math.cos(w) * e, z + Math.sin(w) * e, r * (0.18 + rnd() * 0.34), a * (0.5 + rnd() * 0.5), 0.6 + rnd() * 0.4, rnd() * 3); } }
  fertig() { const n = KARTE.n, D = this.D = new Uint8Array(n * n * 4); this.L.forEach((c, k) => { const q = c.getImageData(0, 0, n, n).data; for (let i = 0, j = k; i < q.length; i += 4, j += 4) D[j] = q[i]; }); this.L = this.tupf = null; const t = this.tex = new THREE.DataTexture(D, n, n, THREE.RGBAFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return this; }
  wert(x, z, k) { const i = Math.floor((x - KARTE.x) / KARTE.b * KARTE.n), j = Math.floor((z - KARTE.z) / KARTE.b * KARTE.n); return i < 0 || j < 0 || i >= KARTE.n || j >= KARTE.n ? 0 : this.D[(j * KARTE.n + i) * 4 + k] / 255; }
}

// ── Stoff ──
const NA = ['wiese', 'moos', 'pfad', 'kies', 'fels', 'granit', 'schnee', 'matsch', 'anger', 'pflaster'];
export function bodenStoff(low, karte) {
  const Z = low ? 512 : 1024, ZN = 512, feld = (art, z, srgb) => { const D = new Uint8Array(z * z * 4 * NA.length), c = document.createElement('canvas'); c.width = c.height = z; const x2 = c.getContext('2d', { willReadFrequently: true }); NA.forEach((n, i) => { x2.drawImage(bildnis(`daten/foto/${n}${art}.webp`, srgb).image, 0, 0, z, z); D.set(x2.getImageData(0, 0, z, z).data, i * z * z * 4); }); const T = new THREE.DataArrayTexture(D, z, z, NA.length); if (srgb) T.colorSpace = THREE.SRGBColorSpace; T.wrapS = T.wrapT = THREE.RepeatWrapping; T.minFilter = THREE.LinearMipmapLinearFilter; T.magFilter = THREE.LinearFilter; T.generateMipmaps = true; T.anisotropy = low ? 4 : 8; T.needsUpdate = true; return T; }, T = feld('', Z, true), TN = feld('_n', ZN, false);
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95 }), schaum = { value: null }; m.onBeforeCompile = sh => { Object.assign(sh.uniforms, { tB: { value: T }, tBn: { value: TN }, tK: { value: karte.tex }, uN3: { value: rausch() }, uNass: nass, tSc: schaum }, brandU); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aW; varying vec2 vWg; varying vec3 vP,vN0;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vWg=aW; vP=position; vN0=normal;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vWg; varying vec3 vP,vN0; uniform highp sampler2DArray tB,tBn; uniform sampler2D tK,tSc; uniform float uNass; vec3 gN=vec3(0.,0.,.9); vec2 gK=vec2(0.); float gFilm=0.; ${NOISE} ${BRAND}
      vec3 cS=vec3(0.),nS=vec3(.5,.5,.9); float hS=-9.; vec2 dX,dY;
      // Lage l mit Gewicht w: wo Gewicht und Helligkeit gewinnen, liegt sie oben (Kiesel schauen aus der Erde)
      float hZ=-9.; bool ganz=false; void lage(float l,float w,float s,vec3 ton,float sat){ if(w<.02||ganz||w*1.6+.5<max(hZ,hS)-.3) return; /* unter einer anderen Lage ganz verdeckt: gar nicht erst lesen */ vec2 u=vP.xz*s; vec3 c=textureGrad(tB,vec3(u,l),dX*s,dY*s).rgb; vec2 u2=mat2(.8,.6,-.6,.8)*u*.37+.37; float g=dot(textureGrad(tB,vec3(u2,l),dX*s*.37,dY*s*.37).rgb,vec3(.3,.6,.1)); float li=dot(c,vec3(.3,.6,.1)); c=mix(vec3(li),c,sat)*ton*mix(.66,1.34,clamp(g*3.,0.,1.)); float h=w*1.6+min(li*1.5,.5); float a=smoothstep(-.30,.30,h-hS); if(hS<-5.) a=1.; cS=mix(cS,c,a); nS=mix(nS,textureGrad(tBn,vec3(u,l),dX*s,dY*s).rgb,a); hS=mix(hS,h,a); }
      vec3 wand(float l,float s,vec3 w,vec3 ton,float sat){ vec3 a=textureGrad(tB,vec3(vP.zy*s,l),dFdx(vP.zy)*s,dFdy(vP.zy)*s).rgb*w.x+textureGrad(tB,vec3(vP.xy*s,l),dFdx(vP.xy)*s,dFdy(vP.xy)*s).rgb*w.z+textureGrad(tB,vec3(vP.xz*s,l),dX*s,dY*s).rgb*w.y; return mix(vec3(dot(a,vec3(.3,.6,.1))),a,sat)*ton; }
      // Strohhalme: je Zelle ein Strich, drei Lagen
      float hh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.55); }
      float halme(vec2 u,out float ton){ float r=0.; ton=.5; for(int i=0;i<4;i++){ float w=float(i)*1.17+.3; vec2 q=mat2(cos(w),sin(w),-sin(w),cos(w))*u*vec2(1.,1.)*(6.5+float(i))+float(i)*7.3; vec2 z=floor(q), f=fract(q)-.5; float a=hh(z)*2.4-1.2; f+=(vec2(hh(z+3.),hh(z+9.))-.5)*.5; f=mat2(cos(a),sin(a),-sin(a),cos(a))*f; float d=max(abs(f.x)-.42,abs(f.y+.12*f.x*f.x)*12.-.32); float k=smoothstep(.12,-.05,d); if(k>r){ r=k; ton=hh(z+5.); } } return r; }`).replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 u=vP.xz; dX=dFdx(u); dY=dFdy(u); float a=nt(vec3(u*.021,.1)).b, b=nt(vec3(u*.13,.4)).b, d=nt(vec3(u*1.1,.7)).b, e=nt(vec3(u*.41,.9)).b, st=1.-vN0.y, fern=length(vViewPosition);
        vec2 kq=(u-vec2(${KARTE.x.toFixed(1)},${KARTE.z.toFixed(1)}))/${KARTE.b.toFixed(1)}; vec4 K=vec4(0.); if(kq.x>0.&&kq.y>0.&&kq.x<1.&&kq.y<1.){ K=textureGrad(tK,kq,dX/${KARTE.b.toFixed(1)},dY/${KARTE.b.toFixed(1)}); float px=1.4/${KARTE.n.toFixed(1)}; gK=vec2(textureGrad(tK,kq+vec2(px,0.),dX/${KARTE.b.toFixed(1)},dY/${KARTE.b.toFixed(1)}).g,textureGrad(tK,kq+vec2(0.,px),dX/${KARTE.b.toFixed(1)},dY/${KARTE.b.toFixed(1)}).g)-K.g; }
        float g=vP.y+1.05, kn=(e-.5)*.34+(d-.5)*.22;
        float ks=smoothstep(1.12,.52,g+(b-.5)*.9+(d-.5)*.3), kw=smoothstep(.35,.60,vWg.y+(b-.5)*.35), kf=smoothstep(.17,.30,st+(b-.5)*.16+(d-.5)*.10), sn=smoothstep(.52,.66,vN0.y*.55+smoothstep(15.,38.,vP.y+(b-.5)*30.+(a-.5)*16.)*.55+(d-.5)*.22-.25);
        float tr=max(K.r,vWg.x*.95), rand=smoothstep(.10,.34,tr+kn), mitte=smoothstep(.42,.72,tr+kn), ma=smoothstep(.30,.62,K.g+kn*.9), pf0=smoothstep(.80,.93,K.g+(d-.5)*.10+uNass*.12);
        // Wiese: saftig, gelb, mager; darin kahle Stellen
        float mager=smoothstep(.50,.66,a*.6+e*.5), se=smoothstep(.44,.56,b*.6+e*.45), gr=smoothstep(.50,.62,b)*ks;
        float g0=1.-.85*kw, g8=max(rand*1.05,smoothstep(.54,.66,e*.6+a*.4)*.75*(1.-kw)), g2=mitte*mix(1.75,1.05,se), g7=max(mitte*mix(.95,1.70,se),ma*2.0), g9=smoothstep(.30,.55,K.a+kn*.7)*2.05, g3=ks*1.75, g2b=gr*1.5;
        float z7=max(g9,max(g3,g2b))*1.6, z2=max(z7,g7*1.6), z1=max(z2,g2*1.6), z8=max(z1,kw*1.6); ganz=kf>.72&&sn<.02;
        hZ=max(z8,g8*1.6); lage(0.,g0,.36,mix(vec3(.36,.50,.27),vec3(.62,.56,.31),mager)*mix(.75,1.2,b),.62); hZ=z8; lage(8.,g8,.31,vec3(.74,.86,.62)*mix(.8,1.15,b),.72);
        hZ=z1; lage(1.,kw,.34,vec3(.52,.55,.46)*mix(.72,1.2,e),.46);
        // Getretene Erde: heller Schotter, dunkler Lehm und Mulch wechseln sich ab
        hZ=z2; lage(2.,g2,.42,mix(vec3(.335,.31,.26),vec3(.45,.42,.35),smoothstep(.35,.7,a)),.72); hZ=z7; lage(7.,g7,.38,mix(vec3(2.25,2.12,1.80),vec3(1.10,1.0,.86),ma),.60);
        hZ=max(g3,g2b)*1.6; lage(9.,g9,.44,mix(vec3(1.5,1.52,1.55),vec3(2.5,2.45,2.35),b),.45);
        hZ=g2b*1.6; lage(3.,g3,.55,mix(vec3(.60,.62,.66),vec3(.86,.80,.74),e),.80); hZ=-9.; lage(2.,g2b,.9,vec3(.40,.41,.43),.35);
        if(kf>.02){ vec3 w=pow(abs(vN0),vec3(5.)); w/=w.x+w.y+w.z; vec3 f=mix(wand(4.,.16,w,vec3(2.0,2.05,2.2),.14),wand(5.,.21,w,vec3(.74,.75,.80),.28),smoothstep(.40,.62,a+.25*w.y)); float ri=abs(nt(vec3(vP.xz*.09,vP.y*.31)).b-.5); f*=(.50+.8*b)*(.45+.55*smoothstep(.0,.055,ri))*(.8+.4*nt(vec3(vP.y*.9,u*.02)).b); f=mix(f,f*vec3(.62,.78,.42)*1.25,smoothstep(.55,.72,vN0.y+(e-.5)*.7)*.8); float s=smoothstep(0.,.5,kf+dot(f,vec3(.3))-.2); cS=mix(cS,f,s); nS=mix(nS,vec3(.5,.5,.85),s); }
        ganz=false; lage(6.,sn*1.7,.30,vec3(1.75,1.85,2.0),.5);
        if(K.b>.04&&fern<45.){ float ht, h1=halme(u,ht)*smoothstep(.05,.45,K.b+(e-.5)*.4+(d-.5)*.3); cS=mix(cS,mix(vec3(.34,.25,.12),vec3(.66,.54,.30),ht),h1*.92*smoothstep(45.,18.,fern)); cS=mix(cS,vec3(.36,.28,.15),smoothstep(.1,.7,K.b)*.45*smoothstep(12.,30.,fern)); }
        cS*=1.-.42*ma*(1.-K.a);
        // Nässe: Brandung läuft hoch, der Kies trocknet langsam
        vec4 br=vec4(0.,99.,0.,0.); float hk=g+(d-.5)*.05, ru=.4+.6*smoothstep(20.,80.,length(u-vec2(0.,-88.))); float nk=smoothstep(.10,-.05,hk); if(hk<.75&&hk>-1.2){ br=brandung(u,hk,ru); if(br.y>=0.) nk=max(nk,max(exp(-br.y*.11),.55*smoothstep(.32,.10,hk))); else nk=1.; }
        float film=br.y>=0.&&br.y<90.&&hk<.7?exp(-br.y*.75):br.y<0.?1.:0.; film*=1.-sn; cS*=mix(vec3(1.),vec3(.36,.37,.40),nk*(1.-sn)); gFilm=film*.9;
        if(br.y>=0.&&br.y<6.&&hk<.75){ vec3 t1=texture2D(tSc,u*.155).rgb, t2=texture2D(tSc,mat2(.8,.6,-.6,.8)*u*.37).rgb; float mu=dot(t1,vec3(.30,.44,.42))*.95+dot(t2,vec3(.30,.40,.36))*.66; float fr=exp(-br.y*1.1)*.75+smoothstep(.035,.0,abs(hk-br.w))*exp(-br.y*.35)*.8; float sa=smoothstep(1.02-fr*1.05,1.32-fr*.72,mu+d*.35)*smoothstep(.02,.2,fr); cS=mix(cS,vec3(.72,.76,.77),sa*.85); gFilm*=1.-sa; }
        float pf=max(pf0,smoothstep(.62,.70,nt(vec3(u*.09,.8)).b)*mitte*(.10+.75*uNass))*(1.-ks)*(1.-kf); cS=mix(cS,cS*.34,pf); cS*=1.-.38*uNass*(1.-pf)*(1.-sn);
        float ra=mix(mix(nS.z,.30,nk*.85),.04,max(pf,gFilm)); ra=mix(ra,.36,ma*.55*(1.-pf)); ra=mix(ra,.4,uNass*.6*(1.-pf)*(1.-gFilm)); gN=vec3((nS.xy*2.-1.)*(1.-pf)*(1.-gFilm*.75),clamp(ra,.04,1.)); gN.xy-=gK*1.7*(1.-pf0); diffuseColor.rgb=cS; }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gN.z,.04,1.);').replace('#include <normal_fragment_maps>', '{ vec3 wn=normalize(vN0); wn=normalize(wn+vec3(gN.x,0.,-gN.y)*1.25); normal=normalize((viewMatrix*vec4(wn,0.)).xyz); }'); }; m.userData.T = T; m.userData.schaum = schaum; return m;
}

// ── Lose Steine rund um die Kamera: am Strand dicht, im Dorf und am Weg vereinzelt ──
export class Kiesel {
  constructor(ziel, insel, low) {
    this.insel = insel; this.R = low ? 13 : 20; this.max = low ? 700 : 2000; this.o = [1e9, 1e9]; const mt = foto('granit', { ton: 0x8d8a86, m: 0.55, satt: 0.35, kraft: 0.8, farbe: true });
    this.M = [0, 1, 2].map(k => { const g = new THREE.IcosahedronGeometry(1, 1), P = g.attributes.position, L = new Float32Array(P.count * 3), f = new Map(), v = V(), pl = Array.from({ length: 5 }, () => [V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), 0.62 + rnd() * 0.25]); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); for (const [n, d] of pl) { const e = v.dot(n) - d; if (e > 0) v.addScaledVector(n, -e * 0.85); } P.setXYZ(i, v.x * (1 + 0.2 * k), v.y * 0.62, v.z * 0.82); L[i * 3 + 1] = 1; } const G = verschmelze(g); G.setAttribute('aL', new THREE.BufferAttribute(new Float32Array(G.attributes.position.count * 3).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); const x = new THREE.InstancedMesh(G, mt, this.max); x.count = 0; x.frustumCulled = false; x.receiveShadow = true; x.castShadow = !low; x.setColorAt(0, new THREE.Color(1, 1, 1)); ziel.add(x); return x; });
  }
  update(cam, weit) {
    for (const m of this.M) m.visible = weit < 230; if (weit > 230 || Math.hypot(cam.x - this.o[0], cam.z - this.o[1]) < 1.5) return; this.o = [cam.x, cam.z]; const { insel: I, R } = this, s = 0.46, n0 = Math.ceil(R / s), n = [0, 0, 0], M = new THREE.Matrix4(), q = new THREE.Quaternion(), E = new THREE.Euler(), c = new THREE.Color(), p = V(), S = V();
    for (let j = -n0; j <= n0; j++) for (let i = -n0; i <= n0; i++) { const gx = Math.floor(cam.x / s) + i, gz = Math.floor(cam.z / s) + j; let h = ((gx * 73856093) ^ (gz * 19349663)) >>> 0; const r = () => (h = (h * 1664525 + 1013904223) >>> 0) / 4294967296; r(); r(); const x = (gx + r()) * s, z = (gz + r()) * s, d = Math.hypot(x - cam.x, z - cam.z); if (d > R) continue; const y = I.hoehe(x, z), g = y + 1.05; if (g < -1.4 || y > 24) continue; const k = I.karte, tr = k.wert(x, z, 0), strand = (1 - smoothstep(g, 0.75, 1.15)) * (g < 0 ? 0.8 : 1), haufen = I.rau(x, z); let w = strand * (0.35 + 1.1 * haufen) + (1 - strand) * (tr > 0.12 ? 0.10 + 0.24 * haufen : 0.05 * haufen + (I.steil(x, z) ? 0.3 : 0)); if (k.wert(x, z, 3) > 0.3) w = 0; if (r() > w || I.imHaus(x, z)) continue; const e = r(), gr = (strand > 0.5 ? 0.018 + 0.10 * e * e * e + (r() < 0.04 ? 0.10 * r() : 0) : 0.012 + 0.05 * e * e * e) * smoothstep(R - d, 0, 3), v = (r() * 3) | 0; if (gr < 0.012 && d > 7 || n[v] >= this.max) continue; const l = (0.55 + 0.6 * r()) * (g < 0.22 ? 0.5 : 1), wa = r() - 0.5; c.setRGB(l * (1 + wa * 0.24), l, l * (1 - wa * 0.22)); this.M[v].setMatrixAt(n[v], M.compose(p.set(x, y + gr * 0.18, z), q.setFromEuler(E.set((r() - 0.5) * 0.7, r() * 6.28, (r() - 0.5) * 0.7)), S.set(gr * (0.8 + r() * 0.5), gr, gr))); this.M[v].setColorAt(n[v]++, c); }
    this.M.forEach((m, i) => { m.count = n[i]; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; });
  }
}
// gleiche Punkte zusammenlegen, damit das Licht weich über den Stein läuft
function verschmelze(g) { const P = g.attributes.position, K = new Map(), Q = [], I = []; for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map(a => Math.round(a * 1e3)).join(); if (!K.has(k)) { K.set(k, Q.length / 3); Q.push(P.getX(i), P.getY(i), P.getZ(i)); } I.push(K.get(k)); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); G.setIndex(I); G.computeVertexNormals(); return G; }
