// Lays the small places of the wilds (src/data/hemland/wayplaces.js) over the map once and writes them as a table:
//   node scripts/lay_wayplaces.mjs > src/data/hemland/wayplaceTable.js
// Run it again only when the land itself changes: saves remember what was looted by the index in this table.
import { createHeightfield } from '../src/world/heightfield.js';
import { BOUNDS, ROADS, SITES, WATER_LEVEL, biomeWeights } from '../src/world/hemland.js';
import { WAY_KINDS } from '../src/data/hemland/wayplaces.js';
const field = createHeightfield(), H = field.computeHeight;
let a = 90210; const rnd = () => { a += 0x6D2B79F5; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const out = [], ids = Object.keys(SITES), used = {};
const clearOf = (x, z, r) => ids.every(id => field.siteDistance(id, x, z) > (['village', 'city', 'castle', 'camp'].includes(id) ? 45 : 22) + r);
function flat(x, z, r, slope) {
  let lo = Infinity, hi = -Infinity;
  for (const k of [0, .5, 1]) for (let i = 0; i < (k ? 8 : 1); i++) { const h = H(x + Math.cos(i * Math.PI / 4) * r * k, z + Math.sin(i * Math.PI / 4) * r * k); if (h < lo) lo = h; if (h > hi) hi = h; }
  return lo > WATER_LEVEL + 1.2 && hi < 68 && hi - lo < slope;
}
function pick(road, x, z) {
  const w = biomeWeights(x, z), dry = Math.max(w.badlands, w.dunes, w.volcanic);
  const kinds = Object.entries(WAY_KINDS).filter(([, k]) => (road ? k.road : k.wild) && !(k.green && dry > .4));
  kinds.sort(([p], [q]) => (used[p] || 0) / (WAY_KINDS[p].share || 1) - (used[q] || 0) / (WAY_KINDS[q].share || 1) + (rnd() - .5) * .9 - (road ? (WAY_KINDS[q].wild ? 1 : 0) - (WAY_KINDS[p].wild ? 1 : 0) : 0) * .8);
  return kinds;
}
function place(x, z, road, gap) {
  if (x < BOUNDS.minX + 90 || x > BOUNDS.maxX - 90 || z < BOUNDS.minZ + 90 || z > BOUNDS.maxZ - 90) return false;
  if (out.some(p => Math.hypot(p.x - x, p.z - z) < gap)) return false;
  for (const [id, k] of pick(road, x, z).slice(0, road ? 14 : 4)) {
    const clear = field.roadClearance(x, z);
    if (clear < k.radius * .8 || !clearOf(x, z, k.radius) || !flat(x, z, k.radius, (k.slope ?? 2.4) + (road ? 1.2 : 0))) continue;
    let yaw = rnd() * Math.PI * 2; const r = field.roadAt(x, z);
    if (road && r) yaw = Math.atan2(r.x - x, r.z - z); // local +z looks at the road
    out.push({ id, x: Math.round(x), z: Math.round(z), yaw: +yaw.toFixed(2) }); used[id] = (used[id] || 0) + 1; return true;
  }
  return false;
}
for (const line of ROADS) {
  if (line.id === 'castle_ramp' || line.id === 'westsattel') continue;
  let next = 45;
  for (let i = 1, along = 0; i < line.points.length; i++) {
    const [ax, az] = line.points[i - 1], [bx, bz] = line.points[i], len = Math.hypot(bx - ax, bz - az);
    for (let s = 0; s < len; s += 6, along += 6) {
      if (along < next) continue;
      const t = s / len, side = rnd() < .5 ? 1 : -1, nx = -(bz - az) / len, nz = (bx - ax) / len;
      for (const off of [9, -9, 11, -11, 14, -14, 18, -18, 23, -23]) if (place(ax + (bx - ax) * t + nx * off * side, az + (bz - az) * t + nz * off * side, true, 44)) { next = along + 52 + rnd() * 26; break; }
    }
  }
}
console.error('roadside', out.length);
// The wilds: thicker round the old kingdom's heartland, thinner toward the rim.
for (let k = 0; k < 6000 && out.length < 140; k++) {
  const near = rnd() < .62, x = near ? -420 + rnd() * 1500 : BOUNDS.minX + rnd() * (BOUNDS.maxX - BOUNDS.minX), z = near ? -950 + rnd() * 1300 : BOUNDS.minZ + rnd() * (BOUNDS.maxZ - BOUNDS.minZ);
  if (field.roadClearance(x, z) > 26) place(x, z, false, near ? 95 : 150);
}
console.log('// Laid by scripts/lay_wayplaces.mjs: [kind, x, z, yaw]. The order is part of every save.\nexport const WAY_TABLE = [');
console.log(out.map(p => `  ['${p.id}', ${p.x}, ${p.z}, ${p.yaw}],`).join('\n') + '\n];');
console.error(out.length, used);
