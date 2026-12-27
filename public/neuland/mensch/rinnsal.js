// Blut läuft über die Haut: Tropfen wandern von Netzpunkt zu Netzpunkt dem wahren Unten nach (je nach Haltung des Körperteils),
// lassen eine Spur zurück, werden unter Kleidung aufgesogen und fallen an Fingern, Kinn und Ellbogen ab.
import { Vector3, Quaternion } from 'three';
import { deckShirt, deckHose } from './koerper.js';
const V = () => new Vector3(), q = new Quaternion(), g = V(), d = V(), p = V(), a0 = V(); const NBS = new WeakMap(); let NB0 = null;
function nachbarn(I, P, n) { // CSR-Liste der Nachbarpunkte, doppelte Punkte (Nähte) zusammengelegt
  const da = NBS.get(I); if (da) return da; if (NB0 && NB0.t === I.length && NB0.n === n) { NBS.set(I, NB0); return NB0; } const key = new Map(), kan = new Uint32Array(n); for (let i = 0; i < n; i++) { const k = Math.round(P[i * 3] * 2e5) * 73856093 ^ Math.round(P[i * 3 + 1] * 2e5) * 19349663 ^ Math.round(P[i * 3 + 2] * 2e5) * 83492791, j = key.get(k); if (j === undefined) { key.set(k, i); kan[i] = i; } else kan[i] = j; }
  const c = new Uint32Array(n + 1); for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) c[kan[I[i + k]] + 1] += 1; for (let i = 0; i < n; i++) c[i + 1] += c[i]; const o = c.slice(), L = new Uint32Array(I.length); for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) L[o[kan[I[i + k]]]++] = kan[I[i + (k + 1) % 3]]; const tw = new Uint32Array(n).fill(0xffffffff); for (let i = 0; i < n; i++) if (kan[i] !== i) tw[kan[i]] = i; const o1 = { t: I.length, n, c, L, kan, tw }; NBS.set(I, o1); if (!NB0) NB0 = o1; return o1;
}
export class Rinnsale {
  constructor(npc) { this.n = npc; this.a = []; this.t = 0; }
  neu() { this.a.length = 0; }
  start(p0, menge, streu = 0.012) { if (this.a.length > 26) return; const G = this.n.human.mesh.geometry, P = G.attributes.position.array, T = G.attributes.aZp.array, n = P.length / 3; const tx = p0.x + (Math.random() - 0.5) * streu, ty = p0.y, tz = p0.z + (Math.random() - 0.5) * streu; let b = -1, m = 0.0016; for (let i = 0; i < n; i++) { const y = P[i * 3 + 1] - ty; if (y > 0.04 || y < -0.04 || T[i * 4 + 3]) continue; const x = P[i * 3] - tx, z = P[i * 3 + 2] - tz, e = x * x + y * y + z * z; if (e < m) { m = e; b = i; } } if (b >= 0) this.a.push({ v: b, m: menge, s: 0, w: 0.018 + 0.03 * Math.random(), alt: V(), weg: 0 }); }
  update(dt) {
    const n = this.n, H = n.human; this.t += dt; for (const w of n.wounds) { const a = Math.max(w.art || 0, (w.bleed || 0) * 0.7) * (1 - (w.band || 0)); if (a < 0.06 || w.lostW || !n.fx.blood) continue; w.rt = (w.rt ?? 0.2) - dt * (0.5 + 2.2 * a); if (w.rt < 0) { w.rt = 0.7 + Math.random() * 0.9; this.start(H.bindPos(w.bone, w.local), 0.35 + a); } } if (!this.a.length) return;
    const G = H.mesh.geometry, P = G.attributes.position.array, A = G.attributes.aBl, B = A.array, si = G.attributes.skinIndex.array, N = nachbarn(G.userData.voll, P, P.length / 3), T = G.attributes.aZp.array, L = H.list; let neu = false;
    for (let k = this.a.length - 1; k >= 0; k--) { const r = this.a[k]; r.s += dt * r.w * (0.35 + Math.min(1.4, r.m)); let v = N.kan[r.v] ?? r.v, halt = false; for (let it = 0; it < 6 && r.s > 0; it++) {
        const o = L[si[v * 4]]; let bo = o; while (bo && !bo.userData.bq) bo = bo.parent; o.getWorldQuaternion(q); if (bo?.userData.bq) q.multiply(a0q.copy(bo.userData.bq).conjugate()); g.set(0, -1, 0).applyQuaternion(q.conjugate()); p.set(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); let b = -1, best = 0.10; for (let j = N.c[v]; j < N.c[v + 1]; j++) { const w = N.L[j]; if (T[w * 4 + 3]) continue; d.set(P[w * 3] - p.x, P[w * 3 + 1] - p.y, P[w * 3 + 2] - p.z); const l = d.length(); if (l < 1e-6) continue; const f = d.dot(g) / l + 0.30 * d.dot(r.alt) / l + (Math.random() - 0.5) * 0.12; if (f > best) { best = f; b = w; } }
        const mal = (i, x) => { B[i * 2] = Math.min(0.92, B[i * 2] + x); const t = N.tw[i]; if (t !== 0xffffffff) B[t * 2] = B[i * 2]; }; mal(v, 0.34 * Math.min(1, r.m + 0.35)); neu = true; const x = P[v * 3], y = P[v * 3 + 1], be = Math.max(H.hemd ? deckShirt(x, y) : 0, deckHose(x, y)); if (be > 0.5) { H.kleider?.fleck(p, 0.022, 0.10); r.m -= 0.05; }
        if (b < 0) { halt = true; r.m -= dt * 0.25; if (r.m > 0.25 && Math.random() < dt * 1.6) { const c = L[si[v * 4]], w = d.copy(p).applyMatrix4(H.mesh.skeleton.boneInverses[si[v * 4]]).applyMatrix4(c.matrixWorld); if (n.raum) w.applyMatrix4(n.raumInv); n.fx.drop(w.clone(), g.set(0, -0.2, 0).clone(), 0.006); r.m -= 0.12; } r.s = 0; break; }
        const l = Math.hypot(P[b * 3] - p.x, P[b * 3 + 1] - p.y, P[b * 3 + 2] - p.z); r.s -= l; r.weg += l; r.alt.lerp(d.set(P[b * 3] - p.x, P[b * 3 + 1] - p.y, P[b * 3 + 2] - p.z).divideScalar(l), 0.5); r.m -= l * 1.5; v = b; if (r.m <= 0) break; }
      r.v = v; if (r.m <= 0) this.a.splice(k, 1); }
    if (neu) { A.needsUpdate = true; n.dmg.painted = true; }
  }
}
const a0q = new Quaternion();
