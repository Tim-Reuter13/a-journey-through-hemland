import * as THREE from 'three';
import { block, blockOn, beam } from '../../art/blocks.js';
import { pixelMaterial } from '../../art/pixelTextures.js';
import { propClone } from '../props.js';
import { frame, flag, palisade, ruinTower, standing } from '../bruchwachtArt.js';
import { makeCamp } from '../buildings.js';
import * as F from '../furniture.js';
import { rockModule } from '../rocks.js';
import { BOARDS, WAYPLACES, seeded } from '../../data/hemland/wayplaces.js';

// The small places of data/hemland/wayplaces.js, built of blocks, each in its own group so it is drawn only when near.
// Everything stands on the ground beneath it: at(lx, lz) gives a frame in the place's own axes, +z toward the road.
const PI = Math.PI, tinted = (name, tint) => pixelMaterial(name, { tint });
const PALE = tinted('clothLinen', 0xb9ae98), SKIN = tinted('clothLinen', 0x9a8a72), CHAR = tinted('darkPlanks', 0x4a4541), CANVAS = tinted('clothLinen', 0xbfae8c);

function setting(ctx, root, place) {
  const c = Math.cos(place.yaw), s = Math.sin(place.yaw), r = seeded(place.index + 5);
  const world = (x, z) => [place.x + x * c + z * s, place.z - x * s + z * c];
  const ground = (x, z) => ctx.heightAt(...world(x, z));
  return { root, r, world, ground,
    at: (x, z, yaw = 0, sink = 0) => { const [wx, wz] = world(x, z); return frame(root, wx, ctx.heightAt(wx, wz) - sink, wz, place.yaw + yaw); },
    prop: (name, x, z, yaw = 0, scale = 1) => { const p = propClone(name); if (!p) return null; const [wx, wz] = world(x, z); p.position.set(wx, ctx.heightAt(wx, wz) - .04, wz); p.rotation.y = place.yaw + yaw; p.scale.setScalar(scale); root.add(p); return p; } };
}
// ── Pieces that several places share.
function chest(g, open = .0) {
  blockOn(g, 1.15, .55, .7, 'planks', 0, 0, 0, 0, { solid: true }); for (const x of [-.45, .45]) blockOn(g, .12, .58, .74, 'iron', x, 0, 0);
  const lid = new THREE.Group(); lid.position.set(0, .55, -.35); lid.rotation.x = -open; g.add(lid); block(lid, 1.17, .22, .72, 'darkPlanks', 0, .11, .36); block(lid, .18, .24, .1, 'brass', 0, .04, .73);
}
/** Someone who will not get up again: cloth and pale skin, face down in the dirt. */
function fallen(g, cloth = 'clothBlue', helm = false) {
  block(g, .55, .26, .8, cloth, 0, .14, 0, 0, 0, .05); block(g, .34, .3, .34, helm ? 'iron' : SKIN, .02, .16, -.6, 0, .4, 0);
  block(g, .2, .2, .78, 'timber', -.16, .11, .76, 0, .08, 0); block(g, .2, .2, .74, 'timber', .2, .11, .72, 0, -.22, 0); block(g, .17, .17, .7, cloth, -.45, .1, -.22, 0, .7, 0); block(g, .17, .17, .7, cloth, .46, .1, -.36, 0, -.35, 0);
}
function arrows(g, n, r) { for (let i = 0; i < n; i++) { const a = frame(g, (r() - .5) * 1.2, .2, (r() - .5) * 1.4, r() * 6); a.rotation.x = .3 + r() * .5; blockOn(a, .04, .75, .04, 'timber', 0, 0, 0); blockOn(a, .12, .16, .02, 'clothLinen', 0, .62, 0); blockOn(a, .02, .16, .12, 'clothLinen', 0, .62, 0); } }
function sword(g, tilt = 0) { const s = frame(g, 0, 0, 0); s.rotation.z = tilt; blockOn(s, .1, .95, .04, 'iron', 0, -.15, 0); blockOn(s, .42, .08, .08, 'brass', 0, .8, 0); blockOn(s, .08, .28, .08, 'darkPlanks', 0, .88, 0); }
function coldFire(g) { for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2; block(g, .4, .28, .4, 'stone', Math.cos(a) * .8, .1, Math.sin(a) * .8, 0, a, 0); } blockOn(g, 1.1, .08, 1.1, CHAR, 0, .02, 0, .4); for (const a of [.3, 1.6, 2.6]) block(g, 1, .2, .2, CHAR, 0, .2, 0, 0, a, .12); }
function tent(g, torn = false) {
  for (const side of [-1, 1]) { if (torn && side > 0) { block(g, 1.5, .08, 3, CANVAS, .75, .1, .1, 0, .2, 0); continue; } block(g, 2.5, .1, 3, CANVAS, side * .78, 1.02, 0, 0, 0, side * -.92); block(g, .8, .06, .9, side < 0 ? 'clothRed' : 'hay', side * .8, 1.04, .5, 0, 0, side * -.92); }
  for (const z of [-1.5, 1.5]) blockOn(g, .14, 2.15, .14, 'timber', 0, 0, z); beam(g, [0, 2, -1.7], [0, torn ? 1.5 : 2, 1.7], .13, 'timber'); blockOn(g, 1, .16, 1.9, 'hay', -.35, 0, -.2); blockOn(g, .95, .1, 1.3, 'clothBlue', -.35, .16, .1);
}
function helmet(g, y) { blockOn(g, .34, .24, .34, 'iron', 0, y, 0, .3); blockOn(g, .44, .07, .44, 'iron', 0, y, 0, .3); }
function stoneWall(g, w, heights, r) { const step = w / heights.length; heights.forEach((h, i) => { if (h > 0) { const x = -w / 2 + (i + .5) * step; blockOn(g, step + .02, h + .5, .55, r() > .6 ? 'cobbleMossy' : 'fieldstone', x, -.5, 0, 0, standing); if (r() > .5) blockOn(g, step * .7, .2, .6, 'stoneLight', x, h, 0); } }); }

const BUILD = {
  galgen(p) {
    const g = p.at(0, 0); blockOn(g, .4, 5.6, .4, 'timber', 0, -.5, 0, 0, standing); blockOn(g, 3.1, .32, .32, 'timber', 1.2, 4.8, 0); beam(g, [0, 3.6, 0], [1.2, 4.8, 0], .22, 'timber');
    blockOn(g, 1.7, .35, 1.7, 'fieldstone', 0, -.15, 0); block(g, 1, .55, .08, 'planks', 0, 1.9, .24, 0, 0, .06); block(g, .7, .07, .1, CHAR, 0, 2, .26, 0, 0, .06); block(g, .5, .07, .1, CHAR, -.05, 1.83, .26, 0, 0, .06);
    const h = frame(g, 2.1, 0, 0, .5); blockOn(h, .05, 1.3, .05, 'bark', 0, 3.5, 0); block(h, .32, .34, .32, SKIN, .04, 3.4, 0, .35, 0, .3); block(h, .58, .85, .34, 'clothBlue', 0, 2.75, 0); for (const m of [-1, 1]) { block(h, .17, .8, .17, 'clothBlue', m * .37, 2.68, 0, 0, 0, m * .06); block(h, .2, .85, .2, 'timber', m * .15, 1.95, 0); block(h, .18, .16, .3, 'darkPlanks', m * .15, 1.47, .06, .3); }
    for (const [x, y] of [[-.05, 5.12], [1.5, 5.12]]) { const b = frame(g, x, y, 0, x); blockOn(b, .16, .2, .34, CHAR, 0, 0, 0); blockOn(b, .14, .14, .16, CHAR, 0, .16, .18); blockOn(b, .05, .05, .12, 'iron', 0, .2, .3); }
    p.prop('skull_stake', -2.6, 1.4, .3); block(p.at(2.2, .9), .5, .5, .5, 'bark', 0, .2, 0, .4, .3, 1.1);
  },
  lager(p) {
    coldFire(p.at(0, 0)); tent(p.at(-2.9, -1.4, .7)); if (p.r() > .4) tent(p.at(2.9, -1.9, -.7), true);
    for (const [x, z, a] of [[1.9, .8, 1.1], [-1.2, 2.1, .2]]) { const g = p.at(x, z, a); blockOn(g, 1.7, .42, .42, 'bark', 0, 0, 0); for (const m of [-.86, .86]) blockOn(g, .06, .4, .4, 'logTop', m, .01, 0); }
    p.prop('bedroll_band', .8, 2.6, .8); F.bucket(p.at(-1.6, -.1), 0, 0, 0); F.bowl(p.at(.9, .9), 0, 0, 0); chest(p.at(.4, -3, .3)); p.prop('woodpile', 3.7, 1.6, 1.2);
  },
  wagen(p) {
    const g = p.at(0, 0, .5); g.rotation.z = .16; blockOn(g, 3.6, .2, 1.8, 'planks', 0, .62, 0, 0, standing); for (const m of [-1, 1]) { blockOn(g, 3.6, .55, .12, 'planksWeathered', 0, .8, m * .86); blockOn(g, .16, .9, .16, 'timber', 1.6, .7, m * .86); blockOn(g, .16, .9, .16, 'timber', -1.6, .7, m * .86); }
    for (let i = 0; i < 4; i++) { const a = [-1.2, -.2, .7][i % 3]; if (i < 3) beam(g, [a, 1.4, -.8], [a, 2.2, 0], .08, 'timber'); } block(g, 2.2, .06, 1.6, CANVAS, -.5, 1.75, -.5, .75, 0, .08); beam(g, [1.8, .6, .4], [4, .1, .7], .14, 'timber'); beam(g, [1.8, .6, -.4], [4, -.1, -.1], .14, 'timber');
    const wheel = (w, r = .75) => { for (let i = 0; i < 8; i++) { const a = i * PI / 4; block(w, .62, .14, .14, 'timber', Math.cos(a) * r, Math.sin(a) * r, 0, 0, 0, a + PI / 2); if (i < 4) block(w, r * 2, .08, .08, 'darkPlanks', 0, 0, 0, 0, 0, a); } block(w, .28, .28, .24, 'iron', 0, 0, 0); };
    const near = p.at(1.4, 1.5, .5); near.position.y += .75; wheel(near); const lost = p.at(-2.9, 2.2, 1); lost.position.y += .14; lost.rotation.x = PI / 2; wheel(lost);
    p.prop('crates', -2.6, -.8, .4); p.prop('sacks', 2.8, 2.1, 1); const barrel = p.at(3.2, -.6, .6); block(barrel, .7, .95, .7, 'planks', 0, .35, 0, PI / 2, 0, .3);
    const a = p.at(-.6, 2.8, 1.2); fallen(a, 'clothBlue'); arrows(a, 3, p.r); fallen(p.at(2.2, 3.6, -.7), 'clothRed'); arrows(g, 4, p.r);
  },
  graeber(p) {
    for (let i = 0; i < 5; i++) { const g = p.at((i - 2) * 1.75, (i % 2) * .7 - 1, (p.r() - .5) * .25); blockOn(g, 1.15, .32, 2.2, 'dirt', 0, -.06, 0); blockOn(g, .85, .22, 1.8, 'dirt', 0, .22, 0); for (let k = 0; k < 5; k++) blockOn(g, .28, .2, .28, 'stone', k % 2 ? .55 : -.55, 0, -1 + k * .48, k); const s = frame(g, 0, .3, -1.05); if (i === 2) { blockOn(s, .16, 1.35, .16, 'timber', 0, 0, 0); blockOn(s, .8, .15, .15, 'timber', 0, .9, 0); } else sword(s, (p.r() - .5) * .3); if (i % 2 === 0) helmet(s, i === 2 ? 1.35 : 1.12); }
    flag(p.at(4.9, -1.6), 0, 0, 0, 3.4, .4, 'clothBlue'); p.prop('wheelbarrow', -4.6, 1.8, .7); block(p.at(-3.6, 2.4), .1, 1.5, .1, 'timber', 0, .7, 0, .3, 0, .2);
  },
  huette(p) {
    const y = p.at(0, 0); blockOn(y, 7, .3, 5.6, 'dirt', 0, -.22, 0);
    stoneWall(p.at(0, -2.6), 6.8, [2.6, 2.7, 2.4, 1.7, 1.2, .6], p.r); stoneWall(p.at(-3.2, 0, PI / 2), 5, [1.9, 2.5, 2.6, 2.7], p.r); stoneWall(p.at(3.2, 0, PI / 2), 5, [1.3, .8, 0, .5], p.r); stoneWall(p.at(-2.1, 2.6), 2.4, [2.3, 1.9], p.r); stoneWall(p.at(2.3, 2.6), 2, [.5, .9], p.r);
    for (const z of [-2.3, 0, 2.3]) { beam(y, [-3.2, 2.6, z], [-.9 + z * .1, 4.1, z], .22, CHAR); if (z < 1) beam(y, [-.9, 4.1, z], [2.8, 1.1 + z * .1, z + .3], .2, CHAR); } beam(y, [-.9, 4.1, -2.7], [-.9, 3.9, 2.5], .24, CHAR); block(y, 2.9, .2, 3.1, 'thatch', -2, 3.55, -.9, 0, 0, .58); block(y, 1.2, .2, 1.3, 'thatch', -2.3, 3.35, 1.5, 0, 0, .58); block(y, 2.2, .18, 1.7, 'thatch', 1.7, .35, .9, .1, .4, .2);
    for (const m of [-.65, .65]) blockOn(y, .2, 2.4, .24, 'timber', .55 + m, 0, 2.6); blockOn(y, 1.7, .2, .28, 'timber', .55, 2.35, 2.6); block(y, .95, 2.05, .1, 'planksVertical', 1.35, .1, 3.5, -1.5, .3, 0);
    const hearth = frame(y, -2.6, 0, -1.6, .4); blockOn(hearth, 1.1, 3.4, .9, 'fieldstone', 0, 0, -.4, 0, standing); block(hearth, .6, .6, .1, 'windowDark', 0, .55, .08); F.stool(y, -1, .05, .6, .7); F.table(y, -1.2, .05, -.4, .3); F.jar(y, -1.4, 1.1, -.4, 0); chest(frame(y, 1.6, .06, -1.7, -.4)); p.prop('rubble_pile', 3.6, -2.2, .8, .6);
  },
  kreuz(p) {
    const g = p.at(0, 0); blockOn(g, 2.6, .3, 2.6, 'cobbleMossy', 0, -.12, 0, .1); blockOn(g, 1.7, .3, 1.7, 'stoneLight', 0, .16, 0); blockOn(g, .8, 2.3, .6, 'ashlar', 0, .4, 0, 0, standing); blockOn(g, 1.1, .25, .9, 'stoneLight', 0, 2.7, 0); blockOn(g, .75, .9, .6, 'ashlarMossy', 0, 2.95, 0); block(g, .5, .6, .1, 'windowDark', 0, 3.35, .28); block(g, .26, .34, .1, pixelMaterial('ember', { emissive: 1.5 }), 0, 3.3, .32); for (let i = 0; i < 3; i++) blockOn(g, 1.3 - i * .4, .18, 1 - i * .3, 'slate', 0, 3.85 + i * .18, 0);
    block(g, .3, .62, .06, 'brass', 0, 1.7, .32); block(g, .62, .14, .06, 'brass', 0, 1.8, .32); [[-.6, .5], [.55, .62], [.2, .74], [-.25, .7]].forEach(([x, z], i) => F.candle(g, x, .46, z, 0, { light: i === 0 }));
    for (let i = 0; i < 5; i++) blockOn(g, .22, .1, .22, ['clothRed', 'clothBlue', 'hay'][i % 3], -.8 + i * .4, .3, 1.05); F.bench(p.at(-2.4, .8, .6), 0, 0, 0);
  },
  hochsitz(p) {
    const g = p.at(0, 0); for (const x of [-1.2, 1.2]) for (const z of [-1.1, 1.1]) beam(g, [x * 1.35, -.4, z * 1.35], [x, 4.2, z], .22, 'bark'); for (const s of [-1, 1]) { beam(g, [-1.5, .8, s * 1.42], [1.2, 3.4, s * 1.16], .12, 'bark'); beam(g, [s * 1.5, .8, -1.4], [s * 1.2, 3.4, 1.16], .12, 'bark'); }
    blockOn(g, 3, .16, 2.8, 'planksWeathered', 0, 4.15, 0); for (const [x, z, w, d] of [[0, -1.35, 3, .1], [-1.45, 0, .1, 2.7], [1.45, 0, .1, 2.7]]) { blockOn(g, w, .95, d, 'planksVertical', x, 4.3, z); } for (const x of [-1.35, 1.35]) for (const z of [-1.25, 1.25]) blockOn(g, .14, 2.1, .14, 'bark', x, 4.3, z); block(g, 3.6, .16, 3.4, 'spruceLeaves', 0, 6.5, 0, .12); block(g, 3.3, .1, 3.1, 'thatch', 0, 6.62, 0, .12);
    for (let i = 0; i < 9; i++) blockOn(g, .8, .08, .1, 'timber', 0, .3 + i * .45, 1.95 - i * .06); for (const x of [-.42, .42]) beam(g, [x, 0, 2.05], [x, 4.6, 1.45], .1, 'timber');
    const rack = p.at(3.4, .6, .5); for (const x of [-.9, .9]) blockOn(rack, .14, 1.9, .14, 'timber', x, 0, 0); blockOn(rack, 2.1, .12, .12, 'timber', 0, 1.8, 0); block(rack, 1.2, 1.3, .06, tinted('hay', 0x9a6a44), 0, 1.15, 0, .06); p.prop('woodpile', -3.2, .8, .4); coldFire(p.at(-1.8, 3.2)); chest(p.at(2, -2.2, .4));
  },
  versteck(p, ctx, place) {
    // The band's own ground: fire, tents and seats lie as in every camp (buildings.js makeCamp), so they live by the same day.
    makeCamp(p.root, ctx.heightAt, place.x, place.z); const at = (x, z) => ctx.heightAt(place.x + x, place.z + z), prop = (n, x, z, r) => { const q = propClone(n); if (q) { q.position.set(place.x + x, at(x, z), place.z + z); q.rotation.y = r; p.root.add(q); } };
    const gap = p.r() * 6.28; for (let i = 0; i < 9; i++) { const a = gap + .7 + i * .54, b = a + .54, R = 10.4; if (i % 4 === 3) continue; palisade(p.root, place.x + Math.cos(a) * R, place.z + Math.sin(a) * R, place.x + Math.cos(b) * R, place.z + Math.sin(b) * R, 2.5, ctx.heightAt, place.index * 9 + i); }
    prop('meat_rack', -6.8, -4.2, .8); prop('skull_stake', Math.cos(gap) * 11, Math.sin(gap) * 11, 2 - gap); prop('skull_stake', Math.cos(gap + .5) * 11, Math.sin(gap + .5) * 11, 1.5 - gap); prop('crate_stack', -7.6, 4.6, 1); prop('barrel_group', 7.4, -1.8, 2);
    const loot = frame(p.root, place.x + .6, at(.6, -6.4), place.z - 6.4, .2); chest(loot, .5); block(loot, .9, .1, .5, 'brass', 0, .52, 0); prop('loot_pile', 2, -6.8, 1);
  },
  wolfsbau(p, ctx) {
    // A lap of boulders round a dark hole under a tilted slab, moss on top.
    const r = p.r, rock = (name, x, z, scale, sink = .3) => { const [wx, wz] = p.world(x, z); rockModule(p.root, name, wx, ctx.heightAt(wx, wz) - sink, wz, r() * 6, scale, r); };
    rock('boulderBig', -2.5, -3.4, 1.5); rock('boulderBig', 2.6, -3.6, 1.6); rock('boulderPair', -3.9, -.9, 1.1); rock('boulderSlab', 3.9, -1, 1.2); rock('boulderBig', 0, -6, 2); rock('boulderStanding', -4.4, 1.6, .8); rock('boulderPair', 4.6, 1.8, .8);
    const g = p.at(0, -3.4); block(g, 4.6, .8, 3.2, 'cobbleMossy', 0, 2.5, -.5, .16, .12, .07); block(g, 3.6, .35, 2.5, 'grass', .1, 3, -.6, .16, .12, .07); block(g, 2.5, 2.3, 1.4, 'windowDark', 0, 1.1, -1); blockOn(g, 3, .1, 2.4, 'dirt', 0, 0, .6);
    p.prop('bone_pile', -1.6, .4, .4); p.prop('bone_pile', 1.9, 1.3, 2); fallen(p.at(.4, 1.1, .7), 'clothBlue'); const bag = p.at(1.1, .4, .5); blockOn(bag, .55, .4, .28, 'darkPlanks', 0, 0, 0); blockOn(bag, .16, .12, .3, 'clothRed', 0, .16, .02); for (let i = 0; i < 6; i++) block(p.at((r() - .5) * 6, r() * 3, r() * 6), .09, .09, .5, PALE, 0, .05, 0);
  },
  turm(p, ctx, place) {
    ruinTower(p.root, place.x, p.ground(0, 0) - .3, place.z, 8.5 + p.r() * 2, [0, 1.5, 4.5, 5.5, 3, .5, 0, 0]); p.prop('rubble_pile', 4.2, 1.8, .5); p.prop('rubble_pile', -3.8, 2.8, 2, .7);
    const g = p.at(1, 4.6, .3); blockOn(g, 1.1, .5, .8, 'ashlar', 0, 0, 0); chest(p.at(-1.6, 4.4, .4), .2); for (let i = 0; i < 6; i++) block(p.at((p.r() - .5) * 10, 3 + p.r() * 3, p.r() * 6), .6, .5, .5, i % 2 ? 'ashlarMossy' : 'ashlar', 0, .15, 0, .2, 0, .3); const post = p.at(4.6, -1.2); beam(post, [0, 0, 0], [1.4, 1.6, .4], .22, CHAR); fallen(p.at(2.8, 4.8, 2), 'clothRed', true);
  },
  steine(p) {
    for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2, h = 2 + p.r() * 1.7, g = p.at(Math.sin(a) * 4.6, Math.cos(a) * 4.6, a, .3); g.rotation.x = (p.r() - .5) * .16; if (i === 4) { block(g, 1, .8, 2.8, 'cobbleMossy', 0, .5, 0, 0, .5, 0, standing); continue; } blockOn(g, 1.05, h, .7, 'stone', 0, 0, 0, 0, standing); blockOn(g, .8, .5, .55, 'cobbleMossy', .05, h, 0); block(g, .12, .8, .06, pixelMaterial('crystal', { emissive: .55 }), 0, h * .55, -.36); block(g, .42, .12, .06, pixelMaterial('crystal', { emissive: .55 }), 0, h * .55 + .2, -.36); }
    const g = p.at(0, 0); blockOn(g, 1.9, .5, 1.5, 'stone', 0, -.1, 0, 0, standing); blockOn(g, 1.5, .3, 1.1, 'stoneLight', 0, .4, 0); block(g, .5, .5, .5, pixelMaterial('crystal', { emissive: .9 }), 0, .95, 0, .6, .6, 0); const l = new THREE.PointLight(0x9fd0ff, 4, 9, 2); l.position.y = 1.5; g.add(l); for (const [x, z] of [[-.6, .8], [.7, .7]]) blockOn(g, .25, .12, .25, 'hay', x, 0, z);
  },
  schlacht(p) {
    const r = p.r; for (let i = 0; i < 6; i++) { const x = (r() - .5) * 11, z = (r() - .5) * 9; fallen(p.at(x, z, r() * 6), i % 2 ? 'clothRed' : 'clothBlue', r() > .4); if (r() > .4) { const s = p.at(x + .8, z + .4, r() * 6); sword(s, .3 - r() * .6); } }
    for (let i = 0; i < 7; i++) { const g = p.at((r() - .5) * 12, (r() - .5) * 10, r() * 6); if (i % 2) { const s = frame(g, 0, .1, 0); s.rotation.x = -1.2 - r() * .3; blockOn(s, .85, .95, .1, i % 4 === 1 ? 'clothRed' : 'clothBlue', 0, 0, 0); blockOn(s, .24, .24, .16, 'iron', 0, .36, .02); } else { g.rotation.z = .25 - r() * .5; blockOn(g, .08, 2.6, .08, 'timber', 0, -.3, 0); blockOn(g, .14, .34, .05, 'iron', 0, 2.3, 0); } }
    flag(p.at(-3.6, -2.6), 0, -.2, 0, 4, .7, 'clothRed'); const f = p.at(3.8, 2.4, 1); f.rotation.z = -.9; flag(f, 0, 0, 0, 3.4, 0, 'clothBlue'); const c = p.at(1.6, -3.4, .6); c.rotation.z = .12; blockOn(c, 3.6, .35, .35, 'timber', 0, .4, -1, 0, standing); blockOn(c, 3.6, .35, .35, 'timber', 0, .4, 1, 0, standing); for (const x of [-1.4, 1.4]) { blockOn(c, .3, .3, 2.3, 'timber', x, .5, 0); for (const z of [-1.4, 1.4]) blockOn(c, .95, .95, .22, 'darkPlanks', x, 0, z); } beam(c, [-.4, .6, 0], [2.2, 3, 0], .3, 'timber'); block(c, .8, .2, .8, 'planks', 2.4, 3.1, 0, 0, 0, .75); for (const z of [-.8, .8]) beam(c, [-1.4, .6, z], [.3, 2.2, z * .4], .2, 'timber');
    p.prop('skull_stake', -5, 3, 1);
  },
  pferch(p) {
    const ring = [[-4, -3.4], [4, -3.4], [4.4, 3], [1.4, 3.6], [-1.6, 3.6], [-4.4, 3]]; ring.forEach(([x, z], i) => { const [nx, nz] = ring[(i + 1) % ring.length]; if (i === 3) return; const n = Math.max(2, Math.round(Math.hypot(nx - x, nz - z) / 2.2)); for (let k = 0; k < n; k++) { const ax = x + (nx - x) * k / n, az = z + (nz - z) * k / n, bx = x + (nx - x) * (k + 1) / n, bz = z + (nz - z) * (k + 1) / n, g = p.at(ax, az); blockOn(g, .22, 1.4, .22, 'timber', 0, -.2, 0, 0, standing); if (i === 1 && k === 1) continue; const [w0, w1] = [p.world(ax, az), p.world(bx, bz)], y0 = p.ground(ax, az), y1 = p.ground(bx, bz); for (const h of [.45, .95]) beam(p.root, [w0[0], y0 + h, w0[1]], [w1[0], y1 + h, w1[1]], .12, 'bark'); } });
    const s = p.at(-2.2, -2, .1); for (const x of [-1.5, 1.5]) { blockOn(s, .2, 2.3, .2, 'timber', x, 0, .9); blockOn(s, .2, 1.6, .2, 'timber', x, 0, -.9); } block(s, 3.7, .16, 2.5, 'thatch', 0, 2.05, 0, -.36); blockOn(s, 3.2, 1.4, .1, 'planksVertical', 0, 0, -.95, 0, standing); p.prop('hay', -2.2, -2, .2); p.prop('trough', 2, -2.2, .1); chest(p.at(2.9, 1.4, -.8)); p.prop('bone_pile', .4, .6, 1);
  },
  brunnen(p) {
    const g = p.at(0, 0); for (let i = 0; i < 8; i++) { const a = i * PI / 4; blockOn(g, 1.06, 1.15, .42, i % 3 ? 'cobbleMossy' : 'fieldstone', Math.sin(a) * 1.2, -.2, Math.cos(a) * 1.2, a, standing); blockOn(g, 1.14, .16, .54, 'stoneLight', Math.sin(a) * 1.2, .95, Math.cos(a) * 1.2, a); } blockOn(g, 2, .1, 2, 'water', 0, .55, 0);
    for (const x of [-1.25, 1.25]) blockOn(g, .24, 2.9, .24, 'timber', x, .6, 0); beam(g, [-1.4, 2.6, 0], [1.4, 2.6, 0], .2, 'timber'); blockOn(g, .04, 1.2, .04, 'bark', .1, 1.4, 0); F.bucket(g, .1, 1.05, 0, 0); for (const m of [-1, 1]) block(g, 3.3, .14, 1.4, 'woodShingle', 0, 3.55, m * .55, m * .62); F.bench(p.at(2.8, 1, -.9), 0, 0, 0); block(p.at(-2.4, 1.4, .3), .9, 1.3, .3, 'ashlarMossy', 0, .5, 0, -.08);
  },
};

/** All of them, each with its deed: world.js draws a group only when the wanderer is near it (cullRange). */
export function buildWayplaces(ctx) {
  for (const place of WAYPLACES) {
    const root = ctx.addGroup(`way:${place.kind}`, 300), p = setting(ctx, root, place);
    BUILD[place.kind](p, ctx, place);
    ctx.clearing(place.x, place.z, place.radius + 1);
    // Where a hand reaches: in front of the thing itself, at a spot a person can stand on.
    const [lx, lz] = { galgen: [2, 1.2], lager: [.4, -1.9], wagen: [0, 2], graeber: [0, 1.1], huette: [1.2, -.7], kreuz: [0, 1.9], hochsitz: [2, -1.2], wolfsbau: [.9, 1.6], turm: [-1.6, 5.4], steine: [0, 1.5], schlacht: [0, .4], pferch: [2.2, 1], brunnen: [0, 2.2] }[place.kind] || [0, 0];
    const [x, z] = place.kind === 'versteck' ? [place.x + .6, place.z - 5.3] : p.world(lx, lz);
    ctx.action({ id: `way_${place.index}`, way: place.index, x, z, y: ctx.heightAt(x, z), label: place.use });
  }
  return {};
}

/** The bounty boards: a roofed double board, notices nailed over older notices. */
export function buildBoards(ctx) {
  for (const [id, b] of Object.entries(BOARDS)) {
    const { x, z, yaw } = b, g = frame(ctx.root, x, ctx.heightAt(x, z), z, yaw), r = seeded(id.length * 31);
    for (const m of [-1, 1]) { blockOn(g, .24, 3.1, .24, 'timber', m * 1.25, -.3, 0, 0, standing); blockOn(g, .5, .3, .5, 'fieldstone', m * 1.25, -.1, 0); }
    blockOn(g, 2.5, 1.55, .14, 'planksWeathered', 0, 1, 0, 0, standing); for (const h of [.95, 2.5]) blockOn(g, 2.7, .14, .22, 'darkPlanks', 0, h, 0); for (const m of [-1, 1]) block(g, 3.2, .12, .75, 'woodShingle', 0, 3, m * .28, m * .55); blockOn(g, 3.3, .14, .16, 'darkPlanks', 0, 3.1, 0);
    for (let i = 0; i < 9; i++) { const w = .34 + r() * .2, h = .42 + r() * .22, px = -.98 + (i % 5) * .48 + r() * .1, py = i < 5 ? 2.05 : 1.45; block(g, w, h, .03, i % 4 === 2 ? 'clothLinen' : PALE, px, py + r() * .12, .09 + i * .004, 0, 0, (r() - .5) * .22); block(g, w * .6, .04, .02, CHAR, px, py + .1, .13 + i * .004); block(g, w * .5, .04, .02, CHAR, px, py, .13 + i * .004); block(g, .06, .06, .05, i % 3 ? 'iron' : 'clothRed', px, py + h * .4, .13 + i * .004); }
    const sx = x + Math.sin(yaw) * 1.2, sz = z + Math.cos(yaw) * 1.2;
    ctx.action({ id: `board_${id}`, board: id, x: sx, z: sz, y: ctx.heightAt(sx, sz), label: 'Aushänge lesen' });
  }
  return {};
}
