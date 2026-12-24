// The small places between the big ones: what stands by the road and out in the wilds, what it tells, what can be found
// there and who has settled in it. Pure data and rules (tests/wayfare.test.js); world/sites/wayplaces.js builds them,
// systems/wayfare.js fills them with life. `share` is how often a kind is laid, `road`/`wild` where it may stand.
export const WAY_KINDS = {
  galgen: { name: 'Galgenbaum', road: true, share: 1, radius: 5, use: 'Den Toten durchsuchen', tier: 1, text: 'Auf dem Schild steht „Kornd“. Für den Rest des Wortes hat das Brett nicht gereicht. Oder die Geduld.' },
  lager: { name: 'Verlassenes Lager', road: true, wild: true, share: 1.2, radius: 6, use: 'Lager durchsuchen', tier: 1, text: 'Vier Schüsseln, drei gegessen. Die vierte steht noch voll neben der Decke.' },
  wagen: { name: 'Überfallener Wagen', road: true, share: 1.5, radius: 6, use: 'Ladung durchsuchen', tier: 2, text: 'Die Achse ist angesägt. Jemand hat gewusst, wo sie brechen wird.' },
  graeber: { name: 'Namenlose Gräber', road: true, wild: true, share: 1, radius: 6, use: 'Am Grab suchen', tier: 1, text: 'Fünf Hügel, fünf Klingen. Wer sie begrub, hatte es eilig und trotzdem genug Anstand für die Helme.' },
  huette: { name: 'Eingestürzte Hütte', road: true, wild: true, share: 1.2, radius: 7, slope: 1.8, use: 'Truhe öffnen', tier: 2, text: 'Am Türrahmen sind Kerben, mit Namen. Bei „Lene“ hören sie auf, eine Handbreit über dem Knie.' },
  kreuz: { name: 'Wegstein der Glut', road: true, share: 1.2, radius: 4, use: 'Am Stein verweilen', bless: true, text: 'Frische Kerzen. Es gibt noch jemanden, der diesen Weg geht und dabei an andere denkt.' },
  hochsitz: { name: 'Jägerstand', wild: true, road: true, green: true, share: 1, radius: 6, use: 'Vorräte durchsuchen', tier: 1, text: 'Der Jäger hat Striche ins Holz geritzt. Unter dem letzten steht: „Kein Hirsch. Etwas anderes.“' },
  versteck: { name: 'Räuberversteck', wild: true, share: 1.5, radius: 12, slope: 3, use: 'Beute an dich nehmen', tier: 3, foes: 'bande', text: 'Ringe, Schnallen, ein Kinderschuh mit Silberspange. Alles nach Größe sortiert.' },
  wolfsbau: { name: 'Wolfsbau', wild: true, share: 1.3, radius: 8, slope: 3.4, use: 'Knochen durchsuchen', tier: 2, foes: 'rudel', text: 'Zwischen den Knochen liegt eine Botentasche. Das Siegel ist unversehrt, der Bote nicht.' },
  turm: { name: 'Zerfallener Wachturm', road: true, wild: true, share: .8, radius: 7, slope: 1.8, use: 'Schutt durchsuchen', tier: 2, text: 'Hier brannte einst ein Feuer, das man in Kronwacht sah. Der Befehl, es zu löschen, hängt noch am Haken.' },
  steine: { name: 'Singende Steine', wild: true, share: 1, radius: 7, use: 'Die Hand auf den Stein legen', bless: true, text: 'Der Stein ist warm. Für einen Atemzug hörst du viele Stimmen, und eine davon kennt deinen Namen.' },
  schlacht: { name: 'Altes Schlachtfeld', road: true, wild: true, share: 1, radius: 8, use: 'Gefallene durchsuchen', tier: 2, text: 'Zwei Banner, ein Dreck. Die Raben haben keinen Unterschied gemacht.' },
  pferch: { name: 'Aufgegebener Pferch', road: true, wild: true, green: true, share: .8, radius: 7, use: 'Futterkiste öffnen', tier: 1, text: 'Der Zaun ist von innen gebrochen. Die Schafe wollten hinaus, nicht die Wölfe hinein.' },
  brunnen: { name: 'Alter Pilgerbrunnen', road: true, share: .8, radius: 5, use: 'Aus dem Brunnen trinken', bless: true, text: 'Das Wasser ist kalt und klar. Am Grund liegen Münzen, die niemand mehr holt.' },
};
import { WAY_TABLE } from './wayplaceTable.js';
export const WAYPLACES = WAY_TABLE.map(([kind, x, z, yaw], index) => ({ index, kind, x, z, yaw, ...WAY_KINDS[kind] }));

export const seeded = seed => { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** A set of small numbers as a short string for the save (five to the character). */
export const packSet = set => { const top = Math.max(-1, ...set), bits = new Array(Math.floor(top / 5) + 1).fill(0); for (const i of set) bits[Math.floor(i / 5)] |= 1 << i % 5; return bits.map(v => v.toString(32)).join(''); };
export const unpackSet = text => { const set = new Set(); [...String(text || '')].forEach((ch, k) => { const v = parseInt(ch, 32); for (let i = 0; i < 5; i++) if (v & 1 << i) set.add(k * 5 + i); }); return set; };

// What lies about, by how hard it was to get at. The same place always holds the same things.
const FINDS = {
  1: [['reisefladen', 2], ['waldapfel', 3], ['pfeil', 5], ['dietrich', 1], ['kraeuter', 2], ['holz', 3], ['heiltrank', 1]],
  2: [['heiltrank', 1], ['ausdauertrank', 1], ['pfeil', 8], ['bernstein', 1], ['dietrich', 2], ['leder', 2], ['eisenerz', 2], ['armschienen', 1], ['reiseumhang', 1], ['eisenhelm', 1]],
  3: [['heiltrank', 2], ['bernstein', 2], ['jagdspeer', 1], ['jagdbogen', 1], ['wandereramulett', 1], ['waechterklinge', 1], ['lederwams', 1], ['pfeil', 14]],
};
export function findsAt(place) {
  const r = seeded(place.index + 77), pool = [...FINDS[place.tier || 1]], items = {};
  for (let i = 0; i < (place.tier === 3 ? 3 : 2); i++) { const [[id, n]] = pool.splice(Math.floor(r() * pool.length), 1); items[id] = (items[id] || 0) + n; }
  return { items, gold: Math.round([0, 8, 22, 70][place.tier || 1] * (.7 + r() * .7)) };
}

// ── The bounty boards. Three notices a day hang on each; whoever takes one down may carry three at once.
export const BOARDS = {
  village: { name: 'Aushang in Dämmerwald', x: -9.6, z: 10.4, yaw: 1.2 }, inn: { name: 'Aushang am Grauen Krug', x: 445, z: -353, yaw: -.6 }, gate: { name: 'Aushang am Südtor', x: 1010, z: -737, yaw: -.5 },
};
export const BOUNTY_SLOTS = 3;
const OUTLAWS = [['Harm', 'der Rote'], ['Gesche', 'Ohnezahn'], ['Kunz', 'Halsab'], ['Wolfert', 'der Sanfte'], ['Trude', 'Nagel'], ['Till', 'Zweifinger'], ['Berthe', 'die Witwe'], ['Ruprecht', 'Kaltenbach'], ['Odo', 'Glockendieb'], ['Mette', 'Sichel']];
const CRIMES = ['Hat einen Müller an sein eigenes Rad gebunden und zugesehen.', 'Drei Wagen, neun Tote. Der jüngste war sechs.', 'Nahm Lösegeld für einen Sohn, der da schon zwei Tage im Fluss lag.', 'Verkauft Flüchtlinge an die Gruben. Nennt es Vermittlung.', 'Diente unter Rauk. Rauk nannte ihn grausam. Das soll etwas heißen.', 'Hat die Kapelle angezündet. Die Türen waren von außen verkeilt.'];
const MISSING = [['Lene', 'Magd vom Hof am Grauwasser. Ging nach ihrem Bruder suchen.'], ['Jost', 'Bote der Krone. Sein Pferd kam allein zurück.'], ['Bruder Emmo', 'Pilger. Er wollte zählen, wie viele Wegsteine noch stehen.'], ['Hedda', 'Kräuterfrau. Kennt jeden Pfad, deshalb sorgen wir uns.'], ['Der kleine Till', 'Neun Jahre. Ist den Soldaten nachgelaufen.']];
const HUNTS = [['hirschfell', 2], ['fuchsfell', 1], ['hasenfell', 4], ['geweih', 2], ['kraehenfedern', 6], ['wildbret', 3]];
const HAUNTS = { kopf: ['huette', 'turm', 'lager', 'schlacht', 'pferch'], rudel: ['steine', 'graeber', 'pferch', 'hochsitz', 'schlacht'], suche: ['huette', 'lager', 'turm', 'graeber', 'steine', 'schlacht', 'pferch', 'wagen'] };
/** One notice, wholly decided by its seed: the same text, the same face and the same place after a load. */
export function bounty(seed, board, places = WAYPLACES) {
  const r = seeded(seed), at = BOARDS[board] || BOARDS.village, pick = list => list[Math.floor(r() * list.length)], roll = r();
  const kind = roll < .42 ? 'kopf' : roll < .64 ? 'rudel' : roll < .84 ? 'suche' : 'jagd';
  if (kind === 'jagd') { const [item, count] = pick(HUNTS); return { seed, board, kind, item, count, reward: { hirschfell: 34, fuchsfell: 44, hasenfell: 11, geweih: 28, kraehenfedern: 5, wildbret: 15 }[item] * count + 12, title: 'Jagdauftrag', text: '' }; }
  const reach = places.filter(p => HAUNTS[kind].includes(p.kind)).map(p => ({ p, d: Math.hypot(p.x - at.x, p.z - at.z) })).filter(o => o.d > 90).sort((a, b) => a.d - b.d).slice(0, 12);
  const { p: place, d } = pick(reach), far = Math.round(d / 40) * 2;
  if (kind === 'kopf') {
    const [name, by] = pick(OUTLAWS), men = 1 + Math.floor(r() * 3);
    return { seed, board, kind, place: place.index, name: `${name} ${by}`, look: 20 + Math.floor(r() * 40), men, reward: 70 + men * 25 + far, title: `Gesucht: ${name} ${by}`, text: pick(CRIMES) };
  }
  if (kind === 'rudel') { const n = 3 + Math.floor(r() * 3); return { seed, board, kind, place: place.index, men: n, reward: 35 + n * 14 + far, title: 'Wolfsplage', text: pick(['Sie holen nicht mehr nur Schafe.', 'Der Leitwolf trägt eine Narbe über dem Auge. Er hat keine Angst vor Fackeln.', 'Sie warten am Weg. Als hätten sie gelernt, wann wir kommen.']) }; }
  const [name, text] = pick(MISSING);
  return { seed, board, kind, place: place.index, name, ambush: r() < .45, reward: 55 + far, title: `Vermisst: ${name}`, text };
}
/** The three notices that hang on a board on a given day; `paid` turns the page when one was settled. */
export function noticesOn(board, day, paid = 0) {
  const base = Object.keys(BOARDS).indexOf(board) * 5000 + (day % 400) * 11 + (paid % 90) * 4409, list = [];
  for (let k = 0; list.length < 3 && k < 12; k++) { const b = bounty(base + k + 1, board); if (!list.some(o => o.title === b.title || o.place !== undefined && o.place === b.place)) list.push(b); }
  return list;
}
