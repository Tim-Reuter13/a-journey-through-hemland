// Alle Menschen im Spiel: Aussehen, Kleidung, Alltag. Körper, Bewegung und Verhalten kommen aus ../mensch.
import * as THREE from 'three';
import { NPC } from '../mensch/npc.js';
import { Hair } from '../mensch/hair.js';
import { sweepSwords } from '../mensch/sword.js';
import { ladeKern } from '../mensch/kern.js';
import { ladeMensch, stufe } from '../mensch/koerper.js';
import { ladeKleider } from '../mensch/kleidung.js';
import { ladeBewegung, ladeAufstehen } from '../mensch/bewegung.js';
import { ladeRegler, fertig, stil } from '../mensch/creator.js';
import { hautBild } from '../mensch/human.js';
import { angDiff } from '../mensch/animator.js';
import { Gewand, TEIL as T, DING as D } from './gewand.js';
import { STEG, LICHT } from './insel.js';
import { anBord } from './welt.js';
import { X0 } from './schiff.js';
import { DECK } from './rumpf.js';
Hair.spaet = true; // die Frisur setzt stil(), nicht schon der Konstruktor
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = Math.random, pick = a => a[(R() * a.length) | 0], rr = (a, b) => a + R() * (b - a), { clamp } = THREE.MathUtils;
export async function ladeMenschen() { await Promise.all([ladeKern('daten/kern.wasm'), ladeMensch('daten/mensch2.gz', 'daten/lod.gz'), ladeKleider('daten/kleider.gz'), ladeRegler('daten/regler.json'), ladeBewegung('daten/bewegung.gz'), ladeAufstehen('daten/aufstehen.gz')]); }

const LEDER = 0x4a2f1c, SCHWARZ = 0x141216;
const t = (teil, art, farbe, o) => ({ teil, art, farbe, ...o });
// Gewänder. hemd: Farbe des frei fallenden Leinenhemds (Stoffsimulation) oder null
export const GEWAND = {
  abenteurer: k => [t(T.hemd, 'leinen', k.hemd ?? 0x9c8f76), t(T.hose, 'leder', k.hose ?? 0x3a2c22), t(T.stiefel(0.46), 'leder', k.stiefel ?? 0x2c1c12), t(T.aermel(0.545), 'leinen', k.hemd ?? 0x9c8f76), k.weste === 'kette' ? t(T.kette, 'kette', 0x8a9096) : k.weste === 'keine' ? null : t(T.weste(0.96, 1.49), 'leder', k.westeF ?? 0x4a2f1c, { saum: '#2a1a10' }), k.weste === 'keine' ? null : k.weste === 'kette' ? { frei: 1, art: 'kette', farbe: 0x8a9096, y0: 1.0, y1: 0.70, weit: 0.055, abst: 0.026, falten: 0.5 } : { frei: 1, art: 'leder', farbe: k.westeF ?? 0x4a2f1c, y0: 1.0, y1: 0.74, weit: 0.075, abst: 0.026, falten: 0.6 }, t(T.guertel(0.985, 0.05), 'leder', 0x2a1a10), D.schnalle(1.01), D.tasche(), t(T.handschuh, 'leder', 0x33221a), k.mantel ? { frei: 1, art: 'wolle', farbe: k.mantelF ?? 0x2a3038, y0: 1.49, y1: 0.42, weit: 0.16, von: 0.22, bis: 0.78, abst: 0.045, an: 'chest', schwer: 1.1, falten: 0.9 } : null],
  // Hafenmeister: knielanger Rock mit Knöpfen, Filzhut; Fischer: Kittel und Strohhut; Schmied: Lederschürze über dem Hemd
  hafen: () => [t(T.hemd, 'leinen', 0xa79b82), t(T.hose, 'wolle', 0x3b3630), t(T.stiefel(0.44), 'leder', 0x2a1d13), t(T.aermel(0.545, 0.013), 'wolle', 0x2b3a46), t(T.weste(0.96, 1.505), 'wolle', 0x2b3a46, { saum: '#6a5230' }), { frei: 1, art: 'wolle', farbe: 0x2b3a46, y0: 0.99, y1: 0.55, weit: 0.10, von: 0.07, bis: 0.93, abst: 0.030, saum: null }, t(T.guertel(), 'leder', 0x3a2616), D.schnalle(), D.tasche(), D.filzhut(0x2a2620)],
  fischer: () => [t(T.hemd, 'leinen', 0x8f866c), t(T.hose, 'leinen', 0x5b5542), t(T.stiefel(0.36), 'leder', 0x3a2a1c), t(T.aermel(0.42), 'leinen', 0x8f866c), t(T.weste(0.96, 1.495), 'wolle', 0x4c5a4a), { frei: 1, art: 'wolle', farbe: 0x4c5a4a, y0: 0.99, y1: 0.74, weit: 0.05, abst: 0.022, falten: 0.6 }, t(T.guertel(), 'leder', 0x3a2616), D.strohhut()],
  schmied: () => [t(T.hemd, 'leinen', 0x7c7058), t(T.hose, 'leder', 0x33271d), t(T.stiefel(0.38), 'leder', 0x241812), t(T.aermel(0.30), 'leinen', 0x7c7058), t(T.weste(0.97, 1.44), 'leder', 0x4a3120, { saum: '#20140c' }), { frei: 1, art: 'leder', farbe: 0x4a3120, y0: 1.0, y1: 0.48, weit: 0.04, von: -0.20, bis: 0.20, abst: 0.020, falten: 0.3 }, t(T.guertel(1.0, 0.055), 'leder', 0x20140c), t(T.handschuh, 'leder', 0x3a2616)],
  wirtin: k => [{ frei: 1, art: 'wolle', farbe: k?.rock ?? 0x6a2f26, y0: 1.03, y1: 0.09, weit: 0.17, abst: 0.012, falten: 0.8, fz: 14, schurz: k?.schurz ?? 0xa79c84 }, t(T.hemd, 'leinen', 0xb3a88e), t({ f: 'min(min(y-.95,1.47-y-.5*max(0.,.09-a)*smoothstep(-.03,.03,z)),.2-a+.3*max(0.,y-1.42))', d: 0.0100, lose: 1, falt: 0.0014 }, 'wolle', k?.rock ?? 0x6a2f26), t(T.aermel(0.40, 0.012), 'leinen', 0xb3a88e), t(T.guertel(1.0, 0.03), 'leder', 0x3a2418), t(T.stiefel(0.30), 'leder', 0x2a1a10), k?.kopf === 'tuch' ? D.haube(k.tuch ?? 0xa89a80, 1, 0.009) : k?.kopf === 'haube' ? D.haube(0xb9b09a, 0, 0.009) : null],
  haendler: () => [t(T.hemd, 'leinen', 0xb0a487), t(T.hose, 'wolle', 0x4a3a22), t(T.stiefel(0.40), 'leder', 0x2a1a10), t(T.aermel(0.545, 0.012), 'wolle', 0x7a3b22), t(T.weste(0.96, 1.505), 'wolle', 0x7a3b22, { saum: '#b89048' }), { frei: 1, art: 'wolle', farbe: 0x7a3b22, y0: 1.0, y1: 0.50, weit: 0.095, abst: 0.026, falten: 0.6 }, t(T.guertel(), 'leder', 0x3a2616), D.schnalle(), D.muetze(0x3c2a3a), D.tasche()],
  wache: () => [t(T.hemd, 'leinen', 0x8d8168), t(T.hose, 'wolle', 0x2e2a26), t(T.stiefel(0.45), 'leder', 0x1f1712), t(T.kette, 'kette', 0x858b90), t(T.aermel(0.545, 0.010), 'wolle', 0x4a3a30), t(T.weste(0.96, 1.47), 'wolle', 0x5e2620, { saum: '#8a7040', d: 0.024 }), { frei: 1, art: 'wolle', farbe: 0x5e2620, y0: 1.0, y1: 0.66, weit: 0.075, abst: 0.030, falten: 0.6 }, t(T.guertel(0.985, 0.05), 'leder', 0x20140c, { d: 0.029 }), t(T.handschuh, 'leder', 0x2a1c12), D.haube(0x8f866f, 0, 0.007), D.helm()],
  // Einfache Leute: kurzer Rock, Hose, Haube
  bauer: k => [t(T.hemd, 'leinen', 0x9b9078), t(T.hose, 'wolle', k?.hose ?? 0x4a4638), t(T.stiefel(k?.st ?? 0.30), 'leder', 0x33241a), t(T.aermel(0.545, 0.012), 'wolle', k?.f ?? 0x6b6a4e), t(T.weste(0.96, 1.505), 'wolle', k?.f ?? 0x6b6a4e), { frei: 1, art: 'wolle', farbe: k?.f ?? 0x6b6a4e, y0: 1.0, y1: 0.66, weit: 0.07, abst: 0.026, falten: 0.7 }, t(T.guertel(), 'leder', 0x3a2616), D.tasche(), k?.kopf === 'haube' ? D.haube(0xaaa088, 0, 0.009) : k?.kopf === 'muetze' ? D.muetze(k.mf ?? 0x4a3a2a) : k?.kopf === 'stroh' ? D.strohhut() : null],
  jaeger: k => [t(T.hemd, 'leinen', 0x4a443a), t(T.hose, 'leder', 0x1c1816), t(T.stiefel(0.50), 'leder', 0x14100e), t(T.aermel(0.545, 0.013), 'leder', 0x2a211c), t(T.weste(0.96, 1.51), 'leder', 0x2a211c, { saum: '#6a1a18' }), { frei: 1, art: 'leder', farbe: 0x2a211c, y0: 0.99, y1: 0.34, weit: 0.14, von: 0.06, bis: 0.94, abst: 0.032, falten: 0.6 }, t(T.guertel(0.985, 0.055), 'leder', 0x4a1614, { d: 0.029 }), D.schnalle(1.012), t(T.handschuh, 'leder', 0x14100e), k?.hut === 'kapuze' ? D.haube(0x2a201b, 1, 0.009) : k?.hut === 'ohne' ? null : D.filzhut(0x1c1715, 1)],
  // Morwen: nachtblaues Samtkleid, Ledermieder, Wollumhang mit Pelzkragen, Silberreif
  hexe: () => [t(T.stiefel(0.44), 'leder', 0x1c1513), t({ f: 'min(min(y-.95,1.470-y-1.25*max(0.,.100-a)*smoothstep(-.02,.045,z)),.215-a+.3*max(0.,y-1.42))', d: 0.0065 }, 'samt', 0x121a2c, { saum: '#8f969e' }), t(T.aermel(0.575, 0.0075), 'samt', 0x121a2c, { saum: '#8f969e' }), t({ f: 'min(y-.965+.045*max(0.,1.-a*9.)*smoothstep(0.,.05,z),1.235+.030*max(0.,1.-a*14.)-y)', d: 0.0125 }, 'korsett', 0x2a1c17, { saum: '#6f6a62' }), { frei: 1, art: 'samt', farbe: 0x121a2c, y0: 1.035, y1: 0.05, weit: 0.20, abst: 0.013, falten: 0.85, fz: 15, zipfel: 0.02 }, t(T.guertel(0.985, 0.022), 'leder', 0x1f1512, { d: 0.0165 }), D.schnalle(0.997), { frei: 1, art: 'wolle', farbe: 0x1b1f22, y0: 1.475, y1: 0.12, weit: 0.17, von: 0.24, bis: 0.76, abst: 0.045, an: 'chest', schwer: 1.1, falten: 0.9 }, D.pelz(), D.anhaenger()],
};
const MANN = [0.5, 0.3, 0.45, 0.3, -0.35, -0.35, 0, 0.9, 0.25, -0.2, 0.45, 0.6, 0.1, -0.45, 0.1], FRAU = [0.05, -0.5, 0.05, 0.5, 0.25, -0.1, 0.25, -0.4, -0.25, -0.5, 0, 0.15, 0.3, 0.35, -0.1], m = o => ({ g: 0, stark: 1.15, reg: MANN, brauD: 1.1, brauB: -0.45, brauM: 1.2, haarig: 0.5, ...o }), f = o => ({ g: 1, stark: 0.9, reg: FRAU, brauD: 0.75, brauB: -0.1, brauM: 1.0, fein: 0.45, ...o });
export const WER = {
  hafenmeister: { n: 'Aldous Kern', titel: 'Hafenmeister', hoch: 0.8, dreck: 0.25, dna: m({ alt: 58, mus: 0.55, gew: 0.60, haut: 'm3', iris: 0x53707c, seed: 101, bart: 0.6, voll: true, bartL: 0.022, frisur: 'schulter', haarfarbe: 5 }), hemd: null, gewand: 'hafen', schuhe: 0x1f1712 },
  fischer: { n: 'Jorun', hoch: 1.0, dreck: 1, dna: m({ alt: 52, mus: 0.62, gew: 0.46, haut: 'm4', iris: 0x4e6a70, seed: 118, bart: 0.7, voll: true, bartL: 0.040, frisur: 'kurz', haarfarbe: 5 }), hemd: null, gewand: 'fischer', schuhe: 0x3a2a1c },
  schmied: { n: 'Barra', hoch: 0.78, dreck: 1, dna: m({ alt: 39, mus: 1, gew: 0.62, haut: 'm8', afrika: 1, reg: [0.3, 0.4, 0.4, 0.4, 0, 0, 0, 0.7, 0.1, 0, 0.2, 0.2, 0, 0, 0], iris: 0x1e120b, seed: 6, bart: 0.8, voll: true, bartL: 0.024, frisur: 'glatze', haarfarbe: 3 }), hemd: null, gewand: 'schmied', schuhe: 0x241812 },
  wirtin: { n: 'Hedda', hoch: 1.55, dreck: 0.35, dna: f({ alt: 38, mus: 0.5, gew: 0.56, haut: 'f3', iris: 0x5e4426, seed: 201, frisur: 'seitzopf', haarfarbe: 4 }), hemd: null, gewand: 'wirtin', schuhe: 0x2a1a10 },
  haendler: { n: 'Yusuf', hoch: 1.0, dreck: 0.25, dna: m({ alt: 36, mus: 0.55, gew: 0.54, haut: 'm5', ton: -0.2, iris: 0x2c1a10, seed: 133, bart: 0.8, voll: true, bartL: 0.026, frisur: 'mittel', haarfarbe: 3 }), hemd: null, gewand: 'haendler', schuhe: 0x2a1a10 },
  wache: { n: 'Torben', hoch: 0.92, dreck: 0.5, dna: m({ alt: 33, mus: 0.85, gew: 0.5, haut: 'm2', iris: 0x4f7394, seed: 110, bart: 0.6, voll: true, bartL: 0.014, frisur: 'kurz', haarfarbe: 2 }), hemd: null, gewand: 'wache', schuhe: 0x1f1712 },
  holzfaeller: { n: 'Ivo', hoch: 0.85, dreck: 0.9, dna: m({ alt: 44, mus: 0.9, gew: 0.58, haut: 'm1', iris: 0x5e4426, seed: 107, bart: 0.8, voll: true, bartL: 0.045, frisur: 'topf', haarfarbe: 0 }), hemd: null, gewand: 'bauer', g: { f: 0x5a3f2a, hose: 0x3a362e, st: 0.42 }, schuhe: 0x33241a },
  weberin: { n: 'Marta', hoch: 1.4, dreck: 0.35, dna: f({ alt: 56, mus: 0.45, gew: 0.60, haut: 'f4', iris: 0x53707c, seed: 217, frisur: 'kurz', haarfarbe: 5 }), hemd: null, gewand: 'wirtin', g: { rock: 0x3c4a54, schurz: 0x8d8570, kopf: 'tuch', tuch: 0xa39880 }, schuhe: 0x2a1a10 },
  knecht: { n: 'Till', hoch: 1.05, dreck: 1, dna: m({ alt: 27, mus: 0.65, gew: 0.42, haut: 'm2', iris: 0x4d6a4a, seed: 130, bart: 0.25, frisur: 'kurz', haarfarbe: 2 }), hemd: null, gewand: 'bauer', g: { f: 0x6b6a4e, kopf: 'haube' }, schuhe: 0x33241a },
  jaeger1: { n: 'Bruder Ansgar', titel: 'Hexenjäger', hoch: 0.8, feind: 1, koennen: 0.50, mut: 1, dreck: 0.7, dna: m({ alt: 51, mus: 0.8, gew: 0.5, haut: 'm3', iris: 0x6a7478, seed: 124, bart: 0.5, voll: true, bartL: 0.030, frisur: 'schulter', haarfarbe: 5 }), hemd: null, gewand: 'jaeger', schuhe: 0x14100e },
  jaeger2: { n: 'Kolb', titel: 'Hexenjäger', hoch: 0.95, feind: 1, koennen: 0.36, mut: 0.8, dreck: 0.9, dna: m({ alt: 36, mus: 0.85, gew: 0.6, haut: 'm1', iris: 0x3a2414, seed: 115, bart: 0.9, voll: true, bartL: 0.018, frisur: 'kurz', haarfarbe: 4 }), hemd: null, gewand: 'jaeger', g: { hut: 'kapuze' }, schuhe: 0x14100e },
  jaeger3: { n: 'Vrit', titel: 'Hexenjäger', hoch: 1.05, feind: 1, koennen: 0.24, mut: 0.65, dreck: 0.8, dna: m({ alt: 28, mus: 0.6, gew: 0.42, haut: 'm2', iris: 0x4d6a4a, seed: 112, bart: 0.4, frisur: 'modern', haarfarbe: 3 }), hemd: null, gewand: 'jaeger', g: { hut: 'ohne' }, schuhe: 0x14100e },
  hexe: { n: 'Morwen', titel: 'Hexe', hoch: 1.62, koennen: 0.5, mut: 1, fein: true, dreck: 0.12, dna: { g: 1, alt: 27, mus: 0.46, gew: 0.42, haut: 'f2', ton: 0.7, iris: 0x8fb9a4, seed: 0, stark: 0.5, fein: 0.62, reg: [0.12, -0.9, 0.25, 0.75, 0.6, -0.15, 0.7, -0.15, -0.3, -0.6, 0.08, 0.3, 0.85, 0.5, -0.2], brauD: 1.0, brauB: -0.4, brauM: 1.2, frisur: 'halboffen', haarfarbe: 3 }, hemd: null, gewand: 'hexe', schuhe: 0x1c1513, lidG: -0.10, lidMax: 0.14, schminke: [0.95, 0.95, 0.35], lippe: 0x8e1024, lid: 0x24121c },
};
const VOR = { asia: 0, afrika: 0, bart: 0, haarig: 0.35, ton: 0, sohle: 0x1a1512, voll: false, reg: [], stark: 0.8, shirt: 0x9c8f76, hose: 0x3a2c22, schuhe: 0x2c1c12 };
export const dnaVon = d => fertig({ ...VOR, ...d });

// Nach einem Ortswechsel vergisst die Bewegung, wo die Füße vorher standen
export const frisch = n => { const b = n.anim.bew; if (b) { b.an = false; b.fest = null; b.ob = null; b.letzt = null; b.st?.set(0, 0, 0); } };
export class Leute {
  constructor(ctx) { Object.assign(this, ctx); this.alle = []; this.sub = 8; }
  async neu(id, wer, at, yaw = 0) { // eine Person erschaffen
    const w = wer || WER[id], roh = { ...VOR, ...w.dna, schuhe: w.schuhe ?? 0x2c1c12, shirt: w.hemd ?? 0x9c8f76 }; await hautBild(roh.haut).p; const n = new NPC({ scene: this.scene, phys: this.phys, world: this.W, fx: this.fx, sound: this.ton.stimme(w.hoch || 1), low: this.low || !w.fein, id, look: { low: this.low || !w.fein, fein: !!w.fein && !this.low, dna: fertig(roh) } });
    n.human.mesh.visible = n.kleid.g.visible = n.hair.mesh.visible = false; await new Promise(f => setTimeout(f, 0)); n.sound.wer = n; n.wer = w; n.name = w.n; stil(n, roh); const b = n.brain; b.autonomy = false; b.stumm = true; b.trust = 0.6; b.role = w.feind ? 'feind' : 'freund'; b.koennen = w.koennen ?? 0.45; b.mut = w.mut ?? 0.4; b.idleT = 1e9; b.gnade = true; b.lidG = w.lidG || 0; b.lidMax = w.lidMax ?? 1; n.human.setHemd(w.hemd != null); n.kleid.zeige('hose', false); n.human.uni.uHose.value = 0; await new Promise(f => setTimeout(f, 0)); n.gew = new Gewand(n, GEWAND[w.gewand](w.g || {}), !!w.fein && !this.low); if (w.schminke) { n.human.uni.uMake.value.set(...w.schminke, 0); n.human.uni.uMakeC.value.set(w.lid); n.human.uni.uLip.value.set(w.lippe); }
    if (at) { frisch(n); n.place(at, yaw); n.heim = { p: at.clone(), yaw }; } n.schlaf = false; this.alle.push(n); return n;
  }
  // Weit weg: Körper einfrieren, nur noch dastehen
  ruhe(n, on) { if (n.schlaf === on) return; n.schlaf = on; for (const k in n.B) if (!n.B[k].lost) n.B[k].enabled = !on; for (const k in n.rag.joints) n.rag.joints[k].off = on; }
  setze(n, p, yaw) { n.brain.stop(); n.dropAll?.(true); n.anim.keys = null; frisch(n); n.place(p, yaw); n.state = 'up'; }
  schritt(H, land, bord) {
    const L = this.alle, ort = n => n.raum && anBord(n.anim.pos.x) ? bord : land; for (const n of L) if (n.active && !n.spieler) { const d = n.B.chest.p.distanceTo(ort(n)), z = n.wichtig ? 60 : n.dmg.dead ? 14 : this.low ? 20 : 30; if (n.schlaf ? d < z : d > z + 4) this.ruhe(n, !n.schlaf); }
    const wach = L.filter(n => n.active && !n.schlaf && !n.schwimmt); for (const n of wach) { n.brain.player.copy(ort(n)); n.update(H); } this.phys.step(H, wach.length > 3 ? 6 : 8); sweepSwords(this.W, this.phys, this.fx, this.ton, wach, H); for (const n of wach) n.post(H); this.wach = wach;
  }
  zeichne(a, dt, kam, bordKam, h) { // Kamera je Bezugsraum
    for (const n of this.alle) { if (!n.active) continue; const c = n.raum ? bordKam : kam, d = c.position.distanceTo(n.B.chest.p); const wz = this.low ? 110 : 170; if (n.schlaf) stufe(n.human.mesh.geometry, 2); n.human.mesh.visible = d < wz; if (d > wz) { n.kleid.g.visible = false; n.hair.mesh.visible = false; continue; } if (n.schlaf && (n.zt = (n.zt || 0) + 1) % 6) continue; n.render(a, dt, c, h); if (this.haar) { const u = n.hair.u, l = this.haar(n); u.uSunC.value.copy(l.s).multiplyScalar(n.sonnig ?? 1); u.uSky.value.copy(l.h); u.uGnd.value.copy(l.b); } n.gew?.update(dt); n.gew?.sicht(n.human.mesh.visible && (n.schlaf || !n.unsichtbar)); if (d > 26) n.hair.mesh.visible = d < 60 && n.hair.mesh.visible;
      { const K = n.kugel ||= new THREE.Sphere(new THREE.Vector3(), 1.7), h = n.human.mesh; K.center.copy(n.B.pelvis.p); h.boundingSphere = K; h.frustumCulled = true; n.gew?.stufe(d > 9 && n.id !== 'held'); n.hair.mesh.geometry.boundingSphere = K; n.hair.mesh.frustumCulled = true; for (const x of n.gew?.netze || []) { x.boundingSphere = K; x.frustumCulled = true; } } }
    for (const b of this.W.swords) { if (b.held || b.scheide) continue; b.mesh.position.lerpVectors(b.lp, b.p, a); b.mesh.quaternion.slerpQuaternions(b.lq, b.q, a); }
  }
  nachher(kam, bordKam, h) { for (const n of this.alle) if (n.active && !n.schlaf) { const u = n.unsichtbar; n.nachholen(n.raum ? bordKam : kam, h); if (u && !n.unsichtbar) n.gew?.sicht(true); } }
  an(id) { return this.alle.find(n => n.id === id); }
  bewaffne(n, b) { b.rack = false; b.asleep = false; b.enabled = true; b.ignoreNpc = true; n.brain.wantSword = true; n.grabItem('R', b); b.g0 = null; }
}

// ── Alltag: kleine Abläufe, solange nichts Wichtiges passiert ──
const zu = (b, p) => Math.atan2(p.x - b.A.pos.x, p.z - b.A.pos.z);
export const ALLTAG = {
  *stehen(b, o) { for (;;) { if (Math.hypot(b.A.pos.x - o.p.x, b.A.pos.z - o.p.z) > 0.6) yield* b.walk(o.p, { tol: 0.2 }); if (Math.abs(angDiff(o.yaw, b.A.yaw)) > 0.3) yield* b.turn(o.yaw); yield* b.wait(rr(3, 7)); const k = pick(o.g || ['cross', 'hips', 'chin', 'neck', 'scratch', 'brow']); if (!b.armed) yield* b.g(k); } },
  *runde(b, o) { let i = 0; for (;;) { const p = o.L[i++ % o.L.length]; yield* b.walk(V(p[0], 0, p[1]), { tol: 0.35 }); if (p[2] !== undefined) yield* b.turn(p[2]); yield* b.wait(rr(2, 5)); if (R() < 0.7) yield* b.g(pick(['hips', 'neck', 'brow', 'chin', 'cross'])); } },
  *hammer(b, o) { // Schläge auf den Amboss
    for (;;) { if (Math.hypot(b.A.pos.x - o.p.x, b.A.pos.z - o.p.z) > 0.3) yield* b.walk(o.p, { tol: 0.12 }); yield* b.turn(o.yaw); b.focus(() => o.ziel, 9, 4); const n = 5 + (R() * 5 | 0); for (let i = 0; i < n; i++) { for (let q = 0; q < 1.05; q += b.dt) { const h = q < 0.55 ? THREE.MathUtils.smoothstep(q, 0, 0.55) : 1 - ((q - 0.55) / 0.16) ** 2; const hh = Math.max(0, h); b.hand('R', { frame: 'yaw', p: V(-0.10 - 0.08 * hh, 0.98 + 0.55 * hh, 0.52 - 0.22 * hh), n: V(0, 0, 1), curl: 1.05, pole: V(-1, -0.4, -0.3), speed: 26 }, 9); b.hand('L', { frame: 'yaw', p: V(0.14, 0.93, 0.44), n: V(0, -1, 0), curl: 0.9, pole: V(1, -0.6, -0.2) }, 4); b.A.torsoT.set(0.16 + 0.10 * (1 - hh), -0.12 * hh, 0); if (q < 0.71 && q + b.dt >= 0.71) { b.npc.fx.spark(o.ziel, 8); b.snd.clash(0.35); } yield; } } b.hand('R', null); b.hand('L', null); b.A.torsoT.set(0, 0, 0); yield* b.wait(rr(1, 2.5)); if (R() < 0.6) yield* b.g('brow'); } },
  *ruehren(b, o) { for (;;) { if (Math.hypot(b.A.pos.x - o.p.x, b.A.pos.z - o.p.z) > 0.35) yield* b.walk(o.p, { tol: 0.15 }); yield* b.turn(o.yaw); b.focus(() => o.ziel, 6, 3); for (let q = 0; q < 9; q += b.dt) { const w = q * 1.7; b.hand('R', { frame: 'world', p: () => o.ziel.clone().add(V(Math.cos(w) * 0.17, 0.30, Math.sin(w) * 0.17)), n: V(0, -1, 0), curl: 0.85, pole: V(-1, -0.5, -0.2) }, 4); b.A.torsoT.set(0.14, 0, 0); yield; } b.hand('R', null); b.A.torsoT.set(0, 0, 0); yield* b.wait(1.5); yield* b.g(pick(['comb', 'chin', 'hips'])); } },
  *folge(b, o) { // jemandem hinterhergehen, ohne auf den Fersen zu stehen
    for (;;) { const z = o.wem.anim.pos, d = Math.hypot(z.x - b.A.pos.x, z.z - b.A.pos.z); if (d > (o.ab ?? 2.6)) { const v = V(b.A.pos.x - z.x, 0, b.A.pos.z - z.z).normalize().multiplyScalar(1.6).add(z).setY(0); const w = b.walk(v, { run: d > 5.5, tol: 0.4 }); for (let q = 0; q < 1.6; q += b.dt) { if (w.next().done) break; yield; } } else { b.A.want.set(0, 0, 0); b.focus(() => o.wem.headPos, 0.6, 2); if (Math.abs(angDiff(zu(b, z), b.A.yaw)) > 0.9) b.A.wantYaw = zu(b, z); yield; } } },
  *zu(b, o) { yield* b.walk(o.p, { run: o.lauf, tol: 0.25 }); if (o.yaw !== undefined) yield* b.turn(o.yaw); o.fertig?.(); for (;;) yield; },
};
export function tut(n, art, o, label) { const b = n.brain; if (b.cur?.name === 'alltag') b.stop(); n.alltag = { art, o, label }; }
// Wer nichts zu tun hat, macht mit seinem Alltag weiter
export function alltagTick(n) { const b = n.brain; if (!n.alltag || n.schlaf || b.cur || b.foe || n.state !== 'up' || n.out || n.dmg.dead) return; b.run('alltag', ALLTAG[n.alltag.art](b, n.alltag.o), 0, n.alltag.label || ''); }
export { X0, DECK, STEG, LICHT, anBord };
