"""The streets along which a light passes: real ones, as they are seen in the picture (fractions of it), with how far each corner is.
`python streets.py <points.json>`, with the points that city.py says of each place"""
import sys, json, math, numpy as np
import plan
from shapely.ops import linemerge, unary_union
from shapely.geometry import LineString, Point
cam = np.array([-120., 215., 150.]); tgt = np.array([84., -41., 40.]); F = 0.5 / math.tan(math.radians(42)); R = 3840 / 2726
f = tgt - cam; f /= np.linalg.norm(f); r = np.cross(f, [0, 0, 1]); r /= np.linalg.norm(r); u = np.cross(r, f)
def see(p):
    d = np.array(p, float) - cam; z = d @ f
    return (0.5 + (d @ r) / z * F, 0.5 - (d @ u) / z * F * R, float(z), z)
pts = json.load(open(sys.argv[1]))
for k, s in dict(mercadito=(37, 121), work=(186, -58), services=(44, -152), barrio=(-20, -420)).items(): print(k, [round(v, 4) for v in see((*s, 0))], pts[k][0])
P = plan.make(); roads = [g for _, g in P['roads']]
m = linemerge(unary_union([LineString([(round(x, 1), round(y, 1)) for x, y in g.coords]) for g in roads])); segs = list(getattr(m, 'geoms', [m])); print(len(segs))
# Joined into long streets: from each piece, straight on at every corner.
ends = {}
for i, g in enumerate(segs):
    for e in (0, -1): ends.setdefault(tuple(g.coords[e]), []).append((i, e))
def walk(i, e, used):
    out = []; at = segs[i].coords[e]; c = list(segs[i].coords); prev = c[-2] if e == -1 else c[1]
    while True:
        v = np.array(at) - np.array(prev); v /= np.linalg.norm(v) + 1e-9; best = None
        for j, je in ends[tuple(at)]:
            if j in used: continue
            q = list(segs[j].coords); q = q if je == 0 else q[::-1]; w = np.array(q[1]) - np.array(q[0]); w /= np.linalg.norm(w) + 1e-9; a = float(v @ w)
            if a > 0.94 and (best is None or a > best[0]): best = (a, j, q)
        if not best: return out
        used.add(best[1]); out += best[2][1:]; prev, at = best[2][-2], best[2][-1]
done = set(); longs = []
for i in sorted(range(len(segs)), key=lambda i: -segs[i].length):
    if i in done: continue
    used = {i}; c = list(segs[i].coords); c = c + walk(i, -1, used); c = walk(i, 0, used)[::-1] + c; done |= used; longs.append(LineString(c))
def visible(l):
    out = []; run = []
    for p in l.segmentize(14).coords:
        x, y, far, z = see((*p, 0.6)); ok = z > 60 and -0.02 < x < 1.02 and 0.2 < y < 1.0 and far < 1500
        if ok: run.append((x, y, far))
        elif run: out.append(run); run = []
    if run: out.append(run)
    return out
cand = []
for l in longs:
    for run in visible(l):
        a = np.array(run); length = float(np.hypot(np.diff(a[:, 0]) * R, np.diff(a[:, 1])).sum())
        if length > 0.16: cand.append((length, run, l.distance(Point(0, 0))))
cand.sort(key=lambda c: -c[0]); print([(round(c[0], 2), round(c[2]), len(c[1]), round(c[1][0][2]), round(c[1][-1][2])) for c in cand[:26]])

def thin(run, tol=0.0016):
    a = np.array(run); q = np.c_[a[:, 0] * R, a[:, 1]]; keep = {0, len(a) - 1}
    def go(i, j):
        if j <= i + 1: return
        v = q[j] - q[i]; n = np.array([-v[1], v[0]]) / (np.linalg.norm(v) + 1e-9); d = np.abs((q[i + 1:j] - q[i]) @ n); k = int(d.argmax())
        if d[k] > tol: keep.add(i + 1 + k); go(i, i + 1 + k); go(i + 1 + k, j)
    go(0, len(a) - 1); 
    # The depth changes fast near whoever looks: some more corners there.
    idx = sorted(keep); more = set(idx)
    for i, j in zip(idx, idx[1:]):
        if abs(a[i][2] - a[j][2]) > 90 and j - i > 3: more |= set(np.linspace(i, j, 2 + int(min(4, abs(a[i][2] - a[j][2]) // 90))).astype(int).tolist())
    return [[round(float(x) * 1000), round(float(y) * 1000), round(float(z))] for x, y, z in a[sorted(more)]]
pick = [0, 1, 4, 6, 7, 8, 10, 12, 14]; out = [thin(cand[i][1]) for i in pick]; print([len(o) for o in out], sum(len(o) for o in out)); json.dump(out, open('streets.json', 'w'))
print(json.dumps(out, separators=(',', ':')))
