"""From where the city is seen, where each place of Yavaya stands in it, and where that falls in the picture. Without Blender, for
city.py and for whoever only needs the numbers: `python view.py` says what goes into `platform/src/ui/ciudad/places.ts`.

Metres: x to the east, y to the north, z up, from 11.9299 N 85.9537 W (plan.py)."""
import math
from shapely.geometry import Polygon

# From over the north of the town, looking south: the cathedral and the park near, the market beyond them and the Mombacho at the end.
CAMERA = dict(cx=-150., cy=490., cz=190., tx=-28.54, ty=116.19, tz=115.73, lens=56.)
RATIO = 3840 / 2726
# Four of them stand where they stand in the real Granada (positions from OpenStreetMap): Mercadito at the municipal market, Santuario at
# the cathedral, Comunidad in the central park and Trabajo in the office building on the corner of the Plaza de la Independencia.
SITES = dict(mercadito=(-114.5, -338, 180, 2.8), work=(26.5, 105.5, -90, 1.2), services=(51, -185, 180, 1.5), community=(-34, 14, 200, 1.3), yavayago=(-96, -92, 180, 1.25), movilidad=(-57, -118, -90, 1.25), sanctuary=(56, -4, -90, 1.0),
             negocios=(-181, -118, 90, 1.2), aprender=(-184, 54, 90, 1.35), hogar=(-114, 50, 180, 1.4), salud=(-186, -246, 90, 1.5), animals=(140, -232, 180, 1.7), barrio=(122, -504, 180, 1.8), campo=(301, -656, 180, 2.1), diaspora=(352, -96, -100, 1.5))
# Where the beam of a place touches the ground when it is not in the middle of it: before the doors of the cathedral.
STANDS = dict(sanctuary=(6, -4))
SIZE = dict(movilidad=(15, 10), campo=(15, 11), hogar=(14, 10), barrio=(14, 11), negocios=(14, 10), mercadito=(15, 10), community=(0, 0), aprender=(14, 11), sanctuary=(18, 42), animals=(13, 11), salud=(13, 11), diaspora=(0, 0))
def foot(k):
    x, y, turn, size = SITES[k]; a, b = SIZE.get(k, (13, 10)); t = math.radians(turn); c, n = math.cos(t), math.sin(t); return Polygon([(x + (u * c - v * n) * size, y + (u * n + v * c) * size) for u, v in ((-a, -b), (a, -b), (a, b), (-a, b))]) if a else Polygon()

def see(x, y, z=0.0):
    """Where a point falls in the picture, as fractions of it from its upper left, and how far it is along the view."""
    at, to = [CAMERA[k] for k in ('cx', 'cy', 'cz')], [CAMERA[k] for k in ('tx', 'ty', 'tz')]; d = [b - a for a, b in zip(at, to)]; n = math.dist(at, to); f = [v / n for v in d]
    h = math.hypot(f[0], f[1]); r = (f[1] / h, -f[0] / h, 0.0); u = (r[1] * f[2], -r[0] * f[2], r[0] * f[1] - r[1] * f[0]); q = (x - at[0], y - at[1], z - at[2]); dot = lambda a, b: sum(i * j for i, j in zip(a, b)); k = 0.5 / math.tan(math.radians(CAMERA['lens'] / 2)); away = dot(q, f)
    return 0.5 + dot(q, r) / away * k, 0.5 - dot(q, u) / away * k * RATIO, away
def tall(k): return {'sanctuary': 62}.get(k, 16 * SITES[k][3])
def pool(k):
    """The box of its own pool of light: left, top, width and height."""
    x, y, _, size = SITES[k]; a, b = SIZE.get(k, (13, 10)); r = math.hypot(a or 9, b or 9) * size * 1.5; qs = [see(x + r * math.cos(t), y + r * math.sin(t), z) for t in [i * .3927 for i in range(16)] for z in (0, tall(k))]
    x0, x1, y0, y1 = max(0, min(q[0] for q in qs)), min(1, max(q[0] for q in qs)), max(0, min(q[1] for q in qs)), min(1, max(q[1] for q in qs)); return x0, y0, x1 - x0, y1 - y0

def flat():
    """How a row of the picture becomes a distance on flat ground, for the lake that moves: height / (row × slope − rise)."""
    d = [CAMERA[t] - CAMERA[c] for c, t in (('cx', 'tx'), ('cy', 'ty'), ('cz', 'tz'))]; n = math.hypot(*d); slope = math.hypot(d[0], d[1]) / n / (0.5 / math.tan(math.radians(CAMERA['lens'] / 2)) * RATIO); return CAMERA['cz'], slope, 0.5 * slope + d[2] / n

if __name__ == '__main__':
    at, to = [CAMERA[k] for k in ('cx', 'cy', 'cz')], [CAMERA[k] for k in ('tx', 'ty', 'tz')]; n = math.dist(at, to); f = [(b - a) / n for a, b in zip(at, to)]; h = math.hypot(f[0], f[1]); r = (f[1] / h, -f[0] / h, 0.0); u = (r[1] * f[2], -r[0] * f[2], r[0] * f[1] - r[1] * f[0]); five = lambda v: '[' + ', '.join(f'{q:.5f}'.rstrip('0').rstrip('.') for q in v) + ']'
    print('CAMERA = {{ height: {:.0f}, slope: {:.4f}, rise: {:.4f}'.format(*flat()) + f', at: {five(at)}, right: {five(r)}, up: {five(u)}, ahead: {five(f)}, zoom: {0.5 / math.tan(math.radians(CAMERA["lens"] / 2)):.5f} }}')
    for k in SITES:
        x, y = STANDS.get(k, SITES[k][:2]); u, v, far = see(x, y, 0.3)
        print(f"{k}: foot: [{u:.4f}, {v:.4f}], far: {far:.0f}, light: [{', '.join(f'{q:.4f}' for q in pool(k))}]")
