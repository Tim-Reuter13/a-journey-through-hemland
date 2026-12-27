// Kleiner XPBD-Starrkörper-Solver, zugeschnitten auf ein aktives Ragdoll.
// Alles, was kollidiert, ist "Kugel gegen Form": Gliedmaßen bestehen aus Kugelreihen,
// Kisten aus ihren Ecken. Das ist billig genug fürs Handy und stabil genug für 16 Körperteile.
import { Vector3, Quaternion } from 'three';
import { FORM, HUELLE, partSdf } from './solid.js';

const tV = Array.from({ length: 16 }, () => new Vector3());
const tQ = Array.from({ length: 8 }, () => new Quaternion());

const qTw = new Quaternion();
export class Body {
  constructor(o) {
    this.name = o.name || '';
    this.group = o.group || 'prop';
    this.p = new Vector3().fromArray(o.pos || [0, 0, 0]);
    this.q = new Quaternion();
    if (o.quat) this.q.copy(o.quat);
    this.v = new Vector3(); this.w = new Vector3();
    this.pp = this.p.clone(); this.pq = this.q.clone();     // Zustand am Substep-Anfang
    this.lp = this.p.clone(); this.lq = this.q.clone();     // Zustand am Frame-Anfang (Interpolation)
    this.half = new Vector3().fromArray(o.half);
    this.mass = o.mass; this.im = 1 / o.mass;
    const m = o.mass * (o.inertiaScale || 1), h = this.half;
    const I = [m / 3 * (h.y * h.y + h.z * h.z), m / 3 * (h.x * h.x + h.z * h.z), m / 3 * (h.x * h.x + h.y * h.y)];
    if (o.ball) I.fill(0.4 * m * h.x * h.x);
    this.ii = new Vector3(1 / I[0], 1 / I[1], 1 / I[2]);
    this.spheres = o.spheres.map(s => ({ o: new Vector3(s[0], s[1], s[2]), r: s[3] }));
    this.isBox = !!o.box; this.isBall = !!o.ball;
    this.fr = o.friction ?? 0.7; this.rest = o.rest || 0;
    this.ldamp = o.ldamp ?? 0.05; this.adamp = o.adamp ?? 0.4;
    this.radius = 0;
    for (const s of this.spheres) this.radius = Math.max(this.radius, s.o.length() + s.r);
    this.enabled = true; this.canSleep = o.canSleep ?? false; this.asleep = false; this.sleepT = 0;
    this.gscale = 1; this.kin = false; this.human = null; this.piece = 0; this.lost = false; this.owner = null;
    // Weltantrieb ("Gleichgewichtskraft"), vom Animator gesetzt
    this.tp0 = this.p.clone(); this.tp1 = this.p.clone(); this.tv = new Vector3();
    this.tq0 = this.q.clone(); this.tq1 = this.q.clone(); this.tw = new Vector3();
    this.gp = 0; this.gr = 0; this.amax = 90; this.almax = 500;
    // Sinneswahrnehmung
    this.impact = 0; this.impactN = new Vector3(); this.impactP = new Vector3(); this.impactBy = null;
    this.touching = null; this.wallHit = 0;
    this.near = []; this._rn = new Vector3(); this._rv = 0;
  }
  wake() { if (this.asleep) { this.pp.copy(this.p); this.pq.copy(this.q); } this.asleep = false; this.sleepT = 0; } // sonst rechnet der Solver mit der Lage von vor dem Einschlafen und schleudert den Körper weg
  toWorld(l, out) { return out.copy(l).applyQuaternion(this.q).add(this.p); }
  toLocal(w, out) { const q = tQ[7].copy(this.q).conjugate(); return out.copy(w).sub(this.p).applyQuaternion(q); }
  velAt(w, out) { out.copy(w).sub(this.p); return out.crossVectors(this.w, out).add(this.v); }
  impulse(j, at) {
    if (!this.enabled) return;
    this.wake();
    this.v.addScaledVector(j, this.im);
    if (at) { const r = tV[14].copy(at).sub(this.p).cross(j); this.w.add(iinv(this, r)); }
  }
}

function iinv(b, v) { // weltweite inverse Trägheit * v (in place)
  const q = tQ[6].copy(b.q).conjugate();
  v.applyQuaternion(q); v.multiply(b.ii); return v.applyQuaternion(b.q);
}
function rotate(b, x, y, z) { // kleine Drehung (Weltvektor) auf q
  const q = b.q, qx = q.x, qy = q.y, qz = q.z, qw = q.w;
  let nx = qx + 0.5 * (x * qw + y * qz - z * qy);
  let ny = qy + 0.5 * (y * qw + z * qx - x * qz);
  let nz = qz + 0.5 * (z * qw + x * qy - y * qx);
  let nw = qw - 0.5 * (x * qx + y * qy + z * qz);
  const l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz + nw * nw);
  q.set(nx * l, ny * l, nz * l, nw * l);
}
function rotVec(q, out) { // Quaternion -> Drehvektor (kürzester Weg)
  const s = q.w < 0 ? -1 : 1, x = q.x * s, y = q.y * s, z = q.z * s, w = q.w * s;
  const l = Math.sqrt(x * x + y * y + z * z);
  const k = l < 1e-7 ? 2 : 2 * Math.atan2(l, w) / l;
  return out.set(x * k, y * k, z * k);
}
export { rotVec };

function wAt(b, r, n) { // verallgemeinerte inverse Masse
  if (!b) return 0;
  const c = tV[12].crossVectors(r, n);
  const q = tQ[6].copy(b.q).conjugate(); c.applyQuaternion(q);
  return b.im + c.x * c.x * b.ii.x + c.y * c.y * b.ii.y + c.z * c.z * b.ii.z;
}
function push(b, r, n, l) {
  if (!b) return;
  b.p.addScaledVector(n, l * b.im);
  const c = iinv(b, tV[13].crossVectors(r, n).multiplyScalar(l));
  rotate(b, c.x, c.y, c.z);
}
function wAng(b, n) {
  const c = tV[12].copy(n), q = tQ[6].copy(b.q).conjugate(); c.applyQuaternion(q);
  return c.x * c.x * b.ii.x + c.y * c.y * b.ii.y + c.z * c.z * b.ii.z;
}
function twist(a, b, n, l) { // reiner Drehimpuls zwischen a und b
  let c = iinv(b, tV[13].copy(n).multiplyScalar(l)); rotate(b, c.x, c.y, c.z);
  c = iinv(a, tV[13].copy(n).multiplyScalar(-l)); rotate(a, c.x, c.y, c.z);
}

const tL = new Quaternion(), lA = new Quaternion(), lB = new Quaternion(), lC = new Quaternion(), lD = new Vector3(), lE = new Vector3(), lS = new Vector3(), DOWN = new Vector3(0, -1, 0);
export function makeCone(c, ang, t0, t1) { const v = new Vector3(...c).normalize(); return { c: v, a: ang, t0, t1, R0: new Quaternion().setFromUnitVectors(DOWN, v) }; }
// Begrenzt eine relative Gelenkdrehung auf den menschlichen Bewegungsraum. Rückgabe: wurde begrenzt?
export function limitRel(j, rel, out) {
  if (j.cone) { // Kugelgelenk (Schulter, Hüfte): Kegel um die mittlere Armrichtung plus Drehung um die eigene Achse
    const K = j.cone, d = lD.copy(DOWN).applyQuaternion(rel), an = Math.acos(cl(d.dot(K.c), -1, 1)); let hit = false; out.copy(rel);
    if (an > K.a) { hit = true; lE.crossVectors(K.c, d); if (lE.lengthSq() < 1e-8) lE.set(1, 0, 0); lE.normalize(); const d2 = lS.copy(K.c).applyQuaternion(lA.setFromAxisAngle(lE, K.a)); lB.setFromUnitVectors(d, d2); out.premultiply(lB); d.copy(d2); }
    const F = lA.setFromUnitVectors(K.c, d).multiply(K.R0), T = lB.copy(F).conjugate().multiply(out); let t = 2 * Math.atan2(T.y, T.w); if (t > Math.PI) t -= 2 * Math.PI; if (t < -Math.PI) t += 2 * Math.PI; j.ang = an; j.tw = t; const tc = cl(t, K.t0, K.t1);
    if (tc !== t) { hit = true; out.copy(F).multiply(lC.set(0, Math.sin(tc / 2), 0, Math.cos(tc / 2))); }
    return hit;
  }
  const r = lA.copy(rel); if (r.w < 0) r.set(-r.x, -r.y, -r.z, -r.w); const tl = Math.hypot(r.y, r.w) || 1, tw = lB.set(0, r.y / tl, 0, r.w / tl), sw = lC.copy(r).multiply(out.copy(tw).conjugate()), S = rotVec(sw, lS), ta = 2 * Math.atan2(tw.y, tw.w), L = j.lim, cx = cl(S.x, L[0], L[1]), cz = cl(S.z, L[2], L[3]), ct = cl(ta, L[4], L[5]); j.sx = S.x; j.sz = S.z; j.tw = ta;
  if (cx === S.x && cz === S.z && ct === ta) { out.copy(rel); return false; }
  const m = Math.hypot(cx, cz), k = m < 1e-6 ? 0.5 : Math.sin(m / 2) / m; out.set(cx * k, 0, cz * k, Math.cos(m / 2)).multiply(lB.set(0, Math.sin(ct / 2), 0, Math.cos(ct / 2))); return true;
}
const cl = (x, a, b) => x < a ? a : x > b ? b : x;

const LEER = [];
export class World {
  constructor() {
    this.gitter = new Map(); this.gelaende = null; this.boden = null; this.bodies = []; this.joints = []; this.statics = []; this.pairs = [];
    this.gravity = -9.81; this.wind = new Vector3(); this.selfPairs = new Map(); this.grips = []; this.holds = [];
    this.grab = null; // {body, local, target, k}
    this.time = 0; this.onImpact = null; this.shake = new Vector3();
  }
  add(b) { this.bodies.push(b); return b; }
  addStatic(c, half, opt = {}) {
    const q = opt.quat ? opt.quat.clone() : new Quaternion();
    if (opt.yaw) q.setFromAxisAngle(new Vector3(0, 1, 0), opt.yaw);
    const s = { c: new Vector3().fromArray(c), half: new Vector3().fromArray(half), q, qi: q.clone().conjugate(), fr: opt.fr ?? 0.9, tag: opt.tag || '', walk: opt.walk !== false, block: opt.block !== false };
    s.R = s.half.length(); this.statics.push(s); { const Z = 4, x = Math.hypot(s.half.x, s.half.z) + 1.6, G = this.gitter; for (let i = Math.floor((s.c.x - x) / Z); i <= Math.floor((s.c.x + x) / Z); i++) for (let j = Math.floor((s.c.z - x) / Z); j <= Math.floor((s.c.z + x) / Z); j++) { const k = i * 4096 + j; if (!G.has(k)) G.set(k, []); G.get(k).push(s); } } return s;
  }
  // feste Formen in der Nähe (4-m-Raster mit Rand)
  bei(x, z) { return this.gitter.get(Math.floor(x / 4) * 4096 + Math.floor(z / 4)) || LEER; }
  addJoint(o) { this.joints.push(o); return o; }

  // Höchste begehbare Fläche unter maxY
  heightAt(x, z, maxY = 1e9) {
    let y = this.gelaende ? this.gelaende(x, z) : 0;
    for (const s of this.bei(x, z)) {
      if (!s.walk) continue;
      const top = s.c.y + s.half.y; if (top > maxY || top < y) continue;
      const l = tV[0].set(x - s.c.x, 0, z - s.c.z).applyQuaternion(s.qi);
      if (Math.abs(l.x) <= s.half.x && Math.abs(l.z) <= s.half.z) y = top;
    }
    return y;
  }

  step(dt, n = 8) {
    for (const b of this.bodies) {
      b.lp.copy(b.p); b.lq.copy(b.q); b.impact = 0; b.impactBy = null; b.touching = null; b.wallHit = 0;
    }
    this.broad(dt);
    for (const j of this.joints) j.over = 0;
    const h = dt / n;
    for (let i = 0; i < n; i++) this.sub(h, (i + 1) / n);
    // Um die eigene Längsachse dreht sich kein Glied ruckartig, auch nicht, wenn Gelenk und Kontakt gleichzeitig ziehen
    for (const b of this.bodies) if (b.human !== undefined && b.enabled && b.wmax && (b.glied ??= /arm|hand|thigh|shin/.test(b.name))) { qTw.copy(b.lq).conjugate().premultiply(b.q); const a = tV[0].set(0, 1, 0).applyQuaternion(b.q); let t = 2 * Math.atan2(qTw.x * a.x + qTw.y * a.y + qTw.z * a.z, qTw.w); if (t > Math.PI) t -= 2 * Math.PI; else if (t < -Math.PI) t += 2 * Math.PI; const m = Math.min(17, b.wmax) * dt; if (Math.abs(t) > m) { b.q.premultiply(qTw.setFromAxisAngle(a, Math.sign(t) * m - t)); const w = b.w.dot(a); if (Math.abs(w) > 17) b.w.addScaledVector(a, Math.sign(w) * 17 - w); } }
    for (const b of this.bodies) {
      if (!b.enabled) continue;
      if (b.canSleep) {
        if (b.v.lengthSq() < 0.004 && b.w.lengthSq() < 0.03) { b.sleepT += dt; if (b.sleepT > 0.7) { b.asleep = true; b.v.set(0, 0, 0); b.w.set(0, 0, 0); } }
        else b.sleepT = 0;
      }
      if (b.impact > 0 && this.onImpact) this.onImpact(b);
    }
    this.time += dt;
  }

  broad(dt) {
    const B = this.bodies; this.pairs.length = 0; for (const b of B) b.weg = b.enabled ? b.v.length() * dt : 0;
    for (let i = 0; i < B.length; i++) {
      const b = B[i]; b.near.length = 0; if (!b.enabled) continue;
      const R = b.radius + 0.06 + b.weg, px = b.p.x, py = b.p.y, pz = b.p.z, rb = b.radius + 0.08 + b.weg;
      if (!b.asleep && !b.noStat) for (const s of this.bei(b.p.x, b.p.z)) {
        const l = tV[0].copy(b.p).sub(s.c); if (l.lengthSq() > (R + s.R) ** 2) continue;
        l.applyQuaternion(s.qi);
        const dx = Math.max(0, Math.abs(l.x) - s.half.x), dy = Math.max(0, Math.abs(l.y) - s.half.y), dz = Math.max(0, Math.abs(l.z) - s.half.z);
        if (dx * dx + dy * dy + dz * dz < R * R) b.near.push(s);
      }
      for (let j = i + 1; j < B.length; j++) {
        const c = B[j]; if (!c.enabled || (b.asleep && c.asleep)) continue;
        { const RR = rb + c.radius + c.weg, dx = px - c.p.x, dy = py - c.p.y, dz = pz - c.p.z; if (dx * dx + dy * dy + dz * dz > RR * RR) continue; } // der Abstand zuerst: das sortiert fast alles aus
        if (b.human && b.human === c.human && (b.piece !== c.piece ? this.time < (this.cutT || 0) : !this.selfPairs.has(b.name + '|' + c.name) && !this.selfPairs.has(c.name + '|' + b.name))) continue;
        if (this.boden && b.human && c.human && b.human !== c.human && this.boden.durch(b, c)) continue;
        if (b.human && c.human && b.human !== c.human && b.owner?.ringt && b.owner.ringt === c.owner?.ringt && b.owner.ringt.griffweg?.(b, c)) continue;
        if (b.ignore === c || c.ignore === b || (b.ignoreNpc && c.group === 'npc') || (c.ignoreNpc && b.group === 'npc') || (b.ignoreArms && c.isArm) || (c.ignoreArms && b.isArm)) continue;
        this.pairs.push(b, c);
      }
    }
  }

  sub(h, s) {
    const B = this.bodies, g = this.gravity;
    for (const b of B) {
      if (!b.enabled || b.asleep) continue;
      b.pp.copy(b.p); b.pq.copy(b.q); b._rv = 0;
      if (b.kin) { b.p.addScaledVector(b.v, h); rotate(b, b.w.x * h, b.w.y * h, b.w.z * h); continue; }
      b.v.y += g * b.gscale * h;
      if (this.wind.x || this.wind.z) b.v.addScaledVector(this.wind, h * (b.group === 'npc' ? 1 : 1.6) * (b.im > 1 ? 1.6 : 1));
      if (this.shake.x || this.shake.z) if (b.near.length || b.p.y - b.radius < 0.05) b.v.addScaledVector(this.shake, h);
      if (b.gp > 0) { // Positionsantrieb (implizite PD)
        const w = b.gp, kp = w * w, kd = 2 * w, d = 1 / (1 + kd * h + kp * h * h), t = tV[0].lerpVectors(b.tp0, b.tp1, s);
        const ax = (kp * (t.x - b.p.x) + kd * (b.tv.x - b.v.x)) * d, ay = (kp * (t.y - b.p.y) + kd * (b.tv.y - b.v.y)) * d, az = (kp * (t.z - b.p.z) + kd * (b.tv.z - b.v.z)) * d;
        const l = Math.sqrt(ax * ax + ay * ay + az * az), c = (l > b.amax ? b.amax / l : 1) * h;
        b.v.x += ax * c; b.v.y += ay * c; b.v.z += az * c;
      }
      if (b.gr > 0) {
        const w = b.gr, kp = w * w, kd = 2 * w, d = 1 / (1 + kd * h + kp * h * h);
        const q = tQ[0].slerpQuaternions(b.tq0, b.tq1, s).multiply(tQ[1].copy(b.q).conjugate()), e = rotVec(q, tV[0]);
        const ax = (kp * e.x + kd * (b.tw.x - b.w.x)) * d, ay = (kp * e.y + kd * (b.tw.y - b.w.y)) * d, az = (kp * e.z + kd * (b.tw.z - b.w.z)) * d;
        const l = Math.sqrt(ax * ax + ay * ay + az * az), c = (l > b.almax ? b.almax / l : 1) * h;
        b.w.x += ax * c; b.w.y += ay * c; b.w.z += az * c;
      }
      const ld = 1 - b.ldamp * h, ad = 1 - b.adamp * h; b.v.multiplyScalar(ld); b.w.multiplyScalar(ad);
      b.p.addScaledVector(b.v, h); rotate(b, b.w.x * h, b.w.y * h, b.w.z * h);
    }
    for (const j of this.joints) if (!j.off) this.joint(j, h, s);
    if (this.grab) this.solveGrab(h);
    for (const g of this.grips) this.solveGrip(g, h);
    for (const g of this.holds) if (g.on) this.solveGrip(g, h);
    for (let it = 0; it < 4; it++) { let any = false; for (const j of this.joints) if (j.hot && !j.off) { any = true; this.constrain(j); } if (!any) break; } // gesperrte Gelenke nachziehen, bis die Sperre hält
    const P = this.pairs;
    for (let i = 0; i < P.length; i += 2) this.pair(P[i], P[i + 1], h);
    for (const b of B) if (b.enabled && !b.asleep && !b.kin) this.statContacts(b, h);
    const ih = 1 / h;
    for (const b of B) {
      if (!b.enabled || b.asleep || b.kin) continue;
      b.v.subVectors(b.p, b.pp).multiplyScalar(ih);
      const q = tQ[0].copy(b.q).multiply(tQ[1].copy(b.pq).conjugate()); rotVec(q, b.w).multiplyScalar(ih);
      if (b._rv < -0.6 && b.rest > 0) { const vn = b.v.dot(b._rn); b.v.addScaledVector(b._rn, -vn - b.rest * b._rv); }
      const vl = b.v.lengthSq(); const vm = b.vmax || 30; if (vl > vm * vm) b.v.multiplyScalar(vm / Math.sqrt(vl));
      const wl = b.w.lengthSq(), wm = b.wmax || 40; if (wl > wm * wm) b.w.multiplyScalar(wm / Math.sqrt(wl));
    }
    for (const j of this.joints) { if (j.off) continue; // Gelenkdämpfung
      const a = j.a, b = j.b, d = tV[0].copy(b.w).sub(a.w);
      if (j.k > 0) d.sub(tV[1].copy(b.tw).sub(a.tw).multiplyScalar(j.follow));
      const l = d.length(); if (l < 1e-5) continue;
      d.multiplyScalar(1 / l);
      const W = wAng(a, d) + wAng(b, d), J = -l * Math.min(1, j.damp * h) / W;
      const c1 = iinv(b, tV[2].copy(d).multiplyScalar(J)); b.w.add(c1);
      const c2 = iinv(a, tV[2].copy(d).multiplyScalar(-J)); a.w.add(c2);
    }
  }

  joint(j, h, s) {
    const a = j.a, b = j.b;
    // 1) Muskel: relative Zieldrehung
    if (j.k > 0) {
      const rt = tQ[2].slerpQuaternions(j.r0, j.r1, s);
      const e = rotVec(tQ[3].copy(a.q).multiply(rt).multiply(tQ[4].copy(b.q).conjugate()), tV[4]), m = e.length();
      if (m > 1e-5) {
        e.multiplyScalar(1 / m);
        const W = wAng(a, e) + wAng(b, e), al = 1 / (j.k * h * h);
        twist(a, b, e, Math.min(m / (W + al), j.maxT * h * h));
      }
    }
    this.constrain(j);
  }
  constrain(j) {
    const a = j.a, b = j.b; j.hot = false;
    // 2) Anatomische Sperre: gilt immer und ist stärker als jeder Muskel und jeder Zug von außen
    const r = tQ[2].copy(a.q).conjugate().multiply(b.q);
    if (limitRel(j, r, tL)) {
      const e = rotVec(tQ[5].copy(a.q).multiply(tL).multiply(tQ[2].copy(b.q).conjugate()), tV[4]), em = e.length();
      if (em > 1e-5) { j.hot = em > 0.025; e.multiplyScalar(1 / em); j.over = Math.max(j.over || 0, em); const zart = em < 0.03 ? 0.25 : em < 0.12 ? 0.25 + (em - 0.03) * 8.3 : 1; twist(a, b, e, Math.min(em, 0.35) * zart / (wAng(a, e) + wAng(b, e))); /* kleine Überschreitung federt aus, große sperrt sofort */ }
    }
    // 3) Gelenkpunkt
    const ra = tV[5].copy(j.la).applyQuaternion(a.q), rb = tV[6].copy(j.lb).applyQuaternion(b.q);
    const d = tV[7].copy(a.p).add(ra).sub(b.p).sub(rb), l = d.length();
    if (l > 1e-7) { d.multiplyScalar(1 / l); const L2 = l / (wAt(a, ra, d) + wAt(b, rb, d)); push(b, rb, d, L2); push(a, ra, d, -L2); }
  }

  solveGrip(g, h) { // Punktverbindung mit begrenzter Haltekraft
    const a = g.a, b = g.b; if (!b.enabled) return; const ra = tV[5].copy(g.la).applyQuaternion(a.q), rb = tV[6].copy(g.lb).applyQuaternion(b.q), d = tV[7].copy(a.p).add(ra).sub(b.p).sub(rb), l = d.length(); g.err = l; if (l < 1e-6) return; d.multiplyScalar(1 / l); const W = wAt(a, ra, d) + wAt(b, rb, d);
    if (g.weich) { // Griff einer Hand: gibt nach und dämpft, statt zwischen fest und lose zu springen
      const pa = tV[10].copy(g.la).applyQuaternion(a.pq).add(a.pp), pb = tV[11].copy(g.lb).applyQuaternion(b.pq).add(b.pp), dC = tV[15].copy(a.p).add(ra).sub(pa).sub(tV[8].copy(b.p).add(rb).sub(pb)), D = dC.length(), k = g.maxF / 0.035; if (D > 1e-8) { dC.multiplyScalar(1 / D); const Wd = wAt(a, ra, dC) + wAt(b, rb, dC), lt = Math.min(D * 0.22 / Wd, g.maxF * 0.7 * h * h); push(b, rb, dC, lt); push(a, ra, dC, -lt); }
      const lam = Math.min(l / (W + 1 / (k * h * h)), g.maxF * h * h); push(b, rb, d, lam); push(a, ra, d, -lam); return; }
    const lam = Math.min(l / W, g.maxF * h * h); push(b, rb, d, lam); push(a, ra, d, -lam);
  }
  solveGrab(h) {
    const g = this.grab, b = g.body; if (!b.enabled) return; b.wake();
    const r = tV[5].copy(g.local).applyQuaternion(b.q), d = tV[7].copy(g.target).sub(b.p).sub(r), l = d.length();
    if (l < 1e-5) return; d.multiplyScalar(1 / l);
    push(b, r, d, Math.min(l / (wAt(b, r, d) + 1 / (g.k * h * h)), g.maxF * h * h));
    b.v.multiplyScalar(1 - 2 * h);
  }

  // Kontaktauflösung; bB = null heißt unbewegliche Welt
  resolve(a, b, c, n, depth, r, h, mu, cpBon) {
    const ra = tV[8].copy(c).addScaledVector(n, -r).sub(a.p);
    const wa = wAt(a, ra, n); let wb = 0, rb = null;
    if (b) { rb = tV[9].copy(ra).add(a.p).sub(b.p); wb = wAt(b, rb, n); }
    // Aufprallgeschwindigkeit messen (Geschwindigkeit vor dem Substep)
    const va = tV[10].crossVectors(a.w, ra).add(a.v); if (b) va.sub(tV[11].crossVectors(b.w, rb).add(b.v));
    const vn = va.dot(n);
    if (-vn > a.impact) { a.impact = -vn; a.impactN.copy(n); a.impactP.copy(ra).add(a.p); a.impactBy = b; }
    if (b && -vn > b.impact) { b.impact = -vn; b.impactN.copy(n).negate(); b.impactP.copy(ra).add(a.p); b.impactBy = a; }
    if (vn < a._rv) { a._rv = vn; a._rn.copy(n); }
    if (b && vn < b._rv) { b._rv = vn; b._rn.copy(n).negate(); }
    a.touching = b || 'world'; if (b) b.touching = a;
    if (Math.abs(n.y) < 0.5) a.wallHit = 1;
    const corr = Math.min(depth, (!b ? 1.6 : a.human && b.human ? 0.85 : a.human || b.human ? 0.6 : 1.2) * h + Math.max(0, -vn) * h * 1.05), lam = corr / (wa + wb);
    push(a, ra, n, lam); if (b) push(b, rb, n, -lam);
    // Reibung auf Positionsebene
    const ra2 = tV[8].copy(ra), lpA = tV[10].copy(ra2).applyQuaternion(tQ[5].copy(a.q).conjugate()).applyQuaternion(a.pq).add(a.pp);
    const dp = tV[11].copy(ra2).add(a.p).sub(lpA);
    if (b) { const lpB = tV[10].copy(rb).applyQuaternion(tQ[5].copy(b.q).conjugate()).applyQuaternion(b.pq).add(b.pp); dp.sub(lpB.negate().add(rb).add(b.p)); }
    dp.addScaledVector(n, -dp.dot(n)); const t = dp.length();
    if (t > 1e-6) {
      const tn = tV[15].copy(dp).multiplyScalar(-1 / t), wt = wAt(a, ra2, tn) + (b ? wAt(b, rb, tn) : 0);
      const lt = Math.min(t / wt, mu * lam); push(a, ra2, tn, lt); if (b) push(b, rb, tn, -lt);
    }
  }

  statContacts(b, h) {
    for (const s of b.spheres) {
      const c = tV[1].copy(s.o).applyQuaternion(b.q).add(b.p);
      { const by = this.gelaende ? this.gelaende(c.x, c.z) : 0; if (c.y - by < s.r) this.resolve(b, null, c, tV[2].set(0, 1, 0), s.r - c.y + by, s.r, h, b.fr); }
      for (const st of b.near) {
        c.copy(s.o).applyQuaternion(b.q).add(b.p);
        const l = tV[3].copy(c).sub(st.c).applyQuaternion(st.qi), n = tV[2], dep = boxSdf(l, st.half, s.r, n);
        if (dep > 0) { n.applyQuaternion(st.q); this.resolve(b, null, c, n, dep, s.r, h, b.fr * st.fr); }
      }
    }
  }

  pair(a, b, h) {
    if (a.human && a.human === b.human && a.piece === b.piece) { let m = a.paare; if (!m) m = a.paare = new Map(); let k = m.get(b.name); if (k === undefined && !m.has(b.name)) m.set(b.name, k = this.selfPairs.get(a.name + '|' + b.name)); if (k !== undefined) this.sphPart(a, b, k, h); else this.sphPart(b, a, this.selfPairs.get(b.name + '|' + a.name), h); return; }
    if (a.human && b.human && !a.lost && !b.lost) { const ta = a.rumpf ??= /^(chest|spine|pelvis|head)/.test(a.name), tb = b.rumpf ??= /^(chest|spine|pelvis|head)/.test(b.name); if (tb && FORM[b.name]) { this.sphForm(a, b, h); return; } if (ta && FORM[a.name]) { this.sphForm(b, a, h); return; } }
    if (a.isBox && !b.isBox) { const t = a; a = b; b = t; }
    if (b.isBox) {
      this.sphBox(a, b, h); if (a.isBox) this.sphBox(b, a, h);
    } else for (const s of a.spheres) for (const t of b.spheres) {
      const c = tV[1].copy(s.o).applyQuaternion(a.q).add(a.p), n = tV[2].copy(t.o).applyQuaternion(b.q).add(b.p).negate().add(c), d = n.length(), dep = s.r + t.r - d;
      if (dep > 0 && d > 1e-6) { n.multiplyScalar(1 / d); if (a.asleep) a.wake(); if (b.asleep) b.wake(); this.resolve(a, b, c, n, dep, s.r, h, a.fr * b.fr); }
    }
  }
  sphForm(a, b, h) { const H = HUELLE[b.name]; for (const s of a.spheres) { const c = tV[1].copy(s.o).applyQuaternion(a.q).add(a.p); if (c.distanceToSquared(b.p) > (H + s.r) ** 2) continue; const l = tV[3].copy(c).sub(b.p).applyQuaternion(tQ[5].copy(b.q).conjugate()), n = tV[2], dep = s.r - partSdf(b.name, l, n); if (dep > 0) { n.applyQuaternion(b.q); this.resolve(a, b, c, n, dep, s.r, h, a.fr * b.fr); } } }
  sphPart(a, b, from, h) { // Gliedmaße gegen die geformte Oberfläche eines anderen Körperteils, reibungsfrei
    const H = HUELLE[b.name]; for (let i = from; i < a.spheres.length; i++) { const s = a.spheres[i], c = tV[1].copy(s.o).applyQuaternion(a.q).add(a.p); if (c.distanceToSquared(b.p) > (H + s.r) ** 2) continue; const l = tV[3].copy(c).sub(b.p).applyQuaternion(tQ[5].copy(b.q).conjugate()), n = tV[2], dep = s.r - partSdf(b.name, l, n); if (dep > 0) { n.applyQuaternion(b.q); this.resolve(a, b, c, n, dep, s.r, h, 0); } }
  }
  sphBox(a, b, h) {
    for (const s of a.spheres) {
      const c = tV[1].copy(s.o).applyQuaternion(a.q).add(a.p), l = tV[3].copy(c).sub(b.p).applyQuaternion(tQ[5].copy(b.q).conjugate()), n = tV[2], dep = boxSdf(l, b.half, s.r, n);
      if (dep > 0) {
        if (b.asleep) { if (a.v.lengthSq() < 0.02) { /* schlafende Kiste trägt */ } else { b.wake(); b.pp.copy(b.p); b.pq.copy(b.q); } }
        if (a.asleep) { a.wake(); a.pp.copy(a.p); a.pq.copy(a.q); }
        n.applyQuaternion(b.q); this.resolve(a, b.asleep ? null : b, c, n, dep, s.r, h, a.fr * b.fr);
      }
    }
  }

  // Strahl gegen dynamische Körper (Kugeln)
  raycast(o, d, filter, fat = 0) {
    let best = null, bt = 1e9;
    for (const b of this.bodies) {
      if (!b.enabled || (filter && !filter(b))) continue;
      const list = b.isBox && !b.small ? [{ o: tV[0].set(0, 0, 0), r: b.half.length() * 0.8 }] : b.spheres;
      for (const s of list) {
        const c = tV[1].copy(s.o).applyQuaternion(b.q).add(b.p).sub(o), t = c.dot(d); if (t < 0) continue;
        const r = s.r + fat, dd = c.lengthSq() - t * t; if (dd > r * r) continue;
        const tt = t - Math.sqrt(r * r - dd); if (tt < bt) { bt = tt; best = b; }
      }
    }
    return best ? { body: best, t: bt, point: new Vector3().copy(o).addScaledVector(d, bt) } : null;
  }
}

function boxSdf(l, hf, r, n) { // liefert Eindringtiefe, n = lokale Normale
  const ax = Math.abs(l.x) - hf.x, ay = Math.abs(l.y) - hf.y, az = Math.abs(l.z) - hf.z;
  if (ax > r || ay > r || az > r) return -1;
  if (ax <= 0 && ay <= 0 && az <= 0) {
    if (ay >= ax && ay >= az) { n.set(0, Math.sign(l.y) || 1, 0); return r - ay; }
    if (ax >= az) { n.set(Math.sign(l.x) || 1, 0, 0); return r - ax; }
    n.set(0, 0, Math.sign(l.z) || 1); return r - az;
  }
  n.set(ax > 0 ? ax * Math.sign(l.x) : 0, ay > 0 ? ay * Math.sign(l.y) : 0, az > 0 ? az * Math.sign(l.z) : 0);
  const d = n.length(); if (d >= r) return -1;
  n.multiplyScalar(1 / (d || 1)); return r - d;
}
