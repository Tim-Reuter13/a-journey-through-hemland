// Das Segel als wirkliches Tuch: 19 × 21 Massepunkte, durch Fäden verbunden. Der Wind drückt auf jedes Stück nach seinem Winkel, Böen wandern
// darüber, Mast und Wanten halten es auf, die Schoten ziehen an den Ecken. Gerechnet im Raum des Schiffs, damit Rollen und Stampfen mitschwingen.
import * as THREE from 'three';
import { nass } from '../mensch/stoffe.js';
import { rausch, NOISE } from '../mensch/haut.js';
import { DECK, halb, REL } from './rumpf.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, lerp, smoothstep } = THREE.MathUtils, S = Math.sin;
export const NX = 18, NY = 20; const W = NX + 1, H = NY + 1, N = W * H, RAH = 10.1, MZ = 1.1, HMAX = 8;
const falt = (x, y) => S(x * 1.7 + S(y * 1.3) * 1.4) * 0.6 + S(x * 0.73 - y * 2.1 + 1.7) * 0.4;

export class Segeltuch {
  constructor(schiff, bild) {
    this.s = schiff; this.X = new Float32Array(N * 3); this.O = new Float32Array(N * 3); this.Nn = new Float32Array(N * 3); this.F = new Float32Array(N); this.zug = [0, 0]; this.druck = V(); this.k = 0; this.flatter = 0; this.warm = 0; this.gv = V(0, -9.8, 0); this.loecher = []; this.bieg = 0; this.voll = 0; this.t = 0; this.reissT = 0;
    const g = this.g = new THREE.PlaneGeometry(1, 1, NX, NY); g.setAttribute('position', new THREE.BufferAttribute(this.X, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.Nn, 3)); g.attributes.position.usage = g.attributes.normal.usage = THREE.DynamicDrawUsage;
    this.u = { uSp: { value: new THREE.Vector4(0, 0, 0, 0) }, uLo: { value: Array.from({ length: HMAX }, () => new THREE.Vector4(0, 0, 0, 0)) }, uRa: { value: 1 }, uFl: { value: 0 } }; const m = new THREE.Mesh(g, this.stoff(bild)); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.customDepthMaterial = this.tiefe; this.m = m;
    // Fäden: längs, quer, schräg und über zwei Punkte (Steife)
    const E = []; const ad = (a, b, art) => E.push(a, b, art); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i; if (i < NX) ad(k, k + 1, 0); if (j < NY) ad(k, k + W, 1); if (i < NX && j < NY) { ad(k, k + W + 1, 2); ad(k + 1, k + W, 2); } if (i < NX - 1) ad(k, k + 2, 3); if (j < NY - 1) ad(k, k + 2 * W, 4); } this.E = new Uint16Array(E); this.lr = new Float32Array(E.length / 3);
  }
  // Tuch: Spannungsfalten zu den Ecken, Risse und Löcher mit Fransen, nass dunkler; die Sonne scheint durch
  stoff(map) {
    const loch = `varying vec2 vSu; uniform vec4 uLo[${HMAX}]; ${NOISE} float loch(vec2 p){ float d=1.; for(int i=0;i<${HMAX};i++){ vec4 L=uLo[i]; if(L.z<=0.) continue; vec2 q=(p-L.xy)*vec2(7.4,5.4); float a=atan(q.y,q.x), n=nt(vec3(cos(a)*.21+float(i)*.37,sin(a)*.21,.3)).b; float r=length(q*vec2(1.,1.-.35*L.w)); d=min(d,r-L.z*(.62+.95*n)); } return d; }`;
    const m = new THREE.MeshStandardMaterial({ map, roughness: 0.94, side: THREE.DoubleSide }); m.onBeforeCompile = sh => { Object.assign(sh.uniforms, this.u, { uN3: { value: rausch() }, uNass: nass }); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSu;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vSu=uv;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${loch}\nuniform vec4 uSp; uniform float uNass,uRa,uFl; float gF=0.;
        float falten(vec2 u){ float h=0.; for(int i=0;i<4;i++){ vec2 e=vec2(i%2==0?0.:1.,i<2?1.:0.), d=(u-e)*vec2(1.,.72); float l=length(d), a=atan(abs(d.y),abs(d.x)), z=i<2?.55+.45*uSp.z:i==2?uSp.x:uSp.y; h+=sin(a*34.+3.*sin(l*7.+float(i)))*z*smoothstep(.015,.08,l)*exp(-l*(i<2?5.2:3.4)); } float x=u.x*12.; h+=.30*pow(abs(sin(u.x*37.7)),6.)*(1.-u.y)*.5; h+=(1.-uSp.w)*sin(u.x*61.+2.*sin(u.y*9.))*.8*smoothstep(1.,.2,u.y); return h; }`)
        .replace('#include <map_fragment>', `float lo=loch(vSu); if(lo<0.) { float fr=fract(sin(floor(atan(vSu.y-.5,vSu.x-.5)*160.)*12.9)*437.5); if(lo<-.045*fr) discard; } #include <map_fragment>
          { float ra=smoothstep(.10,.0,lo); diffuseColor.rgb*=1.-.45*ra; gF=falten(vSu); diffuseColor.rgb*=.94+.10*nt(vec3(vSu*vec2(2.1,1.5),.2)).b+.035*gF; float na=clamp(uNass*(.75+.5*nt(vec3(vSu*1.3,.7)).b),0.,1.); diffuseColor.rgb*=mix(vec3(1.),vec3(.60,.57,.52),na); }`.replace('discard; } #include', 'discard; }\n#include'))
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.94,.62,uNass*.7);')
        .replace('#include <normal_fragment_maps>', '{ vec2 e=vec2(.004,0.); float h0=gF, hx=falten(vSu+e.xy)-h0, hy=falten(vSu+e.yx)-h0; vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition); vec2 ux=dFdx(vSu), uy=dFdy(vSu); float dt=ux.x*uy.y-ux.y*uy.x; if(abs(dt)>1e-12){ vec3 T=normalize((px*uy.y-py*ux.y)/dt), B=normalize((py*ux.x-px*uy.x)/dt); normal=normalize(normal-(T*hx+B*hy)*.62); } }')
        .replace('#include <aomap_fragment>', `
  #if NUM_DIR_LIGHTS > 0
  { vec3 L=directionalLights[0].direction; float b=max(0.,dot(-normal,L)); float s=1.;
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  s=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowIntensity,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);
  #endif
  reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*vec3(1.,.82,.58)*b*.38*(1.-.35*uNass)*mix(.35,1.,s); }
  #endif`); };
    this.tiefe = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); this.tiefe.onBeforeCompile = sh => { Object.assign(sh.uniforms, this.u, { uN3: { value: rausch() } }); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSu;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vSu=uv;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + loch).replace('#include <map_fragment>', 'if(loch(vSu)<0.) discard;'); }; return m;
  }
  // Ruheform: Höhe des gesetzten Teils
  get hoch() { return 0.24 + 5.05 * this.s.segel; }
  nock(x, dy = 0, dz = 0) { const a = this.s.rah, b = this.bieg * (x / 4.2) ** 2; return V(x * Math.cos(a) + (dz + b) * S(a), RAH + dy - 0.35 * Math.abs(b), MZ + 0.22 - x * S(a) + (dz + b) * Math.cos(a)); }
  oben(i, o) { const u = i / NX * 2 - 1, a = this.s.rah, x = u * 3.74, b = this.bieg * (x / 4.2) ** 2 + 0.06, c = Math.cos(a), s = S(a); o[0] = x * c + b * s; o[1] = RAH - 0.13 - 0.022 * (1 - Math.abs(S(i * 1.5708))) - 0.35 * Math.abs(b - 0.06); o[2] = MZ + 0.22 - x * s + b * c; }
  aufhaengen() { // sofort in eine glaubhafte Lage bringen
    const h = this.hoch, p = [0, 0, 0], a = this.s.rah, f = 0.9 * this.s.segel; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { this.oben(i, p); const u = i / NX * 2 - 1, v = j / NY, k = (j * W + i) * 3, ba = f * S(Math.PI * Math.min(1, v * 0.95)) * (1 - u * u * 0.7); this.X[k] = this.O[k] = p[0] * (1 - 0.08 * v) + ba * S(a); this.X[k + 1] = this.O[k + 1] = p[1] - v * h; this.X[k + 2] = this.O[k + 2] = p[2] + ba * Math.cos(a); } this.warm = 90;
  }
  // Böe am Ort (x,y) des Segels: 1 = mittlerer Wind
  boe(x, y) { const t = this.t; return 1 + 0.20 * S(t * 0.83 - x * 0.22 + 1.3 * S(t * 0.31)) + 0.13 * S(t * 2.1 - x * 0.5 - y * 0.35 + 2 * S(t * 0.47)) + 0.07 * S(t * 5.3 - x * 1.1 + y * 0.8); }
  stoss(p, k) { const X = this.X, O = this.O; for (let i = W; i < N; i++) { const q = i * 3, dx = X[q] - p.x, dy = X[q + 1] - p.y, dz = X[q + 2] - p.z, d2 = dx * dx + dy * dy + dz * dz + 0.4, f = k / d2 * 0.012 / Math.sqrt(d2); O[q] -= dx * f; O[q + 1] -= dy * f; O[q + 2] -= dz * f; } }
  loch(u, v, r = 0.10, hoch = 0) { const L = this.loecher; if (L.length >= HMAX) L.shift(); L.push({ u, v, r, h: hoch }); this.s.ton?.tear?.(); }
  // Kugel fliegt a→b (Schiffsraum): Treffer im Tuch?
  schussDurch(a, b) { if (this.s.segel < 0.15) return false; const X = this.X, d = V().subVectors(b, a), p = V(), q = V(), r = V(), ray = new THREE.Ray(a, d.clone().normalize()), l = d.length(), o = V(); for (let j = 0; j < NY; j += 2) for (let i = 0; i < NX; i += 2) { const k = (j * W + i) * 3, m = ((j + 2) * W + i) * 3; p.fromArray(X, k); q.fromArray(X, k + 6); r.fromArray(X, m); let t = ray.intersectTriangle(p, q, r, false, o); if (!t) { p.fromArray(X, m + 6); t = ray.intersectTriangle(p, q, r, false, o); } if (t && t.distanceTo(a) <= l) { this.loch((i + 1) / NX, 1 - (j + 1) / NY, 0.12 + Math.random() * 0.06); this.stoss(t, 9); return true; } } return false; }
  flicke() { this.loecher.length = 0; }
  schritt(dt, wl) { // wl: scheinbarer Wind im Schiffsraum
    const sch = this.s, s = sch.segel, X = this.X, O = this.O, Nn = this.Nn, F = this.F, E = this.E; this.t += dt; if (s < 0.012) { this.k += (0 - this.k) * Math.min(1, dt * 3); this.flatter *= Math.exp(-dt * 3); this.zug[0] = this.zug[1] = 0; this.druck.set(0, 0, 0); this.war = 0; this.bieg *= Math.exp(-dt * 3); this.m.visible = false; return; }
    if (!this.war || Math.abs(this.vs - s) > 0.25) this.aufhaengen(); this.war = 1; this.vs = s; this.m.visible = true; const n = this.warm > 0 ? 6 : 1; for (let i = 0; i < n; i++) this.teil(1 / 60, wl, i); this.warm = Math.max(0, this.warm - n); if (this.warm) for (let i = 0; i < N * 3; i++) O[i] = lerp(O[i], X[i], 0.25);
    this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = true;
  }
  teil(h, wl) {
    const sch = this.s, s = sch.segel, X = this.X, O = this.O, Nn = this.Nn, E = this.E, hoch = this.hoch, a = sch.rah, wv = Math.hypot(wl.x, wl.z), na = nass.value, masse = 0.95 + 0.55 * na, voll = 1 + 0.09 * (1 - s);
    // Schwere und Trägheit im rollenden Schiff
    const g = this.gv.set(S(sch.roll) * -9.8, -9.8 * Math.cos(sch.roll) * Math.cos(sch.nick), S(sch.nick) * 9.8); const rA = clamp((sch.rollV - (this.rv0 ?? sch.rollV)) / h, -3, 3), nA = clamp((sch.nickV - (this.nv0 ?? sch.nickV)) / h, -3, 3); this.rv0 = sch.rollV; this.nv0 = sch.nickV;
    const lx = 7.48 / NX * 1.015, ly = hoch * voll * 1.05 / NY, dg = Math.hypot(lx, ly), dmp = Math.exp(-h * (1.1 + 0.5 * na)), hh = h * h; let fx = 0, fy = 0, fz = 0, unruhe = 0;
    for (let j = 1; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i, q = k * 3, x = X[q], y = X[q + 1], z = X[q + 2]; let vx = (x - O[q]) * dmp, vy = (y - O[q + 1]) * dmp, vz = (z - O[q + 2]) * dmp; const nx = Nn[q], ny = Nn[q + 1], nz = Nn[q + 2], b = this.boe(x, y), lee = 1;
      const wx = wl.x * b - vx / h * 0.9, wy = -vy / h * 0.9, wz = wl.z * b - vz / h * 0.9, d = wx * nx + wy * ny + wz * nz, w = Math.sqrt(wx * wx + wy * wy + wz * wz) + 1e-3, c = d / w; let p = 0.72 * d * Math.abs(d) * (0.55 + 0.45 * Math.abs(c)) / masse; // Druck auf dieses Stück
      const kil = smoothstep(0.42 - Math.abs(c), 0, 0.36), rand = Math.max(Math.abs(i / NX * 2 - 1) ** 3, (j / NY) ** 4), t = this.t; if (kil > 0) p += kil * w * w * 0.16 * (0.35 + 0.9 * rand) * (S(t * 23 + x * 2.6 + y * 1.9) + 0.7 * S(t * 37 - y * 3.1 + x)) / masse; // Killen: reißt die Strömung ab, schlägt die Kante
      for (const L of this.loecher) { const du = (i / NX - L.u) * 7.4, dv = (1 - j / NY - L.v) * 5.4; if (du * du + dv * dv < (L.r + 0.35) ** 2) p *= 0.3; }
      const f = p * hh; vx += nx * f + g.x * hh - (RAH - 4 - (RAH - y)) * rA * hh * 0.5; vy += ny * f + g.y * hh; vz += nz * f + g.z * hh + (y - 4) * nA * hh * -0.5; const v2 = vx * vx + vy * vy + vz * vz, vm = 0.22; if (v2 > vm * vm) { const e = vm / Math.sqrt(v2); vx *= e; vy *= e; vz *= e; } fx += nx * p; fy += ny * p; fz += nz * p; unruhe += Math.abs(vx) + Math.abs(vz); O[q] = x; O[q + 1] = y; O[q + 2] = z; X[q] = x + vx; X[q + 1] = y + vy; X[q + 2] = z + vz; }
    const M = masse * 7.4 * hoch / N; this.druck.set(fx * M, fy * M, fz * M); this.flatter += (unruhe / N / h * smoothstep(1 - this.k, 0.2, 0.9) - this.flatter) * 0.08;
    // Schoten: laufen von den Ecken nach achtern unten; Länge für ein gut stehendes Segel
    const cl = this.cl ||= [V(), V()], le = this.le ||= [V(), V()], Lr = [0, 0]; for (let e = 0; e < 2; e++) { const sg = e ? 1 : -1; le[e].set(sg * (halb(-1.4, 3.1) - 0.02), REL + 0.09, -1.4); cl[e].copy(this.nock(sg * 3.38, -hoch * 1.02, 0.35 + 0.5 * s)); Lr[e] = cl[e].distanceTo(le[e]) * 1.015; }
    const p = this.p3 ||= [0, 0, 0], R = this.lr, zz = this.zug; zz[0] *= 0.85; zz[1] *= 0.85; const IT = 7;
    for (let it = 0; it < IT; it++) {
      for (let i = 0; i < W; i++) { this.oben(i, p); const q = i * 3; X[q] = O[q] = p[0]; X[q + 1] = O[q + 1] = p[1]; X[q + 2] = O[q + 2] = p[2]; }
      for (let c = 0, m = E.length; c < m; c += 3) { const A = E[c] * 3, B = E[c + 1] * 3, art = E[c + 2]; let dx = X[B] - X[A], dy = X[B + 1] - X[A + 1], dz = X[B + 2] - X[A + 2]; const l = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9, r = art === 0 ? lx : art === 1 ? ly : art === 2 ? dg : art === 3 ? 2 * lx : 2 * ly; let e = (l - r) / l; if (l < r) { if (art > 2) { if (l > r * 0.80) continue; e *= 0.15; } else e *= art < 2 ? 0.12 : 0.03; } else if (art === 2) e *= 0.5; const oa = E[c] < W ? 0 : E[c + 1] < W ? 1 : 0.5, ob = E[c] < W ? 1 : E[c + 1] < W ? 0 : 0.5; if (oa + ob === 0 || E[c + 1] < W) continue; dx *= e; dy *= e; dz *= e; X[A] += dx * oa; X[A + 1] += dy * oa; X[A + 2] += dz * oa; X[B] -= dx * ob; X[B + 1] -= dy * ob; X[B + 2] -= dz * ob; }
      for (let e = 0; e < 2; e++) { const q = (NY * W + (e ? NX : 0)) * 3, L = le[e]; const dx = X[q] - L.x, dy = X[q + 1] - L.y, dz = X[q + 2] - L.z, l = Math.sqrt(dx * dx + dy * dy + dz * dz); if (l > Lr[e]) { const k = Lr[e] / l - 1; X[q] += dx * k; X[q + 1] += dy * k; X[q + 2] += dz * k; zz[e] = Math.max(zz[e], Math.min(1.6, (l - Lr[e]) * 9)); } }
      // Gordinge: beim Bergen ziehen fünf Leinen den Fuß zur Rah, dazwischen hängt das Tuch in Bögen
      if (s < 0.97) for (const i of [0, 4, 9, 14, 18]) { const q0 = i * 3, q = (NY * W + i) * 3, m = hoch * (i % 18 ? 0.90 : 0.97), dx = X[q] - X[q0], dy = X[q + 1] - X[q0 + 1], dz = X[q + 2] - X[q0 + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz); if (l > m) { const k = m / l - 1; X[q] += dx * k; X[q + 1] += dy * k; X[q + 2] += dz * k; } }
      if (it > IT - 4) for (let k = W; k < N; k++) { // Mast und Wanten
        const q = k * 3, x = X[q], y = X[q + 1], ax = Math.abs(x), w = clamp((10.8 - y) / 7.8, 0, 1), xs = 0.12 + 3.0 * w, z0 = MZ + 0.20 + 0.03 * w; let zg = -99; if (ax < 0.24) zg = MZ + Math.sqrt(Math.max(0, 0.0576 - x * x)) + 0.02; if (ax < xs + 0.12 && y < RAH - 0.6) zg = Math.max(zg, lerp(z0, MZ + 1.55 * w + 0.05, smoothstep(ax / xs, 0.45, 1))); if (X[q + 2] < zg) { const d = zg - X[q + 2]; X[q + 2] = zg; O[q + 2] += d; O[q] = lerp(O[q], X[q], 0.25); O[q + 1] = lerp(O[q + 1], X[q + 1], 0.25); } }
    }
    // Normalen aus dem Netz
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i, l = (i ? k - 1 : k) * 3, r = (i < NX ? k + 1 : k) * 3, o = (j ? k - W : k) * 3, u = (j < NY ? k + W : k) * 3, ax = X[r] - X[l], ay = X[r + 1] - X[l + 1], az = X[r + 2] - X[l + 2], bx = X[u] - X[o], by = X[u + 1] - X[o + 1], bz = X[u + 2] - X[o + 2]; let nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax; const m = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) + 1e-9), q = k * 3; Nn[q] = nx * m; Nn[q + 1] = ny * m; Nn[q + 2] = nz * m; }
    // Füllung: wie viel Druck in Fahrtrichtung der Rah
    const vor = this.druck.x * S(a) + this.druck.z * Math.cos(a), soll = Math.max(6, 0.46 * wv * wv * 7.4 * Math.max(hoch, 1)); const kz = clamp(vor / soll, -0.3, 1.3), k0 = this.k; this.k += (kz - this.k) * Math.min(1, h * 5); const last = clamp(vor / 2600, -0.4, 1.4); this.bieg += (last * 0.17 - this.bieg) * Math.min(1, h * 4);
    this.voll += (this.k - this.voll) * Math.min(1, h * 0.9); if (this.k - this.voll > 0.30 && !(this.knT > 0) && wv > 4 && !this.warm) { this.knT = 2.2; sch.ton?.segelKnall?.(clamp(this.k * wv / 9, 0.3, 1.2) * s, this.m); for (let q = W * 3; q < N * 3; q++) O[q] += (O[q] - X[q]) * 0.6; } this.knT = Math.max(0, (this.knT || 0) - h); void k0;
    // Nasses Tuch wirft Tropfen ab, wenn es schlägt; Risse wachsen im Sturm
    if (na > 0.35 && sch.fx && Math.random() < h * (4 + 60 * this.flatter) * na) { const q = (W + (Math.random() * (N - W) | 0)) * 3, w = sch.zuWelt(V(X[q], X[q + 1], X[q + 2])); sch.fx.teil('wasser', w, V((X[q] - O[q]) / h * 0.5, 0.2, (X[q + 2] - O[q + 2]) / h * 0.5).applyAxisAngle(V(0, 1, 0), sch.yaw), 0.9, 0.028, 0.8); }
    if (this.loecher.length && wv > 10.5) for (const L of this.loecher) if (L.r < 0.75) { L.r += h * 0.012 * (wv - 10) * (0.4 + this.flatter); L.h = Math.min(1, L.h + h * 0.05); }
    this.u.uSp.value.set(clamp(zz[0], 0, 1), clamp(zz[1], 0, 1), clamp(this.k, 0, 1), s); this.u.uLo.value.forEach((v, i) => { const L = this.loecher[i]; L ? v.set(L.u, L.v, L.r, L.h) : (v.z = 0); });
  }
  ecke(e, o) { const q = (NY * W + (e ? NX : 0)) * 3; return o.set(this.X[q], this.X[q + 1], this.X[q + 2]); }
}
// Loses Tau: hängt durch und schwingt mit dem Schiff nach
export class Schwung { constructor() { this.p = V(); this.v = V(); } rechne(dt, ax, az, lose) { const w = 3.4, k = 0.10; this.v.x += (ax * 0.05 * lose - this.p.x * w * w - this.v.x * 2 * k * w) * dt; this.v.z += (az * 0.05 * lose - this.p.z * w * w - this.v.z * 2 * k * w) * dt; this.p.x = clamp(this.p.x + this.v.x * dt, -0.5, 0.5); this.p.z = clamp(this.p.z + this.v.z * dt, -0.5, 0.5); return this.p; } }
