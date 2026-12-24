import test from 'node:test';
import assert from 'node:assert/strict';
import { FLAME_KINDS, atlasSize, bakeFlame, createFluid } from '../src/world/flame/fluid.js';
import { FIRE_LEVELS, elementLevels, fitFlame } from '../src/world/flame/volumes.js';

const at = (kind, data, f, x, y, z) => { const [AX, AY] = atlasSize(kind), [NX, NY] = kind.size; return data[((z * AY + Math.floor(f / kind.cols) * NY + y) * AX + f % kind.cols * NX + x) * 2]; };

test('the gas is nearly incompressible after a step', () => {
  const fluid = createFluid(FLAME_KINDS.blaze); let speed = 0;
  for (let i = 0; i < 30; i++) fluid.step(1 / 40);
  for (const v of fluid.rise) speed = Math.max(speed, v);
  assert.ok(speed > 5, 'hot gas rises');
  assert.ok(fluid.divergence() < speed * .15, `${fluid.divergence()} against ${speed}`);
});
test('a loop fills its atlas, burns in every frame and is the same every time', () => {
  const kind = FLAME_KINDS.wisp, data = bakeFlame(kind), [w, h, d] = atlasSize(kind);
  assert.equal(data.length, w * h * d * 2);
  assert.deepEqual(data, bakeFlame(kind));
  for (let f = 0; f < kind.frames; f++) { let hot = 0; for (let x = 0; x < 10; x++) for (let z = 0; z < 10; z++) hot = Math.max(hot, at(kind, data, f, x, 1, z)); assert.ok(hot > 100, `frame ${f}`); }
});
test('the sheet of burning ground has no seam: its sides go on in each other', () => {
  const kind = FLAME_KINDS.field, data = bakeFlame(kind), [NX, , NZ] = kind.size;
  let seam = 0, inside = 0, n = 0;
  for (let f = 0; f < kind.frames; f += 8) for (let y = 0; y < 10; y++) for (let z = 0; z < NZ; z++) { seam += Math.abs(at(kind, data, f, 0, y, z) - at(kind, data, f, NX - 1, y, z)); inside += Math.abs(at(kind, data, f, 20, y, z) - at(kind, data, f, 21, y, z)); n++; }
  assert.ok(seam / n < inside / n * 1.8 + 4, `${seam / n} against ${inside / n}`);
});
test('fire on a body stands where the body is', () => {
  const kind = FLAME_KINDS.man, data = bakeFlame(kind); let legs = 0, sky = 0;
  for (let f = 0; f < kind.frames; f += 4) for (let y = 2; y < 9; y++) { legs += at(kind, data, f, 7, y, 8) + at(kind, data, f, 12, y, 8); sky += at(kind, data, f, 0, y, 0) + at(kind, data, f, 19, y, 17); }
  assert.ok(legs > sky * 5 + 1000);
});
test('a flame is fitted by whole voxels and other elements keep the steps of the ramp', () => {
  assert.equal(fitFlame(.15, .3).kind, 'wisp'); assert.equal(fitFlame(.6, 1).kind, 'blaze'); assert.equal(fitFlame(1.6, 2).kind, 'pyre');
  assert.ok(fitFlame(9, 9).voxel <= .14);
  const levels = elementLevels([1, 2, 3, 4, 5]);
  assert.deepEqual(levels.map(l => l[0]), FIRE_LEVELS.map(l => l[0])); assert.equal(levels[5][1], 5);
});
