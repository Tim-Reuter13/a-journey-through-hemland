// Schadensmodell: Haut, Muskeln, Knochen, Organe, Kreislauf – und das Abtrennen von Körperteilen.
// Jeder Röhrenknochen besteht aus zwei Hälften (n und n+'x'). Gebrochen knickt die untere Hälfte ab, durchtrennt bekommt sie
// einen eigenen Physikkörper. Das Mesh wird dabei wirklich an der Schnittebene geteilt und mit einer Schnittfläche verschlossen.
import * as THREE from 'three';
import { Body } from './physics.js';
import { BONES, NAMES, J } from './human.js';
import { ATTR } from './koerper.js';
import { PAR } from './animator.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, lerp } = THREE.MathUtils, R = Math.random, pick = a => a[(R() * a.length) | 0];
const kind = n => n.replace(/x$/, '').replace(/[LR]$/, ''), SEG = /^(uarm|farm|thigh|shin)[LR]$/, KID = { uarm: 'farm', farm: 'hand', thigh: 'shin', shin: 'foot' };

export const KNOCHEN = { head: 'Schädel', chest: 'Rippen', spine: 'Wirbelsäule', pelvis: 'Becken', uarm: 'Oberarm', farm: 'Unterarm', hand: 'Hand', thigh: 'Oberschenkel', shin: 'Schienbein', foot: 'Fuß' };
const HART = { head: 1.05, chest: 0.85, spine: 1.35, pelvis: 1.4, uarm: 0.95, farm: 0.75, hand: 0.6, thigh: 1.35, shin: 0.95, foot: 0.85 };
// Schnittarbeit, die ein Körperteil ganz durchtrennt
const ZAEH = { neck: 1.1, uarm: 1.0, farm: 0.75, hand: 0.6, thigh: 1.7, shin: 1.05, foot: 0.8, waist: 2.7 };
const s1 = S => S === 'L' ? 1 : -1;
// Organe: Knochenraum des Trägers, Mitte und Halbachsen
export const ORGANE = [
  ['hirn', 'Gehirn', 'head', [0, 0.045, -0.012], [0.058, 0.05, 0.074], 0xd9a0a0], ['luftroehre', 'Luftröhre', 'head', [0, -0.128, 0.026], [0.012, 0.05, 0.012], 0xe6c9c0],
  ['halsL', 'linke Halsschlagader', 'head', [0.03, -0.12, 0.012], [0.008, 0.055, 0.008], 0xd22a20], ['halsR', 'rechte Halsschlagader', 'head', [-0.03, -0.12, 0.012], [0.008, 0.055, 0.008], 0xd22a20],
  ['herz', 'Herz', 'chest', [0.022, -0.015, 0.045], [0.042, 0.052, 0.038], 0xb3201f], ['lungeL', 'linke Lunge', 'chest', [0.082, 0.012, -0.005], [0.05, 0.1, 0.07], 0xe09a94], ['lungeR', 'rechte Lunge', 'chest', [-0.08, 0.012, -0.005], [0.054, 0.1, 0.07], 0xe09a94],
  ['leber', 'Leber', 'spine', [-0.055, 0.058, 0.03], [0.078, 0.04, 0.052], 0x7c2a22], ['magen', 'Magen', 'spine', [0.055, 0.048, 0.035], [0.05, 0.04, 0.038], 0xd98f7a], ['milz', 'Milz', 'spine', [0.105, 0.05, -0.03], [0.022, 0.034, 0.03], 0x6e2440],
  ['niereL', 'linke Niere', 'spine', [0.055, 0.0, -0.058], [0.024, 0.042, 0.02], 0x8a3328], ['niereR', 'rechte Niere', 'spine', [-0.055, -0.005, -0.058], [0.024, 0.042, 0.02], 0x8a3328], ['darm', 'Darm', 'spine', [0, -0.055, 0.035], [0.105, 0.055, 0.055], 0xe0a08c],
  ['blase', 'Blase', 'pelvis', [0, 0.0, 0.045], [0.034, 0.03, 0.03], 0xe3c06a]];
for (const S of ['L', 'R']) ORGANE.push(['bein' + S, (S === 'L' ? 'linke' : 'rechte') + ' Beinschlagader', 'thigh' + S, [-s1(S) * 0.022, 0.07, 0.02], [0.01, 0.13, 0.01], 0xd22a20], ['arm' + S, (S === 'L' ? 'linke' : 'rechte') + ' Armschlagader', 'uarm' + S, [-s1(S) * 0.02, -0.01, 0], [0.008, 0.12, 0.008], 0xd22a20]);
export const boneName = n => { const k = kind(n), m = n.match(/([LR])x?$/); const t = KNOCHEN[k]; return m ? (/Hand$/.test(t) ? (m[1] === 'L' ? 'linke ' : 'rechte ') : /Schien/.test(t) ? (m[1] === 'L' ? 'linkes ' : 'rechtes ') : (m[1] === 'L' ? 'linker ' : 'rechter ')) + t : t; };

const v0 = V(), v1 = V(), v2 = V(), q0 = new THREE.Quaternion();
const segEll = (a, d, L, c, r, pad) => { // Strecke gegen Ellipsoid
  const x = (a.x - c[0]) / (r[0] + pad), y = (a.y - c[1]) / (r[1] + pad), z = (a.z - c[2]) / (r[2] + pad), u = d.x / (r[0] + pad), v = d.y / (r[1] + pad), w = d.z / (r[2] + pad), A = u * u + v * v + w * w, t = clamp(-(x * u + y * v + z * w) / A, 0, L); return (x + u * t) ** 2 + (y + v * t) ** 2 + (z + w * t) ** 2 < 1; };

export class Damage {
  constructor(npc) {
    this.n = npc; this.H = npc.human; this.B = npc.B; const g = this.H.mesh.geometry; this.orig = {}; for (const k in g.attributes) this.orig[k] = g.attributes[k]; this.voll0 = g.userData.voll; this.X = {}; this.save = {}; this.reset(true);
  }
  reset(first) {
    const n = this.n, B = this.B, js = n.rag.joints; this.frac = {}; this.cutE = {}; this.kink = {}; this.org = {}; this.lost = new Set(); this.pieces = 1; this.fresh = 0;
    for (const m of NAMES) { this.frac[m] = 0; this.cutE[m] = 0; } for (const o of ORGANE) this.org[o[0]] = 1;
    this.o2 = 1; this.hr = 72; this.phase = 0; this.press = 1; this.arrest = 0; this.inner = 0; this.coughT = 3; this.cuts = []; this.extra = []; this.dead = false; this.why = ''; this.ptQ = [];
    if (!first) {
      this.H.kleider?.neu(); n.rinn?.neu(); const g = this.H.mesh.geometry; if (g.attributes.position !== this.orig.position || this.painted) { g.dispose(); for (const k in this.orig) g.setAttribute(k, this.orig[k]); g.userData.voll = this.voll0; this.H.neuIndex(); this.orig.aBl.array.fill(0); this.orig.aBl.needsUpdate = true; this.painted = false; }
      for (const k in this.X) { const b = this.X[k]; b.enabled = false; b.used = false; } for (const k in js) { const j = js[k]; j.ab = false; j.off = !n.active; j.a = B[PAR[k]]; j.la.copy(j.la0); } for (const m in this.save) { const s = this.save[m], b = B[m]; b.spheres = s.sp; b.im = s.im; b.ii.copy(s.ii); b.mass = s.m; } this.save = {};
      for (const m of NAMES) { B[m].lost = false; B[m].piece = 0; } for (const m in this.X) this.X[m].piece = 0; n.anim.noHand = { L: false, R: false }; if (this.xg) this.xrayColors();
    }
  }
  body(m) { const x = m.endsWith('x'), k = x ? m.slice(0, -1) : m; return x && this.X[m]?.used ? this.X[m] : this.B[k]; }
  get neck() { return !this.lost.has('head'); }
  has(m) { return !this.lost.has(m); }
  broken(m) { return this.frac[m] >= 1; }
  can(S) { return ['uarm', 'farm', 'hand'].every(k => this.has(k + S) && !this.broken(k + S)) && !this.cuts.some(c => c.mid === 'uarm' + S || c.mid === 'farm' + S); }
  leg(S) { return ['thigh', 'shin', 'foot'].every(k => this.has(k + S)) && !this.broken('thigh' + S) && !this.broken('shin' + S) && !this.cuts.some(c => c.mid === 'thigh' + S || c.mid === 'shin' + S); }
  get canStand() { return !this.dead && this.leg('L') && this.leg('R') && !this.broken('spine') && !this.broken('pelvis') && this.has('pelvis') && this.has('spine'); }
  get numb() { return this.broken('spine') || !this.has('spine'); } // Beine ohne Gefühl

  // ── Treffer ──
  hurt(bone, pt, sev, kindOf, dir) { // stumpf, Schuss oder nur Schmerz
    if (kindOf === 'schmerz' || this.lost.has(bone)) return; const k = kind(bone);
    if (kindOf === 'schuss') { this.track(bone, pt, dir, 0.42, 0.011, 0.75, true); return; }
    if (kindOf === 'schnitt' || kindOf === 'stich') return;
    const st = Math.max(0, sev - 0.3) * (kindOf === 'sturz' ? 1.25 : 1); this.crack(bone, st / HART[k], dir); if (k === 'spine' && sev > 0.55) this.organ(pick(['leber', 'milz', 'magen', 'darm']), (sev - 0.45) * 0.6); if (k === 'chest' && sev > 0.7) this.organ(pt.clone().sub(this.B.chest.p).dot(v0.set(1, 0, 0).applyQuaternion(this.B.chest.q)) > 0 ? 'lungeL' : 'lungeR', (sev - 0.6) * 0.5); if (k === 'head' && sev > 0.6) this.organ('hirn', (sev - 0.55) * 0.4);
  }
  // Wundkanal durch den Körper: welche Organe, welche Knochen?
  track(bone, pt, dir, L, pad, dmg, bullet) {
    const n = this.n, d = v0.copy(dir).normalize().clone(); let out = null;
    for (const m of bullet ? NAMES : [bone]) { const b = this.B[m]; if (this.lost.has(m)) continue; const qi = q0.copy(b.q).conjugate().clone(), a = pt.clone().sub(b.p).applyQuaternion(qi), e = d.clone().applyQuaternion(qi); if (a.clone().addScaledVector(e, clamp(-a.dot(e), 0, L)).length() > b.radius + 0.05) continue;
      for (const o of ORGANE) if (o[2] === m && segEll(a, e, L, o[3], o[4], pad)) this.organ(o[0], dmg * (0.7 + R() * 0.6));
      if (m !== bone) continue; const t = clamp(-(a.x * e.x + a.z * e.z) / (e.x * e.x + e.z * e.z + 1e-6), 0, L), mx = Math.hypot(a.x + e.x * t, a.z + e.z * t), k = kind(m); if (SEG.test(m) ? mx < 0.026 : k === 'chest' ? R() < 0.6 : k === 'spine' || k === 'pelvis' ? mx < 0.03 : true) this.crack(m, bullet ? (SEG.test(m) ? 1.1 : k === 'chest' ? 0.55 : 0.8) : 0.25, d);
      if (bullet) { const r = /chest|spine|pelvis/.test(m) ? 0.24 : m === 'head' ? 0.18 : 0.1; out = pt.clone().addScaledVector(d, r); } }
    if (out && !this.dead) { const b = this.B[bone]; n.addWound(bone, b.toLocal(out, V()), 0.7, 'schuss', 0.9); } return out;
  }
  crack(bone, x, dir) {
    if (x <= 0) return; const f = this.frac, was = f[bone]; f[bone] = Math.min(1.5, was + x); const n = this.n; if (was < 1 && f[bone] >= 1) {
      n.sound.crack(1); n.anim.shoved = 0; const k = kind(bone); if (SEG.test(bone)) { const b = this.B[bone], l = v0.copy(dir || V(0, 0, 1)).applyQuaternion(q0.copy(b.q).conjugate()); this.kink[bone] = { x: 0, z: 0, vx: -l.z * 9, vz: l.x * 9, bx: -l.z * 0.22, bz: l.x * 0.22 }; }
      if (k === 'chest') this.organ(pick(['lungeL', 'lungeR']), 0.35 + R() * 0.3); if (k === 'head') this.organ('hirn', 0.3 + R() * 0.3); if (k === 'pelvis') this.inner += 0.004; n.shock = Math.min(1.5, n.shock + 0.5); n.pain[bone] = Math.min(1.6, n.pain[bone] + 0.7); n.injury[bone] = 1; n.brain.broke(bone); if (!this.canStand && n.state !== 'falling' && n.state !== 'down') n.fall('bruch'); this.hands();
    } else if (was < 0.5 && f[bone] >= 0.5) n.sound.crack(0.4);
    if (this.xg) this.xrayColors();
  }
  hands() { for (const S of ['L', 'R']) { const no = !this.can(S); if (no && !this.n.anim.noHand[S]) { this.n.release(S); this.n.anim.noHand[S] = true; this.n.anim.setHand(S, null); this.n.anim.hands[S].w = 0; this.n.brain.claim[S] = null; } if (no && this.n.carry) this.n.dropCarry(); } }
  organ(k, x) {
    if (x <= 0) return; const was = this.org[k]; this.org[k] = Math.max(0, was - x); const n = this.n, h = this.org[k]; if (this.xg) this.xrayColors();
    if (k === 'hirn') { if (h < 0.3) this.die('Gehirn zerstört'); else if (h < 0.75 && was >= 0.75) n.knockout(4 + (1 - h) * 9, 'k.o.'); } if (was > 0.6 && h <= 0.6) n.brain.organHit?.(k);
  }
  die(why) { if (this.dead) return; const n = this.n; this.dead = true; this.why = why; n.out = true; n.stun = 1e9; n.fall('tot'); n.dropAll(); n.brain.onDeath(why); }

  // ── Kreislauf ──
  update(dt) {
    const n = this.n, O = this.org, B = this.B, E = n.brain.emo; this.fresh = Math.max(0, this.fresh - dt);
    const pump = this.dead ? 0 : clamp(O.herz * 1.6, 0, 1), lung = (O.lungeL + O.lungeR) / 2 * (0.15 + 0.85 * O.luftroehre) * (1 - 0.97 * (n.wuerge || 0)) * (1 - 0.22 * (n.last || 0)), loss = 1 - n.blood;
    if (O.herz < 0.12) this.arrest += dt; const want = this.dead || O.herz < 0.12 ? 0 : (68 + loss * 150 + clamp(n.totalPain, 0, 1.2) * 22 + n.brain.puste * 65 + E.angst * 25) * (n.blood < 0.42 ? n.blood / 0.42 : 1); this.hr += (want - this.hr) * (1 - Math.exp(-dt * (this.dead ? 0.7 : 0.9)));
    this.phase += dt * this.hr / 60; const beat = this.phase % 1; this.pulse = this.hr > 8 ? Math.exp(-beat * 5) : 0; this.press = clamp(n.blood * 1.35 - 0.3, 0, 1) * pump * (this.hr > 8 ? 1 : 0);
    // Blutverlust: offene Adern spritzen im Takt des Herzens, Organe bluten nach innen
    let art = 0; for (const [k, r] of [['halsL', 0.06], ['halsR', 0.06], ['beinL', 0.045], ['beinR', 0.045], ['armL', 0.02], ['armR', 0.02]]) { const o = ORGANE.find(o => o[0] === k); if (O[k] > 0.55 || this.lost.has(o[2])) continue; const w = this.artW(o, k); if (w && w.band) { art += r * 0.04; continue; } const f = (1 - O[k]) * r; art += f; if (w) w.art = Math.max(w.art || 0, f / 0.045); }
    for (const w of n.wounds) if (w.stump) { w.flow = Math.max(w.flow * (1 - dt * 0.025), w.flow0 * 0.3); art += w.flow * (w.band ? 0.04 : 1); w.art = w.band ? 0 : w.flow / 0.045; }
    this.inner = clamp(this.inner, 0, 0.03); const inn = (1 - O.leber) * 0.007 + (1 - O.milz) * 0.007 + (1 - O.niereL) * 0.003 + (1 - O.niereR) * 0.003 + (1 - O.darm) * 0.0018 + (1 - O.magen) * 0.0015 + (1 - O.herz) * 0.02 + (2 - O.lungeL - O.lungeR) * 0.0016 + this.inner; this.rate = (art + inn) * this.press; n.blood = Math.max(0, n.blood - this.rate * dt);
    if (!this.dead) {
      const sup = this.unterW ? 0 : lung * clamp(this.press * 1.7, 0, 1); this.o2 = clamp(this.o2 + (sup > 0.42 ? (sup - 0.3) * 0.25 : (sup - 0.42) * 0.22) * dt, 0, 1); if (lung < 0.85) n.brain.puste = Math.max(n.brain.puste, clamp((1 - lung) * 0.85, 0, 0.9));
      if (this.o2 < 0.3 && !n.out) n.knockout(6, 'Luftnot'); if (this.o2 <= 0.01) this.die(O.herz < 0.12 ? 'Herz getroffen' : this.unterW ? 'ertrunken' : n.wuerge > 0.3 ? 'erwürgt' : lung < 0.42 ? 'erstickt' : 'verblutet'); if (n.blood < 0.3) this.die('verblutet');
      if ((O.lungeL < 0.7 || O.lungeR < 0.7 || O.luftroehre < 0.6 || O.magen < 0.5) && !n.out && (this.coughT -= dt) < 0) { this.coughT = 2.2 + R() * 3.5; this.cough(); }
      if (this.numb && n.state === 'up') n.fall('gelähmt');
    }
    for (const m of NAMES) { const k = kind(m); B[m].weak = this.dead ? 0.05 : /thigh|shin|foot/.test(k) && this.numb ? 0.02 : this.broken(m) && k !== 'chest' && k !== 'head' ? 0.18 : 1; } this.spill(dt); this.kinks(dt); if (this.ptQ.length) for (let i = 0; i < 2 && this.ptQ.length; i++) this.paint(...this.ptQ.shift());
  }
  artW(o, k) { let w = this.n.wounds.find(w => w.ader === k); if (!w) { const c = this.B[o[2]].toWorld(V(...o[3]), V()); w = this.n.wounds.filter(w => w.bone === o[2] && !w.stump && w.kind !== 'schmerz').sort((a, b) => a.local.distanceTo(V(...o[3])) - b.local.distanceTo(V(...o[3])))[0]; if (w) w.ader = k; } return w; }
  cough() { const n = this.n, h = this.B.head; n.brain.voice('uff', 0.8, 0.8); n.brain.say(pick(['*hust*', '*röchel*', '*keuch*']), 1, 1); const f = V(0, -0.1, 1).normalize().applyQuaternion(h.q), p = h.toWorld(V(0, -0.082, 0.1), V()); n.fx.spray(p, f, 7, 1.7, 0.25, 0.006); this.stain('head', V(0, -0.095, 0.085), 0.03, 0.7); n.anim.torsoV.x += 2.2; }
  spill(dt) { // Austritt an jeder offenen Wunde
    const n = this.n, fx = n.fx; if (!fx.blood) return; for (const L of [n.wounds, this.extra]) for (const w of L) {
      const a = w.lostW ? w.flow : (w.art || 0) * this.press; if (w.lostW) { w.flow *= 1 - dt * 0.55; if (w.flow < 0.03) continue; } if (a < 0.02) continue; const b = w.body || this.B[w.bone], p = b.toWorld(w.local, V()), nw = v1.copy(w.nl || w.n).applyQuaternion(b.q).clone(), pv = b.velAt(p, V());
      const jet = w.lostW ? 0.25 : 0.12 + 0.88 * this.pulse; w.acc = (w.acc || 0) + dt * (30 + 150 * Math.min(1.3, a)) * jet; const sp = (0.35 + 2.3 * Math.sqrt(Math.min(1.4, a)) * jet); while (w.acc > 1) { w.acc -= 1; const c = w.rad ? V(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(w.rad) : V(); fx.drop(p.clone().add(c.addScaledVector(nw, -c.dot(nw))), nw.clone().multiplyScalar(sp * (0.8 + R() * 0.35)).add(V((R() - 0.5) * 0.35, (R() - 0.3) * 0.35, (R() - 0.5) * 0.35)).add(pv), 0.0055 + 0.0045 * R()); }
      if ((w.pt = (w.pt || 0) - dt) < 0 && !w.lostW) { w.pt = 0.35; this.stain(w.bone, w.local.clone().addScaledVector(w.n, -0.01), 0.06, 0.25); const gy = n.phys.heightAt(p.x, p.z, p.y + 0.05); if (p.y - gy < 0.28) fx.pool(p.x + (R() - 0.5) * 0.05, p.z + (R() - 0.5) * 0.05, gy, 0.055 + 0.05 * Math.min(1, a)); }
    }
  }
  kinks(dt) { // gebrochene Knochen: untere Hälfte schlackert mit der Schwerkraft
    for (const m in this.kink) { const k = this.kink[m], b = this.B[m], g = v0.set(0, -1, 0).applyQuaternion(q0.copy(b.q).conjugate()), kid = KID[kind(m)] + m.slice(-1), c = this.B[kid], rv = v1.copy(c.v).sub(b.v).applyQuaternion(q0).multiplyScalar(0.05), tx = clamp(k.bx - g.z * 0.34 - rv.z, -0.6, 0.6), tz = clamp(k.bz + g.x * 0.34 + rv.x, -0.6, 0.6); k.vx += ((tx - k.x) * 210 - k.vx * 9) * dt; k.vz += ((tz - k.z) * 210 - k.vz * 9) * dt; k.x += k.vx * dt; k.z += k.vz * dt; (k.q = k.q || new THREE.Quaternion()).setFromEuler(new THREE.Euler(k.x, 0, k.z)); const j = this.n.rag.joints[kid]; if (!j.off && j.a === b) j.la.copy(j.la0).applyQuaternion(k.q); }
  }

  // ── Klinge ──
  // m: Knochen (oder n+'x'), pt: Weltpunkt, v: Klingenbewegung, blade: Klingenrichtung, E: Schnittarbeit
  blade(m, pt, v, bl, E, stich, voll = true) {
    const n = this.n, bone = m.replace(/x$/, ''), b = this.body(m), k = kind(m), d = v.clone().normalize(), dead = this.lost.has(bone) || this.dead; let sev = clamp(0.25 + E * 0.6, 0.2, 1.2);
    const l = b.toLocal(pt, V()), nk = k === 'head' && l.y < -0.055, z = nk ? 'neck' : /chest|spine|pelvis|head/.test(k) ? 'waist' : k; this.cutE[bone] = this.cutE[bone] * 0.85 + E; const T = ZAEH[z] * (this.broken(bone) && z !== 'waist' ? 0.7 : 1);
    n.fx.spray(pt, d, Math.round(8 + 18 * Math.min(1.5, E)), 1.5 + E * 1.7, 0.55, 0.009); n.sound.slice(E);
    if (!stich && (voll === true || z !== 'waist') && k !== 'head' | nk && (voll ? E > T || this.cutE[bone] > T * 1.35 : this.cutE[bone] > T * 2.6 && E > T * 0.6)) { const N = new THREE.Vector3().crossVectors(d, bl).normalize(); if (this.sever(m, pt, N, v)) return 'ab'; }
    if (this.lost.has(bone)) return 'hit'; if (stich) { this.track(bone, pt, d, 0.1 + 0.16 * Math.min(1, E), 0.006, 0.8 * Math.min(1.1, 0.4 + E)); } else { this.track(bone, pt, d, 0.03 + 0.05 * Math.min(1.6, E), 0.004, 0.55 * Math.min(1.2, E)); if (E > 0.55) this.crack(bone, (E - 0.45) * (k === 'head' ? 0.9 : 0.5) / HART[k], d); }
    if (this.dead && !dead) return 'tot'; const ah = this.H.anHaut?.(bone, l); if (ah) l.copy(ah.local); const w = n.addWound(bone, l, sev, stich ? 'stich' : 'schnitt', stich ? 0.7 : 0.35 + E * 0.6); if (w && ah) w.n.copy(ah.n); if (w && !stich) { const c = bl.clone().addScaledVector(w.n.clone().applyQuaternion(b.q), -bl.dot(w.n.clone().applyQuaternion(b.q))).normalize().applyQuaternion(q0.copy(b.q).conjugate()); w.cd = c; w.cl = 0.03 + 0.035 * Math.min(1.3, E); } if (w) this.H.kleider?.wunde(w, E); if (w) n.gew?.wunde(w, E); n.pain[bone] = Math.min(1.6, n.pain[bone] + sev * 0.8); n.injury[bone] = Math.min(1, n.injury[bone] + sev * 0.45); n.shock = Math.min(1.5, n.shock + sev * 0.8); if (!stich && !this.dead && /farm|hand/.test(k)) { const S = bone.slice(-1); if (n.held[S] && R() < clamp((sev - 0.45) * 0.9, 0, 0.6)) { n.release(S); n.brain.say(pick(['Meine Hand!', 'Argh – das Schwert!']), 1.2, 2); } } // verletzte Hand: das Schwert entgleitet
    const s = n.anim.str; s[bone] = Math.min(s[bone], 0.45); if (!this.dead) n.brain.feelPain(bone, sev, stich ? 'stich' : 'schnitt', w, d); return 'hit';
  }

  // ── Abtrennen ──
  sever(m, pt, N, vel) {
    const x = m.endsWith('x'), bone = x ? m.slice(0, -1) : m, B = this.B, js = this.n.rag.joints, k = kind(m), S = bone.slice(-1), b = this.body(m); let l = b.toLocal(pt, V()); if (x && this.X[m]?.used) l.y += this.X[m].off; let joint = null, mid = null; const split = this.cuts.find(c => c.mid === bone);
    if (SEG.test(bone)) { const h = BONES[bone].h[1], kid = KID[k] + S; if (l.y > h - 0.05) joint = bone; else if (l.y < -h + 0.035) joint = kid; else if (split) joint = l.y > split.y ? bone : kid; else mid = bone; } else if (k === 'hand' || k === 'foot') joint = bone; else if (k === 'head') joint = 'head'; else if (k === 'chest') joint = Math.abs(l.x) > 0.125 && l.y > -0.02 ? (l.x > 0 ? 'uarmL' : 'uarmR') : l.y > 0.1 ? 'head' : 'chest'; else if (k === 'spine') joint = l.y > 0 ? 'chest' : 'spine'; else joint = l.y < -0.02 ? (l.x > 0 ? 'thighL' : 'thighR') : 'spine';
    if (joint && js[joint].off) return false; const n = this.n, H = this.H, base = mid || joint, up = /^(head|chest|spine)$/.test(base), bq = H.bones[base].userData.bq, bp = H.bones[base].userData.bp; const ax = V(0, up ? 1 : -1, 0).applyQuaternion(bq);
    // Ebene im Bindungsraum; quer genug zum Knochen
    const NB = N.clone().applyQuaternion(q0.copy(b.q).conjugate()).applyQuaternion(H.bones[bone].userData.bq); if (NB.dot(ax) < 0) NB.negate(); const al = NB.dot(ax); if (al < 0.8) NB.addScaledVector(ax, (0.8 - al) * 1.6).normalize(); let y; const jp = joint ? J[{ head: 'neck', chest: 'chest', spine: 'waist' }[joint] || ({ uarm: 'sh', farm: 'el', hand: 'wr', thigh: 'hip', shin: 'kn', foot: 'an' }[kind(joint)] + S)] : null; const P = V();
    if (mid) { y = clamp(l.y, -BONES[mid].h[1] + 0.03, BONES[mid].h[1] - 0.045); P.set(0, y, 0).applyQuaternion(bq).add(bp); } else { const la = js[joint].lb.clone(); la.y += { uarm: -0.045, thigh: -0.055, head: 0.0, foot: 0.02, hand: 0 }[kind(joint)] || 0; P.copy(la).applyQuaternion(bq).add(bp); }
    // Gelenk lösen oder Knochen teilen
    let xb = null; if (mid) { xb = this.split(mid, y); } else js[joint].off = js[joint].ab = true; /* ab: bleibt auch nach Schlafen und Aufwachen getrennt */ this.cuts.push({ mid, joint, y });
    const comp = this.components(), main = comp.get('chest'); const idx = nm => H.list.indexOf(H.bones[nm]), side = new Set(), dstRoot = mid ? mid + 'x' : joint, dc = comp.get(dstRoot), involved = new Set();
    H.list.forEach((o, i) => { let q = o, nm = q.name; const res = a => comp.has(a) ? a : a.endsWith('x') && comp.has(a.slice(0, -1)) ? a.slice(0, -1) : null; while (!res(nm) && q.parent) { q = q.parent; nm = q.name; } nm = res(nm); if (comp.get(nm) === dc) side.add(i); });
    const pa = mid || PAR[joint], pbN = mid ? mid : SEG.test(pa) ? pa + 'x' : pa, dbN = mid ? mid + 'x' : joint; for (const q of mid ? [mid, mid + 'x'] : [pa, pa + 'x', joint, joint + 'x']) if (H.bones[q]) involved.add(idx(q));
    this.clip(P, NB, /head/.test(base) ? 0.11 : /chest|spine/.test(base) ? 0.27 : kind(base) === 'thigh' ? 0.15 : 0.11, involved, side, idx(pbN), idx(dbN), base);
    // Welche Teile gehören noch zu ihm?
    const before = new Set(this.lost); this.pieces = 0; const ids = new Map(); for (const [nm, c] of comp) { if (!ids.has(c)) ids.set(c, c === main ? 0 : ++this.pieces); const bd = nm.endsWith('x') ? this.X[nm] : B[nm]; bd.piece = ids.get(c); bd.lost = c !== main; if (!nm.endsWith('x') && c !== main) this.lost.add(nm); } this.fresh = 0.3; n.phys.cutT = n.phys.time + 0.25; this.hands();
    // Wunden: Stumpf am Körper, Rest blutet aus
    const mainSide = comp.get(mid || pa) === main ? 1 : -1, stBone = mainSide > 0 ? (mid || pa) : joint || mid, dsBone = mainSide > 0 ? dbN : pa, wp = q => q.clone(), toL = (nm, q) => q.clone().sub(H.bones[nm].userData.bp).applyQuaternion(H.bones[nm].userData.bq.clone().conjugate()), toN = (nm, q) => q.clone().applyQuaternion(H.bones[nm].userData.bq.clone().conjugate());
    n.wounds = n.wounds.filter(w => { if (!this.lost.has(w.bone)) return !(w.bone === stBone && w.local.distanceTo(toL(stBone, P)) < 0.07); w.lostW = true; w.flow = Math.min(0.3, w.bleed * 0.3); w.body = B[w.bone]; this.extra.push(w); return false; }); if (this.extra.length > 14) this.extra.splice(0, this.extra.length - 14);
    const flow0 = { head: 0.12, chest: 0.12, spine: 0.12, thigh: 0.05, shin: 0.032, foot: 0.014, uarm: 0.032, farm: 0.02, hand: 0.012 }[kind(base)], rad = { head: 0.04, chest: 0.13, spine: 0.13, thigh: 0.07, uarm: 0.04 }[kind(base)] || 0.03, any = comp.get(mid || pa) === main || comp.get(dstRoot) === main;
    if (any && !this.lost.has(stBone)) { const w = n.addWound(stBone, toL(stBone, P), 1.2, 'stumpf', 1); if (w) { w.stump = true; w.flow = w.flow0 = flow0; w.nl = toN(stBone, NB.clone().multiplyScalar(mainSide)); w.n.copy(w.nl); w.rad = rad; w.stain = 0.8; w.pain = 1.5; } }
    const db = mainSide > 0 ? (mid ? xb : B[joint]) : B[pa]; { const loc = toL(dsBone.replace(/x$/, ''), P); if (mid && mainSide > 0) loc.y -= xb.off; this.extra.push({ lostW: true, bone: dsBone.replace(/x$/, ''), body: db, local: loc, n: toN(dsBone.replace(/x$/, ''), NB.clone().multiplyScalar(-mainSide)), flow: 0.9, rad, stain: 0, bruise: 0, drip: 0, band: 0, sev: 1, bleed: 0 }); }
    const wpt = b.toWorld(l, V()), Nw = N.clone(); n.fx.spray(pt, Nw, 26, 2.6, 0.7, 0.011); n.fx.spray(pt, Nw.clone().negate(), 18, 2.0, 0.7, 0.011); n.sound.crack(1); n.sound.slice(1.6); const kick = vel ? vel.clone().multiplyScalar(0.22) : V(); kick.y += 0.6; for (const [nm, c] of comp) if (c !== main && !before.has(nm)) { const bd = nm.endsWith('x') ? this.X[nm] : B[nm]; bd.v.addScaledVector(kick, 1); bd.w.add(V(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(4)); bd.gp = bd.gr = 0; bd.gscale = 1; }
    for (const nm of this.lost) if (!before.has(nm)) { n.pain[nm] = 0; n.injury[nm] = 1; } n.shock = 1.5; if (this.xg) this.xrayColors();
    if (this.lost.has('head')) this.die('enthauptet'); else if (!any) { /* schon abgetrenntes Teil weiter zerlegt */ } else { if (this.lost.has('spine')) { this.o2 = Math.min(this.o2, 0.6); this.org.darm = Math.min(this.org.darm, 0.1); } n.brain.lostLimb(base); if (!this.canStand) n.fall('ab'); else { n.anim.shoved = 0.6; } }
    return true;
  }
  split(m, y) { // Röhrenknochen in zwei Körper teilen
    const n = this.n, b = this.B[m], h = BONES[m].h, L = y + h[1], off = (y - h[1]) / 2, r = b.spheres[0].r, nm = m + 'x', cnt = Math.max(1, Math.round(L / 0.075)), sp = Array.from({ length: cnt }, (_, i) => [0, L / 2 - L * (i + 0.5) / cnt, 0, r]); let x = this.X[nm]; if (!x) { x = this.X[nm] = n.phys.add(new Body({ name: nm, group: 'npc', half: [h[0], L / 2, h[2]], mass: b.mass * L / (2 * h[1]), inertiaScale: 1.4, spheres: sp, friction: 0.6, adamp: 0.5 })); x.human = b.human; x.owner = n; }
    const mass = b.mass * L / (2 * h[1]); x.mass = mass; x.im = 1 / mass; x.half.set(h[0], L / 2, h[2]); x.ii.set(3 / (mass * 1.4 * (x.half.y ** 2 + x.half.z ** 2)), 3 / (mass * 1.4 * (x.half.x ** 2 + x.half.z ** 2)), 3 / (mass * 1.4 * (x.half.x ** 2 + x.half.y ** 2))); x.spheres = sp.map(s => ({ o: V(s[0], s[1], s[2]), r: s[3] })); x.radius = L / 2 + r; x.enabled = true; x.used = true; x.off = off;
    const kq = this.kink[m]?.q; x.q.copy(b.q); if (kq) x.q.multiply(kq); x.p.set(0, off, 0).applyQuaternion(x.q).add(b.p); x.v.copy(b.velAt(x.p, V())); x.w.copy(b.w); for (const k of ['pp', 'lp', 'tp0', 'tp1']) x[k].copy(x.p); for (const k of ['pq', 'lq', 'tq0', 'tq1']) x[k].copy(x.q); delete this.kink[m];
    this.save[m] = { sp: b.spheres, im: b.im, ii: b.ii.clone(), m: b.mass }; b.spheres = b.spheres.filter(s => s.o.y > y - 0.01); if (!b.spheres.length) b.spheres = [{ o: V(0, h[1] - 0.05, 0), r }]; b.mass = Math.max(0.3, b.mass - mass); b.im = 1 / b.mass; b.ii.multiplyScalar(1.6); const j = n.rag.joints[KID[kind(m)] + m.slice(-1)]; if (!j.off) { j.a = x; j.la.copy(j.la0); j.la.y -= off; } return x;
  }
  components() { // zusammenhängende Teile über die noch intakten Gelenke
    const js = this.n.rag.joints, g = new Map(), nm = b => b.name; let id = 0; const adj = new Map(), all = [...NAMES, ...Object.keys(this.X).filter(k => this.X[k].used)]; for (const a of all) adj.set(a, []); for (const k in js) if (!js[k].off) { adj.get(nm(js[k].a)).push(k); adj.get(k).push(nm(js[k].a)); }
    for (const a of all) if (!g.has(a)) { const st = [a]; id++; while (st.length) { const c = st.pop(); if (g.has(c)) continue; g.set(c, id); st.push(...adj.get(c)); } } for (const a of NAMES) if (SEG.test(a) && !g.has(a + 'x')) { /* ungeteilt: gehört zu a */ } return g;
  }
  // Mesh an der Ebene teilen und beide Seiten verschließen
  clip(P, N, Rd, inv, dist, pb, db, base) { // indiziertes Netz: nur geschnittene Dreiecke werden neu gebaut
    this.H.kleider?.ab(P, N, Rd, inv, dist, pb, db); this.n.gew?.ab(P, N, Rd, inv, dist, pb, db); const g = this.H.mesh.geometry, A = g.attributes, K = ATTR.map(k => [k, A[k].itemSize, A[k].array, A[k].normalized]), cnt = A.position.count, I = g.userData.voll, sd = new Float32Array(cnt), p = A.position.array, si = A.skinIndex.array.slice(), sw = A.skinWeight.array; K[2][2] = si;
    for (let i = 0; i < cnt; i++) { let D = 0, dom = 0, dw = -1; for (let k = 0; k < 4; k++) { const w = sw[i * 4 + k]; if (!w) continue; const b = si[i * 4 + k]; if (dist.has(b)) D += w; if (w > dw) { dw = w; dom = b; } } const x = p[i * 3] - P.x, y = p[i * 3 + 1] - P.y, z = p[i * 3 + 2] - P.z; sd[i] = inv.has(dom) && x * x + y * y + z * z < Rd * Rd ? (x * N.x + y * N.y + z * N.z) || 1e-6 : D > 127 ? 1 : -1; }
    const out = K.map(() => []), ix = []; let nn = cnt; // neue Punkte hinten anhängen
    const seite = (i, s) => { for (let k = 0; k < 4; k++) { const b = si[i * 4 + k]; if (!sw[i * 4 + k]) continue; if (s > 0 && !dist.has(b)) si[i * 4 + k] = db; else if (s < 0 && dist.has(b)) si[i * 4 + k] = pb; } };
    const mix = (i, j, t, s) => { K.forEach(([k, n, a], q) => { if (q === 2) out[q].push(s > 0 ? db : pb, 0, 0, 0); else if (q === 3) out[q].push(255, 0, 0, 0); else for (let c = 0; c < n; c++) { const u = a[i * n + c], w = a[j * n + c]; out[q].push(k === 'aMi' || k === 'aKi' || (k === 'aZp' && c === 3) ? u : a instanceof Float32Array ? u + (w - u) * t : Math.round(u + (w - u) * t)); } }); return nn++; };
    const loop = [], T = A.aZp.array;
    for (let i = 0; i < I.length; i += 3) {
      const v = [I[i], I[i + 1], I[i + 2]], s = v.map(q => sd[q]), c = (s[0] > 0) + (s[1] > 0) + (s[2] > 0); if (c === 0 || c === 3) { ix.push(...v); continue; }
      const lone = c === 1 ? s.findIndex(q => q > 0) : s.findIndex(q => q <= 0), a = v[lone], b = v[(lone + 1) % 3], d = v[(lone + 2) % 3], sl = sd[a] > 0 ? 1 : -1, ab = q => Math.abs(sd[q]) === 1 ? (p[q * 3] - P.x) * N.x + (p[q * 3 + 1] - P.y) * N.y + (p[q * 3 + 2] - P.z) * N.z : sd[q], cut = (u, w) => { const du = ab(u), dv = ab(w); return du * dv < 0 ? du / (du - dv) : 0.5; }, t1 = cut(a, b), t2 = cut(a, d), m1 = mix(a, b, t1, sl), m2 = mix(a, d, t2, sl), k1 = mix(a, b, t1, -sl), k2 = mix(a, d, t2, -sl);
      ix.push(a, m1, m2, k1, b, d, k1, d, k2); if (T[a * 4 + 3] === 0) for (const [u, t] of [[b, t1], [d, t2]]) loop.push(V(lerp(p[a * 3], p[u * 3], t), lerp(p[a * 3 + 1], p[u * 3 + 1], t), lerp(p[a * 3 + 2], p[u * 3 + 2], t)));
    }
    for (let i = 0; i < cnt; i++) seite(i, sd[i] > 0 ? 1 : -1);
    const cp = [[], [], [], [], [], [], [], []]; this.cap(cp, P, N, loop, pb, db, base); const m = cp[0].length / 3, by = x => Math.round(Math.max(-1, Math.min(1, x)) * 127); // Schnittfläche: eigene Punkte, Farbe steckt im Muskelfeld
    for (let i = 0; i < m; i++) { K.forEach(([k, n], q) => { const o = out[q]; if (k === 'position') o.push(cp[0][i * 3], cp[0][i * 3 + 1], cp[0][i * 3 + 2]); else if (k === 'normal') o.push(cp[5][i * 3], cp[5][i * 3 + 1], cp[5][i * 3 + 2]); else if (k === 'skinIndex') o.push(cp[6][i * 4], 0, 0, 0); else if (k === 'skinWeight') o.push(255, 0, 0, 0); else if (k === 'aBl') o.push(0, cp[4][i * 2 + 1]); else if (k === 'aMa') o.push(by(cp[1][i * 3]), by(cp[1][i * 3 + 1]), by(cp[1][i * 3 + 2]), 0); else if (k === 'aZp') o.push(255, 255, 255, 5); else if (k === 'aKi') o.push(-1); else for (let c = 0; c < n; c++) o.push(0); }); ix.push(nn++); }
    g.dispose(); K.forEach(([k, n, a, norm], q) => { const z = new a.constructor(a.length + out[q].length); z.set(a); z.set(out[q], a.length); g.setAttribute(k, new THREE.BufferAttribute(z, n, norm)); }); g.userData.voll = new Uint32Array(ix); this.H.neuIndex();
  }
  cap(out, P, N, loop, pb, db, base) {
    if (loop.length < 3) return; const c = V(); for (const q of loop) { q.addScaledVector(N, -v0.copy(q).sub(P).dot(N)); c.add(q); } c.multiplyScalar(1 / loop.length); const u = V(1, 0, 0).addScaledVector(N, -N.x); if (u.lengthSq() < 0.1) u.set(0, 0, 1).addScaledVector(N, -N.z); u.normalize(); const v = V().crossVectors(N, u), M = 16, rad = new Float32Array(M);
    for (const q of loop) { const d = v0.copy(q).sub(c), a = (Math.atan2(d.dot(v), d.dot(u)) / (Math.PI * 2) * M + M * 2) % M | 0; rad[a] = Math.max(rad[a], d.length()); } for (let k = 0; k < M; k++) if (!rad[k]) { let a = 1, b = 1; while (!rad[(k + a) % M] && a < M) a++; while (!rad[(k - b + M) % M] && b < M) b++; rad[k] = -lerp(Math.abs(rad[(k - b + M) % M]), Math.abs(rad[(k + a) % M]), b / (a + b)); } for (let k = 0; k < M; k++) rad[k] = Math.abs(rad[k]);
    const kd = kind(base), col = h => { const q = new THREE.Color(h); return [q.r, q.g, q.b]; }, FAT = col(0xd9a866), MUS = col(0x8a1512), MU2 = col(0x5e0b0b), BON = col(0xe9dcc0), MAR = col(0x9a3a2a), HOL = col(0x240505), GUT = col(0xc9766a);
    const vert = (q, cl, nr, b, fl = 1) => { out[0].push(q.x, q.y, q.z); out[1].push(...cl); out[2].push(0); out[3].push(0, 0, 0); out[4].push(0, fl); out[5].push(nr.x, nr.y, nr.z); out[6].push(b, 0, 0, 0); out[7].push(1, 0, 0, 0); };
    for (const sgn of [-1, 1]) { // -1: Seite des Körpers (Fläche zeigt zu N), 1: abgetrennte Seite
      const nr = N.clone().multiplyScalar(-sgn), b = sgn > 0 ? db : pb, at = (k, f, h) => { const a = (k + 0.5) / M * Math.PI * 2, r = rad[(k + M) % M] * f; return c.clone().addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r).addScaledVector(nr, h); }, T = (a, b1, d, cl) => { const f = sgn < 0 ? [a, b1, d] : [a, d, b1]; for (const q of f) vert(q, cl, nr, b); };
      const rings = [[1, 0, FAT], [0.9, 0.001, MUS], [0.6, 0.004 + R() * 0.004, MU2], [0.32, 0.002, MUS]]; for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < M; k++) { const [f0, h0, cl] = rings[i], [f1, h1] = rings[i + 1], j0 = 0.003 * Math.sin(k * 5.1 + i), j1 = 0.003 * Math.sin((k + 1) * 5.1 + i), a = at(k, f0, i ? h0 + j0 : 0), b1 = at(k + 1, f0, i ? h0 + j1 : 0), d = at(k + 1, f1, h1), e = at(k, f1, h1); T(a, b1, d, cl); T(a, d, e, cl); } for (let k = 0; k < M; k++) T(at(k, 0.32, 0.002), at(k + 1, 0.32, 0.002), c.clone().addScaledVector(nr, 0.001), MU2);
      const tub = (o, r, h, cl, top) => { const o1 = o.clone().addScaledVector(nr, h), q = (oo, k, f = 1) => oo.clone().addScaledVector(u, Math.cos(k * Math.PI / 3) * r * f).addScaledVector(v, Math.sin(k * Math.PI / 3) * r * f); for (let k = 0; k < 6; k++) { const n0 = q(V(), k + 0.5).normalize(), jag = 0.004 * Math.sin(k * 2.4), a = q(o, k), b1 = q(o, k + 1), d = q(o1, k + 1).addScaledVector(nr, 0.004 * Math.sin((k + 1) * 2.4)), e = q(o1, k).addScaledVector(nr, jag); for (const f of sgn < 0 ? [[a, b1, d], [a, d, e]] : [[a, d, b1], [a, e, d]]) for (const w of f) vert(w, cl, n0, b, 0.35); T(e, d, o1.clone().addScaledVector(nr, -0.003), top); } };
      const ctr = (dx, dz) => { const o = P.clone(); o.x += dx; o.z += dz; o.addScaledVector(N, -v0.copy(o).sub(P).dot(N)); return o; }, h = sgn < 0 ? 0.016 : 0.008;
      if (kd === 'head') { tub(ctr(0, -0.022), 0.017, h, BON, MAR); tub(ctr(0, 0.022), 0.011, 0.005, GUT, HOL); } else if (kd === 'chest' || kd === 'spine') { tub(ctr(0, -0.062), 0.023, h, BON, MAR); for (let k = 0; k < 9; k++) { const a = k * 2.4, r = 0.035 + 0.03 * (k % 3) / 2; tub(ctr(Math.cos(a) * r * 1.4, 0.03 + Math.sin(a) * r * 0.55), 0.017, 0.012 + 0.01 * ((k * 7) % 3), GUT, GUT); } } else if (kd === 'farm' || (kd === 'hand')) { const o = u.clone(); tub(c.clone().addScaledVector(v, 0.012), 0.0075, h, BON, MAR); tub(c.clone().addScaledVector(v, -0.012), 0.0065, h, BON, MAR); } else if (kd === 'shin' || kd === 'foot') { tub(c.clone().addScaledVector(v, 0.006), 0.0145, h, BON, MAR); tub(c.clone().addScaledVector(v, -0.024), 0.006, h, BON, MAR); } else tub(c, kd === 'thigh' ? 0.017 : 0.0125, h, BON, MAR);
    }
  }
  // ── Blut auf Haut und Kleidung ──
  stain(bone, local, r, amt) { this.ptQ.length < 24 && this.ptQ.push([bone, local.clone(), r, amt]); }
  paint(bone, local, r, amt) {
    const p0 = this.H.bindPos(bone, local); if (this.H.kleider?.fleck(p0, r, amt)) amt *= 0.45; const g = this.H.mesh.geometry, P = g.attributes.position.array, A = g.attributes.aBl, a = A.array, r2 = r * r; let any = false; this.painted = true; for (let i = 0, c = P.length / 3; i < c; i++) { const x = P[i * 3] - p0.x, dy = P[i * 3 + 1] - p0.y; if (x > r || x < -r || dy > r || dy < -r * 3.2) continue; const y = dy < 0 ? dy / 3 : dy, z = P[i * 3 + 2] - p0.z, d = x * x + y * y + z * z; if (d < r2) { a[i * 2] = Math.min(0.95, a[i * 2] + amt * (1 - d / r2)); any = true; } } if (any) { A.needsUpdate = true; this.n.gew?.rot(a); }
  }

  // ── Anzeige ──
  list() {
    const o = []; if (this.dead) o.push('✝ ' + this.why); for (const m of NAMES) if (this.lost.has(m) && !this.lost.has(PAR[m]) && m !== 'pelvis') o.push(m === 'head' ? 'Kopf ab' : boneName(m) + ' ab'); if (this.lost.has('pelvis') && !this.lost.has('head')) o.push('Unterleib ab');
    for (const c of this.cuts) if (c.mid && !this.lost.has(c.mid)) o.push(boneName(c.mid) + ' durchtrennt'); for (const m of NAMES) if (!this.lost.has(m)) { const f = this.frac[m]; if (f >= 1) o.push(boneName(m) + ' gebrochen'); else if (f >= 0.5) o.push(boneName(m) + ' angebrochen'); }
    for (const q of ORGANE) if (!this.lost.has(q[2]) && this.org[q[0]] < 0.75) o.push(q[1] + (this.org[q[0]] < 0.3 ? ' zerstört' : ' verletzt')); return o;
  }
  // Röntgenblick: Skelett und Organe aus einfachen Formen
  xray(on) {
    const m = this.H.mesh.material; m.transparent = on; m.opacity = on ? 0.2 : 1; m.depthWrite = !on; m.needsUpdate = true; if (on && !this.xg) this.buildX(); if (this.xg) for (const o of this.xg) o.m.visible = on; if (on) this.xrayColors(); this.xon = on;
  }
  buildX() {
    this.xg = []; const bo = this.H.bones, add = (n, geo, key, c, p, r) => { const o = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 })); if (p) o.position.set(...p); if (r) o.rotation.set(...r); o.renderOrder = -0.5; bo[n].add(o); this.xg.push({ m: o, key, c, n }); return o; }, W = 0xf0e6d0, cyl = (r0, r1, h) => new THREE.CylinderGeometry(r0, r1, h, 16);
    for (const S of ['L', 'R']) { for (const [k, r] of [['uarm', 0.0125], ['thigh', 0.0165], ['shin', 0.0145]]) { const L = BONES[k + S].h[1]; add(k + S, cyl(r * 1.7, r, L), k + S, W, [0, L / 2, 0]); add(k + S + 'x', cyl(r, r * 1.6, L), k + S, W, [0, -L / 2, 0]); add(k + S, new THREE.IcosahedronGeometry(r * 1.9, 0), k + S, W, [0, L, 0]); } for (const d of [0.012, -0.012]) { add('farm' + S, cyl(0.009, 0.007, 0.13), 'farm' + S, W, [0, 0.065, d]); add('farm' + S + 'x', cyl(0.007, 0.0095, 0.13), 'farm' + S, W, [0, -0.065, d]); } for (let i = 0; i < 4; i++) add('hand' + S, cyl(0.005, 0.004, 0.07), 'hand' + S, W, [0, 0.02, 0.03 - i * 0.02]); add('foot' + S, new THREE.BoxGeometry(0.045, 0.03, 0.2), 'foot' + S, W, [0, -0.01, 0.01]); }
    for (let i = 0; i < 6; i++) { const y = 0.09 - i * 0.036, w = 0.1 + 0.035 * Math.sin((i + 1) / 6 * 2.4); const o = add('chest', new THREE.TorusGeometry(1, 0.055, 5, 18), 'chest', W, [0, y, -0.004], [Math.PI / 2 + 0.18, 0, 0]); o.scale.set(w, 0.088, 0.1); } add('chest', new THREE.BoxGeometry(0.022, 0.15, 0.012), 'chest', W, [0, 0.01, 0.088]); for (const [n, a, b] of [['chest', -0.13, 0.17], ['spine', -0.09, 0.09]]) for (let y = a; y <= b; y += 0.032) add(n, new THREE.BoxGeometry(0.03, 0.022, 0.03), n === 'chest' ? 'spine' : n, W, [0, y, -0.07]);
    for (const s of [1, -1]) { const o = add('pelvis', new THREE.TorusGeometry(0.06, 0.017, 6, 12, 4.4), 'pelvis', W, [s * 0.065, 0.01, -0.01], [0, s * 0.7, s > 0 ? -0.6 : 0.6 + Math.PI - 4.4]); o.scale.z = 1.4; add('chest', cyl(0.007, 0.007, 0.15), 'chest', W, [s * 0.085, 0.118, 0.03], [0, 0, Math.PI / 2]); } const sk = add('head', new THREE.IcosahedronGeometry(0.075, 6), 'head', W, [0, 0.035, -0.01]); sk.scale.set(0.93, 1.12, 1.22); sk.material.transparent = true; sk.material.opacity = 0.45; add('jaw', new THREE.BoxGeometry(0.07, 0.022, 0.06), 'head', W, [0, -0.035, 0.06]); for (let y = -0.15; y < -0.07; y += 0.024) add('head', new THREE.BoxGeometry(0.026, 0.017, 0.026), 'head', W, [0, y, -0.02]);
    for (const o of ORGANE) { const m = add(o[2], new THREE.IcosahedronGeometry(1, 6), 'o:' + o[0], o[5], o[3]); m.scale.set(...o[4]); if (o[0] === 'herz') this.heartM = m; }
  }
  xrayColors() { for (const o of this.xg) { const c = o.m.material; if (o.key.startsWith('o:')) { const h = this.org[o.key.slice(2)]; c.color.set(o.c).lerp(new THREE.Color(0x1c0406), (1 - h) * 0.9); c.emissive.set(0xff2010).multiplyScalar(h < 0.75 ? 0.35 : 0); } else { const f = this.frac[o.key]; c.color.set(o.c); c.emissive.set(f >= 1 ? 0xd01808 : f >= 0.5 ? 0x7a4a00 : 0).multiplyScalar(0.8); } } }
}
