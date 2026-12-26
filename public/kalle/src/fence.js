// Fechten: Das Schwert folgt einer durchgehenden Bahn (Ort, Klingenrichtung, Schneide), die Hände halten sich daran fest.
// Der Körper arbeitet mit: erst Schritt und Hüfte, dann Schultern, zuletzt die Klinge. Beschrieben für Rechtshänder, sonst gespiegelt.
import * as THREE from 'three';
import { angDiff } from './animator.js';
import { MAIN, SECOND } from './sword.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, lerp } = THREE.MathUtils, ss = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, R = Math.random, pick = a => a[(R() * a.length) | 0], rr = (a, b) => a + R() * (b - a), sg = S => S === 'L' ? 1 : -1, other = S => S === 'L' ? 'R' : 'L', UP = V(0, 1, 0), wrapYaw = a => Math.atan2(Math.sin(a), Math.cos(a));

// Huten: Griffpunkt, Klingenrichtung, Schneide
export const HUT = {
  mitte: [[-0.1, 1.04, 0.36], [0.06, 0.5, 0.86], [0, -0.86, 0.5]],
  tag: [[-0.18, 1.33, 0.24], [-0.1, 0.93, -0.3], [0.1, 0.3, 0.94]],
  tief: [[-0.08, 0.9, 0.32], [0.04, -0.42, 0.9], [0, -0.9, -0.42]],
  trage: [[-0.3, 0.84, 0.2], [0.04, -0.6, 0.8], [0, -0.8, -0.6]] };
// Hiebe: [Zeit, Griff, Klinge]; s: Beginn des Schlags, k: Treffmoment, hüfte/rumpf: Drehung beim Ausholen und Durchziehen
export const HIEB = {
  oberR: { n: 'Oberhau', s: 0.36, k: 0.5, K: [[0.3, [-0.2, 1.43, 0.2], [-0.2, 0.84, -0.5]], [0.41, [-0.166, 1.468, 0.325], [-0.226, 0.955, 0.194]], [0.5, [-0.08, 1.26, 0.49], [-0.05, 0.28, 0.96]], [0.57, [0.03, 1.03, 0.45], [0.28, -0.32, 0.9]], [0.7, [0.12, 0.88, 0.3], [0.55, -0.62, 0.56]]], hip: [-0.3, 0.3], tor: [-0.42, 0.42], y: 1.3, side: 'l' },
  oberL: { n: 'Zwerchhau', s: 0.36, k: 0.5, K: [[0.3, [0.074, 1.399, 0.244], [0.356, 0.717, -0.599]], [0.41, [-0.068, 1.334, 0.327], [0.069, 0.897, 0.437]], [0.5, [-0.07, 1.25, 0.49], [0.02, 0.28, 0.96]], [0.57, [-0.198, 1.069, 0.388], [-0.514, -0.307, 0.801]], [0.7, [-0.25, 0.9, 0.26], [-0.62, -0.58, 0.52]]], hip: [0.22, -0.3], tor: [0.46, -0.4], y: 1.3, side: 'r' },
  mitteR: { n: 'Mittelhau', s: 0.36, k: 0.5, K: [[0.3, [-0.269, 1.187, 0.166], [-0.694, 0.447, -0.564]], [0.41, [-0.25, 1.166, 0.267], [-0.895, 0.432, 0.114]], [0.5, [-0.1, 1.13, 0.48], [-0.16, 0.07, 0.98]], [0.57, [0.048, 1.099, 0.451], [0.643, -0.042, 0.764]], [0.7, [0.131, 1.073, 0.317], [0.9, 0.218, 0.378]]], hip: [-0.36, 0.34], tor: [-0.5, 0.46], y: 1.13, side: 'l' },
  unterR: { n: 'Unterhau', s: 0.36, k: 0.5, K: [[0.3, [-0.243, 0.952, 0.109], [-0.611, -0.29, -0.736]], [0.41, [-0.238, 0.935, 0.351], [-0.474, -0.827, 0.302]], [0.5, [-0.104, 1.037, 0.48], [-0.123, -0.15, 0.981]], [0.57, [0.006, 1.204, 0.444], [0.316, 0.56, 0.766]], [0.7, [0.039, 1.326, 0.302], [0.444, 0.853, 0.273]]], hip: [-0.3, 0.28], tor: [-0.42, 0.4], y: 1.05, side: 'l', beuge: 0.16 },
  bein: { n: 'Hieb zum Bein', s: 0.36, k: 0.51, K: [[0.3, [-0.228, 1.432, 0.159], [-0.296, 0.754, -0.587]], [0.41, [-0.204, 1.238, 0.31], [-0.477, 0.773, 0.419]], [0.51, [-0.09, 0.9, 0.46], [-0.1, -0.44, 0.89]], [0.58, [0.03, 0.82, 0.41], [0.45, -0.58, 0.68]], [0.7, [0.131, 0.841, 0.299], [0.793, -0.488, 0.364]]], hip: [-0.3, 0.32], tor: [-0.42, 0.42], y: 0.5, side: 'l', beuge: 0.34 },
  scheitel: { n: 'Scheitelhau', s: 0.38, k: 0.52, K: [[0.32, [-0.07, 1.58, 0.2], [0, 0.5, -0.86]], [0.43, [-0.06, 1.59, 0.29], [0, 0.97, 0.22]], [0.52, [-0.05, 1.33, 0.5], [0, 0.32, 0.95]], [0.59, [-0.05, 1.05, 0.45], [0, -0.36, 0.93]], [0.72, [-0.05, 0.9, 0.34], [0.05, -0.62, 0.78]]], hip: [-0.12, 0.1], tor: [-0.12, 0.14], y: 1.5, side: 'o' },
  stich: { n: 'Stich', s: 0.3, k: 0.46, K: [[0.27, [-0.149, 1.181, 0.16], [0.111, 0.428, 0.897]], [0.36, [-0.14, 1.15, 0.3], [0.04, 0.07, 1]], [0.46, [-0.07, 1.23, 0.59], [0.01, 0.02, 1]], [0.55, [-0.109, 1.239, 0.617], [-0.028, -0.129, 0.991]], [0.72, [-0.11, 1.12, 0.3], [0.04, 0.2, 0.98]]], hip: [-0.34, 0.22], tor: [-0.36, 0.34], y: 1.22, side: 'm', stich: true } };
// Versetzen: passende Parade je Angriff und der Gegenangriff, der daraus am kürzesten ist
export const PAR = {
  l: [[0.06, 1.1, 0.4], [0.3, 0.9, 0.3], [0.9, -0.3, 0]], r: [[-0.27, 1.1, 0.38], [-0.3, 0.9, 0.3], [-0.9, -0.3, 0]], o: [[-0.17, 1.42, 0.4], [0.8, 0.5, 0.32], [-0.5, 0.8, 0]], m: [[0.04, 1.06, 0.42], [0.34, 0.68, 0.64], [0.88, -0.4, 0]], t: [[0.05, 1.0, 0.42], [0.42, -0.68, 0.6], [0.85, 0.5, 0]] };
const NACH = { l: ['oberL', 'stich'], r: ['oberR', 'mitteR'], o: ['mitteR', 'oberR'], m: ['oberL', 'stich'], t: ['oberR', 'scheitel'] };
const parOf = k => k === 'bein' || k === 'unterR' ? 't' : HIEB[k].side;
const TIPL = 0.85; // Griffpunkt bis Spitze

export const Fence = {
  // Zustand der Klinge im Körperraum (Blick +Z, links +X)
  newSword(S) { const [p, d, e] = HUT.mitte; return { S, p: V(...p), d: V(...d).normalize(), e: V(...e).normalize(), vp: V(), vd: V(), off: V(), hut: 'mitte', clip: null, roll: 0.75, two: 1, om: 9 }; },
  // Lage der Klinge aus der wirklichen Welt übernehmen, damit beim Zugreifen nichts springt
  syncSword(b) { const W = this.sw, A = this.A, P = b.toWorld(V(0, MAIN, 0), V()).sub(V(A.pos.x, A.groundY, A.pos.z)).applyAxisAngle(UP, -A.yaw); W.p.copy(P); W.p.y += A.crouch * 0.26 - (A.sink || 0) * 0.6; W.d.set(0, 1, 0).applyQuaternion(b.q).applyAxisAngle(UP, -A.yaw); W.e.set(1, 0, 0).applyQuaternion(b.q).applyAxisAngle(UP, -A.yaw); W.vp.set(0, 0, 0); W.vd.set(0, 0, 0); W.off.set(0, 0, 0); W.clip = null; },
  sideM(v) { return this.sw.S === 'R' ? v : V(-v.x, v.y, v.z); },
  // Hände an den Griff legen
  gripHands(S) {
    if (!this.sw || this.sw.S !== S) this.sw = this.newSword(S); this.swLast = this.sw; const W = this.sw, D = this.npc.dmg, o = other(S), b = this.npc.held[S], g = at => () => { const W = this.sw || this.swLast; this.swLast = W; return { p: V(W.p.x, W.p.y - this.A.crouch * 0.26 + (this.A.sink || 0) * 0.6, W.p.z).add(W.off), d: W.d, e: W.e, at, roll: W.roll, off: 0 }; };
    if (this.A.hands[S].tgt?.item !== b || !this.A.hands[S].wT) { if (b && b.rel && !this.taking) this.syncSword(b); this.hand(S, { grip: g(0), item: b, curl: 1.08, frame: 'yaw', pole: V(sg(S) * 0.75, -0.75, -0.25) }, 6); }
    if (W.two && D.can(o) && !(this.holding && this.hS === o)) { if (this.A.hands[o].tgt?.item !== b || !this.A.hands[o].wT) this.hand(o, { grip: g(SECOND - MAIN), item: b, curl: 1.08, frame: 'yaw', pole: V(sg(o) * 0.7, -0.8, -0.2) }, 3.6); } else if (this.A.hands[o].tgt?.item === b) this.hand(o, null);
  },
  hut(k, om = 8) { if (this.sw) { this.sw.hut = k; this.sw.om = om; } },
  // Bahn aus Stützpunkten; beginnt immer mit der jetzigen Lage und Geschwindigkeit
  clipFrom(keys, o = {}) {
    const W = this.sw, m = v => this.sideM(V(...v)), P = [{ t: 0, p: W.p.clone(), d: W.d.clone() }, ...keys.map(k => ({ t: k[0], p: m(k[1]), d: m(k[2]).normalize() }))]; const q = P.slice(1).reduce((L, c) => { const a = L[L.length - 1]; if (a.d.dot(c.d) < -0.1) { const s = V().addVectors(a.d, c.d), up = a.d.y + c.d.y > -0.9 ? 1 : -1; s.addScaledVector(V(0, up, 0.55), 1 + 0.6 * Math.abs(a.d.dot(c.d))).normalize(); L.push({ t: (a.t + c.t) / 2, p: a.p.clone().lerp(c.p, 0.5).add(V(0, 0, 0.05)), d: s }); } L.push(c); return L; }, [P[0]]); P.splice(0, P.length, ...q); const n = P.length; for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], c = P[i]; if (i === 0) { c.vp = W.vp.clone(); c.vd = W.vd.clone(); } else if (i === n - 1) { c.vp = V(); c.vd = V(); if (o.flow) { c.vp.subVectors(c.p, a.p).multiplyScalar(0.8 / (c.t - a.t)); c.vd.subVectors(c.d, a.d).multiplyScalar(0.8 / (c.t - a.t)); } } else { const h0 = c.t - a.t, h1 = b.t - c.t, f = (x, q, z) => V().subVectors(q, x).multiplyScalar(h1 / h0).add(V().subVectors(z, q).multiplyScalar(h0 / h1)).multiplyScalar(1 / (h0 + h1)); c.vp = f(a.p, c.p, b.p); c.vd = f(a.d, c.d, b.d); } }
    return W.clip = { P, t: 0, end: P[n - 1].t, e0: W.e.clone(), N: o.N ? this.sideM(V(...o.N)) : null, axis: o.axis, e1: o.e1 ? m(o.e1).normalize() : null, tE: o.tE ?? P[n - 1].t, ts: o.ts ?? 0 };
  },
  swordTick(dt) {
    const W = this.sw; if (!W) return; const S = this.armed; if (!S) { if (!this.taking) this.sw = null; return; } const C = W.clip; W.roll += (0.75 - W.roll) * Math.min(1, dt * 3);
    if (C) {
      const p0 = W.p.clone(), d0 = W.d.clone(), at = (tt, op, od) => { let i = 0; while (i < C.P.length - 2 && C.P[i + 1].t < tt) i++; const a = C.P[i], b = C.P[i + 1], h = b.t - a.t, u = clamp((tt - a.t) / h, 0, 1), u2 = u * u, u3 = u2 * u, H = (x, vx, y, vy, o) => o.set(0, 0, 0).addScaledVector(x, 2 * u3 - 3 * u2 + 1).addScaledVector(vx, (u3 - 2 * u2 + u) * h).addScaledVector(y, 3 * u2 - 2 * u3).addScaledVector(vy, (u3 - u2) * h); H(a.p, a.vp, b.p, b.vp, op); H(a.d, a.vd, b.d, b.vd, od).normalize(); };
      const schlag = this.phaseK?.p === 'schlag', both = W.two && this.npc.dmg.can(other(S)), mxd = (schlag ? (both ? 20 : 15) : both ? 13 : 10) * dt, mxp = (schlag ? 5.5 : 3.6) * dt; let go = dt; for (let j = 0; j < 4; j++) { at(Math.min(C.end, C.t + go), W.p, W.d); const k = Math.max(W.d.angleTo(d0) / mxd, W.p.distanceTo(p0) / mxp); if (k <= 1.03) break; go = Math.max(dt * 0.2, go / k); } C.t = Math.min(C.end, C.t + go);
      // Reststeilheit abfangen
      const an = W.d.angleTo(d0); if (an > mxd * 1.3) { const ax = V().crossVectors(d0, W.d); if (ax.lengthSq() < 1e-8) ax.set(1, 0, 0); W.d.copy(d0).applyAxisAngle(ax.normalize(), mxd * 1.3); }
      W.vp.subVectors(W.p, p0).multiplyScalar(1 / dt); W.vd.subVectors(W.d, d0).multiplyScalar(1 / dt);
      const e = V(); if (C.axis) e.crossVectors(C.axis, W.d); else if (C.e1) e.copy(C.e1); else e.copy(W.e); if (e.lengthSq() > 0.02) { e.normalize(); if (C.flip === undefined) C.flip = e.dot(C.e0) < 0 ? -1 : 1; const k = ss(C.t / Math.max(0.05, C.ts || C.end)); W.e.copy(C.e0).lerp(e.multiplyScalar(C.flip), k); if (W.e.lengthSq() < 0.01) W.e.copy(e); }
      if (C.t >= C.end) W.clip = null;
    } else { // Hut halten: weiche Feder, dazu Atem und kleines Kreisen der Spitze
      const [p, d, e] = HUT[W.hut], T = this.npc.phys.time, tp = this.sideM(V(...p)), td = this.sideM(V(...d)), w = W.om, live = W.hut === 'trage' ? 0.3 : 1; tp.y += 0.008 * this.A.brv; tp.x += 0.012 * Math.sin(T * 1.7) * live; td.x += 0.05 * Math.sin(T * 2.3 + 1) * live; td.y += 0.04 * Math.sin(T * 1.9) * live; td.normalize();
      for (const [x, v, t] of [[W.p, W.vp, tp], [W.d, W.vd, td]]) { const a = t.clone().sub(x).multiplyScalar(w * w).addScaledVector(v, -2 * 0.95 * w); const l = a.length(), mx = 45; if (l > mx) a.multiplyScalar(mx / l); v.addScaledVector(a, dt); x.addScaledVector(v, dt); } W.d.normalize(); const te = this.sideM(V(...e)); if (te.dot(W.e) < 0) te.negate(); W.e.lerp(te, 1 - Math.exp(-dt * 7));
    }
    // Mindestabstand Griff–Schulter: näher bekommt kein Arm die Hand heran
    { const A = this.A, c = A.t.chest, sh = V(sg(S) * 0.19, 0.13, 0).applyQuaternion(c.q).add(c.p).sub(V(A.pos.x, A.groundY, A.pos.z)).applyAxisAngle(UP, -A.yaw), r = V(W.p.x, W.p.y - A.crouch * 0.26 + (A.sink || 0) * 0.6, W.p.z).sub(sh), l = r.length(), mn = 0.3, o = V(); if (l < mn) { r.z = Math.max(r.z, 0.02); const b = r.dot(V(0, 0, 1)); o.z = -b + Math.sqrt(Math.max(0, b * b + mn * mn - r.lengthSq())); } W.off.lerp(o, 1 - Math.exp(-dt * 22)); }
    W.e.addScaledVector(W.d, -W.e.dot(W.d)); if (W.e.lengthSq() < 1e-4) W.e.set(W.d.y, -W.d.x, 0.01).addScaledVector(W.d, 0); W.e.normalize();
  },
  // Kampfhaltung der Beine: linker Fuß vorn, rechter quer dahinter
  stanceOn(S) { const A = this.A; if (!A.duel) A.duel = { lead: sg(other(S)), hip: 0, shift: 0 }; A.duel.lead = sg(other(S)); A.stance = 0; return A.duel; },
  stanceOff() { this.A.duel = null; },
  body(hip, tor, shift, crouch, lean = 0.06) { const m = this.sw?.S === 'L' ? -1 : 1, A = this.A; if (A.duel) { A.duel.hip = hip * m; A.duel.shift = shift; } A.torsoT.set(lean, tor * m, 0); A.crouch0 = crouch; },

  // ── Hieb oder Stich ──
  *swing(k, o = {}) {
    const A = this.A, n = this.npc, H = HIEB[k], S = this.armed; if (!S) return false; this.gripHands(S); const D = this.stanceOn(S), foe = this.foe, pain = clamp(n.totalPain, 0, 1), W = this.sw, slow = (1 + pain * 0.3 + this.puste * 0.22 + (1 - n.blood) * 0.5) * (W.two && n.dmg.can(other(S)) ? 1 : 1.12), q = o.kurz ? 0.68 : 1, dy = clamp((o.y ?? H.y) - H.y, -0.22, 0.24);
    // Ausholen dehnen oder kürzen, Schlagphase bleibt schnell
    const tm = t => (t <= H.s ? t * q * rr(0.98, 1.02) : H.s * q + (t - H.s)) * slow, keys = H.K.map(([t, p, d], i) => [tm(t), [p[0], p[1] + (i > 0 && i < 4 ? dy : dy * 0.4), p[2]], d]), a = this.sideM(V(...H.K[1][2])).normalize(), b = this.sideM(V(...H.K[3][2])).normalize(), ax = H.stich ? null : a.clone().cross(b).normalize(), C = this.clipFrom(keys, { axis: ax, e1: H.stich ? [0.95, -0.2, 0] : null, ts: tm(H.s * 0.8) }); const F = this.phaseK = { k, p: 'wind', t: n.phys.time, hit: tm(H.k), t0: n.phys.time }; this.bounced = false; this.hitThis = 0;
    const gap = () => foe ? Math.hypot(foe.B.chest.p.x - A.pos.x, foe.B.chest.p.z - A.pos.z) : 1.5, fwd = () => V(Math.sin(A.yaw), 0, Math.cos(A.yaw)), bg = H.beuge || 0; if (R() < 0.35) this.voice('hm', 0.3, 0.1);
    this.body(H.hip[0], H.tor[0], -0.06, 0.16 + bg * 0.4, 0.02); const reach = H.stich ? 1.42 : 1.3; let sh = false;
    while (C.t < C.end && W.clip === C) {
      if (!this.armed) return false; if (this.bounced) break; const g = gap(), pre = tm(H.s) - 0.11 * slow; if (C.t > pre && !sh) { sh = true; F.p = 'schlag'; this.body(H.hip[1], H.tor[1], 0.1, 0.17 + bg, 0.12 + bg * 0.9); this.voice(pick(['wut', 'uff', 'uff']), 0.7, 0.6); }
      if (C.t < pre) A.want.copy(fwd()).multiplyScalar(clamp((g - 1.62) * 2.5, -0.5, 0.9)); else if (C.t < tm(H.k) + 0.05) A.want.copy(fwd()).multiplyScalar(clamp((g - reach) * 6, -0.8, H.stich ? 1.9 : 1.65)); else { A.want.copy(fwd()).multiplyScalar(g < 1.4 ? -0.7 : 0); if (F.p === 'schlag' && C.t > tm(H.k) + 0.1) { F.p = 'zurück'; this.body(H.hip[1] * 0.4, H.tor[1] * 0.5, 0, 0.15); } }
      if (foe && this.alive(foe)) { const f = foe.B.chest.p; A.wantYaw = Math.atan2(f.x - A.pos.x, f.z - A.pos.z); this.focus(() => foe.headPos, 0.3, 4); } this.bounds(); yield; }
    this.puste = clamp(this.puste + 0.04, 0, 1); A.want.set(0, 0, 0); if (this.bounced) { // abgewehrt: die Klinge prallt zurück, er muss sie erst wieder fangen
      this.bounced = false; F.p = 'zurück'; W.clip = null; W.vp.multiplyScalar(-0.35); W.vd.multiplyScalar(-0.45); this.hut(R() < 0.5 ? 'tag' : 'mitte', 7); this.body(H.hip[0] * 0.5, H.tor[0] * 0.5, -0.08, 0.14, -0.02); A.want.copy(fwd()).multiplyScalar(-0.9); this.bounds(); yield* this.wait(rr(0.26, 0.36)); }
    F.p = 'zurück'; this.phaseK = null; if (!o.combo) { this.hut(pick(['mitte', 'mitte', 'tag']), 8); this.body(0, 0, 0, 0.14); } return true;
  },
  // ── Versetzen ──
  *parry(k, eta = 0.2) {
    const A = this.A, S = this.armed; if (!S) return false; this.gripHands(S); this.stanceOn(S); const z = parOf(k), [p, d, e] = PAR[z], T = clamp(eta, 0.13, 0.28); this.phaseK = { k, p: 'parade' }; this.parryOK = false; this.guard = 1; this.clipFrom([[T, p, d]], { e1: e, flow: false, ts: T }); this.body(z === 'l' || z === 'm' || z === 't' ? 0.18 : -0.12, z === 'l' || z === 'm' ? 0.3 : z === 'r' ? -0.26 : 0, -0.07, z === 't' ? 0.3 : 0.2, 0.04); const W = this.sw; A.want.copy(V(Math.sin(A.yaw), 0, Math.cos(A.yaw))).multiplyScalar(-0.55); this.bounds();
    for (let t = 0; t < T + 0.34 && !this.parryOK; t += this.dt) { if (!W.clip) { W.vp.set(0, 0, 0); W.vd.set(0, 0, 0); W.clip = { P: [{ t: 0, p: W.p.clone(), d: W.d.clone(), vp: V(), vd: V() }, { t: 0.4, p: W.p.clone(), d: W.d.clone(), vp: V(), vd: V() }], t: 0, end: 0.4, e0: W.e.clone(), ts: 0.1 }; } yield; }
    this.guard = 0; W.clip = null; this.phaseK = null; const ok = this.parryOK; A.want.set(0, 0, 0); if (!ok) { this.hut('mitte', 9); this.body(0, 0, 0, 0.14); } return ok ? z : false;
  },
  clash(mine, enemy, rel) {
    const P = this.phaseK?.p, o = enemy.held?.brain; this.blink(1); if (P === 'schlag') { if (o && o.phaseK?.p !== 'schlag' || R() < 0.55) this.bounced = true; } else { this.parryOK = true; const A = this.A; A.vel.addScaledVector(V(Math.sin(A.yaw), 0, Math.cos(A.yaw)), -clamp(rel * 0.045, 0.2, 0.6)); A.sinkV -= 0.35; if (this.sw) { this.sw.vp.addScaledVector(V(0, 0, -1), rel * 0.05); } }
  },
  landed(n, part, E, res) { this.hitThis++; if (res === 'ab') { this.feel(this.role === 'feind' ? 'freude' : 'schreck', 0.6); if (R() < 0.7) this.say(this.role === 'feind' ? pick(['Und ab.', 'Das brauchst du nicht mehr.', 'Ha!']) : pick(['Oh Gott.', 'Das… das wollte ich nicht.', 'Bleib weg!']), 1.8, 3); } },

  // ── Schwert greifen ──
  // Danebenstellen, sodass der Daumen zur Klinge zeigt, Hand öffnen, an den Griff führen, zufassen, erst dann anheben
  gripSpot(b, S) {
    const g = b.toWorld(V(0, MAIN, 0), V()), d = V(0, 1, 0).applyQuaternion(b.q); d.y = 0; if (d.length() < 0.3) { d.set(Math.cos(this.A.yaw), 0, -Math.sin(this.A.yaw)); } d.normalize(); const s = sg(S), y0 = Math.atan2(-d.z, d.x) + (S === 'L' ? Math.PI : 0), dist = g.y > 0.6 ? 0.5 : 0.4; let best = null;
    for (const a of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, 3.1]) { const y = y0 + a, f = V(Math.sin(y), 0, Math.cos(y)), l = V(Math.cos(y), 0, -Math.sin(y)), p = V(g.x, 0, g.z).addScaledVector(f, -dist).addScaledVector(l, -s * 0.17); if (Math.abs(p.x) > 7.4 || p.z < -7.4 || p.z > 22.4 || this.W.blocked(p.x, p.z, 0.2)) continue; const c = Math.abs(a) * 1.2 + p.distanceTo(this.A.pos) * 0.12; if (!best || c < best.c) best = { p, y: wrapYaw(y), c }; } return best;
  },
  *fetchSword() {
    const n = this.npc, A = this.A, S = n.dmg.can('R') ? 'R' : n.dmg.can('L') ? 'L' : null; if (!S) return null; if (this.armed) return this.armed;
    for (let tr = 0; tr < 4; tr++) {
      const c = this.W.swords.filter(b => !b.held && b.enabled && b.p.y < 1.6 && Math.abs(b.p.x) < 7.6 && b.p.z < 22.5 && b.p.z > -7.6).map(b => [b, this.gripSpot(b, S)]).filter(x => x[1]).sort((a, b) => a[1].p.distanceTo(A.pos) - b[1].p.distanceTo(A.pos))[0]; if (!c) return null; const [b, sp] = c; this.log = 'holt ein Schwert'; this.stanceOff(); this.focus(() => b.p, 2, 3); const f = V(Math.sin(sp.y), 0, Math.cos(sp.y)), vor = sp.p.clone().addScaledVector(f, -0.95), eilig = !!this.foe;
      // im Lauf nur bis davor, die letzten Schritte gehen, sonst rennt er in den Ständer
      if (sp.p.distanceTo(A.pos) > 1.7 && !this.W.blocked(vor.x, vor.z, 0.25)) { if (!(yield* this.walk(vor, { run: eilig, tol: 0.4 }))) continue; if (eilig) { const v0 = A.vel.clone().setY(0); for (let t = 0; t < 0.4 && v0.length() > 1.8; t += this.dt) { A.want.copy(v0).multiplyScalar(lerp(0.8, 0.25, t / 0.4)); yield; } } }
      if (b.held) continue; if ((b.p.y > 0.4 || sp.p.distanceTo(A.pos) > 0.08) && !(yield* this.walk(sp.p, { tol: 0.07 }))) continue; yield* this.turn(sp.y); if (b.held) continue; b.v.set(0, 0, 0); this.taking = true; let ok = false; try { ok = yield* this.takeSword(S, b); } finally { this.taking = false; } if (ok) return S; } return null;
  },
  *takeSword(S, b) {
    const n = this.npc, A = this.A, h = n.B['hand' + S], s = sg(S), W = this.sw = this.newSword(S), loc = v => v.clone().sub(V(A.pos.x, A.groundY, A.pos.z)).applyAxisAngle(UP, -A.yaw), dir = v => v.clone().applyAxisAngle(UP, -A.yaw); W.two = 0; b.ignoreNpc = true; let ex = 0, off = 0.13, cl = 0.05, ok = false, near = 0; const pose = () => { const g = b.toWorld(V(0, MAIN, 0), V()); return { p: loc(g), d: dir(V(0, 1, 0).applyQuaternion(b.q)), e: dir(V(1, 0, 0).applyQuaternion(b.q)), at: 0, roll: low > 0.5 ? 0.4 : 1.6, off }; };
    const g0 = b.toWorld(V(0, MAIN, 0), V()), low = clamp((0.95 - (g0.y - A.groundY)) / 0.9, 0, 1); const T = { grip: pose, get curl() { return cl; }, frame: 'yaw', pole: V(s * 0.7, -0.4, -0.6) }; this.hand(S, T, 2.6);
    for (let t = 0; t < 2.4; t += this.dt) { // Knie und Rücken teilen sich die Arbeit
      const u = ss(t / (0.35 + low * 0.45)); if (u > 0.98) ex = clamp(ex + (A.hands[S].miss > 0.004 ? this.dt * (0.5 + A.hands[S].miss * 5) : 0), 0, 0.75); A.crouch0 = low * 0.9 * u + ex * 0.8; A.hipBack = low * 0.12 * u; A.torsoT.set((low * 0.9 + 0.1) * u + ex * 0.45, s * 0.12 * u * low, -s * 0.16 * u * low); this.focus(() => b.p, 0.3, 3); if (!b.asleep) { b.v.multiplyScalar(0.85); b.w.multiplyScalar(0.85); }
      const fist = h.toWorld(V(-s * 0.024, -0.045, 0), V()), tg = b.toWorld(V(0, MAIN, 0), V()), D = fist.distanceTo(tg); if (t > 0.35 + low * 0.35) off = Math.max(0, off - this.dt * 0.42); if (off <= 0) { cl = Math.min(1.08, cl + this.dt * 6); near = D < 0.035 + low * 0.02 ? near + this.dt : 0; if (cl > 0.9 && (near > 0.05 || (t > 1.9 && D < 0.08))) { ok = true; break; } } yield; }
    if (!ok || b.held) { b.ignoreNpc = !!b.rack; this.hand(S, null); A.crouch0 = 0; A.hipBack = 0; A.torsoT.set(0, 0, 0); this.sw = null; return false; }
    const q = pose(), cr0 = A.crouch, tx = A.torsoT.x; this.sw = W; W.vp.set(0, 0, 0); W.vd.set(0, 0, 0); W.roll = q.roll; W.p.copy(q.p); W.p.y += A.crouch * 0.26; W.d.copy(q.d); W.e.copy(q.e); n.grabItem(S, b); b.asleep = false; this.snd.noise(3400, 2.5, 0.1, 0.25); this.gripHands(S); W.hut = 'trage'; // jetzt gehört die Klinge ihm: aus genau dieser Lage anheben
    const up = [[0.32, [W.p.x * (S === 'R' ? 1 : -1), Math.max(W.p.y + 0.16, 0.72), Math.max(0.36, W.p.z)], [W.d.x * (S === 'R' ? 1 : -1), W.d.y + 0.35, W.d.z + 0.25]], [0.85, [-0.2, 1.0, 0.38], [0.12, 0.45, 0.88]]]; this.clipFrom(up, { e1: [0, -0.86, 0.5], ts: 0.8 }); for (let t = 0; t < 0.85; t += this.dt) { const u = 1 - ss(t / 0.7); A.crouch0 = cr0 * u; A.hipBack = low * 0.12 * u; A.torsoT.set(tx * u, 0, 0); yield; } A.crouch0 = 0; A.hipBack = 0; A.torsoT.set(0, 0, 0); W.two = this.foe ? 1 : 0; this.hut(this.foe ? 'mitte' : 'trage', 6); this.gripHands(S); return true;
  },

  // ── Duell ──
  *duel() {
    const A = this.A, n = this.npc, foe = this.foe, me = this.role; if (!foe) return; if (this.faust) { yield* this.boxen(); return; } let S = this.armed; if (!S && (n.dmg.can('R') || n.dmg.can('L'))) { this.say(me === 'feind' ? pick(['Zieh deine Waffe.', 'Bringen wir’s hinter uns.']) : pick(['Ein Schwert! Schnell!', 'Wo ist der Ständer?!']), 1.8, 2); S = yield* this.fetchSword(); } if (!S) { if (!foe.brain.armed && this.bare) { this.faust = foe.brain.faust = true; yield* this.boxen(); return; } yield* this.unarmed(); return; }
    if (!this.sw) { this.sw = this.newSword(S); this.sw.p.set(sg(S) * 0.25, 0.9, 0.25); this.sw.d.set(0, -0.3, 0.95).normalize(); } this.sw.two = 1; this.gripHands(S); this.hut('mitte', 6); let seen = null, plan = 'abtasten', pT = rr(0.7, 1.8), side = pick([-1, 1]), sT = 1, hT = 1.5, dist = 1.95, waited = 0; this.taunt = this.taunt || n.phys.time;
    while (this.alive(foe) && this.foe === foe) {
      S = this.armed; if (!S) return; this.gripHands(S); const o = foe.B.chest.p, d = V(o.x - A.pos.x, 0, o.z - A.pos.z), l = d.length() || 1, fo = foe.brain; d.multiplyScalar(1 / l); const lat = V(d.z, 0, -d.x), down = foe.state !== 'up' || foe.out, facing = Math.abs(angDiff(Math.atan2(d.x, d.z), A.yaw)) < 0.45; A.wantYaw = Math.atan2(d.x, d.z); this.focus(() => foe.headPos, 0.4, 4); this.log = me === 'feind' ? 'greift an' : 'kämpft';
      if (this.gnade && (!foe.dmg.canStand || foe.out || fo.gibtAuf)) { yield* this.spare(foe); return; }
      if (l > 1.25 && !down && this.ernst() > (me === 'feind' ? 2.0 : 1.5) && R() < this.dt * 1.4) { yield* this.kapituliere(foe); return; }
      if (l > 3.3) { this.stanceOff(); A.torsoT.set(0.04, 0, 0); A.crouch0 = 0; A.turnRate = 5; A.want.copy(d).multiplyScalar(l > 5 ? this.speed(true) * 0.8 : 1.5); this.bounds(); yield; continue; } const D = this.stanceOn(S); A.turnRate = 4.5; pT -= this.dt; if ((sT -= this.dt) < 0) { sT = rr(0.8, 2); side = R() < 0.3 ? 0 : pick([-1, 1]); }
      const wait = this.gnade && !fo.armed && !down && (foe.dmg.can('R') || foe.dmg.can('L')) && (waited += this.dt) < 14; if (fo.armed) waited = 0; if (wait) { plan = 'abtasten'; pT = Math.max(pT, 0.8); if (R() < this.dt * 0.2) this.say(me === 'feind' ? pick(['Hol dir ein Schwert. Ich warte.', 'Unbewaffnet macht’s keinen Spaß.']) : 'Lass es liegen!', 1.8, 2); }
      if ((hT -= this.dt) < 0) { hT = rr(1.2, 3.2); this.hut(pick(['mitte', 'mitte', 'tag', 'tief']), rr(5, 7)); }
      // Kommt etwas? Erkennen dauert, dann versetzen oder ausweichen – und sofort nachschlagen
      const fk = fo.phaseK; if (fk && fk !== seen && (fk.p === 'wind' || fk.p === 'schlag') && l < 2.5 && facing) {
        seen = fk; if (fk.faust) { if (R() < 0.6) { this.log = 'weicht aus'; this.body(0, 0, -0.1, 0.18, -0.06); for (let t = 0; t < 0.34; t += this.dt) { A.want.copy(d).multiplyScalar(-1.7); this.bounds(); yield; } this.body(0, 0, 0, 0.14); } continue; } const T = n.phys.time, tHit = fk.t0 + fk.hit, react = rr(0.15, 0.23) + (this.puste + clamp(n.totalPain, 0, 1)) * 0.05, c = clamp(0.42 + this.koennen * 0.45 - this.puste * 0.2 - clamp(n.totalPain, 0, 1.5) * 0.14, 0.12, 0.9); if (R() < c) { this.log = 'sieht den Hieb kommen'; for (let t = 0; t < react; t += this.dt) { A.want.copy(d).multiplyScalar(-0.35); yield; }
          if (this.foe !== foe) return; const eta = tHit - n.phys.time - 0.03; if (R() < 0.24 || eta < 0.08) { this.log = 'weicht aus'; this.body(-0.1, 0, -0.14, 0.24, -0.08); for (let t = 0; t < 0.34; t += this.dt) { A.want.copy(d).multiplyScalar(-1.7).addScaledVector(lat, side * 0.6); this.bounds(); yield; } this.body(0, 0, 0, 0.14); if (R() < 0.45 + this.koennen * 0.3 && l < 2.4) { yield* this.swing(pick(['stich', 'oberR', 'mitteR']), { kurz: true }); pT = rr(0.5, 1.3); } }
          else { while (fk.t0 + fk.hit - n.phys.time > 0.24 && fo.phaseK === fk) { A.want.set(0, 0, 0); yield; } this.log = 'pariert'; const z = yield* this.parry(fk.k, fk.t0 + fk.hit - n.phys.time - 0.03); if (z && R() < 0.35 + this.koennen * 0.45) { this.log = 'schlägt nach'; yield* this.swing(pick(NACH[z]), { kurz: true }); pT = rr(0.5, 1.4); } else pT = Math.max(pT, 0.35); } continue; } }
      if (l < 1.32 && facing && !down && !wait && R() < this.dt * 1.1) { this.log = 'tritt zu'; if (this.sw) { this.sw.clip = null; this.hut('tag', 8); } const r = yield* this.trittMit('stoss'); if (r === 'treffer' && this.armed && R() < 0.5) yield* this.swing(pick(['oberR', 'stich']), { kurz: true }); pT = rr(0.4, 1.2); continue; }
      if (plan === 'abtasten') { dist = wait ? 2.9 : 1.98 + 0.12 * Math.sin(n.phys.time * 0.9 + sg(S)); if (pT < 0 && !down) plan = 'vor'; } else if (plan === 'vor') { dist = 1.62; if (l < 1.8 && facing) {
        const hoch = foe.B.chest.p.y - A.groundY, list = [['oberR', 1], ['oberL', 0.85], ['mitteR', 0.75], ['stich', 0.85], ['unterR', 0.45], ['bein', 0.5], ['scheitel', 0.4]]; let q = list.reduce((a, x) => a + x[1], 0) * R(), k = 'oberR'; for (const [a, x] of list) if ((q -= x) <= 0) { k = a; break; } const serie = this.puste < 0.7 ? (R() < 0.2 + this.koennen * 0.45 ? (R() < 0.35 ? 3 : 2) : 1) : 1; const FOLGE = { oberR: ['oberL', 'unterR', 'stich'], oberL: ['oberR', 'mitteR'], mitteR: ['oberL', 'scheitel'], unterR: ['oberL', 'scheitel'], bein: ['oberL', 'stich'], scheitel: ['stich', 'oberL'], stich: ['oberR', 'oberL'] };
        if (R() < 0.16) { this.phaseK = null; this.hut('tag', 12); A.want.copy(d).multiplyScalar(0.9); yield* this.wait(0.16); } // Finte: kurz drohen, dann erst schlagen
        for (let i = 0; i < serie; i++) { const ok = yield* this.swing(k, { y: HIEB[k].y * clamp(hoch / 1.3, 0.8, 1.05) + rr(-0.06, 0.14), kurz: i > 0, combo: i < serie - 1 }); if (!ok || !this.alive(foe) || foe.state !== 'up' || !this.armed) break; const g = Math.hypot(foe.B.chest.p.x - A.pos.x, foe.B.chest.p.z - A.pos.z); if (g > 2.1) break; k = pick(FOLGE[k]); }
        if (this.sw) { this.sw.clip = null; this.hut('mitte', 8); } this.body(0, 0, 0, 0.14); plan = 'abtasten'; pT = rr(0.6, 2.0) * lerp(1.2, 0.75, this.mut) + this.puste * 0.8; for (let t = 0; t < 0.3; t += this.dt) { if (fo.phaseK && fo.phaseK.p === 'wind') break; A.want.copy(d).multiplyScalar(-1.1); this.bounds(); yield; } continue; } if (pT < -2.5) { plan = 'abtasten'; pT = rr(0.5, 1); } }
      if (down) dist = 2.3; const v = clamp((l - dist) * 2.6, -1.25, 1.35); A.want.copy(d).multiplyScalar(Math.abs(l - dist) < 0.07 ? 0 : v).addScaledVector(lat, side * (plan === 'abtasten' ? 0.42 : 0.15)); this.bounds(); this.body(0, 0, 0, 0.14);
      if (n.phys.time - this.taunt > 8 && l > 1.7) { this.taunt = n.phys.time + rr(0, 5); this.say(me === 'feind' ? pick(['Komm schon.', 'Ist das alles?', 'Du zitterst ja.', 'Halt still, dann geht’s schnell.']) : pick(['Lass mich in Ruhe!', 'Ich will das nicht!', 'Hau ab!', 'Bleib da stehen!']), 1.7, 1); }
      if (me !== 'feind' && (n.blood < 0.62 || n.totalPain > 1.6) && R() < this.dt * 0.3) { this.say(pick(['Ich muss hier weg!', 'Zu viel… Blut…']), 1.6, 3); this.stanceOff(); yield* this.flee(foe.B.chest.p); }
      yield;
    }
    A.want.set(0, 0, 0); this.stanceOff(); if (!this.alive(foe)) yield* this.victory(foe);
  },
  *lower() { if (!this.armed) return; this.gripHands(this.armed); this.sw.clip = null; this.sw.two = 0; this.gripHands(this.armed); this.hut('trage', 5); yield* this.wait(0.6); },
  *spare(foe) { const A = this.A; this.log = 'lässt von ihm ab'; this.stanceOff(); A.want.set(0, 0, 0); A.torsoT.set(0, 0, 0); A.crouch0 = 0; this.focus(() => foe.headPos, 3, 4); if (R() < 0.7) this.say(this.role === 'feind' ? pick(['Bleib liegen.', 'Es ist vorbei.', 'Reicht dir das?']) : pick(['Hör auf! Es reicht!', 'Bleib unten, bitte.']), 2.2, 3); yield* this.lower(); for (let t = 0; t < 2.5; t += this.dt) { const d = A.pos.clone().sub(foe.B.chest.p).setY(0); if (d.length() < 1.7) { A.want.copy(d.normalize()).multiplyScalar(0.5); this.bounds(); } else A.want.set(0, 0, 0); if (foe.dmg.canStand && foe.state === 'up' && !foe.out && !foe.brain.gibtAuf) return; yield; } if (foe.brain.gibtAuf) this.foe = null; },
  // Wie schlimm steht es? Organe, Brüche, Schmerz und Blutverlust zusammen
  ernst() { const n = this.npc, D = n.dmg, O = D.O; let s = (1 - n.blood) * 2.2 + clamp(n.totalPain, 0, 2) * 0.35 + D.lost.size * 0.5; for (const k in O) if (/lunge|herz|leber|magen|niere|milz|gehirn/.test(k)) s += (1 - O[k]) * 0.75; for (const m of ['chest', 'spine', 'head', 'uarmL', 'uarmR', 'farmL', 'farmR', 'thighL', 'thighR', 'shinL', 'shinR']) if (D.broken(m)) s += 0.4; return s; },
  // Aufgeben: Schwert senken und fallen lassen, Hände zeigen, zurückweichen
  *kapituliere(foe) {
    const A = this.A, S = this.armed; this.gibtAuf = true; this.log = 'gibt auf'; this.phaseK = null; this.stanceOff(); this.say(this.role === 'feind' ? pick(['Genug! Du hast gewonnen.', 'Schluss… ich kann nicht mehr.']) : pick(['Ich geb auf! Bitte!', 'Aufhören! Ich kann nicht mehr!']), 2.4, 4); if (S) { yield* this.lower(); if (this.armed) this.npc.release(this.armed); this.sw = null; } this.wantSword = false;
    for (const s of ['L', 'R']) if (this.npc.dmg.can(s)) this.hand(s, { frame: 'chest', p: V(sg(s) * 0.27, 0.16, 0.27), n: V(0, 0, 1), curl: 0.12, pole: V(sg(s), -0.8, -0.1) }, 2.4); this.body(0, 0, 0, 0.12); A.torsoT.set(0.16, 0, 0); this.focus(() => foe.headPos, 3, 4);
    for (let t = 0; t < 4; t += this.dt) { const d = A.pos.clone().sub(foe.B.chest.p).setY(0), l = d.length(); A.want.copy(d.normalize()).multiplyScalar(l < 2.6 ? 0.55 : 0); A.wantYaw = Math.atan2(-d.x, -d.z); this.bounds(); yield; } A.want.set(0, 0, 0); A.torsoT.set(0, 0, 0); A.crouch0 = 0; this.hand('L', null); this.hand('R', null); this.foe = null; },
  *victory(foe) { const A = this.A; this.stanceOff(); A.torsoT.set(0, 0, 0); A.crouch0 = 0; this.log = this.role === 'feind' ? 'hat gewonnen' : 'hat überlebt'; this.focus(() => foe.B.chest.p, 3, 4); yield* this.lower(); this.say(this.role === 'feind' ? pick(['Vorbei.', 'Ruh dich aus.', 'Das war’s.']) : pick(['Ist er… tot?', 'Ich hatte keine Wahl.', 'Oh Gott. Oh Gott.']), 2.6, 3); if (this.role !== 'feind') { this.feel('trauer', 0.5); this.feel('angst', 0.3); } yield* this.wait(2.4); this.foe = null; const S = this.armed; if (S) { this.npc.release(S); this.sw = null; this.hand(S, null); yield* this.wait(0.5); } },
};
