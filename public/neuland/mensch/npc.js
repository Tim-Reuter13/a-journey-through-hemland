// Kalle: Körper + Reflexe. Hier liegt alles, was "von selbst" passiert –
// Treffer spüren, taumeln, fallen, sich abfangen, aufstehen, bluten, humpeln, Wunden halten.
// Was er *will*, steht in brain.js.
import { daten, aufPose } from './bewegung.js';
import { Vector3, Quaternion, MathUtils, Matrix4 } from 'three';
import { buildHuman, buildRagdoll, BONES, NAMES } from './human.js';
import { Animator, qy, noise, angDiff, PAR } from './animator.js';
import { Brain } from './brain.js';
import { Muskeln } from './muskeln.js';
import { PIX } from './gesicht.js';
import { stufe } from './koerper.js';
import { Senses } from './senses.js';
import { Hair } from './hair.js';
import { Kleidung } from './kleidung.js';
import { Rinnsale } from './rinnsal.js';
import { Damage } from './damage.js';
import { gripPose } from './sword.js';
import { Color } from 'three';
const QS = new Quaternion(), PS = new Vector3();
const BLAU = new Color(0x4a4d72), VEIL = new Color(0x54304f);

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), clamp = MathUtils.clamp, lerp = MathUtils.lerp;
const DE = { pelvis: 'Hüfte', spine: 'Bauch', chest: 'Brust', head: 'Kopf', uarm: 'Oberarm', farm: 'Unterarm', hand: 'Hand', thigh: 'Oberschenkel', shin: 'Schienbein', foot: 'Fuß' };
export const boneDE = n => { const S = n.slice(-1), k = /[LR]$/.test(n) ? n.slice(0, -1) : n; return (k !== n ? (S === 'L' ? 'linke' + (k === 'hand' ? ' ' : 'r ') : 'rechte' + (k === 'hand' ? ' ' : 'r ')) : '') + DE[k]; };
const NEIGH = n => NAMES.filter(m => PAR[m] === n || PAR[n] === m);

const SUPINE = (y = 0) => [
  { t: 0, p: [0, 0.115 + y, 0], pr: [-1.5, 0, 0], c: [0, 0, 0], h: [0.1, 0], fl: [0.12, y, 0.88, -1.1], fr: [-0.12, y, 0.88, -1.1], hl: [0.32, 0.05 + y, -0.12], hr: [-0.32, 0.05 + y, -0.12], hw: [1, 1], kl: [0.2, 1, 0.2], kr: [-0.2, 1, 0.2], el: [1, 0.3, -0.4], er: [-1, 0.3, -0.4] },
  { t: 0.75, p: [0, 0.12 + y, 0], pr: [-0.8, 0, 0.06], c: [0.65, 0, 0], h: [0.45, 0], fl: [0.13, y, 0.64, -0.15], fr: [-0.13, y, 0.7, -0.3], hl: [0.33, 0.04 + y, -0.36], hr: [-0.33, 0.04 + y, -0.36], el: [0.8, 0.4, -1], er: [-0.8, 0.4, -1] },
  { t: 1.35, p: [0, 0.14 + y, 0.04], pr: [-0.12, 0, 0.05], c: [0.5, 0, 0], h: [0.05, 0], fl: [0.14, y, 0.42, 0], fr: [-0.14, y, 0.46, 0], hl: [0.32, 0.04 + y, -0.2], hr: [-0.18, 0.55 + y, 0.36], er: [-1, 0.1, -0.2] },
  { t: 1.95, p: [0.02, 0.36 + y, 0.2], pr: [0.6, 0, 0], c: [0.55, 0, 0], h: [-0.45, 0], fl: [0.14, y, 0.32, 0], fr: [-0.14, y, 0.36, 0], hl: [0.34, 0.05 + y, 0.1], hr: [-0.16, 0.54 + y, 0.5], kl: [0.5, 0.2, 1], kr: [-0.5, 0.2, 1] },
  { t: 2.45, p: [0, 0.63 + y, 0.3], pr: [0.7, 0, 0], c: [0.4, 0, 0], h: [-0.35, 0], hl: [0.16, 0.5 + y, 0.44], hr: [-0.16, 0.52 + y, 0.46] },
  { t: 3.1, p: [0, 0.94 + y, 0.33], pr: [0.05, 0, 0], c: [0.05, 0, 0], h: [0, 0], fr: [-0.12, y, 0.36, 0], hw: [0, 0] }];
const PRONE = [
  { t: 0, p: [0, 0.12, 0], pr: [1.5, 0, 0], c: [-0.05, 0, 0], h: [-0.2, 0.3], fl: [0.1, 0.02, -0.84, 1.2], fr: [-0.1, 0.02, -0.84, 1.2], hl: [0.3, 0.05, 0.42], hr: [-0.3, 0.05, 0.42], hw: [1, 1], kl: [0.3, -1, 0.1], kr: [-0.3, -1, 0.1], el: [1, 0.7, -0.4], er: [-1, 0.7, -0.4] },
  { t: 0.7, p: [0, 0.2, -0.06], pr: [1.2, 0, 0], c: [-0.4, 0, 0], h: [-0.5, 0], fl: [0.12, 0.02, -0.74, 1.1], fr: [-0.12, 0.02, -0.74, 1.1], hl: [0.27, 0.05, 0.45], hr: [-0.27, 0.05, 0.45] },
  { t: 1.25, p: [0, 0.47, -0.14], pr: [1.15, 0, 0], c: [0.05, 0, 0], h: [-0.4, 0], fl: [0.12, 0.02, -0.6, 1.15], fr: [-0.12, 0.02, -0.6, 1.15], kl: [0.1, -0.3, 1], kr: [-0.1, -0.3, 1], hl: [0.24, 0.05, 0.46], hr: [-0.24, 0.05, 0.46] },
  { t: 1.9, p: [0, 0.52, 0], pr: [0.65, 0, 0], c: [0.25, 0, 0], h: [-0.45, 0], fl: [0.14, 0, 0.3, 0], fr: [-0.11, 0.02, -0.46, 1.0], kl: [0.3, 0.3, 1], hl: [0.15, 0.55, 0.36], hr: [-0.26, 0.05, 0.44] },
  { t: 2.45, p: [0, 0.73, 0.12], pr: [0.6, 0, 0], c: [0.2, 0, 0], h: [-0.4, 0], fr: [-0.11, 0, -0.16, 0.5], hr: [-0.17, 0.6, 0.3] },
  { t: 3.1, p: [0, 0.94, 0.2], pr: [0.05, 0, 0], c: [0.05, 0, 0], h: [0, 0], fl: [0.1, 0, 0.26, 0], fr: [-0.1, 0, 0.16, 0], hw: [0, 0] }];
export { SUPINE };
const B0fr = (b, n) => { b.fr = n.startsWith('foot') ? 1 : 0.6; };

export class NPC {
  constructor(ctx) {
    Object.assign(this, ctx); // scene, phys, world, fx, sound, id, look
    this.active = true; this.id = ctx.id || 'kalle'; this.human = buildHuman(ctx.look); this.scene.add(this.human.mesh);
    this.rag = buildRagdoll(this.phys, V(0, 0, 0), this.id); this.B = this.rag.b; for (const n of NAMES) this.B[n].owner = this;
    this.anim = new Animator(this.phys, this.rag, this.human); this.anim.npc = this;
    this.state = 'up'; this.stateT = 0; this.held = { L: null, R: null }; this.carry = null;
    this.wounds = []; this.pain = {}; this.injury = {}; for (const n of NAMES) { this.pain[n] = 0; this.injury[n] = 0; }
    this.blood = 1; this.stun = 0; this.out = false; this.balance = 1; this.shock = 0; this.blinkT = 2; this.blink = 0; this.footBlood = [0, 0]; this.offT = 0; this.alive = 0;
    this.anim.onStep = (f, v) => { this.sound.step(v); const nb = this.fx.nearBlood(f.pos); if (nb) this.footBlood[f.s > 0 ? 0 : 1] = 1; this.brain?.tritt0(f, v, nb); for (const q of this.fx.bl.people) if (q !== this && q.active) q.brain?.hoert(f.pos, 0.35 + this.anim.vel.length() * 0.35, this); const i = f.s > 0 ? 0 : 1; if (this.footBlood[i] > 0.15) { this.fx.print(f.pos, f.yaw, this.footBlood[i]); this.footBlood[i] *= 0.72; } };
    this.anim.noHand = { L: false, R: false }; this.dmg = new Damage(this); this.fx.bl.people.push(this); this.brain = new Brain(this); this.senses = new Senses(this); this.hair = new Hair(this.human, this.scene, this.phys, this.low); this.kleid = new Kleidung(this, this.scene, this.low); this.kleid.farben(this.human.dna); this.rinn = new Rinnsale(this); this.wet = 0; this.sweat = 0; this.clothP = V(); this.clothV = V(); this.lidT = 9; this.lidQ = 0; this.sunVis = 1;
    this.place(V(0, 0, 0.5), 0.2);
  }
  place(pos, yaw) {
    const q = qy(yaw); this.anim.setMode('stand', 0); this.anim.fade = 0; this.anim.resetFeet(pos, yaw); this.anim.ctrl = 1; this.state = 'up';
    this.anim.eff.L = this.anim.eff.R = 0; for (const n of NAMES) { const b = this.B[n]; b.p.copy(BONES[n].c).applyQuaternion(q).add(this.anim.pos); b.q.copy(q); } this.anim.update(1 / 60);
    for (const n of NAMES) { const b = this.B[n], x = this.anim.t[n]; b.p.copy(x.p); b.q.copy(x.q); if (this.rag.joints[n]) { const j = this.rag.joints[n]; j.r0.copy(j.r1); } b.tv.set(0, 0, 0); b.tw.set(0, 0, 0); b.v.set(0, 0, 0); b.w.set(0, 0, 0); for (const k of ['pp', 'lp', 'tp0', 'tp1']) b[k].copy(b.p); for (const k of ['pq', 'lq', 'tq0', 'tq1']) b[k].copy(b.q); }
  }
  // Anderer Bezugsraum (Schiff): Netze umhängen; raumInv macht Weltmatrizen wieder zu Physikorten
  zieh(parent) { for (const o of [this.human.mesh, this.kleid.g, this.hair.mesh]) parent.add(o); for (const S of ['L', 'R']) if (this.held[S]) parent.add(this.held[S].mesh); this.raum = parent.isScene ? null : parent; this.raumInv = this.raumInv || new Matrix4(); }
  setActive(on) { this.active = on; for (const n of NAMES) this.B[n].enabled = on; for (const k in this.dmg.X) this.dmg.X[k].enabled = on && this.dmg.X[k].used; for (const k in this.rag.joints) this.rag.joints[k].off = !on || !!this.rag.joints[k].ab; this.human.mesh.visible = on; if (this.kleid) this.kleid.g.visible = on; this.hair.show?.(on); if (!on) this.dropAll(); }
  get headPos() { return this.B.head.p; }
  get totalPain() { let s = 0; for (const n of NAMES) s += this.pain[n]; return s * (1 - 0.42 * (this.brain?.adr || 0)); }
  get conscious() { return !this.out; }

  // ── Treffer ──
  // kind: schubs | schlag | schuss | schmerz | sturz | ding
  hurt(bone, point, sev, kind, dir = V()) {
    if (this.dmg.lost.has(bone) || this.bordF && kind === 'sturz' && this.state === 'up') return null; /* an Bord stößt man sich ständig ein wenig; das ist keine Verletzung */ const b = this.B[bone]; this.pain[bone] = Math.min(1.6, this.pain[bone] + sev); this.injury[bone] = Math.min(1, this.injury[bone] + (kind === 'schmerz' ? 0 : sev * (kind === 'schuss' ? 0.7 : 0.3)));
    const local = b.toLocal(point, V()); let w = null;
    if (sev > 0.12) {
      const n = local.clone(); if (!/head|pelvis|spine|chest/.test(bone)) n.y = 0; if (n.lengthSq() < 1e-6) n.set(0, 0, 1); n.normalize();
      w = this.wounds.find(o => o.bone === bone && o.local.distanceTo(local) < 0.07);
      if (!w) { if (this.wounds.length >= 12) { const i = this.wounds.findIndex(o => o.kind === 'schmerz'); this.wounds.splice(Math.max(0, i), 1); } w = { bone, local, n, sev: 0, bleed: 0, stain: 0, bruise: 0, drip: 0, band: 0, age: 0, kind, dropT: 0 }; this.wounds.push(w); }
      w.sev = Math.min(1.3, w.sev + sev); w.age = 0; w.pain = Math.min(1.5, (w.pain || 0) + sev); w.t = this.phys.time; w.kind = kind === 'schmerz' && w.bleed > 0 ? w.kind : kind;
      if (kind === 'schuss') { w.bleed = Math.min(1.2, w.bleed + 0.75); w.band = 0; } else if (kind !== 'schmerz') { w.bruise = Math.min(1, w.bruise + sev * 0.9); if (sev > 0.5 || (bone === 'head' && sev > 0.35)) { w.bleed = Math.min(1, w.bleed + sev * 0.45); } }
    }
    // Schock lähmt die getroffene Stelle kurz
    const s = this.anim.str; s[bone] = Math.min(s[bone], Math.max(0.05, 0.5 - sev * 0.5)); for (const m of NEIGH(bone)) s[m] = Math.min(s[m], 0.75 - sev * 0.35);
    this.shock = Math.min(1.5, this.shock + sev);
    if (bone === 'head' && kind !== 'schmerz' && kind !== 'schuss' && sev > 0.75) this.knockout(2.5 + sev * 3, 'k.o.');
    this.dmg.hurt(bone, point, sev, kind, dir); if (!this.dmg.dead) this.brain.feelPain(bone, sev, kind, w, dir); return w;
  }
  addWound(bone, local, sev, kind, bleed = 0) {
    const n = local.clone(); if (!/head|pelvis|spine|chest/.test(bone)) n.y = 0; if (n.lengthSq() < 1e-6) n.set(0, 0, 1); n.normalize(); if (this.wounds.length >= 12) { let i = this.wounds.findIndex(o => o.kind === 'schmerz' || o.palm); if (i < 0) { let b = 9; this.wounds.forEach((o, k) => { const v = o.sev + o.bleed + (o.stump ? 9 : 0); if (v < b) { b = v; i = k; } }); } this.wounds.splice(i, 1); }
    const w = { bone, local: local.clone(), n, sev: Math.min(1.3, sev), bleed: Math.min(1.2, bleed), stain: 0, bruise: kind === 'schnitt' ? 0 : 0.3, drip: 0, band: 0, age: 0, kind, dropT: 0, pain: sev, t: this.phys.time }; this.wounds.push(w); return w;
  }
  hit(bone, point, J, sev, kind) { // Impuls + Schmerz
    if (this.dmg.lost.has(bone)) { this.dmg.body(bone).impulse(J, point); if (kind === 'schuss') this.fx.spray(point, J.clone().normalize(), 10, 2, 0.5, 0.008); return; }
    const b = this.B[bone]; if (this.anim.mode === 'keys' && this.state !== 'up') { /* beim Aufstehen getroffen */ }
    if (kind === 'schubs') { for (const [n, k] of [[bone, 0.4], ['chest', 0.3], ['pelvis', 0.2], ['spine', 0.1]]) this.B[n].impulse(J.clone().multiplyScalar(k), n === bone ? point : null); }
    else b.impulse(J, point);
    const bk = this.brain.guard > 0; if (bk) { sev *= 0.65; } if (kind !== 'schuss') this.brain.blink(1); const j = J.length() * (bk ? 0.7 : 1); if (sev > 0) { this.hurt(bone, point, sev, kind, J.clone().normalize()); this.brain.zuckt(bone, J, sev, kind); }
    if (this.state === 'up') {
      const A = this.anim, leg = /thigh|shin|foot/.test(bone);
      A.vel.x += J.x / 75 * 0.95; A.vel.z += J.z / 75 * 0.95; A.shoved = Math.min(1.3, 0.2 + j / 110);
      if (this.carry && j > 28) this.dropCarry(); this.balance = Math.max(0.12, this.balance - j / 260 - sev * 0.25 - (leg ? sev * 0.35 : 0));
      if (this.ringt && A.mode === 'keys') { /* am Boden hält er sich */ } else if (A.mode === 'keys' && (j > 45 || sev > 0.45)) this.fall('treffer');
      else if (leg && sev > 0.5 && Math.random() < 0.35 + sev * 0.45) this.fall('bein');
      else if (A.vel.length() > 2.6 + 1.6 * this.balance) this.fall('schubs');
    } else if (this.state === 'rising' && (j > 25 || sev > 0.3)) this.fall('treffer');
  }
  knockout(t, why) { if (this.dmg.dead) return; this.out = true; this.stun = Math.max(this.stun, t); this.outWhy = why; this.fall('ohnmacht'); this.brain.onKO(); }

  fall(why) {
    if (!this.active || this.starr && !this.out && !this.dmg.dead) return;
    if (this.state === 'falling' || this.state === 'down') { if (this.state === 'down') this.stateT = Math.min(this.stateT, 0.2); return; }
    if (this.kralle) this.brain.krallEnde(this.kralle); this.kralle = /gleichgewicht|schubs|schwung|bein|treffer|ausgerutscht/.test(why) && !this.out ? this.brain.krallt() : null; const A = this.anim, v = A.vel.clone(); this.brain.interrupt('fall'); this.ringt = null; this.wuerge = 0; this.dropAll();
    this.ghost(false); A.setMode('limp'); A.ctrl = 0; this.state = 'falling'; this.stateT = 0; this.stillT = 0; this.fallWhy = why; for (const n of NAMES) B0fr(this.B[n], n); this.fallDir = v.lengthSq() > 0.05 ? v.normalize() : V(Math.random() - 0.5, 0, Math.random() - 0.5).normalize(); A.freeHands(); A.look.w = 0.5; A.weightT = 0; A.man = null; A.fly = null; A.tritt = null; A.balF = 0; A.feet.forEach(f => { f.raise = 0; });
    if (!this.out) this.sound.voice(Math.random() < 0.5 ? 'oh' : 'uff', 0.7);
  }

  update(dt) {
    const A = this.anim, B = this.B; this.stateT += dt; this.alive += dt; this.dmg.update(dt);
    this.balance = Math.min(this.maxBalance(), this.balance + dt * 0.45); this.shock = Math.max(0, this.shock - dt * 0.5);
    this.physiology(dt); this.vorHirn?.(); this.brain.update(dt); if (this.vmax && !this.spieler) this.anim.want.clampLength(0, this.vmax); this.senses.update(dt); this.steuer?.(dt);
    this.pulled(dt);
    if (this.state === 'up') this.upright(dt); else if (this.state === 'falling') this.falling(dt); else if (this.state === 'down') this.lying(dt); else if (this.state === 'rising') this.rising(dt);
    // Muskelkraft erholt sich
    const tone = this.out ? 0.02 : 0.35 + 0.65 * clamp(this.blood * 1.5 - 0.45, 0, 1); A.tone += (tone - A.tone) * (1 - Math.exp(-dt * (this.out ? 9 : 2.5)));
    for (const n of NAMES) { const mx = this.state === 'falling' ? 0.55 : this.state === 'down' ? 0.42 : 1 - this.injury[n] * 0.35; A.str[n] += (mx - A.str[n]) * (1 - Math.exp(-dt * (A.str[n] > mx ? 8 : 3.2))); }
    A.limp.L = clamp((this.pain.thighL + this.pain.shinL + this.pain.footL) * 0.8 + (this.injury.thighL + this.injury.shinL + this.injury.footL) * 0.5, 0, 1); A.limp.R = clamp((this.pain.thighR + this.pain.shinR + this.pain.footR) * 0.8 + (this.injury.thighR + this.injury.shinR + this.injury.footR) * 0.5, 0, 1);
    { const b = this.brain; A.stilArt = !b ? 0 : (this.injury.spine || 0) > 0.35 ? 3 : (b.wack || 0) > 0.3 || this.dmg.o2 < 0.75 ? 2 : b.emo.trauer > 0.5 || b.need.muede > 0.8 || this.blood < 0.72 ? 1 : 0; const li = A.limp; if (Math.max(li.L, li.R) > 0.1 && A.stilArt !== 3) A.stilArt = li.R >= li.L ? 4 : 5; } // Bauch halten, benommen, müde und traurig gehen anders
    A.accel = (A.shoved > 0 || A.stagger > 0.5 ? lerp(2.2, 6.5, this.balance) : lerp(1.7, A.want.length() > 2 || A.vel.length() > 2 ? 3.9 : 2.7, this.balance) * (1 - 0.35 * (A.load || 0))) * (1 - 0.4 * Math.max(A.limp.L, A.limp.R));
    if (this.flink) A.accel = this.flink; A.update(dt); this.heldItems(dt);
  }
  // Jemand zieht an ihm (Finger): nachgeben, mitlaufen, umkippen oder in der Luft hängen
  pulled(dt) {
    const g = this.phys.grab, A = this.anim; if (!g || g.body.group !== 'npc' || g.body.owner && g.body.owner !== this) { this.pull = null; this.pullT = 0; return; }
    const at = g.body.toWorld(g.local, V()), d = g.target.clone().sub(at), h = Math.hypot(d.x, d.z), n = g.body.name; this.pull = { d, h, n }; this.pullT = (this.pullT || 0) + dt;
    let k = n; for (let i = 0; i < 3 && k && !/chest|spine|pelvis/.test(k); i++) { A.str[k] = Math.min(A.str[k], i ? 0.45 : 0.25); k = PAR[k]; } // die gezogene Kette gibt nach
    { let o = 0, on = null; for (let m = n; m && this.rag.joints[m]; m = PAR[m]) { const j = this.rag.joints[m]; if ((j.over || 0) > o) { o = j.over; on = m; } } this.tearT = o > 0.05 && (h > 0.18 || Math.abs(d.y) > 0.3) ? (this.tearT || 0) + dt : 0; if (this.tearT > 0.7) { this.tearT = -1.5; const b = this.B[on]; this.hurt(on, b.toWorld(V(0, BONES[on].h[1] * 0.7, 0.03), V()), 0.3, 'schmerz'); this.brain.say(['Au! Weiter geht das nicht!', 'Aaah, mein Gelenk!', 'Das ist nicht die richtige Richtung!'][Math.random() * 3 | 0], 1.8, 3); } }
    if (this.state !== 'up') return; const leg = /thigh|shin|foot/.test(n), dir = V(d.x, 0, d.z).multiplyScalar(1 / (h || 1));
    if (A.mode === 'stand') { A.shoved = 0.3; A.vel.addScaledVector(dir, Math.min(9, h * (leg ? 9 : 16)) * dt); if (h > 0.12) this.balance = Math.max(0.1, this.balance - dt * h * 1.4); }
    const lift = d.y > (leg ? 0.16 : 0.2) && g.target.y > BONES[n].c.y + A.groundY + (leg ? 0.4 : 0.16);
    this.offG = lift ? (this.offG || 0) + dt : 0; this.farT = h > (leg ? 0.3 : 0.62) || (leg && at.y - A.groundY > 0.5 && Math.random() < 0.3) || (A.mode === 'keys' && h > 0.35) ? (this.farT || 0) + dt : 0;
    if (this.offG > 0.1 || this.farT > (leg ? 0.18 : 0.28)) { this.offG = this.farT = 0; this.fall('gezogen'); }
  }
  maxBalance() { return clamp(1 - Math.max(this.anim.limp.L, this.anim.limp.R) * 0.35 - (1 - this.blood) * 0.7 - this.brain.need.muede * 0.15, 0.15, 1); }

  // Nach dem Physikschritt: Körper führt, Wille folgt
  post(dt) {
    const A = this.anim, B = this.B; this.offT = Math.max(0, this.offT - dt);
    if (this.starr && this.state === 'up') { // vom Spieler geführt: der Körper folgt der Bewegung genau, nichts schiebt oder stolpert ihn
      for (const n of NAMES) { const b = B[n]; if (b.lost) continue; b.p.copy(b.tp1); b.q.copy(b.tq1); b.v.copy(b.tv).clampLength(0, 12); b.w.set(0, 0, 0); } this.lostT = 0; this.balance = 1; A.stagger = 0; A.shoved = 0;
    } else if (this.state === 'up') {
      const e = V().subVectors(B.pelvis.p, B.pelvis.tp1); const ey = e.y; e.y = 0; const l = e.length();
      if (A.mode === 'stand') { if (l > 0.025) { A.pos.addScaledVector(e, 0.16); A.vel.addScaledVector(e, Math.min(1.2, l * 5) * 0.55); } }
      const up = V(0, 1, 0).applyQuaternion(B.chest.q), upT = V(0, 1, 0).applyQuaternion(B.chest.tq1), tilt = up.angleTo(upT);
      if (this.ringt ? l > 0.75 : l > 0.42 || ey < -0.3 || tilt > (this.pull ? 0.85 : 1.05)) this.lostT = (this.lostT || 0) + dt; else this.lostT = 0;
      if (this.lostT > (this.ringt ? 0.5 : 0.07)) this.fall('gleichgewicht');
      if (A.mode === 'stand') { const sp = V().subVectors(A.vel, A.want).length(); if (!this.folgt && sp > 3.1 + 1.4 * this.balance) this.fall('schwung');
        for (const f of A.feet) { const b = B['foot' + f.S]; if (!f.planted && b.wallHit && A.vel.length() > 0.9 && b.touching !== 'world' && Math.random() < 0.05) { this.brain.say('Ups!', 1); A.lean.addScaledVector(A.vel, 0.12); this.balance *= 0.6; } } }
    }
    for (const n of NAMES) { // Aufpralle spüren
      const b = B[n]; if (b.lost) { if (b.impact > 1.2 && !(b.lastImp && this.phys.time - b.lastImp < 0.2)) { b.lastImp = this.phys.time; this.sound.thud(b.impact * 0.6); if (b.impact > 1.6) this.fx.pool(b.impactP.x, b.impactP.z, this.phys.heightAt(b.p.x, b.p.z, b.p.y), 0.05); } continue; } if (b.impact < 1.6) continue; const by = b.impactBy;
      if (by && by.group === 'npc') continue; if (by && (by.held || by.ignoreNpc)) continue; const foot = n.startsWith('foot'); if (this.state === 'up' && (foot || /farm|hand/.test(n)) && (!by || (by.mass < 3 && !(by.thrown > 0)))) continue; if (this.state === 'up' && foot && by) continue;
      const m = by ? by.mass : 30, i = b.impact, now = this.phys.time; if (b.lastImp && now - b.lastImp < 0.25) continue; b.lastImp = now;
      const sev = clamp((i - (by ? 1.8 : 2.4)) * (by ? 0.035 + Math.min(m, 12) * 0.012 : 0.1) * (n === 'head' ? 1.7 : foot || n.startsWith('hand') ? 0.5 : 1), 0, 1); if (i > 1.5) this.sound.thud(i * (foot ? 0.4 : 1));
      if (!by && i > 2.4) this.fx.puff(b.impactP, 3, 0.05);
      if (this.state === 'up' && by) { A.vel.addScaledVector(b.impactN, Math.min(2, i * Math.min(m, 25) / 75)); this.brain.startle(by, i); }
      if (sev > 0.04) this.hurt(n, b.impactP.clone(), sev, by ? 'ding' : 'sturz', b.impactN);
    }
  }

  upright(dt) { const A = this.anim; A.ctrl += (clamp(0.25 + this.balance, 0, 1) - A.ctrl) * (1 - Math.exp(-dt * 5)); if (this.out) this.fall('ohnmacht'); if (this.blood < 0.42) this.knockout(9, 'Blutverlust'); else if (!this.dmg.canStand && this.state === 'up') this.fall('kann nicht stehen'); }

  falling(dt) {
    const A = this.anim, B = this.B, c = B.chest, v = c.v, d = V(v.x, 0, v.z); if (d.length() < 0.35) d.copy(this.fallDir); d.normalize();
    const f = V(0, 0, 1).applyQuaternion(c.q), back = f.dot(d) < -0.25; A.spineFK.set(back ? 0.55 : 0.1, 0, 0); A.headAddT.set(back ? 0.6 : -0.45, 0, 0); A.legFK.L = [0.55, 0.8, 0.12]; A.legFK.R = [0.35, 0.95, 0.12];
    const gy = this.phys.heightAt(c.p.x, c.p.z, c.p.y), low = Math.min(B.footL.p.y, B.footR.p.y, B.pelvis.p.y) - gy, T = this.phys.time; this.airT = low > 0.12 ? (this.airT || 0) + dt : 0;
    if (!this.out && this.airT > 0.18 && (this.pull || v.y < -1.2)) { // hängt oder stürzt aus der Höhe: rudern und strampeln
      const q = this.pull ? 7 : 11; for (const S of ['L', 'R']) { const s = S === 'L' ? 1 : -1, a = T * q + (s > 0 ? 0 : 2.4); A.legFK[S] = [0.45 + 0.55 * Math.sin(a), 0.8 + 0.55 * Math.cos(a), 0.14]; if (!this.pull || !this.pull.n.endsWith(S)) A.setHand(S, { frame: 'chest', p: V(s * (0.42 + 0.08 * Math.cos(a)), 0.12 + 0.24 * Math.sin(a * 0.9), 0.12 + 0.2 * Math.cos(a)), n: V(0, -1, 0), curl: 0.05, pole: V(s * 0.6, -0.8, -0.3), speed: 20 }, 6); else A.setHand(S, null); }
      A.spineFK.set(0.1 + 0.12 * Math.sin(T * q), 0.2 * Math.sin(T * 5), 0.15 * Math.cos(T * 4)); A.headAddT.set(0, 0, 0); this.stillT = 0; this.stateT = Math.min(this.stateT, 1);
    } else if (!this.out && c.p.y > 0.22) { // sich mit den Armen abfangen
      const r = V(-d.z, 0, d.x); for (const S of ['L', 'R']) { const s = S === 'L' ? 1 : -1, side = Math.sign(r.dot(V(s, 0, 0).applyQuaternion(c.q))) || s; const g = this.phys.heightAt(c.p.x + d.x * 0.4, c.p.z + d.z * 0.4, c.p.y); A.setHand(S, { frame: 'world', p: c.p.clone().addScaledVector(d, 0.42).addScaledVector(r, side * 0.2).setY(Math.max(g + 0.04, c.p.y - 0.52)), n: V(0, -1, 0), curl: 0, speed: 16 }, 7); }
    } else A.freeHands();
    if (this.kralle && !this.brain.krallTick(this.kralle, dt)) this.kralle = null;
    if (c.v.length() < 0.55 && B.pelvis.v.length() < 0.55 && !(this.pull && this.airT > 0)) this.stillT += dt; else this.stillT = 0;
    if ((this.stillT > 0.35 && this.stateT > 0.5) || this.stateT > 7) { this.state = 'down'; this.stateT = 0; if (this.kralle) { this.brain.krallEnde(this.kralle); this.kralle = null; } A.headAddT.set(0, 0, 0); this.downFor = this.brain.downTime(); if (!this.out && this.shock > 0.25) this.sound.voice('stoehn', 0.7); }
  }
  // Beine tragen nicht: mit den Armen über den Boden ziehen, der Unterkörper schleift nach
  crawl(dt) {
    const A = this.anim, B = this.B, T = this.phys.time, D = this.dmg, S0 = ['L', 'R'].filter(S => D.can(S)), g = this.brain.crawlTo(), c = B.chest, d = g ? g.clone().sub(c.p).setY(0) : null; A.spineFK.set(-0.25, 0.15 * Math.sin(T * 3), 0); A.legFK.L = [0.1, 0.25, 0.12]; A.legFK.R = [0.15, 0.35, 0.12]; A.headAddT.set(-0.5, 0, 0);
    if (!d || d.length() < 0.55 || !S0.length || this.blood < 0.45) { this.cr = null; if (d && d.length() < 0.55) this.brain.arrived?.(dt); return false; } d.normalize(); const C = this.cr = this.cr || { t: 9, S: S0[0] }; C.t += dt; const per = 1.15 + (1 - this.blood) * 1.4 + this.brain.puste * 0.5;
    if (C.t > per) { C.t = 0; C.S = S0.length > 1 ? (C.S === 'L' ? 'R' : 'L') : S0[0]; const r = V(d.z, 0, -d.x), s = C.S === 'L' ? 1 : -1, p = c.p.clone().addScaledVector(d, 0.48).addScaledVector(r, s * 0.17); p.y = this.phys.heightAt(p.x, p.z, p.y + 0.1) + 0.035; C.p = p; if (Math.random() < 0.6) this.sound.voice(Math.random() < 0.5 ? 'uff' : 'stoehn', 0.5); this.sound.brush?.(1); }
    for (const n of NAMES) if (!/hand|foot|farm/.test(n)) B[n].fr = 0.16; // der Körper gleitet
    for (const S of S0) if (S === C.S) A.setHand(S, { frame: 'world', p: C.p, n: V(0, -1, 0), curl: 0.2, speed: 16 }, 6); else if (S0.length > 1 && C.t < 0.3) A.setHand(S, null);
    const pull = MathUtils.smoothstep(C.t / per, 0.3, 0.5) * (1 - MathUtils.smoothstep(C.t / per, 0.8, 1)); if (pull > 0) { const up = V(0, 1, 0).applyQuaternion(c.q), want = 0.7; for (const n of ['chest', 'spine', 'pelvis']) { const b = B[n]; if (b.lost) continue; const v = b.v.dot(d); if (v < want) b.v.addScaledVector(d, Math.min(want - v, 26 * dt) * pull); } const ax = V().crossVectors(up, d), e = ax.length(); if (e > 0.1) c.w.addScaledVector(ax, dt * 9 * pull); const f = V(0, 0, 1).applyQuaternion(c.q); if (f.y > 0.1) c.w.addScaledVector(up, dt * 12 * pull); } return true;
  }
  lying(dt) {
    const A = this.anim, p = clamp(this.totalPain, 0, 2), T = this.phys.time; A.look.w = 0.7;
    if (!this.out && !this.dmg.canStand) { this.stateT = 0; if (this.crawl(dt)) return; }
    if (this.out) { A.freeHands(); A.spineFK.set(0.05, 0, 0); A.legFK.L = [0.15, 0.25, 0.15]; A.legFK.R = [0.1, 0.35, 0.15]; this.stateT = 0; return; }
    const k = clamp(p * 0.8, 0, 1), wr = Math.sin(T * 1.7) * 0.2 * k; A.spineFK.set(0.15 + k * 0.5 + wr, noise(T * 0.6, 1) * 0.35 * k, noise(T * 0.5, 2) * 0.3 * k); A.legFK.L = [0.35 + k * 0.9 + wr, 0.6 + k * 1.0 - wr, 0.1]; A.legFK.R = [0.25 + k * 0.7 - wr, 0.5 + k * 1.1 + wr, 0.12];
    if (this.pull && this.B.chest.p.y > this.phys.heightAt(this.B.chest.p.x, this.B.chest.p.z, this.B.chest.p.y) + 0.55) { this.state = 'falling'; this.stateT = 0; return; } if (this.stateT > this.downFor && this.B.pelvis.v.length() < 0.7 && !this.pull) { if (this.bedraengt() && (this.wartT = (this.wartT || 0) + dt) < 3.5) return; this.wartT = 0; this.rise(); }
  }
  bedraengt() { const c = this.B.chest.p, p = this.B.pelvis.p; for (const o of this.fx.bl.people) { if (o === this || !o.active) continue; for (const k of ['pelvis', 'chest', 'footL', 'footR', 'head']) { const b = o.B[k]; if (b.lost) continue; const ax = p.x - c.x, az = p.z - c.z, u = clamp(((b.p.x - c.x) * ax + (b.p.z - c.z) * az) / (ax * ax + az * az || 1), -0.6, 1.5); if (Math.hypot(b.p.x - c.x - ax * u, b.p.z - c.z - az * u) < 0.36) return true; } } return false; } // jemand steht oder liegt auf ihm
  rise() {
    const A = this.anim, B = this.B, f = V(0, 0, 1).applyQuaternion(B.chest.q), up = V(0, 1, 0).applyQuaternion(B.pelvis.q), supine = f.y > -0.1; let d = supine ? up.clone().negate() : up.clone(); d.y = 0; if (d.lengthSq() < 0.02) d.set(0, 0, 1);
    const yaw = Math.atan2(d.x, d.z), pos = B.pelvis.p.clone(); pos.y = this.phys.heightAt(pos.x, pos.z, pos.y + 0.1); A.freeHands(); for (const n of NAMES) { A.t[n].q.copy(B[n].q); A.t[n].p.copy(B[n].p); }
    const seite = V(1, 0, 0).applyQuaternion(B.pelvis.q).y, W = (daten.auf || []).filter(k => (k.lage === 'rücken') === supine).flatMap(k => [[k, false, k.seite], [k, true, -k.seite]]).map(([k, sp, s]) => [k, sp, Math.abs(s - seite) + Math.random() * 0.35 + (k === this.letztAuf ? 0.3 : 0)]).sort((a, b) => a[2] - b[2])[0], heil = ['uarm', 'farm', 'hand', 'thigh', 'shin', 'foot'].every(b => ['L', 'R'].every(S => !B[b + S].lost && this.injury[b + S] < 0.75));
    if (W && heil && pos.y < 0.3) { this.letztAuf = W[0]; const v = clamp(1.5 - this.totalPain * 0.35 - (1 - this.blood) * 0.7 - this.brain.need.muede * 0.3, 0.6, 1.5); A.playKeys({ pos, yaw }, [{ t: 0 }, { t: W[0].dauer }], { speed: v, fade: 0.55, dyn: t => aufPose(W[0], W[1], t) }).glied = 1; } else // nach echter Aufnahme, sonst mit Stützpunkten
    A.playKeys({ pos, yaw }, supine ? SUPINE() : PRONE, { speed: clamp(1.15 - this.totalPain * 0.3 - (1 - this.blood) * 0.6 - this.brain.need.muede * 0.25, 0.45, 1.2), fade: 0.7 }); this.riseKeys = supine; this.state = 'rising'; this.stateT = 0; this.riseK = 0; const zf = this.brain.foe, zl = zf && this.brain.alive(zf) && zf.state === 'up' && !zf.ringt ? zf.B.pelvis.p.distanceTo(B.pelvis.p) : 9; if (supine && zl < 2.3 && !this.brain.friede && this.dmg.can('L') && this.dmg.can('R') && Math.random() < 0.75) { this.riseK = 1.1 + Math.random() * 1.2; this.riseP = 0; const K = A.playKeys({ pos, yaw }, [{ t: 0 }, { t: 9 }], { fade: 0.55, dyn: () => this.krebs() }); K.glied = 1; this.brain.log = 'kriecht rückwärts weg'; if (Math.random() < 0.6) this.brain.say(['Bleib weg!', 'Warte… warte!', 'Nein, nein…'][Math.random() * 3 | 0], 1.5, 3); } A.ctrl = 0.05; if (this.totalPain > 0.3) this.sound.voice('uff', 0.5);
  }
  // Auf Händen und Fersen rückwärts: die Augen bleiben beim anderen
  krebs() { const p = this.riseP, a = Math.sin(p), b = Math.sin(p + Math.PI), z = q => 0.12 * q, y = q => Math.max(0, -Math.cos(q)) * 0.07; return { p: [0.02 * a, 0.19 + 0.025 * Math.abs(a), 0], pr: [-0.72, 0.08 * a, 0.05 * a], c: [0.55, 0.1 * a, 0], h: [0.3, 0], fl: [0.17, y(p + Math.PI), 0.5 + z(b), -0.1], fr: [-0.17, y(p), 0.5 + z(a), -0.1], hl: [0.31, 0.04 + y(p), -0.3 + z(a)], hr: [-0.31, 0.04 + y(p + Math.PI), -0.3 + z(b)], hw: [1, 1], kl: [0.25, 1, 0.2], kr: [-0.25, 1, 0.2], el: [0.8, 0.4, -1], er: [-0.8, 0.4, -1], cu: [0.05, 0.05], gc: [0, 0] }; }
  rising(dt) {
    if (this.riseK > 0 && this.anim.keys && !this.out) { const K = this.anim.keys, z = this.brain.foe; this.riseK -= dt; this.stateT = Math.min(this.stateT, 0.5); const f = K.frame, zu = z ? Math.atan2(z.anim.pos.x - f.pos.x, z.anim.pos.z - f.pos.z) : f.yaw; if (this.anim.fade <= 0) { this.riseP += dt * 8.5; f.yaw += clamp(angDiff(zu, f.yaw), -0.9 * dt, 0.9 * dt); const v = 0.62 + 0.3 * Math.abs(Math.sin(this.riseP)), nx = f.pos.x - Math.sin(f.yaw) * v * dt, nz = f.pos.z - Math.cos(f.yaw) * v * dt; if (!this.world.blocked(nx - Math.sin(f.yaw) * 0.6, nz - Math.cos(f.yaw) * 0.6, 0.2)) { f.pos.x = nx; f.pos.z = nz; } else this.riseK = 0; if (Math.random() < dt * 5) this.sound.brush(1); } if (z) this.brain.focus(() => z.headPos, 0.4, 5); this.brain.log = 'kriecht rückwärts weg';
      if (this.riseK <= 0 || !z || z.state !== 'up') { this.riseK = 0; const Q = this.anim.playKeys({ pos: f.pos, yaw: f.yaw }, SUPINE(), { fade: 0.35, speed: clamp(1.2 - this.totalPain * 0.25, 0.6, 1.25) }); Q.time = 1.0; Q.glied = 1; } }
    const A = this.anim, B = this.B; A.ctrl += (1 - A.ctrl) * (1 - Math.exp(-dt * 2.6)); A.look.w = 0.8; if (this.out) { this.fall('ohnmacht'); return; }
    if (A.keys && !A.keys.done) { const e = B.pelvis.p.distanceTo(B.pelvis.tp1); if (e > 0.4 && this.stateT > 0.8) { this.badT = (this.badT || 0) + dt; if (this.badT > 0.6) { this.badT = 0; this.fall('nochmal'); return; } } else this.badT = 0; return; }
    this.stand(); this.brain.onStand();
  }
  ghost(on) { for (const n of NAMES) this.B[n].noStat = on; } // beim Klettern führen die Keyframes, nicht die Wandkollision
  // Von einer Keyframe-Haltung zurück in den freien Stand
  stand() { this.ghost(false); const A = this.anim, K = A.keys; if (K) { const c = K.cur || A.evalKeys(K), R = qy(K.frame.yaw), p = V(c.p[0], 0, c.p[2]).applyQuaternion(R).add(K.frame.pos); p.y = K.frame.pos.y + Math.max(0, c.p[1] - 0.95); const yaw = K.frame.yaw + (c.dreh || 0), loc = [c.fl, c.fr].map(a => { const w = V(a[0], 0, a[2]).sub(V(c.p[0], 0, c.p[2])).applyAxisAngle(V(0, 1, 0), -(c.dreh || 0)); return [w.x, 0, w.z]; }); A.setMode('stand', 0.35); A.resetFeet(p, yaw, loc); } else A.setMode('stand', 0.35); this.state = 'up'; this.stateT = 0; A.look.w = 1; }

  // ── Körperhaushalt ──
  physiology(dt) {
    const now = this.phys.time; if (this.stun > 0) { this.stun -= dt; if (this.stun <= 0) { if (this.blood < 0.45 || this.dmg.o2 < 0.35) this.stun = 1.5; else { this.out = false; this.brain.onWake(); } } }
    let bleed = 0;
    this.wounds.forEach(w => {
      w.age += dt; if (this.dmg.dead) w.bleed *= 1 - dt * 0.3; const held = this.brain.holding === w ? 0.35 : 1; w.pain = Math.max(w.sev * (w.band ? 0.06 : 0.16), (w.pain || 0) - dt * 0.055 * (w.band ? 2 : 1)); if (w.kind === 'schmerz' || w.sev < 0.35) { w.sev = Math.max(0, w.sev - dt * 0.03); }
      if (w.bleed > 0) { const r = w.bleed * held * (w.band ? 0.05 : 1); bleed += r; w.stain = Math.min(1, w.stain + dt * r * 0.9 * (1 - w.stain * 0.6)); w.drip = Math.min(1, w.drip + dt * r * 0.12); w.bleed = Math.max(0, w.bleed - dt * (this.out ? 0.09 : 0.012) * (w.band ? 6 : 1)); w.dropT -= dt * r * 5; if (w.dropT < 0 && !w.band) { w.dropT = 0.5 + Math.random(); const b = this.B[w.bone], p = b.toWorld(w.local, V()); this.fx.drop(p, b.velAt(p, V()).multiplyScalar(0.6), 0.008); if (this.state === 'down') { const y = this.phys.heightAt(p.x, p.z, p.y + 0.1); if (p.y - y < 0.25) this.fx.spot(p.x, p.z, y, 0.045 * Math.sqrt(r + 0.2)); } } }
    });
    this.wounds = this.wounds.filter(w => w.sev > 0.02 || w.stain > 0.05 || w.band);
    this.blood = clamp(this.blood - bleed * dt * 0.0065 * this.dmg.press + (bleed < 0.05 && this.dmg.rate < 0.001 && !this.dmg.dead ? dt * 0.006 : 0), 0, 1);
    for (const n of NAMES) { let base = 0; for (const w of this.wounds) if (w.bone === n) base = Math.max(base, w.pain * 0.55); this.pain[n] = Math.max(base, this.pain[n] - dt * 0.11); if (!this.wounds.some(w => w.bone === n && w.sev > 0.3 && !w.band)) this.injury[n] = Math.max(0, this.injury[n] - dt * 0.012); }
    const U = this.human.uni; U.uPale.value = clamp((1 - this.blood) * 1.5, 0, 1); U.uRed.value += ((this.brain.emo.wut * 0.8 + this.brain.need.warm * 0.4) - U.uRed.value) * dt * 2;
    const all = this.dmg.extra.length ? [...this.wounds, ...this.dmg.extra.filter(w => w.stain > 0.02 || w.bruise > 0.05)] : this.wounds;
    for (let i = 0; i < 12; i++) { const w = all[i], a = U.uW.value[i], b = U.uI.value[i]; if (!w || (w.stain < 0.01 && w.bruise < 0.05 && !w.band)) { a.w = 0; continue; } const p = this.human.bindPos(w.bone, w.local), cv = U.uC.value[i]; if (w.cd) { const q = w.cd.clone().applyQuaternion(this.human.bones[w.bone].userData.bq); cv.set(q.x, q.y, q.z, w.cl); } else cv.w = 0; a.set(p.x, p.y, p.z, 0.022 + 0.05 * Math.sqrt(w.stain) + 0.018 * w.bruise * (w.stain < 0.05 ? 1.4 : 0)); b.set(this.fx.blood ? Math.min(1, w.stain * 2.5) : 0, w.bruise, w.band, w.drip * 1.6); }
  }
  heal() { if (this.brain) { const b = this.brain; b.gibtAuf = false; b.wack = b.kos = b.wankt = b.gekruemmt = b.blind = b.dreckig = 0; b.leidet = b.nachsetzen = null; b.gemerkt = b.kennt = null; b.initReflexe(); b.initEcht(); b.initKopf(); } this.wuerge = 0; this.dmg.o2 = 1; this.dmg.reset(); this.gew?.flicken(); /* erst der ganze Körper, dann die Kleider darauf */ this.cr = null; for (const n of NAMES) B0fr(this.B[n], n); if (this.stun > 1e6) { this.stun = 0.01; this.out = true; } this.anim.shoved = 0; if (this.dmg.xon) this.dmg.xray(true); for (const w of this.wounds) { w.bleed = 0; } this.wounds = []; for (const n of NAMES) { this.pain[n] = 0; this.injury[n] = 0; this.anim.str[n] = 1; } this.blood = 1; this.shock = 0; this.balance = 1; if (this.out) { this.stun = 0.01; } this.handBlood = null; }

  // ── Dinge in Händen ──
  grabItem(S, b) { if (!b || b.held || !b.enabled) return false; if (this.held[S]) this.release(S); { const h = this.B['hand' + S], qi = h.q.clone().conjugate(); b.g0 = { p: b.p.clone().sub(h.p).applyQuaternion(qi), q: qi.multiply(b.q), t: 0 }; } b.rel = null; b.held = this; b.wake(); b.enabled = false; b.ignoreNpc = true; this.held[S] = b; if (b.kind === 'schwert') { const h = this.B['hand' + S]; h.im0 = h.im; h.ii0 = h.ii.clone(); h.im = 1 / (h.mass + b.mass); h.ii.multiplyScalar(0.3); } return true; }
  release(S, vel) { const b = this.held[S]; if (!b) return null; this.held[S] = null; const h = this.B['hand' + S]; if (h.im0) { h.im = h.im0; h.ii.copy(h.ii0); h.im0 = 0; } b.held = null; b.enabled = true; b.asleep = false; b.sleepT = 0; b.v.copy(vel || V().copy(h.v).clampLength(0, 3)); if (!vel || vel.length() < 5) { b.vmax = 5.5; this.later(0.9, () => { b.vmax = 0; }); } /* fallen gelassen, nicht geschleudert */ b.w.set(0, 0, 0); b.lp.copy(b.p); b.lq.copy(b.q); this.later(0.35, () => { if (!b.held) b.ignoreNpc = false; }); return b; }
  // Zweihändig halten: beide Hände sind in der Physik mit dem Gegenstand verbunden, er hat sein volles Gewicht
  carryItem(b) {
    if (!b || !b.enabled) return false; const B = this.B; this.carry = b; b.held = this; b.ignoreNpc = false; b.ignoreArms = true; b.wake(); b.canSleep = false; this.gripBad = 0; const G = this.phys.grips; G.length = 0;
    for (const S of ['L', 'R']) { const s = S === 'L' ? 1 : -1, h = B['hand' + S], la = b.handles ? V(-s * 0.03, -0.042, 0) : V(-s * 0.02, -0.01, 0); let lb; if (b.handles) { const w = b.toLocal(h.p, V()); lb = V(Math.sign(w.x) * b.handles.x, b.handles.y, 0); } else { lb = b.toLocal(h.toWorld(la, V()), V()); if (b.isBall) lb.setLength(b.half.x); } G.push({ a: h, la, b, lb, maxF: b.handles ? 900 : 600 }); }
    b.gscale = 1; return true;
  }
  dropCarry(vel) { const b = this.carry; if (!b) return null; this.carry = null; this.phys.grips.length = 0; this.anim.carryProp = null; this.anim.load = 0; b.held = null; b.gp = b.gr = 0; b.gscale = 1; b.canSleep = true; b.wake(); if (vel) b.v.copy(vel); this.later(0.45, () => { if (!b.held) b.ignoreArms = false; }); return b; }
  dropAll(keepSword) { for (const S of ['L', 'R']) if (!(keepSword && this.held[S]?.kind === 'schwert')) this.release(S); this.dropCarry(); }
  // Klingentreffer: t = Körper, dir = Bewegung der Klinge, bl = Klingenrichtung
  slash(t, p, dir, bl, E, stich, by, voll = true) {
    const A = this.anim, bone = t.name.replace(/x$/, ''), r = this.dmg.blade(t.name, p, dir, bl, E, stich, voll); if (this.state === 'up' && !this.dmg.dead) { const d = dir.clone().setY(0); if (d.lengthSq() > 0.01) A.vel.addScaledVector(d.normalize(), Math.min(1.1, 0.35 + E * 0.35)); A.shoved = 0.35; this.balance = Math.max(0.15, this.balance - 0.12 - E * 0.14); if (/thigh|shin/.test(bone) && r !== 'ab' && E > 0.7 && Math.random() < 0.4) this.fall('bein'); else if (A.mode === 'keys' && E > 0.6) this.fall('treffer'); } if (!this.dmg.dead && !this.out) { this.brain.zuckt(bone, dir.clone().normalize().multiplyScalar(10), clamp(E * 0.3, 0.08, 0.6), 'schnitt'); this.brain.respekt = Math.min(6, this.brain.respekt + 1.5 + E * 2.2); } if (by && by !== this && !this.dmg.dead) { if (this.brain.istFreund(by)) this.brain.freundTraf(by); else this.brain.foe = this.brain.foe || by; } return r;
  }
  later(t, f) { (this.timers = this.timers || []).push({ t, f }); }
  itemLoc(S, b) { const o = this.itemPose(S, b), g = b.g0; if (g && g.t < 0.2) { const u = MathUtils.smoothstep(g.t, 0, 0.2); o.p.lerpVectors(g.p, o.p.clone(), u); o.q.slerpQuaternions(g.q, o.q.clone(), u); } return o; }
  itemPose(S, b) { const s = S === 'L' ? 1 : -1; if (b.kind === 'schwert') return b.rel ? { p: b.rel.p.clone(), q: b.rel.q.clone() } : gripPose(s); if (b.griff !== undefined) { const g = gripPose(s), f = V(-s * (b.kind === 'knueppel' ? 0.037 : 0.0265), b.kind === 'knueppel' ? -0.014 : -0.012, 0); return { p: f.sub(V(0, b.griff, 0).applyQuaternion(g.q)), q: g.q }; } if (b.kind === 'verbandskasten') return { p: V(-s * 0.0265, -0.149, 0), q: new Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI / 2) }; return { p: b.kind === 'flasche' ? V(-s * 0.049, -0.018, 0) : b.kind === 'apfel' ? V(-s * 0.056, -0.026, 0.006) : b.kind === 'stein' ? V(-s * (0.013 + b.half.x * 0.95), -0.03, 0.004) : V(-s * (0.018 + b.half.x), -0.035, 0.01), q: b.kind === 'flasche' ? new Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2) : new Quaternion() }; }
  heldItems(dt) {
    this.timers = (this.timers || []).filter(o => (o.t -= dt) > 0 || (o.f(), false));
    for (const S of ['L', 'R']) { const b = this.held[S]; if (!b) continue; const h = this.B['hand' + S]; b.lp.copy(b.p); b.lq.copy(b.q); if (b.g0) b.g0.t += dt; const o = this.itemLoc(S, b); b.p.copy(o.p).applyQuaternion(h.q).add(h.p); b.q.copy(h.q).multiply(o.q); }
    const b = this.carry, A = this.anim; A.carryProp = b; if (b) {
      A.load += (clamp(b.mass / 20, 0, 1) - (A.load || 0)) * 0.1; b.tq0.copy(b.tq1); b.tq1.copy(qy(A.yaw + (b.yaw0 || 0))); b.tp1.copy(b.p); b.tw.set(0, 0, 0); b.gr = b.handles ? 7 : 0; b.almax = 60; b.gp = 0; const bad = this.phys.grips.some(g => g.err > 0.05); this.gripBad = bad ? this.gripBad + dt : 0; if (this.gripBad > 0.35) { this.dropCarry(); this.brain.say(['Mist, abgerutscht!', 'Zu schwer…'][Math.random() * 2 | 0], 1.4); this.brain.voice('uff', 0.6, 0.4); }
    }
  }

  // ── Rendern ──
  // War beim Rechnen noch außerhalb des Bildes, ist nach dem Kameraschwenk aber drin: Kleidung und Haare sofort nachziehen
  nachholen(cam, H0) { if (!this.unsichtbar || !this.active) return; PS.copy(this.B.chest.p).applyMatrix4(cam.matrixWorldInverse); const t = Math.tan(cam.fov * Math.PI / 360); if (PS.z > 1.2 || Math.abs(PS.x) > -PS.z * t * cam.aspect + 1.5) return; this.unsichtbar = false; this.kleid.g.visible = true; this.hair.mesh.visible = !this.human.uni.uPov.value; this.kleid.update(1 / 60, cam, 1); PIX.value = 0.8 * t / H0; this.hair.update(1 / 60, this, cam, H0); }
  render(a, dt, cam, H0) {
    const H = this.human, B = this.B, A = this.anim, U = H.uni, br = A.brv ?? 0, bd = A.breathDepth + (A.sigh || 0) * 2.2, calm = clamp(1.4 - bd * 0.35, 0.2, 1); for (const n of NAMES) { const b = B[n], o = H.bones[n]; o.position.lerpVectors(b.lp, b.p, a); o.quaternion.slerpQuaternions(b.lq, b.q, a);
      const x = H.bones[n + 'x']; if (x) { const X = this.dmg.X[n + 'x'], k = this.dmg.kink[n]; if (X?.used) { x.quaternion.slerpQuaternions(X.lq, X.q, a); x.position.lerpVectors(X.lp, X.p, a).add(V(0, -X.off, 0).applyQuaternion(x.quaternion)); } else { x.position.copy(o.position); x.quaternion.copy(o.quaternion); if (k?.q) x.quaternion.multiply(k.q); } } }
    this.handNach?.(H.bones, dt, a);
    for (const S of ['L', 'R']) { const o = H.bones['sch' + S], c = H.bones.chest, z = H.schulter[S], lose = this.dmg.lost.has('uarm' + S); o.quaternion.copy(c.quaternion); if (!lose) o.quaternion.slerp(QS.copy(H.bones['uarm' + S].quaternion).multiply(z.qb), 0.5); o.position.copy(z.j).applyQuaternion(c.quaternion).add(c.position).sub(PS.copy(z.j).applyQuaternion(o.quaternion)); }
    const r01 = br * 0.5 + 0.5; U.uBr.value = r01 * 0.0052 * bd; U.uBe.value = r01 * 0.0075 * (0.5 + calm) * Math.min(1.6, bd); U.uNos.value = (A.brIn ? r01 : 0) * 0.0007 * bd; U.uT.value += dt; U.uWet.value = this.wet; U.uSweat.value = this.sweat; U.uStub.value = H.dna.g > 0.5 ? 0 : this.hair.beard ? 1 : H.dna.bart; { const q = this.brain; U.uAuge.value.set(q.schwell.L, q.schwell.R, q.lippe); U.uDreck.value.set(q.schmutz.v, q.schmutz.h); U.uSonne.value = this.sunVis * (1 - (this.world.rain || 0)); H.face.schwell[0] = q.schwell.L; H.face.schwell[1] = q.schwell.R; H.face.lippen.forEach((m, i) => m.color.copy(H.face.lippenF[i]).lerp(BLAU, q.lippe * 0.75)); }
    if (this.raum) this.raumInv.copy(this.raum.matrixWorld).invert(); H.mesh.updateMatrixWorld(true); let weg = false, spar = 1; { const w = cam ? cam.position.distanceTo(B.head.p) : 3, viele = this.fx.bl.people.reduce((s, n) => s + (n.active ? 1 : 0), 0); if (cam && w > 1.5) { PS.copy(B.chest.p).applyMatrix4(cam.matrixWorldInverse); const t = Math.tan(cam.fov * Math.PI / 360); weg = PS.z > 1.2 || Math.abs(PS.x) > -PS.z * t * cam.aspect + 1.5; } spar = this.spar = (viele > 2 && w > 2 ? 2 : 1) + (w > 6 || NPC.arm && w > 1.8 ? 1 : 0); if (cam) { const st = weg ? 2 : this.low && this.human.uni.uPov.value ? 1 : this.dmg.lost.size || w < (this.low ? 1.7 : 2.4) * (cam.fov < 50 ? 1.3 : 1) ? 0 : w < 7 ? 1 : 2; const s2 = st === 0 && U.uPov.value && !this.dmg.lost.size && H.mesh.geometry.userData.pov ? 'pov' : st; if (H.mesh.geometry.userData.st !== s2) stufe(H.mesh.geometry, s2); } H.face.selten = weg ? 12 : w > 6 ? 5 : (w > 2.2 || this.low ? 2 : 1) + (spar - 1) * 2; } if (cam) { const nah = cam.position.distanceTo(B.head.p) < 2.6; for (const q of this.kleid.teile) q.mesh.castShadow = nah || q.geschnitten; } /* von weitem wirft der Körper darunter denselben Schatten */ this.unsichtbar = weg; this.kleid.g.visible = this.active && !weg; this.hair.mesh.visible = this.active && !weg && !U.uPov.value; if (!weg) this.kleid.update(dt, cam, spar); if (dt > 1e-4) this.rinn.update(dt);
    for (const S of ['L', 'R']) { const b = this.held[S]; if (!b) continue; const o = H.bones['hand' + S], loc = this.itemLoc(S, b); b.mesh.position.copy(loc.p).applyQuaternion(o.quaternion).add(o.position); b.mesh.quaternion.copy(o.quaternion).multiply(loc.q); }
    // Lidschlag: schnell zu (70 ms), langsamer auf (150 ms); Doppelblinzeln, unvollständige Lidschläge, müde langsamer
    const br2 = this.brain, E = br2.emo, tired = br2.need.muede; this.blinkT -= dt; const L = A.look; if (L.shift) { L.shift = 0; if (Math.random() < 0.45) br2.blink(1); }
    if (this.blinkT < 0) { this.blinkT = Math.max(0.35, (1.6 + Math.random() * 4.4) * (1 - E.angst * 0.45) * (E.schreck > 0.5 ? 1.8 : 1)); br2.blink(Math.random() < 0.16 ? 2 : 1); this.lidA = Math.random() < 0.14 ? 0.55 : 1; }
    if (br2.blinkQ > 0 && this.lidT > 0.24) { br2.blinkQ--; this.lidT = 0; }
    this.lidT += dt * (1 - tired * 0.45); const t = this.lidT, f = H.face; f.target.blink = this.dmg.dead ? 0.45 : this.out ? 1 : (t < 0.07 ? t / 0.07 : t < 0.1 ? 1 : t < 0.25 ? 1 - (t - 0.1) / 0.15 : 0) * (this.lidA ?? 1);
    // Pupillen: Helligkeit und Erregung
    const sun = this.world.sunDir; if (sun && (this.svT = (this.svT || 0) - dt) < 0) { this.svT = 0.12; const h = B.head.p; let hit = false; for (let i = 1; i < 26 && !hit; i++) { const x = h.x + sun.x * i * 0.25, y = h.y + sun.y * i * 0.25, z = h.z + sun.z * i * 0.25; for (const s of this.phys.bei(x, z)) if (Math.abs(x - s.c.x) < s.half.x && Math.abs(y - s.c.y) < s.half.y && Math.abs(z - s.c.z) < s.half.z) { hit = true; break; } } this.sunT = hit ? 0.12 : 1; } this.sunVis += ((this.sunT ?? 1) - this.sunVis) * Math.min(1, dt * 6);
    this.muskeln = this.muskeln || new Muskeln(this); this.muskeln.update(dt);
    f.update(dt, L.eyeY, L.eyeP, 1.18 - this.sunVis * 0.25 + E.angst * 0.5 + clamp(this.totalPain, 0, 1) * 0.3);
    if (cam) { PIX.value = 0.8 * Math.tan(cam.fov * Math.PI / 360) / H0; const hr = this.hair; hr.wet = this.wet; hr.wind.copy(this.world.wind).multiplyScalar(0.28); hr.u.uVis.value = this.sunVis * (1 - (this.world.rain || 0) * 0.65); if (sun) hr.u.uSun.value.copy(sun); hr.spar = spar; if (!weg) hr.update(dt, this, cam, H0); }
  }
}
