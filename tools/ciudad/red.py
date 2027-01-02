"""The real streets of the centre as the page goes along them: corners in metres (view.py), which corner is joined to which by a street
for cars, and where one only walks: La Calzada, the squares, and the paths of the park (city.py draws them the same).
`python red.py <platform/src/ui/ciudad/streets.ts>` writes that file. They come from OpenStreetMap (ODbL): the credit at the foot stays."""
import gzip, json, math, os, sys
import plan
from view import see
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union, linemerge
FAR = 1250                                                     # beyond it a car is less than one point of a telephone
P = plan.make(); corners = []
def net(kinds):
    """Cut at every crossing, and joined again where nothing crosses."""
    lines = [LineString([(round(x, 1), round(y, 1)) for x, y in g.coords]) for k, g in P['roads'] if (k == 'pedestrian') == kinds]
    m = linemerge(unary_union(lines)); return list(getattr(m, 'geoms', [m]))
def inside(x, y):
    u, v, far = see(x, y, .3); return -.04 < u < 1.04 and v < 1.03 and 300 < far < FAR
def corner(q):
    """Two corners within three metres are one."""
    for i, c in enumerate(corners):
        if math.dist(c, q) < 3.0: return i
    corners.append(q); return len(corners) - 1
def pieces(segs):
    ways = []
    for g in segs:
        run = []
        for q in g.simplify(1.2).coords:
            if inside(*q): run.append(q)
            else: ways += zip(run, run[1:]); run = []
        ways += zip(run, run[1:])
    return sorted({tuple(sorted((corner(a), corner(b)))) for a, b in ways if corner(a) != corner(b)})
def largest(ways):
    """Nobody drives on a street that leads nowhere."""
    near = {}
    for a, b in ways: near.setdefault(a, set()).add(b); near.setdefault(b, set()).add(a)
    seen, best = set(), set()
    for i in near:
        todo, group = [i], set()
        while todo:
            k = todo.pop()
            if k not in group and k not in seen: group.add(k); todo += near[k]
        seen |= group; best = max(best, group, key=len)
    return [w for w in ways if w[0] in best]
ways = largest(pieces(net(False))); walks = pieces(net(True))
# The park: a ring around its kiosk and a path to each side and corner; and the square before the doors of the cathedral.
PARK = Polygon([(-61, 82), (0, 78), (-2, -44), (-72, -54)]).buffer(-5); cx, cy = Polygon([(-61, 82), (0, 78), (-2, -44), (-72, -54)]).centroid.coords[0]; ring = [(cx + 15 * math.cos(i * math.pi / 4), cy + 15 * math.sin(i * math.pi / 4)) for i in range(8)]
ends = [PARK.exterior.intersection(LineString([(cx, cy), (cx + 200 * math.cos(i * math.pi / 4), cy + 200 * math.sin(i * math.pi / 4))])).coords[0] for i in range(8)]
walks += [(corner(a), corner(b)) for a, b in zip(ring, ring[1:] + ring[:1])] + [(corner(a), corner(b)) for a, b in zip(ring, ends)]
door = [(8, -38), (9, -18), (12, -4), (9, 9), (9, 18)]; walks += [(corner(a), corner(b)) for a, b in zip(door, door[1:])] + [(corner(ends[0]), corner(door[2])), (corner(ends[7]), corner(door[0]))]
# The name of each piece: of the street of the map that runs under it and the same way. `geo/nombres.json.gz` are the streets that have one.
SPELT = {'Avenida Miguel Cervantes Savedra': 'Avenida Miguel Cervantes'}
named = [(SPELT.get(s['n'], s['n']), LineString([plan.warp(q) for q in plan.dense(LineString(s['g']))])) for s in json.load(gzip.open(os.path.join(plan.HERE, 'geo', 'nombres.json.gz')))]
def name(a, b):
    (ax, ay), (bx, by) = corners[a], corners[b]; best = (10.0, None)
    for n, g in named:
        d = max(g.distance(Point(ax + (bx - ax) * k, ay + (by - ay) * k)) for k in (.3, .5, .7))
        if d < best[0]: best = (d, n)
    return best[1]
told = [name(a, b) for a, b in ways + walks]; NAMES = sorted({n for n in told if n}); print(sum(n is not None for n in told), 'of', len(told), 'pieces have a name:', ', '.join(NAMES))
used = sorted({k for w in ways + walks for k in w}); new = {k: i for i, k in enumerate(used)}; C = [corners[k] for k in used]; flat = lambda w: [new[k] for pair in w for k in pair]
length = lambda w: round(sum(math.dist(corners[a], corners[b]) for a, b in w)); print(len(C), 'corners;', len(ways), 'streets,', length(ways), 'm;', len(walks), 'walks,', length(walks), 'm')
def wrap(v, n=168):
    out, line = [], ''
    for q in v:
        if len(line) + len(str(q)) + 1 > n: out.append(line); line = ''
        line += f'{q},'
    return '\n'.join('  ' + o for o in out + [line])
open(sys.argv[1], 'w').write(f"""/**
 * The real streets of the centre of Granada, as the city's cars, carriages and people go along them (traffic.ts): each corner in
 * metres from the corner of the park (x to the east, then y to the north), and which two corners each piece of street joins. On
 * `WALKS` there are no cars: La Calzada, the square of the cathedral and the paths of the park. `NAMED` says which of the `NAMES`
 * each piece has, first those of `WAYS` and then those of `WALKS`; -1 is none that the map knows.
 * From OpenStreetMap by tools/ciudad/red.py, under the ODbL: the credit at the foot of the site says it, and stays.
 */
export const CORNERS: readonly number[] = [
{wrap([round(v) for c in C for v in c])}
];
export const WAYS: readonly number[] = [
{wrap(flat(ways))}
];
export const WALKS: readonly number[] = [
{wrap(flat(walks))}
];
export const NAMES: readonly string[] = [{', '.join(repr(n) for n in NAMES)}];
export const NAMED: readonly number[] = [
{wrap([NAMES.index(n) if n else -1 for n in told])}
];
""")
