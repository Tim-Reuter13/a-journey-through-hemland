import * as THREE from 'three';
import { FLAME_KINDS, FLAME_FPS, atlasSize, bakeFlame } from './fluid.js';

// Draws the baked fluid fires (fluid.js) as true voxel volumes: each fire is one box, and the shader walks the view ray
// through its grid cell by cell (a DDA), gathering glowing gas and lit smoke. So a flame has a front, a back and a
// depth, wraps round the logs and legs that stand in it, and looks right from every side, from above and from inside —
// and stays made of crisp little cubes in the fire ramp of the game. One instanced draw per kind, whatever burns.
//
// Whoever has fires (fire.js, wildfire.js, spellFx.js, the caves …) opens a channel and lists its flames anew whenever it
// updates; what is listed stays drawn until then, so a paused game keeps burning in place.

// ── The loops, shared by every scene (the world, the hands, the cutscene).
const textures = {};
for (const [name, kind] of Object.entries(FLAME_KINDS)) {
  const [w, h, d] = atlasSize(kind), t = new THREE.Data3DTexture(null, w, h, d);
  Object.assign(t, { format: THREE.RGFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, unpackAlignment: 1, name: `Fire loop ${name}` });
  textures[name] = { value: null, texture: t };
}
const setLoop = (name, data) => { const slot = textures[name]; slot.texture.image.data = data; slot.texture.needsUpdate = true; slot.value = slot.texture; };
let loading = null;
/** Simulates all kinds once (worker; on the main thread when there is none). Fires show as soon as their kind is ready. */
export function loadFlames() {
  return loading ??= new Promise(resolve => {
    const here = () => { for (const [name, kind] of Object.entries(FLAME_KINDS)) if (!textures[name].value) setLoop(name, bakeFlame(kind)); resolve(); };
    try {
      const worker = new Worker(new URL('./bake.worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => { if (data.done) { worker.terminate(); resolve(); } else setLoop(data.name, data.data); };
      worker.onerror = event => { event.preventDefault?.(); worker.terminate(); here(); };
      worker.postMessage(0);
    } catch { here(); }
  });
}
export const flamesReady = () => Object.values(textures).every(t => t.value);

/** The fire ramp from the hottest gas to the last dark tongue: [heat from, colour, brightness, how solid]. */
export const FIRE_LEVELS = [[.8, 0xfff0b8, 1.9, .96], [.6, 0xffc648, 1.75, .92], [.43, 0xff8a1e, 1.6, .86], [.28, 0xf0500f, 1.35, .74], [.17, 0xa8260a, 1.05, .5], [.1, 0x4a1006, .8, .24]];

const vertexShader = `
  attribute vec4 iFlame; // loop frame, power, mirror bits, smoke
  attribute vec3 iLean;  // lean at the top in voxels (x, z), glow of a fire under smoke
  uniform vec3 uGrid;
  #ifdef FIELD
  attribute vec4 iCorners; flat varying vec4 vCorners; // how fiercely it burns at the cell's corners: (−x −z), (+x −z), (−x +z), (+x +z)
  #endif
  varying vec3 vAt; flat varying vec3 vEye; flat varying vec4 vFlame; flat varying vec3 vLean; flat varying mat4 vClip; flat varying vec3 vSun; flat varying vec3 vLow; flat varying vec3 vHigh;
  uniform vec3 uSunDir;
  void main() {
    #ifdef FIELD
    vCorners = iCorners;
    #endif
    mat4 world = modelMatrix * instanceMatrix, inv = inverse(world);
    vLow = vec3(0.); vHigh = uGrid;
    #ifndef FIELD
    vLow.xz = min(vec2(0.), iLean.xy); vHigh.xz += max(vec2(0.), iLean.xy);
    #endif
    // The box in voxel units: x and z from the middle of the bed, y from the ground.
    vec3 p = mix(vLow, vHigh, position + .5), foot = vec3(uGrid.x * .5, 0., uGrid.z * .5);
    vAt = p; vEye = (inv * vec4(cameraPosition, 1.)).xyz + foot;
    if (isOrthographic) vEye = p + (inv * vec4(vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) * 100., 0.)).xyz;
    vFlame = iFlame; vLean = iLean; vClip = projectionMatrix * viewMatrix * world; vClip[3] -= vClip * vec4(foot, 0.);
    vSun = normalize((inv * vec4(uSunDir, 0.)).xyz);
    gl_Position = vClip * vec4(p, 1.);
  }`;
const fragmentShader = `
  precision highp sampler3D;
  uniform sampler3D uLoop; uniform vec3 uGrid; uniform float uCols; uniform vec4 uRamp[6]; uniform float uSolid[6];
  uniform vec3 uAmbient, uSunLight, uSmoke; uniform float uFade;
  varying vec3 vAt; flat varying vec3 vEye; flat varying vec4 vFlame; flat varying vec3 vLean; flat varying mat4 vClip; flat varying vec3 vSun; flat varying vec3 vLow; flat varying vec3 vHigh;
  ivec3 grid, origin;
  #ifdef FIELD
  flat varying vec4 vCorners; uniform ivec3 uLoopGrid;
  float powerAt(ivec3 c) { vec2 k = (vec2(c.xz) + .5) / uGrid.xz; return mix(mix(vCorners.x, vCorners.y, k.x), mix(vCorners.z, vCorners.w, k.x), k.y); }
  #endif
  vec2 gas(ivec3 c) {
    // Wind bends the fire more the higher it is, in whole voxels, so the cubes stay cubes.
    float up = float(c.y) / uGrid.y; up *= up * .6 + .4;
    c.x -= int(floor(vLean.x * up + .5)); c.z -= int(floor(vLean.y * up + .5));
    #ifdef FIELD
    // The sheet goes on past the edge of the cell: this cell shows its quarter, bent by the same wind as its neighbours'.
    if (c.y < 0 || c.y >= grid.y) return vec2(0.);
    int part = int(vFlame.z + .5); c.x += (part & 1) * grid.x + uLoopGrid.x * 2; c.z += (part >> 1) * grid.z + uLoopGrid.z * 2;
    return texelFetch(uLoop, origin + ivec3(c.x % uLoopGrid.x, c.y, c.z % uLoopGrid.z), 0).rg;
    #endif
    if (any(lessThan(c, ivec3(0))) || any(greaterThanEqual(c, grid))) return vec2(0.);
    int bits = int(vFlame.z + .5);
    if ((bits & 1) != 0) c.x = grid.x - 1 - c.x;
    if ((bits & 2) != 0) c.z = grid.z - 1 - c.z;
    if ((bits & 4) != 0) c.xz = c.zx;
    return texelFetch(uLoop, origin + c, 0).rg;
  }
  void main() {
    grid = ivec3(uGrid);
    int frame = int(vFlame.x), cols = int(uCols); origin = ivec3((frame % cols) * grid.x, (frame / cols) * grid.y, 0);
    #ifdef FIELD
    origin = ivec3((frame % cols) * uLoopGrid.x, (frame / cols) * uLoopGrid.y, 0);
    #endif
    vec3 dir = normalize(vAt - vEye); dir += vec3(lessThan(abs(dir), vec3(1e-5))) * 1e-5;
    vec3 inv = 1. / dir, ta = (vLow - vEye) * inv, tb = (vHigh - vEye) * inv, lo = min(ta, tb);
    float t = max(0., max(lo.x, max(lo.y, lo.z))) + 1e-3;
    vec3 at = vEye + dir * t; ivec3 cell = ivec3(floor(at)), way = ivec3(sign(dir));
    vec3 next = (vec3(cell) + max(sign(dir), 0.) - vEye) * inv, delta = abs(inv), face = vec3(equal(lo, vec3(max(lo.x, max(lo.y, lo.z)))));
    ivec3 low = ivec3(floor(vLow)), high = ivec3(ceil(vHigh));
    vec3 sum = vec3(0.); float left = 1., depth = -1., power = vFlame.y;
    for (int i = 0; i < 110; i++) {
      if (any(lessThan(cell, low)) || any(greaterThanEqual(cell, high))) break;
      vec2 g = gas(cell);
      // A weaker fire is a lower one: the tips go out first.
      #ifdef FIELD
      g.y *= smoothstep(.45, 1., powerAt(cell));
      // Burning ground thins out instead of growing pale: the tufts draw in to their hot hearts, down to nothing at the rim.
      power = powerAt(cell); float cut = max(0., 1. - power) * (.92 + float(cell.y) / uGrid.y * .8);
      g.x = max(0., g.x - cut) / max(.45, 1. - cut * .75); power = 1.;
      #endif
      float heat = g.x * min(1.15, .35 + power) - (1. - min(1., power)) * (.12 + float(cell.y) / uGrid.y * 1.5), soot = g.y * vFlame.w * min(1., power * 1.4);
      #ifndef FIELD
      // A fire that hangs on a branch or a trunk has no bed on the ground: it narrows to a point below.
      if ((int(vFlame.z + .5) & 8) != 0) { float under = max(0., 1. - float(cell.y) / (uGrid.y * .3)); heat -= under * (.25 + length(vec2(cell.xz) + .5 - uGrid.xz * .5) / uGrid.x * 3.4); }
      #endif
      float shade = face.y > .5 ? 1. : face.x > .5 ? .84 : .92;
      if (heat > .1 && uFade < .5) {
        int k = 5; for (int j = 0; j < 6; j++) if (heat >= uRamp[j].w) { k = j; break; }
        float a = uSolid[k];
        sum += uRamp[k].rgb * shade * a * left; left *= 1. - a;
        if (depth < 0. && a > .2) depth = t;
      } else if (soot > .05) {
        // Smoke is lit: brighter where the gas thins toward the sun, dark inside, warm over the fire it comes from.
        soot = floor(soot * 7. + .5) / 7.; // in steps, like everything here
        float a = min(.7, soot * .8), open = clamp(1. - gas(cell + ivec3(round(vSun * 2.2))).y * vFlame.w * 1.25, 0., 1.);
        vec3 light = uAmbient * (.72 + .28 * float(cell.y) / uGrid.y) + uSunLight * open * shade + vec3(1., .36, .1) * vLean.z * exp(-float(cell.y) * .16);
        a *= smoothstep(uGrid.y, uGrid.y * .55, float(cell.y));
        sum += uSmoke * light * a * left; left *= 1. - a;
        if (depth < 0. && a > .15) depth = t;
      }
      if (left < .04) break;
      face = step(next.xyz, next.yzx) * step(next.xyz, next.zxy);
      t = min(next.x, min(next.y, next.z)); next += face * delta; cell += ivec3(face) * way;
    }
    if (left > .985) discard;
    // Where the first solid cube stands, so logs and legs in the fire cover and are covered as they should.
    vec3 hit = vEye + dir * (depth < 0. ? t : depth); vec4 clip = vClip * vec4(hit, 1.);
    gl_FragDepth = clamp(clip.z / clip.w * .5 + .5, 0., .99999);
    gl_FragColor = vec4(sum, 1. - left);
  }`;

const glowVertex = `
  attribute vec4 iGlow; // centre, size
  attribute vec2 iLight; varying vec2 vUv; varying float vLight;
  void main() {
    vUv = position.xy * 2.; vLight = iLight.x;
    vec4 c = viewMatrix * vec4(iGlow.xyz, 1.); c.xy += position.xy * iGlow.w; c.z += iLight.y;
    gl_Position = projectionMatrix * c;
  }`;
const glowFragment = `
  uniform vec3 uGlow; varying vec2 vUv; varying float vLight;
  void main() { vec2 at = vec2(vUv.x, vUv.y < 0. ? vUv.y * 2.6 : vUv.y); float d = length(at); if (d > 1.) discard; // hardly any below: no seam where it meets the ground
    float k = 1. - d; gl_FragColor = vec4(uGlow * k * k * vLight, 0.); }`;

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _sphere = new THREE.Sphere(), _frustum = new THREE.Frustum(), _pv = new THREE.Matrix4();

/**
 * The flames of one scene. `levels`: another colour ramp (FIRE_LEVELS); `range`: metres within which they are drawn.
 * put(kind, x, y, z, voxel, …) places the middle of the bed; `voxel` is the size of one cube in metres.
 */
export function createFlameVolumes(scene, { capacity = 224, levels = FIRE_LEVELS, range = 110, glow = true } = {}) {
  loadFlames();
  const root = new THREE.Group(); root.name = 'Flame volumes'; scene.add(root);
  const shared = { uRamp: { value: levels.map(() => new THREE.Vector4()) }, uSolid: { value: levels.map(l => l[3]) }, uAmbient: { value: new THREE.Color(.5, .5, .5) }, uSunLight: { value: new THREE.Color(.8, .8, .8) }, uSunDir: { value: new THREE.Vector3(0, 1, 0) } };
  function setLevels(list) { const c = new THREE.Color(); list.forEach(([from, hex, bright], i) => { c.setHex(hex).multiplyScalar(bright); shared.uRamp.value[i].set(c.r, c.g, c.b, from); }); }
  setLevels(levels);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const sets = {};
  for (const [name, kind] of Object.entries(FLAME_KINDS)) {
    // Cells of burning ground come in hundreds; `size` is what one flame of a kind shows of its loop.
    const room = kind.cell ? capacity * 2 : capacity, size = kind.cell || kind.size;
    const material = new THREE.ShaderMaterial({
      defines: kind.cell ? { FIELD: 1 } : {},
      vertexShader, fragmentShader, transparent: true, depthWrite: false, side: THREE.BackSide,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      uniforms: { ...shared, uLoop: textures[name], uGrid: { value: new THREE.Vector3(...size) }, uLoopGrid: { value: kind.size }, uCols: { value: kind.cols }, uSmoke: { value: new THREE.Color(kind.smoke ? 0x5b5653 : 0x2c2724) }, uFade: { value: kind.smoke ? 1 : 0 } },
    });
    const geometry = box.clone(), flame = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4), lean = new THREE.InstancedBufferAttribute(new Float32Array(room * 3), 3);
    const corners = kind.cell ? new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4) : null;
    if (corners) { corners.setUsage(THREE.DynamicDrawUsage); geometry.setAttribute('iCorners', corners); }
    flame.setUsage(THREE.DynamicDrawUsage); lean.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('iFlame', flame); geometry.setAttribute('iLean', lean);
    const mesh = new THREE.InstancedMesh(geometry, material, room);
    mesh.name = `Flames: ${name}`; mesh.frustumCulled = false; mesh.count = 0; mesh.renderOrder = kind.smoke ? 3 : 4; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(mesh); sets[name] = { kind, size, room, mesh, flame, lean, corners, list: [] };
  }
  let halo = null;
  if (glow) {
    const g = new THREE.PlaneGeometry(1, 1), at = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4), light = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 2), 2);
    g.setAttribute('iGlow', at); g.setAttribute('iLight', light);
    const mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ vertexShader: glowVertex, fragmentShader: glowFragment, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uGlow: { value: new THREE.Color(1, .42, .12) } } }), capacity);
    mesh.name = 'Flame glow'; mesh.frustumCulled = false; mesh.count = 0; mesh.renderOrder = 5; root.add(mesh); halo = { mesh, at, light };
  }
  const channels = [];
  let time = 0, drawn = 0, night = 0;

  function channel() {
    const items = []; let n = 0;
    const ch = {
      begin() { n = 0; }, get count() { return n; }, item: i => items[i],
      /**
       * power 0..1 (a low fire is a small one), phase 0..1 (its place in the loop) and flip 0..7 (its mirroring) make each
       * fire its own (flip + 8: it hangs on something and narrows to a point below); leanX/leanZ: metres the top leans; smoke 0..1; up: another direction to burn in (a flying ball);
       * age: seconds since it went off (one-shot kinds); glow: strength of the halo; ember: glow under a plume; yaw: turned
       * with the body it burns on. A cell of burning ground ('field'): corners (its four powers), slopeX/slopeZ (the ground's
       * rise per metre) and flip 0..3 (which quarter of the sheet).
       */
      put(kind, x, y, z, voxel, { power = 1, phase = 0, flip = 0, rate = 1, leanX = 0, leanZ = 0, smoke = 1, up = null, age = 0, glow: halo = 0, ember = 0, yaw = 0, corners = null, slopeX = 0, slopeZ = 0 } = {}) {
        const it = items[n] ??= { up: new THREE.Vector3(), corners: [1, 1, 1, 1] }; n++;
        it.yaw = yaw; it.slopeX = slopeX; it.slopeZ = slopeZ; if (corners) for (let i = 0; i < 4; i++) it.corners[i] = corners[i];
        it.kind = kind; it.x = x; it.y = y; it.z = z; it.voxel = voxel; it.power = power; it.phase = phase; it.flip = flip; it.rate = rate;
        it.leanX = leanX; it.leanZ = leanZ; it.smoke = smoke; it.turned = !!up; if (up) it.up.copy(up); it.age = age; it.glow = halo; it.ember = ember;
      },
    };
    channels.push(ch); ch.each = fn => { for (let i = 0; i < n; i++) fn(items[i]); };
    return ch;
  }
  const farFirst = (a, b) => b.d - a.d;
  /** Hands everything listed to the GPU: once a frame, after all updates and before drawing. */
  function commit(camera, dt) {
    time += dt; drawn = 0;
    for (const s of Object.values(sets)) s.list.length = 0;
    camera.updateMatrixWorld(); _frustum.setFromProjectionMatrix(_pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const eye = _p.setFromMatrixPosition(camera.matrixWorld), ex = eye.x, ey = eye.y, ez = eye.z;
    let halos = 0;
    for (const ch of channels) ch.each(it => {
      const s = sets[it.kind]; if (!s || it.power <= .02) return;
      const [NX, NY] = s.size, h = NY * it.voxel, r = Math.hypot(NX, NY) * it.voxel * .5 + Math.hypot(it.leanX, it.leanZ);
      it.d = Math.hypot(it.x - ex, it.y + h * .4 - ey, it.z - ez);
      if (it.d > range + r) return;
      _sphere.center.set(it.x + (it.turned ? it.up.x * h * .5 : 0), it.y + (it.turned ? it.up.y : 1) * h * .5, it.z + (it.turned ? it.up.z * h * .5 : 0)); _sphere.radius = r;
      if (!_frustum.intersectsSphere(_sphere)) return;
      s.list.push(it);
    });
    for (const s of Object.values(sets)) {
      const { list, mesh, flame, lean, corners, kind, size, room } = s;
      // Overlapping volumes blend back to front; when there are too many, the farthest go.
      if (list.length > 1) list.sort(farFirst);
      const from = Math.max(0, list.length - room); let i = 0;
      for (let k = from; k < list.length; k++, i++) {
        const it = list[k];
        const frame = kind.once ? Math.min(kind.frames - 1, Math.floor(it.age * FLAME_FPS * it.rate)) : Math.floor(((time * FLAME_FPS * it.rate + it.phase * kind.frames) % kind.frames + kind.frames) % kind.frames);
        mesh.setMatrixAt(i, _m.compose(_p.set(it.x, it.y, it.z), it.turned ? _q.setFromUnitVectors(_up, it.up) : it.yaw ? _q.setFromAxisAngle(_up, it.yaw) : _q.identity(), _s.setScalar(it.voxel)));
        if (corners) { const e = mesh.instanceMatrix.array, o = i * 16; e[o + 1] = it.slopeX * it.voxel; e[o + 9] = it.slopeZ * it.voxel; corners.setXYZW(i, ...it.corners); }
        flame.setXYZW(i, frame, it.power, it.flip, it.smoke); { const c = Math.cos(it.yaw), n = Math.sin(it.yaw); lean.setXYZ(i, (it.leanX * c - it.leanZ * n) / it.voxel, (it.leanX * n + it.leanZ * c) / it.voxel, it.ember); }
        if (halo && it.glow > 0 && halos < capacity) {
          const w = size[0] * it.voxel, pulse = .86 + .1 * Math.sin(time * 11 * it.rate + it.phase * 40) + .06 * Math.sin(time * 23 + it.phase * 70);
          halo.at.setXYZW(halos, it.x, it.y + size[1] * it.voxel * .24, it.z, w * 3.6); halo.light.setXY(halos++, it.glow * it.power * pulse * (.05 + night * .3), w * .4);
        }
      }
      mesh.count = i; drawn += i; mesh.visible = i > 0;
      if (i) { mesh.instanceMatrix.needsUpdate = flame.needsUpdate = lean.needsUpdate = true; if (corners) corners.needsUpdate = true; }
    }
    if (halo) { halo.mesh.count = halos; halo.mesh.visible = halos > 0; if (halos) halo.at.needsUpdate = halo.light.needsUpdate = true; }
  }
  /** The light smoke stands in: sky and sun as they are now. */
  function light(hemisphere, sun, sunTarget = null) {
    shared.uAmbient.value.copy(hemisphere.color).lerp(hemisphere.groundColor, .35).multiplyScalar(hemisphere.intensity * .34);
    shared.uSunLight.value.copy(sun.color).multiplyScalar(sun.intensity * .3);
    shared.uSunDir.value.copy(sun.position); if (sunTarget) shared.uSunDir.value.sub(sunTarget); shared.uSunDir.value.normalize();
    night = 1 - Math.min(1, sun.intensity / 1.4);
  }
  return {
    root, channel, commit, light, setLevels,
    /** Sets the clock (the cutscene plays its fire from the film's own time). */
    seek(t) { time = t; },
    /** Shows every kind for one shader-compile pass. */
    warm(on) { for (const s of Object.values(sets)) s.mesh.visible = on; if (halo) halo.mesh.visible = on; },
    state: () => ({ ready: flamesReady(), drawn, listed: channels.reduce((n, c) => n + c.count, 0) }),
    dispose() { root.removeFromParent(); for (const s of Object.values(sets)) { s.mesh.geometry.dispose(); s.mesh.material.dispose(); s.mesh.dispose(); } if (halo) { halo.mesh.geometry.dispose(); halo.mesh.material.dispose(); } },
  };
}

/** Stands in where there are no flames to draw (tests, tools). */
export const NO_FLAMES = { channel: () => ({ count: 0, begin() {}, put() {} }) };

/** A flame ramp in another element's colours (data/spells.js: five colours from the hottest to the coldest). */
export const elementLevels = ramp => FIRE_LEVELS.map(([from, , bright, solid], i) => [from, ramp[Math.min(i, ramp.length - 1)], i === 5 ? .5 : bright, solid]);

/** The kind and voxel size for a fire of a given width and height in metres: cubes of about a texel (1/16 m), never stretched. */
export function fitFlame(width, height) {
  const name = width < .34 ? 'wisp' : width < .85 ? 'blaze' : 'pyre', kind = FLAME_KINDS[name], tall = { wisp: 9, blaze: 14, pyre: 25 }[name];
  const byWidth = width * 1.15 / (kind.burner * 2 + 1), byHeight = height / tall;
  return { kind: name, voxel: Math.min(.14, Math.max(.014, Math.sqrt(byWidth * byHeight))) };
}
