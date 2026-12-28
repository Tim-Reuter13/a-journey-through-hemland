// Schnittstelle zwischen Spielwelt und Menschen-Baustein (../mensch): Hindernisse, Wege, Orte, Schwerter, Wetter.
import * as THREE from 'three';
import { buildSwords } from '../mensch/sword.js';
import { BOUND } from '../mensch/world.js';
import { X0, TORZ, HA } from './schiff.js';
import { DECK } from './rumpf.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const anBord = x => x > 180;
export function baueWelt({ scene, phys, insel, schiff, schwerter }) {
  Object.assign(BOUND, { x0: -1e4, x1: 1e4, z0: -1e4, z1: 1e4 }); const weit = V(1e4, 0, 1e4), tv = V();
  const ding = () => ({ enabled: false, held: null, p: weit.clone(), q: new THREE.Quaternion(), v: V(), w: V(), half: V(0.2, 0.2, 0.2), kind: 'nichts', wake() {}, toWorld: (l, o) => o.copy(weit) });
  const W = { neuland: true, props: [], phys, scene, wind: V(), rain: 0, sunDir: V(0, 1, 0), fades: [], crates: [], heavy: ding(), ball: ding(), bottle: ding(), apples: [], waffen: [], kit: ding(), water: { visible: false }, swords: [], krieg: false,
    spots: { turm: { type: 'climb', pos: weit, H: 1, x: 1e4, zFace: 1e4, hx: 1, hz: 1, yaw: 0, top: weit }, brunnen: { pos: weit, yaw: 0, look: weit, button: weit }, tisch: null, bank: { pos: weit, yaw: 0, seat: weit }, matte: { pos: weit, yaw: 0, enter: weit }, radio: { pos: weit, look: weit, yaw: 0 } } };
  phys.gelaende = (x, z) => anBord(x) ? 0 : insel.hoehe(x, z);
  W.blocked = (x, z, r) => {
    if (anBord(x) && W.unten) { const sx = x - X0; if (!schiff.raum(sx, z, 0.1, r)) return true; if (Math.abs(sx) < 0.66 + r * 0.7 && z > -3.50 + 0.02 && z < -0.35) return true; /* Treppe */ for (const s of phys.bei(x, z)) { if (!s.block || s.c.y + s.half.y < 0.45 || s.c.y - s.half.y > 1.4) continue; if (Math.abs(x - s.c.x) < s.half.x + r * 0.8 && Math.abs(z - s.c.z) < s.half.z + r * 0.8) return true; } return false; }
    if (anBord(x)) { const sx = x - X0; if (!schiff.raum(sx, z, DECK, r)) return true; if (Math.abs(sx) < HA[2] + 0.1 + r && z > HA[0] - r && z < HA[1] + r) return true; for (const s of phys.bei(x, z)) { if (!s.block || s.c.y + s.half.y < DECK + 0.5 || s.c.y - s.half.y > DECK + 1.5) continue; if (Math.abs(x - s.c.x) < s.half.x + r && Math.abs(z - s.c.z) < s.half.z + r) return true; } return false; }
    const y = insel.hoehe(x, z), f = phys.heightAt(x, z, y + 1.2); if (Math.max(y, f) < (W.tief ?? -0.95) || insel.steil(x, z)) return true;
    for (const s of phys.bei(x, z)) { if (!s.block || s.c.y + s.half.y < Math.max(y, f) + 0.3 || s.c.y - s.half.y > y + 1.6) continue; tv.set(x - s.c.x, 0, z - s.c.z).applyQuaternion(s.qi); if (Math.abs(tv.x) < s.half.x + r && Math.abs(tv.z) < s.half.z + r) return true; } return false;
  };
  W.clear = (ax, az, bx, bz, r = 0.24) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2); for (let i = 1; i <= n; i++) { const t = i / n; if (W.blocked(ax + (bx - ax) * t, az + (bz - az) * t, r)) return false; } return true; };
  // Weg: A* auf einem halbmetrigen Ausschnitt um Start und Ziel
  W.path = (a, b) => { W.unten = anBord(a.x) && a.y < 1.2; const r = W.weg(a, b); W.unten = false; return r; };
  W.weg = (a, b) => {
    const goal = [b.x, b.z]; if (W.clear(a.x, a.z, b.x, b.z)) return [goal]; const C = 0.5, x0 = Math.min(a.x, b.x) - 9, z0 = Math.min(a.z, b.z) - 9, NX = Math.min(180, Math.ceil((Math.max(a.x, b.x) + 9 - x0) / C)), NZ = Math.min(180, Math.ceil((Math.max(a.z, b.z) + 9 - z0) / C)), N = NX * NZ, frei = new Int8Array(N).fill(-1), ctr = c => [x0 + (c % NX + 0.5) * C, z0 + (((c / NX) | 0) + 0.5) * C], ok = c => { if (frei[c] < 0) { const [x, z] = ctr(c); frei[c] = W.blocked(x, z, 0.27) ? 0 : 1; } return frei[c]; };
    const nah = p => { const i = Math.floor((p.x - x0) / C), j = Math.floor((p.z - z0) / C); for (let r = 0; r < 6; r++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { if (Math.max(Math.abs(x), Math.abs(y)) !== r) continue; const q = i + x, s = j + y; if (q >= 0 && s >= 0 && q < NX && s < NZ && ok(s * NX + q)) return s * NX + q; } return -1; }; const st = nah(a), gl = nah(b); if (st < 0 || gl < 0) return [goal];
    const G = new Float32Array(N).fill(1e9), von = new Int32Array(N).fill(-1), zu = new Uint8Array(N), H = [[0, st]], gx = gl % NX, gz = (gl / NX) | 0; G[st] = 0; const rein = e => { let i = H.push(e) - 1; while (i && H[(i - 1) >> 1][0] > H[i][0]) { const p = (i - 1) >> 1;[H[p], H[i]] = [H[i], H[p]]; i = p; } }, raus = () => { const t = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[c][0] >= H[i][0]) break;[H[c], H[i]] = [H[i], H[c]]; i = c; } } return t; };
    let k = 0; while (H.length && k++ < 9000) { const c = raus()[1]; if (c === gl) break; if (zu[c]) continue; zu[c] = 1; const ci = c % NX, cj = (c / NX) | 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { if (!x && !y) continue; const p = ci + x, q = cj + y; if (p < 0 || q < 0 || p >= NX || q >= NZ) continue; const n = q * NX + p; if (zu[n] || !ok(n) || x && y && (!ok(cj * NX + p) || !ok(q * NX + ci))) continue; const g = G[c] + Math.hypot(x, y); if (g < G[n]) { G[n] = g; von[n] = c; rein([g + Math.hypot(p - gx, q - gz), n]); } } }
    if (von[gl] < 0) return [goal]; const pts = []; for (let c = gl; c >= 0; c = von[c]) pts.push(ctr(c)); pts.reverse(); const out = []; let cur = [a.x, a.z], i = 0; while (i < pts.length) { let j = Math.min(pts.length - 1, i + 60); while (j > i && !W.clear(cur[0], cur[1], pts[j][0], pts[j][1])) j -= Math.max(1, (j - i) >> 2); out.push(pts[j]); cur = pts[j]; i = j + 1; } if (!W.blocked(goal[0], goal[1], 0.005)) out.push(goal); return out;
  };
  W.reset = W.tidy = () => {}; buildSwords(W, scene, phys, schwerter); return W;
}
