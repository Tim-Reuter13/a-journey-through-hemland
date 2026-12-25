import * as THREE from 'three';
import { World } from './physics.js';
import { buildWorld } from './world.js';
import { FX } from './fx.js';
import { Sound } from './audio.js';
import { NPC } from './npc.js';
import { NAMES, BONES } from './human.js';
import { STYLES, COLORS } from './hair.js';
import { OBST } from './parcours.js';

const $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp;
const q = new URLSearchParams(location.search);
const touch = matchMedia('(pointer:coarse)').matches;

// ── Renderer ──
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); } catch { $('load').textContent = 'Dein Browser kann hier leider kein WebGL.'; throw new Error('kein WebGL'); }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
let dpr = Math.min(devicePixelRatio || 1, touch ? 1.75 : 2);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(46, 1, 0.05, 260);
const phys = new World(), W = buildWorld(scene, phys), fx = new FX(scene, phys), sound = new Sound();
if (touch) W.sun.shadow.mapSize.set(1536, 1536);
const npc = new NPC({ scene, phys, world: W, fx, sound, low: touch || q.has('low') }), brain = npc.brain;
const resize = () => { renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < 1 ? 56 : 42; cam.updateProjectionMatrix(); };
let sized = false; addEventListener('resize', () => { sized = false; }); resize(); // Größe erst direkt vor dem Zeichnen ändern, sonst blitzt die leere Leinwand auf

// ── Kamera ──
const C = { yaw: 0.45, pitch: 0.2, dist: 4.4, tgt: V(0, 1, 0), dy: 0, dp: 0, shake: 0 };
function camera(dt) {
  C.yaw += C.dy; C.pitch = clamp(C.pitch + C.dp, -0.05, 1.35); C.dy *= Math.exp(-dt * 9); C.dp *= Math.exp(-dt * 9);
  const c = npc.B.chest.p, p = npc.B.pelvis.p, k = 1 - Math.exp(-dt * 4.5); C.tgt.lerp(V((c.x + p.x) / 2, Math.max(0.35, (c.y + p.y) / 2 - 0.12), (c.z + p.z) / 2).lerp(npc.B.head.p, 1 - THREE.MathUtils.smoothstep(C.dist, 1.1, 2.6)), k * (C.dist < 1.6 ? 1.6 : 1));
  const cp = Math.cos(C.pitch), o = V(Math.sin(C.yaw) * cp, Math.sin(C.pitch), Math.cos(C.yaw) * cp); cam.position.copy(C.tgt).addScaledVector(o, C.dist); cam.position.y = Math.max(0.15, cam.position.y); C.shake *= Math.exp(-dt * 4);
  if (C.shake > 0.002) cam.position.add(V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(C.shake)); cam.lookAt(C.tgt); brain.player.copy(cam.position);
  for (const f of W.fades) { // verdeckt der Block die Sicht, wird er durchsichtig
    let hit = false; for (let i = 1; i < 14 && !hit; i++) { const u = i / 14, x = C.tgt.x + (cam.position.x - C.tgt.x) * u, y = C.tgt.y + (cam.position.y - C.tgt.y) * u, z = C.tgt.z + (cam.position.z - C.tgt.z) * u; hit = y < f.H + 0.05 && Math.abs(x - f.x) < f.hx + 0.05 && Math.abs(z - f.z) < f.hz + 0.02 && u > 0.12; }
    f.o += ((hit ? 0.22 : 1) - f.o) * (1 - Math.exp(-dt * 8)); for (const m of f.m) { m.opacity = f.o; m.depthWrite = f.o > 0.9; } }
  const l = V(C.tgt.x, 0, C.tgt.z); W.sun.target.position.set(Math.round(l.x * 2) / 2 * (Math.abs(l.x) > 3 ? 0.6 : 0.35), 0, l.z > 7 ? Math.round(l.z) : l.z * 0.35); W.sun.position.set(9, 8.5, 8).add(W.sun.target.position);
}

// ── Treffererkennung ──
const ray = new THREE.Raycaster(), nd = new THREE.Vector2(); ray.near = 0.05; ray.far = 60;
const setRay = e => { nd.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(nd, cam); };
const boneOf = f => { const g = npc.human.mesh.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight; let b = 0, w = -1; for (let k = 0; k < 4; k++) { const x = sw.getComponent(f.a, k); if (x > w) { w = x; b = si.getComponent(f.a, k); } } let n = npc.human.list[b]; while (!BONES[n.name]) n = n.parent; return n.name; };
function hitNPC(e, fat = 0.05) { setRay(e); const h = ray.intersectObject(npc.human.mesh, false)[0]; if (h) return { bone: boneOf(h.face), point: h.point, t: h.distance }; const s = phys.raycast(ray.ray.origin, ray.ray.direction, b => b.group === 'npc', fat); return s ? { bone: s.body.name, point: s.point, t: s.t } : null; }
function hitProp(e, fat = 0.05) { setRay(e); return phys.raycast(ray.ray.origin, ray.ray.direction, b => b.group !== 'npc', fat); }
function hitGround(e) { setRay(e); const o = ray.ray.origin, d = ray.ray.direction; let best = null, bt = 60; for (const s of [{ y: 0 }, ...phys.statics.filter(s => s.walk).map(s => ({ y: s.c.y + s.half.y, s }))]) { const t = (s.y - o.y) / d.y; if (t > 0 && t < bt) { const p = o.clone().addScaledVector(d, t); if (!s.s || (Math.abs(p.x - s.s.c.x) < s.s.half.x && Math.abs(p.z - s.s.c.z) < s.s.half.z)) { bt = t; best = p; } } } return best; }

// ── Werkzeuge ──
const TOOLS = {
  hand: ['Greifen', 'Körperteil oder Gegenstand festhalten und ziehen'], schubs: ['Schubsen', 'Tipp Kalle an, um ihn wegzustoßen'], schlag: ['Schlagen', 'Tippen schlägt zu. Halten holt aus, und er sieht es kommen.', 1], schuss: ['Schießen', 'Trifft genau dort, wo du tippst. Kalle blutet.', 1], schmerz: ['Schmerz', 'Tut weh, ohne ihn zu verletzen', 1], kitzeln: ['Kitzeln', 'Vielleicht mag er dich danach wieder'], verband: ['Verbinden', 'Tipp eine Wunde an. Am Rücken kommt er selbst nicht hin.'], ball: ['Ball werfen', 'Tipp Kalle an. Wenn er dir traut, fängt er und wirft zurück.'], ziel: ['Hinschicken', 'Tipp auf den Boden oder den Kletterblock'] };
let tool = 'hand';
function useTool(e) {
  if (tool === 'ziel') { const g = hitGround(e); if (g) { fx.ring(g.clone().setY(g.y + 0.05), cam, 0xf0b23a, 0.3); brain.run('befehl', brain.goTo(g), 2, 'folgt deinem Wink'); } return; }
  if (tool === 'ball') { const h = hitNPC(e); setRay(e); const to = h ? h.point : (hitGround(e) || ray.ray.origin.clone().addScaledVector(ray.ray.direction, 8)); throwBall(to, !!h); return; }
  const h = hitNPC(e, tool === 'schuss' ? 0.02 : 0.06), d = ray.ray.direction.clone(), p = hitProp(e);
  if (p && (!h || p.t < h.t)) { if (tool === 'schuss') { sound.shot(); sound.knock(6); fx.puff(p.point, 4, 0.05); } else if (tool === 'schlag' || tool === 'schubs') sound.knock(5); p.body.impulse(d.clone().multiplyScalar(tool === 'schuss' ? 12 : tool === 'schmerz' || tool === 'kitzeln' ? 0 : 22 * Math.min(1, p.body.mass / 6)), p.point); return; }
  if (tool === 'schuss') { sound.shot(); C.shake = 0.03; }
  if (!h) { if (tool === 'schuss') { const g = hitGround(e); if (g) { fx.puff(g, 5, 0.05); if (g.distanceTo(npc.B.pelvis.p) < 2.5) { brain.feel('schreck', 1); brain.feel('angst', 0.5); brain.trust -= 0.1; if (npc.state === 'up') brain.do(Math.random() < 0.5 ? 'fliehen' : 'angst', 3); } } } return; }
  if (tool === 'verband') { const w = npc.wounds.filter(w => !w.band && !w.palm).map(w => [npc.B[w.bone].toWorld(w.local, V()).distanceTo(h.point), w]).sort((a, b) => a[0] - b[0])[0]; if (!w || w[0] > 0.3) { brain.say('Da ist nichts, danke.', 1.4); return; } const o = w[1]; o.band = 1; o.bleed *= 0.1; o.pain *= 0.3; o.sev *= 0.5; npc.injury[o.bone] *= 0.4; sound.tear(); brain.helped(o); return; }
  fx.ring(h.point, cam, tool === 'schmerz' ? 0xff7a50 : 0xffffff, 0.13);
  if (tool === 'schubs') { const f = d.setY(0.05).normalize(); sound.punch(); npc.hit(h.bone, h.point, f.multiplyScalar(150 * power), 0, 'schubs'); brain.pushed(); }
  else if (tool === 'schlag') { sound.punch(); C.shake = 0.02; npc.hit(h.bone, h.point, d.multiplyScalar(34 * power), (h.bone === 'head' ? 0.5 : 0.42) * power, 'schlag'); }
  else if (tool === 'schuss') { fx.burst(h.point, 9, d.clone().negate(), 1.3); fx.burst(h.point.clone().addScaledVector(d, 0.12), 9, d, 2.4); npc.hit(h.bone, h.point, d.multiplyScalar(13), 0.85, 'schuss'); }
  else if (tool === 'schmerz') npc.hurt(h.bone, h.point, 0.62, 'schmerz', d);
  else if (tool === 'kitzeln') brain.tickle();
}
function throwBall(to, hitTo) { const b = W.ball; if (b.held) npc.dropAll(); const o = cam.position.clone().addScaledVector(ray.ray.direction, 0.6).add(V(0, -0.25, 0)); o.y = Math.max(0.3, o.y); b.enabled = true; b.p.copy(o); b.lp.copy(o); b.ignoreNpc = false; b.wake(); const d = to.clone().sub(o), T = clamp(d.length() / 7.2, 0.35, 1.1); b.v.set(d.x / T, d.y / T + 4.9 * T, d.z / T); b.w.set(8, 2, 0); b.thrown = 2; if (hitTo) brain.incoming(b); sound.noise(900, 0.8, 0.12, 0.2); }

// ── Zeiger: tippen = Werkzeug, wischen = Kamera, zwei Finger = Zoom ──
const ptr = new Map(); let drag = null, pinch = 0;
const cv = $('c');
cv.addEventListener('pointerdown', e => {
  sound.unlock(); cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptr.size === 2) { endGrab(); drag = null; const [a, b] = [...ptr.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); return; }
  if (ptr.size > 2) return; drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false };
  if (/schlag|schuss|schubs/.test(tool)) { const h = hitNPC(e, 0.05); if (h) { brain.threat(h.bone, tool); drag.aim = true; } }
  if (tool === 'hand') { const h = hitNPC(e, 0.04), p = hitProp(e, 0.05); let b = null, pt = null, t = 0; if (h && (!p || h.t <= p.t)) { b = npc.B[h.bone]; pt = h.point; t = h.t; } else if (p) { b = p.body; pt = p.point; t = p.t; } if (b) { phys.grab = { body: b, local: b.toLocal(pt, V()), target: pt.clone(), k: b.group === 'npc' ? 9000 : 2600, maxF: b.group === 'npc' ? 1500 : 420 }; drag.grab = t; drag.npc = b.group === 'npc'; fx.ring(pt, cam, 0xf0b23a, 0.12); if (drag.npc) brain.grabbed(b.name); } }
}, { passive: true });
cv.addEventListener('pointermove', e => {
  const o = ptr.get(e.pointerId); if (!o) return; const dx = e.clientX - o.x, dy = e.clientY - o.y; o.x = e.clientX; o.y = e.clientY;
  if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); C.dist = clamp(C.dist * pinch / (d || 1), 0.5, 13); pinch = d; C.dy = -dx * 0.0025; return; }
  if (!drag) return; if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 9) drag.moved = true;
  if (drag.grab) { setRay(e); const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(cam.getWorldDirection(V()), phys.grab.target), h = ray.ray.intersectPlane(pl, V()); if (h) { h.y = clamp(h.y, 0.05, 2.9); const c = npc.B.pelvis.p; h.x = clamp(h.x, c.x - 2.2, c.x + 2.2); h.z = clamp(h.z, c.z - 2.2, c.z + 2.2); phys.grab.target.copy(h); } } else if (drag.moved) { C.dy = -dx * 0.0062; C.dp = dy * 0.0045; }
});
const endGrab = () => { if (phys.grab) { if (phys.grab.body.group === 'npc') brain.letGo(); phys.grab = null; } };
let power = 1; const up = e => { brain.threatEnd(); ptr.delete(e.pointerId); if (drag && e.type === 'pointerup' && !drag.moved && !drag.grab && performance.now() - drag.t < (drag.aim ? 5000 : 450) && tool !== 'hand') { power = clamp(1 + (performance.now() - drag.t - 350) / 1500, 1, 1.7); useTool(e); power = 1; } else if (drag && !drag.moved && tool === 'hand' && !drag.grab) { const g = hitGround(e); if (g) brain.focus(g, 1.5, 2); } endGrab(); if (!ptr.size) drag = null; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); C.dist = clamp(C.dist * Math.exp(e.deltaY * 0.001), 0.5, 13); }, { passive: false }); addEventListener('contextmenu', e => e.preventDefault());

// ── Welt-Ereignisse ──
let quake = 0, wind = 0, rain = 0;
const WORLD = {
  knall: ['Explosion', () => { const a = Math.random() * 6.28, r = 1.6 + Math.random() * 0.8, o = npc.B.pelvis.p.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r)).setY(0.15); sound.boom(); C.shake = 0.16; fx.puff(o, 18, 0.45); for (const b of phys.bodies) { if (!b.enabled) continue; const d = b.p.clone().sub(o), l = d.length(); if (l > 5) continue; const k = (1 - l / 5) ** 1.4; b.wake(); b.v.add(d.normalize().add(V(0, 0.55, 0)).multiplyScalar(k * (b.group === 'npc' ? 7.5 : 9))); b.w.add(V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(k * 8)); } npc.fall('explosion'); npc.hurt(['chest', 'thighL', 'uarmR', 'spine'][Math.random() * 4 | 0], npc.B.chest.p.clone().add(V(0, 0, 0.1)), 0.5, 'ding'); brain.feel('angst', 0.9); brain.feel('schreck', 1); }],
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
const TABS = {
  Werkzeug: Object.entries(TOOLS).map(([k, t]) => ({ k, t: t[0], tool: true, hot: t[2] })),
  Körper: [['Umfallen', () => npc.fall('befehl')], ['Stolpern', cmd('stolpern')], ['Ohnmacht', () => npc.knockout(5, 'Ohnmacht')], ['Bauchweh', () => npc.hurt('spine', npc.B.spine.toWorld(V(0, 0, 0.11), V()), 0.7, 'schmerz')], ['Kopfweh', () => npc.hurt('head', npc.B.head.toWorld(V(0.05, 0.04, 0.07), V()), 0.6, 'schmerz')], ['Fuß gestoßen', () => npc.hurt('footL', npc.B.footL.toWorld(V(0, 0.02, 0.1), V()), 0.6, 'schmerz')], ['Verbinden', cmd('verbinden')], ['Heilen', () => { npc.heal(); brain.trust = Math.max(brain.trust, 0.6); brain.emo.angst = 0; brain.emo.trauer = 0; brain.say('Oh. Wie weggeblasen!', 1.8, 2); }]],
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
$('reset').onclick = () => { brain.course = null; brain.stop(); npc.dropAll(); npc.heal(); npc.out = false; npc.stun = 0; W.reset(); fx.clean(); npc.place(V(0, 0, 0.5), 0.2); npc.anim.keys = null; brain.trust = 0.7; Object.assign(brain.emo, { freude: 0.3, angst: 0, wut: 0, trauer: 0, ekel: 0, schreck: 0 }); quake = wind = rain = 0; sound.rain(false); brain.cold = false; npc.wet = npc.sweat = 0; mark.wind = mark.mond = mark.regen = mark.kalt = false; phys.gravity = -9.81; chips(); };
$('card').onclick = () => { const c = $('card'); c.setAttribute('aria-expanded', c.getAttribute('aria-expanded') !== 'true'); };
if (/\/kalle\/?(index\.html)?$/.test(location.pathname)) $('home').hidden = false;
const BARS = [['Blut', () => npc.blood, '#d8452f'], ['Durst', () => brain.need.durst, '#6fc3d2'], ['Hunger', () => brain.need.hunger, '#f0b23a'], ['Müde', () => brain.need.muede, '#a9b7d8'], ['Schmerz', () => clamp(npc.totalPain, 0, 1), '#ff7a50', 1], ['Angst', () => brain.emo.angst, '#c9a6e0', 1], ['Wut', () => brain.emo.wut, '#e8573a', 1], ['Freude', () => brain.emo.freude, '#9ccf6a', 1], ['Vertrauen', () => brain.trust, '#f6ecd6', 1]];
$('needs').innerHTML = BARS.map(b => `<span class="${b[3] ? 'x' : ''}">${b[0]}</span><i class="${b[3] ? 'x' : ''}" style="--c:${b[2]}"></i>`).join(''); const bars = [...$('needs').querySelectorAll('i')];
const mood = () => { const E = brain.emo; if (npc.out) return 'weg'; if (npc.totalPain > 0.6) return 'Schmerzen'; const m = [['angst', 'ängstlich', 0.4], ['wut', 'wütend', 0.35], ['trauer', 'traurig', 0.4], ['ekel', 'angewidert', 0.3], ['schreck', 'erschrocken', 0.4]].filter(a => E[a[0]] > a[2]).sort((a, b) => E[b[0]] - E[a[0]])[0]; if (m) return m[1]; if (brain.need.muede > 0.7) return 'müde'; return E.freude > 0.55 ? 'happy' : brain.trust < 0.3 ? 'misstrauisch' : 'ruhig'; };

// ── Sprechblase ──
const bub = $('bubble'); let bT = 0; brain.onSay = (t, d) => { bub.textContent = t; bT = d; bub.classList.add('on'); };
const pv = V(); function bubble(dt) { if (bT <= 0) return; bT -= dt; if (bT <= 0) { bub.classList.remove('on'); return; } pv.copy(npc.human.bones.head.position).add(V(0, 0.27, 0)).project(cam); const w = bub.offsetWidth, h = bub.offsetHeight, x = clamp((pv.x + 1) / 2 * innerWidth - w / 2, 6, innerWidth - w - 6), y = clamp((1 - pv.y) / 2 * innerHeight - h - 8, 8, innerHeight - 200); bub.style.transform = `translate(${x}px,${y}px)`; }

// ── Hauptschleife ──
let slow = 1, acc = 0, last = performance.now(), ui = 0, ft = 16, slowN = 0; const H = 1 / 60;
phys.onImpact = b => { if (b.group === 'npc' || b.held) return; const i = b.impact; if (i < 1.1) return; const now = phys.time; if (b.lastS && now - b.lastS < 0.09) return; b.lastS = now; b.isBall && b.half.x > 0.1 ? sound.bounce(i) : sound.knock(i * (b.small ? 0.5 : 1)); };
export function step() {
  if (quake > 0) { quake -= H; const k = Math.min(1, quake) * 16, t = phys.time; phys.shake.set(Math.sin(t * 31) * k, 0, Math.cos(t * 27) * k); C.shake = Math.max(C.shake, 0.03); if (npc.state === 'up') { npc.anim.vel.x += Math.sin(t * 5.3) * 0.09; npc.anim.vel.z += Math.cos(t * 4.1) * 0.09; npc.balance = Math.min(npc.balance, 0.5); } } else phys.shake.set(0, 0, 0);
  if (wind) { const g = 0.6 + 0.4 * Math.sin(phys.time * 0.9) + 0.35 * Math.sin(phys.time * 2.7); phys.wind.set(4.2 * g, 0, 1.4 * g); W.wind.set(7.5 * g, 0, 2.6 * g); if (npc.state === 'up') { npc.anim.vel.x += 0.026 * g; npc.anim.lean.x += (-0.12 * g - npc.anim.lean.x) * 0.05; } if (Math.random() < 0.02) sound.noise(420, 0.7, 0.09, 1.4); } else { phys.wind.set(0, 0, 0); const t = phys.time, g = 0.45 + 0.4 * Math.sin(t * 0.6) + 0.25 * Math.sin(t * 1.9); W.wind.set(0.9 * g, 0, 0.35 * g); }
  W.rain += clamp(rain - W.rain, -H * 0.5, H * 0.5);
  for (const b of W.props) if (b.enabled && !b.held && !b.asleep) { if (b.thrown) b.thrown = Math.max(0, b.thrown - H); const d = npc.headPos.clone().sub(b.p).setY(0), l = d.length(), v = b.v.length(); if (v > 3.4 && l < 6 && b.v.dot(d) / (v * l || 1) > 0.9 && l / v < 0.55 && now(b)) brain.incoming(b); else if (v > 2.5 && b.v.y < -2 && b.mass > 2 && l < 0.7 && b.p.y > npc.headPos.y + 0.3 && now(b)) brain.incoming(b); }
  W.par.step(H); npc.update(H); phys.step(H, 8); npc.post(H); W.tidy();
}
const now = b => { if (b.inc && phys.time - b.inc < 1) return false; b.inc = phys.time; return true; };
function water(t) { const w = W.water; if (!w.visible) return; const M = new THREE.Matrix4(); for (let i = 0; i < 14; i++) { const u = ((t * 1.9 + i / 14) % 1), y = 0.62 * u - 0.78 * u * u; M.makeTranslation(0, y, -0.1 + u * 0.24); w.setMatrixAt(i, M); } w.instanceMatrix.needsUpdate = true; }
export function draw(a, dt) {
  npc.render(a, dt, cam, innerHeight * dpr); fx.updateExtra(dt, npc, W.rain, W.wind); { const r = W.rain; W.sky.material.uniforms.uR.value = r; W.sun.intensity = 3.1 - 2.2 * r; W.hemi.intensity = 1.35 + 0.35 * r; scene.fog.color.setRGB(0.87 - 0.35 * r, 0.62 - 0.05 * r, 0.39 + 0.19 * r); } for (const b of W.props) { if (b.held && !b.enabled) continue; b.mesh.visible = b.enabled; if (b.enabled) { b.mesh.position.lerpVectors(b.lp, b.p, a); b.mesh.quaternion.slerpQuaternions(b.lq, b.q, a); } }
  W.par.draw(); fx.update(dt); water(phys.time); if (sound.music) { const k = 1 + 0.04 * Math.max(0, Math.sin(sound.phase() * Math.PI * 2)); W.radio.scale.set(k, 2 - k, k); }
  if (!sized) { sized = true; resize(); } camera(dt / (slow === 1 ? 1 : slow)); renderer.render(scene, cam);
}
function frame(t) {
  requestAnimationFrame(frame); const real = Math.min(0.1, (t - last) / 1000); last = t; const dt = real * slow; acc = Math.min(acc + dt, 0.07); while (acc >= H) { step(); acc -= H; } draw(acc / H, dt); sound.beat(real); bubble(real);
  if (hintT > 0 && (hintT -= real) <= 0) $('hint').textContent = '';
  if ((ui -= real) < 0) { ui = 0.15; bars.forEach((b, i) => b.style.setProperty('--v', BARS[i][1]().toFixed(2))); $('mood').textContent = mood(); $('doing').textContent = brain.log + (brain.course?.full && brain.course.t0 ? ' · ' + (phys.time - brain.course.t0).toFixed(0) + ' s' : ''); }
  ft += (real * 1000 - ft) * 0.03; if (ft > 27 && ++slowN > 90 && dpr > 0.9 && !q.has('test')) { slowN = 0; dpr = Math.max(0.85, dpr * 0.82); if (dpr < 1.1) W.sun.shadow.mapSize.width > 1024 && (W.sun.shadow.mapSize.set(1024, 1024), W.sun.shadow.map?.dispose(), W.sun.shadow.map = null); sized = false; ft = 18; }
}
document.addEventListener('visibilitychange', () => { last = performance.now(); if (document.hidden) sound.ctx?.suspend(); else sound.ctx?.resume(); });
for (let i = 0; i < 40; i++) step();
C.tgt.copy(npc.B.chest.p).setY(1); window.KALLE = { npc, brain, phys, W, fx, C, cam, step, draw, scene, renderer, WORLD, TABS, NAMES, V, sound, useTool: (t, e) => { tool = t; useTool(e); } };
if (!q.has('test')) requestAnimationFrame(t => { last = t; frame(t); }); else draw(1, H); $('load').classList.add('off');
