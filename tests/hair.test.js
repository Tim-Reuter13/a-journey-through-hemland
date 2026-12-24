import test from 'node:test';
import assert from 'node:assert/strict';
import { APPEARANCE_OPTIONS } from '../src/characters/appearance.js';
import { BEARD_STYLES, HAIR_STYLES, hairModel, hasStrands } from '../src/characters/hair/styles.js';
import { createHairPhysics } from '../src/characters/hair/physics.js';

const at = (x = 0, y = 2, z = 0) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1], back = (x = 0, y = 2, z = 0) => at(-x, -y, -z);
const headBox = (x, y, z) => ({ m: at(x, y, z), inv: back(x, y, z), c: [0, .1875, 0], h: [.247, .231, .247] });

test('every hair style and beard of the editor has strands, except what is shorn', () => {
  for (const { id } of APPEARANCE_OPTIONS.hairStyles) { assert.ok(HAIR_STYLES.includes(id), id); assert.equal(hairModel(id, null).strands.length > 0, hasStrands(id, null), id); }
  for (const { id } of APPEARANCE_OPTIONS.beards) if (id) { assert.ok(BEARD_STYLES.includes(id), id); assert.equal(hairModel(null, id).strands.length > 0, hasStrands(null, id), id); }
});
test('strands are sound: finite, held at the root, few enough to draw', () => {
  for (const id of HAIR_STYLES) for (const beard of [null, ...BEARD_STYLES]) {
    const { strands } = hairModel(id, beard, { seed: 5 }); let links = 0;
    for (const s of strands) { assert.ok(s.p.every(Number.isFinite), id); assert.ok(s.p.length >= 6 && s.p.length % 3 === 0); assert.ok(s.pin >= 1); links += s.p.length / 3 - 1; }
    assert.ok(links < 600, `${id} ${beard} ${links}`);
  }
});
test('eyes and mouth stay free', () => {
  for (const id of HAIR_STYLES) for (const s of hairModel(id, null).strands) for (let i = 0; i < s.p.length; i += 3) if (s.p[i + 2] < -3.4 && Math.abs(s.p[i]) < 2.2) assert.ok(s.p[i + 1] > 4.2, `${id} hangs into the eyes`);
  for (const id of BEARD_STYLES) for (const s of hairModel(null, id).strands) for (let i = 0; i < s.p.length; i += 3) if (s.p[i + 2] < -3.4 && Math.abs(s.p[i]) < 1.3) assert.ok(s.p[i + 1] < .7 || s.p[i + 1] > 2.1, `${id} covers the mouth`);
});
test('a hat presses the crown down', () => {
  const top = flat => Math.max(...hairModel('tousled', null, { flat }).strands.flatMap(s => s.p.filter((_, i) => i % 3 === 1)));
  assert.ok(top(true) < 7.2); assert.ok(top(false) > 8);
});
test('hair hangs, keeps its length and stays out of the head', () => {
  const { strands } = hairModel('long', null), h = createHairPhysics(strands);
  for (let i = 0; i < 240; i++) h.update(1 / 60, at(Math.sin(i / 20) * .3, 2, 0), [headBox(Math.sin(i / 20) * .3, 2, 0)]);
  const x0 = Math.sin(239 / 20) * .3;
  strands.forEach((s, j) => { for (let i = 1; i < s.p.length / 3; i++) {
    const o = (h.first[j] + i) * 3, l = Math.hypot(h.pos[o] - h.pos[o - 3], h.pos[o + 1] - h.pos[o - 2], h.pos[o + 2] - h.pos[o - 1]), L = h.length[h.first[j] + i];
    if (h.pull[h.first[j] + i] < 1) { assert.ok(l < L * 1.02 + 1e-4, `stretched ${l} ${L}`); assert.ok(Math.abs(h.pos[o] - x0) > .2 || Math.abs(h.pos[o + 2]) > .2 || h.pos[o + 1] < 1.98 || h.pos[o + 1] > 2.38, 'inside the head'); }
  } });
});
test('long hair lags behind a turn and a jump of the body starts it anew', () => {
  const { strands } = hairModel('ponytail', null), h = createHairPhysics(strands), tip = (h.first[strands.findIndex(s => s.pin === 1)] + 5) * 3;
  h.update(1 / 60, at()); const x = h.pos[tip];
  for (let i = 1; i <= 8; i++) h.update(1 / 60, at(i * .06));
  assert.ok(h.pos[tip] - x < .4, 'the tail is left behind'); 
  h.update(1 / 60, at(50)); assert.ok(Math.abs(h.pos[tip] - 50 - x) < .3, 'it did not fly across the land');
});
