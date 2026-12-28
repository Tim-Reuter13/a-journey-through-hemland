// Motion Matching: Statt Schritte auszurechnen, sucht Kalle mehrmals pro Sekunde in gut 21 Minuten echter
// Bewegungsaufnahmen (gespiegelt 43) den Augenblick, der am besten zu seiner Haltung und seinem Weg passt, und spielt
// von dort weiter. Übergänge werden träge ausgeblendet (Inertialization), stehende Füße bleiben fest am Boden.
// Idee nach Büttner/Clavet (Ubisoft) und D. Holden; eigener Code. Aufnahmen: mocap.cs.cmu.edu (siehe README).
import { MathUtils, Quaternion, Vector3 } from 'three';
import { entpackt } from './koerper.js';
const clamp = MathUtils.clamp, lerp = MathUtils.lerp, TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), UP = V(0, 1, 0);
const ss = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, wrap = a => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
// Spalten: 0 Becken, 3 Beckendrehung, 6 Rumpf, 9 Kopf, 12/16 Arme (x y z Ellbogen), 20/26 Füße (x Hub z Richtung Abrollen Knie), 32 Tempo x z, 34 Drehrate, 35 Bodenkontakt
const C = 36, FD = 27, NEG = [0, 4, 5, 7, 8, 10, 11, 32, 34];
export const daten = { bereit: false };

// Aufstehen: zehn Aufnahmen vom Liegen bis zum Stand. Liefert die Haltung zur Zeit t in Bezug auf die Lage am Boden
export async function ladeAufstehen(url) {
  const b = await entpackt(url), hl = new DataView(b.buffer).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + hl))), N = H.sp; let at = 4 + hl;
  daten.auf = H.clips.map(([name, n, lage, seite, ende]) => { const D = new Float32Array(n * N); for (let c = 0; c < N; c++) { let x = 0, d = 0; for (let i = 0; i < n; i++) { let z = 0, s = 0, q; do { q = b[at++]; z |= (q & 127) << s; s += 7; } while (q > 127); const r = z & 1 ? -(z + 1) / 2 : z / 2; if (i < 2) d = r; else d += r; x = i ? x + d : r; D[i * N + c] = x / H.sk; } } return { name, n, lage, seite, ende, D, N, dauer: (n - 1) / H.fps, fps: H.fps }; });
}
export function aufPose(k, sp, t) {
  const x = clamp(t * k.fps, 0, k.n - 1.001), i = x | 0, f = x - i, a = i * k.N, D = k.D, g = c => D[a + c] + (D[a + k.N + c] - D[a + c]) * f, m = sp ? -1 : 1, v = c => [m * g(c), g(c + 1), g(c + 2)], q = c => new Quaternion(g(c), m * g(c + 1), m * g(c + 2), g(c + 3)).normalize(), e = c => [g(c), m * g(c + 1), m * g(c + 2)];
  const seite = o => ({ p: v(o), q: q(o + 3), k: v(o + 7), h: v(o + 10), e: v(o + 13) }), A = seite(13), B = seite(29), L = sp ? B : A, R = sp ? A : B, p = v(0), hoch = h => [h[0], Math.max(0.035, h[1]), h[2]], nah = h => 1 - ss((h[1] - 0.25) / 0.35); p[1] = Math.max(0.1, p[1]);
  const u = clamp((k.dauer - t) / 0.7, 0, 1), w = 0.35 + 0.65 * u;
  return { p, pr: [0, 0, 0], c: e(7), h: [g(10), m * g(11)], fl: [L.p[0], 0, L.p[2], 0], fr: [R.p[0], 0, R.p[2], 0], hl: hoch(L.h), hr: hoch(R.h), hw: [Math.max(nah(L.h), w), Math.max(nah(R.h), w)], kl: L.k, kr: R.k, el: L.e, er: R.e, cu: [0.12 + 0.3 * (1 - nah(L.h)), 0.12 + 0.3 * (1 - nah(R.h))], gc: [0, 0], roh: { q: q(3), L, R }, dreh: m * k.ende };
}

export async function ladeBewegung(url) {
  const b = await entpackt(url), hl = new DataView(b.buffer).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + hl)));
  const n = H.clips.reduce((a, c) => a + c[1], 0), D = new Float32Array(2 * n * C), clips = []; let at = 4 + hl, o = 0;
  const iv = 1 / H.sk;
  for (const [name, len, stil, art, ereig] of H.clips) {
    for (let c = 0; c < C; c++) { let x = 0, d = 0; for (let i = 0; i < len; i++) { let z = 0, s = 0, q; do { q = b[at++]; z |= (q & 127) << s; s += 7; } while (q > 127); const r = z & 1 ? -(z + 1) / 2 : z / 2; if (c === C - 1 || i < 2) d = r; else d += r; if (i === 0) d = 0, x = r; else x += d; D[(o + i) * C + c] = c === C - 1 ? x : x * iv; } }
    clips.push({ name, a: o, b: o + len, stil, art, ereig }); o += len;
  }
  for (const k of clips.slice()) { // seitenverkehrt noch einmal
    clips.push({ ...k, a: k.a + n, b: k.b + n, sp: true });
    for (let i = k.a; i < k.b; i++) { const s = i * C, t = (i + n) * C; for (let c = 0; c < 12; c++) D[t + c] = D[s + c]; for (let c = 0; c < 4; c++) { D[t + 12 + c] = D[s + 16 + c]; D[t + 16 + c] = D[s + 12 + c]; } for (let c = 0; c < 6; c++) { D[t + 20 + c] = D[s + 26 + c]; D[t + 26 + c] = D[s + 20 + c]; } for (let c = 32; c < 35; c++) D[t + c] = D[s + c]; for (const c of NEG) D[t + c] *= -1; for (const c of [13, 14, 17, 18, 20, 23, 25, 26, 29, 31]) D[t + c] *= -1; const f = D[s + 35]; D[t + 35] = (f & 1) << 1 | f >> 1 & 1 | f & 4; }
  }
  // Welcher Fuß steht vorn? (geglättet, für den Kampfstand)
  const vor = new Float32Array(2 * n); for (const k of clips) { if (k.art !== 'k' && k.art !== 'f') continue; let m = 0; for (let i = k.a; i < k.b; i++) { const j = i * C, x = D[j + 22] - D[j + 28]; m = i === k.a ? x : m + (x - m) * 0.12; vor[i] = m; } }
  // Tritte als Liste: Bein (gespiegelt für die andere Seite), Beginn, Treffmoment, Ende, Höhe, Weite
  const tritte = []; for (const k of clips) for (const [S, a, c, e, h, weit, v] of k.ereig || []) tritte.push({ clip: k.name, S: k.sp ? (S === 'L' ? 'R' : 'L') : S, a: k.a + a, c: k.a + c, e: Math.min(k.b - 3, k.a + e), h, weit, v });
  merkmale(D, clips, H.fps); Object.assign(daten, { vor, tritte, D, clips, fps: H.fps, n: 2 * n, bereit: true });
}

// Suchmerkmale je Bild: Weg und Blick in 1/3, 2/3 und 1 s, Fußorte, Fußtempo, Körpertempo
const ZEIT = [10, 20, 30], GR = [[0, 6, 1], [6, 12, 1.4], [12, 15, 1], [15, 21, 0.8], [21, 27, 0.9]];
function merkmale(D, clips, fps) {
  const n = D.length / C, F = new Float32Array(n * FD), zu = new Int32Array(n);
  clips.forEach((k, ci) => {
    const L = k.b - k.a, X = new Float32Array(L), Z = new Float32Array(L), A = new Float32Array(L);
    for (let i = 1; i < L; i++) { const s = (k.a + i - 1) * C, a = A[i - 1] + D[s + 34] / fps / 2, c = Math.cos(a), S = Math.sin(a); X[i] = X[i - 1] + (D[s + 32] * c + D[s + 33] * S) / fps; Z[i] = Z[i - 1] + (D[s + 33] * c - D[s + 32] * S) / fps; A[i] = A[i - 1] + D[s + 34] / fps; }
    for (let i = 0; i < L; i++) {
      const s = (k.a + i) * C, f = (k.a + i) * FD, c0 = Math.cos(A[i]), s0 = Math.sin(A[i]); zu[k.a + i] = ci;
      ZEIT.forEach((z, j) => { let q = i + z, x, y, a; if (q < L) { x = X[q]; y = Z[q]; a = A[q]; } else { q = L - 1; const t = (i + z - q) / fps, e = (k.a + q) * C, c = Math.cos(A[q]), S = Math.sin(A[q]); x = X[q] + (D[e + 32] * c + D[e + 33] * S) * t; y = Z[q] + (D[e + 33] * c - D[e + 32] * S) * t; a = A[q]; } x -= X[i]; y -= Z[i]; a -= A[i]; F[f + j * 2] = x * c0 - y * s0; F[f + j * 2 + 1] = x * s0 + y * c0; F[f + 6 + j * 2] = Math.sin(a); F[f + 7 + j * 2] = Math.cos(a); });
      F[f + 12] = D[s + 32]; F[f + 13] = D[s + 33]; F[f + 14] = D[s + 34] * 0.35;
      const p = i > 0 ? -C : 0, q = i < L - 1 ? C : 0, dt = (q - p) / C / fps;
      for (let j = 0; j < 2; j++) { const o = s + 20 + j * 6, g = f + 15 + j * 3, h = f + 21 + j * 3; F[g] = D[o]; F[g + 1] = D[o + 1]; F[g + 2] = D[o + 2]; const w = D[s + 34]; F[h] = (D[o + q] - D[o + p]) / dt + D[s + 32] + w * D[o + 2]; F[h + 1] = (D[o + 1 + q] - D[o + 1 + p]) / dt; F[h + 2] = (D[o + 2 + q] - D[o + 2 + p]) / dt + D[s + 33] - w * D[o]; }
    }
  });
  const sk = new Float32Array(FD); // je Gruppe eine gemeinsame Streuung
  for (const [a, b, w] of GR) { let S = 0; for (let c = a; c < b; c++) { let m = 0, v = 0; for (let i = 0; i < n; i++) m += F[i * FD + c]; m /= n; for (let i = 0; i < n; i++) v += (F[i * FD + c] - m) ** 2; S += Math.sqrt(v / n) / (b - a); } for (let c = a; c < b; c++) sk[c] = w / S; }
  for (let i = 0; i < n; i++) for (let c = 0; c < FD; c++) F[i * FD + c] *= sk[c];
  const B = 16, nb = Math.ceil(n / B), lo = new Float32Array(nb * FD).fill(1e9), hi = new Float32Array(nb * FD).fill(-1e9);
  for (let i = 0; i < n; i++) { const g = (i / B | 0) * FD; for (let c = 0; c < FD; c++) { const x = F[i * FD + c]; if (x < lo[g + c]) lo[g + c] = x; if (x > hi[g + c]) hi[g + c] = x; } }
  Object.assign(daten, { F, zu, sk, lo, hi, B });
}

// Bestes Bild suchen. ok(clip) liefert den Aufschlag je Aufnahme (Infinity = gesperrt)
export function suche(q, best, ok, sperre = -1, gut = null) {
  const { F, lo, hi, B, clips } = daten; let bi = -1;
  for (const k of clips) {
    const pen = ok(k); if (pen >= best) continue; const e = k.b - 10;
    for (let i = k.a; i < e;) {
      const g = i / B | 0, en = Math.min(e, (g + 1) * B); let c = pen, o = g * FD;
      for (let j = 0; j < FD && c < best; j++) { const x = q[j], d = x < lo[o + j] ? lo[o + j] - x : x > hi[o + j] ? x - hi[o + j] : 0; c += d * d; }
      if (c < best) for (; i < en; i++) { if (sperre >= 0 && Math.abs(i - sperre) < 9) continue; let k2 = pen, f = i * FD; for (let j = 0; j < FD && k2 < best; j++) { const d = q[j] - F[f + j]; k2 += d * d; } if (k2 < best && (!gut || gut(i))) { best = k2; bi = i; } }
      i = en;
    }
  }
  return [bi, best];
}
const kosten = (q, i) => { let s = 0, f = i * FD; for (let j = 0; j < FD; j++) { const d = q[j] - daten.F[f + j]; s += d * d; } return s; };

// Weiche Naht: Beim Wechsel der Quelle bleibt die Haltung erst, wo sie war, und der Unterschied klingt gedämpft ab
export class Naht {
  constructor(n) { this.n = n; for (const k of ['aus', 'v', 'off', 'offV', 'x0']) this[k] = new Float32Array(n); this.quelle = null; this.neu = 0; this.zeit = -1; }
  glatt(X, quelle, dt, zeit, h = 0.13, winkel = null) {
    const { n, aus, v, off, offV, x0 } = this, y = 1.3863 / (this.h || h), e = Math.exp(-y * dt);
    if (this.zeit < 0 || zeit - this.zeit > 0.05) { off.fill(0); offV.fill(0); v.fill(0); this.quelle = quelle; this.neu = 0; for (let i = 0; i < n; i++) aus[i] = x0[i] = X[i]; this.zeit = zeit; return; }
    if (this.neu === 1) { this.neu = 0; for (let i = 0; i < n; i++) offV[i] = clamp(v[i] - (X[i] - x0[i]) / dt, -9, 9); }
    if (quelle !== this.quelle) { this.quelle = quelle; this.neu = 1; this.h = h; for (let i = 0; i < n; i++) { let d = aus[i] + v[i] * dt * 0.9 - X[i]; if (winkel?.[i]) d = wrap(d); off[i] = d; offV[i] = 0; } }
    else for (let i = 0; i < n; i++) { const j = offV[i] + off[i] * y; off[i] = e * (off[i] + j * dt); offV[i] = e * (offV[i] - j * y * dt); }
    for (let i = 0; i < n; i++) { x0[i] = X[i]; const o = X[i] + off[i]; v[i] = clamp((o - aus[i]) / dt, -12, 12); X[i] = aus[i] = o; } this.zeit = zeit;
  }
}

const NX = 27, WINKEL = Array.from({ length: NX }, (_, i) => i > 2); // Becken 0–2, Drehung 3–5, Rumpf 6–8, Kopf 9–11, Arme 12–19, Abrollen 20/21, Knie 22/23, Reserve
export class Bewegung {
  constructor(A) { this.A = A; this.naht = new Naht(NX); this.X = new Float32Array(NX); this.t = -1; this.sprung = 0; this.suchT = 0; this.wf = V(); this.kor = V(); this.korY = 0; this.an = false; this.q = new Float32Array(FD); this.row = new Float32Array(C); this.f = [0, 1].map(() => ({ ox: 0, oz: 0, vx: 0, vz: 0, oy: 0, vy: 0, gy: 0, los: false, u: 0, px: 0, pz: 0 })); this.ruhe = 0; }
  darf() { // Ein echter Stoß von außen (Stolpern, Druckwelle) gehört der Physik, bis er sich gefangen hat
    const A = this.A, l = this.letzt; if (this.an && l) { const dx = A.vel.x - l.x, dz = A.vel.z - l.z, d = Math.hypot(dx, dz); if (A.duel && d > 0.05 && d < 2) { (this.st = this.st || V()).x += dx; this.st.z += dz; } else if (d > 0.35 && A.vel.length() > l.length() + 0.2) A.shoved = Math.max(A.shoved || 0, 0.35); else if (d > 1e-4 && d < 0.35) { this.kor.x += dx; this.kor.z += dz; } } return daten.bereit && !A.alt && !A.man && !A.fly && !A.tritt && !(A.shoved > (A.duel ? 0.75 : 0)) && !((A.offBal || 0) > (A.duel ? 0.55 : 0.05)) && A.stagger < (A.duel ? 0.6 : 0.3) && Math.max(A.limp.L, A.limp.R) < 0.85 && !(A.hipBack > 0.02) && !A.feet.some(f => f.raise || f.rs > 0.015 || f.kick) && A.ctrl > 0.5;
  }

  // Bild i (mit Bruchteil) weich zwischen den 30 Bildern je Sekunde
  lies(t) { const { D, clips, zu } = daten, i = Math.floor(t), k = clips[zu[i]], f = t - i, a = Math.max(k.a, i - 1) * C, b = i * C, c = Math.min(k.b - 1, i + 1) * C, d = Math.min(k.b - 1, i + 2) * C, f2 = f * f, f3 = f2 * f, w0 = -0.5 * f3 + f2 - 0.5 * f, w1 = 1.5 * f3 - 2.5 * f2 + 1, w2 = -1.5 * f3 + 2 * f2 + 0.5 * f, w3 = 0.5 * f3 - 0.5 * f2, R = this.row; for (let j = 0; j < C - 1; j++) R[j] = D[a + j] * w0 + D[b + j] * w1 + D[c + j] * w2 + D[d + j] * w3; R[C - 1] = D[(f < 0.5 ? b : c) + C - 1]; return R; }

  frage() { // Wohin will er, und wie steht er gerade?
    const A = this.A, { sk, F } = daten, q = this.q, c = Math.cos(A.yaw), s = Math.sin(A.yaw), loc = (x, z) => [x * c - z * s, x * s + z * c], v = loc(A.vel.x, A.vel.z), w = loc(A.want.x, A.want.z), dy = wrap(A.wantYaw - A.yaw), lam = 3.4;
    ZEIT.forEach((z, j) => { const t = z / 30, e = (1 - Math.exp(-lam * t)) / lam; q[j * 2] = (w[0] * t + (v[0] - w[0]) * e) * sk[0]; q[j * 2 + 1] = (w[1] * t + (v[1] - w[1]) * e) * sk[1]; const a = clamp(dy * (1 - Math.exp(-3.6 * t)), -2.8 * t, 2.8 * t); q[6 + j * 2] = Math.sin(a) * sk[6]; q[7 + j * 2] = Math.cos(a) * sk[7]; });
    if (this.an && this.t >= 0) { const f = Math.floor(this.t) * FD; for (let j = 12; j < FD; j++) q[j] = F[f + j]; q[12] = lerp(q[12], v[0] * sk[12], 0.5); q[13] = lerp(q[13], v[1] * sk[13], 0.5); }
    else { q[12] = v[0] * sk[12]; q[13] = v[1] * sk[13]; q[14] = (A.yawRate || 0) * 0.35 * sk[14]; A.feet.forEach((f, i) => { const p = loc(f.pos.x - A.pos.x, f.pos.z - A.pos.z), g = 15 + i * 3; q[g] = p[0] * sk[g]; q[g + 1] = (f.lift || 0) * sk[g + 1]; q[g + 2] = p[1] * sk[g + 2]; for (let j = 0; j < 3; j++) q[21 + i * 3 + j] = 0; if (!f.planted) { q[21 + i * 3] = v[0] * 1.6 * sk[21]; q[23 + i * 3] = v[1] * 1.6 * sk[23]; } }); }
    return q;
  }

  // Eine bestimmte Aufnahme am Stück abspielen, etwa einen Schlag oder Tritt. von/bis in Bildern
  spiele(von, bis, o = {}) { if (!this.an || !this.darf()) return null; this.springe(von, o.weich ?? 0.1); return this.fest = { von, bis, rate: 1, ...o }; }
  // Aufgenommene Geste mit dem ganzen Körper: reden, lachen, weinen, tanzen …
  geste(name, o = {}) { const L = daten.bereit ? daten.clips.filter(c => c.art === 'x' && c.name === name && c.a !== this.gl) : []; if (!L.length || !this.an || !this.darf()) return null; const c = L[Math.random() * L.length | 0]; this.gl = c.a; const len = c.b - c.a - 4, max = (o.max || 99) * daten.fps, v = len > max && o.mitte !== false ? c.a + Math.random() * (len - max) : c.a; return this.spiele(v, Math.min(c.b - 3, v + max), { weich: o.weich ?? 0.24, geste: true, rate: 0.94 + 0.12 * Math.random() }); }
  // Nur Arme, Rumpf und Kopf aus einer Aufnahme, die Beine machen weiter, was sie tun (reden im Gehen)
  oben(name, kraft = 1) { const L = daten.bereit ? daten.clips.filter(c => c.art === 'x' && c.name === name && c.a !== this.gl) : []; if (!L.length) return; const c = L[Math.random() * L.length | 0]; this.gl = c.a; this.ob = { t: c.a, bis: c.b - 3, w: 0, r: 0.92 + 0.14 * Math.random(), aus: false, kraft }; }
  obenauf(X, dt) { const o = this.ob; if (!o) return; o.t += dt * daten.fps * o.r; const zu = o.aus || o.t > o.bis - 9 || this.fest || this.kampf; o.w = clamp(o.w + (zu ? -dt / 0.32 : dt / 0.28), 0, 1); if (zu && o.w <= 0 || o.t >= o.bis) { this.ob = null; return; } const R = this.row.slice(), Q = this.lies(o.t), w = ss(o.w) * (o.kraft ?? 1); for (let i = 6; i < 20; i++) { const k = i < 9 ? 0.55 * w : i < 12 ? 0.5 * w : w; X[i] += wrap(Q[i] - X[i]) * k; } this.row.set(R); }
  bild(name, sp, sek) { const k = daten.clips.find(c => c.name === name && !!c.sp === !!sp); return k ? Math.min(k.b - 3, k.a + sek * daten.fps) : -1; }
  get kampf() { return this.an && !!this.A.duel; }

  springe(i, h) { if (i < 0) return; this.t = i; this.sprung++; this.h = h; this.blieb = 0; for (const o of this.f) o.neu = true; }

  waehle(dt) {
    if (this.fest) { if (this.t < this.fest.bis - 0.5) return; this.fest = null; this.suchT = 0; } const A = this.A, { clips, zu, D, vor } = daten, kampf = !!A.duel, wl = A.want.length(), dy = Math.abs(wrap(A.wantYaw - A.yaw)), still = wl < 0.05 && dy < 0.3, k = this.t >= 0 ? clips[zu[Math.floor(this.t)]] : null, stil = A.stilArt || 0; this.blieb = (this.blieb || 0) + dt; this.suchT -= dt;
    const ft = Math.floor(this.t), ende = !k || this.t > k.b - 3 || kampf !== (k.art === 'k') || kampf && (D[Math.min(k.b - 1, ft + 3) * C + 35] & 4) > 0 || kampf && vor[ft] * A.duel.lead < 0.02, wende = this.lw && this.blieb > (kampf ? 0.26 : 0.09) && (Math.hypot(A.want.x - this.lw.x, A.want.z - this.lw.z) > (kampf ? 0.75 : 0.45) || Math.abs(wrap(A.wantYaw - this.lwy)) > (kampf ? 0.7 : 0.5));
    if (wende || !this.lw) { (this.lw = this.lw || V()).copy(A.want); this.lwy = A.wantYaw; }
    this.ruhe = still ? this.ruhe + dt : 0;
    if (!ende && !wende && this.suchT > 0 && this.an) return;
    this.suchT = kampf ? 0.36 : 0.1; const q = this.frage(), steht = still && A.vel.length() < 0.16;
    if (!kampf && steht && k?.art === 's' && !ende && this.an) return; // ruhig weiter atmen, stehen, Gewicht verlagern
    const gut = kampf ? i => vor[i] * A.duel.lead > 0.1 && !(D[i * C + 35] & 4) && !(D[Math.min(daten.n - 1, i + 8) * C + 35] & 4) : null;
    const eil = Math.max(wl, A.vel.length() - 0.5), ok = c => { // Aufschläge: Rennaufnahmen nur zum Rennen, Stehaufnahmen nur im Stand, Stimmung passend
      if (kampf) return c.art === 'k' ? 0 : Infinity; if (c.art === 'k' || c.art === 'f' || c.art === 'x') return Infinity; if (c.art === 's' ? !steht : false) return Infinity; if ((c.stil === 4 && c.sp ? 5 : c.stil) !== stil && c.stil) return Infinity; let p = (c.stil === 4 && c.sp ? 5 : c.stil) !== stil ? (eil < 1.6 ? 4 : 1) : 0;
      if (c.art === 'r' && eil < 2) p += 1.6; if (c.art === 's' && k?.art === 's' && c.name === k.name) p += 1.5; if (c.art !== 's' && steht && this.ruhe > 0.45) p += 3; return p; };
    const jetzt = ende || !this.an ? 1e9 : kosten(q, Math.floor(this.t)) + ok(k) , [i, b] = suche(q, ende || !this.an ? 1e9 : jetzt * (kampf ? 0.66 : 0.86) - 0.1, ok, !this.an ? -1 : ft, gut); this.kost = [jetzt, b];
    if (i >= 0) this.springe(i, this.an ? steht && !kampf ? 0.24 : kampf ? 0.2 : 0.13 : 0.2);
  }

  schritt(dt, O, br) {
    const A = this.A, W = A.world, f0 = daten.fps, kampf = !!A.duel; this.waehle(dt); const fest = this.fest; if (!this.an) { this.an = true; this.wf.copy(A.vel); this.kor.set(0, 0, 0); this.f.forEach((o, i) => { const f = A.feet[i]; o.gy = f.pos.y; o.neu = true; o.ox = o.oz = o.vx = o.vz = 0; o.px = f.pos.x; o.pz = f.pos.z; }); }
    if (fest?.geste) { A.want.set(0, 0, 0); A.wantYaw = A.yaw; }
    const wl = A.want.length(); this.wf.lerp(A.want, 1 - Math.exp(-dt * (fest?.geste ? 9 : kampf ? 7.5 : A.want.lengthSq() < A.vel.lengthSq() ? 5 : 3.2)));
    // Tempo der Aufnahme ein wenig strecken oder stauchen
    let R = this.lies(this.t); const vd = Math.hypot(R[32], R[33]), ws = this.wf.length(), rate = this.rate = fest ? fest.rate : lerp(this.rate || 1, vd > 0.35 && ws > 0.35 && wl > 0.1 ? clamp(ws / vd, 0.88, 1.16) : 1, 1 - Math.exp(-dt * 5)); this.t += dt * f0 * rate; { const k = daten.clips[daten.zu[Math.min(daten.n - 1, Math.floor(this.t))]], k0 = daten.clips[daten.zu[Math.floor(this.t - dt * f0 * rate)]]; if (this.t > k0.b - 1.01 || k !== k0) this.t = k0.b - 1.01; } R = this.lies(this.t);
    // Der Körper bewegt sich so, wie die Aufnahme es vorgibt; zum Ziel wird nur sanft nachgeholfen
    const c = Math.cos(A.yaw), s = Math.sin(A.yaw), vx = (R[32] * c + R[33] * s) * rate, vz = (R[33] * c - R[32] * s) * rate, lim = fest?.geste ? 0.05 : fest ? 1.5 : kampf ? 0.26 + 0.42 * vd : 0.1 + 0.24 * vd; { const dx = this.wf.x - vx, dz = this.wf.z - vz, l = Math.hypot(dx, dz) || 1, m = Math.min(l, lim) / l, e = 1 - Math.exp(-dt * (kampf ? 8 : 7)); this.kor.x += (dx * m - this.kor.x) * e; this.kor.z += (dz * m - this.kor.z) * e; }
    const v0x = A.vel.x, v0z = A.vel.z; const st = this.st = this.st || V(); st.multiplyScalar(Math.exp(-dt * 3.4)); /* Wucht eines Treffers schiebt ihn, die Füße setzen nach */ A.shoved = Math.max(0, (A.shoved || 0) - dt); if (A.eigen) A.vel.set(A.eigen.x + st.x * 0.4, 0, A.eigen.z + st.z * 0.4); else A.vel.set(vx + this.kor.x + st.x, 0, vz + this.kor.z + st.z); this.abstand(dt); A.pos.addScaledVector(A.vel, dt); (this.letzt = this.letzt || V()).copy(A.vel); const sp = A.vel.length();
    A.accV = (A.accV || V()).lerp(V((A.vel.x - v0x) / dt, 0, (A.vel.z - v0z) / dt), 0.05);
    { const dy = wrap(A.wantYaw - A.yaw), yr = R[34] * rate, soll = clamp(dy * (kampf ? 7 : 4.5), -3.8, 3.8), l = (kampf ? 1.6 : 0.4) + 0.4 * Math.abs(yr) + 1.1 * Math.min(1, sp); this.korY += (clamp(soll - yr, -l, l) - this.korY) * (1 - Math.exp(-dt * 9)); A.yawRate = A.yawV = yr + this.korY; A.yaw += A.yawRate * dt; }
    const c1 = Math.cos(A.yaw), s1 = Math.sin(A.yaw), run = A.run = ss((sp - 1.9) / 1.3); A.moving = false; A.moveBlend += ((sp > 0.25 ? 1 : 0) - A.moveBlend) * (1 - Math.exp(-dt * 7)); const mb = A.moveBlend;
    A.stagger = lerp(A.stagger, 0, 0.1); A.duelW = lerp(A.duelW || 0, kampf ? 1 : 0, 1 - Math.exp(-dt * 6)); A.offBal = 0; A.weight = 0;
    // Haltung aus der Aufnahme
    const X = this.X; for (let i = 0; i < 6; i++) X[i] = R[i]; for (let i = 0; i < 3; i++) { X[6 + i] = R[6 + i]; X[9 + i] = R[9 + i]; } for (let i = 0; i < 8; i++) X[12 + i] = R[12 + i]; X[20] = R[24]; X[21] = R[30]; X[22] = R[25]; X[23] = R[31]; this.obenauf(X, dt); this.naht.glatt(X, 'm' + this.sprung, dt, A.time, this.h, WINKEL);
    if (A.steh) { X[0] *= 0.3; X[2] *= 0.3; X[4] *= 0.3; X[5] *= 0.4; }
    if (A.gR > 0.01 && !A.duel && !this.fest) for (const [i, m] of [[3, 0.10], [5, 0.07], [6, 0.10], [7, 0.16], [8, 0.07]]) X[i] = lerp(X[i], m * Math.tanh(X[i] / m), A.gR); // im Gespräch wiegt er sich, aber krümmt sich nicht
    // Füße
    let ground = 0;
    A.feet.forEach((f, i) => {
      const o = this.f[i], b = 20 + i * 6, k = (R[35] >> i & 1) === 1, tx = A.pos.x + R[b] * c1 + R[b + 2] * s1, tz = A.pos.z + R[b + 2] * c1 - R[b] * s1, ty = A.yaw + R[b + 3];
      if (A.steh) { f.pos.set(A.pos.x + f.s * 0.105 * c1 + f.s * 0.02 * s1, 0, A.pos.z + f.s * 0.02 * c1 - f.s * 0.105 * s1); f.pos.y = o.gy = W.heightAt(f.pos.x, f.pos.z, A.groundY + 0.5); f.yaw = A.yaw + f.s * 0.14; f.planted = true; f.lift = f.pitch = 0; f.sw = 0; o.neu = true; ground += f.pos.y; return; } // Anprobe: steht wie auf einer Drehscheibe
      if (o.neu) { o.neu = false; o.ox = f.pos.x - tx; o.oz = f.pos.z - tz; o.oy = wrap(f.yaw - ty); o.vx = o.vz = o.vy = 0; } const ex = f.pos.x - tx, ez = f.pos.z - tz, ey = wrap(f.yaw - ty);
      if (f.planted) {
        const weit = Math.hypot(ex, ez), dreh = Math.abs(ey), andere = A.feet[1 - i].planted;
        if (!k || (andere && (weit > (kampf ? 0.2 : 0.15) || dreh > (kampf ? 0.6 : 0.5))) || weit > 0.3) { f.planted = false; f.sw = 0; o.korrektur = k; o.u = 0; o.ox = ex; o.oz = ez; o.oy = ey; const tvx = (tx - (o.tx ?? tx)) / dt, tvz = (tz - (o.tz ?? tz)) / dt; o.vx = o.frisch ? 0 : clamp(-tvx, -6, 6); o.vz = o.frisch ? 0 : clamp(-tvz, -6, 6); o.vy = 0; o.hub = f.lift; }
        else { f.lift *= Math.exp(-dt * 16); f.u = 0.4; }
      }
      if (!f.planted) {
        const y = 1.3863 / (o.korrektur ? 0.1 : 0.15), e = Math.exp(-y * dt); for (const [a, w] of [['ox', 'vx'], ['oz', 'vz'], ['oy', 'vy']]) { const j = o[w] + o[a] * y; o[a] = e * (o[a] + j * dt); o[w] = e * (o[w] - j * y * dt); }
        f.pos.x = tx + o.ox; f.pos.z = tz + o.oz; f.yaw = ty + o.oy; o.u += dt / 0.3; f.sw = clamp(o.u, 0.01, 0.99); f.lift = Math.max(0, R[b + 1]) + (o.korrektur ? 0.05 * Math.sin(Math.PI * clamp(o.u, 0, 1)) : 0); if (fest?.fuss !== f.S) A.clearFoot(Object.assign(f, { toYaw: f.yaw }), f.pos);
        const g = W.heightAt(f.pos.x, f.pos.z, A.groundY + 0.5); o.gy = g > o.gy ? Math.min(g, o.gy + dt * 2.6) : Math.max(g, o.gy - dt * 1.6); f.pos.y = o.gy;
        if (k && (!o.korrektur || o.u >= 1) && Math.hypot(o.ox, o.oz) < 0.12) { f.planted = true; f.lift = 0; o.korrektur = false; f.pos.y = o.gy = g; if (A.onStep) A.onStep(f, sp); }
      }
      o.tx = tx; o.tz = tz; ground += f.pos.y; f.pitch = X[20 + i];
      if (k && Math.abs(f.pitch) < 0.03) f.pitch = 0;
    });
    if ((A.npc?.starr || A.npc?.bordF) && A.npc.bodenF) A.groundY += (A.npc.bodenF(A.pos.x, A.pos.z, A.groundY) - A.groundY) * (1 - Math.exp(-dt * 26)); else { const gy = W.heightAt(A.pos.x, A.pos.z, A.groundY + 0.5); A.groundY += (Math.min(gy, ground / 2 + 0.12) - A.groundY) * (1 - Math.exp(-dt * 7)); } A.pos.y = A.groundY;
    // Körper zusammensetzen
    const Ry = new Quaternion().setFromAxisAngle(UP, A.yaw), cr = kampf ? Math.max(0, A.crouch - 0.13) : A.crouch, hue = this.huft(dt); A.lean.multiplyScalar(Math.exp(-dt * 5)); const ll = A.lean.clone().applyQuaternion(Ry.clone().conjugate());
    { const w = 13, z = 0.9; A.sinkV += (-A.sink * w * w - 2 * z * w * A.sinkV) * dt; A.sink = clamp(A.sink + A.sinkV * dt, -0.34, 0.03); }
    A.schwer(dt, (1 - mb) * clamp(Math.max(A.carryProp ? 1 : 0, (Math.abs(A.torso.x) - 0.12) / 0.2, cr * 3), 0, 1), mb, 0, Ry);
    O.P.set(X[0] + A.com.x, 0, X[2] + A.com.z + hue.x - A.torso.x * 0.1 * (1 - mb)).applyQuaternion(Ry).add(A.pos); O.P.y = A.groundY + X[1] - cr * 0.42 - A.slump * 0.012 + A.sink + br * 0.002;
    const pit = X[3] + cr * 0.25 + ll.z * 0.6; O.Qp.copy(Ry).multiply(A.qe(pit, X[4] + hue.y, X[5] - ll.x * 0.5));
    // Reicht das Bein nicht mehr, rollt der hintere Fuß weiter über die Zehen ab; erst danach sinkt das Becken
    const y0 = O.P.y, zuWeit = f => { const hip = A.huefte(f.S, O), an = A.ankle(f); return [hip.distanceTo(an) - 0.8385, hip, an]; };
    for (const f of A.feet) if (f.planted) { const [e, hip, an] = zuWeit(f); if (e > 0 && (an.x - hip.x) * s1 + (an.z - hip.z) * c1 < 0.05) { const p0 = Math.max(0, f.pitch); let lo = 0, hi = 0.55; for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; f.pitch = p0 + m; if (zuWeit(f)[0] > 0) lo = m; else hi = m; } f.pitch = p0 + hi; } }
    for (let i = 0; i < 2; i++) for (const f of A.feet) { if (!f.planted) continue; const [, hip, an] = zuWeit(f), hz = Math.hypot(hip.x - an.x, hip.z - an.z), v = Math.sqrt(Math.max(0.05, 0.703 - hz * hz)); if (hip.y - an.y > v) O.P.y -= hip.y - an.y - v; }
    { const d = clamp(y0 - O.P.y, 0, 0.16); if (!(A.time - this.dT < 0.05)) { this.dS = d; this.dV = 0; } this.dT = A.time; const w = 24; this.dV += ((d - this.dS) * w * w - 2 * w * this.dV) * dt; this.dS += this.dV * dt; O.P.y = y0 - clamp(this.dS, d - 0.015, d + 0.02); }
    O.sp.set(X[6] * 0.45 + cr * 0.25 + ll.z * 0.25, X[7] * 0.45 - hue.y * 0.28, X[8] * 0.45 - ll.x * 0.2); O.ch.set(X[6] * 0.55 + cr * 0.2 + ll.z * 0.25, X[7] * 0.55 - hue.y * 0.34, X[8] * 0.55 - ll.x * 0.2);
    { const g = this.gerade = lerp(this.gerade || 0, kampf && A.npc?.brain.armed && !fest ? 0.75 : 0, 1 - Math.exp(-dt * 7)), q = -(X[4] + X[7]) * g; O.sp.y += q * 0.4; O.ch.y += q * 0.6; X[7] += q; } // mit dem Schwert steht er frontaler als ein Boxer
    { const w = this.blickW = lerp(this.blickW ?? 0.5, fest?.geste ? (fest.blick ?? 0.5) : A.look.target ? 0.12 : 0.6, 1 - Math.exp(-dt * 3)); const kx = -(X[3] + X[6]) * 0.85 + 0.02, ky = -(X[4] + X[7] + hue.y * 0.38) * 0.9, kz = -(X[5] + X[8]) * 0.6; O.hd.set(lerp(kx, X[9], w) - cr * 0.4, lerp(ky, X[10], w), lerp(kz, X[11], w)); }
    A.feet.forEach((f, i) => { const a = A.yaw + X[22 + i] * 0.9 + f.s * 0.05; O.feet[f.S] = { p: A.ankle(f), q: A.qe(f.pitch, f.yaw, 0), yaw: f.yaw, pole: V(Math.sin(a) + f.s * cr * 0.4 * c1, 0, Math.cos(a) - f.s * cr * 0.4 * s1) }; const j = 12 + i * 4, s = f.s; O.arm[f.S] = { x: X[j] + A.slump * -0.06, y: -X[j + 1] * s, z: X[j + 2] * s + A.tense * 0.1 + (A.balArms || 0) * 0.75, e: X[j + 3] + A.tense * 0.35, w: 0.05 }; });
    if (fest?.fuss && fest.ziel) { // Tritt: Die Bahn des Fußes stammt aus der Aufnahme, bis zum Treffmoment wandert sie aufs Ziel
      const i = fest.fuss === 'L' ? 0 : 1, u = clamp((this.t - fest.von) / (fest.treff - fest.von), 0, 1), nach = clamp((this.t - fest.treff) / Math.max(1, fest.bis - fest.treff), 0, 1), w = nach > 0 ? 1 - ss(nach / 0.7) : ss(u), z = fest.ziel(); if (z && w > 0) { const b = Math.round(fest.treff) * C + 20 + i * 6, D = daten.D, g = { pos: V(A.pos.x + D[b] * c1 + D[b + 2] * s1, A.groundY, A.pos.z + D[b + 2] * c1 - D[b] * s1), lift: D[b + 1], pitch: D[b + 4], yaw: A.yaw + D[b + 3] }; if (nach === 0 || !fest.weg) fest.weg = z.clone().sub(A.ankle(g)); O.feet[fest.fuss].p.addScaledVector(fest.weg, w); } }
    A.phase = 0;
  }

  // Zwei Kämpfer laufen nicht ineinander: Je näher am Mindestabstand, desto weniger kommt er noch voran; ist er zu nah, weicht er zurück
  abstand(dt) {
    const A = this.A, b = A.npc?.brain, z = b?.foe; if (!A.duel || !z?.active || z.state !== 'up' || z.ringt || A.npc.ringt || A.time < (b.nahT || -1) || A.time < (z.brain.nahT || -1)) return; const dx = z.anim.pos.x - A.pos.x, dz = z.anim.pos.z - A.pos.z, l = Math.hypot(dx, dz) || 1, tritt = b.phaseK?.tritt, mn = tritt ? 0.72 : b.armed ? (z.brain.armed ? 1.16 : 1.05) : z.brain.armed ? 0.8 : 0.64; if (l > mn + 0.6) return;
    const ux = dx / l, uz = dz / l, v = (A.vel.x - z.anim.vel.x * 0.5) * ux + (A.vel.z - z.anim.vel.z * 0.5) * uz, mx = clamp((l - mn) * 5.5, -1.5, 4); if (v > mx) { const k = Math.min(v - mx, 4); A.vel.x -= ux * k; A.vel.z -= uz * k; }
  }

  // Zusätzliche Hüftarbeit im Kampf, gefedert
  huft(dt) { const A = this.A, D = A.duel, h = this.hu = this.hu || { x: 0, vx: 0, y: 0, vy: 0 }, w = (D?.w || 15) + 2, tx = D && !this.fest ? D.shift : 0, ty = D && !this.fest ? D.hip : 0; h.vx += ((tx - h.x) * w * w - 1.9 * w * h.vx) * dt; h.x += h.vx * dt; h.vy += ((ty - h.y) * w * w - 1.9 * w * h.vy) * dt; h.y += h.vy * dt; return h; }

  // Zurück zur gerechneten Bewegung (Kampf, Stoß, Verletzung, Klettern): auch dort ohne Sprung
  danach(O, dt) {
    const A = this.A; this.fest = null; if (this.an) { this.an = false; this.t = -1; for (const f of A.feet) if (!f.planted) { A.startSwing(f, 0.3); f.timed = true; } }
    if (A.fly || A.man) { this.naht.zeit = -1; return; }
    const X = this.X, Ri = A.qy(-A.yaw), p = O.P.clone().sub(A.pos).applyQuaternion(Ri), e = A.eul(Ri.clone().multiply(O.Qp)); X[0] = p.x; X[1] = O.P.y - A.groundY; X[2] = p.z; X[3] = e.x; X[4] = e.y; X[5] = e.z; ['x', 'y', 'z'].forEach((k, i) => { X[6 + i] = O.sp[k] + O.ch[k]; X[9 + i] = O.hd[k]; }); A.feet.forEach((f, i) => { const a = O.arm[f.S], j = 12 + i * 4; X[j] = a.x; X[j + 1] = -a.y * f.s; X[j + 2] = a.z * f.s; X[j + 3] = a.e; X[20 + i] = f.pitch; const P = O.feet[f.S].pole; X[22 + i] = wrap(Math.atan2(P.x, P.z) - A.yaw); });
    const vor = X.slice(); this.naht.glatt(X, 'alt', dt, A.time, 0.2, WINKEL); let rest = 0; for (let i = 0; i < 24; i++) rest = Math.max(rest, Math.abs(X[i] - vor[i])); if (rest < 0.002) return;
    O.P.copy(V(X[0], 0, X[2]).applyQuaternion(A.qy(A.yaw)).add(A.pos)); O.P.y = A.groundY + X[1]; O.Qp.copy(A.qy(A.yaw)).multiply(A.qe(X[3], X[4], X[5])); ['x', 'y', 'z'].forEach((k, i) => { const d = X[6 + i] - vor[6 + i]; O.sp[k] += d * 0.45; O.ch[k] += d * 0.55; O.hd[k] = X[9 + i]; }); A.feet.forEach((f, i) => { const a = O.arm[f.S], j = 12 + i * 4; a.x = X[j]; a.y = -X[j + 1] * f.s; a.z = X[j + 2] * f.s; a.e = X[j + 3]; });
  }
}
