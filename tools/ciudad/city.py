"""Granada by night. `python city.py out.png width height samples [key=value …]`"""
import sys, os, math, random, pickle, time
import numpy as np
import bpy, shapely
from mathutils import Vector, geometry
from shapely.geometry import Polygon, Point, LineString, box, MultiPolygon
from shapely.ops import unary_union
import plan as PL, houses, church, green, mats, places
from view import CAMERA, SITES, SIZE, foot, tall
from kit import *

out, W, H, SPP = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4])
opt = dict(CAMERA, shift=0.0, church=1.25, near=760., seed=7, far=1450., moon=0.22, sky=0.16, ev=1.6, turn=14., tall=1.0, market=2.2, square=0.5, lamp=2600., az0=118., az1=205., maz=136., mel=24., inside=3.2, gaz=152., glint=0.03)
for a in sys.argv[5:]:
    k, v = a.split('='); opt[k] = type(opt.get(k, ''))(v)
T0 = time.time()
def say(*a): print(f'[{time.time() - T0:.0f}s]', *a, flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; rnd = random.Random(opt['seed'])
cam_at = Vector((opt['cx'], opt['cy'], opt['cz']))

M = mats.make()
piles = {k: Pile(k, v) for k, v in M.items()}

SQUARE = Polygon([(-157, -533), (-65, -534), (-69, -420), (-72, -308), (-157, -303)]); TAKEN = unary_union([foot(k) for k in SITES] + [SQUARE])
# ── The plan ───────────────────────────────────────────────────────────
p = PL.make(); zone = box(-700, -1000, 760, 620); bl = []
def cut(b):
    if b.area < 16000: return [b]
    r = b.minimum_rotated_rectangle; c = list(r.exterior.coords); a, d = math.dist(c[0], c[1]), math.dist(c[1], c[2]); m0, m1 = ((c[0][0] + c[1][0]) / 2, (c[0][1] + c[1][1]) / 2), ((c[2][0] + c[3][0]) / 2, (c[2][1] + c[3][1]) / 2)
    if a < d: m0, m1 = ((c[1][0] + c[2][0]) / 2, (c[1][1] + c[2][1]) / 2), ((c[3][0] + c[0][0]) / 2, (c[3][1] + c[0][1]) / 2)
    way = LineString([(m0[0] + (m0[0] - m1[0]), m0[1] + (m0[1] - m1[1])), (m1[0] + (m1[0] - m0[0]), m1[1] + (m1[1] - m0[1]))]); new.append(way.intersection(b)); out = []
    for q in PL.parts(b.difference(way.buffer(4.2, cap_style=2))):
        if q.geom_type == 'Polygon' and q.area > 200: out += cut(q)
    return out
new = []
for b in PL.blocks(p, zone): bl += cut(b) if b.distance(Point(-34, 14)) > 30 and not b.contains(Point(-111, -420)) else [b]
p['roads'] += [('minor', g) for w in new for g in PL.parts(w) if g.geom_type == 'LineString']
PL_FAR = [(k, g) for k, g in PL.make((-2600, -4200, 3200, 1400))['roads']]
# Loose ends that lead nowhere are not streets.
net = [g for _, g in p['roads']]; p['roads'] = [(k, g) for k, g in p['roads'] if g.length > 45 or sum(1 for o in net if o is not g and o.distance(g) < 1.5) > 1]
say(len(bl), 'blocks')
def fill(pile, g, z, col=(1, 1, 1, 1)):
    for q in PL.parts(g):
        if q.geom_type != 'Polygon' or q.area < 1: continue
        for t in PL.parts(shapely.constrained_delaunay_triangles(q)):
            c = list(t.exterior.coords)[:3]; s_ = (c[1][0] - c[0][0]) * (c[2][1] - c[0][1]) - (c[1][1] - c[0][1]) * (c[2][0] - c[0][0]); c = c if s_ > 0 else c[::-1]; pile.face([(x, y, z) for x, y in c], [(x, y) for x, y in c], col)
def ball(pile, c, r, n=8):
    for j in range(4):
        for i in range(n):
            q = [(c[0] + r * math.cos(b) * math.cos(a), c[1] + r * math.cos(b) * math.sin(a), c[2] + r * math.sin(b)) for a, b in ((2 * math.pi * i / n, -math.pi / 2 + math.pi * j / 4), (2 * math.pi * (i + 1) / n, -math.pi / 2 + math.pi * j / 4), (2 * math.pi * (i + 1) / n, -math.pi / 2 + math.pi * (j + 1) / 4), (2 * math.pi * i / n, -math.pi / 2 + math.pi * (j + 1) / 4))]; pile.quad(*q)
def skirt(pile, g, z0, z1, col=(1, 1, 1, 1)):
    for q in PL.parts(g):
        for r in (q.exterior, *q.interiors):
            c = list(r.coords)
            for a, b in zip(c, c[1:]): pile.quad((a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1), (a[0], a[1], z1), col)
ground = box(-2600, -2600, 3200, 1400).difference(p['lake']).simplify(0.5); fill(piles['street'], ground.intersection(box(-900, -1100, 1000, 900)), 0.0); fill(piles['land'], ground.difference(box(-900, -1100, 1000, 900)), 0.0); skirt(piles['stone'], ground.intersection(box(-900, -1400, 1000, 900)), -3.0, 0.9)
mesh('lake', [(-4000, -14000, -1.6), (16000, -14000, -1.6), (16000, 6000, -1.6), (-4000, 6000, -1.6)], [(0, 1, 2, 3)], M['water'])
PARK, CHURCH = Point(-34, 14), Point(60, -4); trees, lamps, STALLS, INNER = [], [], [], []
def dist(q): return math.hypot(q[0] - cam_at.x, q[1] - cam_at.y)
park = church_block = market_block = None
for b in bl:
    c = b.representative_point()
    if b.contains(PARK): park = b; continue
    if b.contains(CHURCH): church_block = b; continue
    if b.intersection(SQUARE).area > 1500: market_block = b.intersection(SQUARE)
    fill(piles['walk'], b.buffer(1.6, join_style=2), 0.16); skirt(piles['stone'], b.buffer(1.6, join_style=2), 0, 0.16)
    d = b.distance(Point(cam_at.x, cam_at.y)); mid = b.distance(Point(0, 0))
    if d > opt['far']: continue
    houses.TAKEN = TAKEN; houses.block(b, piles, rnd, d < opt['near'], two=0.45 if mid < 130 else 0.14, lit=0.62 if mid < 160 else 0.42, trees=trees, lamps=lamps)
say('houses', sum(len(x.f) for x in piles.values()), 'faces'); print('park', park and [round(v) for v in park.bounds], 'church', church_block and [round(v) for v in church_block.bounds])

# The Mombacho and the land around, from their true heights, with a line of light every so many metres
def mountain():
    g = np.load(os.path.join(PL.HERE, 'geo', 'heights.npz')); H, X, Y = g['H'].astype(np.float32), g['X'], g['Y']; k = 3; H = H[::k, ::k] - 31.0; X = X[::k]; Y = Y[::k]; XX, YY = np.meshgrid(X, Y)
    a = math.radians(opt['turn']); dx, dy = XX - cam_at.x, YY - cam_at.y; XX, YY = cam_at.x + dx * math.cos(a) - dy * math.sin(a), cam_at.y + dx * math.sin(a) + dy * math.cos(a); far = np.hypot(XX - cam_at.x, YY - cam_at.y); Z = np.where(H > 2.5, H * opt['tall'], -25.0) - 1.6
    # It begins over two kilometres away, a little higher than the plain before it. At night nobody saw that step; by day it was a black line
    if opt.get('day'): s_ = np.clip((far - 2300) / 1500, 0, 1); Z = np.where(H > 2.5, (Z + 1.6) * s_ * s_ * (3 - 2 * s_) - 1.6, Z)
    keep = (far > 2300) & (YY < 400) & (far < 26000); n, m = H.shape; idx = -np.ones((n, m), int); idx[keep] = np.arange(keep.sum()); v = np.stack([XX[keep], YY[keep], Z[keep]], 1); q = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4); q = q[(q >= 0).all(1)]
    mesh('mountain', v.tolist(), q.tolist(), M['land'], True)
    from scipy.ndimage import map_coordinates
    G = np.load(os.path.join(PL.HERE, 'geo', 'heights.npz')); h0, gx, gy = G['H'].astype(np.float32) - 31.0, G['X'], G['Y']
    # Its profile, cut every so often from near to far, as a hand would draw it: each line is a true section of the land.
    az = np.radians(np.linspace(opt['az0'], opt['az1'], 900)); r = 2700.0
    while r < 21000:
        x, y = cam_at.x + r * np.sin(az), cam_at.y + r * np.cos(az); dx, dy = x - cam_at.x, y - cam_at.y; X0, Y0 = cam_at.x + dx * math.cos(a) + dy * math.sin(a), cam_at.y - dx * math.sin(a) + dy * math.cos(a)
        i = (X0 - gx[0]) / (gx[-1] - gx[0]) * (len(gx) - 1); j = np.interp(-Y0, -gy, np.arange(len(gy))); h = map_coordinates(h0, [j, i], order=1, mode='constant', cval=-50) * opt['tall']; w = r * 0.00026
        on = h > 9
        for k in range(len(az) - 1):
            if on[k] and on[k + 1]:
                t = min(1.0, 0.10 + 0.95 * max(0.0, (h[k] - 30) / 1250)); piles['mint_far'].quad((x[k], y[k], h[k] + 3 - w), (x[k + 1], y[k + 1], h[k + 1] + 3 - w), (x[k + 1], y[k + 1], h[k + 1] + 3 + w), (x[k], y[k], h[k] + 3 + w), (t, t, t, 1))
        r *= 1.075 if r < 7500 else 1.042
mountain()
# The park: paths of stone, grass, a kiosk in the middle and big trees
if park:
    fill(piles['plaza'], park, 0.18); skirt(piles['stone'], park, 0, 0.18); cx, cy = park.centroid.x, park.centroid.y; grass = park.buffer(-5)
    ways = unary_union([LineString([(cx - 90, cy - 90), (cx + 90, cy + 90)]), LineString([(cx - 90, cy + 90), (cx + 90, cy - 90)]), LineString([(cx, cy - 90), (cx, cy + 90)]), LineString([(cx - 90, cy), (cx + 90, cy)])]).buffer(3.0); beds = grass.difference(ways).difference(Point(cx, cy).buffer(13)); fill(piles['grass'], beds, 0.3); skirt(piles['stone'], beds, 0.1, 0.42)
    for _ in range(420):
        q = Point(rnd.uniform(*park.bounds[::2]), rnd.uniform(*park.bounds[1::2]))
        if beds.contains(q) and all(math.dist((q.x, q.y), t[:2]) > 7.5 for t in trees[-60:]): trees.append((q.x, q.y, rnd.uniform(0.85, 1.35), 'palm' if rnd.random() < 0.45 else 'leaf'))
    for i in range(20):
        a = 2 * math.pi * i / 20; lamps.append(((cx + 15 * math.cos(a), cy + 15 * math.sin(a), 3.4), 'park'))
    for i in range(8):
        a = i * math.pi / 4; far_ = next(r for r in range(60, 10, -1) if grass.buffer(3).contains(Point(cx + r * math.cos(a), cy + r * math.sin(a)))); n = int((far_ - 14) / 9)
        for j in range(n + 1): r = 16 + (far_ - 16) * j / max(1, n); [lamps.append(((cx + r * math.cos(a) - sd * 3.4 * math.sin(a), cy + r * math.sin(a) + sd * 3.4 * math.cos(a), 3.6), 'plaza')) for sd in (-1, 1)]
if church_block: fill(piles['plaza'], church_block, 0.18); skirt(piles['stone'], church_block, 0, 0.18); church.build(piles, (16, -4), opt['church'], 1.1)

if market_block:
    fill(piles['plaza'], market_block, 0.19); rim = market_block.buffer(-4).exterior
    for i in range(int(rim.length / 11)):
        q = rim.interpolate(i * 11 + 3)
        if i % 3 == 1: trees.append((q.x, q.y, rnd.uniform(.55, .8), 'leaf' if rnd.random() < .6 else 'palm'))
        elif i % 3 == 0: lamps.append(((q.x, q.y, 4.2), 'park'))
    # The land of the market goes on behind its building: rows of stalls under their cloth, each with its lamp, and lanes between them
    free = market_block.buffer(-4).difference(foot('mercadito').buffer(2.0)); colours = ['#c8402c', '#2f7d5b', '#d98a26', '#2d6f9c', '#b8336a']; x0_, y0_, x1_, y1_ = free.bounds
    def stall(x, y, turn_, size, c):
        STALLS.append((x, y)); K = places.Kit(piles, (x, y), turn_, size, .18, INNER, rnd=rnd)
        for i in range(8):
            a0, a1 = i * math.pi / 4, (i + 1) * math.pi / 4; r = 1.9; K.face('cloth', [(r * math.cos(a0), r * math.sin(a0), 2.35), (r * math.cos(a1), r * math.sin(a1), 2.35), (0, 0, 3.15)], c if i % 2 else '#f1e9d8')
        K.tube(0, 0, 0, 3.2, .05, '#2a211a', 'wood', 6); K.box(-1.1, -.6, 0, 1.1, .6, .8, '#7a5230', 'wood'); [K.crate(-.6 + j * 1.1, 0, .8) for j in range(2)]; K.light(.3, .2, 2.05, 75, '#ffcf8f', .1, .12)
    def tarp(x, y, c):
        """A stall of the rows: a cloth in two slopes with its stripes, a table and a lamp."""
        STALLS.append((x, y)); K = places.Kit(piles, (x, y), math.pi + rnd.uniform(-.05, .05), 1.0, .18, INNER, rnd=rnd); w, d, h, e = 2.75, 2.35, rnd.uniform(3.5, 4.0), 2.6
        for i in range(6):
            u0, u1 = -w + i * w / 3, -w + (i + 1) * w / 3; k_ = c if i % 2 else '#f1e9d8'
            K.face('cloth', [(u0, -d, e), (u1, -d, e), (u1, 0, h), (u0, 0, h)], k_); K.face('cloth', [(u1, d, e), (u0, d, e), (u0, 0, h), (u1, 0, h)], k_); K.face('cloth', [(u0, -d, e - .4), (u1, -d, e - .4), (u1, -d, e), (u0, -d, e)], k_)
        for q in ((-w, -d), (w, -d), (-w, d), (w, d)): K.box(q[0] - .05, q[1] - .05, 0, q[0] + .05, q[1] + .05, e, '#2a211a', 'wood')
        K.box(-2.2, -1.9, 0, 2.2, -1.0, .8, '#7a5230', 'wood'); [K.crate(-1.5 + j_ * 1.5, -1.45, .8, 1.2, .8, .4, r=.15) for j_ in range(3)]; K.light(0, -1.7, 2.3, 95, '#ffcf8f', .1, .15)
    for j in range(int((y1_ - y0_) / 8.2)):
        for i in range(int((x1_ - x0_) / 6.1)):
            x, y = x0_ + 4 + i * 6.1, y0_ + 5 + j * 8.2
            if free.buffer(-2.2).contains(Point(x, y)) and i % 6 != 3 and rnd.random() < .95: tarp(x, y, rnd.choice(colours))
    for i in range(7): stall(x0_ + 8 + i * 12, -306.5 - i * .75, rnd.uniform(-.3, .3), 1.35, rnd.choice(colours)) if Point(x0_ + 8 + i * 12, -306.5 - i * .75).distance(market_block) < .1 else None
# Lamps along the streets
for kind, l in p['roads']:
    wide = PL.WIDE[kind] / 2 + 0.7; n = int(l.length / 23)
    for i in range(n):
        s = (i + 0.5) * l.length / n; a, b = l.interpolate(s - 0.5), l.interpolate(s + 0.5); t = (b.x - a.x, b.y - a.y); k = math.hypot(*t) or 1; side = 1 if i % 2 else -1; q = (a.x - t[1] / k * wide * side, a.y + t[0] / k * wide * side)
        if dist(q) < opt['far'] and not p['lake'].contains(Point(q)): lamps.append(((q[0], q[1], 5.4), 'street'))
say(len(lamps), 'lamps', len(trees), 'trees')
# The church, lit from the ground
for x, y, tx, ty, e in ((-9, 16, 24, 2, 7000), (-9, -25, 24, -10, 7000), (24, 27, 40, 6, 3200), (62, 29, 64, 8, 3600), (92, 27, 84, 4, 3000), (30, -46, 50, -10, 4000)):
    L = bpy.data.lights.new('flood', 'SPOT'); L.energy = e * 5; L.color = rgb('#ffe0b0')[:3]; L.spot_size = 1.5; L.spot_blend = 0.9; L.shadow_soft_size = 0.5; o = bpy.data.objects.new('flood', L); o.location = (x, y, 2.0); o.rotation_euler = (Vector((tx, ty, 26)) - o.location).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
for i in range(6):
    a = i * math.pi / 3 + .3; L = bpy.data.lights.new('flood', 'SPOT'); L.energy = 2600; L.color = rgb('#ffe3b8')[:3]; L.spot_size = 1.3; L.spot_blend = 1.0; L.shadow_soft_size = 0.3; o = bpy.data.objects.new('flood', L); o.location = (16 + 43 * 1.25 + 13 * math.cos(a), -4 + 13 * math.sin(a), 21.0); o.rotation_euler = (Vector((16 + 43 * 1.25, -4, 36)) - o.location).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
for b in bl:
    d = b.distance(Point(cam_at.x, cam_at.y)); q0 = b.buffer(-13)
    if d > 900 or q0.is_empty: continue
    for _ in range(int(q0.area / 700) + 1):
        q = Point(rnd.uniform(*q0.bounds[::2]), rnd.uniform(*q0.bounds[1::2]))
        if q0.contains(q) and not TAKEN.contains(q) and rnd.random() < .6: INNER.append(((q.x, q.y, 3.0), rnd.uniform(60, 190), rnd.choice(['#ffbf78', '#ffd49c', '#ffb060']), .2)); ball(piles['lamp'], (q.x, q.y, 3.0), .12, 5)
# The market, lit from the street as the towns here light theirs: its walls, its tower and the turrets
mx, my, _, mk = SITES['mercadito']
for x, y, tx, ty, z, e, wide in ((14.5, 14.5, 11, 7, 7, 1500, 1.0), (17.5, 9, 12.5, 5, 7, 900, 1.0), (4.5, 14.5, 4.5, 7.5, 2.6, 2600, 1.8), (-3.5, 14.5, -3.5, 7.5, 2.6, 2600, 1.8), (-10.5, 14.5, -10, 7.5, 3.2, 2400, 1.7), (-16.5, 9, -12.5, 5, 3.2, 1600, 1.5)):
    L = bpy.data.lights.new('flood', 'SPOT'); L.energy = e * 5 * opt['market']; L.color = rgb('#ffdfae')[:3]; L.spot_size = wide; L.spot_blend = .9; L.shadow_soft_size = .6; o = bpy.data.objects.new('flood', L); o.location = (mx + x * mk, my + y * mk, 1.5); o.rotation_euler = (Vector((mx + tx * mk, my + ty * mk, z * mk)) - o.location).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
# The fifteen places
inside, OWN = [], []
for k, (x, y, turn, size) in SITES.items():
    own = []; K = places.Kit(piles, (x, y), math.radians(turn), size, 0.18 if k != 'diaspora' else 0.9, own, rnd=random.Random(11))
    if k == 'community': K.lot = lambda *a, **q: None
    if k == 'sanctuary': continue
    places.ALL[k](K); inside += [(a_, pw * {'mercadito': 2.6, 'community': 1.5}.get(k, 1.0), c_, r_) for a_, pw, c_, r_ in own]; OWN += K.trees if k != 'community' else []; trees += [(q[0], q[1], q[2], q[3]) for q in K.trees] if k != 'community' else []
for at, power, c, r in inside + INNER:
    L = bpy.data.lights.new('in', 'POINT'); L.energy = power * opt['inside']; L.color = rgb(c)[:3]; L.shadow_soft_size = r; o = bpy.data.objects.new('in', L); o.location = at; sc.collection.objects.link(o)
# La Calzada, the street of the restaurants: small lamps hung across it, down to the lake
CAL = [(108, 24.5), (150, 23), (212, 20), (262, 20), (312, 26)]
def hung(a, b, za, zb, sag, many):
    for i in range(1, many):
        t = i / many; ball(piles['lamp'], (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, za + (zb - za) * t - sag * 4 * t * (1 - t)), .15, 5)
cal = LineString(CAL); n = int(cal.length / 8)
for i in range(n):
    q, r = cal.interpolate(i * 8), cal.interpolate(i * 8 + 8); s_ = 1 if i % 2 else -1; hung((q.x, q.y + 5.2 * s_), (r.x, r.y - 5.2 * s_), 5.6, 5.6, .8, 9)
    if i % 2 == 0: INNER.append(((q.x + 4, q.y, 4.6), 260, '#ffcf8f', .6))
    K = places.Kit(piles, (q.x + 3, q.y + 3.1 * s_), rnd.uniform(0, 3), 1.0, .05, INNER, rnd=rnd); c = rnd.choice(['#c8402c', '#2f7d5b', '#d98a26', '#f1e9d8'])
    for j in range(6): a0, a1 = j * math.pi / 3, (j + 1) * math.pi / 3; K.face('cloth', [(1.5 * math.cos(a0), 1.5 * math.sin(a0), 2.3), (1.5 * math.cos(a1), 1.5 * math.sin(a1), 2.3), (0, 0, 2.85)], c)
    K.tube(0, 0, 0, 2.85, .04, '#2a211a', 'wood', 5); K.tube(0, 0, .0, .75, .5, '#7a5230', 'wood', 10)
# Cars on their way, and carts with their horse beside the park, as there are
def car(x, y, way, c, moving=True):
    K = places.Kit(piles, (x, y), way, 1.15, .02, INNER, rnd=rnd); K.box(-2.1, -.85, .35, 2.1, .85, .95, c, 'car'); K.box(-1.2, -.78, .95, 1.0, .78, 1.5, c, 'car'); K.box(-1.1, -.8, 1.0, .9, .8, 1.4, '#22303a', 'pane'); K.wheels(-1.35, 1.35, -.8, .8, .33)
    for s_ in (-.6, .6): K.ball(2.12, s_, .68, .12, 'lamp', WHITE_, 6, 3); K.ball(-2.12, s_, .72, .10, 'sign', '#ff3a24', 6, 3)
    if moving: INNER.append((K.w((3.4, 0, .9)), 55, '#fff0d2', .25))
WHITE_ = '#ffffff'; far_ok = [(k_, l) for k_, l in p['roads'] if k_ in ('tertiary', 'minor', 'secondary') and l.length > 60]; cars = []
for _ in range(400):
    k_, l = rnd.choice(far_ok); t = rnd.uniform(8, l.length - 8); q, r = l.interpolate(t), l.interpolate(t + 1); d = dist((q.x, q.y))
    if d > 820 or any(math.dist((q.x, q.y), o) < 34 for o in cars) or len(cars) >= 60: continue
    w_ = math.atan2(r.y - q.y, r.x - q.x); cars.append((q.x, q.y)); car(q.x + 1.7 * math.sin(w_), q.y - 1.7 * math.cos(w_), w_, rnd.choice(['#d8d2c2', '#8a3326', '#2d4f6c', '#3a3a3a', '#c9a23a']))
# A fountain before the church, lit from inside
piles['stone'].box(-2.0, 50.0, .1, 6.6, 58.6, .2, rgb('#8b7f6c')); K = places.Kit(piles, (2.3, 54.3), 0, 1.15, .18, INNER, rnd=rnd); K.tube(0, 0, 0, .7, 3.2, '#a5977d', 'stone', 24); K.tube(0, 0, .6, .72, 2.9, '#0d5a55', 'pane', 24); K.tube(0, 0, .7, 1.9, .3, '#a5977d', 'stone', 10); K.tube(0, 0, 1.9, 2.05, 1.5, '#a5977d', 'stone', 18); K.ball(0, 0, 2.5, .34, 'fount', '#ffffff', 8, 5, 1.6); INNER.append((K.w((0, 0, 3.0)), 420, '#8ffbe2', .3))
# The obelisk of the square, north of the fountain
K = places.Kit(piles, (11, 92), 0, 1.25, .18, INNER, rnd=rnd); [K.box(-h, -h, z0, h, h, z1, '#efe7d6', 'trim') for h, z0, z1 in ((2.3, 0, .5), (1.8, .5, 1.0), (1.15, 1.0, 3.2), (1.35, 3.2, 3.5))]; ring = [(-.75, -.75), (.75, -.75), (.75, .75), (-.75, .75)]
for i in range(4): p0, p1 = ring[i], ring[(i + 1) % 4]; K.face('trim', [(*p0, 3.5), (*p1, 3.5), (p1[0] * .62, p1[1] * .62, 9.4), (p0[0] * .62, p0[1] * .62, 9.4)], '#efe7d6'); K.face('trim', [(p0[0] * .62, p0[1] * .62, 9.4), (p1[0] * .62, p1[1] * .62, 9.4), (0, 0, 10.2)], '#efe7d6')
for q in ((-3, -2.4), (3, -2.4), (0, 3.4)): INNER.append((K.w((*q, .7)), 130, '#ffe0b0', .3))
# The pier, and boats that came back
def pier(x, y, l, way):
    t = (math.cos(way), math.sin(way)); n = (-t[1], t[0]); f = lambda q: (x + t[0] * q[0] + n[0] * q[1], y + t[1] * q[0] + n[1] * q[1], q[2])
    piles['stone'].box(0, -2.4, -2.5, l, 2.4, .9, rgb('#8b7f6c'), f); piles['walk'].box(0, -2.4, .9, l, 2.4, 1.0, (1, 1, 1, 1), f)
    for i in range(int(l / 11) + 1):
        for side in (-2.1, 2.1): q = f((i * 11 + 2, side, 4.2)); lamps.append((q, 'park'))
shore = lambda y: max((q[0] for q in LineString([(200, y), (900, y)]).intersection(p['lake']).coords[:1]), default=340) if not LineString([(200, y), (900, y)]).intersection(p['lake']).is_empty else 340
for y, l, way in ((38, 85, 0.10), (-215, 60, -0.05)): pier(shore(y) - 2, y, l, way)
for x, y, turn, size in ((430, -110, .4, 1.0), (470, -260, 1.2, 1.3), (560, -90, 2.0, 1.1), (620, -420, .2, 1.6), (700, -240, 2.6, 1.4)):
    f = lambda q: (x + (q[0] * math.cos(turn) - q[1] * math.sin(turn)) * size, y + (q[0] * math.sin(turn) + q[1] * math.cos(turn)) * size, -1.5 + q[2] * size); piles['trim'].box(-4.5, -1.3, 0, 4.5, 1.3, 1.1, rgb('#d8d2c2'), f); piles['trim'].box(-2.5, -1, 1.1, 1.0, 1, 2.6, rgb('#e8dcc0'), f); piles['lit'].box(-2.3, -1.03, 1.5, .8, 1.03, 2.2, (1, 1, 1, 1), f); lamps.append((f((1.4, 0, 3.4)), 'boat'))
bulb = bpy.data.lights.new('street', 'POINT'); bulb.color = rgb('#ffc46e')[:3]; bulb.energy = opt['lamp']; bulb.shadow_soft_size = 0.22
small = bpy.data.lights.new('wall', 'POINT'); small.color = rgb('#ffca80')[:3]; small.energy = opt['lamp'] * 0.16; small.shadow_soft_size = 0.12
squarel = bpy.data.lights.new('square', 'POINT'); squarel.color = rgb('#ffcf96')[:3]; squarel.energy = opt['lamp'] * opt['square']; squarel.shadow_soft_size = 0.2
parkl = bpy.data.lights.new('park', 'POINT'); parkl.color = rgb('#ffcf96')[:3]; parkl.energy = opt['lamp'] * 0.45; parkl.shadow_soft_size = 0.2
kept, cells = [], {}
for q, kind in lamps:
    c = (int(q[0] // 8), int(q[1] // 8)); near_ = [o for i in (-1, 0, 1) for j in (-1, 0, 1) for o in cells.get((c[0] + i, c[1] + j), ())]
    if kind == 'street' and any(math.dist(q[:2], o[:2]) < 11 for o in near_): continue
    cells.setdefault(c, []).append(q); kept.append((q, kind))
lamps = kept
for (x, y, z), kind in lamps:
    o = bpy.data.objects.new('l', {'street': bulb, 'wall': small, 'park': parkl, 'plaza': squarel, 'boat': parkl}[kind]); o.location = (x, y, z); sc.collection.objects.link(o)
    ball(piles['lamp'], (x, y, z + 0.25), 0.16 if kind != 'wall' else 0.10, 6)
    if kind not in ('wall', 'boat'): piles['iron'].box(x - .05, y - .05, 0, x + .05, y + .05, z + .1)
# Trees
kinds = {'palm': [green.palm(f'palm{i}', M, rnd, h=rnd.uniform(8, 11)) for i in range(3)], 'leaf': [green.tree(f'tree{i}', M, rnd) for i in range(4)]}
coast = p['coast']
for i in range(int(coast.length / 13)):
    q = coast.interpolate(i * 13 + 4)
    if dist((q.x, q.y)) < 1100: trees.append((q.x + rnd.uniform(4, 9), q.y, rnd.uniform(.8, 1.1), 'palm'))
near_taken = TAKEN.buffer(1.5); mine = {(round(q[0], 2), round(q[1], 2)) for q in trees if TAKEN.contains(Point(q[:2]))}
for x, y, s, k in trees:
    if near_taken.contains(Point(x, y)) and not any(math.dist((x, y), q[:2]) < .1 for q in OWN): continue
    if p['lake'].contains(Point(x, y)): continue
    green.plant(rnd.choice(kinds[k]), (x, y), s, rnd.uniform(0, 6.28), 0.15)
fields = Polygon([(-700, -900), (700, -900), (1500, -2500), (-1800, -2500)]).difference(p['lake'].buffer(20)).difference(box(-700, -800, 700, 600))
for _ in range(5200):
    q = Point(rnd.uniform(-1700, 1500), rnd.uniform(-2500, -700))
    if fields.contains(q): green.plant(rnd.choice(kinds['leaf']), (q.x, q.y), rnd.uniform(1.0, 2.2), rnd.uniform(0, 6.28), 0)
for kind, l in PL_FAR:
    for i in range(int(l.length / 42)):
        q = l.interpolate(i * 42 + rnd.uniform(0, 20)); d = dist((q.x, q.y))
        if opt['far'] - 30 < d < 3600: r = d * 0.0011; c = (q.x + rnd.uniform(-9, 9), q.y + rnd.uniform(-9, 9), 7 + r); ball(piles['farlight'], c, r * rnd.uniform(.5, 1.0), 6)
for k, x in piles.items(): x.build(smooth=k in ('dome',))
say('built')

# ── Sky, camera, and the picture ───────────────────────────────────────
w = bpy.data.worlds.new('night'); sc.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; bg.inputs[1].default_value = opt['sky']
tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'], sp.inputs[0]); cr = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(sp.outputs[2], cr.inputs[0]); e = cr.color_ramp.elements
e[0].position, e[0].color = 0.0, rgb('#10484f'); e[1].position, e[1].color = 1.0, rgb('#04141a')
for at, c in ((0.05, '#0c343b'), (0.15, '#071f26'), (0.35, '#04151b')): x = e.new(at); x.color = rgb(c)
nt.links.new(cr.outputs[0], bg.inputs[0])
moon = bpy.data.lights.new('moon', 'SUN'); moon.energy = opt.get('moon', 0.5); moon.angle = 0.02; moon.color = rgb('#9fd8e6')[:3]; o = bpy.data.objects.new('moon', moon); o.rotation_euler = Vector((-math.sin(math.radians(opt['maz'])) * math.cos(math.radians(opt['mel'])), -math.cos(math.radians(opt['maz'])) * math.cos(math.radians(opt['mel'])), -math.sin(math.radians(opt['mel'])))).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
grd = bpy.data.collections.new('ground'); bpy.data.objects['moon'].light_linking.receiver_collection = grd
for n in ('street', 'walk', 'plaza', 'land', 'lake'):
    if n in bpy.data.objects: grd.objects.link(bpy.data.objects[n])
for c in grd.collection_objects: c.light_linking.link_state = 'EXCLUDE'
only = bpy.data.collections.new('water only'); only.objects.link(bpy.data.objects['lake']); a, e = math.radians(opt['gaz']), math.radians(7.5)
# The low moon on the lake: its path, and around it a wider and much fainter light, as the haze over the water gives
for power, wide in ((1.0, .06), (.55, .42)):
    lo = bpy.data.lights.new('glint', 'SUN'); lo.energy = opt['glint'] * power; lo.angle = wide; lo.color = rgb('#a8f0e8')[:3]; o = bpy.data.objects.new('moonlow', lo); o.rotation_euler = Vector((-math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), -math.sin(e))).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
    o.light_linking.receiver_collection = only; o.light_linking.blocker_collection = only
fl = bpy.data.lights.new('fill', 'SUN'); fl.energy = 0.075; fl.angle = 1.2; fl.color = rgb('#6fc3cc')[:3]; o = bpy.data.objects.new('fill', fl); o.rotation_euler = Vector((0.25, -0.35, -0.9)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
cam = bpy.data.cameras.new('c'); cam.sensor_fit = 'HORIZONTAL'; cam.angle = math.radians(opt['lens']); cam.clip_end = 40000; cam.shift_y = opt['shift']; co = bpy.data.objects.new('c', cam); co.location = cam_at; co.rotation_euler = (Vector((opt['tx'], opt['ty'], opt['tz'])) - cam_at).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(co); sc.camera = co
sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'CPU'; cy.samples = SPP; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.use_light_tree = True; cy.max_bounces = 5; cy.diffuse_bounces = 2; cy.glossy_bounces = 2; cy.transparent_max_bounces = 6; cy.sample_clamp_indirect = 4; cy.sample_clamp_direct = 0; cy.caustics_reflective = False; cy.caustics_refractive = False
sc.render.resolution_x, sc.render.resolution_y = W, H; sc.render.resolution_percentage = 100; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = float(opt.get('ev', 0) or 0)
if opt.get('ask'):
    dg = bpy.context.evaluated_depsgraph_get(); fr = cam.view_frame(scene=sc); mw = co.matrix_world
    for q in str(opt['ask']).split(';'):
        x, y = (float(v) for v in q.split(',')); tr, br, bl_, tl = fr; d = tl + (tr - tl) * x + (bl_ - tl) * y; d = (mw.to_3x3() @ d).normalized(); at = cam_at.copy(); line = []
        for _ in range(4):
            hit, loc, nor, idx, ob, _m = sc.ray_cast(dg, at, d)
            if not hit: break
            line.append((ob.name, [round(v, 1) for v in loc])); at = loc + d * .05
        print(q, line)
    sys.exit()
if opt.get('place'):
    k = opt['place']; x, y, turn, size = SITES[k]; a_, b_ = SIZE.get(k, (13, 10)); a_, b_ = (a_ or 9), (b_ or 9); r0 = math.hypot(a_, b_) * size
    for o_ in list(sc.objects):
        if o_.type == 'LIGHT': bpy.data.objects.remove(o_)
    for m_ in bpy.data.materials:
        for n_ in (m_.node_tree.nodes if m_.use_nodes else ()):
            if n_.type == 'EMISSION':
                for l_ in list(n_.inputs[1].links): m_.node_tree.links.remove(l_)
                n_.inputs[1].default_value = 0
    sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0
    L = bpy.data.lights.new('one', 'SPOT'); L.energy = 5.2e6 * (size ** 2) / 2; L.spot_size = 2 * math.atan(r0 * 1.05 / 160); L.spot_blend = .85; L.shadow_soft_size = 3.0; o_ = bpy.data.objects.new('one', L); o_.location = (x, y, 160); sc.collection.objects.link(o_)
    ring = glow('ring', '#ffffff', 5.0); v, f = [], []
    for i in range(96):
        t = 6.28318 * i / 96
        for rr in (r0 * 0.97, r0 * 0.97 + .55 * size): v.append((x + rr * math.cos(t), y + rr * math.sin(t), .55))
    f = [(2 * i, 2 * ((i + 1) % 96), 2 * ((i + 1) % 96) + 1, 2 * i + 1) for i in range(96)]; mesh('ring', v, f, ring)
    fr = cam.view_frame(scene=sc); import bpy_extras.object_utils as bo; bpy.context.view_layer.update(); qs = [bo.world_to_camera_view(sc, co, Vector((x + r0 * 1.5 * math.cos(t), y + r0 * 1.5 * math.sin(t), z_))) for t in [i * .3927 for i in range(16)] for z_ in (0, tall(k))]
    x0, x1, y0, y1 = max(0, min(q.x for q in qs)), min(1, max(q.x for q in qs)), max(0, 1 - max(q.y for q in qs)), min(1, 1 - min(q.y for q in qs)); opt['crop'] = f'{x0},{x1},{y0},{y1}'; print('BOX', k, round(x0, 5), round(x1, 5), round(y0, 5), round(y1, 5))
    cy.diffuse_bounces = 1
if opt.get('flat'):
    # What is water, what the wind moves, and where the windows are: red, green and blue.
    for m_ in bpy.data.materials:
        t = m_.node_tree; c_ = {'water': (1, 0, 0, 1), 'palm': (0, 1, 0, 1), 'leaf': (0, 1, 0, 1), 'cloth': (0, .5, 0, 1), 'lit': (0, 0, 1, 1), 'church_lit': (0, 0, 1, 1), 'bell': (0, 0, 1, 1)}.get(m_.name, (0, 0, 0, 1)); out_ = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'); e_ = t.nodes.new('ShaderNodeEmission'); e_.inputs[0].default_value = c_; t.links.new(e_.outputs[0], out_.inputs[0])
    sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0
    for o_ in list(sc.objects):
        if o_.type == 'LIGHT': bpy.data.objects.remove(o_)
if opt.get('tile'):
    i, nx, ny = (int(v) for v in str(opt['tile']).split(',')); tx_, ty_ = i % nx, i // nx; opt['crop'] = f'{tx_ / nx},{(tx_ + 1) / nx},{ty_ / ny},{(ty_ + 1) / ny}'
if opt.get('crop'):
    x0, x1, y0, y1 = (float(v) for v in str(opt['crop']).split(',')); r = sc.render; r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0, x1, 1 - y1, 1 - y0
DAY = ('este', 'alto', 'oeste')
if opt.get('day'):
    # By day: the lamps are out, a window is dark glass, and the lines over the mountains are the mountains. One sky, and three suns in a
    # layer each: of the morning, of noon and of the afternoon, as they are in June, when here the sun goes by the north. The page weighs
    # them by the hour, and that is how the shadows move (platform/src/ui/ciudad/engine.ts).
    for o_ in list(sc.objects):
        if o_.type == 'LIGHT' or o_.name in ('mint_far', 'farlight'): bpy.data.objects.remove(o_)
    for k_, c_, r_ in (('lit', '#141a1f', .12), ('church_lit', '#171c20', .14), ('bell', '#14110d', .6), ('lamp', '#d9cfae', .5), ('lamp_soft', '#e6dab8', .5), ('mint', '#2f8f80', .5), ('fount', '#a9d8d2', .1)):
        t_ = M[k_].node_tree; b_ = t_.nodes.new('ShaderNodeBsdfPrincipled'); b_.inputs['Base Color'].default_value = rgb(c_); b_.inputs['Roughness'].default_value = r_; t_.links.new(b_.outputs[0], next(n_ for n_ in t_.nodes if n_.type == 'OUTPUT_MATERIAL').inputs[0])
    t_ = M['sign'].node_tree; b_ = t_.nodes.new('ShaderNodeBsdfPrincipled'); v_ = t_.nodes.new('ShaderNodeVertexColor'); v_.layer_name = 'paint'; t_.links.new(v_.outputs[0], b_.inputs['Base Color']); t_.links.new(b_.outputs[0], next(n_ for n_ in t_.nodes if n_.type == 'OUTPUT_MATERIAL').inputs[0])
    # The land is green: fields of every colour with their hedges below, and on the volcano the cloud forest, darker as it goes up
    m = N('campo'); q = m.pos(); z = m.split(q)[2]; big, mid, fine = m.noise(q, .0011, 5, .6), m.noise(q, .0052, 6, .62), m.noise(q, .035, 5, .62)
    cells = m.add('ShaderNodeTexVoronoi', feature='F1'); cells.inputs['Scale'].default_value = .0052; m.link(q, cells.inputs['Vector']); edge = m.add('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); edge.inputs['Scale'].default_value = .0052; m.link(q, edge.inputs['Vector'])
    one, two, _ = m.split(cells.outputs['Color']); c = m.mix(one, rgb('#4f6b2f'), rgb('#8a9150')); c = m.mix(m.ramp(two, .62, .68), c, rgb('#a58d58')); c = m.mix(m.ramp(two, .30, .26), c, rgb('#35522a')); c = m.mix(m.ramp(edge.outputs['Distance'], .05, .0), c, rgb('#27401f'))
    c = m.mix(m.ramp(mid, .47, .6), c, rgb('#2c4a24')); c = m.mix(m.ramp(z, 90, 380), c, rgb('#315433')); c = m.mix(m.ramp(z, 600, 1150), c, rgb('#27482f')); c = m.mix(m.ramp(fine, .45, .75, 0, .45), c, rgb('#1f3a1c'))
    m.set(color=c, rough=.95, spec=.05)
    # Seen this low, a plain with false hollows turns black: only what goes up has them, with the ravines of the volcano
    for n_, hollow in (('land', False), ('mountain', True)):
        o_ = bpy.data.objects.get(n_); mt = m.m.copy() if hollow else m.m
        if hollow:
            T = mt.node_tree; pb = next(x for x in T.nodes if x.type == 'BSDF_PRINCIPLED'); g_ = T.nodes.new('ShaderNodeNewGeometry'); nz = T.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = .0062; nz.inputs['Detail'].default_value = 7; nz.inputs['Roughness'].default_value = .62; T.links.new(g_.outputs['Position'], nz.inputs['Vector'])
            sz = T.nodes.new('ShaderNodeSeparateXYZ'); T.links.new(g_.outputs['Position'], sz.inputs[0]); mr = T.nodes.new('ShaderNodeMapRange'); T.links.new(sz.outputs[2], mr.inputs[0]); [setattr(mr.inputs[i + 1], 'default_value', v) for i, v in enumerate((120, 480, 0, 1))]; mr.clamp = True
            bp = T.nodes.new('ShaderNodeBump'); bp.inputs['Distance'].default_value = 60.; T.links.new(mr.outputs[0], bp.inputs['Strength']); T.links.new(nz.outputs[0], bp.inputs['Height']); T.links.new(bp.outputs[0], pb.inputs['Normal'])
        if o_: o_.data.materials.clear(); o_.data.materials.append(mt)
    # Inside each block, behind the houses, there are yards: earth, grass and the shade of a mango
    y = N('patio'); q = y.pos(); c = y.mix(y.ramp(y.noise(q, .06, 5, .6), .42, .6), rgb('#94805b'), rgb('#6f8440')); c = y.mix(y.ramp(y.noise(q, .4, 5, .65), .45, .8, 0, .6), c, rgb('#4b4a2b')); y.set(color=c, rough=.95, spec=.1)
    yard = Pile('patio', y.m)
    for b_ in bl: fill(yard, b_.buffer(-1.2), .06)
    yard.build()
    # The lawns of the park, worn where people cut across them
    y = N('cesped'); q = y.pos(); c = y.mix(y.ramp(y.noise(q, .09, 6, .62), .4, .62), rgb('#5d7f38'), rgb('#7d9148')); c = y.mix(y.ramp(y.noise(q, .7, 5, .65), .5, .8, 0, .55), c, rgb('#4a6a2c')); c = y.mix(y.ramp(y.noise(q, .16, 5, .7), .64, .74), c, rgb('#9a8660')); y.set(color=c, rough=.95, spec=.1)
    if 'grass' in bpy.data.objects: bpy.data.objects['grass'].data.materials.clear(); bpy.data.objects['grass'].data.materials.append(y.m)
    # Leaves that the sun goes through, as green as they are; at night they were only shapes
    for k_, (a_, b_) in dict(leaf=('#3f6b27', '#6d8f3a'), palm=('#4f7a2c', '#7d9a44')).items():
        for n_ in M[k_].node_tree.nodes:
            if n_.type == 'MIX' and n_.blend_type == 'MIX': n_.inputs[6].default_value, n_.inputs[7].default_value = rgb(a_), rgb(b_)
    # The light of the sky is white here, and the same from everywhere: what colour it has at each hour, the page says
    for l_ in list(bg.inputs[0].links): nt.links.remove(l_)
    bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = 1.0
    for k_, az, el in (('este', 66, 33), ('alto', 8, 74), ('oeste', 286, 31)):
        s_ = bpy.data.lights.new(k_, 'SUN'); s_.energy = 4.0; s_.angle = .012; o_ = bpy.data.objects.new(k_, s_); a_, e_ = math.radians(az), math.radians(el); o_.rotation_euler = Vector((-math.sin(a_) * math.cos(e_), -math.cos(a_) * math.cos(e_), -math.sin(e_))).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o_)
    cy.max_bounces = 4
# Each kind of light in a layer of its own, so that it can be weighed afterwards, and moved on the page.
vl = sc.view_layers[0]
for g in ('sky', *DAY) if opt.get('day') else ('street', 'windows', 'church', 'mint', 'moon', 'glint', 'fill', 'sky'): vl.lightgroups.add(name=g)
OF = dict(fount='mint', lamp_soft='windows', sign='windows', lit='windows', church_lit='windows', bell='windows', lamp='street', farlight='street', mint='mint', mint_far='mint')
for o in sc.objects:
    if opt.get('day'): o.lightgroup = o.name if o.name in DAY else ''; continue
    if o.type == 'LIGHT': o.lightgroup = {'moon': 'moon', 'glint': 'glint', 'fill': 'fill', 'flood': 'church', 'in': 'windows'}.get(o.data.name.split('.')[0], 'street')
    elif o.name in OF: o.lightgroup = OF[o.name]
w.lightgroup = 'sky'; vl.use_pass_z = True; vl.cycles.denoising_store_passes = True
if out.endswith('.exr'):
    cy.use_denoising = False; im = sc.render.image_settings
    if hasattr(im, 'media_type'): im.media_type = 'MULTI_LAYER_IMAGE'
    im.file_format = 'OPEN_EXR_MULTILAYER'; im.color_depth = '16'; im.exr_codec = 'DWAA' if False else 'ZIP'
else: sc.render.image_settings.file_format = 'PNG'
sc.render.filepath = out; say('render'); bpy.ops.render.render(write_still=True); say('done')
