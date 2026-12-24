// The people of the land outside the royal city: Dämmerwald's households, the guests of the Graue Krug, the hands on the
// three farms. They live by the same routines as everyone (systems/npcLife.js). `at` is the site their house stands on.
export const COUNTRYFOLK = [
  { id: 'wilma', name: 'Wilma', role: 'WITWE', job: 'townsfolk', at: 'village', nth: 0, body: 'female', armor: 'leinenkleid', tint: '#4a3f4a', head: null,
    lines: ['Mein Mann ist mit Hannes Wagen gefahren. Zurück kam ein Stiefel.', 'Ich koche immer noch für zwei. Die Hände wissen es nicht besser.'] },
  { id: 'gerlind', name: 'Gerlind', role: 'WEBERIN', job: 'townsfolk', at: 'village', nth: 2, body: 'female', armor: 'leinenkleid', tint: '#5a6a4a', head: null,
    lines: ['Leichentücher. Seit dem Herbst webe ich nichts anderes.', 'Du blutest auf meine Schwelle. Bleib ruhig stehen, die hat schon Schlimmeres gesehen.'] },
  { id: 'arnulf', name: 'Arnulf', role: 'BAUER', job: 'farmer', at: 'village', nth: 1, body: 'male', armor: 'bauernkleidung', tint: '#7a6a4a', head: 'strohhut',
    lines: ['Die Krone nimmt den Zehnten, die Räuber nehmen den Rest. Einer von beiden grüßt wenigstens.', 'Der Boden ist gut. Es liegt genug darin.'] },
  { id: 'bodil', name: 'Bodil', role: 'HOLZFÄLLERIN', job: 'farmer', at: 'village', nth: 2, body: 'female', armor: 'bauernkleidung', tint: '#6a3a2a', head: null,
    lines: ['Im Wald steht ein Jägerstand, in dem keiner mehr sitzt. Ich gehe da nicht vorbei.', 'Ein Baum fällt, wohin man ihn schlägt. Bei Menschen bin ich mir nicht sicher.'] },
  { id: 'jori', name: 'Jori', role: 'KIND', job: 'child', at: 'village', nth: 0, body: 'male', armor: 'bauernkleidung', tint: '#3a5066', scale: .72,
    lines: ['Hast du schon mal jemanden totgemacht? Tut das weh?', 'Ich hab einen Goblin gesehen. Der hat mich auch gesehen.'] },
  { id: 'svea', name: 'Svea', role: 'KIND', job: 'child', at: 'village', nth: 2, body: 'female', armor: 'leinenkleid', tint: '#7a3a3a', scale: .68,
    lines: ['Mama sagt, der Himmel brennt nicht wirklich.', 'Ich zähle die Krähen. Heute sind es mehr als Leute.'] },
  { id: 'veit', name: 'Veit', role: 'ALTER SOLDAT', job: 'townsfolk', at: 'village', nth: 1, body: 'male', armor: 'reisekleidung', tint: '#4a4a44', head: null, beard: 'full', hairColor: 7,
    lines: ['Ich stand am Königsbruch. Danach hat man uns Helden genannt, damit keiner fragt.', 'Halt die Klinge vorn und das Gewicht hinten. Der Rest ist Glück, und das vererbt sich nicht.'] },
  { id: 'rutger_h', name: 'Rutger', role: 'FUHRMANN', job: 'townsfolk', at: 'inn', nth: 0, body: 'male', armor: 'lederwams', tint: '#5a4f40', head: null,
    lines: ['Früher fuhr ich zu sechst in der Kolonne. Jetzt trinke ich mit fünf leeren Stühlen.', 'Marta schenkt gut ein, wenn man nicht nach Soren fragt.'] },
  { id: 'isolde', name: 'Isolde', role: 'SPIELFRAU', job: 'townsfolk', at: 'inn', nth: 0, body: 'female', armor: 'leinenkleid', tint: '#6a2a4a', head: null,
    lines: ['Sie wollen Lieder über Siege. Ich kenne nur welche über die, die davor marschiert sind.', 'Einen Vers bekommst du auch. Lebend oder tot, er reimt sich gleich.'] },
  { id: 'hinnerk', name: 'Hinnerk', role: 'VIEHHÄNDLER', job: 'townsfolk', at: 'inn', nth: 0, body: 'male', armor: 'bauernkleidung', tint: '#6a5a3a', head: 'strohhut',
    lines: ['Zwölf Rinder nach Kronwacht, zwei kamen an. Der Vogt hat Steuern auf zwölf genommen.', 'Was nachts am Weg wartet, sind nicht alles Wölfe.'] },
  { id: 'eske', name: 'Eske', role: 'MAGD', job: 'farmer', at: 'farm_bridge', nth: 0, body: 'female', armor: 'leinenkleid', tint: '#4a5a3a', head: null,
    lines: ['Grete zählt das Saatgut jeden Abend. Sie glaubt, ich höre es nicht.', 'Das Grauwasser steigt. Letztes Jahr brachte es Fische, dieses Jahr Schuhe.'] },
  { id: 'momme', name: 'Momme', role: 'KNECHT', job: 'farmer', at: 'farm_east', nth: 0, body: 'male', armor: 'bauernkleidung', tint: '#8a7f6a', head: 'strohhut',
    lines: ['Der Weizen steht gut. Darum macht er mir Angst.', 'Wer hier erntet, tut es mit dem Rücken zueinander.'] },
  { id: 'trine', name: 'Trine', role: 'BÄUERIN', job: 'farmer', at: 'farm_east', nth: 0, body: 'female', armor: 'bauernkleidung', tint: '#5a3a2a', head: null,
    lines: ['Brot kann ich dir geben. Fragen beantworte ich nicht mehr.', 'Mein Ältester ist zur Wache gegangen. Er schreibt, es gehe ihm gut. Er kann nicht schreiben.'] },
  { id: 'folkmar', name: 'Folkmar', role: 'BAUER', job: 'farmer', at: 'farm_north', nth: 0, body: 'male', armor: 'bauernkleidung', tint: '#3d4a3a', head: 'kapuze',
    lines: ['Das Feld heißt Krähenfeld, seit wir hier sind. Vorher hieß es anders, aber da lag auch weniger drin.', 'Hörst du die Trommeln? Nein? Dann schläfst du besser als ich.'] },
];
const HAIR = { female: ['long', 'braid', 'bun', 'ponytail'], male: ['short', 'tousled', 'shaved', 'ponytail'] };
/** NPC definitions, each with a bed in a house of their site. */
export function createCountryfolk(interiors, sites) {
  const people = [];
  COUNTRYFOLK.forEach((f, i) => {
    const site = sites[f.at], homes = interiors.filter(r => r.door && ['home', 'inn', 'tavern'].includes(r.kind) && r.pois.length && Math.hypot(r.door.position.x - site.x, r.door.position.z - site.z) < 70);
    if (!homes.length) return;
    const home = homes[f.nth % homes.length], beds = home.pois.filter(p => p.kind === 'bed'), bed = beds[i % Math.max(1, beds.length)] || home.pois[i % home.pois.length];
    people.push({ id: f.id, name: f.name, role: f.role, job: f.job, folk: true, home: home.house, range: 60, scale: f.scale || .97 + (i % 4) * .02, x: bed.x, z: bed.z, facing: 0, trust: 0, mood: 'ruhig', memories: [], lines: f.lines,
      look: { appearance: { name: f.name, body: f.body, build: ['normal', 'slim', 'strong'][i % 3], skin: i % 5, hair: HAIR[f.body][(i * 7) % 4], hairColor: f.hairColor ?? (i * 5) % 8, eyes: i % 5, face: ['calm', 'weathered', 'stern', 'soft'][i % 4], ...(f.body === 'male' && f.job !== 'child' ? { beard: f.beard ?? ['full', 'stubble', 'moustache', 'short'][i % 4] } : {}) },
        equipment: { armor: f.armor, feet: 'lederschuhe', ...(f.head ? { head: f.head } : {}) }, extras: [], tints: { shirt: f.tint, tunic: f.tint, dress: f.tint, hood: f.tint } } });
  });
  return people;
}
