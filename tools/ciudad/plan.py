"""The plan of the city: the real streets, blocks and shore of the centre of Granada (OpenStreetMap), with the distance to the
lake made shorter, as on the maps that are drawn for visitors. Metres; x is east, y is north, and the origin is the corner of
the park in front of the cathedral."""
import gzip, json, math, os
import numpy as np
from shapely.geometry import LineString, Polygon, Point, MultiPolygon, box
from shapely.ops import unary_union, polygonize, substring
from shapely import affinity

HERE = os.path.dirname(os.path.abspath(__file__))
GEO = os.path.join(HERE, 'geo', 'granada.json.gz')
A, B, K = 150.0, 1230.0, 0.132          # between A and B the town is pressed together; the shore keeps its shape
BEYOND = 0.45

def wx(x):
    if x <= A: return x
    if x <= B: return A + (x - A) * K
    return A + (B - A) * K + (x - B) * BEYOND
def warp(p): return (wx(p[0]), p[1])
def dense(line, step=12): return list(line.segmentize(step).coords)

WIDE = {'trunk': 9.5, 'secondary': 9.0, 'tertiary': 8.0, 'minor': 7.0, 'pedestrian': 9.0, 'service': 5.0, 'footway': 3.0}

def lines(d):
    out = []
    for f in d['road']:
        c = f['p'].get('class'); s = f['p'].get('subclass')
        kind = 'pedestrian' if c == 'path' and s == 'pedestrian' else c
        if kind not in ('trunk', 'secondary', 'tertiary', 'minor', 'pedestrian'): continue
        for l in ([f['c']] if f['t'] == 'LineString' else f['c'] if f['t'] == 'MultiLineString' else []):
            if len(l) > 1: out.append((kind, LineString(l)))
    return out

def parts(g): return list(getattr(g, 'geoms', [g]))
def polys(f): return [f['c']] if f['t'] == 'Polygon' else f['c'] if f['t'] == 'MultiPolygon' else []

def make(box_near=(-900, -1500, 1000, 700)):
    d = json.load(gzip.open(GEO, 'rt'))
    # The lake: its real edge, pressed with the rest.
    water = []
    for f in d['water']:
        if f['p'].get('class') not in ('lake', 'ocean', None, 'river') and f['p'].get('class') != 'lake': continue
        for p in polys(f):
            r = Polygon([warp(q) for q in dense(LineString(p[0]), 20)], [[warp(q) for q in h] for h in p[1:] if len(h) > 3]).buffer(0) if len(p[0]) > 3 else Polygon()
            if r.area > 4000: water.append(r)
    lake = unary_union(water).buffer(3).buffer(-3)
    shore = lake
    roads = []
    for kind, l in lines(d):
        pts = dense(l)
        # In the pressed band only the streets that go to the lake are kept: the others would stand one against the other.
        part = []
        for a, b in zip(pts, pts[1:]):
            mid = (a[0] + b[0]) / 2
            across = abs(b[1] - a[1]) > abs(b[0] - a[0]) * 0.9
            if A + 8 < mid < B and across: continue
            part.append((warp(a), warp(b)))
        run = []
        for a, b in part:
            if run and math.dist(run[-1], a) < 1e-6: run.append(b)
            else:
                if len(run) > 1: roads.append((kind, LineString(run)))
                run = [a, b]
        if len(run) > 1: roads.append((kind, LineString(run)))
    land = box(*box_near).difference(lake)
    roads = [(k, g) for k, r in roads for g in parts(r.intersection(land)) if g.geom_type == 'LineString' and g.length > 4]
    # Two streets across the pressed band, and the one of the shore.
    edge = lake.buffer(24)
    coast = max(parts(edge.boundary.intersection(box(150, -1500, 1000, 620))), key=lambda g: g.length)
    roads.append(('tertiary', coast))
    for x in (212.0,): roads += [('minor', g) for g in parts(LineString([(x, -640), (x + 6, 560)]).intersection(land))]
    return dict(lake=lake, roads=roads, land=land, coast=coast, d=d)

def blocks(plan, zone):
    """What is left between the streets."""
    net = unary_union([g for _, g in plan['roads']] + [zone.boundary])
    out = []
    for p in polygonize(net):
        q = p.difference(unary_union([g.buffer(WIDE[k] / 2 + 1.6, cap_style=2, join_style=2) for k, g in plan['roads'] if g.distance(p) < 1])).difference(plan['lake'].buffer(8))
        for g in parts(q):
            g = g.buffer(-0.5, join_style=2).buffer(0.5, join_style=2).simplify(0.6)
            if g.geom_type == 'Polygon' and g.area > 160: out.append(g)
    return out

