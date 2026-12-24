import { block, blockOn, beam } from '../../art/blocks.js';
import * as THREE from 'three';
import { arch, curtain, flag, frame, hanging, palisade, pennon, rampart, spire, squareTower, standing } from '../bruchwachtArt.js';
import { makeLantern } from '../buildings.js';
import { propClone } from '../props.js';
import { ZOLL_POSTERN } from '../../data/hemland/zollkeller.js';
import * as F from '../furniture.js';

// BRUCHWACHT — the old customs fort on the Sackträgersteig, taken by Rauk's band and made to hold again. From the road: two
// square gate towers with the gatehouse between them, one roofed, one broken and closed with timber, red hangings, burning
// braziers and a cage on a gallows. Behind them the keep, the tallest thing in the autumn woods, a beacon on its head. The
// walls stand to the merlons with a timber walk behind them; where the south flank slumped, sharpened logs close the breach.
// Inside the ward lives: a long open hall under a patched roof against the south wall, the kitchen and the smith's corner
// under a lean-to at the north wall, tents round the fire, a trodden, half-paved yard, targets, washing, loot.
// A path leads past the hall to the old guardroom, a roofless ruin over the cellar stairs. Down the steps lies the Zollkeller
// (data/hemland/zollkeller.js, entered like the goblin caves). Its supply passage comes up behind a low door in the north
// curtain, barred from inside.
const PI = Math.PI;
const put = (root, name, x, y, z, ry = 0, scale = 1) => { const p = propClone(name, { solid: true }); if (!p) return null; p.position.set(x, y, z); p.rotation.y = ry; p.scale.setScalar(scale); root.add(p); return p; };

function gatehouse(ctx, y) {
  const { root } = ctx, X = -312;
  squareTower(root, X, 143.2, y, { w: 7, height: 12.6, top: 'spire', seed: 3 });
  squareTower(root, X, 156.8, y, { w: 7, height: 10.2, top: 'ragged', seed: 8 });
  // The passage: an arch to the road, one to the ward, a storey of timber over it.
  const g = frame(root, X, y, 150, PI / 2); // local x: along the wall (−z), local z: toward the road
  arch(root, X + 2.6, y, 150, PI / 2, 4.9, 3.1); arch(root, X - 2.6, y, 150, PI / 2, 4.9, 3.1);
  for (const z of [-2.6, 2.6]) blockOn(g, 6.6, 1.1, 1.05, 'ashlar', 0, 5.35, z); blockOn(g, 6.6, .4, 6.6, 'darkPlanks', 0, 6.35, 0);
  for (const m of [-1, 1]) blockOn(g, .4, 6.3, 5.4, 'fieldstone', m * 3.35, 0, 0, 0, standing);
  // The portcullis hangs half drawn, its teeth over whoever walks in; the leaves stand open against the walls.
  for (let i = 0; i < 9; i++) blockOn(g, .13, 2.1, .13, 'iron', (i - 4) * .52, 3.35, 2.05); for (const h of [3.9, 4.6, 5.2]) block(g, 4.7, .13, .1, 'iron', 0, h, 2.05);
  for (const m of [-1, 1]) { const leaf = frame(g, m * 2.62, 0, -1.2, m * -.05); blockOn(leaf, .2, 3.4, 2.3, 'planksVertical', 0, .05, 0); for (const h of [.6, 1.8, 3]) block(leaf, .26, .18, 2.32, 'iron', 0, h, 0); }
  blockOn(g, 6.6, 2.9, 6, 'planksWeathered', 0, 6.75, 0); for (const x of [-3.2, -1.1, 1.1, 3.2]) for (const z of [-3.02, 3.02]) blockOn(g, .26, 2.9, .2, 'timber', x, 6.75, z); for (const z of [-3.05, 3.05]) { block(g, 6.6, .24, .2, 'timber', 0, 6.85, z); block(g, 6.6, .24, .2, 'timber', 0, 9.6, z); }
  for (const z of [-3.04, 3.04]) for (const x of [-2.1, 2.1]) { block(g, 1.05, 1, .12, 'darkPlanks', x, 8.3, z); block(g, .78, .74, .14, 'windowWarm', x, 8.3, z); block(g, .08, .74, .18, 'darkPlanks', x, 8.3, z); }
  for (const m of [-1, 1]) { block(g, 7.4, .24, 4.1, m > 0 ? 'woodShingle' : 'slate', 0, 10.75, m * 1.72, m * .62); block(g, 7.6, .3, .2, 'darkPlanks', 0, 9.62, m * 3.36, m * .62); }
  blockOn(g, 7.6, .28, .4, 'darkPlanks', 0, 11.82, 0); block(g, 1.7, .1, 1.5, 'planksPainted', 1.6, 10.95, 1.75, .62);
  hanging(g, 0, 7.9, 3.1, 1.9, 2.4);
  hanging(root, X + 3.85, y + 9.6, 143.2, 2.3, 4.6, PI / 2); hanging(root, X + 3.85, y + 7.8, 156.8, 2.3, 3.6, PI / 2);
  flag(root, X, y + 21.6, 143.2, 3.2, .3); flag(root, X + 2.6, y + 10.6, 159.4, 4.2, .2);
  // A watch fire on the broken tower, a lean-to over the watchman.
  F.brazier(root, X - .6, y + 10.64, 156.2, 0, { light: false });
  for (const [dx, dz] of [[-2.9, -2.6], [-2.9, 0]]) blockOn(root, .18, 2.1, .18, 'timber', X + dx, y + 10.6, 156.8 + dz); block(root, 2.2, .12, 3.4, 'clothLinen', X - 2.2, y + 12.7, 155.4, 0, 0, .3);
  F.brazier(root, X + 5.2, y - .05, 146.3, 0, {}); F.brazier(root, X + 5.2, y - .05, 153.9, 0, { light: false });
}

function keep(ctx, y) {
  const { root } = ctx, x = -344.4, z = 132.4;
  const g = squareTower(root, x, z, y - .2, { w: 8.4, height: 18.5, top: 'ragged', seed: 21 });
  // Half of its roof still stands on the ward side; the beacon burns in the open half.
  const top = frame(g, 0, 18.85, 0);
  for (const [px, pz] of [[-3.4, -3.4], [3.4, -3.4], [-3.4, .2], [3.4, .2]]) blockOn(top, .34, pz < 0 ? 4.4 : 2.6, .34, 'timber', px, 0, pz);
  block(top, 8.8, .26, 4.7, 'slate', 0, 3.7, -1.6, .46); block(top, 3, .28, 1.6, 'woodShingle', -2, 3.5, -.9, .46); beam(top, [-3.4, 2.6, .2], [3.4, 2.6, .2], .28, 'timber'); beam(top, [3.4, 2.6, .2], [2.2, 1.2, 3.4], .24, 'timber'); beam(top, [-3.4, 4.4, -3.4], [3.4, 4.4, -3.4], .3, 'timber');
  const beacon = frame(top, .6, .1, 2.2, .3); blockOn(beacon, 2.2, .3, 2.2, 'iron', 0, .5, 0); for (const a of [-.8, .8]) for (const b of [-.8, .8]) blockOn(beacon, .16, .6, .16, 'iron', a, 0, b); for (let i = 0; i < 4; i++) block(beacon, 1.7, .26, .26, 'bark', 0, .92, 0, 0, i * .8, .12);
  const fire = new THREE.Object3D(); fire.name = 'coals'; fire.userData.fire = { width: 1.9, height: 3 }; fire.position.set(0, .95, 0); beacon.add(fire);
  // Its hangings to the ward and to the road; the raised door with its stair, a lean-to and firewood at its foot.
  hanging(root, x + 4.4, y + 15, z, 3, 7.4, PI / 2); hanging(root, x, y + 15, z + 4.4, 3, 7.4, 0);
  const door = frame(root, x - .6, y, z + 4.2); blockOn(door, 1.9, 2.7, .3, 'stoneLight', 0, 2.6, .1); blockOn(door, 1.3, 2.3, .3, 'planksVertical', 0, 2.65, .2); for (const h of [3.1, 4.2]) block(door, 1.34, .14, .34, 'iron', 0, h, .22);
  blockOn(door, 2.6, .24, 1.5, 'planksWeathered', 0, 2.4, 1.05); for (const m of [-1.15, 1.15]) blockOn(door, .22, 2.4, .22, 'timber', m, 0, 1.65, 0, standing);
  for (let i = 0; i < 8; i++) blockOn(door, .42, .16, 1.2, 'darkPlanks', 1.45 + i * .36, 2.2 - i * .28, 1.05); beam(door, [1.3, 2.35, 1.6], [4.3, .05, 1.6], .18, 'timber'); beam(door, [1.3, 3.4, 1.62], [4.3, 1.1, 1.62], .1, 'timber');
  F.wallTorch(root, x + 1.6, y + 2.6, z + 4.42, 0, {});
}

// A roof that leans on the wall and stands open to the yard. Local x along the wall, the wall at z 0, the yard at +z.
function leanTo(root, x, y, z, yaw, w, depth, high, low, bays, roofs) {
  const g = frame(root, x, y, z, yaw), pitch = Math.atan2(high - low, depth), run = Math.hypot(high - low, depth) + .9;
  for (let i = 0; i <= bays; i++) {
    const px = -w / 2 + .2 + (w - .4) * i / bays; blockOn(g, .32, low, .32, 'timber', px, 0, depth, 0, standing); blockOn(g, .5, .22, .5, 'stoneLight', px, 0, depth);
    beam(g, [px, high, .2], [px, low, depth], .24, 'timber'); if (i < bays) { const nx = px + (w - .4) / bays; beam(g, [px, low - 1, depth], [px + .9, low - .1, depth], .16, 'timber'); beam(g, [nx, low - 1, depth], [nx - .9, low - .1, depth], .16, 'timber'); }
  }
  beam(g, [-w / 2, low, depth], [w / 2, low, depth], .3, 'timber');
  const strip = (w + .8) / roofs.length;
  roofs.forEach((mat, i) => { if (!mat) return; block(g, strip + .06, .16 + (i % 2) * .06, run, mat, -w / 2 - .4 + (i + .5) * strip, (high + low) / 2 + .2, depth / 2 + .2, pitch); });
  block(g, w + .9, .22, .16, 'darkPlanks', 0, low - .12, depth + .72);
  return g;
}

function court(ctx) {
  const { root, heightAt } = ctx, y = heightAt(-330, 150);
  gatehouse(ctx, y); keep(ctx, y);
  // The walls. East in two short runs beside the gate, north to the keep (its postern stays free), west broken for the guardroom's door.
  rampart(root, -312, 131, -312, 139.6, y, { seed: 2, ends: [2.2, .2] }); rampart(root, -312, 160.4, -312, 169, y, { seed: 4, ends: [.2, 2.4] });
  rampart(root, -340, 130.6, -311, 130.6, y, { seed: 6, ends: [7.6, 2.4] });
  rampart(root, -349, 137.2, -349, 146.2, y, { seed: 9, inner: 1, walk: false, height: 5 }); rampart(root, -349, 153.8, -349, 170, y, { seed: 12, inner: 1, walk: false, height: 5.6 });
  rampart(root, -330.5, 170, -350, 170, y, { seed: 15, inner: 1, walk: false });
  rampart(root, -311, 170, -319.5, 170, y, { seed: 17, inner: 1, ends: [2.4, .3], height: 5.4 });
  // The south flank slumped: its stones lie down the slope, sharpened logs close the gap but for one low place.
  palisade(root, -319.6, 170, -324.4, 170.3, 4, heightAt, 3); palisade(root, -326.9, 170.4, -330.4, 170, 4.2, heightAt, 9);
  for (const [x, z, s] of [[-325.6, 173.2, 1.1], [-329, 173.4, .8], [-322.5, 173.6, .7]]) put(root, 'rubble_pile', x, heightAt(x, z) - .05, z, x * .7, s);
  for (const [x, z, w] of [[-324.4, 172.2, 1.2], [-328, 172.6, 1.5], [-321, 172.3, .9]]) block(root, w, w * .7, w * .9, 'ashlar', x, heightAt(x, z) + w * .2, z, .3, x, .2, standing);
  for (const [x, z, s, r] of [[-350, 127.4, 1.25, .4], [-343.2, 126.6, 1, 1.9], [-339.6, 128.2, .8, 2.4]]) put(root, 'rubble_pile', x, heightAt(x, z) - .1, z, r, s);

  // The long hall: open to the yard, a roof of whatever they had. Tables, benches, kegs, bunks at the back.
  const hall = leanTo(root, -339.3, y, 169, PI, 17, 6.4, 5.4, 3.5, 5, ['woodShingle', 'woodShingle', 'planksWeathered', 'thatch', 'clothLinen', 'woodShingle', 'thatch', 'planksWeathered']);
  blockOn(hall, 16.6, .1, 5.9, 'planksWeathered', 0, .02, 3.1).userData.noCollide = true;
  for (const x of [-4.4, .2]) { F.table(hall, x, .1, 3.7, 0); F.table(hall, x + 1.9, .1, 3.7, 0); F.bench(hall, x, .1, 2.5); F.bench(hall, x + 1.9, .1, 2.5); F.bread(hall, x - .3, 1.2, 3.7); F.bowl(hall, x + .4, 1.2, 3.6); F.cup(hall, x + 1.6, 1.2, 3.8); F.bottle(hall, x + 2.3, 1.2, 3.6); }
  F.kegRack(hall, 6.4, .1, 1.4); F.bunk(hall, -7.2, .1, 1.7); F.bunk(hall, -5.2, .1, 1.7); F.chest(hall, -3.4, .1, 1.1); F.shelf(hall, 3.4, .1, .9); F.weaponRack(hall, .4, .1, .9);
  hanging(hall, -1.4, 4.4, .55, 1.6, 2.2); hanging(hall, 4.8, 4.4, .55, 1.4, 2); put(root, 'banner_band', -333.2, y + .1, 168, PI);
  for (const x of [-6, 0, 5.8]) { blockOn(hall, .05, .7, .05, 'iron', x, 3.05, 4.6); blockOn(hall, .34, .4, .34, 'windowWarm', x, 2.65, 4.6); blockOn(hall, .42, .08, .42, 'iron', x, 3.05, 4.6); blockOn(hall, .42, .08, .42, 'iron', x, 2.58, 4.6); }
  const lamp = new THREE.PointLight(0xffa853, 7, 13, 2); lamp.position.set(0, 2.9, 4.6); hall.add(lamp);
  put(root, 'tarp_stores', -346, y, 156.4, -PI / 2); put(root, 'crate_stack', -331.9, y, 160.4, .5); put(root, 'barrel_group', -346.6, y, 161, 1.2); put(root, 'loot_pile', -346, y + .1, 166.4, .4);

  // Kitchen and smith at the north wall.
  const shed = leanTo(root, -322.4, y, 132, 0, 13, 4.3, 4.6, 3.1, 3, ['thatch', 'thatch', 'woodShingle', 'clothLinen', 'woodShingle']);
  F.cauldron(shed, -4.2, 0, 2.2, .14); F.table(shed, -2, 0, 1.6); F.bread(shed, -2.3, 1.1, 1.6); F.bowl(shed, -1.6, 1.1, 1.7); F.grainSack(shed, -5.7, 0, 1.1); F.grainSack(shed, -5.6, 0, 1.9); F.hangingHerbs(shed, -3, 2.9, 1);
  F.workbench(shed, 2.6, 0, 1.2); F.anvil(shed, 3.2, 0, 3); F.armourStand(shed, 5.6, 0, 1.2); F.weaponRack(shed, .7, 0, .9); F.bucket(shed, 4.6, 0, 3.2); F.firewoodStack(shed, -.2, 0, 1.2);
  put(root, 'meat_rack', -331.4, y, 137.6, .3);

  // The yard: washing between the hall and the breach, targets, a cart of loot, trophies.
  const yard = frame(root, -324.5, y, 164.6, .1);
  for (const x of [-3.4, 3.4]) blockOn(yard, .2, 3, .2, 'timber', x, 0, 0, 0, standing); beam(yard, [-3.4, 2.85, 0], [3.4, 2.85, 0], .055, 'bark');
  for (let i = 0; i < 5; i++) { const x = -2.6 + i * 1.28, h = [.95, 1.25, .8, 1.1, .85][i]; block(yard, .8 + (i % 2) * .2, h, .06, ['clothLinen', 'clothRed', 'clothBlue'][i % 3], x, 2.8 - h * .5, 0, .05, i * .08 - .15); }
  F.loom(yard, -2.6, 0, 2.6);
  for (const [tx, tz, r] of [[-343.6, 151.6 + 4.2, PI / 2], [-318.2, 162.8, -PI / 4]]) { const t = frame(root, tx, y, tz, r); for (const m of [-.45, .45]) beam(t, [m, 0, .5], [m * .5, 2, 0], .14, 'timber'); block(t, 1.4, 1.4, .3, 'hay', 0, 1.25, .1, -.12, 0, .1); block(t, .8, .8, .32, 'clothRed', 0, 1.25, .12, -.12, 0, .1); block(t, .3, .3, .34, 'clothLinen', 0, 1.25, .14, -.12, 0, .1); }
  put(root, 'handcart', -316.6, y, 137.8, 2.2); put(root, 'bone_pile', -318.6, y, 166.6, .6); F.armourStand(root, -318, y, 158.9, -.6);
  pennon(root, -318.4, y, 146.9, PI / 2, 1.1); pennon(root, -318.4, y, 153.1, PI / 2, 1.1);

  // A ring of ropes where they settle things among themselves, a chopping block, straw for the horses, a third tent.
  { const g = frame(root, -340.4, y, 144.6, .2); for (let i = 0; i < 8; i++) { const a = i * PI / 4, b = a + PI / 4, r = 2.5; blockOn(g, .18, 1.15, .18, 'timber', Math.cos(a) * r, 0, Math.sin(a) * r); if (i !== 1) for (const h of [.55, .95]) beam(g, [Math.cos(a) * r, h, Math.sin(a) * r], [Math.cos(b) * r, h, Math.sin(b) * r], .06, 'hay'); } blockOn(g, 4.2, .05, 4.2, 'sand', 0, .01, 0); blockOn(g, .9, .02, .6, 'clothRed', .5, .05, -.4); }
  put(root, 'hay', -318.2, y, 141.2, .4); put(root, 'sacks', -320.4, y, 137.2, 1.1); put(root, 'crates', -327.4, y, 158.4, .7); put(root, 'barrels', -334.6, y, 160.6, .2); put(root, 'crates', -315.4, y, 160, 2); put(root, 'woodpile', -322.4, y, 155.8, .3); put(root, 'cart', -345.4, y, 141.2, 1.9);
  { const g = frame(root, -323.8, y, 153.4, .2); blockOn(g, .7, .6, .7, 'logTop', 0, 0, 1.6); }

  // Before the gate: stakes in two rows, skulls, and the cage over the road.
  const free = (x, z) => ctx.roadAt?.(x, z)?.distance > 3.2;
  for (let i = 0; i < 9; i++) for (const m of [-1, 1]) { const x = -304.2 - (i % 2) * .8, z = 150 + m * (5.2 + i * 1.05); if (!free(x, z)) continue; const g = heightAt(x, z); beam(root, [x, g - .3, z], [x + 1.5, g + 1.7, z + m * .15], .24, 'bark'); beam(root, [x + 1.5, g + 1.7, z + m * .15], [x + 1.74, g + 2.02, z + m * .18], .13, 'logTop'); }
  for (const [x, z] of [[-303.4, 145.6], [-303, 154.6]]) if (free(x, z)) put(root, 'skull_stake', x, heightAt(x, z), z, PI / 2);
  { const x = -301.6, z = 157.4, g = frame(root, x, heightAt(x, z), z, PI / 2 + .25); blockOn(g, .36, 6.2, .36, 'timber', 0, -.4, 0, 0, standing); blockOn(g, 3.2, .3, .3, 'timber', 1.3, 5.4, 0); beam(g, [0, 4.2, 0], [1.3, 5.4, 0], .2, 'timber'); blockOn(g, .06, 1, .06, 'iron', 2.5, 4.45, 0);
    for (let i = 0; i < 8; i++) { const a = i * PI / 4; blockOn(g, .07, 1.8, .07, 'iron', 2.5 + Math.cos(a) * .42, 2.65, Math.sin(a) * .42); } for (const h of [2.6, 3.5, 4.4]) blockOn(g, 1, .09, 1, 'iron', 2.5, h, 0); blockOn(g, .3, .9, .24, 'clothLinen', 2.5, 2.75, 0, .4); blockOn(g, .28, .28, .28, 'stoneLight', 2.55, 3.66, 0, .5); }
  makeLantern(root, heightAt, -319.6, 147.9);
  ctx.marker({ id: 'bruchwacht', kind: 'tower', label: 'Bruchwacht · Westlager', x: -320, z: 150, discover: true, radius: 23, xp: 25 });
}

// The old guardroom: four ruined walls round the cellar stairs, no roof, the door toward the ward.
function guardroom(ctx) {
  const { root, heightAt } = ctx, y = 19;
  const wall = (ax, az, bx, bz, heights) => curtain(root, ax, az, bx, bz, heights, y);
  wall(-350, 143, -366, 143, [3.2, 2.6, 1.4, .6, .9, 2.2, 3.4, 3.8]);
  wall(-366, 157, -350, 157, [3.6, 3.1, 2.4, 1.1, .5, 1.3, 2.8, 3]);
  wall(-366, 143, -366, 157, [3.8, 4.2, 4.4, 4.6, 4.4, 4]);
  wall(-350, 143, -350, 146.4, [2.2, 1.4]);
  wall(-350, 153.6, -350, 157, [1.2, 2.6]);
  // A rafter end still in its socket, the rest fallen in a corner.
  beam(root, [-364.8, y + 3.6, 143.6], [-360.2, y + .3, 146.2], .3, 'timber');
  beam(root, [-351.2, y + 2.4, 156.4], [-354.6, y + .2, 155.1], .26, 'timber');
  put(root, 'rubble_pile', -363.8, y, 155.2, .8); put(root, 'rubble_pile', -352.3, y, 144.4, 2.1, .8);
  // The stairs (the terrain is cut for them, heightfield.js burrows › stairs): retaining walls of ashlar each side, a step of cut
  // stone over every tread, a vault over the landing at the foot and the cellar door under it.
  const x0 = -363.5, len = 10, foot = 14, steps = 14, tread = (len - 1.4) / steps;
  for (const side of [-1, 1]) {
    const z = 150 + side * 1.78;
    for (let k = 0; k < 4; k++) blockOn(root, 3.05, 5.6, .5, k % 2 ? 'ashlarMossy' : 'ashlar', x0 - .9 + 1.55 + k * 3, foot - .3, z, 0, standing);
    blockOn(root, 11.9, .3, .72, 'ashlarMossy', x0 + 4.95, y - .02, z);
  }
  for (let s = 1; s <= steps; s++) {
    const top = foot + 5 * s / steps, cx = x0 + 1.4 + (s - .5) * tread;
    const step = blockOn(root, tread + .02, top - foot + .2, 3.05, s % 3 ? 'ashlar' : 'flagstone', cx, foot - .2, 150);
    step.userData.noCollide = true;
  }
  blockOn(root, 2.4, .2, 3.05, 'flagstone', x0 + .25, foot - .2, 150).userData.noCollide = true;
  // The vault over the foot: the stairs run under the guardroom floor into the dark.
  blockOn(root, 3.2, 1.4, 4.6, 'ashlar', x0 - .3, foot + 3.6, 150, 0, standing);
  arch(root, x0 + 1.3, foot, 150, PI / 2, 3, 2.4);
  blockOn(root, .8, 5.6, 4.4, 'ashlarMossy', x0 - 1.4, foot - .2, 150, 0, standing);
  put(root, 'door_cellar', x0 - .92, foot, 150, -PI / 2);   // models face -Z: turned to face up the stairs
  // Old barricade pulled aside, new boards nailed over the gap in the north wall, the lantern at the top of the steps.
  put(root, 'barricade', -352.2, y, 147.2, .3); put(root, 'plank_patch', -357.5, y, 143.85, 0);
  put(root, 'stair_lantern', -352.8, y, 152.4, -PI / 2);
  const glow = new THREE.PointLight(0xffb066, 6, 9, 2); glow.position.set(-352.8, y + 2.2, 152.4); root.add(glow);
  ctx.marker({ id: 'zollkeller_treppe', kind: 'tower', label: 'Die alte Wachstube', x: -357, z: 150, discover: true, radius: 9, xp: 10 });
}

// The supply passage's postern in the north curtain: a low, iron-bound door, barred from inside (main.js knows how it opens).
function postern(ctx) {
  const { root } = ctx, y = 19, P = ZOLL_POSTERN;
  put(root, 'door_postern', P.doorX, y, P.doorZ, PI);
  blockOn(root, 2.4, .5, 1.7, 'ashlar', P.doorX, y + 2.55, P.doorZ - .45, 0, standing);
}

export function buildBruchwacht(ctx) {
  court(ctx); guardroom(ctx); postern(ctx);
  return { sync() {}, update() {} };
}
