// Hair in strands: every style is a list of locks, each a chain of small boxes that starts on the scalp, lies over the round
// of the head and falls from its edge. What lies on the scalp is held; what hangs is free (physics.js moves it, hair.js draws it).
// Built in code because each lock needs its own root, course and stiffness.
//
// Pixels are texels (1/16 m); the head is x ±3.5, y −0.5 … 6.5, z ±3.5 about its pivot, the face looks to −z.
// A strand: { p: [x, y, z, …] rest nodes, n: which way its flat side faces, w, t: width and thickness, shade, pin: how many nodes
// are held, k: [first, last] how strongly the free nodes are drawn back to rest per 1/60 s, link: a plait }.
// Pure: no three.js (tests/hair.test.js).

const R = 3.5, TOP = 6.5;
export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hash = text => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

function sketch(id, { seed = 0, flat = false } = {}) {
  const random = rng(hash(id) + seed * 7919), strands = [], solids = [], between = (a, b) => a + (b - a) * random();
  const add = s => { strands.push({ w: 1.35, t: .8, shade: between(.74, 1.2), pin: 2, k: [.6, .2], ...s }); return strands.at(-1); };
  /** A solid piece: the scalp under the locks, ties, beads. [centre], [size], shade or colour name. */
  const solid = (c, s, tone = .74) => solids.push({ c, s, ...(typeof tone === 'string' ? { metal: tone } : { shade: tone }) });
  const scalp = ({ back = .5, side = 2.5, g = .22, front = 5.7, tone = .74 } = {}) => {
    solid([0, TOP + g / 2, 0], [2 * R + g * 2, g, 2 * R + g * 2], tone);
    solid([0, (TOP + back) / 2, R + g / 2], [2 * R + g * 2, TOP - back, g], tone);
    for (const x of [-1, 1]) solid([x * (R + g / 2), (TOP + side) / 2, .35], [g, TOP - side, 2 * R - .5], tone);
    if (front < TOP) solid([0, (TOP + front) / 2, -R - g / 2], [2 * R + g * 2, TOP - front, g], tone);
  };
  /**
   * A lock from a point on the crown over the edge of the head and down to height `end`. `g`: how far off the skin it lies,
   * `flare`: how far it stands out at the end, `wave`: how much it wanders, `held`: how much of the fall is held.
   */
  const drape = ([x0, z0], [dx, dz], end, { g = .55, flare = .5, wave = .25, step = 2.3, held = 0, curl = 0, ...rest } = {}) => {
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const E = R + g, far = Math.min(dx > 0 ? (E - x0) / dx : dx < 0 ? (-E - x0) / dx : 99, dz > 0 ? (E - z0) / dz : dz < 0 ? (-E - z0) / dz : 99);
    const side = Math.abs(x0 + dx * far) >= E - .01 ? [Math.sign(dx), 0] : [0, Math.sign(dz)], dome = flat ? 0 : .55, top = TOP + g * (flat ? .5 : 1), p = [];
    // Over the crown: a little higher in the middle, so the head looks round.
    const tops = far > 2.6 ? [0, .5, 1] : [0, 1];
    for (const k of tops) { const s = Math.max(0, far - .55) * k; p.push(x0 + dx * s, top + dome * (1 - k * k) - (k === 1 ? .15 : 0), z0 + dz * s); }
    const ex = x0 + dx * far, ez = z0 + dz * far, fall = Math.max(.8, top - .7 - end), n = Math.max(1, Math.round(fall / step)), a = random() * 6.28, along = side[0] ? 2 : 0;
    p.push(ex, top - .75, ez);
    for (let i = 1; i <= n; i++) {
      const k = i / n, out = flare * k * k + curl * Math.max(0, k - .55) * 2, sway = Math.sin(a + k * 4.2) * wave * k;
      p.push(ex + side[0] * out + (along === 0 ? sway : 0) + dx * flare * .25 * k, top - .75 - fall * k, ez + side[1] * out + (along === 2 ? sway : 0) + dz * flare * .25 * k);
    }
    return add({ p, n: [side[0], .35, side[1]], pin: tops.length + 1 + Math.round(n * held), ...rest });
  };
  /** A free course: any points. */
  const lock = (p, n, rest) => add({ p, n, ...rest });
  return { random, between, add, solid, scalp, drape, lock, strands, solids, flat };
}
const mirror = [-1, 1];

/** Locks from the crown to all sides: `end(a)` gives the height each falls to, by its angle (0 = brow, π = nape). */
function crown(s, count, end, options = {}, [cx, cz] = [0, .4]) {
  for (let i = 0; i < count; i++) {
    const a = (i + s.between(-.2, .2)) / count * Math.PI * 2, d = [Math.sin(a), -Math.cos(a)], from = s.between(.2, .9), o = typeof options === 'function' ? options(Math.abs(a > Math.PI ? a - 2 * Math.PI : a)) : options;
    if (o) s.drape([cx + d[0] * from, cz + d[1] * from], d, end(Math.abs(a > Math.PI ? a - 2 * Math.PI : a)), o);
  }
}
/** Locks from a parting that runs from brow to crown, falling to both sides, and a fan at the back. */
function parted(s, { x = 0, from = -3.1, to = 1.6, rows = 9, side, back, options = {}, fan = 11 }) {
  for (let i = 0; i < rows; i++) for (const m of mirror) { const z = from + (to - from) * i / (rows - 1); s.drape([x + m * .35, z], [m, .08 + (z + 3) * .05], side(z) + s.between(-.6, .6), { ...options }); }
  for (let i = 0; i < fan; i++) { const a = (i / (fan - 1) - .5) * 2.1; s.drape([x + Math.sin(a) * .7, to + .3], [Math.sin(a), Math.cos(a)], back + s.between(-.8, .8), { ...options }); }
}
/** Hair combed back to one point: everything held, close to the skin. */
function gathered(s, [tx, ty, tz], count = 15) {
  for (let i = 0; i < count; i++) {
    const a = (i / (count - 1) - .5) * 2, x = a * 3.7, top = TOP + .45;
    if (Math.abs(x) < 3) s.lock([x, top - .5, -3.75, x * .96, top + .1, -3, x * .8, top + .35 - Math.abs(x) * .06, .6, x * .55 + tx * .3, top - .5, 3.7, tx + x * .16, ty, tz], [0, 1, .3], { pin: 9, w: 1.3 });
    else for (const m of mirror) { const y = 6.1 - (Math.abs(x) - 3) * 2; s.lock([m * 3.7, y, -3.5, m * 3.95, y + .1, -.6, m * 3.95, y - .1 + (ty - y) * .25, 2, m * 3.3, y + (ty - y) * .5, 3.8, tx + m * .7, ty, tz], [m, 0, .2], { pin: 9, w: 1.05, t: .55 }); }
  }
  // The sides sweep back in fine rows, lower ones from behind the ear, all bending toward the tie.
  for (const m of mirror) for (let i = 0; i < 6; i++) { const y = 2.3 + i * .62, z = -3.3 + Math.max(0, 3.6 - y) * 1.5; s.lock([m * 3.7, y + .2, z, m * 3.92, y + .1, z * .4 + .4, m * 3.85, y + (ty - y) * .2, 2.4, m * 3.2, y + (ty - y) * .45, 3.85, tx + m * .4, y + (ty - y) * .85, tz - .1], [m, 0, .3], { pin: 9, w: .95, t: .5 }); }
  for (const x of [-2.4, -.8, .8, 2.4]) s.lock([x, .8, 3.75, x * .8, 2.6, 4, tx + x * .2, ty - .3, tz - .1], [0, 0, 1], { pin: 9, w: 1.7 });
}
/** A lock that came loose at the temple. */
const wisp = (s, m, l) => s.lock([m * 2.5, TOP + .2, -3.75, m * 3.5, 5.9, -4.1, m * 3.85, 5.9 - l * .4, -4.05, m * 4.05, 5.9 - l * .75, -3.95, m * 3.8, 5.9 - l, -3.9], [m * .7, 0, -.7], { w: .85, t: .65, pin: 2, k: [.2, .035] });
/** A plait: links that cross left and right, a tie and a loose end. */
function plait(s, p, n, { w = 1.7, tie = 'brass', k = [.12, .02], pin = 1, tuft = true } = {}) { return s.lock(p, n, { link: true, w, t: w * .8, tie, k, pin, tuft }); }
const hang = (x, y, z, length, step, [dx = 0, dz = 0] = []) => { const p = [], n = Math.round(length / step); for (let i = 0; i <= n; i++) p.push(x + dx * i / n, y - step * i, z + dz * i / n); return p; };

const STYLES = {
  short(s) {
    s.scalp({ back: 1.6, side: 3.2 });
    crown(s, 27, a => a < .75 ? s.between(5.5, 6) : a < 2.2 ? s.between(3, 3.8) : s.between(1, 1.9), a => ({ g: .5, flare: a < .75 ? .35 : .3, wave: .35, step: 1.8, held: .3, k: [.7, .22] }));
    // The brow and the crown stand up a little.
    if (!s.flat) for (let i = 0; i < 13; i++) { const x = s.between(-3, 3), z = s.between(-3.3, 2.6); s.lock([x, TOP + .4, z, x + s.between(-.5, .5), TOP + 1.15, z + .7, x + s.between(-.9, .9), TOP + 1.25 + s.random() * .5, z + 1.9], [0, 1, 0], { w: 1.2, t: .7, pin: 1, k: [.6, .3] }); }
  },
  tousled(s) {
    s.scalp({ back: 1, side: 2.6 });
    crown(s, 24, a => a < .8 ? s.between(4.4, 5.6) : a < 2.2 ? s.between(1.6, 3.4) : s.between(-1.4, .4), a => ({ g: .6, flare: a < .8 ? .9 : 1.1, wave: 1, step: 1.9, held: 0, k: [.4, .1], w: 1.4 }));
    if (!s.flat) for (let i = 0; i < 24; i++) {
      // Spikes in every direction, longest at the crown.
      const a = s.random() * 6.28, r = s.random() * 3, x = Math.cos(a) * r, z = Math.sin(a) * r, l = s.between(1.8, 3.4) * (1 - r * .1), lean = s.between(.5, 1.1);
      s.lock([x, TOP + .3, z, x + Math.cos(a) * lean * l * .3, TOP + .5 + l * .45, z + Math.sin(a) * lean * l * .3 + .15, x + Math.cos(a) * lean * l * .75, TOP + .55 + l * .72, z + Math.sin(a) * lean * l * .75 + .5], [Math.cos(a), .4, Math.sin(a)], { w: 1.35, t: .85, pin: 1, k: [.45, .16], shade: s.between(.95, 1.18) });
    }
  },
  long(s) {
    s.scalp({ back: -.5, side: .5, front: 6.4 });
    parted(s, { side: z => z < -1.7 ? -5.4 : z < .8 ? -.9 : -5, back: -7.2, rows: 9, fan: 12, options: { g: .55, flare: .7, wave: .55, step: 2.4, k: [.2, .012], w: 1.35 } });
    // A second layer under it: the hair has body when it swings.
    parted(s, { side: z => z < -1.6 ? -3.8 : -.7, back: -5.8, rows: 5, fan: 7, from: -2.2, options: { g: .28, flare: .3, wave: .4, step: 2.6, k: [.2, .02], w: 1.7, shade: s.between(.7, .82) } });
  },
  bob(s) {
    s.scalp({ back: -.5, side: -.2, front: 5.9 });
    crown(s, 30, a => a < .72 ? s.between(5.35, 5.7) : a < 2.2 ? s.between(-1.2, -.6) : s.between(-1.8, -1.1), a => ({ g: .6, flare: a < .72 ? .15 : .75, curl: a < .72 ? 0 : -.8, wave: .12, step: 1.9, held: a < .72 ? 1 : .1, k: [.3, .06], w: 1.35 }));
    crown(s, 12, () => -.4, a => a > .8 && { g: .3, flare: .3, wave: .1, step: 2.4, k: [.3, .08], w: 2, shade: .76 });
  },
  mane(s) {
    s.scalp({ back: -.5, side: -.4, front: 5.8 });
    crown(s, 25, a => a < .6 ? s.between(4.6, 5.6) : a < 1.05 ? s.between(-4.2, -2.6) : a < 2 ? s.between(-1.4, .2) : s.between(-6.6, -4.4), a => ({ g: .8, flare: a < .6 ? .8 : 1.9, wave: 1.25, step: 2.1, k: [.22, .025], w: 1.6, t: 1 }));
    crown(s, 15, a => a < 2 ? -.8 : -3.8, a => a > .9 && { g: .4, flare: 1, wave: .9, step: 2.5, k: [.22, .035], w: 1.9, shade: s.between(.7, .84) });
    if (!s.flat) for (let i = 0; i < 12; i++) { const a = s.random() * 6.28, r = s.between(.4, 3), x = Math.cos(a) * r, z = Math.sin(a) * r; s.lock([x, TOP + .4, z, x * 1.25, TOP + 1.7, z * 1.2 + .3, x * 1.75, TOP + 1.5, z * 1.6 + .8, x * 2, TOP + .7, z * 1.8 + 1], [x, 2, z], { w: 1.6, t: .95, pin: 1, k: [.4, .14] }); }
  },
  undercut(s) {
    // Shorn sides, a long crest thrown back over the crown.
    s.solid([0, TOP + .05, 0], [7.12, .1, 7.12], .62); s.solid([0, 4.5, 3.54], [7.12, 4, .1], .62); for (const m of mirror) s.solid([m * 3.54, 4.5, .3], [.1, 4, 6.4], .62);
    const rise = s.flat ? .1 : 1; s.solid([0, TOP + .5 * rise, .1], [4.7, 1 * rise, 7.2], .7); s.solid([0, 5, 3.9], [4.2, 2.6, .8], .7);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * .86 + s.between(-.12, .12), z = -3.7 + row * 2.1, h = (row === 0 ? 1.7 : 1.35) * rise * s.between(.8, 1.15), end = s.between(-.4, .6);
      const p = [x, TOP - (row ? -.2 : .3), z, x * 1.02, TOP + h * .8, z + .5, x * 1.02, TOP + h, z + 2.2];
      if (row > 0) p.push(x * .95, TOP + .9 * rise, 3.3, x * .9, TOP - .9, 4.5, x * .8, 3.3 + end, 4.8 + s.random() * .4);
      if (row === 2) p.push(x * .7, 1.2 + end, 4.9 + s.random() * .5);
      s.lock(p, [0, 1, .4], { w: 1.15, t: .85, pin: 2, k: [.5, .05] });
    }
  },
  ponytail(s) {
    s.scalp({ back: 1, side: 2.4 }); gathered(s, [0, 5, 4.7]);
    s.solid([0, 5, 4.9], [2, 1.7, 1.2], 'leather');
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4, r = i ? .75 : 0, ox = Math.cos(a) * r, oy = Math.sin(a) * r, l = s.between(8.5, 11.5), n = 5, p = [ox * .5, 5 + oy * .5, 5.2];
      for (let j = 1; j <= n; j++) { const k = j / n; p.push(ox * (1 + k * .7), 5 + oy * .6 - l * k * k * .55 - l * k * .42, 5.6 + Math.sin(k * 2.2) * 1.3 + oy * .4); }
      s.lock(p, [ox, .2, 1 + oy], { w: 1.25, t: 1, pin: 1, k: [.14, .012] });
    }
    for (const m of mirror) wisp(s, m, 6);
  },
  bun(s) {
    s.scalp({ back: 1, side: 2.4 }); gathered(s, [0, 6.6, 4.2]);
    // Coiled round itself, two turns and an end that slipped out.
    for (let turn = 0; turn < 3; turn++) { const r = [1.75, 1.35, .6][turn], y = 6.9 + turn * .75, p = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * 6.4 + turn; p.push(Math.cos(a) * r, y + Math.sin(a) * r * .8 - turn * .15, 4.9 + turn * .62); } s.lock(p, [0, .3, 1], { w: 1.35, t: 1.15, pin: 99, shade: [.92, 1.05, .85][turn] }); }
    s.solid([0, 7.2, 5.1], [2, 1.9, 1.5], .72); s.solid([0, 7.6, 5.6], [5.2, .4, .4], 'wood');
    s.lock([1, 6.2, 5.4, 1.5, 5.2, 6, 1.7, 3.6, 6, 1.6, 2, 5.6], [0, 0, 1], { w: .85, t: .7, pin: 1, k: [.12, .03] });
    for (const m of mirror) wisp(s, m, 5 + s.random() * 2);
  },
  braid(s) {
    s.scalp({ back: .4, side: 2 }); gathered(s, [0, 1.6, 4.4]);
    plait(s, hang(0, 1.8, 4.9, 12, 1.7, [0, .4]), [0, 0, 1], { w: 2 });
    for (const m of mirror) wisp(s, m, 4 + s.random() * 1.5);
  },
  warrior(s) {
    s.scalp({ back: -.3, side: 2.6 }); gathered(s, [0, 2.4, 4.3], 13);
    for (const m of mirror) {
      // Two plaits at each temple, the front one with a heavy bead.
      plait(s, hang(m * 4.35, 4.6, -2.2, 9.4, 1.55, [m * .2, 0]), [m, 0, 0], { w: 1.25 });
      plait(s, hang(m * 4.35, 4, -.5, 7.6, 1.5, [m * .2, 0]), [m, 0, 0], { w: 1.05, tie: 'leather' });
    }
    s.solid([0, 2.4, 4.5], [2.1, 1.3, 1], 'leather');
    for (let i = 0; i < 8; i++) { const x = (i - 3.5) * .5; s.lock([x * .5, 2.2, 4.8, x, .6, 5.5, x * 1.3, -1.6, 5.4, x * 1.4, -3.8 - s.random() * 1.6, 5.1], [0, 0, 1], { w: 1.1, t: .9, pin: 1, k: [.12, .015] }); }
  },
  shaved() {},
};

// ── Beards: they frame the mouth (x ±1.5, y 0.5 … 2.5) and never cover it.
const FACE = -R - .12;
/** Short dense hair along jaw and cheeks. `long(x)`: how far it falls below the jaw. */
function jaw(s, long, { cheeks = true, w = .95, k = [.5, .12], out = .55 } = {}) {
  for (let i = 0; i < 9; i++) { const x = (i - 4) * .84, l = long(Math.abs(x)); for (let row = 0; row < 2; row++) { const y = row ? .35 : -.15, e = l * (row ? .8 : 1), p = [x, y, FACE]; const n = Math.max(1, Math.round((e + .6) / 1.7)); for (let j = 1; j <= n; j++) { const q = j / n; p.push(x * (1 - q * .22) + s.between(-.12, .12), y - (e + .4) * q, FACE - out * Math.sin(q * 2.2) - (row ? .4 : 0)); } s.lock(p, [0, .1, -1], { w, t: .75, pin: 1, k }); } }
  if (cheeks) for (const m of mirror) {
    for (let i = 0; i < 3; i++) s.lock([m * (1.95 + i * .72), 2.6 + i * .25, FACE, m * (1.95 + i * .72), 1.2, FACE - .28, m * (1.85 + i * .68), -.1, FACE - .35], [0, 0, -1], { w: .85, t: .5, pin: 2, k: [.6, .4] });
    for (let i = 0; i < 5; i++) { const z = -3.1 + i * .82, y = 3.6 - Math.max(0, 1 - i) * .6; s.lock([m * 3.62, y, z, m * 3.85, 1.6, z - .1, m * 3.85, -.2 - Math.max(0, 1 - i * .4) * long(3) * .5, z - .2], [m, 0, 0], { w: .95, t: .5, pin: 2, k: [.6, .3] }); }
  }
}
function moustache(s, droop = .6, wide = 2.4) { for (const m of mirror) for (let i = 0; i < 3; i++) s.lock([m * (.12 + i * .1), 3.02 - i * .16, FACE - .1, m * wide * .55, 2.98 - i * .2, FACE - .42, m * (wide - i * .25), 2.72 - i * .2 - droop, FACE - .3], [0, .3, -1], { w: .6, t: .6, pin: 2, k: [.6, .4] }); }
const BEARDS = {
  stubble() {},
  short(s) { jaw(s, () => .8, { out: .3, k: [.7, .5] }); },
  full(s) { jaw(s, x => 4.8 - x * .75 + s.random() * .8, { w: 1.05, k: [.24, .035], out: 1 }); moustache(s, .5); },
  moustache(s) { moustache(s, 1.5, 2.5); },
  braided(s) { jaw(s, x => 1.9 - x * .2, { w: 1.05, out: .7 }); moustache(s, .6); plait(s, hang(0, -.9, FACE - .7, 6, 1.45, [0, .2]), [0, 0, -1], { w: 1.5, k: [.14, .02] }); },
  goatee(s) { for (let i = 0; i < 5; i++) for (let row = 0; row < 2; row++) { const x = (i - 2) * .55, y = row ? .35 : -.1; s.lock([x, y, FACE - row * .2, x * .8, y - 1.3, FACE - .6, x * .4, -2.6 + Math.abs(x) * .7, FACE - .5], [0, 0, -1], { w: .75, t: .65, pin: 1, k: [.35, .08] }); } moustache(s, .3, 2.2); for (const m of mirror) s.lock([m * 1.95, 2.5, FACE - .1, m * 1.9, 1, FACE - .3, m * 1.4, -.2, FACE - .4], [0, 0, -1], { w: .65, t: .5, pin: 9 }); },
  mutton(s) { for (const m of mirror) { for (let i = 0; i < 6; i++) { const z = -3.2 + i * .75; s.lock([m * 3.62, 4.2 - Math.max(0, 1 - i) * .8, z, m * 4, 2, z - .1, m * 4.05, .1 + i * .12, z - .3], [m, 0, 0], { w: 1, t: .6, pin: 2, k: [.6, .3] }); } for (let i = 0; i < 3; i++) s.lock([m * (3.3 - i * .5), 2.9 - i * .1, FACE, m * (3.3 - i * .5), 1.5, FACE - .4, m * (3.2 - i * .45), .2 + i * .3, FACE - .4], [0, 0, -1], { w: .85, t: .55, pin: 2, k: [.6, .4] }); } moustache(s, .4); },
};

/** Styles whose old modelled part is all there is: shorn heads and stubble stay painted on. */
export const hasStrands = (hair, beard) => (!!hair && hair !== 'shaved') || (!!beard && beard !== 'stubble');
/** The strands and solids of one head. flat: a hat presses the crown down. */
export function hairModel(hair, beard, options = {}) {
  const strands = [], solids = [];
  for (const [list, id, tag] of [[STYLES, hair, 'hair'], [BEARDS, beard, 'beard']]) {
    if (!id || !list[id]) continue;
    const s = sketch(`${tag}_${id}`, options); list[id](s);
    for (const strand of s.strands) strands.push({ ...strand, beard: tag === 'beard' }); solids.push(...s.solids);
  }
  return { strands, solids };
}
export const HAIR_STYLES = Object.keys(STYLES), BEARD_STYLES = Object.keys(BEARDS);
