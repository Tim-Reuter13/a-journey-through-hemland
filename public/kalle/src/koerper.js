// Lädt das selbst modellierte Körpernetz (Werkstatt: tools/kalle-skulptur) und macht daraus die Geometrie.
// Zwei Personen teilen sich ein Netz: Fassung A (Kalle) und Fassung B (Ralf: breiter, schwerer, kantiger).
import * as THREE from 'three';
import { alt } from './haut.js';

let D = null; const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export async function ladeMensch(url) {
  let buf = new Uint8Array(await (await fetch(url)).arrayBuffer());
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const L = new DataView(buf.buffer).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + L))), n = H.n; let at = 4 + L; const nimm = (T, k) => { const a = new T(buf.buffer.slice(at, at + k * T.BYTES_PER_ELEMENT)); at += k * T.BYTES_PER_ELEMENT; return a; };
  const di = nimm(Uint16Array, H.i + (H.i & 1)), ix = new Uint32Array(H.i); for (let i = 0, p = 0; i < H.i; i++) { p = (p + di[i]) & 65535; ix[i] = p; }
  const dp = nimm(Uint16Array, n * 6), dn = nimm(Uint16Array, n * 6), pos = [new Float32Array(n * 3), new Float32Array(n * 3)], nor = [new Float32Array(n * 3), new Float32Array(n * 3)];
  for (let i = 0; i < n * 6; i++) { if (i >= 6) { dp[i] += dp[i - 6]; dn[i] += dn[i - 6]; } const v = (i / 6) | 0, k = i - v * 6, a = k % 3, w = k < 3 ? 0 : 1; pos[w][v * 3 + a] = dp[i] * 2 / 65535 - (a === 1 ? 0 : 1); nor[w][v * 3 + a] = (dn[i] << 16 >> 16) / 8191; }
  D = { ...H, ix, pos, nor, si: nimm(Uint8Array, n * 4), sw: nimm(Uint8Array, n * 4), mi: nimm(Uint8Array, n * 2), mw: nimm(Uint8Array, n * 2) };
  const Z = nimm(Uint8Array, n * 8); D.zone = k => Z.subarray(k * n, k * n + n); D.mg = nimm(Int8Array, n * 6);
}

// Geometrie für eine Person. boneIdx: Name → Platz in der Knochenliste; haarlinie(x,z) → Höhe der Haargrenze
export function koerperGeo(fassung, boneIdx, haarlinie) {
  const n = D.n, g = new THREE.BufferGeometry(), map = D.bones.map(boneIdx), P = D.pos[fassung].slice(), N = D.nor[fassung].slice(), si = new Uint16Array(n * 4), z = D.zone, ss = THREE.MathUtils.smoothstep;
  for (let i = 0; i < n * 4; i++) si[i] = map[D.si[i]];
  const zo = new Uint8Array(n * 4), zp = new Uint8Array(n * 4), ax = new Uint8Array(n * 4), teil = z(7);
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], q = P[i * 3 + 2], a = Math.abs(x), haut = teil[i] === 0; zo[i * 4] = z(0)[i]; zo[i * 4 + 1] = z(1)[i]; zo[i * 4 + 2] = z(2)[i]; zo[i * 4 + 3] = z(6)[i]; zp[i * 4] = z(3)[i]; zp[i * 4 + 1] = z(4)[i]; zp[i * 4 + 2] = z(5)[i]; zp[i * 4 + 3] = teil[i];
    if (haut && y > 1.5) { const ohr = a > 0.0715 && y > 1.625 && y < 1.705 && q > -0.045 && q < 0.02; // Bartschatten, Kopfhaut
      const ya = alt(y), bart = ohr ? 0 : ss(ya, 1.505, 1.535) * (1 - ss(ya, 1.612 + 0.75 * Math.max(0, a - 0.040), 1.626 + 0.75 * Math.max(0, a - 0.040))) * ss(q, -0.004, 0.016) * (1 - ss(1 - Math.hypot((a - 0.034) / 0.02, (ya - 1.612) / 0.014), 0, 0.6) * 0.8) + (a < 0.03 && ya > 1.598 && ya < 1.622 ? 0.35 : 0) * ss(q, 0.07, 0.08);
      ax[i * 4] = 255 * Math.min(1, bart); ax[i * 4 + 1] = ohr ? 0 : 255 * ss(y - haarlinie(x, q), -0.004, 0.007); }
    ax[i * 4 + 2] = teil[i] === 1 ? 255 * Math.max(ss(a, 0.2, 0.31), 1 - ss(y, 0.93, 1.12)) : 0; // Stoff schwingt
    ax[i * 4 + 3] = teil[i] === 0 || teil[i] === 1 ? 255 * Math.min(1, 0.8 * Math.exp(-(((a - 0.085) / 0.05) ** 2) - (((y - 1.35) / 0.05) ** 2)) * (q > 0.03) + (0.55 + fassung) * Math.exp(-((a / 0.09) ** 2) - (((y - 1.09) / 0.08) ** 2)) * (q > 0.02)) : 0; // weiches Gewebe
  }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(D.sw.slice(), 4, true));
  g.setAttribute('aBl', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('aMi', new THREE.BufferAttribute(D.mi.slice(), 2)); g.setAttribute('aMw', new THREE.BufferAttribute(D.mw.slice(), 2, true));
  const m1 = new Int8Array(n * 4), m2 = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { m1[i * 4 + k] = D.mg[i * 6 + k]; m2[i * 4 + k] = D.mg[i * 6 + 3 + k]; }
  g.setAttribute('aMa', new THREE.BufferAttribute(m1, 4, true)); g.setAttribute('aMb', new THREE.BufferAttribute(m2, 4, true)); g.setAttribute('aZo', new THREE.BufferAttribute(zo, 4, true)); g.setAttribute('aZp', new THREE.BufferAttribute(zp, 4, true)); g.setAttribute('aX', new THREE.BufferAttribute(ax, 4, true));
  g.userData.voll = D.ix.slice(); return g;
}
export const ATTR = ['position', 'normal', 'skinIndex', 'skinWeight', 'aBl', 'aMi', 'aMw', 'aMa', 'aMb', 'aZo', 'aZp', 'aX'];

// Liegt der Punkt der Haut unter dem Shirt? (nur dort wird sie weggelassen)
const sA = Math.sin(0.7), cA = Math.cos(0.7);
export const unterStoff = (x, y) => { const a = Math.abs(x), qy = -((a - 0.183) * sA - (y - 1.43) * cA); return y < (a > 0.115 ? 1.5 : 1.42) && (a < 0.235 || qy > -0.165) && (y > 0.965 || a < 0.2); };
// Aktiven Index bauen: mit Shirt ohne verdeckte Haut, ohne Shirt ohne Stoff
export function waehle(g, hemd) {
  const I = g.userData.voll, P = g.attributes.position.array, T = g.attributes.aZp.array, out = new Uint32Array(I.length); let k = 0;
  for (let i = 0; i < I.length; i += 3) { const a = I[i], b = I[i + 1], c = I[i + 2], t = T[a * 4 + 3]; if (t === 0 && P[a * 3 + 1] < 0.985 && P[b * 3 + 1] < 0.985 && Math.abs(P[a * 3]) < 0.25) continue; if (t === 1 ? !hemd : hemd && t === 0 && unterStoff(P[a * 3], P[a * 3 + 1]) && unterStoff(P[b * 3], P[b * 3 + 1]) && unterStoff(P[c * 3], P[c * 3 + 1])) continue; out[k++] = a; out[k++] = b; out[k++] = c; }
  g.setIndex(new THREE.BufferAttribute(out.slice(0, k), 1));
}

// Gleichmäßig verteilte Stichproben auf der Haut: maske(x,y,z) → 0..1
export function streuer(fassung, maske, minY = 0, maxY = 2) {
  const P = D.pos[fassung], N = D.nor[fassung], T = D.zone(7), I = D.ix, cum = [], tri = []; let s = 0; const a = V(), b = V(), c = V();
  for (let i = 0; i < I.length; i += 3) { const u = I[i]; if (T[u]) continue; const y = P[u * 3 + 1]; if (y < minY || y > maxY) continue; a.fromArray(P, u * 3); b.fromArray(P, I[i + 1] * 3); c.fromArray(P, I[i + 2] * 3); const m = Math.max(maske(a.x, a.y, a.z), maske(b.x, b.y, b.z), maske(c.x, c.y, c.z)); if (m <= 0) continue; const f = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2; s += f; cum.push(s); tri.push(i); }
  return (r0, r1) => { const z = r0 * s; let lo = 0, hi = cum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < z) lo = m + 1; else hi = m; } const i = tri[lo] || 0, w = lo ? cum[lo - 1] : 0; let u = (z - w) / Math.max(1e-12, cum[lo] - w), v = r1; if (u + v > 1) { u = 1 - u; v = 1 - v; } const w0 = 1 - u - v, A = I[i] * 3, B = I[i + 1] * 3, C = I[i + 2] * 3, p = V(), n = V(); p.set(P[A] * w0 + P[B] * u + P[C] * v, P[A + 1] * w0 + P[B + 1] * u + P[C + 1] * v, P[A + 2] * w0 + P[B + 2] * u + P[C + 2] * v); n.set(N[A] * w0 + N[B] * u + N[C] * v, N[A + 1] * w0 + N[B + 1] * u + N[C + 1] * v, N[A + 2] * w0 + N[B + 2] * u + N[C + 2] * v).normalize(); return { p, n, d: maske(p.x, p.y, p.z), v: I[i], area: s }; };
}

// Strahl gegen den bewegten Körper: je Knochen starr gerechnet, dafür ohne das ganze Netz zu verformen
const M = new THREE.Matrix4(), Ri = new THREE.Ray(), A0 = V(), B0 = V(), C0 = V(), X0 = V();
export function strahl(mesh, ray) {
  const g = mesh.geometry, I = g.index.array, P = g.attributes.position.array, si = g.attributes.skinIndex.array, sk = mesh.skeleton;
  if (g.userData.nachKnochen?.I !== I) { const L = new Map(); for (let i = 0; i < I.length; i += 3) { const b = si[I[i] * 4]; let e = L.get(b); if (!e) L.set(b, e = { t: [], box: new THREE.Box3() }); e.t.push(i); for (let k = 0; k < 3; k++) e.box.expandByPoint(A0.fromArray(P, I[i + k] * 3)); } g.userData.nachKnochen = { I, L }; }
  let best = null; for (const [b, e] of g.userData.nachKnochen.L) { M.multiplyMatrices(sk.bones[b].matrixWorld, sk.boneInverses[b]).invert(); Ri.copy(ray).applyMatrix4(M); if (!Ri.intersectsBox(e.box)) continue; for (const i of e.t) { const h = Ri.intersectTriangle(A0.fromArray(P, I[i] * 3), B0.fromArray(P, I[i + 1] * 3), C0.fromArray(P, I[i + 2] * 3), true, X0); if (h) { const t = X0.distanceTo(Ri.origin); if (!best || t < best.t) best = { t, bone: sk.bones[b].name, point: ray.at(t, V()) }; } } } return best;
}
