import * as THREE from 'three';
import { fitFlame } from './flame/volumes.js';

// Every fire in the world — camp and cook fires, hearths, braziers, wall torches, candles, the forge's coals — is a
// voxel volume of simulated burning gas (flame/fluid.js, drawn by flame/volumes.js). Here is what makes each its own:
// its size (from the old sprite, so a candle burns small and a camp fire big), its place in the loop, the wind that
// bends it, the draught of someone walking past, embers that ride the hot air up, and outdoors a rolling column of smoke.
// Beyond RANGE the old flame sprite stands in, which costs almost nothing.
const RANGE = 95, EMBER_RANGE = 40, EMBERS = 220;
const HOT = new THREE.Color(0xffd070).multiplyScalar(1.7), WARM = new THREE.Color(0xff6a18).multiplyScalar(1.5), DARK = new THREE.Color(0x7a1a08);
const _color = new THREE.Color();
const emberColor = k => k > .5 ? _color.copy(WARM).lerp(HOT, (k - .5) * 2) : _color.copy(DARK).lerp(WARM, k * 2);

/**
 * sources: [{ sprite, outdoors }] — each sprite is an existing flame mesh (its bounding box gives the fire's size) or a
 * marker whose userData.fire = { width, height, kind } (kind 'coals': a forge bed that burns low and wide).
 * flames: the scene's flame volumes.
 */
export function createFires(scene, sources, flames, { wind = [.5, .15] } = {}) {
  const root = new THREE.Group(); root.name = 'fires'; scene.add(root);
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), EMBERS);
  mesh.name = 'Fire embers'; mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.setColorAt(0, _color.setRGB(0, 0, 0)); mesh.count = 0; root.add(mesh);
  const embers = [], spare = [];   // living embers packed at the front; only those are drawn
  const channel = flames.channel();
  const box = new THREE.Box3(), size = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), e = new THREE.Euler();
  const fires = sources.map(({ sprite, outdoors = false }, index) => {
    sprite.updateWorldMatrix(true, false);
    const marked = sprite.userData.fire, base = new THREE.Vector3();
    let width, height;
    if (marked) { width = marked.width; height = marked.height; sprite.getWorldPosition(base); }
    else { box.setFromObject(sprite).getSize(size); width = Math.max(.06, Math.max(size.x, size.z)); height = Math.max(.1, size.y); box.getCenter(base); base.y = box.min.y; }
    const coals = marked?.kind === 'coals', fit = fitFlame(width * .8, height), seed = (index * .618034) % 1;
    return { sprite, base, width, height, outdoors, coals, fit, seed, flip: index * 5 % 8, near: false, emberAcc: seed, lean: new THREE.Vector2(), push: new THREE.Vector2() };
  });
  let time = 0, near = 0;
  const walker = new THREE.Vector3(), stride = new THREE.Vector2(); let walking = false;

  function spark(f) {
    if (embers.length >= EMBERS) return;
    const b = spare.pop() || { p: new THREE.Vector3(), v: new THREE.Vector3() };
    b.p.set(f.base.x + (Math.random() - .5) * f.width * .5, f.base.y + f.height * (.15 + Math.random() * .4), f.base.z + (Math.random() - .5) * f.width * .5);
    b.life = b.duration = .8 + Math.random() * 1.5; b.v.set((Math.random() - .5) * .7, 1.1 + Math.random() * 1.7 * Math.min(1.5, f.height + .4), (Math.random() - .5) * .7);
    b.size = Math.min(.045, .02 + f.width * .02) * (.7 + Math.random() * .6); b.a = Math.random() * 6.3; b.w = 3 + Math.random() * 5;
    embers.push(b);
  }
  function flame(f, gx, gz) {
    const { base, width, height } = f, lx = f.lean.x + f.push.x, lz = f.lean.y + f.push.y;
    // A fire breathes: its height swells and sinks a little, each at its own pace.
    const breath = .92 + .08 * Math.sin(time * 1.7 + f.seed * 40);
    if (f.coals) {
      // A bed of coals: low blue-hot licks across it instead of one tall flame.
      for (let i = 0; i < 3; i++) channel.put('blaze', base.x + Math.sin(f.seed * 9 + i * 2.1) * width * .26, base.y - .03, base.z + Math.cos(f.seed * 7 + i * 2.6) * width * .2, width * .05, { power: .5 * breath, phase: (f.seed + i * .37) % 1, flip: (f.flip + i * 3) % 8, rate: 1.1, glow: i ? 0 : .8 });
      return;
    }
    channel.put(f.fit.kind, base.x, base.y - f.fit.voxel * .5, base.z, f.fit.voxel, { power: breath, phase: f.seed, flip: f.flip, rate: f.fit.kind === 'wisp' ? .85 + f.seed * .3 : 1, leanX: lx * height, leanZ: lz * height, glow: Math.min(1, .45 + width) });
    if (f.outdoors && width > .45) channel.put('plume', base.x + lx * height * .5, base.y + height * .72, base.z + lz * height * .5, .07 + width * .055, { phase: f.seed, flip: f.flip ^ 3, rate: .8, smoke: .5, leanX: gx * 4.2, leanZ: gz * 4.2, ember: .9 });
  }
  function update(dt, camera, focus = null) {
    if (dt <= 0) return;
    time += dt;
    const viewer = camera.position, gx = wind[0] * (.6 + Math.sin(time * .7) * .4), gz = wind[1] * (.6 + Math.cos(time * .53) * .4);
    if (focus) { if (walking) stride.set((focus.x - walker.x) / dt, (focus.z - walker.z) / dt).clampLength(0, 9); walker.copy(focus); walking = true; }
    channel.begin(); near = 0;
    const settle = 1 - Math.exp(-dt * 4);
    for (const f of fires) {
      const d2 = f.base.distanceToSquared(viewer), shown = d2 < RANGE * RANGE;
      if (shown !== f.near) { f.near = shown; f.sprite.visible = !shown; }
      if (!shown) continue;
      near++;
      // Wind outdoors, a faint draught indoors; whoever walks close drags the flame along for a moment.
      const k = f.outdoors ? .5 : .06, swing = Math.sin(time * 2.1 + f.seed * 30) * .35 + 1;
      f.lean.x += (gx * k * swing - f.lean.x) * settle; f.lean.y += (gz * k * swing - f.lean.y) * settle;
      f.push.multiplyScalar(Math.exp(-dt * 3.2));
      if (focus) { const dx = focus.x - f.base.x, dz = focus.z - f.base.z, r = .9 + f.width, d = dx * dx + dz * dz; if (d < r * r && Math.abs(focus.y - f.base.y) < 3) { f.push.addScaledVector(stride, dt * .9 * (1 - Math.sqrt(d) / r)); f.push.clampLength(0, .55); } }
      flame(f, gx, gz);
      if (d2 < EMBER_RANGE * EMBER_RANGE && f.width > .2) { f.emberAcc += dt * f.width * (f.coals ? 5 : 6) * (1 + f.push.length() * 9); while (f.emberAcc > 1) { f.emberAcc--; spark(f); } }
    }
    // Embers ride the hot air: a corkscrew that widens, drifts off with the wind and goes dark.
    for (let i = embers.length - 1; i >= 0; i--) {
      const b = embers[i]; b.life -= dt;
      if (b.life <= 0) { spare.push(b); embers[i] = embers[embers.length - 1]; embers.pop(); continue; }
      b.a += dt * b.w; b.v.x += (Math.cos(b.a) * 1.5 + gx * .7) * dt; b.v.z += (Math.sin(b.a) * 1.5 + gz * .7) * dt; b.v.y -= dt * .45;
      b.p.addScaledVector(b.v, dt);
    }
    embers.forEach((b, i) => {
      const k = b.life / b.duration, blink = .75 + .25 * Math.sin(b.a * 5);
      mesh.setMatrixAt(i, m.compose(b.p, q.setFromEuler(e.set(b.a * .7, b.a, 0)), s.setScalar(b.size * Math.min(1, k * 4))));
      mesh.setColorAt(i, emberColor(k).multiplyScalar(blink));
    });
    mesh.count = embers.length;
    if (embers.length) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
  }
  return { root, update, state: () => ({ fires: fires.length, near, flames: channel.count, embers: embers.length }) };
}
