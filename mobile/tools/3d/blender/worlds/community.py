"""
Comunidad (AX-D085): Granada, Nicaragua, tomorrow. The Parque Central at the heart of the
world: a white octagonal bandstand with slender columns and a domed roof, musicians at the
marimba inside, a stone fountain, benches under malinche trees in red-orange bloom, and
neighbours meeting in small groups. At the back, the yellow cathedral of Granada with its
white trim, twin bell towers and red domes. Around the park, colonial houses in red, blue and
yellow behind their arcades, a horse carriage waiting at the kerb. Tomorrow is built in
quietly: a community solar canopy over the corner market, an e-bike share dock, a vaulted
community greenhouse and a cultural house with a roof garden. The flag of Nicaragua stirs,
and two guardabarrancos, the national bird, circle over the park. In December the park
gets its fir, a nacimiento before the cathedral, poinsettias, a star piñata and paper garlands.
Run: python community.py -- <out folder> [--no-render]
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from wkit import (COBBLE, FOREST, GLASS, GOLD, GRAPHITE, GRASS, LEAF, LEAF_LIGHT, LIT, MOSS, PAVING, ROOF, SOLAR,
                  STEEL, STONE, STUCCO, TERRACOTTA, TEXTILE, WATER, WHITE, WOOD, WOOD_DARK, run)

import bmesh  # after wkit, which sets up Blender's modules
import bpy

ACCENT = "#f27da9"        # the world's accent: bike frames, market cloths, the piñata
YELLOW = "#e3b23c"        # the cathedral's warm Granada yellow
DOME = "#b23b2c"          # its red domes
NICA = "#2a62b0"          # the blue of Nicaragua's flag
DARK = "#3a2a22"          # deep openings: belfries, niches
BARK = "#6a5a4a"
MALINCHE = ["#d9432a", "#e8692c", "#c8352a"]  # the flamboyant tree in bloom
TILE = "#c07a52"          # terracotta floor tiles
WALLS = [("#b9483b", WHITE), ("#3f6797", WHITE), ("#dcae48", WHITE), ("#e6d7b6", "#b9483b"), ("#3f6797", WHITE),
         ("#b9483b", STUCCO)]
CLOTHES = TEXTILE + ["#f1eee6", "#3a3c40", "#2a62b0", ACCENT]
PI = math.pi


# --- helpers this world needs beyond the kit ---------------------------------------------
def mesh(k, verts, faces, colour, at=(0, 0, 0), rz=0.0, part="body", lit=False, recalc=True):
    """A custom mesh; closed meshes get their normals made outward (the app culls back faces)."""
    bm = bmesh.new()
    vs = [bm.verts.new(v) for v in verts]
    for f in faces:
        bm.faces.new([vs[i] for i in f])
    if recalc:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new("m")
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new("m", me)
    ob.location, ob.rotation_euler = at, (0, 0, rz)
    bpy.context.collection.objects.link(ob)
    return k.keep(ob, colour, part, lit)


def prism(k, outline, depth, at, colour, rz=0.0, part="body", lit=False):
    """A wall cut from a front outline (u across, v up, counter-clockwise), `depth` thick and
    centred on `at`; its front faces local -y. Arches, gables and arcades are made this way."""
    n, h = len(outline), depth / 2
    verts = [(u, -h, v) for u, v in outline] + [(u, h, v) for u, v in outline]
    faces = [list(range(n)), [n + i for i in reversed(range(n))]]
    faces += [[i, n + i, n + (i + 1) % n, (i + 1) % n] for i in range(n)]
    return mesh(k, verts, faces, colour, at, rz, part, lit)


def plate(k, outline, at, colour, rz=0.0, part="body", lit=False):
    """A flat shape on a wall (a door, a lit window, a niche), two-dimensional and facing local -y."""
    return mesh(k, [(u, 0.0, v) for u, v in outline], [list(range(len(outline)))], colour, at, rz, part, lit, recalc=False)


def rect(w, h):
    return [(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)]


def arched(w, h, seg=5):
    """A door or window outline with a round head."""
    r = w / 2
    return [(-r, 0), (r, 0)] + [(r * math.cos(PI * j / seg), h - r + r * math.sin(PI * j / seg)) for j in range(seg + 1)]


def octagon(r):
    return [(r * math.cos(PI / 8 + j * PI / 4 - PI / 2), r * math.sin(PI / 8 + j * PI / 4 - PI / 2) + r) for j in range(8)]


def dome(k, r, at, colour, seg=12, rings=3, sz=1.0, rz=0.0, part="body"):
    """A hemispherical dome open at its base (it sits on a drum), wound to face outwards."""
    verts, faces = [], []
    for j in range(rings):
        phi = (PI / 2) * j / rings
        for i in range(seg):
            a = rz + PI / 2 + TAU_ * i / seg
            verts.append((r * math.cos(phi) * math.cos(a), r * math.cos(phi) * math.sin(a), r * sz * math.sin(phi)))
    verts.append((0, 0, r * sz))
    for j in range(rings - 1):
        for i in range(seg):
            a, b = j * seg + i, j * seg + (i + 1) % seg
            faces.append([a, b, b + seg, a + seg])
    top = len(verts) - 1
    for i in range(seg):
        faces.append([(rings - 1) * seg + i, (rings - 1) * seg + (i + 1) % seg, top])
    return mesh(k, verts, faces, colour, at, 0.0, part, recalc=False)


TAU_ = math.tau


def local(cx, cy, z, rz):
    """Place things in a building's own frame: x along its front, -y out of its front."""
    c, s = math.cos(rz), math.sin(rz)
    return lambda dx, dy, dz=0.0: (cx + dx * c - dy * s, cy + dx * s + dy * c, z + dz)


def person(k, at, colour, h=0.066, hat=None, part="body"):
    """One of the neighbours: a tapered figure and a head, sometimes a hat against the sun."""
    x, y, z = at
    k.cyl(h * 0.17, h * 0.62, (x, y, z), colour, seg=5, r2=h * 0.12, part=part)
    k.blob(h * 0.13, (x, y, z + h * 0.78), "#a8774f", part=part)
    if hat:
        k.cyl(h * 0.24, h * 0.04, (x, y, z + h * 0.86), hat, seg=6, r2=h * 0.12, part=part)


def lantern(k, x, y, z, h=0.13):
    """A black colonial street lantern on its post, lit warm."""
    k.cyl(0.0042, h, (x, y, z), GRAPHITE, seg=4)
    k.box(0.013, 0.013, 0.018, (x, y, z + h), LIT, lit=True)
    k.cyl(0.012, 0.01, (x, y, z + h + 0.018), GRAPHITE, seg=4, r2=0.0, rz=PI / 4)


def bench(k, x, y, z, rz):
    """A park bench: timber seat and back on two cast-iron legs; its back is on local +y."""
    at = local(x, y, z, rz)
    k.box(0.07, 0.022, 0.006, at(0, 0, 0.016), WOOD, rz=rz)
    k.box(0.07, 0.004, 0.02, at(0, 0.011, 0.022), WOOD, rz=rz)
    k.box(0.058, 0.016, 0.016, at(0, 0.002), GRAPHITE, rz=rz)


def malinche(k, x, y, z, h=0.2, r=0.1, part="body"):
    """The malinche (flamboyant): a grey trunk, spreading limbs and a flat crown of red-orange
    bloom over feathery green."""
    k.cyl(0.009, h * 0.55, (x, y, z), BARK, seg=5, r2=0.006, part=part)
    for a in (0.5, 2.5, 4.4):
        k.box(r * 0.75, 0.006, 0.006, (x + math.cos(a) * r * 0.28, y + math.sin(a) * r * 0.28, z + h * 0.5), BARK, rz=a,
              ry=-0.5, part=part)
    k.ball(r * 0.95, (x, y, z + h * 0.7), LEAF, seg=8, rings=3, scale=(1.2, 1.2, 0.32), part=part)
    for i, (dx, dy, dz, s) in enumerate([(0.32, 0.22, 0.8, 0.6), (-0.36, 0.2, 0.79, 0.58), (0.02, -0.38, 0.78, 0.58),
                                         (0.0, 0.04, 0.88, 0.52)]):
        k.ball(r * s, (x + dx * r, y + dy * r, z + h * dz), MALINCHE[i % 3], seg=7, rings=3, scale=(1.15, 1.15, 0.5), part=part)


def arcade_outline(L, H, n, seg=5):
    """The front of a colonial portal: n round arches on piers, solid wall above."""
    bay = L / n
    r = bay * 0.35
    s = H * 0.4
    pts = [(-L / 2, 0)]
    for i in range(n):
        c = -L / 2 + (i + 0.5) * bay
        pts += [(c - r, 0), (c - r, s)]
        pts += [(c + r * math.cos(PI - PI * j / seg), s + r * math.sin(PI - PI * j / seg)) for j in range(1, seg)]
        pts += [(c + r, s), (c + r, 0)]
    return pts + [(L / 2, 0), (L / 2, H), (-L / 2, H)]


def arcade_house(k, cx, cy, z, rz, L, D, H, wall, trim, n=3, porch=0.045, solar=False):
    """A colonial house fronting the park: an arcaded portal with a tiled floor, the door and
    lit windows in its shade, and one clay roof over house and portal. Front faces local -y."""
    at = local(cx, cy, z, rz)
    k.box(L, D - porch, H, at(0, porch / 2), wall, rz=rz)
    prism(k, arcade_outline(L, H, n), 0.014, at(0, -D / 2 + 0.007), wall, rz=rz)
    k.box(L - 0.012, porch - 0.01, 0.003, at(0, -D / 2 + porch / 2 + 0.004), TILE, rz=rz)
    fy = -D / 2 + porch - 0.001
    for i in range(n):
        u = -L / 2 + (i + 0.5) * L / n
        if i == n // 2:
            plate(k, arched(0.026, 0.062), at(u, fy), WOOD_DARK, rz)
        else:
            plate(k, rect(0.02, 0.032), at(u, fy, 0.024), LIT, rz, lit=True)
    k.box(L * 1.02, 0.02, 0.008, at(0, -D / 2 + 0.008, H - 0.003), trim, rz=rz)
    rh, rd = H * 0.3, D * 1.08
    k.roof(L * 1.04, rd, rh, at(0, 0, H), ROOF, rz=rz)
    if solar:  # tomorrow, quietly: solar tiles on the slope away from the park
        a = math.atan2(rh, rd / 2)
        cx2, cy2, cz2 = at(0, rd / 4 + 0.0016 * math.sin(a), H + rh / 2 + 0.0016 * math.cos(a) - 0.0015)
        k.box(L * 0.9, rd / 2 / math.cos(a) * 0.82, 0.003, (cx2, cy2, cz2), SOLAR, rz=rz, rx=-a)
    plate(k, rect(0.022, 0.03), at(0, D / 2 + 0.001, 0.035), LIT, rz + PI, lit=True)  # a lit window at the back


def royal_palm(k, x, y, z, h=0.32):
    """The royal palm: a straight pale trunk, a green crownshaft and arching fronds."""
    k.cyl(0.011, h * 0.8, (x, y, z), "#a39a8c", seg=5, r2=0.008)
    k.cyl(0.0095, h * 0.13, (x, y, z + h * 0.8), LEAF_LIGHT, seg=5, r2=0.007)
    tz = z + h * 0.93
    for j in range(7):
        a = j * TAU_ / 7 + 0.3
        bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.026, radius2=0.0, depth=h * 0.42,
                                        location=(x + math.cos(a) * h * 0.16, y + math.sin(a) * h * 0.16, tz - h * 0.04),
                                        rotation=(0, math.radians(102), a))
        ob = bpy.context.object
        ob.scale = (1, 0.35, 1)
        k.keep(ob, LEAF)


def cafe_table(k, x, y, z, umbrella, seated=None):
    """A café table under its parasol, two chairs, sometimes a neighbour taking a coffee."""
    k.cyl(0.016, 0.022, (x, y, z), WHITE, seg=6)
    k.cyl(0.0022, 0.07, (x, y, z + 0.022), STEEL, seg=4)
    k.cyl(0.046, 0.016, (x, y, z + 0.078), umbrella, seg=6, r2=0.0)
    for dx in (-0.026, 0.026):
        k.box(0.014, 0.014, 0.016, (x + dx, y, z), WOOD)
    if seated:
        person(k, (x + 0.026, y, z + 0.006), seated, h=0.05)


def bike(k, x, y, z, rz):
    """A share e-bike: two wheels, a frame in the accent colour, a front basket."""
    at = local(x, y, z, rz)
    for dy in (-0.021, 0.021):
        cx, cy, cz = at(0, dy, 0.014)
        k.cyl(0.014, 0.003, (cx, cy, cz - 0.0015), GRAPHITE, seg=6, ry=PI / 2, rz=rz)
    k.box(0.004, 0.044, 0.004, at(0, 0, 0.02), ACCENT, rz=rz)
    k.box(0.022, 0.004, 0.016, at(0, 0.016, 0.02), GRAPHITE, rz=rz)


def carriage(k, x, y, z, rz):
    """A Granada horse carriage waiting at the kerb: black body, white canopy, a bay horse."""
    at = local(x, y, z, rz)
    k.box(0.034, 0.06, 0.02, at(0, 0.012, 0.016), "#2a2522", rz=rz)
    k.box(0.04, 0.05, 0.003, at(0, 0.02, 0.06), WHITE, rz=rz)
    for dx in (-0.017, 0.017):
        k.box(0.002, 0.002, 0.024, at(dx, 0.042, 0.036), GRAPHITE, rz=rz)
        cx, cy, cz = at(dx * 1.15, 0.03, 0.02)
        k.cyl(0.02, 0.003, (cx, cy, cz - 0.0015), WOOD_DARK, seg=8, ry=PI / 2, rz=rz)
    k.box(0.016, 0.046, 0.017, at(0, -0.06, 0.026), "#7a4a2a", rz=rz, bevel=0.004)
    k.box(0.012, 0.012, 0.03, at(0, -0.083, 0.036), "#7a4a2a", rz=rz, rx=0.5)
    k.box(0.011, 0.022, 0.011, at(0, -0.096, 0.058), "#6a3e22", rz=rz)
    k.box(0.014, 0.008, 0.026, at(0, -0.078, 0), "#5a3a26", rz=rz)
    k.box(0.014, 0.008, 0.026, at(0, -0.042, 0), "#5a3a26", rz=rz)
    person(k, at(0, 0.0, 0.02), GRAPHITE, h=0.05, hat=STUCCO)


def guardabarranco(k, at, heading, part):
    """Nicaragua's national bird: turquoise wings, a rufous body, and the long racket tail."""
    x, y, z = at
    c, s = math.cos(heading), math.sin(heading)
    k.ball(0.012, (x, y, z), "#b8643a", seg=6, rings=4, scale=(1.5, 0.9, 0.85), part=part)
    k.box(0.006, 0.06, 0.0025, (x, y, z + 0.004), "#2fa8a0", rz=heading, part=part)
    k.box(0.04, 0.003, 0.0025, (x - 0.026 * c, y - 0.026 * s, z), "#2c5a8a", rz=heading, part=part)
    k.box(0.008, 0.006, 0.003, (x - 0.048 * c, y - 0.048 * s, z), "#2c5a8a", rz=heading, part=part)


# --- the landmarks ---------------------------------------------------------------------------
def cathedral(k, z):
    """The cathedral of Granada: yellow with white trim, twin bell towers crowned by red domes,
    a red dome over the crossing, and its great door open on a warm lit nave."""
    fy = 0.485
    k.box(0.58, 0.3, 0.024, (0, fy + 0.11, z), STONE)
    k.box(0.32, 0.022, 0.016, (0, fy - 0.051, z), STONE)
    k.box(0.32, 0.02, 0.008, (0, fy - 0.072, z), STONE)
    zb = z + 0.024
    # The nave and aisles behind the facade, under clay roofs.
    k.box(0.26, 0.24, 0.2, (0, fy + 0.14, zb), YELLOW)
    k.roof(0.24, 0.27, 0.045, (0, fy + 0.14, zb + 0.2), ROOF, rz=PI / 2)
    for sx in (-1, 1):
        k.box(0.08, 0.2, 0.13, (sx * 0.17, fy + 0.16, zb), YELLOW)
        k.box(0.088, 0.204, 0.008, (sx * 0.17, fy + 0.16, zb + 0.13), WHITE)
    # The facade between the towers: a curved gable over two storeys, a white coping behind it.
    gable = [(0.1 * math.cos(PI * j / 7), 0.27 + 0.085 * math.sin(PI * j / 7)) for j in range(8)]
    door = [(-0.033, 0), (-0.033, 0.078)] + [(0.033 * math.cos(PI - PI * j / 6), 0.078 + 0.033 * math.sin(PI - PI * j / 6))
                                             for j in range(1, 6)] + [(0.033, 0.078), (0.033, 0)]
    prism(k, [(-0.14, 0)] + door + [(0.14, 0), (0.14, 0.27)] + gable + [(-0.14, 0.27)], 0.03, (0, fy + 0.015, zb), YELLOW)
    coping = [(0.112 * math.cos(PI * j / 7), 0.27 + 0.097 * math.sin(PI * j / 7)) for j in range(8)]
    prism(k, [(-0.15, 0.255), (0.15, 0.255), (0.15, 0.27)] + coping + [(-0.15, 0.27)], 0.022, (0, fy + 0.019, zb), WHITE)
    for zz, d in ((0.135, 0.038), (0.262, 0.04)):
        k.box(0.3, d, 0.01, (0, fy + 0.015, zb + zz), WHITE)
    for u in (-0.132, -0.05, 0.05, 0.132):
        k.box(0.013, 0.036, 0.262, (u, fy + 0.015, zb), WHITE)
    # The great door: a white archivolt round a warm lit doorway.
    ring = ([(-0.044, 0), (-0.033, 0), (-0.033, 0.078)]
            + [(0.033 * math.cos(PI - PI * j / 6), 0.078 + 0.033 * math.sin(PI - PI * j / 6)) for j in range(1, 6)]
            + [(0.033, 0.078), (0.033, 0), (0.044, 0), (0.044, 0.078)]
            + [(0.044 * math.cos(PI * j / 6), 0.078 + 0.044 * math.sin(PI * j / 6)) for j in range(1, 6)] + [(-0.044, 0.078)])
    prism(k, ring, 0.038, (0, fy + 0.013, zb), WHITE)
    plate(k, arched(0.066, 0.111), (0, fy + 0.026, zb), LIT, lit=True)
    k.box(0.06, 0.004, 0.006, (0, fy - 0.004, zb + 0.122), WHITE)
    # Side doors, upper windows lit, and the round choir window in the gable.
    for u in (-0.091, 0.091):
        plate(k, arched(0.03, 0.07), (u, fy - 0.001, zb), WOOD_DARK)
        plate(k, arched(0.024, 0.05), (u, fy - 0.001, zb + 0.16), LIT, lit=True)
    plate(k, octagon(0.026), (0, fy - 0.001, zb + 0.172), WHITE)
    plate(k, octagon(0.018), (0, fy - 0.002, zb + 0.18), LIT, lit=True)
    # Twin bell towers with belfries open on two sides, red domes, lanterns and crosses.
    for sx in (-1, 1):
        tx, ty = sx * 0.19, fy + 0.038
        k.box(0.1, 0.1, 0.29, (tx, ty, zb), YELLOW)
        k.box(0.106, 0.106, 0.01, (tx, ty, zb + 0.135), WHITE)
        k.box(0.112, 0.112, 0.012, (tx, ty, zb + 0.29), WHITE)
        for ex in (-0.047, 0.047):
            k.box(0.01, 0.104, 0.29, (tx + ex, ty, zb), WHITE)
        plate(k, arched(0.032, 0.07), (tx, ty - 0.051, zb), WOOD_DARK)
        plate(k, arched(0.02, 0.042), (tx, ty - 0.051, zb + 0.18), LIT, lit=True)
        k.box(0.084, 0.084, 0.082, (tx, ty, zb + 0.302), YELLOW)
        plate(k, arched(0.04, 0.062), (tx, ty - 0.0425, zb + 0.312), DARK)
        plate(k, arched(0.04, 0.062), (tx + sx * 0.0425, ty, zb + 0.312), DARK, rz=sx * PI / 2)
        k.box(0.096, 0.096, 0.01, (tx, ty, zb + 0.384), WHITE)
        k.cyl(0.037, 0.022, (tx, ty, zb + 0.394), WHITE, seg=8)
        dome(k, 0.04, (tx, ty, zb + 0.416), DOME, seg=8, rings=3, sz=1.15)
        k.cyl(0.008, 0.018, (tx, ty, zb + 0.46), WHITE, seg=6)
        k.cyl(0.011, 0.01, (tx, ty, zb + 0.478), DOME, seg=6, r2=0.0)
        k.box(0.003, 0.003, 0.03, (tx, ty, zb + 0.486), GOLD)
        k.box(0.014, 0.003, 0.003, (tx, ty, zb + 0.505), GOLD)
    # The dome over the crossing on its yellow drum, with lit windows and a white lantern.
    dy = fy + 0.165
    k.cyl(0.062, 0.075, (0, dy, zb + 0.19), YELLOW, seg=12)
    for a in (255, 285, 225, 315):
        r = math.radians(a)
        plate(k, arched(0.016, 0.032), (0.0605 * math.cos(r), dy + 0.0605 * math.sin(r), zb + 0.215), LIT, rz=r + PI / 2, lit=True)
    k.cyl(0.069, 0.009, (0, dy, zb + 0.265), WHITE, seg=12)
    dome(k, 0.064, (0, dy, zb + 0.274), DOME, seg=12, rings=4, sz=1.08)
    k.cyl(0.013, 0.024, (0, dy, zb + 0.338), WHITE, seg=6)
    dome(k, 0.016, (0, dy, zb + 0.362), DOME, seg=6, rings=2)
    k.box(0.003, 0.003, 0.03, (0, dy, zb + 0.374), GOLD)
    k.box(0.014, 0.003, 0.003, (0, dy, zb + 0.393), GOLD)


def bandstand(k, x, y, z):
    """The white bandstand: an octagonal kiosk on a plinth, slender columns, a low balustrade,
    a domed roof with a lantern, and the marimba players inside."""
    rot = PI / 8
    a = 0.12 * math.cos(rot)
    k.cyl(0.128, 0.012, (x, y, z), STONE, seg=8, rz=rot)
    k.cyl(0.12, 0.024, (x, y, z + 0.012), WHITE, seg=8, rz=rot)
    k.cyl(0.108, 0.002, (x, y, z + 0.036), TILE, seg=8, rz=rot)
    k.box(0.074, 0.03, 0.012, (x, y - a - 0.013, z), STONE)
    k.box(0.074, 0.018, 0.024, (x, y - a - 0.003, z), WHITE)
    fz = z + 0.036
    for j in range(8):
        t = rot + j * PI / 4
        k.cyl(0.0055, 0.122, (x + 0.104 * math.cos(t), y + 0.104 * math.sin(t), fz), WHITE, seg=5)
        m = j * PI / 4
        if j != 6:  # the front stays open to the steps
            k.box(0.074, 0.004, 0.026, (x + 0.096 * math.cos(m), y + 0.096 * math.sin(m), fz), WHITE, rz=m + PI / 2)
    k.cyl(0.122, 0.016, (x, y, fz + 0.122), WHITE, seg=8, rz=rot)
    k.cyl(0.129, 0.006, (x, y, fz + 0.138), WHITE, seg=8, rz=rot)
    dome(k, 0.118, (x, y, fz + 0.144), WHITE, seg=8, rings=3, sz=0.6, rz=rot)
    k.cyl(0.02, 0.02, (x, y, fz + 0.212), WHITE, seg=8, rz=rot)
    dome(k, 0.022, (x, y, fz + 0.232), WHITE, seg=8, rings=2, sz=0.9, rz=rot)
    k.cyl(0.005, 0.026, (x, y, fz + 0.25), GOLD, seg=4, r2=0.0)
    k.box(0.002, 0.002, 0.016, (x, y, fz + 0.106), GRAPHITE)
    k.box(0.014, 0.014, 0.016, (x, y, fz + 0.09), LIT, lit=True)
    # The marimba de arco and its players.
    k.box(0.07, 0.022, 0.026, (x, y + 0.03, fz), WOOD)
    k.box(0.066, 0.018, 0.003, (x, y + 0.03, fz + 0.026), WOOD_DARK)
    for dx in (-0.018, 0.018):
        person(k, (x + dx, y + 0.056, fz), CLOTHES[6 if dx < 0 else 2], h=0.058)
    person(k, (x + 0.055, y - 0.02, fz), CLOTHES[0], h=0.058, hat=STUCCO)


def fountain(k, x, y, z):
    """A stone fountain: a round basin of water, a pedestal and a bowl."""
    k.cyl(0.074, 0.024, (x, y, z), STONE, seg=12)
    k.cyl(0.064, 0.004, (x, y, z + 0.021), WATER, seg=12)
    k.cyl(0.013, 0.05, (x, y, z), STONE, seg=6, r2=0.009)
    k.cyl(0.03, 0.009, (x, y, z + 0.05), STONE, seg=10, r2=0.036)
    k.cyl(0.031, 0.002, (x, y, z + 0.0575), WATER, seg=10)
    k.cyl(0.006, 0.02, (x, y, z + 0.058), STONE, seg=6, r2=0.004)
    k.cyl(0.011, 0.006, (x, y, z + 0.078), STONE, seg=6, r2=0.0)


def greenhouse(k, cx, cy, z, rz):
    """The community greenhouse: a glass barrel vault on white ribs, raised beds before it."""
    at = local(cx, cy, z, rz)
    r, L = 0.066, 0.24
    semi = [(r * math.cos(PI * j / 8), r * math.sin(PI * j / 8)) for j in range(9)]
    k.box(2 * r + 0.012, L + 0.012, 0.012, at(0, 0), STONE, rz=rz)
    prism(k, semi, L, at(0, 0, 0.012), GLASS, rz=rz)
    rib = [(p[0] * 1.06, p[1] * 1.06) for p in semi]
    for dy in (-L / 2 + 0.004, 0.0, L / 2 - 0.004):
        prism(k, rib, 0.007, at(0, dy, 0.012), WHITE, rz=rz)
    plate(k, rect(0.03, 0.048), at(0, -L / 2 - 0.004, 0.012), WHITE, rz)
    plate(k, rect(0.022, 0.044), at(0, -L / 2 - 0.005, 0.012), "#4c7a3c", rz)
    for dy in (-0.07, 0.0, 0.07):
        k.box(0.04, 0.05, 0.014, at(0.1, dy), WOOD, rz=rz)
        k.box(0.034, 0.044, 0.008, at(0.1, dy, 0.014), LEAF_LIGHT if dy else MOSS, rz=rz)
    person(k, at(0.15, 0.03), CLOTHES[5], h=0.06, hat=STUCCO)


def cultural_house(k, cx, cy, z, rz):
    """The casa de cultura: two storeys, an arcade below, a timber balcony and lit rooms above,
    and a garden on its roof under a light pergola."""
    at = local(cx, cy, z, rz)
    L, D, H = 0.25, 0.13, 0.2
    k.box(L, D - 0.04, H, at(0, 0.02), "#ebe3cf", rz=rz)
    prism(k, arcade_outline(L, 0.1, 4), 0.014, at(0, -D / 2 + 0.007), "#ebe3cf", rz=rz)
    k.box(L, 0.04, 0.1, at(0, -D / 2 + 0.02, 0.1), "#ebe3cf", rz=rz)
    for i in range(4):
        u = -L / 2 + (i + 0.5) * L / 4
        plate(k, rect(0.02, 0.032), at(u, -D / 2 + 0.039, 0.022), LIT, rz, lit=True)
        plate(k, arched(0.022, 0.05), at(u, -D / 2 - 0.001, 0.118), LIT, rz, lit=True)
    k.box(L * 0.92, 0.018, 0.004, at(0, -D / 2 - 0.009, 0.112), WOOD, rz=rz)
    k.box(L * 0.92, 0.002, 0.018, at(0, -D / 2 - 0.017, 0.116), WOOD_DARK, rz=rz)
    k.box(L + 0.006, D + 0.006, 0.01, at(0, 0, 0.1), "#3f6797", rz=rz)
    k.box(L + 0.01, D + 0.01, 0.014, at(0, 0, H), "#3f6797", rz=rz)
    k.box(L - 0.03, D - 0.03, 0.01, at(0, 0, H + 0.004), MOSS, rz=rz)
    for u in (-0.08, -0.02, 0.05):
        k.bush(at(u, 0.01 if u < 0 else -0.01, H + 0.014), r=0.018, colour=LEAF_LIGHT)
    for u in (-0.1, 0.1):
        for v in (-0.04, 0.04):
            k.cyl(0.002, 0.04, at(u, v, H + 0.014), WOOD, seg=4)
    for v in (-0.04, 0.0, 0.04):
        k.box(0.21, 0.008, 0.004, at(0, v, H + 0.054), WOOD, rz=rz)


def solar_market(k, cx, cy, z, rz):
    """The corner market under a community solar canopy: stalls of fruit and pink cloths."""
    at = local(cx, cy, z, rz)
    k.canopy(at(0, 0), w=0.3, d=0.16, h=0.145, slats=6, colour=SOLAR, frame=STEEL, rz=rz, tilt=0.16)
    produce = ["#d9452b", "#e8a23a", "#6a9a3c", "#e8d36a", "#8a3a6a", "#c0603a"]
    for n, u in enumerate((-0.09, 0.0, 0.09)):
        k.box(0.07, 0.04, 0.035, at(u, 0.01), WOOD, rz=rz)
        k.box(0.074, 0.044, 0.003, at(u, 0.01, 0.035), ACCENT, rz=rz)
        for j in range(3):
            k.box(0.018, 0.03, 0.01, at(u - 0.022 + j * 0.022, 0.01, 0.038), produce[(n + j) % 6], rz=rz)
        person(k, at(u, 0.052), CLOTHES[(n * 2 + 1) % len(CLOTHES)], h=0.062)


def bike_dock(k, cx, cy, z, rz):
    """The e-bike share dock: a docking rail, five bikes, a totem and a solar roof on two posts."""
    at = local(cx, cy, z, rz)
    k.box(0.27, 0.012, 0.016, at(0, 0.03), GRAPHITE, rz=rz)
    for i in range(4):
        bike(k, *at(-0.085 + i * 0.055, -0.002), rz=rz)
    k.box(0.022, 0.014, 0.07, at(0.155, 0.03), GRAPHITE, rz=rz)
    plate(k, rect(0.012, 0.03), at(0.155, 0.022, 0.032), ACCENT, rz)
    for u in (-0.11, 0.11):
        k.cyl(0.004, 0.1, at(u, 0.05), STEEL, seg=4)
    k.box(0.3, 0.09, 0.005, at(0, 0.01, 0.1), SOLAR, rz=rz, rx=0.14)
    person(k, at(-0.17, -0.02), CLOTHES[2], h=0.064)


def build(k):
    top = k.hexbase(COBBLE, r=0.966, rim=STONE)
    z = top + 0.004
    # Grass along the rim, cobbled streets inside, the stone walk in from the front corner.
    k.poly(k.hexpoints(0.935), 0.003, top, GRASS)
    k.poly(k.hexpoints(0.82), 0.005, top, COBBLE)
    k.ribbon([(0, -0.93), (0, -0.78)], 0.08, top, STONE, h=0.006)

    # The park: a raised lawn inside a stone kerb, paved paths in a cross, round plazas.
    k.box(0.84, 0.74, 0.012, (0, -0.01, top), STONE)
    k.box(0.81, 0.71, 0.015, (0, -0.01, top), GRASS)
    pz = top + 0.0165
    k.ribbon([(0, -0.36), (0, 0.34)], 0.056, top, PAVING, h=0.0165)
    k.ribbon([(-0.4, 0.03), (0.4, 0.03)], 0.05, top, PAVING, h=0.0165)
    k.cyl(0.172, 0.0165, (0, 0.03, top), PAVING, seg=12)
    k.cyl(0.1, 0.0165, (0, -0.25, top), PAVING, seg=12)

    cathedral(k, z)
    bandstand(k, 0, 0.03, pz)
    fountain(k, 0, -0.25, pz)

    # Malinches in the four lawns, royal palms at the front corners, planters at the gates.
    for x, y in ((-0.25, -0.2), (0.26, -0.19), (-0.26, 0.22), (0.25, 0.21)):
        malinche(k, x, y, pz, h=0.21 if y < 0 else 0.19, r=0.095)
    for x in (-0.69, 0.69):
        royal_palm(k, x, -0.42, z, h=0.31)
    for x, y in ((-0.06, -0.39), (0.06, -0.39)):
        k.cyl(0.018, 0.02, (x, y, pz), TERRACOTTA, seg=8)
        k.bush((x, y, pz + 0.02), r=0.02, colour=LEAF_LIGHT)

    # Benches round the bandstand and by the fountain, lanterns along the paths.
    for t in (45, 135, 225, 315):
        a = math.radians(t)
        bench(k, 0.205 * math.cos(a), 0.03 + 0.205 * math.sin(a), pz, rz=a - PI / 2)
    for x in (-0.115, 0.115):
        bench(k, x, -0.25, pz, rz=PI / 2 if x < 0 else -PI / 2)
    for x, y in ((-0.05, -0.33), (0.05, -0.33), (-0.37, 0.07), (0.37, 0.07)):
        lantern(k, x, y, pz)
    for x, y in ((-0.43, -0.4), (0.43, -0.4), (-0.2, 0.41), (0.2, 0.41)):
        lantern(k, x, y, z, h=0.14)

    # Colonial houses in red, blue and yellow with their arcades facing the park.
    for i, (y, H) in enumerate(((-0.23, 0.105), (0.0, 0.118), (0.235, 0.11))):
        wall, trim = WALLS[i]
        arcade_house(k, -0.625, y, z, PI / 2, 0.225, 0.2, H, wall, trim, solar=i != 1)
        wall, trim = WALLS[3 + i]
        arcade_house(k, 0.625, -y, z, -PI / 2, 0.225, 0.2, H + 0.005, wall, trim, solar=i == 1)
    for x, y in ((-0.79, -0.15), (-0.79, 0.12), (0.79, -0.05), (0.79, 0.22)):
        k.bush((x, y, top + 0.003), r=0.03, colour=MOSS)
    k.tree((0.79, -0.28, top + 0.003), h=0.17, colour=LEAF)
    k.tree((-0.79, 0.3, top + 0.003), h=0.16, colour=LEAF)

    # Tomorrow round the edges: the greenhouse, the casa de cultura, the solar market, the bikes.
    greenhouse(k, -0.47, 0.52, z, -PI / 3)
    cultural_house(k, 0.48, 0.53, z, -PI / 6)
    solar_market(k, -0.44, -0.57, z, -PI / 6)
    bike_dock(k, 0.45, -0.57, z, PI / 6)
    carriage(k, -0.465, -0.05, z, 0.0)

    # Neighbours meeting in small groups, children by the fountain, a raspado cart.
    groups = [((-0.12, -0.08), (-0.09, -0.115), (-0.145, -0.118)),
              ((0.1, -0.225), (0.125, -0.255)),
              ((0.08, 0.4), (0.11, 0.405)),
              ((0.16, -0.03), (0.13, -0.06))]
    n = 0
    for g in groups:
        for x, y in g:
            person(k, (x, y, pz if abs(y) < 0.36 else z), CLOTHES[n % len(CLOTHES)], hat=STUCCO if n % 4 == 1 else None)
            n += 1
    for x, y in ((-0.04, -0.34), (0.035, -0.345)):
        person(k, (x, y, pz), CLOTHES[n % len(CLOTHES)], h=0.044)
        n += 1
    for x, y in ((-0.47, 0.24), (0.47, -0.2)):
        person(k, (x, y, z), CLOTHES[n % len(CLOTHES)], hat=STUCCO if n % 3 == 0 else None)
        n += 1
    k.box(0.04, 0.026, 0.03, (-0.12, -0.31, pz), WHITE, bevel=0.003)
    k.cyl(0.0025, 0.06, (-0.12, -0.31, pz + 0.03), STEEL, seg=4)
    dome(k, 0.034, (-0.12, -0.31, pz + 0.084), ACCENT, seg=8, rings=2, sz=0.45)
    person(k, (-0.15, -0.33, pz), CLOTHES[1], hat=STUCCO)

    # A café terrace on the front plaza, as on Granada's Calle La Calzada: tables under parasols.
    for i, (x, y) in enumerate(((-0.17, -0.55), (-0.06, -0.61), (0.06, -0.56), (-0.01, -0.69), (0.13, -0.66))):
        cafe_table(k, x, y, z, ACCENT if i % 2 else STUCCO, seated=CLOTHES[(i * 3) % len(CLOTHES)] if i in (0, 3) else None)

    # Moving: the flag of Nicaragua, blue-white-blue, and two guardabarrancos circling the park.
    k.flag((0.17, -0.46, z), [NICA, WHITE, NICA], h=0.22)
    k.cyl(0.012, 0.01, (0.17, -0.46, z), STONE, seg=8)
    birds = k.part("orbit_0.22_guardabarrancos", (0.18, -0.31, 0.44))
    for ang, dz in ((-60, 0.0), (-74, 0.025)):
        a = math.radians(ang)
        guardabarranco(k, (0.36 * math.cos(a), 0.36 * math.sin(a), 0.44 + dz), a + PI / 2, birds)

    december(k, z, pz)


def december(k, z, pz):
    """December: a fir in the park, a nacimiento before the cathedral, poinsettias at the doors
    and steps, a star piñata in a malinche, paper garlands from the bandstand to the lanterns."""
    D = "december"
    k.xmas_tree((0.17, -0.31, pz), h=0.2)
    # The nacimiento: a thatched shelter with the Holy Family, the manger, an ox and a donkey.
    x, y = -0.14, 0.28
    for dx in (-0.045, 0.045):
        for dy in (-0.025, 0.025):
            k.cyl(0.003, 0.055, (x + dx, y + dy, pz), WOOD_DARK, seg=4, part=D)
    k.roof(0.11, 0.075, 0.03, (x, y, pz + 0.055), "#c9a35a")
    k.items[-1] = (k.items[-1][0], D, "#c9a35a", False)
    k.box(0.022, 0.012, 0.01, (x, y, pz), WOOD, part=D)
    k.ball(0.005, (x, y, pz + 0.013), "#a8774f", seg=6, rings=4, part=D)
    person(k, (x - 0.025, y + 0.004, pz), "#4a6fb0", h=0.05, part=D)
    person(k, (x + 0.026, y + 0.006, pz), "#8a5c3c", h=0.056, part=D)
    k.box(0.024, 0.012, 0.014, (x - 0.03, y + 0.022, pz), "#8a8078", part=D, bevel=0.003)
    k.box(0.024, 0.012, 0.016, (x + 0.032, y + 0.02, pz), "#6a5040", part=D, bevel=0.003)
    # Poinsettias in clay pots: at the bandstand steps, the cathedral door and the fountain.
    for px, py, pzz in ((-0.05, -0.12, pz), (0.05, -0.12, pz), (-0.07, 0.437, z + 0.016), (0.07, 0.437, z + 0.016), (-0.09, -0.19, pz),
                        (0.09, -0.19, pz)):
        k.cyl(0.011, 0.014, (px, py, pzz), TERRACOTTA, seg=6, part=D)
        k.blob(0.014, (px, py, pzz + 0.022), "#c0262e", scale=(1.2, 1.2, 0.7), part=D)
    # A star piñata hanging from the front-left malinche, with two children waiting.
    sx, sy, sz = -0.2, -0.26, pz + 0.088
    k.box(0.0015, 0.0015, 0.04, (sx, sy, sz + 0.012), STUCCO, part=D)
    k.ball(0.016, (sx, sy, sz), ACCENT, seg=6, rings=4, part=D)
    for j in range(6):
        a = j * TAU_ / 6
        k.cyl(0.007, 0.022, (sx + math.cos(a) * 0.012, sy, sz + math.sin(a) * 0.012 - 0.011), GOLD if j % 2 else ACCENT,
              seg=4, r2=0.0, part=D, ry=PI / 2 - a)
    for dx in (-0.03, 0.03):
        person(k, (sx + dx, sy - 0.02, pz), CLOTHES[3 if dx < 0 else 4], h=0.044, part=D)
    # Paper garlands strung from the bandstand eaves to four lanterns, in bright paper colours.
    paper = ["#c2304a", "#e8c547", "#2e7fb8", ACCENT, "#2f9a6a", "#e07a2e"]
    for t in (45, 135, 225, 315):
        a = math.radians(t)
        x0, y0, z0 = 0.12 * math.cos(a), 0.03 + 0.12 * math.sin(a), pz + 0.036 + 0.13
        x1, y1, z1 = 0.25 * math.cos(a), 0.03 + 0.25 * math.sin(a), pz + 0.11
        ln = math.dist((x0, y0, z0), (x1, y1, z1))
        k.box(ln, 0.0015, 0.0015, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), STUCCO, rz=a,
              ry=math.atan2(z0 - z1, math.hypot(x1 - x0, y1 - y0)), part=D)
        for j in range(1, 5):
            f = j / 5
            k.box(0.009, 0.0015, 0.011, (x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, z0 + (z1 - z0) * f - 0.012), paper[(j + t) % 6],
                  rz=a + PI / 2, part=D)
    for t in (45, 135, 225, 315):
        a = math.radians(t)
        lantern_x, lantern_y = 0.25 * math.cos(a), 0.03 + 0.25 * math.sin(a)
        k.cyl(0.0035, 0.11, (lantern_x, lantern_y, pz), GRAPHITE, seg=4, part=D)


run(build, "community")
