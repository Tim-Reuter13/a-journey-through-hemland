// Skelett, Ragdoll-Körper und das prozedurale Low-Poly-Mesh.
// Grundpose: stehend, Arme hängen gerade herab, alle Knochen haben Identitätsdrehung.
// Blick nach +Z, oben +Y, linke Körperseite = +X.
import * as THREE from 'three';
import { Body, makeCone } from './physics.js';
import { koerperGeo, waehle, stufe, schattenStufe, streuer, netz, Mimik, FACE_B, FACE_H, istOhr, bartZone, ATTR } from './koerper.js';
import { hautUni, hautMaterial, alt } from './haut.js';
import { baueGesicht, koerperHaar, stoppeln } from './gesicht.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const SH = 0.183, HX = 0.095;

// Gelenkpunkte in Weltkoordinaten der Grundpose
export const J = {
  waist: V(0, 1.06, 0), chest: V(0, 1.22, 0), neck: V(0, 1.53, -0.005),
  shL: V(SH, 1.43, -0.01), elL: V(SH, 1.14, -0.01), wrL: V(SH, 0.88, -0.01),
  hipL: V(HX, 0.93, 0), knL: V(HX, 0.505, 0), anL: V(HX, 0.085, 0),
};
for (const k of ['sh', 'el', 'wr', 'hip', 'kn', 'an']) J[k + 'R'] = V(-J[k + 'L'].x, J[k + 'L'].y, J[k + 'L'].z);
export const LEN = { ua: 0.29, fa: 0.26, ha: 0.08, th: 0.425, sh: 0.42 };

const limb = (len, r, n) => Array.from({ length: n }, (_, i) => [0, len / 2 - len * (i + 0.5) / n, 0, r]);
// name: Schwerpunkt, halbe Maße, Masse in kg (78 kg, Segmentanteile nach de Leva 1996), Kugeln
export const BONES = {
  pelvis: { c: V(0, 0.965, 0), h: [0.15, 0.09, 0.1], m: 8.7, s: [[0.07, -0.01, -0.005, 0.1], [-0.07, -0.01, -0.005, 0.1]] },
  spine: { c: V(0, 1.13, 0), h: [0.14, 0.09, 0.1], m: 12.7, s: [[0.05, 0, 0, 0.105], [-0.05, 0, 0, 0.105]] },
  chest: { c: V(0, 1.34, 0), h: [0.17, 0.14, 0.11], m: 12.5, s: [[0.08, 0.06, -0.005, 0.105], [-0.08, 0.06, -0.005, 0.105], [0.07, -0.07, 0, 0.11], [-0.07, -0.07, 0, 0.11]] },
  head: { c: V(0, 1.665, 0.01), h: [0.08, 0.12, 0.1], m: 5.4, s: [[0, 0.03, -0.01, 0.092], [0, -0.05, 0.025, 0.066]] },
};
for (const S of ['L', 'R']) {
  const x = S === 'L' ? 1 : -1;
  BONES['uarm' + S] = { c: V(SH * x, 1.285, -0.01), h: [0.05, 0.145, 0.05], m: 2.1, i: 1.3, s: limb(0.29, 0.045, 5) };
  BONES['farm' + S] = { c: V(SH * x, 1.01, -0.01), h: [0.042, 0.13, 0.042], m: 1.3, i: 1.4, s: limb(0.26, 0.037, 5) };
  BONES['hand' + S] = { c: V(SH * x, 0.8, -0.01), h: [0.03, 0.085, 0.045], m: 0.5, i: 2.4, s: [[0, 0.03, 0, 0.026], [0, -0.012, 0.022, 0.022], [0, -0.012, -0.022, 0.022], [0, -0.075, 0, 0.014]] };
  BONES['thigh' + S] = { c: V(HX * x, 0.7175, 0), h: [0.075, 0.2125, 0.075], m: 11, s: limb(0.425, 0.074, 5) };
  BONES['shin' + S] = { c: V(HX * x, 0.295, 0), h: [0.055, 0.21, 0.055], m: 3.4, i: 1.2, s: limb(0.4, 0.054, 6) };
  BONES['foot' + S] = { c: V(HX * x, 0.05, 0.05), h: [0.045, 0.045, 0.13], m: 1.1, i: 3, s: [[0.02, -0.02, 0.1, 0.03], [-0.02, -0.02, 0.1, 0.03], [0, -0.02, -0.09, 0.03], [0.012, -0.015, 0.045, 0.035], [0, -0.012, -0.02, 0.037]] };
}
export const NAMES = Object.keys(BONES);

// parent, Gelenk, Steifigkeit, max. Drehmoment, Dämpfung, Grenzen in rad [Beugung von,bis, seitlich von,bis, Drehung von,bis].
// Ellbogen 0–149°, Knie 0–148° (nie überstreckt), Nacken ±74° Drehung, Knöchel 35° hoch / 53° runter; Schulter und Hüfte: siehe CONES.
const JOINTS = {
  spine: ['pelvis', 'waist', 1600, 420, 40, [-0.35, 0.8, -0.4, 0.4, -0.45, 0.45]],
  chest: ['spine', 'chest', 1600, 420, 40, [-0.35, 0.7, -0.35, 0.35, -0.5, 0.5]],
  head: ['chest', 'neck', 260, 70, 25, [-0.87, 0.8, -0.68, 0.68, -1.3, 1.3]],
};
for (const S of ['L', 'R']) {
  const m = (a, b) => S === 'L' ? [a, b] : [-b, -a];
  JOINTS['uarm' + S] = ['chest', 'sh' + S, 420, 110, 22, [-3.0, 1.1, ...m(-0.7, 2.7), -1.7, 1.7]];
  JOINTS['farm' + S] = ['uarm' + S, 'el' + S, 240, 70, 18, [-2.6, 0, -0.03, 0.03, -1.12, 1.12]];
  JOINTS['hand' + S] = ['farm' + S, 'wr' + S, 60, 16, 18, [-0.5, 0.5, -1.32, 1.32, -0.9, 0.9]];
  JOINTS['thigh' + S] = ['pelvis', 'hip' + S, 1500, 320, 26, [-2.3, 0.6, ...m(-0.4, 0.95), -0.8, 0.8]];
  JOINTS['shin' + S] = ['thigh' + S, 'kn' + S, 1100, 280, 22, [0, 2.58, -0.03, 0.03, -0.12, 0.12]];
  JOINTS['foot' + S] = ['shin' + S, 'an' + S, 320, 130, 20, [-0.62, 0.92, -0.42, 0.42, -0.5, 0.5]];
}

// Kugelgelenke: Mittelrichtung (Elternraum, linke Seite), Öffnungswinkel, Drehung um die eigene Achse
const CONES = { uarm: [[0.7, -0.2, 0.68], 1.9, -2.1, 0.96], thigh: [[0.22, -0.55, 0.8], 1.47, -0.72, 0.8] };
export function buildRagdoll(world, at = V(0, 0, 0), id = 'kalle') {
  const b = {}, joints = {};
  for (const n of NAMES) {
    const B = BONES[n];
    b[n] = world.add(new Body({ name: n, group: 'npc', pos: B.c.clone().add(at).toArray(), half: B.h, mass: B.m, inertiaScale: B.i || 1, spheres: B.s, friction: n.startsWith('foot') ? 1 : 0.6, adamp: 1.2 })); b[n].human = id;
  }
  for (const n in JOINTS) {
    const [par, jn, k, maxT, damp, lim] = JOINTS[n];
    joints[n] = world.addJoint({ name: n, a: b[par], b: b[n], la: J[jn].clone().sub(BONES[par].c), la0: J[jn].clone().sub(BONES[par].c), lb: J[jn].clone().sub(BONES[n].c), k0: k, maxT0: maxT, damp0: damp, k, maxT, damp, follow: 1, lim, r0: new THREE.Quaternion(), r1: new THREE.Quaternion() });
    const K = CONES[n.slice(0, -1)]; if (K) { const s = n.endsWith('L') ? 1 : -1; joints[n].cone = makeCone([K[0][0] * s, K[0][1], K[0][2]], K[1], s > 0 ? K[2] : -K[3], s > 0 ? K[3] : -K[2]); }
  }
  // Welche Körperteile prallen aneinander ab? Wert: ab welcher Kugel (benachbarte Gelenke überlappen von Natur aus)
  const sp = world.selfPairs, pair = (a, c, from = 0) => sp.set(a + '|' + c, from);
  for (const [S, O] of [['L', 'R'], ['R', 'L']]) {
    b['hand' + S].isArm = true;
    for (const t of ['chest', 'spine', 'pelvis', 'head', 'thighL', 'thighR']) { pair('hand' + S, t); pair('farm' + S, t); if (!/pelvis|thigh/.test(t)) pair('uarm' + S, t, t === 'head' ? 2 : 3); }
    pair('hand' + S, 'uarm' + O); pair('hand' + S, 'farm' + O); pair('thigh' + S, 'chest', 3); pair('thigh' + S, 'spine', 3); pair('foot' + S, 'shin' + O); pair('foot' + S, 'thigh' + O);
    for (const n of ['hand', 'farm', 'shin']) pair(n + S, n === 'shin' ? 'thigh' + O : 'shin' + O);
  }
  pair('handL', 'handR'); pair('farmL', 'farmR'); pair('farmL', 'uarmR'); pair('farmR', 'uarmL'); pair('thighL', 'thighR', 2); pair('shinL', 'shinR'); pair('footL', 'footR');
  return { b, joints };
}

// ───────────────────────────── Mesh ─────────────────────────────
const PAL = {
  skin: 0xc79c84, lip: 0x9f6257, tee: 0x9c7b3c, jean: 0x3a434f, iris: 0x4e6a70,
  belt: 0x33231a, shoe: 0x8c3027, sole: 0xd8d2c4,
};
const A = 0.7; // Armspreizung in der Bindepose
const ARM_D = [V(Math.sin(A), -Math.cos(A), 0), V(-Math.sin(A), -Math.cos(A), 0)];

// Haarlinie: Höhe, ab der Haare wachsen, abhängig vom Winkel (0 = Stirn, π = Nacken)
const HL = [[0, 1.7265], [0.3, 1.729], [0.62, 1.7335], [0.85, 1.722], [1.02, 1.7], [1.14, 1.668], [1.3, 1.648], [1.5, 1.652], [1.62, 1.670], [1.95, 1.668], [2.12, 1.63], [2.4, 1.607], [Math.PI, 1.6]];
export function hairline(x, z) { const a = Math.atan2(Math.abs(x) / 0.075, (z + 0.004) / 0.095); let i = 0; while (i < HL.length - 2 && a > HL[i + 1][0]) i++; const t = Math.min(1, Math.max(0, (a - HL[i][0]) / (HL[i + 1][0] - HL[i][0]))); return HL[i][1] + (HL[i + 1][1] - HL[i][1]) * t; }

export function buildHuman(look = {}) {
  const C = { ...PAL, ...look };
  const bones = {}, list = [];
  const mk = n => { const o = new THREE.Bone(); o.name = n; bones[n] = o; list.push(o); return o; };
  const root = new THREE.Group();
  for (const n of NAMES) { const o = mk(n); o.position.copy(BONES[n].c); root.add(o); }
  // Bindepose der Arme
  const zq = s => new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), s * A);
  const armPt = (S, d) => { const s = S === 'L' ? 1 : -1; return J['sh' + S].clone().addScaledVector(ARM_D[s > 0 ? 0 : 1], d); };
  for (const S of ['L', 'R']) {
    const s = S === 'L' ? 1 : -1;
    for (const [n, d] of [['uarm', 0.145], ['farm', 0.42], ['hand', 0.63]]) { bones[n + S].position.copy(armPt(S, d)); bones[n + S].quaternion.copy(zq(s)); }
  }
  const schulter = {}; for (const S of ['L', 'R']) { const o = mk('sch' + S); o.position.copy(bones.chest.position); o.quaternion.copy(bones.chest.quaternion); root.add(o); schulter[S] = { j: J['sh' + S].clone().sub(BONES.chest.c), qb: bones['uarm' + S].quaternion.clone().invert() }; } // Zwischengelenk: dreht sich halb mit dem Arm, damit die Schulter rund bleibt
  const jaw = mk('jaw'); jaw.position.set(0, 1.612, -0.012).sub(BONES.head.c); bones.head.add(jaw);

  // Finger: je Hand 4 Finger + Daumen, je 2 Glieder
  const FING = [];
  for (const S of ['L', 'R']) {
    const s = S === 'L' ? 1 : -1, h = bones['hand' + S];
    [[0.031, 0.045, 0.04], [0.0105, 0.05, 0.045], [-0.0105, 0.047, 0.042], [-0.031, 0.036, 0.033]].forEach(([z, l1, l2], i) => {
      const a = mk('f' + S + i + 'a'), b = mk('f' + S + i + 'b');
      a.position.set(0, -0.012 - (i === 3 ? -0.006 : 0), z); h.add(a); b.position.set(0, -l1, 0); a.add(b);
      FING.push({ S, i, a, b, l1, l2, r: i === 3 ? 0.0085 : 0.0098 });
    });
    const a = mk('f' + S + 'Ta'), b = mk('f' + S + 'Tb');
    a.position.set(-s * 0.006, 0.045, 0.034); a.rotation.set(-0.65, 0, -s * 0.15); h.add(a); b.position.set(0, -0.045, 0); a.add(b);
    FING.push({ S, i: 'T', a, b, l1: 0.045, l2: 0.034, r: 0.0118 });
  }
  // untere Hälfte der Röhrenknochen: bewegt sich mit, bis der Knochen bricht oder durchtrennt wird
  const HALF = {}; for (const S of ['L', 'R']) for (const k of ['uarm', 'farm', 'thigh', 'shin']) { const n = k + S, o = mk(n + 'x'); o.position.copy(bones[n].position); o.quaternion.copy(bones[n].quaternion); root.add(o); HALF[n] = { p: bones[n].position.clone(), qi: bones[n].quaternion.clone().conjugate() }; }
  root.updateMatrixWorld(true);

  const dna = { ...GRUND, ...(look.dna || {}) }; let form = netz(dna), geo = koerperGeo(form, n => list.indexOf(bones[n]), hairline, alt); const uni = hautUni(C), mat = hautMaterial(uni), mimik = new Mimik(form);
  uni.tK.value = mimik.tex; uni.uKG.value.set(FACE_B, FACE_H); const mesh = new THREE.SkinnedMesh(geo, mat), skel = new THREE.Skeleton(list); let hemd = true; waehle(geo, true);
  mesh.add(root); mesh.bind(skel); mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true; schattenStufe(mesh); mesh.boundingSphere = new THREE.Sphere(V(0, 0, 0), 1e4);

  // Bindematrizen der Physikknochen (für Wundpositionen)
  // Trefferpunkt auf die wirkliche Hautoberfläche legen (die Trefferkugeln liegen bis zu 5 cm daneben)
  const anHaut = (n, local) => { const u = bones[n].userData, p = bindPos(n, local), r = local.clone(); if (!/head|pelvis|spine|chest/.test(n)) r.y = 0; if (r.lengthSq() < 1e-6) r.set(0, 0, 1); r.normalize().applyQuaternion(u.bq); const P = mesh.geometry.attributes.position.array, N = mesh.geometry.attributes.normal.array, T = mesh.geometry.attributes.aZp.array; let b = -1, m = 0.012; for (let i = 0; i < P.length / 3; i++) { const j = i * 3, x = P[j] - p.x, y = P[j + 1] - p.y, z = P[j + 2] - p.z; if (y > 0.12 || y < -0.12 || T[i * 4 + 3] || N[j] * r.x + N[j + 1] * r.y + N[j + 2] * r.z < 0.25) continue; const h = x * r.x + y * r.y + z * r.z, d = x * x + y * y + z * z - h * h * 0.9; if (d < m) { m = d; b = j; } } if (b < 0) return null; const q = u.bq.clone().conjugate(); return { local: new THREE.Vector3(P[b], P[b + 1], P[b + 2]).sub(u.bp).applyQuaternion(q), n: new THREE.Vector3(N[b], N[b + 1], N[b + 2]).normalize().applyQuaternion(q) }; };
  const bindPos = (n, local) => local.clone().applyQuaternion(bones[n].userData.bq).add(bones[n].userData.bp);
  for (const n of [...NAMES, ...Object.keys(HALF).map(k => k + 'x')]) { bones[n].userData.bq = bones[n].quaternion.clone(); bones[n].userData.bp = bones[n].position.clone(); }

  // Stichproben auf Kopfhaut und Bartzone für das Haarsystem
  const sm = THREE.MathUtils.smoothstep, bz = (x, y, z) => bartZone(x, y, z, alt), H = { schulter, staerke: 1, mesh, bones, list, fingers: FING, uni, bindPos, anHaut, dna, mimik }; let flaum = null, stop = null, haarC = new THREE.Color(0x24180f);
  const face = baueGesicht({ head: bones.head, headC: BONES.head.c, form, uni, C: { ...C, dna }, mimik }), weg = m => { if (m) { mesh.remove(m); m.geometry.dispose(); m.material.dispose(); } };
  const bewuchs = () => { const g = dna.g, mann = 1 - g; H.scalp = streuer(form, (x, y, z) => istOhr(x, y, z) ? 0 : sm(y - hairline(x, z) + 0.0022 * Math.sin(x * 420 + z * 150) + 0.0014 * Math.sin(x * 1100 - z * 700), -0.0015, 0.013), 1.58, 1.9); H.beard = streuer(form, bz, 1.52, 1.68); weg(flaum); weg(stop); flaum = stop = null;
    if (!look.low || look.fein) { flaum = koerperHaar({ form, geo: mesh.geometry, skel, uni, farbe: 0x3a2618, menge: Math.round(2600 * (0.12 + 0.88 * mann)), dichte0: mann > 0.5 ? dna.haarig ?? 0.35 : 0 }); mesh.add(flaum); if (dna.bart > 0.05 && mann > 0.5) { stop = stoppeln({ form, geo: mesh.geometry, skel, uni, farbe: 0x2a1c12, maske: bz, menge: Math.round(4200 * Math.min(1, dna.bart * 1.4)) }); mesh.add(stop); } }
    H.flaum = flaum; uni.uStub.value = mann > 0.5 ? dna.bart * 0.9 : 0; H.setHairColor(haarC); };
  H.setHairColor = c0 => { haarC = new THREE.Color(c0); uni.uHairC.value.copy(haarC); face.hair.color.copy(haarC).lerp(new THREE.Color(0x0a0604), 0.62); if (stop) stop.material.color.copy(haarC).multiplyScalar(0.8); if (flaum) flaum.material.color.copy(haarC).lerp(new THREE.Color(0x8a6a4a), 0.25); };
  const farben = () => { { const nm = dna.haut; hautBild(nm, (t, vor) => { if (dna.haut === nm && !(vor && uni.tHaut.value)) uni.tHaut.value = t; }); } uni.uHaut.value.setRGB(...HAUT[dna.haut]).multiplyScalar(0.85); const t = dna.ton ?? 0; uni.uTon.value.setRGB(1 + t * 0.42, 1 + t * 0.55, 1 + t * 0.66); uni.uFrau.value = dna.g > 0.5 ? 1 : 0; face.augeU.uIris.value.set(dna.iris); H.kleider?.farben(dna); H.staerke = (0.45 + 0.75 * dna.mus) * (1 - 0.35 * dna.g) * (1 - 0.45 * Math.max(0, dna.gew - 0.5) * 2); };
  // Neue DNA anwenden. schnell: nur die Form (Regler wird gerade gezogen), sonst auch Haare, Mimik und Kleidung
  H.setDna = (d, schnell) => { Object.assign(dna, d); farben(); form = netz(dna); H.form = form; const g = mesh.geometry; for (const [k, a] of [['position', form.P], ['normal', form.N]]) { g.attributes[k].array.set(a); g.attributes[k].needsUpdate = true; } if (g.userData.nachKnochen) g.userData.nachKnochen = null; mimik.setForm(form); if (!schnell) { face.haare(form); bewuchs(); } H.nachForm?.(schnell); };
  H.form = form; H.face = face; farben(); bewuchs(); H.setHemd = on => { hemd = on; uni.uHemd.value = on ? 1 : 0; H.kleider?.zeige('shirt', on); }; H.neuIndex = () => waehle(mesh.geometry, true); Object.defineProperty(H, 'hemd', { get: () => hemd }); H.tris = geo.index.count / 3; return H;
}
export const GRUND = { g: 0, alt: 31, mus: 0.74, gew: 0.45, asia: 0, afrika: 0, id: [], haut: 'm3', ton: 0, iris: 0x4e6a70, bart: 0.55, haarig: 0.35 };
// Fotohäute (MakeHuman, CC0) mit mittlerem Hautton
export const HAUT = { m1: [0.70, 0.46, 0.33], m2: [0.80, 0.47, 0.31], m3: [0.73, 0.48, 0.33], m4: [0.84, 0.53, 0.33], m5: [0.63, 0.30, 0.15], m6: [0.70, 0.46, 0.33], m7: [0.11, 0.04, 0.02], m8: [0.15, 0.05, 0.02], m9: [0.17, 0.05, 0.016], f1: [0.72, 0.46, 0.31], f2: [0.71, 0.44, 0.31], f3: [0.69, 0.45, 0.31], f4: [0.73, 0.49, 0.36], f5: [0.68, 0.38, 0.22], f6: [0.72, 0.46, 0.31], f7: [0.15, 0.045, 0.02], f8: [0.15, 0.026, 0.007] };
const BILD = new Map(); export function hautBild(n, dann) { // liefert sofort ein geladenes Bild und tauscht es, sobald das richtige da ist
  let e = BILD.get(n); if (!e) { const t = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; e = { t, ok: false }; e.p = new THREE.ImageLoader().loadAsync(`daten/haut/${n}.webp`).then(b => { t.image = b; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; e.ok = true; }).catch(() => {}); BILD.set(n, e); }
  if (e.ok) { dann?.(e.t); return e; } e.p.then(() => { if (e.ok) dann?.(e.t); }); const da = [...BILD.values()].find(x => x.ok); if (da) dann?.(da.t, true); return e;
}
