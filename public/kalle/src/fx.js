// Blutstropfen, Flecken am Boden, Fußabdrücke, Staub, Treffer-Ringe.
import * as THREE from 'three';
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

export class FX {
  constructor(scene, phys) {
    this.phys = phys; this.drops = []; this.nd = 180; this.di = 0; this.blood = true;
    this.dm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x8c0a0c, roughness: 0.25 }), this.nd);
    for (let i = 0; i < this.nd; i++) { this.drops.push({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 0 }); this.dm.setMatrixAt(i, HIDE); } this.dm.frustumCulled = false; this.dm.castShadow = true; scene.add(this.dm);
    // unregelmäßige Fleckform
    const mk = (n, f) => { const s = new THREE.Shape(); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, r = f(i % n, a); i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); return g; };
    const dec = (geo, n, c, o = 0) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: c, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 - o, polygonOffsetUnits: -2 }), n); m.frustumCulled = false; m.receiveShadow = true; for (let i = 0; i < n; i++) m.setMatrixAt(i, HIDE); scene.add(m); return { m, n, i: 0, a: Array.from({ length: n }, () => ({ on: false })) }; };
    this.spots = dec(mk(15, i => 0.78 + 0.32 * Math.abs(Math.sin(i * 4.7)) + (i % 5 === 0 ? 0.25 : 0)), 260, 0x7d0a0c);
    this.prints = dec(mk(12, (i, a) => 1 + 0.12 * Math.cos(2 * a)), 60, 0x7d0a0c, 1);
    this.puffs = []; const pm = new THREE.MeshStandardMaterial({ color: 0xe9dcc3, transparent: true, opacity: 0.55, roughness: 1, flatShading: true });
    for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), pm.clone()); m.visible = false; scene.add(m); this.puffs.push({ m, t: 9, v: new THREE.Vector3(), d: 1 }); }
    this.rings = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.75, 1, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, side: THREE.DoubleSide, depthTest: false })); m.visible = false; m.renderOrder = 5; scene.add(m); return { m, t: 9 }; });
  }
  drop(p, v, s = 0.011) { if (!this.blood) return; const d = this.drops[this.di = (this.di + 1) % this.nd]; d.on = true; d.p.copy(p); d.v.copy(v); d.s = s * (0.7 + Math.random() * 0.7); }
  burst(p, n, dir, sp = 2) { for (let i = 0; i < n; i++) this.drop(p, P.set(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(sp).addScaledVector(dir, sp * (0.3 + Math.random() * 0.9)), 0.012); }
  spot(x, z, y, r, grow = 0) {
    if (!this.blood) return; const D = this.spots;
    for (const o of D.a) if (o.on && Math.abs(o.y - y) < 0.04 && Math.hypot(o.x - x, o.z - z) < o.r * 0.75) { o.R = Math.min(0.42, Math.sqrt(o.R * o.R + r * r * 0.9)); return; }
    const o = D.a[D.i = (D.i + 1) % D.n]; Object.assign(o, { on: true, x, y, z, r: r * 0.5, R: r + grow, a: Math.random() * 6.28, i: D.i, dirty: true });
  }
  nearBlood(p) { for (const o of this.spots.a) if (o.on && o.r > 0.06 && Math.abs(o.y - p.y) < 0.08 && Math.hypot(o.x - p.x, o.z - p.z) < o.r + 0.05) return true; return false; }
  print(p, yaw, k) { const D = this.prints, i = D.i = (D.i + 1) % D.n; M.compose(P.set(p.x, p.y + 0.006, p.z).add(S.set(Math.sin(yaw) * 0.05, 0, Math.cos(yaw) * 0.05)), Q.setFromAxisAngle(UP, yaw), S.set(0.042 * k, 1, 0.12 * k)); D.m.setMatrixAt(i, M); D.m.instanceMatrix.needsUpdate = true; }
  puff(p, n = 5, s = 0.09) { for (let i = 0; i < n; i++) { const f = this.puffs[this.pi = ((this.pi || 0) + 1) % this.puffs.length]; f.t = 0; f.d = 0.5 + Math.random() * 0.4; f.s = s * (0.6 + Math.random()); f.m.position.copy(p); f.v.set(Math.random() - 0.5, Math.random() * 0.5, Math.random() - 0.5).multiplyScalar(1.6); f.m.visible = true; } }
  ring(p, cam, c = 0xffffff, s = 0.16) { const r = this.rings[this.ri = ((this.ri || 0) + 1) % 5]; r.t = 0; r.s = s; r.m.position.copy(p); r.m.quaternion.copy(cam.quaternion); r.m.material.color.set(c); r.m.visible = true; }
  update(dt) {
    let any = false;
    for (let i = 0; i < this.nd; i++) { const d = this.drops[i]; if (!d.on) { if (d.was) { this.dm.setMatrixAt(i, HIDE); d.was = false; any = true; } continue; } d.v.y -= 9.81 * dt; d.p.addScaledVector(d.v, dt); const y = this.phys.heightAt(d.p.x, d.p.z, d.p.y + 0.08); if (d.p.y < y + 0.004) { d.on = false; this.spot(d.p.x, d.p.z, y, d.s * 2.6); } const l = 1 + Math.min(1.4, d.v.length() * 0.22); M.compose(d.p, Q.setFromUnitVectors(UP, P.copy(d.v).normalize()), S.set(d.s, d.s * l, d.s)); this.dm.setMatrixAt(i, M); d.was = true; any = true; }
    if (any) this.dm.instanceMatrix.needsUpdate = true;
    let sp = false; for (const o of this.spots.a) if (o.on && (o.dirty || o.R - o.r > 0.002)) { o.r += (o.R - o.r) * Math.min(1, dt * 1.6); o.dirty = false; M.compose(P.set(o.x, o.y + 0.004 + o.i * 0.000012, o.z), Q.setFromAxisAngle(UP, o.a), S.set(o.r, 1, o.r)); this.spots.m.setMatrixAt(o.i, M); sp = true; } if (sp) this.spots.m.instanceMatrix.needsUpdate = true;
    for (const f of this.puffs) if (f.m.visible) { f.t += dt; f.m.position.addScaledVector(f.v, dt); f.v.multiplyScalar(1 - 3 * dt); const u = f.t / f.d; f.m.scale.setScalar(f.s * (0.5 + u * 1.5)); f.m.material.opacity = 0.5 * (1 - u); if (u >= 1) f.m.visible = false; }
    for (const r of this.rings) if (r.m.visible) { r.t += dt * 3; r.m.scale.setScalar(r.s * (0.3 + r.t)); r.m.material.opacity = 1 - r.t; if (r.t >= 1) r.m.visible = false; }
  }
  clean() { for (const D of [this.spots, this.prints]) { for (let i = 0; i < D.n; i++) { D.m.setMatrixAt(i, HIDE); D.a[i].on = false; } D.m.instanceMatrix.needsUpdate = true; } for (const d of this.drops) d.on = false; }
}
