// Szene, Requisiten, Kollision und Wegfindung.
import * as THREE from 'three';
import { Body } from './physics.js';
import { buildParcours } from './parcours.js';
import { buildSwords } from './sword.js';

export const lam = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true, ...o });
export const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const BOUND = { x0: -7.6, x1: 7.6, z0: -7.6, z1: 22.6 };

export function buildWorld(scene, phys) {
  const W = { props: [], spots: {}, phys, scene, wind: new THREE.Vector3(), rain: 0, sunDir: new THREE.Vector3(9, 8.5, 8).normalize() };
  scene.fog = new THREE.Fog(0xf0cfa8, 26, 95);
  // Himmel
  const sky = new THREE.Mesh(new THREE.SphereGeometry(120, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uR: { value: 0 } }, vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float uR; varying vec3 p; void main(){ float h=p.y; vec3 c=mix(vec3(.97,.77,.56),vec3(.55,.76,.80),smoothstep(0.,.32,h)); c=mix(c,vec3(.22,.48,.64),smoothstep(.25,.95,h)); vec3 s=normalize(vec3(.62,.36,.55)); float d=max(dot(p,s),0.); c+=vec3(1.,.72,.4)*(pow(d,220.)*1.4+pow(d,9.)*.22)*(1.-uR); c=mix(c,vec3(.5,.55,.58)*(.75+.4*h),uR*.85); gl_FragColor=vec4(c,1.); #include <tonemapping_fragment>\n #include <colorspace_fragment>\n }' }));
  sky.material.fragmentShader = sky.material.fragmentShader.replace('#include <tonemapping_fragment>', '\n#include <tonemapping_fragment>'); sky.renderOrder = -1; scene.add(sky); W.sky = sky;
  W.hemi = new THREE.HemisphereLight(0xcfe6ee, 0x8a7a58, 1.35); scene.add(W.hemi);
  const sun = W.sun = new THREE.DirectionalLight(0xffdfb0, 3.1); sun.position.set(9, 8.5, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 10, bottom: -10, near: 1, far: 34 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.025; scene.add(sun, sun.target);

  // Boden: Wiese + Sportplatz
  const grass = new THREE.Mesh(new THREE.CircleGeometry(100, 40), lam(0x8fa352)); grass.rotation.x = -Math.PI / 2; grass.position.y = -0.03; grass.receiveShadow = true; scene.add(grass);
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const g = cv.getContext('2d'), sc = 1024 / 16;
  g.fillStyle = '#3d7f86'; g.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 5000; i++) { g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,.03)' : 'rgba(0,20,30,.05)'; const s = 2 + rnd() * 5; g.fillRect(rnd() * 1024, rnd() * 1024, s, s); }
  g.strokeStyle = '#f1e7d2'; g.lineWidth = 5; g.strokeRect(0.6 * sc, 0.6 * sc, 14.8 * sc, 14.8 * sc); g.fillStyle = '#d98e4a'; g.beginPath(); g.arc(512, 512, 1.8 * sc, 0, 7); g.fill(); g.beginPath(); g.arc(512, 512, 1.8 * sc, 0, 7); g.stroke(); g.beginPath(); g.moveTo(0.6 * sc, 512); g.lineTo(512 - 1.8 * sc, 512); g.moveTo(512 + 1.8 * sc, 512); g.lineTo(15.4 * sc, 512); g.stroke();
  for (let i = 0; i < 26; i++) { let x = rnd() * 1024, y = rnd() * 1024; g.strokeStyle = 'rgba(15,40,46,.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) g.lineTo(x += (rnd() - 0.5) * 60, y += (rnd() - 0.5) * 60); g.stroke(); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const court = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 })); court.rotation.x = -Math.PI / 2; court.receiveShadow = true; scene.add(court);
  const add = (m, x, y, z, sh = true) => { m.position.set(x, y, z); m.castShadow = sh; m.receiveShadow = true; scene.add(m); return m; };

  // Hecken als Begrenzung
  const hedge = lam(0x56793a); const hed = (x, z, w, d) => { const n = Math.ceil(Math.max(w, d) / 1.1); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5, m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), hedge), p = m.geometry.attributes.position; for (let k = 0; k < p.count; k++) p.setY(k, Math.max(-0.5, p.getY(k))); m.scale.set(1.1, 0.95 + rnd() * 0.25, 1); m.rotation.y = rnd() * 6; add(m, x + (w > d ? t * w : 0), 0.45, z + (d > w ? t * d : 0)); } phys.addStatic([x, 0.5, z], [w / 2, 0.5, d / 2], { tag: 'hecke', walk: false }); };
  hed(-8.4, 0, 0.9, 17); hed(8.4, 0, 0.9, 17); hed(0, -8.4, 17, 0.9);
  hed(-8.4, 16.4, 0.9, 15); hed(8.4, 16.4, 0.9, 15); hed(0, 24.1, 17, 0.9);
  // Bäume, Hügel, Laternen
  const trunk = lam(0x7a5638), leafs = [0x7d9a3f, 0xa9a444, 0x5f8a45, 0xc98a3a].map(c => lam(c));
  const tree = (x, z, s) => { const t = new THREE.Group(); const a = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 2.2, 6), trunk); a.position.y = 1.1; a.castShadow = true; t.add(a); for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95 - i * 0.12, 0), leafs[(rnd() * 4) | 0]); l.position.set((rnd() - 0.5) * 1.3, 2.3 + i * 0.5, (rnd() - 0.5) * 1.3); l.rotation.set(rnd() * 3, rnd() * 3, 0); l.castShadow = true; t.add(l); } t.position.set(x, 0, z); t.scale.setScalar(s); scene.add(t); };
  [[-10.5, -9, 1.5], [-6, -11, 1.8], [-1, -12.5, 1.6], [4.5, -11.5, 2], [10.5, -9.5, 1.6], [11.5, -3, 1.5], [12, 4, 1.8], [-11, -2.5, 1.7], [-11.5, 4, 1.5], [-15, -14, 2.2], [15, -15, 2.4], [0, -19, 2.6], [-20, 2, 2.4], [20, 1, 2.3], [-11.5, 13, 1.8], [11.6, 14, 1.9], [-12, 21, 1.6], [12.5, 22, 1.7], [-5, 27.5, 1.9], [3.5, 28, 1.7], [10, 27, 2]].forEach(a => tree(...a));
  for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28, m = new THREE.Mesh(new THREE.ConeGeometry(18 + rnd() * 12, 7 + rnd() * 9, 7), lam(i % 2 ? 0x7f9a5a : 0x93a667)); m.position.set(Math.cos(a) * 75, -0.5, Math.sin(a) * 75); m.rotation.y = rnd() * 3; scene.add(m); }

  // Kletterblock (2,2 m) und kleiner Block (1,1 m)
  const conc = lam(0xd8c9ac), concT = lam(0xc4b08c), wood = lam(0xb98550), woodD = lam(0x93663a), metal = lam(0x4d5a60, { roughness: 0.5, metalness: 0.4 });
  W.fades = [];
  const block = (x, z, hx, hz, H, name, holds) => {
    const conc = lam(0xd8c9ac, { transparent: true }), concT = lam(0xc4b08c, { transparent: true }); W.fades.push({ m: [conc, concT], o: 1, x, z, hx, hz, H });
    add(box(hx * 2, H - 0.08, hz * 2, conc), x, (H - 0.08) / 2, z); add(box(hx * 2 + 0.06, 0.08, hz * 2 + 0.06, concT), x, H - 0.04, z);
    phys.addStatic([x, H / 2, z], [hx, H / 2, hz], { tag: name });
    if (holds) for (let i = 0; i < 16; i++) { const h = new THREE.Mesh(new THREE.DodecahedronGeometry(0.05 + rnd() * 0.035, 0), lam([0xd8452f, 0xe0a52e, 0xf1e7d2, 0x2f6f9a][i % 4])); h.scale.z = 0.55; add(h, x + (rnd() - 0.5) * hx * 1.8, 0.35 + rnd() * (H - 0.6), z + hz + 0.01); }
    W.spots[name] = { type: 'climb', H, x, zFace: z + hz, hx, hz, pos: new THREE.Vector3(x, 0, z + hz), yaw: Math.PI, top: new THREE.Vector3(x, H, z) };
  };
  block(-0.5, -6, 2.1, 1.1, 2.2, 'turm', true); block(5.4, -5, 1.1, 1.1, 1.1, 'block', false);

  // Trinkbrunnen
  { const x = -4.9, z = -4.6, gr = new THREE.Group(), st = lam(0x8d989a); const a = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.19, 0.86, 8), st); a.position.y = 0.43; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.16, 0.13, 10), st); b.position.y = 0.92; const w = new THREE.Mesh(new THREE.CircleGeometry(0.2, 10), new THREE.MeshStandardMaterial({ color: 0x6fc3d2, roughness: 0.1 })); w.rotation.x = -Math.PI / 2; w.position.y = 0.987; const s = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.09, 6), metal); s.position.set(0, 1.02, -0.1); const k = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.02, 8), lam(0xd8452f)); k.rotation.x = Math.PI / 2; k.position.set(-0.13, 0.9, 0.205); gr.add(a, b, w, s, k); gr.traverse(o => { o.castShadow = o.receiveShadow = true; }); gr.position.set(x, 0, z); scene.add(gr);
    const water = new THREE.InstancedMesh(new THREE.SphereGeometry(0.011, 5, 4), new THREE.MeshStandardMaterial({ color: 0xa9e2ee, roughness: 0.1 }), 14); water.position.set(x, 1.06, z); water.visible = false; water.frustumCulled = false; scene.add(water); W.water = water;
    phys.addStatic([x, 0.49, z], [0.2, 0.49, 0.2], { tag: 'brunnen', walk: false }); W.spots.brunnen = { pos: new THREE.Vector3(x, 0, z + 0.5), yaw: Math.PI, look: new THREE.Vector3(x, 1.08, z), button: new THREE.Vector3(x - 0.13, 0.9, z + 0.25) }; }
  // Tisch
  { const x = 4.1, z = 1.6; add(box(1.3, 0.05, 0.75, wood), x, 0.755, z); for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(box(0.06, 0.73, 0.06, woodD), x + i * 0.58, 0.365, z + j * 0.31); phys.addStatic([x, 0.755, z], [0.65, 0.025, 0.375], { tag: 'tisch', walk: false }); phys.addStatic([x, 0.35, z], [0.6, 0.35, 0.3], { tag: 'tisch', walk: false }); W.spots.tisch = { x, z, y: 0.78 }; }
  // Bank (Blick zur Platzmitte, +X)
  { const x = -6, z = 1.4; for (const dx of [-0.13, 0, 0.13]) add(box(0.11, 0.045, 1.7, wood), x + dx, 0.43, z); for (const y of [0.63, 0.77]) add(box(0.035, 0.1, 1.7, wood), x - 0.24, y, z).rotation.z = 0.12; for (const s of [-0.7, 0.7]) { add(box(0.42, 0.42, 0.06, metal), x - 0.02, 0.2, z + s); add(box(0.04, 0.45, 0.06, metal), x - 0.27, 0.62, z + s); } phys.addStatic([x, 0.225, z], [0.21, 0.225, 0.85], { tag: 'bank', walk: false }); phys.addStatic([x - 0.27, 0.62, z], [0.03, 0.22, 0.85], { tag: 'bank', walk: false }); W.spots.bank = { pos: new THREE.Vector3(x + 0.3, 0, z), yaw: Math.PI / 2, seat: 0.45 }; }
  // Matte
  { const x = 5.6, z = 5; add(box(0.95, 0.12, 2.1, lam(0xd8573f)), x, 0.06, z); add(box(0.6, 0.08, 0.32, lam(0xf1e7d2)), x, 0.16, z - 0.82); phys.addStatic([x, 0.06, z], [0.475, 0.06, 1.05], { tag: 'matte', block: false }); W.spots.matte = { pos: new THREE.Vector3(x, 0.12, z - 0.02), yaw: 0, enter: new THREE.Vector3(x, 0, z + 0.3) }; }
  // Radio
  { const r = new THREE.Group(), x = -5.6, z = 5.4; add(box(0.5, 0.42, 0.4, woodD), x, 0.21, z); r.add(box(0.44, 0.24, 0.14, lam(0x2c3438))); for (const s of [-1, 1]) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 12), lam(0xe0a52e)); sp.rotation.x = Math.PI / 2; sp.position.set(s * 0.12, -0.02, 0.075); r.add(sp); } const h = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.012, 5, 10, Math.PI), metal); h.position.y = 0.11; r.add(h); r.traverse(o => { o.castShadow = true; }); r.position.set(x, 0.54, z); r.rotation.y = Math.PI * 0.75; scene.add(r); W.radio = r; W.spots.radio = { pos: new THREE.Vector3(x + 1.5, 0, z - 1.4), look: new THREE.Vector3(x, 0.5, z), yaw: Math.PI * 0.75 }; phys.addStatic([x, 0.33, z], [0.27, 0.33, 0.22], { tag: 'radio', walk: false }); }

  buildParcours(W, scene, phys); buildSwords(W, scene, phys);
  // ── bewegliche Dinge ──
  const corners = (h, r) => { const o = []; for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) o.push([i * (h[0] - r), j * (h[1] - r), k * (h[2] - r), r]); return o; };
  const prop = (kind, mesh, o) => { mesh.traverse(m => { m.castShadow = m.receiveShadow = true; }); scene.add(mesh); const b = phys.add(new Body({ name: kind, canSleep: true, ...o })); b.mesh = mesh; b.kind = kind; b.home = { p: b.p.clone(), q: b.q.clone() }; if (o.small) b.small = true; W.props.push(b); return b; };
  const crate = (x, y, z, r = 0) => { const g = new THREE.Group(); g.add(box(0.5, 0.5, 0.5, wood)); for (const s of [-1, 1]) for (const a of [-1, 1]) { const p = box(0.52, 0.07, 0.03, woodD); p.position.set(0, a * 0.215, s * 0.25); g.add(p); const q = box(0.03, 0.07, 0.52, woodD); q.position.set(s * 0.25, a * 0.215, 0); g.add(q); const v = box(0.07, 0.4, 0.03, woodD); v.position.set(a * 0.22, 0, s * 0.25); g.add(v); } for (const s of [-1, 1]) { const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.22, 7), metal); bar.rotation.x = Math.PI / 2; bar.position.set(s * 0.292, 0.1, 0); g.add(bar); for (const e of [-1, 1]) { const m = box(0.045, 0.026, 0.026, metal); m.position.set(s * 0.272, 0.1, e * 0.1); g.add(m); } } const H = [0.26, 0.26, 0.26]; const cb = prop('kiste', g, { pos: [x, y, z], quat: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r), half: H, mass: 13, spheres: corners(H, 0.03), box: true, friction: 0.75 }); cb.handles = { x: 0.292, y: 0.1, l: 0.095, r: 0.0125 }; return cb; };
  W.crates = [crate(2.1, 0.26, -1.9, 0.3), crate(2.15, 0.78, -1.92, 0.5), crate(2.9, 0.26, -1.5, -0.2)];
  { const h = 0.36, g = new THREE.Group(); g.add(box(h * 2 - 0.03, h * 2 - 0.03, h * 2 - 0.03, lam(0x9a7a50))); for (const a of [-1, 1]) for (const c of [-1, 1]) { for (const [w, y, d, x, yy, z] of [[0.08, h * 2, 0.08, a * (h - 0.04), 0, c * (h - 0.04)], [h * 2, 0.08, 0.08, 0, a * (h - 0.04), c * (h - 0.04)], [0.08, 0.08, h * 2, a * (h - 0.04), c * (h - 0.04), 0]]) { const m = box(w, y, d, woodD); m.position.set(x, yy, z); g.add(m); } } const H = [h, h, h]; W.heavy = prop('schwere kiste', g, { pos: [-3.3, h, 3.4], half: H, mass: 48, spheres: corners(H, 0.03), box: true, friction: 0.62 }); }
  { const s = new THREE.IcosahedronGeometry(0.13, 1), c = [], p = s.attributes.position; for (let i = 0; i < p.count; i += 3) { const d = (i / 3) % 4 === 0 ? [0.12, 0.13, 0.15] : [0.93, 0.9, 0.82]; for (let k = 0; k < 3; k++) c.push(...d); } s.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); W.ball = prop('ball', new THREE.Mesh(s, lam(0xffffff, { vertexColors: true })), { pos: [-1.6, 0.13, 1.2], half: [0.13, 0.13, 0.13], mass: 0.7, spheres: [[0, 0, 0, 0.13]], ball: true, rest: 0.62, friction: 0.6, ldamp: 0.25, adamp: 0.9 }); }
  { const g = new THREE.Group(), pl = new THREE.MeshStandardMaterial({ color: 0x7fc7da, roughness: 0.15, transparent: true, opacity: 0.8 }); const a = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.17, 9), pl); a.position.y = -0.03; const n = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.032, 0.05, 9), pl); n.position.y = 0.08; const cp = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.018, 8), lam(0xf1e7d2)); cp.position.y = 0.112; const lb = new THREE.Mesh(new THREE.CylinderGeometry(0.0355, 0.0355, 0.06, 9), lam(0xd8452f)); lb.position.y = -0.02; g.add(a, n, cp, lb); const H = [0.034, 0.118, 0.034]; W.bottle = prop('flasche', g, { pos: [4.45, 0.9, 1.78], half: H, mass: 0.6, spheres: corners(H, 0.012), box: true, small: true, inertiaScale: 3, friction: 0.7, adamp: 1.5 }); W.bottle.fill = 1; }
  W.apples = [[3.9, 1.8], [4.08, 1.7], [3.72, 1.72]].map(([x, z], i) => { const g = new THREE.Group(); const a = new THREE.Mesh(new THREE.IcosahedronGeometry(0.042, 1), lam(i === 1 ? 0x9bb03c : 0xc8392d)); g.add(a); const st = box(0.005, 0.025, 0.005, woodD); st.position.y = 0.045; g.add(st); const b = prop('apfel', g, { pos: [x, 0.825, z], half: [0.042, 0.042, 0.042], mass: 0.2, spheres: [[0, 0, 0, 0.042]], ball: true, small: true, rest: 0.2, friction: 0.8, ldamp: 0.6, adamp: 6 }); b.bites = 0; return b; });
  // Was so herumliegt und im Ernstfall zur Waffe wird
  W.waffen = []; for (const [x, z, r] of [[-1.9, 4.6, 0.055], [2.6, 5.3, 0.06], [-4.4, 1.6, 0.052], [0.9, -0.6, 0.058]]) { const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.86 + 0.2 * Math.abs(Math.sin(p.getX(i) * 91 + p.getY(i) * 57 + p.getZ(i) * 73 + x)); p.setXYZ(i, p.getX(i) * k * 1.15, p.getY(i) * k * 0.82, p.getZ(i) * k); } g.computeVertexNormals(); const b = prop('stein', new THREE.Mesh(g, lam(0x8d8a83)), { pos: [x, r, z], half: [r, r * 0.85, r], mass: 1.5, spheres: [[0, 0, 0, r * 0.9]], ball: true, small: true, friction: 0.9, ldamp: 0.5, adamp: 7 }); b.waffe = true; W.waffen.push(b); }
  for (const [x, z, a] of [[1.4, 3.9, 0.7], [-3.2, 5.6, 2.1]]) { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.019, 0.56, 7), woodD); g.add(m); const k = new THREE.Mesh(new THREE.IcosahedronGeometry(0.034, 0), woodD); k.position.set(0.012, 0.2, 0); g.add(k); const H = [0.028, 0.28, 0.028]; const b = prop('knueppel', g, { pos: [x, 0.04, z], half: H, mass: 0.9, spheres: corners(H, 0.012), box: true, small: true, inertiaScale: 1.6, friction: 0.8, adamp: 1.5 }); b.q.setFromEuler(new THREE.Euler(Math.PI / 2, 0, a)); b.home.q.copy(b.q); b.waffe = true; b.griff = -0.18; W.waffen.push(b); }
  { const g = new THREE.Group(), st = new THREE.MeshStandardMaterial({ color: 0xc9d0d6, metalness: 0.7, roughness: 0.3, flatShading: true }), k = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.19, 4), st); k.scale.z = 0.3; k.position.y = 0.115; g.add(k); const q = box(0.075, 0.014, 0.02, metal); q.position.y = 0.014; g.add(q); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.013, 0.1, 7), woodD); h.position.y = -0.045; g.add(h); const H = [0.03, 0.15, 0.012]; const b = prop('dolch', g, { pos: [-0.6, 0.02, 5.4], half: H, mass: 0.4, spheres: corners(H, 0.006), box: true, small: true, inertiaScale: 4, friction: 0.7, adamp: 2 }); b.q.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 1.1)); b.home.q.copy(b.q); b.waffe = true; b.griff = -0.045; W.waffen.push(b); }
  { const g = new THREE.Group(); g.add(box(0.3, 0.2, 0.12, lam(0xf1e7d2))); const r = lam(0xd8452f); for (const s of [-1, 1]) { const a = box(0.11, 0.035, 0.004, r), b = box(0.035, 0.11, 0.004, r); a.position.z = b.position.z = s * 0.062; g.add(a, b); } const h = box(0.12, 0.014, 0.022, metal); h.position.y = 0.137; g.add(h); for (const s of [-1, 1]) { const p = box(0.012, 0.036, 0.022, metal); p.position.set(s * 0.054, 0.116, 0); g.add(p); } const H = [0.15, 0.1, 0.06]; W.kit = prop('verbandskasten', g, { pos: [4.2, 0.88, 1.4], half: H, mass: 1.6, spheres: corners(H, 0.015), box: true, small: true, inertiaScale: 2, friction: 0.8 }); }

  // ── Wegfindung (A* auf 25-cm-Raster) ──
  const C = 0.25, NX = Math.ceil((BOUND.x1 - BOUND.x0) / C), NZ = Math.ceil((BOUND.z1 - BOUND.z0) / C), grid = new Uint8Array(NX * NZ), tv = new THREE.Vector3();
  const cell = (x, z) => [Math.floor((x - BOUND.x0) / C), Math.floor((z - BOUND.z0) / C)], ctr = (i, j) => [BOUND.x0 + (i + 0.5) * C, BOUND.z0 + (j + 0.5) * C];
  const blocked = (x, z, r, ign) => {
    for (const s of phys.statics) { if (!s.block || s.c.y + s.half.y < 0.3) continue; tv.set(x - s.c.x, 0, z - s.c.z).applyQuaternion(s.qi); if (Math.abs(tv.x) < s.half.x + r && Math.abs(tv.z) < s.half.z + r) return true; }
    for (const b of [...W.crates, W.heavy]) if (b !== ign && b.enabled && !b.held && b.p.y < 1.4) { tv.set(x - b.p.x, 0, z - b.p.z); const q = Math.hypot(tv.x, tv.z); if (q < b.half.x * 1.45 + r) { const yw = Math.atan2(2 * (b.q.w * b.q.y + b.q.x * b.q.z), 1 - 2 * (b.q.y * b.q.y + b.q.x * b.q.x)), c = Math.cos(yw), s = Math.sin(yw), lx = Math.abs(tv.x * c - tv.z * s), lz = Math.abs(tv.x * s + tv.z * c); if (lx < b.half.x + r && lz < b.half.z + r) return true; } } return false;
  };
  W.blocked = blocked;
  W.clear = (ax, az, bx, bz, r = 0.24, ign) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.12); for (let i = 1; i <= n; i++) { const t = i / n; if (blocked(ax + (bx - ax) * t, az + (bz - az) * t, r, ign)) return false; } return true; };
  W.path = (a, b, ign) => {
    const goal = [b.x, b.z]; if (W.clear(a.x, a.z, b.x, b.z, 0.24, ign)) return [goal];
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const [x, z] = ctr(i, j); grid[j * NX + i] = blocked(x, z, 0.27, ign) ? 1 : 0; }
    const cl = (v, n) => Math.max(0, Math.min(n - 1, v)); let [si, sj] = cell(a.x, a.z), [gi, gj] = cell(b.x, b.z); si = cl(si, NX); sj = cl(sj, NZ); gi = cl(gi, NX); gj = cl(gj, NZ);
    const free = (i, j) => { for (let r = 0; r < 7; r++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const p = i + x, q = j + y; if (Math.max(Math.abs(x), Math.abs(y)) === r && p >= 0 && q >= 0 && p < NX && q < NZ && !grid[q * NX + p]) return [p, q]; } return [i, j]; };
    [si, sj] = free(si, sj); [gi, gj] = free(gi, gj);
    const N = NX * NZ, G = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), done = new Uint8Array(N), open = [[0, sj * NX + si]]; G[sj * NX + si] = 0; const gl = gj * NX + gi;
    while (open.length) {
      let m = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[m][0]) m = k; const [, c] = open.splice(m, 1)[0]; if (c === gl) break; if (done[c]) continue; done[c] = 1; const ci = c % NX, cj = (c / NX) | 0;
      for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { if (!x && !y) continue; const p = ci + x, q = cj + y; if (p < 0 || q < 0 || p >= NX || q >= NZ) continue; const n = q * NX + p; if (grid[n] || done[n] || (x && y && (grid[cj * NX + p] || grid[q * NX + ci]))) continue; const ng = G[c] + Math.hypot(x, y); if (ng < G[n]) { G[n] = ng; from[n] = c; open.push([ng + Math.hypot(p - gi, q - gj), n]); } }
    }
    if (from[gl] < 0) return [goal]; const pts = []; for (let c = gl; c >= 0; c = from[c]) pts.push(ctr(c % NX, (c / NX) | 0)); pts.reverse();
    const out = []; let cur = [a.x, a.z], i = 0; while (i < pts.length) { let j = pts.length - 1; while (j > i && !W.clear(cur[0], cur[1], pts[j][0], pts[j][1], 0.24, ign)) j--; out.push(pts[j]); cur = pts[j]; i = j + 1; }
    if (!blocked(goal[0], goal[1], 0.12, ign)) out.push(goal); return out;
  };
  W.reset = () => { for (const b of W.props) { if (b.kind === 'schwert') { if (b.held) b.held.release(b.held.held.L === b ? 'L' : 'R'); W.homeSword(b); b.mesh.visible = true; continue; } b.enabled = true; b.mesh.visible = true; b.p.copy(b.home.p); b.q.copy(b.home.q); b.v.set(0, 0, 0); b.w.set(0, 0, 0); b.wake(); b.gp = b.gr = 0; b.gscale = 1; b.held = null; b.ignoreNpc = false; b.mesh.scale.setScalar(1); if (b.fill != null) b.fill = 1; if (b.bites != null) b.bites = 0; } };
  // Dinge, die aus der Welt fallen, zurückholen
  W.tidy = () => { for (const b of W.props) if (b.enabled && (Math.abs(b.p.x) > 13 || b.p.z < -13 || b.p.z > 27 || b.p.y < -2 || !isFinite(b.p.x))) { b.p.set((Math.random() - 0.5) * 3, 1.2, 4); b.q.identity(); b.v.set(0, 0, 0); b.w.set(0, 0, 0); b.wake(); } };
  return W;
}
