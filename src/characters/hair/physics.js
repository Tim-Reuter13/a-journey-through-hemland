// The free part of the hair: chains of points in the world (metres), pulled by weight and wind, drawn back to their combed place by
// their stiffness, kept at their length, and kept out of the head and the shoulders.
// Pure: matrices are plain 16-number arrays, column by column (tests/hair.test.js).

const STEP = 1 / 60, GRAVITY = -9.5;

/** strands: styles.js; scale: metres per pixel. */
export function createHairPhysics(strands, scale = 1 / 16) {
  let count = 0; const first = strands.map(s => { const at = count; count += s.p.length / 3; return at; });
  const rest = new Float32Array(count * 3), pull = new Float32Array(count), parent = new Int16Array(count).fill(-1), length = new Float32Array(count), phase = new Float32Array(count);
  strands.forEach((s, j) => {
    const n = s.p.length / 3, free = Math.max(1, n - s.pin);
    for (let i = 0; i < n; i++) {
      const o = first[j] + i;
      for (let c = 0; c < 3; c++) rest[o * 3 + c] = s.p[i * 3 + c] * scale;
      pull[o] = i < s.pin ? 1 : s.k[0] * Math.pow(s.k[1] / s.k[0], free > 1 ? (i - s.pin) / (free - 1) : 1);
      if (i) { parent[o] = o - 1; length[o] = Math.hypot(...[0, 1, 2].map(c => rest[o * 3 + c] - rest[o * 3 - 3 + c])); }
      phase[o] = j * 1.7 + i * .45;
    }
  });
  const pos = new Float32Array(count * 3), old = new Float32Array(count * 3), goal = new Float32Array(count * 3);
  let alive = false, hx = 0, hy = 0, hz = 0, time = 0;
  const place = (out, o, m) => { const x = rest[o], y = rest[o + 1], z = rest[o + 2]; out[o] = m[0] * x + m[4] * y + m[8] * z + m[12]; out[o + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; out[o + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]; };

  /** Pushes a point out of a box: { m, inv: world ↔ box matrices, c: centre, h: half sizes, up: leave by the top where near it }. */
  function leave(o, box) {
    const x = pos[o], y = pos[o + 1], z = pos[o + 2], i = box.inv, c = box.c, h = box.h;
    let a = i[0] * x + i[4] * y + i[8] * z + i[12] - c[0], b = i[1] * x + i[5] * y + i[9] * z + i[13] - c[1], d = i[2] * x + i[6] * y + i[10] * z + i[14] - c[2];
    const px = h[0] - Math.abs(a), py = h[1] - Math.abs(b), pz = h[2] - Math.abs(d);
    if (px <= 0 || py <= 0 || pz <= 0) return false;
    if (b > 0 && py < px && py < pz) b = h[1]; else if (px < pz) a = a < 0 ? -h[0] : h[0]; else d = d < 0 ? -h[2] : h[2];
    a += c[0]; b += c[1]; d += c[2]; const m = box.m;
    pos[o] = m[0] * a + m[4] * b + m[8] * d + m[12]; pos[o + 1] = m[1] * a + m[5] * b + m[9] * d + m[13]; pos[o + 2] = m[2] * a + m[6] * b + m[10] * d + m[14];
    // It drags over what it lies on.
    for (let k = 0; k < 3; k++) old[o + k] += (pos[o + k] - old[o + k]) * .35;
    return true;
  }
  function step(head, boxes, wind, sx) {
    time += STEP;
    for (let n = 0; n < count; n++) {
      const o = n * 3; place(goal, o, head);
      if (pull[n] >= 1) { for (let c = 0; c < 3; c++) { old[o + c] = pos[o + c]; pos[o + c] = goal[o + c]; } continue; }
      const k = pull[n], gust = .55 + .45 * Math.sin(time * 2.3 + phase[n]) + .3 * Math.sin(time * 5.1 + phase[n] * 1.9), loose = 1 - k;
      for (let c = 0; c < 3; c++) {
        const force = c === 1 ? GRAVITY + wind[1] * gust : wind[c] * gust, x = pos[o + c];
        const next = x + (x - old[o + c]) * .915 + force * loose * STEP * STEP;
        old[o + c] = x; pos[o + c] = next + (goal[o + c] - next) * k;
      }
      // Each link keeps its length: the point is set back on its leash.
      const q = parent[n] * 3, L = length[n] * sx;
      let dx = pos[o] - pos[q], dy = pos[o + 1] - pos[q + 1], dz = pos[o + 2] - pos[q + 2]; let l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, f = L / l;
      pos[o] = pos[q] + dx * f; pos[o + 1] = pos[q + 1] + dy * f; pos[o + 2] = pos[q + 2] + dz * f;
      let pushed = false; for (const box of boxes) pushed = leave(o, box) || pushed;
      if (pushed) { dx = pos[o] - pos[q]; dy = pos[o + 1] - pos[q + 1]; dz = pos[o + 2] - pos[q + 2]; l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6; f = L / l; if (f < 1) { pos[o] = pos[q] + dx * f; pos[o + 1] = pos[q + 1] + dy * f; pos[o + 2] = pos[q + 2] + dz * f; } }
    }
  }
  let owed = 0;
  return {
    count, first, pos, rest, pull, length,
    /** head: world matrix of the head bone; scale: how large the character is; wind: metres per second squared. */
    update(dt, head, boxes = [], wind = [0, 0, 0], size = 1) {
      const jump = Math.hypot(head[12] - hx, head[13] - hy, head[14] - hz); hx = head[12]; hy = head[13]; hz = head[14];
      if (!alive || jump > 1.6 || dt > 1) { for (let n = 0; n < count; n++) { place(pos, n * 3, head); } old.set(pos); alive = true; owed = 0; for (let i = 0; i < 24; i++) step(head, boxes, wind, size); old.set(pos); return; }
      owed = Math.min(owed + dt, STEP * 4);
      while (owed >= STEP) { step(head, boxes, wind, size); owed -= STEP; }
      // What is held rides with the head exactly, also between steps.
      for (let n = 0; n < count; n++) if (pull[n] >= 1) place(pos, n * 3, head);
    },
    reset() { alive = false; },
  };
}
