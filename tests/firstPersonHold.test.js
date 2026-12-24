import test from 'node:test';
import assert from 'node:assert/strict';
import { SWORD_GUARD, SWORD_REST, SWORD_SHOULDER } from '../src/characters/firstPerson.js';

// at: [x, y] on the screen (−1 … 1), then metres in front of the eye; blade: its direction in view space.
const tip = ({ at, blade }, length = .75) => { const half = Math.tan(60 * Math.PI / 360), z = at[2] - blade[2] * length; return [(at[0] * half * at[2] + blade[0] * length) / (half * z), (at[1] * half * at[2] + blade[1] * length) / (half * z)]; };

test('the sword is held like a sword: blade up and forward out of the fist, never down like a dagger', () => {
  for (const pose of [SWORD_REST, SWORD_GUARD]) { assert.ok(pose.blade[1] > .3); assert.ok(pose.blade[2] < 0); assert.ok(Math.abs(Math.hypot(...pose.blade) - 1) < .03); }
  assert.ok(SWORD_REST.blade[1] > .8);
});
test('the sword arm comes from the right shoulder, below and behind the hand', () => {
  assert.ok(SWORD_SHOULDER.x > .5); assert.ok(SWORD_SHOULDER.y < -.5); assert.ok(-SWORD_REST.at[2] < SWORD_SHOULDER.z);
});
test('neither pose covers the middle of the screen', () => {
  for (const pose of [SWORD_REST, SWORD_GUARD]) {
    const a = pose.at, b = tip(pose);
    for (let k = 0; k <= 1; k += .05) assert.ok(Math.hypot((a[0] + (b[0] - a[0]) * k) * 1.77, a[1] + (b[1] - a[1]) * k) > .2);
  }
});
