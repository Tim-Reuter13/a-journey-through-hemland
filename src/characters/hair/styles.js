// Hair in blocks: every style is a cap that sits on the head and a few thick locks that hang from it, each a short chain of
// boxes in whole texels. The single strands are drawn as pixels on those blocks (the shader in hair.js); the cap and the roots
// are held, only what hangs free moves (physics.js). Few, big and square, like everything else in Hemland.
//
// Pixels are texels (1/16 m); the head is x ±3.5, y −0.5 … 6.5, z ±3.5 about its pivot, the face looks to −z.
// A lock: { p: [x, y, z, …] rest nodes, n: which way its flat side faces, w, t: width and thickness, shade, pin: how many nodes
// are held, k: [first, last] how strongly the free nodes are drawn back to rest per 1/60 s, taper: how much it narrows, link: a plait }.
// Pure: no three.js (tests/hair.test.js).

const R = 3.5, TOP = 6.5;
export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hash = text => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const mirror = [-1, 1];

function sketch(id, { seed = 0, flat = false } = {}) {
  const random = rng(hash(id) + seed * 7919), strands = [], solids = [], between = (a, b) => a + (b - a) * random();
  const add = s => { strands.push({ w: 2, t: 1, shade: between(.9, 1.08), pin: 2, k: [.4, .1], ...s }); return strands.at(-1); };
  /** A held block: [centre], [size], shade or colour name. */
  const solid = (c, s, tone = 1) => solids.push({ c, s, ...(typeof tone === 'string' ? { metal: tone } : { shade: tone }) });
  /** The same between two corners. */
  const block = (a, b, tone) => solid(a.map((v, i) => (v + b[i]) / 2), a.map((v, i) => Math.abs(b[i] - v)), tone);
  /**
   * The cap: hair lying on the head. g: how thick it lies; front, side, back: how far down it reaches (undefined: bare);
   * from: where on the side the hair begins behind the brow; crown: height of a second, smaller layer that rounds the top.
   */
  const cap = ({ g = .7, front, side = 3, back = 1.5, from = -2.6, crown = .7, tone = 1 } = {}) => {
    const o = R + g, top = TOP + (flat ? .15 : g);
    block([-o, TOP - .3, -o], [o, top, o], tone);
    if (!flat && crown) block([-R + .5, top, -R + .7], [R - .5, top + crown, R - .3], tone * 1.04);
    block([-o, back, R - .2], [o, TOP, o], tone);
    for (const m of mirror) block([m * (R - .2), side, from], [m * o, TOP, o - .01], tone * .97);
    if (front !== undefined) block([-o, front, -o], [o, TOP, -R + .1], tone);
  };
  /**
   * A lock that hangs down one face of the head. face: 'b' back, 'l' / 'r' sides, 'f' brow; u: where along that face; from … to: heights.
   * g: how far its inner side lies off the skin; out: how far it stands off at its end; along: how far it slants.
   */
  const hang = (face, u, from, to, { g = .5, t = 1, w = 2, out = 0, along = 0, seg = 2.8, ...rest } = {}) => {
    const n = Math.max(1, Math.round((from - to) / seg)), off = R + g + t / 2, p = [];
    for (let i = 0; i <= n; i++) { const k = i / n, o = off + out * k * k, a = u + along * k, y = from + (to - from) * k; p.push(...(face === 'b' ? [a, y, o] : face === 'f' ? [a, y, -o] : [face === 'r' ? o : -o, y, a])); }
    return add({ p, n: face === 'b' ? [0, 0, 1] : face === 'f' ? [0, 0, -1] : [face === 'r' ? 1 : -1, 0, 0], w, t, taper: .15, ...rest });
  };
  const sides = (u, from, to, o) => { for (const f of ['l', 'r']) hang(f, u, from, to + between(-.25, .25), o); };
  /** A tuft that stands on the hair: one slanted block, held. */
  const tuft = ([x, y, z], [dx, dy, dz], l, w = 2, t = 1.4, rest = {}) => add({ p: [x, y, z, x + dx * l, y + dy * l, z + dz * l], n: [0, dz ? .6 : 1, -1], w, t, pin: 9, taper: .3, shade: between(1, 1.14), ...rest });
  /** A free course: any points. */
  const lock = (p, n, rest) => add({ p, n, ...rest });
  return { random, between, add, solid, block, cap, hang, sides, tuft, lock, strands, solids, flat };
}
/** A plait: thick links that lean left and right, a tie and a loose end. */
const plait = (s, p, n, { w = 2.2, tie = 'brass', k = [.2, .05], pin = 1, tuft = true } = {}) => s.lock(p, n, { link: true, w, t: w * .8, tie, k, pin, tuft });
const chain = (x, y, z, length, step, [dx = 0, dz = 0] = []) => { const p = [], n = Math.round(length / step); for (let i = 0; i <= n; i++) p.push(x + dx * i / n, y - step * i, z + dz * i / n); return p; };
/** Hair combed back tight, with a widow's peak of blocks over the brow. */
const combed = (s, o = {}) => { s.cap({ g: .5, front: 5.6, side: 2.6, back: 1.4, from: -3.2, crown: .5, ...o }); s.block([-1.6, 5.1, -4.05], [1.6, 5.8, -3.4], .94); };
/** A lock that came loose at the temple. */
const wisp = (s, m, end) => s.hang('f', m * 3.1, 5.9, end, { w: 1.1, t: .9, g: .35, pin: 1, k: [.3, .08], taper: .3 });

const STYLES = {
  short(s) {
    s.cap({ g: .7, front: 5.4, side: 3, back: 1.6, from: -3 });
    // A fringe in three steps and a crown brushed to one side.
    s.block([-4.35, 4.7, -4.35], [-1.7, 6.2, -3.6], .95); s.block([-1.7, 5, -4.5], [1, 6.6, -3.6], 1.05); s.block([1, 5.2, -4.3], [4.3, 6.4, -3.6], .98);
    for (const m of mirror) s.block([m * 3.6, 2.2, .6], [m * 4.3, 3.4, 3.2], .92);
    s.block([-2.6, .8, 3.6], [2.6, 2, 4.2], .92);
    if (!s.flat) { s.tuft([-2, 7.4, -2.6], [.45, .35, .4], 3, 2.4); s.tuft([1, 7.3, -2.2], [.4, .4, .5], 3, 2.4); s.tuft([-1, 7.6, .6], [.5, .3, .5], 3, 2.6); s.tuft([1.9, 7.3, 1.2], [.35, .1, .6], 2.6, 2.2); }
  },
  tousled(s) {
    s.cap({ g: .8, front: 5.6, side: 2.6, back: .8, from: -3 });
    s.hang('f', -2.9, 6.6, 4.6, { w: 2.3, t: 1.1, g: .5, out: .4, along: -.2, pin: 9 }); s.hang('f', -.5, 6.9, 5, { w: 2.5, t: 1.2, g: .6, out: .5, along: .2, pin: 9 }); s.hang('f', 2.4, 6.6, 4.8, { w: 2.6, t: 1.1, g: .5, out: .4, along: .3, pin: 9 });
    s.sides(-2.4, 5, 1.4, { w: 2.1, out: .8, g: .7, k: [.5, .2] }); s.sides(0, 5.2, 2.1, { w: 2.2, out: 1, g: .8, k: [.5, .2] }); s.sides(2.5, 5, .7, { w: 2.3, out: .9, g: .7, k: [.5, .2] });
    for (const [u, end] of [[-3, .1], [-1, -1], [1.1, -.3], [3.1, .3]]) s.hang('b', u, 5, end, { w: 2.2, out: .9, g: .8, k: [.4, .14] });
    // Spikes that stand every which way: few, thick, each with its own direction.
    if (!s.flat) for (const [x, z, dx, dy, dz, l] of [[-2.4, -2.2, -.5, .5, -.5, 2.6], [-.2, -2.6, .3, .6, -.55, 2.8], [2.3, -2.2, .45, .45, -.5, 2.5], [-2.6, .6, -.75, .45, .1, 2.6], [.2, 0, .25, .8, -.2, 2.9], [2.7, .8, .75, .4, .2, 2.5], [-1.4, 2.6, -.3, .65, .65, 3.2], [1.6, 2.7, .35, .6, .7, 3.4]])
      s.tuft([x, 6.8, z], [dx, dy, dz], l, 2.2, 1.7, { taper: .5 });
  },
  long(s) {
    s.cap({ g: .7, side: .2, back: -.4, from: -2.2, crown: .6 });
    // Parted in the middle: two brow blocks that open to the sides, two locks before the shoulders, a curtain down the back.
    for (const m of mirror) { s.block([m * .1, 5.9, -4.3], [m * 2.4, 7.3, -3.4], 1.05); s.block([m * 2.2, 4.4, -4.3], [m * 4.25, 6.9, -3.2], .98); }
    for (const m of mirror) s.hang('f', m * 3.35, 4.6, -4.6 + s.between(-.5, .5), { w: 1.8, t: 1.2, g: -.15, out: .5, along: m * .3, pin: 2, k: [.3, .07] });
    for (const [u, end] of [[-3.1, -5.4], [-1.05, -7], [1.05, -6.4], [3.1, -5.8]]) s.hang('b', u, 5.4, end, { w: 2.15, t: 1.3, g: .55, out: .5, pin: 3, seg: 2.5, k: [.25, .05] });
    s.hang('b', 0, 3, -5, { w: 5.6, t: .8, g: .1, pin: 2, seg: 2.7, k: [.3, .08], shade: .72 });
  },
  bob(s) {
    s.cap({ g: .8, front: 5.3, side: .4, back: .2, from: -2.7, crown: .7 });
    s.block([-4.45, 4.8, -4.45], [4.45, 5.7, -3.5], .96);
    // The hem: a row of short square locks that turn in under the jaw.
    for (const u of [-1.9, .5, 2.9]) s.sides(u, 2.6, -1.1, { w: 2.35, t: 1.1, g: .45, out: .1, pin: 2, seg: 1.9, k: [.5, .2], taper: 0 });
    for (const u of [-3.3, -1.1, 1.1, 3.3]) s.hang('b', u, 2.6, -1.4 + s.between(-.2, .2), { w: 2.2, t: 1.1, g: .5, out: .1, pin: 2, seg: 2, k: [.5, .2], taper: 0 });
  },
  mane(s) {
    s.cap({ g: 1, front: 5.6, side: .8, back: 0, from: -2.8, crown: .9 });
    s.hang('f', -2.4, 6.6, 4.7, { w: 2.6, t: 1.2, g: .7, out: .6, along: -.6, pin: 9 }); s.hang('f', 1.2, 6.8, 4.9, { w: 2.8, t: 1.2, g: .7, out: .5, along: .7, pin: 9 });
    for (const m of mirror) s.hang('f', m * 3.8, 5.6, -3.4 + s.between(-.6, .6), { w: 2.1, t: 1.5, g: 0, out: .9, along: m * .7, pin: 2, k: [.3, .08] });
    s.sides(-.4, 5, -.7, { w: 2.8, t: 1.5, g: .7, out: 1.1, k: [.35, .12] }); s.sides(2.6, 5, -1.6, { w: 2.8, t: 1.5, g: .7, out: 1.1, k: [.3, .1] });
    for (const [u, end] of [[-3.2, -4.4], [-1.1, -6.4], [1.2, -5.6], [3.3, -4.8]]) s.hang('b', u, 5.4, end, { w: 2.5, t: 1.6, g: .7, out: 1.3, pin: 2, seg: 2.7, k: [.25, .06], taper: .3 });
    s.hang('b', 0, 3, -3.6, { w: 6, t: 1, g: .2, pin: 2, k: [.3, .1], shade: .72 });
    if (!s.flat) for (const [x, z, dx, dy, dz, l] of [[-2.6, -1, -.5, .22, .7, 3], [2.6, -.8, .5, .2, .7, 3.1], [-2, 2, -.4, .1, .8, 3], [2, 2.2, .4, .12, .8, 3], [0, -.6, .1, .3, .8, 3.4]]) s.tuft([x, 7.8, z], [dx, dy, dz], l, 2.5, 1.7, { taper: .4 });
  },
  undercut(s) {
    // Shorn sides, a square crest thrown back over the crown in three steps.
    const f = 3.62; s.block([-f, TOP - .2, -f], [f, TOP + .12, f], .6); s.block([-f, 2.6, 3.3], [f, TOP, f], .6); for (const m of mirror) s.block([m * 3.3, 2.8, -2.6], [m * f, TOP, f], .6);
    const h = s.flat ? .25 : 1;
    s.block([-2.6, TOP, -4.3], [2.6, TOP + 1.9 * h, -1.4], 1.06); s.block([-2.6, 5.7, -4.3], [1, TOP, -3.5], .96); s.block([-2.45, TOP, -1.5], [2.45, TOP + 1.5 * h, 1.6], .98); s.block([-2.3, TOP - .4, 1.5], [2.3, TOP + 1 * h, 4.2], 1.02);
    if (!s.flat) { s.tuft([-1.3, 7.8, -3.4], [-.1, .35, .8], 2.8, 2.2, 1.3); s.tuft([1.3, 7.7, -3], [.12, .3, .85], 3, 2.2, 1.3); }
    for (const [u, end] of [[-1.3, 1.6], [1.2, 2.3]]) s.hang('b', u, 6, end, { w: 2.2, t: 1.2, g: .5, out: .4, pin: 1, seg: 2.2, k: [.4, .14], taper: .3 });
  },
  ponytail(s) {
    combed(s); s.block([-1.2, 4, 3.8], [1.2, 6.2, 5.2], 'leather');
    // One thick tail in a bow, a thinner lock over it to either side.
    const tail = (x, l, w, t, z) => s.lock([x * .4, 5.3, 4.8, x * .7, 5.2, 6.4 + z, x, 5.1 - l * .33, 7 + z, x, 5.1 - l * .68, 6.6 + z, x * .9, 5.1 - l, 6 + z], [0, .4, 1], { w, t, pin: 1, k: [.3, .06], taper: .35 });
    tail(0, 9.5, 2.6, 2.2, 0); tail(-1.2, 7.4, 1.5, 1.5, .1); tail(1.3, 8.2, 1.4, 1.5, -.1);
    wisp(s, -1, 2.4); wisp(s, 1, 1.4);
  },
  bun(s) {
    combed(s, { back: 1.8 });
    s.block([-1.8, 5.3, 3.8], [1.8, 8.6, 6.4], 1.02); s.block([-2.3, 5.9, 4.3], [2.3, 8, 5.9], .92); s.block([-1.1, 6.2, 6.2], [1.1, 7.8, 6.9], 1.12);
    s.block([-3.6, 7, 4.9], [3.6, 7.5, 5.4], 'wood');
    wisp(s, -1, 1.2); wisp(s, 1, 2.2); s.hang('b', 1.6, 2, -1.2, { w: 1.2, t: .9, g: .3, pin: 1, seg: 1.6, k: [.3, .08], taper: .3 });
  },
  braid(s) {
    combed(s, { back: .8 }); s.block([-1.5, .6, 3.8], [1.5, 2.6, 5.2], .95);
    plait(s, chain(0, 1.6, 5.1, 10.8, 1.8, [0, .3]), [0, 0, 1], { w: 2.5 });
    wisp(s, -1, 1.8); wisp(s, 1, 2.8);
  },
  warrior(s) {
    combed(s, { side: 3.2, back: .4 });
    // A raised strip from brow to nape, a braid with a bead at each temple, square locks on the neck.
    if (!s.flat) { s.block([-1.3, 7, -4], [1.3, 8.1, -.6], 1.08); s.block([-1.2, 7, -.7], [1.2, 7.8, 3.6], 1); }
    for (const m of mirror) plait(s, chain(m * 4.5, 5, -2, 8.5, 1.7, [m * .15, -.3]), [m, 0, 0], { w: 1.6 });
    s.block([-1.6, 1.4, 3.9], [1.6, 3, 5], 'leather');
    for (const [u, end] of [[-1.5, -3.2], [.1, -4.8], [1.6, -3.8]]) s.hang('b', u, 1.8, end, { w: 1.7, t: 1.3, g: .4, out: .4, pin: 1, seg: 2.2, k: [.3, .07], taper: .3 });
  },
  shaved() {},
};

// ── Beards: they frame the mouth (x ±1.5, y 0.5 … 2.5) and never cover it.
/** Blocks round the jaw: chin, cheeks and sideburns, g thick. */
function jaw(s, { g = .5, chin = -1, cheek = 2.7, burn = 3.6 } = {}) {
  const o = R + g;
  s.block([-o, chin, -o], [o, .5, -R + .2], 1);
  for (const m of mirror) { s.block([m * 1.8, .4, -o + .05], [m * o, cheek, -R + .2], .95); s.block([m * (R - .2), chin + .3, -o + .1], [m * o, cheek, -1.2], .92); s.block([m * (R - .2), cheek - .1, -2.9], [m * (o - .15), burn, -1.5], .88); }
}
function moustache(s, { g = .6, droop = 0, wide = 2.3 } = {}) {
  for (const m of mirror) { s.block([m * .1, 2.55, -R - g - .1], [m * wide, 3.25, -R + .1], 1.08); if (droop) s.block([m * (wide - .9), 2.6 - droop, -R - g], [m * (wide + .1), 2.7, -R + .1], 1); }
}
const FACE = -R - .35;
const chinLock = (s, x, from, end, w, o = {}) => { const n = Math.max(1, Math.round((from - end) / 1.9)), p = []; for (let i = 0; i <= n; i++) { const k = i / n; p.push(x * (1 - k * .2), from + (end - from) * k, FACE - .5 - Math.sin(k * 2.4) * .5); } return s.lock(p, [0, 0, -1], { w, t: 1.1, pin: 1, k: [.45, .16], taper: .3, ...o }); };
const BEARDS = {
  stubble() {},
  short(s) { jaw(s, { g: .4, chin: -1.1 }); moustache(s, { g: .4 }); },
  full(s) {
    jaw(s, { g: .75, chin: -1.6, burn: 4 }); moustache(s, { g: .9, droop: 1, wide: 2.4 });
    for (const [x, end] of [[-2.7, -3.4], [-.95, -5.2], [.95, -4.7], [2.7, -3]]) chinLock(s, x, -.8, end, 1.95);
  },
  moustache(s) { moustache(s, { g: .7, droop: 1.7, wide: 2.5 }); },
  braided(s) { jaw(s, { g: .65, chin: -1.6 }); moustache(s, { g: .8, droop: .8 }); plait(s, chain(0, -1.2, FACE - .7, 5.4, 1.35, [0, .2]), [0, 0, -1], { w: 1.8, k: [.35, .1] }); },
  goatee(s) { s.block([-1.7, -1.2, FACE - .4], [1.7, .5, -R + .1], 1); for (const m of mirror) s.block([m * 1.6, .3, FACE - .2], [m * 2.3, 2.7, -R + .1], .92); moustache(s, { g: .5, wide: 2.3 }); chinLock(s, 0, -.8, -3.4, 2.1, { taper: .45 }); },
  mutton(s) { for (const m of mirror) { s.block([m * 3.3, -.2, -4.2], [m * 4.3, 4.2, -1], 1); s.block([m * 1.9, .2, -4.3], [m * 4.2, 2.9, -3.3], 1.05); s.block([m * 4.1, .4, -3.6], [m * 4.7, 2.6, -1.6], .92); } moustache(s, { g: .7, wide: 2.2 }); },
};

/** Styles whose old modelled part is all there is: shorn heads and stubble stay painted on. */
export const hasStrands = (hair, beard) => (!!hair && hair !== 'shaved') || (!!beard && beard !== 'stubble');
/** The locks and blocks of one head. flat: a hat presses the crown down. */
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
