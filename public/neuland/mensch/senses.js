// Umgebung spüren: mit der Hand an Wänden und Hecken entlangstreifen, auf Tischkanten ablegen,
// sich vor einem Aufprall an der Wand abstützen, an Kanten balancieren.
import { Vector3, MathUtils } from 'three';
import { noise } from './animator.js';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), clamp = MathUtils.clamp, Y = V(0, 1, 0), sg = S => S === 'L' ? 1 : -1;

export class Senses {
  constructor(npc) { this.n = npc; this.t = { L: null, R: null }; this.cool = { L: 0, R: 0 }; this.brace = 0; this.edge = 0; this.bal = 0; this.run = { L: 0, R: 0 }; }
  free(S) { const n = this.n, c = n.brain.claim[S]; return (!c || c === 'sinn') && !n.held[S] && !n.carry; }
  // nächster Punkt auf einer Oberfläche seitlich der Schulter
  probe(S) {
    const n = this.n, A = n.anim, s = sg(S), side = V(s, 0, 0).applyAxisAngle(Y, A.yaw), fw = V(0, 0, 1).applyAxisAngle(Y, A.yaw), sh = V(A.pos.x, A.groundY + 1.42, A.pos.z).addScaledVector(side, 0.18), P = sh.clone().addScaledVector(side, 0.34).addScaledVector(fw, 0.17); let best = null, bd = 9;
    for (const b of n.phys.bei(n.anim.pos.x, n.anim.pos.z)) {
      const top = b.c.y + b.half.y - A.groundY; if (top < 0.6 || b.c.y - b.half.y - A.groundY > 1.1 || b.tag === 'matte') continue; const hedge = b.tag === 'hecke', y = clamp(1.06 + noise(n.phys.time * 0.35, s) * 0.12, 0, top - 0.05) + A.groundY;
      const l = P.clone().setY(y).sub(b.c).applyQuaternion(b.qi), m = hedge ? 0.2 : 0, hx = b.half.x + m, hz = b.half.z + m, inside = Math.abs(l.x) < hx && Math.abs(l.z) < hz; let c, nn, on = false;
      if (top < 1.12 && !hedge) { on = true; c = V(clamp(l.x, -hx + 0.05, hx - 0.05), b.half.y, clamp(l.z, -hz + 0.05, hz - 0.05)); nn = V(0, 1, 0); }
      else if (inside) { const dx = hx - Math.abs(l.x), dz = hz - Math.abs(l.z); c = l.clone(); if (dx < dz) { c.x = Math.sign(l.x) * hx; nn = V(Math.sign(l.x), 0, 0); } else { c.z = Math.sign(l.z) * hz; nn = V(0, 0, Math.sign(l.z)); } }
      else { c = V(clamp(l.x, -hx, hx), l.y, clamp(l.z, -hz, hz)); nn = V(l.x - c.x, 0, l.z - c.z).normalize(); }
      c.applyQuaternion(b.q).add(b.c); nn.applyQuaternion(b.q); const d = V(c.x - sh.x, 0, c.z - sh.z), dl = d.length(), lat = d.dot(side); if (dl > (on ? 0.5 : 0.6) || lat < 0.06 || (!on && nn.dot(side) > -0.35) || c.distanceTo(sh) > 0.72) continue; if (dl < bd) { bd = dl; best = { p: c, n: nn, on, tag: b.tag }; }
    } return best;
  }
  wallAhead(dir, far) { // Wand in Bewegungsrichtung auf Brusthöhe
    const n = this.n, A = n.anim, o = V(A.pos.x, A.groundY + 1.25, A.pos.z); let best = null, bt = far;
    for (const b of n.phys.bei(n.anim.pos.x, n.anim.pos.z)) { if (b.c.y + b.half.y - A.groundY < 0.95 || b.c.y - b.half.y - A.groundY > 1.4) continue; const l = o.clone().sub(b.c).applyQuaternion(b.qi), d = dir.clone().applyQuaternion(b.qi), hx = b.half.x + (b.tag === 'hecke' ? 0.1 : 0), hz = b.half.z + (b.tag === 'hecke' ? 0.1 : 0); let t0 = -1e9, t1 = 1e9, ax = 0; for (const [p, v, h, i] of [[l.x, d.x, hx, 0], [l.z, d.z, hz, 1]]) { if (Math.abs(v) < 1e-6) { if (Math.abs(p) > h) t0 = 1e9; continue; } let a = (-h - p) / v, c = (h - p) / v; if (a > c) [a, c] = [c, a]; if (a > t0) { t0 = a; ax = i; } t1 = Math.min(t1, c); } if (t0 > t1 || t0 < 0 || t0 > bt) continue; bt = t0; const nn = (ax ? V(0, 0, -Math.sign(d.z)) : V(-Math.sign(d.x), 0, 0)).applyQuaternion(b.q); best = { p: o.clone().addScaledVector(dir, t0), n: nn, t: t0, tag: b.tag }; }
    return best;
  }
  drop(S) { const B = this.n.brain; if (B.claim[S] === 'sinn') { B.claim[S] = null; this.n.anim.setHand(S, null); } this.t[S] = null; }
  update(dt) {
    const n = this.n, A = n.anim, B = n.brain, T = n.phys.time, sp = A.vel.length(); if (n.state !== 'up' || n.out || A.mode !== 'stand') { for (const S of ['L', 'R']) if (this.t[S]) this.drop(S); this.brace = 0; this.bal += (0 - this.bal) * 0.1; A.balArms = this.bal; return; }
    // 1) Aufprall kommt: abstützen
    if (A.man) { for (const S of ['L', 'R']) if (this.t[S]) this.drop(S); this.bal += ((A.balF || 0) - this.bal) * (1 - Math.exp(-dt * 5)); A.balArms = this.bal; return; }
    const push = A.shoved > 0 && sp > 0.55, fast = sp > 2.2; let w = null; if (sp > 0.5 && (push || fast)) { const d = A.vel.clone().normalize(); w = this.wallAhead(d, sp * 0.42 + 0.42); if (w && w.n.dot(d) > -0.35) w = null; }
    if (w) {
      const d = w.n.clone().negate(), r = V(-d.z, 0, d.x), first = !this.brace; this.brace = 0.55; this.bw = w; const fwd = V(0, 0, 1).applyAxisAngle(Y, A.yaw), back = fwd.dot(d) < -0.3;
      for (const S of ['L', 'R']) { const s = sg(S), sd = Math.sign(r.dot(V(s, 0, 0).applyAxisAngle(Y, A.yaw))) || s, p = w.p.clone().addScaledVector(r, sd * 0.2).addScaledVector(w.n, 0.03).setY(A.groundY + (back ? 0.95 : 1.32)); if (n.held[S] || n.carry) continue; B.claim[S] = 'sinn'; A.setHand(S, { frame: 'world', p: p.clone().addScaledVector(w.n, 0.045).add(V(0, -0.04, 0)), n: w.n.clone().negate(), flat: true, curl: 0, pole: V(s * 0.9, -0.6, -0.2), speed: 30 }, 9); this.t[S] = { brace: 1, p }; }
      if (first) { B.blink(2); B.feel('schreck', 0.4); if (Math.random() < 0.6) B.voice('oh', 0.5, 0.5); }
      const vn = A.vel.dot(w.n), dist = w.t; if (dist < 0.62 && vn < 0) { const k = 1 - Math.exp(-dt * 13 * (0.62 - dist) / 0.3); A.vel.addScaledVector(w.n, -vn * k); if (!this.slap && dist < 0.55) { this.slap = 1; n.sound.slap(clamp(-vn, 0.3, 2)); if (w.tag === 'hecke') n.sound.rustle(1); n.balance = Math.min(1, n.balance + 0.35); A.torso.x += 0.1; B.say(['Puh, gerade noch.', 'Uff!', 'Hoppla, Wand.'][Math.random() * 3 | 0], 1.3); } }
    } else if (this.brace > 0) { this.brace -= dt; if (this.brace <= 0) { this.brace = 0; this.slap = 0; for (const S of ['L', 'R']) if (this.t[S]?.brace) this.drop(S); } }
    // 2) An Oberflächen entlangstreifen
    const calm = B.emo.angst < 0.45 && B.emo.wut < 0.6 && n.totalPain < 0.8 && !this.brace && !B.held;
    for (const S of ['L', 'R']) {
      this.cool[S] -= dt; const cur = this.t[S]; if (cur?.brace) continue; const ok = calm && this.free(S) && sp < 2.4 && (sp > 0.25 || cur || B.cur?.name === 'wand') && this.cool[S] <= 0; const q = ok ? this.probe(S) : null;
      if (!q || (q.on && sp < 0.25 && !cur)) { if (cur) { this.drop(S); this.cool[S] = 0.5; this.run[S] = 0; } continue; }
      if (!cur) { if (B.cur?.name !== 'wand' && Math.random() > 0.8) { this.cool[S] = 2.5; continue; } this.t[S] = { p: V().copy(q.p), n: q.n, tag: q.tag, d: 0 }; const me = this.t[S], s = sg(S); B.claim[S] = 'sinn';
        A.setHand(S, { frame: 'world', p: () => me.hp, n: q.n.clone().negate(), curl: 0.07, flat: true, pole: V(s * 0.55, -0.9, -0.55), speed: 13 }, 2.6); if (Math.random() < 0.7) B.focus(() => n.B['hand' + S].p, 0.9, 2); }
      const me = this.t[S], mv = V(q.p.x - me.p.x, 0, q.p.z - me.p.z).length(); me.p.copy(q.p); me.n = q.n; me.d += mv; this.run[S] += dt; A.hands[S].tgt && (A.hands[S].tgt.n = q.n.clone().negate());
      me.hp = q.p.clone().addScaledVector(q.n, 0.026 + 0.006 * noise(me.d * 26, 3) + (q.tag === 'hecke' ? 0.03 * noise(me.d * 8, 5) : 0)); // kleine Unebenheiten
      const hd = n.B['hand' + S].p.distanceTo(me.hp); if (hd < 0.14 && mv > 0.002) { me.sd = (me.sd || 0) + mv; if (me.sd > (q.tag === 'hecke' ? 0.22 : 0.16)) { me.sd = 0; q.tag === 'hecke' ? n.sound.rustle(0.35) : n.sound.brush(sp); if (q.tag === 'hecke' && Math.random() < 0.4) n.fx.leaf(me.hp); } }
      if (this.run[S] > 9 && Math.random() < dt * 0.3) { this.drop(S); this.cool[S] = 4; this.run[S] = 0; if (Math.random() < 0.5 && !B.cur?.prio) B.run('macke', B.lookHand(S), 0, 'begutachtet seine Hand'); }
    }
    // 3) Abgrund neben den Füßen: Arme ausbreiten, runterschauen
    let e = 0, ep = null; if (A.groundY > 0.7) for (let i = 0; i < 8; i++) { const a = i * 0.785, x = A.pos.x + Math.sin(a) * 0.42, z = A.pos.z + Math.cos(a) * 0.42; if (n.phys.heightAt(x, z, A.groundY + 0.2) < A.groundY - 0.5) { e = 1; ep = V(x, 0, z); } }
    e = Math.max(e, A.balF || 0); this.bal += (e - this.bal) * (1 - Math.exp(-dt * 4)); A.balArms = this.bal; if (e && Math.random() < dt * 0.5) B.focus(ep, 0.9, 2);
  }
}
