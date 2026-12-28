// Nässe am Schiff. Deck: flaches Wasser auf 32 × 82 Feldern, das mit Rollen und Stampfen schwappt, durch die Speigatten abläuft und als
// feuchter Film zurückbleibt, der fleckig trocknet. Rumpf: je Bordseite 24 Stellen mit Wasserlinie, nasser Kante und Rinnsalen.
import * as THREE from 'three';
import { halb, DECK, REL } from './rumpf.js';
const { clamp } = THREE.MathUtils, GX = 32, GZ = 82, D = 0.2, XA = -3.2, ZA = -8.4, HZ = -4.95, HD = 0.36, RZ = 24, ZR = i => -7.9 + i * 15.6 / (RZ - 1);
export const SPEI = [-6.6, -3.9, -1.7, 2.3, 4.4, 6.0]; // Speigatten: Löcher am Fuß des Schanzkleids
const tex = (d, w, h) => { const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.UnsignedByteType); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t; };
const dD = new Uint8Array(GX * GZ * 4), dH = new Uint8Array(RZ * 2 * 4);
export const NU = { tDeck: { value: tex(dD, GX, GZ) }, tHaut: { value: tex(dH, RZ, 2) }, uNT: { value: 0 }, uN3: { value: null } };
// GLSL für foto(): liefert Nässe nF (0..1) und Pfütze nP (0..1) am Ort p mit Normale n (beide im Schiffsraum)
export const NASS_KOPF = `uniform sampler2D tDeck,tHaut; uniform float uNT; uniform highp sampler3D uN3; float nF,nP; vec2 nW;
  float nR(vec3 p){ return texture(uN3,p).b; }
  void naesse(vec3 p,vec3 n){ nF=0.; nP=0.; nW=vec2(0.);
    if(p.y>2.25&&p.y<3.9){ vec4 q=texture2D(tDeck,vec2((p.x+3.2)/6.4,(p.z+8.4)/16.4)); float ob=smoothstep(.25,.8,n.y), hoch=p.y>2.82&&p.z>-4.9?.55:1.; float f=q.r*mix(.55,1.,ob)*hoch; if(f>.004){ float a=nR(vec3(p.xz*1.15,.3+p.y*.4)), b=nR(vec3(p.xz*.31,.7)); float m=a*.62+b*.50; nF=smoothstep(.98-f*1.05,1.10-f*.72,m+.10)*min(1.,f*3.); }
      if(ob>.5&&q.g>.004&&hoch>.9){ float a=nR(vec3(p.xz*.42,.15)), b=nR(vec3(p.xz*1.7,.55)); nP=smoothstep(.10,.30,q.g*(.45+1.1*a+.35*b)-.05); nF=max(nF,nP); vec2 u=p.xz*1.9; nW=vec2(nR(vec3(u+uNT*.21,uNT*.13))-.5,nR(vec3(u.yx-uNT*.17,uNT*.11+.4))-.5)*(.05+.10*q.b); } }
    if(n.x*sign(p.x)>.12&&p.y<3.25&&abs(p.x)>.35){ vec4 q=texture2D(tHaut,vec2((p.z+7.9)/15.6*(23./24.)+.5/24.,p.x>0.?.25:.75)); float yW=q.r*4.5-1., yB=q.g*4.5-1.; float st=nR(vec3(p.z*1.9,p.y*.10,.2+step(0.,p.x)*.4)), st2=nR(vec3(p.z*5.3,p.y*.35,.6)); float ka=yW+(st-.5)*.34; float w=smoothstep(ka+.05,ka-.05,p.y); float tr=clamp((p.y-yB)/max(.12,yW-yB),0.,1.); w*=smoothstep(1.25,.55,tr*1.25+(1.-st2)*.7-.15); w=max(w,smoothstep(yB+.05,yB-.02,p.y));
      float r=q.b; if(r>.01){ float bahn=smoothstep(.60-.22*r,.74-.1*r,st*.6+st2*.55); float lauf=nR(vec3(p.z*4.,p.y*.5+uNT*.55,.9)); w=max(w,bahn*min(1.,r*1.6)*(.55+.6*lauf)*smoothstep(2.9,2.4,p.y)); nW+=vec2(0.,(lauf-.5)*.4*bahn*r); } nF=max(nF,w); } }`;

export class Naesse {
  constructor(low) {
    const n = GX * GZ; this.w = new Float32Array(n); this.f = new Float32Array(n); this.u = new Float32Array(n); this.v = new Float32Array(n); this.b = new Float32Array(n); this.m = new Uint8Array(n); this.sum = 0; this.film = 0; this.a = 0; this.ta = 0; this.low = low;
    for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) { const x = XA + (i + 0.5) * D, z = ZA + (j + 0.5) * D, k = j * GX + i; this.b[k] = (z < HZ ? HD : 0) - 0.0035 * x * x + 0.0012 * Math.sin(x * 7.1 + z * 1.3) * Math.sin(z * 2.9); this.m[k] = Math.abs(x) < halb(z, DECK) - 0.14 && z > -8.0 && z < 7.2 && !(Math.abs(x) < 0.76 && z > -3.6 && z < -0.5) ? 1 : 0; }
    this.spei = SPEI.flatMap(z => [1, -1].map(s => { const j = Math.floor((z - ZA) / D); let i = s > 0 ? GX - 1 : 0; while (i > 0 && i < GX - 1 && !this.m[j * GX + i]) i -= s; for (let t = 0; t < GX && !this.m[j * GX + i]; t++) i -= s; return { z, s, k: j * GX + i, fl: 0 }; }));
    this.y = new Float32Array(RZ * 2).fill(1); this.nk = new Float32Array(RZ * 2).fill(1); this.ri = new Float32Array(RZ * 2); this.yv = new Float32Array(RZ * 2); this.pkt = Array.from({ length: RZ * 2 }, (_, i) => { const z = ZR(i % RZ), s = i < RZ ? 1 : -1; return { z, s, x: s * halb(z, 1.0), p: { x: 0, z: 0 } }; });
  }
  feld(x, z) { const i = Math.floor((x - XA) / D), j = Math.floor((z - ZA) / D); return i < 0 || j < 0 || i >= GX || j >= GZ ? -1 : j * GX + i; }
  tropf(x, z, k = 1) { const c = this.feld(x, z); if (c < 0) return; this.f[c] = Math.min(1, this.f[c] + 0.20 * k); if (this.m[c]) this.w[c] += 0.0009 * k; this.film = 1; }
  // Schwall Wasser: Mitte, Radien, Höhe in Metern, Schwung nach achtern
  guss(x, z, rx, rz, h, vz = -1) { for (let k = 0; k < GX * GZ; k++) { const X = XA + (k % GX + 0.5) * D, Z = ZA + (Math.floor(k / GX) + 0.5) * D, d = ((X - x) / rx) ** 2 + ((Z - z) / rz) ** 2; if (d > 1) continue; this.f[k] = 1; if (this.m[k]) { this.w[k] += h * (1 - d); this.v[k] = vz; } } this.film = 1; }
  tiefe(x, z) { const c = this.feld(x, z); return c < 0 ? 0 : this.w[c]; }
  // Lage: e1, e9 = Anstieg von x und z in der Welt; regen 0..1; sonne 0..1
  schritt(dt, sch, meer, regen, sonne, SEE) {
    NU.uNT.value += dt; const M = sch.root.matrixWorld.elements; this.rumpf(dt, sch, meer, M, SEE);
    if (regen > 0.05) this.film = 1; if (!this.film) return; this.a += dt; if (this.a < 1 / 30) return; const h = Math.min(0.05, this.a); this.a = 0; const { w, f, u, v, b, m } = this, ex = M[1] + 0.35 * sch.rollV * 0, ez = M[9], g = 9.81; let su = 0, sf = 0; const reib = d => 1 - Math.min(0.9, h * (0.45 + 0.0032 / Math.max(d, 4e-4))), tr = h * (0.010 + 0.020 * sonne) * (regen > 0.05 ? 0 : 1);
    for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) { const k = j * GX + i; if (!m[k]) continue; if (i < GX - 1 && m[k + 1]) { const a = w[k], c = w[k + 1]; if (a + c > 1e-4) { u[k] = clamp((u[k] - g * ((b[k + 1] + c - b[k] - a) / D + ex) * h) * reib(Math.max(a, c)), -3, 3); } else u[k] = 0; } else u[k] = 0; if (j < GZ - 1 && m[k + GX]) { const a = w[k], c = w[k + GX]; if (a + c > 1e-4) { v[k] = clamp((v[k] - g * (clamp(b[k + GX] - b[k], -0.03, 0.4) + c - a) / D * h - g * ez * h) * reib(Math.max(a, c)), -3, 3); } else v[k] = 0; } else v[k] = 0; }
    for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) { const k = j * GX + i; if (!m[k]) continue; let q = u[k]; if (q) { const s = q > 0 ? k : k + 1, fl = Math.min(Math.abs(q) * h / D, 0.24) * Math.max(0, w[s] - 0.0006); w[s] -= fl; w[q > 0 ? k + 1 : k] += fl; } q = v[k]; if (q) { const s = q > 0 ? k : k + GX, fl = Math.min(Math.abs(q) * h / D, 0.24) * Math.max(0, w[s] - 0.0006); w[s] -= fl; w[q > 0 ? k + GX : k] += fl; } }
    for (const s of this.spei) { const c = w[s.k], ab = Math.max(0, c - 0.0008) * Math.min(1, h * 7); w[s.k] -= ab; s.fl += (ab / h * 40 - s.fl) * Math.min(1, h * 5); if (ab > 1e-5) { const i = clamp(Math.round((s.z + 7.9) / 15.6 * (RZ - 1)), 0, RZ - 1) + (s.s > 0 ? 0 : RZ); this.ri[i] = Math.min(1, this.ri[i] + ab * 60); } }
    for (let k = 0; k < w.length; k++) { if (regen > 0.05) { f[k] = Math.min(1, f[k] + h * 0.10 * regen); if (m[k]) w[k] += h * 0.00022 * regen; } if (w[k] > 5e-4) f[k] = Math.min(1, f[k] + h * 3); else f[k] = Math.max(0, f[k] - tr); w[k] = Math.max(0, w[k] - h * 0.00012); su += w[k]; sf += f[k]; const o = k * 4; dD[o] = f[k] * 255; dD[o + 1] = Math.min(255, Math.max(0, w[k] - 0.0007) / 0.012 * 255); dD[o + 2] = Math.min(255, (Math.abs(u[k]) + Math.abs(v[k])) * 170 * Math.min(1, w[k] * 400)); dD[o + 3] = 255; }
    this.sum = su * D * D; this.film = sf > 0.02 ? 1 : 0; NU.tDeck.value.needsUpdate = true;
  }
  // Wasserlinie an beiden Bordseiten, dazu wie schnell sie steigt (yv) für klatschende Wellen
  rumpf(dt, sch, meer, M, SEE) {
    const L = this.pkt; for (const q of L) { q.p.x = M[0] * q.x + M[4] * 1 + M[8] * q.z + M[12]; q.p.z = M[2] * q.x + M[6] * 1 + M[10] * q.z + M[14]; } const h = meer.hoehen(this.lst ||= L.map(q => q.p)), v2 = sch.v * sch.v;
    for (let i = 0; i < L.length; i++) { const q = L[i], bug = clamp((q.z - 3.6) / 4, 0, 1), y0 = (SEE + h[i] - M[13] - M[1] * q.x - M[9] * q.z) / M[5] + Math.min(0.42, v2 * 0.026) * bug * (1 - bug * 0.35) - Math.min(0.12, v2 * 0.006) * clamp(1 - Math.abs(q.z) / 5, 0, 1), y = this.y[i], n = y + (clamp(y0, -0.9, 3.3) - y) * Math.min(1, dt * 10); this.yv[i] = (n - y) / Math.max(dt, 1e-3); this.y[i] = n; this.nk[i] = Math.max(n + 0.04, this.nk[i] - dt * (0.020 + 0.05 * Math.max(0, this.nk[i] - n))); this.ri[i] = Math.max(0, this.ri[i] - dt * 0.22); const o = i * 4; dH[o] = clamp((this.nk[i] + 1) / 4.5, 0, 1) * 255; dH[o + 1] = clamp((n + 1) / 4.5, 0, 1) * 255; dH[o + 2] = this.ri[i] * 255; dH[o + 3] = 255; } NU.tHaut.value.needsUpdate = true;
  }
}
