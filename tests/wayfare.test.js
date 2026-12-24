import test from 'node:test';
import assert from 'node:assert/strict';
import { createHeightfield } from '../src/world/heightfield.js';
import { SITES, WATER_LEVEL } from '../src/world/hemland.js';
import { BOARDS, WAY_KINDS, WAYPLACES, bounty, findsAt, noticesOn, packSet, unpackSet } from '../src/data/hemland/wayplaces.js';
import { ITEMS } from '../src/systems/items.js';
import { normalizeSave } from '../src/systems/saveState.js';
import { heading } from '../src/systems/wayfare.js';

test('the small places fill the land without standing in a site, a road or water', () => {
  const field = createHeightfield();
  assert.ok(WAYPLACES.length >= 120);
  for (const p of WAYPLACES) {
    assert.ok(WAY_KINDS[p.kind], p.kind);
    assert.ok(field.computeHeight(p.x, p.z) > WATER_LEVEL + 1, `${p.kind} ${p.index} in water`);
    assert.ok(field.roadClearance(p.x, p.z) > 2, `${p.kind} ${p.index} on the road`);
    for (const id of Object.keys(SITES)) assert.ok(field.siteDistance(id, p.x, p.z) > 15, `${p.index} in ${id}`);
  }
  for (const kind of Object.keys(WAY_KINDS)) assert.ok(WAYPLACES.some(p => p.kind === kind), `no ${kind}`);
});
test('every find is a real item and the same one each time', () => {
  for (const p of WAYPLACES) if (!p.bless) { const f = findsAt(p); assert.deepEqual(f, findsAt(p)); assert.ok(f.gold > 0); for (const id of Object.keys(f.items)) assert.ok(ITEMS[id], id); }
});
test('sets of places survive a save as short strings', () => {
  const set = new Set([0, 4, 5, 63, WAYPLACES.length - 1]), text = packSet(set);
  assert.deepEqual([...unpackSet(text)].sort((a, b) => a - b), [...set]); assert.equal(packSet(new Set()), '');
  const all = packSet(new Set(WAYPLACES.map(p => p.index))); assert.ok(all.length <= 60, 'fits a flag');
  const save = normalizeSave({ version: 7, position: [0, 0, 0], flags: { way_got: all, kg_0: '5012|inn|a' } });
  assert.equal(save.flags.way_got, all); assert.equal(save.flags.kg_0, '5012|inn|a');
});
test('three different notices hang on every board each day and lead to places that exist', () => {
  for (const board of Object.keys(BOARDS)) for (let day = 0; day < 40; day++) {
    const list = noticesOn(board, day, day % 5); assert.equal(list.length, 3);
    for (const b of list) {
      assert.deepEqual(b, bounty(b.seed, board)); assert.ok(b.reward > 20 && b.reward < 400, `${b.title} ${b.reward}`);
      if (b.kind === 'jagd') assert.ok(ITEMS[b.item]); else assert.ok(WAYPLACES[b.place] && !WAYPLACES[b.place].foes);
    }
    assert.equal(new Set(list.map(b => b.title)).size, 3);
  }
});
test('directions are told the way the map lies (north is −z)', () => {
  assert.equal(heading(0, -5), 'Norden'); assert.equal(heading(5, 0), 'Osten'); assert.equal(heading(0, 5), 'Süden'); assert.equal(heading(-5, -5), 'Nordwesten');
});
