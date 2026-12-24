import * as THREE from 'three';
import { hairModel } from './styles.js';
import { createHairPhysics } from './physics.js';

// Draws the blocks and locks (styles.js) of one head as one instanced mesh of boxes and lets the locks move (physics.js).
// The single hairs are pixels: the shader paints every block in columns of whole texels, a few flat tones, a band of shine.
// Everything runs from onBeforeRender: hair nobody sees costs nothing, and the creator, the paper doll and the film need no
// wiring. Beyond NEAR metres the modelled Blockbench hair stands in, already merged into the head.
const S = 1 / 16, NEAR = 22, FAR = 26, MOVING = 15;
/** How bright a lock is against the pure hair colour: about as the modelled hair, whose texture darkens it. */
const TONE = .86;
const METAL = { brass: 0xb8893a, leather: 0x4a3222, wood: 0x6a4a2c };
const cube = new THREE.BoxGeometry(1, 1, 1);
const material = new THREE.MeshLambertMaterial({ color: 0xffffff });
// The same faint glow of its own as the bodies' material has (modular.js), so hair is never blacker than the face under it.
material.onBeforeCompile = shader => {
  shader.vertexShader = 'attribute vec3 aSize; attribute vec3 aRun; varying vec3 vPx; varying vec3 vSide; flat varying vec3 vRun;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPx = position * aSize; vSide = abs(normal); vRun = aRun;');
  shader.fragmentShader = `varying vec3 vPx; varying vec3 vSide; flat varying vec3 vRun;
    float strandHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }\n` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    if (vRun.x >= 0.) {
      // Along the hair (whole texels, counted from the crown) and across it. On top the hair runs from brow to nape.
      bool lid = vSide.y > .6; float across = floor((vSide.x > .6 ? vPx.z : vPx.x) + .25), along = floor((lid ? vPx.z : vPx.y + vRun.y) + .01);
      float column = strandHash(vec2(across, vRun.x + (vSide.x > .6 ? 7. : 0.))), part = strandHash(vec2(across * 3.1 + vRun.x, floor(along / 3. + column * 4.)));
      float tone = column < .24 ? .66 : column < .5 ? .84 : column < .84 ? 1. : 1.16;
      if (part > .8) tone *= .86; else if (part < .14) tone *= 1.12;
      // Light catches the round of the head in a broken band.
      if (!lid && (along == 4. && column > .3 || along == 5. && column > .72)) tone *= 1.2;
      diffuseColor.rgb *= tone * vRun.z;
    }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * .16;');
};
material.customProgramCacheKey = () => 'hair strands';
/** The wind that blows through all hair, set by the game (main.js): metres per second squared. */
export const hairWind = [.5, 0, .2];

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _m = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _c = new THREE.Color(), _d = new THREE.Color(), _p = new THREE.Vector3(), _blood = new THREE.Color(0x4a0808);

/** Boxes of one lock: [link index, width, thickness, sideways, roll, longer, shade, metal]. */
function boxesOf(strand, random) {
  const links = strand.p.length / 3 - 1, out = [];
  for (let i = 0; i < links; i++) {
    const k = links > 1 ? i / (links - 1) : 0, own = strand.shade;
    if (strand.link) {
      if (i === links - 1 && strand.tuft) { out.push([i, strand.w * .95, strand.t * .95, 0, 0, .3, 0, strand.tie], ...[-1, 1].map(m => [i, strand.w * .5, strand.t * .7, m * strand.w * .22, m * .16, 1.6, own * .95])); continue; }
      const m = i % 2 ? 1 : -1, w = strand.w * (1 - k * .25);
      out.push([i, w * .62, strand.t, m * w * .2, m * .34, .5, own * 1.06], [i, w * .56, strand.t * .85, -m * w * .26, -m * .26, .3, own * .82]);
    } else { const thin = 1 - (strand.taper ?? .15) * (links > 1 ? k : .5); out.push([i, strand.w * thin, strand.t * thin, 0, 0, i < links - 1 ? .3 : 0, own]); }
  }
  return out;
}

/** The hair of a head bone: { mesh, stain, dispose }. torso: { bone, w, d } the shoulders it falls on. */
export function createHair({ head, chest, far, bare, hair, beard, color, flat = false, seed = 0, torso = { w: 5, d: 3 } }) {
  const { strands, solids } = hairModel(hair, beard, { flat, seed });
  if (!strands.length && !solids.length) return null;
  const physics = createHairPhysics(strands, S); let roll = seed * 31 + 7; const random = () => (roll = (roll * 16807) % 2147483647) / 2147483647;
  const boxes = strands.flatMap((s, j) => boxesOf(s, random).map(b => ({ at: physics.first[j] + b[0], strand: s, w: b[1] * S, t: b[2] * S, side: b[3] * S, roll: b[4], extra: b[5] * S, shade: b[6], metal: b[7] })));
  const mesh = new THREE.InstancedMesh(cube, material, boxes.length + solids.length); mesh.name = 'hair';
  // What the shader paints on each block: its size in texels, its own number (−1: no hair), the height it starts from, its tone.
  const count = boxes.length + solids.length, size = new Float32Array(count * 3), run = new Float32Array(count * 3), geometry = cube.clone();
  boxes.forEach((b, i) => { const r = physics.rest, o = b.at * 3, h = Math.hypot(r[o + 3] - r[o], r[o + 4] - r[o + 1], r[o + 5] - r[o + 2]) + b.extra; size.set([b.w / S, h / S, b.t / S], i * 3); run.set([b.metal ? -1 : strands.indexOf(b.strand), (r[o + 1] + r[o + 4]) / 2 / S, 1], i * 3); });
  solids.forEach((s, i) => { size.set(s.s, (boxes.length + i) * 3); run.set([s.metal ? -1 : 101 + i, s.c[1], 1], (boxes.length + i) * 3); });
  geometry.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 3)); geometry.setAttribute('aRun', new THREE.InstancedBufferAttribute(run, 3)); mesh.geometry = geometry;
  mesh.castShadow = mesh.receiveShadow = true; mesh.raycast = () => {}; mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1.3);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const base = new THREE.Color(color), moving = []; const local = new Float32Array(physics.count * 3);
  boxes.forEach((b, i) => { mesh.setColorAt(i, b.metal ? _c.setHex(METAL[b.metal]) : _c.copy(base).multiplyScalar(b.shade * TONE)); if (physics.pull[b.at + 1] < 1) moving.push(i); });
  solids.forEach((s, i) => { const n = boxes.length + i; mesh.setMatrixAt(n, _m.makeScale(s.s[0] * S, s.s[1] * S, s.s[2] * S).setPosition(s.c[0] * S, s.c[1] * S, s.c[2] * S)); mesh.setColorAt(n, s.metal ? _c.setHex(METAL[s.metal]) : _c.copy(base).multiplyScalar(s.shade * TONE)); });

  function placeBox(i, from) {
    const b = boxes[i], o = b.at * 3, n = b.strand.n;
    _a.set(from[o], from[o + 1], from[o + 2]); _b.set(from[o + 3], from[o + 4], from[o + 5]);
    _y.subVectors(_b, _a); const l = _y.length() || 1e-5; _y.divideScalar(l);
    // The flat side keeps facing away from the head while the lock bends.
    _z.set(n[0], n[1], n[2]).addScaledVector(_y, -(_y.x * n[0] + _y.y * n[1] + _y.z * n[2])); if (_z.lengthSq() < 1e-4) _z.set(_y.y, -_y.x, .01); _z.normalize();
    _x.crossVectors(_y, _z);
    if (b.roll) { const c = Math.cos(b.roll), s = Math.sin(b.roll); _p.copy(_x).multiplyScalar(c).addScaledVector(_y, s); _y.multiplyScalar(c).addScaledVector(_x, -s); _x.copy(_p); }
    _p.addVectors(_a, _b).multiplyScalar(.5).addScaledVector(_x, b.side);
    const e = mesh.instanceMatrix.array, q = i * 16, h = l + b.extra;
    e[q] = _x.x * b.w; e[q + 1] = _x.y * b.w; e[q + 2] = _x.z * b.w; e[q + 3] = 0; e[q + 4] = _y.x * h; e[q + 5] = _y.y * h; e[q + 6] = _y.z * h; e[q + 7] = 0;
    e[q + 8] = _z.x * b.t; e[q + 9] = _z.y * b.t; e[q + 10] = _z.z * b.t; e[q + 11] = 0; e[q + 12] = _p.x; e[q + 13] = _p.y; e[q + 14] = _p.z; e[q + 15] = 1;
  }
  for (let i = 0; i < boxes.length; i++) placeBox(i, physics.rest);

  const headBox = { m: null, inv: null, c: [0, 3 * S, 0], h: [3.95 * S, 3.7 * S, 3.95 * S] }, chestInv = new THREE.Matrix4();
  // Shoulders a little lower than the neck: two boxes from the chest bone, whose pivot lies at y 24 of 31.
  const body = chest ? [{ m: null, inv: null, c: [0, 3.2 * S, 0], h: [(torso.w + .5) * S, 4.2 * S, (torso.d + .7) * S] }, { m: null, inv: null, c: [0, 2.6 * S, 0], h: [(torso.w + 3.4) * S, 4 * S, 2.7 * S] }] : [];
  const boxesIn = [headBox, ...body];
  let last = 0, still = true;
  function update(now) {
    if (!moving.length) { still = false; return; }
    const dt = last ? (now - last) / 1000 : 0; if (last && dt < .004) return; last = now;
    _inv.copy(head.matrixWorld).invert(); headBox.m = head.matrixWorld.elements; headBox.inv = _inv.elements;
    if (chest) { chestInv.copy(chest.matrixWorld).invert(); for (const b of body) { b.m = chest.matrixWorld.elements; b.inv = chestInv.elements; } }
    physics.update(dt, head.matrixWorld.elements, boxesIn, hairWind, _a.setFromMatrixColumn(head.matrixWorld, 1).length());
    const e = _inv.elements, w = physics.pos;
    for (let o = 0; o < w.length; o += 3) { const x = w[o], y = w[o + 1], z = w[o + 2]; local[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; local[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; local[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
    for (const i of moving) placeBox(i, local);
    mesh.instanceMatrix.needsUpdate = true; still = false;
  }
  mesh.onBeforeRender = (renderer, scene, camera) => {
    if (camera.isOrthographicCamera) return;
    const d = _p.setFromMatrixPosition(head.matrixWorld).distanceTo(_b.setFromMatrixPosition(camera.matrixWorld));
    if (d > FAR && far) { mesh.visible = bare.visible = false; far.visible = true; last = 0; physics.reset(); return; }
    if (d < MOVING) update(performance.now());
    else if (!still) { for (const i of moving) placeBox(i, physics.rest); mesh.instanceMatrix.needsUpdate = true; still = true; last = 0; physics.reset(); }
  };
  head.add(mesh);
  return {
    mesh, physics, strands: strands.length, boxes: boxes.length, update,
    /** Blood in the hair: the locks round a wound turn dark. */
    stain(point, radius = .13) {
      _p.copy(point); head.worldToLocal(_p); const e = mesh.instanceMatrix.array;
      for (let i = 0; i < boxes.length; i++) { const d = Math.hypot(e[i * 16 + 12] - _p.x, e[i * 16 + 13] - _p.y, e[i * 16 + 14] - _p.z); if (d < radius) { mesh.getColorAt(i, _d); mesh.setColorAt(i, _d.lerp(_blood, .75 * (1 - d / radius * .6))); } }
      mesh.instanceColor.needsUpdate = true;
    },
    dispose() { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.dispose(); },
  };
}

/** Gives a head its strands as soon as someone comes near enough to see them. far: head with modelled hair; bare: without. */
export function growHair(options) {
  const { far, bare } = options; let grown = null;
  far.onBeforeRender = (renderer, scene, camera) => {
    if (camera.isOrthographicCamera) return;
    if (_p.setFromMatrixPosition(options.head.matrixWorld).distanceTo(_b.setFromMatrixPosition(camera.matrixWorld)) > NEAR) return;
    grown ??= createHair(options);
    if (grown) { far.visible = false; bare.visible = grown.mesh.visible = true; }
  };
  return { get grown() { return grown; }, stain: (...a) => grown?.stain(...a), dispose() { grown?.dispose(); grown = null; } };
}
