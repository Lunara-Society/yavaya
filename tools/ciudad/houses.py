"""The blocks: houses wall to wall along the street, each with its roof of tiles, its doors and its paint, and a patio inside."""
import math, random
from shapely.geometry import Polygon, Point, LineString
from kit import rgb

PAINT = ['#d9a441', '#c9853a', '#e0c48a', '#b9603f', '#d8cdb8', '#8fa9a2', '#c77f6a', '#e6d9bd', '#a9b58a', '#d6b25e', '#b88a5a', '#cfd3cc', '#9fb3c4', '#c56f4a']
def lerp(a, b, t): return tuple(x + (y - x) * t for x, y in zip(a, b))
def up(p, z): return (p[0], p[1], z)

def ring(P):
    """The corners of a block, always the same way round, with no corner that is nearly straight."""
    c = list(P.exterior.coords)[:-1]
    if not P.exterior.is_ccw: c = c[::-1]
    out = []
    for i, p in enumerate(c):
        a, b = c[i - 1], c[(i + 1) % len(c)]
        u = (p[0] - a[0], p[1] - a[1]); v = (b[0] - p[0], b[1] - p[1])
        if math.hypot(*u) < 0.8: continue
        t = abs(math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]))
        if t > 0.06: out.append(p)
    return out

def block(P, piles, rnd, near, depth=None, two=0.22, lit=0.55, paint=None, arcade=0.0, trees=None, lamps=None, flat=0.0):
    c = ring(P); n = len(c)
    if n < 3: return
    size = math.sqrt(P.area); depth = depth or min(13.0, max(6.0, size * 0.20))
    # Where two rows meet: the line that halves the corner.
    half = []
    for i, p in enumerate(c):
        a, b = c[i - 1], c[(i + 1) % n]
        u = ((p[0] - a[0]), (p[1] - a[1])); v = ((b[0] - p[0]), (b[1] - p[1]))
        lu, lv = math.hypot(*u) or 1, math.hypot(*v) or 1; u = (u[0] / lu, u[1] / lu); v = (v[0] / lv, v[1] / lv)
        nu, nv = (-u[1], u[0]), (-v[1], v[0]); bx, by = nu[0] + nv[0], nu[1] + nv[1]; l = math.hypot(bx, by) or 1
        k = 1 / max(0.45, (bx * nu[0] + by * nu[1]) / l); half.append((bx / l * k, by / l * k))
    for i in range(n):
        p, q = c[i], c[(i + 1) % n]; L = math.dist(p, q)
        if L < 3: continue
        t = ((q[0] - p[0]) / L, (q[1] - p[1]) / L); inn = (-t[1], t[0])
        cuts = [0.0]
        while cuts[-1] < L - 1: cuts.append(cuts[-1] + rnd.uniform(8.5, 17.0))
        cuts = [x * L / cuts[-1] for x in cuts]
        for j, (a, b) in enumerate(zip(cuts, cuts[1:])):
            F0 = (p[0] + t[0] * a, p[1] + t[1] * a); F1 = (p[0] + t[0] * b, p[1] + t[1] * b)
            B0 = (F0[0] + inn[0] * depth, F0[1] + inn[1] * depth) if j else (p[0] + half[i][0] * depth, p[1] + half[i][1] * depth)
            B1 = (F1[0] + inn[0] * depth, F1[1] + inn[1] * depth) if j < len(cuts) - 2 else (q[0] + half[(i + 1) % n][0] * depth, q[1] + half[(i + 1) % n][1] * depth)
            house(F0, F1, B1, B0, t, inn, depth, piles, rnd, near, first=not j, last=j == len(cuts) - 2, two=two, lit=lit, paint=paint, arcade=rnd.random() < arcade, lamps=lamps)
    # Inside: wings, walls and trees.
    Q = P.buffer(-depth, join_style=2)
    for g in getattr(Q, 'geoms', [Q]):
        if g.is_empty or g.area < 60: continue
        x0, y0, x1, y1 = g.bounds; many = int(g.area / 260) + 1
        for _ in range(many):
            x, y = rnd.uniform(x0, x1), rnd.uniform(y0, y1); ang = math.atan2(c[1][1] - c[0][1], c[1][0] - c[0][0]) + rnd.choice([0, math.pi / 2])
            w, d = rnd.uniform(4.5, 7), rnd.uniform(8, 17); tt = (math.cos(ang), math.sin(ang)); ii = (-tt[1], tt[0])
            R = Polygon([(x, y), (x + tt[0] * d, y + tt[1] * d), (x + tt[0] * d + ii[0] * w, y + tt[1] * d + ii[1] * w), (x + ii[0] * w, y + ii[1] * w)])
            if not g.buffer(1.0).contains(R): continue
            k = list(R.exterior.coords); house(k[0], k[1], k[2], k[3], tt, ii, w, piles, rnd, near, two=0.0, lit=lit * 0.6, paint=paint, wing=True)
        if trees is not None:
            for _ in range(int(g.area / 85) + 1):
                q = Point(rnd.uniform(x0, x1), rnd.uniform(y0, y1))
                if g.buffer(-2).contains(q): trees.append((q.x, q.y, rnd.uniform(0.55, 1.05), 'palm' if rnd.random() < 0.16 else 'leaf'))

TAKEN = None
def house(F0, F1, B1, B0, t, inn, depth, piles, rnd, near, first=False, last=False, two=0.2, lit=0.5, paint=None, arcade=False, wing=False, lamps=None):
    if TAKEN is not None and TAKEN.intersects(Polygon([F0, F1, B1, B0]).buffer(0.6)): return
    W = math.dist(F0, F1); tall = rnd.random() < two
    h = (rnd.uniform(6.8, 8.2) if tall else rnd.uniform(4.1, 5.3)) if not wing else rnd.uniform(3.2, 4.0)
    pitch = rnd.uniform(0.40, 0.52); rise = depth / 2 * pitch; over = 0.85 if not wing else 0.5; drop = over * pitch
    col = rgb(paint or rnd.choice(PAINT)); tone = rnd.uniform(0.72, 1.08); col = tuple(x * tone for x in col[:3]) + (1,)
    wall, roof, dark = piles['wall'], piles['tiles_near' if near else 'tiles'], piles['wood']
    def w4(a, b): wall.quad(up(a, 0), up(b, 0), up(b, h), up(a, h), col, [(0, 0), (math.dist(a, b), 0), (math.dist(a, b), h), (0, h)])
    w4(F0, F1); w4(F1, B1); w4(B1, B0); w4(B0, F0)
    # The roof: two slopes that meet over the middle, and a little of the house beside it under each end.
    M0, M1 = lerp(F0, B0, 0.5), lerp(F1, B1, 0.5); s = tuple(x * 0.12 for x in t); moss = rnd.uniform(0.55, 1.25); rc = (moss, rnd.random(), rnd.random(), 1)
    for a, b, ra, rb, way in ((F0, F1, M0, M1, -1), (B1, B0, M1, M0, 1)):
        ea, eb = (a[0] + inn[0] * over * way, a[1] + inn[1] * over * way), (b[0] + inn[0] * over * way, b[1] + inn[1] * over * way)
        k = -1 if way < 0 else 1
        ea = (ea[0] + s[0] * k, ea[1] + s[1] * k); eb = (eb[0] - s[0] * k, eb[1] - s[1] * k); r0 = (ra[0] + s[0] * k, ra[1] + s[1] * k); r1 = (rb[0] - s[0] * k, rb[1] - s[1] * k)
        L = math.dist(ea, eb); S = math.hypot(math.dist(ea, ra), rise + drop); z = h - drop
        roof.quad(up(ea, z), up(eb, z), up(r1, h + rise), up(r0, h + rise), rc, [(0, 0), (L, 0), (L - math.dist(eb, b) * 0, S), (0, S)])
        dark.quad(up(eb, z - 0.16), up(ea, z - 0.16), up(r0, h + rise - 0.18), up(r1, h + rise - 0.18), (0.5, 0.35, 0.24, 1))
        dark.quad(up(ea, z - 0.16), up(eb, z - 0.16), up(eb, z), up(ea, z), (0.55, 0.38, 0.26, 1))
    for a, b, m in ((F0, B0, M0), (B1, F1, M1)): wall.face((up(a, h), up(b, h), up(m, h + rise)), [(0, h), (depth, h), (depth / 2, h + rise)], col)
    piles['ridge'].quad(up((M0[0] - inn[0] * 0.16, M0[1] - inn[1] * 0.16), h + rise + 0.02), up((M1[0] - inn[0] * 0.16, M1[1] - inn[1] * 0.16), h + rise + 0.02), up((M1[0] + inn[0] * 0.16, M1[1] + inn[1] * 0.16), h + rise + 0.10), up((M0[0] + inn[0] * 0.16, M0[1] + inn[1] * 0.16), h + rise + 0.10), rc)
    # Doors and windows, with a band of another paint at the foot.
    if not wing:
        out = (-inn[0], -inn[1]); band = tuple(x * 0.45 for x in col[:3]) + (1,)
        def at(s_, o, z): return (F0[0] + t[0] * s_ + out[0] * o, F0[1] + t[1] * s_ + out[1] * o, z)
        wall.quad(at(0, 0.04, 0), at(W, 0.04, 0), at(W, 0.04, 0.9), at(0, 0.04, 0.9), band, [(0, 0), (W, 0), (W, 0.9), (0, 0.9)])
        step = rnd.uniform(2.7, 3.6); many = max(1, int((W - 1.0) / step)); gap = W / many; white = tuple(x * 0.9 for x in rgb('#efe6d2')[:3]) + (1,)
        for floor in range(2 if tall else 1):
            z0 = 0 if not floor else h * 0.52
            door = rnd.randrange(many) if not floor else -1
            for i in range(many):
                m = gap * (i + 0.5); wd = 1.25 if i == door else 1.05; lo = 0.05 if i == door else 0.75; hi = 2.75 if h > 4 else 2.4
                if floor: lo, hi = 0.25, 2.5
                on = rnd.random() < lit
                pile = piles['lit'] if on else piles['pane']; k = rnd.uniform(0.35, 1.0) if on else 1
                pile.quad(at(m - wd / 2, 0.05, z0 + lo), at(m + wd / 2, 0.05, z0 + lo), at(m + wd / 2, 0.05, z0 + hi), at(m - wd / 2, 0.05, z0 + hi), (k, k, k, 1), [(0, 0), (1, 0), (1, 1), (0, 1)])
                if near:
                    for a0, a1, b0, b1 in ((m - wd / 2 - 0.16, m - wd / 2, lo, hi + 0.16), (m + wd / 2, m + wd / 2 + 0.16, lo, hi + 0.16), (m - wd / 2 - 0.16, m + wd / 2 + 0.16, hi, hi + 0.2)):
                        wall.quad(at(a0, 0.12, z0 + b0), at(a1, 0.12, z0 + b0), at(a1, 0.12, z0 + b1), at(a0, 0.12, z0 + b1), white)
                    if i != door:
                        for g in range(4): x = m - wd / 2 + wd * (g + 0.5) / 4; dark.quad(at(x - 0.025, 0.14, z0 + lo), at(x + 0.025, 0.14, z0 + lo), at(x + 0.025, 0.14, z0 + hi), at(x - 0.025, 0.14, z0 + hi), (0.12, 0.08, 0.05, 1))
        if lamps is not None and rnd.random() < 0.35: lamps.append((at(W / 2, 0.45, min(h - 0.7, 3.3)), 'wall'))
