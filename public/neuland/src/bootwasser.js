// Alles Wasser, das das Schiff aufwirft: Bugwelle und Gischtfächer, klatschende und zurückgeworfene Wellen, Brecher über den Bug, Wirbel am Ruder,
// Ankertau, Speigatten, Tropfen auf dem Auge und das Gluckern unter Deck. Die Flächen selbst rechnen naesse.js (Deck, Rumpf) und spur.js (Kielwasser).
import * as THREE from 'three';
import { Naesse } from './naesse.js';
import { Spur } from './spur.js';
import { halb, DECK, REL, sprung } from './rumpf.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = Math.random, S = a => (R() - 0.5) * a, { clamp } = THREE.MathUtils, SEE = -1.05;
export class Bootwasser {
  constructor({ schiff, meer, wirkung, ton, low }) {
    Object.assign(this, { schiff, meer, fx: wirkung, ton, low }); this.n = new Naesse(low); this.spur = new Spur(low); this.t = 0; this.sp = 0; this.auge = 0; this.klT = 0; this.brT = 6; this.ruA = 0; this.wiT = 0; this.keT = 0; this.gl = 1; this.hin = { x: 0, z: 0 };
    wirkung.schatten = p => this.schatten(p); wirkung.drin = (p, rand = 0) => { const s = this.schiff, dx = p.x - s.p.x, dz = p.z - s.p.z; if (dx * dx + dz * dz > 80) return false; const q = (this.q ||= V()).copy(p).applyMatrix4(s.inv); return q.y < DECK - 0.3 && q.y > -0.6 && Math.abs(q.z) < 8.2 && Math.abs(q.x) < halb(clamp(q.z, -8.1, 8), Math.max(0.3, q.y)) + 0.05 + rand; }; wirkung.landet = (p, g, v) => this.landet(p, g, v); schiff.fx = { bug: (s, k) => this.bug(k), platsch: (p, k) => wirkung.platsch(p, k), teil: (...a) => wirkung.teil(...a) };
  }
  welt(x, y, z) { return this.schiff.zuWelt(V(x, y, z)); }
  rauf(v) { return v.applyAxisAngle(V(0, 1, 0), this.schiff.yaw); }
  // Liegt der Punkt im Schatten der Bordwand?
  schatten(p) { const s = this.schiff, dx = p.x - s.p.x, dz = p.z - s.p.z; if (dx * dx + dz * dz > 130) return false; const q = (this.q ||= V()).copy(p).applyMatrix4(s.inv), l = (this.ls ||= V()).copy(this.fx.himmel.L).transformDirection(s.inv), hb = halb(clamp(q.z, -8.1, 8), 2.6); if (Math.abs(q.z) > 8.3 || l.x * q.x > 0 && Math.abs(q.x) > hb) return false; const w = Math.abs(q.x) > hb ? Math.abs(q.x) - hb : hb + Math.abs(q.x) * Math.sign(-l.x * q.x || 1); return q.y + w * l.y / Math.max(0.05, Math.abs(l.x)) < REL + sprung(q.z); }
  // Ein fallendes Teilchen: trifft es Deck, Handlauf oder Rumpf? Dann wird es dort zum nassen Fleck
  landet(p, g, v) { const s = this.schiff, dx = p.x - s.p.x, dz = p.z - s.p.z; if (dx * dx + dz * dz > 80) return false; const q = (this.q ||= V()).copy(p).applyMatrix4(s.inv), hb = halb(clamp(q.z, -8.1, 8), 2.9); if (Math.abs(q.z) > 8.2) return false; if (Math.abs(q.x) < hb && q.y < DECK + (q.z < -4.95 ? 0.36 : 0) + 0.04 && q.y > 1.6) { if (Math.abs(q.x) < 0.66 && q.z > -3.5 && q.z < -0.6) return false; this.n.tropf(q.x, q.z, clamp(g * 5, 0.3, 2.2)); if (g > 0.07 && R() < 0.25 && this.fx.teil) this.fx.teil('wasser', p.clone().add(V(0, 0.03, 0)), V(S(1), 0.9 + R(), S(1)), 0.28, 0.02, 0.7).los = 1; return true; } return false; }
  // Bug schlägt ein: zwei Fächer aus Lamellen, darüber Tropfen und ein Schleier, den der Wind über das Deck trägt
  bug(k) {
    const s = this.schiff, f = this.fx, n = Math.round((this.low ? 9 : 18) * k); for (const e of [1, -1]) { for (let i = 0; i < n; i++) { const q = R(), z = 7.7 - q * 3.6, y = 0.95 + R() * 0.5; f.teil('schwall', this.welt(e * (halb(z, y) + 0.12), y, z), this.rauf(V(e * (2.0 + R() * 2.6) * (0.6 + 0.4 * k), (2.6 + R() * 3.4) * (0.55 + 0.5 * k) * (1 - q * 0.35), 0.6 + s.v * 0.55 + S(1))), 0.75 + R() * 0.55, (0.13 + R() * 0.22) * (0.7 + 0.4 * k), 0.34 + R() * 0.26); }
      for (let i = 0; i < n * 2.4; i++) { const z = 7.8 - R() * 3.4, y = 1 + R() * 0.5; f.teil(R() < 0.85 ? 'strahl' : 'wasser', this.welt(e * (halb(z, y) + 0.1), y, z), this.rauf(V(e * (1 + R() * 3.6), (2.6 + R() * 4.6) * (0.6 + 0.45 * k), 0.4 + s.v * 0.5 + S(2))), 0.9 + R() * 0.8, 0.025 + R() * R() * 0.08, 0.9); } }
    for (let i = 0; i < 2 + 7 * k; i++) f.teil('nebel', this.welt(S(3.4), 2.0 + R(), 6.8 - R() * 1.6), this.rauf(V(S(2), 1.4 + R() * 1.6, s.v * 0.4)), 1.4 + R() * 1.2, 0.55 + R() * 0.5, 0.30); this.meer.stoss(...this.ort(1.4, 6.4), 1.1, 0.10 * k); this.meer.stoss(...this.ort(-1.4, 6.4), 1.1, 0.10 * k);
  }
  ort(x, z) { const p = this.welt(x, 1, z); return [p.x, p.z]; }
  // Grünes Wasser: der Bug taucht so tief, dass die See über das Schanzkleid läuft
  brecher(k) {
    const s = this.schiff, f = this.fx, m = Math.round((this.low ? 26 : 52) * k); for (let i = 0; i < m; i++) { const x = S(4.6), z = 7.6 - Math.abs(x) * 0.7 - R() * 0.6; f.teil(i % 3 ? 'schwall' : 'strahl', this.welt(x, 2.7 + R() * 0.9, z), this.rauf(V(x * 0.5 + S(3.4), 1.6 + R() * 3.6 * k, -1.2 - R() * 3.6 + s.v * 0.4)), 0.8 + R() * 0.7, i % 3 ? 0.16 + R() * 0.30 : 0.05 + R() * 0.09, 0.62); }
    for (let i = 0; i < 10; i++) f.teil('nebel', this.welt(S(4.5), 3.4 + R(), 6 - R() * 3), this.rauf(V(S(1.5), 1 + R(), -1)), 1.8 + R(), 0.9 + R() * 0.7, 0.32); this.gu = [0.26, k]; this.ton?.gischt(1.5); this.ton?.platsch?.(0.8); s.nickV += 0.02 * k; this.onBrecher?.(k); this.brT = 8 + R() * 9;
  }
  kanone(p, d) { // der Druck der Mündung drückt das Wasser flach und reißt eine Schleppe Gischt hoch
    const f = this.fx; for (let i = 0; i < 6; i++) { const r = 2.6 + i * 1.7; const x = p.x + d.x * r, z = p.z + d.z * r; this.meer.stoss(x, z, 1.0 + i * 0.22, -0.30 / (1 + i * 0.30)); } const wy = this.meer.hoehe(p.x + d.x * 4, p.z + d.z * 4) + SEE; if (p.y + d.y * 4 - wy < 6) for (let i = 0; i < (this.low ? 10 : 22); i++) { const r = 2.4 + R() * 7; f.teil(i % 2 ? 'wasser' : 'nebel', V(p.x + d.x * r + S(1.6), wy + 0.1, p.z + d.z * r + S(1.6)), V(d.x * (3 + R() * 5) + S(2), 0.8 + R() * 1.8, d.z * (3 + R() * 5) + S(2)), 0.5 + R() * 0.8, i % 2 ? 0.03 + R() * 0.06 : 0.35 + R() * 0.3, i % 2 ? 0.9 : 0.25); }
  }
  // o: { regen, sonne, cam, bord, unten, z }
  schritt(dt, o) {
    const s = this.schiff, f = this.fx, m = this.meer, N = this.n, v = Math.abs(s.v); this.t += dt; N.schritt(dt, s, m, o.regen, o.sonne, SEE); this.spur.schritt(dt, s.p, s.yaw, s.v); const nah = o.cam ? Math.hypot(o.cam.x - s.p.x, o.cam.z - s.p.z) : 0; this.auge = Math.max(0, this.auge - dt * 0.16); if (nah > 90) return;
    // Bugwelle: ständiger feiner Fächer, dichter mit der Fahrt und wenn der Bug gerade eintaucht
    const ein = clamp(N.yv[21] * 0.9, 0, 1.6); this.sp += dt * clamp(v - 1.5, 0, 4) * (this.low ? 5 : 11) * (0.45 + 1.3 * ein); while (this.sp > 1) { this.sp -= 1; const e = R() < 0.5 ? 1 : -1, q = R() * R(), z = 7.5 - q * 5, i = clamp(Math.round((z + 7.9) / 15.6 * 23), 0, 23) + (e > 0 ? 0 : 24), y = N.y[i], g = R(); const kv = 0.5 + v * 0.16 + ein * 0.35; f.teil(g < 0.45 ? 'schwall' : 'strahl', this.welt(e * (halb(z, y) + 0.10), y + 0.02, z), this.rauf(V(e * (0.7 + R() * 1.4) * kv, (0.9 + R() * 1.7) * kv * (1 - q * 0.6), s.v * (0.45 + 0.25 * R()))), 0.45 + R() * 0.4, g < 0.45 ? 0.07 + R() * 0.12 : 0.02 + R() * 0.045, g < 0.45 ? 0.42 : 0.8); if (g > 0.93) f.teil('nebel', this.welt(e * (halb(z, y) + 0.4), y + 0.35, z), this.rauf(V(e * 0.6, 0.7, s.v * 0.4)), 1.0 + R(), 0.30 + 0.12 * v * 0.5, 0.16); }
    // Wellen, die gegen die Bordwand laufen: klatschen, spritzen, laufen zurück
    if ((this.klT -= dt) < 0) { let b = -1, k = 0.55; for (let i = 0; i < 48; i++) { if (N.pkt[i].z > 4.5) continue; const w = N.yv[i] * (N.y[i] > 1.05 ? 1.2 : 0.7) * (0.8 + R() * 0.5); if (w > k) { k = w; b = i; } } this.klT = 0.10; if (b >= 0) { this.klT = 0.55 + R() * 1.1; const q = N.pkt[b], kk = clamp((k - 0.45) * 1.1, 0.15, 1.3), y = N.y[b]; this.meer.stoss(...this.ort(q.s * (halb(q.z, y) + 0.7), q.z), 0.75, 0.16 * kk + 0.05); for (let i = 0; i < (this.low ? 4 : 9) * (0.4 + kk); i++) { const z = q.z + S(1.6); f.teil(i % 3 ? 'strahl' : 'schwall', this.welt(q.s * (halb(clamp(z, -8, 8), y) + 0.1), y + 0.05, z), this.rauf(V(q.s * (0.4 + R() * 1.2), (1.3 + R() * 2.2) * (0.5 + kk * 0.7), S(1.2) + s.v * 0.5)), 0.5 + R() * 0.5, i % 3 ? 0.015 + R() * 0.05 : 0.08 + R() * 0.12 * (0.6 + kk), 0.5); } this.ton?.klatsch?.(kk * (o.unten ? 0.7 : 0.45), this.welt(q.s * 2.4, y, q.z), o.unten); } }
    // Brecher bei schwerer See
    this.brT -= dt; { const q = this.welt(0, 1.1, 7.6), e = m.hoehe(q.x, q.z) + SEE - q.y; if (o.regen > 0.45 && this.brT < 0 && e > 0.24 && v > 1.4) this.brecher(clamp(0.55 + (e - 0.24) * 1.6 + (o.regen - 0.45) * 0.5, 0.5, 1.4)); }
    if (this.gu && (this.gu[0] -= dt) < 0) { N.guss(0, 5.2, 2.6, 2.4, 0.060 * this.gu[1], -1.9); this.gu = null; }
    // Ruder: Wirbel wechseln die Seite, hart gelegt schäumt es auf
    const dr = (s.ruder - this.ruA) / Math.max(dt, 1e-3); this.ruA = s.ruder; if ((this.wiT -= dt) < 0 && v > 0.8) { this.wiT = 0.9 / (0.5 + v * 0.5); this.wiS = -(this.wiS || 1); m.stoss(...this.ort(this.wiS * 0.5 - s.ruder * 0.9, -9.2), 0.42, -0.05 * v * (0.5 + 1.2 * Math.abs(s.ruder))); m.stoss(...this.ort(-this.wiS * 0.4 - s.ruder * 0.9, -9.7), 0.30, 0.035 * v); }
    if (Math.abs(s.ruder) > 0.25 && v > 1.5 && R() < dt * v * (3 + 14 * Math.min(1, Math.abs(dr))) * Math.abs(s.ruder)) { const e = -Math.sign(s.ruder); f.teil(R() < 0.4 ? 'schwall' : 'strahl', this.welt(S(0.3), 1.05 + s.v * 0.01, -8.9), this.rauf(V(e * (0.8 + R() * 1.6), 1.0 + R() * 1.7, -0.6 - R())), 0.5 + R() * 0.3, 0.03 + R() * 0.10, 0.8); }
    // Ankertau: Ringe, wo es ins Wasser geht; beim Hieven tropft es
    if (s.anker > 0.10) { const x = halb(5.6, 3.1) + 0.2, hv = Math.abs(s.anker - (this.anA ?? s.anker)) / Math.max(dt, 1e-3); if ((this.keT -= dt) < 0) { this.keT = 0.35 + R() * 0.5 - Math.min(0.2, hv); m.stoss(...this.ort(x, 5.6), 0.32, 0.035 + Math.min(0.06, hv * 0.5)); } if (s.anker < (this.anA ?? 9)) this.anN = 5; } this.anA = s.anker; if ((this.anN = (this.anN || 0) - dt) > 0 && R() < dt * 14) { const p = s.anG.position, a = s.anker > 0.12; f.teil('strahl', this.welt(p.x + S(0.05), a ? 1.1 + R() * 1.7 : p.y - 0.2 - R() * 1.1, p.z + S(a ? 0.05 : 0.5)), V(0, -0.2, 0), 0.6, 0.03 + R() * 0.02, 0.9); }
    // Speigatten: was vom Deck abläuft, fällt außen herunter
    for (const g of N.spei) { if (g.fl < 0.002) continue; g.z0 = (g.z0 || 0) + dt * Math.min(34, 5 + g.fl * 260); while (g.z0 > 1) { g.z0 -= 1; f.teil('strahl', this.welt(g.s * (halb(g.z, 2.4) + 0.12), DECK + 0.03, g.z + S(0.16)), this.rauf(V(g.s * (0.4 + Math.min(1.6, g.fl * 9)) * (0.7 + R() * 0.6), 0.1, s.v * 0.9)), 0.75, 0.030 + R() * 0.03 + Math.min(0.07, g.fl * 0.5), 0.8); if (R() < 0.12) m.stoss(...this.ort(g.s * (halb(g.z, 1) + 0.6), g.z), 0.3, 0.05); } }
    // Regen wäscht nicht das Auge, ein Brecher schon
    if (o.unten && this.ton?.gluckern && (this.gl -= dt * (0.6 + v * 0.5 + Math.abs(s.rollV) * 5)) < 0) { this.gl = 0.5 + R() * 1.6; this.ton.gluckern(clamp(0.25 + v * 0.10 + Math.abs(s.rollV), 0.2, 0.9)); }
  }
}
