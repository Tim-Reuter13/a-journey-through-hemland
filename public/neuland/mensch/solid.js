// Feste Oberflächen: jedes Körperteil hat eine Abstandsfunktion, die zum sichtbaren Mesh passt.
// Physik, Zielposen und Finger benutzen dieselben Formen – darum kann nichts ineinanderstecken.
import { Vector3, Quaternion } from 'three';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
// e: elliptischer Zylinder [rx, rz, y0, y1, zMitte], c: Kapsel [r, y0, y1], h: Kopf, b: Schuh
export const FORM = { chest: ['e', 0.176, 0.126, -0.12, 0.09, 0], spine: ['e', 0.154, 0.117, -0.09, 0.1, 0.002], pelvis: ['e', 0.167, 0.123, -0.07, 0.07, -0.004], head: ['h'] };
for (const S of ['L', 'R']) Object.assign(FORM, { ['uarm' + S]: ['c', 0.044, -0.145, 0.1], ['farm' + S]: ['c', 0.036, -0.13, 0.13], ['hand' + S]: ['c', 0.022, -0.05, 0.05], ['thigh' + S]: ['c', 0.075, -0.2125, 0.13], ['shin' + S]: ['c', 0.054, -0.2, 0.2], ['foot' + S]: ['b'] });

// Hüllkugel je Form um den Knochenmittelpunkt: Was weiter weg ist, muss nicht genau gerechnet werden
export const HUELLE = {}; for (const k in FORM) { const f = FORM[k]; HUELLE[k] = (f[0] === 'c' ? Math.max(Math.abs(f[2]), Math.abs(f[3])) + f[1] : f[0] === 'e' ? Math.hypot(Math.max(f[1], f[2]) + Math.abs(f[5]), Math.max(Math.abs(f[3]), Math.abs(f[4]))) : f[0] === 'h' ? 0.145 : 0.165) + 0.004; }
// Abstand des Punkts p (Knochenraum) zur Oberfläche; n = Normale nach außen (Knochenraum)
export function partSdf(name, p, n) {
  const f = FORM[name];
  if (f[0] === 'c') { const y = Math.max(f[2], Math.min(f[3], p.y)); n.set(p.x, p.y - y, p.z); const l = n.length(); if (l < 1e-6) { n.set(0, 0, 1); return -f[1]; } n.multiplyScalar(1 / l); return l - f[1]; }
  if (f[0] === 'e') {
    const y = Math.max(f[3], Math.min(f[4], p.y)), z = p.z - f[5], k = Math.hypot(p.x / f[1], z / f[2]); if (k < 1e-4) { n.set(0, 0, 1); return -f[2]; }
    const l = Math.hypot(p.x, z), d = (k - 1) * l / k; n.set(p.x / (f[1] * f[1]), 0, z / (f[2] * f[2])).normalize(); const dy = p.y - y; if (dy === 0) return d; const o = Math.max(0, d), t = Math.hypot(o, dy); n.multiplyScalar(o / t); n.y = dy / t; return t;
  }
  if (f[0] === 'h') { const z = p.z + 0.013, jaw = p.y < -0.06 ? 0.82 : 1, a = p.x / (0.077 * jaw), b = p.y / 0.12, c = z / 0.1, k = Math.sqrt(a * a + b * b + c * c); if (k < 1e-4) { n.set(0, 0, 1); return -0.08; } n.set(a / 0.077, b / 0.12, c / 0.1).normalize(); return (k - 1) * Math.hypot(p.x, p.y, z) / k; }
  const x = Math.abs(p.x) - 0.02, y = Math.abs(p.y) - 0.02, z = Math.abs(p.z) - 0.105, ox = Math.max(0, x), oy = Math.max(0, y), oz = Math.max(0, z), l = Math.hypot(ox, oy, oz); // Schuh
  if (l < 1e-6) { n.set(Math.sign(p.x) || 1, 0, 0); return Math.max(x, y) - 0.026; } n.set(ox * Math.sign(p.x) / l, oy * Math.sign(p.y) / l, oz * Math.sign(p.z) / l); return l - 0.026;
}
export function boxDist(l, h, n) { // Abstand zu einem Quader mit Normale
  const ax = Math.abs(l.x) - h.x, ay = Math.abs(l.y) - h.y, az = Math.abs(l.z) - h.z; if (ax <= 0 && ay <= 0 && az <= 0) { if (ax >= ay && ax >= az) { n.set(Math.sign(l.x) || 1, 0, 0); return ax; } if (ay >= az) { n.set(0, Math.sign(l.y) || 1, 0); return ay; } n.set(0, 0, Math.sign(l.z) || 1); return az; }
  n.set(ax > 0 ? ax * Math.sign(l.x) : 0, ay > 0 ? ay * Math.sign(l.y) : 0, az > 0 ? az * Math.sign(l.z) : 0); const d = n.length(); n.multiplyScalar(1 / d); return d;
}
const tl = V(), tn = V(), tq = new Quaternion();
// Liste fester Formen in Reichweite; jede liefert dist(weltpunkt, normale)
export const bodyShape = (name, get) => ({ name, fern(w, r) { const R = HUELLE[name] + r; return w.distanceToSquared(get(name).p) > R * R; }, dist(w, n) { const x = get(name); tq.copy(x.q).conjugate(); tl.copy(w).sub(x.p).applyQuaternion(tq); const d = partSdf(name, tl, n); n.applyQuaternion(x.q); return d; } });
export const statShape = s => ({ name: s.tag || 'welt', stat: s, fern(w, r) { const R = s.R + r; return w.distanceToSquared(s.c) > R * R; }, dist(w, n) { tl.copy(w).sub(s.c).applyQuaternion(s.qi); const d = boxDist(tl, s.half, n); n.applyQuaternion(s.q); return d; } });
export const propShape = b => ({ name: b.kind, prop: b, fern(w, r) { const R = b.half.length() + r; return w.distanceToSquared(b.p) > R * R; }, dist(w, n) { if (b.isBall) { n.copy(w).sub(b.p); const l = n.length() || 1e-6; n.multiplyScalar(1 / l); return l - b.half.x; } tq.copy(b.q).conjugate(); tl.copy(w).sub(b.p).applyQuaternion(tq); const d = boxDist(tl, b.half, n); n.applyQuaternion(b.q); return d; } });
// Punkt mit Radius r aus allen Formen schieben; out = Verschiebung, Rückgabe = tiefste Eindringung
export function pushOut(shapes, w, r, out, skip) {
  let deep = 0; out.set(0, 0, 0); for (const s of shapes) { if (skip && skip(s) || s.fern && s.fern(w, r)) continue; const d = r - s.dist(w, tn); if (d > 0) { const have = out.dot(tn); if (have < d) out.addScaledVector(tn, d - Math.max(0, have)); if (d > deep) deep = d; } } return deep;
}
