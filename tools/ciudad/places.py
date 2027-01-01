"""The fifteen places of Yavaya, each with a building of its own. They stand in the city, and each can be lifted out of it as a
small model in three pieces: what it stands on (`base`), the house (`body`) and its roof (`roof`).

Local metres: the front looks at -y, x goes to the right of whoever arrives, and z is up."""
import math, random
import church
from kit import rgb, Pile

WHITE, CREAM, STONE, DARK = '#f1e9d8', '#e3d2ac', '#9a8d78', '#2a211a'
class Kit:
    def __init__(self, piles, at=(0, 0), turn=0.0, size=1.0, z=0.18, lights=None, trees=None, rnd=None):
        self.all = piles; self.part = 'body'; self.at, self.c, self.s, self.k, self.z = at, math.cos(turn), math.sin(turn), size, z; self.turn = turn; self.lights = lights if lights is not None else []; self.trees = trees if trees is not None else []; self.rnd = rnd or random.Random(5)
    def p(self, mat): return (self.all[self.part] if 'body' in self.all else self.all)[mat]
    def w(self, q): x, y, z = q[0] * self.k, q[1] * self.k, q[2] * self.k; return (self.at[0] + x * self.c - y * self.s, self.at[1] + x * self.s + y * self.c, self.z + z)
    def col(self, c, t=1.0): c = rgb(c) if isinstance(c, str) else c; return tuple(v * t for v in c[:3]) + (1,)
    def face(self, mat, pts, c=WHITE, uv=None): self.p(mat).face([self.w(q) for q in pts], uv, self.col(c))
    def box(self, x0, y0, z0, x1, y1, z1, c=WHITE, mat='wall', skip=''): self.p(mat).box(x0, y0, z0, x1, y1, z1, self.col(c), self.w, skip)
    def light(self, x, y, z, power=120, c='#ffc988', r=0.15, ball=0.13): self.lights.append((self.w((x, y, z)), power * self.k ** 2, c, r)); self.ball(x, y, z, ball, 'lamp') if ball else None
    def ball(self, x, y, z, r, mat='plain', c=WHITE, n=8, m=5, flat=1.0):
        for j in range(m):
            for i in range(n):
                q = [(x + r * math.cos(b) * math.cos(a), y + r * math.cos(b) * math.sin(a), z + flat * r * math.sin(b)) for a, b in ((6.2832 * i / n, -1.5708 + 3.1416 * j / m), (6.2832 * (i + 1) / n, -1.5708 + 3.1416 * j / m), (6.2832 * (i + 1) / n, -1.5708 + 3.1416 * (j + 1) / m), (6.2832 * i / n, -1.5708 + 3.1416 * (j + 1) / m))]; self.face(mat, q, c)
    def tube(self, x, y, z0, z1, r, c=WHITE, mat='wall', n=12, top=None, axis='z', cap=True):
        r1 = r if top is None else top
        def q(a, h, rr): u, v = rr * math.cos(a), rr * math.sin(a); return (x + u, y + v, h) if axis == 'z' else (h, x + u, y + v) if axis == 'x' else (x + u, h, y + v)
        for i in range(n): a, b = 6.2832 * i / n, 6.2832 * (i + 1) / n; self.face(mat, [q(a, z0, r), q(b, z0, r), q(b, z1, r1), q(a, z1, r1)], c)
        if cap: self.face(mat, [q(6.2832 * i / n, z1, r1) for i in range(n)], c); self.face(mat, [q(-6.2832 * i / n, z0, r) for i in range(n)], c)
    def side(self, which, x0, y0, x1, y1):
        """One wall of a rectangle, as a line to draw on: its start, its way, and outwards."""
        return {'s': ((x0, y0), (1, 0), (0, -1), x1 - x0), 'n': ((x1, y1), (-1, 0), (0, 1), x1 - x0), 'e': ((x1, y0), (0, 1), (1, 0), y1 - y0), 'w': ((x0, y1), (0, -1), (-1, 0), y1 - y0)}[which]
    def opening(self, S, a, z, w, h, mat='lit', arch=False, c=WHITE, out=0.05, k=0.9, edge=0.14, bars=False):
        (ox, oy), (tx, ty), (nx, ny), L = S; r = w / 2
        def put(u, v, d): return (ox + tx * (a + u) + nx * d, oy + ty * (a + u) + ny * d, z + v)
        pts = [(-r, 0), (r, 0)] + ([(r * math.cos(t), h - r + r * math.sin(t)) for t in [math.pi * i / 8 for i in range(9)]] if arch else [(r, h), (-r, h)])
        self.p(mat).face([self.w(put(u, v, out)) for u, v in pts], [(u / w + .5, v / h) for u, v in pts], (k, k, k, 1)); m = len(pts)
        for i in range(1, m):
            (u0, v0), (u1, v1) = pts[i], pts[(i + 1) % m]
            def g(u, v): dx, dy = u, v - h * .5; l = math.hypot(dx, dy) or 1; return (u + dx / l * edge * 1.3, max(0, v + dy / l * edge * 1.3) if v > 0 else v)
            a0, a1 = g(u0, v0), g(u1, v1); self.face('trim', [put(u0, v0, out + .06), put(u1, v1, out + .06), put(a1[0], a1[1], out + .06), put(a0[0], a0[1], out + .06)], c)
        if bars:
            for i in range(1, 4): u = -r + w * i / 4; self.face('wood', [put(u - .03, 0, out + .05), put(u + .03, 0, out + .05), put(u + .03, h * .96, out + .05), put(u - .03, h * .96, out + .05)], DARK)
    def arcade(self, S, n, h, pier=0.55, thick=0.5, c=CREAM, spring=0.62, a0=0.0, a1=None, trim=WHITE):
        """A row of arches on pillars, with its thickness."""
        (ox, oy), (tx, ty), (nx, ny), L = S; L1 = a1 if a1 is not None else L; bay = (L1 - a0) / n; r = (bay - pier) / 2; sp = h * spring
        def put(u, v, d): return (ox + tx * u - nx * d, oy + ty * u - ny * d, v)
        if sp + r > h - 0.25: sp = h - 0.25 - r
        for i in range(n + 1):
            u = a0 + i * bay; u0, u1 = max(a0, u - pier / 2), min(L1, u + pier / 2); q = [put(u0, 0, 0), put(u1, 0, 0), put(u1, 0, thick), put(u0, 0, thick)]; t = [(x, y, sp) for x, y, _ in q]
            for j in range(4): self.face('wall', [q[j], q[(j + 1) % 4], t[(j + 1) % 4], t[j]], c)
            e = 0.09; q = [put(u0 - e, sp - .28, -e), put(u1 + e, sp - .28, -e), put(u1 + e, sp - .28, thick + e), put(u0 - e, sp - .28, thick + e)]; t = [(x, y, sp) for x, y, _ in q]
            for j in range(4): self.face('trim', [q[j], q[(j + 1) % 4], t[(j + 1) % 4], t[j]], trim)
        for i in range(n):
            m = a0 + (i + .5) * bay; pts = [(m + r * math.cos(t), sp + r * math.sin(t)) for t in [math.pi * k / 10 for k in range(11)]]
            for d, way in ((0, 1), (thick, -1)):
                for (u0, v0), (u1, v1) in zip(pts, pts[1:]): q = [put(u0, v0, d), put(u0, h, d), put(u1, h, d), put(u1, v1, d)]; self.face('wall', q if way > 0 else q[::-1], c)
                for s in (-1, 1): u = m + s * r; e = m + s * bay / 2; q = [put(u, sp, d), put(e, sp, d), put(e, h, d), put(u, h, d)]; self.face('wall', q if s * way > 0 else q[::-1], c)
            for (u0, v0), (u1, v1) in zip(pts, pts[1:]): self.face('wall', [put(u0, v0, 0), put(u1, v1, 0), put(u1, v1, thick), put(u0, v0, thick)], c); self.face('trim', [put(u0, v0, -.05), put(u1, v1, -.05), put(m + (u1 - m) * 1.1, sp + (v1 - sp) * 1.1, -.05), put(m + (u0 - m) * 1.1, sp + (v0 - sp) * 1.1, -.05)], trim)
        self.face('wall', [put(a0, h, 0), put(L1, h, 0), put(L1, h, thick), put(a0, h, thick)], c)
    def band(self, x0, y0, x1, y1, z, h=0.35, out=0.3, c=WHITE): self.box(x0 - out, y0 - out, z - h, x1 + out, y1 + out, z, c, 'trim')
    def hip(self, x0, y0, x1, y1, z, rise=None, over=1.0, tone=1.0, mat='tiles_near', gable=False):
        x0, y0, x1, y1 = x0 - over, y0 - over, x1 + over, y1 + over; w, d = x1 - x0, y1 - y0; rise = rise or min(w, d) / 2 * 0.5; k = min(w, d) / 2 * (0.02 if gable else 1.0); c = (tone, .5, .5, 1)
        if w >= d: A, B = (x0 + k, (y0 + y1) / 2, z + rise), (x1 - k, (y0 + y1) / 2, z + rise); fs = [((x0, y0, z), (x1, y0, z), B, A), ((x1, y1, z), (x0, y1, z), A, B), ((x1, y0, z), (x1, y1, z), B), ((x0, y1, z), (x0, y0, z), A)]
        else: A, B = ((x0 + x1) / 2, y0 + k, z + rise), ((x0 + x1) / 2, y1 - k, z + rise); fs = [((x1, y0, z), (x1, y1, z), B, A), ((x0, y1, z), (x0, y0, z), A, B), ((x0, y0, z), (x1, y0, z), A), ((x1, y1, z), (x0, y1, z), B)]
        for f in fs:
            o, e = f[0], f[1]; L = math.dist(o, e); t = tuple((b - a) / L for a, b in zip(o, e)); uv = []
            for q in f: dlt = tuple(b - a for a, b in zip(o, q)); u = sum(a * b for a, b in zip(dlt, t)); v = math.sqrt(max(0, sum(a * a for a in dlt) - u * u)); uv.append((u, v))
            self.p(mat).face([self.w(q) for q in f], uv, c)
        self.face('wood', [(x0, y1, z - .02), (x1, y1, z - .02), (x1, y0, z - .02), (x0, y0, z - .02)], '#6b4a31'); self.box(x0, y0, z - .22, x1, y1, z - .03, '#5a3c28', 'wood', '+z')
        r = .16; self.p('ridge').box(min(A[0], B[0]) - .1, min(A[1], B[1]) - r, z + rise - .04, max(A[0], B[0]) + .1, max(A[1], B[1]) + r, z + rise + .14, (.7, .7, .7, 1), self.w)
    def awning(self, S, a0, a1, z, deep=2.0, fall=0.8, one='#c8452f', two=WHITE, n=None, pole=True):
        (ox, oy), (tx, ty), (nx, ny), L = S; n = n or max(3, int((a1 - a0) / .55)); st = (a1 - a0) / n
        def put(u, d, v): return (ox + tx * u + nx * d, oy + ty * u + ny * d, v)
        for i in range(n):
            u0, u1 = a0 + i * st, a0 + (i + 1) * st; c = one if i % 2 else two; self.face('cloth', [put(u0, .05, z), put(u1, .05, z), put(u1, deep, z - fall), put(u0, deep, z - fall)][::-1], c)
            self.face('cloth', [put(u0, deep, z - fall), put(u1, deep, z - fall), put(u1, deep + .02, z - fall - .28), put((u0 + u1) / 2, deep + .02, z - fall - .42), put(u0, deep + .02, z - fall - .28)][::-1], c)
        if pole:
            for u in (a0 + .05, a1 - .05): q = put(u, deep - .05, 0); self.tube(q[0], q[1], 0, z - fall, .045, DARK, 'wood', 6)
    def crate(self, x, y, z, w=.9, d=.6, h=.35, fruit=('#d8641c', '#c93a22', '#e6b02e', '#6c8f2f'), r=.11):
        self.box(x - w / 2, y - d / 2, z, x + w / 2, y + d / 2, z + h, '#8a6238', 'wood'); c = self.rnd.choice(fruit); nx, ny = int(w / (r * 2)), int(d / (r * 2))
        for i in range(nx):
            for j in range(ny): self.ball(x - w / 2 + r + i * (w - 2 * r) / max(1, nx - 1), y - d / 2 + r + j * (d - 2 * r) / max(1, ny - 1), z + h + r * .5 + self.rnd.uniform(0, .05), r, 'plain', self.col(c, self.rnd.uniform(.75, 1.15)), 6, 4)
    def lot(self, x0, y0, x1, y1, c='#8d8068', edge='#b9ab90', mat='plaza'):
        keep = self.part; self.part = 'base'; self.box(x0, y0, -.2, x1, y1, .12, edge, 'stone'); self.box(x0 + .5, y0 + .5, .1, x1 - .5, y1 - .5, .16, c, mat); self.part = keep
    def room(self, x0, y0, x1, y1, h, c, band='#6b4a2c'): self.box(x0, y0, 0, x1, y1, h, c, skip='-z'); self.box(x0 - .04, y0 - .04, 0, x1 + .04, y1 + .04, .85, band, skip='-z +z')
    def wheels(self, x0, x1, y0, y1, r=.42):
        for x in (x0, x1):
            for y in (y0, y1): self.tube(x, r, y - .14, y + .14, r, '#101010', 'wood', 12, axis='y')
    def bench(self, x, y, l=1.8, along=True):
        a, b = (l / 2, .22) if along else (.22, l / 2); self.box(x - a, y - b, .42, x + a, y + b, .5, '#7a5230', 'wood')
        for s in (-1, 1): (self.box(x + s * (a - .15) - .05, y - b, 0, x + s * (a - .15) + .05, y + b, .42, DARK, 'iron') if along else self.box(x - a, y + s * (b - .15) - .05, 0, x + a, y + s * (b - .15) + .05, .42, DARK, 'iron'))
    def pole(self, x, y, h=3.6, power=200):
        self.tube(x, y, 0, h, .05, DARK, 'iron', 6); self.light(x, y, h + .15, power, ball=.16)
    def tree(self, x, y, s=.6, kind='leaf'): q = self.w((x, y, 0)); self.trees.append((q[0], q[1], s * self.k, kind, q[2], self.part))

# ── The fifteen ────────────────────────────────────────────────────────
def mercadito(K):
    """The municipal market of Granada, after the real one and without copying a picture of it: pale green walls and round arches, the
    square tower at its corner with a half-moon window on every side and a parapet on top, a small turret at each far corner, and around
    it what is always around it: awnings, crates and lamps."""
    K.lot(-15, -10, 15, 10); X0, Y0, X1, Y1, H = -12.5, -7.5, 12.5, 7.5, 5.0; GRN, CRM = '#9fc39f', '#f0e6cc'; TX, TY = X0 + 25 / 7, Y0 + 15 / 4
    S, N_, W, E = (K.side(k, X0, Y0, X1, Y1) for k in 'snwe')
    for sd, n in ((S, 7), (N_, 7), (E, 4), (W, 4)): K.arcade(sd, n, H, .6, .6, GRN, trim=CRM)
    K.band(X0, Y0, X1, Y1, H + .12, .22, .16, CRM); K.band(X0, Y0, X1, Y1, H + .55, .4, .42, CRM)
    red, grn, org, blu = '#c8402c', '#2f7d5b', '#d98a26', '#2d6f9c'
    for i, c in enumerate((None, red, org, grn, red, blu, org)): b = 25 / 7; K.awning(S, i * b + .3, (i + 1) * b - .3, 3.15, 1.9, .75, c) if c else None
    for i, c in enumerate((org, grn, red)): b = 15 / 4; K.awning(W, i * b + .3, (i + 1) * b - .3, 3.15, 1.7, .7, c)
    for i, c in enumerate((grn, org, red, grn)): b = 15 / 4; K.awning(E, i * b + .3, (i + 1) * b - .3, 3.15, 1.7, .7, c)
    for i in range(1, 7):
        x = X0 + 25 / 7 * (i + .5)
        for j in range(3): K.crate(x - 1.0 + j, Y0 - .55, .5 - .1 * (j % 2)); K.crate(x - 1.0 + j, Y0 - 1.15, .18)
        K.box(x - 1.3, Y0 - .9, .1, x + 1.3, Y0 - .2, .5, '#6f4a2a', 'wood'); K.light(x, Y0 - .9, 2.35, 55, '#ffcf8f', .1, .11)
    for i in range(3): y = Y1 - 15 / 4 * (i + .5); K.light(X0 - .9, y, 2.35, 45, '#ffcf8f', .1, .11); K.crate(X0 - .8, y - .5, .18); K.crate(X0 - .8, y + .5, .18)
    for y in (-3.0, .8, 4.6):
        for i in range(5): x = -9.5 + i * 4.75; K.box(x - 1.6, y - .55, 0, x + 1.6, y + .55, .8, '#7a5230', 'wood'); [K.crate(x - 1.1 + j * 1.1, y, .8) for j in range(3)]; K.light(x, y, 3.5, 160, '#ffca86', .15, .14)
    K.box(X0 + .8, Y0 + .8, 0, X1 - .8, Y1 - .8, .1, '#a5977d', 'plaza')
    # The tower at the corner: it stands a little out of the walls, and every storey has its cornice
    def walls(x0, y0, x1, y1): return [K.side(k, x0, y0, x1, y1) for k in 'snwe']
    a, b, c, d = X0 - .28, Y0 - .28, TX + .1, TY + .1; w, dp = c - a, d - b
    K.box(a, b, 0, c, d, 5.5, GRN); K.box(a - .1, b - .1, 0, c + .1, d + .1, .7, '#7f9c80', skip='-z')
    for sd in walls(a, b, c, d)[::2]: K.opening(sd, sd[3] / 2, .1, 1.7, 3.3, 'lit', True, CRM, k=1.0, edge=.22)
    for x in (a, c - .5):
        for y in (b, d - .5): K.box(x - .06, y - .06, 0, x + .56, y + .56, 5.3, CRM, 'trim')
    K.band(a, b, c, d, 5.75, .4, .34, CRM); K.box(a + .12, b + .12, 5.7, c - .12, d - .12, 8.3, GRN)
    for x in (a + .12, c - .62):
        for y in (b + .12, d - .62): K.box(x - .05, y - .05, 5.75, x + .55, y + .55, 8.2, CRM, 'trim')
    for sd in walls(a + .12, b + .12, c - .12, d - .12): K.opening(sd, sd[3] / 2, 6.25, 1.15, 1.5, 'lit', False, CRM, k=.55, edge=.16)
    K.part = 'roof'; K.band(a + .12, b + .12, c - .12, d - .12, 8.72, .5, .5, CRM); K.box(a + .3, b + .3, 8.7, c - .3, d - .3, 11.2, GRN)
    for sd in walls(a + .3, b + .3, c - .3, d - .3):
        (ox, oy), (tx, ty), (nx, ny), L = sd; r, m = 1.22, L / 2; q = lambda u, v, o: (ox + tx * (m + u) + nx * o, oy + ty * (m + u) + ny * o, 9.1 + v); ring = [(math.cos(math.pi * i / 14), math.sin(math.pi * i / 14)) for i in range(15)]
        K.face('lit', [q(r * u, r * v, .05) for u, v in ring], (1, 1, 1, 1), [(.5 + u / 2, v * .8) for u, v in ring])
        for (u0, v0), (u1, v1) in zip(ring, ring[1:]): K.face('trim', [q(r * u0, r * v0, .12), q(r * u1, r * v1, .12), q((r + .3) * u1, (r + .3) * v1, .12), q((r + .3) * u0, (r + .3) * v0, .12)], CRM)
        for i in range(1, 6): t = math.pi * i / 6; u, v = r * math.cos(t), r * math.sin(t); e = .045; K.face('wood', [q(-e, 0, .1), q(e, 0, .1), q(u + e, v, .1), q(u - e, v, .1)], '#3c4a3a')
        K.face('trim', [q(-r - .3, -.2, .12), q(r + .3, -.2, .12), q(r + .3, 0, .12), q(-r - .3, 0, .12)], CRM)
    K.band(a + .3, b + .3, c - .3, d - .3, 11.6, .5, .5, CRM); x0, y0, x1, y1 = a + .2, b + .2, c - .2, d - .2
    for sd in walls(x0, y0, x1, y1):
        (ox, oy), (tx, ty), _, L = sd
        for i in range(int(L / .36)): u = .2 + i * .36; x, y = ox + tx * u, oy + ty * u; K.box(x - .07, y - .07, 11.6, x + .07, y + .07, 12.15, CRM, 'trim')
    for bx in ((x0 - .1, y0 - .1, x1 + .1, y0 + .1), (x0 - .1, y1 - .1, x1 + .1, y1 + .1), (x0 - .1, y0, x0 + .1, y1), (x1 - .1, y0, x1 + .1, y1)): K.box(bx[0], bx[1], 12.15, bx[2], bx[3], 12.32, CRM, 'trim')
    for x in (x0, x1):
        for y in (y0, y1): K.box(x - .24, y - .24, 11.6, x + .24, y + .24, 12.5, CRM, 'trim'); K.ball(x, y, 12.75, .25, 'trim', CRM, 8, 5)
    K.light((a + c) / 2, (b + d) / 2, 12.0, 60, '#ffd9a0', .3, 0)
    # The turrets at the far corners
    for tx_, ty_, top in ((X1 - 1.05, Y0 + 1.05, 8.3), (X0 + 1.05, Y1 - 1.05, 7.6), (X1 - 1.05, Y1 - 1.05, 7.6)):
        h = .95; K.box(tx_ - h, ty_ - h, 5.5, tx_ + h, ty_ + h, top, GRN); [K.opening(sd, h, 5.95, .8, top - 6.5, 'bell', True, CRM, k=1.0, edge=.13) for sd in walls(tx_ - h, ty_ - h, tx_ + h, ty_ + h)]; K.band(tx_ - h, ty_ - h, tx_ + h, ty_ + h, top + .2, .26, .22, CRM)
        p = (tx_, ty_, top + 1.35); g = h + .22; ring = [(tx_ - g, ty_ - g), (tx_ + g, ty_ - g), (tx_ + g, ty_ + g), (tx_ - g, ty_ + g)]; [K.face('tiles_near', [(*ring[i], top + .2), (*ring[(i + 1) % 4], top + .2), p], (1, .5, .5, 1), [(0, 0), (2.3, 0), (1.15, 1.6)]) for i in range(4)]; K.ball(tx_, ty_, top + 1.5, .17, 'trim', CRM, 6, 4)
    # Tiles over the halls, and the lit lantern along the middle
    K.hip(TX + .35, Y0, X1, Y1, H + .58, 3.0, .75, 1.1); K.hip(X0, TY + .4, TX + 3.2, Y1, H + .58, 2.2, .75, 1.05)
    x0, x1 = -4.2, 7.2; K.box(x0, -1.25, 7.5, x1, 1.25, 9.0, WHITE, 'lit'); K.box(x0 - .1, -1.35, 7.3, x1 + .1, 1.35, 7.75, CRM, 'trim'); K.hip(x0, -1.25, x1, 1.25, 9.05, .95, .45, 1.1); n = 13
    for i in range(n + 1): x = x0 + (x1 - x0) * i / n; K.box(x - .07, -1.31, 7.6, x + .07, 1.31, 9.0, '#5a3c28', 'wood')
def services(K):
    K.lot(-12, -9, 12, 9, '#6f675c'); K.room(-10, -2, 10, 7.5, 5.4, '#3f8f95', '#27565b'); S = K.side('s', -10, -2, 10, 7.5)
    for a in (3.6, 9.0): K.opening(S, a, .05, 4.2, 3.9, 'lit', c='#e9dfca', k=1.0)
    K.opening(S, 14.8, .05, 1.5, 2.7, 'lit', k=.7); K.opening(S, 17.8, 1.1, 1.8, 1.6, 'lit', k=.8, bars=True)
    for s in ('e', 'w'): [K.opening(K.side(s, -10, -2, 10, 7.5), a, 1.3, 1.5, 1.7, 'lit', k=.7, bars=True) for a in (2.3, 6.8)]
    K.awning(S, 1.2, 11.4, 4.75, 1.9, .5, '#1f6f78', '#e9dfca')
    for x in (-8.3, -5.0, -1.0): K.box(x - 1.2, -3.4, .1, x + 1.2, -2.5, .95, '#8a6238', 'wood'); [K.box(x - .9 + i * .5, -3.1, .95, x - .75 + i * .5, -2.8, 1.25 + .2 * (i % 2), ('#c8402c', '#d9a441', '#3b6ea5', '#8d8d8d')[i], 'plain') for i in range(4)]
    K.light(-6.4, -3.0, 3.6, 180); K.light(-1.0, -3.0, 3.6, 180); K.light(4.8, -2.7, 3.2, 90)
    # A truck with its ladder, and planks against the wall
    K.box(3.0, -7.0, .55, 7.6, -5.0, 1.15, '#b5492f', 'car'); K.box(6.0, -6.95, 1.15, 7.5, -5.05, 2.05, '#b5492f', 'car'); K.box(6.05, -7.0, 1.3, 7.45, -5.0, 1.9, '#9fc4cc', 'pane'); K.box(7.6, -6.9, .6, 8.7, -5.1, 1.2, '#b5492f', 'car'); K.wheels(4.0, 7.9, -6.9, -5.1); K.light(8.75, -6.6, .95, 12, '#fff0cf', .05, .1); K.light(8.75, -5.4, .95, 12, '#fff0cf', .05, .1)
    for y in (-6.6, -5.9): K.box(2.2, y - .05, 2.2, 7.6, y + .05, 2.3, '#d9c08a', 'wood')
    for i in range(9): x = 2.5 + i * .6; K.box(x - .04, -6.6, 2.2, x + .04, -5.9, 2.28, '#d9c08a', 'wood')
    for i in range(6): K.box(9.0 + i * .28, -2.35 - i * .03, .1, 9.2 + i * .28, -2.15, 3.2 + .25 * (i % 3), '#a87a45', 'wood')
    K.part = 'roof'
    for i in range(4): x = -10.4 + i * 5.2; K.face('tiles_near', [(x, -2.9, 5.4), (x + 5.2, -2.9, 7.3), (x + 5.2, 8.2, 7.3), (x, 8.2, 5.4)][::1], (1, .5, .5, 1), [(0, 0), (0, 5.5), (11, 5.5), (11, 0)]); K.face('lit', [(x + 5.2, -2.9, 5.4), (x + 5.2, 8.2, 5.4), (x + 5.2, 8.2, 7.3), (x + 5.2, -2.9, 7.3)], (.5, .5, .5, 1), [(0, 0), (1, 0), (1, 1), (0, 1)]); [K.face('wall', [(x, y, 5.4), (x + 5.2, y, 5.4), (x + 5.2, y, 7.3)], '#3f8f95') for y in (-2.05, 7.5)]
def work(K):
    K.lot(-12, -9, 12, 9); K.room(-10.5, -4.5, 10.5, 7, 11.6, '#d9a04a', '#7a4a22'); S = K.side('s', -10.5, -4.5, 10.5, 7)
    for z in (4.2, 7.9): K.band(-10.5, -4.5, 10.5, 7, z, .3, .22)
    K.band(-10.5, -4.5, 10.5, 7, 11.9, .6, .5); P = K.side('s', -10.5, -7.0, 10.5, -4.5); K.arcade(P, 7, 4.1, .55, .5, '#e9d9b2'); K.box(-10.5, -7, 4.1, 10.5, -4.4, 4.4, WHITE, 'trim')
    for i in range(7): x = 1.5 + i * 3.0; K.opening(S, x, .1, 1.6, 3.0, 'lit', k=1.0 if i % 2 else .7); K.light(-10.5 + x, -5.7, 3.3, 75); [K.opening(S, x, z, 1.35, 2.6, 'lit', True, k=K.rnd.choice((.45, .8, 1.0))) for z in (4.7, 8.4)]
    for s in ('e', 'w'): [[K.opening(K.side(s, -10.5, -4.5, 10.5, 7), a, z, 1.3, 2.4, 'lit', True, k=K.rnd.choice((.3, .7, 1))) for z in (.9, 4.7, 8.4)] for a in (2, 5.7, 9.5)]
    for i in range(43): x = -10.4 + i * .495; K.box(x - .05, -6.95, 4.4, x + .05, -6.85, 5.3, WHITE, 'trim')
    K.box(-10.5, -7.0, 5.3, 10.5, -6.8, 5.42, WHITE, 'trim'); K.pole(-11.3, -8.2); K.pole(11.3, -8.2)
    K.part = 'roof'; K.hip(-10.5, -4.5, 10.5, 7, 11.95, 3.0, 1.0); K.box(-2.2, -3.6, 12.0, 2.2, -.6, 14.3, '#e3b25e'); K.opening(K.side('s', -2.2, -3.6, 2.2, -.6), 2.2, 12.5, 1.5, 1.5, 'lit', True); K.hip(-2.2, -3.6, 2.2, -.6, 14.35, 1.0, .4)
def yavayago(K):
    K.lot(-12, -9, 12, 9, '#6f675c'); K.room(-10, 0, 10, 7.5, 5.0, '#d8743a', '#7c3a18'); S = K.side('s', -10, 0, 10, 7.5); K.opening(S, 6.2, 1.1, 9.5, 2.3, 'lit', k=1.0); K.box(-9, -.7, .1, 1.2, .0, 1.1, '#8a4b25', 'wood'); K.opening(S, 15.5, .05, 2.2, 3.0, 'lit', k=.9)
    for i in range(5): K.tube(-8.2 + i * 1.9, -.35, 1.1, 1.5, .28, ('#c7c9c9', '#9c6b3a')[i % 2], 'plain', 10); K.light(-8.2 + i * 1.9, -.9, 2.9, 60)
    K.awning(S, .6, 11.8, 3.95, 2.1, .7, '#e07b2c', '#f4ead2')
    # Motorcycles with their box, and two mototaxis
    for i, c in enumerate(('#c8402c', '#2d6f9c', '#d9a441', '#2f7d5b')):
        x = -8.5 + i * 2.1; y = -5.2; [K.tube(yy, .33, x - .07, x + .07, .33, '#111111', 'wood', 12, axis='x') for yy in (y - .7, y + .7)]; K.box(x - .12, y - .45, .5, x + .12, y + .35, .82, c, 'car'); K.box(x - .14, y - .1, .8, x + .14, y + .75, .95, '#151515', 'plain'); K.box(x - .3, y + .45, .95, x + .3, y + 1.05, 1.5, '#e9743a', 'plain'); K.box(x - .35, y - .68, .98, x + .35, y - .62, 1.04, '#222222', 'iron'); K.light(x, y - .95, .85, 8, '#fff0cf', .05, .08)
    for x, c in ((3.0, '#c8402c'), (6.8, '#2f7d5b')):
        K.box(x - .75, -6.3, .45, x + .75, -3.9, 1.0, c, 'car'); [K.tube(x + a, b, 1.0, 1.95, .035, DARK, 'iron', 6) for a in (-.7, .7) for b in (-6.0, -4.0)]; K.box(x - .85, -6.3, 1.95, x + .85, -3.8, 2.08, c, 'car'); K.wheels(x - .6, x + .6, -4.2, -4.2, .28); K.tube(-6.6, .28, x - .06, x + .06, .28, '#111111', 'wood', 12, axis='x'); K.light(x, -6.75, .8, 10, '#fff0cf', .05, .1)
    K.pole(10.8, -7.8); K.pole(-10.9, -7.8); K.part = 'roof'; K.hip(-10, 0, 10, 7.5, 5.05, 2.6, 1.0)
def community(K):
    K.lot(-12, -12, 12, 12); n = 8; R = 4.6; K.part = 'base'; K.tube(0, 0, .1, 1.0, R + .7, STONE, 'stone', 8); K.part = 'body'
    for i in range(n): a = math.pi / 8 + i * math.pi / 4; K.tube(R * math.cos(a), R * math.sin(a), 1.0, 4.6, .17, WHITE, 'trim', 10)
    for i in range(n):
        a, b = math.pi / 8 + i * math.pi / 4, math.pi / 8 + (i + 1) * math.pi / 4; p, q = (R * math.cos(a), R * math.sin(a)), (R * math.cos(b), R * math.sin(b)); K.face('trim', [(*p, 4.3), (*q, 4.3), (*q, 4.75), (*p, 4.75)], WHITE); K.face('trim', [(*p, 4.75), (*q, 4.75), (*q, 4.3), (*p, 4.3)], WHITE)
        if i != 5: [K.tube(p[0] + (q[0] - p[0]) * t / 7, p[1] + (q[1] - p[1]) * t / 7, 1.0, 1.85, .045, '#e8dcc0', 'trim', 6) for t in range(1, 7)]; K.face('trim', [(*p, 1.85), (*q, 1.85), (*q, 1.97), (*p, 1.97)], WHITE); K.face('trim', [(*p, 1.97), (*q, 1.97), (*q, 1.85), (*p, 1.85)], WHITE)
    K.light(0, 0, 4.0, 420, '#ffd49a', .25, .22)
    for i in range(8): a = i * math.pi / 4; x, y = 8.6 * math.cos(a), 8.6 * math.sin(a); K.bench(x, y, 1.9, abs(math.sin(a)) > .7) if i % 2 == 0 else K.pole(x * 1.1, y * 1.1, 3.4, 170)
    for s in (-1, 1): K.tree(s * 9.6, 9.4, .55); K.tree(s * 10, -2.5, .42)
    # Strings of small lamps from the roof to the lamp posts
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2; x1, y1 = 9.4 * math.cos(a), 9.4 * math.sin(a)
        for j in range(1, 12): t = j / 12; K.ball(x1 * t, y1 * t, 6.0 + (3.5 - 6.0) * t - 1.5 * math.sin(math.pi * t) * .55, .085, 'lamp', WHITE, 6, 3)
    K.part = 'roof'; r1 = R + 1.0
    for i in range(n): a, b = math.pi / 8 + i * math.pi / 4, math.pi / 8 + (i + 1) * math.pi / 4; L = 2 * r1 * math.sin(math.pi / 8); K.p('tiles_near').face([K.w(q) for q in ((r1 * math.cos(a), r1 * math.sin(a), 4.75), (r1 * math.cos(b), r1 * math.sin(b), 4.75), (0, 0, 8.0))], [(0, 0), (L, 0), (L / 2, 6)], (1.1, .5, .5, 1)); K.face('wood', [(r1 * math.cos(b), r1 * math.sin(b), 4.74), (r1 * math.cos(a), r1 * math.sin(a), 4.74), (0, 0, 5.4)], '#7a5535')
    K.ball(0, 0, 8.15, .28, 'trim'); K.tube(0, 0, 8.2, 9.4, .05, WHITE, 'trim', 6)
def sanctuary(K):
    """The cathedral of Granada, the same that stands in the city (church.py), small and on its own ground before the doors."""
    k = .37; K.lot(-10.5, -11.5, 10.5, 16, '#8f8671'); put = lambda q: K.w((-q[1] * k, (q[0] - 22) * k, q[2] * k))
    class High:
        """What is over its cornice goes up by itself: the towers' belfries, the domes, the pediment and the roofs."""
        def __init__(s, mat): s.mat = mat
        def face(s, pts, uv=None, col=(1, 1, 1, 1)): (K.all['roof' if 'roof' in K.all and (s.mat == 'church_roof' or min(p[2] for p in pts) > 13.3 * k * K.k + K.z) else 'body'] if 'body' in K.all else K.all)[s.mat].face(pts, uv, col)
        quad, box = lambda s, a, b, c, d, col=(1, 1, 1, 1), uv=None: s.face((a, b, c, d), uv, col), Pile.box
    church.build({m: High(m) for m in ('church', 'trim', 'dome', 'hole', 'church_lit', 'bell', 'church_roof')}, put=put)
    for x in (-3.4, 3.4): K.light(x, -10.0, 1.1, 120, '#ffdcae', .2, 0)
    for x, y in ((-8.6, -2.5), (-8.9, 6.0), (8.6, -2.5), (8.9, 6.0)): K.light(x, y, .9, 150, '#ffd6a0', .25, 0)
    K.light(0, 7.8, 7.0, 90, '#ffe3b8', .3, 0)
    for i in range(9): x = -6.6 + (i % 3) * .5; y = -10.1 + (i // 3) * .5; K.tube(x, y, .1, .5 + .1 * (i % 2), .08, '#f4ecd6', 'trim', 8); K.ball(x, y, .72 + .1 * (i % 2), .07, 'lamp', WHITE, 6, 3, 1.7)
    K.light(-6.1, -9.6, 1.1, 35, '#ffb060', .1, 0); K.pole(-9.6, -10.6, 3.2, 90); K.pole(9.6, -10.6, 3.2, 90)
    K.tree(-9.2, 13.6, .5); K.tree(9.2, 13.4, .55); K.tree(-9.4, 1.8, .42, 'palm'); K.tree(9.4, 1.8, .42, 'palm')
def animals(K):
    K.lot(-12, -10, 12, 10, '#24401a', mat='grass'); K.room(-10, 2, 2, 8.5, 4.4, '#8fae57', '#4f6a2a'); S = K.side('s', -10, 2, 2, 8.5); K.opening(S, 3, .05, 1.5, 2.6, 'lit', k=.9); K.opening(S, 6.6, 1.0, 2.6, 1.7, 'lit', k=1.0); K.opening(S, 10, 1.0, 1.6, 1.7, 'lit', k=.7); K.awning(S, 4.9, 11.2, 3.3, 1.5, .5, '#5c8a35', '#f1e9d8')
    for x, y, c in ((5.5, 5.6, '#c8703a'), (8.7, 4.2, '#3f8f95'), (6.8, -1.2, '#d9a441')):
        K.box(x - .8, y - .8, .1, x + .8, y + .8, 1.25, c, 'plain'); K.opening(K.side('s', x - .8, y - .8, x + .8, y + .8), .8, .12, .75, .85, 'hole', True, edge=.07); K.face('plain', [(x - 1.05, y - 1.0, 1.15), (x, y - 1.0, 2.05), (x, y + 1.0, 2.05), (x - 1.05, y + 1.0, 1.15)][::-1], '#8a3326'); K.face('plain', [(x + 1.05, y - 1.0, 1.15), (x, y - 1.0, 2.05), (x, y + 1.0, 2.05), (x + 1.05, y + 1.0, 1.15)], '#8a3326'); K.face('plain', [(x - .8, y - .8, 1.25), (x + .8, y - .8, 1.25), (x, y - .8, 1.95)], c)
    for i in range(28): x = -11.3 + i * .84; (K.box(x - .06, -9.4, .1, x + .06, -9.3, 1.1, WHITE, 'trim') if not 11 < i < 16 else None)
    for a, b in ((-11.4, -2.2), (2.0, 11.4)): [K.box(a, -9.42, z, b, -9.28, z + .1, WHITE, 'trim') for z in (.4, .85)]
    for i in range(6): a = i * 1.05; K.tube(-5.5 + .0 + 1.25 * math.cos(a) * 1.6, -3.5 + 1.25 * math.sin(a), .12, .2, .35, '#b9ab90', 'stone', 10)
    K.tube(-5.5, -3.5, .12, .2, 1.5, '#0d3a3c', 'pane', 20); K.light(-4, 1.2, 2.9, 130); K.light(4, .4, 2.2, 60); K.pole(-1.0, -7.6, 3.2, 200); K.tree(9.2, -6.2, .95); K.tree(-9.6, -6.6, .7); K.tree(10.2, 8.2, .55); K.part = 'roof'; K.hip(-10, 2, 2, 8.5, 4.45, 2.1, .9)
def hogar(K):
    K.lot(-13, -9, 13, 9)
    for i, (c, b, h) in enumerate((('#b9563a', '#6d2d1c', 4.6), ('#e0c48a', '#8b5a2b', 7.6), ('#7d9ba0', '#3d565a', 4.9))):
        x0 = -12 + i * 8; x1 = x0 + 8; K.room(x0, -2, x1, 7, h, c, b); S = K.side('s', x0, -2, x1, 7); K.opening(S, 4.0, .05, 1.4, 2.7, 'lit' if i != 1 else 'wood', k=.8); [K.opening(S, a, .8, 1.2, 1.9, 'lit', k=.9, bars=True) for a in (1.6, 6.4)]; K.light(x0 + 4.9, -2.5, 2.8, 70)
        if i == 1:
            [K.opening(S, a, 4.6, 1.2, 2.2, 'lit', True, k=1.0) for a in (1.8, 4.0, 6.2)]; K.box(x0 + .6, -3.3, 4.3, x1 - .6, -2, 4.5, '#6b4a31', 'wood'); [K.box(x0 + .6 + j * .32, -3.28, 4.5, x0 + .66 + j * .32, -3.22, 5.4, '#3a2a1e', 'wood') for j in range(22)]; K.box(x0 + .6, -3.3, 5.4, x1 - .6, -3.2, 5.48, '#3a2a1e', 'wood'); [K.ball(x0 + 1.2 + j * 1.4, -3.45, 4.75, .28, 'plain', ('#c2356b', '#d8641c', '#c2356b', '#e6b02e', '#c2356b')[j], 6, 4, .7) for j in range(5)]
    for x in (-10, -6, 6, 10): K.ball(x, -2.9, .5, .45, 'plain', '#2f5a24', 7, 4); K.ball(x, -2.9, .85, .25, 'plain', '#c2356b', 6, 4)
    K.pole(-4, -7.6); K.pole(4, -7.6); K.tree(-11, -6.3, .45); K.tree(11, -6.3, .5); K.part = 'roof'; [K.hip(-12 + i * 8, -2, -4 + i * 8, 7, h + .05, 2.1, .6, t, gable=True) for i, (h, t) in enumerate(((4.6, 1.0), (7.6, 1.2), (4.9, .85)))]
def movilidad(K):
    K.lot(-14, -9, 14, 9, '#55504a'); K.part = 'body'; [K.tube(x, 3.4, .1, 4.3, .2, '#d8d2c2', 'trim', 10) for x in (-11, -5.5, 0, 5.5, 11)]; [K.tube(x, 7.6, .1, 4.3, .2, '#d8d2c2', 'trim', 10) for x in (-11, -5.5, 0, 5.5, 11)]; K.box(-12.5, 3.0, .1, 12.5, 8.0, .35, '#b9ab90', 'stone'); [K.bench(x, 6.4) for x in (-8, -2.7, 2.7, 8)]; [K.light(x, 5.5, 3.9, 190) for x in (-8.2, -2.7, 2.7, 8.2)]
    for i, (c, d) in enumerate((('#c8402c', '#f4ead2'), ('#2d6f9c', '#f2c14e'), ('#2f7d5b', '#f4ead2'))):
        y = -6.4 + i * 3.1; x0 = -10.5 + i * 1.6; x1 = x0 + 10.4; K.box(x0, y - 1.15, .55, x1, y + 1.15, 2.95, c, 'car'); K.box(x0 + .1, y - 1.1, 2.95, x1 - .5, y + 1.1, 3.12, d, 'car'); K.box(x1, y - 1.0, .55, x1 + 1.3, y + 1.0, 1.75, c, 'car'); K.box(x0 - .02, y - 1.17, 1.25, x1 + .02, y + 1.17, 1.45, d, 'car')
        for j in range(8): [K.face('lit', [(x0 + .5 + j * 1.2, y + s * 1.18, 1.75), (x0 + 1.4 + j * 1.2, y + s * 1.18, 1.75), (x0 + 1.4 + j * 1.2, y + s * 1.18, 2.6), (x0 + .5 + j * 1.2, y + s * 1.18, 2.6)][::-int(s)], (.7, .7, .7, 1), [(0, 0), (1, 0), (1, 1), (0, 1)][::-int(s)]) for s in (-1, 1)]
        K.face('pane', [(x1 + .02, y - 1, 1.8), (x1 + .02, y + 1, 1.8), (x1 + .02, y + 1, 2.7), (x1 + .02, y - 1, 2.7)], '#9fc4cc'); K.wheels(x0 + 1.7, x1 - .3, y - 1.05, y + 1.05, .5); [K.light(x1 + 1.36, y + s * .7, 1.05, 16, '#fff0cf', .06, .13) for s in (-1, 1)]; K.box(x0 + 1, y - .9, 3.12, x0 + 6, y + .9, 3.2, '#5a5a5a', 'iron')
    K.pole(-13, -8); K.pole(13, -8); K.part = 'roof'; K.hip(-12.3, 2.9, 12.3, 8.0, 4.35, 1.5, .8)
def salud(K):
    K.lot(-12, -10, 12, 10, '#8f9a86'); K.room(-9, 0, 9, 8, 5.6, '#eef0e6', '#7fb9a4'); K.band(-9, 0, 9, 8, 5.9, .5, .35); S = K.side('s', -9, 0, 9, 8); K.opening(S, 9, .05, 3.0, 3.2, 'lit', c='#f4f4ec', k=1.0); [K.opening(S, a, 1.2, 1.6, 2.1, 'lit', c='#f4f4ec', k=.85) for a in (2, 4.8, 13.2, 16)]; [[K.opening(K.side(s, -9, 0, 9, 8), a, 1.2, 1.5, 2.1, 'lit', c='#f4f4ec', k=.7) for a in (2.2, 5.8)] for s in ('e', 'w')]
    K.box(-2.4, -2.2, 3.5, 2.4, 0, 3.75, WHITE, 'trim'); [K.tube(x, -2.0, .1, 3.5, .13, WHITE, 'trim', 10) for x in (-2.2, 2.2)]; K.box(-.3, -.12, 4.25, .3, 0, 5.45, '#3fe0b0', 'sign'); K.box(-.6, -.12, 4.55, .6, 0, 5.15, '#3fe0b0', 'sign'); K.light(0, -1.2, 3.2, 130, '#fff1d6')
    K.box(4.5, -7.6, .5, 8.3, -5.6, 2.3, WHITE, 'car'); K.box(8.3, -7.5, .5, 9.5, -5.7, 1.5, WHITE, 'car'); K.box(4.48, -7.62, 1.15, 8.32, -5.58, 1.35, '#c8402c', 'car'); K.wheels(5.4, 8.8, -7.5, -5.7); K.light(7.6, -6.6, 2.5, 20, '#ff6a50', .06, .12)
    K.part = 'base'; [K.box(x0, y0, .14, x1, y1, .4, '#2c5a25', 'grass') for x0, y0, x1, y1 in ((-11, -8.8, -3, -3.2), (-11, -2.4, -9.6, 8.6), (9.6, -2.4, 11, 8.6))]; K.part = 'body'; [K.ball(-10 + i * 1.3, -5.9 + (i % 2) * 1.2, .55, .35, 'plain', ('#d8641c', '#c2356b', '#e6b02e', '#f1e9d8')[i % 4], 6, 4) for i in range(6)]; K.tree(-9.4, -7.4, .62); K.tree(-5, -7.6, .5); K.tree(10.3, 4, .45); K.pole(0, -8.6); K.part = 'roof'; K.hip(-9, 0, 9, 8, 5.95, 2.5, .8)
def aprender(K):
    K.lot(-13, -10, 13, 10, '#9b8a68'); [K.room(*r, 5.2, '#e3a63a', '#8a4a1c') for r in ((-12, 4, 12, 9), (-12, -8, -7, 4), (7, -8, 12, 4))]; S = K.side('s', -7, 4, 7, 9); K.arcade(K.side('s', -7, 1.8, 7, 4), 5, 3.7, .5, .45, '#f0dfae'); [K.opening(S, 1.4 + i * 2.8, .05 if i == 2 else .9, 1.4, 2.7 if i == 2 else 1.9, 'lit', k=1.0) for i in range(5)]; [K.light(-5.6 + i * 2.8, 2.9, 3.1, 60) for i in range(5)]
    E, W = K.side('e', -12, -8, -7, 4), K.side('w', 7, -8, 12, 4); [[K.opening(s, a, 1.0, 1.5, 1.9, 'lit', k=k) for a, k in ((2, 1.0), (5.2, .8), (8.4, 1.0))] for s in (E, W)]; [K.opening(K.side('s', x, -8, x + 5, 4), 2.5, 1.0, 2.0, 2.0, 'lit', True, k=1.0) for x in (-12, 7)]; K.tube(0, -3, .1, 8.5, .07, WHITE, 'trim', 8); K.face('cloth', [(.05, -3, 7.0), (2.3, -2.7, 6.9), (2.3, -2.7, 8.2), (.05, -3, 8.3)], '#3b6ea5'); K.face('cloth', [(.05, -3.01, 7.43), (2.3, -2.71, 7.33), (2.3, -2.71, 7.77), (.05, -3.01, 7.87)], WHITE)
    K.part = 'base'; K.tube(0, -3, .1, .5, 1.3, STONE, 'stone', 16); K.part = 'body'; [K.bench(x, -5.6) for x in (-3.5, 3.5)]; K.pole(-5.3, -8.7); K.pole(5.3, -8.7); K.light(0, -2, 4.5, 160, ball=0); K.tree(-4.4, -2.6, .5); K.tree(4.4, -2.6, .55); K.part = 'roof'; K.hip(-12, 4, 12, 9, 5.25, 1.9, .8); K.hip(-12, -8, -7, 4, 5.25, 1.9, .7); K.hip(7, -8, 12, 4, 5.25, 1.9, .7)
def negocios(K):
    K.lot(-13, -9, 13, 9)
    for i, (c, aw, h) in enumerate((('#c9b89a', '#8d2f26', 5.2), ('#8f979c', '#27485c', 6.6), ('#d0a24a', '#2f6b4f', 5.4), ('#b7c0b4', '#8b5a1e', 6.2))):
        x0 = -12 + i * 6; x1 = x0 + 6; K.room(x0, -2, x1, 7, h, c, '#4a3a2c'); K.box(x0, -2.15, h, x1, -1.7, h + .75, c); K.box(x0 - .05, -2.25, h + .75, x1 + .05, -1.6, h + .95, WHITE, 'trim'); S = K.side('s', x0, -2, x1, 7); K.opening(S, 2.1, .5, 3.1, 2.1, 'lit', k=1.0); K.opening(S, 4.9, .05, 1.2, 2.6, 'lit', k=.85); K.awning(S, .25, 5.75, 3.5, 1.5, .55, aw, '#f1e9d8', pole=False); K.box(x0 + .7, -2.3, 3.75, x1 - .7, -2.15, 4.75, '#1a1714', 'plain'); K.box(x0 + 1.0, -2.36, 4.0, x1 - 1.0 - .5 * (i % 2), -2.3, 4.18, '#ffd48a', 'sign'); K.box(x0 + 1.0, -2.36, 4.32, x1 - 1.9 - .4 * (i % 3), -2.3, 4.5, '#ffd48a', 'sign'); K.light(x0 + 3, -2.9, 2.7, 110)
        if h > 6: [K.opening(S, a, 4.95, 1.0, 1.25, 'lit', k=.6) for a in (1.5, 3, 4.5)]
    [K.bench(x, -6.8) for x in (-6, 6)]; [K.pole(x, -7.9) for x in (-12, 0, 12)]; K.tree(-9, -6.6, .45); K.tree(9, -6.6, .45); K.part = 'roof'; [K.hip(-12 + i * 6, -1.6, -6 + i * 6, 7, h + .05, 1.5, .3, t) for i, (h, t) in enumerate(((5.2, 1), (6.6, .8), (5.4, 1.1), (6.2, .9)))]
def campo(K):
    K.lot(-14, -10, 14, 10, '#3a2a18', mat='grass'); K.room(-12, 1, -2, 8, 4.6, '#a8512f', '#5d2a18'); S = K.side('s', -12, 1, -2, 8); K.opening(S, 5, .05, 3.6, 3.4, 'lit', k=.9); K.opening(S, 1.5, 1.1, 1.2, 1.3, 'lit', k=.6); K.opening(S, 8.5, 1.1, 1.2, 1.3, 'lit', k=.6); K.light(-7, .3, 3.7, 190)
    for r in range(8):
        y = -8.8 + r * 1.12; K.part = 'base'; K.box(-12.8, y - .3, .1, 13, y + .3, .32, '#4a3420', 'plain'); K.part = 'body'
        for i in range(30): x = -12.3 + i * .86; s = K.rnd.uniform(.8, 1.15); [K.face('leaves', [(x + .05 * math.cos(a), y + .05 * math.sin(a), .3), (x + .42 * s * math.cos(a + .25), y + .42 * s * math.sin(a + .25), .55 + .28 * s), (x + .62 * s * math.cos(a), y + .62 * s * math.sin(a), .52 * s + .2), (x + .42 * s * math.cos(a - .25), y + .42 * s * math.sin(a - .25), .55 + .28 * s)], K.col('#4f8a2e', K.rnd.uniform(.7, 1.3))) for a in (.4, 1.66, 2.9, 4.2, 5.4)]
    K.tube(5.5, 5, .1, 4.6, .12, DARK, 'iron', 6); [K.tube(5.5 + a, 5 + b, .1, 4.6, .09, DARK, 'iron', 6) for a in (-1, 1) for b in (-1, 1)]; K.tube(5.5, 5, 4.6, 7.2, 1.7, '#b8b09a', 'plain', 20); K.tube(5.5, 5, 7.2, 8.1, 1.8, '#8a3326', 'plain', 20, top=.1)
    K.box(9.3, 2.0, .8, 11.6, 3.3, 1.5, '#c8402c', 'car'); K.box(8.4, 2.05, 1.0, 9.4, 3.25, 2.5, '#c8402c', 'car'); K.wheels(8.9, 8.9, 1.85, 3.45, .8); K.wheels(11.1, 11.1, 2.0, 3.3, .42); [K.light(11.65, y, 1.2, 14, '#fff0cf', .05, .1) for y in (2.3, 3.0)]
    K.pole(1.0, .6, 4.0, 300); K.pole(13.2, -.3, 4.0, 220); K.tree(12, 8, .8); K.tree(1.4, 8.2, .7); K.part = 'roof'; K.hip(-12, 1, -2, 8, 4.65, 2.8, .7, .9, gable=True)
def barrio(K):
    K.lot(-13, -10, 13, 10, '#7d7361')
    for x, y, w, d, h, c, b in ((-12, 3.5, 7.5, 6, 4.4, '#d98a6a', '#8a3f2a'), (-4, 4.5, 6.5, 5, 4.7, '#e6d9bd', '#8b5a2b'), (3, 3.8, 7.5, 5.6, 4.3, '#9fb58a', '#4f6a3a')): K.room(x, y, x + w, y + d, h, c, b); S = K.side('s', x, y, x + w, y + d); K.opening(S, w * .28, .05, 1.3, 2.6, 'lit', k=.9); K.opening(S, w * .7, .9, 1.6, 1.6, 'lit', k=1.0, bars=True); K.light(x + w * .5, y - .5, 2.8, 80)
    # The board of the neighbourhood, under its own small roof and lamp
    [K.tube(x, -3, .1, 3.0, .11, '#6b4a31', 'wood', 8) for x in (-2.6, 2.6)]; K.box(-2.6, -3.08, 1.0, 2.6, -2.92, 2.8, '#7a5230', 'wood'); [K.box(-2.3 + i * .78, -3.14, 1.2 + .75 * j + .05 * ((i + j) % 2), -1.72 + i * .78, -3.1, 1.75 + .75 * j, ('#f4ecd6', '#f2d27a', '#cfe3d6', '#f4d9cf')[(i + 2 * j) % 4], 'paper') for i in range(6) for j in range(2)]; K.light(0, -3.9, 2.95, 150, r=.1)
    K.part = 'base'; K.box(4.2, -9.2, .1, 12.2, -3.2, .2, '#3f6a5c', 'plain'); [K.box(a, b, .2, c, d, .22, WHITE, 'trim') for a, b, c, d in ((4.4, -9.0, 12, -8.9), (4.4, -3.5, 12, -3.4), (4.4, -9, 4.5, -3.4), (11.9, -9, 12, -3.4), (8.15, -9, 8.25, -3.4))]; K.part = 'body'
    for x in (4.5, 11.9): [K.tube(x, y, .2, 2.0, .05, WHITE, 'trim', 6) for y in (-7.2, -5.2)]; K.box(x - .05, -7.2, 1.95, x + .05, -5.2, 2.05, WHITE, 'trim')
    [K.bench(x, -6) for x in (-9, -5.5)]; K.pole(3.2, -9.3, 4.4, 320); K.pole(12.5, -2.6, 4.4, 320); K.pole(-11.8, -8.8); K.tree(-10.4, -3.6, .6); K.tree(-2.5, -8.2, .5); K.part = 'roof'; [K.hip(x, y, x + w, y + d, h + .05, 1.8, .6, t, gable=g) for x, y, w, d, h, t, g in ((-12, 3.5, 7.5, 6, 4.4, 1, 0), (-4, 4.5, 6.5, 5, 4.7, 1.15, 1), (3, 3.8, 7.5, 5.6, 4.3, .85, 0))]; K.hip(-2.8, -3.5, 2.8, -2.5, 3.05, .55, .4, gable=True)
def diaspora(K):
    K.part = 'base'; K.box(-13, -7, -2.6, 13, 9, -.7, '#06282b', 'pane'); K.box(-12, 2.5, -2.6, 12, 9, .12, STONE, 'stone'); K.part = 'body'; K.box(-2, -6.5, .0, 2, 2.6, .22, '#8a6238', 'wood'); [K.tube(x, y, -2.4, .9, .14, '#5a3c28', 'wood', 8) for x in (-2, 2) for y in (-6.3, -3.6, -.9, 1.8)]; [K.box(-2, -6.5 + i * .52, .22, 2, -6.5 + i * .52 + .44, .26, '#9a7145', 'wood') for i in range(17)]
    K.room(-10, 4, -3, 8.5, 4.2, '#5f6fb0', '#2f3a72'); S = K.side('s', -10, 4, -3, 8.5); K.opening(S, 2, .05, 1.4, 2.6, 'lit', k=1.0); K.opening(S, 5, .9, 2.2, 1.7, 'lit', k=1.0); K.light(-6.5, 3.4, 2.9, 130)
    K.tube(7.5, 5.5, .1, 9.5, 1.5, WHITE, 'trim', 20, top=1.05); [K.tube(7.5, 5.5, z, z + 1.3, 1.5 - .0475 * z + .03, '#b9402c', 'plain', 20, top=1.5 - .0475 * (z + 1.3) + .03, cap=False) for z in (2.2, 5.6)]; K.tube(7.5, 5.5, 9.5, 9.8, 1.6, WHITE, 'trim', 20); K.tube(7.5, 5.5, 9.8, 11.3, .8, '#ffe2a8', 'lamp_soft', 12); K.light(7.5, 4.2, 10.6, 420, '#ffe2b0', .3, 0); K.opening(K.side('s', 6.2, 4.02, 8.8, 6), 1.3, .1, 1.1, 2.1, 'lit', True)
    # A boat that comes or goes
    hull = [(-9.6, -5.2), (-8.6, -6.0), (-5.2, -6.0), (-3.9, -5.0), (-5.2, -4.0), (-8.6, -4.0)]; K.face('car', [(x, y, .1) for x, y in hull], '#c9b89a')
    for a, b in zip(hull, hull[1:] + hull[:1]): K.face('car', [((a[0] + 6.8) * .8 - 6.8, (a[1] + 5) * .7 - 5, -.9), ((b[0] + 6.8) * .8 - 6.8, (b[1] + 5) * .7 - 5, -.9), (*b, .35), (*a, .35)], WHITE); 
    K.box(-8.3, -5.6, .1, -6.3, -4.4, 1.5, '#e8dcc0', 'car'); K.box(-8.5, -5.8, 1.5, -6.1, -4.2, 1.62, '#b9402c', 'car'); K.light(-6.0, -5, 1.9, 30); [K.pole(x, y, 3.0, 110) for x, y in ((-2, -6.2), (2, -1.4), (-2, 2.0))]; K.tree(3.6, 7.4, .6, 'palm'); K.tree(-11.2, 7.6, .7, 'palm'); K.part = 'roof'; K.hip(-10, 4, -3, 8.5, 4.25, 1.7, .7); K.tube(7.5, 5.5, 11.3, 12.5, 1.15, '#8a3326', 'plain', 16, top=.05)
ALL = dict(mercadito=mercadito, services=services, work=work, yavayago=yavayago, community=community, sanctuary=sanctuary, animals=animals, hogar=hogar, movilidad=movilidad, salud=salud, aprender=aprender, negocios=negocios, campo=campo, barrio=barrio, diaspora=diaspora)
