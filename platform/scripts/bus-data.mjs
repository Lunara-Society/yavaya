/**
 * The buses of a city, from OpenStreetMap, ready for the page (docs/BUS.md). It is run by hand, a few times a year:
 *
 *   node scripts/bus-data.mjs                 asks Overpass, slowly: it is a public service, and it asks for a minute between large questions
 *   FROM=/tmp/bus node scripts/bus-data.mjs   uses the answers that are already there (routes.json, places.json, water.json)
 *
 * The data is © OpenStreetMap contributors, under the ODbL. What comes out of here is a database made from it, so it is under the ODbL too.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const CITY = { code: 'ca.ni.mn.managua', zone: 'America/Managua', out: 'public/bus/managua.json', places: 'public/bus/managua-lugares.json', shops: 'public/bus/managua-negocios.json', network: 'IRTRAMMA', box: [12.03, -86.4, 12.2, -86.1], wide: [11.9, -86.5, 12.3, -86.0] };
const SERVER = process.env.OVERPASS ?? 'https://overpass.private.coffee/api/interpreter';
const [WAIT, TRIES] = [90_000, 8];
const head = (box) => `[out:json][timeout:170][bbox:${box.join(',')}];`;
const QUESTIONS = {
  routes: `${head(CITY.wide)}relation["route"="bus"]["network"="${CITY.network}"];out body;>;out geom qt;`,
  places: `${head(CITY.box)}(nwr["name"]["amenity"];nwr["name"]["shop"];nwr["name"]["place"~"^(neighbourhood|suburb|quarter|locality|square)$"];nwr["name"]["tourism"];nwr["name"]["leisure"];nwr["name"]["office"];nwr["name"]["healthcare"];nwr["name"]["historic"];nwr["name"]["landuse"];nwr["name"]["building"];nwr["name"]["junction"];node["name"]["highway"~"traffic_signals|junction"];nwr["name"]["man_made"];);out tags center qt;`,
  water: `${head(CITY.box)}(way["natural"="water"]["name"];relation["natural"="water"]["name"];);out geom qt;`,
};
const folder = process.env.FROM ?? '/tmp/yavaya-bus';
mkdirSync(folder, { recursive: true });
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
async function answer(name) {
  const kept = path.join(folder, `${name}.json`);
  for (let i = 0; !existsSync(kept) && i < TRIES; i += 1) {
    if (i) await pause(WAIT);
    const text = await fetch(SERVER, { method: 'POST', body: new URLSearchParams({ data: QUESTIONS[name] }) }).then((got) => got.text(), () => '');
    if (text.startsWith('{')) { writeFileSync(kept, text); await pause(WAIT); }
  }
  return JSON.parse(readFileSync(kept, 'utf8'));
}

const E5 = 1e5;
const LON = Math.cos((12.13 * Math.PI) / 180) * 111_320;
const meters = (a, b) => Math.hypot((a[0] - b[0]) * 111_320, (a[1] - b[1]) * LON);
/** Google's own way of writing a line in few letters, with five decimals. */
function encode(points) {
  let [text, lat, lon] = ['', 0, 0];
  const write = (value) => { let left = value < 0 ? ~(value << 1) : value << 1; while (left >= 0x20) { text += String.fromCharCode((0x20 | (left & 0x1f)) + 63); left >>= 5; } text += String.fromCharCode(left + 63); };
  for (const [a, b] of points) { const [la, lo] = [Math.round(a * E5), Math.round(b * E5)]; write(la - lat); write(lo - lon); [lat, lon] = [la, lo]; }
  return text;
}
/** The points without which the line would be somewhere else (Douglas and Peucker). Returns which ones stay. */
function needed(points, most, always = new Set()) {
  const stays = new Set([0, points.length - 1, ...always]);
  const marks = [...stays].sort((a, b) => a - b);
  const off = (p, a, b) => {
    const [ax, ay, bx, by, px, py] = [a[1] * LON, a[0] * 111_320, b[1] * LON, b[0] * 111_320, p[1] * LON, p[0] * 111_320];
    const [dx, dy] = [bx - ax, by - ay]; const long = dx * dx + dy * dy;
    const t = long ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / long)) : 0;
    return Math.hypot(px - ax - t * dx, py - ay - t * dy);
  };
  const split = (from, to) => { let [far, at] = [0, -1]; for (let i = from + 1; i < to; i += 1) { const d = off(points[i], points[from], points[to]); if (d > far) [far, at] = [d, i]; } if (far > most) { stays.add(at); split(from, at); split(at, to); } };
  for (let i = 1; i < marks.length; i += 1) split(marks[i - 1], marks[i]);
  return [...stays].sort((a, b) => a - b);
}

// The routes ---------------------------------------------------------------------
const routes = await answer('routes');
const nodes = new Map(routes.elements.filter(({ type }) => type === 'node').map((one) => [one.id, one]));
const ways = new Map(routes.elements.filter(({ type }) => type === 'way').map((one) => [one.id, one]));
const middle = (points) => [points.reduce((sum, p) => sum + p[0], 0) / points.length, points.reduce((sum, p) => sum + p[1], 0) / points.length];
const pointsOf = (way) => way.geometry.map(({ lat, lon }) => [lat, lon]);

/** Further than this from any street of its route, a stop is joined to the next with a straight line. */
const REACH = 160;
/**
 * The way from each stop to the next along the streets of the route. The streets come in an order that has holes, so the order is
 * not used: between two stops the shortest way is looked for, among those streets and no other.
 */
function road(relation, visits) {
  const points = new Map(); const joins = new Map();
  for (const { type, role, ref } of relation.members) {
    const way = type === 'way' && !role.startsWith('platform') ? ways.get(ref) : null;
    if (!way) continue;
    const line = pointsOf(way);
    way.nodes.forEach((id, i) => {
      points.set(id, line[i]); if (!joins.has(id)) joins.set(id, new Map());
      if (i) { const before = way.nodes[i - 1]; const long = meters(line[i], line[i - 1]); joins.get(id).set(before, long); joins.get(before).set(id, long); }
    });
  }
  const ids = [...points.keys()];
  const nearest = (to) => ids.reduce((best, id) => { const far = meters(points.get(id), to); return far < best[1] ? [id, far] : best; }, [null, Infinity]);
  const between = (from, to, most) => {
    const cost = new Map([[from, 0]]); const came = new Map(); const open = new Set([from]);
    while (open.size) {
      const here = [...open].reduce((best, id) => (cost.get(id) < cost.get(best) ? id : best));
      if (here === to) { const way = [to]; while (came.has(way[0])) way.unshift(came.get(way[0])); return way; }
      open.delete(here);
      for (const [next, long] of joins.get(here)) { const far = cost.get(here) + long; if (far <= most && far < (cost.get(next) ?? Infinity)) { cost.set(next, far); came.set(next, here); open.add(next); } }
    }
    return null;
  };
  const line = []; const at = [];
  let before = null;
  for (const stop of visits) {
    const [id, far] = nearest(stop);
    const here = far <= REACH ? { id, point: points.get(id) } : { id: null, point: stop };
    const straight = before ? meters(before.point, here.point) : 0;
    const way = before && before.id !== null && here.id !== null && before.id !== here.id ? between(before.id, here.id, straight * 2.4 + 600) : null;
    if (before && !way && before.id !== here.id) holes += 1;
    for (const p of way ? way.slice(1).map((one) => points.get(one)) : [here.point]) if (!line.length || meters(p, line.at(-1)) >= 1) line.push(p);
    at.push(line.length - 1);
    before = here;
  }
  return { line, at };
}
let holes = 0;

const stops = []; const known = new Map();
const stopOf = ({ type, ref }) => {
  const one = type === 'node' ? nodes.get(ref) : ways.get(ref);
  if (!one) return null;
  const [lat, lon] = type === 'node' ? [one.lat, one.lon] : middle(pointsOf(one));
  const key = `${type}${ref}`;
  if (!known.has(key)) { known.set(key, stops.length); stops.push([one.tags?.name ?? one.tags?.alt_name ?? '', Math.round(lat * E5), Math.round(lon * E5)]); }
  return known.get(key);
};
/** Matches "Mo-Fr 05:00-20:00; Sa 05:00-20:00; Su 05:40-19:30"; rejects "24/7". Tester: https://regex101.com/?flavor=javascript&regex=%5EMo-Fr%20%28%5Cd%5Cd%3F%3A%5Cd%5Cd%29-%28%5Cd%5Cd%3A%5Cd%5Cd%29%3B%20%3FSa%20%28%5Cd%5Cd%3F%3A%5Cd%5Cd%29-%28%5Cd%5Cd%3A%5Cd%5Cd%29%3B%20%3FSu%20%28%5Cd%5Cd%3F%3A%5Cd%5Cd%29-%28%5Cd%5Cd%3A%5Cd%5Cd%29%24 */
const DAYS = /^Mo-Fr (\d\d?:\d\d)-(\d\d:\d\d); ?Sa (\d\d?:\d\d)-(\d\d:\d\d); ?Su (\d\d?:\d\d)-(\d\d:\d\d)$/;
const clock = (text) => { const [h, m] = text.split(':').map(Number); return h * 60 + m; };
let worst = 0;
const lines = routes.elements.filter(({ type }) => type === 'relation').map((relation) => {
  const { tags } = relation;
  const visits = []; for (const member of relation.members) if (member.role.startsWith('platform')) { const at = stopOf(member); if (at !== null && at !== visits.at(-1)) visits.push(at); }
  const { line: full, at } = road(relation, visits.map((i) => [stops[i][1] / E5, stops[i][2] / E5]));
  worst = Math.max(worst, ...at.map((p, i) => meters(full[p], [stops[visits[i]][1] / E5, stops[visits[i]][2] / E5])));
  const stays = needed(full, 9, new Set(at));
  const place = new Map(stays.map((old, now) => [old, now]));
  const hours = DAYS.exec(tags.opening_hours ?? '');
  return { ref: tags.ref, from: tags.from ?? '', to: tags.to ?? '', fare: Math.round(Number(tags.fare ?? 0) * 100), min: Number(tags.duration ?? 0), hours: hours ? hours.slice(1).map(clock) : null, colour: tags.colour ?? '#e0b35f', stops: visits, at: at.map((old) => place.get(old)), path: encode(stays.map((i) => full[i])) };
}).sort((a, b) => a.ref.localeCompare(b.ref, 'es', { numeric: true }) || a.from.localeCompare(b.from, 'es'));

// The water: nobody knows where they are in Managua without the lake.
const LARGE = 60_000;
/** The shore of a lake comes in pieces: they are put one after another until it closes. */
function rings(pieces) {
  const left = pieces.map((piece) => [...piece]); const done = [];
  while (left.length) {
    const ring = left.pop();
    for (let i = 0; i < left.length && meters(ring[0], ring.at(-1)) > 1; i += 1) {
      const [end, piece] = [ring.at(-1), left[i]];
      const turned = meters(piece[0], end) < 1 ? piece : meters(piece.at(-1), end) < 1 ? piece.reverse() : null;
      if (turned) { ring.push(...turned.slice(1)); left.splice(i, 1); i = -1; }
    }
    done.push(ring);
  }
  return done;
}
/** What of it is inside a box (Sutherland and Hodgman): the lake is far larger than the city. */
function inside(ring, [south, west, north, east]) {
  let kept = ring;
  for (const [axis, wall, sign] of [[0, south, 1], [0, north, -1], [1, west, 1], [1, east, -1]]) {
    const is = (p) => (p[axis] - wall) * sign >= 0;
    kept = kept.flatMap((p, i, all) => {
      const q = all[(i + 1) % all.length];
      const cut = () => { const t = (wall - p[axis]) / (q[axis] - p[axis]); return [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]; };
      return is(p) ? (is(q) ? [p] : [p, cut()]) : is(q) ? [cut()] : [];
    });
  }
  return kept;
}
const area = (ring) => Math.abs(ring.reduce((sum, p, i) => { const q = ring[(i + 1) % ring.length]; return sum + p[1] * LON * q[0] * 111_320 - q[1] * LON * p[0] * 111_320; }, 0)) / 2;
const shore = (geometry) => geometry.filter(Boolean).map(({ lat, lon }) => [lat, lon]);
const water = (await answer('water')).elements.flatMap((one) => (one.type === 'way' ? [shore(one.geometry)] : rings(one.members.filter(({ role, geometry }) => role !== 'inner' && geometry).map(({ geometry }) => shore(geometry)))))
  .filter((ring) => ring.length > 3 && area(ring) > LARGE).map((ring) => inside(ring, [12.0, -86.46, 12.27, -86.04])).map((ring) => encode(needed(ring, 20).map((i) => ring[i])));
const date = routes.osm3s.timestamp_osm_base.slice(0, 10);
writeFileSync(CITY.out, JSON.stringify({ licence: '© OpenStreetMap contributors, ODbL 1.0 (openstreetmap.org/copyright)', city: CITY.code, zone: CITY.zone, date, stops, lines, water }));

// The places that people name ------------------------------------------------------
const KIND = [
  // By the name first: "Rotonda El Güegüense" is drawn as a garden. Matches "Rotonda El Güegüense" and "Semáforos de Rubenia"; rejects "Hotel La Rotonda". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5E%28rotonda%7Csem%C3%A1foros%3F%7Cpaso%20a%20desnivel%29%5Cb
  ['r', ({ name }) => /^(rotonda|semáforos?|paso a desnivel)\b/i.test(name)],
  // Matches "Mercado Oriental"; rejects "Supermercado Palí". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5Emercado%5Cb
  ['m', ({ name }) => /^mercado\b/i.test(name)],
  // Matches "Puerto Salvador Allende" and "Estadio Nacional"; rejects "Restaurante El Puerto". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5E%28puerto%7Cestadio%7Cparque%7Cmuseo%7Cteatro%29%5Cb
  ['p', ({ name }) => /^(puerto|estadio|parque|museo|teatro)\b/i.test(name)],
  ['b', ({ place, landuse }) => place || landuse === 'residential'], ['r', ({ junction, highway }) => junction || highway], ['h', ({ amenity, healthcare }) => healthcare || ['hospital', 'clinic', 'doctors', 'pharmacy', 'dentist'].includes(amenity)],
  ['m', ({ amenity, shop }) => amenity === 'marketplace' || ['mall', 'supermarket', 'department_store'].includes(shop)], ['e', ({ amenity }) => ['school', 'university', 'college', 'kindergarten', 'library', 'language_school'].includes(amenity)],
  ['i', ({ amenity }) => amenity === 'place_of_worship'], ['g', ({ amenity, office }) => ['townhall', 'courthouse', 'police', 'fire_station', 'embassy', 'post_office', 'bus_station', 'bank', 'community_centre'].includes(amenity) || ['government', 'diplomatic'].includes(office)], ['p', ({ leisure, tourism, historic }) => leisure || historic || tourism === 'museum' || tourism === 'attraction'],
];
/** Nobody goes there by its name, or it is the name of a kind of thing and not of a place. */
const NOBODY = ['parking', 'atm', 'bench', 'fountain', 'toilets', 'waste_basket', 'vending_machine', 'telephone', 'shelter'];
const COMMON = ['parqueo', 'casa de dos pisos', 'arbol de la vida', 'vulcanizacion', 'pulperia', 'porton', 'garita', 'entrada', 'salida', 'baños', 'cancha', 'iglesia', 'farmacia', 'taller', 'ferreteria'];
/** What people go on calling a place, and the map does not write. */
const ALSO = { 'Estadio Nacional Soberanía': ['Estadio Dennis Martínez', 'Estadio Denis Martínez'], 'Universidad Nacional Casimiro Sotelo Montenegro': ['Universidad Centroamericana', 'UCA'] };
/** The accents, to compare without them. Matches the accent of "é"; rejects "e". Tester: https://regex101.com/?flavor=javascript&flags=gu&regex=%5Cp%7BM%7D */
const flat = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const places = (await answer('places')).elements.filter(({ tags }) => tags.name && !NOBODY.includes(tags.amenity) && tags.building !== 'house' && !COMMON.includes(flat(tags.name))).map(({ tags, lat, lon, center }) => {
  const names = [tags.name, tags.alt_name, tags.old_name, tags.loc_name, tags.short_name, ...(ALSO[tags.name] ?? [])].filter(Boolean).flatMap((name) => name.split(';')).map((name) => name.trim());
  return { names: [...new Set(names)].slice(0, 4), kind: KIND.find(([, is]) => is(tags))?.[0] ?? 'o', at: [lat ?? center.lat, lon ?? center.lon] };
});
/** Two that are called the same and are next to each other are one: a roundabout is drawn in several pieces. */
const unique = []; const byName = new Map();
for (const one of places) {
  const key = flat(one.names[0]); const twins = byName.get(key) ?? [];
  if (twins.some((other) => meters(other.at, one.at) < 350)) continue;
  twins.push(one); byName.set(key, twins); unique.push(one);
}
const barrios = unique.filter(({ kind }) => kind === 'b');
unique.sort((a, b) => a.names[0].localeCompare(b.names[0], 'es'));
const index = new Map(unique.map((one, i) => [one, i]));
const rows = unique.map((one) => {
  const near = one.kind === 'b' ? null : barrios.reduce((best, other) => (!best || meters(other.at, one.at) < meters(best.at, one.at) ? other : best), null);
  return [one.names.length > 1 ? one.names.join('|') : one.names[0], one.kind, Math.round(one.at[0] * 1e4), Math.round(one.at[1] * 1e4), near ? index.get(near) : -1];
});
/** What everybody names travels first; the shops only when the first list does not know the name. */
const write = (file, list) => writeFileSync(file, JSON.stringify({ licence: '© OpenStreetMap contributors, ODbL 1.0 (openstreetmap.org/copyright)', city: CITY.code, date, rows: list }));
const [main, rest] = [rows.filter(([, kind]) => kind !== 'o'), rows.filter(([, kind]) => kind === 'o')];
// The barrio of each one is told by its place in the first list.
const now = new Map(main.map((row, i) => [rows.indexOf(row), i]));
for (const row of rows) row[4] = row[4] < 0 ? -1 : now.get(row[4]) ?? -1;
write(CITY.places, main); write(CITY.shops, rest);
console.log(`${lines.length} lines, ${stops.length} stops (${stops.filter(([name]) => !name).length} without a name), the furthest from its street ${Math.round(worst)} m, ${holes} straight joins; ${main.length} places and ${rest.length} shops; ${date}`);
