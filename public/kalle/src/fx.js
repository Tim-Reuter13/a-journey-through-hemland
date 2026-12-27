// Blutstropfen, Flecken am Boden, Fußabdrücke, Staub, Treffer-Ringe.
import * as THREE from 'three';
import { Blood } from './blood.js';
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

// Weiche Wolke aus vielen kleinen Tupfen statt eckiger Klumpen
let wolke = null; const WOLKE = () => { if (wolke) return wolke; const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'); for (let i = 0; i < 46; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 25, px = 48 + Math.cos(a) * r, py = 48 + Math.sin(a) * r, q = 8 + Math.random() * 13, g = x.createRadialGradient(px, py, 0, px, py, q); g.addColorStop(0, 'rgba(255,255,255,.17)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 96, 96); } return wolke = new THREE.CanvasTexture(c); };
export class FX {
  constructor(scene, phys, low) {
    this.phys = phys; this.bl = new Blood(scene, phys, low);
    // unregelmäßige Fleckform
    const mk = (n, f) => { const s = new THREE.Shape(); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, r = f(i % n, a); i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); return g; };
    const dec = (geo, n, c, o = 0) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: c, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 - o, polygonOffsetUnits: -2 }), n); m.frustumCulled = false; m.receiveShadow = true; for (let i = 0; i < n; i++) m.setMatrixAt(i, HIDE); scene.add(m); return { m, n, i: 0, a: Array.from({ length: n }, () => ({ on: false })) }; };
    this.prints = dec(mk(12, (i, a) => 1 + 0.12 * Math.cos(2 * a)), 60, 0x4a0608, 1);
    this.puffs = []; const pm = new THREE.SpriteMaterial({ map: WOLKE(), color: 0xd9cdb8, transparent: true, opacity: 0.4, depthWrite: false });
    for (let i = 0; i < 26; i++) { const m = new THREE.Sprite(pm.clone()); m.material.rotation = Math.random() * 6.28; m.visible = false; scene.add(m); this.puffs.push({ m, t: 9, v: new THREE.Vector3(), d: 1 }); }
    this.sparks = Array.from({ length: 36 }, () => ({ t: 9, d: 1, p: new THREE.Vector3(), v: new THREE.Vector3() })); { const g = new THREE.BufferGeometry(); this.skp = new Float32Array(36 * 6); g.setAttribute('position', new THREE.BufferAttribute(this.skp, 3)); this.skm = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffd890, transparent: true })); this.skm.frustumCulled = false; scene.add(this.skm); }
    this.extra(scene); this.rings = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.75, 1, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, side: THREE.DoubleSide, depthTest: false })); m.visible = false; m.renderOrder = 5; scene.add(m); return { m, t: 9 }; });
  }
  // Blätter, Atemwolken, Wassertropfen, Regen
  extra(scene) {
    this.ex = Array.from({ length: 40 }, (_, i) => { const leaf = i < 14, m = leaf ? new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.022), new THREE.MeshStandardMaterial({ color: 0x6f9143, side: THREE.DoubleSide })) : new THREE.Sprite(new THREE.SpriteMaterial({ map: WOLKE(), transparent: true, opacity: 0, depthWrite: false })); m.visible = false; scene.add(m); return { m, leaf, t: 9, d: 1, v: new THREE.Vector3() }; });
    const n = this.rn = 420, g = new THREE.BufferGeometry(); this.rp = new Float32Array(n * 6); this.rd = Array.from({ length: n }, () => [Math.random() * 9 - 4.5, Math.random() * 6, Math.random() * 9 - 4.5, 0.8 + Math.random() * 0.4]); g.setAttribute('position', new THREE.BufferAttribute(this.rp, 3)); this.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xcfe3ea, transparent: true, opacity: 0.42 })); this.rain.frustumCulled = false; this.rain.visible = false; scene.add(this.rain);
    this.water = Array.from({ length: 40 }, () => ({ t: 9 })); this.wm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.0055, 0), new THREE.MeshStandardMaterial({ color: 0xbfe4f2, roughness: 0.1 }), 40); this.wm.frustumCulled = false; for (let i = 0; i < 40; i++) this.wm.setMatrixAt(i, HIDE); scene.add(this.wm);
  }
  pick(leaf) { const a = this.ex.filter(e => e.leaf === leaf); return a.reduce((b, e) => e.t / e.d > b.t / b.d ? e : b); }
  leaf(p) { const e = this.pick(true); e.t = 0; e.d = 2.2; e.m.visible = true; e.m.position.copy(p); e.v.set(Math.random() - 0.5, 0.5, Math.random() - 0.5); e.r = Math.random() * 6; }
  breath(npc, k) { const e = this.pick(false), h = npc.human.bones.head, f = P.set(0, 0, 1).applyQuaternion(h.quaternion); e.t = 0; e.d = 1.5; e.k = k; e.m.visible = true; e.m.position.set(0, -0.085, 0.13).applyQuaternion(h.quaternion).add(h.position); e.v.copy(f).multiplyScalar(0.55 * k).add(npc.B.head.v).setY(0.05); }
  drip(npc, n) { const h = npc.human.bones.head; for (let i = 0; i < n; i++) { const w = this.water[this.wi = ((this.wi || 0) + 1) % 40]; w.t = 0; w.p = new THREE.Vector3(Math.random() - 0.5, 0.35 + Math.random() * 0.4, Math.random() - 0.5).normalize().multiplyScalar(0.13); w.v = w.p.clone().multiplyScalar(16).applyQuaternion(h.quaternion); w.p.applyQuaternion(h.quaternion).add(h.position); } }
  updateExtra(dt, npc, rain, wind) {
    for (const e of this.ex) if (e.m.visible) { e.t += dt; const u = e.t / e.d; if (u >= 1) { e.m.visible = false; continue; } if (e.leaf) { e.v.y -= 2.2 * dt; e.v.multiplyScalar(1 - 1.8 * dt); e.m.position.addScaledVector(e.v, dt); e.m.position.x += (Math.sin(e.t * 7 + e.r) * 0.25 + wind.x * 0.3) * dt; e.m.position.y = Math.max(0.01, e.m.position.y); e.m.rotation.set(e.t * 4 + e.r, e.t * 3, e.r); } else { e.v.multiplyScalar(1 - 1.7 * dt); e.v.x += wind.x * 0.5 * dt; e.v.y += 0.12 * dt; e.m.position.addScaledVector(e.v, dt); e.m.scale.setScalar((0.05 + 0.3 * Math.sqrt(u)) * (e.k || 1)); e.m.material.opacity = 0.3 * Math.min(1, u * 8) * (1 - u); } }
    let any = false; this.water.forEach((w, i) => { if (w.t > 1) { if (w.on) { this.wm.setMatrixAt(i, HIDE); w.on = false; any = true; } return; } w.t += dt; w.v.y -= 9.81 * dt; w.p.addScaledVector(w.v, dt); M.makeTranslation(w.p.x, w.p.y, w.p.z); this.wm.setMatrixAt(i, M); w.on = true; any = true; }); if (any) this.wm.instanceMatrix.needsUpdate = true;
    this.rain.visible = rain > 0.02; if (this.rain.visible) { const c = npc.B.pelvis.p, R = this.rp; this.rd.forEach((d, i) => { d[1] -= 8.5 * d[3] * dt; d[0] += wind.x * 0.5 * dt; if (d[1] < 0) { d[1] += 6; d[0] = Math.random() * 9 - 4.5; } const o = i * 6, x = c.x + d[0], z = c.z + d[2], vis = i < this.rn * rain ? 0.17 * d[3] : 0; R[o] = x; R[o + 1] = d[1]; R[o + 2] = z; R[o + 3] = x - wind.x * 0.01; R[o + 4] = d[1] + vis; R[o + 5] = z; }); this.rain.geometry.attributes.position.needsUpdate = true; if (npc.wet > 0.5 && Math.random() < 0.15) this.drip(npc, 1); }
  }
  get blood() { return this.bl.on; } set blood(v) { this.bl.on = v; }
  drop(p, v, s = 0.009) { this.bl.drop(p, v, s); }
  spray(...a) { if (this.bl.on) this.bl.spray(...a); }
  pool(...a) { this.bl.pool(...a); }
  burst(p, n, dir, sp = 2) { this.spray(p, dir, n, sp, 0.6, 0.009); }
  spot(x, z, y, r) { this.bl.pool(x, z, y, r); }
  nearBlood(p) { return this.bl.near(p); }
  spark(p, n = 10) { for (let i = 0; i < n; i++) { const k = this.sparks[this.ki = ((this.ki || 0) + 1) % this.sparks.length]; k.t = 0; k.d = 0.12 + Math.random() * 0.22; k.p.copy(p); k.v.set(Math.random() - 0.5, Math.random() * 0.8 - 0.1, Math.random() - 0.5).multiplyScalar(7); } }
  print(p, yaw, k) { const D = this.prints, i = D.i = (D.i + 1) % D.n; M.compose(P.set(p.x, p.y + 0.006, p.z).add(S.set(Math.sin(yaw) * 0.05, 0, Math.cos(yaw) * 0.05)), Q.setFromAxisAngle(UP, yaw), S.set(0.042 * k, 1, 0.12 * k)); D.m.setMatrixAt(i, M); D.m.instanceMatrix.needsUpdate = true; }
  puff(p, n = 5, s = 0.09) { for (let i = 0; i < n; i++) { const f = this.puffs[this.pi = ((this.pi || 0) + 1) % this.puffs.length]; f.t = 0; f.d = 0.5 + Math.random() * 0.4; f.s = s * (0.6 + Math.random()); f.m.position.copy(p); f.v.set(Math.random() - 0.5, Math.random() * 0.5, Math.random() - 0.5).multiplyScalar(1.6); f.m.visible = true; } }
  ring(p, cam, c = 0xffffff, s = 0.16) { const r = this.rings[this.ri = ((this.ri || 0) + 1) % 5]; r.t = 0; r.s = s; r.m.position.copy(p); r.m.quaternion.copy(cam.quaternion); r.m.material.color.set(c); r.m.visible = true; }
  update(dt, rain = 0) {
    this.bl.update(dt, rain); { let on = false; this.sparks.forEach((k, i) => { const o = i * 6; if (k.t < k.d) { on = true; k.t += dt; k.v.y -= 9.81 * dt; k.p.addScaledVector(k.v, dt); const l = 0.018 * (1 - k.t / k.d); for (let a = 0; a < 3; a++) { const c = k.p.getComponent(a); this.skp[o + a] = c; this.skp[o + 3 + a] = c - k.v.getComponent(a) * l; } } else this.skp.fill(0, o, o + 6); }); this.skm.visible = on; if (on) this.skm.geometry.attributes.position.needsUpdate = true; }
    for (const f of this.puffs) if (f.m.visible) { f.t += dt; f.m.position.addScaledVector(f.v, dt); f.v.multiplyScalar(1 - 3 * dt); const u = f.t / f.d; f.m.scale.setScalar(f.s * (1.6 + u * 4.2)); f.m.material.opacity = 0.34 * Math.min(1, u * 8) * (1 - u) ** 1.6; if (u >= 1) f.m.visible = false; }
    for (const r of this.rings) if (r.m.visible) { r.t += dt * 3; r.m.scale.setScalar(r.s * (0.3 + r.t)); r.m.material.opacity = 1 - r.t; if (r.t >= 1) r.m.visible = false; }
  }
  clean() { this.bl.clean(); for (const D of [this.prints]) { for (let i = 0; i < D.n; i++) { D.m.setMatrixAt(i, HIDE); D.a[i].on = false; } D.m.instanceMatrix.needsUpdate = true; } }
}
