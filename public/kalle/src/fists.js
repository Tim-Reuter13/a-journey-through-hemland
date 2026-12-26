// Faustkampf: Schläge, Tritte, Deckung, Auspendeln, Stoßen. Jeder Schlag beginnt im hinteren Fuß, geht über Hüfte und Schulter
// und endet in der Faust. Getroffen wird nur, was Faust oder Fuß in der Physik wirklich berühren: Unterarme davor sind Deckung.
import * as THREE from 'three';
import { angDiff } from './animator.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, lerp } = THREE.MathUtils, ss = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, R = Math.random, pick = a => a[(R() * a.length) | 0], rr = (a, b) => a + R() * (b - a), sg = S => S === 'L' ? 1 : -1, other = S => S === 'L' ? 'R' : 'L', UP = V(0, 1, 0);

// h: vordere (v) oder hintere (h) Hand; T: Ausholen, Schlag, Zurück; lad: Ladepunkt; bog: Bogen über diesen Versatz (x nach außen); ziel: Körperteil
// Maße in Metern vor dem Körper, x positiv = Seite der schlagenden Hand
export const SCHLAG = {
  jab: { n: 'Jab', h: 'v', T: [0.07, 0.13, 0.2], lad: [0.12, 1.4, 0.24], bog: [0, 0, 0], ziel: 'head', hip: [0.05, -0.12], tor: [0.1, -0.34], palm: [0, -1, 0], kraft: 0.8, reach: 0.91 },
  gerade: { n: 'Gerade', h: 'h', T: [0.13, 0.14, 0.24], lad: [0.14, 1.36, 0.1], bog: [0, 0, 0], ziel: 'head', hip: [-0.12, 0.36], tor: [-0.2, 0.56], palm: [0, -1, 0], kraft: 1.15, reach: 0.9 },
  haken: { n: 'Haken', h: 'v', T: [0.17, 0.16, 0.26], lad: [0.36, 1.34, 0.14], bog: [0.3, 0.05, 0.12], ziel: 'head', hip: [0.2, -0.3], tor: [0.42, -0.52], palm: [0, -0.5, -1], kraft: 1.2, reach: 0.75, seite: true },
  hakenR: { n: 'rechter Haken', h: 'h', T: [0.18, 0.17, 0.3], lad: [0.38, 1.34, 0.06], bog: [0.34, 0.08, 0.14], ziel: 'head', hip: [-0.2, 0.36], tor: [-0.34, 0.6], palm: [0, -0.5, -1], kraft: 1.25, reach: 0.75, seite: true },
  aufwaerts: { n: 'Aufwärtshaken', h: 'h', T: [0.17, 0.16, 0.28], lad: [0.17, 0.98, 0.16], bog: [0.02, -0.26, 0.12], ziel: 'head', hip: [-0.16, 0.34], tor: [-0.28, 0.44], palm: [0, 0, -1], kraft: 1.25, reach: 0.67, beuge: 0.18, tief: -0.09 },
  leber: { n: 'Körperhaken', h: 'v', T: [0.16, 0.16, 0.26], lad: [0.32, 1.02, 0.14], bog: [0.24, -0.06, 0.1], ziel: 'spine', hip: [0.18, -0.28], tor: [0.36, -0.46], palm: [0, -0.3, -1], kraft: 1.15, reach: 0.71, beuge: 0.3 },
  koerper: { n: 'Gerade zum Körper', h: 'h', T: [0.14, 0.15, 0.25], lad: [0.16, 1.1, 0.12], bog: [0, 0, 0], ziel: 'chest', hip: [-0.12, 0.34], tor: [-0.2, 0.5], palm: [0, -1, 0], kraft: 1.1, reach: 0.85, beuge: 0.26 } };
export const TRITT = {
  stoss: { n: 'Fußstoß', T: [0.24, 0.15, 0.32], lad: [0.12, 0.72, 0.28], bog: [0, 0.06, 0], ziel: 'spine', tor: [0.1, 0.1], lean: -0.2, pitch: -0.5, yaw: 0, reach: 0.92, kraft: 1 },
  low: { n: 'Lowkick', T: [0.2, 0.17, 0.32], lad: [0.36, 0.34, 0.06], bog: [0.36, 0.1, 0.2], ziel: 'thigh', tor: [-0.25, 0.4], lean: -0.06, pitch: 0.7, yaw: 1.0, reach: 0.84, kraft: 1 } };
const SERIE = [['jab'], ['jab', 'gerade'], ['jab', 'jab', 'gerade'], ['jab', 'gerade', 'haken'], ['gerade', 'haken'], ['jab', 'koerper'], ['leber', 'haken'], ['jab', 'hakenR'], ['jab', 'aufwaerts'], ['jab', 'gerade', 'low'], ['low'], ['stoss']];

export const Fists = {
  get bare() { return !this.armed && (this.npc.dmg.can('L') || this.npc.dmg.can('R')); },
  // Punkt der Welt in seinem Raum: vor ihm = +z, auf dem Boden = 0
  toMe(p) { const A = this.A; return p.clone().sub(V(A.pos.x, A.groundY, A.pos.z)).applyAxisAngle(UP, -A.yaw); },
  // Deckung: 'normal' Fäuste am Kinn, 'hoch' Unterarme vor dem Gesicht, 'l'/'r' eine Seite schützt die Schläfe, 'tief' Ellbogen an die Rippen
  deckung(art = 'normal', rate = 7) {
    const A = this.A, lead = A.duel ? (A.duel.lead > 0 ? 'L' : 'R') : 'L'; if (this.dArt === art && ['L', 'R'].every(S => !this.npc.dmg.can(S) || A.hands[S].tgt?.box || this.schlagS === S)) return; this.dArt = art;
    for (const S of ['L', 'R']) { if (!this.npc.dmg.can(S) || this.schlagS === S) continue; const s = sg(S), v = S === lead; const mued = clamp(this.puste * 0.6 + (this.wack || 0) * 0.35, 0, 1); let p = v ? [0.095, 0.29 - mued * 0.1, 0.29] : [0.08, 0.31 - mued * 0.1, 0.19], pole = [0.35, -1, 0.05];
      if (art === 'hoch') p = [0.065, 0.36, 0.24]; else if (art === 'tief') { p = [0.12, 0.1, 0.27]; pole = [0.25, -1, 0.15]; } else if ((art === 'l') === (S === 'L') && (art === 'l' || art === 'r')) { p = [0.15, 0.4, 0.13]; pole = [0.5, -0.8, 0.6]; } else if (art === 'l' || art === 'r') p = [0.07, 0.29, 0.26]; else if (art === 'stoss') { p = [0.16, 0.12, 0.3]; }
      this.hand(S, { box: 1, frame: 'chest', p: V(s * p[0], p[1], p[2]), n: V(-s, 0, -0.25), curl: 1.05, pole: V(s * pole[0], pole[1], pole[2]), speed: art === 'normal' ? 12 : 34 }, rate); }
  },
  frei() { this.dArt = null; this.schlagS = null; for (const S of ['L', 'R']) if (this.A.hands[S].tgt?.box) this.hand(S, null, 3); this.A.tritt = null; for (const f of this.A.feet) if (f.boxRaise) { f.raise = 0; f.boxRaise = 0; } },

  // ── Schlag ──
  *hieb(k, o = {}) {
    const A = this.A, n = this.npc, H = SCHLAG[k], foe = this.foe; this.stanceOn('R'); const lead = A.duel.lead > 0 ? 'L' : 'R', S = H.h === 'v' ? lead : other(lead); if (!n.dmg.can(S) || !foe) return false; const s = sg(S), m = A.duel.lead > 0 ? 1 : -1, h = n.B['hand' + S], slow = 1 + this.puste * 0.25 + clamp(n.totalPain, 0, 1.5) * 0.14 + (n.injury['uarm' + S] + n.injury['farm' + S]) * 0.3, q = o.kurz ? 0.75 : 1, T = [H.T[0] * q * slow, H.T[1] * slow, H.T[2] * slow], bg = H.beuge || 0;
    const F = this.phaseK = { k, faust: true, p: 'wind', t: n.phys.time, t0: n.phys.time, hit: T[0] + T[1], hoch: H.ziel, seite: H.seite ? (s > 0 ? 'r' : 'l') : 'm' }; this.schlagS = S; const P0 = this.toMe(h.p), P = P0.clone(), lad = V(s * H.lad[0], H.lad[1] - A.crouch * 0.3, H.lad[2]), aim = V(), W = V(), end = V(), fest = V(); let t = 0, blocked = false, getroffen = false, stop = 0;
    this.hand(S, { box: 1, fest: 1, frame: 'yaw', p: () => P, n: V(s * H.palm[0], H.palm[1], H.palm[2]), curl: 1.15, pole: V(s * (H.seite ? 0.95 : 0.45), H.seite ? -0.25 : -0.9, -0.2), speed: 60 }, 12); A.hands[S].w = Math.max(A.hands[S].w, 0.9); this.dArt = null; this.deckung('normal');
    A.duel.w = 22; this.body(H.hip[0] * m, H.tor[0] * m, -0.05, 0.12 + bg * 0.8, 0.04); const gap = () => Math.hypot(foe.B.chest.p.x - A.pos.x, foe.B.chest.p.z - A.pos.z), fwd = () => V(Math.sin(A.yaw), 0, Math.cos(A.yaw)); let sound = false;
    try {
      while (t < T[0] + T[1] + T[2] + 0.1) {
        if (n.state !== 'up' || !n.dmg.can(S)) return false; const g = gap(), b = foe.B[H.ziel], tp = foe.B.chest.p; A.wantYaw = Math.atan2(tp.x - A.pos.x, tp.z - A.pos.z); this.focus(() => foe.headPos, 0.3, 4);
        if (F.p === 'schlag' && t > T[0] + T[1] * 0.25) { aim.copy(this.toMe(fest)); } else { fest.copy(b.p); aim.copy(this.toMe(b.p)); } aim.y += H.tief || 0; if (H.ziel === 'head') aim.y -= 0.02; aim.y = clamp(aim.y, 0.5, 1.75); if (H.seite) aim.x += s * 0.03; { const d = V(aim.x, 0, aim.z).normalize(); aim.addScaledVector(d, H.seite ? 0.02 : -0.03); } if (o.dx) aim.x += o.dx;
        if (t < T[0]) { const u = ss(t / T[0]); P.lerpVectors(P0, lad, u); A.want.copy(fwd()).multiplyScalar(clamp((g - H.reach) * 7, -1.3, 1.9)); }
        else if (t < T[0] + T[1] + 0.07 && !stop) { if (F.p !== 'schlag') { F.p = 'schlag'; this.body(H.hip[1] * m, H.tor[1] * m, 0.09, 0.1 + bg, 0.12 + bg * 0.7); if (R() < 0.5) this.voice(pick(['uff', 'hm']), 0.4, 0.2); } if (!sound && t > T[0] + T[1] * 0.4) { sound = true; this.snd.swish(0.35 * H.kraft); }
          const u0 = (t - T[0]) / T[1], u = Math.pow(Math.min(1, u0), 1.7), c = V().lerpVectors(lad, aim, 0.5).add(V(s * H.bog[0], H.bog[1], H.bog[2])); P.set(0, 0, 0).addScaledVector(lad, (1 - u) * (1 - u)).addScaledVector(c, 2 * u * (1 - u)).addScaledVector(aim, u * u); if (u0 > 1) { const e = V().subVectors(aim, c).normalize(); P.addScaledVector(e, Math.min(0.12, (u0 - 1) * T[1] * 5)); } /* durchziehen */ end.copy(P); A.want.copy(fwd()).multiplyScalar(clamp((g - H.reach + 0.04) * 8, -1, 2)); }
        else { if (F.p !== 'zurück') { F.p = 'zurück'; W.copy(this.toMe(h.p)); this.body(H.hip[1] * 0.25 * m, H.tor[1] * 0.25 * m, 0, 0.12); stop = stop || t; } const u = ss((t - stop) / T[2]), gd = A.t.chest.p.clone().add(V(s * 0.11, 0.25, 0.28).applyQuaternion(A.t.chest.q)); P.lerpVectors(W, this.toMe(gd), u); A.want.multiplyScalar(0.8); if (u >= 1 || (o.combo && u > 0.45)) break; }
        // Kontakt aus dem letzten Physikschritt
        if (F.p === 'schlag' && t > T[0] + T[1] * 0.25 && !getroffen) for (const part of ['hand' + S, 'farm' + S]) { const c = n.B[part], by = c.impactBy; if (!by || by.human === undefined || by.human === c.human || !by.owner || c.impact < 1.4) continue; const deck = /hand|farm|uarm/.test(by.name); if (deck && blocked) continue; this.faustTrifft(by.owner, by, c, c.impact, H.kraft * (part.startsWith('farm') ? 0.6 : 1) * (blocked ? 0.45 : 1), 'faust', k); if (deck) { blocked = true; if (R() < 0.75) stop = t; } else { getroffen = true; stop = t; } break; }
        this.bounds(); t += this.dt; yield;
      }
    } finally { this.phaseK = null; this.schlagS = null; this.dArt = null; }
    this.puste = clamp(this.puste + 0.022, 0, 1); this.deckung('normal', 9); if (!o.combo) this.body(0, 0, 0, 0.12); return getroffen ? 'treffer' : blocked ? 'deckung' : 'daneben';
  },
  // ── Tritt ──
  *trittMit(k) {
    const A = this.A, n = this.npc, H = TRITT[k], foe = this.foe; this.stanceOn(this.armed || 'R'); const leadL = A.duel.lead > 0, S = leadL ? 'R' : 'L', s = sg(S), m = leadL ? 1 : -1, f = A.feet[S === 'L' ? 0 : 1], x = n.injury; if (!foe || A.limp[S] > 0.45 || A.limp[other(S)] > 0.45 || n.balance < 0.7) return false;
    for (let w = 0; w < 0.4 && !A.feet.every(q => q.planted); w += this.dt) { A.want.multiplyScalar(0.8); yield; }
    const slow = 1 + this.puste * 0.25, T = H.T.map(t => t * slow), F = this.phaseK = { k, faust: true, tritt: true, p: 'wind', t: n.phys.time, t0: n.phys.time, hit: T[0] + T[1], hoch: H.ziel, seite: 'm' }; const P0 = A.ankle(f).sub(V(A.pos.x, A.groundY, A.pos.z)).applyAxisAngle(UP, -A.yaw), lad = V(s * H.lad[0], H.lad[1], H.lad[2]), K = A.tritt = { S, p: P0.clone(), w: 1, pitch: 0, yaw: 0, kn: V(s * (H.yaw ? 0.9 : 0.12), 0.25, 1) }, aim = V(), W = V(); f.raise = 0.02; f.boxRaise = 1; let t = 0, stop = 0, hit = false; if (!this.armed) this.deckung('normal');
    this.body(0, H.tor[0] * m, -0.04, 0.1, H.lean * 0.4);
    try {
      while (t < T[0] + T[1] + T[2] + 0.08) {
        if (n.state !== 'up') return false; const o = foe.B[H.ziel === 'thigh' ? 'thigh' + (foe.anim.duel?.lead < 0 ? 'R' : 'L') : H.ziel]; const tp = foe.B.chest.p; A.wantYaw = Math.atan2(tp.x - A.pos.x, tp.z - A.pos.z); this.focus(() => foe.headPos, 0.3, 4); A.want.set(0, 0, 0);
        aim.copy(this.toMe(o.p)); if (k === 'stoss') { aim.y += 0.02; aim.z -= 0.05; } else { aim.y -= 0.04; aim.x += s * 0.02; aim.z += 0.06; } const L = 0.86, hp = V(s * 0.09, 0.9 - A.crouch * 0.3, 0), r = aim.clone().sub(hp); if (r.length() > L) aim.copy(hp).addScaledVector(r, L / r.length());
        if (t < T[0]) { const u = ss(t / T[0]); K.p.lerpVectors(P0, lad, u); K.pitch = H.pitch * u * 0.6; K.yaw = -s * 0.2 * u * (H.yaw ? 1 : 0); }
        else if (t < T[0] + T[1] + 0.06 && !stop) { if (F.p !== 'schlag') { F.p = 'schlag'; this.body(0.1 * m, H.tor[1] * m, 0.05, 0.06, H.lean); this.voice('uff', 0.5, 0.3); this.snd.swish(0.6); } const u = Math.pow(Math.min(1, (t - T[0]) / T[1]), 1.5), c = V().lerpVectors(lad, aim, 0.5).add(V(s * H.bog[0], H.bog[1], H.bog[2])); K.p.set(0, 0, 0).addScaledVector(lad, (1 - u) * (1 - u)).addScaledVector(c, 2 * u * (1 - u)).addScaledVector(aim, u * u); K.pitch = H.pitch; K.yaw = -s * -H.yaw * u; }
        else { if (F.p !== 'zurück') { F.p = 'zurück'; stop = stop || t; W.copy(this.toMe(n.B['foot' + S].p)); W.y = Math.max(W.y, 0.1); this.body(0, 0, 0, 0.12); } const u = ss((t - stop) / T[2]); const home = V(s * 0.135, 0.085, -0.235); K.p.lerpVectors(W, home, u); K.p.y += Math.sin(Math.PI * u) * 0.16; K.pitch = H.pitch * (1 - u); K.yaw *= 1 - u * 0.3; if (u >= 1) break; }
        if (F.p === 'schlag' && t > T[0] + T[1] * 0.2 && !hit) for (const part of ['foot' + S, 'shin' + S]) { const c = n.B[part], by = c.impactBy; if (!by || by.human === undefined || by.human === c.human || !by.owner || c.impact < 1.6) continue; this.faustTrifft(by.owner, by, c, c.impact, H.kraft, k, k); hit = true; stop = t; break; }
        t += this.dt; yield;
      }
    } finally { this.phaseK = null; A.tritt = null; f.raise = 0; f.boxRaise = 0; f.rs = 0; if (A.mode === 'stand') { const q = V(s * 0.135, 0, -0.235).applyAxisAngle(UP, A.yaw).add(A.pos); f.pos.set(q.x, this.W.phys?.heightAt?.(q.x, q.z, A.groundY + 0.5) ?? A.groundY, q.z); f.yaw = A.yaw + s * 0.7; f.planted = true; } }
    this.puste = clamp(this.puste + 0.05, 0, 1); this.body(0, 0, 0, 0.12); return hit ? 'treffer' : 'daneben';
  },
  // Beide Hände vor die Brust: wegstoßen, wenn es zu eng wird
  *stossen() {
    const A = this.A, n = this.npc, foe = this.foe; if (!foe || !n.dmg.can('L') || !n.dmg.can('R') || this.armed) return; this.deckung('stoss', 9); this.body(0, 0, -0.08, 0.16, 0.02); yield* this.wait(0.12); this.phaseK = { k: 'schubs', faust: true, p: 'schlag', t0: n.phys.time, hit: 0.12, hoch: 'chest', seite: 'm' }; this.body(0, 0, 0.1, 0.1, 0.2); let done = false;
    for (const S of ['L', 'R']) this.hand(S, { box: 1, fest: 1, frame: 'chest', p: V(sg(S) * 0.13, 0.05, 0.52), n: V(0, 0, 1), curl: 0.1, pole: V(sg(S), -0.7, -0.2), speed: 24 }, 12);
    for (let t = 0; t < 0.24; t += this.dt) { A.want.set(Math.sin(A.yaw), 0, Math.cos(A.yaw)).multiplyScalar(1.1); if (!done) for (const S of ['L', 'R']) { const c = n.B['hand' + S], by = c.impactBy; if (by?.owner && by.human !== c.human && c.impact > 0.5) { done = true; const J = V(Math.sin(A.yaw), 0, Math.cos(A.yaw)).multiplyScalar(rr(62, 84)); by.owner.hit('chest', c.p.clone(), J, 0.02, 'schubs'); this.snd.slap(0.8); break; } } yield; }
    this.phaseK = null; this.dArt = null; this.deckung('normal'); this.body(0, 0, 0, 0.12); A.want.set(0, 0, 0);
  },
  // Wirkung eines Treffers aus der echten Aufprallgeschwindigkeit
  faustTrifft(o, b, mine, v, kraft, art, k) {
    const A = this.A, part = b.name, deck = /hand|farm|uarm/.test(part), kopf = part === 'head', bein = /thigh|shin|foot/.test(part); v = Math.min(v, 13); const dir = mine.v.clone(); if (dir.length() < 1) dir.set(Math.sin(A.yaw), 0, Math.cos(A.yaw)); dir.normalize(); const pt = mine.impactP.clone();
    let sev, J; if (art === 'stoss') { sev = deck ? 0.05 : clamp(v * 0.026, 0.05, 0.3); J = clamp(v * 9, 30, 85) * kraft; } else if (art === 'low') { sev = clamp(v * (bein ? 0.044 : 0.03), 0.06, 0.42) * kraft; J = v * 2.2; } else { sev = (deck ? 0.008 : kopf ? 0.045 : bein ? 0.02 : 0.034) * v * kraft; J = (deck ? 1.2 : kopf ? 1.05 : 2) * v * kraft; }
    const f0 = V(0, 0, 1).applyQuaternion(o.B.chest.q); if (!deck && o.brain.guard > 0 && kopf) sev *= 0.8; const D = dir.clone(); if (art !== 'aufwaerts') D.y *= 0.4;
    const w = o.hit(part, pt, D.multiplyScalar(J), sev, art === 'stoss' ? 'schubs' : 'schlag'); this.snd[deck ? 'slap' : 'punch'](deck ? 0.6 : undefined); this.hitThis = (this.hitThis || 0) + 1; o.brain.getroffen?.(this.npc, part, sev, v, deck); this.trefferLog?.push([k, part, +v.toFixed(1), +sev.toFixed(2)]); return w;
  },
  // Was ein Treffer mit ihm macht: Kopf fliegt mit, Benommenheit sammelt sich, irgendwann gehen die Lichter aus
  getroffen(by, part, sev, v, deck) {
    const n = this.npc, A = this.A; if (deck || n.out) return; if (part === 'head') { this.wack = (this.wack || 0) + sev * (sev > 0.42 ? 1.35 : 0.8); this.blink(2); if (this.wack > 1.45 || (sev > 0.52 && R() < 0.35)) { this.wack = 0.7; n.knockout(rr(2.6, 5), 'k.o.'); return; } if (sev > 0.34) { A.shoved = Math.max(A.shoved || 0, 0.25); n.balance = Math.max(0.35, n.balance - 0.12); if (!this.wankt && this.wack > 0.95) this.wankt = rr(0.7, 1.3); } } else if (part === 'spine' || part === 'chest') { this.puste = clamp(this.puste + sev * 0.35, 0, 1); if (sev > 0.32 && part === 'spine') { this.gekruemmt = 0.55; this.voice('uff', 1, 0.8); } }
  },

  // ── Ausweichen und Decken ──
  *abwehr(fk, foe, react) {
    const A = this.A, n = this.npc, eta = () => fk.t0 + fk.hit - n.phys.time; for (let t = 0; t < react; t += this.dt) yield; if (this.foe !== foe || n.state !== 'up') return false; const back = v => { A.want.set(-Math.sin(A.yaw), 0, -Math.cos(A.yaw)).multiplyScalar(v); this.bounds(); }, bein = fk.hoch === 'thigh', tief = fk.hoch === 'spine' || fk.hoch === 'chest', r = R(), g = this.koennen; let art;
    if (fk.tritt) art = r < 0.65 ? 'zurück' : bein ? 'nichts' : 'tief'; else if (eta() < 0.07) art = tief ? 'tief' : 'hoch'; else if (r < 0.18 + g * 0.16 && !tief) art = 'pendeln'; else if (r < 0.34 + g * 0.16) art = 'zurück'; else art = tief ? 'tief' : fk.seite === 'm' ? 'hoch' : fk.seite;
    if (art === 'nichts') return false; this.guard = 0; const lat = pick([-1, 1]);
    if (art === 'pendeln') { this.log = 'pendelt aus'; A.torsoT.set(0.22, lat * 0.12, -lat * 0.32); A.crouch0 = 0.36; for (let t = 0; t < 0.12 || (eta() > -0.08 && t < 0.5); t += this.dt) yield; }
    else if (art === 'zurück') { this.log = 'weicht aus'; this.body(0, 0, -0.1, 0.16, -0.12); for (let t = 0; t < 0.18 || (eta() > -0.05 && t < 0.5); t += this.dt) { back(1.9); yield; } }
    else { this.log = 'deckt sich'; this.guard = 1; this.deckung(art, 20); this.body(0, art === 'l' ? 0.12 : art === 'r' ? -0.12 : 0, -0.05, art === 'tief' ? 0.24 : 0.18, 0.16); for (let t = 0; t < 0.14 || (eta() > -0.1 && t < 0.55); t += this.dt) { back(0.25); yield; } }
    this.guard = 0; A.want.set(0, 0, 0); this.deckung('normal', 9); this.body(0, 0, 0, 0.12); return art;
  },

  // ── Der Kampf ──
  *boxen() {
    const A = this.A, n = this.npc, foe = this.foe, me = this.role; if (!foe) return; if (this.armed) { yield* this.lower(); if (this.armed) n.release(this.armed); this.sw = null; } this.wantSword = false; this.sw = null; let seen = null, pT = rr(0.5, 1.5), side = pick([-1, 1]), sT = 1, plan = 'abtasten', dist = 1.28, wasDown = false; this.taunt = this.taunt || n.phys.time; this.say(me === 'feind' ? pick(['Fäuste hoch.', 'Ohne Schwert? Gern.', 'Na komm.']) : pick(['Okay… Fäuste.', 'Du willst es so.', 'Komm her!']), 1.6, 2);
    try {
      while (this.alive(foe) && this.foe === foe && this.faust) {
        const fo = foe.brain, o = foe.B.chest.p, d = V(o.x - A.pos.x, 0, o.z - A.pos.z), l = d.length() || 1; d.multiplyScalar(1 / l); const lat = V(d.z, 0, -d.x), down = foe.state !== 'up' || foe.out, facing = Math.abs(angDiff(Math.atan2(d.x, d.z), A.yaw)) < 0.5; A.wantYaw = Math.atan2(d.x, d.z); this.focus(() => foe.headPos, 0.4, 4); this.log = 'boxt'; this.wack = Math.max(0, (this.wack || 0) - this.dt * 0.045);
        if (!n.dmg.can('L') && !n.dmg.can('R')) { yield* this.flee(o); return; }
        if (fo.gibtAuf) { this.frei(); yield* this.spare(foe); return; }
        if (down) { // auf Liegende schlägt er nicht ein: zurücktreten und warten
          if (!wasDown) { wasDown = true; fo.kos = (fo.kos || 0) + 1; if (R() < 0.8) this.say(me === 'feind' ? pick(['Bleib liegen.', 'Schon müde?', 'Steh auf!']) : pick(['Bleib unten!', 'Ist gut jetzt!', 'Hast du genug?']), 1.8, 3); } this.deckung('tief', 4); this.body(0, 0, 0, 0.05, 0.03); A.want.copy(d).multiplyScalar(l < 1.9 ? -0.8 : 0); this.bounds(); if (fo.kos >= 3 || !foe.dmg.canStand) { this.frei(); yield* this.spare(foe); this.foe = null; return; } yield; continue; }
        if (wasDown) { wasDown = false; pT = rr(0.8, 1.6); }
        if (l > 1.2 && this.ernstF() > (me === 'feind' ? 2.1 : 1.8) && R() < this.dt * 1.2) { this.frei(); yield* this.kapituliere(foe); return; }
        if (l > 2.7) { this.stanceOff(); this.frei(); A.torsoT.set(0.05, 0, 0); A.crouch0 = 0; A.turnRate = 5; A.want.copy(d).multiplyScalar(l > 4.5 ? this.speed(true) * 0.75 : 1.5); this.bounds(); yield; continue; }
        const D = this.stanceOn('R'); D.w = 16; A.turnRate = 5; this.deckung('normal'); pT -= this.dt; if ((sT -= this.dt) < 0) { sT = rr(0.7, 1.8); side = R() < 0.25 ? 0 : pick([-1, 1]); }
        if (this.wankt > 0) { this.wankt -= this.dt; this.log = 'wankt'; this.deckung('hoch'); this.body(0, 0.1 * Math.sin(n.phys.time * 3), -0.06, 0.2, 0.12); A.want.copy(d).multiplyScalar(-0.9).addScaledVector(lat, side * 0.5); this.bounds(); yield; continue; } this.wankt = 0;
        if (this.gekruemmt > 0) { this.gekruemmt -= this.dt; this.log = 'schnappt nach Luft'; this.deckung('tief'); this.body(0, 0, -0.08, 0.22, 0.42); A.want.copy(d).multiplyScalar(-0.8); this.bounds(); yield; continue; }
        // Sieht er etwas kommen?
        const fk = fo.phaseK; if (fk && fk !== seen && fk.p !== 'zurück' && l < 1.7 && facing) { seen = fk; const c = clamp(0.46 + this.koennen * 0.5 - this.puste * 0.25 - (this.wack || 0) * 0.14, 0.12, 0.85); if (R() < c) { const art = yield* this.abwehr(fk, foe, rr(0.02, 0.08)); if (art && R() < 0.3 + this.koennen * 0.4 && this.foe === foe && foe.state === 'up') { this.log = 'kontert'; yield* this.serie(art === 'pendeln' ? pick([['leber', 'haken'], ['aufwaerts'], ['haken']]) : pick([['gerade'], ['jab', 'gerade'], ['gerade', 'haken']]), true); pT = rr(0.4, 1.1); } continue; } }
        if (l < 0.72 && R() < this.dt * 4) { this.log = 'stößt ihn weg'; yield* this.stossen(); pT = rr(0.3, 0.8); continue; }
        if (plan === 'abtasten') { dist = 1.3 + 0.1 * Math.sin(n.phys.time * 1.1 + sg(me === 'feind' ? 'L' : 'R')); if (pT < 0) plan = 'vor'; } else { dist = 0.93; if (l < 1.24 && facing) { yield* this.serie(null); plan = 'abtasten'; pT = rr(0.35, 1.5) * lerp(1.2, 0.75, this.mut) + this.puste * 0.8; for (let t = 0; t < 0.5 && Math.hypot(o.x - A.pos.x, o.z - A.pos.z) < 1.25; t += this.dt) { if (t > 0.2 && fo.phaseK && fo.phaseK.p === 'wind') break; A.want.copy(d).multiplyScalar(-1.7).addScaledVector(lat, side * 0.5); this.bounds(); yield; } continue; } if (pT < -2.2) { plan = 'abtasten'; pT = rr(0.3, 0.9); } }
        const v = clamp((l - dist) * 4, -1.8, 1.3); A.want.copy(d).multiplyScalar(Math.abs(l - dist) < 0.06 ? 0 : v).addScaledVector(lat, side * (plan === 'abtasten' ? 0.5 : 0.15)); this.bounds(); this.body(0, 0, 0, 0.12, 0.09);
        if (n.phys.time - this.taunt > 8 && l > 1.2) { this.taunt = n.phys.time + rr(0, 5); this.say(me === 'feind' ? pick(['Komm schon!', 'Mehr hast du nicht?', 'Das kitzelt.']) : pick(['Lass gut sein!', 'Na los!', 'Ich fall nicht um!']), 1.6, 1); }
        yield;
      }
    } finally { this.phaseK = null; this.guard = 0; this.frei(); A.want.set(0, 0, 0); } this.stanceOff(); if (!this.alive(foe)) yield* this.victory(foe);
  },
  ernstF() { const n = this.npc; return this.ernst() + (this.kos || 0) * 0.5 + (this.wack || 0) * 0.35 + clamp(n.totalPain, 0, 3) * 0.2; },
  *serie(L, konter) {
    const foe = this.foe, A = this.A; if (!L) { const m = this.puste > 0.65 ? 1 : 3, w = SERIE.filter(s => s.length <= m); L = pick(w); if (R() < 0.12 + (foe.anim.limp.L + foe.anim.limp.R) * 0.2) L = ['low']; }
    for (let i = 0; i < L.length; i++) { const k = L[i]; if (!this.alive(foe) || foe.state !== 'up' || this.npc.state !== 'up' || this.wankt > 0) return; const g = Math.hypot(foe.B.chest.p.x - A.pos.x, foe.B.chest.p.z - A.pos.z); if (g > 1.45) return; if (TRITT[k]) { if (g < 0.74) { yield* this.stossen(); return; } yield* this.trittMit(k); } else yield* this.hieb(k, { kurz: i > 0 || konter, combo: i < L.length - 1 && !TRITT[L[i + 1]] }); }
  },
};
