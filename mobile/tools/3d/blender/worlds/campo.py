"""
Campo (AX-D085): Nicaragua, Ometepe, tomorrow. The hero is the island itself: the twin volcanoes
rising from Lake Nicaragua along the back, Concepción tall and near-perfectly conical, ridged by
its gullies, bare ash at the top and forest at the foot, and Maderas lower and rounder, forested
to its crater lagoon, the two joined by their isthmus. In front, a prosperous finca: coffee on
stone terraces stepping up towards the lake, rows of maize turning gold, a grove of plantains,
the finca house under red tiles with its veranda and hammock, a timber barn, an irrigation pond
with a solar pump, a field of solar panels and a wind turbine turning. A painted ox cart comes
home along the field track with its oxen and farmer; a crop drone circles over the fields and
the island launch rocks at the dock.
Run: python campo.py -- <out folder> [--no-render]
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from wkit import (BASALT, FOREST, GLASS_DARK, GRAPHITE, LEAF, LEAF_LIGHT, LIT, MOSS, ROOF, SAND, SOLAR,
                  STEEL, STONE, STUCCO, TAU, TERRACOTTA, TEXTILE, WATER, WATER_DEEP, WHITE, WOOD,
                  WOOD_DARK, run)

import bpy  # wkit has already set Blender up; we only need it to build our own meshes
from mathutils import Vector

ACCENT = "#DDE07A"        # the world's accent: ripening maize
FIELD = "#7c9450"
BORDER = "#86a058"
SOIL = "#6e5236"
SOIL_DARK = "#5a412b"
TRACK = "#b49a6c"
COFFEE = ("#2c4f2a", "#36602f")
MAIZE = "#8ea548"
PLANTAIN = ("#5e9a3e", "#78ad4a")
ASH = "#6b625a"
SCRUB = "#7a7656"
CLOUD_FOREST = "#2f5a34"
OX = ("#e6ddca", "#d3c6ad")


# --- small geometry helpers this world needs ---------------------------------------------------
def bar(k, p, q, r, colour, seg=5, r2=None, part="body", lit=False):
    """A round bar from point p to point q (stems, shafts, horns, legs)."""
    p, q = Vector(p), Vector(q)
    d = q - p
    e = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_euler()
    m = (p + q) / 2
    return k.cyl(r, d.length, (m.x, m.y, m.z - d.length / 2), colour, seg=seg, r2=r2, part=part, lit=lit,
                 rx=e.x, ry=e.y, rz=e.z)


def egg(k, r, centre, colour, scale=(1, 1, 1), rz=0.0, seg=8, rings=4, part="body"):
    """A rounded body, scaled and then turned to face rz."""
    ob = k.ball(r, centre, colour, seg=seg, rings=rings, scale=scale, part=part)
    ob.rotation_euler = (0, 0, rz)
    return ob


def mesh(k, verts, faces, colour, part="body", lit=False, solid=0.0):
    """A mesh from raw vertices and faces, optionally given thickness."""
    me = bpy.data.meshes.new("m")
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    ob = bpy.data.objects.new("m", me)
    bpy.context.collection.objects.link(ob)
    if solid:
        m = ob.modifiers.new("s", "SOLIDIFY")
        m.thickness, m.offset = solid, 0.0
    return k.keep(ob, colour, part, lit)


def lathe(k, rings, at, colour, seg=24, cap=True, part="body"):
    """A surface of revolution from rings of (radius, height, ridge): `ridge` pushes alternate
    vertices in and out, carving the gullies of a volcano's flank."""
    x, y, z = at
    verts, faces = [], []
    for r, h, ridge in rings:
        for j in range(seg):
            a = j * TAU / seg
            rr = r * (1 + ridge * (1 if j % 2 else -1))
            verts.append((x + rr * math.cos(a), y + rr * math.sin(a), z + h))
    for i in range(len(rings) - 1):
        for j in range(seg):
            a_, b_ = i * seg + j, i * seg + (j + 1) % seg
            faces.append((a_, b_, b_ + seg, a_ + seg))
    if cap:
        faces.append(tuple(range((len(rings) - 1) * seg, len(rings) * seg)))
    return mesh(k, verts, faces, colour, part=part)


def outline(cx, cy, rx, ry, n=14, wob=0.08, seed=0.0, rot=0.0):
    """An organic closed outline (pond, patch), counter-clockwise."""
    pts = []
    c, s = math.cos(rot), math.sin(rot)
    for i in range(n):
        a = TAU * i / n
        w = 1 + wob * math.sin(3 * a + seed) + wob * 0.5 * math.sin(5 * a + 2 * seed)
        px, py = rx * w * math.cos(a), ry * w * math.sin(a)
        pts.append((cx + px * c - py * s, cy + px * s + py * c))
    return pts


def path(k, pts, w, z, colour, h=0.005):
    """A track or shore along a polyline: each stretch runs a little past its joints so the turns
    close without seams; alternate stretches stand a hair higher so overlaps never flicker."""
    for i, ((ax, ay), (bx, by)) in enumerate(zip(pts, pts[1:])):
        ln = math.hypot(bx - ax, by - ay)
        k.box(ln + w * 0.8, w, h + (i % 2) * 0.0008, ((ax + bx) / 2, (ay + by) / 2, z), colour, rz=math.atan2(by - ay, bx - ax))


def local(x, y, z, rz):
    """A function that maps a figure's own coordinates (x forward) into the world."""
    c, s = math.cos(rz), math.sin(rz)
    return lambda dx, dy, dz: (x + dx * c - dy * s, y + dx * s + dy * c, z + dz)


def check_inside(k, name):
    """Report any still piece that pokes past the hexagon's sides (the kit only checks the radius)."""
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    normals = [(math.cos(i * math.pi / 3), math.sin(i * math.pi / 3)) for i in range(6)]
    for ob, part, colour, lit in k.items:
        if part.startswith("orbit"):
            continue
        ev = ob.evaluated_get(deps)
        me = ev.to_mesh()
        worst = max((max((ob.matrix_world @ v.co).x * nx + (ob.matrix_world @ v.co).y * ny for nx, ny in normals)
                     for v in me.vertices), default=0)
        ev.to_mesh_clear()
        if worst > 0.8405:
            print(f"[{name}] outside the hexagon by {worst - 0.8405:.3f}: {colour} at {tuple(round(c, 2) for c in ob.location)}")


# --- the island ------------------------------------------------------------------------------
def concepcion(k, x, y, z, R=0.3, H=0.8):
    """Concepción: a near-perfect cone with concave flanks, forest at the foot, scrub, then bare
    ash ridged by gullies up to a dark crater."""
    rc = 0.032
    ts = [0.0, 0.06, 0.14, 0.24, 0.36, 0.5, 0.64, 0.78, 0.9, 1.0]
    rings = [(rc + (R - rc) * (1 - t) ** 1.9, H * t, 0.0 if t < 0.1 else 0.035 * min(1.0, t * 2)) for t in ts]
    bands = ((0, 3, FOREST), (2, 5, SCRUB), (4, 8, ASH), (7, 10, "#5a524c"))
    for a, b, col in bands:
        lathe(k, rings[a:b], (x, y, z), col, cap=(b == 10))
    k.cyl(rc * 0.8, 0.012, (x, y, z + H - 0.011), BASALT, seg=10, r2=rc * 0.45)


def maderas(k, x, y, z, R=0.26, H=0.4):
    """Maderas: lower and rounder, forested to the top, with the lagoon in its crater."""
    ts = [0.0, 0.15, 0.32, 0.5, 0.66, 0.8, 0.92, 1.0]
    rings = [(R * (1 - (t * 0.93) ** 2.2) ** 0.7, H * t, 0.0 if t < 0.15 else 0.02) for t in ts]
    lathe(k, rings[:5], (x, y, z), FOREST, seg=22, cap=False)
    lathe(k, rings[4:], (x, y, z), CLOUD_FOREST, seg=22)
    rt = rings[-1][0]
    k.cyl(rt * 0.55, 0.004, (x, y, z + H - 0.0015), WATER, seg=10)
    # The forest's texture: crowns half sunk into the flanks facing the viewer.
    for i, (t, a) in enumerate(((0.22, -1.9), (0.3, -1.2), (0.42, -1.6), (0.25, -0.5), (0.55, -0.9), (0.38, -2.4),
                                (0.6, -2.0), (0.2, -2.7))):
        r = R * (1 - (t * 0.93) ** 2.2) ** 0.7
        k.blob(0.045, (x + math.cos(a) * r * 0.92, y + math.sin(a) * r * 0.92, z + H * t + 0.01),
               (LEAF, MOSS, CLOUD_FOREST)[i % 3], subdiv=1, scale=(1.2, 1.2, 0.6))


def launch(k, x, y, z, rz, part):
    """The island launch: a white hull with a red stripe and a shaded deck."""
    P = local(x, y, z, rz)
    k.box(0.1, 0.034, 0.016, P(0, 0, 0), WHITE, rz=rz, part=part, bevel=0.006)
    k.box(0.101, 0.035, 0.004, P(0, 0, 0.008), "#c0303a", rz=rz, part=part)
    k.box(0.05, 0.028, 0.004, P(-0.008, 0, 0.034), TERRACOTTA, rz=rz, part=part)
    for dx in (-0.03, 0.014):
        for dy in (-0.012, 0.012):
            k.cyl(0.0018, 0.018, P(dx, dy, 0.016), STEEL, seg=4, part=part)
    k.person(P(0.02, 0, 0.016), TEXTILE[2], h=0.034, part=part)


# --- the finca -------------------------------------------------------------------------------
def terraces(k, x0, x1, y0, step, n, z):
    """Coffee on stone terraces stepping up towards the lake: dry-stone risers, dark soil, and a
    row of coffee bushes along each step."""
    for i in range(n):
        h = 0.012 + i * 0.015
        yc = y0 + (i + 0.5) * step
        k.box(x1 - x0, step, h, ((x0 + x1) / 2, yc, z), STONE)
        k.box(x1 - x0 - 0.01, step - 0.012, 0.004, ((x0 + x1) / 2, yc + 0.004, z + h), SOIL_DARK)
        for j in range(4):
            bx = x0 + 0.06 + j * (x1 - x0 - 0.12) / 3
            k.blob(0.03, (bx, yc + 0.006, z + h + 0.02), COFFEE[(i + j) % 2], subdiv=1, scale=(1.75, 0.8, 0.85))


def plantain(k, x, y, z, h=0.12, rz=0.0):
    """A plantain: a green stem, broad arching leaves and a hanging bunch."""
    k.cyl(0.008, h * 0.7, (x, y, z), "#7f9a4a", seg=5, r2=0.006)
    for i in range(5):
        a = rz + i * TAU / 5
        bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.026, radius2=0.0, depth=h * 0.6,
                                        location=(x + math.cos(a) * h * 0.22, y + math.sin(a) * h * 0.22, z + h * 0.78),
                                        rotation=(0, math.radians(112), a))
        ob = bpy.context.object
        ob.scale = (1, 0.42, 1)
        k.keep(ob, PLANTAIN[i % 2])
    k.cone(0.012, 0.024, (x + 0.01, y - 0.004, z + h * 0.42), "#a8b84a", seg=5)


def finca(k, x, y, z):
    """The finca house: lime walls on a terracotta base, a red tile roof, and a deep veranda on
    timber posts with a hammock, chairs and warm windows."""
    w, d, h = 0.23, 0.12, 0.085
    k.box(w, d, h, (x, y, z), STUCCO)
    k.box(w + 0.002, d + 0.002, 0.016, (x, y, z), TERRACOTTA)
    k.roof(w * 1.1, d * 1.22, h * 0.6, (x, y, z + h), colour=ROOF)
    fy = y - d / 2 - 0.002
    k.box(0.026, 0.006, 0.055, (x, fy, z), WOOD_DARK)
    for dx in (-0.075, -0.04, 0.04, 0.075):
        k.box(0.022, 0.006, 0.026, (x + dx, fy, z + 0.03), LIT, lit=True)
    # The veranda: a timber deck, posts and a lean-to of tiles.
    vd = 0.065
    k.box(w * 1.06, vd, 0.008, (x, fy - vd / 2, z), WOOD)
    for i in range(5):
        k.box(0.006, 0.006, h - 0.006, (x - w * 0.5 + i * w / 4, fy - vd + 0.006, z + 0.008), WOOD_DARK)
    slope = 0.32
    k.box(w * 1.1, vd / math.cos(slope) + 0.01, 0.006, (x, fy - vd / 2 + 0.002, z + h - 0.012), ROOF, rx=slope)
    # A hammock slung across one end, two rocking chairs at the other.
    hx = x - w * 0.31
    for sgn in (-1, 1):
        k.box(0.034, 0.02, 0.003, (hx + sgn * 0.017, fy - 0.035, z + 0.03), TEXTILE[1], ry=sgn * 0.35)
    for dx in (0.06, 0.09):
        k.box(0.016, 0.016, 0.022, (x + dx, fy - 0.03, z + 0.008), WOOD_DARK)
    k.person((x + 0.075, fy - 0.045, z + 0.008), TEXTILE[0], h=0.06)
    # A rainwater tank at the side.
    k.cyl(0.026, 0.07, (x + w / 2 + 0.03, y + 0.02, z), WHITE, seg=10)


def barn(k, x, y, z, rz=0.0, w=0.17, d=0.13, h=0.1):
    """A timber barn: board walls, a steel roof, a big open door with hay inside and a lit loft."""
    P = local(x, y, z, rz)
    k.box(w, d, h, P(0, 0, 0), WOOD, rz=rz)
    for i in range(6):
        k.box(0.005, 0.004, h, P(-w / 2 + 0.012 + i * (w - 0.024) / 5, -d / 2 - 0.002, 0), WOOD_DARK, rz=rz)
    k.roof(w * 1.12, d * 1.2, h * 0.55, P(0, 0, h), colour=STEEL, rz=rz)
    k.box(0.06, 0.006, 0.07, P(0, -d / 2 - 0.003, 0), BASALT, rz=rz)
    k.box(0.05, 0.004, 0.02, P(0, -d / 2 - 0.005, 0), "#d8bf74", rz=rz)
    k.box(0.026, 0.005, 0.018, P(0, -d / 2 - 0.004, 0.078), LIT, rz=rz, lit=True)


def solar_field(k, x0, x1, ys, z):
    """Rows of solar panels on steel legs, tilted to the sun."""
    for y in ys:
        k.box(x1 - x0, 0.04, 0.004, ((x0 + x1) / 2, y, z + 0.028), SOLAR, rx=0.42)
        k.box(x1 - x0 + 0.004, 0.002, 0.003, ((x0 + x1) / 2, y - 0.018, z + 0.02), STEEL)
        for i in range(3):
            k.box(0.004, 0.004, 0.028, (x0 + 0.02 + i * (x1 - x0 - 0.04) / 2, y, z), STEEL)


def maize(k, x0, x1, y0, y1, rows, z):
    """Maize in rows running towards the viewer: green stalks under a fringe of gold tassels."""
    k.poly([(x0 - 0.02, y0 - 0.02), (x1 + 0.02, y0 - 0.02), (x1 + 0.02, y1 + 0.02), (x0 - 0.02, y1 + 0.02)], 0.004, z - 0.004, SOIL)
    for i in range(rows):
        x = x0 + i * (x1 - x0) / (rows - 1)
        for j, (a, b) in enumerate(((y0, (y0 + y1) / 2), ((y0 + y1) / 2, y1))):
            hh = 0.05 + 0.008 * ((i + j) % 3)
            k.box(0.013, b - a - 0.004, hh, (x, (a + b) / 2, z), MAIZE)
            k.box(0.016, b - a - 0.004, 0.009, (x, (a + b) / 2, z + hh), ACCENT)


def ox(k, x, y, z, rz, coat):
    """An ox: cream coat, a hump at the shoulders, short horns, a dark muzzle."""
    P = local(x, y, z, rz)
    for dx in (-0.018, 0.018):
        for dy in (-0.008, 0.008):
            k.cyl(0.0045, 0.03, P(dx, dy, 0), coat, seg=4)
    egg(k, 0.017, P(0, 0, 0.042), coat, scale=(1.75, 0.82, 0.85), rz=rz)
    k.ball(0.009, P(0.014, 0, 0.058), coat, seg=6, rings=4)
    k.box(0.024, 0.013, 0.014, P(0.036, 0, 0.042), coat, rz=rz, ry=0.5)
    k.box(0.007, 0.012, 0.008, P(0.047, 0, 0.034), "#4a4440", rz=rz)
    for side in (-1, 1):
        bar(k, P(0.032, side * 0.006, 0.054), P(0.036, side * 0.016, 0.064), 0.0022, STUCCO, seg=4)
    bar(k, P(-0.028, 0, 0.048), P(-0.032, 0, 0.022), 0.0022, coat, seg=4)


def carreta(k, x, y, z, rz):
    """A painted ox cart, as made for Central America's coffee harvest: big solid wheels painted
    in suns of orange, yellow and blue, a blue box with a yellow trim, sacks of coffee, the long
    tongue and yoke, and two oxen to pull it."""
    P = local(x, y, z, rz)
    c, s = math.cos(rz), math.sin(rz)
    for side, painted in ((1, True), (-1, False)):
        wx, wy, wz = P(0, side * 0.034, 0)
        k.cyl(0.03, 0.006, (wx - s * side * 0.003, wy + c * side * 0.003, wz + 0.03 - 0.003), "#d8442e", seg=12, rx=math.pi / 2, rz=rz)
        if painted:
            out = side * 0.0365
            ox_, oy_, _ = P(0, out, 0)
            k.cyl(0.02, 0.002, (ox_ - s * 0.0, oy_, wz + 0.03 - 0.001), "#e8c547", seg=10, rx=math.pi / 2, rz=rz)
            k.cyl(0.008, 0.0025, (ox_, oy_, wz + 0.03 - 0.00125), "#2e7fb8", seg=8, rx=math.pi / 2, rz=rz)
    k.box(0.004, 0.072, 0.004, P(0, 0, 0.028), WOOD_DARK, rz=rz)
    k.box(0.08, 0.058, 0.006, P(0, 0, 0.034), WOOD, rz=rz)
    for side in (-1, 1):
        k.box(0.08, 0.005, 0.026, P(0, side * 0.029, 0.04), "#2e6fb0", rz=rz)
        k.box(0.082, 0.006, 0.004, P(0, side * 0.029, 0.058), "#e8c547", rz=rz)
    for dx in (-0.038, 0.038):
        k.box(0.005, 0.058, 0.026, P(dx, 0, 0.04), "#2e6fb0", rz=rz)
    for i, (dx, dy) in enumerate(((-0.02, -0.012), (0.015, 0.01), (-0.004, 0.0))):
        k.box(0.026, 0.02, 0.018, P(dx, dy, 0.04 + (0.012 if i == 2 else 0)), "#cdb48a", rz=rz, bevel=0.004)
    k.box(0.13, 0.006, 0.005, P(0.1, 0, 0.034), WOOD_DARK, rz=rz)
    ox(k, *P(0.16, 0.022, 0), rz, OX[0])
    ox(k, *P(0.16, -0.022, 0), rz, OX[1])
    k.box(0.008, 0.07, 0.008, P(0.178, 0, 0.058), WOOD_DARK, rz=rz)


def farmer(k, x, y, z, rz):
    """The boyero: walking beside his oxen in a straw hat, with his goad."""
    k.person((x, y, z), "#f1eee6", h=0.066)
    k.cyl(0.016, 0.003, (x, y, z + 0.06), SAND, seg=8)
    k.cyl(0.008, 0.009, (x, y, z + 0.062), SAND, seg=6, r2=0.005)
    P = local(x, y, z, rz)
    bar(k, P(0.008, -0.008, 0.03), P(0.04, -0.012, 0.085), 0.0016, WOOD_DARK, seg=4)


def crop_drone(k, x, y, z, part):
    """A crop drone: six rotors on folding arms round a white body, its tank and spray boom below."""
    k.cyl(0.016, 0.012, (x, y, z), WHITE, seg=8, part=part)
    k.cyl(0.012, 0.016, (x, y, z - 0.016), "#4a5a3a", seg=8, r2=0.009, part=part)
    k.box(0.09, 0.004, 0.003, (x, y, z - 0.02), GRAPHITE, rz=0.3, part=part)
    for i in range(6):
        a = i * TAU / 6
        k.box(0.04, 0.004, 0.004, (x + math.cos(a) * 0.022, y + math.sin(a) * 0.022, z + 0.008), GRAPHITE, rz=a, part=part)
        k.cyl(0.014, 0.002, (x + math.cos(a) * 0.042, y + math.sin(a) * 0.042, z + 0.012), STEEL, seg=6, part=part)


# --- the world -------------------------------------------------------------------------------
def build(k):
    top = k.hexbase(FIELD, r=0.966, rim=STONE)
    z = top + 0.004
    k.poly(k.hexpoints(0.95), 0.003, top, BORDER)
    k.poly(k.hexpoints(0.9), 0.0035, top, FIELD)

    # Lake Nicaragua across the back, with a sandy shore.
    shore = [(-0.82, 0.12), (-0.6, 0.15), (-0.36, 0.13), (-0.12, 0.17), (0.1, 0.14), (0.36, 0.17), (0.6, 0.13), (0.82, 0.15)]
    lake = [shore[-1], (0.822, 0.475), (0.0, 0.95), (-0.822, 0.475)] + shore[:-1]
    lake = [lake[0]] + lake[1:4] + list(reversed(lake[4:]))  # counter-clockwise: up the right, over the back, along the shore
    k.water([(0.82, 0.15), (0.822, 0.475), (0.0, 0.95), (-0.822, 0.475)] + shore[:-1][::-1][::-1][:0] + [(-0.82, 0.12)] +
            [(-0.6, 0.15), (-0.36, 0.13), (-0.12, 0.17), (0.1, 0.14), (0.36, 0.17), (0.6, 0.13)], top, WATER, h=0.0045)
    k.water([(0.8, 0.26), (0.8, 0.46), (0.0, 0.92), (-0.8, 0.46), (-0.8, 0.26), (-0.4, 0.3), (0.0, 0.32), (0.4, 0.3)],
            top + 0.0005, WATER_DEEP, h=0.0045)
    path(k, shore, 0.03, top, SAND, h=0.0052)

    # The twin volcanoes, joined by their isthmus.
    concepcion(k, -0.15, 0.53, top)
    maderas(k, 0.33, 0.45, top)
    k.blob(0.1, (0.09, 0.46, top), FOREST, subdiv=1, scale=(1.4, 0.8, 0.35))

    # The island launch at its dock on the left shore (it rocks gently).
    path(k, [(-0.56, 0.12), (-0.6, 0.28)], 0.026, top + 0.008, WOOD, h=0.004)
    for t in (0.35, 0.7, 1.0):
        k.cyl(0.003, 0.012, (-0.56 - 0.04 * t, 0.12 + 0.16 * t, top), WOOD_DARK, seg=4)
    boat = k.part("bob_0.004_launch", (-0.65, 0.29, top))
    launch(k, -0.65, 0.29, top + 0.002, 1.3, boat)

    # Coffee terraces stepping up towards the lake.
    terraces(k, -0.78, -0.34, -0.2, 0.08, 4, z)
    for i, (x, y) in enumerate(((-0.5, -0.24), (-0.6, -0.08))):
        k.person((x, y, z + (0.0 if i == 0 else 0.026)), TEXTILE[3 + i], h=0.06)
        k.cyl(0.009, 0.012, (x + 0.012, y - 0.004, z + (0.0 if i == 0 else 0.026) + 0.02), "#a8825a", seg=6)
    for x, y in ((-0.3, 0.08), (-0.76, -0.26)):
        k.tree((x, y, z), h=0.2, colour=LEAF_LIGHT)

    # The finca house, the barn, a kitchen garden and the farm lamps.
    finca(k, -0.1, 0.03, z)
    barn(k, 0.17, 0.06, z, rz=-0.08)
    for i in range(3):
        k.box(0.1, 0.022, 0.012, (-0.27, -0.14 - i * 0.034, z), WOOD)
        for j in range(4):
            k.blob(0.01, (-0.31 + j * 0.026, -0.14 - i * 0.034, z + 0.016), (LEAF_LIGHT, "#c0603a", LEAF)[(i + j) % 3], subdiv=1)
    for x, y in ((0.03, -0.08), (-0.25, -0.03)):
        k.lamp((x, y, z), h=0.1)

    # The solar field and the wind turbine on the shore.
    solar_field(k, 0.38, 0.76, (-0.16, -0.1, -0.04, 0.02), z)
    k.person((0.57, -0.21, z), "#e8c547", h=0.064)
    k.turbine((0.66, 0.13, z), h=0.42)

    # The irrigation pond with its solar pump house and a channel to the terraces.
    k.water(outline(-0.45, -0.44, 0.13, 0.075, n=14, wob=0.07, seed=0.5, rot=0.1), top, WATER)
    path(k, [(-0.42, -0.37), (-0.44, -0.29), (-0.52, -0.24)], 0.02, top, WATER)
    k.box(0.05, 0.04, 0.04, (-0.28, -0.42, z), STUCCO)
    k.box(0.06, 0.05, 0.004, (-0.28, -0.42, z + 0.04), SOLAR, rx=0.25)
    k.box(0.014, 0.004, 0.016, (-0.28, -0.442, z + 0.012), LIT, lit=True)
    k.person((-0.36, -0.55, z), TEXTILE[2], h=0.052)

    # Roads of packed earth: up to the house, and the track along the maize.
    path(k, [(0.02, -0.86), (-0.02, -0.62), (-0.07, -0.36), (-0.09, -0.1)], 0.06, top, TRACK, h=0.0055)
    path(k, [(-0.02, -0.64), (0.2, -0.71), (0.38, -0.67)], 0.05, top, TRACK)

    # Maize turning gold, and the plantain grove beside it.
    maize(k, 0.13, 0.5, -0.6, -0.27, 8, z)
    for i, (x, y) in enumerate(((0.02, -0.2), (0.1, -0.15), (0.06, -0.27), (0.19, -0.2), (0.27, -0.13), (0.03, -0.42))):
        plantain(k, x, y, z, h=0.11 + 0.015 * (i % 2), rz=i * 0.9)

    # The painted ox cart coming home along the track, the farmer walking beside his oxen.
    carreta(k, 0.22, -0.7, z, math.pi + 0.18)
    farmer(k, 0.05, -0.72, z, math.pi)

    # Guanacaste trees and palms soften the edges; bushes along the front.
    for x, y, h in ((-0.6, -0.55, 0.24), (0.62, -0.38, 0.22)):
        k.tree((x, y, z), h=h, colour=MOSS)
        k.blob(h * 0.28, (x - h * 0.12, y + h * 0.06, z + h * 0.6), LEAF, scale=(1.3, 1.1, 0.6))
    for x, y in ((-0.72, 0.2), (0.02, 0.2)):
        k.palm((x, y, z), h=0.24, lean=0.08)
    for i, (x, y) in enumerate(((-0.2, -0.76), (0.2, -0.8), (-0.42, -0.66), (0.46, -0.5), (0.76, -0.22), (-0.78, 0.0))):
        k.bush((x, y, z), r=0.035, colour=LEAF_LIGHT if i % 2 else LEAF)

    # The crop drone circling over the fields.
    drone = k.part("orbit_0.28_drone", (0.32, -0.28, 0.36))
    crop_drone(k, 0.32, -0.28, 0.36, drone)
    check_inside(k, "campo")


run(build, "campo")
