// Erzeugt pro Physikschritt die Wunschhaltung: prozeduraler Gang mit fest stehenden Füßen,
// Zwei-Knochen-IK, Schichten für Atmung/Gewicht/Blick/Gesten. Das Ragdoll folgt ihr mit Muskelkraft.
import { Vector3, Quaternion, Euler, MathUtils } from 'three';
import { BONES, J, LEN, NAMES } from './human.js';
import { rotVec, limitRel } from './physics.js';

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), clamp = MathUtils.clamp, lerp = MathUtils.lerp;
const ss = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const Y = V(0, 1, 0), E = new Euler(), TAU = Math.PI * 2;
export const qe = (x, y, z, o = 'YXZ') => new Quaternion().setFromEuler(E.set(x, y, z, o));
export const qy = a => new Quaternion().setFromAxisAngle(Y, a);
export const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
// weiches 1D-Rauschen für lebendige Kleinbewegungen
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
export const noise = (t, seed = 0) => { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return lerp(hash(i + seed * 57.3), hash(i + 1 + seed * 57.3), u) * 2 - 1; };
const PAR = { spine: 'pelvis', chest: 'spine', head: 'chest' };
for (const S of ['L', 'R']) Object.assign(PAR, { ['uarm' + S]: 'chest', ['farm' + S]: 'uarm' + S, ['hand' + S]: 'farm' + S, ['thigh' + S]: 'pelvis', ['shin' + S]: 'thigh' + S, ['foot' + S]: 'shin' + S });
const JN = { spine: 'waist', chest: 'chest', head: 'neck' };
for (const S of ['L', 'R']) Object.assign(JN, { ['uarm' + S]: 'sh' + S, ['farm' + S]: 'el' + S, ['hand' + S]: 'wr' + S, ['thigh' + S]: 'hip' + S, ['shin' + S]: 'kn' + S, ['foot' + S]: 'an' + S });
export { PAR };
const OFF = {}; // Gelenk relativ zum Eltern- und Kindschwerpunkt
for (const n in PAR) OFF[n] = { a: J[JN[n]].clone().sub(BONES[PAR[n]].c), b: BONES[n].c.clone().sub(J[JN[n]]) };

const KEYDEF = { p: [0, 0.95, 0], pr: [0, 0, 0], c: [0, 0, 0], h: [0, 0], fl: [0.1, 0, 0, 0], fr: [-0.1, 0, 0, 0], hl: [0.27, 0.8, 0.02], hr: [-0.27, 0.8, 0.02], hw: [0, 0], kl: [0.15, 0, 1], kr: [-0.15, 0, 1], el: [0.5, -0.3, -1], er: [-0.5, -0.3, -1], cu: [0.35, 0.35], gc: [0, 0] };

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
  }
  mkHand(s) { return { s, S: s > 0 ? 'L' : 'R', tgt: null, w: 0, wT: 0, rate: 3.2, loc: V(s * 0.25, -0.5, 0.1), pole: V(s * 0.5, -0.4, -1), n: null, curl: 0.35, curlT: 0.35, twist: 0, speed: 9 }; }

  // ── Handziele: {frame:'world'|Knochen|'yaw', p, n (Handflächenrichtung), pole, curl}
  setHand(S, tgt, rate = 3.2) { const h = this.hands[S]; if (tgt) { if (h.w < 0.02) h.fresh = true; h.tgt = tgt; h.wT = 1; h.rate = tgt.speed >= 20 ? rate : Math.min(rate, 4.2); } else { h.wT = 0; h.rate = Math.min(h.rate, 2.8); } } // beim Loslassen bleibt das alte Ziel, bis das Gewicht ausgeblendet ist
  freeHands() { this.setHand('L', null); this.setHand('R', null); }

  setMode(m, fade = 0.3) {
    if (this.mode === m && m !== 'keys') return;
    for (const n of NAMES) this.snap[n].copy(this.t[n].q); this.snapP = this.t.pelvis.p.clone();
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
    return this.keys = { frame: { pos: frame.pos.clone(), yaw: frame.yaw }, keys, time: 0, speed: o.speed || 1, done: false, end: keys[keys.length - 1].t, ev: 0, onEvent: o.onEvent, cur: null };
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

  startSwing(f, dur) { f.planted = false; f.sw = 0; f.dur = dur; f.from.copy(f.pos); f.fromYaw = f.yaw; f.fromPitch = f.pitch; }
  plant(f) { f.planted = true; f.lift = 0; f.pos.y = this.world.heightAt(f.pos.x, f.pos.z, this.groundY + 0.5); if (this.onStep) this.onStep(f, this.vel.length()); }
  // Füße neu unter den Körper setzen
  resetFeet(pos, yaw, local) {
    this.pos.copy(pos); this.yaw = this.wantYaw = yaw; this.vel.set(0, 0, 0); this.want.set(0, 0, 0); this.groundY = this.world.heightAt(pos.x, pos.z, pos.y + 0.4); this.pos.y = this.groundY; this.phase = 0; this.moving = false;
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
    this.torso.lerp(this.torsoT, k6); this.headAdd.lerp(this.headAddT, k6);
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
        t['thigh' + S].p.copy(OFF['thigh' + S].b).applyQuaternion(t['thigh' + S].q).add(hip);
        const kn = OFF['shin' + S].a.clone().applyQuaternion(t['thigh' + S].q).add(t['thigh' + S].p); t['shin' + S].p.copy(OFF['shin' + S].b).applyQuaternion(t['shin' + S].q).add(kn);
        const an = OFF['foot' + S].a.clone().applyQuaternion(t['shin' + S].q).add(t['shin' + S].p); t['foot' + S].q.copy(F.q); t['foot' + S].p.copy(OFF['foot' + S].b).applyQuaternion(F.q).add(an);
      }
      relOf('thigh' + S); relOf('shin' + S); relOf('foot' + S);
    }
    // Arme: erst der, auf den eventuell die andere Hand greift
    const first = this.hands.L.tgt && /arm|hand/.test(this.hands.L.tgt.frame || '') ? 'R' : 'L';
    for (const S of [first, first === 'L' ? 'R' : 'L']) this.arm(S, dt, O, br, chain, relOf);

    // Überblendung beim Moduswechsel
    if (this.fade > 0) {
      this.fadeT += dt; const u = ss(this.fadeT / this.fade);
      if (u >= 1) this.fade = 0; else if (!real) {
        for (const n of NAMES) t[n].q.slerpQuaternions(this.snap[n], t[n].q.clone(), u);
        t.pelvis.p.lerpVectors(this.snapP, t.pelvis.p.clone(), u);
        for (const n of NAMES) if (PAR[n]) relOf(n);
      }
    }
    this.shrugS = lerp(this.shrugS || 0, this.shrug + this.tense * 0.018 + br * 0.004 * bd - this.slump * 0.012, k9);
    for (const S of ['L', 'R']) { const j = this.rag.joints['uarm' + S]; j.la.copy(j.la0); j.la.y += this.shrugS; }
    this.drive(dt); this.fingers(dt);
  }

  // ── Stehen, Gehen, Rennen, Taumeln ──
  stand(dt, O, br) {
    const T = this.time, W = this.world, want = this.want;
    const dv = V().subVectors(want, this.vel); dv.y = 0; this.stagger = lerp(this.stagger, Math.max(0, dv.length() - 1.3), 0.2);
    this.shoved = Math.max(0, (this.shoved || 0) - dt); const am = this.accel * (0.35 + 0.65 * this.ctrl) * (this.shoved > 0 ? 0.42 : 1), l = dv.length(); if (l > 1e-4) this.vel.addScaledVector(dv, Math.min(1, am * dt / l)); this.accV = (this.accV || V()).lerp(dv.multiplyScalar(l > 1e-4 ? Math.min(am, l / dt) / l : 0), 0.12);
    this.vel.y = 0; const sp = this.vel.length(), wants = want.length();
    if (sp < 0.03 && wants < 0.01) this.vel.set(0, 0, 0);
    this.pos.addScaledVector(this.vel, dt);
    const dy = angDiff(this.wantYaw, this.yaw), tr = this.turnRate * (sp > 0.3 ? 1 : 0.55), turn = clamp(dy * 6, -tr, tr); this.yaw += clamp(turn * dt, -Math.abs(dy), Math.abs(dy)); this.yawRate = turn;
    const Ry = qy(this.yaw), fwd = V(0, 0, 1).applyQuaternion(Ry), loc = V().copy(this.vel).applyQuaternion(Ry.clone().conjugate());
    const run = ss((sp - 1.9) / 1.3), stag = clamp(this.stagger / 1.2, 0, 1), amp = clamp(sp / 1.25, 0, 1.25), fw = sp > 0.05 ? loc.z / sp : 1;
    this.run = run;
    const stride = (0.55 + 0.6 * sp) * (1 - 0.3 * stag) * (1 - 0.18 * this.slump), freq = clamp(sp / stride, 0.7, 2.2), stance = lerp(0.61, 0.4, run);
    const wasMoving = this.moving; this.moving = sp > 0.12 || wants > 0.05;
    if (this.moving && !wasMoving) { // mit dem hinteren Fuß losgehen
      const d = this.feet.map(f => V().subVectors(f.pos, this.pos).dot(this.vel.lengthSq() > 0.01 ? this.vel : want)); this.phase = d[0] < d[1] ? stance - 0.02 : (stance - 0.02 + 0.5) % 1;
    }
    const lm = this.limp.L > this.limp.R ? 'L' : 'R', lv = this.limp[lm];
    let ground = 0;
    if (this.moving) {
      const pb = (this.phase + (lm === 'R' ? 0.5 : 0)) % 1; const warp = lv > 0.05 ? (pb < stance ? 1 + 0.9 * lv : 1 - 0.3 * lv) : 1;
      this.phase = (this.phase + dt * freq * warp) % 1;
      for (const f of this.feet) {
        const ph = (this.phase + (f.s < 0 ? 0.5 : 0)) % 1, swD = (1 - stance) / freq, stD = stance / freq;
        if (ph < stance) { if (!f.planted) this.plant(f); f.u = ph / stance; } else {
          if (f.planted) this.startSwing(f, swD);
          f.sw = clamp((ph - stance) / (1 - stance), 0, 1); f.timed = false;
          const rem = (1 - f.sw) * swD, off = V(f.s * lerp(0.085, 0.05, run) * (1 + stag * 0.7), 0, 0).applyAxisAngle(Y, this.yaw + this.yawRate * rem * 0.8);
          f.to.copy(this.pos).addScaledVector(this.vel, rem + stD * 0.46).add(off); f.to.y = W.heightAt(f.to.x, f.to.z, this.groundY + 0.5); f.toYaw = this.yaw + this.yawRate * rem * 0.5 + f.s * 0.09;
        }
      }
    } else { // im Stand: Füße nur nachsetzen, wenn sie falsch stehen
      const err = this.feet.map(f => { const h = V(f.s * (0.1 + this.tense * 0.03), 0, f.s * this.weightT * 0.05).applyAxisAngle(Y, this.yaw).add(this.pos); f.home = h; return Math.hypot(h.x - f.pos.x, h.z - f.pos.z) + Math.abs(angDiff(this.yaw + f.s * 0.14, f.yaw)) * 0.22; });
      const busy = this.feet.some(f => !f.planted);
      if (!busy) { const i = err[0] > err[1] ? 0 : 1, f = this.feet[i]; if (err[i] > 0.115 && !f.raise) { this.startSwing(f, 0.36 - 0.1 * stag); f.timed = true; } }
      for (const f of this.feet) if (!f.planted) {
        f.sw += dt / (f.timed ? f.dur : 0.32); f.to.copy(f.home); f.to.y = W.heightAt(f.to.x, f.to.z, this.groundY + 0.5); f.toYaw = this.yaw + f.s * 0.14; if (f.sw >= 1) { f.pos.copy(f.to); f.yaw = f.toYaw; this.plant(f); }
      } else f.u = 0.4;
    }
    const a2 = amp * Math.max(0, fw);
    for (const f of this.feet) {
      f.rs = f.air ? f.raise : lerp(f.rs || 0, f.raise || 0, 1 - Math.exp(-dt * 13));
      if (!f.planted) {
        const u = f.sw, e = ss(u); f.pos.lerpVectors(f.from, f.to, e); const up = f.to.y - f.from.y; f.pos.y = lerp(f.from.y, f.to.y, up > 0.05 ? ss(u * 1.9) : e);
        f.lift = Math.sin(Math.PI * Math.pow(u, 0.8)) * (0.045 + 0.05 * amp + 0.13 * run + Math.abs(up) * 0.25) * (1 - 0.5 * this.slump); f.yaw = f.fromYaw + angDiff(f.toYaw, f.fromYaw) * e;
        f.pitch = lerp(f.fromPitch || 0, 0, ss(u * 1.6)) + (u > 0.55 ? -0.3 * a2 * ss((u - 0.55) / 0.45) * (1 - run * 0.7) : 0) + run * 0.5 * Math.sin(Math.PI * u) * a2;
      } else if (this.moving) { const u = f.u; f.pitch = u < 0.16 ? -0.3 * a2 * (1 - run * 0.7) * (1 - u / 0.16) : u > 0.52 ? ss((u - 0.52) / 0.48) * (0.62 + 0.25 * run) * a2 * (1 - 0.6 * this.limp[f.S]) : 0; }
      else f.pitch += (0 - f.pitch) * 0.2;
      ground += f.pos.y;
    }
    const gy = W.heightAt(this.pos.x, this.pos.z, this.groundY + 0.5); this.groundY += (Math.min(gy, ground / 2 + 0.12) - this.groundY) * (1 - Math.exp(-dt * 7)); this.pos.y = this.groundY;

    // Becken
    const mb = this.moveBlend += ((this.moving ? 1 : 0) - this.moveBlend) * (1 - Math.exp(-dt * 7)), ph = this.phase * TAU, m = mb * amp;
    this.weightTimer -= dt; if (this.weightTimer < 0 && !this.moving) { this.weightTimer = 3 + Math.random() * 7; this.weightT = [0, 1, -1, 0.7, -0.7][Math.random() * 5 | 0] * (1 - this.tense * 0.7); }
    let wt = this.weightT; if (lv > 0.1 && !this.moving) wt = (lm === 'L' ? -1 : 1) * Math.max(Math.abs(wt), lv); if (this.feet[0].raise) wt = -1.5; else if (this.feet[1].raise) wt = 1.5;
    this.weight += (wt * (1 - mb) - this.weight) * (1 - Math.exp(-dt * 2.6));
    const wg = this.weight, mid = (stance / 2) * TAU, lat = Math.cos(ph - mid), sway = this.sway * (1 - mb);
    const off = V(lat * 0.024 * m * (1 - run * 0.6) + wg * 0.055 + noise(T * 0.55, 11) * 0.008 * sway, 0, noise(T * 0.6, 12) * 0.009 * sway - this.torso.x * 0.1 * (1 - mb));
    const bob = lerp(-Math.cos(2 * ph) * 0.017, Math.cos(2 * (ph - mid)) * -0.035, run) * m;
    const pl = lm === 'L' ? this.phase : (this.phase + 0.5) % 1, dip = lv * m * (pl < stance ? Math.sin(Math.PI * pl / stance) : 0);
    O.P.copy(off).applyQuaternion(Ry).add(this.pos); O.P.y = this.groundY + 0.953 + bob - 0.02 * run - this.crouch * 0.42 - this.slump * 0.012 - Math.abs(wg) * 0.012 - dip * 0.05 - stag * 0.06 + br * 0.002;
    this.lean.lerp(V(clamp(this.accV.x * 0.045, -0.35, 0.35), 0, clamp(this.accV.z * 0.045, -0.35, 0.35)), 1 - Math.exp(-dt * 7));
    const ll = this.lean.clone().applyQuaternion(Ry.clone().conjugate());
    const pit = 0.02 + ll.z * 0.6 + (0.03 * sp + run * 0.1) * Math.max(0, fw) + this.crouch * 0.25, roll = lat * 0.045 * m * (1 + this.swagger) + wg * 0.07 + dip * 0.12 * (lm === 'L' ? -1 : 1);
    O.Qp.copy(Ry).multiply(qe(pit, -Math.cos(ph) * 0.1 * m * (1 + this.swagger), roll - ll.x * 0.5));
    for (let i = 0; i < 2; i++) for (const f of this.feet) { // Reichweite der Beine einhalten
      if (!f.planted) continue; const hip = OFF['thigh' + f.S].a.clone().applyQuaternion(O.Qp).add(O.P), an = this.ankle(f), hz = Math.hypot(hip.x - an.x, hip.z - an.z), mx = 0.838, v = Math.sqrt(Math.max(0.05, mx * mx - hz * hz)); if (hip.y - an.y > v) O.P.y -= hip.y - an.y - v;
    }
    O.sp.set(pit * -0.2 + this.crouch * 0.25 + ll.z * 0.25, Math.cos(ph) * 0.1 * m, -roll * 0.55 - ll.x * 0.2); O.ch.set(this.crouch * 0.2 + ll.z * 0.25, Math.cos(ph) * 0.13 * m * (1 + run * 0.4), -roll * 0.5 - ll.x * 0.2 + noise(T * 0.4, 14) * 0.012 * sway);
    O.hd.set(-pit * 0.6 - this.crouch * 0.4, -Math.cos(ph) * 0.1 * m, 0);
    for (const f of this.feet) O.feet[f.S] = { p: this.ankle(f), q: qe(f.pitch, f.yaw, 0), yaw: f.yaw, pole: V(f.s * (0.1 + this.crouch * 0.4), 0, 1).applyAxisAngle(Y, this.yaw + clamp(angDiff(f.yaw, this.yaw), -0.7, 0.7) * 0.75) };
    // Armpendel
    const c = Math.cos(ph), aS = (0.3 + 0.28 * run) * m * Math.max(0.25, fw), wind = stag;
    for (const f of this.feet) {
      const s = f.s, sw = s * c * aS, n = noise(T * 0.5, 20 + s);
      O.arm[f.S] = { x: sw - 0.04 + n * 0.03 + this.slump * -0.06 + wind * Math.sin(T * 9 + s) * 0.9, z: 0.09 + this.tense * 0.1 + run * 0.12 + wind * 1.0 + (this.balArms || 0) * (0.75 + 0.12 * Math.sin(T * 3.1 + s)) + Math.abs(n) * 0.02, y: 0.12, e: 0.2 + 0.1 * m + run * 1.15 + this.tense * 0.35 + Math.max(0, -sw) * 0.7 + wind * 0.6 + noise(T * 0.4, 30 + s) * 0.05, w: 0.05 };
    }
  }
  ankle(f) { // Knöchel aus Fußposition, Abrollwinkel und Hub
    const p = f.pitch, pz = p > 0 ? 0.118 : -0.075, dy = 0.085, dz = -pz, c = Math.cos(p), s = Math.sin(p);
    return V(0, dy * c - dz * s, pz + dy * s + dz * c).applyAxisAngle(Y, f.yaw).add(f.pos).add(V(0, f.lift + (f.rs || 0), 0)).add(V(0, Math.abs(f.kick || 0) * 0.16, 0)).addScaledVector(V(0, 0, 1).applyAxisAngle(Y, f.yaw), (f.rs || 0) * 0.35 + (f.kick || 0) * 0.5);
  }

  keyed(dt, O) {
    const K = this.keys; K.time = Math.min(K.end, K.time + dt * K.speed); if (K.time >= K.end) K.done = true;
    while (K.ev < K.keys.length && K.keys[K.ev].t <= K.time) { const e = K.keys[K.ev++].ev; if (e && K.onEvent) K.onEvent(e); }
    const P = K.cur = this.evalKeys(K), R = qy(K.frame.yaw), wd = a => V(a[0], a[1], a[2]).applyQuaternion(R).add(K.frame.pos);
    O.P.copy(wd(P.p)); O.Qp.copy(R).multiply(qe(...P.pr)); O.sp.set(P.c[0] * 0.5, P.c[1] * 0.5, P.c[2] * 0.5); O.ch.copy(O.sp); O.hd.set(P.h[0], P.h[1], 0);
    for (const f of this.feet) {
      const a = P[f.S === 'L' ? 'fl' : 'fr'], g = { ...f, pitch: a[3], yaw: 0, lift: 0, raise: 0, rs: 0, kick: 0, pos: V(a[0], a[1], a[2]) }; const an = this.ankle(g).applyQuaternion(R).add(K.frame.pos);
      O.feet[f.S] = { p: an, q: R.clone().multiply(qe(a[3], f.s * 0.1, 0)), pole: V(...P[f.S === 'L' ? 'kl' : 'kr']).applyQuaternion(R) };
      const i = f.s > 0 ? 0 : 1; O.arm[f.S] = { x: -0.1, z: 0.12, y: 0.1, e: 0.3, w: 0, key: P.hw[i] > 0.01 ? { p: wd(P[i ? 'hr' : 'hl']), w: P.hw[i], pole: V(...P[i ? 'er' : 'el']).applyQuaternion(R), curl: P.cu[i] } : null };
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
    let tgt = null, w = 0, pole = null, n = null;
    if (a.key && h.w < 0.99) { tgt = a.key.p; w = a.key.w; pole = a.key.pole; h.curlT = a.key.curl; }
    const base = t.chest, sh = OFF[U].a.clone().applyQuaternion(base.q).add(base.p);
    const qi = base.q.clone().conjugate();
    if (h.tgt && h.w > 0) {
      const g = h.tgt, fr = g.frame, P = typeof g.p === 'function' ? g.p() : g.p; let wp;
      if (!fr || fr === 'world') wp = P.clone(); else if (fr === 'yaw') wp = P.clone().applyAxisAngle(Y, this.yaw).add(V(this.pos.x, this.groundY, this.pos.z)); else wp = P.clone().applyQuaternion(t[fr].q).add(t[fr].p);
      if (g.osc) wp.addScaledVector(g.osc.d.clone().applyQuaternion(fr && t[fr] ? t[fr].q : base.q), Math.sin(this.time * g.osc.f) * g.osc.a);
      if (g.n) n = g.n.clone().applyQuaternion(fr === 'yaw' ? qy(this.yaw) : t[fr] ? t[fr].q : new Quaternion());
      const lc = wp.sub(sh).applyQuaternion(qi); if (h.fresh) { h.loc.copy(lc); h.fresh = false; } if (h.wT) h.loc.lerp(lc, 1 - Math.exp(-dt * (g.speed || h.speed))); // beim Loslassen nicht mehr hinterherlaufen
      const wt = clearBody(h.loc.clone().add(OFF[U].a), s).applyQuaternion(base.q).add(base.p), wp2 = (g.pole || V(s * 0.6, -0.5, -0.7)).clone().applyQuaternion(base.q), e = ss(h.w);
      if (tgt) { wt.lerpVectors(tgt, wt.clone(), e); wp2.lerp(pole, 1 - e); w = lerp(w, 1, e); } else w = e;
      tgt = wt; pole = wp2; if (h.wT) h.curlT = g.curl ?? 0.3; else h.curlT = 0.32;
    } else if (!a.key) { h.curlT = 0.32 + this.tense * 0.4; h.fresh = true; }
    if (tgt && w > 0.001) {
      // Hand auf einem Bogen um die Schulter von der Ruhehaltung zum Ziel führen; so bleibt der Ellbogen immer ein Scharnier
      const pu = V(0, 0, -1).applyQuaternion(fkU), a0 = V(0, -LEN.ua, 0).applyQuaternion(fkU).add(V(0, -LEN.fa - LEN.ha, 0).applyQuaternion(fkF)), b0 = V().subVectors(tgt, sh), ra = a0.length(), rb = b0.length() || 1e-3, r = lerp(ra, rb, w);
      a0.multiplyScalar(1 / ra); b0.multiplyScalar(1 / rb); const an = Math.acos(clamp(a0.dot(b0), -1, 1)), out = V(s * 0.35, 0, 1).applyQuaternion(base.q).normalize(), m = V().copy(a0).multiplyScalar(1 - w).addScaledVector(b0, w).addScaledVector(out, Math.sin(Math.PI * w) * clamp((an - 0.7) * 0.5, 0, 0.9)).normalize();
      const goal = V().copy(sh).addScaledVector(m, r); if (w < 0.999) goal.copy(clearBody(goal.sub(base.p).applyQuaternion(qi), s).applyQuaternion(base.q).add(base.p));
      const pl = pole.clone().normalize().multiplyScalar(w).addScaledVector(pu, 1 - w).normalize().applyQuaternion(qi); if (h.pn > 0) h.poleS.lerp(pl, 1 - Math.exp(-dt * 16)); else (h.poleS = h.poleS || V()).copy(pl); h.pn = 1;
      this.ik(sh, goal, LEN.ua, LEN.fa + LEN.ha, h.poleS.clone().applyQuaternion(base.q), 1, t[U].q, t[F].q);
      if (n) { // Handfläche zur Zielrichtung drehen (nur um die Unterarmachse)
        const ln = n.applyQuaternion(t[F].q.clone().conjugate()), pn = V(-s, 0, 0); if (Math.hypot(ln.x, ln.z) > 0.25) { tw = clamp(Math.atan2(ln.z * -pn.x, ln.x * pn.x), -1.9, 1.9); if (Math.abs(tw - h.twist) > 2.4) tw = h.twist; } else tw = h.twist;
        tw = lerp(0.25 * s, tw, w);
      } else tw = 0.3 * s;
    } else h.pn = 0;
    h.twist += (tw - h.twist) * (1 - Math.exp(-dt * 10));
    t[U].p.copy(OFF[U].b).applyQuaternion(t[U].q).add(sh); const el = OFF[F].a.clone().applyQuaternion(t[U].q).add(t[U].p);
    t[F].q.multiply(new Quaternion().setFromAxisAngle(Y, h.twist * 0.55)); t[F].p.copy(OFF[F].b).applyQuaternion(t[F].q).add(el);
    chain(H, qe(0, h.twist * 0.45, (h.tgt?.bend || 0) * -s * h.w)); relOf(U); relOf(F); relOf(H);
    h.curl += (h.curlT - h.curl) * (1 - Math.exp(-dt * 12));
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

  drive(dt) { // Ziele an Solver übergeben
    this.world.selfOn = this.mode === 'limp';
    // aufrecht weicht die Animation dem eigenen Körper aus, schlaff übernimmt die Kollision
    const B = this.B, t = this.t, c = this.mode === 'limp' ? 0 : this.ctrl, idt = 1 / dt, keys = this.mode === 'keys', q = new Quaternion();
    for (const n of NAMES) {
      const b = B[n], x = t[n], s = this.str[n] * this.tone; b.tp1.copy(x.p); b.tq1.copy(x.q);
      if (b.tp0.distanceToSquared(b.tp1) > 0.16) { b.tp0.copy(b.tp1); b.tq0.copy(b.tq1); }
      b.tv.subVectors(b.tp1, b.tp0).multiplyScalar(idt); rotVec(q.copy(b.tq1).multiply(b.tq0.clone().conjugate()), b.tw).multiplyScalar(idt);
      let gp = 0, gr = 0;
      if (c > 0.01) {
        const S = n.slice(-1);
        if (n === 'pelvis') { gp = 26; gr = 24; } else if (n === 'chest') { gp = 14; gr = 20; } else if (n === 'spine') { gp = 14; gr = 14; } else if (n === 'head') { gp = 8; gr = 16; }
        else if (n.startsWith('foot')) { gp = 34; gr = 26; } else if (n.startsWith('thigh') || n.startsWith('shin')) { gp = 16; gr = 16; } else { gp = 10; gr = 10; if (this.keys?.contact && this.keys.contact[S === 'L' ? 0 : 1] > 0.5 && n.startsWith('hand')) gp = 34; }
        const k = Math.sqrt(c * (0.15 + 0.85 * s)); gp *= k; gr *= k; b.amax = (n === 'pelvis' || n.startsWith('foot') ? 130 : 90) * (0.2 + 0.8 * c * s); b.almax = 700 * (0.15 + 0.85 * c * s);
      }
      b.gp = gp; b.gr = gr; b.gscale = 1 - c * (keys ? 1 : 0.92);
      const j = this.rag.joints[n];
      if (j) { j.r0.copy(j.r1); j.r1.copy(this.rel[n]); if (j.r0.dot(j.r1) < 0) j.r1.set(-j.r1.x, -j.r1.y, -j.r1.z, -j.r1.w); j.k = j.k0 * s * (c > 0 ? 1 : 0.5) + 0.5; j.maxT = j.maxT0 * (0.03 + s * (c > 0 ? 1 : 0.55)); j.damp = lerp(4, j.damp0, s); j.follow = s > 0.3 ? 1 : 0; }
    }
  }

  fingers(dt) {
    for (const f of this.human.fingers) {
      const h = this.hands[f.S], s = h.s, c = h.curl, n = noise(this.time * 0.6, 40 + (f.i === 'T' ? 5 : f.i) + s) * 0.07;
      if (f.i === 'T') { f.a.rotation.set(-0.6 + c * 0.35, 0, -s * (0.1 + c * 0.75)); f.b.rotation.z = -s * c * 0.8; }
      else { const k = c * (1 + (f.i - 1.5) * 0.09) + n; f.a.rotation.z = -s * k * 1.35; f.b.rotation.z = -s * k * 1.5; f.a.rotation.x = (1 - Math.min(1, c * 1.6)) * (f.i - 1.5) * 0.09; }
    }
  }
}

// Handweg um den eigenen Rumpf herumführen (Brustraum): Ziele im Körper werden nach außen geschoben
function clearBody(p, s) {
  const e = (cx, cy, cz, rx, ry, rz) => { const a = (p.x - cx) / rx, b = (p.y - cy) / ry, c = (p.z - cz) / rz, d = a * a + b * b + c * c; if (d < 1) { const k = 1 / Math.sqrt(Math.max(d, 1e-4)); if (d < 1e-3) p.set(cx, cy, cz + rz); else p.set(cx + (p.x - cx) * k, cy + (p.y - cy) * (1 + (k - 1) * 0.25), cz + (p.z - cz) * k); } };
  e(0, -0.17, 0.0, 0.195, 0.4, 0.15); return p;
}
const mX = V(), mY = V(), mZ = V(), qm = [0, 0, 0, 0, 0, 0, 0, 0, 0];
function basis(X, dir, out) { // Knochen zeigt mit -Y entlang dir, Scharnierachse X
  mY.copy(dir).negate(); mX.copy(X).addScaledVector(mY, -X.dot(mY)).normalize(); mZ.crossVectors(mX, mY);
  const m00 = mX.x, m10 = mX.y, m20 = mX.z, m01 = mY.x, m11 = mY.y, m21 = mY.z, m02 = mZ.x, m12 = mZ.y, m22 = mZ.z, tr = m00 + m11 + m22;
  if (tr > 0) { const s = 0.5 / Math.sqrt(tr + 1); out.set((m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, 0.25 / s); }
  else if (m00 > m11 && m00 > m22) { const s = 2 * Math.sqrt(1 + m00 - m11 - m22); out.set(0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s); }
  else if (m11 > m22) { const s = 2 * Math.sqrt(1 + m11 - m00 - m22); out.set((m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s); }
  else { const s = 2 * Math.sqrt(1 + m22 - m00 - m11); out.set((m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s); }
}
