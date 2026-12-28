// Augen, Wimpern, Brauen, Zähne, Zunge, Tränen und Körperhaar. Die Haut selbst bewegt sich im Shader (haut.js, MIMIK).
import * as THREE from 'three';
import { MIMIK, NOISE } from './haut.js';
import { streuer, lider } from './koerper.js';

export const PIX = { value: 0.0004 }; // halbe Bildpunktgröße in 1 m Abstand
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, ss = THREE.MathUtils.smoothstep;
// Feine Härchen als gebogene Bänder. liste: { p, n, d (Richtung), l (Länge), b (Bogen), w (Breite) }
function haarGeo(liste, S = 3) {
  const n = liste.length, P = new Float32Array(n * (S + 1) * 2 * 3), W = new Float32Array(P.length), T = new Float32Array(P.length), X = new Float32Array(n * (S + 1) * 2 * 2), Ki = new Float32Array(n * (S + 1) * 2), Nw = new Float32Array(P.length), I = []; let o = 0; const q = V(), t = V();
  liste.forEach((h, k) => { for (let i = 0; i <= S; i++) { const u = i / S; q.copy(h.p).addScaledVector(h.d, h.l * u).addScaledVector(h.b, h.l * u * u); t.copy(h.d).addScaledVector(h.b, 2 * u).normalize(); for (let s = -1; s < 2; s += 2) { q.toArray(P, o * 3); h.p.toArray(W, o * 3); t.toArray(T, o * 3); X[o * 2] = s * h.w * (1 - 0.8 * u); X[o * 2 + 1] = (k * 0.618034) % 1; Ki[o] = h.k ?? -1; if (h.n) h.n.toArray(Nw, o * 3); o++; } if (i < S) { const a = o - 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aW', new THREE.BufferAttribute(W, 3)); g.setAttribute('normal', new THREE.BufferAttribute(T, 3)); g.setAttribute('aS', new THREE.BufferAttribute(X, 2)); g.setAttribute('aKi', new THREE.BufferAttribute(Ki, 1)); g.setAttribute('aNw', new THREE.BufferAttribute(Nw, 3)); g.setIndex(I); return g;
}
export function haarMaterial(uni, farbe, mimik = true, k = 1) {
  const m = new THREE.MeshStandardMaterial({ color: farbe, roughness: 0.72, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, uni, { uPix: PIX }); sh.uniforms.uK = { value: k };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 aW, aNw; attribute vec2 aS; attribute float aKi; varying float vQ; uniform float uK,uHemd,uPix; uniform vec2 uZu; varying float vDu,vLa; ${mimik ? MIMIK : ''}`).replace('#include <begin_vertex>', `vec3 transformed=position; vQ=aS.y; vLa=step(.2,fract(max(aKi,0.))); ${mimik ? 'if(aKi>-.5){ vec3 d=kf(aKi,1.), h=position-aW; if(fract(aKi)>.2){ float z=(aW.x>0.?uZu.x:uZu.y)*1.15, c=cos(z), s=sin(z); h=vec3(h.x,h.y*c-h.z*s,h.z*c+h.y*s); transformed=aW+h; } vec3 n1=normalize(aNw+d); transformed+=kf(aKi,0.)+schwell(aW)+(n1-aNw)*dot(h,aNw)-aNw*dot(h,n1-aNw); }' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      { vec3 T=normalize(vNormal), s=normalize(cross(T,normalize(-mvPosition.xyz))+vec3(1e-5)); float wm=-mvPosition.z*uPix*uK, wr=abs(aS.x); float w=max(wr,wm)*sign(aS.x); if(aS.y*.95>wr*2.2/wm+.05 || uK<.6&&(aS.y>1.75+mvPosition.z*.9||uHemd>.5&&abs(aW.x)<.2)) w=0.; /* feiner als ein Bildpunkt: dafür weniger Härchen */ vDu=clamp(wr/wm*1.5,.0,1.); mvPosition.xyz+=s*w; gl_Position=projectionMatrix*mvPosition; vViewPosition=-mvPosition.xyz; vNormal=normalize(cross(s,T)); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vQ,vDu,vLa; uniform float uPov,uK; uniform vec3 uHaut;').replace('#include <color_fragment>', '#include <color_fragment>\n if(uPov>.5&&length(vViewPosition)<.24) discard; diffuseColor.rgb*=.75+.5*vQ; diffuseColor.rgb*=1.-.65*vLa; diffuseColor.rgb=mix(uHaut*.55,diffuseColor.rgb,uK<.6?vDu*.9:.52+.48*max(vDu,vLa*.6));'); };
  return m;
}

// Augenbrauen: jedes Härchen einzeln gezeichnet, spitz zulaufend. Innen wächst es nach oben, in der Mitte laufen obere und untere
// Reihe aufeinander zu, außen liegt alles flach zur Schläfe. R = Härchen, G = weicher Schatten darunter.
export function brauen(alt, { dicke = 0.6, bogen = 0.35, dicht = 0.75 }) {
  const W = 1024, H = 576, cv = alt?.image || document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'), X = m => m / 0.064 * W, Y = m => H - (m - 1.668) / 0.036 * H; let sd = 77; const r = () => { sd = (sd + 0x6D2B79F5) | 0; let t = Math.imul(sd ^ (sd >>> 15), 1 | sd); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, no = () => (r() + r() + r()) * 2 / 3 - 1;
  c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'lighter';
  const mitte = u => [0.0105 + 0.0480 * u, 1.6838 + (0.0050 + 0.0032 * bogen) * Math.sin(Math.min(1, u / 0.68) * 1.5708) - (0.0070 + 0.0035 * bogen) * Math.max(0, (u - 0.62) / 0.38) ** 1.6], halb = u => (0.0030 + 0.0020 * dicke) * (0.72 + 0.28 * ss(u, 0, 0.12)) * (1 - 0.72 * Math.max(0, (u - 0.45) / 0.55) ** 1.4);
  { const g = document.createElement('canvas'); g.width = W; g.height = H; const q = g.getContext('2d'); q.filter = 'blur(13px)'; q.fillStyle = 'rgba(0,255,0,.62)'; q.beginPath(); for (let i = 0; i <= 30; i++) { const u = 0.04 + 0.92 * i / 30, m = mitte(u); q.lineTo(X(m[0]), Y(m[1] + halb(u) * 0.72)); } for (let i = 30; i >= 0; i--) { const u = 0.04 + 0.92 * i / 30, m = mitte(u); q.lineTo(X(m[0]), Y(m[1] - halb(u) * 0.72)); } q.fill(); c.drawImage(g, 0, 0); }
  const n = Math.round(230 + 420 * dicht); for (let i = 0; i < n; i++) { let u = r() ** 0.92; const v = no() * 1.02, m = mitte(u), h = halb(u), kante = Math.abs(v); if (r() < kante ** 4 * 0.6 || u < 0.10 && r() > 0.45 + 5 * u) continue; const x = m[0], y = m[1] + v * h, ein = 1 - ss(u, 0.03, 0.30), aus = ss(u, 0.55, 0.95), neig = lerpW(lerpW(0.62 - v * 0.62, 1.32 + 0.10 * r(), ein), -0.42 - 0.35 * bogen * 0.5 - v * 0.12, aus) + no() * 0.16, l = (0.0050 + 0.0028 * r()) * (1 - 0.30 * aus) * (1 - 0.25 * ein), kr = -(0.55 + 0.5 * r()) * (1 - aus * 0.7) * (v > 0.2 ? 0.7 : 1); const N = 7, L = [], R = []; let px = x - Math.cos(neig) * l * 0.35, py = y - Math.sin(neig) * l * 0.35, a = neig; const b0 = (0.000050 + 0.000032 * r()) * (0.85 + 0.35 * dicke); for (let k = 0; k <= N; k++) { const t = k / N, w = b0 * (t < 0.15 ? 0.6 + 2.7 * t : 1) * (1 - t ** 1.7) + 0.000008; L.push([X(px - Math.sin(a) * w), Y(py + Math.cos(a) * w)]); R.push([X(px + Math.sin(a) * w), Y(py - Math.cos(a) * w)]); a += kr / N; px += Math.cos(a) * l / N; py += Math.sin(a) * l / N; } c.fillStyle = `rgba(255,0,0,${(0.42 + 0.45 * r()) * (1 - 0.35 * kante * kante)})`; c.beginPath(); for (const p of L) c.lineTo(...p); for (const p of R.reverse()) c.lineTo(...p); c.fill(); }
  const t = alt || new THREE.CanvasTexture(cv); t.flipY = true; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t;
}
const lerpW = (a, b, t) => a + (b - a) * t;

export function baueGesicht({ head, headC, form, uni, C, mimik }) {
  const g = new THREE.Group(); g.position.copy(headC).negate(); head.add(g);
  let sd = 7; const r = () => { sd = (sd + 0x6D2B79F5) | 0; let t = Math.imul(sd ^ (sd >>> 15), 1 | sd); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const hairM = haarMaterial(uni, 0x2a1a10);
  // ── Augen ──
  const eyes = [], iris = new THREE.Color(C.iris || 0x4c646a), eu = { uPup: { value: 0.0022 }, uIris: { value: iris }, uRot: { value: 0 }, uN3: uni.uN3, uZu: { value: new THREE.Vector2() } };
  const eg = new THREE.SphereGeometry(1, 40, 28); eg.rotateX(Math.PI / 2); { const p = eg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), th = Math.acos(clamp(z, -1, 1)), R = 0.0132 + 0.00102 * (z > 0 ? 1 - ss(th, 0.20, 0.47) : 0); p.setXYZ(i, x * R, y * R, z * R); } eg.computeVertexNormals(); }
  for (const s of [1, -1]) {
    const e = new THREE.Group(); e.scale.setScalar(1.118); g.add(e); const ball = new THREE.Group(); e.add(ball);
    const M = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.06 });
    M.onBeforeCompile = sh => { Object.assign(sh.uniforms, eu); sh.uniforms.uS = { value: s };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO, vKam;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vO=position; vKam=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO,vKam; uniform float uPup,uRot,uS; uniform vec3 uIris; uniform vec2 uZu; float gI=0.; ${NOISE}`)
        .replace('#include <color_fragment>', `{ vec3 V=normalize(vKam-vO); float rho=length(vO.xy); vec3 N=normalize(vO);
          // Lederhaut: gelblich zum Rand, feine Äderchen zu den Winkeln hin
          vec3 sc=mix(vec3(.60,.565,.53),vec3(.46,.34,.29),smoothstep(.0070,.0125,rho)); float ad=1.-abs(2.*nt(vO*vec3(34.,70.,34.)+.3).b-1.)*9.; float a2=1.-abs(2.*nt(vO*vec3(90.,150.,90.)+.6).b-1.)*7.; sc=mix(sc,vec3(.44,.07,.05),clamp(max(ad,0.)*.45+max(a2,0.)*.25,0.,1.)*smoothstep(.0058,.0110,abs(vO.x))*(.30+uRot)); sc=mix(sc,vec3(.5,.18,.15),uRot*.35);
          // Hornhaut bricht den Blick auf die tiefer liegende Iris
          vec3 R=refract(-V,normalize(mix(N,vec3(0.,0.,1.),.35)),.75); float t=(.0108-vO.z)/min(R.z,-.15); vec2 q=(vO+R*t).xy; float ri=length(q), an=atan(q.y,q.x); vec2 di=q/max(ri,1e-5);
          float f1=nt(vec3(di*2.2,ri*9.)).b, f2=nt(vec3(di*6.1+.4,ri*22.)).r, f3=nt(vec3(di*.9,ri*40.+.2)).b; float kr=smoothstep(uPup,uPup+.0014,ri), bo=.0054; vec3 ic=uIris*(.42+1.25*f1*f1+.55*f2*f1); ic=mix(ic*vec3(1.45,1.05,.62),ic,smoothstep(.0002,.0015+.0007*f3,ri-uPup)); ic*=.55+.45*kr; ic*=1.-.72*smoothstep(bo*.78,bo,ri); float pu=smoothstep(uPup-.00016,uPup+.00014,ri+(.5-f2)*.00022);
          vec3 co=mix(vec3(.004),ic,pu); float lim=smoothstep(.0060,.0049,rho); gI=lim; diffuseColor.rgb=mix(sc,co,lim); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.35,exp(-pow((rho-.0055)/.0006,2.))*.55);
          float zu=uS>0.?uZu.x:uZu.y, sch=smoothstep(.0066,.0010,vO.y+zu*.006); float ra=smoothstep(.0125,.0075,abs(vO.x)); diffuseColor.rgb*=mix(.30,1.,sch)*mix(.45,1.,ra)*mix(.75,1.,smoothstep(-.0056,-.0028,vO.y)); }`)
        .replace('#include <normal_fragment_maps>', 'vec3 nK=normal; { vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition); float h=nt(vO*60.).b*.00003*(1.-gI); vec2 dh=vec2(dFdx(h),dFdy(h)); vec3 R1=cross(dy,normal),R2=cross(normal,dx); float fd=dot(dx,R1); if(abs(fd)>0.) normal=normalize(normal-(dh.x*R1+dh.y*R2)/fd+vec3(1e-6)); }')
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectSpecular*=mix(.30,.75,smoothstep(.0066,.0,vO.y)); reflectedLight.directSpecular*=.7;'); };
    ball.add(new THREE.Mesh(eg, M)); eyes.push({ g: ball, e, pup: { scale: { setScalar: v => { eu.uPup.value = 0.00188 * v; } } } });
  }
  // ── Wimpern, Brauen, Tränenrand: wachsen auf den Punkten des Gesichts und gehen mit jeder Mimik mit ──
  const hm = new THREE.Mesh(new THREE.BufferGeometry(), hairM); hm.frustumCulled = false; g.add(hm); const wasserM = new THREE.MeshStandardMaterial({ color: 0x8a6a60, roughness: 0.03, transparent: true, opacity: 0.3 });
  const haare = f => { sd = 7; const H = [], frau = f.w.frau, Li = lider(f);
    eyes.forEach((e, i) => e.e.position.fromArray(f.augen[i]));
    for (const [k, L] of Object.entries(Li)) { const s = k[0] === 'L' ? 1 : -1, ob = k[1] === 'o', mitte = eyes[s > 0 ? 0 : 1].e.position, n = Math.round((ob ? 150 : 70) * (1 + frau * 0.4)); for (let i = 0; i < n; i++) { const u = 0.04 + r() * 0.95, q = u * (L.length - 1), a = Math.min(L.length - 2, q | 0), t = q - a, A = L[a], B = L[a + 1], p = A.p.clone().lerp(B.p, t), o = p.clone().sub(mitte).normalize(), d = ob ? V(o.x * 1.1 + s * 0.35 * (u - 0.35) + (r() - 0.5) * 0.2, -0.22, o.z).normalize() : V(o.x + s * 0.3 * (u - 0.4) + (r() - 0.5) * 0.3, -0.62, o.z * 0.9).normalize(), l = ob ? (0.0058 + 0.0030 * Math.sin(u * 3.0) + 0.0010 * u) * (0.7 + 0.4 * r()) * (1 + 0.2 * frau) : 0.0036 * (0.6 + 0.6 * r()); H.push({ p, d, b: V(0, ob ? 0.85 : -0.1, 0), l: ob ? l * 0.60 : l, w: ob ? 0.000052 : 0.00004, k: (t < 0.5 ? A.i : B.i) + (ob ? 0.4 : 0), n: o }); } }
    uni.tBrau.value = brauen(uni.tBrau.value, { dicke: C.dna?.brauD ?? (frau > 0.5 ? 0.35 : 0.85), bogen: C.dna?.brauB ?? (frau > 0.5 ? 0.6 : 0.15), dicht: C.dna?.brauM ?? (frau > 0.5 ? 0.65 : 0.95) });
    hm.geometry.dispose(); hm.geometry = haarGeo(H); };
  haare(form);
  const tears = [1, -1].map(s => { const t = new THREE.Mesh(new THREE.SphereGeometry(0.0014, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.02, transparent: true, opacity: 0.4 })); t.scale.set(0.9, 1.7, 0.5); t.visible = false; g.add(t); return { m: t, s, t: s > 0 ? 0 : 0.5 }; });
  g.traverse(o => { o.castShadow = false; o.receiveShadow = true; });

  const schwell = [0, 0], st = { blink: 0, open: 0, smile: 0, wide: 0, up: 0, lid: 0, browIn: 0, browUp: 0, pucker: 0, sneer: 0, cry: 0 }, cur = { ...st }, lip0 = uni.uLip.value.clone(), dummy = { color: uni.uLip.value }, schief = [0.9 + 0.2 * Math.random(), 0.9 + 0.2 * Math.random(), 0.92 + 0.16 * Math.random()];
  const zeige = { get visible() { return g.visible; }, set visible(v) { g.visible = v; }, fern(w) { const a = w < 26; if (hm.visible !== a) { hm.visible = a; for (const o of eyes) o.e.visible = a; } } }; /* Augen und Wimpern sind auf 26 m kleiner als ein Bildpunkt */ let takt = 0;
  return { lippen: [dummy], lippenF: [lip0], target: st, cur, gruppe: zeige, schwell, lids: [], eyes, augeU: eu, hair: hairM, haare, mimik, selten: 1,
    update(dt, yaw, pitch, dil) {
      const k = 1 - Math.exp(-dt * 14); for (const n in st) if (n !== 'blink') cur[n] += (st[n] - cur[n]) * k; cur.blink = st.blink;
      eyes.forEach((e, i) => { e.g.rotation.set(pitch, yaw + (i ? 0.03 : -0.03), 0, 'YXZ'); }); this.pup = (this.pup ?? dil) + (dil - (this.pup ?? dil)) * (1 - Math.exp(-dt * (dil < (this.pup ?? dil) ? 5.5 : 1.6))); eyes[0].pup.scale.setScalar(this.pup + Math.sin(performance.now() * 0.0021) * 0.018 + Math.sin(performance.now() * 0.0057) * 0.012); // eng geht schnell, weit langsam, dazu feines Pupillenspiel
      const cl = Math.min(1, cur.blink + Math.max(0, cur.lid)), wd = Math.max(0, -cur.lid), M = mimik, E = M.w, S = (n, x, y) => { if (x) M.set(n + '_L', x); if ((y ?? x)) M.set(n + '_R', y ?? x); }; E.fill(0);
      const lach = Math.max(0, cur.smile), trau = Math.max(0, -cur.smile), bu = Math.max(0, cur.browUp), bz = Math.max(0, cur.browIn) + Math.max(0, -cur.browUp) * 0.6, [a0, a1, a2] = schief, sn = Math.max(0, cur.sneer), cr = Math.max(0, cur.cry), of = clamp(cur.open, 0, 1.2);
      const zu = [0, 1].map(i => clamp(Math.max(cl, (schwell[i] || 0) * 0.62), 0, 1)); S('eyeBlink', zu[0], zu[1]); S('eyeWide', wd * 0.9 * (1 - zu[0]), wd * 0.9 * (1 - zu[1])); eu.uZu.value.set(zu[0], zu[1]); uni.uZu.value.set(zu[0], zu[1]); S('eyeSquint', lach * 0.35 + cr * 0.5 + sn * 0.25);
      S('eyeLookDown', clamp(pitch / 0.5, 0, 1) * (1 - cl)); S('eyeLookUp', clamp(-pitch / 0.45, 0, 1) * (1 - cl)); { const y = clamp(yaw / 0.6, -1, 1); M.set(y > 0 ? 'eyeLookOut_L' : 'eyeLookIn_L', Math.abs(y)); M.set(y > 0 ? 'eyeLookIn_R' : 'eyeLookOut_R', Math.abs(y)); }
      S('mouthSmile', lach * 0.85 * a0, lach * 0.85 * a1); S('cheekSquint', lach * 0.5); S('mouthDimple', lach * 0.25 * a1, lach * 0.25 * a0); S('mouthUpperUp', lach * 0.12 + sn * 0.75 * a1, lach * 0.12 + sn * 0.75 * a0); S('mouthFrown', trau * 0.9 * a1 + cr * 0.55, trau * 0.9 * a0 + cr * 0.55); S('mouthStretch', Math.max(0, cur.wide) * 0.7 + sn * 0.2); S('noseSneer', sn * 0.9 * a0, sn * 0.9 * a1);
      M.set('mouthPucker', Math.max(0, cur.pucker) * 0.75 + Math.max(0, -cur.wide) * 0.4); M.set('mouthFunnel', Math.max(0, cur.pucker) * 0.25); M.set('jawOpen', of * 0.62 + sn * 0.06); S('mouthLowerDown', of * 0.12 + sn * 0.25); M.set('mouthShrugLower', cr * 0.45 + trau * 0.25);
      S('browInnerUp', bu * 0.75 + cr * 0.85); S('browOuterUp', bu * 0.8 * a0, bu * 0.8 * a1); S('browDown', bz * 0.95 * a2, bz * 0.95);
      this.takt = (this.takt || 0) + 1; if (this.takt % this.selten === 0) M.male();
      uni.uMim.value.set(cur.smile, cur.wide, cur.pucker, cur.sneer); uni.uMin.value.set(cur.browUp, cur.browIn, cur.cry, cur.open); eu.uRot.value = clamp(cur.cry * 0.9 + (schwell[0] + schwell[1]) * 0.3 + (this.rot || 0), 0, 1);
      for (const t of tears) { t.m.visible = cur.cry > 0.3; if (t.m.visible) { t.t = (t.t + dt * 0.4) % 1; const u = t.t; t.m.position.set(t.s * (0.036 + u * 0.009), 1.6580 - u * 0.060, 0.0880 - 0.012 * u - 0.035 * u * u); } }
    } };
}

// Körperhaar: Unterarme, Brust, Bauchlinie – jedes Härchen hängt am Skelett der Haut
export function koerperHaar({ form, dichte0 = 1, geo, skel, uni, farbe, menge }) {
  const sA = Math.sin(0.7), cA = Math.cos(0.7), arm = (x, y) => { const a = Math.abs(x) - 0.183; return [a * cA + (y - 1.43) * sA, -(a * sA - (y - 1.43) * cA)]; };
  const dicht = (x, y, z) => { const a = Math.abs(x), [qx, qy] = arm(x, y); if (a > 0.26 && qy < -0.2) return qy < -0.6 ? 0 : 0.75 * ss(-qy, 0.25, 0.36) * (1 - 0.8 * ss(-qy, 0.5, 0.58)) * (0.35 + 0.65 * ss(qx, -0.02, 0.02)); if (a < 0.16 && z > 0.04 && y < 1.43) return dichte0 * (Math.exp(-((a / 0.075) ** 2) - (((y - 1.36) / 0.05) ** 2)) + 0.8 * Math.exp(-((a / 0.012) ** 2)) * ss(1.3 - y, 0, 0.1)); return 0; };
  const st = streuer(form, dicht, 0.95, 1.45); let sd = 91; const r = () => { sd = (sd + 0x6D2B79F5) | 0; let t = Math.imul(sd ^ (sd >>> 15), 1 | sd); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, L = [], vi = []; for (let i = 0; L.length < menge && i < menge * 30; i++) { const q = st(r(), r()); if (r() > q.d) continue; const s = Math.sign(q.p.x), a = Math.abs(q.p.x), d = a > 0.26 ? V(s * (0.35 + 0.5 * r()), -0.55, q.p.z > 0 ? 0.35 : -0.3) : V(-q.p.x * 3 + (r() - 0.5) * 0.9, -0.8 + r() * 0.4, 0.1); d.addScaledVector(q.n, -d.dot(q.n)).normalize().addScaledVector(q.n, 0.22 + 0.2 * r()).normalize(); L.push({ p: q.p, d, b: V((r() - 0.5) * 0.5, -0.25, 0).addScaledVector(q.n, -0.12), l: (a > 0.26 ? 0.011 : 0.014) * (0.55 + 0.75 * r()), w: 0.000045 }); vi.push(q.v); }
  const g = haarGeo(L, 2), per = 6, n = L.length * per, si = new Uint16Array(n * 4), sw = new Uint8Array(n * 4), SI = geo.attributes.skinIndex.array, SW = geo.attributes.skinWeight.array; vi.forEach((v, k) => { for (let j = 0; j < per; j++) for (let c = 0; c < 4; c++) { si[(k * per + j) * 4 + c] = SI[v * 4 + c]; sw[(k * per + j) * 4 + c] = SW[v * 4 + c]; } });
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); const m = new THREE.SkinnedMesh(g, haarMaterial(uni, farbe, false, 0.55)); m.bind(skel, new THREE.Matrix4()); m.frustumCulled = false; m.userData.brust = L.map(h => Math.abs(h.p.x) < 0.2); return m;
}

// Bartstoppeln: kurze einzelne Härchen, die mit Haut, Kiefer und Mimik mitgehen
export function stoppeln({ form, geo, skel, uni, farbe, maske, menge }) {
  const st = streuer(form, maske, 1.52, 1.68); let sd = 17; const r = () => { sd = (sd + 0x6D2B79F5) | 0; let t = Math.imul(sd ^ (sd >>> 15), 1 | sd); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, L = [], vi = [];
  for (let i = 0; L.length < menge && i < menge * 30; i++) { const q = st(r(), r()); if (r() > q.d) continue; const d = V(Math.sign(q.p.x) * 0.25 + (r() - 0.5) * 0.7, -1, 0.1); d.addScaledVector(q.n, -d.dot(q.n)).normalize().addScaledVector(q.n, 0.55 + 0.4 * r()).normalize(); L.push({ p: q.p.addScaledVector(q.n, -0.0002), d, b: V(0, -0.15, 0), l: 0.0011 + 0.0016 * r(), w: 0.000045, k: q.k, n: q.n }); vi.push(q.v); }
  const g = haarGeo(L, 1), per = 4, n = L.length * per, si = new Uint16Array(n * 4), sw = new Uint8Array(n * 4), SI = geo.attributes.skinIndex.array, SW = geo.attributes.skinWeight.array; vi.forEach((v, k) => { for (let j = 0; j < per; j++) for (let c = 0; c < 4; c++) { si[(k * per + j) * 4 + c] = SI[v * 4 + c]; sw[(k * per + j) * 4 + c] = SW[v * 4 + c]; } });
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); const m = new THREE.SkinnedMesh(g, haarMaterial(uni, farbe, true, 0.7)); m.bind(skel, new THREE.Matrix4()); m.frustumCulled = false; return m;
}
