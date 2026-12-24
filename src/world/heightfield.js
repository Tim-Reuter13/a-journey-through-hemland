import { BOUNDS, CHUNK, WATER_LEVEL, SITES, ROADS, RIVERS, LAKES, TREELINE, SNOWLINE, biomeWeights, kronwachtLevel, kronwachtPaving, castleWardPaving } from './hemland.js';
import { GROUND, GROUND_INDEX } from './groundNames.js';
import { BRIDGE } from '../data/hemland/bruchwacht.js';
import { pn, relief, ravines, crags, alpine, mountains, edgeWall, badlands, dunes, volcano, highland, pillars, groundLook } from './landforms.js';

// The Aschmark heightfield: noise hills shaped by authored features (mountains,
// lake, marsh, river bed, flattened sites, roads). Heights are evaluated once per
// chunk on a 2-unit grid and cached; heightAt() samples the cached triangles
// exactly like the rendered terrain mesh, so feet never float or sink.
export const STEP = 2, CELLS = CHUNK / STEP; // 64 cells, 65 vertices per side
const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const smax = (a, b, k) => { const t = Math.min(1, Math.max(0, .5 + .5 * (a - b) / k)); return lerp(b, a, t) + k * t * (1 - t); };

function hash(ix, iz, seed) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x, z, seed = 0) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return lerp(lerp(hash(ix, iz, seed), hash(ix + 1, iz, seed), u), lerp(hash(ix, iz + 1, seed), hash(ix + 1, iz + 1, seed), u), v) * 2 - 1;
}
export function fbm(x, z, octaves = 4, seed = 0) {
  let sum = 0, amp = 1, norm = 0;
  for (let i = 0; i < octaves; i++) { sum += noise(x, z, seed + i * 17) * amp; norm += amp; amp *= .5; x *= 2.03; z *= 2.03; }
  return sum / norm;
}

// ── Segment buckets for roads and rivers (distance queries stay local).
function polylineSegments(list, kind) {
  const segments = [];
  for (const line of list) {
    let along = 0;
    line.points.forEach((p, i) => {
      if (!i) return;
      const [ax, az] = line.points[i - 1], [bx, bz] = p, length = Math.hypot(bx - ax, bz - az);
      segments.push({ kind, line, ax, az, bx, bz, length, along });
      along += length;
    });
    line.length = along;
  }
  return segments;
}
const BUCKET = 64;
function bucketize(segments, margin) {
  const map = new Map();
  for (const s of segments) {
    const r = (s.line.width || 0) / 2 + margin;
    for (let gx = Math.floor((Math.min(s.ax, s.bx) - r) / BUCKET); gx <= Math.floor((Math.max(s.ax, s.bx) + r) / BUCKET); gx++)
      for (let gz = Math.floor((Math.min(s.az, s.bz) - r) / BUCKET); gz <= Math.floor((Math.max(s.az, s.bz) + r) / BUCKET); gz++) {
        const key = gx * 100000 + gz;
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(s);
      }
  }
  return map;
}
function nearest(buckets, x, z) {
  const list = buckets.get(Math.floor(x / BUCKET) * 100000 + Math.floor(z / BUCKET));
  let best = null, bestD = Infinity;
  for (const s of list || []) {
    const dx = s.bx - s.ax, dz = s.bz - s.az, t = Math.min(1, Math.max(0, ((x - s.ax) * dx + (z - s.az) * dz) / (s.length * s.length || 1)));
    const px = s.ax + dx * t, pz = s.az + dz * t, d = Math.hypot(x - px, z - pz);
    if (d < bestD) { bestD = d; best = { segment: s, line: s.line, distance: d, t, x: px, z: pz, along: s.along + s.length * t }; }
  }
  return best;
}

export function createHeightfield() {
  const roadSegments = polylineSegments(ROADS, 'road'), riverSegments = polylineSegments(RIVERS, 'river');
  const roadBuckets = bucketize(roadSegments, 9), riverBuckets = bucketize(riverSegments, 22);
  const siteList = Object.entries(SITES).map(([id, s]) => ({ id, ...s }));

  const siteDistance = (s, x, z) => s.halfX ? Math.hypot(Math.max(0, Math.abs(x - s.x) - s.halfX), Math.max(0, Math.abs(z - s.z) - s.halfZ)) : Math.max(0, Math.hypot(x - s.x, z - s.z) - s.radius);
  // How much of the land's relief a place may have: round sites and along roads the ground stays gentle, so a village
  // lies in a valley and a road has a grade you can walk, while far from them the hills rise (0.12 .. 1).
  const calmBuckets = bucketize(roadSegments, 120);
  const siteReach = siteList.map(s => s.blend + Math.min(110, 40 + (s.halfX ? Math.max(s.halfX, s.halfZ) : s.radius) * .9));
  function allow(x, z) {
    let k = 1;
    for (let i = 0; i < siteList.length; i++) {
      const s = siteList[i], far = siteReach[i] + (s.halfX ? Math.max(s.halfX, s.halfZ) : s.radius);
      if (Math.abs(x - s.x) > far || Math.abs(z - s.z) > far) continue;
      const d = siteDistance(s, x, z);
      if (d < siteReach[i]) k = Math.min(k, .12 + .88 * ss(s.blend * .5, siteReach[i], d));
    }
    const road = nearest(calmBuckets, x, z);
    if (road) k = Math.min(k, .42 + .58 * ss(6, 70, road.distance - road.line.width / 2));
    return k;
  }

  // Natural terrain before any authored feature. The lay of the land comes from landforms.js: broad swells and belts of
  // hills, regions with a landform of their own, mountains round the edge and in the north.
  function natural(x, z) {
    const w = biomeWeights(x, z);
    const edge = Math.min(x - BOUNDS.minX, BOUNDS.maxX - x, z - BOUNDS.minZ, BOUNDS.maxZ - z), k = allow(x, z);
    const regional = Math.max(w.badlands, w.dunes, w.volcanic, w.highland, w.pillars);
    // The old gentle noise now only supplies texture; hills and valleys sit on top (less in the marsh, none where a region takes over).
    let h = fbm(x * .0045, z * .0045, 4) * 9 + fbm(x * .018, z * .018, 3, 9) * 4 + 4;
    const rel = relief(x, z);
    h += (rel > 0 ? rel : rel * .34) * k * (1 + w.taiga * .3 + w.autumn * .2) * (1 - w.marsh * .92);
    // Valleys never sink under the water by accident: lowland keeps just above it. Water is placed on purpose (ponds, bogs, lakes, rivers).
    h -= ravines(x, z) * 15 * k * (1 - w.plains * .85) * (1 - w.marsh) * (1 - regional);
    h = smax(h, 1.4, 6);
    // Ledges: in some hills the ground breaks into steps a few units high, with rocky faces.
    const ledges = ss(.12, .42, fbm(x * .0035 + 40, z * .0035 - 13, 2, 61)) * (1 - w.plains) * (1 - w.marsh) * (1 - regional);
    if (ledges > 0) {
      const v = (fbm(x * .013, z * .013, 2, 23) + 1) * 8, t = v / 4, f = t - Math.floor(t);
      h += (Math.floor(t) + ss(.9, .985, f)) * 4 * ledges * .85;
    }
    h = lerp(h, 3 + fbm(x * .01, z * .01, 3, 5) * 4, w.plains * .72);  // Königsfeld lies open and gentle
    // Ponds in the hollows of rolling country: a few, small, round, never near a site or road.
    const pond = ss(-.56, -.76, pn(x * .0052 + 70, z * .0052, 16)) * ss(.55, .9, k) * (1 - w.plains) * (1 - regional);
    if (pond > 0) h = lerp(h, WATER_LEVEL - 2.6 + pn(x * .05, z * .05, 17) * .6, pond);
    // Regions with a landform of their own.
    if (w.badlands > 0) h = lerp(h, badlands(x, z), w.badlands);
    if (w.dunes > 0) h = lerp(h, dunes(x, z), w.dunes);
    if (w.volcanic > 0) h = lerp(h, volcano(x, z), w.volcanic);
    if (w.highland > 0) h = lerp(h, highland(x, z, WATER_LEVEL), w.highland);
    if (w.pillars > 0) h = lerp(h, pillars(x, z), w.pillars);
    // Mountains: the ring (thick here, thin there), the Nordkamm, and the wall at the very edge that closes the map.
    h += mountains(x, z, alpine(x, z, edge, w)) * (.3 + .7 * k) + edgeWall(x, z, edge);
    const marshD = Math.hypot(x - 300, z - 430);
    h = lerp(h, WATER_LEVEL + .5 + fbm(x * .04, z * .04, 3, 77) * 1.6, ss(250, 110, marshD) * .9);
    for (const lake of LAKES) h = lerp(h, WATER_LEVEL - 7, ss(lake.radius + 45, lake.radius - 25, Math.hypot(x - lake.x, z - lake.z) + fbm(x * .02, z * .02, 2, 3) * 20));
    // The last switchback winds between two shoulders of the old customs rock.
    if (x < -210 && x > -445 && z > 75 && z < 218) {
      const shoulder = (cx, cz, rx, rz) => Math.max(0, 1 - ((x - cx) / rx) ** 2 - ((z - cz) / rz) ** 2) ** 2;
      h += 15 * shoulder(-287, 127, 30, 19) + 23 * shoulder(-398, 121, 43, 23)
        + 10 * shoulder(-348, 193, 51, 19) - 3 * shoulder(-307, 174, 22, 9);
    }
    return h;
  }
  const siteCentres = new Map();
  // Terrain with sites and the river bed, but without roads.
  function shaped(x, z) {
    let h = natural(x, z);
    for (const s of siteList) {
      const far = s.blend + (s.halfX ? Math.max(s.halfX, s.halfZ) : s.radius);
      if (Math.abs(x - s.x) > far || Math.abs(z - s.z) > far) continue;
      const d = siteDistance(s, x, z);
      if (d > s.blend) continue;
      const w = 1 - ss(0, s.blend, d);
      if (s.mode === 'soften') h = lerp(h, 1 + fbm(x * .02, z * .02, 3, 13) * 2.6, w);
      else if (s.mode === 'burrow') {
        // Eased towards the level of the hole, then a lumpy rise of earth a little uphill of it.
        const b = burrowById.get(s.id);
        if (!siteCentres.has(s.id)) siteCentres.set(s.id, s.level ?? natural(s.x, s.z));
        h = lerp(h, siteCentres.get(s.id), w * .6);
        const ma = Math.atan2(x - b.mx, z - b.mz), mr = Math.hypot(x - b.mx, z - b.mz) / (b.moundR * (1 + .16 * Math.sin(2 * ma + b.seed) + .1 * Math.sin(5 * ma - b.seed)));
        if (mr < 1) h += b.mound * (1 - mr * mr) ** 2 * (.82 + .18 * fbm(x * .3, z * .3, 1, 7));
      }
      else if (s.mode === 'terraces') h = lerp(h, kronwachtLevel(Math.max(s.x - s.halfX, Math.min(s.x + s.halfX, x)), Math.max(s.z - s.halfZ, Math.min(s.z + s.halfZ, z))), w);
      else {
        if (!siteCentres.has(s.id)) siteCentres.set(s.id, s.mode === 'level' ? s.height : natural(s.x, s.z) + (s.offset || 0));
        h = lerp(h, siteCentres.get(s.id), w);
      }
    }
    const river = nearest(riverBuckets, x, z);
    if (river) {
      const half = river.line.width / 2;
      // Bed inside the banks, then a long grassy slope (no steeper than ~1:2) up to the land.
      if (river.distance < half + 34) {
        const u = Math.min(1, river.distance / half), bed = WATER_LEVEL - .35 - (1 - u * u) * 3.4;
        h = Math.min(h, river.distance < half ? bed : lerp(WATER_LEVEL - .35, h, ss(half, half + 34, river.distance)));
      }
    }
    return h;
  }
  // Goblin burrows (SITES mode 'burrow'): a hole dropping into the dark on the downhill flank of a rise of earth — a
  // shaft, or (walkIn) a sunken way sloping down into the hill, ending in black. The rise is part of the heights; the
  // hole is far narrower than the 2-unit grid, so heightAt() adds it on top and the chunk mesh (terrain.js) draws the
  // cells round it on a finer grid (pitCell).
  const burrows = siteList.filter(s => s.mode === 'burrow').map(s => {
    let facing = 0, best = -Infinity;
    for (let k = 0; k < 16; k++) {
      const a = k / 16 * Math.PI * 2, drop = natural(s.x, s.z) - natural(s.x + Math.sin(a) * 22, s.z + Math.cos(a) * 22);
      if (drop > best) { best = drop; facing = a; }
    }
    // A built stair (the Bruchwacht's cellar) faces where it was built to face, not down the slope.
    if (s.facing !== undefined) facing = s.facing;
    const R = s.hole || 2, walkIn = !!s.walkIn, length = walkIn ? s.length ?? 10 : 0, seed = hash(Math.round(s.x), Math.round(s.z), 5) * 6.28;
    const fx = Math.sin(facing), fz = Math.cos(facing), back = walkIn ? 3.2 : 1.8;
    // Everything the hole touches lies in this box (the shaft's ragged ring, or the way from its end to its mouth).
    const ext = walkIn ? [[-2.2, 0], [length + .8, 0]].flatMap(([u]) => [-1, 1].map(sv => [u * fx + sv * (R + 1.6) * fz, u * fz - sv * (R + 1.6) * fx])) : [[-R * 1.65, -R * 1.65], [R * 1.65, R * 1.65]];
    const xs = ext.map(p => s.x + p[0]), zs = ext.map(p => s.z + p[1]), reach = walkIn ? length + R + 2.4 : R * 1.65;
    return { id: s.id, x: s.x, z: s.z, facing, R, reach, seed, depth: s.depth ?? (walkIn ? 4.6 : 5), mound: s.mound ?? 1.4, walkIn, length, moundR: walkIn ? 8 : 6.2, stairs: !!s.stairs,
      mx: s.x - fx * back, mz: s.z - fz * back,
      i0: Math.floor((Math.min(...xs) - 1) / STEP), i1: Math.ceil((Math.max(...xs) + 1) / STEP), j0: Math.floor((Math.min(...zs) - 1) / STEP), j1: Math.ceil((Math.max(...zs) + 1) / STEP) };
  });
  const burrowById = new Map(burrows.map(b => [b.id, b]));
  /** The hole at (x, z): dh below the ground round it (a small lip above at the rim), shade 0..1 (black at the
   *  bottom), r = distance over the (ragged) rim radius. null away from every hole. */
  function pit(x, z) {
    for (const b of burrows) {
      const dx = x - b.x, dz = z - b.z;
      if (dx * dx + dz * dz >= b.reach * b.reach) continue;
      // Darker the further below the rim, as little light reaches down into the earth.
      const shade = dh => Math.min(.985, 1 - Math.exp(Math.min(0, dh) / 1.1));
      if (b.walkIn) {
        // Along the way (u, 0 at its black end, length at its mouth) and across it (v): a floor sloping up to the
        // land, steep earthen sides with a lip, a ragged edge; the end closes in a steep wall under the rise.
        const u = dx * Math.sin(b.facing) + dz * Math.cos(b.facing), v = dx * Math.cos(b.facing) - dz * Math.sin(b.facing);
        if (b.stairs) {
          // Masonry stairs: straight walls, square steps, a flat landing at the foot before the door (the stones are the site's model).
          if (Math.abs(v) > b.R + .35 || u < -.9 || u > b.length + .35) return null;
          const steps = 14, t = Math.min(1, Math.max(0, (u - 1.4) / (b.length - 1.4))), dh = -b.depth * (1 - Math.ceil(t * steps - 1e-6) / steps);
          return { dh: u > b.length ? 0 : dh, shade: Math.min(.6, -dh / b.depth * .6), r: Math.abs(v) / b.R, rock: 1 };
        }
        const half = b.R * (1 + .1 * Math.sin(u * 1.3 + b.seed) + .06 * Math.sin(u * 3.1 - b.seed)) * (1 + .12 * u / b.length);
        const end = u < 0 ? 1 + -u / 1.4 : u > b.length ? 1 + (u - b.length) / 1.2 : 0, r = Math.max(Math.abs(v) / half, end);
        if (r > 1.45) return null;
        const floor = b.depth * ss(b.length, .4, u) ** .85, across = ss(1, .62, Math.abs(v) / half), ends = u < 0 ? ss(-1.4, 0, u) : 1;
        const lip = r > .95 && r < 1.4 ? .25 * (1 - ((r - 1.17) / .23) ** 2) ** 2 : 0, dh = lip - floor * across * ends;
        return { dh, shade: shade(dh), r, rock: Math.max(ss(.55, .85, Math.abs(v) / half) * ss(.3, 1.2, floor), ss(1.2, -.2, u) * (r < 1.2 ? 1 : 0)) };
      }
      const a = Math.atan2(dx, dz), r = Math.hypot(dx, dz) / (b.R * (1 + .13 * Math.sin(3 * a + b.seed) + .07 * Math.sin(5 * a + b.seed * 2)));
      const lip = r > .92 && r < 1.36 ? .3 * (1 - ((r - 1.14) / .22) ** 2) ** 2 : 0;
      const dh = lip - b.depth * ss(1, .45, r) ** 1.2;
      return { dh, shade: shade(dh), r, rock: ss(1.02, .8, r) };
    }
    return null;
  }
  const pitCell = (i, j) => burrows.some(b => i >= b.i0 && i < b.i1 && j >= b.j0 && j < b.j1);

  // Roads follow a smoothed centre-line height (or a straight ramp) and blend into the land.
  const rampEnds = new Map();
  function roadTarget(hit) {
    const line = hit.line;
    if (line.ramp) {
      if (!rampEnds.has(line.id)) rampEnds.set(line.id, [shaped(...line.points[0]), shaped(...line.points[line.points.length - 1])]);
      const [a, b] = rampEnds.get(line.id);
      return lerp(a, b, hit.along / line.length);
    }
    const s = hit.segment, dx = (s.bx - s.ax) / (s.length || 1), dz = (s.bz - s.az) / (s.length || 1);
    let sum = 0;
    // A road follows the land as a long average, so it climbs a hill at a grade you can walk instead of every lump of it.
    for (const o of [-24, -12, -6, 0, 6, 12, 24]) sum += shaped(hit.x + dx * o, hit.z + dz * o);
    return sum / 7;
  }
  function computeHeight(x, z) {
    let h = shaped(x, z);
    const road = nearest(roadBuckets, x, z);
    if (road && road.distance < road.line.width / 2 + 6) {
      const river = nearest(riverBuckets, x, z);
      const keepRiver = river ? 1 - ss(river.line.width / 2, river.line.width / 2 + 4, river.distance) : 0;
      const w = (1 - ss(road.line.width / 2, road.line.width / 2 + 6, road.distance)) * (1 - keepRiver);
      h = lerp(h, roadTarget(road), w);
    }
    // A dry wash cuts through the road itself. The timber span supplies its walkable deck.
    if (Math.abs(x - BRIDGE.x) < 17 && Math.abs(z - BRIDGE.z) < 38) {
      const dz = z - BRIDGE.z, axis = BRIDGE.x + .12 * dz + Math.sin(dz * .13) * 1.4;
      h -= 4.3 * (1 - ss(1, 10.5, Math.abs(x - axis))) * (1 - ss(20, 35, Math.abs(dz)));
    }
    return h;
  }

  // ── Chunk grids.
  const grids = new Map();
  const key = (cx, cz) => cx * 1000 + cz;
  function grid(cx, cz) {
    const k = key(cx, cz);
    let g = grids.get(k);
    if (g) return g;
    const N = CELLS + 1, M = N + 2, heights = new Float32Array(N * N), base = new Float32Array(M * M), x0 = cx * CHUNK, z0 = cz * CHUNK;
    // One vertex of margin all round, so the slope at a border vertex is the same from both chunks and the detail meets without a crack.
    for (let j = -1; j <= CELLS + 1; j++) for (let i = -1; i <= CELLS + 1; i++) base[(j + 1) * M + i + 1] = computeHeight(x0 + i * STEP, z0 + j * STEP);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const c = base[(j + 1) * M + i + 1], gx = (base[(j + 1) * M + i + 2] - base[(j + 1) * M + i]) / (2 * STEP), gz = (base[(j + 2) * M + i + 1] - base[j * M + i + 1]) / (2 * STEP);
      heights[j * N + i] = c + crags(x0 + i * STEP, z0 + j * STEP, c, Math.hypot(gx, gz));
    }
    g = { cx, cz, x0, z0, heights };
    grids.set(k, g);
    return g;
  }
  const vertex = (g, i, j) => g.heights[j * (CELLS + 1) + i];
  /** Height of the rendered terrain surface (same triangle split as the chunk mesh), goblin holes included. */
  function heightAt(x, z) {
    const h = gridHeightAt(x, z);
    for (const b of burrows) { const dx = x - b.x, dz = z - b.z; if (dx * dx + dz * dz < b.reach * b.reach) return h + (pit(x, z)?.dh || 0); }
    return h;
  }
  /** The 2-unit grid's surface alone (no holes). */
  function gridHeightAt(x, z) {
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK), g = grid(cx, cz);
    const fx = (x - g.x0) / STEP, fz = (z - g.z0) / STEP;
    const i = Math.min(CELLS - 1, Math.max(0, Math.floor(fx))), j = Math.min(CELLS - 1, Math.max(0, Math.floor(fz)));
    const u = fx - i, v = fz - j;
    const a = vertex(g, i, j), b = vertex(g, i + 1, j), c = vertex(g, i, j + 1), d = vertex(g, i + 1, j + 1);
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
  /** Per-vertex surface data for the terrain shader. */
  function surface(x, z, h, slope) {
    const road = nearest(roadBuckets, x, z), river = nearest(riverBuckets, x, z), w = biomeWeights(x, z);
    // Cart wheels have bitten through the old stone in the hollows. On the last climb
    // mossy crown paving reappears in islands, with leaf mould along the ragged verge.
    const west = road?.line.id === 'camp';
    const edgeWear = west ? .46 * Math.sin(road.along * .19) + .33 * Math.sin(z * .7 + x * .32) : 0;
    const roadW = road ? ss(road.line.width / 2 + 1.3, road.line.width / 2 - .9, road.distance - edgeWear) : 0;
    const city = SITES.city, nearCity = Math.hypot(Math.max(0, Math.abs(x - city.x) - city.halfX), Math.max(0, Math.abs(z - city.z) - city.halfZ));
    const paved = west ? ss(-188,-300,x) * (.37 + .55 * ss(-.45,.45,Math.sin(road.along*.16) + Math.cos(z*.7)*.5))
      : road && road.line.type === 'king' ? ss(260, 120, nearCity) : 0;
    // Inside Kronwacht: cobbled streets and squares, trodden earth and grass in the yards.
    const streets = Math.max(nearCity < 1 ? kronwachtPaving(x, z) : 0, castleWardPaving(x, z));
    const shore = ss(WATER_LEVEL + 2.2, WATER_LEVEL + .3, h);
    // Sand only where moving or open water washes the bank; the marsh gets mud instead.
    const riverBank = river ? ss(river.line.width / 2 + 9, river.line.width / 2 + 2, river.distance) : 0;
    const lakeBank = Math.max(...LAKES.map(l => ss(l.radius + 40, l.radius + 5, Math.hypot(x - l.x, z - l.z))));
    const patches = .5 + .5 * fbm(x * .05, z * .05, 2, 41);
    // A narrow gravel bank frayed by grass, and a dark wet line right at the water's edge.
    // River and lake slopes stay green instead of turning to bare rock.
    const grassy = Math.max(river ? ss(river.line.width / 2 + 40, river.line.width / 2 + 30, river.distance) : 0, lakeBank);
    const bank = Math.max(riverBank, lakeBank), wet = ss(WATER_LEVEL + .75, WATER_LEVEL + .1, h) * bank;
    const under = ss(WATER_LEVEL + .05, WATER_LEVEL - .35, h), damp = ss(WATER_LEVEL + .55, WATER_LEVEL + .02, h) * (1 - bank);
    const sand = Math.max(ss(WATER_LEVEL + 1.7, WATER_LEVEL + .25, h) * bank * (.5 + patches * .7) * (1 - wet), under * bank * (.55 + patches * .5));
    // Regions with a landform of their own colour the ground: red banded rock, black ash, gold sand, heather, mossy stone.
    const hot = Math.max(w.badlands, w.dunes, w.volcanic), noise = fbm(x * .03, z * .03, 2, 8) * 5;
    let dirt = Math.max(ss(.72, .95, patches) * .7 + w.plains * ss(.5, .7, patches) * .5, nearCity < 1 ? .35 + patches * .3 : 0) * (1 - streets);
    // Walls are bare stone all the way (weight above 1, so no grass or flower texel shows through).
    let rock = Math.max(Math.min(1, ss(TREELINE - 6, TREELINE + 44, h) * .7 + ss(.55, 1.05, slope) * (1 - grassy * .75)), ss(1.1, 1.7, slope) * 1.4);
    const snow = ss(SNOWLINE - 12 + hot * 90, SNOWLINE + hot * 90, h + noise);
    let litter = (w.autumn * .8 * (.72 + patches * .38) + w.taiga * .3 * (.55 + patches * .6)) * (1 - streets) * (1 - under) * (1 - damp * .7);
    // The Bruchwacht's ward: trodden earth, old paving in islands along the way from the gate to the guardroom; hardly a leaf lies long.
    const ward = ss(2.5, -1, Math.max(Math.abs(x + 330) - 18, Math.abs(z - 150) - 20)), wardWay = ward * ss(5.5, 2, Math.abs(z - 150) + (patches - .5) * 5);
    if (ward > 0) { litter *= 1 - ward * .92; dirt = Math.max(dirt * (1 - ward), ward * (.75 + patches * .4) * (1 - wardWay * .4)); }
    let mud = w.marsh * .95 * ss(WATER_LEVEL + 3, WATER_LEVEL + .5, h) + shore * .25 + wet * .85 + damp * .75 + under * (1 - bank) * .95;
    let sandW = sand;
    const { grass: tint, stone } = groundLook(w);
    // Grounds of the regions' own: pictures (groundLayers.js), by weight. Where one lies the plain layers give way, and the tint stays for
    // what the pictures do not cover.
    const c = new Array(16).fill(0), give = (name, v) => { const i = GROUND_INDEX[name]; c[i] = Math.max(c[i], Math.min(1.4, v)); };
    const retreat = k => { dirt *= 1 - k; sandW *= 1 - k; litter *= 1 - k; rock *= 1 - k * .6; };
    if (w.badlands > 0) {
      // Weathered sandstone country: red clay over the flat tops with patches of dry grass, layered rock on the walls (bands by height, only where the
      // ground is steep: on a flat they showed as stripes), cracked mud on the canyon floors.
      const band = h * .16 + fbm(x * .02, z * .02, 2, 5) * 1.4, bf = band - Math.floor(band), wall = ss(.28, .75, slope);
      const earth = ss(.04, .1, bf) * ss(.38, .32, bf), ledge = ss(.38, .44, bf) * ss(.7, .64, bf);
      give('red_clay', w.badlands * Math.max(earth * wall, 1 - wall * .5)); give('red_rock', w.badlands * (ledge * 1.1 * wall + ss(.5, 1.3, slope) * 1.3));
      give('cracked_mud', w.badlands * (ss(11, 5, h) * .9 + ss(.82, .95, patches) * .45)); give('dry_grass', w.badlands * ss(.62, .84, patches) * (1 - wall) * .85);
      retreat(w.badlands);
    }
    if (w.dunes > 0) {
      give('dune_sand', w.dunes * 1.2); give('dry_grass', w.dunes * ss(.7, .9, patches) * .85);
      retreat(w.dunes);
    }
    if (w.volcanic > 0) {
      // Ash: black earth everywhere, bare basalt on the steeper flanks and high up round the crater; no meadow.
      give('ash_ground', w.volcanic * 1.25); give('basalt', w.volcanic * Math.max(ss(.3, .9, slope) * 1.3, ss(70, 104, h) * .95));
      retreat(w.volcanic);
    }
    if (w.highland > 0) {
      // Moor: dusty heather over the hills, peat in the hollows and round the pools, granite on the knobs, moss where it is damp.
      give('heather', w.highland * (1 - ss(.8, .95, patches) * .5) * 1.1); give('peat', w.highland * (ss(WATER_LEVEL + 6, WATER_LEVEL + .5, h) * 1.2 + ss(.86, .96, patches) * .35));
      give('granite', w.highland * ss(.45, 1.1, slope) * 1.3); give('moss_rock', w.highland * ss(.7, .92, patches) * ss(.2, .6, slope) * .9);
      retreat(w.highland * .9);
    }
    if (w.pillars > 0) {
      // A tower is stone wherever it rises out of the lowland: found from the landform itself, not only from the slope, so the coarse
      // far meshes (whose few vertices sit on top and at the foot) still show a stone tower and not a grassy cone.
      const tower = ss(2, 9, pillars(x, z) - 9);
      give('jade_grass', w.pillars * 1.2 * (1 - ss(.6, 1.1, slope)) * (1 - tower * .75)); give('moss_rock', w.pillars * Math.max(ss(.5, 1.2, slope) * 1.3, tower * (.7 + ss(.3, 1, slope) * .5)));
      retreat(w.pillars * .8);
    }
    // Woods and meadows: needles under the taiga, clover and flowers in patches over the open meadows.
    if (w.taiga > 0) give('pine_needles', w.taiga * .8 * (.55 + patches * .45) * (1 - under));
    const wild = Math.max(w.badlands, w.dunes, w.volcanic, w.highland, w.pillars);
    // Rock of more than one kind: where the land is bare stone outside the regions it is the old grey picture, mossy rock where the ground is damp (woods, the low
    // ground of the marsh and the lake), dark rock in broad areas, gravel where a slope crumbles. Nothing pale: it never looked like this country.
    const bare = rock * (1 - wild);
    if (bare > .02) {
      const dark = ss(.12, .42, fbm(x * .0036 + 17, z * .0036 - 9, 2, 91)), wetRock = ss(48, 14, h) * Math.max(w.autumn, w.taiga, w.forest * .7, w.marsh), scree = ss(.9, 1.6, slope) * ss(.3, .7, fbm(x * .02, z * .02, 2, 92) * .5 + .5);
      const mossy = wetRock * .9, darkW = dark * (1 - mossy);
      give('moss_rock', bare * mossy * 1.2); give('basalt', bare * darkW * 1.1); give('gravel', bare * scree * .8); rock *= 1 - Math.min(.97, (mossy + darkW) * (1 - wild));
    }
    give('clover_meadow', (1 - wild) * (1 - w.taiga) * (1 - w.autumn * .6) * (1 - w.marsh) * ss(.55, .82, patches) * .7 * (1 - under) * (1 - shore));
    return {
      a: [roadW * (1 - paved) * (1 - streets), dirt, rock, snow],
      b: [litter, mud, sandW, Math.max(roadW * paved, streets, wardWay * .85)],
      c: c.slice(0, 4), d: c.slice(4, 8), e: c.slice(8, 12), f: c.slice(12, 16),
      tint, rock: stone,
    };
  }
  const roadAt = (x, z) => nearest(roadBuckets, x, z);
  const riverAt = (x, z) => nearest(riverBuckets, x, z);
  /** Distance to the nearest road edge (negative on the road). */
  function roadClearance(x, z) { const r = roadAt(x, z); return r ? r.distance - r.line.width / 2 : Infinity; }
  return { heightAt, gridHeightAt, computeHeight, grid, surface, roadAt, riverAt, roadClearance, natural, siteDistance: (id, x, z) => siteDistance({ ...SITES[id] }, x, z), burrows, pit, pitCell, STEP, CELLS };
}
