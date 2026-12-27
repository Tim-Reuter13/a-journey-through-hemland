// Kämpfe mit mehreren: Wer gehört zu wem, wen nehme ich mir vor, wo stelle ich mich hin, wann bin ich dran und wem muss ich helfen?
// Zwei gegen einen nehmen ihn in die Zange und schlagen abwechselnd. Wer allein steht, versucht beide hintereinander zu bekommen.
import { Vector3, MathUtils } from 'three';
import { angDiff } from './animator.js';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), { clamp } = MathUtils, R = Math.random, pick = a => a[(R() * a.length) | 0], rr = (a, b) => a + R() * (b - a);
const NAMEN = { kalle: 'Kalle', mia: 'Mia', feind: 'Ralf', feind2: 'Viktor', freund: 'Samuel' };
export const nameVon = n => NAMEN[n?.id] || 'er';

export const Gruppe = {
  initGruppe() { this.team = null; this.dabei = false; this.grT = 0; this.spaet = 0; this.rufT = 3; },
  mannschaft() { return this.team || (this.role === 'feind' ? 'B' : 'A'); },
  istFreund(o) { return !!o && o !== this.npc && o.brain.mannschaft() === this.mannschaft(); },
  imKampf(o) { return o.active && !o.dmg.dead && o.brain.dabei && !o.brain.gibtAuf; },
  gegnerL() { return this.andere().filter(o => !this.istFreund(o) && this.imKampf(o)); },
  kameraden() { return this.andere().filter(o => this.istFreund(o) && this.imKampf(o)); },
  steht(o) { return o.state === 'up' && !o.out && !o.ringt; },
  krieg() { return !!this.W.krieg && this.dabei; },

  // Alle paar Augenblicke: Wer ist gerade der Richtige für mich?
  gruppeTick(dt) {
    if (!this.krieg()) return; const n = this.npc; this.spaet = Math.max(0, this.spaet - dt); if (n.out || n.dmg.dead || this.gibtAuf || (this.grT -= dt) > 0) return; this.grT = rr(0.3, 0.5);
    const E = this.gegnerL(), K = this.kameraden(), fit = E.filter(z => !z.out && z.dmg.canStand); if (!E.length || (!fit.length && !this.tod)) { this.schluss(); return; }
    let best = null, bs = -99; for (const z of E) { const b = z.brain, l = z.B.chest.p.distanceTo(n.B.chest.p); let s = 2 - l * 0.36 + (z === this.foe ? 0.7 : 0); if (b.foe === n) s += 0.45 + (b.phaseK && l < 2 ? 0.6 : 0); s -= K.filter(k => k.brain.foe === z).length * (E.length > K.length ? 0.75 : 0.4); if (z.state !== 'up') s -= 0.7; if (z.out || !z.dmg.canStand) s -= this.tod || this.role === 'feind' ? 1.6 : 9; const op = b.foe; if (op && this.istFreund(op) && (op.state !== 'up' || op.ringt || op.brain.ernst() > 1.2)) s += 0.9; s += (1 - this.fit(z)) * 0.35 * (this.koennen + 0.4); if (s > bs) { bs = s; best = z; } }
    if (best && best !== this.foe && !this.phaseK && !n.ringt && n.state === 'up') { const alt = this.foe; this.foe = best; this.L = null; if (alt && this.imKampf(alt)) { this.grund = best.brain.foe !== n && best.brain.foe && this.istFreund(best.brain.foe) ? 'hilft ' + nameVon(best.brain.foe) : 'nimmt sich ' + nameVon(best) + ' vor'; if (R() < 0.5) this.zuruf(best); } }
    if ((this.rufT -= 0.4) < 0 && K.length) { this.rufT = rr(4, 9); if (this.foe && K.some(k => k.brain.foe === this.foe)) this.say(pick(['Von hinten!', 'Lenk ihn ab!', 'Du links, ich rechts!', 'Lass ihn nicht raus!']), 1.4, 2); else if (this.foe && E.length > 1) this.say(pick(['Ich hab den hier!', 'Hinter dir!', 'Nimm du den anderen!']), 1.4, 2); }
  },
  // Zweimal k.o. im selben Kampf heißt: liegen bleiben. Nur wenn es um alles geht, steht man wieder auf.
  wachtAuf() { if (!this.krieg() || this.tod) return; this.koN = (this.koN || 0) + 1; if (this.koN < 2 && this.gegnerL().some(z => !z.out)) return; this.gibtAuf = true; this.npc.downFor = Math.max(this.npc.downFor || 0, this.npc.stateT + rr(4, 7)); this.say(pick(['Genug… ich bleib liegen.', 'Ich kann nicht mehr.', 'Ihr habt gewonnen.']), 2.6, 5); this.denkt('Einfach liegen bleiben.'); },
  zuruf(z) { this.say(this.role === 'feind' ? pick(['Jetzt du.', 'Hey! Hierher!', 'Zu dir komm ich auch noch.']) : pick(['Hey! Lass ' + (z.brain.foe ? nameVon(z.brain.foe) : 'das') + ' in Ruhe!', 'Hier bin ich!', 'Ich nehm ' + nameVon(z) + '!']), 1.5, 2); },
  // Keiner mehr übrig: durchatmen, nach den eigenen Leuten sehen
  schluss() {
    this.dabei = false; this.koN = 0; { const n = this.npc; n.later(5, () => { if (!this.foe) this.gibtAuf = false; }); } this.foe = null; this.grund = ''; const n = this.npc; if (this.cur?.name === 'kampf') this.stop(); this.stanceOff(); if (n.state !== 'up' || n.out) return; const w = this.andere().filter(o => this.istFreund(o) && o.state !== 'up')[0];
    this.run('danach', w && !w.dmg.dead ? this.siehtNach(w) : this.aufatmen(w), 2, w ? 'sieht nach ' + nameVon(w) : 'atmet auf');
  },
  *aufatmen(w) { const A = this.A; if (this.armed) { yield* this.lower(); const S = this.armed; if (S) { this.npc.release(S); this.sw = null; this.hand(S, null); } } if (w) { yield* this.trauert(w); return; } this.say(this.role === 'feind' ? pick(['Und jetzt liegen sie.', 'Leichter als gedacht.']) : pick(['Ist es… vorbei?', 'Wir haben’s geschafft.', 'Alle noch ganz?']), 2.2, 3); yield* this.pant(); A.torsoT.set(0, 0, 0); },
  *siehtNach(w) {
    const A = this.A; if (this.armed) { yield* this.lower(); const S = this.armed; if (S) { this.npc.release(S); this.sw = null; this.hand(S, null); } } this.say(pick(['Alles okay?', nameVon(w) + '! Sag was!', 'Bleib liegen, ich komm!']), 2, 3); yield* this.anKoerper(w, 0.62); if (w.dmg.dead) { yield* this.trauert(w); return; }
    if (w.out) { yield* this.wachRuettler(w); return; } if (w.dmg.canStand && w.state === 'down') { yield* this.versoehnen(w); return; } if (this.verarzten && w.wounds.some(q => q.bleed > 0.05 && !q.band)) yield* this.verarzten(w); void A;
  },

  // ── Aufstellung ──
  // Wird nach jeder Laufentscheidung im Kampf aufgerufen und biegt den Weg passend zur Gruppe
  teamSchritt(w) {
    if (!this.krieg() || !this.foe) return; const n = this.npc, p = this.A.pos, f = this.foe.B.chest.p, mx = p.x - f.x, mz = p.z - f.z, l = Math.hypot(mx, mz) || 1, ich = Math.atan2(mx, mz);
    for (const k of this.kameraden()) { const q = k.B.chest.p, dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz) || 1; if (k.brain.foe === this.foe && l < 3.2 && k.state === 'up') { const df = angDiff(ich, Math.atan2(q.x - f.x, q.z - f.z)), a = Math.abs(df); if (a < 2.3) { const s = (df >= 0 ? 1 : -1) * 0.75 * (1 - a / 2.3); w.x += mz / l * s; w.z -= mx / l * s; } } if (d < 1.0) { const s = (1.0 - d) * 1.6; w.x += dx / d * s; w.z += dz / d * s; } }
    // Allein gegen mehrere: weg vom zweiten, bis beide in einer Linie stehen
    for (const z of this.gegnerL()) { if (z === this.foe || !this.steht(z)) continue; const q = z.B.chest.p, dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz) || 1; if (d > 2.8) continue; const s = 0.7 * (1 - d / 2.8) + (z.brain.foe === n ? 0.15 : 0); w.x += dx / d * s; w.z += dz / d * s; }
    const v = w.length(); if (v > 1.7) w.multiplyScalar(1.7 / v);
  },
  // Bin ich dran? Zwei schlagen nicht gleichzeitig auf denselben ein, und niemand haut durch den eigenen Mann
  dran() {
    if (!this.krieg() || !this.foe) return true; const p = this.A.pos, f = this.foe.B.chest.p, dx = f.x - p.x, dz = f.z - p.z, l = Math.hypot(dx, dz) || 1;
    for (const k of this.kameraden()) { const q = k.B.chest.p, ax = q.x - p.x, az = q.z - p.z, u = (ax * dx + az * dz) / l, s = Math.abs(ax * dz - az * dx) / l; if (u > 0 && u < l + 0.5 && s < (this.armed ? 0.75 : 0.35)) return false; if (this.spaet <= 0 && k.brain.foe === this.foe && k.brain.phaseK && k.brain.phaseK.p !== 'zurück') { this.spaet = 0; if (R() < 0.75) return false; } } return true;
  },
  // Der Gegner ringt mit einem von uns am Boden: herunterreißen oder nachtreten
  *helfenBoden(foe) {
    const A = this.A, G = foe.ringt; if (!G) return; const oben = G.o === foe, f = oben ? G.u : G.o; if (!this.istFreund(f)) { A.want.set(0, 0, 0); yield; return; } this.log = 'hilft ' + nameVon(f); this.grund = oben ? 'zieht ihn von ' + nameVon(f) + ' runter' : 'tritt zu, solange er unten liegt'; this.stanceOff(); this.frei?.(); if (R() < 0.7) this.say(oben ? pick(['Runter von ' + nameVon(f) + '!', 'Lass los!']) : pick(['Halt ihn fest!', 'Hab ihn!']), 1.5, 3);
    for (let t = 0; t < 3.5 && foe.ringt === G; t += this.dt) { const c = foe.B.chest.p, d = V(c.x - A.pos.x, 0, c.z - A.pos.z), l = d.length() || 1; A.wantYaw = Math.atan2(d.x, d.z); this.focus(() => foe.headPos, 0.4, 4); if (l < 0.72 && Math.abs(angDiff(A.wantYaw, A.yaw)) < 0.4) break; A.want.copy(d.multiplyScalar(1 / l)).multiplyScalar(clamp((l - 0.55) * 3, 0.3, 2.4)); yield; } A.want.set(0, 0, 0); if (foe.ringt !== G) return;
    if (oben && R() < 0.7) { // am Kragen packen und nach hinten wegreißen
      for (const S of ['L', 'R']) this.hand(S, { frame: 'world', p: () => foe.B.chest.toWorld(V(S === 'L' ? -0.12 : 0.12, 0.12, -0.12), V()), n: V(0, -0.4, 1).applyAxisAngle(V(0, 1, 0), A.yaw), curl: 0.9, pole: V(S === 'L' ? 1 : -1, -0.5, -0.3), speed: 16 }, 6); A.torsoT.set(0.65, 0, 0); A.crouch0 = 0.35; yield* this.wait(0.45); if (foe.ringt === G) { const zu = V(-Math.sin(A.yaw), 0, -Math.cos(A.yaw)); this.voice('wut', 0.8, 0.5); A.torsoT.set(-0.15, 0.4, 0); A.want.copy(zu).multiplyScalar(1.2); G.ende('weggezogen'); foe.ringt = f.ringt = null; foe.fall('weggezogen'); for (const k of ['chest', 'head', 'spine', 'pelvis']) if (!foe.B[k].lost) foe.B[k].v.addScaledVector(zu, k === 'pelvis' ? 1.6 : 2.6).y += 0.8; f.brain.say?.(pick(['*hust* Danke!', 'Das war knapp!']), 1.6, 3); } yield* this.wait(0.35); this.hand('L', null); this.hand('R', null); A.torsoT.set(0, 0, 0); A.crouch0 = 0; A.want.set(0, 0, 0);
    } else { const vor = foe.balance; yield* this.nachtreten(foe); if (oben && foe.ringt === G && R() < 0.4) { G.ende('getreten'); foe.ringt = f.ringt = null; foe.fall('getreten'); } void vor; } yield* this.wait(rr(0.3, 0.8));
  },
  freundTraf() { if (R() < 0.8) this.say(pick(['Pass doch auf!', 'Ich bin’s, verdammt!', 'Au! Auf welcher Seite stehst du?!']), 1.6, 4); },
};
