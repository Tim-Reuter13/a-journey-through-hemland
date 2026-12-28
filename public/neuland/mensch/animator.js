// Erzeugt pro Physikschritt die Wunschhaltung: prozeduraler Gang mit fest stehenden Füßen,
// Zwei-Knochen-IK, Schichten für Atmung/Gewicht/Blick/Gesten. Das Ragdoll folgt ihr mit Muskelkraft.
import { gang, kurve, takt } from './gang.js';
import { Vector3, Quaternion, Euler, MathUtils } from 'three';
import { BONES, J, LEN, NAMES } from './human.js';
import { rotVec, limitRel } from './physics.js';
import { bodyShape, statShape, propShape, pushOut } from './solid.js';
import { SECOND } from './sword.js';
import { Bewegung } from './bewegung.js';

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), clamp = MathUtils.clamp, lerp = MathUtils.lerp;
const ss = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const Y = V(0, 1, 0), E = new Euler(), TAU = Math.PI * 2;
export const qe = (x, y, z, o = 'YXZ') => new Quaternion().setFromEuler(E.set(x, y, z, o));
export const qy = a => new Quaternion().setFromAxisAngle(Y, a);
export const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
// weiches 1D-Rauschen für lebendige Kleinbewegungen
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
export const noise = (t, seed = 0) => { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return lerp(hash(i + seed * 57.3), hash(i + 1 + seed * 57.3), u) * 2 - 1; };
const ZEIGE = [0.04, 1.15, 1.2, 1.25, 0.75]; // ausgestreckter Zeigefinger
const PAR = { spine: 'pelvis', chest: 'spine', head: 'chest' };
for (const S of ['L', 'R']) Object.assign(PAR, { ['uarm' + S]: 'chest', ['farm' + S]: 'uarm' + S, ['hand' + S]: 'farm' + S, ['thigh' + S]: 'pelvis', ['shin' + S]: 'thigh' + S, ['foot' + S]: 'shin' + S });
const JN = { spine: 'waist', chest: 'chest', head: 'neck' };
for (const S of ['L', 'R']) Object.assign(JN, { ['uarm' + S]: 'sh' + S, ['farm' + S]: 'el' + S, ['hand' + S]: 'wr' + S, ['thigh' + S]: 'hip' + S, ['shin' + S]: 'kn' + S, ['foot' + S]: 'an' + S });
export { PAR };
const swing = (x, v, to, w, z, dt) => { for (const k of ['x', 'y', 'z']) { v[k] += ((to[k] - x[k]) * w * w - 2 * z * w * v[k]) * dt; x[k] += v[k] * dt; } }; // Feder mit leichtem Überschwingen
const OFF = {}; // Gelenk relativ zum Eltern- und Kindschwerpunkt
for (const n in PAR) OFF[n] = { a: J[JN[n]].clone().sub(BONES[PAR[n]].c), b: BONES[n].c.clone().sub(J[JN[n]]) };

export const KEYDEF = { p: [0, 0.95, 0], pr: [0, 0, 0], c: [0, 0, 0], h: [0, 0], fl: [0.1, 0, 0, 0], fr: [-0.1, 0, 0, 0], hl: [0.27, 0.8, 0.02], hr: [-0.27, 0.8, 0.02], hw: [0, 0], kl: [0.15, 0, 1], kr: [-0.15, 0, 1], el: [0.5, -0.3, -1], er: [-0.5, -0.3, -1], cu: [0.35, 0.35], gc: [0, 0] };

export class Animator {
  constructor(world, rag, human) {
    Object.assign(this, { world, rag, human });
    this.B = rag.b; this.time = 0;
    this.mode = 'stand'; this.ctrl = 1;              // ctrl: wie sehr er sein Gleichgewicht im Griff hat
    this.pos = V(); this.vel = V(); this.yaw = 0; this.want = V(); this.wantYaw = 0; this.groundY = 0;
    this.phase = 0; this.moving = false; this.accel = 5; this.turnRate = 5; this.moveBlend = 0;
    this.feet = [1, -1].map(s => ({ s, S: s > 0 ? 'L' : 'R', pos: V(s * 0.1, 0, 0), yaw: 0, planted: true, from: V(), fromYaw: 0, to: V(), sw: 0, dur: 0.4, timed: false, pitch: 0, lift: 0, raise: 0 }));
    this.pelvisOff = V(); this.weight = 0; this.weightT = 0; this.weightTimer = 3;
    // Haltung (vom Gehirn gesetzt)
    this.slump = 0; this.tense = 0; this.crouch = 0; this.tremble = 0; this.limp = { L: 0, R: 0 }; this.breathRate = 1.3; this.breathDepth = 1; this.breath = 0; this.sway = 1; this.swagger = 0;
    this.torso = V(); this.torsoT = V(); this.headAdd = V(); this.headAddT = V(); this.lean = V();
    this.look = { target: null, yaw: 0, pitch: 0, vy: 0, vp: 0, eyeY: 0, eyeP: 0, sacT: 0, sacY: 0, sacP: 0, w: 1 };
    this.hands = { L: this.mkHand(1), R: this.mkHand(-1) };
    this.legFK = { L: [0.4, 0.7, 0.1], R: [0.4, 0.7, 0.1] }; this.spineFK = V(0.2, 0, 0); this.armFK = null;
    this.keys = null; this.fade = 0; this.snap = {}; this.gest = null;
    this.t = {}; this.rel = {}; this.str = {}; this.tone = 1;
    for (const n of NAMES) { this.t[n] = { p: BONES[n].c.clone(), q: new Quaternion() }; this.str[n] = 1; this.snap[n] = new Quaternion(); if (PAR[n]) this.rel[n] = new Quaternion(); }
    this.onStep = null; this.pGround = 0.965; this.shrug = 0; this.idleT = 0; this.standT = 0; this.stagger = 0;
    this.sink = 0; this.sinkV = 0; this.com = V(); this.yawV = 0; this.torsoV = V(); this.headV = V(); this.eff = { L: 0, R: 0 }; this.tired = { L: 0, R: 0 }; // Gewicht: Einfedern, Schwerpunkt, Schwung, Muskelanspannung der Arme
  }
  mkHand(s) { return { s, S: s > 0 ? 'L' : 'R', tgt: null, w: 0, wT: 0, rate: 3.2, loc: V(s * 0.25, -0.5, 0.1), pole: V(s * 0.5, -0.4, -1), n: null, curl: 0.35, curlT: 0.35, twist: 0, speed: 9 }; }

  // ── Handziele: {frame:'world'|Knochen|'yaw', p, n (Handflächenrichtung), pole, curl}
  setHand(S, tgt, rate = 3.2) { const h = this.hands[S]; if (this.noHand?.[S]) tgt = null; if (tgt) { if (h.w < 0.02) h.fresh = true; h.tgt = tgt; h.wT = 1; h.rate = tgt.speed >= 20 ? rate : Math.min(rate, 4.2); } else { h.wT = 0; h.rate = Math.min(h.rate, 2.8); } } // beim Loslassen bleibt das alte Ziel, bis das Gewicht ausgeblendet ist
  freeHands() { this.setHand('L', null); this.setHand('R', null); }

  setMode(m, fade = 0.3) {
    if (this.mode === m && m !== 'keys') return;
    for (const n of NAMES) this.snap[n].copy(this.t[n].q); this.snapP = this.t.pelvis.p.clone(); this.snapR = this.snapR || {}; for (const n of NAMES) if (PAR[n]) (this.snapR[n] = this.snapR[n] || new Quaternion()).copy(this.snap[PAR[n]]).conjugate().multiply(this.snap[n]);
    this.mode = m; this.fade = fade; this.fadeT = 0; if (m !== 'keys') this.keys = null;
  }
  static fill(list) {
    const keys = list.map(k => { const r = { t: k.t, ev: k.ev }; for (const f in KEYDEF) r[f] = k[f] || null; return r; });
    for (let i = 0; i < keys.length; i++) for (const f in KEYDEF) if (!keys[i][f]) keys[i][f] = i ? keys[i - 1][f] : KEYDEF[f];
    return keys;
  }
  static reverse(list) { const k = Animator.fill(list), e = k[k.length - 1].t; return k.map(x => ({ ...x, t: e - x.t, ev: null })).reverse(); }
  playKeys(frame, list, o = {}) {
    const keys = Animator.fill(list);
    this.setMode('keys', o.fade ?? 0.3);
    return this.keys = { frame: { pos: frame.pos.clone(), yaw: frame.yaw }, keys, time: 0, speed: o.speed || 1, done: false, end: keys[keys.length - 1].t, ev: 0, onEvent: o.onEvent, cur: null, dyn: o.dyn, palm: o.palm };
  }
  evalKeys(K) {
    const k = K.keys, t = K.time; let i = 0; while (i < k.length - 2 && t > k[i + 1].t) i++;
    const a = k[i], b = k[Math.min(i + 1, k.length - 1)], h = Math.max(1e-4, b.t - a.t), u = clamp((t - a.t) / h, 0, 1), pa = k[Math.max(0, i - 1)], nb = k[Math.min(k.length - 1, i + 2)], out = {};
    const u2 = u * u, u3 = u2 * u;
    for (const f in KEYDEF) out[f] = a[f].map((x, j) => {
      const y = b[f][j], d = (y - x) / h, d0 = a === pa ? 0 : (x - pa[f][j]) / (a.t - pa.t || 1), d1 = nb === b ? 0 : (nb[f][j] - y) / (nb.t - b.t || 1);
      const m0 = d * d0 > 0 ? 2 * d * d0 / (d + d0) : 0, m1 = d * d1 > 0 ? 2 * d * d1 / (d + d1) : 0; // monoton: kein Überschwingen
      return (2 * u3 - 3 * u2 + 1) * x + (u3 - 2 * u2 + u) * h * m0 + (-2 * u3 + 3 * u2) * y + (u3 - u2) * h * m1;
    });
    return out;
  }

  startSwing(f, dur) { f.side = 0; f.planted = false; f.sw = 0; f.dur = dur; f.from.copy(f.pos); f.fromYaw = f.yaw; f.fromPitch = f.pitch; }
  drop(v) { this.sinkV -= v; } // Stoß nach unten in m/s: Knie und Hüfte federn ein
  plant(f) { f.planted = true; if (this.mode === 'stand') this.drop((0.05 + 0.1 * Math.min(1.4, this.vel.length() / 1.3) + 0.12 * (this.run || 0)) * (1 + (this.load || 0) * 0.7)); f.lift = 0; f.pos.y = this.world.heightAt(f.pos.x, f.pos.z, this.groundY + 0.5); if (this.onStep) this.onStep(f, this.vel.length()); }
  // Füße neu unter den Körper setzen
  resetFeet(pos, yaw, local) {
    this.pos.copy(pos); this.yaw = this.wantYaw = yaw; this.vel.set(0, 0, 0); this.want.set(0, 0, 0); this.sink = this.sinkV = this.yawV = 0; this.com.set(0, 0, 0); this.groundY = this.world.heightAt(pos.x, pos.z, pos.y + 0.4); this.pos.y = this.groundY; this.phase = 0; this.moving = false;
    this.feet.forEach((f, i) => { const l = local ? V(local[i][0], 0, local[i][2]) : V(f.s * 0.1, 0, 0); f.pos.copy(l.applyAxisAngle(Y, yaw)).add(pos); f.pos.y = this.world.heightAt(f.pos.x, f.pos.z, pos.y + 0.4); f.yaw = yaw; f.planted = true; f.pitch = 0; f.lift = 0; f.raise = 0; f.rs = 0; f.air = false; f.kick = 0; });
  }

  update(dt) {
    this.time += dt; const T = this.time, t = this.t, B = this.B;
    for (const n of NAMES) { const b = B[n]; b.tp0.copy(b.tp1); b.tq0.copy(b.tq1); }
    this.breath += dt * this.breathRate * (1 + 0.15 * noise(T * 0.4, 3)); this.sigh = Math.max(0, (this.sigh || 0) - dt * 0.35);
    // Einatmen zügig, Ausatmen länger, kurze Pause
    { const u = (this.breath / TAU) % 1; this.brv = u < 0.38 ? -Math.cos(u / 0.38 * Math.PI) : u < 0.84 ? Math.cos((u - 0.38) / 0.46 * Math.PI) : -1; this.brIn = u < 0.38; }
    const br = this.brv, bd = this.breathDepth + this.sigh * 2.2;
    const k6 = 1 - Math.exp(-6 * dt), k9 = 1 - Math.exp(-9 * dt);
    swing(this.torso, this.torsoV, this.gT ? (this.gTz ||= V()).addVectors(this.torsoT, this.gT) : this.torsoT, this.duel ? this.duel.w || 15 : 9, 1, dt); swing(this.headAdd, this.headV, this.gH ? (this.gHz ||= V()).addVectors(this.headAddT, this.gH) : this.headAddT, this.gH ? 15 : 11, 1, dt);
    const trem = this.tremble * 0.02;
    const O = { P: V(), Qp: new Quaternion(), sp: V(), ch: V(), hd: V(), feet: {}, arm: {} };

    if (this.mode === 'stand') this.stand(dt, O, br);
    else if (this.mode === 'keys') this.keyed(dt, O);
    else { O.P.copy(B.pelvis.p); O.Qp.copy(B.pelvis.q); O.sp.copy(this.spineFK).multiplyScalar(0.5); O.ch.copy(O.sp); }

    // gemeinsame Oberkörper-Schichten
    const w = this.mode === 'limp' ? 0.6 * this.tone : 1;
    O.sp.x += (this.torso.x * 0.45 + this.slump * 0.1 + this.tense * 0.04) * w - br * 0.006 * bd; O.ch.x += (this.torso.x * 0.55 + this.slump * 0.2 + this.tense * 0.06) * w - br * 0.014 * bd;
    O.sp.y += this.torso.y * 0.45 * w; O.ch.y += this.torso.y * 0.55 * w; O.sp.z += this.torso.z * 0.5 * w; O.ch.z += this.torso.z * 0.5 * w;
    O.ch.x += noise(T * 11, 1) * trem; O.ch.z += noise(T * 13, 2) * trem; O.hd.x += this.slump * 0.12 + this.headAdd.x + noise(T * 14, 5) * trem; O.hd.y += this.headAdd.y; O.hd.z += this.headAdd.z + noise(T * 0.35, 8) * 0.035;

    t.pelvis.p.copy(O.P); t.pelvis.q.copy(O.Qp);
    const chain = (n, q) => { const pr = t[PAR[n]], c = t[n]; c.q.copy(pr.q).multiply(q); c.p.copy(OFF[n].a).applyQuaternion(pr.q).add(pr.p).add(V().copy(OFF[n].b).applyQuaternion(c.q)); };
    const real = this.mode === 'limp', J = this.rag.joints, qL = new Quaternion();
    // Relative Zieldrehung; auch die Wunschpose hält sich an die Gelenkgrenzen
    const relOf = n => { const pr = t[PAR[n]], r = this.rel[n].copy(pr.q).conjugate().multiply(t[n].q); if (limitRel(J[n], r, qL)) { r.copy(qL); t[n].q.copy(pr.q).multiply(r); } t[n].p.copy(OFF[n].a).applyQuaternion(pr.q).add(pr.p).add(V().copy(OFF[n].b).applyQuaternion(t[n].q)); };
    chain('spine', qe(O.sp.x, O.sp.y, O.sp.z)); relOf('spine'); chain('chest', qe(O.ch.x, O.ch.y, O.ch.z)); relOf('chest');
    if (real) for (const n of ['spine', 'chest']) { t[n].q.copy(B[n].q); t[n].p.copy(B[n].p); }

    this.lookLayer(dt, O); chain('head', qe(O.hd.x, O.hd.y, O.hd.z)); relOf('head'); if (real) { t.head.q.copy(B.head.q); t.head.p.copy(B.head.p); }

    for (const f of this.feet) { // Beine
      const S = f.S, F = O.feet[S];
      if (!F) { const l = this.legFK[S]; chain('thigh' + S, qe(-l[0], 0, l[2] * f.s)); chain('shin' + S, qe(l[1], 0, 0)); chain('foot' + S, qe(0.35 - l[1] * 0.15, 0, 0)); }
      else {
        const hip = OFF['thigh' + S].a.clone().applyQuaternion(O.Qp).add(O.P), pole = F.pole || V(f.s * 0.12, 0, 1).applyQuaternion(qy(F.yaw ?? this.yaw));
        this.ik(hip, F.p, LEN.th, LEN.sh, pole, -1, t['thigh' + S].q, t['shin' + S].q);
        if (this.mode === 'keys' && this.around?.length) this.untangleLeg(S, hip, F, t['thigh' + S].q, t['shin' + S].q);
        t['thigh' + S].p.copy(OFF['thigh' + S].b).applyQuaternion(t['thigh' + S].q).add(hip);
        const kn = OFF['shin' + S].a.clone().applyQuaternion(t['thigh' + S].q).add(t['thigh' + S].p); t['shin' + S].p.copy(OFF['shin' + S].b).applyQuaternion(t['shin' + S].q).add(kn);
        const an = OFF['foot' + S].a.clone().applyQuaternion(t['shin' + S].q).add(t['shin' + S].p); t['foot' + S].q.copy(F.q); t['foot' + S].p.copy(OFF['foot' + S].b).applyQuaternion(F.q).add(an);
      }
      relOf('thigh' + S); relOf('shin' + S); relOf('foot' + S);
    }
    // Feste Dinge in Armreichweite sammeln: eigener Körper, Wände, Gegenstände
    { const c = t.chest.p, get = n => real ? B[n] : t[n]; this.body = this.body || {}; for (const n of ['chest', 'spine', 'pelvis', 'head', 'thighL', 'thighR', 'uarmL', 'uarmR', 'farmL', 'farmR', 'shinL', 'shinR']) this.body[n] = bodyShape(n, get); this.around = []; for (const s of this.world.bei(c.x, c.z)) { if (s.c.distanceTo(c) > s.R + 1.15) continue; this.around.push(statShape(s)); } for (const b of this.world.bodies) if (b.group !== 'npc' && b.enabled && !b.held && !b.noTouch && b.kind !== 'schwert' && b.p.distanceTo(c) < 1.2 + b.radius) this.around.push(propShape(b));
      for (const o of this.npc?.fx.bl.people || []) { if (o === this.npc || !o.active || o.B.chest.p.distanceTo(c) > 2) continue; const g2 = n => o.B[n]; for (const n of NAMES) { const x = o.B[n]; if (x.lost || x.p.distanceTo(c) > 1.25) continue; const q = bodyShape(n, g2); q.wer = o; this.around.push(q); } } }
    // Arme: erst der, auf den eventuell die andere Hand greift
    const first = this.hands.L.tgt && /arm|hand/.test(this.hands.L.tgt.frame || '') ? 'R' : 'L';
    this.armDone = null; for (const S of [first, first === 'L' ? 'R' : 'L']) { this.arm(S, dt, O, br, chain, relOf); this.calmArm(S, dt, relOf); this.armDone = S; }

    // Überblendung beim Moduswechsel
    if (this.fade > 0) {
      this.fadeT += dt; const u = ss(this.fadeT / this.fade);
      if (u >= 1) this.fade = 0; else if (!real && this.keys?.glied) { // am Boden: Gelenk für Gelenk überblenden, das Becken rollt um die Körperachse
        const R1 = {}; for (const n of NAMES) if (PAR[n]) R1[n] = t[PAR[n]].q.clone().conjugate().multiply(t[n].q); const q0 = this.snap.pelvis, dq = t.pelvis.q.clone().multiply(q0.clone().conjugate()); if (dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w); let an = 2 * Math.acos(clamp(dq.w, -1, 1)); const ax = V(dq.x, dq.y, dq.z); if (ax.lengthSq() < 1e-8) ax.set(0, 1, 0); ax.normalize(); const rs = this.keys.rolle || 0; if (rs && an > 1.9 && ax.dot(V(0, 1, 0).applyQuaternion(q0)) * rs < 0) { an = TAU - an; ax.negate(); }
        t.pelvis.q.setFromAxisAngle(ax, an * u).multiply(q0); t.pelvis.p.lerpVectors(this.snapP, t.pelvis.p.clone(), u); if (rs) t.pelvis.p.y += 0.05 * Math.sin(Math.PI * u);
        for (const n of NAMES) if (PAR[n]) { t[n].q.copy(t[PAR[n]].q).multiply(this.snapR[n].clone().slerp(R1[n], u)); relOf(n); }
      } else if (!real) {
        for (const n of NAMES) t[n].q.slerpQuaternions(this.snap[n], t[n].q.clone(), u);
        t.pelvis.p.lerpVectors(this.snapP, t.pelvis.p.clone(), u);
        for (const n of NAMES) if (PAR[n]) relOf(n);
      }
    }
    this.shrugS = lerp(this.shrugS || 0, this.shrug + (this.gS || 0) + this.tense * 0.018 + br * 0.004 * bd - this.slump * 0.012, k9);
    for (const S of ['L', 'R']) { const j = this.rag.joints['uarm' + S]; j.la.copy(j.la0); j.la.y += this.shrugS; }
    this.drive(dt); if (!this.npc?.fern || (this.fz = (this.fz || 0) + 1) % 5 === 0) this.fingers(dt * (this.npc?.fern ? 5 : 1)); // Finger auf elf Metern Abstand sind kleiner als ein Bildpunkt
  }

  // ── Alltag aus echten Aufnahmen; Kampf, Stöße, Verletzungen und gezielte Schritte gerechnet ──
  stand(dt, O, br) { const M = this.bew = this.bew || new Bewegung(this); if (M.darf()) M.schritt(dt, O, br); else { this.standFrei(dt, O, br); M.danach(O, dt); } }
  huefte(S, O) { return OFF['thigh' + S].a.clone().applyQuaternion(O.Qp).add(O.P); }
  qe(x, y, z) { return qe(x, y, z); }
  qy(a) { return qy(a); }
  eul(q) { return new Euler().setFromQuaternion(q, 'YXZ'); }
  // Schwerpunkt über den Füßen halten: l = wie stark, mb = Gehanteil, wg = Gewicht auf einer Seite
  schwer(dt, l, mb, wg, Ry) { const c = V(); let M = 0; for (const n of NAMES) { const b = this.B[n]; if (b.lost) continue; c.addScaledVector(b.p, b.mass); M += b.mass; } if (this.carryProp) { c.addScaledVector(this.carryProp.p, this.carryProp.mass); M += this.carryProp.mass; } c.multiplyScalar(1 / M); const st = this.feet.filter(f => f.planted && !f.raise && !(f.rs > 0.02)), g = V(); if (st.length && !this.fly && !this.man) { for (const f of st) g.addScaledVector(V(0, 0, 0.035).applyAxisAngle(Y, f.yaw).add(f.pos), 1 / st.length); g.sub(c).applyQuaternion(Ry.clone().conjugate()); this.comErr = Math.hypot(g.x, g.z); this.com.x = clamp(this.com.x + (g.x + (st.length > 1 ? wg * 0.055 : 0)) * 1.6 * dt * l, -0.07, 0.07); this.com.z = clamp(this.com.z + g.z * 1.6 * dt * l, -0.13, 0.09); } this.com.multiplyScalar(1 - Math.min(1, dt * (0.25 + mb * 6))); }

  // ── Stehen, Gehen, Rennen, Taumeln (gerechnet) ──
  standFrei(dt, O, br) {
    const T = this.time, W = this.world, want = this.want;
    const dv = V().subVectors(want, this.vel); dv.y = 0; this.shoved = Math.max(0, (this.shoved || 0) - dt); this.offBal = Math.max(this.shoved > 0 ? 1 : 0, (this.offBal || 0) - dt * 1.6); this.stagger = lerp(this.stagger, Math.max(0, dv.length() - 1.3) * Math.max(this.offBal, clamp((0.75 - (this.npc?.balance ?? 1)) * 2, 0, 1)), 0.2); // nur ein echter Stoß lässt ihn taumeln, nicht das eigene Losrennen
    const am = this.accel * (0.35 + 0.65 * this.ctrl) * (this.shoved > 0 ? 0.42 : 1) * (this.duelW > 0.5 && !this.duel?.stoss && !this.tritt && this.feet.every(f => f.planted) && want.length() > this.vel.length() ? 0.5 : 1), l = dv.length(); if (l > 1e-4) this.vel.addScaledVector(dv, Math.min(1, am * dt / l)); this.accV = (this.accV || V()).lerp(dv.multiplyScalar(l > 1e-4 ? Math.min(am, l / dt) / l : 0), 0.12);
    this.vel.y = 0; const sp = this.vel.length(), wants = want.length();
    if (sp < 0.03 && wants < 0.01) this.vel.set(0, 0, 0);
    this.pos.addScaledVector(this.vel, dt);
    const dy = angDiff(this.wantYaw, this.yaw), tr = Math.min(this.turnRate, this.duel || this.run > 0.4 ? 4.2 : 2.9) * (1 - 0.55 * (this.load || 0)) * (sp > 0.3 ? 1 : 0.55), tw = clamp(dy * 6, -tr, tr), ya = (this.shoved > 0 ? 40 : this.duel ? 18 : 10) * (1 - 0.5 * (this.load || 0)) * dt, turn = this.yawV = Math.abs(dy) < 0.002 ? 0 : this.yawV + clamp(tw - this.yawV, -ya, ya); this.yaw += Math.sign(turn) === Math.sign(dy) ? clamp(turn * dt, -Math.abs(dy), Math.abs(dy)) : turn * dt; this.yawRate = turn;
    const Ry = qy(this.yaw), fwd = V(0, 0, 1).applyQuaternion(Ry), loc = V().copy(this.vel).applyQuaternion(Ry.clone().conjugate());
    const run = ss((sp - 1.9) / 1.3), stag = clamp(this.stagger / 1.2, 0, 1), amp = clamp(sp / 1.25, 0, 1.25), fw = sp > 0.05 ? loc.z / sp : 1;
    this.run = run;
    const kurz = (1 - 0.25 * (this.load || 0)) * (1 - 0.3 * stag) * (1 - 0.18 * this.slump) * 0.95, freq = clamp(takt(sp) / kurz, 0.5, 2.2), stance = lerp(0.6, 0.3, run);
    const wasMoving = this.moving; const D = this.duel && sp < 2.1 && !this.man && !this.fly ? this.duel : null; this.duelW = lerp(this.duelW || 0, D ? 1 : 0, 1 - Math.exp(-dt * 6)); this.moving = !D && (sp > 0.12 || wants > 0.05);
    if (this.moving && !wasMoving) { // mit dem hinteren Fuß losgehen
      const d = this.feet.map(f => V().subVectors(f.pos, this.pos).dot(this.vel.lengthSq() > 0.01 ? this.vel : want)); this.phase = d[0] < d[1] ? stance - 0.02 : (stance - 0.02 + 0.5) % 1;
    }
    const lm = this.limp.L > this.limp.R ? 'L' : 'R', lv = this.limp[lm];
    let ground = 0;
    if (this.man) { // gezielte Schritte: das Gehirn setzt Füße und Körper
      this.moving = false; for (const f of this.feet) { if (!f.planted && !this.fly) { f.sw += dt / f.dur; if (f.sw >= 1) { f.pos.copy(f.to); f.yaw = f.toYaw; f.planted = true; f.lift = 0; this.drop(0.12 + Math.max(0, f.from.y - f.to.y) * 1.2); if (this.onStep) this.onStep(f, 1); } } else f.u = 0.4; }
    } else if (D) { // Kampfstand: breit, ein Fuß vorn, der hintere quer; nachgesetzt wird flach und nie über Kreuz
      const L = D.lead, home = (f, k) => V(f.s * (f.s === L ? 0.1 : 0.135), 0, f.s === L ? 0.235 : -0.235).applyAxisAngle(Y, this.yaw + this.yawRate * k * 0.5).add(this.pos).addScaledVector(this.vel, k), yw = f => this.yaw + (f.s === L ? f.s * 0.05 : f.s * 0.78), busy = this.feet.find(f => !f.planted);
      if (!busy && !this.tritt) { const E = this.feet.map(f => { const h = home(f, 0.17), dx = h.x - f.pos.x, dz = h.z - f.pos.z, l = Math.hypot(dx, dz), ahead = sp > 0.1 ? ((f.pos.x - this.pos.x) * this.vel.x + (f.pos.z - this.pos.z) * this.vel.z) / sp : 0; return l + Math.abs(angDiff(yw(f), f.yaw)) * 0.16 + (l > 0.05 && ahead > 0 && this.lastStep !== f ? 0.075 : 0); }), i = E[0] > E[1] ? 0 : 1, now = this.phys?.time ?? this.world.phys?.time ?? 0, Q = D.schritt; if (Q && now > Q.t + 0.05) D.schritt = null; if (Q && Q.t - now < 0.27 && Q.t - now > 0.1) { /* der Ausfallschritt setzt genau im Treffmoment auf */ const f = this.feet.find(q => q.s === Q.L); this.startSwing(f, Q.t - now); f.timed = true; this.lastStep = f; D.schritt = null; } else if (Q && Q.t - now < 0.4 && E[i] < 0.2) { /* gleich kommt der Schritt */ } else if (E[i] > 0.09) { const f = this.feet[i]; this.startSwing(f, clamp(0.32 - sp * 0.05, 0.23, 0.32)); f.timed = true; this.lastStep = f; } }
      for (const f of this.feet) if (!f.planted) { f.sw += dt / (f.timed ? f.dur : 0.25); const rem = (1 - Math.min(1, f.sw)) * f.dur; f.to.copy(home(f, rem + 0.19)); f.toYaw = yw(f); this.clearFoot(f, f.to); f.to.y = W.heightAt(f.to.x, f.to.z, this.groundY + 0.5); if (f.sw >= 1) { f.pos.copy(f.to); f.yaw = f.toYaw; this.plant(f); } } else f.u = 0.4;
    } else if (this.moving) {
      const pb = (this.phase + (lm === 'R' ? 0.5 : 0)) % 1; const warp = lv > 0.05 ? (pb < stance ? 1 + 0.9 * lv : 1 - 0.3 * lv) : 1;
      this.phase = (this.phase + dt * freq * warp) % 1;
      for (const f of this.feet) {
        const ph = (this.phase + (f.s < 0 ? 0.5 : 0)) % 1, swD = (1 - stance) / freq, stD = stance / freq;
        if (ph < stance) { if (!f.planted) this.plant(f); f.u = ph / stance; } else {
          if (f.planted) this.startSwing(f, swD);
          f.sw = clamp((ph - stance) / (1 - stance), 0, 1); f.timed = false;
          const rem = (1 - f.sw) * swD, off = V(f.s * lerp(0.085, 0.05, run) * (1 + stag * 0.7), 0, 0).applyAxisAngle(Y, this.yaw + this.yawRate * rem * 0.8);
          f.to.copy(this.pos).addScaledVector(this.vel, rem + stD * lerp(0.5, 0.42, run)).add(off); f.toYaw = this.yaw + this.yawRate * rem * 0.5 + f.s * 0.09; this.clearFoot(f, f.to); f.to.y = W.heightAt(f.to.x, f.to.z, this.groundY + 0.5);
        }
      }
    } else if (this.steh) { // Anprobe: steht still wie auf einer Drehscheibe, die Füße drehen mit
      this.moving = false; this.weightT = 0.35; this.weightTimer = 3; for (const f of this.feet) { f.pos.copy(V(f.s * 0.1, 0, f.s * 0.018).applyAxisAngle(Y, this.yaw).add(this.pos)); f.pos.y = W.heightAt(f.pos.x, f.pos.z, this.groundY + 0.5); f.yaw = this.yaw + f.s * 0.14; f.planted = true; f.lift = f.raise = f.sw = 0; f.u = 0.4; }
    } else { // im Stand: Füße nur nachsetzen, wenn sie falsch stehen
      const err = this.feet.map(f => { const h = V(f.s * (0.1 + this.tense * 0.03 + (this.stance || 0)), 0, f.s * this.weightT * 0.05).applyAxisAngle(Y, this.yaw).add(this.pos); f.home = h; return Math.hypot(h.x - f.pos.x, h.z - f.pos.z) + Math.abs(angDiff(this.yaw + f.s * 0.14, f.yaw)) * 0.22; });
      const busy = this.feet.some(f => !f.planted);
      if (!busy) { const i = err[0] > err[1] ? 0 : 1, f = this.feet[i]; if (err[i] > 0.115 && !f.raise) { this.startSwing(f, 0.36 - 0.1 * stag); f.timed = true; } }
      for (const f of this.feet) if (!f.planted) {
        f.sw += dt / (f.timed ? f.dur : 0.32); f.toYaw = this.yaw + f.s * 0.14; f.to.copy(f.home); this.clearFoot(f, f.to); f.to.y = W.heightAt(f.to.x, f.to.z, this.groundY + 0.5); if (f.sw >= 1) { f.pos.copy(f.to); f.yaw = f.toYaw; this.plant(f); }
      } else f.u = 0.4;
    }
    const a2 = amp * Math.max(0, fw);
    for (const f of this.feet) {
      if (this.fly) { ground += this.groundY; continue; }
      f.rs = f.air ? f.raise : lerp(f.rs || 0, f.raise || 0, 1 - Math.exp(-dt * 13));
      if (!f.planted) {
        const u = f.sw, fgang = this.moving && !this.man && fw > 0.6 && lv < 0.1, hy = f.to.y - f.from.y, e = this.man && Math.abs(hy) > 0.05 ? (hy > 0 ? ss((u - 0.22) / 0.78) : ss(u / 0.72)) : ss(u); f.pos.lerpVectors(f.from, f.to, e); const up = f.to.y - f.from.y; f.pos.y = lerp(f.from.y, f.to.y, up > 0.05 ? ss(u * (this.man ? 2.3 : 1.9)) : this.man && up < -0.05 ? ss((u - 0.45) / 0.55) : e);
        f.lift = Math.sin(Math.PI * Math.pow(u, 0.8)) * (0.045 + 0.05 * amp + 0.13 * run + Math.abs(up) * 0.25) * (1 - 0.5 * this.slump) * (D ? 0.8 : 1) + (this.moving ? Math.sin(Math.PI * Math.pow(u, 0.55)) * (0.055 * amp + 0.09 * run) * Math.max(0.3, fw) * (1 - 0.6 * this.limp[f.S]) : 0) + Math.sin(Math.PI * Math.pow(u, 0.7)) * (this.man ? f.xl || 0 : 0); f.yaw = f.fromYaw + angDiff(f.toYaw, f.fromYaw) * e;
        { const q = this.feet[f.s > 0 ? 1 : 0], dx = f.pos.x - q.pos.x, dz = f.pos.z - q.pos.z, fx = Math.sin(q.yaw), fz = Math.cos(q.yaw), al = dx * fx + dz * fz, la = dx * fz - dz * fx; if (Math.abs(al) < 0.26 && Math.abs(la) < 0.125 && Math.abs(f.pos.y + f.lift - q.pos.y - (q.rs || 0)) < 0.35) { const sd = f.side = f.side || (la * f.s > -0.06 ? f.s : -f.s), k = 1 - ss((Math.abs(al) - 0.12) / 0.14), wd = 0.125 + 0.1 * Math.min(1, Math.abs(Math.sin(f.yaw - q.yaw))), m = (wd * sd - la) * k; f.pos.x += fz * m; f.pos.z -= fx * m; } } // Schwungfuß um den Standfuß herum
        f.pitch = lerp(f.fromPitch || 0, 0, ss(u * 1.35)) + (u > 0.55 ? -0.3 * a2 * ss((u - 0.55) / 0.45) * (1 - run * 0.7) : 0) + run * 0.5 * Math.sin(Math.PI * u) * a2; if (fgang) f.pitch = lerp(f.pitch, clamp(kurve('fp', sp, lerp(lerp(0.6, 0.35, run), 1, u)), -0.42, 1.05), Math.min(1, a2 * 1.2));
      } else if (this.moving) { const u = f.u; if (fw > 0.6 && lv < 0.1 && !this.man) { const p = clamp(kurve('fp', sp, u * lerp(0.6, 0.35, run)), -0.42, 1.0); f.pitch = (Math.abs(p) < 0.06 ? 0 : p - Math.sign(p) * 0.06) * Math.min(1, a2 * 1.2); } else f.pitch = u < 0.16 ? -0.3 * a2 * (1 - run * 0.7) * (1 - u / 0.16) : u > 0.5 ? ss((u - 0.5) / 0.5) * (0.78 + 0.2 * run) * a2 * (1 - 0.6 * this.limp[f.S]) : 0; }
      else f.pitch += (0 - f.pitch) * 0.2;
      ground += f.pos.y;
    }
    if (this.fly) for (const f of this.feet) { const q = this.fly[f.S]; f.pos.set(f.s * 0.09 + q[0], 0, q[2]).applyAxisAngle(Y, this.yaw).add(this.pos); f.pos.y = this.man.y + this.fly.y; f.lift = q[1]; f.pitch = q[3]; f.yaw = this.yaw; f.planted = false; f.sw = 0; }
    if (this.man) this.groundY = this.man.y; else if ((this.npc?.starr || this.npc?.bordF) && this.npc.bodenF) { /* Stufen folgt der Fuß sofort, von einer Kante fällt man */ const gz = this.npc.bodenF(this.pos.x, this.pos.z, this.groundY), dy = gz - this.groundY; if (dy < -0.42 || this.fallV > 0 && dy < -0.02) { this.fallV = Math.min(12, (this.fallV || 0) + 9.81 * dt); this.groundY = Math.max(gz, this.groundY - this.fallV * dt); } else { this.fallV = 0; this.groundY += dy * (1 - Math.exp(-dt * 26)); } } else { const gy = W.heightAt(this.pos.x, this.pos.z, this.groundY + 0.5); this.groundY += (Math.min(gy, ground / 2 + 0.12) - this.groundY) * (1 - Math.exp(-dt * 7)); } this.pos.y = this.groundY;

    // Becken
    const mb = this.moveBlend += ((this.moving ? 1 : 0) - this.moveBlend) * (1 - Math.exp(-dt * 7)), ph = this.phase * TAU, m = mb * amp;
    this.weightTimer -= dt; if (this.weightTimer < 0 && !this.moving) { this.weightTimer = 3 + Math.random() * 7; this.weightT = [0, 1, -1, 0.7, -0.7][Math.random() * 5 | 0] * (1 - this.tense * 0.7); }
    let wt = this.weightT; if (lv > 0.1 && !this.moving) wt = (lm === 'L' ? -1 : 1) * Math.max(Math.abs(wt), lv); if (this.feet[0].raise) wt = -1.5; else if (this.feet[1].raise) wt = 1.5;
    this.weight += (wt * (1 - mb) - this.weight) * (1 - Math.exp(-dt * 2.6));
    const wg = this.weight, mid = (stance / 2) * TAU, lat = Math.cos(ph - mid), sway = this.sway * (1 - mb);
    const g = gang(Math.max(0.35, sp), this.phase), gk = mb * Math.max(0.35, fw) * (1 - 0.35 * lv); // echte Kurven
    const off = V(g.lat * gk + wg * 0.055 + noise(T * 0.55, 11) * 0.008 * sway, 0, noise(T * 0.6, 12) * 0.009 * sway - this.torso.x * 0.1 * (1 - mb) + g.vor * gk - (this.hipBackS = lerp(this.hipBackS || 0, this.hipBack || 0, 1 - Math.exp(-dt * 6))));
    { const w = (13 - 3 * (this.load || 0)) * (1 - 0.42 * clamp(-this.sink / 0.16, 0, 1)), z = 0.9; this.sinkV += (-this.sink * w * w - 2 * z * w * this.sinkV) * dt; this.sink = clamp(this.sink + this.sinkV * dt, -0.34, 0.03); if (this.sink <= -0.34 || this.sink >= 0.03) this.sinkV *= 0.2; }
    // Schwerpunkt über den Füßen halten: Arm nach vorn, Kiste vor dem Bauch oder ein Bein in der Luft verschieben die Hüfte
    this.schwer(dt, (1 - mb) * (1 - 0.75 * this.duelW), mb, wg, Ry); off.x += this.com.x; off.z += this.com.z;
    { const dw = this.duelW, L = this.duel?.lead ?? this.leadS ?? 1; this.leadS = L; this.hipT = this.hipT || V(); this.hipT.set(this.duel ? this.duel.shift : 0, dw * (-L * 0.4) + (this.duel ? this.duel.hip : 0), 0); this.hipR = this.hipR || V(); this.hipRV = this.hipRV || V(); swing(this.hipR, this.hipRV, this.hipT, (this.duel?.w || 15) + 2, 0.95, dt); off.z += this.hipR.x - 0.01 * dw; }
    const bob = g.y * gk;
    const pl = lm === 'L' ? this.phase : (this.phase + 0.5) % 1, dip = lv * m * (pl < stance ? Math.sin(Math.PI * pl / stance) : 0);
    O.P.copy(off).applyQuaternion(Ry).add(this.pos); O.P.y = this.groundY + (this.fly ? this.fly.y : 0) + 0.953 + bob - 0.02 * run - 0.024 * m * (1 - run * 0.5) - this.crouch * 0.42 - this.slump * 0.012 - Math.abs(wg) * 0.012 - dip * 0.05 - stag * 0.06 + br * 0.002 + this.sink;
    this.lean.lerp(V(clamp(this.accV.x * 0.068, -0.4, 0.4), 0, clamp(this.accV.z * 0.068, -0.4, 0.4)), 1 - Math.exp(-dt * 7));
    const ll = this.lean.clone().applyQuaternion(Ry.clone().conjugate());
    const pit = 0.02 + ll.z * 0.6 + (0.03 * sp + run * 0.1) * Math.max(0, fw) + this.crouch * 0.25, roll = g.rol * gk * (0.8 + this.swagger) + wg * 0.07 + dip * 0.12 * (lm === 'L' ? -1 : 1);
    O.Qp.copy(Ry).multiply(qe(pit + g.pit * gk, g.yaw * gk * (1 + this.swagger * 0.6) + this.hipR.y, roll - ll.x * 0.5));
    const lowY = O.P.y - 0.155, y0 = O.P.y;
    // Schon vor dem Aufsetzen einfedern, damit das Becken nicht bei jedem Schritt absackt
    if (this.moving) for (const f of this.feet) if (!f.planted && f.sw > 0.45) { const hip = OFF['thigh' + f.S].a.clone().applyQuaternion(O.Qp).add(O.P), an = this.ankle(f), hz = Math.hypot(hip.x - an.x, hip.z - an.z), v = Math.sqrt(Math.max(0.05, 0.7022 - hz * hz)), o = hip.y - an.y - v; if (o > 0) O.P.y -= o * ss((f.sw - 0.45) / 0.55); }
    for (let i = 0; i < 2; i++) for (const f of this.feet) { // Reichweite der Beine einhalten
      if (!f.planted || this.tritt?.S === f.S) continue; const hip = OFF['thigh' + f.S].a.clone().applyQuaternion(O.Qp).add(O.P), an = this.ankle(f), hz = Math.hypot(hip.x - an.x, hip.z - an.z), mx = 0.838, v = Math.sqrt(Math.max(0.05, mx * mx - hz * hz)); if (hip.y - an.y > v) { O.P.y -= hip.y - an.y - v;
        // Bleibt ein Fuß beim Gehen oder Bremsen zu weit zurück, schleift er nach, statt das Becken zu Boden zu ziehen
        if (this.mode === 'stand' && !this.fly && !this.man && O.P.y < lowY) { const hy = hip.y - (hip.y - an.y - v) + (lowY - O.P.y) - an.y; O.P.y = lowY; const r = Math.sqrt(Math.max(0.02, mx * mx - hy * hy)); if (hz > r) { const k = Math.min((hz - r) / hz, 0.09 / hz + 0.25 * (hz - r) / hz); f.pos.x += (hip.x - an.x) * k; f.pos.z += (hip.z - an.z) * k; } } }
    }
    { const d = y0 - O.P.y; if (this.dipS === undefined || !this.moving && this.moveBlend < 0.05) { this.dipS = d; this.dipV = 0; } else { const w = 26; this.dipV += ((d - this.dipS) * w * w - 2 * w * this.dipV) * dt; this.dipS += this.dipV * dt; } O.P.y = y0 - clamp(this.dipS, d - 0.018, d + 0.02); } // gleitend statt ruckartig
    { const o = V().subVectors(O.P, this.pos); o.y = O.P.y - this.groundY; const q = this.offS = this.offS || o.clone(), v = this.offV = this.offV || V(); if (this.time - (this.offT || 0) > 0.05 || this.fly || this.man) { q.copy(o); v.set(0, 0, 0); } else { const w = 38, h = dt / 2; for (let i = 0; i < 2; i++) { const a = V().subVectors(o, q).multiplyScalar(w * w).addScaledVector(v, -2 * w), l = a.length(); if (l > 34) a.multiplyScalar(34 / l); v.addScaledVector(a, h); q.addScaledVector(v, h); } O.P.set(this.pos.x + q.x, this.groundY + q.y, this.pos.z + q.z); } this.offT = this.time; } // Hüfte beschleunigt nie schneller, als Beine es können
    O.sp.set(pit * -0.2 + this.crouch * 0.25 + ll.z * 0.25, g.cy * gk * 0.42, -roll * 0.5 - ll.x * 0.2); O.ch.set(this.crouch * 0.2 + ll.z * 0.25 + g.cp * gk, g.cy * gk * 0.58, -roll * 0.42 - ll.x * 0.2 + noise(T * 0.4, 14) * 0.012 * sway);
    { const c = -this.hipR.y * 0.62; O.sp.y += c * 0.45; O.ch.y += c * 0.55; }
    O.hd.set(-pit * 0.6 - this.crouch * 0.4 - (g.pit + g.cp) * gk * 0.7, -(g.yaw + g.cy) * gk * 0.85, -roll * 0.08);
    for (const f of this.feet) O.feet[f.S] = { p: this.ankle(f), q: qe(f.pitch, f.yaw, 0), yaw: f.yaw, pole: V(f.s * (0.1 + this.crouch * 0.4), 0, 1).applyAxisAngle(Y, this.yaw + clamp(angDiff(f.yaw, this.yaw), -0.7, 0.7) * 0.75) };
    if (this.tritt) { const K = this.tritt, F = O.feet[K.S]; F.p.lerp(K.p.clone().applyAxisAngle(Y, this.yaw).add(V(this.pos.x, this.groundY, this.pos.z)), K.w); F.q = qe(K.pitch, this.yaw + K.yaw, 0); F.pole = K.kn.clone().applyAxisAngle(Y, this.yaw); F.yaw = this.yaw + K.yaw; } // Tritt: das Bein folgt seiner eigenen Bahn
    // Armpendel
    const wind = stag, am2 = mb * Math.max(0.25, fw), stil = this.armStil = this.armStil || 0.8 + Math.random() * 0.25; // jeder schwingt die Arme etwas anders
    for (const f of this.feet) {
      const s = f.s, q = gang(Math.max(0.35, sp), this.phase, (this.phase + (s < 0 ? 0.5 : 0)) % 1, this.gA = this.gA || {}), sw = (q.ax * stil + 0.02) * am2, n = noise(T * 0.5, 20 + s);
      O.arm[f.S] = { x: sw - 0.04 * (1 - am2) + n * 0.03 + this.slump * -0.06 + wind * Math.sin(T * 6.5 + s) * 0.55, z: lerp(0.09, 0.075 + Math.max(-0.02, q.az) * 0.8, am2) + this.tense * 0.1 + run * 0.05 + wind * 0.7 + (this.balArms || 0) * (0.75 + 0.12 * Math.sin(T * 3.1 + s)) + Math.abs(n) * 0.02, y: 0.12, e: lerp(0.2, q.ae, am2) + this.tense * 0.35 + wind * 0.6 + noise(T * 0.4, 30 + s) * 0.05, w: 0.05 };
    }
  }
  clearFoot(f, p) { // Platz neben dem anderen Fuß finden
    const q = this.feet[f.s > 0 ? 1 : 0], dx = p.x - q.pos.x, dz = p.z - q.pos.z, fx = Math.sin(q.yaw), fz = Math.cos(q.yaw), al = dx * fx + dz * fz, la = (dx * fz - dz * fx) * f.s, need = 0.118 + 0.12 * Math.min(1, Math.abs(Math.sin(f.toYaw - q.yaw))), k = 1 - ss((Math.abs(al) - 0.16) / 0.12);
    if (Math.abs(p.y - q.pos.y) < 0.2 && la < need && k > 0) { const m = (need - la) * k * f.s; p.x += fz * m; p.z -= fx * m; }
    for (const o of this.npc?.fx.bl.people || []) { if (o === this.npc || !o.active || o.B.pelvis.p.distanceTo(this.B.pelvis.p) > 1.6) continue; for (const n of o.state === 'up' ? ['footL', 'footR'] : ['footL', 'footR', 'shinL', 'shinR', 'thighL', 'thighR', 'pelvis', 'spine', 'chest', 'uarmL', 'uarmR', 'farmL', 'farmR', 'head']) { const b = o.B[n]; if (b.lost) continue; const r = /foot/.test(n) ? 0.15 : /arm/.test(n) ? 0.13 : /pelvis|spine|chest/.test(n) ? 0.27 : 0.17; let ex = p.x - b.p.x, ez = p.z - b.p.z; if (!/foot|head/.test(n)) { const u = V(0, 1, 0).applyQuaternion(b.q), l = clamp(ex * u.x + ez * u.z, -0.2, 0.2); ex -= u.x * l; ez -= u.z * l; } const l = Math.hypot(ex, ez) || 1e-3; if (l < r) { p.x += ex / l * (r - l); p.z += ez / l * (r - l); } } }
    return p;
  }
  phys0(w) { return this.world.heightAt(w.x, w.z, w.y + 0.25); }
  ankle(f) { // Knöchel aus Fußposition, Abrollwinkel und Hub
    const p = f.pitch, pz = p > 0 ? 0.118 : -0.075, dy = 0.085, dz = -pz, c = Math.cos(p), s = Math.sin(p);
    return V(0, dy * c - dz * s, pz + dy * s + dz * c).applyAxisAngle(Y, f.yaw).add(f.pos).add(V(0, f.lift + (f.rs || 0), 0)).add(V(0, Math.abs(f.kick || 0) * 0.16, 0)).addScaledVector(V(0, 0, 1).applyAxisAngle(Y, f.yaw), (f.rs || 0) * 0.35 + (f.kick || 0) * 0.5);
  }

  keyed(dt, O) {
    const K = this.keys; K.time = Math.min(K.end, K.time + dt * K.speed); if (K.time >= K.end) K.done = true;
    while (K.ev < K.keys.length && K.keys[K.ev].t <= K.time) { const e = K.keys[K.ev++].ev; if (e && K.onEvent) K.onEvent(e); }
    const P = K.cur = K.dyn ? K.dyn(K.time) : this.evalKeys(K), R = qy(K.frame.yaw), wd = a => V(a[0], a[1], a[2]).applyQuaternion(R).add(K.frame.pos);
    O.P.copy(wd(P.p)); O.Qp.copy(R).multiply(P.roh ? P.roh.q : qe(...P.pr)); O.sp.set(P.c[0] * 0.5, P.c[1] * 0.5, P.c[2] * 0.5); O.ch.copy(O.sp); O.hd.set(P.h[0], P.h[1], 0);
    for (const f of this.feet) {
      const a = P[f.S === 'L' ? 'fl' : 'fr'], g = { ...f, pitch: a[3], yaw: 0, lift: 0, raise: 0, rs: 0, kick: 0, pos: V(a[0], a[1], a[2]) }; const an = this.ankle(g).applyQuaternion(R).add(K.frame.pos);
      const ro = P.roh?.[f.S]; O.feet[f.S] = { p: ro ? wd(ro.p) : an, q: R.clone().multiply(ro ? ro.q : qe(a[3], f.s * 0.1, 0)), pole: V(...P[f.S === 'L' ? 'kl' : 'kr']).applyQuaternion(R) };
      const i = f.s > 0 ? 0 : 1; O.arm[f.S] = { x: -0.1, z: 0.12, y: 0.1, e: 0.3, w: 0, key: P.hw[i] > 0.01 ? { p: wd(P[i ? 'hr' : 'hl']), w: P.hw[i], pole: V(...P[i ? 'er' : 'el']).applyQuaternion(R), curl: P.cu[i], n: K.palm ? K.palm.clone().applyQuaternion(R) : null } : null };
    }
    K.contact = P.gc;
  }

  // Zwei-Knochen-IK. side: +1 Arm (Ellbogen hinten), -1 Bein (Knie vorn)
  ik(S, T, a, b, pole, side, qa, qb) {
    const d = V().subVectors(T, S); let L = d.length(); const mx = (a + b) * 0.998; if (L > mx) L = mx; L = Math.max(L, side > 0 ? 0.172 : 0.262); d.normalize(); // kürzer geht nicht: Ellbogen und Knie beugen höchstens rund 148°
    const p = V().copy(pole).addScaledVector(d, -pole.dot(d)); if (p.lengthSq() < 1e-6) p.set(0, 0, 1).addScaledVector(d, -d.z); p.normalize();
    const ca = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1), A = Math.acos(ca), u = V().copy(d).multiplyScalar(Math.cos(A)).addScaledVector(p, Math.sin(A)), e = V().copy(S).addScaledVector(u, a), l = V().copy(S).addScaledVector(d, L).sub(e).normalize();
    const X = side > 0 ? V().crossVectors(d, p) : V().crossVectors(p, d); basis(X, u, qa); basis(X, l, qb); return e;
  }

  arm(S, dt, O, br, chain, relOf) {
    const h = this.hands[S], s = h.s, t = this.t, U = 'uarm' + S, F = 'farm' + S, H = 'hand' + S, real = this.mode === 'limp';
    let a = O.arm[S] || this.armFK?.[S] || { x: -0.35, z: 0.35, y: 0.2, e: 0.7, w: 0 };
    chain(U, qe(a.x, a.y * s * -1, a.z * s, 'ZXY')); chain(F, qe(-Math.max(0.03, a.e), 0, 0)); const fkU = t[U].q.clone(), fkF = t[F].q.clone(); let tw = 0.25 * s;
    h.w += clamp(h.wT - h.w, -h.rate * dt, h.rate * dt); if (h.w <= 0 && !h.wT) h.tgt = null;
    if (h.tgt?.grip && !real) { this.gripArm(S, dt, chain, relOf, fkU, fkF); return; }
    let tgt = null, w = 0, pole = null, n = null, n0 = null;
    if (a.key && h.w < 0.99) { if (a.key.n) n = a.key.n.clone(); tgt = a.key.p; w = a.key.w; pole = a.key.pole; h.curlT = a.key.curl; }
    const base = t.chest, sh = OFF[U].a.clone().applyQuaternion(base.q).add(base.p);
    const qi = base.q.clone().conjugate();
    if (h.tgt && !h.tgt.grip && h.w > 0) {
      const g = h.tgt, fr = g.frame, P = typeof g.p === 'function' ? g.p() : g.p; let wp;
      if (!fr || fr === 'world') wp = P.clone(); else if (fr === 'yaw') wp = P.clone().applyAxisAngle(Y, this.yaw).add(V(this.pos.x, this.groundY, this.pos.z)); else wp = P.clone().applyQuaternion(t[fr].q).add(t[fr].p);
      if (g.osc) wp.addScaledVector(g.osc.d.clone().applyQuaternion(fr && t[fr] ? t[fr].q : base.q), Math.sin(this.time * g.osc.f) * g.osc.a);
      if (g.n) n = (typeof g.n === 'function' ? g.n() : g.n).clone().applyQuaternion(fr === 'yaw' ? qy(this.yaw) : t[fr] ? t[fr].q : new Quaternion());
      const lc = wp.sub(sh).applyQuaternion(qi);
      { const cx = (lc.x + OFF[U].a.x) * s, cy = lc.y + OFF[U].a.y, cz = lc.z + OFF[U].a.z; if (cz < -0.02 && cy > -0.7 && !g.touch) { const mn = lerp(-0.07, 0.1, ss((0.16 - cy) / 0.12)); if (cx < mn) lc.x = mn * s - OFF[U].a.x; } } // hinter dem Rücken reicht keine Hand über die Mitte
      h.locV = h.locV || V(); if (h.fresh) { h.loc.copy(lc); h.locV.set(0, 0, 0); h.fresh = false; } if (h.wT) { const sp = g.speed || h.speed; if (sp >= 16) { h.loc.lerp(lc, 1 - Math.exp(-dt * sp)); h.locV.set(0, 0, 0); } else swing(h.loc, h.locV, lc, sp * 1.7, 1, dt); } // beim Loslassen nicht mehr hinterherlaufen
      const wt = h.loc.clone().add(OFF[U].a).applyQuaternion(base.q).add(base.p), wp2 = (g.pole || V(s * 0.6, -0.5, -0.7)).clone().applyQuaternion(base.q), e = ss(h.w);
      if (tgt) { wt.lerpVectors(tgt, wt.clone(), e); wp2.lerp(pole, 1 - e); w = lerp(w, 1, e); } else w = e;
      tgt = wt; pole = wp2; if (h.wT) h.curlT = g.curl ?? 0.3; else h.curlT = 0.32; h.fin = h.wT ? g.fin || (g.zeig ? ZEIGE : null) : null; h.spr = h.wT ? g.spr || 0 : 0;
    } else if (!a.key) { h.curlT = this.bew?.kampf ? 1.1 : 0.45 + 0.2 * (this.run || 0) + this.tense * 0.3; h.fresh = true; }
    if (tgt && w > 0.001) {
      // Hand auf einem Bogen um die Schulter von der Ruhehaltung zum Ziel führen; so bleibt der Ellbogen immer ein Scharnier
      const pu = V(0, 0, -1).applyQuaternion(fkU), a0 = V(0, -LEN.ua, 0).applyQuaternion(fkU).add(V(0, -LEN.fa - LEN.ha, 0).applyQuaternion(fkF)), b0 = V().subVectors(tgt, sh), ra = a0.length(), rb = b0.length() || 1e-3, r = lerp(ra, rb, w);
      a0.multiplyScalar(1 / ra); b0.multiplyScalar(1 / rb); const an = Math.acos(clamp(a0.dot(b0), -1, 1)), out = V(s * 0.35, 0, 1).applyQuaternion(base.q).normalize(), m = V().copy(a0).multiplyScalar(1 - w).addScaledVector(b0, w).addScaledVector(out, Math.sin(Math.PI * w) * clamp((an - 0.7) * 0.5, 0, 0.9)).normalize();
      const goal = V().copy(sh).addScaledVector(m, r); 
      const pl = pole.clone().normalize().multiplyScalar(w).addScaledVector(pu, 1 - w).normalize().applyQuaternion(qi); if (h.pn > 0) h.poleS.lerp(pl, 1 - Math.exp(-dt * 16)); else (h.poleS = h.poleS || V()).copy(pl); h.pn = 1;
      this.ik(sh, goal, LEN.ua, LEN.fa + LEN.ha, h.poleS.clone().applyQuaternion(base.q), 1, t[U].q, t[F].q);
      if (n) { n0 = n.clone(); // Handfläche zur Zielrichtung drehen (nur um die Unterarmachse)
        const ln = n.applyQuaternion(t[F].q.clone().conjugate()), pn = V(-s, 0, 0); if (Math.hypot(ln.x, ln.z) > 0.25) { tw = clamp(Math.atan2(ln.z * -pn.x, ln.x * pn.x), -1.9, 1.9); if (Math.abs(tw - h.twist) > 2.4) tw = h.twist; } else tw = h.twist;
        tw = lerp(0.25 * s, tw, w);
      } else tw = 0.3 * s;
    } else h.pn = 0;
    if (!real) this.untangle(S, sh, t[U].q, t[F].q, dt);
    // Aufstützen: Handgelenk abknicken, die Handfläche liegt flach auf der Fläche
    let fl = 0, fn = null, hq = null; if (!real && tgt && w > 0.3) { if (h.tgt?.flat && h.w > 0.3 && n0) { fl = ss((h.w - 0.3) / 0.6); fn = n0; } else if (h.tgt?.hq && h.w > 0.2) { fl = -1; } else if (a.key && !(this.keys?.contact?.[S === 'L' ? 0 : 1] > 0.5)) { let d = tgt.y - this.world.heightAt(tgt.x, tgt.z, tgt.y + 0.03); const q = V(0, 1, 0), o = V(); for (const b of this.around) { const e = b.dist(tgt, o); if (e < d) { d = e; q.copy(o); } } if (d < 0.1) { fl = (1 - ss((d - 0.05) / 0.05)) * ss((a.key.w - 0.3) / 0.6); fn = q.negate(); } } }
    if (fl < 0) { // Hand wird vollständig geführt: Drehung vorgegeben, Handgelenk und Unterarm teilen sie auf
      fl = 0; hq = h.tgt.hq().clone().premultiply(qy(this.yaw)); const z = V(0, 0, 1).applyQuaternion(hq).applyQuaternion(t[F].q.clone().conjugate()); tw = Math.hypot(z.x, z.z) > 0.3 ? clamp(Math.atan2(z.x, z.z), -1.9, 1.9) : h.twist; h.fq = ss((h.w - 0.2) / 0.5); } else h.fq = 0;
    h.fl = lerp(h.fl || 0, fl, 1 - Math.exp(-dt * 14)); if (fn) (h.fn = h.fn || V()).copy(fn);
    if (h.fl > 0.02 && h.fn && !real) {
      const lo = V(0, -1, 0).applyQuaternion(t[F].q), hc = V(0, -LEN.fa - LEN.ha, 0).applyQuaternion(t[F].q).add(V(0, -LEN.ua, 0).applyQuaternion(t[U].q)).add(sh), hd = lo.clone().addScaledVector(h.fn, -lo.dot(h.fn)); if (hd.lengthSq() < 0.02) hd.copy(V(0, 0, 1).applyQuaternion(base.q)).addScaledVector(h.fn, -V(0, 0, 1).applyQuaternion(base.q).dot(h.fn)); hd.normalize(); hd.lerp(lo, 1 - h.fl).normalize();
      const pol = V(0, -1, 0).applyQuaternion(t[U].q); this.ik(sh, hc.addScaledVector(hd, -LEN.ha), LEN.ua, LEN.fa, pol, 1, t[U].q, t[F].q);
      const Yh = hd.clone().negate(), Xh = h.fn.clone().multiplyScalar(-s).addScaledVector(Yh, h.fn.dot(Yh) * s).normalize(); if (Xh.lengthSq() > 0.5) { hq = new Quaternion(); basis(Xh, hd, hq); const z = V(0, 0, 1).applyQuaternion(hq).applyQuaternion(t[F].q.clone().conjugate()); tw = lerp(tw, clamp(Math.atan2(z.x, z.z), -1.9, 1.9), h.fl); }
    }
    h.twist += (tw - h.twist) * (1 - Math.exp(-dt * (h.fq ? 24 : 10)));
    t[U].p.copy(OFF[U].b).applyQuaternion(t[U].q).add(sh); const el = OFF[F].a.clone().applyQuaternion(t[U].q).add(t[U].p);
    t[F].q.multiply(new Quaternion().setFromAxisAngle(Y, h.twist * 0.55)); t[F].p.copy(OFF[F].b).applyQuaternion(t[F].q).add(el);
    chain(H, qe(0, h.twist * 0.45, (h.tgt?.bend || 0) * -s * h.w)); if (hq) t[H].q.slerp(hq, h.fq || h.fl); relOf(U); relOf(F); relOf(H);
    h.curl += (h.curlT - h.curl) * (1 - Math.exp(-dt * 12));
  }

  untangleLeg(S, hip, F, qU, qF) {
    const a = LEN.th, b = LEN.sh, kn = V(0, -a, 0).applyQuaternion(qU).add(hip), an = V(0, -b, 0).applyQuaternion(qF).add(kn), p = V(), o = V(), A = this.around; let mv = false;
    for (let it = 0; it < 6; it++) { let any = 0; for (const [u, r] of [[0.45, 0.078], [0.75, 0.07]]) { p.lerpVectors(hip, kn, u); const d = pushOut(A, p, r, o); if (d > 5e-4) { any = d; kn.addScaledVector(o, 1.3); } } for (const [u, r] of [[0, 0.064], [0.3, 0.058], [0.6, 0.056], [0.9, 0.045]]) { p.lerpVectors(kn, an, u); const d = pushOut(A, p, r, o); if (d > 5e-4) { any = d; kn.addScaledVector(o, 1 - u); an.addScaledVector(o, u * 1.1); } } for (const f of [[0.02, -0.055, 0.15], [-0.02, -0.055, 0.15], [0, -0.055, 0.05], [0, -0.055, -0.04]]) { p.set(...f).applyQuaternion(F.q).add(an); const d = pushOut(A, p, 0.029, o); if (d > 5e-4) { any = d; an.add(o); kn.addScaledVector(o, 0.4); } } if (!any) break; mv = true; const e = V().subVectors(kn, hip); kn.copy(hip).addScaledVector(e.normalize(), a); }
    if (mv) { F.p = an; this.ik(hip, an, a, b, V().subVectors(kn, hip), -1, qU, qF); }
  }
  // Arm so verschieben, dass weder Ellbogen, Unterarm noch Hand in etwas Festem stecken
  // Hand an einem Griff: Lage und Richtung der Klinge sind vorgegeben, Handgelenk und Ellbogen suchen die bequemste Haltung dazu
  gripArm(S, dt, chain, relOf, fkU, fkF) {
    const h = this.hands[S], s = h.s, t = this.t, U = 'uarm' + S, F = 'farm' + S, H = 'hand' + S, g = h.tgt, G = g.grip(), R = qy(this.yaw), base = t.chest, sh = OFF[U].a.clone().applyQuaternion(base.q).add(base.p), e = ss(h.w);
    const d = G.d.clone().normalize(), E = G.e.clone().addScaledVector(d, -G.e.dot(d)).normalize(), P = G.p.clone().addScaledVector(d, G.at || 0).applyAxisAngle(Y, this.yaw).add(V(this.pos.x, this.groundY, this.pos.z)); d.applyQuaternion(R); E.applyQuaternion(R); const pole = (g.pole || V(s * 0.75, -0.75, -0.25)).clone().applyQuaternion(base.q), fist = V(-s * 0.0265, -0.012, 0), qh = new Quaternion(), qU = t[U].q, qF = t[F].q, wr = V(), fd = V(), u = V(), hd = V(), th = V(); h.gf = h.gf || V(); if (h.fresh || !h.gd) { h.gd = V().subVectors(P, sh).normalize(); h.fresh = false; h.gu = h.ep = null; }
    // Handgelenk und Ellbogen drehen stetig weiter statt zwischen zwei Lösungen zu springen
    const turn = (from, to, ax, mx) => { const f = V().copy(from).addScaledVector(ax, -from.dot(ax)); if (f.lengthSq() < 1e-4) return to; f.normalize(); let a = Math.acos(clamp(f.dot(to), -1, 1)); if (a <= mx) return to; const c = V().crossVectors(f, to); return f.applyAxisAngle(ax, (c.dot(ax) < 0 ? -1 : 1) * mx); }, gu0 = h.gu?.clone(), ep0 = h.ep?.clone(), sd = V(), pp = V();
    fd.copy(h.gd);
    for (let it = 0; it < 5; it++) { // Unterarmrichtung ↔ Handstellung
      u.copy(fd).addScaledVector(d, -fd.dot(d)); if (u.lengthSq() < 0.02) u.copy(h.gu || E); u.normalize(); if (it === 0) { const k = E.dot(u); h.gs = h.gs && Math.abs(k) < 0.35 ? h.gs : k < 0 ? -1 : 1; E.multiplyScalar(h.gs); } const an = Math.acos(clamp(E.dot(u), -1, 1)), mx = Math.max(1.15, G.roll ?? 0.75); if (an > mx) { const ax = V().crossVectors(E, u); if (ax.lengthSq() < 1e-6) ax.copy(d); u.copy(E).applyAxisAngle(ax.normalize(), mx); } if (gu0) u.copy(turn(gu0, u, d, dt * 11));
      const al = clamp(Math.atan2(fd.dot(d), fd.dot(u)), this.npc?.starr ? -0.05 : -0.15, this.npc?.starr ? 0.44 : 0.95); hd.copy(u).multiplyScalar(Math.cos(al)).addScaledVector(d, Math.sin(al)); th.copy(u).multiplyScalar(-Math.sin(al)).addScaledVector(d, Math.cos(al)); const X = V().crossVectors(hd, th).negate(); basis(X, hd, qh);
      wr.copy(fist).applyQuaternion(qh).negate().add(P).addScaledVector(hd, -LEN.ha); if (G.off) wr.addScaledVector(V(-s, 0, 0).applyQuaternion(qh), -G.off).addScaledVector(Y, G.off * 0.35); sd.subVectors(wr, sh).normalize(); pp.copy(pole).addScaledVector(sd, -pole.dot(sd)); if (pp.lengthSq() < 0.09 && ep0) pp.addScaledVector(ep0, 0.3 - pp.length()).addScaledVector(sd, -pp.dot(sd)); pp.normalize(); if (ep0) pp.copy(turn(ep0, pp, sd, dt * 12)); this.ik(sh, wr, LEN.ua, LEN.fa, pp, 1, qU, qF); hd.set(0, -1, 0).applyQuaternion(qF); fd.lerp(hd, it ? 0.5 : 0.7).normalize(); } h.ep = (h.ep || V()).copy(pp);
    h.gd.copy(fd); (h.gu = h.gu || V()).copy(u); h.miss = Math.max(0, wr.distanceTo(sh) - (LEN.ua + LEN.fa));
    if (e < 1) { qU.copy(fkU.clone().slerp(qU, e)); qF.copy(fkF.clone().slerp(qF, e)); }
    const z = V(0, 0, 1).applyQuaternion(qh).applyQuaternion(qF.clone().conjugate()); let tw = Math.hypot(z.x, z.z) > 0.2 ? Math.atan2(z.x, z.z) : h.twist; while (tw - h.twist > Math.PI) tw -= TAU; while (tw - h.twist < -Math.PI) tw += TAU; tw = clamp(tw, -2, 2) * e + 0.25 * s * (1 - e); h.twist += clamp(tw - h.twist, -dt * 22, dt * 22);
    t[U].p.copy(OFF[U].b).applyQuaternion(qU).add(sh); const el = OFF[F].a.clone().applyQuaternion(qU).add(t[U].p); qF.multiply(new Quaternion().setFromAxisAngle(Y, h.twist * 0.55)); t[F].p.copy(OFF[F].b).applyQuaternion(qF).add(el); chain(H, qe(0, h.twist * 0.45, 0)); t[H].q.slerp(qh, e); relOf(U); relOf(F); relOf(H); h.curlT = h.wT ? g.curl : 0.32; h.curl += (h.curlT - h.curl) * (1 - Math.exp(-dt * 18)); h.push?.set(0, 0, 0); h.pushE?.set(0, 0, 0); h.pn = 0;
    if (!G.at && g.item?.held && g.item.held.held[S] === g.item && h.wT) { const q = new Quaternion(); basis(E, d.clone().negate(), q); const b = g.item, rel = t[H].q.clone().conjugate().multiply(q); if (b.rel) { const r2 = rel.clone().multiply(new Quaternion(0, 1, 0, 0)); if (Math.abs(b.rel.q.dot(r2)) > Math.abs(b.rel.q.dot(rel))) rel.copy(r2);
      const an = b.rel.q.angleTo(rel); if (an > 1e-4) b.rel.q.slerp(rel, Math.min(1, dt * 26 / an)); } else b.rel = { p: V(), q: this.B[H].q.clone().conjugate().multiply(b.q) }; (b.want = b.want || new Quaternion()).copy(t[H].q).multiply(b.rel.q); b.wantC = this.ctrl * e; b.wantN = 2; b.rel.p.copy(fist).sub(V(0, b.main, 0).applyQuaternion(b.rel.q)); }
  }

  untangle(S, sh, qU, qF, dt) {
    const h = this.hands[S], s = h.s, O = S === 'L' ? 'R' : 'L', B = this.body, La = LEN.ua, Lb = LEN.fa + LEN.ha, solids = [B.chest, B.spine, B.pelvis, B.head, B.thighL, B.thighR, B.shinL, B.shinR]; if (this.armDone === O) solids.push(B['uarm' + O], B['farm' + O]); const hold = h.tgt?.touch;
    if (this.carryProp) solids.push(propShape(this.carryProp));
    for (const a of this.around) solids.push(a);
    const el = V(0, -La, 0).applyQuaternion(qU).add(sh), ha = V(0, -Lb, 0).applyQuaternion(qF).add(el), p = V(), o = V(), lo = V(); const E0 = el.clone(), H0 = ha.clone(); let moved = false;
    const skipU = q => q === B.chest || q === B.spine; h.push = h.push || V(); h.pushE = h.pushE || V();
    el.add(h.pushE.clone().multiplyScalar(0.9)); ha.add(h.push.clone().multiplyScalar(0.9)); // sanfter Start aus dem letzten Bild
    const fass = h.tgt?.fest || this.keys?.schlag?.[S], sk = q => (hold && q.prop === hold) || (fass && q.wer); // wer zupackt oder schlägt, darf mit der Hand an den anderen
    for (let it = 0; it < 7; it++) {
      let any = 0; lo.subVectors(ha, el).normalize(); const tip = 0.075 * (1 - Math.min(1, h.curl));
      for (const [u, r] of [[0, 0.046], [0.25, 0.04], [0.5, 0.037], [0.74, 0.032], [1, 0.024], [1 + tip / Lb, 0.013]]) { p.lerpVectors(el, ha, u); if (u > 1) p.copy(ha).addScaledVector(lo, tip); const d = pushOut(solids, p, r, o, (hold || fass) && u > 0.55 ? sk : null); if (d > 0.0005) { any = Math.max(any, d); const k = Math.min(1, u); ha.addScaledVector(o, k > 0.45 ? 1 : k * 1.6); el.addScaledVector(o, (1 - k) * 1.0); } }
      p.lerpVectors(sh, el, 0.72); if (pushOut([B.chest, B.spine, B.head], p, 0.043, o) > 0.0005) { el.addScaledVector(o, 1.3); any = 1; }
      if (!any) break; moved = true;
      // Längen einhalten
      const d = V().subVectors(ha, sh), L = d.length(), mx = (La + Lb) * 0.998; if (L > mx) ha.copy(sh).addScaledVector(d, mx / L); const e = V().subVectors(el, sh); el.copy(sh).addScaledVector(e.normalize(), La);
    }
    h.pushE.subVectors(el, E0); h.push.subVectors(ha, H0); if (!moved) { h.pushE.multiplyScalar(0); h.push.multiplyScalar(0); return; }
    const pole = V().subVectors(el, sh); this.ik(sh, ha, La, Lb, pole, 1, qU, qF);
  }

  lookLayer(dt, O) {
    const L = this.look, c = this.t.chest, qi = c.q.clone().conjugate(); let y = 0, p = 0.03;
    if (L.target && L.w > 0) {
      const v = L.target.clone().sub(V(0, 0.42, 0.06).applyQuaternion(c.q).add(c.p)).applyQuaternion(qi); y = Math.atan2(v.x, v.z); p = -Math.atan2(v.y, Math.hypot(v.x, v.z)); if (Math.abs(y) > 2.3) { y = Math.sign(L.yaw || y) * 1.1; }
    }
    this.lookYawWorld = y; L.sacT -= dt; if (L.sacT < 0) { L.sacT = 0.25 + Math.random() * 1.4; L.sacY = (Math.random() - 0.5) * 0.12; L.sacP = (Math.random() - 0.5) * 0.08; }
    const hy = clamp(y * 0.82, -1.15, 1.15) * L.w, hp = clamp(p * 0.75, -0.7, 0.75) * L.w, st = 70 * this.tone + 5, dm = 2 * Math.sqrt(st) * 0.95;
    L.vy += ((hy - L.yaw) * st - L.vy * dm) * dt; L.yaw += L.vy * dt; L.vp += ((hp - L.pitch) * st - L.vp * dm) * dt; L.pitch += L.vp * dt;
    if (Math.abs(y - L.yaw - L.eyeY) > 0.42) L.shift = 1; const ey = clamp(y - L.yaw, -0.6, 0.6) + L.sacY, ep = clamp(p - L.pitch, -0.45, 0.45) + L.sacP; L.eyeY += (ey - L.eyeY) * (1 - Math.exp(-dt * 38)); L.eyeP += (ep - L.eyeP) * (1 - Math.exp(-dt * 38));
    O.hd.y += L.yaw; O.hd.x += L.pitch; O.hd.z -= L.yaw * 0.08;
  }

  // Arme drehen höchstens so schnell, wie Muskeln es können; nach einem Zielwechsel erst sanft
  calmArm(S, dt, relOf) {
    const h = this.hands[S], t = this.t, qc = t.chest.q.clone().conjugate(), L = h.lq || (h.lq = {}), id = h.tgt ? (h.tgt.grip ? h.tgt.item || 'g' : h.tgt) : null; if (id !== h.lid) { h.lid = id; h.since = 0; } h.since = (h.since ?? 1) + dt;
    // Alltag ruhig, Deckung zügig, Schläge schnell. Jeder Arm muss erst Fahrt aufnehmen.
    const T = h.tgt, schnell = T?.fest || this.keys?.schlag?.[S], mittel = T?.box || T?.grip || this.mode === 'keys' || this.man || T?.speed >= 24 || this.fly || this.balArms > 0.3, frisch = !h.lqT || this.time - h.lqT > 0.1, f = (schnell ? 1.5 : mittel ? 0.85 : 0.46 * lerp(0.6, 1, ss(h.since / 0.35))) * (this.tempo || 1) * (1 - 0.3 * clamp(this.npc?.injury['uarm' + S] || 0, 0, 1)), acc = (schnell ? 420 : mittel ? 190 : 70) * dt; h.lqT = this.time; let ch = false, gl = 1; const GL = [['uarm' + S, 16], ['farm' + S, 21], ['hand' + S, 24]];
    const zus = schnell || (this.duel && (T?.box || T?.grip)); if (zus && !frisch) for (const [n, w] of GL) if (L[n]) { const an = L[n].angleTo(qc.clone().multiply(t[n].q)), mx = Math.min(w * f, (L[n].v || 0) + acc) * dt; if (an > mx) gl = Math.min(gl, mx / an); } // beim Schlag bremsen alle Gelenke gemeinsam, sonst verlässt die Faust ihre Bahn
    for (const [n, w] of GL) { const r = qc.clone().multiply(t[n].q); if (zus && !frisch && L[n]) { if (gl < 1) { r.copy(L[n].clone().slerp(r, gl)); t[n].q.copy(t.chest.q).multiply(r); ch = true; } } else if (!frisch && L[n]) { const an = L[n].angleTo(r), v0 = L[n].v || 0, mx = Math.min(w * f, v0 + acc) * dt; if (an > mx) { r.copy(L[n].clone().slerp(r, mx / an)); t[n].q.copy(t.chest.q).multiply(r); ch = true; } } if (ch) { relOf(n); r.copy(qc).multiply(t[n].q); } const o = L[n] || (L[n] = new Quaternion()); o.v = frisch ? 0 : o.angleTo(r) / dt; const v = o.v; o.copy(r); o.v = v; }
  }

  // Zweite Hand am Schwert: echte Verbindung zum Griff, sobald sie dort liegt. Reißt ab, wenn zu viel Kraft daran zieht.
  secondHand(phys) {
    const n = this.npc; if (!this.hold) phys.holds.push(this.hold = { on: false, a: null, b: null, la: V(), lb: V(), maxF: 0 }); const G = this.hold; let on = false;
    for (const S of ['L', 'R']) { const o = S === 'L' ? 'R' : 'L', b = n.held[S], h = this.hands[o]; if (!b || b.kind !== 'schwert' || !b.rel || this.mode === 'limp' || h.tgt?.item !== b || h.wT < 0.5 || h.w < 0.75 || !(this.ctrl > 0.4) || this.B['hand' + o].lost || this.B['hand' + S].lost) continue;
      const s = o === 'L' ? 1 : -1; G.a = this.B['hand' + o]; G.b = this.B['hand' + S]; G.la.set(-s * 0.0265, -0.012, 0); G.lb.set(0, SECOND, 0).applyQuaternion(b.rel.q).add(b.rel.p); const l = G.a.toWorld(G.la, V()).distanceTo(G.b.toWorld(G.lb, V())); on = G.on ? l < 0.16 : l < 0.07; G.maxF = 420 * ss((h.w - 0.7) / 0.3); }
    G.on = on;
  }

  drive(dt) { // Ziele an Solver übergeben
    this.secondHand(this.npc.phys);
    // aufrecht weicht die Animation dem eigenen Körper aus, schlaff übernimmt die Kollision
    const B = this.B, t = this.t, c = this.mode === 'limp' ? 0 : this.ctrl, idt = 1 / dt, keys = this.mode === 'keys', q = new Quaternion();
    for (const S of ['L', 'R']) { // Anspannung der Arme: locker hängend sind sie schwere Pendel, beim Greifen und Rennen halten Muskeln dagegen
      const h = this.hands[S], K = this.keys, kw = K?.cur ? K.cur.hw[S === 'L' ? 0 : 1] : 0, e = clamp(Math.max(h.w * 1.6, h.wT ? 0.35 : 0, kw * 1.5, (this.balArms || 0) * 1.3, clamp(this.stagger, 0, 1), keys ? 0.12 : lerp(0.62, 0.85, this.run || 0), this.tense * 0.5, this.armFK ? 1 : 0, this.bew?.fest?.geste ? 1 : (this.bew?.ob?.w || 0), this.fly ? 0.7 : 0, clamp((B['uarm' + S].q.angleTo(t['uarm' + S].q) - 0.75) * 1.3, 0, 0.85)), 0, 1); this.eff[S] += (e - this.eff[S]) * (1 - Math.exp(-dt * (e > this.eff[S] ? 16 : 7)));
      const up = clamp((t['farm' + S].p.y - t['uarm' + S].p.y + 0.12) * 4, 0, 1) * this.eff[S]; this.tired[S] = clamp(this.tired[S] + dt * (up > 0.3 && !(kw > 0.5) ? 0.05 * up : -0.14), 0, 1); // hochgehaltene Arme werden schwer
    }
    for (const n of NAMES) {
      const b = B[n], x = t[n], s = this.str[n] * this.tone * (b.weak ?? 1); b.tp1.copy(x.p); b.tq1.copy(x.q);
      if (b.tp0.distanceToSquared(b.tp1) > 0.16) { b.tp0.copy(b.tp1); b.tq0.copy(b.tq1); }
      b.tv.subVectors(b.tp1, b.tp0).multiplyScalar(idt); rotVec(q.copy(b.tq1).multiply(b.tq0.clone().conjugate()), b.tw).multiplyScalar(idt);
      let gp = 0, gr = 0;
      if (c > 0.01) {
        const S = n.slice(-1);
        if (n === 'pelvis') { gp = 30; gr = 34; } else if (n === 'chest') { gp = 24; gr = 26; } else if (n === 'spine') { gp = 22; gr = 22; } else if (n === 'head') { gp = 20; gr = 24; }
        else if (n.startsWith('foot')) { gp = 34; gr = 26; } else if (n.startsWith('thigh') || n.startsWith('shin')) { gp = 22; gr = 22; } else { gp = 15; gr = 15; if (this.keys?.contact && this.keys.contact[S === 'L' ? 0 : 1] > 0.5 && n.startsWith('hand')) gp = 34; if (this.hands[S]?.tgt?.grip) { gp = n.startsWith('hand') ? 30 : 20; gr = 22; } if (this.haelt?.[S] && !this.keys) { gp *= 0.5; gr *= 0.6; } if (this.hands[S]?.tgt?.fest || this.keys?.fest) { const zu = this.keys?.fest && !this.keys.schlag?.[S]; gp = n.startsWith('hand') ? (zu ? 24 : 36) : zu ? 19 : 26; gr = zu ? 22 : 28; if (this.haelt?.[S]) { gp *= 0.45; gr *= 0.7; } } }
        const k = Math.sqrt(c * (0.15 + 0.85 * s)); gp *= k; gr *= k; b.amax = (n === 'pelvis' || n.startsWith('foot') ? 130 : 90) * (0.2 + 0.8 * c * s) * (arm0(n) && (this.hands[n.slice(-1)]?.tgt?.fest || this.keys?.schlag?.[n.slice(-1)]) ? 2.6 : this.tritt && n.endsWith(this.tritt.S) && /thigh|shin|foot/.test(n) ? 1.8 : 1); b.almax = 700 * (0.15 + 0.85 * c * s);
      }
      const arm = /^(uarm|farm|hand)/.test(n), e = arm ? this.eff[n.slice(-1)] : 1, ti = arm ? this.tired[n.slice(-1)] : 0; if (arm) { gp *= e * e; gr *= e; }
      { const S = n.slice(-1), sn = arm && (this.hands[S]?.tgt?.fest || this.keys?.schlag?.[S]); b.wmax = this.mode === 'limp' ? (arm ? 20 : 16) : arm ? (sn ? 38 : n.startsWith('uarm') ? 15 : 20) : /thigh|shin|foot/.test(n) ? (this.tritt?.S === S ? 34 : 22) : n === 'head' ? 16 : 12; if (b.lost) b.wmax = 0; } // so schnell dreht sich kein Körperteil von selbst
      b.gp = gp; b.gr = gr; b.vmax = arm && c > 0.4 && this.mode === 'stand' && !b.lost ? 14 : 30; b.gscale = 1 - c * (keys ? 1 : 0.92) * (arm ? e * (1 - 0.22 * ti) : 1); b.adamp = c > 0.01 && !(arm && e < 0.6) ? 1.2 : 0.35;
      if (b.lost) { b.gp = b.gr = 0; b.gscale = 1; b.adamp = 0.5; const j = this.rag.joints[n]; if (j) { j.k = 0.6; j.maxT = 1.5; j.damp = 5; j.follow = 0; j.r0.copy(this.rel[n]); j.r1.copy(this.rel[n]); } continue; }
      const j = this.rag.joints[n];
      if (j) { j.r0.copy(j.r1); j.r1.copy(this.rel[n]); if (j.r0.dot(j.r1) < 0) j.r1.set(-j.r1.x, -j.r1.y, -j.r1.z, -j.r1.w); j.k = j.k0 * s * (c > 0 ? 1 : 0.5) + 0.5; j.maxT = j.maxT0 * (0.03 + s * (c > 0 ? 1 : 0.55)); j.damp = lerp(4, j.damp0, s); j.follow = s > 0.3 ? 1 : 0; if (arm && c > 0) { const k = PASSIVE[n.slice(0, 4)] * (0.6 + 0.4 * s); j.k = lerp(k, j.k, e * e); j.damp = lerp(PASSIVE_D[n.slice(0, 4)], j.damp, e); j.follow *= lerp(0.55, 1, e); } if (arm && this.haelt?.[n.slice(-1)] && this.npc.ringt) { j.k *= n.startsWith('hand') ? 0.08 : 0.4; j.damp = Math.max(j.damp, 25); } }
    }
  }

  // Finger schließen sich nur so weit, bis sie etwas berühren
  // Jeder Finger schließt für sich, Glied für Glied, bis er etwas berührt. Der Daumen kommt von der anderen Seite.
  fingers(dt) {
    const B = this.B, w = V(), n0 = V(), k14 = 1 - Math.exp(-dt * 22), npc = this.npc;
    for (const S of ['L', 'R']) {
      const h = this.hands[S], o = S === 'L' ? 'R' : 'L', hb = B['hand' + S], it = npc.held[S]; h.sh = []; h.form = null; h.stab = null; h.nah = 0; h.griff = null; if (!this.body) continue; const real = n => B[n], add = n => { if (B[n].p.distanceTo(hb.p) < 0.42) h.sh.push(bodyShape(n, real)); }; for (const n of ['chest', 'spine', 'pelvis', 'head', 'thighL', 'thighR', 'uarm' + o, 'farm' + o, 'shinL', 'shinR', 'hand' + o]) add(n);
      for (const a of this.around) if (!(a.fern && a.fern(hb.p, 0.16)) && a.dist(hb.p, n0) < 0.16 && !(a.prop && GRIFF[a.prop.kind])) h.sh.push(a); for (const b of this.world.bodies) if (b.group !== 'npc' && b.held && !GRIFF[b.kind] && b.p.distanceTo(hb.p) < 0.2 + b.radius) { h.sh.push(propShape(b)); if (b.handles) h.sh.push(handleShape(b)); }
      const zw = h.tgt?.item; if (it && GRIFF[it.kind] || zw && GRIFF[zw.kind]) { const b = it && GRIFF[it.kind] ? it : zw, L = it === b ? npc.itemLoc(S, b) : null; h.griff = b.kind; if (b.kind === 'schwert' && (L || h.w > 0.85)) { const q = L ? L.q.clone() : hb.q.clone().conjugate().multiply(b.q), m = V(0, L ? b.main : -0.25, 0).applyQuaternion(q).add(L ? L.p : b.p.clone().sub(hb.p).applyQuaternion(hb.q.clone().conjugate())), d = V(0, 1, 0).applyQuaternion(q); if (Math.abs(d.z) > 0.25 && Math.abs(m.x) < 0.06) h.stab = [m.x, m.y, m.z, d.x, d.y, d.z, 0.0125]; } if (L) { const qi = L.q.clone().conjugate(); h.form = (x, y, z) => griffAbstand(b, w.set(x, y, z).sub(L.p).applyQuaternion(qi)); } else h.form = (x, y, z) => griffAbstand(b, b.toLocal(w.set(x, y, z).applyQuaternion(hb.q).add(hb.p), n0)); }
      else if (!it && h.curl < 0.45 && h.w > 0.3) for (const b of this.world.bodies) { if (!b.small || b.held || !b.enabled) continue; const d = b.p.distanceTo(hb.p); if (d < 0.34) h.nah = Math.max(h.nah, clamp((0.34 - d) / 0.16, 0, 1)); } } // greift er gleich zu, formt sich die Hand schon vorher
    const hit = (h, hb, x, y, z, r) => { if (h.form && h.form(x, y, z) < r) return true; w.set(x, y, z).applyQuaternion(hb.q).add(hb.p); for (const q of h.sh) if (!(q.fern && q.fern(w, r)) && q.dist(w, n0) < r) return true; return false; }, R = 0.0085, zu = { L: [], R: [] };
    for (const f of this.human.fingers) {
      const h = this.hands[f.S], s = h.s, G = GRIFF[h.griff], hb = B['hand' + f.S]; let c = h.curl; if (G && npc.held[f.S]) c = Math.max(c, 1.25); else { const z = h.fin ? h.fin[f.i === 'T' ? 4 : f.i] : c; f.cz = f.cz === undefined ? z : f.cz + (z - f.cz) * Math.min(1, dt * 14); if (h.fin || Math.abs(f.cz - c) > 0.02) c = f.cz; } if (f.i === 'T') { this.daumen(f, h, s, c, G, hb, hit, zu[f.S], dt); continue; }
      const los = clamp(1 - Math.abs(c - 0.35) / 0.35, 0, 1), n = (noise(this.time * 0.45 + f.i * 3.1, 40 + f.i * 7 + s) * 0.09 + (f.i - 1.2) * 0.055) * los, spr = G ? G.spreiz : h.fin ? h.spr || 0 : h.nah > 0 ? 0.11 : c < 0.13 && h.w > 0.4 && h.sh.length ? 0.1 : (h.spr || 0), want = Math.max(-0.12, c * (1 + (f.i - 1.5) * 0.09) + n), w1 = lerp(want * 1.35, 0.4, h.nah), w2 = lerp(want * 1.5, 0.42, h.nah); let g1 = w1, g2 = w2;
      if (h.stab) { // Griffstange: beide Glieder legen sich als Tangenten um den Griff
        const [ax, ay, az, dx, dy, dz, rg] = h.stab, z = f.a.position.z, t = Math.abs(dz) > 0.25 ? (z - az) / dz : 0, cx = -s * (ax + dx * t), cy = ay + dy * t, R0 = rg / Math.max(0.6, Math.abs(dz)) * 0.9 + 0.0085, tang = (px, py) => { const D = Math.hypot(cx - px, cy - py); return Math.atan2(cx - px, -(cy - py)) - Math.asin(Math.min(1, R0 / Math.max(D, 1e-4))); }, X = 0, Y0 = f.a.position.y; g1 = clamp(tang(X, Y0), -0.1, 1.75); const x1 = X + Math.sin(g1) * f.l1, y1 = Y0 - Math.cos(g1) * f.l1; let q2 = tang(x1, y1); while (q2 < g1 - 0.5) q2 += TAU; g2 = clamp(q2 - g1 + 0.16, 0.2, 2.0);
      } else if (h.sh.length || h.form) { // erst das Grundglied, dann das Endglied schließen, jedes bis zum Kontakt
        const X = f.a.position.x, Y0 = f.a.position.y, z = f.a.position.z; g1 = -0.42; for (let q = -0.42; q <= w1 + 1e-3; q += 0.08) { const k = -s * q, sx = Math.sin(k), cy = Math.cos(k); if (hit(h, hb, X + sx * f.l1 * 0.55, Y0 - cy * f.l1 * 0.55, z, R) || hit(h, hb, X + sx * f.l1, Y0 - cy * f.l1, z, R)) break; g1 = Math.min(w1, q); }
        const k = -s * g1, x1 = X + Math.sin(k) * f.l1, y1 = Y0 - Math.cos(k) * f.l1; g2 = -0.25; for (let q = -0.25; q <= w2 + 1e-3; q += 0.09) { const m = k - s * q, sx = Math.sin(m), cy = Math.cos(m); if (hit(h, hb, x1 + sx * f.l2 * 0.5, y1 - cy * f.l2 * 0.5, z, R) || hit(h, hb, x1 + sx * f.l2 * 0.95, y1 - cy * f.l2 * 0.95, z, R)) break; g2 = Math.min(w2, q); }
      }
      const sch = 1.15 - f.i * 0.16, ap = (o, v) => o === undefined ? v : lerp(o, v, v < o ? Math.min(1, k14 * 2.2) : Math.min(1, k14 * (h.box ? 1.2 : 0.62) * sch)); f.c1 = ap(f.c1, g1); f.c2 = ap(f.c2, g2); f.c = f.c1 / 1.35; f.a.rotation.z = -s * f.c1; f.b.rotation.z = -s * f.c2; const sx = (1 - Math.min(1, Math.max(0, f.c) * 1.6)) * (f.i - 1.5) * 0.09 + (f.i - 1.5) * spr; f.sx = lerp(f.sx ?? sx, sx, k14 * 0.5); f.a.rotation.x = f.sx;
      if (f.i < 2) { const X = f.a.position.x, Y0 = f.a.position.y, z = f.a.position.z, k = -s * f.c1, m = k - s * f.c2, x1 = X + Math.sin(k) * f.l1, y1 = Y0 - Math.cos(k) * f.l1; zu[f.S].push([X, Y0, z, x1, y1, z], [x1, y1, z, x1 + Math.sin(m) * f.l2, y1 - Math.cos(m) * f.l2, z]); }
    }
    for (const S of ['L', 'R']) { const F = this.human.fingers.filter(f => f.S === S && f.i !== 'T'), c = F.reduce((a, f) => a + (f.c || 0), 0) / 4, s = sgn(S), o = B['hand' + S].spheres[3].o; o.set(-s * Math.sin(Math.min(2.2, Math.max(0, c) * 1.9)) * 0.05, -0.022 - 0.055 * Math.max(0, Math.cos(Math.min(1.9, Math.max(0, c) * 1.6))), 0); }
  }
  // Daumen: von abgespreizt nach gegenüber, bis er den Gegenstand oder die eigenen Finger berührt
  daumen(f, h, s, c, G, hb, hit, fing, dt) {
    const u0 = clamp(c / 1.05, 0, 1), T = G ? G.d : DAUMEN, P = f.a.position, zuF = (x, y, z, r) => { for (const [ax, ay, az, bx, by, bz] of fing) { const dx = bx - ax, dy = by - ay, dz = bz - az, u = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz || 1), 0, 1); if (Math.hypot(ax + dx * u - x, ay + dy * u - y, az + dz * u - z) < r) return true; } return false; }, st = (x, y, z) => hit(h, hb, x, y, z, 0.0105) || (c > 0.55 && zuF(x, y, z, 0.0185)), d1 = V(), d2 = V(), ri = (o, a, b, u) => o.set(-s * lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)).normalize(); let u1 = 0, u2 = 0; const z1 = G || c > 0.8 ? 1 : lerp(u0 * 0.8, 0.55, h.nah), z2 = z1;
    for (let u = 0; u <= z1 + 1e-3; u += 0.1) { ri(d1, T[0], T[1], u); if (st(P.x + d1.x * f.l1, P.y + d1.y * f.l1, P.z + d1.z * f.l1) || st(P.x + d1.x * f.l1 * 0.6, P.y + d1.y * f.l1 * 0.6, P.z + d1.z * f.l1 * 0.6)) break; u1 = u; } ri(d1, T[0], T[1], u1); const x = P.x + d1.x * f.l1, y = P.y + d1.y * f.l1, z = P.z + d1.z * f.l1;
    for (let u = 0; u <= z2 + 1e-3; u += 0.1) { ri(d2, [Math.abs(d1.x) * Math.sign(-s * d1.x), d1.y, d1.z], T[2], u); if (st(x + d2.x * f.l2, y + d2.y * f.l2, z + d2.z * f.l2) || st(x + d2.x * f.l2 * 0.5, y + d2.y * f.l2 * 0.5, z + d2.z * f.l2 * 0.5)) break; u2 = u; } ri(d2, [Math.abs(d1.x) * Math.sign(-s * d1.x), d1.y, d1.z], T[2], u2);
    const k = 1 - Math.exp(-dt * (h.box ? 20 : 11)), q = new Quaternion().setFromUnitVectors(V(0, -1, 0), d1).multiply(new Quaternion().setFromAxisAngle(V(0, 1, 0), s * 0.5 * (G || c > 0.55 ? 1 : 0.3))), e = d2.clone().applyQuaternion(q.clone().conjugate()), q2 = new Quaternion().setFromUnitVectors(V(0, -1, 0), e); f.a.quaternion.slerp(q, k); f.b.quaternion.slerp(q2, k);
  }
}
// Griffe: Fingerspreizung und Daumenweg (offen, Grundglied zu, Endglied zu) in Handkoordinaten [Richtung Handfläche, y, z]
const DAUMEN = [[0.18, -0.74, 0.64], [0.62, -0.74, 0.12], [0.2, -0.72, -0.66]], OFFEN = [0.35, -0.35, 0.86];
const GRIFF = { flasche: { spreiz: 0.03, d: [OFFEN, [0.98, -0.02, -0.1], [0.45, -0.88, -0.12]] }, apfel: { spreiz: 0.1, d: [OFFEN, [0.99, -0.05, 0.05], [0.6, -0.78, -0.1]] }, stein: { spreiz: 0.07, d: [OFFEN, [0.99, 0.02, 0.05], [0.5, -0.85, -0.1]] }, knueppel: { spreiz: 0, d: [OFFEN, [0.86, -0.46, -0.1], [0.1, -0.95, -0.3]] }, dolch: { spreiz: 0, d: [OFFEN, [0.75, -0.62, -0.1], [0.05, -0.95, -0.3]] }, schwert: { spreiz: 0, d: [OFFEN, [0.78, -0.6, -0.05], [0.05, -0.97, -0.25]] }, verbandskasten: { spreiz: 0, d: [OFFEN, [0.8, -0.2, -0.55], [0.3, -0.6, -0.7]] } };
// Abstand zur wirklichen Form dessen, was in der Hand liegt (q im Raum des Gegenstands)
function griffAbstand(b, q) {
  const k = b.kind; if (k === 'apfel') return q.length() - 0.042; if (k === 'stein') return Math.hypot(q.x / 1.08, q.y / 0.82, q.z) - b.half.x * 0.97; if (k === 'verbandskasten') { const x = Math.max(0, Math.abs(q.x) - 0.05), y = Math.max(0, Math.abs(q.y - 0.137) - 0.007), z = Math.max(0, Math.abs(q.z) - 0.011); return Math.hypot(x, y, z); }
  const [y0, y1, r0, r1] = k === 'flasche' ? [-0.115, 0.06, 0.0355, 0.034] : k === 'knueppel' ? [-0.28, 0.28, 0.019, 0.03] : k === 'dolch' ? [-0.095, 0.005, 0.013, 0.012] : [-0.31, -0.075, 0.0125, 0.0125], y = clamp(q.y, y0, y1), r = lerp(r0, r1, (y - y0) / (y1 - y0)); return Math.hypot(Math.max(0, Math.hypot(q.x, q.z) - r), q.y - y) || Math.hypot(q.x, q.z) - r;
}
// Griffstange an der Kiste
const hl = new Vector3(), handleShape = b => ({ dist(w, n) { const q = b.toLocal(w, hl), H = b.handles, sx = Math.sign(q.x) || 1; n.set(q.x - sx * H.x, q.y - H.y, q.z - clamp(q.z, -H.l, H.l)); const l = n.length() || 1e-6; n.multiplyScalar(1 / l).applyQuaternion(b.q); return l - H.r; } });
const arm0 = n => /^(uarm|farm|hand)/.test(n);
const PASSIVE = { uarm: 40, farm: 16, hand: 5 }, PASSIVE_D = { uarm: 14, farm: 18, hand: 20 }; // N·m/rad und 1/s eines lockeren Arms
const sgn = S => S === 'L' ? 1 : -1;
const mX = V(), mY = V(), mZ = V(), qm = [0, 0, 0, 0, 0, 0, 0, 0, 0];
function basis(X, dir, out) { // Knochen zeigt mit -Y entlang dir, Scharnierachse X
  mY.copy(dir).negate(); mX.copy(X).addScaledVector(mY, -X.dot(mY)).normalize(); mZ.crossVectors(mX, mY);
  const m00 = mX.x, m10 = mX.y, m20 = mX.z, m01 = mY.x, m11 = mY.y, m21 = mY.z, m02 = mZ.x, m12 = mZ.y, m22 = mZ.z, tr = m00 + m11 + m22;
  if (tr > 0) { const s = 0.5 / Math.sqrt(tr + 1); out.set((m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, 0.25 / s); }
  else if (m00 > m11 && m00 > m22) { const s = 2 * Math.sqrt(1 + m00 - m11 - m22); out.set(0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s); }
  else if (m11 > m22) { const s = 2 * Math.sqrt(1 + m11 - m00 - m22); out.set((m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s); }
  else { const s = 2 * Math.sqrt(1 + m22 - m00 - m11); out.set((m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s); }
}

export { OFF };
