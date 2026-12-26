// Muskelspiel: 22 Muskelgruppen je Seite. Wie stark jeder Muskel arbeitet, folgt aus Gelenkwinkeln, Bewegung, Haltearbeit
// gegen die Schwerkraft, Last, Griff und Anstrengung. Ergebnis: Muskelbäuche, die sich heben und verkürzen, Zittern unter Last,
// hervortretende Adern und weiches Gewebe, das nachschwingt.
import { Vector3, Quaternion, MathUtils } from 'three';
import { noise } from './animator.js';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), clamp = MathUtils.clamp, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const MUSK = ['PECO', 'PECU', 'DELA', 'DELL', 'DELP', 'BIC', 'TRIL', 'TRIS', 'BRA', 'FLEX', 'EXT', 'BRR', 'TRAO', 'TRAM', 'LAT', 'SCAP', 'ERE', 'SERR', 'OBL', 'ABO', 'ABU', 'SCM'], I = Object.fromEntries(MUSK.map((n, i) => [n, i]));
const HUB = [6.5, 7.5, 6.5, 6.5, 6.5, 14, 8.5, 7.5, 5.5, 6.5, 5.5, 6.5, 9, 9, 10.5, 8, 8, 4.2, 4.5, 5, 4.2, 5.5].map(x => x / 1000);
const du = V(), df = V(), dw = V(), q = new Quaternion(), v0 = V(), v1 = V();

export class Muskeln {
  constructor(npc) { this.n = npc; this.a = new Float32Array(44); this.z = new Float32Array(44); this.pump = 0; this.last = {}; this.jp = V(); this.jv = V(); this.spann = 0; this.pv = V(); }
  update(dt) {
    const n = this.n, B = n.B, A = n.anim, U = n.human.uni, b = n.brain, Z = this.z, t = U.uT.value; if (dt <= 0) return; const tot = n.dmg.dead || n.out, E = b.emo, angst = tot ? 0 : clamp(E.angst * 0.5 + E.wut * 0.55 + clamp(n.totalPain, 0, 1) * 0.5 + (b.foe ? 0.25 : 0), 0, 1), kalt = b.cold ? 0.35 : 0, P = this.pose || {}, pose = P.k || 0; Z.fill(0);
    const ci = q.copy(B.chest.q).conjugate(), klettert = n.state !== 'up' && n.state !== 'down' && !tot ? 0.35 : 0, haengt = A.mode === 'keys' && B.handL.p.y > B.head.p.y + 0.12 && B.handR.p.y > B.head.p.y + 0.12 ? 1 : 0; let muehe = 0; const rueck = [0, 0];
    for (const S of ['L', 'R']) {
      const o = S === 'L' ? 0 : 22, s = S === 'L' ? 1 : -1, ua = B['uarm' + S], fa = B['farm' + S], ha = B['hand' + S], M = (k, w) => { const i = I[k] + o; if (w > Z[i]) Z[i] = w; };
      dw.set(0, -1, 0).applyQuaternion(ua.q); du.copy(dw).applyQuaternion(ci); df.set(0, -1, 0).applyQuaternion(fa.q); const beug = Math.acos(clamp(dw.dot(df), -1, 1)), seit = du.x * s, hoch = du.y, vor = du.z, L = this.last[S] || (this.last[S] = { beug, du: du.clone() });
      const bd = (beug - L.beug) / dt, sv = v0.copy(du).sub(L.du).divideScalar(dt); L.beug = beug; L.du.copy(du); const halt = tot ? 0 : Math.sqrt(Math.max(0, 1 - dw.y * dw.y)), dinge = n.held[S] ? (n.held[S].kind === 'schwert' ? 0.45 : 0.15) : 0, trag = n.carry ? clamp(n.carry.mass / 22, 0.25, 1) : 0, last = tot ? 0 : clamp(dinge + trag + haengt * 0.9 + (n.ringt ? 0.6 : 0), 0, 1.2), kraft = ss(3, 13, Math.abs(bd)) * 0.7, zug = ss(2, 9, sv.length());
      let faust = 0, c = 0; for (const f of n.human.fingers) if (f.S === S && f.i !== 'T') { faust += f.c || 0; c++; } faust = tot ? 0 : clamp(faust / Math.max(1, c) / 1.6, 0, 1) * (0.45 + last * 0.6 + angst * 0.4);
      const bu = ss(0.3, 2.3, beug); L.bu = bu; // Verkürzung
      M('BIC', bu * (0.30 + 0.45 * halt + last * 0.75) + (bd > 0 ? kraft : 0)); M('BRA', bu * 0.5 + last * 0.5); M('BRR', bu * 0.35 + last * 0.6 + faust * 0.3); M('TRIL', (1 - bu) * (0.12 + 0.35 * halt * Math.max(0, -vor + 0.4)) + (bd < 0 ? kraft : 0) + (n.state === 'rising' ? 0.7 * (1 - bu) : 0)); M('TRIS', Z[I.TRIL + o] * 0.95); M('FLEX', 0.1 + faust); M('EXT', 0.08 + faust * 0.6 + ss(0.1, 0.8, 1 - faust) * 0.05);
      const arb = halt * (0.55 + last * 0.6); M('DELL', ss(0.1, 0.9, seit) * arb + ss(-0.2, 0.6, hoch) * 0.5); M('DELA', ss(0.05, 0.9, vor) * arb + zug * 0.35 * (vor > 0)); M('DELP', ss(0.0, 0.7, -vor) * (arb + 0.2) + zug * 0.3 * (vor < 0)); rueck[S === 'L' ? 0 : 1] = ss(-0.05, 0.55, -vor);
      const quer = ss(0.45, -0.35, seit) * ss(0.1, 0.8, vor); M('PECO', quer * (0.35 + last * 0.7) + zug * 0.45 * (vor > 0) + ss(0.2, 0.9, vor) * arb * 0.35); M('PECU', quer * (0.4 + last * 0.7) + zug * 0.4 * (vor > 0));
      M('LAT', haengt * 0.9 + klettert * 0.5 + rueck[S === 'L' ? 0 : 1] * (0.25 + 0.5 * last) + zug * 0.35 * (vor <= 0) + trag * 0.3); M('SCAP', rueck[S === 'L' ? 0 : 1] * 0.6 + zug * 0.4 + ss(0.2, 0.9, seit) * arb * 0.5); M('TRAO', ss(-0.35, 0.7, hoch) * 0.75 + trag * 0.75 + clamp((A.shrug || 0) / 0.045, 0, 1) * 0.8 + angst * 0.3); M('SERR', ss(0.4, 1, vor) * arb * 0.8 + haengt * 0.5); muehe = Math.max(muehe, last * 0.7, kraft, faust * 0.6);
    }
    { // Rumpf
      const flach = v0.set(0, 1, 0).applyQuaternion(B.chest.q), beckenQ = v1.set(0, 0, 1).applyQuaternion(B.pelvis.q), brustV = du.set(0, 0, 1).applyQuaternion(B.chest.q), vorn = tot ? 0 : flach.dot(beckenQ), dreh = tot ? 0 : clamp(Math.asin(clamp(beckenQ.x * brustV.z - beckenQ.z * brustV.x, -1, 1)), -1, 1), atem = clamp((A.breathDepth || 0.4) - 0.7, 0, 1) * (0.5 + 0.5 * (A.brv || 0)), steht = n.state === 'up' ? 1 : 0.2, nah = rueck[0] * rueck[1];
      const kopf = df.set(0, 0, 1).applyQuaternion(B.head.q).applyQuaternion(q.copy(B.chest.q).conjugate()), kd = Math.atan2(kopf.x, kopf.z);
      for (const o of [0, 22]) { const s = o ? -1 : 1, M = (k, w) => { const i = I[k] + o; if (w > Z[i]) Z[i] = w; }; M('ERE', steht * (0.16 + ss(0.08, 0.7, vorn) * 0.75 + (n.carry ? 0.45 : 0)) + haengt * 0.2); M('ABO', (n.state === 'rising' ? 0.75 : 0) + ss(0.05, 0.5, -vorn) * 0.35 + ss(0.3, 1.2, Math.abs(dreh)) * 0.4 + angst * 0.4 + atem * 0.45 + muehe * 0.3); M('ABU', Z[I.ABO + o] * 0.9); M('OBL', ss(0.08, 0.7, dreh * s) * 0.7 + muehe * 0.25 + angst * 0.2 + atem * 0.2); M('SERR', atem * 0.5); M('TRAM', nah * 0.95 + rueck[o ? 1 : 0] * 0.35 + (n.carry ? 0.35 : 0) + haengt * 0.6); M('SCM', tot ? 0 : ss(0.15, 1.0, -kd * s) * 0.9 + angst * 0.55 + atem * 0.5 + (b.wuergt || n.wuerge ? 0.7 : 0)); }
    }
    this.spann += (pose - this.spann) * (1 - Math.exp(-dt * 7)); if (this.spann > 0.01) for (let i = 0; i < 44; i++) { const w = (P.m?.[MUSK[i % 22]] ?? 0.55) * this.spann; if (w > Z[i]) Z[i] = w; }
    // Pumpe: Arbeit füllt die Muskeln mit Blut, Adern treten hervor
    this.pump = clamp(this.pump + (muehe * 0.05 + this.spann * 0.16 + b.puste * 0.03 - 0.018) * dt, 0, 1); const ermued = this.spann * 0.6 + muehe * 0.35 + kalt + angst * 0.2, M = U.uM.value, G = n.human.uni.uFett || 0;
    for (let i = 0; i < 44; i++) { let z = clamp(Z[i], 0, 1); const k = 1 - Math.exp(-dt * (z > this.a[i] ? 15 : 5.5)); this.a[i] += (z - this.a[i]) * k; let a = this.a[i]; a += ermued * a * 0.10 * noise(t * 11 + i * 3.7, i) + kalt * 0.10 * Math.max(0, noise(t * 17 + i, 7)); const g = i % 22, s = g === I.BIC ? 0.55 + 0.75 * (this.last[i < 22 ? 'L' : 'R']?.bu || 0) : 1; M[i] = HUB[g] * (n.human.staerke || 1) * (-0.20 + (1.20 * a + 0.16 * this.pump) * s); }
    U.uAder.value += (clamp(this.pump * 0.65 + this.spann * 0.55 + muehe * 0.35 + angst * 0.1, 0, 1) * (tot ? 0.2 : 1) - U.uAder.value) * (1 - Math.exp(-dt * 2)); U.uGans.value += ((b.cold ? 0.9 : 0) + (E.angst > 0.7 ? 0.4 : 0) + n.wet * 0.3 - U.uGans.value) * (1 - Math.exp(-dt * 0.8));
    // Weiches Gewebe schwingt der Brust hinterher
    const h = Math.min(dt, 0.033), av = v0.copy(B.chest.v).sub(this.pv); this.pv.copy(B.chest.v); av.clampLength(0, 1.2); this.jv.addScaledVector(av, -0.32); for (let i = 0; i < 2; i++) { this.jv.addScaledVector(this.jp, -620 * h / 2); this.jv.multiplyScalar(Math.exp(-9 * h / 2)); this.jp.addScaledVector(this.jv, h / 2); } if (this.jp.length() > 0.013) this.jp.setLength(0.013); U.uWab.value.copy(this.jp);
  }
}

const sg = S => S === 'L' ? 1 : -1, alle = w => Object.fromEntries(MUSK.map(m => [m, w]));
export const Posen = {
  // Muskeln zeigen: Bizeps von vorn, Rücken, Brust. Dreht sich dafür zur Kamera bzw. von ihr weg.
  *posen(was) {
    const A = this.A, n = this.npc, zu = () => Math.atan2(this.player.x - A.pos.x, this.player.z - A.pos.z), X = n.muskeln, los = ['bizeps', 'rucken', 'brust']; const L = was ? [was] : los;
    try { for (const k of L) {
      const hinten = k === 'rucken'; yield* this.turn(zu() + (hinten ? Math.PI : 0)); if (hinten) this.focus(null, 0, 0); else this.focus(() => this.player, 3, 2);
      if (k === 'bizeps' || hinten) { for (const h of ['L', 'R']) this.hand(h, { frame: 'chest', p: V(sg(h) * 0.355, 0.335, hinten ? -0.02 : 0.05), n: V(-sg(h), -0.3, 0), curl: 1.35, pole: V(sg(h), -0.05, hinten ? -0.5 : -0.15), speed: 7 }, 5); A.torsoT.set(hinten ? -0.16 : -0.05, 0, 0); X.pose = { k: 1, m: { ...alle(0.45), BIC: 1, BRA: 0.9, BRR: 0.9, FLEX: 0.95, EXT: 0.8, DELL: 0.95, DELA: 0.7, DELP: hinten ? 1 : 0.6, TRIL: 0.75, TRIS: 0.7, LAT: 0.95, SCAP: 1, TRAM: 1, TRAO: 0.85, ERE: hinten ? 1 : 0.5, ABO: 0.75, ABU: 0.65, SERR: 0.7, OBL: 0.6 } }; yield* this.wait(hinten ? 1.9 : 2.2);
        if (hinten) { for (const h of ['L', 'R']) this.hand(h, { frame: 'pelvis', p: V(sg(h) * 0.175, 0.13, 0.03), n: V(-sg(h), 0, 0), curl: 0.9, pole: V(sg(h), 0.05, 0.12), speed: 6 }, 5); A.torsoT.set(0.04, 0, 0); A.shrug = 0.012; X.pose = { k: 1, m: { ...alle(0.4), LAT: 1, SCAP: 0.9, TRAM: 0.85, TRAO: 0.6, ERE: 1, DELP: 0.7, TRIL: 0.8, TRIS: 0.8 } }; yield* this.wait(2.0); A.shrug = 0; } }
      else { for (const h of ['L', 'R']) this.hand(h, { frame: 'chest', p: V(sg(h) * 0.05, -0.17, 0.25), n: V(-sg(h), 0, 0), curl: 1.3, pole: V(sg(h), 0.1, 0.1), speed: 7 }, 5); A.torsoT.set(0.12, 0, 0); A.shrug = 0.02; X.pose = { k: 1, m: { ...alle(0.6), PECO: 1, PECU: 1, TRAO: 1, SCM: 0.9, DELA: 1, DELL: 0.9, BIC: 0.85, FLEX: 1, ABO: 1, ABU: 0.9, OBL: 0.8, SERR: 1 } }; this.f.sneer = 0.35; yield* this.wait(2.1); A.shrug = 0; }
    } } finally { X.pose = null; A.shrug = 0; A.torsoT.set(0, 0, 0); this.hand('L', null); this.hand('R', null); }
    this.puste = clamp(this.puste + 0.08, 0, 1); this.feel('freude', 0.2); if (!was) this.say(['Na? Nicht schlecht, oder.', 'Alles echt.', 'Puh. Anstrengender, als es aussieht.'][Math.random() * 3 | 0], 2);
  }
};
