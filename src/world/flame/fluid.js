// The fire of Hemland is a real fluid: hot gas on a small voxel grid (velocity, heat, soot) that rises by its own
// buoyancy, rolls into vortices, is kept incompressible by a pressure solve and cools as it goes, so tongues lick up,
// neck and tear off by themselves. Nothing here is drawn or scripted.
//
// One such grid is cheap, fifty burning at once are not, so every kind of fire is simulated once at load (in a worker,
// bake.worker.js) and kept as a seamless loop of voxel frames; the shader (volumes.js) walks through those voxels.
// Every fire in the world plays the loop from its own moment, mirrored its own way, and leans in the wind by itself.
//
// Pure: no three.js, no DOM (tests/flame.test.js).

/** Grid sizes are voxels. `burner` is the radius of the bed in voxels, `frames` the length of the loop (20 a second). */
export const FLAME_FPS = 20;
export const FLAME_KINDS = {
  // Candles, torches, lanterns, the palm of a hand: one tongue.
  wisp: { size: [10, 18, 10], burner: 1.7, frames: 64, cols: 8, warm: 24, buoyancy: 190, cool: .92, swirl: 7, flicker: .5, soot: .1, gust: 26, seed: 3 },
  // Braziers, hearths, burning men, a tuft of grass.
  blaze: { size: [16, 26, 16], burner: 4.6, frames: 64, cols: 8, warm: 28, buoyancy: 128, cool: 1.32, swirl: 13, flicker: .75, soot: .35, gust: 14, seed: 11 },
  // Camp fires and grass fires: a wide bed whose tongues run together and tear apart.
  pyre: { size: [22, 34, 22], burner: 7.2, frames: 56, cols: 8, warm: 30, buoyancy: 132, cool: 1.12, swirl: 15, flicker: .9, soot: .5, gust: 14, seed: 23 },
  // Smoke over a fire: no flame, a column that curls and thins.
  plume: { size: [16, 48, 16], burner: 2.6, frames: 60, cols: 12, warm: 80, buoyancy: 120, cool: .2, swirl: 22, flicker: 1, soot: 6, gust: 7, draft: 10, seed: 37, smoke: true },
  // Burning ground: a sheet of fire without edges (its left side goes on in its right, its front in its back). Every 2 m
  // cell of a grass fire shows a quarter of it, so a whole meadow burns as one fire and not as many little ones.
  field: { size: [48, 24, 48], burner: 0, frames: 48, cols: 6, warm: 26, buoyancy: 185, cool: 1.34, swirl: 15, flicker: .8, soot: .16, gust: 9, draft: 9, seed: 53, wrap: true, cell: [24, 24, 24] },
  // A burning man and a burning beast (front is −z): the fire clings to legs, trunk and shoulders and runs together over them.
  // body: boxes in voxels from the middle of the feet [x, y, z, half width, half height, half depth, how readily it burns].
  man: { size: [20, 38, 18], burner: 0, frames: 48, cols: 8, warm: 26, buoyancy: 105, cool: 1.75, swirl: 13, flicker: .9, soot: .5, gust: 12, seed: 61,
    body: [[-2, 5, 0, 1.6, 5, 1.7, .95], [2, 5, 0, 1.6, 5, 1.7, .9], [0, 14.5, 0, 3.7, 5, 2, .9], [-5, 15, 0, 1.4, 5, 1.6, .85], [5, 15, 0, 1.4, 5, 1.6, .95], [0, 22.5, 0, 2.6, 1.6, 2.2, .55]] },
  beast: { size: [18, 26, 34], burner: 0, frames: 48, cols: 6, warm: 26, buoyancy: 105, cool: 1.75, swirl: 13, flicker: .9, soot: .5, gust: 12, seed: 67,
    body: [[0, 9, 1, 2.9, 2.8, 9.5, .85], [-2, 3.5, -6, 1, 3.5, 1.2, .8], [2, 3.5, -6, 1, 3.5, 1.2, .8], [-2, 3.5, 8, 1, 3.5, 1.2, .8], [2, 3.5, 8, 1, 3.5, 1.2, .8], [0, 12, -10, 1.8, 2, 2, .5]] },
  // A fireball going off: once, not a loop.
  burst: { size: [26, 26, 26], burner: 2.7, frames: 28, cols: 7, warm: 0, buoyancy: 95, cool: 1.55, swirl: 26, flicker: .8, soot: 1.1, gust: 0, expand: 34, seed: 41, once: true },
};

/** Small deterministic noise, so a bake always gives the same fire. */
export function random(seed) { let a = seed >>> 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/** One grid of burning gas. `step(dt)` advances it; `heat` and `soot` are the fields to draw, x fastest, then y, then z. */
export function createFluid(kind, rng = random(kind.seed)) {
  // A sheet without edges carries one ghost column round itself, a copy of the opposite side.
  const pad = kind.wrap ? 2 : 0, NX = kind.size[0] + pad, NY = kind.size[1], NZ = kind.size[2] + pad, SY = NX, SZ = NX * NY, N = NX * NY * NZ;
  const make = () => new Float32Array(N);
  let u = make(), v = make(), w = make(), heat = make(), soot = make();
  let u2 = make(), v2 = make(), w2 = make(), heat2 = make(), soot2 = make();
  const p = make(), div = make(), cx = make(), cy = make(), cz = make(), mag = make();
  const CX = (NX - 1) / 2, CZ = (NZ - 1) / 2;
  let time = 0;
  function wrapSides(f) {
    for (let z = 0; z < NZ; z++) for (let y = 0; y < NY; y++) { const a = y * SY + z * SZ; f[a] = f[a + NX - 2]; f[a + NX - 1] = f[a + 1]; }
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) { const a = x + y * SY; f[a] = f[a + (NZ - 2) * SZ]; f[a + (NZ - 1) * SZ] = f[a + SZ]; }
  }
  // The bed: a handful of hot spots that wander and swell, so the fire breathes unevenly.
  const spots = Array.from({ length: Math.max(1, Math.round(kind.burner * 1.3)) }, (_, i) => ({ a: rng() * 6.283, r: i ? Math.sqrt(rng()) * kind.burner * .72 : 0, w: (rng() - .5) * 1.6, p: rng() * 6.283, f: 2.2 + rng() * 5, s: .55 + rng() * .5 }));

  function ignite() {
    // One-shot: a knot of hot gas, lumpy, that blows itself apart (project() lets it expand).
    const R = kind.burner, cY = NY * .3, lumps = Array.from({ length: 13 }, () => { const a = rng() * 6.283, b = Math.max(-1, rng() * 1.8 - .7), r = Math.sqrt(1 - Math.min(1, b * b)); return [Math.cos(a) * r, b, Math.sin(a) * r, 1.4 + rng() * 2.6]; });
    const clot = Array.from({ length: 512 }, () => rng());
    for (let z = 0, i = 0; z < NZ; z++) for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++, i++) {
      const dx = x - CX, dy = y - cY, dz = z - CZ, d = Math.hypot(dx, dy, dz) || 1;
      let reach = .55, jet = 0; for (const [ax, ay, az, k] of lumps) { const q = Math.max(0, (dx * ax + dy * ay + dz * az) / d - .72) * k; reach += q; jet += q; }
      if (d > R * reach) continue;
      // Clots of richer and leaner gas, and tongues that shoot ahead of the rest.
      const c = clot[(x >> 1 & 7) + (y >> 1 & 7) * 8 + (z >> 1 & 7) * 64], push = 15 * jet;
      heat[i] = 1.1 + c * .75; soot[i] = .2 + (1 - c) * .5; u[i] = dx / d * push + (c - .5) * 40; v[i] = 26 + dy / d * push; w[i] = dz / d * push + (clot[(c * 511) | 0] - .5) * 40;
    }
  }
  // What burns of a sheet or a body: hot patches that breathe, each voxel of the bed with its share of the nearest ones.
  const bed = [];
  if (kind.wrap) {
    const W = NX - 2, D = NZ - 2, tufts = Array.from({ length: 104 }, () => ({ x: rng() * W, z: rng() * D, r: 1.5 + rng() * rng() * 2.4, k: .42 + rng() * .7, p: rng() * 6.283, f: 1.6 + rng() * 4.5 }));
    for (let z = 1; z < NZ - 1; z++) for (let x = 1; x < NX - 1; x++) {
      const near = tufts.map(t => { let dx = Math.abs(x - 1 - t.x), dz = Math.abs(z - 1 - t.z); dx = Math.min(dx, W - dx); dz = Math.min(dz, D - dz); return [t, Math.exp(-(dx * dx + dz * dz) / (t.r * t.r)) * t.k]; }).filter(n => n[1] > .04);
      for (let y = 0; y < 3; y++) bed.push({ i: x + y * SY + z * SZ, near, base: 0, k: 1 - y * .15 });
    }
  } else if (kind.body) {
    const patches = Array.from({ length: 34 }, () => ({ p: rng() * 6.283, f: 1.8 + rng() * 5, x: (rng() - .5) * NX, y: rng() * NY * .75, z: (rng() - .5) * NZ, r: 2 + rng() * 2.4, k: .55 + rng() * .75 }));
    for (let z = 1; z < NZ - 1; z++) for (let y = 0; y < NY - 6; y++) for (let x = 1; x < NX - 1; x++) {
      let k = 0; const dx = x - CX, dz = z - CZ;
      for (const [bx, by, bz, w2, h2, d2, burns] of kind.body) { const out = Math.max(Math.abs(dx - bx) - w2, Math.abs(y - by) - h2, Math.abs(dz - bz) - d2); if (out < 1.3 && out > -.9) k = Math.max(k, burns * Math.min(1, 1.6 - Math.abs(out - .3))); }
      if (k <= 0) continue;
      const near = patches.map(t => [t, Math.exp(-((dx - t.x) ** 2 + (y - t.y) ** 2 + (dz - t.z) ** 2) / (t.r * t.r)) * t.k]).filter(n => n[1] > .04);
      if (near.length) bed.push({ i: x + y * SY + z * SZ, near, base: 0, k });
    }
  }
  function burnBed(dt) {
    for (const b of bed) {
      let k = b.base; for (const [t, w] of b.near) k += w * (1 + kind.flicker * Math.sin(time * t.f + t.p));
      k = Math.min(1.2, k) * b.k * (.94 + rng() * .12);
      if (k > heat[b.i]) heat[b.i] = k;
    }
  }
  function burn(dt) {
    if (bed.length) { burnBed(dt); return; }
    const R = kind.burner, top = kind.smoke ? 2 : Math.max(2, Math.round(R * .42));
    for (const s of spots) s.a += s.w * dt;
    for (let z = 1; z < NZ - 1; z++) for (let x = 1; x < NX - 1; x++) {
      const dx = x - CX, dz = z - CZ, d = Math.hypot(dx, dz);
      if (d > R + .6) continue;
      let k = 0;
      for (const s of spots) {
        const sx = Math.cos(s.a) * s.r, sz = Math.sin(s.a) * s.r, q = (dx - sx) ** 2 + (dz - sz) ** 2, size = R * .42 + .7;
        k += Math.exp(-q / (size * size)) * s.s * (1 + kind.flicker * Math.sin(time * s.f + s.p));
      }
      k = Math.min(1.25, k * 1.25) * Math.min(1, (R + .6 - d) * .8);
      if (k <= .05) continue;
      for (let y = 0; y < top; y++) {
        const i = x + y * SY + z * SZ, h = k * (1 - y / top * .4) * (.95 + rng() * .1);
        // Smoke leaves a fire in puffs, one rolling over the next.
        if (kind.smoke) { const puff = Math.max(0, Math.sin(time * 4.4) + .55 * Math.sin(time * 2.7 + 1)) * (1 + .5 * Math.sin(dx * 1.3 + time * 3) * Math.sin(dz * 1.1 - time * 2)); soot[i] = Math.min(1.4, soot[i] + h * puff * kind.soot * dt); heat[i] = Math.max(heat[i], h * puff * .7); }
        else heat[i] = Math.max(heat[i], h);
        // Air drawn in along the ground toward the middle of the bed: it feeds the fire and necks the tongues.
        u[i] -= dx * 5 * dt; w[i] -= dz * 5 * dt;
      }
    }
  }
  function forces(dt) {
    // Curl of the velocity and vorticity confinement: gives back the small rolls a coarse grid loses.
    for (let z = 1; z < NZ - 1; z++) for (let y = 1; y < NY - 1; y++) for (let x = 1, i = x + y * SY + z * SZ; x < NX - 1; x++, i++) {
      const a = (w[i + SY] - w[i - SY] - v[i + SZ] + v[i - SZ]) * .5, b = (u[i + SZ] - u[i - SZ] - w[i + 1] + w[i - 1]) * .5, c = (v[i + 1] - v[i - 1] - u[i + SY] + u[i - SY]) * .5;
      cx[i] = a; cy[i] = b; cz[i] = c; mag[i] = Math.sqrt(a * a + b * b + c * c);
    }
    if (kind.wrap) wrapSides(mag);
    const loft = kind.once ? .3 : -.06, E = kind.swirl * dt, B = kind.buoyancy * dt, gx = Math.sin(time * 1.9) * Math.sin(time * .83 + 1) * kind.gust * dt, gz = Math.cos(time * 1.57) * Math.sin(time * 1.13) * kind.gust * dt;
    for (let z = 1; z < NZ - 1; z++) for (let y = 1; y < NY - 1; y++) for (let x = 1, i = x + y * SY + z * SZ; x < NX - 1; x++, i++) {
      let nx = mag[i + 1] - mag[i - 1], ny = mag[i + SY] - mag[i - SY], nz = mag[i + SZ] - mag[i - SZ];
      const l = E / (Math.sqrt(nx * nx + ny * ny + nz * nz) + 1e-4), lift = y / NY; nx *= l; ny *= l; nz *= l;
      u[i] += ny * cz[i] - nz * cy[i] + gx * lift; v[i] += nz * cx[i] - nx * cz[i] + (heat[i] + soot[i] * loft) * B; w[i] += nx * cy[i] - ny * cx[i] + gz * lift;
    }
  }
  /** Divergence-free: red-black relaxation of the pressure, then its gradient taken away. The floor is solid. */
  function project(iterations = 9) {
    if (kind.wrap) for (const f of [u, v, w]) wrapSides(f);
    // Burning gas takes more room than cold: what makes a fireball a ball.
    const swell = kind.expand ? kind.expand * Math.exp(-time * 13) : 0;
    for (let z = 1; z < NZ - 1; z++) for (let y = 0; y < NY - 1; y++) for (let x = 1, i = x + y * SY + z * SZ; x < NX - 1; x++, i++)
      div[i] = -.5 * (u[i + 1] - u[i - 1] + v[i + SY] - (y ? v[i - SY] : -v[i]) + w[i + SZ] - w[i - SZ]) + swell * Math.min(1, heat[i]);
    p.fill(0);
    for (let n = 0; n < iterations * 2; n++) { if (kind.wrap) wrapSides(p); for (let z = 1; z < NZ - 1; z++) for (let y = 0; y < NY - 1; y++) for (let x = 1 + ((y + z + n) & 1), i = x + y * SY + z * SZ; x < NX - 1; x += 2, i += 2) {
      const q = (div[i] + p[i + 1] + p[i - 1] + p[i + SY] + (y ? p[i - SY] : p[i]) + p[i + SZ] + p[i - SZ]) / 6;
      p[i] += (q - p[i]) * 1.5;
    } }
    if (kind.wrap) wrapSides(p);
    for (let z = 1; z < NZ - 1; z++) for (let y = 0; y < NY - 1; y++) for (let x = 1, i = x + y * SY + z * SZ; x < NX - 1; x++, i++) {
      u[i] -= .5 * (p[i + 1] - p[i - 1]); v[i] = y ? v[i] - .5 * (p[i + SY] - p[i - SY]) : 0; w[i] -= .5 * (p[i + SZ] - p[i - SZ]);
    }
    // Sides and top are open air: what flows at the edge flows on through it, so the column draws fresh air all the way up.
    if (kind.wrap) for (const f of [u, v, w]) wrapSides(f);
    else {
    for (let z = 0; z < NZ; z++) for (let y = 0; y < NY; y++) { const a = y * SY + z * SZ, b = a + NX - 1; for (const f of [u, v, w]) { f[a] = f[a + 1]; f[b] = f[b - 1]; } }
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) { const a = x + y * SY, b = a + (NZ - 1) * SZ; for (const f of [u, v, w]) { f[a] = f[a + SZ]; f[b] = f[b - SZ]; } }
    }
    for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) { const a = x + z * SZ + (NY - 1) * SY; for (const f of [u, v, w]) f[a] = f[a - SY]; }
  }
  /** Everything rides along with the gas (semi-Lagrangian), then cools and thins. */
  function advect(dt) {
    const drag = Math.exp(-dt * (kind.once ? 2.6 : .6)), draft = kind.draft || 0, hx = NX - 1.001, hy = NY - 1.001, hz = NZ - 1.001;
    for (let z = 0, i = 0; z < NZ; z++) for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++, i++) {
      let px = x - u[i] * dt, py = y - (v[i] + draft) * dt, pz = z - w[i] * dt;
      if (kind.wrap) { px = (px - 1 + (NX - 2) * 4) % (NX - 2) + 1; pz = (pz - 1 + (NZ - 2) * 4) % (NZ - 2) + 1; }
      px = px < 0 ? 0 : px > hx ? hx : px; py = py < 0 ? 0 : py > hy ? hy : py; pz = pz < 0 ? 0 : pz > hz ? hz : pz;
      const x0 = px | 0, y0 = py | 0, z0 = pz | 0, fx = px - x0, fy = py - y0, fz = pz - z0, a = x0 + y0 * SY + z0 * SZ;
      const gx = 1 - fx, gy = 1 - fy, gz = 1 - fz;
      const c0 = gx * gy * gz, c1 = fx * gy * gz, c2 = gx * fy * gz, c3 = fx * fy * gz, c4 = gx * gy * fz, c5 = fx * gy * fz, c6 = gx * fy * fz, c7 = fx * fy * fz;
      const b = a + SY, c = a + SZ, d = c + SY;
      u2[i] = (u[a] * c0 + u[a + 1] * c1 + u[b] * c2 + u[b + 1] * c3 + u[c] * c4 + u[c + 1] * c5 + u[d] * c6 + u[d + 1] * c7) * drag;
      v2[i] = (v[a] * c0 + v[a + 1] * c1 + v[b] * c2 + v[b + 1] * c3 + v[c] * c4 + v[c + 1] * c5 + v[d] * c6 + v[d + 1] * c7) * drag;
      w2[i] = (w[a] * c0 + w[a + 1] * c1 + w[b] * c2 + w[b + 1] * c3 + w[c] * c4 + w[c + 1] * c5 + w[d] * c6 + w[d + 1] * c7) * drag;
      let h = heat[a] * c0 + heat[a + 1] * c1 + heat[b] * c2 + heat[b + 1] * c3 + heat[c] * c4 + heat[c + 1] * c5 + heat[d] * c6 + heat[d + 1] * c7;
      let s = soot[a] * c0 + soot[a + 1] * c1 + soot[b] * c2 + soot[b + 1] * c3 + soot[c] * c4 + soot[c + 1] * c5 + soot[d] * c6 + soot[d + 1] * c7;
      // Flames lose heat steadily and give off soot where they go dark.
      const before = h; h -= kind.cool * dt * (.35 + .65 * h); if (h < 0) h = 0;
      if (!kind.smoke) s += (before - h) * kind.soot * (h < .45 ? 1 : .2);
      s *= 1 - dt * (kind.smoke ? .16 : kind.once ? .9 : 1.5);
      // Under the lid of the sheet the last tongues thin out, or a great fire would be cut off level.
      if (kind.wrap && y > NY * .55) h = Math.max(0, h - dt * (y / NY - .55) * 7);
      if (kind.once) {
        // A fireball tears itself into rags as it cools: cold air eats in from all sides, unevenly, and most of all near the edge of the grid.
        const q = Math.sin(x * .83 + time * 5) * Math.sin(y * .77 - time * 11 + z * .3) * Math.sin(z * .91 - time * 4 + x * .4), edge = Math.max(0, Math.hypot(x - CX, z - CZ) / (NX * .5) - .62);
        h = Math.max(0, h - dt * (Math.max(0, q + .12) * 3.6 * Math.min(1, time * 5) + edge * 9));
      }
      // Open sides and top: whatever reaches them is gone, so nothing piles up at a wall of the grid.
      if (y === NY - 1 || !kind.wrap && (x === 0 || z === 0 || x === NX - 1 || z === NZ - 1)) h = s = 0;
      heat2[i] = h; soot2[i] = s;
    }
    [u, u2] = [u2, u]; [v, v2] = [v2, v]; [w, w2] = [w2, w]; [heat, heat2] = [heat2, heat]; [soot, soot2] = [soot2, soot];
  }
  if (kind.once) ignite();
  return {
    size: kind.size, pad: pad / 2, stride: [1, SY, SZ],
    get heat() { return heat; }, get soot() { return soot; }, get rise() { return v; },
    step(dt) { time += dt; if (!kind.once) burn(dt); forces(dt); project(); advect(dt); },
    /** Mean |divergence| left after the last step (a test hook). */
    divergence() { let sum = 0, n = 0; for (let z = 2; z < NZ - 2; z++) for (let y = 2; y < NY - 2; y++) for (let x = 2; x < NX - 2; x++) { const i = x + y * SY + z * SZ; sum += Math.abs(u[i + 1] - u[i - 1] + v[i + SY] - v[i - SY] + w[i + SZ] - w[i - SZ]) * .5; n++; } return sum / n; },
  };
}

/** Atlas of a kind: its frames side by side (cols × rows) in one 3D texture. */
export const atlasSize = kind => [kind.size[0] * kind.cols, kind.size[1] * Math.ceil(kind.frames / kind.cols), kind.size[2]];

/**
 * Simulates a kind and returns its loop as bytes for a 3D texture: two channels (heat, soot) per voxel, frames laid out
 * by `atlasSize`. The end of a loop is faded into its beginning, so it has no seam.
 */
export function bakeFlame(kind) {
  const [NX, NY, NZ] = kind.size, N = NX * NY * NZ, F = kind.frames, blend = kind.once ? 0 : 12, dt = 1 / FLAME_FPS, sub = 2;
  const fluid = createFluid(kind), record = [], [, SY, SZ] = fluid.stride, G = fluid.pad;
  for (let n = 0; n < kind.warm * sub; n++) fluid.step(dt / sub);
  for (let f = 0; f < F + blend; f++) { for (let n = 0; n < sub; n++) fluid.step(dt / sub); record.push([Float32Array.from(fluid.heat), Float32Array.from(fluid.soot)]); }
  const [AX, AY] = atlasSize(kind), data = new Uint8Array(AX * AY * NZ * 2);
  const byte = x => x <= 0 ? 0 : x >= 1 ? 255 : Math.round(x * 255);
  for (let f = 0; f < F; f++) {
    const [heat, soot] = record[f], [heatB, sootB] = f < blend ? record[F + f] : record[f], k = f < blend ? f / blend : 1;
    // Faded frames keep their brightness: the weights are lifted a little round the middle.
    const lift = 1 + .45 * Math.sin(Math.PI * k), ox = (f % kind.cols) * NX, oy = Math.floor(f / kind.cols) * NY;
    for (let n = 0; n < N; n++) {
      const x = n % NX, y = Math.floor(n / NX) % NY, z = Math.floor(n / (NX * NY)), i = x + G + y * SY + (z + G) * SZ, o = ((z * AY + oy + y) * AX + ox + x) * 2;
      data[o] = byte((heat[i] * k + heatB[i] * (1 - k)) * (f < blend ? lift : 1)); data[o + 1] = byte((soot[i] * k + sootB[i] * (1 - k)) * (f < blend ? lift : 1));
    }
  }
  return data;
}
