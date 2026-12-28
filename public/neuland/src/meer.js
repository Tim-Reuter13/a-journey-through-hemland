// Das Meer: Wellen aus dem Rechenkern, dazu Kielwasser und Ringe als eigene kleine Wassersimulation um das Schiff.
// Zeichnen: Spiegelung von Himmel und Szene, Brechung bis zum Grund, Licht durch die Kämme, Schaum.
import * as THREE from 'three';
import { rausch, NOISE } from '../mensch/haut.js';
import { HIMMEL } from './himmel.js';
import { RUMPF } from './rumpf.js';
import { BRAND, brandU } from './brand.js';
import { spurU } from './spur.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, lerp } = THREE.MathUtils;
const N = 128, NN = N * N, LK = [233, 39.7, 7.9], G = 9.81;
let K = null, BYTES = null;
// Zweiter Rechenkern in einem eigenen Faden: das Hauptprogramm bekommt die fertigen Wellen des vorigen Bildes und wartet nie
const FADEN = `let K,F,Lk,see=1;onmessage=async e=>{const m=e.data;if(m.wasm){K=(await WebAssembly.instantiate(m.wasm,{})).instance.exports;K.anfang();F=(w,c,n)=>new Float32Array(K.memory.buffer,K.p(w,c),n);for(const [w,c,a] of m.felder)F(w,c,a.length).set(a);Lk=new Float32Array(K.memory.buffer,K.L(),3);Lk.set(m.Lk);K.rechne(m.t,m.see,1.12,Lk.byteOffset);postMessage({bereit:1});return;}K.rechne(m.dt,m.see,1.12,Lk.byteOffset);const B=K.memory.buffer,n=m.n,s=(w,c,l)=>B.slice(K.p(w,c),K.p(w,c)+l),r=[s(8,0,n*24),s(9,0,n*24),s(7,0,n*12),s(7,1,n*12),s(10,0,n*8)];postMessage({r},r);};`;
export async function ladeMeer() { for (const f of ['daten/meer.wasm', 'daten/meer1.wasm']) { try { const r = await WebAssembly.instantiate((BYTES = await (await fetch(f)).arrayBuffer()), {}); K = r.instance.exports; K.simd = f === 'daten/meer.wasm'; break; } catch (e) { /* nächste Fassung */ } } if (!K) throw new Error('kein WebAssembly'); }

export class Meer {
  constructor({ renderer, scene, himmel, low, boden }) {
    Object.assign(this, { r: renderer, himmel, low, boden }); this.see = 1; this.t = 0; this.wind = V(8, 0, 3); this.vor = 0; const F = (w, c, n = NN) => new Float32Array(K.memory.buffer, K.p(w, c), n);
    K.anfang(); { const c = F(11, 0, N), s = F(12, 0, N); for (let i = 0; i < N; i++) { c[i] = Math.cos(2 * Math.PI * i / N); s[i] = Math.sin(2 * Math.PI * i / N); } } this.Lk = new Float32Array(K.memory.buffer, K.L(), 3); this.Lk.set(LK); this.platz = new Float32Array(K.memory.buffer, K.platz(), 1024); this.spektrum(9.5, Math.atan2(0.36, 1));
    const tex = w => { const t = new THREE.DataArrayTexture(new Uint16Array(K.memory.buffer, K.p(w, 0), NN * 4 * 3), N, N, 3); t.type = THREE.HalfFloatType; t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = w === 9 ? 4 : 1; t.needsUpdate = true; return t; };
    this.tD = tex(8); this.tS = tex(9);
    // Ringe und Kielwasser: 192² Zellen um das Schiff
    const rn = this.rn = low ? 192 : 256; this.rg = low ? 0.3 : 0.25; const rt = () => new THREE.WebGLRenderTarget(rn, rn, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); this.R = [rt(), rt()]; this.rm = new THREE.Vector2(); this.rA = 0;
    this.mR = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', uniforms: { t: { value: null }, uV: { value: new THREE.Vector2() }, uM: { value: new THREE.Vector2() }, uG: { value: this.rg * rn }, uPx: { value: 1 / rn }, uB: { value: V() }, uBr: { value: new THREE.Vector4(1, 0, 0, 0) }, uP: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uDt: { value: 1 } },
      fragmentShader: `varying vec2 v; uniform sampler2D t; uniform vec2 uV,uM; uniform float uG,uPx,uDt; uniform vec3 uB; uniform vec4 uBr; uniform vec4 uP[6]; ${RUMPF}
        void main(){ vec2 q=v+uV; vec4 c=texture2D(t,q); if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) c=vec4(0.); vec4 l=texture2D(t,q-vec2(uPx,0.)),r=texture2D(t,q+vec2(uPx,0.)),o=texture2D(t,q-vec2(0.,uPx)),u=texture2D(t,q+vec2(0.,uPx));
          float m=(l.r+r.r+o.r+u.r)*.25, vel=c.g+(m-c.r)*1.15; vel*=.988; float h=(c.r+vel)*.9965; float fo=mix(c.b,(l.b+r.b+o.b+u.b)*.25,.16)*.9935-.0004;
          vec2 w=(v-.5)*uG+uM; vec2 d=w-uB.xz; vec2 s=vec2(d.x*uBr.x-d.y*uBr.y,d.x*uBr.y+d.y*uBr.x); float sp=uBr.z, dr=uBr.w; float hb=halb(s.y,.95); float e=abs(s.x)-hb; float in1=smoothstep(.35,-.25,e)*step(-LH-.4,s.y)*step(s.y,LH+.5); float bug=smoothstep(.5,LH,s.y), heck=smoothstep(-LH+1.6,-LH,s.y);
          vel-=in1*(.010+.035*bug*abs(sp)*.35)*abs(sp)*.35; h=mix(h,min(h,-.02-.05*abs(sp)*.2),in1*.25);
          float rand=smoothstep(.55,.05,abs(e))*step(-LH-.3,s.y)*step(s.y,LH+.4); vel+=rand*bug*abs(sp)*.010; fo+=rand*(bug*.16+.02)*clamp(abs(sp)*.33-.12,0.,1.); fo+=in1*heck*clamp(abs(sp)*.26-.05,0.,1.)*.22+rand*heck*abs(dr)*.10;
          for(int i=0;i<6;i++){ vec4 P=uP[i]; if(P.w==0.) continue; float a=length(w-P.xy); vel+=exp(-a*a/(P.z*P.z))*P.w; fo+=exp(-a*a/(P.z*P.z*.8))*min(1.,abs(P.w)*7.); }
          float ra=smoothstep(0.,.06,min(min(v.x,v.y),min(1.-v.x,1.-v.y))); gl_FragColor=vec4(clamp(h,-1.5,1.5)*ra,clamp(vel,-1.,1.)*ra,clamp(fo,0.,1.)*ra,1.); }` }); this.stoesse = [];
    // Netz: Ringe um die Kamera, nach außen gröber, in Sektoren (nur was im Bild ist, wird gezeichnet)
    const SEK = 12, SE = low ? 15 : 22, RI = low ? 132 : 190; this.SEK = SEK; this.g = new THREE.Group(); const u = this.u = { ...himmel.u, ...brandU, ...spurU, uLee: { value: new THREE.Vector4(0, 1, 0, 0) }, uN3: { value: rausch() }, tD: { value: this.tD }, tS: { value: this.tS }, tR: { value: this.R[0].texture }, uRM: { value: new THREE.Vector4() }, uLk: { value: new THREE.Vector3(...LK) }, uCh: { value: 1 }, uSee: { value: 1 }, tH: { value: boden.tex }, uHB: { value: boden.box }, tA: { value: null }, tZ: { value: null }, uPx: { value: new THREE.Vector2() }, uNF: { value: new THREE.Vector2() }, uVP: { value: new THREE.Matrix4() }, uIP: { value: new THREE.Matrix4() }, uT: { value: 0 }, uLi: { value: V() }, uLd: { value: himmel.L }, uAm: { value: V() }, uHo: { value: V() }, uBoot: { value: new THREE.Matrix4() }, tF: { value: null }, uSegm: { value: (2 * Math.PI) / (SEK * SE) }, uLa: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uLc: { value: Array.from({ length: 4 }, () => V()) }, uReg: { value: 0 } };
    this.mat = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, transparent: false, toneMapped: false, defines: low ? { NIEDRIG: 1 } : {}, vertexShader: VS, fragmentShader: FS });
    const q = 1.0 + 2 * Math.PI / (SEK * SE) * (low ? 1.12 : 1.0), rr = [0]; let r = 0.35; for (let i = 0; i < RI; i++) { rr.push(r); r = Math.max(r * q, r + 0.14); } const f = Math.pow(9000 / rr[RI], 1 / (RI * RI)); for (let i = 1; i <= RI; i++) rr[i] *= Math.pow(f, i * i);
    for (let s = 0; s < SEK; s++) { const P = new Float32Array((RI + 1) * (SE + 1) * 3), I = []; let o = 0; for (let i = 0; i <= RI; i++) for (let j = 0; j <= SE; j++) { const a = (s + j / SE) / SEK * Math.PI * 2; P[o++] = Math.cos(a) * rr[i]; P[o++] = i < RI ? rr[i + 1] - rr[i] : rr[i] - rr[i - 1]; P[o++] = Math.sin(a) * rr[i]; } for (let i = 0; i < RI; i++) for (let j = 0; j < SE; j++) { const a = i * (SE + 1) + j, b = a + SE + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(I); const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; m.userData.a = (s + 0.5) / SEK * Math.PI * 2; this.g.add(m); }
    this.szene = new THREE.Scene(); this.szene.add(this.g); this.szene.matrixWorldAutoUpdate = true; this.rechne(1 / 60);
  }
  // Seegang: Windsee (JONSWAP) plus lange Dünung aus anderer Richtung
  spektrum(U, dir) {
    let s = 9241; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, gs = () => Math.sqrt(-2 * Math.log(1 - rnd() * 0.99999)) * Math.cos(6.28318 * rnd()); const kc = [2 * Math.PI / LK[1] * 5.5, 2 * Math.PI / LK[2] * 5.5, 1e9];
    const wp = 22 * Math.pow(G * G / (U * 120000), 1 / 3), al = 0.076 * Math.pow(U * U / (120000 * G), 0.22), E = (kx, kz) => { const k = Math.hypot(kx, kz); if (k < 1e-6) return 0; const w = Math.sqrt(G * k), dw = G / (2 * w), th = Math.atan2(kz, kx), S = (wp, al, ga, d, sp) => { const si = w <= wp ? 0.07 : 0.09, J = al * G * G / w ** 5 * Math.exp(-1.25 * (wp / w) ** 4) * ga ** Math.exp(-((w - wp) ** 2) / (2 * si * si * wp * wp)); let a = Math.abs(((th - d + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI); const e = sp * (w > wp ? Math.pow(w / wp, -1.1) : 1) + 1.2, D = Math.pow(Math.max(0, Math.cos(a / 2)), 2 * e), n = Math.sqrt((e + 0.6)) / 3.6; return J * D * n; }; return (S(wp, al, 3.3, dir, 7) + S(0.62, 0.0011, 5, dir + 0.95, 30)) * dw / k * Math.exp(-k * k * 0.00006); };
    const z = (w, c) => new Float32Array(K.memory.buffer, K.p(w, c), NN);
    for (let c = 0; c < 3; c++) { const dk = 2 * Math.PI / LK[c], a = [0, 1, 2, 3, 4, 5, 6].map(w => z(w, c)), hr = new Float32Array(NN), hi = new Float32Array(NN), lo = c ? kc[c - 1] : 0, hz = kc[c]; const idx = (n, m) => ((n + N) % N) * N + ((m + N) % N); // Zeile = kx, Spalte = kz: der Kern dreht das beim Rechnen einmal um
      for (let n = -N / 2; n < N / 2; n++) for (let m = -N / 2; m < N / 2; m++) { const kx = n * dk, kz = m * dk, k = Math.hypot(kx, kz), g1 = gs(), g2 = gs(); if (k < 1e-6 || k < lo || k >= hz || n === -N / 2 || m === -N / 2) continue; const A = Math.sqrt(E(kx, kz) * dk * dk / 2); hr[idx(n, m)] = g1 * A; hi[idx(n, m)] = g2 * A; }
      for (let n = -N / 2; n < N / 2; n++) for (let m = -N / 2; m < N / 2; m++) { const i = idx(n, m), j = idx(-n, -m), kx = n * dk, kz = m * dk, k = Math.hypot(kx, kz) || 1; a[0][i] = hr[i]; a[1][i] = hi[i]; a[2][i] = hr[j]; a[3][i] = -hi[j]; a[4][i] = -Math.sqrt(G * k); a[5][i] = kx / k; a[6][i] = kz / k; } }
  }
  // Seegang nimmt im flachen Wasser und im Schutz der Insel ab
  daempf(x, z) { const h = this.boden.hoehe(x, z), t = -1.05 - h, r = this.boden.schutz?.(x, z) ?? 1; return clamp(0.10 + t / 9, 0.10, 1) * r; }
  hoehe(x, z) { return K.hoehe(x, z, this.daempf(x, z)); }
  hoehen(L) { const p = this.platz, n = L.length; for (let i = 0; i < n; i++) { p[i * 3] = L[i].x; p[i * 3 + 1] = L[i].z; p[i * 3 + 2] = this.daempf(L[i].x, L[i].z); } K.hoehen(p.byteOffset, p.byteOffset + n * 12, n); return p.subarray(n * 3, n * 4); }
  schaumBei(x, z) { return K.schaum(x, z); }
  faden() { // ab jetzt rechnet der zweite Faden; fällt er aus, geht es hier weiter
    try { const w = new Worker(URL.createObjectURL(new Blob([FADEN], { type: 'text/javascript' }))), A = []; for (let k = 0; k < 7; k++) for (let c = 0; c < 3; c++) A.push([k, c, new Float32Array(K.memory.buffer, K.p(k, c), NN).slice()]); for (const k of [11, 12]) A.push([k, 0, new Float32Array(K.memory.buffer, K.p(k, 0), N).slice()]); w.onmessage = e => { if (e.data.bereit) { this.W = w; this.wT = 0; this.wDt = this.t - t0; return; } this.wR = e.data.r; this.wT = 0; }; w.onerror = () => { this.W = null; this.wR = null; }; const t0 = this.t; w.postMessage({ wasm: BYTES, felder: A, Lk: LK, t: t0, see: this.see }); } catch { /* ohne Faden */ }
  }
  rechne(dt) {
    if (this.W) { this.t += dt; this.wDt += dt; if (this.wR) { const B = K.memory.buffer; [[8, 0], [9, 0], [7, 0], [7, 1], [10, 0]].forEach(([w, c], i) => new Uint8Array(B, K.p(w, c), this.wR[i].byteLength).set(new Uint8Array(this.wR[i]))); this.wR = null; this.tD.needsUpdate = this.tS.needsUpdate = true; } if (!this.wT) { this.wT = 1; this.W.postMessage({ dt: this.wDt, see: this.see, n: NN }); this.wDt = 0; } else if (++this.wT > 90) { this.W.terminate(); this.W = null; } return; }
    this.t += dt; K.rechne(dt, this.see, 1.12, this.Lk.byteOffset); this.tD.needsUpdate = this.tS.needsUpdate = true; }
  stoss(x, z, r, k) { if (this.stoesse.length < 24) this.stoesse.push([x, z, r, k]); }
  ringe(dt, boot) {
    this.rA += dt; const st = 1 / 45; let n = 0; while (this.rA >= st && n++ < 2) { this.rA -= st; const U = this.mR.uniforms, cell = this.rg, nx = Math.round(boot.x / cell) * cell, nz = Math.round(boot.z / cell) * cell; U.uV.value.set((nx - this.rm.x) / (cell * this.rn), (nz - this.rm.y) / (cell * this.rn)); this.rm.set(nx, nz); U.uM.value.copy(this.rm); U.uB.value.set(boot.x, 0, boot.z); U.uBr.value.set(Math.cos(boot.yaw), Math.sin(boot.yaw), boot.v, boot.dreh); for (let i = 0; i < 6; i++) { const s = this.stoesse.shift(); if (s) U.uP.value[i].set(...s); else U.uP.value[i].w = 0; } U.t.value = this.R[0].texture; this.himmel.pass(this.mR, this.R[1]); this.R.reverse(); } if (this.rA > 0.1) this.rA = 0;
    this.u.tR.value = this.R[0].texture; this.u.uRM.value.set(this.rm.x, this.rm.y, 1 / (this.rg * this.rn), this.rg);
  }
  // nach der undurchsichtigen Szene: Farbe und Tiefe liegen bereit
  male(cam, A, Z, w, h) { const u = this.u; u.tA.value = A; u.tZ.value = Z; u.uPx.value.set(1 / w, 1 / h); u.uNF.value.set(cam.near, cam.far); u.uVP.value.copy(cam.projectionMatrix).multiply(cam.matrixWorldInverse); u.uIP.value.copy(u.uVP.value).invert(); u.uT.value = this.t; u.uSee.value = this.see; brandU.uBt.value = this.t; brandU.uBs.value = this.see; this.g.position.set(cam.position.x, 0, cam.position.z); const d = cam.getWorldDirection(V()), a = Math.atan2(d.z, d.x), fv = Math.atan(Math.tan(cam.fov * Math.PI / 360) * Math.max(1, cam.aspect)) + Math.PI / this.SEK + 0.12 + Math.abs(d.y) * 0.9, steil = Math.abs(d.y) > 0.75; for (const m of this.g.children) { const e = Math.abs(((m.userData.a - a + 9.42478) % 6.28319 + 6.28319) % 6.28319 - 3.14159); m.visible = steil || e < fv; } }
}

const GEM = `uniform highp sampler2DArray tD,tS; uniform sampler2D tR,tH,tSp; uniform vec4 uRM,uHB,uSpM; uniform vec3 uLk; uniform float uCh,uSee,uT;
  float grund(vec2 p){ vec2 q=(p-uHB.xy)*uHB.zw; vec2 k=clamp(q,0.,1.); float h=texture2D(tH,k).r; return mix(h,-60.,clamp(length(q-k)*2.5,0.,1.)); }
  float schutz(vec2 p){ vec2 q=(p-uHB.xy)*uHB.zw; vec2 k=clamp(q,0.,1.); return mix(texture2D(tH,k).g,1.,clamp(length(q-k)*2.5,0.,1.)); }
  float daempf(vec2 p){ return clamp(.10+(-1.05-grund(p))/9.,.10,1.)*schutz(p); }
  ${BRAND}
  float ruhe(vec2 p){ return .4+.6*smoothstep(20.,80.,length(p-vec2(0.,-88.))); }
  // Hub des Wassers am Strand: anrollender Kamm, dann läuft die Zunge hoch und wieder ab. x Hub, y Kamm 0..1
  vec2 hub(vec2 p,float g){ if(g<-2.6||g>1.2) return vec2(0.); float ru=ruhe(p); vec4 b=brandung(p,9.,ru); float s=b.z, an=smoothstep(.50,.985,s), gc=mix(-1.75,-.02,an*an*.5+an*.5), a2=brA(p,floor(brPh(p))+1.,ru); float k=an*smoothstep(1.,.97,s)+smoothstep(.16,.0,s); if(s<.2) gc=mix(-.02,.12,s/.16); float dg=g-gc; float w=exp(-dg*dg/(dg>0.?.010:.060)); float A=s>.4?a2:b.w; return vec2(b.x*smoothstep(-1.5,.02,g)+w*k*A*1.05*smoothstep(.05,-.10,g),w*k); }`;
const VS = `${GEM} varying vec3 vW,vF; varying vec2 vU; varying vec2 vB; uniform float uSegm;
  void main(){ vec3 p=(modelMatrix*vec4(position.x,0.,position.z,1.)).xyz; float r=length(position.xz), ce=max(position.y,r*uSegm); vec2 u=p.xz; float k=daempf(u); vec3 d=vec3(0.);
    for(int i=0;i<3;i++){ float L=i==0?uLk.x:i==1?uLk.y:uLk.z; float lo=log2(max(1.,ce*128./L*1.1)); float f=1.-smoothstep(4.6,6.4,lo); if(i==2) f*=1.-smoothstep(14.,30.,r); if(f>0.) d+=textureLod(tD,vec3(u/L,float(i)),lo).xyz*f; }
    d*=k; d.y*=1.-.65*smoothstep(250.,1600.,r); p+=d; vec2 q=(u-uRM.xy)*uRM.z+.5; if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.) p.y+=texture2D(tR,q).r*(1.-smoothstep(12.,34.,r)*.6); q=(u-uSpM.xy)*uSpM.z+.5; if(r<70.&&q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.) p.y+=texture2D(tSp,q).a*smoothstep(70.,30.,r);
    p.y-=1.05; float kr=r*r/(2.*6360000.)*1.; p.y-=kr; { vec2 hb=hub(p.xz,grund(p.xz)+1.05); p.y+=hb.x; } vW=p; vU=u; vB=vec2(k,d.y); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const FS = `${GEM} ${NOISE} ${HIMMEL} ${RUMPF} varying vec3 vW,vF; varying vec2 vU,vB; uniform sampler2D tA,tF; uniform highp sampler2D tZ; uniform vec2 uPx,uNF; uniform mat4 uVP,uIP,uBoot; uniform vec3 uLi,uLd,uAm,uHo; uniform vec4 uLa[4],uLee; uniform vec3 uLc[4]; uniform float uReg;
  // Regenringe: je Zelle ein Tropfen, dessen Ring sich ausbreitet und vergeht
  vec2 ringe(vec2 p,float t){ vec2 g=vec2(0.); vec2 c0=floor(p); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=c0+vec2(x,y); vec3 h=fract(sin(vec3(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3)),dot(c,vec2(419.2,371.9))))*43758.5453); float tt=t*1.25+h.z*7., n=floor(tt); tt-=n; vec2 o=fract(h.xy+n*vec2(.754877,.569840)); vec2 d=p-c-o; float l=length(d), r=tt*.95, w=(l-r)*22.; g+=d/max(l,.02)*exp(-w*w*.12)*sin(w)*(1.-tt)*(1.-tt); } return g; }
  float lin(float z){ return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)); }
  vec3 ort(vec2 u,float z){ vec4 q=uIP*vec4(u*2.-1.,z*2.-1.,1.); return q.xyz/q.w; }
  void main(){ vec2 s=gl_FragCoord.xy*uPx; vec3 b=(uBoot*vec4(vW,1.)).xyz; if(imRumpf(b,-.03)) discard; float zs=texture2D(tZ,s).r; float zw=gl_FragCoord.z; if(zs<zw) discard;
    vec3 E=cameraPosition-vW; float D=length(E); vec3 v=E/D; float unter=v.y<0.&&!gl_FrontFacing?1.:0.;
    // Neigung: drei Felder, in der Ferne ausgeblendet und als Rauheit weitergegeben
    vec2 sl=vec2(0.); float J=0., fo=0., var=0.; float px=D*uPx.y*1.3/max(.06,abs(v.y)); vec2 u=vU; float k=vB.x, kf=mix(.45,1.,k); vec4 kw=vec4(0.); vec2 kq=(vU-uSpM.xy)*uSpM.z+.5; bool inK=kq.x>.004&&kq.x<.996&&kq.y>.004&&kq.y<.996; if(inK){ kw=texture2D(tSp,kq); kw.rgb*=smoothstep(0.,.05,min(min(kq.x,kq.y),min(1.-kq.x,1.-kq.y))); }
    float lee=0.; if(uLee.z>.01&&D<60.){ float q=dot(b.xz,uLee.xy), q2=abs(dot(b.xz,vec2(uLee.y,-uLee.x))); lee=uLee.z*smoothstep(uLee.w+.8,uLee.w*.55,q2)*smoothstep(.5,3.,q)*smoothstep(26.,7.,q); } float still=(1.-.62*min(1.,kw.g))*(1.-.60*lee);
    for(int i=0;i<3;i++){ float L=i==0?uLk.x:i==1?uLk.y:uLk.z, kk=i==0?k:i==1?mix(k,1.,.35)*kf*mix(1.,still,.75):kf*still; vec4 q=texture(tS,vec3(u/L,float(i))); float lo=clamp(log2(max(1.,px*128./L))/6.,0.,1.); sl+=q.rg*kk; J+=(q.b-1.)*kk; fo+=q.a*(i==0?1.:i==1?.75:.35)*kk*kk; var+=lo*(i==0?.0016:i==1?.0060:.0105)*kk*kk*uSee*uSee; }
    // Wiederholung brechen: gedrehte, größere Lage in der Ferne
    { float w=smoothstep(60.,260.,D); if(w>0.){ vec2 u2=mat2(.8,.6,-.6,.8)*vU*.37; vec4 q=texture(tS,vec3(u2/uLk.y,1.)); sl=mix(sl,sl*.75+q.rg*.55*k,w); } }
    vec2 rq=(vU-uRM.xy)*uRM.z+.5; float rf=0.; if(rq.x>.01&&rq.x<.99&&rq.y>.01&&rq.y<.99){ float e=uRM.z*uRM.w; float a=texture2D(tR,rq-vec2(e,0.)).r-texture2D(tR,rq+vec2(e,0.)).r, c=texture2D(tR,rq-vec2(0.,e)).r-texture2D(tR,rq+vec2(0.,e)).r; sl-=vec2(a,c)/(2.*uRM.w)*(1.-smoothstep(20.,60.,D)); rf=texture2D(tR,rq).b; } if(inK&&D<140.){ float e=uSpM.z*uSpM.w; vec2 ha=vec2(texture2D(tSp,kq-vec2(e,0.)).a-texture2D(tSp,kq+vec2(e,0.)).a,texture2D(tSp,kq-vec2(0.,e)).a-texture2D(tSp,kq+vec2(0.,e)).a); sl-=ha/(2.*uSpM.w)*smoothstep(140.,60.,D); }
    if(uReg>.01){ sl+=(vec2(n3(vec3(vU*9.,uT*11.)),n3(vec3(vU*9.+31.,uT*11.)))-.5)*uReg*.20*(1.-smoothstep(5.,40.,D))*smoothstep(3.,10.,D); if(D<22.){ float w=smoothstep(22.,9.,D)*min(1.,uReg*1.6); sl+=ringe(vU*2.1,uT)*.95*w; sl+=ringe(vU*3.3+17.3,uT*1.13)*.70*w*smoothstep(.25,.7,uReg); } }
    float dk=smoothstep(28.,2.,D); vec2 rp=vU*1.; if(dk>0.){ vec2 a=vec2(uT*.11,uT*.07); sl+=(nt(vec3(rp*.21+a,.3)).rg-nt(vec3(rp*.21-a.yx,.6)).rg)*.0+vec2(nt(vec3(rp*.55+a*1.7,uT*.05)).b-.5,nt(vec3(rp*.55-a.yx*1.9,uT*.05+.5)).b-.5)*.16*dk*kf*still; }
    vec3 n=normalize(vec3(-sl.x,1.,-sl.y)); if(dot(n,v)<.03&&unter<.5) n=normalize(n+v*(.03-dot(n,v)));
    if(cameraPosition.y<vW.y&&unter>.5){ // Blick von unten: Himmel im Snell-Fenster, daneben spiegelt sich das Dunkle
      vec3 I=-v, ab=-normalize(vec3(-sl.x*1.15,1.,-sl.y*1.15)); vec3 T=refract(I,ab,1.333); vec3 tie=vec3(.016,.105,.125)*(uLi*max(uLd.y,.05)*.45+uAm*1.1); float ci=max(0.,-dot(I,ab)); vec3 c=tie*(.55+.9*pow(1.-ci,2.)); if(dot(T,T)>.01){ float f=.02+.98*pow(1.-max(0.,dot(T,-ab)),5.); vec3 hi=himmelF(normalize(vec3(T.x,max(T.y,.02),T.z)),1.5); hi+=uLi*pow(max(0.,dot(T,uLd)),260.)*9.; c=mix(hi,c,clamp(f,0.,1.)); } c+=vec3(.5,.62,.62)*(uAm+uLi*.12)*smoothstep(.45,1.2,fo*uSee*k+rf)*.5; gl_FragColor=vec4(min(c,vec3(40.)),1.); return; }
    float h=vB.y; float ro=sqrt(clamp(.0009+var,0.,.05)); float nv=max(dot(n,v),0.02);
    float fr=.02+.98*pow(1.-nv,5.); fr*=1./(1.+ro*9.*pow(1.-nv,2.)*2.);
    // Brechung
    float zl=lin(zs), wl=lin(zw); float ti=max(0.,zl-wl); vec2 of=n.xz*clamp(ti,0.,2.2)*.055*min(1.5,6./(1.+wl*.45)); of.y*=-1.; vec2 sr=clamp(s+vec2(dot(n.xz,vec2(viewMatrix[0][0],viewMatrix[2][0])),-dot(n.xz,vec2(viewMatrix[0][2],viewMatrix[2][2])))*clamp(ti,0.,2.5)*.10/(1.+wl*.22),.001,.999); float z2=texture2D(tZ,sr).r; if(z2<zw){ sr=s; z2=zs; } vec3 go=ort(sr,z2); float weg=z2>=.99999?90.:distance(go,vW), tief=z2>=.99999?60.:max(0.,vW.y-go.y);
    vec3 ab=vec3(.46,.20,.19); vec3 tr=exp(-ab*(weg+tief*.55)); vec3 un=texture2D(tA,sr).rgb;
    // Lichtnetz auf dem Grund
    if(tief<7.&&uLd.y>.05){ vec2 cp=go.xz+uLd.xz/uLd.y*0.; float a1=nt(vec3(cp*.085+uT*.013,uT*.021)).g, a2=nt(vec3(cp*.11-uT*.011,uT*.017+.5)).g; float ca=pow(clamp(1.-min(a1,a2)*2.1,0.,1.),3.); un*=1.+ca*2.2*exp(-tief*.4)*smoothstep(.0,.35,tief)*min(1.,uLi.g*1.2); }
    vec3 L=uLd; float ls=max(L.y,0.); vec3 tiefF=vec3(.0040,.0098,.0128)*(uAm*2.2+uLi*ls*1.1)+vec3(.001,.004,.006)*uNacht*.12; { float lu=max(kw.b,rf*.8); tiefF+=vec3(.018,.085,.082)*(uAm*1.3+uLi*(.10+.40*ls))*lu; if(uNacht>.05){ float f=nt(vec3(vU*.31+uT*.02,uT*.05)).b, f2=nt(vec3(vU*1.3,uT*.11)).b; tiefF+=vec3(.010,.115,.150)*uNacht*.24*(lu*.8+min(1.,rf*1.4)*.5)*(.06+.9*smoothstep(.42,.80,f)+3.4*smoothstep(.66,.82,f2)); } }
    // Licht durch die Wellenkämme
    float ko=pow(max(0.,dot(v,-normalize(vec3(L.x,L.y*.25-.05,L.z)))),3.); float kamm=clamp(h*.55+.35,0.,1.6)*uSee; float st=clamp((1.-n.y)*3.,0.,1.); vec3 sss=vec3(.012,.080,.072)*uLi*(ko*2.1*kamm*(.30+st)+.050*max(0.,dot(n,L))*(.2+.8*kamm)); sss+=vec3(.005,.022,.025)*uAm*(.35+1.1*kamm);
    vec3 wa=un*tr+(tiefF+sss)*(1.-exp(-(weg+.1)*vec3(.30,.26,.24)));
    // Spiegelung: Himmel, davor die Szene aus dem Bild
    vec3 R=reflect(-v,n); R.y=abs(R.y)*.985+.008; R=normalize(R); vec3 sp=himmelF(R,clamp(log2(1.+ro*60.)*1.25+1.5,0.,6.));
    { float w=1.-smoothstep(70.,240.,D); if(w>0.&&fr>.03){ vec3 rd=normalize(vec3(R.x,max(.015,R.y),R.z)); float t=.35+D*.012, ja=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); t*=.6+.8*ja;
      #ifdef NIEDRIG
      const int SM=11; float gr=1.62;
      #else
      const int SM=20; float gr=1.34;
      #endif
      float vt=0.; for(int i=0;i<SM;i++){ vec3 p=vW+rd*t; vec4 q=uVP*vec4(p,1.); if(q.w<=0.) break; vec3 c=q.xyz/q.w*.5+.5; if(c.x<0.||c.x>1.||c.y<0.||c.y>1.) break; float zz=texture2D(tZ,c.xy).r; float a=lin(zz), e=lin(c.z); if(zz<.99999&&a<e&&e-a<max(1.6,(t-vt)*1.4)){ float lo=vt, hi=t; for(int j=0;j<4;j++){ float m=(lo+hi)*.5; vec4 q2=uVP*vec4(vW+rd*m,1.); vec2 c2=q2.xy/q2.w*.5+.5; if(lin(texture2D(tZ,c2).r)<lin(q2.z/q2.w*.5+.5)){ hi=m; c.xy=c2; } else lo=m; } vec3 gp=ort(c.xy,texture2D(tZ,c.xy).r); if(gp.y>vW.y-.2){ vec2 ra=smoothstep(vec2(0.),vec2(.08),c.xy)*smoothstep(vec2(1.),vec2(.92),c.xy); sp=mix(sp,min(texture2D(tA,c.xy).rgb,vec3(12.)),ra.x*ra.y*w); } break; } vt=t; t*=gr; } } }
    // Sonnenglanz
    vec3 H=normalize(L+v); float nh=max(dot(n,H),0.), a2=max(.00028,ro*ro*1.1), de=nh*nh*(a2-1.)+1., Dg=a2/(3.14159*de*de), nl=max(dot(n,L),0.), Vg=.25/max(.05,mix(nl*nv,1.,.12)); float fh=.02+.98*pow(1.-max(dot(H,v),0.),5.); vec3 gl=uLi*min(Dg*Vg*fh*nl,60.)*6.5;
    vec3 c=mix(wa,sp,fr)+gl; for(int i=0;i<4;i++){ if(uLa[i].w<=0.) continue; vec3 l=uLa[i].xyz-vW; float d2=dot(l,l); l/=sqrt(d2); vec3 h2=normalize(l+v); float x=max(dot(n,h2),0.); c+=uLc[i]*(pow(x,420.)*5.+.02*max(0.,dot(n,l)))/(1.+d2)*smoothstep(uLa[i].w,0.,sqrt(d2)); }
    // Schaum: Kämme, Kielwasser, Brandung
    float seicht=max(0.,vW.y-grund(vW.xz)); float bra=0.; { float g=grund(vW.xz)+1.05; if(g>-2.6&&g<1.2){ vec2 hb=hub(vW.xz,g); vec4 b=brandung(vW.xz,9.,ruhe(vW.xz)); float s=b.z, auf=smoothstep(.0,.05,s)*smoothstep(.62,.22,s); bra=hb.y*.95*smoothstep(-1.5,-.9,g)+auf*smoothstep(-.75,-.05,g)*.62+smoothstep(.16,.0,seicht)*(.35+.6*auf)+smoothstep(-1.4,-.3,g)*.30*smoothstep(.95,.3,s); } } float kant=smoothstep(.55,.0,ti*nv)*step(zs,.99999)*(.50+.45*smoothstep(-.25,.45,h)*uSee);
    float fa=max(fo*1.05*smoothstep(.05,.7,uSee*k)*(1.-.5*kw.g),max(max(rf,kw.r),max(bra,kant))); fa*=1.; if(fa>.012){ vec2 f=vU+(nt(vec3(vU*.021,uT*.006)).rg-.5)*1.6+(nt(vec3(vU*.11,.7)).rg-.5)*.5; float gr=nt(vec3(f*.045,.4)).b; vec3 t1=texture2D(tF,f*.155+sl*.05).rgb, t2=texture2D(tF,mat2(.8,.6,-.6,.8)*f*.37+uT*.004).rgb; float mu=dot(t1,vec3(.30,.44,.42))*.95+dot(t2,vec3(.30,.40,.36))*.66; mu=mix(mu,.55,smoothstep(40.,160.,D)); float a=smoothstep(1.02-fa*1.05,1.32-fa*.72,mu+gr*.35); a*=smoothstep(.0,.2,fa); float fein=smoothstep(.0,.8,a); vec3 fc=vec3(.80,.86,.88)*(uLi*(.10+.42*max(0.,dot(n,L))+.10*ls)+uAm*1.15+.35*uHo)*(.55+.45*mu); for(int i=0;i<4;i++){ vec3 l=uLa[i].xyz-vW; fc+=uLc[i]*.25/(1.+dot(l,l))*step(.01,uLa[i].w); } c=mix(c,fc,a*.88); c+=vec3(.03,.075,.075)*(uAm+uLi*.3)*smoothstep(.0,.6,fa)*(1.-a)*.35; }
    // Dunst
    { vec3 d=-v; float f=1.-exp(-D*mix(.0004,.0018,uReg)-pow(D*mix(.00125,.0046,uReg),2.)); vec3 hz=himmelF(normalize(vec3(d.x,.012+.02*(1.-f),d.z)),4.); c=mix(c,hz,clamp(f,0.,1.)); }
    float al=smoothstep(0.,.045,ti*max(nv,.2)); if(zs>=.99999) al=1.; c=mix(texture2D(tA,s).rgb,c,al); if(unter>.5) c=mix(vec3(.01,.06,.07)*(uAm*3.+uLi),c,.25); gl_FragColor=vec4(min(c,vec3(60.)),1.); }`;
