// Lädt den Menschen: Kopf aus einem Gesichtsscan-Modell (USC ICT-FaceKit, MIT), Körper aus MakeHuman (CC0), zu einem Netz verbunden.
// Aus einer „DNA“ (Geschlecht, Alter, Muskeln, Gewicht, Herkunft, 28 Gesichtszüge) entsteht hier die Form jeder Person,
// dazu die Mimik: 50 gescannte Gesichtsausdrücke, die Punkt für Punkt überlagert werden.
import * as THREE from 'three';
import { kern, feld, drin, zeiger as z_ } from './kern.js';

let D = null; const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, ss = THREE.MathUtils.smoothstep;
export async function entpackt(url) { let b = new Uint8Array(await (await fetch(url)).arrayBuffer()); if (b[0] === 0x1f && b[1] === 0x8b) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); return b; }
export function lies(buf) { // Kopf (JSON) + Datenfelder
  const L = new DataView(buf.buffer).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + L))), A = {}, T = { u1: Uint8Array, i1: Int8Array, u2: Uint16Array, i2: Int16Array, f4: Float32Array, u4: Uint32Array }; let at = 4 + L; for (const [n, t, k] of H.teile) { const C = T[t], bytes = k * C.BYTES_PER_ELEMENT; A[n] = new C(buf.buffer.slice(at, at + bytes)); at += (bytes + 3) & ~3; } return { H, A };
}
export const summe = (a, spalten, f = 1) => { const n = a.length / spalten, o = new Float32Array(a.length); for (let s = 0; s < spalten; s++) { let q = 0; for (let i = 0; i < n; i++) { q += a[s * n + i]; o[i * spalten + s] = q * f; } } return o; }; // Differenzen → Werte, Zeile für Zeile
const lauf = a => { const o = new Uint32Array(a.length); let p = 0; for (let i = 0; i < a.length; i++) { p = (p + a[i]) & 65535; o[i] = p; } return o; };

export const FACE_B = 256; export let FACE_H = 1;
export async function ladeMensch(url, lod) {
  const Lp = lod ? entpackt(lod) : null, { H, A } = lies(await entpackt(url)), n = H.n, nh = H.nhv; D = { ...H }; FACE_H = Math.ceil(nh / FACE_B);
  D.ix = lauf(A.ix); D.h2 = A.h2; D.bv = A.bv; D.n2 = A.n2; D.kan = new Uint32Array(n); for (let i = 0; i < n; i++) D.kan[i] = H.kanrel ? i - A.kan[i] : A.kan[i];
  D.uv = summe(A.uv, 2, 1 / 32767); D.zone = k => A.zon.subarray(k * n, k * n + n); const drehe = (a, k) => { const o = new a.constructor(a.length); for (let s = 0; s < k; s++) for (let i = 0; i < n; i++) o[i * k + s] = a[s * n + i]; return o; };
  D.si = drehe(A.si, 4); D.sw = drehe(A.sw, 4); D.mi = drehe(A.mi, 2); D.mw = drehe(A.mw, 2); D.mg = drehe(A.mg, 6);
  D.hp = summe(A.hp, 3, H.sp); D.cv = summe(A.cv, 3, H.sp); for (const a of [D.hp, D.cv]) for (let i = 1; i < a.length; i += 3) a[i] += 0.9; D.cf = lauf(A.cf); D.ki = A.ki; D.kv = summe(A.kv, 3, 2e-5);
  const F = H.formen.length; D.cd = summe(A.cd, F * 3, H.sf); D.wi = A.wi; D.kd = summe(A.kd, F * 3, H.sf); D.id = summe(A.id, H.ni * 3, H.sf);
  { const w = new Uint8Array(nh); for (const i of D.wi) w[i] = 1; D.fest = []; for (let i = 0; i < nh; i++) if (!w[i]) D.fest.push(i); }
  D.mimik = H.ex.map((nm, k) => { const a = H.eb[k], b = H.eb[k + 1], ix = feld(Uint16Array, b - a), v = feld(Float32Array, (b - a) * 3); let p = 0; for (let i = 0; i < b - a; i++) { p += A.ei[a + i]; ix[i] = p; } for (let s = 0; s < 3; s++) { let q = 0; for (let i = 0; i < b - a; i++) { q += A.ev[a * 3 + s * (b - a) + i]; v[i * 3 + s] = q * H.se; } } return { nm, ix, v }; }); D.mix = Object.fromEntries(H.ex.map((e, i) => [e, i]));
  // Netzaufbau der Körperflächen: ein Schritt Catmull-Clark
  const C = D.cf, nf = C.length / 4, E = new Map(), ev = [], ea = [], fe = new Uint32Array(C.length); for (let f = 0; f < nf; f++) for (let j = 0; j < 4; j++) { const a = C[f * 4 + j], b = C[f * 4 + (j + 1) % 4], k = a < b ? a * 65536 + b : b * 65536 + a; let e = E.get(k); if (e === undefined) { e = ea.length; E.set(k, e); ev.push(Math.min(a, b), Math.max(a, b)); ea.push([f, f, 1]); } else { ea[e][1] = f; ea[e][2]++; } fe[f * 4 + j] = e; } D.ev = new Uint32Array(ev); D.ea = ea; D.nf = nf; D.ne = ea.length;
  D.basis = netz({ leer: true }); D.tri = D.ix; { const t = []; for (let i = 0; i < D.ix.length; i += 3) { const a = D.ix[i], b = D.ix[i + 1], c = D.ix[i + 2]; if (a < H.nH && b < H.nH && c < H.nH) t.push(D.h2[a], D.h2[b], D.h2[c]); } D.kopfTri = new Uint32Array(t); }
  D.lod = []; if (Lp) { const b = await Lp, v = new DataView(b.buffer, b.byteOffset, b.byteLength); for (let at = 0; at + 4 <= b.byteLength;) { const m = v.getUint32(at, true), o = new Uint32Array(m * 3); at += 4; for (let i = 0; i < m * 3; i++, at += 2) o[i] = v.getUint16(at, true); D.lod.push(o); } } // gröbere Netze aus denselben Punkten (werk/lod.cpp)
  fingerOrdnen(); return D;
}
// Die Gewichte der Finger sind nach Nähe verteilt: wo sich zwei Finger in der Grundhaltung fast berühren, hingen Punkte am Nachbarn und zogen
// beim Zeigen einen Hautzipfel mit. Unterhalb der Schwimmhaut ist jeder Finger ein eigener Schlauch im Netz – der gehört ganz zu ihm.
function fingerOrdnen() {
  const P = D.basis?.P; if (!P) return; const n = D.n, I = D.ix, K = D.kan, nm = D.bones, H0 = [0.58886, 0.94815]; // Handwurzel in der Grundhaltung
  for (const s of [1, -1]) {
    const S = s > 0 ? 'L' : 'R', ist = nm.map(b => { const m = /^f([LR])(\d|T)([ab])$/.exec(b); return m && m[1] === S ? [m[2] === 'T' ? 4 : +m[2], m[3]] : null; }), nr = (i, t) => nm.indexOf('f' + S + (i === 4 ? 'T' : i) + t), hd = nm.indexOf('hand' + S), dx = s * Math.sin(0.7), dy = -Math.cos(0.7), loc = new Float32Array(n).fill(9);
    for (let i = 0; i < n; i++) { let da = 0; for (let k = 0; k < 4; k++) if (D.sw[i * 4 + k] && ist[D.si[i * 4 + k]]) da = 1; if (da) loc[i] = -((P[i * 3] - s * H0[0]) * dx + (P[i * 3 + 1] - H0[1]) * dy); }
    const f = new Int32Array(n).map((_, i) => K[i]), w = i => { while (f[i] !== i) i = f[i] = f[f[i]]; return i; }, nb = new Map(), da = (a, b) => (nb.get(a) || nb.set(a, new Set()).get(a)).add(b);
    for (let t = 0; t < I.length; t += 3) { const v = [K[I[t]], K[I[t + 1]], K[I[t + 2]]]; if (v.some(i => loc[i] > 0.02)) continue; for (let e = 0; e < 3; e++) { da(v[e], v[(e + 1) % 3]); da(v[(e + 1) % 3], v[e]); } if (v.every(i => loc[i] < -0.0335)) { f[w(v[0])] = w(v[1]); f[w(v[1])] = w(v[2]); } }
    const G = new Map(); for (let i = 0; i < n; i++) { if (loc[i] > -0.0335) continue; const c = w(K[i]), g = G.get(c) || G.set(c, { s: [0, 0, 0, 0, 0], L: [] }).get(c); g.L.push(i); for (let k = 0; k < 4; k++) { const q = ist[D.si[i * 4 + k]]; if (q) g.s[q[0]] += D.sw[i * 4 + k]; } }
    for (const g of G.values()) { if (g.L.length < 30) continue; const z = g.s.indexOf(Math.max(...g.s)); for (const i of g.L) for (let k = 0; k < 4; k++) { const q = ist[D.si[i * 4 + k]]; if (q && q[0] !== z) D.si[i * 4 + k] = nr(z, q[1]); } }
    for (let i = 0; i < n; i++) if (loc[i] < 0.034 && P[i * 3 + 2] > 0.040) for (let k = 0; k < 4; k++) { const q = ist[D.si[i * 4 + k]]; if (q && q[0] !== 4) D.si[i * 4 + k] = nr(4, q[1]); } // der Daumen steht seitlich ab; seine Innenseite hing zum Teil noch an der Handfläche
    for (let i = 0; i < n; i++) { const z = P[i * 3 + 2] + 0.01; if (loc[i] > 0.034 || z < 0.042) continue; const u = 0.80 * (0.045 - loc[i]) + 0.60 * (z - 0.034), h = 1 - ss(u, 0.020, 0.038); let a = 0, b = 0, m = 0; for (let k = 0; k < 4; k++) { const x = D.sw[i * 4 + k], q = D.si[i * 4 + k]; if (q === hd) m += x; else if (ist[q]?.[1] === 'b') b += x; else a += x; } const weg = m * (1 - h), t = ss(u, 0.036, 0.056); if (weg < 1) continue; m -= weg; a += weg * (1 - t); b += weg * t; const g = [Math.round(m), Math.round(a), 0, 0]; g[2] = Math.max(0, 255 - g[0] - g[1]); const id = [hd, nr(4, 'a'), nr(4, 'b'), hd]; for (let k = 0; k < 4; k++) { D.si[i * 4 + k] = id[k]; D.sw[i * 4 + k] = g[k]; } }
    // Schwimmhaut dazwischen: Gewichte über die Nachbarn glätten, damit sie weich nachgibt
    const fin = i => { const a = [0, 0, 0, 0, 0]; let h = 0; for (let k = 0; k < 4; k++) { const q = ist[D.si[i * 4 + k]]; if (q) { a[q[0]] += D.sw[i * 4 + k]; h = 1; } } return h ? a.indexOf(Math.max(...a)) : -1; }; let Z = new Set(); for (const [i, L] of nb) if (loc[i] > -0.0335) { const a = fin(i); for (const j of L) if (fin(j) !== a) { Z.add(i); break; } } for (let q = 0; q < 2; q++) for (const i of [...Z]) for (const j of nb.get(i)) if (loc[j] > -0.0335) Z.add(j);
    const W = i => { const m = new Map(); for (let k = 0; k < 4; k++) if (D.sw[i * 4 + k]) m.set(D.si[i * 4 + k], (m.get(D.si[i * 4 + k]) || 0) + D.sw[i * 4 + k] / 255); return m; }; let A = new Map(); for (const i of nb.keys()) A.set(i, W(i)); for (let q = 0; q < 10; q++) { const B = new Map(A); for (const i of Z) { const m = new Map(), L = nb.get(i), g = 0.7 / L.size; for (const [b, x] of A.get(i)) m.set(b, x * 0.3); for (const j of L) for (const [b, x] of A.get(j)) m.set(b, (m.get(b) || 0) + x * g); B.set(i, m); } A = B; }
    for (let i = 0; i < n; i++) { const c = K[i]; if (!Z.has(c)) continue; const L = [...A.get(c)].sort((a, b) => b[1] - a[1]).slice(0, 4), su = L.reduce((a, x) => a + x[1], 0); let r = 255; for (let k = 0; k < 4; k++) { const x = L[k], q = x ? Math.min(r, Math.round(x[1] / su * 255)) : 0; D.si[i * 4 + k] = x ? x[0] : hd; D.sw[i * 4 + k] = q; r -= q; } D.sw[i * 4] += r; }
  }
}
function glatt(P) { // Catmull-Clark: Eckpunkte, Kanten, Flächen
  const C = D.cf, nc = P.length / 3, nf = D.nf, ne = D.ne, o = new Float32Array((nc + ne + nf) * 3), Fo = (nc + ne) * 3, Eo = nc * 3, n = new Float32Array(nc), m = new Float32Array(nc), Q = new Float32Array(nc * 3), R = new Float32Array(nc * 3), rn = new Uint8Array(nc), rb = new Float32Array(nc * 3);
  for (let f = 0; f < nf; f++) for (let k = 0; k < 3; k++) { const v = (P[C[f * 4] * 3 + k] + P[C[f * 4 + 1] * 3 + k] + P[C[f * 4 + 2] * 3 + k] + P[C[f * 4 + 3] * 3 + k]) / 4; o[Fo + f * 3 + k] = v; for (let j = 0; j < 4; j++) Q[C[f * 4 + j] * 3 + k] += v; } for (let i = 0; i < C.length; i++) n[C[i]]++;
  for (let e = 0; e < ne; e++) { const a = D.ev[e * 2], b = D.ev[e * 2 + 1], [f0, f1, c] = D.ea[e]; m[a]++; m[b]++; if (c < 2) { rn[a]++; rn[b]++; } for (let k = 0; k < 3; k++) { const mi = (P[a * 3 + k] + P[b * 3 + k]) / 2; R[a * 3 + k] += mi; R[b * 3 + k] += mi; if (c < 2) { rb[a * 3 + k] += mi; rb[b * 3 + k] += mi; } o[Eo + e * 3 + k] = c < 2 ? mi : (mi * 2 + o[Fo + f0 * 3 + k] + o[Fo + f1 * 3 + k]) / 4; } }
  for (let i = 0; i < nc; i++) for (let k = 0; k < 3; k++) { const j = i * 3 + k; o[j] = rn[i] ? P[j] * 0.5 + rb[j] / rn[i] * 0.5 : (Q[j] / n[i] + 2 * R[j] / m[i] + (n[i] - 3) * P[j]) / n[i]; } return o;
}
const schnitt = (y, z) => y - (1.535 - 0.35 * (z + 0.005));
export function gewichte(d) { // DNA → Anteile der Körperformen
  const g = clamp(d.g || 0, 0, 1), m = clamp(d.mus ?? 0.5, 0, 1), w = clamp(d.gew ?? 0.5, 0, 1), a = clamp(((d.alt ?? 30) - 25) / 60, 0, 1), hi = x => Math.max(0, 2 * x - 1), lo = x => Math.max(0, 1 - 2 * x); return { frau: g, mk: (1 - g) * hi(m), ms: (1 - g) * lo(m), md: 1.7 * (1 - g) * hi(w), mn: 1.25 * (1 - g) * lo(w), fk: g * hi(m), fs: g * lo(m), fd: 1.6 * g * hi(w), fn: 1.2 * g * lo(w), ma: (1 - g) * a, fa: g * a, asia: clamp(d.asia || 0, 0, 1) * 0.62, afrika: clamp(d.afrika || 0, 0, 1) * 0.8 };
}
// Form einer Person: Positionen und Normalen aller Punkte, Augenlage
export function netz(d) {
  const w = gewichte(d), W = D.formen.map(k => w[k] || 0), F = W.length, nc = D.nc, c = D.cv.slice(), dd = new Float32Array(nc * 3), id = d.id || [], NI = D.ni, akt = W.map((x, i) => i).filter(i => W[i]);
  for (let i = 0; i < nc; i++) for (const f of akt) for (let k = 0; k < 3; k++) dd[i * 3 + k] += W[f] * D.cd[(i * F + f) * 3 + k]; const fein = glatt(c), fd = akt.length ? glatt(dd) : new Float32Array(fein.length);
  for (let i = 0; i < D.ki.length; i++) for (let k = 0; k < 3; k++) fein[D.ki[i] * 3 + k] += D.kv[i * 3 + k];
  for (let i = 0; i < fein.length; i += 3) { const x = Math.abs(fein[i]), y = fein[i + 1]; if (y > 1.36 && x < 0.2) fd[i + 1] *= 1 - 0.92 * ss(schnitt(y, fein[i + 2]), -0.10, -0.01); fein[i] += fd[i]; fein[i + 1] += fd[i + 1]; fein[i + 2] += fd[i + 2]; }
  const K = D.hp.slice(); { const a = D.wi, n = a.length, I = []; for (let i = 0; i < NI; i++) if (id[i]) I.push(i); const fr = D.formen.indexOf('frau'), mann = d.leer ? 0 : 0.40 * (1 - (d.g || 0)); for (let q = 0; q < n; q++) { const o = a[q] * 3, fad = ss(schnitt(D.hp[o + 1], D.hp[o + 2]), 0.008, 0.06); for (let k = 0; k < 3; k++) { let s = 0; for (const f of akt) s += W[f] * D.kd[(q * F + f) * 3 + k]; s -= mann * fad * D.kd[(q * F + fr) * 3 + k]; for (const i of I) s += id[i] * D.id[(q * NI + i) * 3 + k]; K[o + k] += s; } } const t = [0, 0, 0]; for (let k = 0; k < 3; k++) { for (const f of akt) t[k] += W[f] * D.kf[f][k]; for (const i of I) t[k] += id[i] * D.idf[i][k]; } for (const v of D.fest) for (let k = 0; k < 3; k++) K[v * 3 + k] += t[k]; }
  schnitzen(K, D.hp, d); griffe(K, D.hp, d);
  const n = D.n, P = new Float32Array(n * 3); let o = 0; for (let i = 0; i < D.nH; i++, o += 3) { const a = D.h2[i] * 3; P[o] = K[a]; P[o + 1] = K[a + 1]; P[o + 2] = K[a + 2]; } for (let i = 0; i < D.nB; i++, o += 3) { const a = D.bv[i] * 3; P[o] = fein[a]; P[o + 1] = fein[a + 1]; P[o + 2] = fein[a + 2]; } for (let i = 0; i < D.n2.length; i++, o += 3) { const a = D.n2[i] * 3; P[o] = K[a]; P[o + 1] = K[a + 1]; P[o + 2] = K[a + 2]; }
  if ((d.g || 0) > 0.3 && !d.leer) glattBrust(P);
  // Augäpfel dorthin setzen, wo die Lider sie umschließen
  const augen = [0, 1].map(s => { const c0 = [s ? -0.0305 : 0.0305, 1.667, 0.0735], L = [...D.lid[s ? 'Ro' : 'Lo'], ...D.lid[s ? 'Ru' : 'Lu']], c = c0.slice(); for (let k = 0; k < 3; k++) { let q = 0; for (const i of L) q += K[i * 3 + k] - D.hp[i * 3 + k]; c[k] += q / L.length; } const ab = i => Math.hypot(K[i * 3] - c[0], K[i * 3 + 1] - c[1], K[i * 3 + 2] - c[2]) - Math.hypot(D.hp[i * 3] - c0[0], D.hp[i * 3 + 1] - c0[1], D.hp[i * 3 + 2] - c0[2]); for (let it = 0; it < 4; it++) { let q = 0, mi = 1; for (const i of L) { const e = ab(i); q += e / L.length; mi = Math.min(mi, e); } c[2] += (0.5 * q + 0.5 * mi) * 1.05; } return c; });
  return { P, N: normalen(P, D.ix, D.kan), K, augen, w };
}
// Unter Kleidung soll sich nichts abzeichnen: die Brust ist eine glatte Wölbung (Ausgleichsfläche aus dem Ring darum herum)
function glattBrust(P) {
  for (const s of [1, -1]) { const q = 42238 * 3, c = [P[q] * s, P[q + 1], P[q + 2]], nah = []; for (let i = D.nH; i < D.nH + D.nB; i++) { const x = P[i * 3] - c[0], y = P[i * 3 + 1] - c[1], z = P[i * 3 + 2] - c[2], r = Math.hypot(x, y, z); if (r < 0.030) nah.push([i, x, y, r]); }
    const M = Array.from({ length: 6 }, () => new Float64Array(7)); for (const [i, x, y, r] of nah) if (r > 0.0165) { const f = [1, x, y, x * x, x * y, y * y]; for (let a = 0; a < 6; a++) { for (let b = 0; b < 6; b++) M[a][b] += f[a] * f[b]; M[a][6] += f[a] * P[i * 3 + 2]; } }
    for (let a = 0; a < 6; a++) { let p = a; for (let b = a + 1; b < 6; b++) if (Math.abs(M[b][a]) > Math.abs(M[p][a])) p = b; [M[a], M[p]] = [M[p], M[a]]; if (Math.abs(M[a][a]) < 1e-18) return; for (let b = 0; b < 6; b++) if (b !== a) { const f = M[b][a] / M[a][a]; for (let k = a; k < 7; k++) M[b][k] -= f * M[a][k]; } } const K = M.map((z, a) => z[6] / z[a]);
    for (const [i, x, y, r] of nah) { const w = 1 - ss(r, 0.011, 0.0175); if (w > 0) P[i * 3 + 2] += (K[0] + K[1] * x + K[2] * y + K[3] * x * x + K[4] * x * y + K[5] * y * y - P[i * 3 + 2]) * w; } }
}
// Griffpunkte zum Formen direkt am Gesicht (Idee: Humanoit). Ort in Grundform [|x|, y], Reichweite; Werte in dna.griff sind Millimeter [seitlich, hoch, vor], gespiegelt
export const GRIFFE = { stirn: ['Stirn', 0, 1.712, 0.026], braueI: ['Braue innen', 0.014, 1.6865, 0.011], braueA: ['Braue außen', 0.043, 1.6900, 0.012], augeA: ['Augenwinkel', 0.0455, 1.6675, 0.0075], lid: ['Oberlid', 0.031, 1.6745, 0.0085], traene: ['Unterlid', 0.031, 1.6585, 0.0090], wurzel: ['Nasenwurzel', 0, 1.668, 0.0095], ruecken: ['Nasenrücken', 0, 1.648, 0.0095], spitze: ['Nasenspitze', 0, 1.630, 0.0085], fluegel: ['Nasenflügel', 0.0150, 1.6255, 0.0075], joch: ['Wangenknochen', 0.053, 1.6480, 0.016], backe: ['Wange', 0.044, 1.615, 0.017], philtrum: ['Oberlippe', 0, 1.6080, 0.0080], winkel: ['Mundwinkel', 0.0235, 1.6020, 0.0085], lippe: ['Unterlippe', 0, 1.5955, 0.0085], kinn: ['Kinn', 0, 1.5680, 0.014], kinnS: ['Kinnseite', 0.022, 1.5660, 0.012], kiefer: ['Kiefer', 0.057, 1.5880, 0.018] };
let GP = null; export const griffPunkte = () => GP ||= Object.fromEntries(Object.entries(GRIFFE).map(([k, [, x, y]]) => { let b = -1, m = 1e9; for (let i = 0; i < D.nhv; i++) { const X = D.hp[i * 3], Y = D.hp[i * 3 + 1], Z = D.hp[i * 3 + 2]; if (X < -0.0005 || Z < 0) continue; const d = Math.hypot(X - x, Y - y) - Z * 0.06; if (d < m) { m = d; b = i; } } return [k, b]; }));
function griffe(K, G, d) {
  const L = Object.entries(d.griff || {}).filter(([k, v]) => GRIFFE[k] && v && (v[0] || v[1] || v[2])); if (!L.length) return; const P = griffPunkte(), Q = L.map(([k, v]) => { const i = P[k] * 3, r = GRIFFE[k][3]; return [Math.abs(G[i]) < 0.001 ? 0 : G[i], G[i + 1], G[i + 2], 1 / (r * r), v[0] / 1000, v[1] / 1000, v[2] / 1000]; });
  for (let i = 0; i < K.length; i += 3) { const x = G[i], y = G[i + 1], z = G[i + 2], a = Math.abs(x), s = x < 0 ? -1 : 1; if (y < 1.52 || z < -0.05) continue; for (const [qx, qy, qz, r2, vx, vy, vz] of Q) { const e = ((a - qx) ** 2 + (y - qy) ** 2 + ((z - qz) * 0.7) ** 2) * r2; if (e > 6) continue; const w = Math.exp(-e); K[i] += (qx ? s : a / 0.010 * s) * vx * w; K[i + 1] += vy * w; K[i + 2] += vz * w; } }
}
// Nachgeschnitten: Statistikgesichter sind Durchschnitt und wirken weich. Männer bekommen Kanten, Frauen feinere Züge (d.fein 0…1).
function schnitzen(K, G, d) {
  if (d.leer) return; const fr = d.g || 0, F = fr * (d.fein ?? 0.45), M = (1 - fr) * (d.kante ?? 0.8), gl = (x, m, s) => Math.exp(-(((x - m) / s) ** 2));
  for (let i = 0; i < K.length; i += 3) {
    const x = G[i], y = G[i + 1], z = G[i + 2], a = Math.abs(x), s = Math.sign(x) || 1; if (y < 1.53 || z < -0.045 || y > 1.72) continue; let dx = 0, dy = 0, dz = 0; const vorn = ss(z, 0.0, 0.05), unten = (1 - ss(y, 1.592, 1.648)) * ss(y, 1.535, 1.560) * ss(z, -0.045, 0.0);
    const backe = gl(a, 0.050, 0.013) * gl(y, 1.614, 0.017) * vorn, bein = gl(a, 0.053, 0.012) * gl(y, 1.650, 0.010) * vorn, ecke = gl(a, 0.056, 0.014) * gl(y, 1.592, 0.016) * ss(z, -0.03, 0.01);
    if (F) { dx -= F * 0.150 * K[i] * unten * ss(a, 0.012, 0.050) * s * s; dx -= s * F * (0.0011 * backe + 0.0030 * ecke); dy += F * 0.0016 * ecke; dx += s * F * 0.0016 * bein; dz += F * 0.0014 * bein;
      if (a < 0.024 && y > 1.624 && y < 1.655 && z > 0.080) dx -= F * 0.20 * K[i] * ss(a, 0.003, 0.012) * (1 - ss(y, 1.644, 1.655));
      const lip = gl(y, 1.6035, 0.0085) * gl(a, 0, 0.017) * ss(z, 0.080, 0.092); dz += F * 0.0022 * lip; dx += F * 0.10 * K[i] * lip; dy += F * 0.05 * (y - 1.6035) * gl(y, 1.6035, 0.010) * gl(a, 0, 0.020) * ss(z, 0.080, 0.092);
      const ex = a - 0.0305, ey = y - 1.667, r = Math.hypot(ex, ey * 1.4), au = Math.exp(-((r / 0.0155) ** 2)) * ss(z, 0.055, 0.072); dy += F * (0.20 * ey * au + 0.0016 * gl(ex, 0.013, 0.007) * gl(ey, 0, 0.006) * ss(z, 0.05, 0.065)); dx += s * F * 0.05 * ex * au;
      dz += F * 0.0018 * gl(a, 0, 0.013) * gl(y, 1.570, 0.010) * vorn; }
    if (M) { dx -= s * M * 0.0030 * backe; dz -= M * 0.0010 * backe; dx += s * M * (0.0014 * bein + 0.0034 * ecke); dz += M * (0.0012 * bein + 0.0024 * gl(y, 1.6870, 0.0070) * gl(a, 0.026, 0.020) * vorn + 0.0022 * gl(a, 0, 0.017) * gl(y, 1.572, 0.012) * vorn); dy -= M * 0.0016 * gl(y, 1.572, 0.018) * gl(a, 0, 0.030) * vorn; dy -= M * 0.0011 * gl(y, 1.6845, 0.007) * gl(a, 0.03, 0.02) * vorn; }
    K[i] += dx; K[i + 1] += dy; K[i + 2] += dz;
  }
}
export function normalen(P, I, kan) { const n = P.length / 3, S = new Float32Array(P.length); for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { const j = kan ? kan[q / 3] * 3 : q; S[j] += x; S[j + 1] += y; S[j + 2] += z; } } for (let i = 0; i < n; i++) { const j = (kan ? kan[i] : i) * 3; if (kan && kan[i] !== i) { S[i * 3] = S[j]; S[i * 3 + 1] = S[j + 1]; S[i * 3 + 2] = S[j + 2]; continue; } const l = Math.hypot(S[j], S[j + 1], S[j + 2]) || 1; S[j] /= l; S[j + 1] /= l; S[j + 2] /= l; } return S; }

// Verdeckte Stellen: unter Shirt und Hose weicht die Haut ein paar Millimeter zurück
const sA = Math.sin(0.7), cA = Math.cos(0.7), armY = (x, y) => -((Math.abs(x) - 0.183) * sA - (y - 1.43) * cA);
export const deckShirt = (x, y) => { const a = Math.abs(x), q = armY(x, y); return ss(y, 0.955, 0.985) * (1 - ss(y, a > 0.115 ? 1.5 : 1.44, a > 0.115 ? 1.52 : 1.46)) * (a < 0.235 && y > 1.2 || a < 0.2 ? 1 : ss(q, -0.17, -0.14)); };
export const deckHose = (x, y) => Math.abs(x) < 0.26 ? ss(y, 0.10, 0.13) * (1 - ss(y, 0.975, 1.0)) : 0;
// Geometrie für eine Person. boneIdx: Name → Platz in der Knochenliste; haarlinie(x,z) → Höhe der Haargrenze
export function koerperGeo(form, boneIdx, haarlinie, alt) {
  const n = D.n, g = new THREE.BufferGeometry(), map = D.bones.map(boneIdx), B = D.basis?.P || form.P, si = new Uint16Array(n * 4), z = D.zone; for (let i = 0; i < n * 4; i++) si[i] = map[D.si[i]];
  const zo = new Uint8Array(n * 4), zp = new Uint8Array(n * 4), ax = new Uint8Array(n * 4), teil = z(5), ki = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = B[i * 3], y = B[i * 3 + 1], q = B[i * 3 + 2], a = Math.abs(x), haut = teil[i] === 0; zo[i * 4] = z(0)[i]; zo[i * 4 + 1] = z(1)[i]; zo[i * 4 + 2] = haut ? 255 * deckHose(x, y) : 0; zo[i * 4 + 3] = z(2)[i]; zp[i * 4] = z(3)[i]; zp[i * 4 + 1] = zp[i * 4 + 2] = z(4)[i]; zp[i * 4 + 3] = teil[i];
    ki[i] = i < D.nH ? D.h2[i] : i >= D.nH + D.nB ? D.n2[i - D.nH - D.nB] : -1;
    if (haut && y > 1.5) { ax[i * 4] = 255 * Math.min(1, bartZone(x, y, q, alt)); ax[i * 4 + 1] = istOhr(x, y, q) ? 0 : 255 * ss(y - haarlinie(x, q), -0.002, 0.016); }
    ax[i * 4 + 2] = haut ? 255 * deckShirt(x, y) : 0;
    ax[i * 4 + 3] = haut ? 255 * Math.min(1, 0.8 * Math.exp(-(((a - 0.085) / 0.05) ** 2) - (((y - 1.35) / 0.05) ** 2)) * (q > 0.03) + (0.4 + form.w.md + form.w.fd) * Math.exp(-((a / 0.09) ** 2) - (((y - 1.09) / 0.08) ** 2)) * (q > 0.02)) : 0; // weiches Gewebe
  }
  const S = (k, a, m, norm) => g.setAttribute(k, new THREE.BufferAttribute(a, m, norm)); S('position', form.P, 3); S('normal', form.N, 3); S('skinIndex', si, 4); S('skinWeight', D.sw.slice(), 4, true); S('aBl', new Float32Array(n * 2), 2); S('aMi', D.mi.slice(), 2); S('aMw', D.mw.slice(), 2, true);
  const m1 = new Int8Array(n * 4), m2 = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { m1[i * 4 + k] = D.mg[i * 6 + k]; m2[i * 4 + k] = D.mg[i * 6 + 3 + k]; }
  { /* Krümmung in 1/mm je Punkt: steuert, wie weit Licht im Gewebe um die Kante läuft */ const P = form.P, N = form.N, I = D.ix, k = new Float32Array(n), w = new Float32Array(n), rand = new Float32Array(n); for (let i = 0; i < I.length; i += 3) for (let e = 0; e < 3; e++) { const a = I[i + e], b = I[i + (e + 1) % 3], x = P[a * 3] - P[b * 3], y = P[a * 3 + 1] - P[b * 3 + 1], q = P[a * 3 + 2] - P[b * 3 + 2], l2 = x * x + y * y + q * q; if (l2 < 1e-12) continue; const h = ((N[a * 3] - N[b * 3]) * x + (N[a * 3 + 1] - N[b * 3 + 1]) * y + (N[a * 3 + 2] - N[b * 3 + 2]) * q) / l2 / 1000; k[a] += h; k[b] += h; w[a]++; w[b]++; } for (let i = 0; i < n; i++) { const c = D.kan ? D.kan[i] : i; if (c !== i) { k[c] += k[i]; w[c] += w[i]; } } for (let i = 0; i < n; i++) { const c = D.kan ? D.kan[i] : i; m1[i * 4 + 3] = 127 * clamp(Math.max(0.004, k[c] / Math.max(1, w[c])), 0, 1); } void rand; }
  S('aMa', m1, 4, true); S('aMb', m2, 4, true); S('aZo', zo, 4, true); S('aZp', zp, 4, true); S('aX', ax, 4, true); { const u = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const x = B[i * 3], y = B[i * 3 + 1], q = B[i * 3 + 2]; u[i * 4] = D.uv[i * 2]; u[i * 4 + 1] = D.uv[i * 2 + 1]; const o = teil[i] === 0 && q > 0.045 && y > 1.655; u[i * 4 + 2] = o ? x / 0.064 : 0; u[i * 4 + 3] = o ? (y - 1.668) / 0.036 : -1; } S('aUv', u, 4); } S('aKi', ki, 1); g.userData.voll = D.ix.slice(); return g;
}
export const ATTR = ['position', 'normal', 'skinIndex', 'skinWeight', 'aBl', 'aMi', 'aMw', 'aMa', 'aMb', 'aZo', 'aZp', 'aX', 'aUv', 'aKi'];
export const istOhr = (x, y, z) => Math.abs(x) > (y > 1.672 ? 0.0745 + 0.0065 * Math.min(1, (y - 1.672) / 0.012) : 0.0745) && y > 1.61 && y < 1.712 && z > -0.05 && z < 0.024;
export function bartZone(x, y, z, alt) { const a = Math.abs(x); if (istOhr(x, y, z) || z < 0 || y < 1.525) return 0; y = alt(y); if (a < 0.027 && Math.abs(y - 1.5865) < 0.0105) return 0; if (y > 1.598 && y < 1.6225 && a < 0.030 && z > 0.07) return 1; const o = 1.604 + 0.85 * Math.max(0, a - 0.036); return y < o ? ss(o - y, 0, 0.008) * ss(y, 1.525, 1.545) : 0; }

// Aktiver Index: Füße verschwinden in den Schuhen
export function waehle(g, schuhe) {
  const P = g.attributes.position.array, T = g.attributes.aZp.array; g.userData.stufen = [g.userData.voll, ...(g.userData.voll.length === D.ix.length ? D.lod : [])].map(I => { const out = new Uint32Array(I.length + 24000); let k = 0; for (let i = 0; i < I.length; i += 3) { const a = I[i], b = I[i + 1], c = I[i + 2]; if (T[a * 4 + 3] === 4 && k < out.length - 6) { out[k++] = a; out[k++] = c; out[k++] = b; } /* Mundhöhle von beiden Seiten */ if (schuhe && P[a * 3 + 1] < 0.105 && P[b * 3 + 1] < 0.105 && P[c * 3 + 1] < 0.105) continue; out[k++] = a; out[k++] = b; out[k++] = c; } return new THREE.BufferAttribute(out.slice(0, k), 1); }); { const I = g.userData.stufen[0].array, out = []; for (let i = 0; i < I.length; i += 3) { let innen = true; for (let k = 0; k < 3 && innen; k++) { const q = I[i + k] * 3; innen = P[q + 1] > 1.495 && Math.abs(P[q]) < 0.125; } if (!innen) out.push(I[i], I[i + 1], I[i + 2]); } g.userData.pov = new THREE.BufferAttribute(new Uint32Array(out), 1); }
  g.userData.deck = null; stufe(g, g.userData.st || 0);
}
// Feinheit des Netzes: 0 = alles, 1 = ein Viertel, 2 = ein Zwölftel der Dreiecke. Die Punkte bleiben dieselben, nur die Verbindungen ändern sich
export const stufe = (g, k) => { g.userData.st = k; const D = g.userData.deck, S = D || g.userData.stufen; g.index = k === 'pov' ? D?.pov || g.userData.pov : S[Math.min(k, S.length - 1)]; };
export function schattenStufe(mesh) { let vor = null; mesh.onBeforeShadow = (r, o, c, sc, g) => { const S = g.userData.stufen; if (S?.[2]) { vor = g.index; g.index = S[2]; } else vor = null; }; mesh.onAfterShadow = (r, o, c, sc, g) => { if (vor) g.index = vor; }; }

// Gleichmäßig verteilte Stichproben auf der Haut: maske(x,y,z) in Grundform-Koordinaten → 0..1
export function streuer(form, maske, minY = 0, maxY = 2) {
  const P = form.P, N = form.N, B = D.basis.P, T = D.zone(5), I = D.ix, cum = [], tri = []; let s = 0; const a = V(), b = V(), c = V(), mk = i => maske(B[i * 3], B[i * 3 + 1], B[i * 3 + 2]);
  for (let i = 0; i < I.length; i += 3) { const u = I[i]; if (T[u]) continue; const y = B[u * 3 + 1]; if (y < minY || y > maxY) continue; const m = Math.max(mk(u), mk(I[i + 1]), mk(I[i + 2])); if (m <= 0) continue; a.fromArray(P, u * 3); b.fromArray(P, I[i + 1] * 3); c.fromArray(P, I[i + 2] * 3); const f = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2; s += f; cum.push(s); tri.push(i); }
  return (r0, r1) => { const z = r0 * s; let lo = 0, hi = cum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < z) lo = m + 1; else hi = m; } const i = tri[lo] || 0, w = lo ? cum[lo - 1] : 0; let u = (z - w) / Math.max(1e-12, cum[lo] - w), v = r1; if (u + v > 1) { u = 1 - u; v = 1 - v; } const w0 = 1 - u - v, A = I[i] * 3, Q = I[i + 1] * 3, C = I[i + 2] * 3, L = (X, k) => X[A + k] * w0 + X[Q + k] * u + X[C + k] * v, p = V(L(P, 0), L(P, 1), L(P, 2)), n = V(L(N, 0), L(N, 1), L(N, 2)).normalize(), v0 = w0 > u && w0 > v ? I[i] : u > v ? I[i + 1] : I[i + 2]; return { p, n, gr: V(L(B, 0), L(B, 1), L(B, 2)), d: maske(L(B, 0), L(B, 1), L(B, 2)), v: v0, k: v0 < D.nH ? D.h2[v0] : -1, area: s }; };
}
export const mimikWeg = (name, i) => { const q = D.mimik[D.mix[name]]; if (!q) return [0, 0, 0]; const k = q.ix.indexOf(i); return k < 0 ? [0, 0, 0] : [q.v[k * 3], q.v[k * 3 + 1], q.v[k * 3 + 2]]; };
export const lider = form => Object.fromEntries(Object.entries(D.lid).map(([k, L]) => [k, L.map(i => ({ i, p: V().fromArray(form.K, i * 3) }))]));

// ── Mimik: Summe der gescannten Ausdrücke als Textur (Verschiebung + Normalenänderung je Kopfpunkt) ──
export class Mimik {
  constructor(form) { this.d = feld(Float32Array, FACE_B * FACE_H * 2 * 4); this.dnB = []; this.tex = new THREE.DataTexture(this.d, FACE_B, FACE_H * 2, THREE.RGBAFormat, THREE.FloatType); this.w = new Float32Array(D.mimik.length); this.alt = new Float32Array(D.mimik.length).fill(-9); this.dn = []; this.setForm(form); }
  setForm(form) { this.form = form; this.dn.length = 0; this.zahl = 0; this.N0 = normalen(form.K, D.kopfTri); this.alt.fill(-9); this.P1 = form.K.slice(); }
  nor(k) { // Normalenänderung erst bei Bedarf berechnen
    if (this.dn[k]) return this.dn[k]; const m = D.mimik[k], P = this.P1, K = this.form.K, v = this.dnB[k] = this.dnB[k] || feld(Float32Array, m.v.length); for (let i = 0; i < m.ix.length; i++) for (let c = 0; c < 3; c++) P[m.ix[i] * 3 + c] += m.v[i * 3 + c]; if (!this.mark) this.mark = new Uint8Array(K.length / 3); for (const i of m.ix) this.mark[i] = 1; const T = D.kopfTri, t = []; for (let i = 0; i < T.length; i += 3) if (this.mark[T[i]] || this.mark[T[i + 1]] || this.mark[T[i + 2]]) t.push(T[i], T[i + 1], T[i + 2]); const N = normalen(P, t); for (let i = 0; i < m.ix.length; i++) { const j = m.ix[i] * 3; for (let c = 0; c < 3; c++) { v[i * 3 + c] = N[j + c] - this.N0[j + c]; P[j + c] = K[j + c]; } this.mark[m.ix[i]] = 0; } return this.dn[k] = v;
  }
  set(nm, x) { const i = D.mix[nm]; if (i !== undefined) this.w[i] += x; }
  male() { // nur auftragen, was sich seit dem letzten Mal geändert hat; ab und zu ganz von vorn gegen Rundungsfehler
    const w = this.w, a = this.alt, d = this.d, o = FACE_B * FACE_H * 4; if (a[0] < -5 || (this.zahl = (this.zahl || 0) + 1) > 900) { d.fill(0); a.fill(0); this.zahl = 0; } let neu = this.zahl === 0;
    for (let k = 0; k < w.length; k++) { w[k] = clamp(w[k], -0.2, 1.25); const z = Math.abs(w[k]) < 0.004 ? 0 : w[k], s = z - a[k]; if (Math.abs(s) < (z ? 0.004 : 1e-6)) continue; a[k] = z; neu = true; const m = D.mimik[k], N = this.nor(k), ix = m.ix, v = m.v; if (drin(d, ix, v, N)) { kern.mimik(ix.length, s, z_(ix), z_(v), z_(N), z_(d), o); continue; } for (let i = 0, j = 0; i < ix.length; i++, j += 3) { const p = ix[i] * 4; d[p] += s * v[j]; d[p + 1] += s * v[j + 1]; d[p + 2] += s * v[j + 2]; d[o + p] += s * N[j]; d[o + p + 1] += s * N[j + 1]; d[o + p + 2] += s * N[j + 2]; } }
    if (neu) this.tex.needsUpdate = true; return neu; }
}

// Strahl gegen den bewegten Körper: je Knochen starr gerechnet, dafür ohne das ganze Netz zu verformen
const M = new THREE.Matrix4(), Ri = new THREE.Ray(), A0 = V(), B0 = V(), C0 = V(), X0 = V();
export function strahl(mesh, ray) {
  const g = mesh.geometry, I = g.index.array, P = g.attributes.position.array, si = g.attributes.skinIndex.array, sk = mesh.skeleton;
  if (g.userData.nachKnochen?.I !== I) { const L = new Map(); for (let i = 0; i < I.length; i += 3) { const b = si[I[i] * 4]; let e = L.get(b); if (!e) L.set(b, e = { t: [], box: new THREE.Box3() }); e.t.push(i); for (let k = 0; k < 3; k++) e.box.expandByPoint(A0.fromArray(P, I[i + k] * 3)); } g.userData.nachKnochen = { I, L }; }
  let best = null; for (const [b, e] of g.userData.nachKnochen.L) { M.multiplyMatrices(sk.bones[b].matrixWorld, sk.boneInverses[b]).invert(); Ri.copy(ray).applyMatrix4(M); if (!Ri.intersectsBox(e.box)) continue; for (const i of e.t) { const h = Ri.intersectTriangle(A0.fromArray(P, I[i] * 3), B0.fromArray(P, I[i + 1] * 3), C0.fromArray(P, I[i + 2] * 3), true, X0); if (h) { const t = X0.distanceTo(Ri.origin); if (!best || t < best.t) best = { t, bone: sk.bones[b].name, point: ray.at(t, V()) }; } } } return best;
}
