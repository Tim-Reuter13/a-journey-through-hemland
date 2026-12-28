// Aussehen einer Person: Würfelgesicht, 15 Züge aus der Statistik echter Gesichtsscans, Schminke, Speichern im Browser. Die Oberfläche dazu steht in src/editor.js
import { GRUND } from './human.js';
export const zug = seed => { let s = seed | 0; const r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; r.g = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r()); return r; };
const gesicht = (seed, st = 0.8) => { if (!seed) return Array(28).fill(0); const r = zug(seed * 7919 + 13); return Array.from({ length: 28 }, (_, i) => r.g() * st * (i < 6 ? 1 : 0.9)); };
let REG = []; export async function ladeRegler(url) { REG = await (await fetch(url)).json(); }
// Aus Würfelgesicht + Reglern werden die 28 Gesichtszüge
export function fertig(d) { const id = gesicht(d.seed || 0, d.stark ?? 0.8); (d.reg || []).forEach((x, i) => { if (x) for (let k = 0; k < 28; k++) id[k] += x * 1.35 * REG[i].v[k]; }); return { ...d, id: id.map(x => Math.max(-3, Math.min(3, x))) }; }
export const LEUTE = {
  Kalle: { ...GRUND, seed: 0, frisur: 'modern', haarfarbe: 0, shirt: 0x9c7b3c, hose: 0, schuhe: 0x8c3027, sohle: 0xd8d2c4 },
  Mia: { g: 1, alt: 26, mus: 0.5, gew: 0.42, haut: 'f1', iris: 0x4d6a4a, seed: 3, frisur: 'lang', haarfarbe: 0, shirt: 0x7d2f35, hose: 0, schuhe: 0xcfc9bd },
  Yuki: { g: 1, alt: 25, mus: 0.5, gew: 0.40, haut: 'f6', asia: 0.9, iris: 0x2c1a10, seed: 8, frisur: 'bob', haarfarbe: 3, shirt: 0xb9b4a8, hose: 0x23252b, schuhe: 0x23252b },
  Amara: { g: 1, alt: 31, mus: 0.6, gew: 0.5, haut: 'f7', afrika: 1, iris: 0x24140c, seed: 5, frisur: 'locken', haarfarbe: 3, shirt: 0xb8862f, hose: 0, schuhe: 0xcfc9bd },
  Elke: { g: 1, alt: 70, mus: 0.4, gew: 0.55, haut: 'f4', iris: 0x53707c, seed: 4, frisur: 'mittel', haarfarbe: 5, shirt: 0x3f5f6e, hose: 0x3a3a3f, schuhe: 0x2b2320 },
  Kenji: { g: 0, alt: 29, mus: 0.7, gew: 0.42, haut: 'm6', asia: 0.9, iris: 0x26170e, seed: 9, bart: 0.1, haarig: 0.1, frisur: 'scheitel', haarfarbe: 3, shirt: 0x2b3a4a, hose: 0, schuhe: 0xcfc9bd },
  Samuel: { g: 0, alt: 33, mus: 0.85, gew: 0.48, haut: 'm7', afrika: 1, iris: 0x1e120b, seed: 6, bart: 0.7, frisur: 'kurz', haarfarbe: 3, shirt: 0x5b6b4a, hose: 0x23252b, schuhe: 0x8c3027 },
  Otto: { g: 0, alt: 72, mus: 0.4, gew: 0.55, haut: 'm4', iris: 0x5b7a88, seed: 7, bart: 0.4, frisur: 'scheitel', haarfarbe: 5, shirt: 0x6b5a48, hose: 0x4a4238, schuhe: 0x2b2320 },
  Viktor: { g: 0, alt: 36, mus: 0.7, gew: 0.56, haut: 'm2', iris: 0x5a6f7c, seed: 21, bart: 0.5, haarig: 0.7, frisur: 'kurz', haarfarbe: 3, shirt: 0x4a2f2a, hose: 0x23252b, schuhe: 0x241d19, sohle: 0x1d1a18 },
  Ralf: { g: 0, alt: 44, mus: 0.8, gew: 0.62, haut: 'm1', iris: 0x5e4426, seed: 11, reg: [0, 0.8, 0.4, 0.3, 0, 0, 0, 0.9, 0, 0.7], bart: 0.9, haarig: 1, voll: true, frisur: 'kurz', haarfarbe: 1, shirt: 0x33373c, hose: 0x40372f, schuhe: 0x241d19, sohle: 0x1d1a18 },
};
export const reglerListe = () => REG;
export const VORG = { asia: 0, afrika: 0, bart: 0, haarig: 0.35, ton: 0, sohle: 0xd8d2c4, voll: false, brauD: undefined, brauB: undefined, brauM: undefined, reg: [], stark: 0.8, griff: {}, fein: undefined, kante: undefined, lidOff: undefined, iris2: undefined, muster: undefined, pupille: undefined, schminke: undefined, lippe: undefined, lid: undefined, lipG: undefined, por: undefined, oel: undefined, spr: undefined, rot: undefined, vorlage: undefined };
export const vergiss = id => { try { localStorage.removeItem('neuland-mensch-' + id); } catch { /* egal */ } };
export const lade = id => { try { const s = localStorage.getItem('neuland-mensch-' + id); return s ? { ...JSON.parse(s) } : null; } catch { return null; } };
const VOR = VORG; const sichere = (id, d) => { try { localStorage.setItem('neuland-mensch-' + id, JSON.stringify(d)); } catch { /* egal */ } };
export function ziehAn(n, d, schnell) { // ganze Person umstellen
  const v = { ...VOR, ...d }; n.human.setDna(fertig(v), schnell); aussehen(n, v); if (!schnell) { stil(n, v); sichere(n.id, v); } n.nachZieh?.(v, schnell);
}
export function stil(n, v) { const H = n.hair; H.beard = !!v.voll && v.g < 0.5; H.bartL = v.bartL; H.setColor(v.haarfarbe ?? 0); H.setStyle(v.frisur || 'modern'); n.dnaRoh = v; aussehen(n, v); }
// Was nicht Form ist: Schminke, Lippen, Glanz, Poren, Augen. Fehlt ein Wert, bleibt der der Figur
export function aussehen(n, v) { const u = n.human.uni, A = n.human.face.augeU, m = v.schminke || [0, 0, 0]; u.uMake.value.set(m[0], m[1], m[2], 0); u.uMakeC.value.set(v.lid ?? 0x24121c); u.uLip.value.set(v.lippe ?? u.uLip0.value); n.human.face.lippenF[0].copy(u.uLip.value); u.uLipG.value = v.lipG ?? 0.35; u.uPor.value = v.por ?? 1; u.uOel.value = v.oel ?? 1; u.uSpr.value = v.spr ?? 1; u.uRot2.value = v.rot ?? 1; A.uIris2.value.set(v.iris2 ?? 0x7a4a1c); A.uMus.value = v.muster ?? (v.seed || 0) % 4; n.human.face.pupK = v.pupille ?? 1; }
export const roh = (id, name) => ({ ...VOR, ...LEUTE[name], ...(lade(id) || {}) });
