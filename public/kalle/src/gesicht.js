// Augen, Wimpern, Brauen, Zähne, Zunge, Tränen und Körperhaar. Die Haut selbst bewegt sich im Shader (haut.js, MIMIK).
import * as THREE from 'three';
import { MIMIK, NOISE } from './haut.js';
import { streuer } from './koerper.js';

export const PIX = { value: 0.0004 }; // halbe Bildpunktgröße in 1 m Abstand
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), EYE = [0.0315, 1.667, 0.0735], clamp = THREE.MathUtils.clamp, ss = THREE.MathUtils.smoothstep;
const lidUp = x => { const u = (x + 0.0005) / 0.0148, k = Math.max(0, 1 - u * u); return 0.0002 + 0.0054 * k ** 0.62 * (1 - 0.1 * u) + 0.001 * u; }, lidLo = x => { const u = (x + 0.0005) / 0.0148, k = Math.max(0, 1 - u * u); return -0.0002 - 0.0046 * k ** 0.75 * (1 + 0.16 * u) + 0.001 * u; };

// Feine Härchen als gebogene Bänder. liste: { p, n, d (Richtung), l (Länge), b (Bogen), w (Breite) }
function haarGeo(liste, S = 3) {
  const n = liste.length, P = new Float32Array(n * (S + 1) * 2 * 3), W = new Float32Array(P.length), T = new Float32Array(P.length), X = new Float32Array(n * (S + 1) * 2 * 2), I = []; let o = 0; const q = V(), t = V();
  liste.forEach((h, k) => { for (let i = 0; i <= S; i++) { const u = i / S; q.copy(h.p).addScaledVector(h.d, h.l * u).addScaledVector(h.b, h.l * u * u); t.copy(h.d).addScaledVector(h.b, 2 * u).normalize(); for (let s = -1; s < 2; s += 2) { q.toArray(P, o * 3); h.p.toArray(W, o * 3); t.toArray(T, o * 3); X[o * 2] = s * h.w * (1 - 0.8 * u); X[o * 2 + 1] = (k * 0.618034) % 1; o++; } if (i < S) { const a = o - 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aW', new THREE.BufferAttribute(W, 3)); g.setAttribute('normal', new THREE.BufferAttribute(T, 3)); g.setAttribute('aS', new THREE.BufferAttribute(X, 2)); g.setIndex(I); return g;
}
export function haarMaterial(uni, farbe, mimik = true, k = 1) {
  const m = new THREE.MeshStandardMaterial({ color: farbe, roughness: 0.5, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, uni, { uPix: PIX }); sh.uniforms.uK = { value: k };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 aW; attribute vec2 aS; varying float vQ; uniform float uK,uHemd,uPix; ${mimik ? MIMIK : ''}`).replace('#include <begin_vertex>', `vec3 transformed=${mimik ? 'mimik(position,aW)' : 'position'}; vQ=aS.y;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      { vec3 T=normalize(vNormal), s=normalize(cross(T,normalize(-mvPosition.xyz))+vec3(1e-5)); float wm=-mvPosition.z*uPix*uK, wr=abs(aS.x); float w=max(wr,wm)*sign(aS.x); if(aS.y*.95>wr*2.2/wm+.05 || uK<.6&&(aS.y>1.9+mvPosition.z*.9||uHemd>.5&&abs(aW.x)<.2)) w=0.; /* feiner als ein Bildpunkt: dafür weniger Härchen */ mvPosition.xyz+=s*w; gl_Position=projectionMatrix*mvPosition; vViewPosition=-mvPosition.xyz; vNormal=normalize(cross(s,T)); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vQ; uniform float uPov;').replace('#include <color_fragment>', '#include <color_fragment>\n if(uPov>.5&&length(vViewPosition)<.24) discard; diffuseColor.rgb*=.75+.5*vQ;'); };
  return m;
}

export function baueGesicht({ head, jaw, headC, fassung, uni, C }) {
  const g = new THREE.Group(); g.position.copy(headC).negate(); head.add(g); const jg = new THREE.Group(); jg.position.set(0, -1.612, 0.012); jaw.add(jg);
  let sd = 7; const r = () => { sd = (sd + 0x6D2B79F5) | 0; let t = Math.imul(sd ^ (sd >>> 15), 1 | sd); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const hairM = haarMaterial(uni, 0x2a1a10);
  // ── Augen ──
  const eyes = [], iris = new THREE.Color(C.iris || 0x4c646a), eu = { uPup: { value: 0.0022 }, uIris: { value: iris }, uRot: { value: 0 }, uLichtA: { value: 1 }, uN3: uni.uN3, uLid: uni.uLid };
  const eg = new THREE.SphereGeometry(1, 40, 28); eg.rotateX(Math.PI / 2); { const p = eg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), th = Math.acos(clamp(z, -1, 1)), R = 0.0132 + 0.00105 * (z > 0 ? 1 - ss(th, 0.22, 0.52) : 0); p.setXYZ(i, x * R, y * R, z * R); } eg.computeVertexNormals(); }
  for (const s of [1, -1]) {
    const e = new THREE.Group(); e.position.set(s * EYE[0], EYE[1], EYE[2]); g.add(e); const ball = new THREE.Group(); e.add(ball);
    const M = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.06 });
    M.onBeforeCompile = sh => { Object.assign(sh.uniforms, eu); sh.uniforms.uS = { value: s };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO, vKam;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vO=position; vKam=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO,vKam; uniform float uPup,uRot,uS,uLichtA; uniform vec3 uIris; uniform vec4 uLid; float gI=0.; ${NOISE}`)
        .replace('#include <color_fragment>', `{ vec3 V=normalize(vKam-vO); float rho=length(vO.xy); vec3 N=normalize(vO);
          // Lederhaut: gelblich zum Rand, feine Äderchen zu den Winkeln hin
          vec3 sc=mix(vec3(.62,.585,.55),vec3(.46,.34,.29),smoothstep(.0075,.0128,rho)); float ad=1.-abs(2.*nt(vO*vec3(34.,70.,34.)+.3).b-1.)*9.; float a2=1.-abs(2.*nt(vO*vec3(90.,150.,90.)+.6).b-1.)*7.; sc=mix(sc,vec3(.44,.07,.05),clamp(max(ad,0.)*.55+max(a2,0.)*.3,0.,1.)*smoothstep(.0062,.0115,abs(vO.x))*(.35+uRot)); sc=mix(sc,vec3(.5,.18,.15),uRot*.35);
          // Hornhaut bricht den Blick auf die tiefer liegende Iris
          vec3 R=refract(-V,normalize(mix(N,vec3(0.,0.,1.),.35)),.75); float t=(.0106-vO.z)/min(R.z,-.15); vec2 q=(vO+R*t).xy; float ri=length(q), an=atan(q.y,q.x); vec2 di=q/max(ri,1e-5);
          float f1=nt(vec3(di*2.2,ri*9.)).b, f2=nt(vec3(di*6.1+.4,ri*22.)).r, f3=nt(vec3(di*.9,ri*40.+.2)).b; float kr=smoothstep(uPup,uPup+.0016,ri), bo=.0061; vec3 ic=uIris*(.42+1.25*f1*f1+.55*f2*f1); ic=mix(ic*vec3(1.45,1.05,.62),ic,smoothstep(.0002,.0017+.0008*f3,ri-uPup)); ic*=.55+.45*kr; ic*=1.-.72*smoothstep(bo*.80,bo,ri); float pu=smoothstep(uPup-.00018,uPup+.00016,ri+(.5-f2)*.00025);
          vec3 co=mix(vec3(.004),ic,pu); float lim=smoothstep(.0068,.0056,rho); gI=lim; diffuseColor.rgb=mix(sc,co,lim); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.35,exp(-pow((rho-.0063)/.0006,2.))*.55);
          float sch=smoothstep(.0070,.0015,vO.y+(uS>0.?uLid.x:uLid.z)*.006); float ra=smoothstep(.0142,.0085,abs(vO.x)); diffuseColor.rgb*=mix(.34,1.,sch)*mix(.45,1.,ra)*mix(.8,1.,smoothstep(-.0062,-.003,vO.y)); }`)
        .replace('#include <normal_fragment_maps>', 'vec3 nK=normal; { vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition); float h=nt(vO*60.).b*.00003*(1.-gI); vec2 dh=vec2(dFdx(h),dFdy(h)); vec3 R1=cross(dy,normal),R2=cross(normal,dx); float fd=dot(dx,R1); if(abs(fd)>0.) normal=normalize(normal-(dh.x*R1+dh.y*R2)/fd+vec3(1e-6)); }')
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectSpecular*=mix(.35,.8,smoothstep(.0075,.0,vO.y)); reflectedLight.directSpecular*=.7;'); };
    ball.add(new THREE.Mesh(eg, M)); eyes.push({ g: ball, pup: { scale: { setScalar: v => { eu.uPup.value = 0.0021 * v; } } } });
  }
  // ── Wimpern, Brauen, Tränensee ──
  const H = [];
  for (const s of [1, -1]) {
    for (let i = 0; i < 150; i++) { const u = r(), x = -0.0122 + u * 0.0262, y = lidUp(x) + (r() - 0.5) * 0.0006, z = Math.sqrt(Math.max(0, 0.0150 ** 2 - x * x - y * y)), p = V(s * (EYE[0] + x), EYE[1] + y, EYE[2] + z), n = V(s * x * 1.5 + s * 0.004 * u + (r() - 0.5) * 0.003, -0.0035, z * 0.95).normalize(), l = (0.0062 + 0.0032 * Math.sin(u * 3.1) + 0.0012 * u) * (0.75 + 0.4 * r()); H.push({ p, d: n, b: V(0, 0.85, -0.05), l: l * 0.72, w: 0.000055 }); }
    for (let i = 0; i < 70; i++) { const u = r(), x = -0.0105 + u * 0.0240, y = lidLo(x) - 0.0004, z = Math.sqrt(Math.max(0, 0.0149 ** 2 - x * x - y * y)), p = V(s * (EYE[0] + x), EYE[1] + y, EYE[2] + z), n = V(s * x + (r() - 0.5) * 0.004, -0.0065, z * 0.8).normalize(); H.push({ p, d: n, b: V(0, -0.1, 0), l: 0.0036 * (0.6 + 0.6 * r()), w: 0.00004 }); }
  }
  const brau = (x, y, z) => { const a = Math.abs(x), u = (a - 0.0125) / 0.040; if (z < 0.045 || u < 0 || u > 1) return 0; const m = 1.6850 + 0.0058 * Math.sin(Math.min(1, u * 1.25) * 2.0) - 0.0040 * u * u, th = 0.0042 * (1 - u * 0.62) * ss(u, -0.05, 0.1); return Math.abs(y - m) < th ? 1 - 0.6 * (Math.abs(y - m) / th) ** 2 : 0; }, sb = streuer(fassung, brau, 1.67, 1.71), dichte = fassung ? 1050 : 820;
  for (let i = 0, k = 0; k < dichte && i < 9000; i++) { const q = sb(r(), r()); if (r() > q.d) continue; k++; const s = Math.sign(q.p.x), u = clamp((Math.abs(q.p.x) - 0.0125) / 0.04, 0, 1), a = 1.25 - u * 1.35 + (r() - 0.5) * 0.45 - (q.p.y - 1.689) * 55, d = V(s * Math.cos(a), Math.sin(a), 0); d.addScaledVector(q.n, -d.dot(q.n)).normalize().addScaledVector(q.n, 0.28).normalize(); H.push({ p: q.p.addScaledVector(q.n, -0.0002), d, b: q.n.clone().multiplyScalar(-0.22), l: 0.0078 * (0.65 + r() * 0.55) * (1 - 0.25 * u), w: 0.00005 }); }
  const hm = new THREE.Mesh(haarGeo(H), hairM); hm.frustumCulled = false; g.add(hm);
  const wasser = new THREE.MeshStandardMaterial({ color: 0x8a6a60, roughness: 0.03, transparent: true, opacity: 0.35 });
  for (const s of [1, -1]) { const pts = []; for (let i = 0; i <= 14; i++) { const x = -0.0128 + i / 14 * 0.0262, y = lidLo(x) + 0.0001, z = Math.sqrt(Math.max(0, 0.01345 ** 2 - x * x - y * y)); pts.push(V(s * (EYE[0] + x), EYE[1] + y, EYE[2] + z)); } g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.00034, 5), wasser)); }
  // ── Zähne und Zunge ──
  const mund = (color, roughness, k) => { const m = new THREE.MeshStandardMaterial({ color, roughness }); m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse*=vec3(${k},${k * 0.8},${k * 0.7}); reflectedLight.indirectSpecular*=${k * 0.35}; reflectedLight.directDiffuse*=${k * 1.6}; reflectedLight.directSpecular*=${k};`); }; m.customProgramCacheKey = () => 'mund' + k; return m; }, zahnM = mund(0xc4b89c, 0.25, 0.42), fleischM = mund(0x8c3a36, 0.35, 0.2), zungeM = mund(0xa04a46, 0.45, 0.22);
  { const h = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0x0c0302, side: THREE.BackSide })); h.scale.set(0.0275, 0.026, 0.031); h.position.set(0, 1.5910, 0.0475); g.add(h); } // Mundhöhle
  const zahn = new THREE.SphereGeometry(1, 10, 8), zp = zahn.attributes.position; for (let i = 0; i < zp.count; i++) { const f = v => Math.sign(v) * Math.abs(v) ** 0.55; zp.setXYZ(i, f(zp.getX(i)), f(zp.getY(i)), f(zp.getZ(i))); } zahn.computeVertexNormals();
  const bogen = (oben, ziel) => { const B = oben ? [4.1, 3.2, 3.7, 3.4, 3.4, 4.6] : [2.7, 2.9, 3.3, 3.4, 3.5, 4.8], Hh = oben ? [5.2, 4.6, 5.2, 4.2, 3.9, 3.7] : [4.4, 4.5, 5, 4.2, 3.9, 3.6]; const mm = new THREE.InstancedMesh(zahn, zahnM, 12), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(); for (const s of [1, -1]) { let a = 0; for (let i = 0; i < 6; i++) { const w = B[i] / 1000; a += w * 0.98; const t = a / 0.0385 * 1.42, x = Math.sin(t) * 0.0205, z = 0.0575 + Math.cos(t) * (oben ? 0.0245 : 0.0228); a += w * 0.98; q.setFromAxisAngle(V(0, 1, 0), s * t * 0.95); M4.compose(V(s * x, (oben ? 1.5925 : 1.5815) + (i === 2 ? (oben ? -0.0006 : 0.0005) : 0) + (oben ? 1 : -1) * 0.0002 * ((i * 7 + (s > 0 ? 3 : 0)) % 4), z), q, V(w, Hh[i] / 1000, i > 2 ? 0.0036 : 0.0026)); mm.setMatrixAt((s > 0 ? 0 : 6) + i, M4); } } ziel.add(mm); const gu = new THREE.Mesh(new THREE.TorusGeometry(0.0205, 0.0036, 8, 24, Math.PI), fleischM); gu.rotation.x = Math.PI / 2; gu.position.set(0, oben ? 1.5985 : 1.5760, 0.0560); gu.scale.set(1, 1.15, 1.1); ziel.add(gu); return mm; };
  const zg = new THREE.Group(), zj = new THREE.Group(); zg.position.set(0, 0.0088, -0.0060); zj.position.copy(zg.position); g.add(zg); jg.add(zj); bogen(true, zg); bogen(false, zj); const zu = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), zungeM); zu.scale.set(0.0150, 0.0056, 0.0230); zu.position.set(0, 1.5790, 0.0570); zj.add(zu);
  const tears = [1, -1].map(s => { const t = new THREE.Mesh(new THREE.SphereGeometry(0.0014, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.02, transparent: true, opacity: 0.4 })); t.scale.set(0.9, 1.7, 0.5); t.visible = false; g.add(t); return { m: t, s, t: s > 0 ? 0 : 0.5 }; });
  for (const x of [g, jg]) x.traverse(o => { o.castShadow = false; o.receiveShadow = true; });

  const schwell = [0, 0], st = { blink: 0, open: 0, smile: 0, wide: 0, up: 0, lid: 0, browIn: 0, browUp: 0, pucker: 0, sneer: 0, cry: 0 }, cur = { ...st }, lip0 = uni.uLip.value.clone(), dummy = { color: uni.uLip.value };
  const zeige = { get visible() { return g.visible; }, set visible(v) { g.visible = jg.visible = v; } };
  return { lippen: [dummy], lippenF: [lip0], target: st, cur, gruppe: zeige, schwell, lids: [], eyes, augeU: eu, hair: hairM,
    update(dt, yaw, pitch, dil) {
      const k = 1 - Math.exp(-dt * 14); for (const n in st) if (n !== 'blink') cur[n] += (st[n] - cur[n]) * k; cur.blink = st.blink;
      eyes.forEach((e, i) => { e.g.rotation.set(pitch, yaw + (i ? 0.03 : -0.03), 0, 'YXZ'); }); this.pup = (this.pup ?? dil) + (dil - (this.pup ?? dil)) * (1 - Math.exp(-dt * (dil < (this.pup ?? dil) ? 5.5 : 1.6))); eyes[0].pup.scale.setScalar(this.pup + Math.sin(performance.now() * 0.0021) * 0.018 + Math.sin(performance.now() * 0.0057) * 0.012); // eng geht schnell, weit langsam, dazu feines Pupillenspiel
      const cl = Math.min(1, cur.blink + Math.max(0, cur.lid)), wd = Math.max(0, -cur.lid), L = uni.uLid.value; for (let i = 0; i < 2; i++) { const sw = schwell[i] || 0, c = Math.max(cl, sw * 0.62), o = 0.10 - wd * 0.30 * (1 - sw) + clamp(pitch, -0.35, 0.6) * 0.55 * (1 - c) + 0.06, a = clamp(o + (1 - o) * c, -0.25, 1) * 0.86, b = c * 0.16 + Math.max(0, cur.smile) * 0.16 - wd * 0.05 - clamp(pitch, 0, 0.5) * 0.15 * (1 - c); if (i) { L.z = a; L.w = b; } else { L.x = a; L.y = b; } }
      uni.uMim.value.set(cur.smile, cur.wide, cur.pucker, cur.sneer); uni.uMin.value.set(cur.browUp, cur.browIn, cur.cry, cur.open); eu.uRot.value = clamp(cur.cry * 0.9 + (schwell[0] + schwell[1]) * 0.3 + (this.rot || 0), 0, 1);
      for (const t of tears) { t.m.visible = cur.cry > 0.3; if (t.m.visible) { t.t = (t.t + dt * 0.4) % 1; const u = t.t; t.m.position.set(t.s * (0.034 + u * 0.007), 1.6600 - u * 0.062, 0.0845 - 0.040 * Math.min(u, 0.15) - 0.0105 * u); } }
      jaw.rotation.x = cur.open * 0.3;
    } };
}

// Körperhaar: Unterarme, Brust, Bauchlinie – jedes Härchen hängt am Skelett der Haut
export function koerperHaar({ fassung, geo, skel, uni, farbe, menge }) {
  const sA = Math.sin(0.7), cA = Math.cos(0.7), arm = (x, y) => { const a = Math.abs(x) - 0.183; return [a * cA + (y - 1.43) * sA, -(a * sA - (y - 1.43) * cA)]; };
  const dicht = (x, y, z) => { const a = Math.abs(x), [qx, qy] = arm(x, y); if (a > 0.26 && qy < -0.2) return qy < -0.6 ? 0 : 0.75 * ss(-qy, 0.25, 0.36) * (1 - 0.8 * ss(-qy, 0.5, 0.58)) * (0.35 + 0.65 * ss(qx, -0.02, 0.02)); if (a < 0.16 && z > 0.04 && y < 1.43) return (fassung ? 1 : 0.32) * (Math.exp(-((a / 0.075) ** 2) - (((y - 1.36) / 0.05) ** 2)) + 0.8 * Math.exp(-((a / 0.012) ** 2)) * ss(1.3 - y, 0, 0.1)); return 0; };
  const st = streuer(fassung, dicht, 0.95, 1.45); let sd = 91; const r = () => { sd = (sd + 0x6D2B79F5) | 0; let t = Math.imul(sd ^ (sd >>> 15), 1 | sd); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, L = [], vi = []; for (let i = 0; L.length < menge && i < menge * 30; i++) { const q = st(r(), r()); if (r() > q.d) continue; const s = Math.sign(q.p.x), a = Math.abs(q.p.x), d = a > 0.26 ? V(s * (0.35 + 0.5 * r()), -0.55, q.p.z > 0 ? 0.35 : -0.3) : V(-q.p.x * 3 + (r() - 0.5) * 0.9, -0.8 + r() * 0.4, 0.1); d.addScaledVector(q.n, -d.dot(q.n)).normalize().addScaledVector(q.n, 0.22 + 0.2 * r()).normalize(); L.push({ p: q.p, d, b: V((r() - 0.5) * 0.5, -0.25, 0).addScaledVector(q.n, -0.12), l: (a > 0.26 ? 0.011 : 0.014) * (0.55 + 0.75 * r()), w: 0.000045 }); vi.push(q.v); }
  const g = haarGeo(L, 2), per = 6, n = L.length * per, si = new Uint16Array(n * 4), sw = new Uint8Array(n * 4), SI = geo.attributes.skinIndex.array, SW = geo.attributes.skinWeight.array; vi.forEach((v, k) => { for (let j = 0; j < per; j++) for (let c = 0; c < 4; c++) { si[(k * per + j) * 4 + c] = SI[v * 4 + c]; sw[(k * per + j) * 4 + c] = SW[v * 4 + c]; } });
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); const m = new THREE.SkinnedMesh(g, haarMaterial(uni, farbe, false, 0.55)); m.bind(skel, new THREE.Matrix4()); m.frustumCulled = false; m.userData.brust = L.map(h => Math.abs(h.p.x) < 0.2); return m;
}

// Bartstoppeln: kurze einzelne Härchen, die mit Haut, Kiefer und Mimik mitgehen
export function stoppeln({ fassung, geo, skel, uni, farbe, maske, menge }) {
  const st = streuer(fassung, maske, 1.52, 1.68); let sd = 17; const r = () => { sd = (sd + 0x6D2B79F5) | 0; let t = Math.imul(sd ^ (sd >>> 15), 1 | sd); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, L = [], vi = [];
  for (let i = 0; L.length < menge && i < menge * 30; i++) { const q = st(r(), r()); if (r() > q.d) continue; const d = V(Math.sign(q.p.x) * 0.25 + (r() - 0.5) * 0.7, -1, 0.1); d.addScaledVector(q.n, -d.dot(q.n)).normalize().addScaledVector(q.n, 0.55 + 0.4 * r()).normalize(); L.push({ p: q.p.addScaledVector(q.n, -0.0002), d, b: V(0, -0.15, 0), l: 0.0011 + 0.0016 * r(), w: 0.000045 }); vi.push(q.v); }
  const g = haarGeo(L, 1), per = 4, n = L.length * per, si = new Uint16Array(n * 4), sw = new Uint8Array(n * 4), SI = geo.attributes.skinIndex.array, SW = geo.attributes.skinWeight.array; vi.forEach((v, k) => { for (let j = 0; j < per; j++) for (let c = 0; c < 4; c++) { si[(k * per + j) * 4 + c] = SI[v * 4 + c]; sw[(k * per + j) * 4 + c] = SW[v * 4 + c]; } });
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); const m = new THREE.SkinnedMesh(g, haarMaterial(uni, farbe, true, 0.7)); m.bind(skel, new THREE.Matrix4()); m.frustumCulled = false; return m;
}
