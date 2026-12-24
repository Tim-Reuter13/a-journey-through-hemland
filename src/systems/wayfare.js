import * as THREE from 'three';
import { BOARDS, BOUNTY_SLOTS, WAYPLACES, bounty, findsAt, noticesOn, packSet, unpackSet } from '../data/hemland/wayplaces.js';
import { ROADS, SITES, WATER_LEVEL } from '../world/hemland.js';
import { ITEMS } from './items.js';
import { randomAppearance } from '../ui/characterCreator.js';
import { banditLook } from '../data/npcs.js';
import { campSchedule } from './ai/camp.js';

// Life between the towns. Three things run here, all near the wanderer only:
//  · the small places (data/hemland/wayplaces.js): what lies there can be taken once; bands and packs live in some of them;
//  · people on the roads: pedlars, pilgrims, the fleeing, the wounded, swordsmen, false beggars, hold-ups in progress;
//  · the bounty boards: contracts that bring a named outlaw, a pack or a missing person to one of those places.
// Rumours tie them together: people tell of places, places show on the compass, contracts lead back to people.
// main.js hands in what the game does (`h`); saves are small flags: way_got, way_known, way_clear, kg_0…2, kg_paid.
const PI2 = Math.PI * 2, rnd = (a = 1, b = 0) => b + Math.random() * (a - b), pick = list => list[Math.floor(Math.random() * list.length)];
const COMPASS = ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'];
export const heading = (dx, dz) => COMPASS[Math.round((Math.atan2(dx, -dz) + PI2) / PI2 * 8) % 8];
const GONE = ['surrendered', 'pacified', 'grateful'];

const LINES = roads => roads.filter(r => !['castle_ramp', 'westsattel'].includes(r.id)).map(r => {
  const at = [0]; for (let i = 1; i < r.points.length; i++) at.push(at[i - 1] + Math.hypot(r.points[i][0] - r.points[i - 1][0], r.points[i][1] - r.points[i - 1][1]));
  return { id: r.id, points: r.points, at, length: at.at(-1), width: r.width };
});
function onLine(line, s) {
  s = Math.max(0, Math.min(line.length, s)); let i = 1; while (i < line.at.length - 1 && line.at[i] < s) i++;
  const [ax, az] = line.points[i - 1], [bx, bz] = line.points[i], len = line.at[i] - line.at[i - 1] || 1, k = (s - line.at[i - 1]) / len;
  return { x: ax + (bx - ax) * k, z: az + (bz - az) * k, tx: (bx - ax) / len, tz: (bz - az) / len };
}
function nearestOn(lines, x, z) {
  let best = null;
  for (const line of lines) for (let i = 1; i < line.points.length; i++) {
    const [ax, az] = line.points[i - 1], [bx, bz] = line.points[i], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (!best || d < best.d) best = { line, d, s: line.at[i - 1] + t * Math.hypot(dx, dz) };
  }
  return best;
}
const KIT = {
  haendler: { armor: 'reisekleidung', feet: 'wanderstiefel', cloak: 'reiseumhang' }, pilger: { armor: 'aeltestenrobe', head: 'kapuze', feet: 'lederschuhe' }, bauer: { armor: 'bauernkleidung', feet: 'lederschuhe' }, frau: { armor: 'leinenkleid', feet: 'lederschuhe', cloak: 'wollschal' },
  soldat: { armor: 'wachpanzer', feet: 'wanderstiefel' }, wache: { weapon: 'waechterklinge', armor: 'wachpanzer', head: 'wachhelm', feet: 'wanderstiefel' }, fechter: { weapon: 'waechterklinge', armor: 'lederwams', hands: 'armschienen', feet: 'wanderstiefel', cloak: 'roter_umhang' }, jaeger: { armor: 'waldlaeuferkluft', head: 'kapuze', hands: 'armschienen', feet: 'wanderstiefel' },
};
const CLOTH = ['#7a8a5a', '#8a5a44', '#6a7a92', '#a08a5a', '#8a4444', '#77678a'];
const NAMES = { male: ['Alrik', 'Benno', 'Dietmar', 'Eckart', 'Gernot', 'Helmo', 'Knut', 'Lorenz', 'Norwin', 'Siegbert', 'Utz', 'Walter'], female: ['Adelheid', 'Birte', 'Elfriede', 'Frauke', 'Heilwig', 'Inka', 'Käthe', 'Ottilie', 'Roswitha', 'Thekla'] };

export function createWayfare(h) {
  const { world, player, game, enemies, npcs } = h, lines = LINES(ROADS);
  let got = new Set(), known = new Set(), clear = new Set(), groups = [], camps = new Map(), nextIn = 25, tick = 0, paidT = 0;
  const flags = () => game.flags, dist = p => Math.hypot(p.x - player.position.x, p.z - player.position.z);
  const save = () => { flags().way_got = packSet(got); flags().way_known = packSet(known); flags().way_clear = packSet(clear); };
  /** After a load or for a new game: what the flags say, nobody on the road yet. */
  function restore() { dismissAll(); got = unpackSet(flags().way_got); known = unpackSet(flags().way_known); clear = unpackSet(flags().way_clear); nextIn = 20; }
  function dismissAll() { for (const g of groups) endGroup(g); groups = []; camps.clear(); for (const e of [...enemies]) if (e.transient) h.dismiss(e); }

  // ── Contracts in hand: "seed|board|state" with state a (open) or d (done).
  const slots = () => Array.from({ length: BOUNTY_SLOTS }, (_, i) => { const t = String(flags()[`kg_${i}`] || ''); if (!t) return null; const [seed, board, state] = t.split('|'); return { i, state, ...bounty(+seed, board) }; });
  const setSlot = (i, b, state) => { if (!b) delete flags()[`kg_${i}`]; else flags()[`kg_${i}`] = `${b.seed}|${b.board}|${state}`; };
  const has = b => (h.counts()[b.item] || 0) >= b.count, ready = b => b.state === 'd' || b.kind === 'jagd' && has(b);
  const task = b => b.kind === 'jagd' ? `${b.count} × ${ITEMS[b.item].name} bringen (${Math.min(b.count, h.counts()[b.item] || 0)}/${b.count})` : b.kind === 'kopf' ? `${b.name} töten: ${WAYPLACES[b.place].name}` : b.kind === 'rudel' ? `Das Rudel töten: ${WAYPLACES[b.place].name}` : `Suche ${b.name}: ${WAYPLACES[b.place].name}`;
  function done(b) { setSlot(b.i, b, 'd'); h.toast(`AUFTRAG ERFÜLLT · ${b.title.toUpperCase()} · LOHN AM AUSHANG`, 5200); h.xp(40); h.changed(); }

  // ── The places.
  function rumour(from = player.position) {
    const p = WAYPLACES.filter(o => !known.has(o.index) && !got.has(o.index)).map(o => ({ o, d: Math.hypot(o.x - from.x, o.z - from.z) })).filter(o => o.d > 60 && o.d < 750).sort((a, b) => a.d - b.d)[0]?.o;
    if (!p) return null;
    known.add(p.index); save(); h.changed();
    const where = heading(p.x - from.x, p.z - from.z), far = Math.hypot(p.x - from.x, p.z - from.z), way = far < 180 ? 'ganz in der Nähe' : far < 400 ? 'keine halbe Stunde zu Fuß' : 'ein gutes Stück Weg';
    return `Im ${where}, ${way}: ${{ galgen: 'ein Galgenbaum. Der Letzte hängt noch, mit allem in den Taschen.', lager: 'ein Lager. Feuer kalt, Sachen da. Das gefällt mir nicht.', wagen: 'ein Wagen im Graben. Keiner hat sich getraut, die Ladung zu holen.', graeber: 'ein paar frische Gräber. Einer hat seine Klinge dabeibekommen.', huette: 'eine Hütte ohne Dach. Die Truhe soll noch verschlossen sein.', kreuz: 'ein Wegstein der Glut. Wer dort rastet, geht leichter weiter.', hochsitz: 'ein Jägerstand. Der Jäger kam nicht mehr herunter, sagt man.', versteck: 'Räuber. Mit Palisade und Feuer, ganz ungeniert. Und mit allem, was sie genommen haben.', wolfsbau: 'ein Wolfsbau. Geh bei Tag. Oder gar nicht.', turm: 'ein alter Wachturm. Was die Wache zurückließ, liegt noch im Schutt.', steine: 'Steine, die summen. Ich habe es selbst gehört.', schlacht: 'das Feld, auf dem sie sich geschlagen haben. Begraben hat sie keiner.', pferch: 'ein leerer Pferch. Nur der Zaun ist noch da, und die Knochen.', brunnen: 'der Pilgerbrunnen. Das Wasser ist sauber, das kann man nicht von vielem sagen.' }[p.kind]}`;
  }
  const searchAt = index => slots().find(b => b?.kind === 'suche' && b.place === index && b.state === 'a');
  const open = index => !got.has(index) || !!searchAt(index);
  const label = spot => spot.board ? 'Aushänge lesen' : searchAt(spot.way) ? `Nach ${searchAt(spot.way).name} suchen` : spot.label;
  function use(spot) {
    if (spot.board) { board(spot.board); return; }
    const p = WAYPLACES[spot.way], search = searchAt(p.index);
    if (search) {
      done(search); h.toast(pick([`Du findest ${search.name}. Zu spät, um Tage. Ein Ring für die Angehörigen, mehr ist nicht zu tun.`, `${search.name} liegt unter dem Laub, die Hände gefaltet. Jemand hat sich Zeit genommen. Du nimmst das Halstuch mit.`, `${search.name} lebt nicht mehr. In der Faust steckt ein Fetzen Stoff mit fremdem Wappen.`]), 9000, 'lore');
      if (search.ambush) ambush('Da ist ja noch einer, der sucht. Suchen kann man auch nach dir.');
      return;
    }
    if (got.has(p.index)) return;
    got.add(p.index); known.add(p.index); save();
    if (p.bless) { player.hp = player.maxHp; player.stamina = player.maxStamina; player.magicka = player.maxMagicka; h.xp(20); h.sound('impact'); h.toast(`${p.name} — ${p.text} · Leben, Ausdauer und Magicka erneuert`, 9000, 'lore'); h.changed(); return; }
    const { items, gold } = findsAt(p), names = [];
    for (const [id, n] of Object.entries(items)) if (h.give(id, n)) names.push(`${ITEMS[id].name}${n > 1 ? ` × ${n}` : ''}`);
    player.gold += gold; h.xp(8 + p.tier * 8);
    h.toast(`${p.name} — ${p.text}`, 8500, 'lore'); h.toast(`${gold} Kronen${names.length ? ' · ' + names.join(' · ') : ''}`, 5200); h.changed();
  }
  function ambush(line, n = 2) {
    const a = player.yaw + Math.PI * (.75 + Math.random() * .5), group = `hinterhalt_${Math.random()}`;
    for (let i = 0; i < n; i++) { const [x, z] = ground(player.position.x + Math.sin(a + i * .5) * 13, player.position.z + Math.cos(a + i * .5) * 13); const e = h.spawn('bandit', x, z, { group }); if (!i) setTimeout(() => !e.dead && h.bark(e.model, line), 500); }
  }
  function ground(x, z) { for (let k = 0; k < 12; k++) { const a = k * 2.4, r = k * .8, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (!world.blocked(px, pz, .6) && world.heightAt(px, pz) > WATER_LEVEL + .4) return [px, pz]; } return [x, z]; }

  /** Whoever lives at a place, or was brought there by a contract, is there when the wanderer comes near. */
  function people(p) {
    const contract = slots().find(b => b && b.state === 'a' && b.place === p.index && ['kopf', 'rudel'].includes(b.kind)), here = camps.get(p.index);
    if (!contract && (!p.foes || clear.has(p.index))) return;
    if (!here && dist(p) < 115) {
      const list = [], group = `ort_${p.index}`, left = lost.get(p.index) ?? 0, wolf = contract ? contract.kind === 'rudel' : p.foes === 'rudel';
      const count = Math.max(1, (contract ? contract.men + (wolf ? 0 : 1) : 3 + p.index % 2) - left);
      const roles = ['leader', 'melee', 'archer', 'melee', 'melee'];
      for (let i = 0; i < count; i++) {
        const a = i * 2.2 + p.index, r = wolf ? 3.4 + i * .6 : contract ? 2.6 + i * .7 : 3 + i, [x, z] = ground(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r);
        const chief = i === 0 && !left;
        const seat = new THREE.Vector3(x, world.heightAt(x, z), z), centre = new THREE.Vector3(p.x, 0, p.z);
        list.push(h.spawn(wolf ? 'wolf' : 'bandit', x, z, wolf ? { group, name: chief ? 'Leitwolf' : 'Grauwolf', hp: chief ? 105 : 58, scale: chief ? 1.42 : undefined } : {
          group, calm: true, territorial: true, archetype: chief ? 'leader' : roles[i % 5] === 'archer' ? 'archer' : i % 2 ? 'veteran' : 'rogue', archer: roles[i % 5] === 'archer',
          ...(chief ? { name: contract ? contract.name : 'Bandenführer', person: contract ? contract.name.split(' ')[0] : undefined, hp: 125 + player.level * 7, look: { ...banditLook(contract?.look ?? p.index + 9), equipment: { ...banditLook(p.index).equipment, weapon: 'waechterklinge', cloak: 'roter_umhang', head: p.index % 2 ? 'topfhelm' : null } } } : {}),
          schedule: p.kind === 'versteck' ? campSchedule({ x: p.x, z: p.z }, world.heightAt, roles[i % 5]) : () => ({ goal: seat, face: centre, pose: i % 2 ? 'sit' : null, label: 'wartet', tolerance: .6 }) }));
      }
      camps.set(p.index, { p, list, contract, started: list.length }); return;
    }
    if (!here) return;
    const alive = here.list.filter(e => !e.dead && !e.gone);
    // Left behind far away: whoever fell stays fallen, the rest will be there again.
    if (alive.length && alive.some(e => !enemies.includes(e))) { lost.set(p.index, (lost.get(p.index) ?? 0) + here.list.length - alive.length); for (const e of alive) if (enemies.includes(e)) h.dismiss(e); camps.delete(p.index); return; }
    if (alive.every(e => GONE.includes(e.ai?.hostility) || Math.hypot(e.model.position.x - p.x, e.model.position.z - p.z) > 85)) {
      camps.delete(p.index); lost.delete(p.index);
      if (here.contract) { const b = slots()[here.contract.i]; if (b && b.seed === here.contract.seed && b.state === 'a') done(b); }
      if (p.foes) { clear.add(p.index); save(); h.xp(50); h.toast(`${p.name.toUpperCase()} GERÄUMT · +50 EP`, 4200); }
    }
  }
  const lost = new Map();

  // ── The boards.
  function board(id) {
    const b = BOARDS[id], who = { id: 'aushang', mute: true, name: b.name, role: 'KOPFGELDER · GESUCHTE · ARBEIT' }, list = noticesOn(id, flags().ai_day || 0, flags().kg_paid || 0), mine = slots(), say = (t, o) => h.talk(who, t, o);
    const page = (note = '') => {
      const now = slots(), options = [];
      for (const s of now) if (s && ready(s)) options.push([`Lohn holen: ${s.title} · ${s.reward} Kronen`, () => {
        if (s.kind === 'jagd') for (let k = 0; k < s.count; k++) h.take(s.item);
        setSlot(s.i, null); player.gold += s.reward; flags().kg_paid = (flags().kg_paid || 0) + 1; h.xp(30); h.sound('parry'); h.changed();
        if (id in BOARDS) list.splice(0, list.length, ...noticesOn(id, flags().ai_day || 0, flags().kg_paid)); page(`Der Schreiber zählt ${s.reward} Kronen ab und streicht den Namen durch. Er sieht dabei nicht auf.\n\n`); }]);
      for (const o of list) { if (now.some(s => s?.seed === o.seed)) continue; options.push([`${o.title} · ${o.reward} Kronen`, () => detail(o)]); }
      const held = now.filter(Boolean); if (held.length) options.push([`Meine Aufträge (${held.length}/${BOUNTY_SLOTS})`, () => say(held.map(s => `• ${s.title}: ${ready(s) ? 'erledigt, Lohn abholen' : task(s)}`).join('\n'), [...held.filter(s => !ready(s)).map(s => [`Aufgeben: ${s.title}`, () => { setSlot(s.i, null); h.changed(); page(); }]), ['Zurück', () => page()]])]);
      options.push(['Weitergehen.', h.close]); say(note + 'Regen hat die Tinte verlaufen lassen. Die Summen sind trotzdem gut zu lesen.', options);
    };
    const detail = o => { const p = WAYPLACES[o.place], where = p && `${heading(p.x - b.x, p.z - b.z)} von hier, „${p.name}“`;
      const text = { kopf: () => `${o.title.toUpperCase()}\n${o.text}\nZuletzt gesehen: im ${where}. ${o.men === 1 ? 'Ein Mann' : `${o.men} Mann`} dabei. Tot genügt.`, rudel: () => `WOLFSPLAGE\n${o.text}\n${o.men} Tiere, im ${where}.`, suche: () => `${o.title.toUpperCase()}\n${o.text}\nZuletzt gesehen: im ${where}. Bring Gewissheit.`, jagd: () => `JAGDAUFTRAG\nGebraucht werden: ${o.count} × ${ITEMS[o.item].name}. Bezahlt wird bei Übergabe, ohne Fragen.` }[o.kind]();
      say(text, [['Annehmen', () => { const i = slots().findIndex(s => !s); if (i < 0) { page('Du trägst schon drei Zettel in der Tasche. Bring erst einen zu Ende.\n\n'); return; } setSlot(i, o, 'a'); if (p) { lost.delete(o.place); known.add(o.place); save(); } h.toast(`AUFTRAG ANGENOMMEN · ${o.title.toUpperCase()}`, 3600); h.changed(); page(); }], ['Zurück', () => page()]]); };
    h.openDialog(who); page();
  }

  // ── People on the road.
  function person(kit, role, { body, tints = {}, name, scale = 1, extras = [] } = {}) {
    if (!Object.keys(tints).length) tints = { tunic: pick(CLOTH), shirt: pick(CLOTH), dress: pick(CLOTH), pants: pick(['#5a4a38', '#4a4438', '#6a5a44']), cloak: pick(['#4a5a6e', '#6a4a38', '#55603f']) };
    const sex = body || (Math.random() < .5 ? 'male' : 'female'), n = name || pick(NAMES[sex]), id = `weg_${Math.random().toString(36).slice(2, 8)}`;
    return h.person({ id, name: n, role, scale, job: 'townsfolk', staticPost: true, x: 0, z: 0, facing: 0, trust: 0, mood: 'ruhig', memories: [], lines: [], look: { appearance: { ...randomAppearance(id), name: n, body: sex, ...(sex === 'female' ? { beard: null } : {}) }, equipment: { ...KIT[kit] }, extras, tints } });
  }
  function put(npc, x, z, yaw) { const y = world.heightAt(x, z); npc.model.position.set(x, y, z); npc.x = x; npc.z = z; if (yaw !== undefined) { npc.model.rotation.y = yaw; npc.facing = yaw; } }
  const face = (npc, x, z) => Math.atan2(npc.x - x, npc.z - z);
  function endGroup(g) { for (const n of g.people) h.dropPerson(n); for (const o of g.props || []) o.removeFromParent(); }
  const say = (npc, text, options = []) => h.talk(npc, text, [...options, ['Leb wohl.', h.close]]);
  const news = npc => ['Was hast du unterwegs gesehen?', () => { const r = rumour(npc.model.position); say(npc, r || 'Nur Straße. Das ist heutzutage eine gute Nachricht.'); if (r) h.toast('ORT AUF DEM KOMPASS VERMERKT', 2600); }];

  const KINDS = {
    haendler: { weight: 1.4, walk: 1.25, make: g => { const n = person('haendler', 'FAHRENDER HÄNDLER', { extras: ['satchel'] }); n.trader = true; g.hail = pick(['Eisen, Salz, Verbandszeug! Alles ehrlich erworben. Das meiste.', 'Steck die Klinge weg, ich verkaufe nur.']); n.onTalk = () => say(n, pick(['Ich fahre, seit die anderen aufgehört haben. Weniger Mitbewerber, mehr Gräber.', 'Die Preise sind gestiegen. Mein Leben auch, um denselben Betrag.']), [['Handeln · Waren ansehen', h.trade], news(n)]); return [n]; } },
    pilger: { weight: 1.3, walk: 1.05, make: g => { const list = Array.from({ length: 2 + Math.floor(rnd(3)) }, (_, i) => person('pilger', 'PILGER', { tints: { robe: ['#6a6458', '#5a4a3a', '#4a4a50', '#6a5a4a'][i % 4], shawl: '#3a3a34', hood: '#4a453c' } })); g.hail = pick(['Die Glut nimmt alle auf. Auch dich.', 'Wir sind zu acht aufgebrochen.', 'Bete mit uns oder geh vorbei. Beides ist recht.']); for (const n of list) n.onTalk = () => say(n, pick(['Von Stein zu Stein, bis nach Kronwacht. Die Priester sagen, der Weg reinigt. Er macht vor allem müde.', 'Gestern haben wir einen begraben. Heute war der Boden schon wieder zu hart dafür.']), [['Betet für mich. (5 Kronen)', () => { if (player.gold < 5) { say(n, 'Dann umsonst. Es kostet uns ja nichts.'); return; } player.gold -= 5; player.hp = player.maxHp; h.xp(6); h.changed(); say(n, 'Asche zu Asche, Glut zu Glut. Möge dich finden, wer dich sucht, und möge er freundlich sein.'); }], news(n)]); return list; } },
    streife: { weight: .8, walk: 1.5, make: g => { const list = [0, 1].map(() => person('wache', 'STRASSENWACHE')); g.hail = pick(['Weitergehen. Hier gibt es nichts zu sehen, das war gestern.', 'Bleib auf der Straße, dann finden wir dich wenigstens.']); for (const n of list) n.onTalk = () => say(n, player.bounty > 0 ? `Dein Gesicht hängt in Kronwacht aus. ${player.bounty} Kronen. Wir sind zu zweit und haben gleich Feierabend.` : 'Zwei Mann für dreißig Meilen. Rechne selbst.', [...(player.bounty > 0 ? [[`Kopfgeld bezahlen · ${player.bounty} Kronen`, () => { if (player.gold < player.bounty) { say(n, 'Damit kommst du nicht weit. Mit dem, was du hast, meine ich.'); return; } player.gold -= player.bounty; player.bounty = 0; h.changed(); say(n, 'Gestrichen. Lass dich nicht wieder dabei erwischen.'); }]] : []), news(n)]); return list; } },
    fluechtlinge: { weight: 1.2, walk: .95, make: g => { const mother = person('frau', 'FLÜCHTENDE', { body: 'female' }), rest = [person('bauer', 'FLÜCHTENDER'), person('bauer', 'KIND', { scale: .7 })], list = [mother, ...rest.slice(0, 1 + Math.floor(rnd(2)))]; g.hail = 'Bitte. Wir haben nichts. Sieh selbst nach.';
      const talk = n => () => say(n, g.fed ? 'Wir vergessen es nicht. Mehr haben wir nicht zu geben.' : 'Der Hof ist weg. Das Dorf auch. Hast du Brot? Nicht für mich.', [...(!g.fed && (h.counts().reisefladen || 0) + (h.counts().wildbret || 0) + (h.counts().waldapfel || 0) > 0 ? [['Zu essen geben.', () => { const id = ['reisefladen', 'wildbret', 'waldapfel'].find(k => h.counts()[k]); h.take(id); g.fed = true; h.xp(25); h.changed(); const r = rumour(n.model.position); say(n, `Die Glut soll dich wärmen. ${r ? `Hör zu, wir sind an etwas vorbeigekommen. ${r}` : ''}`); }]] : []), ...(!g.fed && player.gold >= 10 ? [['10 Kronen geben.', () => { player.gold -= 10; g.fed = true; h.xp(15); h.changed(); say(n, 'Das ist ein Dach für zwei Nächte. Danke.'); }]] : []), news(n)]); for (const n of list) n.onTalk = talk(n); return list; } },
    verwundeter: { weight: 1.1, make: g => { const n = person('soldat', 'VERWUNDETER SOLDAT', { body: 'male' }); n.pose = 'slump'; g.hail = 'He. Du. Geh nicht einfach vorbei.'; n.onTalk = () => { if (g.healed) { say(n, 'Es hält. Ich warte, bis die Beine wieder mir gehören.', [news(n)]); return; }
      say(n, 'Pfeil im Bauch, abgebrochen. Der Hauptmann hat gesagt, sie holen mich. Das war gestern früh.', [...(player.potions > 0 ? [['Einen Heiltrank geben.', () => { player.potions--; g.healed = true; n.pose = null; const gold = 20 + Math.floor(rnd(30)); player.gold += gold; h.xp(40); h.changed(); const r = rumour(n.model.position); say(n, `Warum tust du das? Nein, sag nichts. Hier, mein Sold: ${gold} Kronen.${r ? ' Und noch etwas. ' + r : ''}`); }]] : []), ['Ich kann es schnell machen.', () => { say(n, 'Ja. Ja, vielleicht. Sag Jutta in der Gerbergasse, es war im Kampf.', [['Es war im Kampf.', () => { h.close(); h.slay(n); player.gold += 18; h.xp(10); h.toast('Du nimmst die 18 Kronen aus seinem Beutel. Für Jutta, sagst du dir.', 6500, 'lore'); h.changed(); }]]); }], news(n)]); }; return [n]; } },
    fechter: { weight: .9, make: g => { const n = person('fechter', 'FAHRENDER FECHTER'); g.hail = 'Du hältst die Klinge wie jemand, der sie gebraucht hat.'; const stake = 30 + player.level * 5;
      n.onTalk = () => { if (g.over) { say(n, g.over === 'won' ? 'Gut geführt. Ich habe heute etwas gelernt, das ist mehr als sonst.' : 'Ein andermal.'); return; } say(n, `Bis einer aufgibt, nicht bis einer stirbt. ${stake} Kronen Einsatz. Ich habe noch nie nachgezählt, wie oft das geklappt hat.`, [...(player.gold >= stake ? [[`Einverstanden. (${stake} Kronen)`, () => { h.close(); g.duel = h.duel(n, { hp: 95 + player.level * 8, group: `duell_${n.id}` }); g.stake = stake; h.bark(g.duel.model, 'Auf mein Wort. Jetzt.'); }]] : []), news(n)]); }; return [n]; } },
    bettler: { weight: .8, make: g => { const n = person('bauer', 'BETTLER', { tints: { shirt: '#4a443a', pants: '#3a342c' } }), lie = Math.random() < .5; n.pose = 'slump'; g.hail = 'Eine Krone, Herr. Oder zwei, wenn es zwei sind.'; n.onTalk = () => say(n, g.given ? 'Die Glut vergelt es dir.' : 'Ich hatte eine Werkstatt. Jetzt habe ich diesen Stein, und um den streiten wir uns zu dritt.', [...(!g.given && player.gold >= 3 ? [['3 Kronen geben.', () => { player.gold -= 3; g.given = true; h.changed(); if (lie) { say(n, 'Ein voller Beutel, wie schön. JETZT!'); setTimeout(() => { h.close(); ambush('Beutel her, dann darfst du laufen.', 2); }, 1100); } else { h.xp(8); const r = rumour(n.model.position); say(n, `Dafür sag ich dir was. ${r || 'Trau keinem, der am Weg sitzt.'}`); } }]] : []), news(n)]); return [n]; } },
    ueberfall: { weight: 1.7, make: g => { const n = person('haendler', 'ÜBERFALLENER HÄNDLER', { extras: ['satchel'] }); n.pose = 'cower'; g.hold = true; n.onTalk = () => { if (g.men?.some(e => !e.dead && !GONE.includes(e.ai?.hostility))) { say(n, 'Hinter dir! Nicht reden, HINTER DIR!'); return; } if (g.thanked) { say(n, 'Ich packe zusammen, solange die Hände noch zittern.', [['Handeln · Waren ansehen', h.trade], news(n)]); return; }
      g.thanked = true; const gold = 30 + Math.floor(rnd(35)); player.gold += gold; h.xp(45); if (h.give('heiltrank', 1)) h.changed(); h.changed(); say(n, `Sie hätten mich nicht am Leben gelassen. Mein Bruder hat auch bezahlt. Nimm: ${gold} Kronen und einen Trank. Es ist nicht genug, ich weiß.`, [['Handeln · Waren ansehen', h.trade], news(n)]); }; return [n]; } },
    jaeger: { weight: 0, wild: true, walk: 1.1, make: g => { const n = person('jaeger', pick(['JÄGERIN', 'KRÄUTERSAMMLERIN']), { body: 'female' }); g.hail = pick(['Leise. Du trampelst mir die ganze Fährte kaputt.', 'Hier draußen grüßt man sich, damit man weiß, wer es war.']); n.onTalk = () => say(n, 'Der Wald gibt weniger her als früher. Dafür nimmt er mehr.', [['Kräuter kaufen. (6 Kronen)', () => { if (player.gold < 6) { say(n, 'Dann schau, wo du trittst, und pflück selbst.'); return; } player.gold -= 6; h.give('kraeuter', 3); h.changed(); say(n, 'Drei Bündel. Nicht kochen, nur ziehen lassen.'); }], news(n)]); return [n]; } },
  };
  function spawnGroup(kind = null) {
    const p = player.position, near = nearestOn(lines, p.x, p.z), road = near.d < 70, facing = { x: -Math.sin(player.yaw), z: -Math.cos(player.yaw) };
    if (['city', 'castle', 'camp'].some(id => world.field.siteDistance(id, p.x, p.z) < 35)) return null;
    const night = h.hour() < 5.5 || h.hour() > 21;
    if (!kind) { const options = Object.entries(KINDS).filter(([k, v]) => (road ? !v.wild : v.wild) && !(night && ['haendler', 'pilger', 'fechter', 'bettler'].includes(k)) && !groups.some(g => g.kind === k)).map(([k, v]) => [k, v.wild ? 1 : v.weight]); if (!options.length) return null; let t = rnd(options.reduce((s, o) => s + o[1], 0)); kind = options.find(o => (t -= o[1]) <= 0)?.[0] || options[0][0]; }
    const def = KINDS[kind]; let at = null, s = 0, dir = 1;
    for (let k = 0; k < 14 && !at; k++) {
      let c; if (def.wild) { const a = rnd(PI2), r = rnd(80, 55); c = { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r, tx: Math.sin(a), tz: -Math.cos(a) }; }
      else { dir = Math.random() < .5 ? 1 : -1; s = near.s + dir * rnd(112, 62); if (s < 8 || s > near.line.length - 8) continue; c = onLine(near.line, s); }
      const ahead = (c.x - p.x) * facing.x + (c.z - p.z) * facing.z > 0;
      // Not out of thin air: in sight they start farther off than behind the back.
      if (Math.hypot(c.x - p.x, c.z - p.z) < (ahead ? 88 : 48) || ['village', 'city', 'castle', 'camp', 'inn'].some(id => world.field.siteDistance(id, c.x, c.z) < 14) || world.heightAt(c.x, c.z) < WATER_LEVEL + .5) continue;
      at = c;
    }
    if (!at) return null;
    const g = { kind, def, s, dir: -dir, line: near.line, at, t: 0, people: [], side: 1.6 }; g.people = def.make(g);
    if (def.walk && !def.wild) g.people.forEach((n, i) => { n.offset = i; });
    else if (def.wild) { g.go = Math.atan2(-at.tx, -at.tz); put(g.people[0], at.x, at.z, g.go); }
    else {
      const off = near.line.width / 2 + 1.4, side = Math.random() < .5 ? 1 : -1, [x, z] = ground(at.x - at.tz * off * side, at.z + at.tx * off * side), yaw = Math.atan2(x - at.x, z - at.z); put(g.people[0], x, z, yaw);
      if (g.hold) {
        const cart = h.prop('handcart'); if (cart) { cart.position.set(at.x + at.tx * 2.6, world.heightAt(at.x + at.tx * 2.6, at.z + at.tz * 2.6), at.z + at.tz * 2.6); cart.rotation.y = Math.atan2(at.tx, at.tz) + .5; h.scene.add(cart); g.props = [cart]; }
        const group = `ueberfall_${Math.random()}`; g.men = [0, 1, 2].slice(0, player.level > 2 ? 3 : 2).map(i => { const a = Math.atan2(at.x - x, at.z - z) + (i - 1) * .95, ex = x + Math.sin(a) * 2.6, ez = z + Math.cos(a) * 2.6, spot = new THREE.Vector3(ex, world.heightAt(ex, ez), ez), victim = new THREE.Vector3(x, spot.y, z);
          return h.spawn('bandit', ex, ez, { group, calm: true, territorial: true, schedule: () => ({ goal: spot, face: victim, pose: i ? 'guardReady' : 'warn', label: 'bedroht jemanden', tolerance: .5 }) }); });
      }
    }
    groups.push(g); step(g, 0); return g;
  }
  function step(g, dt) {
    g.t += dt; const lead = g.people[0], d = Math.min(...g.people.map(n => dist(n.model.position))), talking = g.people.some(n => n === h.talking());
    if (g.def.walk && !talking) {
      const stand = d < 3.2; if (!stand) { if (g.def.wild) { g.rest = (g.rest || 0) - dt; if (g.rest < -9) g.rest = 5; if (g.rest <= 0) { const x = lead.x - Math.sin(g.go) * 1.1 * dt, z = lead.z - Math.cos(g.go) * 1.1 * dt; if (world.blocked(x, z, .5) || world.heightAt(x, z) < WATER_LEVEL + .5) g.go += .7; else put(lead, x, z, g.go); lead.pose = null; } else lead.pose = 'search'; } else g.s += g.dir * g.def.walk * dt; }
      if (!g.def.wild) for (const n of g.people) { const at = onLine(g.line, g.s - g.dir * Math.floor(n.offset / 2) * 1.7), side = g.side + (n.offset % 2 ? -1.25 : 0), x = at.x - at.tz * side * g.dir, z = at.z + at.tx * side * g.dir; put(n, x, z, stand ? turn(n, face(n, player.position.x, player.position.z), dt) : Math.atan2(-at.tx * g.dir, -at.tz * g.dir)); }
    }
    if (d < 12 && g.hail && !g.hailed && !h.busy()) { g.hailed = true; h.bark(lead.model, g.hail); }
    if (g.duel) {
      const e = g.duel;
      if (e.dead) { g.duel = null; g.over = 'dead'; player.gold += g.stake * 2; h.toast(`„Nicht bis einer stirbt.“ Du nimmst beide Einsätze.`, 6500, 'lore'); }
      else if (e.hp < e.maxHp * .28) { const at = e.model.position.clone(); h.dismiss(e); g.duel = null; g.over = 'won'; h.wake(lead, at); player.gold += g.stake; h.xp(60); h.bark(lead.model, 'Halt! Genug. Deine Kronen, meine Knochen.'); h.toast(`DUELL GEWONNEN · +${g.stake} KRONEN · +60 EP`, 4200); h.changed(); }
      else if (dist(e.model.position) > 60) { const at = e.model.position.clone(); h.dismiss(e); g.duel = null; g.over = 'fled'; h.wake(lead, at); player.gold = Math.max(0, player.gold - g.stake); h.toast('DU LÄUFST DAVON · DER EINSATZ IST VERLOREN', 3600); }
    }
    if (g.men) {
      const alive = g.men.filter(e => !e.dead && enemies.includes(e) && !GONE.includes(e.ai?.hostility) && dist(e.model.position) < 150);
      if (!alive.length) { if (!g.saved) { g.saved = true; lead.pose = null; h.bark(lead.model, 'Sie sind … Danke. Danke.'); } }
      else if (d < 45 && !g.said) { g.said = true; h.bark(alive[0].model, pick(['Der Ring auch. Oder der Finger, mir gleich.', 'Dein Bruder hat auch gesagt, er hätte nichts.'])); setTimeout(() => g.people.length && h.bark(lead.model, 'Hilfe! Bei der Glut, HILFE!'), 2600); }
      // Whoever only watches sees how it ends.
      else if (alive.every(e => e.calm) && d < 45 && (g.wait = (g.wait || 0) + dt) > 34 && !lead.dead) { h.bark(alive[0].model, 'Dann eben so.'); h.slay(lead); lead.pose = null; g.killed = true; for (const e of alive) e.calm = false; h.toast('Du hast zugesehen.', 5200, 'lore'); }
    }
  }
  const turn = (n, yaw, dt) => { const d = ((yaw - n.model.rotation.y + Math.PI) % PI2 + PI2) % PI2 - Math.PI; return n.model.rotation.y + Math.max(-dt * 4, Math.min(dt * 4, d)); };

  /** One simulation step: whoever is on the road goes on; every now and then someone new comes along. */
  function update(dt) {
    if (h.away()) return;
    for (const g of groups) step(g, dt);
    if ((tick -= dt) <= 0) {
      tick = .5;
      for (const g of [...groups]) if (g.people.every(n => dist(n.model.position) > 165) && !(g.duel)) { endGroup(g); groups.splice(groups.indexOf(g), 1); }
      for (const p of WAYPLACES) if (camps.has(p.index) || dist(p) < 120) people(p);
      for (const p of WAYPLACES) if (!known.has(p.index) && dist(p) < p.radius + 9) { known.add(p.index); save(); h.toast(p.name, 2600); h.xp(5); }
    }
    if ((nextIn -= dt) <= 0) { nextIn = groups.length < 3 && spawnGroup() ? rnd(75, 35) : 12; }
  }
  /** What the compass shows: places told of or found but not yet searched, whatever is close by, and the contracts. */
  function markers() {
    const list = [], mine = slots();
    for (const p of WAYPLACES) if (!got.has(p.index) && (known.has(p.index) && dist(p) < 900 || dist(p) < 95)) list.push({ id: `way_${p.index}`, x: p.x, z: p.z, kind: p.foes ? 'camp' : p.bless ? 'shrine' : 'village', label: known.has(p.index) ? p.name : 'Etwas am Weg' });
    for (const [id, b] of Object.entries(BOARDS)) if (dist(b) < 160) list.push({ id: `board_${id}`, x: b.x, z: b.z, kind: 'npc', label: 'Aushang' });
    for (const b of mine) if (b) { const at = ready(b) ? BOARDS[b.board] : WAYPLACES[b.place]; if (at) list.push({ id: `kg_${b.i}`, x: at.x, z: at.z, kind: 'quest', label: ready(b) ? `${b.title} · Lohn holen` : b.title }); }
    return list;
  }
  const journal = () => slots().filter(Boolean).map(b => [b.title, b.text || 'Bezahlt wird bei Übergabe, ohne Fragen.', ready(b) ? `Lohn holen: ${BOARDS[b.board].name} · ${b.reward} Kronen` : `${task(b)} · ${b.reward} Kronen`]);
  /** A villager or farmhand: a line of their own and what they have heard. */
  const folkTalk = npc => say(npc, npc.lines[(npc.spoke = (npc.spoke ?? -1) + 1) % npc.lines.length], [['Gibt es Neues aus der Gegend?', () => { const r = rumour(npc.model.position); say(npc, r || 'Nichts, was du nicht schon weißt. Sieh am Aushang nach.'); if (r) h.toast('ORT AUF DEM KOMPASS VERMERKT', 2600); }]]);
  return { update, restore, dismissAll, open, label, use, markers, journal, folkTalk, spawnGroup, state: () => ({ groups: groups.map(g => ({ kind: g.kind, at: g.people.map(n => [Math.round(n.x), Math.round(n.z)]), saved: g.saved, over: g.over, killed: g.killed })), camps: [...camps.keys()], got: [...got], known: [...known], clear: [...clear], slots: slots() }) };
}
