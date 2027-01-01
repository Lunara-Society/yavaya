"""Palms and trees. One of each kind is made, and planted many times."""
import math, random
import numpy as np
import bpy
from kit import Pile

def palm(name, mats, rnd, h=9.0, fronds=22, leaves=24):
    bark, leaf = Pile(name + '-bark', mats['bark']), Pile(name, mats['palm'])
    lean = rnd.uniform(-0.5, 0.5), rnd.uniform(-0.5, 0.5)
    def mid(t): return (lean[0] * t * t, lean[1] * t * t, h * t)
    n = 9; rings = 12
    for j in range(rings):
        for i in range(n):
            q = []
            for jj, ii in ((j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i)):
                t = jj / rings; r = 0.24 * (1 - 0.42 * t) + (0.16 * (1 - t * 8) if t < 0.125 else 0); c = mid(t); a = 2 * math.pi * ii / n; q.append((c[0] + r * math.cos(a), c[1] + r * math.sin(a), c[2]))
            bark.quad(*q, (1, 1, 1, 1))
    top = mid(1)
    for f in range(fronds):
        az = f * 2.39996 + rnd.uniform(-.15, .15); age = f / fronds; lift = 1.15 - 1.75 * age; L = rnd.uniform(3.0, 3.9) * (0.8 + 0.35 * math.sin(math.pi * min(1, age + .25)))
        d = (math.cos(az), math.sin(az)); side = (-d[1], d[0]); pts = []; p = [0, 0]; ang = lift
        for s in range(13): pts.append((top[0] + d[0] * p[0], top[1] + d[1] * p[0], top[2] + p[1])); p[0] += L / 12 * math.cos(ang); p[1] += L / 12 * math.sin(ang); ang -= 0.19 + 0.05 * s / 12
        shade = rnd.uniform(0.6, 1.15); col = (shade, shade, shade, 1)
        for s in range(leaves):
            t = 0.10 + 0.9 * s / (leaves - 1); k = t * 12; i = min(11, int(k)); a = tuple(x + (y - x) * (k - i) for x, y in zip(pts[i], pts[i + 1])); along = tuple(y - x for x, y in zip(pts[i], pts[i + 1])); l = math.sqrt(sum(x * x for x in along)) or 1; along = tuple(x / l for x in along)
            len_ = 0.95 * math.sin(math.pi * min(1, t * 0.92 + 0.10)) ** 0.7 + 0.12
            for sg in (-1, 1):
                dr = tuple(side[m] * sg * 0.82 if m < 2 else -0.34 for m in range(3)); tip = tuple(a[m] + (dr[m] + along[m] * 0.55) * len_ + (-0.10 * len_ if m == 2 else 0) for m in range(3)); w = 0.055
                leaf.face([tuple(a[m] - along[m] * w for m in range(3)), tuple(a[m] + along[m] * w for m in range(3)), tip], None, col)
    a, b = bark.build(True), leaf.build()
    return join(name, a, b)

def tree(name, mats, rnd, h=8.5, spread=4.2, many=1500):
    bark, leaf = Pile(name + '-bark', mats['bark']), Pile(name, mats['leaf'])
    def limb(a, b, r0, r1, n=7):
        d = np.subtract(b, a); d = d / np.linalg.norm(d); x = np.cross(d, (0.3, 0.9, 0.1)); x /= np.linalg.norm(x); y = np.cross(d, x)
        for i in range(n):
            t0, t1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
            bark.quad(*[tuple(np.asarray(c) + r * (x * math.cos(t) + y * math.sin(t))) for c, r, t in ((a, r0, t0), (a, r0, t1), (b, r1, t1), (b, r1, t0))])
    fork = (rnd.uniform(-.3, .3), rnd.uniform(-.3, .3), h * 0.34); limb((0, 0, 0), fork, 0.34, 0.24); clumps = []
    for i in range(7):
        a = i * 0.9 + rnd.uniform(-.3, .3); r = spread * rnd.uniform(0.35, 0.72); c = (math.cos(a) * r, math.sin(a) * r, h * rnd.uniform(0.58, 0.84)); limb(fork, c, 0.15, 0.04, 5); clumps.append((c, spread * rnd.uniform(0.36, 0.55)))
    clumps.append(((0, 0, h * 0.86), spread * 0.5))
    for i in range(many):
        c, r = clumps[i % len(clumps)]; u = np.array([rnd.gauss(0, 1) for _ in range(3)]); u /= np.linalg.norm(u); u[2] *= 0.72; p = np.asarray(c) + u * r * rnd.uniform(0.72, 1.05)
        nrm = u + np.array([rnd.gauss(0, .5) for _ in range(3)]); nrm /= np.linalg.norm(nrm); x = np.cross(nrm, (rnd.random(), rnd.random(), 0.2)); x /= np.linalg.norm(x); y = np.cross(nrm, x); s = rnd.uniform(0.20, 0.40); k = rnd.uniform(0.55, 1.2)
        leaf.face([tuple(p - x * s), tuple(p - y * s * .55), tuple(p + x * s), tuple(p + y * s * .55)], None, (k, k, k, 1))
    return join(name, bark.build(True), leaf.build())

def join(name, *obs):
    """Everything of one plant in one mesh, out of the way: only its copies are seen."""
    for o in bpy.context.selected_objects: o.select_set(False)
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    with bpy.context.temp_override(active_object=obs[0], selected_editable_objects=list(obs), selected_objects=list(obs)): bpy.ops.object.join()
    o = obs[0]; o.name = name; me = o.data; bpy.data.objects.remove(o); return me

def plant(me, at, size, turn, z=0.0):
    o = bpy.data.objects.new(me.name, me); o.location = (at[0], at[1], z); o.scale = (size,) * 3; o.rotation_euler = (0, 0, turn); bpy.context.scene.collection.objects.link(o); return o
