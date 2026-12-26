import * as THREE from 'three';
import { World } from './physics.js';
import { buildWorld } from './world.js';
import { FX } from './fx.js';
import { Sound } from './audio.js';
import { NPC } from './npc.js';
import { NAMES, BONES } from './human.js';
import { STYLES, COLORS } from './hair.js';
import { OBST } from './parcours.js';
import { sweepSwords } from './sword.js';

const $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp;
const q = new URLSearchParams(location.search);
const touch = matchMedia('(pointer:coarse)').matches;

// ── Renderer ──
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); } catch { $('load').textContent = 'Dein Browser kann hier leider kein WebGL.'; throw new Error('kein WebGL'); }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
let dpr = Math.min(devicePixelRatio || 1, touch ? 1.75 : 2);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(46, 1, 0.05, 260);
const phys = new World(), W = buildWorld(scene, phys), low = touch || q.has('low'), fx = new FX(scene, phys, low), sound = new Sound();
if (touch) W.sun.shadow.mapSize.set(1536, 1536);
const npc = new NPC({ scene, phys, world: W, fx, sound, low, id: 'kalle' }), brain = npc.brain, people = [npc]; let foe = null;
// ── Gegner: gleicher Körper, gleiche Regeln, anderer Kopf ──
const RALF = { skin: 0xc98f6c, skinD: 0xa9704f, stub: 0x8c6a55, tee: 0x3a3f45, teeD: 0x24282c, jean: 0x4a3a2c, jeanD: 0x392c21, belt: 0x1c1512, shoe: 0x241d19, sole: 0x141110, sock: 0x2a2420 };
function callFoe(at) {
  if (!foe) { foe = new NPC({ scene, phys, world: W, fx, sound, low: true, id: 'feind', look: RALF }); people.push(foe); const b = foe.brain; b.role = 'feind'; b.koennen = 0.62; b.mut = 0.9; b.trust = 0.1; b.autonomy = false; b.onSay = (t, d) => say2(t, d); foe.hair.setStyle('kurz'); foe.hair.setColor(2); foe.hair.beard = true; foe.hair.setStyle('kurz');
    const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, flatShading: true, ...o }), ld = M(0x5b3a24), st = M(0x7b8288, { metalness: 0.5, roughness: 0.4 }), add = (n, g, m, p, r, sc) => { const o = new THREE.Mesh(g, m); o.position.set(...p); if (r) o.rotation.set(...r); if (sc) o.scale.set(...sc); o.castShadow = o.receiveShadow = true; foe.human.bones[n].add(o); }; // Schulterstück, Gurt, Armschienen
    for (const s of [1, -1]) { add('uarm' + (s > 0 ? 'L' : 'R'), new THREE.SphereGeometry(0.078, 9, 5, 0, 6.29, 0, 1.45), s < 0 ? st : ld, [s * 0.004, 0.105, 0], [0, 0, -s * 0.25], [1, 0.95, 1.12]); add('farm' + (s > 0 ? 'L' : 'R'), new THREE.CylinderGeometry(0.05, 0.039, 0.12, 9, 1, true), ld, [0, 0.055, 0]); } add('chest', new THREE.TorusGeometry(0.17, 0.014, 5, 22), ld, [0, -0.02, 0.002], [Math.PI / 2, 0.72, 0], [1.08, 0.9, 1]); add('pelvis', new THREE.TorusGeometry(0.172, 0.017, 5, 20), ld, [0, 0.012, -0.004], [Math.PI / 2, 0, 0], [1.02, 0.78, 1]); add('pelvis', new THREE.BoxGeometry(0.05, 0.045, 0.012), st, [0, 0.012, 0.135]);
  } else { foe.setActive(true); foe.heal(); foe.out = false; foe.stun = 0; }
  foe.brain.stop(); foe.anim.keys = null; const p = at || [[-5.5, 5.5], [5.2, -1.5], [-5.6, 0.5], [0, 6]].map(a => V(a[0], 0, a[1])).filter(v => !W.blocked(v.x, v.z, 0.4)).sort((a, b) => Math.abs(a.distanceTo(npc.B.chest.p) - 5) - Math.abs(b.distanceTo(npc.B.chest.p) - 5))[0] || V(-5, 0, 5); foe.place(p, Math.atan2(npc.B.chest.p.x - p.x, npc.B.chest.p.z - p.z)); foe.out = false; foe.stun = 0; Object.assign(foe.brain.emo, { wut: 0.5, angst: 0, freude: 0, schreck: 0, trauer: 0 }); const s = W.swords[3]; if (!s.held) { W.homeSword(s); s.asleep = false; s.enabled = true; foe.grabItem('R', s); } return foe;
}
function dismissFoe() { if (!foe?.active) return; foe.brain.stop(); foe.brain.foe = null; brain.foe = null; foe.setActive(false); if (brain.cur?.name === 'kampf') brain.stop(); }
const say2 = (t, d) => { b2.textContent = t; b2T = d; b2.classList.add('on'); };
const resize = () => { renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < 1 ? 56 : 42; cam.updateProjectionMatrix(); };
let sized = false; addEventListener('resize', () => { sized = false; }); resize(); // Größe erst direkt vor dem Zeichnen ändern, sonst blitzt die leere Leinwand auf

// ── Kamera ──
const C = { yaw: 0.45, pitch: 0.2, dist: 4.4, tgt: V(0, 1, 0), dy: 0, dp: 0, shake: 0 };
function camera(dt) {
  C.yaw += C.dy; C.pitch = clamp(C.pitch + C.dp, -0.05, 1.35); C.dy *= Math.exp(-dt * 9); C.dp *= Math.exp(-dt * 9);
  const c = npc.B.chest.p, p = npc.dmg.lost.has('pelvis') ? c : npc.B.pelvis.p, k = 1 - Math.exp(-dt * 4.5), duel = foe?.active && !foe.dmg.dead && (brain.foe || foe.brain.foe) && C.dist > 2.2 ? clamp(1 - (foe.B.chest.p.distanceTo(c) - 5) / 3, 0, 1) : 0; C.tgt.lerp(V((c.x + p.x) / 2, Math.max(0.35, (c.y + p.y) / 2 - 0.12), (c.z + p.z) / 2).lerp(npc.B.head.p, 1 - THREE.MathUtils.smoothstep(C.dist, 1.1, 2.6)), k * (C.dist < 1.6 ? 1.6 : 1)); C.off = C.off || V(); C.off.lerp(duel ? foe.B.chest.p.clone().sub(c).multiplyScalar(0.42 * duel).setY(0) : V(), 1 - Math.exp(-dt * 2.5)); C.tg0 = C.tg0 || V();
  const cp = Math.cos(C.pitch), o = V(Math.sin(C.yaw) * cp, Math.sin(C.pitch), Math.cos(C.yaw) * cp); const tg = C.tg0.copy(C.tgt).add(C.off); cam.position.copy(tg).addScaledVector(o, C.dist + C.off.length() * 0.5); cam.position.y = Math.max(0.15, cam.position.y); C.shake *= Math.exp(-dt * 4);
  if (C.shake > 0.002) cam.position.add(V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(C.shake)); cam.lookAt(tg); brain.player.copy(cam.position);
  for (const f of W.fades) { // verdeckt der Block die Sicht, wird er durchsichtig
    let hit = false; for (let i = 1; i < 14 && !hit; i++) { const u = i / 14, x = C.tgt.x + (cam.position.x - C.tgt.x) * u, y = C.tgt.y + (cam.position.y - C.tgt.y) * u, z = C.tgt.z + (cam.position.z - C.tgt.z) * u; hit = y < f.H + 0.05 && Math.abs(x - f.x) < f.hx + 0.05 && Math.abs(z - f.z) < f.hz + 0.02 && u > 0.12; }
    f.o += ((hit ? 0.22 : 1) - f.o) * (1 - Math.exp(-dt * 8)); for (const m of f.m) { m.opacity = f.o; m.depthWrite = f.o > 0.9; } }
  const l = V(C.tgt.x, 0, C.tgt.z); W.sun.target.position.set(Math.round(l.x * 2) / 2 * (Math.abs(l.x) > 3 ? 0.6 : 0.35), 0, l.z > 7 ? Math.round(l.z) : l.z * 0.35); W.sun.position.set(9, 8.5, 8).add(W.sun.target.position);
}

// ── Treffererkennung ──
const ray = new THREE.Raycaster(), nd = new THREE.Vector2(); ray.near = 0.05; ray.far = 60;
const setRay = e => { nd.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(nd, cam); };
const boneOf = (f, N = npc) => { const g = N.human.mesh.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight; let b = 0, w = -1; for (let k = 0; k < 4; k++) { const x = sw.getComponent(f.a, k); if (x > w) { w = x; b = si.getComponent(f.a, k); } } let n = N.human.list[b]; while (!BONES[n.name.replace(/x$/, '')]) n = n.parent; return n.name; };
function hitNPC(e, fat = 0.05) { setRay(e); let best = null; for (const n of people) { if (!n.active) continue; const h = ray.intersectObject(n.human.mesh, false)[0]; if (h && (!best || h.distance < best.t)) { const nm = boneOf(h.face, n); best = { n, bone: nm.replace(/x$/, ''), part: nm, point: h.point, t: h.distance }; } } if (best) return best; const s = phys.raycast(ray.ray.origin, ray.ray.direction, b => b.group === 'npc' && b.owner?.active, fat); return s ? { n: s.body.owner, bone: s.body.name.replace(/x$/, ''), part: s.body.name, point: s.point, t: s.t } : null; }
function hitProp(e, fat = 0.05) { setRay(e); return phys.raycast(ray.ray.origin, ray.ray.direction, b => b.group !== 'npc', fat); }
function hitGround(e) { setRay(e); const o = ray.ray.origin, d = ray.ray.direction; let best = null, bt = 60; for (const s of [{ y: 0 }, ...phys.statics.filter(s => s.walk).map(s => ({ y: s.c.y + s.half.y, s }))]) { const t = (s.y - o.y) / d.y; if (t > 0 && t < bt) { const p = o.clone().addScaledVector(d, t); if (!s.s || (Math.abs(p.x - s.s.c.x) < s.s.half.x && Math.abs(p.z - s.s.c.z) < s.s.half.z)) { bt = t; best = p; } } } return best; }

// ── Werkzeuge ──
const TOOLS = {
  klinge: ['Klinge', 'Wisch schnell quer über ein Körperteil. Schnelle Schnitte trennen ab.', 1], hammer: ['Hammer', 'Tippen bricht Knochen. Länger halten schlägt härter.', 1], hand: ['Greifen', 'Körperteil oder Gegenstand festhalten und ziehen'], schubs: ['Schubsen', 'Tipp Kalle an, um ihn wegzustoßen'], schlag: ['Schlagen', 'Tippen schlägt zu. Halten holt aus, und er sieht es kommen.', 1], schuss: ['Schießen', 'Trifft genau dort, wo du tippst. Kalle blutet.', 1], schmerz: ['Schmerz', 'Tut weh, ohne ihn zu verletzen', 1], kitzeln: ['Kitzeln', 'Vielleicht mag er dich danach wieder'], verband: ['Verbinden', 'Tipp eine Wunde an. Am Rücken kommt er selbst nicht hin.'], ball: ['Ball werfen', 'Tipp Kalle an. Wenn er dir traut, fängt er und wirft zurück.'], ziel: ['Hinschicken', 'Tipp auf den Boden oder den Kletterblock'] };
let tool = 'hand';
function useTool(e) {
  if (tool === 'ziel') { const g = hitGround(e); if (g) { fx.ring(g.clone().setY(g.y + 0.05), cam, 0xf0b23a, 0.3); brain.run('befehl', brain.goTo(g), 2, 'folgt deinem Wink'); } return; }
  if (tool === 'ball') { const h = hitNPC(e); setRay(e); const to = h ? h.point : (hitGround(e) || ray.ray.origin.clone().addScaledVector(ray.ray.direction, 8)); throwBall(to, !!h); return; }
  const h = hitNPC(e, tool === 'schuss' ? 0.02 : 0.06), d = ray.ray.direction.clone(), p = hitProp(e);
  if (p && (!h || p.t < h.t)) { if (tool === 'schuss') { sound.shot(); sound.knock(6); fx.puff(p.point, 4, 0.05); } else if (tool === 'schlag' || tool === 'schubs') sound.knock(5); p.body.impulse(d.clone().multiplyScalar(tool === 'schuss' ? 12 : tool === 'schmerz' || tool === 'kitzeln' ? 0 : 22 * Math.min(1, p.body.mass / 6)), p.point); return; }
  if (tool === 'schuss') { sound.shot(); C.shake = 0.03; }
  const N = h?.n || npc, B0 = N.brain; if (!h) { if (tool === 'schuss') { const g = hitGround(e); if (g) { fx.puff(g, 5, 0.05); if (g.distanceTo(npc.B.pelvis.p) < 2.5) { brain.feel('schreck', 1); brain.feel('angst', 0.5); brain.trust -= 0.1; if (npc.state === 'up') brain.do(Math.random() < 0.5 ? 'fliehen' : 'angst', 3); } } } return; }
  if (tool === 'verband') { const w = N.wounds.filter(w => !(w.band >= 1) && !w.palm).map(w => [N.B[w.bone].toWorld(w.local, V()).distanceTo(h.point), w]).sort((a, b) => a[0] - b[0])[0]; if (!w || w[0] > 0.3) { B0.say('Da ist nichts, danke.', 1.4); return; } const o = w[1]; o.band = 1; o.band0 = true; o.bleed *= 0.1; o.pain *= 0.3; o.sev *= 0.5; N.injury[o.bone] *= 0.4; sound.tear(); B0.helped(o); return; }
  fx.ring(h.point, cam, tool === 'schmerz' ? 0xff7a50 : 0xffffff, 0.13); const lost = N.dmg.lost.has(h.bone);
  if (tool === 'schubs') { const f = d.setY(0.05).normalize(); sound.punch(); N.hit(h.bone, h.point, f.multiplyScalar(lost ? 12 : 150 * power), 0, 'schubs'); if (!lost) B0.pushed(); }
  else if (tool === 'schlag') { sound.punch(); C.shake = 0.02; N.hit(h.bone, h.point, d.multiplyScalar(lost ? 6 : 34 * power), (h.bone === 'head' ? 0.5 : 0.42) * power, 'schlag'); }
  else if (tool === 'hammer') { sound.punch(); sound.knock(5); C.shake = 0.03; N.hit(h.bone, h.point, d.clone().multiplyScalar(lost ? 6 : 30 * power), 0.62 * power, 'schlag'); if (!lost) N.dmg.crack(h.bone, 0.62 * power, d); fx.spray(h.point, d.clone().negate(), 5, 1.2, 0.6, 0.006); }
  else if (tool === 'schuss') { fx.spray(h.point, d.clone().negate(), 9, 1.5, 0.6, 0.007); fx.spray(h.point.clone().addScaledVector(d, lost ? 0.06 : 0.16), d, 22, 3.4, 0.42, 0.009); N.hit(h.bone, h.point, d.multiplyScalar(lost ? 5 : 13), 0.85, 'schuss'); }
  else if (tool === 'schmerz') N.hurt(h.bone, h.point, 0.62, 'schmerz', d);
  else if (tool === 'kitzeln') { if (!N.dmg.dead) B0.tickle(); }
}
// Klinge am Finger: der Wisch schneidet dort, wo er den Körper quert
const cutP = [], bladeHit = e => { setRay(e); const s = phys.raycast(ray.ray.origin, ray.ray.direction, b => b.group === 'npc' && b.owner?.active && b.enabled, 0.012); return s ? { n: s.body.owner, bone: s.body.name.replace(/x$/, ''), part: s.body.name, point: s.point.clone(), t: s.t } : null; }; function bladeMove(e) {
  const t = e.timeStamp || performance.now(), h = bladeHit(e), dirR = ray.ray.direction.clone(); trail(ray.ray.origin.clone().addScaledVector(dirR, h ? h.t - 0.03 : Math.max(1, cam.position.distanceTo(C.tgt)))); cutP.push({ t, h, x: e.clientX, y: e.clientY, r: dirR, o: ray.ray.origin.clone() }); while (cutP.length > 12) cutP.shift(); if (cutP.length < 2) return; { const a = cutP[cutP.length - 2], D = Math.hypot(e.clientX - a.x, e.clientY - a.y), st = Math.min(7, Math.floor(D / 9)); if (st > 0 && e.timeStamp !== undefined && !e.mid) { cutP.pop(); for (let i = 1; i <= st; i++) { const u = i / (st + 1); bladeMove({ mid: 1, clientX: a.x + (e.clientX - a.x) * u, clientY: a.y + (e.clientY - a.y) * u, timeStamp: a.t + (t - a.t) * u }); } bladeMove({ mid: 1, clientX: e.clientX, clientY: e.clientY, timeStamp: t }); return; } }
  const a = cutP[cutP.length - 2], b = cutP[cutP.length - 1]; const start = cutP.cur || (cutP.cur = null), hit = b.h || a.h; if (b.h && !start) cutP.cur = { a: a.h ? b : a, hits: [b.h], t0: a.t, len: 0 }; else if (start && b.h) start.hits.push(b.h); if (!cutP.cur) return; const cur = cutP.cur; cur.len += Math.hypot(b.x - a.x, b.y - a.y); const other = b.h && cur.hits[0].part !== b.h.part && !cur.ob; if (!b.h || cur.len > innerHeight * 0.2) slice(cur, b);
}
function slice(cur, b) {
  cutP.cur = null; if (!cur.hits.length) return; const sp = Math.hypot(b.x - cur.a.x, b.y - cur.a.y) / Math.max(12, b.t - cur.a.t), E0 = clamp((sp * 1000 / innerHeight / 1.05) ** 1.2, 0.15, 3.2), by = new Map(); for (const h of cur.hits) { const k = h.n.id + h.part; (by.get(k) || by.set(k, []).get(k)).push(h); } C.shake = 0.012 + E0 * 0.012; let k = 0;
  for (const L of by.values()) { if (k > 3) break; const m = L[L.length >> 1], n = m.n, p0 = cur.a.o.clone().addScaledVector(cur.a.r, m.t), v = b.o.clone().addScaledVector(b.r, m.t).sub(p0); if (v.length() < 0.01) continue; const E = E0 * [1, 0.85, 0.7, 0.6][k++], bd = cam.position.clone().sub(m.point).normalize(); v.normalize().multiplyScalar(4 + E * 3); const bod = n.dmg.body(m.part), r = n.slash(bod, m.point.clone().addScaledVector(b.r, 0.012), v, bd, E, false, null); if (r !== 'ab') bod.impulse(v.clone().multiplyScalar(0.6), m.point); if (!n.dmg.dead && !n.out) { n.brain.trust = 0; n.brain.focus(() => n.brain.player, 1.5, 3); } }
}
const TR = 14, trG = new THREE.BufferGeometry(), trP = new Float32Array(TR * 6), trA = []; trG.setAttribute('position', new THREE.BufferAttribute(trP, 3)); { const ix = []; for (let i = 0; i < TR - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); trG.setIndex(ix); } const trM = new THREE.Mesh(trG, new THREE.MeshBasicMaterial({ color: 0xfff3dc, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthTest: false })); trM.frustumCulled = false; trM.visible = false; trM.renderOrder = 6; scene.add(trM);
const trail = p => { trA.push({ p, t: performance.now() }); if (trA.length > TR) trA.shift(); };
function drawTrail() { const t = performance.now(); while (trA.length && t - trA[0].t > 160) trA.shift(); trM.visible = trA.length > 2; if (!trM.visible) return; for (let i = 0; i < TR; i++) { const k = Math.min(i, trA.length - 1), a = trA[k].p, b = trA[Math.min(k + 1, trA.length - 1)].p, c = trA[Math.max(0, k - 1)].p, u = b.clone().sub(c), n = V().crossVectors(u, a.clone().sub(cam.position)).normalize().multiplyScalar(0.011 * Math.sin(Math.PI * Math.min(1, k / (trA.length - 1)))); trP.set([a.x + n.x, a.y + n.y, a.z + n.z, a.x - n.x, a.y - n.y, a.z - n.z], i * 6); } trG.attributes.position.needsUpdate = true; }
function throwBall(to, hitTo) { const b = W.ball; if (b.held) npc.dropAll(); const o = cam.position.clone().addScaledVector(ray.ray.direction, 0.6).add(V(0, -0.25, 0)); o.y = Math.max(0.3, o.y); b.enabled = true; b.p.copy(o); b.lp.copy(o); b.ignoreNpc = false; b.wake(); const d = to.clone().sub(o), T = clamp(d.length() / 7.2, 0.35, 1.1); b.v.set(d.x / T, d.y / T + 4.9 * T, d.z / T); b.w.set(8, 2, 0); b.thrown = 2; if (hitTo) brain.incoming(b); sound.noise(900, 0.8, 0.12, 0.2); }

// ── Zeiger: tippen = Werkzeug, wischen = Kamera, zwei Finger = Zoom ──
const ptr = new Map(); let drag = null, pinch = 0;
const cv = $('c');
cv.addEventListener('pointerdown', e => {
  sound.unlock(); cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptr.size === 2) { endGrab(); drag = null; const [a, b] = [...ptr.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); return; }
  if (ptr.size > 2) return; drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false };
  if (/schlag|schuss|schubs|hammer/.test(tool)) { const h = hitNPC(e, 0.05); if (h) { if (!h.n.dmg.lost.has(h.bone)) h.n.brain.threat(h.bone, tool === 'hammer' ? 'schlag' : tool); drag.aim = true; } }
  if (tool === 'klinge') { cutP.length = 0; cutP.cur = null; trA.length = 0; const h = bladeHit(e); drag.blade = true; if (!h) { setRay(e); const c = npcNear(e); drag.blade = c; } if (drag.blade) bladeMove(e); }
  if (tool === 'hand') { const h = hitNPC(e, 0.04), p = hitProp(e, 0.05); let b = null, pt = null, t = 0; if (h && (!p || h.t <= p.t)) { b = h.n.dmg.body(h.part); pt = h.point; t = h.t; } else if (p) { b = p.body; pt = p.point; t = p.t; } if (b) { phys.grab = { body: b, local: b.toLocal(pt, V()), target: pt.clone(), k: b.group === 'npc' ? 9000 : 2600, maxF: b.group === 'npc' ? (b.lost ? 260 : 1050) : b.kind === 'schwert' ? 260 : 420 }; if (b.held) { b.held.release(b.held.held.L === b ? 'L' : 'R'); } b.wake?.(); drag.grab = t; drag.npc = b.group === 'npc' && !b.lost && b.owner; fx.ring(pt, cam, 0xf0b23a, 0.12); if (drag.npc && !drag.npc.dmg.dead) drag.npc.brain.grabbed(b.name.replace(/x$/, '')); } }
}, { passive: true });
cv.addEventListener('pointermove', e => {
  const o = ptr.get(e.pointerId); if (!o) return; const dx = e.clientX - o.x, dy = e.clientY - o.y; o.x = e.clientX; o.y = e.clientY;
  if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); C.dist = clamp(C.dist * pinch / (d || 1), 0.5, 13); pinch = d; C.dy = -dx * 0.0025; return; }
  if (!drag) return; if (drag.blade) { drag.moved = true; for (const q of e.getCoalescedEvents?.() || [e]) bladeMove(q); return; } if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 9) drag.moved = true;
  if (drag.grab) { setRay(e); const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(cam.getWorldDirection(V()), phys.grab.target), h = ray.ray.intersectPlane(pl, V()); if (h) { h.y = clamp(h.y, 0.05, 2.9); const c = C.tgt; h.x = clamp(h.x, c.x - 2.2, c.x + 2.2); h.z = clamp(h.z, c.z - 2.2, c.z + 2.2); phys.grab.target.copy(h); } } else if (drag.moved) { C.dy = -dx * 0.0062; C.dp = dy * 0.0045; }
});
const endGrab = () => { if (phys.grab) { for (const n of people) n.brain.letGo(); phys.grab = null; } };
const npcNear = e => people.some(n => { if (!n.active) return false; const p = n.B.chest.p.clone().project(cam); return Math.hypot((p.x + 1) / 2 * innerWidth - e.clientX, (1 - p.y) / 2 * innerHeight - e.clientY) < innerHeight * 0.32 / Math.max(0.6, cam.position.distanceTo(n.B.chest.p) / 3.2); });
let power = 1; const up = e => { for (const n of people) n.brain.threatEnd(); if (drag?.blade && cutP.cur && cutP.length) slice(cutP.cur, cutP[cutP.length - 1]); ptr.delete(e.pointerId); if (drag && e.type === 'pointerup' && !drag.moved && !drag.grab && performance.now() - drag.t < (drag.aim ? 5000 : 450) && tool !== 'hand') { power = clamp(1 + (performance.now() - drag.t - 350) / 1500, 1, 1.7); useTool(e); power = 1; } else if (drag && !drag.moved && tool === 'hand' && !drag.grab) { const g = hitGround(e); if (g) brain.focus(g, 1.5, 2); } endGrab(); if (!ptr.size) drag = null; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); C.dist = clamp(C.dist * Math.exp(e.deltaY * 0.001), 0.5, 13); }, { passive: false }); addEventListener('contextmenu', e => e.preventDefault());

// ── Welt-Ereignisse ──
let quake = 0, wind = 0, rain = 0, boom = 1;
const WORLD = {
  granate: ['Granate', () => { boom = 2; WORLD.knall[1](); boom = 1; }],
  knall: ['Explosion', () => { const a = Math.random() * 6.28, r = 1.6 + Math.random() * 0.8, o = npc.B.pelvis.p.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r)).setY(0.15); sound.boom(); C.shake = 0.16; fx.puff(o, 18, 0.45); for (const b of phys.bodies) { if (!b.enabled) continue; const d = b.p.clone().sub(o), l = d.length(); if (l > 5) continue; const k = (1 - l / 5) ** 1.4; b.wake(); b.v.add(d.normalize().add(V(0, 0.55, 0)).multiplyScalar(k * (b.group === 'npc' ? 7.5 : 9))); b.w.add(V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(k * 8)); } for (const n of people) { if (!n.active) continue; const D = n.B.chest.p.distanceTo(o); if (D > 4.5) continue; if (!n.dmg.dead) { n.fall('explosion'); n.hurt(['chest', 'thighL', 'uarmR', 'spine'][Math.random() * 4 | 0], n.B.chest.p.clone().add(V(0, 0, 0.1)), 0.5, 'ding'); } if (boom > 1 && D < 2) for (let k = 0; k < 2; k++) { const m = ['farmL', 'farmR', 'shinL', 'shinR', 'uarmL', 'thighR', 'handL', 'footR'][Math.random() * 8 | 0], b = n.B[m]; n.dmg.sever(m, b.toWorld(V(0, 0.03 - Math.random() * 0.06, 0), V()), V(0, 1, 0).applyQuaternion(b.q).add(V(Math.random() - 0.5, 0, Math.random() - 0.5).multiplyScalar(0.7)).normalize(), b.p.clone().sub(o).normalize().multiplyScalar(12)); } } brain.feel('angst', 0.9); brain.feel('schreck', 1); }],
  beben: ['Erdbeben', () => { quake = 5; sound.noise(70, 0.5, 0.7, 4.5, 'lowpass'); brain.feel('angst', 0.6); brain.say('Was zum… die Erde wackelt!', 2.2, 2); }],
  wind: ['Sturm', () => { wind = wind ? 0 : 1; if (wind) brain.say('Ganz schön windig…', 2); return !!wind; }],
  mond: ['Mondschwerkraft', () => { const on = phys.gravity < -5; phys.gravity = on ? -2.2 : -9.81; if (on) brain.say('Mir ist so leicht…', 2); return on; }],
  regen: ['Regen', () => { rain = rain ? 0 : 1; sound.rain(!!rain); if (rain) { brain.idleT = 1.2; brain.focus(npc.headPos.clone().add(V(0.4, 3, 0.8)), 1.4, 4); brain.say('Hä? Regen?', 1.6); } return !!rain; }],
  kalt: ['Kälte', () => { brain.cold = !brain.cold; if (brain.cold) { brain.say('Brrr, was ist denn jetzt los?', 2); if (npc.state === 'up') brain.run('macke', brain.g('armrub'), 2, 'friert'); } return brain.cold; }],
  musik: ['Musik', () => { sound.unlock(); sound.music = !sound.music; if (sound.music) { brain.focus(W.spots.radio.look, 2, 3); brain.need.langweile = Math.max(0.8, brain.need.langweile); } return sound.music; }],
  kisten: ['Kisten regnen', () => { W.crates.forEach((b, i) => { if (b.held) npc.dropAll(); b.p.copy(npc.B.head.p).add(V((Math.random() - 0.5) * 1.6, 2.2 + i * 0.9, (Math.random() - 0.5) * 1.6)); b.lp.copy(b.p); b.q.random(); b.lq.copy(b.q); b.v.set(0, -1, 0); b.w.set(Math.random() * 3, 0, Math.random() * 3); b.wake(); }); brain.focus(() => W.crates[0].p, 1.5, 4); }],
  blut: ['Blut zeigen', () => { fx.blood = !fx.blood; if (!fx.blood) fx.clean(); return fx.blood; }, true],
};
const need = (k, v) => () => { brain.need[k] = v; };
const cmd = (k, e, v) => () => { brain.course = null; if (e) brain.emo[e] = v ?? 1; if (npc.out) return; if (npc.state !== 'up') { brain.say('Moment, ich lieg noch…', 1.4); return; } if (brain.cur?.prio > 3) return; brain.stop(); brain.do(k, 2); };
const fight = () => { if (npc.dmg.dead || npc.out) { hint('Kalle kann gerade nicht kämpfen. Erst heilen.'); return; } if (!foe?.active || foe.dmg.dead) callFoe(); foe.brain.foe = npc; foe.brain.gibtAuf = brain.gibtAuf = false; for (const n of people) { n.brain.tod = false; n.brain.dreckArt = n.brain.role === 'feind' ? 0.8 : 0.2; } for (const n of people) if (n.brain.faust) { n.brain.faust = false; n.brain.stop(); } brain.course = null; if (npc.state === 'up' && !(brain.cur?.prio > 2)) brain.stop(); brain.foe = foe; brain.idleT = 0; };
// Faustkampf: beide legen das Schwert weg
const fists = () => { if (npc.dmg.dead || npc.out) { hint('Kalle kann gerade nicht kämpfen. Erst heilen.'); return; } if (!foe?.active || foe.dmg.dead) callFoe(); for (const n of people) for (const S of ['L', 'R']) { const b = n.held[S]; if (b?.kind === 'schwert') { n.release(S); W.homeSword(b); n.brain.sw = null; } } for (const n of people) { const b = n.brain; b.faust = true; b.tod = false; b.dreckArt = b.role === 'feind' ? 0.35 : 0.08; b.wantSword = false; b.gibtAuf = false; b.nachsetzen = null; b.kos = 0; b.wack = 0; } foe.brain.stop(); foe.brain.foe = npc; brain.course = null; if (npc.state === 'up' && !(brain.cur?.prio > 2)) brain.stop(); brain.foe = foe; brain.idleT = 0; };
const tod = () => { fists(); if (!foe?.active) return; for (const n of people) { n.brain.tod = true; n.brain.gnade = false; n.brain.dreckArt = n.brain.role === 'feind' ? 0.8 : 0.4; } brain.say('Einer von uns geht nicht nach Hause.', 2, 4); };
const heal = n => { n.heal(); n.brain.trust = Math.max(n.brain.trust, 0.6); n.brain.emo.angst = 0; n.brain.emo.trauer = 0; };
const TABS = {
  Werkzeug: Object.entries(TOOLS).map(([k, t]) => ({ k, t: t[0], tool: true, hot: t[2] })),
  Kampf: [['Schwertkampf', fight], ['Faustkampf', fists], ['Auf Leben und Tod', tod], ['Gegner rufen', () => { callFoe(); foe.brain.say('Du wolltest mich sprechen?', 1.8, 3); }], ['Gegner weg', dismissFoe], ['Kalle bewaffnen', () => { for (const n of people) n.brain.faust = false; if (npc.state === 'up' && !npc.out) brain.wantSword = true, brain.run('bewaffnen', brain.fetchSword(), 2, 'holt ein Schwert'); }], ['Frieden', () => { for (const n of people) { n.brain.foe = null; n.brain.wantSword = false; if (n.active && n.brain.cur?.name === 'kampf') n.brain.stop(); } brain.say('Schluss jetzt.', 1.4); }], { t: 'Gnadenlos', k: 'gnade', fn: () => { const g = !brain.gnade; for (const n of people) n.brain.gnade = g; return !g; }, on: false }, ['Gegner heilen', () => { if (foe?.active) heal(foe); }], ['Schwerter zurück', () => { for (const b of W.swords) if (!b.held) W.homeSword(b); }]],
  Körper: [{ t: 'Röntgenblick', k: 'xray', fn: () => { const on = !npc.dmg.xon; for (const n of people) n.dmg.xray(on); return on; }, on: false }, ['Umfallen', () => npc.fall('befehl')], ['Stolpern', cmd('stolpern')], ['Ohnmacht', () => npc.knockout(5, 'Ohnmacht')], ['Bauchweh', () => npc.hurt('spine', npc.B.spine.toWorld(V(0, 0, 0.11), V()), 0.7, 'schmerz')], ['Kopfweh', () => npc.hurt('head', npc.B.head.toWorld(V(0.05, 0.04, 0.07), V()), 0.6, 'schmerz')], ['Fuß gestoßen', () => npc.hurt('footL', npc.B.footL.toWorld(V(0, 0.02, 0.1), V()), 0.6, 'schmerz')], ['Verbinden', cmd('verbinden')], ['Heilen', () => { heal(npc); brain.say('Oh. Wie weggeblasen!', 1.8, 2); }]],
  Gefühle: [['Freude', cmd('jubeln', 'freude')], ['Wut', cmd('wut', 'wut')], ['Angst', cmd('angst', 'angst')], ['Trauer', cmd('weinen', 'trauer')], ['Ekel', cmd('ekeln', 'ekel')], ['Panik', cmd('fliehen', 'angst')]],
  Bedürfnisse: [['Durst', () => { need('durst', 1)(); cmd('trinken')(); }], ['Hunger', () => { need('hunger', 1)(); cmd('essen')(); }], ['Müde', () => { need('muede', 0.95)(); cmd('schlafen')(); }], ['Langeweile', () => { need('langweile', 1)(); brain.idleT = 0; }], ['Hitze', () => { need('warm', 1)(); if (npc.state === 'up') brain.run('macke', brain.g('brow'), 2, 'schwitzt'); }], ['Alles gut', () => { Object.assign(brain.need, { durst: 0.05, hunger: 0.05, muede: 0.05, langweile: 0.2, warm: 0 }); }]],
  Aktionen: [['Klettern', cmd('turm')], ['Trinken', cmd('trinken')], ['Essen', cmd('essen')], ['Kiste tragen', cmd('kiste')], ['Kiste schieben', cmd('schieben')], ['Ball schießen', cmd('ball')], ['Ball werfen', cmd('werfen')], ['Hinsetzen', cmd('sitzen')], ['Hinlegen', cmd('schlafen')], ['Tanzen', cmd('tanzen')], ['Springen', cmd('springen')], ['Winken', cmd('winken')], ['Strecken', cmd('strecken')], ['Gähnen', cmd('gaehnen')], ['Niesen', cmd('niesen')], ['Wand streifen', cmd('wand')], ['Anlehnen', cmd('anlehnen')], ['Verschnaufen', () => { brain.puste = 1; cmd('verschnaufen')(); }], ['In die Sonne', cmd('sonne')]],
  Parcours: [['Ganzer Parcours', cmd('parcours')], ...OBST.map(o => [o.t, cmd('p:' + o.k)]), ['Abbrechen', () => { brain.course = null; brain.stop(); }], ['Übung löschen', () => { for (const k in brain.skill) brain.skill[k] = 0.35; brain.best = null; brain.saveCourse(); brain.say('Wieder Anfänger…', 1.6); }]],
  Haare: [...Object.entries(STYLES).map(([k, s]) => ({ t: s.t, style: k })), ['Farbe', () => { brain.say(npc.hair.setColor(npc.hair.colorI + 1) + '? Steht mir.', 1.6); }], { t: 'Bart', k: 'bart', fn: () => { npc.hair.beard = !npc.hair.beard; npc.hair.setStyle(npc.hair.style); return npc.hair.beard; }, on: false }, ['Durchstreichen', cmd('kaemmen')], ['Schütteln', cmd('haare')], ['Nass machen', () => { npc.wet = 1; fx.drip(npc, 20); brain.say('Spinnst du?!', 1.4); brain.feel('schreck', 0.6); }], ['Trocknen', () => { npc.wet = 0; }]],
  Welt: Object.entries(WORLD).map(([k, w]) => ({ k, t: w[0], fn: w[1], on: w[2] })),
};
const mark = {}; let tab = 'Werkzeug';
function chips() {
  const box = $('chips'); box.replaceChildren(...TABS[tab].map(o => { if (Array.isArray(o)) o = { t: o[0], fn: o[1] }; const b = document.createElement('button'); b.textContent = o.t; if (o.hot) b.className = 'hot'; if (o.tool) b.setAttribute('aria-pressed', tool === o.k); else if (o.style) b.setAttribute('aria-pressed', npc.hair.style === o.style); else if (o.k && (o.k in mark || o.on)) b.setAttribute('aria-pressed', mark[o.k] ?? !!o.on); b.onclick = () => { sound.unlock(); if (o.tool) { tool = o.k; chips(); hint(TOOLS[tool][1]); } else if (o.style) { npc.hair.setStyle(o.style); chips(); if (C.dist > 1.7) near(true); } else { const r = o.fn(); if (typeof r === 'boolean') { mark[o.k] = r; b.setAttribute('aria-pressed', r); } } }; return b; })); box.scrollLeft = chips.sl?.[tab] || 0;
}
$('chips').addEventListener('scroll', () => { (chips.sl = chips.sl || {})[tab] = $('chips').scrollLeft; }, { passive: true });
function tabs() { $('tabs').replaceChildren(...Object.keys(TABS).map(k => { const b = document.createElement('button'); b.textContent = k; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', k === tab); b.onclick = () => { tab = k; tabs(); chips(); hint(k === 'Werkzeug' ? TOOLS[tool][1] : ''); }; return b; })); }
let hintT = 0; const hint = t => { $('hint').textContent = t; hintT = 6; };
tabs(); chips(); hint('Zieh an Kalle. Wischen dreht die Kamera, zwei Finger zoomen.');
$('slow').onclick = () => { slow = slow === 1 ? 0.25 : 1; $('slow').setAttribute('aria-pressed', slow !== 1); };
const near = on => { C.dist = on ? 1.15 : 4.4; $('near').setAttribute('aria-pressed', on); if (on) { C.yaw = npc.anim.yaw + 0.45; C.pitch = 0.08; } }; $('near').onclick = () => near(C.dist > 1.8);
$('snd').onclick = () => { sound.unlock(); sound.setOn(!sound.on); $('snd').setAttribute('aria-pressed', sound.on); };
$('reset').onclick = () => { brain.course = null; brain.foe = null; dismissFoe(); brain.stop(); npc.dropAll(); npc.heal(); npc.out = false; npc.stun = 0; W.reset(); fx.clean(); npc.place(V(0, 0, 0.5), 0.2); npc.anim.keys = null; brain.trust = 0.7; Object.assign(brain.emo, { freude: 0.3, angst: 0, wut: 0, trauer: 0, ekel: 0, schreck: 0 }); quake = wind = rain = 0; sound.rain(false); brain.cold = false; npc.wet = npc.sweat = 0; mark.wind = mark.mond = mark.regen = mark.kalt = false; phys.gravity = -9.81; chips(); };
$('card').onclick = () => { const c = $('card'); c.setAttribute('aria-expanded', c.getAttribute('aria-expanded') !== 'true'); };
if (/\/kalle\/?(index\.html)?$/.test(location.pathname)) $('home').hidden = false;
const BARS = [['Blut', () => npc.blood, '#d8452f'], ['Puls', () => clamp(npc.dmg.hr / 190, 0, 1) * (0.86 + 0.14 * npc.dmg.pulse), '#f07a6a'], ['Durst', () => brain.need.durst, '#6fc3d2'], ['Hunger', () => brain.need.hunger, '#f0b23a'], ['Müde', () => brain.need.muede, '#a9b7d8'], ['Schmerz', () => clamp(npc.totalPain, 0, 1), '#ff7a50', 1], ['Angst', () => brain.emo.angst, '#c9a6e0', 1], ['Wut', () => brain.emo.wut, '#e8573a', 1], ['Freude', () => brain.emo.freude, '#9ccf6a', 1], ['Vertrauen', () => brain.trust, '#f6ecd6', 1]];
$('needs').innerHTML = BARS.map(b => `<span class="${b[3] ? 'x' : ''}">${b[0]}</span><i class="${b[3] ? 'x' : ''}" style="--c:${b[2]}"></i>`).join(''); const bars = [...$('needs').querySelectorAll('i')];
const inj = document.createElement('span'); inj.id = 'inj'; $('card').append(inj); const b2 = $('bubble').cloneNode(false); b2.id = 'bubble2'; $('bubble').after(b2); let b2T = 0;
const mood = () => { const E = brain.emo; if (npc.dmg.dead) return 'tot'; if (npc.out) return 'weg'; if (npc.totalPain > 0.6) return 'Schmerzen'; const m = [['angst', 'ängstlich', 0.4], ['wut', 'wütend', 0.35], ['trauer', 'traurig', 0.4], ['ekel', 'angewidert', 0.3], ['schreck', 'erschrocken', 0.4]].filter(a => E[a[0]] > a[2]).sort((a, b) => E[b[0]] - E[a[0]])[0]; if (m) return m[1]; if (brain.need.muede > 0.7) return 'müde'; return E.freude > 0.55 ? 'happy' : brain.trust < 0.3 ? 'misstrauisch' : 'ruhig'; };

// ── Sprechblase ──
const bub = $('bubble'); let bT = 0; brain.onSay = (t, d) => { bub.textContent = t; bT = d; bub.classList.add('on'); };
const pv = V(); function bubble(dt) { bT = bubble1(bub, bT, npc, dt); if (foe) b2T = bubble1(b2, b2T, foe, dt); }
function bubble1(bub, bT, n, dt) { if (bT <= 0) return 0; bT -= dt; if (bT <= 0 || !n.active) { bub.classList.remove('on'); return 0; } pv.copy(n.human.bones.head.position).add(V(0, 0.27, 0)).project(cam); const w = bub.offsetWidth, h = bub.offsetHeight, x = clamp((pv.x + 1) / 2 * innerWidth - w / 2, 6, innerWidth - w - 6), y = clamp((1 - pv.y) / 2 * innerHeight - h - 8, 8, innerHeight - 200); bub.style.transform = `translate(${x}px,${y}px)`; return bT; }

// ── Hauptschleife ──
let slow = 1, acc = 0, last = performance.now(), ui = 0, ft = 16, slowN = 0; const H = 1 / 60;
phys.onImpact = b => { if (b.group === 'npc' || b.held) return; const i = b.impact; if (i < 1.1) return; const now = phys.time; if (b.lastS && now - b.lastS < 0.09) return; b.lastS = now; for (const n of people) if (n.active) n.brain.hoert(b.p, i * (b.small ? 0.4 : 0.7)); b.isBall && b.half.x > 0.1 ? sound.bounce(i) : sound.knock(i * (b.small ? 0.5 : 1)); };
export function step() {
  if (quake > 0) { quake -= H; const k = Math.min(1, quake) * 16, t = phys.time; phys.shake.set(Math.sin(t * 31) * k, 0, Math.cos(t * 27) * k); C.shake = Math.max(C.shake, 0.03); if (npc.state === 'up') { npc.anim.vel.x += Math.sin(t * 5.3) * 0.09; npc.anim.vel.z += Math.cos(t * 4.1) * 0.09; npc.balance = Math.min(npc.balance, 0.5); } } else phys.shake.set(0, 0, 0);
  if (wind) { const g = 0.6 + 0.4 * Math.sin(phys.time * 0.9) + 0.35 * Math.sin(phys.time * 2.7); phys.wind.set(4.2 * g, 0, 1.4 * g); W.wind.set(7.5 * g, 0, 2.6 * g); if (npc.state === 'up') { npc.anim.vel.x += 0.026 * g; npc.anim.lean.x += (-0.12 * g - npc.anim.lean.x) * 0.05; } if (Math.random() < 0.02) sound.noise(420, 0.7, 0.09, 1.4); } else { phys.wind.set(0, 0, 0); const t = phys.time, g = 0.45 + 0.4 * Math.sin(t * 0.6) + 0.25 * Math.sin(t * 1.9); W.wind.set(0.9 * g, 0, 0.35 * g); }
  W.rain += clamp(rain - W.rain, -H * 0.5, H * 0.5);
  for (const b of W.props) if (b.enabled && !b.held && !b.asleep) { if (b.thrown) b.thrown = Math.max(0, b.thrown - H); const d = npc.headPos.clone().sub(b.p).setY(0), l = d.length(), v = b.v.length(); if (v > 3.4 && l < 6 && b.v.dot(d) / (v * l || 1) > 0.9 && l / v < 0.55 && now(b)) brain.incoming(b); else if (v > 2.5 && b.v.y < -2 && b.mass > 2 && l < 0.7 && b.p.y > npc.headPos.y + 0.3 && now(b)) brain.incoming(b); }
  W.par.step(H); for (const n of people) if (n.active) { n.brain.player.copy(brain.player); n.update(H); } phys.step(H, 8); sweepSwords(W, phys, fx, sound, people, H); for (const n of people) if (n.active) n.post(H); W.tidy();
}
const now = b => { if (b.inc && phys.time - b.inc < 1) return false; b.inc = phys.time; return true; };
function water(t) { const w = W.water; if (!w.visible) return; const M = new THREE.Matrix4(); for (let i = 0; i < 14; i++) { const u = ((t * 1.9 + i / 14) % 1), y = 0.62 * u - 0.78 * u * u; M.makeTranslation(0, y, -0.1 + u * 0.24); w.setMatrixAt(i, M); } w.instanceMatrix.needsUpdate = true; }
export function draw(a, dt) {
  npc.render(a, dt, cam, innerHeight * dpr); if (foe?.active) foe.render(a, dt, cam, innerHeight * dpr); drawTrail(); fx.updateExtra(dt, npc, W.rain, W.wind); { const r = W.rain; W.sky.material.uniforms.uR.value = r; W.sun.intensity = 3.1 - 2.2 * r; W.hemi.intensity = 1.35 + 0.35 * r; scene.fog.color.setRGB(0.87 - 0.35 * r, 0.62 - 0.05 * r, 0.39 + 0.19 * r); } for (const b of W.props) { if (b.held && !b.enabled) continue; b.mesh.visible = b.enabled; if (b.enabled) { b.mesh.position.lerpVectors(b.lp, b.p, a); b.mesh.quaternion.slerpQuaternions(b.lq, b.q, a); } }
  W.par.draw(); fx.update(dt, W.rain); water(phys.time); if (sound.music) { const k = 1 + 0.04 * Math.max(0, Math.sin(sound.phase() * Math.PI * 2)); W.radio.scale.set(k, 2 - k, k); }
  if (!sized) { sized = true; resize(); } camera(dt / (slow === 1 ? 1 : slow)); renderer.render(scene, cam);
}
function frame(t) {
  requestAnimationFrame(frame); const real = Math.min(0.1, (t - last) / 1000); last = t; const dt = real * slow; acc = Math.min(acc + dt, 0.07); while (acc >= H) { step(); acc -= H; } draw(acc / H, dt); sound.beat(real); bubble(real);
  if (hintT > 0 && (hintT -= real) <= 0) $('hint').textContent = '';
  if ((ui -= real) < 0) { ui = 0.15; bars.forEach((b, i) => b.style.setProperty('--v', BARS[i][1]().toFixed(2))); $('mood').textContent = mood(); { const l = npc.dmg.list(); inj.textContent = l.slice(0, 6).join(' · ') + (l.length > 6 ? ' …' : ''); } $('doing').textContent = brain.log + (brain.course?.full && brain.course.t0 ? ' · ' + (phys.time - brain.course.t0).toFixed(0) + ' s' : ''); }
  ft += (real * 1000 - ft) * 0.03; if (ft > 27 && ++slowN > 90 && dpr > 0.9 && !q.has('test')) { slowN = 0; dpr = Math.max(0.85, dpr * 0.82); if (dpr < 1.1) W.sun.shadow.mapSize.width > 1024 && (W.sun.shadow.mapSize.set(1024, 1024), W.sun.shadow.map?.dispose(), W.sun.shadow.map = null); sized = false; ft = 18; }
}
document.addEventListener('visibilitychange', () => { last = performance.now(); if (document.hidden) sound.ctx?.suspend(); else sound.ctx?.resume(); });
for (let i = 0; i < 40; i++) step();
C.tgt.copy(npc.B.chest.p).setY(1); window.KALLE = { THREE, people, callFoe, dismissFoe, fight, fists, tod, get foe() { return foe; }, hitNPC, bladeMove, blade: { start() { cutP.length = 0; cutP.cur = null; } }, npc, brain, phys, W, fx, C, cam, step, draw, scene, renderer, WORLD, TABS, NAMES, V, sound, useTool: (t, e) => { tool = t; useTool(e); } };
if (!q.has('test')) requestAnimationFrame(t => { last = t; frame(t); }); else draw(1, H); $('load').classList.add('off');
