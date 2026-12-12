"""
Barrio (AX-D085): Antigua Guatemala, tomorrow. A cobbled street with its two lines of flat
stone runs from a small plazuela and its fountain straight up to the yellow Santa Catalina
arch, with its white clock and little cupola; behind it the green-grey cone of Volcán de Agua
fills the sky. Single-storey colonial houses in Antigua's colours line both sides: ochre,
terracotta, cobalt, rose, sky blue and white, with timber doors, iron window grilles, warm wall
lamps and bougainvillea spilling over the walls. Behind them lie courtyard gardens, the ruins
of an old church and a jacaranda in violet bloom. Tomorrow is here quietly: solar tiles on the
back slopes, garden terraces on the roofs, an electric tuk-tuk waiting in the street, and a
garden tower half hidden behind the houses. The flag of Guatemala stirs over the plazuela.
In December papel picado crosses the street, poinsettias stand at the doors, a nacimiento
sits in the plazuela and a star piñata hangs in a doorway.
Run: python barrio.py -- <out folder> [--no-render]
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from wkit import (BASALT, COBBLE, FOREST, GOLD, GRAPHITE, GRASS, LEAF, LEAF_LIGHT, LIT, MOSS, PAVING, ROOF, SOLAR,
                  STEEL, STONE, STUCCO, TERRACOTTA, TEXTILE, WATER, WHITE, WOOD, WOOD_DARK, run)

import bmesh  # after wkit, which sets up Blender's modules
import bpy

ACCENT = "#e58bea"        # the world's accent: the tuk-tuk, a door or two, the piñata
YELLOW = "#e0b046"        # Santa Catalina yellow
DARK = "#3a2a22"
BOUGAIN = ["#c2307f", "#d94a9a"]   # bougainvillea magenta
JACARANDA = ["#8b6fc9", "#9b80d8", "#7a5fb8"]
GUATE = "#4997d0"         # the sky blue of Guatemala's flag
SLAB = "#b9ad97"          # the flat stone lines down the street
# Antigua's colours, each with the darker band (zócalo) painted along its foot.
WALLS = [("#d9a441", "#b0623e"), ("#c0623e", "#7a3a26"), ("#3e5f9a", "#28406a"), ("#d98f8a", "#a8605a"),
         ("#7fb2d4", "#3e6a8a"), ("#efe9dc", "#d9a441"), ("#e8c24f", "#3e5f9a"), ("#8fae86", "#4c6a46")]
CLOTHES = TEXTILE + ["#f1eee6", "#3a3c40", "#2a62b0", "#8a5c3c"]
PI = math.pi
TAU_ = math.tau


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
    centred on `at`; its front faces local -y. Arches, gables and ruins are made this way."""
    n, h = len(outline), depth / 2
    verts = [(u, -h, v) for u, v in outline] + [(u, h, v) for u, v in outline]
    faces = [list(range(n)), [n + i for i in reversed(range(n))]]
    faces += [[i, n + i, n + (i + 1) % n, (i + 1) % n] for i in range(n)]
    return mesh(k, verts, faces, colour, at, rz, part, lit)


def plate(k, outline, at, colour, rz=0.0, part="body", lit=False):
    """A flat shape on a wall (a door, a lit window, a grille bar), facing local -y."""
    return mesh(k, [(u, 0.0, v) for u, v in outline], [list(range(len(outline)))], colour, at, rz, part, lit, recalc=False)


def rect(w, h):
    return [(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)]


def arched(w, h, seg=5):
    r = w / 2
    return [(-r, 0), (r, 0)] + [(r * math.cos(PI * j / seg), h - r + r * math.sin(PI * j / seg)) for j in range(seg + 1)]


def dome(k, r, at, colour, seg=12, rings=3, sz=1.0, part="body"):
    """A hemispherical dome open at its base (it sits on a drum), wound to face outwards."""
    verts, faces = [], []
    for j in range(rings):
        phi = (PI / 2) * j / rings
        for i in range(seg):
            a = PI / 2 + TAU_ * i / seg
            verts.append((r * math.cos(phi) * math.cos(a), r * math.cos(phi) * math.sin(a), r * sz * math.sin(phi)))
    verts.append((0, 0, r * sz))
    for j in range(rings - 1):
        for i in range(seg):
            a, b = j * seg + i, j * seg + (i + 1) % seg
            faces.append([a, b, b + seg, a + seg])
    top = len(verts) - 1
    faces += [[(rings - 1) * seg + i, (rings - 1) * seg + (i + 1) % seg, top] for i in range(seg)]
    return mesh(k, verts, faces, colour, at, 0.0, part, recalc=False)


def local(cx, cy, z, rz):
    """Place things in a building's own frame: x along its front, -y out of its front."""
    c, s = math.cos(rz), math.sin(rz)
    return lambda dx, dy, dz=0.0: (cx + dx * c - dy * s, cy + dx * s + dy * c, z + dz)


def person(k, at, colour, h=0.066, hat=None, load=None, part="body"):
    """A neighbour or a visitor: a tapered figure and a head; a hat, or a basket carried on the head."""
    x, y, z = at
    k.cyl(h * 0.17, h * 0.62, (x, y, z), colour, seg=5, r2=h * 0.12, part=part)
    k.blob(h * 0.13, (x, y, z + h * 0.78), "#a8774f", part=part)
    if hat:
        k.cyl(h * 0.24, h * 0.04, (x, y, z + h * 0.86), hat, seg=6, r2=h * 0.12, part=part)
    if load:
        k.box(h * 0.34, h * 0.34, h * 0.12, (x, y, z + h * 0.9), load, part=part)


def lantern(k, x, y, z, h=0.12):
    """A black colonial street lantern on its post, lit warm."""
    k.cyl(0.0042, h, (x, y, z), GRAPHITE, seg=4)
    k.box(0.013, 0.013, 0.018, (x, y, z + h), LIT, lit=True)
    k.cyl(0.012, 0.01, (x, y, z + h + 0.018), GRAPHITE, seg=4, r2=0.0, rz=PI / 4)


def flowering_tree(k, x, y, z, h, r, bloom, part="body"):
    """A tree in bloom: a dark trunk, a green spread, and lens-shaped clumps of flowers."""
    k.cyl(0.008, h * 0.55, (x, y, z), "#5e4a3c", seg=5, r2=0.006, part=part)
    for a in (0.6, 2.7, 4.5):
        k.box(r * 0.7, 0.006, 0.006, (x + math.cos(a) * r * 0.26, y + math.sin(a) * r * 0.26, z + h * 0.5), "#5e4a3c",
              rz=a, ry=-0.5, part=part)
    k.ball(r * 0.9, (x, y, z + h * 0.7), LEAF, seg=8, rings=3, scale=(1.2, 1.2, 0.34), part=part)
    for i, (dx, dy, dz, s) in enumerate([(0.3, 0.2, 0.8, 0.6), (-0.36, 0.18, 0.79, 0.58), (0.02, -0.36, 0.78, 0.58),
                                         (0.0, 0.04, 0.9, 0.52)]):
        k.ball(r * s, (x + dx * r, y + dy * r, z + h * dz), bloom[i % len(bloom)], seg=7, rings=3, scale=(1.15, 1.15, 0.52),
               part=part)


def tile_roof(k, at, L, D, H, rz, solar=False):
    """A clay-tile gable along the street; tomorrow's solar tiles on the slope away from it."""
    rh, rd = H * 0.33, D * 1.08
    k.roof(L * 1.03, rd, rh, at(0, 0, H), ROOF, rz=rz)
    if solar:
        a = math.atan2(rh, rd / 2)
        cx, cy, cz = at(0, rd / 4 + 0.0016 * math.sin(a), H + rh / 2 + 0.0016 * math.cos(a) - 0.0015)
        k.box(L * 0.86, rd / 2 / math.cos(a) * 0.8, 0.003, (cx, cy, cz), SOLAR, rz=rz, rx=-a)


def street_house(k, cx, cy, z, rz, L, D, H, wall, base, roof="tile", door=WOOD, bougain=False):
    """A single-storey Antigua house fronting the street (local -y): lime walls over a darker
    zócalo, a white cornice, a timber door in a stone frame, tall windows behind iron grilles,
    a warm wall lamp, bougainvillea over the wall, and a tile roof, solar tiles or a roof garden."""
    at = local(cx, cy, z, rz)
    fy = -D / 2 - 0.0008
    k.box(L, D, H, at(0, 0), wall, rz=rz)
    plate(k, rect(L, 0.016), at(0, fy), base, rz)
    k.box(L + 0.004, 0.012, 0.008, at(0, -D / 2 + 0.004, H - 0.007), WHITE, rz=rz)
    du = -L * 0.22
    plate(k, rect(0.05, 0.078), at(du, fy - 0.0006), STUCCO, rz)
    plate(k, rect(0.04, 0.07), at(du, fy - 0.0012), door, rz)
    windows = (L * 0.12, L * 0.34) if L > 0.17 else (L * 0.22,)
    for wu in windows:
        plate(k, rect(0.026, 0.044), at(wu, fy - 0.0006, 0.03), LIT, rz, lit=True)
        for b in (-0.0085, 0.0, 0.0085):
            plate(k, rect(0.0024, 0.05), at(wu + b, fy - 0.004, 0.027), GRAPHITE, rz)
        k.box(0.034, 0.008, 0.004, at(wu, -D / 2 - 0.003, 0.024), WHITE, rz=rz)
    k.box(0.008, 0.008, 0.012, at(du + 0.036, -D / 2 - 0.004, 0.074), LIT, rz=rz, lit=True)
    plate(k, rect(0.024, 0.032), at(L * 0.1, D / 2 + 0.0008, 0.04), LIT, rz + PI, lit=True)  # lit window at the back
    if roof == "garden":
        k.box(L, D, 0.012, at(0, 0, H), wall, rz=rz)
        k.box(L - 0.026, D - 0.03, 0.01, at(0, 0, H + 0.006), MOSS, rz=rz)
        for u, v in ((-L * 0.28, 0.04), (L * 0.25, 0.05)):
            k.bush(at(u, v, H + 0.016), r=0.017, colour=LEAF_LIGHT)
        for u in (-L * 0.2, L * 0.2):
            k.cyl(0.0022, 0.04, at(u, -0.03, H + 0.016), WOOD, seg=4)
        k.box(L * 0.5, 0.05, 0.004, at(0, -0.02, H + 0.056), WOOD, rz=rz)
        person(k, at(L * 0.05, 0.0, H + 0.016), CLOTHES[2], h=0.05)
    else:
        tile_roof(k, at, L, D, H, rz, solar=roof == "solar")
    if bougain:
        bx = L / 2 - 0.022
        k.blob(0.024, at(bx, -D / 2 + 0.004, H - 0.004), BOUGAIN[0], scale=(1.2, 0.7, 1.0))
        k.blob(0.016, at(bx - 0.026, -D / 2 + 0.002, H - 0.014), BOUGAIN[1], scale=(1.1, 0.6, 1.1))


def courtyard_house(k, cx, cy, z, rz, L, D, H, wall, solar=False):
    """A plainer house on the courtyard side: a door, two lit windows, a tile or solar roof."""
    at = local(cx, cy, z, rz)
    k.box(L, D, H, at(0, 0), wall, rz=rz)
    plate(k, rect(0.034, 0.06), at(0, -D / 2 - 0.0008), WOOD_DARK, rz)
    for u in (-L * 0.3, L * 0.3):
        plate(k, rect(0.024, 0.034), at(u, -D / 2 - 0.0008, 0.03), LIT, rz, lit=True)
    if solar:
        k.box(L, D, 0.01, at(0, 0, H), wall, rz=rz)
        k.solar_roof(at(0, 0, H + 0.004), L * 0.86, D * 0.8, rz=rz, tilt=0.3)
    else:
        tile_roof(k, at, L, D, H, rz)


# --- the landmarks ---------------------------------------------------------------------------
def santa_catalina(k, z):
    """The Santa Catalina arch spanning the street: a yellow body with one great round arch, a
    white archivolt and cornice, small lit windows, the clock gable with its white face, and
    the little cupola on top. Fronts the viewer (-y)."""
    yc, depth, W, Hb = 0.375, 0.09, 0.6, 0.28
    a, s = 0.102, 0.1
    arc = [(a * math.cos(PI - PI * j / 8), s + a * math.sin(PI - PI * j / 8)) for j in range(1, 8)]
    prism(k, [(-W / 2, 0), (-a, 0), (-a, s)] + arc + [(a, s), (a, 0), (W / 2, 0), (W / 2, Hb), (-W / 2, Hb)], depth,
          (0, yc, z), YELLOW)
    ao = a + 0.014
    outer = [(ao * math.cos(PI * j / 8), s + ao * math.sin(PI * j / 8)) for j in range(1, 8)]
    prism(k, [(-ao, 0), (-a, 0), (-a, s)] + arc + [(a, s), (a, 0), (ao, 0), (ao, s)] + outer + [(-ao, s)], depth + 0.006,
          (0, yc, z), WHITE)
    k.box(W + 0.024, depth + 0.012, 0.014, (0, yc, z + Hb), WHITE)
    k.box(W + 0.01, depth + 0.006, 0.008, (0, yc, z + 0.155), WHITE)
    for u in (-W / 2 + 0.008, W / 2 - 0.008):
        k.box(0.022, depth + 0.008, Hb, (u, yc, z), WHITE)
    fy = yc - depth / 2 - 0.001
    for u in (-0.205, -0.15, 0.15, 0.205):
        plate(k, rect(0.03, 0.05), (u, fy, z + 0.18), WHITE)
        plate(k, rect(0.022, 0.04), (u, fy - 0.001, z + 0.185), LIT, lit=True)
    # The clock gable on the cornice, with a white coping, the white face and dark hands.
    gz = z + Hb + 0.014
    top = [(0.088 * math.cos(PI * j / 6), 0.07 + 0.034 * math.sin(PI * j / 6)) for j in range(7)]
    prism(k, [(-0.088, 0), (0.088, 0)] + top, 0.06, (0, yc - 0.012, gz), YELLOW)
    cop = [(0.096 * math.cos(PI * j / 6), 0.07 + 0.042 * math.sin(PI * j / 6)) for j in range(7)]
    prism(k, [(-0.096, 0.06), (0.096, 0.06)] + cop, 0.054, (0, yc - 0.008, gz), WHITE)
    cy, cz = yc - 0.042 - 0.002, gz + 0.052
    k.cyl(0.037, 0.003, (0, cy + 0.0015, cz - 0.0015), GRAPHITE, seg=14, rx=PI / 2)
    k.cyl(0.032, 0.003, (0, cy - 0.0005, cz - 0.0015), WHITE, seg=14, rx=PI / 2)
    for psi, ln in ((-0.95, 0.016), (1.0, 0.025)):
        k.box(0.0035, 0.002, ln, (ln / 2 * math.sin(psi), cy - 0.0025, cz + ln / 2 * math.cos(psi) - ln / 2), GRAPHITE, ry=psi)
    for t in range(4):
        b = t * PI / 2
        k.box(0.003, 0.002, 0.006, (0.026 * math.sin(b), cy - 0.0022, cz + 0.026 * math.cos(b) - 0.003), DARK, ry=b)
    # The cupola: a little yellow lantern open on its arches, a cornice, a dome and a cross.
    lz = gz + 0.104
    k.box(0.056, 0.056, 0.012, (0, yc - 0.01, lz), WHITE)
    k.box(0.042, 0.042, 0.046, (0, yc - 0.01, lz + 0.012), YELLOW)
    plate(k, arched(0.022, 0.036), (0, yc - 0.0315, lz + 0.016), DARK)
    for sx in (-1, 1):
        plate(k, arched(0.022, 0.036), (sx * 0.0215, yc - 0.01, lz + 0.016), DARK, rz=sx * PI / 2)
    k.box(0.05, 0.05, 0.008, (0, yc - 0.01, lz + 0.058), WHITE)
    dome(k, 0.024, (0, yc - 0.01, lz + 0.066), YELLOW, seg=8, rings=3, sz=1.15)
    k.cyl(0.004, 0.014, (0, yc - 0.01, lz + 0.093), WHITE, seg=5)
    k.box(0.0025, 0.0025, 0.024, (0, yc - 0.01, lz + 0.104), GOLD)
    k.box(0.012, 0.0025, 0.0025, (0, yc - 0.01, lz + 0.119), GOLD)
    # The convent wings either side, joining the arch to the houses.
    for sx in (-1, 1):
        k.box(0.1, 0.11, 0.17, (sx * 0.35, yc + 0.005, z), YELLOW)
        k.roof(0.1, 0.12, 0.04, (sx * 0.35, yc + 0.005, z + 0.17), ROOF, rz=PI / 2)
        plate(k, rect(0.024, 0.04), (sx * 0.35, yc - 0.051, z + 0.06), LIT, lit=True)


def volcano(k, z):
    """Volcán de Agua: a near-perfect cone of forest-green lower slopes going grey toward the
    crater, its foot fitted into the back corner of the world so nothing hangs over the edge."""
    cx, cy, H, R, rc = 0.0, 0.69, 0.855, 0.62, 0.035
    seg = 28
    edge = [(0.93 * math.cos(PI / 2 + j * TAU_ / 6), 0.93 * math.sin(PI / 2 + j * TAU_ / 6)) for j in range(6)]

    def reach(th):
        """How far the foot can spread from the centre at this bearing: the hexagon, and the
        line just behind the arch."""
        dx, dy = math.cos(th), math.sin(th)
        best = R
        if dy < 0:
            best = min(best, (cy - 0.425) / -dy)
        for (ax, ay), (bx, by) in zip(edge, edge[1:] + edge[:1]):
            ex, ey = bx - ax, by - ay
            den = dx * ey - dy * ex
            if abs(den) < 1e-9:
                continue
            t = ((ax - cx) * ey - (ay - cy) * ex) / den
            u = ((ax - cx) * dy - (ay - cy) * dx) / den
            if t > 0 and 0 <= u <= 1:
                best = min(best, t)
        return best

    ts = [0.0, 0.14, 0.32, 0.52, 0.72, 0.88, 1.0]
    rings = []
    for t in ts:
        ring = []
        for i in range(seg):
            th = -PI / 2 + TAU_ * i / seg
            d = rc + (reach(th) - rc) * (1 - t) ** 1.7
            ring.append((cx + d * math.cos(th), cy + d * math.sin(th), z + H * t))
        rings.append(ring)
    tones = ["#52703e", "#5b7845", "#68804f", "#7c8a6c", "#8c8c80", "#9a968c"]
    for j, col in enumerate(tones):
        verts = rings[j] + rings[j + 1]
        faces = [[i, (i + 1) % seg, seg + (i + 1) % seg, seg + i] for i in range(seg)]
        mesh(k, verts, faces, col, recalc=False)
    verts = rings[-1] + [(cx, cy, z + H - 0.03)]
    mesh(k, verts, [[i, (i + 1) % seg, seg] for i in range(seg)], BASALT, recalc=False)
    # Gullies (barrancas) scored down the front slopes, and forest at the foot.
    for th, l in ((-1.75, 0.3), (-1.35, 0.26), (-2.15, 0.22), (-0.95, 0.2)):
        x0, y0 = cx + 0.08 * math.cos(th), cy + 0.08 * math.sin(th)
        k.box(0.008, l, 0.004, (x0 + l / 2 * math.cos(th) * 0.9, y0 + l / 2 * math.sin(th) * 0.9, z + H * 0.42),
              "#4c6638", rz=th + PI / 2, rx=1.08)


def fountain(k, x, y, z):
    """The plazuela's fountain, a pila in Antigua's manner: an octagonal basin and a column."""
    k.cyl(0.07, 0.026, (x, y, z), STONE, seg=8, rz=PI / 8)
    k.cyl(0.06, 0.004, (x, y, z + 0.023), WATER, seg=8, rz=PI / 8)
    k.cyl(0.012, 0.06, (x, y, z), STUCCO, seg=6, r2=0.009)
    k.cyl(0.026, 0.008, (x, y, z + 0.06), STUCCO, seg=8, r2=0.03)
    k.cyl(0.027, 0.002, (x, y, z + 0.0665), WATER, seg=8)
    k.cyl(0.01, 0.018, (x, y, z + 0.068), STUCCO, seg=6, r2=0.0)


def ruins(k, x, y, z):
    """The ruins of an old church, as Antigua keeps them: a broken wall with two arches open to
    the sky, a fallen column drum and plants taking hold."""
    arcs = []
    for c in (-0.055, 0.055):
        r = 0.032
        arcs += [(c - r, 0), (c - r, 0.07)] + [(c + r * math.cos(PI - PI * j / 6), 0.07 + r * math.sin(PI - PI * j / 6))
                                              for j in range(1, 6)] + [(c + r, 0.07), (c + r, 0)]
    outline = [(-0.12, 0)] + arcs + [(0.12, 0), (0.12, 0.12), (0.09, 0.15), (0.06, 0.13), (0.02, 0.17), (-0.03, 0.14),
                                     (-0.07, 0.16), (-0.1, 0.12), (-0.12, 0.13)]
    prism(k, outline, 0.03, (x, y, z), "#c2ae8c")
    k.box(0.03, 0.03, 0.05, (x + 0.135, y, z), "#c2ae8c")
    k.cyl(0.014, 0.02, (x - 0.05, y - 0.06, z), "#c2ae8c", seg=8, rx=PI / 2, rz=0.6)
    k.bush((x - 0.1, y - 0.02, z), r=0.022, colour=MOSS)
    k.bush((x + 0.07, y + 0.0, z + 0.12), r=0.014, colour=LEAF_LIGHT)


def tuk_tuk(k, x, y, z, rz, part):
    """An electric tuk-tuk waiting in the street: an orchid body, a black canopy topped with a
    solar panel, three wheels."""
    at = local(x, y, z, rz)
    k.box(0.04, 0.07, 0.024, at(0, 0.005, 0.008), ACCENT, rz=rz, part=part)
    k.box(0.034, 0.02, 0.02, at(0, -0.03, 0.032), GLASS_DARK_, rz=rz, part=part)
    for dx in (-0.018, 0.018):
        k.box(0.003, 0.003, 0.03, at(dx, 0.03, 0.032), GRAPHITE, rz=rz, part=part)
    k.box(0.046, 0.072, 0.004, at(0, 0.0, 0.062), GRAPHITE, rz=rz, part=part)
    k.box(0.04, 0.06, 0.002, at(0, 0.002, 0.066), SOLAR, rz=rz, part=part)
    for dx, dy in ((-0.02, 0.024), (0.02, 0.024), (0.0, -0.034)):
        cx, cy, cz = at(dx, dy, 0.009)
        k.cyl(0.009, 0.005, (cx, cy, cz - 0.0025), BASALT, seg=6, ry=PI / 2, rz=rz, part=part)
    person(k, at(0, -0.008, 0.012), CLOTHES[9], h=0.05, part=part)


GLASS_DARK_ = "#3c5664"


def guatemala_flag(k, x, y, z, h=0.2):
    """Guatemala's flag: sky blue, white, sky blue in upright bands, swaying on its pole."""
    k.cyl(0.003, h, (x, y, z), STEEL, seg=5)
    k.cyl(0.012, 0.01, (x, y, z), STONE, seg=8)
    name = k.part("sway_0.14_guatemala", (x, y, z + h))
    for i, col in enumerate((GUATE, WHITE, GUATE)):
        k.box(0.02, 0.002, 0.04, (x + 0.01 + i * 0.02, y, z + h - 0.04), col, part=name)
    k.box(0.006, 0.0025, 0.008, (x + 0.03, y, z + h - 0.024), "#6a9a3c", part=name)


def build(k):
    top = k.hexbase(COBBLE, r=0.966, rim=STONE)
    z = top + 0.004
    # Gardens along the rim; the street of cobbles with its two lines of flat stone and its kerbs.
    k.poly(k.hexpoints(0.935), 0.003, top, GRASS)
    k.box(0.22, 1.32, 0.004, (0, -0.25, top), "#7a7066")
    for sx in (-0.042, 0.042):
        k.box(0.026, 1.3, 0.0048, (sx, -0.25, top), SLAB)
    for sx in (-0.123, 0.123):
        k.box(0.026, 0.84, 0.01, (sx, -0.1, top), STONE)
    # The plazuela at the front: flat paving round the fountain, the walk in from the corner.
    k.poly([(-0.36, -0.52), (0.36, -0.52), (0.26, -0.78), (0.0, -0.86), (-0.26, -0.78)], 0.005, top, PAVING)

    santa_catalina(k, z)
    volcano(k, top + 0.003)

    # The houses: five a side, fronts on the street, stepping up a little toward the arch.
    left = [(0.17, 0, "solar", True), (0.15, 3, "tile", False), (0.18, 6, "garden", True), (0.16, 4, "tile", False),
            (0.17, 7, "solar", True)]
    right = [(0.15, 1, "tile", True), (0.19, 5, "garden", False), (0.16, 2, "solar", True), (0.17, 0, "tile", False),
             (0.16, 3, "tile", True)]
    for sx, row in ((-1, left), (1, right)):
        y = -0.52
        for n, (L, w, roof, bg) in enumerate(row):
            wall, base = WALLS[w]
            door = ACCENT if (sx, n) in ((-1, 3), (1, 2)) else (WOOD if n % 2 else WOOD_DARK)
            street_house(k, sx * 0.255, y + L / 2, z, -sx * PI / 2, L, 0.24, 0.098 + n * 0.006, wall, base, roof, door, bg)
            y += L

    # Behind the houses: courtyard gardens, the ruins, houses on the far side, the garden tower.
    for sx in (-1, 1):
        k.poly([(sx * 0.39, -0.38), (sx * 0.64, -0.38), (sx * 0.64, 0.3), (sx * 0.39, 0.3)][::sx], 0.006, top, MOSS)
        for y0, y1 in ((-0.38, -0.08), (0.0, 0.3)):
            k.ribbon([(sx * 0.4, (y0 + y1) / 2), (sx * 0.63, (y0 + y1) / 2)], 0.024, top, PAVING, h=0.0065)
        courtyard_house(k, sx * 0.735, -0.22, z, sx * PI / 2, 0.3, 0.15, 0.1, WALLS[(5, 1)[sx > 0]][0], solar=sx > 0)
        courtyard_house(k, sx * 0.735, 0.13, z, sx * PI / 2, 0.24, 0.15, 0.105, WALLS[(4, 6)[sx > 0]][0], solar=sx < 0)
    ruins(k, -0.52, 0.36, z)
    k.green_tower((0.55, 0.37, z), w=0.13, d=0.12, h=0.44, floors=7, rz=-0.5)
    for x, y in ((-0.52, -0.23), (0.52, -0.24), (0.51, 0.12)):
        k.tree((x, y, z), h=0.15, colour=(LEAF, MOSS, LEAF_LIGHT)[int(abs(y) * 10) % 3])
    k.cyl(0.03, 0.016, (-0.52, 0.12, z), STONE, seg=8, rz=PI / 8)
    k.cyl(0.024, 0.003, (-0.52, 0.12, z + 0.014), WATER, seg=8, rz=PI / 8)
    for x, y in ((-0.45, -0.05), (0.45, -0.06), (-0.6, 0.0), (0.6, 0.27)):
        k.bush((x, y, z), r=0.024, colour=LEAF_LIGHT)
    for x, y in ((-0.45, 0.44), (-0.32, 0.47), (0.3, 0.46), (0.44, 0.45), (-0.62, 0.41)):
        k.tree((x, y, z), h=0.12, colour=FOREST)
    for x, y in ((-0.6, -0.45), (0.6, -0.45), (-0.7, -0.4), (0.7, -0.4)):
        k.bush((x, y, z), r=0.03, colour=MOSS if x < 0 else LEAF)

    # The plazuela: the fountain on the street's axis, the jacaranda, lanterns and a bench.
    fountain(k, 0, -0.63, top + 0.005)
    flowering_tree(k, -0.27, -0.62, z, h=0.22, r=0.1, bloom=JACARANDA)
    for x, y in ((-0.15, -0.54), (0.15, -0.54), (-0.14, -0.76), (0.14, -0.76)):
        lantern(k, x, y, z)
    k.box(0.07, 0.022, 0.008, (0.25, -0.62, z + 0.014), WOOD, rz=0.35)
    k.box(0.06, 0.016, 0.014, (0.25, -0.62, z), GRAPHITE, rz=0.35)

    # People walking up the street, a woman carrying her basket, visitors at the fountain.
    walkers = [((-0.112, -0.4), None, None), ((0.11, -0.2), STUCCO, None), ((-0.03, -0.05), None, "#c0603a"),
               ((0.112, 0.1), None, None), ((-0.11, 0.2), None, None), ((0.03, 0.26), STUCCO, None),
               ((-0.07, -0.69), None, None), ((0.08, -0.7), None, None), ((0.06, -0.56), STUCCO, None),
               ((0.27, -0.66), None, None), ((-0.5, -0.05), None, None), ((0.48, 0.0), None, None)]
    for n, ((x, y), hat, load) in enumerate(walkers):
        person(k, (x, y, z), CLOTHES[n % len(CLOTHES)], hat=hat, load=load)

    # Moving: the tuk-tuk idles in the street; the flag of Guatemala over the plazuela.
    tuk = k.part("bob_0.003_tuktuk", (0.045, -0.3, z))
    tuk_tuk(k, 0.045, -0.3, z, PI, tuk)
    guatemala_flag(k, 0.2, -0.72, z, h=0.21)

    december(k, z)


def december(k, z):
    """December: papel picado strung across the street, poinsettias at the doors, a nacimiento
    in the plazuela, a star piñata hanging in a doorway."""
    D = "december"
    paper = ["#c2304a", "#e8c547", "#2e7fb8", ACCENT, "#2f9a6a", "#e07a2e"]
    for n, (y, h) in enumerate(((-0.4, 0.108), (-0.12, 0.118), (0.14, 0.126))):
        k.box(0.27, 0.0015, 0.0015, (0, y, z + h), STUCCO, part=D)
        for j in range(8):
            u = -0.105 + j * 0.03
            k.box(0.012, 0.0015, 0.014, (u, y, z + h - 0.0155 - 0.003 * math.sin(PI * (j + 0.5) / 8)), paper[(j + n) % 6],
                  part=D)
    for x, y in ((-0.142, -0.48), (0.142, -0.43), (-0.142, -0.07), (0.142, 0.0), (-0.142, 0.24), (0.142, 0.21),
                 (-0.05, -0.565), (0.05, -0.565)):
        k.cyl(0.01, 0.013, (x, y, z), TERRACOTTA, seg=6, part=D)
        k.blob(0.013, (x, y, z + 0.02), "#c0262e", scale=(1.2, 1.2, 0.7), part=D)
    # The nacimiento in the plazuela: a thatched shelter, the Holy Family, the manger, the animals.
    x, y = 0.25, -0.53
    for dx in (-0.045, 0.045):
        for dy in (-0.025, 0.025):
            k.cyl(0.003, 0.055, (x + dx, y + dy, z), WOOD_DARK, seg=4, part=D)
    k.roof(0.11, 0.075, 0.03, (x, y, z + 0.055), "#c9a35a")
    k.items[-1] = (k.items[-1][0], D, "#c9a35a", False)
    k.box(0.022, 0.012, 0.01, (x, y, z), WOOD, part=D)
    k.ball(0.005, (x, y, z + 0.013), "#a8774f", seg=6, rings=4, part=D)
    person(k, (x - 0.025, y + 0.004, z), "#4a6fb0", h=0.05, part=D)
    person(k, (x + 0.026, y + 0.006, z), "#8a5c3c", h=0.056, part=D)
    k.box(0.024, 0.012, 0.014, (x - 0.03, y + 0.022, z), "#8a8078", part=D)
    k.box(0.024, 0.012, 0.016, (x + 0.032, y + 0.02, z), "#6a5040", part=D)
    # A star piñata hanging from a bracket by a doorway, two children beneath it.
    sx, sy, sz = -0.112, -0.24, z + 0.07
    k.box(0.03, 0.002, 0.002, (sx - 0.012, sy, sz + 0.042), GRAPHITE, part=D)
    k.box(0.0015, 0.0015, 0.03, (sx, sy, sz + 0.012), STUCCO, part=D)
    k.ball(0.014, (sx, sy, sz), ACCENT, seg=6, rings=4, part=D)
    for j in range(6):
        a = j * TAU_ / 6
        k.cyl(0.006, 0.02, (sx + math.cos(a) * 0.011, sy, sz + math.sin(a) * 0.011 - 0.01), GOLD if j % 2 else ACCENT,
              seg=4, r2=0.0, part=D, ry=PI / 2 - a)
    for dx in (0.02, 0.045):
        person(k, (sx + dx, sy - 0.015, z), CLOTHES[3 if dx < 0.03 else 4], h=0.044, part=D)


run(build, "barrio")
