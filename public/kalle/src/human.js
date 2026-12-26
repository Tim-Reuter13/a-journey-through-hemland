// Skelett, Ragdoll-Körper und das prozedurale Low-Poly-Mesh.
// Grundpose: stehend, Arme hängen gerade herab, alle Knochen haben Identitätsdrehung.
// Blick nach +Z, oben +Y, linke Körperseite = +X.
import * as THREE from 'three';
import { Body, makeCone } from './physics.js';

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
  skin: 0xd19a78, skinD: 0xb97f60, stub: 0xa98169, lip: 0xb06a5c, tee: 0xe0a52e, teeD: 0xc98f22, jean: 0x46608a, jeanD: 0x394f73,
  belt: 0x3a2a20, shoe: 0xc23b2e, sole: 0xf0ece2, sock: 0xe8e4da, hair: 0x4a3324, buckle: 0xb9b2a2,
};
const A = 0.7; // Armspreizung in der Bindepose
const ARM_D = [V(Math.sin(A), -Math.cos(A), 0), V(-Math.sin(A), -Math.cos(A), 0)];

// Haarlinie: Höhe, ab der Haare wachsen, abhängig vom Winkel (0 = Stirn, π = Nacken)
const HL = [[0, 1.7265], [0.3, 1.729], [0.62, 1.7335], [0.85, 1.722], [1.02, 1.7], [1.14, 1.668], [1.3, 1.648], [1.5, 1.652], [1.62, 1.689], [1.95, 1.689], [2.12, 1.64], [2.4, 1.607], [Math.PI, 1.6]];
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

  const pos = [], col = [], si = [], sw = [], sk = [], ax = [], hv = V(0, 0, 0);
  const idx = n => list.indexOf(bones[n]);
  const c3 = new THREE.Color();
  const sm = THREE.MathUtils.smoothstep;
  const vert = (p, w, c, skin) => {
    const stub = c === C.stub, tee = c === C.tee || c === C.teeD, side = Math.abs(p.x), at = (side - SH) * Math.sin(A) + (1.43 - p.y) * Math.cos(A);
    let cloth = 0; if (tee) cloth = w.some(o => String(o[0]).startsWith('uarm') && o[1] > 0.7) ? sm(at, 0.07, 0.18) * 0.75 : sm(1.17 - p.y, 0, 0.19); else if (c === C.jeanD && p.y < 0.2) cloth = 0.35;
    ax.push(cloth, stub ? 1 : 0, p.y > 1.56 && w[0][0] === 'head' && !p.nose ? sm(p.y - hairline(p.x, p.z), -0.006, 0.01) : 0); if (stub) c = C.skin;
    pos.push(p.x, p.y, p.z); c3.set(c); col.push(c3.r, c3.g, c3.b); sk.push(skin ? 1 : 0);
    const a = []; for (const [n, x] of w) { const H = HALF[n]; if (!H) { a.push([n, x]); continue; } const t = sm(hv.copy(p).sub(H.p).applyQuaternion(H.qi).y, -0.03, 0.03); if (t > 0) a.push([n, x * t]); if (t < 1) a.push([n + 'x', x * (1 - t)]); } a.length = Math.min(4, a.length); const i = [0, 0, 0, 0], ww = [0, 0, 0, 0]; let t = 0;
    a.forEach(([n, x], k) => { i[k] = typeof n === 'number' ? n : idx(n); ww[k] = x; t += x; });
    si.push(...i); sw.push(...ww.map(x => x / t));
  };
  const isSkin = c => c === C.skin || c === C.skinD || c === C.stub || c === C.lip;
  const tri = (a, b, c, co) => { for (const v of [a, b, c]) vert(v.p, v.w, co, isSkin(co)); };
  const quad = (a, b, c, d, co) => { tri(a, b, c, co); tri(a, c, d, co); };

  // Schlauch aus Ringen: {c, u, v, w, col, e}
  const tube = (rings, seg, { cap0 = true, cap1 = true, flip = false } = {}) => {
    const R = rings.map(r => Array.from({ length: seg }, (_, k) => {
      const a = (k + 0.5) / seg * Math.PI * 2, e = 2 / (r.e || 2.2), ca = Math.cos(a), sa = Math.sin(a);
      const p = r.c.clone().addScaledVector(r.u, Math.sign(ca) * Math.abs(ca) ** e).addScaledVector(r.v, Math.sign(sa) * Math.abs(sa) ** e * (sa < 0 ? (r.back ?? 1) : 1));
      if (r.f) r.f(p, a);
      return { p, w: r.w };
    }));
    for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < seg; k++) {
      const k2 = (k + 1) % seg, q = [R[i][k], R[i][k2], R[i + 1][k2], R[i + 1][k]]; if (flip) q.reverse();
      quad(...q, rings[i].col);
    }
    const cap = (r, ring, rev) => { const c = { p: ring.c.clone(), w: ring.w }; for (let k = 0; k < seg; k++) { const a = r[k], b = r[(k + 1) % seg]; (rev !== flip) ? tri(c, b, a, ring.col) : tri(c, a, b, ring.col); } };
    if (cap0) cap(R[0], rings[0], true); if (cap1) cap(R[R.length - 1], rings[rings.length - 1], false);
  };
  // Ringe werden von oben nach unten angegeben: u=+X, v=+Z → Umlauf passend nach außen
  const ring = (x, y, z, rx, rz, w, co, e, back) => ({ c: V(x, y, z), u: V(rx, 0, 0), v: V(0, 0, rz), w, col: co, e, back });

  // Rumpf (T-Shirt)
  const P = [['pelvis', 1]], PS = [['pelvis', 0.5], ['spine', 0.5]], SP = [['spine', 1]], SC = [['spine', 0.45], ['chest', 0.55]], CH = [['chest', 1]];
  tube([
    ring(0, 1.492, -0.012, 0.068, 0.062, [['chest', 0.8], ['head', 0.2]], C.teeD, 2),
    ring(0, 1.478, -0.012, 0.088, 0.075, CH, C.tee, 2),
    ring(0, 1.462, -0.01, 0.135, 0.09, CH, C.tee, 2.3),
    ring(0, 1.42, -0.006, 0.172, 0.112, CH, C.tee, 2.6),
    ring(0, 1.36, 0.0, 0.178, 0.128, CH, C.tee, 2.7, 0.95),
    ring(0, 1.28, 0.002, 0.168, 0.126, [['chest', 0.85], ['spine', 0.15]], C.tee, 2.6, 0.92),
    ring(0, 1.2, 0.002, 0.155, 0.116, SC, C.tee, 2.5, 0.9),
    ring(0, 1.12, 0.003, 0.15, 0.114, SP, C.tee, 2.4, 0.9),
    ring(0, 1.05, 0.0, 0.158, 0.118, PS, C.tee, 2.4),
    ring(0, 0.99, -0.004, 0.172, 0.128, P, C.teeD, 2.4),
    ring(0, 0.972, -0.004, 0.174, 0.13, P, C.teeD, 2.4),
    ring(0, 0.975, -0.004, 0.155, 0.112, P, C.jeanD, 2.4),
  ], 14);
  // Hose
  tube([
    ring(0, 1.0, -0.003, 0.155, 0.112, P, C.belt, 2.4), ring(0, 0.95, -0.006, 0.164, 0.122, P, C.jean, 2.4),
    ring(0, 0.89, -0.01, 0.166, 0.124, P, C.jean, 2.3), ring(0, 0.845, -0.006, 0.12, 0.1, P, C.jean, 2.2), ring(0, 0.825, 0, 0.05, 0.06, P, C.jeanD, 2),
  ], 14);
  // Hals
  tube([
    ring(0, 1.605, 0.0, 0.05, 0.052, [['head', 1]], C.skin, 2), ring(0, 1.56, -0.006, 0.054, 0.056, [['head', 0.75], ['chest', 0.25]], C.skin, 2),
    ring(0, 1.51, -0.012, 0.058, 0.058, [['head', 0.35], ['chest', 0.65]], C.skin, 2), ring(0, 1.47, -0.014, 0.07, 0.062, CH, C.skin, 2),
  ], 10);

  for (const S of ['L', 'R']) {
    const s = S === 'L' ? 1 : -1, x = HX * s, T = 'thigh' + S, N = 'shin' + S, F = 'foot' + S;
    const lg = (y, rx, rz, w, co, z = 0, dx = 0) => ring(x + dx * s, y, z, rx, rz, w, co, 2.2);
    tube([
      lg(0.965, 0.068, 0.09, [['pelvis', 1]], C.jean, -0.004, -0.012), lg(0.9, 0.083, 0.106, [['pelvis', 0.55], [T, 0.45]], C.jean, -0.006),
      lg(0.83, 0.087, 0.1, [['pelvis', 0.15], [T, 0.85]], C.jean, -0.004), lg(0.72, 0.08, 0.089, [[T, 1]], C.jean, 0.002), lg(0.6, 0.068, 0.075, [[T, 1]], C.jean, 0.004),
      lg(0.535, 0.061, 0.069, [[T, 0.8], [N, 0.2]], C.jean, 0.004), lg(0.505, 0.06, 0.068, [[T, 0.5], [N, 0.5]], C.jean, 0.004), lg(0.47, 0.058, 0.064, [[T, 0.15], [N, 0.85]], C.jean, 0),
      lg(0.38, 0.06, 0.068, [[N, 1]], C.jean, -0.01), lg(0.25, 0.053, 0.06, [[N, 1]], C.jean, -0.006), lg(0.125, 0.053, 0.06, [[N, 1]], C.jeanD, -0.002),
      lg(0.1, 0.055, 0.062, [[N, 1]], C.jeanD, -0.002), lg(0.106, 0.036, 0.04, [[N, 1]], C.sock, -0.004), lg(0.07, 0.036, 0.042, [[F, 1]], C.sock, -0.004),
    ], 10);
    // Schuh: Ringe entlang +Z
    const sh = (z, w, top, y0, co) => ({ c: V(x, (top + y0) / 2, z), u: V(w, 0, 0), v: V(0, (top - y0) / 2, 0), w: [[F, 1]], col: co, e: 3 });
    tube([sh(-0.082, 0.026, 0.085, 0.018, C.shoe), sh(-0.066, 0.038, 0.1, 0.016, C.shoe), sh(-0.01, 0.041, 0.105, 0.016, C.shoe), sh(0.05, 0.045, 0.083, 0.016, C.shoe), sh(0.11, 0.049, 0.062, 0.016, C.shoe), sh(0.155, 0.041, 0.05, 0.016, C.shoe), sh(0.178, 0.022, 0.04, 0.018, C.shoe)], 10);
    tube([sh(-0.088, 0.03, 0.026, 0, C.sole), sh(-0.07, 0.043, 0.027, 0, C.sole), sh(0.05, 0.05, 0.025, 0, C.sole), sh(0.11, 0.054, 0.025, 0, C.sole), sh(0.16, 0.045, 0.027, 0.002, C.sole), sh(0.186, 0.024, 0.03, 0.006, C.sole)], 8);

    // Arme in der Bindepose
    const d = ARM_D[s > 0 ? 0 : 1], u = V(Math.cos(A) * s, Math.sin(A), 0), U = 'uarm' + S, O = 'farm' + S, H = 'hand' + S;
    const ar = (t, ru, rz, w, co, e = 2.1, du = 0) => ({ c: armPt(S, t).addScaledVector(u, du), u: u.clone().multiplyScalar(ru), v: V(0, 0, rz), w, col: co, e });
    tube([
      ar(-0.06, 0.03, 0.06, [['chest', 1]], C.tee, 2.1, -0.02), ar(-0.02, 0.05, 0.07, [['chest', 0.7], [U, 0.3]], C.tee, 2.1, -0.008), ar(0.03, 0.053, 0.067, [['chest', 0.2], [U, 0.8]], C.tee, 2.1, -0.006), ar(0.1, 0.053, 0.06, [[U, 1]], C.tee, 2.1, -0.002), ar(0.165, 0.058, 0.062, [[U, 1]], C.teeD), ar(0.178, 0.058, 0.062, [[U, 1]], C.teeD),
      ar(0.172, 0.044, 0.047, [[U, 1]], C.skin), ar(0.225, 0.041, 0.044, [[U, 1]], C.skin), ar(0.272, 0.038, 0.041, [[U, 0.75], [O, 0.25]], C.skin), ar(0.292, 0.038, 0.041, [[U, 0.45], [O, 0.55]], C.skin), ar(0.32, 0.04, 0.044, [[U, 0.1], [O, 0.9]], C.skin),
      ar(0.37, 0.04, 0.044, [[O, 1]], C.skin), ar(0.45, 0.034, 0.038, [[O, 1]], C.skin), ar(0.52, 0.026, 0.031, [[O, 0.8], [H, 0.2]], C.skin), ar(0.548, 0.024, 0.03, [[O, 0.4], [H, 0.6]], C.skin),
      ar(0.575, 0.021, 0.036, [[H, 1]], C.skin, 2.6), ar(0.61, 0.021, 0.044, [[H, 1]], C.skin, 3), ar(0.645, 0.017, 0.044, [[H, 1]], C.skin, 3),
    ], 10, { flip: s < 0 });
    for (const f of FING.filter(f => f.S === S)) {
      for (const [bn, l, r0, r1] of [[f.a, f.l1, f.r * 1.05, f.r], [f.b, f.l2, f.r, f.r * 0.72]]) {
        const m = bn.matrixWorld, wi = [[list.indexOf(bn), 1]], dir = q => V(...q).transformDirection(m);
        const rg = (y, r) => ({ c: V(0, y, 0).applyMatrix4(m), u: dir([1, 0, 0]).multiplyScalar(r), v: dir([0, 0, 1]).multiplyScalar(r), w: wi, col: C.skin, e: 2.6 });
        tube([rg(0.004, r0 * 0.9), rg(-0.004, r0), rg(-l * 0.8, r1), rg(-l, r1 * 0.75)], 5);
      }
    }
  }

  // ── Kopf ──
  const HD = [['head', 1]], JW = [['jaw', 1]], G = (x, a, s) => Math.exp(-((x - a) ** 2) / (2 * s * s));
  const HR = [ // y, halbe Breite, hinten, vorn
    [1.7885, 0.012, -0.03, 0.006], [1.781, 0.036, -0.055, 0.032], [1.766, 0.056, -0.076, 0.055], [1.745, 0.0685, -0.09, 0.073], [1.72, 0.0745, -0.097, 0.0855], [1.7, 0.076, -0.0985, 0.0915],
    [1.688, 0.0755, -0.0985, 0.0945], [1.674, 0.074, -0.0975, 0.0905], [1.66, 0.073, -0.095, 0.0895], [1.645, 0.0715, -0.091, 0.0925], [1.628, 0.069, -0.085, 0.0935], [1.612, 0.065, -0.074, 0.0935],
    [1.598, 0.061, -0.058, 0.0945], [1.584, 0.0565, -0.04, 0.0945], [1.57, 0.05, -0.018, 0.0945], [1.557, 0.0405, 0.008, 0.093], [1.547, 0.026, 0.034, 0.086], [1.543, 0.012, 0.05, 0.075]];
  const SEG = 22;
  const headPt = (i, k, off = 0) => {
    const [y, w, zb, zf] = HR[i], a = (k + 0.5) / SEG * Math.PI * 2 + Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a), e = 2 / 2.25;
    const zc = (zf + zb) / 2 + (zf - zb) * 0.06, p = V(Math.sign(ca) * Math.abs(ca) ** e * w, y, 0);
    p.z = sa > 0 ? zc + Math.abs(sa) ** e * (zf - zc) : zc - Math.abs(sa) ** e * (zc - zb);
    if (sa > 0) {
      const ax = Math.abs(p.x);
      p.z -= 0.0125 * G(ax, 0.032, 0.014) * G(y, 1.667, 0.0095);                       // Augenhöhlen
      p.z += 0.004 * G(ax, 0.028, 0.02) * G(y, 1.69, 0.006);                          // Brauenwulst
      p.x += Math.sign(p.x) * 0.004 * G(ax, 0.055, 0.02) * G(y, 1.645, 0.012); p.z += 0.004 * G(ax, 0.045, 0.014) * G(y, 1.642, 0.012); // Wangenknochen
      p.z -= 0.005 * G(ax, 0.042, 0.012) * G(y, 1.605, 0.014);                         // Wangen eingefallen
      p.z += 0.004 * G(ax, 0, 0.014) * G(y, 1.557, 0.009);                             // Kinn
    }
    if (off) { const n = V(p.x * 1.1, (y - 1.67) * 0.9, p.z).normalize(); p.addScaledVector(n, off); }
    return p;
  };
  const jawW = (p) => { const j = THREE.MathUtils.smoothstep(1.592 - p.y, 0, 0.012) * THREE.MathUtils.smoothstep(p.z, -0.03, 0.03); return j > 0.01 ? [['head', 1 - j + 1e-3], ['jaw', j]] : HD; };
  const hg = HR.map((_, i) => Array.from({ length: SEG }, (_, k) => { const p = headPt(i, k); return { p, w: jawW(p) }; }));
  for (let i = 0; i < HR.length - 1; i++) for (let k = 0; k < SEG; k++) {
    const k2 = (k + 1) % SEG, y = (HR[i][0] + HR[i + 1][0]) / 2, z = (hg[i][k].p.z + hg[i][k2].p.z) / 2;
    const beard = y < 1.6 && z > -0.03 ? C.stub : (y < 1.625 && z < 0.055 && z > -0.01 ? C.stub : C.skin);
    quad(hg[i][k], hg[i][k2], hg[i + 1][k2], hg[i + 1][k], beard);
  }
  for (const [r, up] of [[0, 1], [HR.length - 1, 0]]) { const c = { p: hg[r].reduce((a, v) => a.add(v.p), V(0, 0, 0)).multiplyScalar(1 / SEG), w: hg[r][0].w }; for (let k = 0; k < SEG; k++) { const a = hg[r][k], b = hg[r][(k + 1) % SEG]; up ? tri(c, b, a, C.skin) : tri(c, a, b, C.stub); } }
  // Nase
  { const n = (x, y, z) => { const p = V(x, y, z); p.nose = 1; return { p, w: HD }; };
    const br = n(0, 1.681, 0.0965), tip = n(0, 1.6335, 0.1225), un = n(0, 1.6235, 0.113), bL = n(0.0085, 1.679, 0.0885), bR = n(-0.0085, 1.679, 0.0885), aL = n(0.0165, 1.629, 0.094), aR = n(-0.0165, 1.629, 0.094), mL = n(0.0085, 1.634, 0.1165), mR = n(-0.0085, 1.634, 0.1165), uL = n(0.013, 1.6215, 0.093), uR = n(-0.013, 1.6215, 0.093);
    tri(br, mL, bL, C.skin); tri(br, tip, mL, C.skin); tri(bL, mL, aL, C.skin); tri(br, bR, mR, C.skin); tri(br, mR, tip, C.skin); tri(bR, aR, mR, C.skin);
    tri(tip, un, mL, C.skinD); tri(tip, mR, un, C.skinD); tri(mL, un, uL, C.skinD); tri(mL, uL, aL, C.skinD); tri(mR, uR, un, C.skinD); tri(mR, aR, uR, C.skinD); tri(un, uR, uL, C.skinD); }
  // Ohren
  for (const s of [1, -1]) {
    const e = (x, y, z) => { const p = V(s * x, y, z); p.nose = 1; return { p, w: HD }; }, o = [e(0.074, 1.688, 0.008), e(0.088, 1.69, -0.008), e(0.089, 1.672, -0.022), e(0.083, 1.648, -0.014), e(0.073, 1.637, 0.004)], i = e(0.072, 1.665, -0.004), b = e(0.07, 1.664, -0.024);
    for (let k = 0; k < 4; k++) { s > 0 ? tri(i, o[k + 1], o[k], C.skin) : tri(i, o[k], o[k + 1], C.skin); s > 0 ? tri(b, o[k], o[k + 1], C.skinD) : tri(b, o[k + 1], o[k], C.skinD); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('aSkin', new THREE.Float32BufferAttribute(sk, 1)); geo.setAttribute('aX', new THREE.Float32BufferAttribute(ax, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  geo.setAttribute('aBl', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  geo.computeVertexNormals();
  { // Gesicht weicher schattieren als die Kleidung: Facetten bleiben sichtbar, aber ohne harte Streifen
    const p = geo.attributes.position, n = geo.attributes.normal, m = new Map(), key = i => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
    const face = i => sk[i] && p.getY(i) > 1.535 && Math.abs(p.getX(i)) < 0.074; for (let i = 0; i < p.count; i++) if (face(i)) { const k = key(i), v = m.get(k) || m.set(k, V(0, 0, 0)).get(k); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); }
    const v = V(0, 0, 0); for (let i = 0; i < p.count; i++) if (face(i)) { const s = m.get(key(i)); v.copy(s).normalize().lerp(V(n.getX(i), n.getY(i), n.getZ(i)), 0.25).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  }

  const uni = { uW: { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, -9, 0, 0)) }, uC: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) }, uI: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) }, uPale: { value: 0 }, uRed: { value: 0 }, uScalp: { value: 0.9 }, uHairC: { value: new THREE.Color(0x3a2415) }, uStub: { value: 0.5 }, uBr: { value: 0 }, uBe: { value: 0 }, uNos: { value: 0 }, uCloth: { value: V(0, 0, 0) }, uFlut: { value: 0 }, uT: { value: 0 }, uWet: { value: 0 }, uSweat: { value: 0 }, uAuge: { value: V(0, 0, 0) }, uPov: { value: 0 }, uDreck: { value: new THREE.Vector2() } };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSkin; attribute vec3 aX; attribute vec2 aBl; varying vec2 vBl; varying vec3 vB, vX; varying float vS; uniform float uBr,uBe,uNos,uFlut,uT; uniform vec3 uCloth, uAuge;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vB = position; vS = aSkin; vX = aX; vBl = aBl;
      { // Atmung: Brustkorb hebt und weitet sich, Bauch wölbt sich vor, Nasenflügel weiten sich
        float tr = 1.-smoothstep(.15,.215,abs(position.x)); vec3 od = normalize(vec3(position.x*.55,0.,position.z+.0001)); float fr = .45+.55*smoothstep(-.08,.1,position.z);
        float ch = exp(-pow((position.y-1.36)/.085,2.)), be = exp(-pow((position.y-1.13)/.075,2.)); transformed += od*(uBr*ch + uBe*be*smoothstep(-.02,.09,position.z))*fr*tr; transformed.y += uBr*.45*smoothstep(1.2,1.42,position.y)*(1.-smoothstep(1.46,1.5,position.y))*tr;
        if(position.y>1.615 && position.y<1.64 && position.z>.09) transformed.x += sign(position.x)*uNos*smoothstep(.004,.016,abs(position.x));
        if(position.y>1.6 && position.z>.03){ vec2 e = vec2(abs(position.x)-.036, position.y-1.659); float sw = position.x>0. ? uAuge.x : uAuge.y; transformed += normalize(vec3(position.x*.8,-.01,position.z))*.0075*sw*exp(-dot(e,e)/.00055); } }`)
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>
      transformed += uCloth*aX.x; { float rp = sin(uT*8.5+position.x*34.+position.y*27.)*.6+sin(uT*13.+position.z*41.)*.4; transformed += normalize(vec3(uCloth.x,0.,uCloth.z)+vec3(1e-4))*rp*aX.x*uFlut; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vB, vX; varying vec2 vBl; varying float vS; float gBlood = 0.; uniform float uScalp,uStub,uWet,uSweat; uniform vec4 uC[12]; uniform vec3 uHairC; uniform vec4 uW[12]; uniform vec4 uI[12]; uniform float uPale, uRed; uniform vec3 uAuge; uniform vec2 uDreck; uniform float uPov;
      float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      if(uPov>.5 && vB.y>1.47 && abs(vB.x)<.14) discard; // Ego-Sicht: der eigene Kopf steht nicht im Bild
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72,.70,.62), vS*uPale*.6);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.12,.62,.55), vS*uRed*.7);
      { float dt1 = n3(vB*620.); diffuseColor.rgb = mix(diffuseColor.rgb, uHairC*.9, vX.y*uStub*(.18+.6*smoothstep(.5,.75,dt1))*.8); // Bartschatten
        diffuseColor.rgb = mix(diffuseColor.rgb, uHairC*.55, clamp(vX.z*uScalp,0.,1.)); }
      diffuseColor.rgb *= 1.-uWet*.45*(1.-vS);
      if(vB.y>1.45){ float sw = vB.x>0. ? uAuge.x : uAuge.y; vec2 e = vec2(abs(vB.x)-.035, (vB.y-1.662)*1.1); float k = exp(-dot(e,e)/.0007)*sw*step(.04,vB.z); k *= .75+.5*n3(vB*190.); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.45,.16,.2), vec3(.2,.1,.25), clamp(k*1.4,0.,1.)), clamp(k*.95,0.,.85)*vS); // Veilchen
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(.72,.76,1.02), uAuge.z*.75*vS*smoothstep(1.46,1.56,vB.y)); }
      { float f = smoothstep(-.03,.05,vB.z)*uDreck.x + smoothstep(.03,-.05,vB.z)*uDreck.y; float q = n3(vB*13.)*.62+n3(vB*47.)*.26+n3(vB*160.)*.12; diffuseColor.rgb *= mix(vec3(1.), vec3(.5,.42,.34)*(.8+.4*q), clamp(smoothstep(.86-f*.42,1.04-f*.36,q)*.95,0.,.9)*(1.-vS*.5)); }
      float nz = n3(vB*70.)*.6 + n3(vB*170.)*.4;
      for(int i=0;i<12;i++){ // uW: Bindeposition+Radius, uI: Blut, Bluterguss, Verband, Laufnase
        if(uW[i].w<=0.) continue;
        vec3 d = vB-uW[i].xyz; float r = uW[i].w;
        float drip = d.y<0. ? 1.+uI[i].w*(.6+1.6*n3(vec3(vB.x*95.,0.,vB.z*95.))) : 1.;
        float l = length(vec3(d.x,d.y/drip,d.z)); if(uC[i].w>0.){ vec3 e=d-uC[i].xyz*clamp(dot(d,uC[i].xyz),-uC[i].w,uC[i].w); float le=length(e); l=min(l+r*.35,length(vec3(e.x,e.y/drip,e.z))*1.7); float gap=smoothstep(.0055,.0025,le+(nz-.5)*.002); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.05,.04),gap); }
        float br = smoothstep(r*1.5,r*.2,l+nz*r*.5)*uI[i].y;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.24,.12,.27), br*.6*vS);
        float bl = smoothstep(r,r*.72,l+(nz-.5)*r*.9)*uI[i].x;
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.33,.012,.012),vec3(.13,.004,.006),smoothstep(r*.7,0.,l)), bl*.94); gBlood=max(gBlood,bl); if(uC[i].w>0.){ vec3 e=d-uC[i].xyz*clamp(dot(d,uC[i].xyz),-uC[i].w,uC[i].w); float le=length(e)+(nz-.5)*.0018; diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.10,.002,.004),vec3(.60,.16,.12),smoothstep(.0015,.0048,le)),smoothstep(.0068,.005,le)*(1.-uI[i].z)); }
        if(uI[i].z>0.){ float a=abs(dot(d,normalize(vec3(sign(uW[i].x)*step(.2,abs(uW[i].x))*-.84,1.,0.)))); float bd=step(a,.034*uI[i].z)*step(length(d),.16);
          vec3 bc=vec3(.86,.83,.76)*(.86+.14*step(.5,fract(a*70.))); bc=mix(bc,vec3(.45,.03,.03),smoothstep(.034,.012,length(d))*.7); diffuseColor.rgb=mix(diffuseColor.rgb,bc,bd); }
      }
      if(vBl.x>.01){ float q=n3(vB*48.)*.5+n3(vB*130.)*.32+n3(vec3(vB.x*210.,vB.y*26.,vB.z*210.))*.3, k=smoothstep(1.06-vBl.x*1.05,1.16-vBl.x*1.05,q+.12); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.34,.012,.012),vec3(.13,.004,.006),smoothstep(.5,.95,vBl.x)*.8+.2*q),k*.95); gBlood=max(gBlood,k); }
      if(vBl.y>.01){ float q=n3(vB*150.); diffuseColor.rgb*=mix(1.,.62+.75*q,vBl.y); gBlood=max(gBlood,vBl.y*(.6+.4*q)); }`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .16, gBlood*.85); roughnessFactor = mix(roughnessFactor, .3, clamp(uWet*.8 + uSweat*vS*(.35+.65*n3(vB*140.)),0.,1.));');
  };
  const mesh = new THREE.SkinnedMesh(geo, mat);
  const skel = new THREE.Skeleton(list);
  mesh.add(root); mesh.bind(skel);
  mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.boundingSphere = new THREE.Sphere(V(0, 0, 0), 1e4);

  // Bindematrizen der Physikknochen (für Wundpositionen)
  const bindPos = (n, local) => local.clone().applyQuaternion(bones[n].userData.bq).add(bones[n].userData.bp);
  for (const n of [...NAMES, ...Object.keys(HALF).map(k => k + 'x')]) { bones[n].userData.bq = bones[n].quaternion.clone(); bones[n].userData.bp = bones[n].position.clone(); }

  // Stichproben auf der Kopfhaut (Position, Normale, Dichte) für das Haarsystem
  const sample = (a, b, dens) => { const f = a * (HR.length - 1.001), i = Math.floor(f), u = f - i, g = b * SEG, k = Math.floor(g) % SEG, v = g - Math.floor(g), k2 = (k + 1) % SEG; const p = hg[i][k].p.clone().lerp(hg[i][k2].p, v).lerp(hg[i + 1][k].p.clone().lerp(hg[i + 1][k2].p, v), u), e1 = hg[i][k2].p.clone().sub(hg[i][k].p), e2 = hg[i + 1][k].p.clone().sub(hg[i][k].p), n = V(p.x / 0.0062, (p.y - 1.665) / 0.0148, (p.z + 0.002) / 0.0101).normalize(); return { p, n, d: Math.min(1, e1.length() * e2.length() / 0.00052) * dens(p) }; };
  const scalp = (a, b) => sample(a, b, p => sm(p.y - hairline(p.x, p.z), -0.001, 0.006));
  const beard = (a, b) => sample(a, b, p => p.y < 1.612 && p.z > -0.005 && !(Math.abs(p.x) < 0.03 && Math.abs(p.y - 1.5875) < 0.0095) ? 1 : p.y < 1.64 && p.z < 0.045 && p.z > 0.0 ? 0.7 : 0);
  const face = buildFace(bones.head, C);
  const setHairColor = (c0, c1) => { uni.uHairC.value.set(c0); face.hair.color.set(c0); };
  return { scalp, beard, setHairColor, mesh, bones, list, fingers: FING, uni, face, bindPos, tris: pos.length / 9 };
}

// ───────────────────────────── Gesicht ─────────────────────────────
function buildFace(head, C) {
  const g = new THREE.Group(); g.position.copy(BONES.head.c).negate(); head.add(g);
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, flatShading: true, ...o });
  const hairM = new THREE.MeshStandardMaterial({ color: 0x3a2415, roughness: 0.55, side: THREE.DoubleSide }), skinM = M(C.skin), white = M(0xf4f0e8, { roughness: 0.25, flatShading: false });
  const eyes = [], lids = [], brows = [];
  for (const s of [1, -1]) {
    const e = new THREE.Group(); e.position.set(s * 0.0315, 1.667, 0.0735); g.add(e);
    const ball = new THREE.Group(); e.add(ball);
    ball.add(new THREE.Mesh(new THREE.SphereGeometry(0.0132, 12, 9), white));
    const iris = new THREE.Mesh(new THREE.CircleGeometry(0.0062, 12), new THREE.MeshStandardMaterial({ color: 0x4a7a86, roughness: 0.3 })); iris.position.z = 0.01235; ball.add(iris);
    const pup = new THREE.Mesh(new THREE.CircleGeometry(0.003, 10), new THREE.MeshBasicMaterial({ color: 0x0b0b0d })); pup.position.z = 0.0127; ball.add(pup);
    const gl = new THREE.Mesh(new THREE.CircleGeometry(0.0012, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); gl.position.set(0.002, 0.0025, 0.0131); ball.add(gl);
    eyes.push({ g: ball, pup });
    const lg = new THREE.SphereGeometry(0.0146, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    const up = new THREE.Mesh(lg, skinM), lo = new THREE.Mesh(lg, skinM); lo.scale.y = -1; lo.material = M(C.skinD, { side: THREE.DoubleSide }); up.material = M(C.skin, { side: THREE.DoubleSide }); e.add(up, lo);
    lids.push({ up, lo });
    const b = new THREE.Group(); b.position.set(s * 0.032, 1.6905, 0.093); g.add(b);
    { // ~90 einzelne Härchen je Braue, innen aufrecht, außen liegend
      const v = []; let sd = s > 0 ? 3 : 5; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 95; i++) { const u = r(), x = -0.0155 + 0.033 * u, th = (1 - u * 0.72) * 0.0036, y = (r() - 0.5) * 2 * th - 0.0022 * u * u + 0.0016 * Math.sin(u * 3), z = 0.0036 - 0.0098 * u * u - 0.0008 * r(), l = 0.0062 * (0.75 + r() * 0.5), a = 1.15 - u * 1.25 + (r() - 0.5) * 0.35, dx = Math.cos(a) * l, dy = Math.sin(a) * l * 0.8; const X = q => q * s; v.push(X(x - 0.00042), y, z, X(x + 0.00042), y - 0.0003, z, X(x + dx), y + dy, z + 0.0013 - u * 0.0018); }
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); bg.computeVertexNormals(); b.add(new THREE.Mesh(bg, hairM)); }
    for (const [l, up] of [[lids[lids.length - 1].up, 1], [lids[lids.length - 1].lo, 0]]) { // Wimpern
      const v = [], R0 = 0.0147; for (let i = 0; i < (up ? 15 : 11); i++) { const a = 0.42 + i / (up ? 14 : 10) * (Math.PI - 0.84), L = up ? 0.0062 : 0.0032, cx = Math.cos(a), cz = Math.sin(a); v.push(cx * R0 - cz * 0.0005, 0.0002, cz * R0 + cx * 0.0005, cx * R0 + cz * 0.0005, 0.0002, cz * R0 - cx * 0.0005, cx * (R0 + L), L * (up ? -0.25 : 0.1), cz * (R0 + L)); }
      const lg2 = new THREE.BufferGeometry(); lg2.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); lg2.computeVertexNormals(); l.add(new THREE.Mesh(lg2, hairM)); }
    brows.push({ g: b, s, y: b.position.y });
  }
  // Mund: 7 Spalten × 4 Reihen (Oberlippe außen/innen, Unterlippe innen/außen)
  const N = 7, mg = new THREE.BufferGeometry(), mp = new Float32Array(N * 4 * 3), mi = [], mc = [];
  const lip = new THREE.Color(C.lip), lipD = new THREE.Color(0x8e4f46), dark = new THREE.Color(0x2a0d0d);
  const strip = (r0, r1) => { for (let i = 0; i < N - 1; i++) { const a = r0 * N + i, b = a + 1, c = r1 * N + i, d = c + 1; mi.push(a, c, b, b, c, d); } };
  strip(0, 1); strip(1, 2); strip(2, 3);
  mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  mg.setIndex(mi); const flat = () => {}; flat();
  mg.addGroup(0, 36, 0); mg.addGroup(36, 36, 1); mg.addGroup(72, 36, 2);
  const mk = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, side: THREE.DoubleSide, flatShading: true });
  const mouth = new THREE.Mesh(mg, [mk(lipD), new THREE.MeshBasicMaterial({ color: dark, side: THREE.DoubleSide }), mk(lip)]); mouth.frustumCulled = false; g.add(mouth);
  const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.006, 0.004), M(0xeee8da)); teeth.position.set(0, 1.5865, 0.0895); g.add(teeth);
  const tears = [1, -1].map(s => { const t = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 6, 5), new THREE.MeshStandardMaterial({ color: 0xbfe4f2, roughness: 0.1, transparent: true, opacity: 0.85 })); t.scale.set(0.8, 1.6, 0.6); t.visible = false; g.add(t); return { m: t, s, t: s > 0 ? 0 : 0.5 }; });
  g.traverse(o => { o.castShadow = false; });

  const schwell = [0, 0];
  const st = { blink: 0, open: 0, smile: 0, wide: 0, up: 0, lid: 0, browIn: 0, browUp: 0, pucker: 0, sneer: 0, cry: 0 };
  const cur = { ...st }; let sig = '';
  return {
    lippen: [mouth.material[0], mouth.material[2]], lippenF: [lipD.clone(), lip.clone()], target: st, cur, gruppe: g, schwell, lids, eyes, hair: hairM,
    update(dt, yaw, pitch, dil) {
      const k = 1 - Math.exp(-dt * 14); for (const n in st) if (n !== 'blink') cur[n] += (st[n] - cur[n]) * k; cur.blink = st.blink;
      eyes.forEach((e, i) => { e.g.rotation.set(pitch, yaw + (i ? 0.03 : -0.03), 0, 'YXZ'); e.pup.scale.setScalar(dil); });
      const cl = Math.min(1, cur.blink + Math.max(0, cur.lid)), wd = Math.max(0, -cur.lid);
      lids.forEach((l, i) => { const sw = schwell[i] || 0, c = Math.max(cl, sw * 0.62); l.up.rotation.x = -0.2 - wd * 0.42 * (1 - sw) + c * 0.86 + pitch * 0.45 * (1 - c); l.lo.rotation.x = 0.52 + wd * 0.15 * (1 - sw) - c * 0.34 - cur.smile * 0.12; });
      for (const b of brows) { b.g.position.y = b.y + cur.browUp * 0.007 - Math.max(0, cur.browIn) * 0.004; b.g.rotation.z = -b.s * (-cur.browIn * 0.42); b.g.position.x = b.s * (0.032 - Math.max(0, cur.browIn) * 0.003); }
      const o = cur.open, w = 0.0245 + Math.max(-0.15, cur.smile) * 0.0075 + cur.wide * 0.005 - cur.pucker * 0.011 - o * 0.002;
      const key = [o, cur.smile, w, cur.sneer].map(x => x.toFixed(3)).join(); if (key !== sig) {
        sig = key;
        for (let i = 0; i < N; i++) {
          const t = i / (N - 1) * 2 - 1, x = t * w, a = 1 - t * t, cy = 1.5875 + (cur.smile > 0 ? 0.0105 : 0.006) * cur.smile * t * t - cur.smile * 0.0015, z = 0.0985 - Math.abs(t) ** 2.2 * 0.0115 * (w / 0.0245) + cur.pucker * 0.004;
          const bow = (i === 3 ? -0.0012 : 0), snr = cur.sneer * 0.005 * (0.4 + Math.abs(t)) * a, op = o * 0.026 * Math.pow(a, 0.6);
          const set = (r, y, dz) => { const q = (r * N + i) * 3; mp[q] = x; mp[q + 1] = y; mp[q + 2] = z + dz; };
          set(0, cy + 0.0052 * a + bow + snr + op * 0.12, -0.0012); set(1, cy + 0.0004 + snr + op * 0.1, 0.0012); set(2, cy - 0.0004 - op, 0.0012 - op * 0.22); set(3, cy - 0.0068 * a - op, -0.0014 - op * 0.25);
        }
        mg.attributes.position.needsUpdate = true; mg.computeVertexNormals(); teeth.visible = o > 0.12 || cur.sneer > 0.4; teeth.position.y = 1.5875 - 0.002 + cur.sneer * 0.001; teeth.scale.x = Math.max(0.5, w / 0.0245);
      }
      for (const t of tears) { t.m.visible = cur.cry > 0.3; if (t.m.visible) { t.t = (t.t + dt * 0.55) % 1; t.m.position.set(t.s * (0.033 + t.t * 0.004), 1.654 - t.t * 0.07, 0.0925 + Math.sin(t.t * 3) * 0.003); } }
      head.children.find(c => c.name === 'jaw').rotation.x = o * 0.3;
    },
  };
}
