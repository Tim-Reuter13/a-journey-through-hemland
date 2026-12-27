// Empfindliche Stellen: Wohin man zielt, ob der Weg dorthin frei ist und was ein Treffer genau dort anrichtet.
// Vorbild sind die Trefferzonen aus dem Boxen (Kinn, Schläfe, Leber, Solarplexus) und die Blößen des langen Schwerts (Kopf, Hals, Hände, Gesicht).
import { Vector3, MathUtils } from 'three';
import { angDiff } from './animator.js';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), { clamp } = MathUtils, R = Math.random, rr = (a, b) => a + R() * (b - a), pick = a => a[(R() * a.length) | 0], sg = S => S === 'L' ? 1 : -1, other = S => S === 'L' ? 'R' : 'L';
// Name, Knochen, Punkt im Knochenraum (Oberfläche)
export const STELLEN = { kinn: ['Kinn', 'head', [0, -0.082, 0.083]], nase: ['Nase', 'head', [0, -0.012, 0.09]], kehle: ['Kehle', 'head', [0, -0.13, 0.045]], scheitel: ['Schädel', 'head', [0, 0.11, 0]], solar: ['Solarplexus', 'chest', [0, -0.1, 0.122]], herz: ['Herz', 'chest', [0.03, -0.01, 0.122]], bauch: ['Bauch', 'spine', [0, -0.03, 0.117]], leber: ['Leber', 'spine', [-0.115, 0.06, 0.078]], milz: ['Milz', 'spine', [0.14, 0.05, 0.03]], hoden: ['Unterleib', 'pelvis', [0, -0.08, 0.1]] };
for (const S of ['L', 'R']) { const s = sg(S), w = S === 'L' ? 'linke' : 'rechte'; Object.assign(STELLEN, { ['kiefer' + S]: [w + 'r Kiefer', 'head', [s * 0.055, -0.06, 0.045]], ['schlaefe' + S]: [w + ' Schläfe', 'head', [s * 0.07, 0.03, 0.025]], ['auge' + S]: [w + 's Auge', 'head', [s * 0.032, 0.02, 0.085]], ['hals' + S]: [w + ' Halsseite', 'head', [s * 0.05, -0.125, 0.012]], ['schluessel' + S]: [w + 's Schlüsselbein', 'chest', [s * 0.1, 0.1, 0.06]], ['rippen' + S]: [w + ' Rippen', 'chest', [s * 0.15, -0.07, 0.05]], ['niere' + S]: [w + ' Niere', 'spine', [s * 0.07, 0, -0.11]], ['muskel' + S]: [w + 'r Oberschenkel', 'thigh' + S, [s * 0.07, 0, 0.025]], ['ader' + S]: [w + ' Beinschlagader', 'thigh' + S, [-s * 0.03, 0.06, 0.07]], ['knie' + S]: [w + 's Knie', 'shin' + S, [0, 0.19, 0.05]], ['schien' + S]: [w + 's Schienbein', 'shin' + S, [0, 0.04, 0.054]], ['gelenk' + S]: [w + 's Handgelenk', 'farm' + S, [0, -0.11, 0.02]], ['arm' + S]: [w + 'r Unterarm', 'farm' + S, [0, 0.02, 0.03]] }); }
// Welche Technik kommt wo hin und was ist es wert? * = Seite des Gegners, auf die der Schlag zuläuft; ! = nur, wenn es ums Leben geht
const FAUST = { jab: { nase: 1, kinn: 0.8, 'auge*': 0.5, '!kehle': 0.8 }, gerade: { kinn: 1.3, nase: 0.8, solar: 0.45, 'kiefer*': 0.5, '!kehle': 0.8 }, haken: { 'kiefer*': 1.3, 'schlaefe*': 1 }, hakenR: { 'kiefer*': 1.3, 'schlaefe*': 1 }, schwinger: { 'schlaefe*': 1.1, 'kiefer*': 1 }, ueberhand: { 'kiefer*': 1, 'schlaefe*': 1, nase: 0.5 }, aufwaerts: { kinn: 1.5, solar: 0.5 }, leber: { seite: 1.4, 'rippen*': 0.6 }, koerper: { solar: 1.3, bauch: 0.6, herz: 0.4 }, rueckhand: { 'schlaefe*': 1, 'kiefer*': 0.8 }, ellbogen: { 'schlaefe*': 1.2, 'kiefer*': 1 }, hammer: { nase: 1, 'schlaefe*': 0.7 }, finger: { augeL: 1, augeR: 1 }, stoss: { bauch: 1, solar: 0.9 }, seit: { solar: 1, 'rippen*': 0.9, bauch: 0.7 }, hoch: { 'schlaefe*': 1.2, 'kiefer*': 1.1 }, low: { muskel: 1 }, tief: { hoden: 1 }, schienbein: { schien: 1, knie: 0.9 } };
const KLINGE = { oberR: { halsL: 1.3, schlaefeL: 1, gelenk: 0.7 }, oberL: { halsR: 1.3, schlaefeR: 1, gelenk: 0.7 }, mitteR: { rippenL: 0.9, armL: 0.6, gelenk: 0.7, halsL: 0.6 }, unterR: { gelenk: 1, arm: 0.6, rippenL: 0.5 }, bein: { kniebein: 1, aderbein: 0.9 }, scheitel: { scheitel: 1.2, gelenk: 0.7 }, stich: { kehle: 1.2, herz: 1.2, nase: 0.8, bauch: 0.8, leber: 0.7 } };
const p0 = V(), p1 = V(), a0 = V(), b0 = V(), ab = V(), ap = V();
const strecke = (a, b, c, d) => { let m = 9; for (let i = 0; i <= 4; i++) { p0.lerpVectors(a, b, 0.35 + i * 0.145); ab.subVectors(d, c); const u = clamp(ap.subVectors(p0, c).dot(ab) / (ab.lengthSq() || 1), 0, 1); m = Math.min(m, p0.distanceTo(p1.copy(c).addScaledVector(ab, u))); } return m; };

export const Ziele = {
  stelle(z, k, out = V()) { const [, b, p] = STELLEN[k]; return z.B[b].toWorld(a0.set(...p), out); },
  // Ist der Weg frei? 0 = Arme oder Klinge davor, 1 = offen. Seitliche Schläge kommen um eine Deckung herum, die nur vorn steht.
  offenheit(z, k, seite = 0) {
    const P = this.stelle(z, k), me = this.npc.B.chest.p, [, bn] = STELLEN[k], von = V(me.x, me.y + 0.2, me.z), d = V().subVectors(P, von).setY(0).normalize(); if (seite) von.addScaledVector(V(d.z, 0, -d.x), seite * 0.55).addScaledVector(d, 0.25);
    const o = V().subVectors(P, z.B[bn].p).setY(0); if (o.lengthSq() > 1e-4 && o.normalize().dot(V().subVectors(von, P).setY(0).normalize()) < -0.35) return 0.05; // abgewandte Seite
    let m = 0.3; for (const S of ['L', 'R']) { if (bn === 'farm' + S) continue; const f = z.B['farm' + S], h = z.B['hand' + S]; if (f.lost) continue; m = Math.min(m, strecke(von, P, f.toWorld(b0.set(0, 0.11, 0), V()), h.toWorld(b0.set(0, -0.05, 0), V())) - 0.045); } const X = z.brain.armed && z.held[z.brain.armed]; if (X) m = Math.min(m, strecke(von, P, X.toWorld(b0.set(0, -0.1, 0), V()), X.toWorld(b0.set(0, 0.55, 0), V())) - 0.02); return clamp((m - 0.02) / 0.1, 0.05, 1);
  },
  // Die lohnendste erreichbare Stelle für diese Technik: Wert × offen × was schon weh tut × was schon geklappt hat
  zielFuer(k, z = this.foe, klinge = !!HAT(KLINGE, k) && !!this.armed) {
    const T = klinge ? KLINGE[k] : FAUST[k]; if (!T || !z) return null; const lead = (this.stand || 'R') === 'R' ? 'L' : 'R', H = { jab: 'v', haken: 'v', leber: 'v', rueckhand: 'v', finger: 'v' }[k] ? lead : other(lead), spiegel = klinge && this.sw?.S === 'L', ihn = z.brain, vorn = z.anim.duel?.lead < 0 ? 'R' : 'L', weh = z.pain, L = this.L; let best = null, bs = 0;
    for (let q in T) { let w = T[q]; if (q[0] === '!') { if (!this.tod && !(this.role === 'feind' && this.not() > 0.7)) continue; q = q.slice(1); }
      // Seite auflösen
      const S = other(H); let n = q.replace('*', S); if (q === 'seite') n = S === 'R' ? 'leber' : 'milz'; else if (/^(muskel|schien|knie)$/.test(q)) n = q + (L && Math.abs(L.bein.L - L.bein.R) > 0.2 ? (L.bein.L > L.bein.R ? 'L' : 'R') : vorn); else if (q === 'gelenk' || q === 'arm') { if (!ihn.armed) continue; n = q + ihn.armed; } else if (/bein$/.test(q)) n = q.slice(0, -4) + (L && L.bein.R > L.bein.L + 0.2 ? 'R' : vorn); else if (spiegel && /[LR]$/.test(q)) n = q.slice(0, -1) + other(q.slice(-1));
      const D = STELLEN[n]; if (!D || z.B[D[1]].lost) continue; const of = klinge ? 0.35 + 0.65 * this.offenheit(z, n, 0) : this.offenheit(z, n, /haken|schwinger|leber|ellbogen|rueckhand|hoch/i.test(k) ? sg(H) : 0), e = this.klappt?.['Z:' + n]; w *= of * (1 + clamp(weh[D[1]] || 0, 0, 1) * 0.6) * (e ? clamp((1 + 2 * e.ok) / (1 + e.ok + e.nein), 0.4, 1.7) : 1) * (/kinn|kiefer|schlaefe/.test(n) ? 1 + (ihn.wack || 0) * 0.6 : 1) * (/leber|solar|bauch|rippen/.test(n) ? 1 + ihn.puste * 0.6 : 1); const v = w * rr(0.75, 1.25); if (v > bs) { bs = v; best = { n, w, name: D[0], of }; } }
    return best;
  },
  // Wie genau trifft er? Können, Müdigkeit, Benommenheit und Angst entscheiden
  streuung() { const e = 0.012 + 0.05 * (1 - this.koennen) + this.puste * 0.025 + (this.wack || 0) * 0.02 + this.emo.angst * 0.012; return V((R() + R() - 1) * e * 1.6, (R() + R() - 1) * e * 1.6, 0); },
  // Welche Stelle hat es getroffen? (nächste Stelle auf dem getroffenen Knochen)
  stelleBei(z, bone, pt) { let b = null, bd = 0.085; for (const k in STELLEN) { const D = STELLEN[k]; if (D[1] !== bone) continue; const d = this.stelle(z, k, p1).distanceTo(pt); if (d < bd) { bd = d; b = k; } } return b; },
  // Stumpfer Treffer auf eine empfindliche Stelle: jede reagiert anders
  empfindlich(k, sev) {
    const n = this.npc, A = this.A, art = k.replace(/[LR]$/, ''); if (n.out || sev < 0.1) return; const q = clamp(sev / 0.35, 0.3, 1.6);
    if (art === 'kinn' || art === 'kiefer') { this.wack = (this.wack || 0) + sev * 0.8; A.headV.y += (art === 'kiefer' ? sg(k.slice(-1)) : pick([-1, 1])) * -5 * q; if (sev > 0.3) { A.sinkV -= 0.9 * q; n.balance = Math.max(0.3, n.balance - 0.15); if (!this.wankt) this.wankt = rr(0.4, 0.9) * q; } } // Kopf dreht weg, Knie werden weich
    else if (art === 'schlaefe') { this.wack = (this.wack || 0) + sev * 0.55; n.balance = Math.max(0.35, n.balance - 0.18 * q); A.shoved = Math.max(A.shoved || 0, 0.2 * q); }
    else if (art === 'nase') { if (sev > 0.16) { this.blink(3); this.blind = Math.max(this.blind || 0, 0.35 * q); const w = n.addWound('head', V(0, -0.035, 0.095), 0.2, 'stumpf', 0.12 * q); if (w && R() < 0.4) this.say(pick(['Meine Nase!', 'Ah, verdammt!', '*schnief*']), 1.3, 3); } }
    else if (art === 'kehle') { this.puste = clamp(this.puste + 0.35 * q, 0, 1); if (sev > 0.14) { this.leidet = { art: 'kehle', t: rr(1, 1.9) * q }; this.voice('uff', 0.8, 0.9); } }
    else if (art === 'solar') { this.puste = clamp(this.puste + 0.3 * q, 0, 1); if (sev > 0.2) { this.gekruemmt = Math.max(this.gekruemmt || 0, 0.7 * q); this.voice('uff', 1, 0.9); if (R() < 0.4) this.say(pick(['*keine Luft*', 'Hhh…']), 1.2, 3); } }
    else if (art === 'leber') { if (sev > 0.17) { const t = rr(1.3, 2.4) * q; n.later(rr(0.35, 0.6), () => { if (n.out || n.state !== 'up' || this.leidet) return; this.leidet = { art: 'leber', t }; this.voice('au', 1, 0.7); }); } } // Lebertreffer wirken mit Verzögerung
    else if (art === 'milz' || art === 'rippen' || art === 'niere') { this.puste = clamp(this.puste + 0.12 * q, 0, 1); A.torsoV.z += sg(k.slice(-1)) * -3 * q; if (sev > 0.28) this.gekruemmt = Math.max(this.gekruemmt || 0, 0.35 * q); }
    else if (art === 'bauch') this.puste = clamp(this.puste + 0.2 * q, 0, 1); else if (art === 'muskel' || art === 'knie') { const S = k.slice(-1); A.sinkV -= 0.7 * q; n.injury['thigh' + S] = clamp((n.injury['thigh' + S] || 0) + 0.12 * q * (art === 'knie' ? 1.5 : 1), 0, 1); }
  },
};
const HAT = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
