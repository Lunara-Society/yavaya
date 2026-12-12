"""
Services (AX-D085): Suchitoto, El Salvador, tomorrow. A long white colonial workshop at the back
with three tall timber doors standing open on a warm lit interior; above its middle door a white
round-topped parapet carries a great gold gear that turns, meshed with a smaller steel gear that
turns the other way. In the yard a white industrial robot arm works at a bench, a tool wall and red
tool chests stand ready, a ladder leans on the wall and an electric service van (white, with the
accent stripe) charges at its post. Solar glass lies on the clay roof; a water tank stands on its
tower at the right. At the left, the town's indigo (añil): lengths of dyed cloth drying on lines
over the dye vats. The small white Santa Lucía church stands at the back left, neighbours' houses
with coloured doors and painted bases line the cobbled street in from the front, flor de izote and
bougainvillea in the planters, and two pink maquilishuat trees bloom behind the workshop.
Run: python services.py -- <out folder> [--no-render]
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import bpy  # noqa: E402  (first: it sets up Blender's own modules)
import bmesh  # noqa: E402
from wkit import (BASALT, COBALT, COBBLE, GLASS_DARK, GOLD, GRAPHITE, GRASS, LEAF, LEAF_LIGHT, LIT,  # noqa: E402
                  MOSS, OCHRE, PAVING, ROOF, SAND, SOLAR, STEEL, STONE, TAU, TERRACOTTA, TURQUOISE, WHITE,
                  WOOD, WOOD_DARK, run)

ACCENT = "#6fb2ff"          # the world's accent: the gear's hub, the van's stripe, the robot's wrist
INDIGO = ["#1f2a5c", "#2c3f86", "#4563a8", "#7f9acb"]   # añil, from the deep vat to the faded rinse
BOUGAINVILLEA = "#c2307a"
MAQUILISHUAT = "#e58cb4"    # El Salvador's national tree in its pink bloom
CHEST_RED = "#b8322e"


# --- small geometry helpers ---------------------------------------------------------------
def frame(x, y, z, rz):
    """Local coordinates for a piece turned by rz about the vertical through (x, y)."""
    c, s = math.cos(rz), math.sin(rz)

    def at(dx, dy, dz=0.0):
        return (x + dx * c - dy * s, y + dx * s + dy * c, z + dz)
    return at


def beam(k, p0, p1, w, h, colour, part="body"):
    """A box from p0 to p1 (its length), w across and h deep."""
    dx, dy, dz = (p1[i] - p0[i] for i in range(3))
    ln = math.sqrt(dx * dx + dy * dy + dz * dz)
    mx, my, mz = ((p0[i] + p1[i]) / 2 for i in range(3))
    k.box(ln, w, h, (mx, my, mz - h / 2), colour, rz=math.atan2(dy, dx), ry=math.atan2(-dz, math.hypot(dx, dy)), part=part)


def rod(k, p0, p1, r, colour, seg=6, part="body"):
    """A round bar from p0 to p1."""
    dx, dy, dz = (p1[i] - p0[i] for i in range(3))
    ln = math.sqrt(dx * dx + dy * dy + dz * dz)
    mx, my, mz = ((p0[i] + p1[i]) / 2 for i in range(3))
    k.cyl(r, ln, (mx, my, mz - ln / 2), colour, seg=seg, ry=math.acos(max(-1.0, min(1.0, dz / ln))),
          rz=math.atan2(dy, dx), part=part)


def axle(k, r, ln, centre, colour, seg=10, rz=0.0, part="body"):
    """A short cylinder lying along y (turned by rz), centred on `centre`."""
    cx, cy, cz = centre
    k.cyl(r, ln, (cx, cy, cz - ln / 2), colour, seg=seg, rx=math.pi / 2, rz=rz, part=part)


def gear(k, centre, rp, n, th, colour, part, phase, ri):
    """A spur gear standing upright and facing -y: n trapezoid teeth on pitch radius rp, a rim down to
    radius ri. Tooth centres sit at phase + i * 2pi/n, measured in the x-z plane from +x towards +z."""
    cx, cy, cz = centre
    m = 2 * rp / n
    ra, rd = rp + m, rp - 1.2 * m
    pitch = TAU / n
    bm = bmesh.new()
    sides = []
    for y in (cy - th / 2, cy + th / 2):
        ring = []
        for i in range(n):
            t = phase + i * pitch
            ring.append([bm.verts.new((cx + r * math.cos(a), y, cz + r * math.sin(a)))
                         for r, a in ((rd, t - 0.3 * pitch), (ra, t - 0.16 * pitch), (ra, t + 0.16 * pitch),
                                      (rd, t + 0.3 * pitch), (ri, t - 0.3 * pitch))])
        sides.append(ring)
    front, back = sides
    for i in range(n):
        j = (i + 1) % n
        for ring in (front, back):
            a, b = ring[i], ring[j]
            bm.faces.new((a[0], a[1], a[2], a[3]))                 # the tooth
            bm.faces.new((a[4], a[0], a[3], b[0], b[4]))           # the rim under it
        bm.faces.new((front[j][4], front[i][4], back[i][4], back[j][4]))   # the rim's inner face
    # the outline round all the teeth, front and back joined by the flanks and tips
    out_f = [v for i in range(n) for v in front[i][:4]]
    out_b = [v for i in range(n) for v in back[i][:4]]
    for a in range(4 * n):
        b = (a + 1) % (4 * n)
        bm.faces.new((out_f[a], out_f[b], out_b[b], out_b[a]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    mesh = bpy.data.meshes.new("gear")
    bm.to_mesh(mesh)
    bm.free()
    ob = bpy.data.objects.new("gear", mesh)
    bpy.context.collection.objects.link(ob)
    return k.keep(ob, colour, part)


# --- the pieces of Suchitoto ---------------------------------------------------------------
def casa(k, x, y, z, rz, w=0.16, d=0.11, h=0.085, door=COBALT, band=TERRACOTTA):
    """A Suchitoto house: white lime walls, a deep clay roof, a painted base, a coloured door and a
    window in the same colour, lit warm behind its grille."""
    at = frame(x, y, z, rz)
    fy = -d / 2 - 0.002
    k.box(w, d, h, at(0, 0), WHITE, rz=rz)
    k.roof(w * 1.12, d * 1.38, h * 0.52, at(0, 0, h), ROOF, rz=rz)
    k.box(w * 1.004, 0.004, 0.02, at(0, -d / 2 - 0.001), band, rz=rz)
    k.box(w * 0.2, 0.006, h * 0.7, at(-w * 0.18, fy), door, rz=rz)
    k.box(w * 0.24, 0.006, h * 0.34, at(w * 0.2, fy, h * 0.34), door, rz=rz)
    k.box(w * 0.17, 0.007, h * 0.26, at(w * 0.2, fy, h * 0.38), LIT, rz=rz, lit=True)


def izote(k, x, y, z, s=1.0):
    """Flor de izote, El Salvador's national flower: a spiky rosette and a spike of white bells."""
    for i in range(6):
        a = i * TAU / 6 + 0.3
        rod(k, (x, y, z), (x + math.cos(a) * 0.04 * s, y + math.sin(a) * 0.04 * s, z + 0.05 * s), 0.006 * s, MOSS, seg=3)
    rod(k, (x, y, z), (x, y, z + 0.1 * s), 0.003, LEAF, seg=4)
    k.blob(0.016 * s, (x, y, z + 0.1 * s), WHITE, scale=(0.8, 0.8, 1.3))


def maquilishuat(k, x, y, z, h=0.3):
    """The maquilishuat in bloom: a grey trunk, a few limbs and a loose pink crown."""
    k.cyl(0.013, h * 0.55, (x, y, z), STONE, seg=6, r2=0.009)
    for i, (dx, dy, dz, r) in enumerate(((0, 0, 0.78, 0.36), (0.12, 0.04, 0.68, 0.24), (-0.11, -0.03, 0.7, 0.25))):
        k.blob(h * r, (x + dx * h, y + dy * h, z + dz * h), MAQUILISHUAT if i != 2 else "#d977a6", scale=(1.15, 1.15, 0.72))


def planter(k, x, y, z, colour=BOUGAINVILLEA, w=0.06):
    k.box(w, w, 0.026, (x, y, z), TERRACOTTA)
    k.blob(w * 0.5, (x, y, z + 0.04), colour, scale=(1, 1, 0.8))


def van(k, x, y, z, rz):
    """An electric service van: a white one-box body on dark wheels, dark glass, the accent stripe
    along both sides and a ladder on the roof rack."""
    at = frame(x, y, z, rz)
    ln, w = 0.17, 0.074
    k.box(ln, w, 0.064, at(0, 0, 0.014), WHITE, rz=rz, bevel=0.012)
    k.box(ln * 0.94, w + 0.003, 0.01, at(-0.004, 0, 0.034), ACCENT, rz=rz)
    k.box(0.012, w * 0.84, 0.03, at(ln / 2 - 0.008, 0, 0.046), GLASS_DARK, rz=rz, ry=-0.32)
    k.box(0.04, w + 0.002, 0.02, at(ln / 2 - 0.04, 0, 0.05), GLASS_DARK, rz=rz)
    for dx in (-0.056, 0.054):
        axle(k, 0.015, w + 0.006, at(dx, 0, 0.015), BASALT, seg=8, rz=rz)
    for dy in (-0.018, 0.018):
        k.box(ln * 0.7, 0.004, 0.004, at(-0.01, dy, 0.081), STEEL, rz=rz)
    for i in range(5):
        k.box(0.003, 0.04, 0.003, at(-0.065 + i * 0.027, 0, 0.081), STEEL, rz=rz)


def robot(k, x, y, z, yaw, part):
    """A white industrial robot arm on a dark pedestal; everything above the pedestal is `part`,
    which rocks about the vertical as the arm works along the bench."""
    k.cyl(0.028, 0.03, (x, y, z), GRAPHITE, seg=10)
    k.part(part, (x, y, z))
    at = frame(x, y, z, yaw)
    k.cyl(0.023, 0.022, (x, y, z + 0.03), WHITE, seg=10, part=part)
    k.box(0.04, 0.044, 0.03, at(-0.004, 0, 0.05), WHITE, rz=yaw, part=part)
    shoulder, elbow, wrist = at(0, 0, 0.07), at(-0.03, 0, 0.18), at(0.09, 0, 0.14)
    axle(k, 0.016, 0.05, shoulder, GRAPHITE, seg=10, rz=yaw, part=part)
    beam(k, shoulder, elbow, 0.026, 0.03, WHITE, part)
    axle(k, 0.013, 0.04, elbow, GRAPHITE, seg=10, rz=yaw, part=part)
    beam(k, elbow, wrist, 0.02, 0.022, WHITE, part)
    tip = at(0.1, 0, 0.122)
    rod(k, wrist, tip, 0.011, ACCENT, seg=8, part=part)
    rod(k, tip, at(0.1, 0, 0.098), 0.005, GRAPHITE, seg=6, part=part)
    for dy in (-0.006, 0.006):
        k.box(0.004, 0.003, 0.014, at(0.1, dy, 0.086), STEEL, rz=yaw, part=part)


def build(k):
    top = k.hexbase(COBBLE, r=0.966, rim=STONE)   # the stone rim then ends at radius 0.97
    z = top + 0.006
    # The ground: a grass border, the cobbled town inside it, the workshop's pale stone yard, the
    # dyers' packed earth at the left, and a garden behind the workshop.
    k.poly(k.hexpoints(0.94), 0.003, top, GRASS)
    k.poly(k.hexpoints(0.88), 0.004, top, COBBLE)
    k.poly([(-0.34, -0.44), (0.52, -0.44), (0.52, 0.3), (-0.34, 0.3)], 0.005, top, "#9c917f")
    k.poly([(-0.31, -0.41), (0.49, -0.41), (0.49, 0.3), (-0.31, 0.3)], 0.006, top, PAVING)
    # a cobbled way from the street to the middle door, one outline so no joints overlap
    k.poly([(-0.04, -0.46), (0.04, -0.46), (0.04, -0.34), (0.09, -0.22), (0.09, 0.3), (0.01, 0.3),
            (0.01, -0.22), (-0.04, -0.34)], 0.0068, top, "#958b7e")
    k.poly([(-0.78, -0.27), (-0.36, -0.27), (-0.36, 0.16), (-0.78, 0.16)], 0.005, top, SAND)
    k.poly([(-0.44, 0.5), (0.54, 0.5), (0.0, 0.9)], 0.005, top, GRASS)
    for sx in (-0.09, 0.09):  # kerbs along the cobbled street in from the front corner
        k.box(0.012, 0.42, 0.008, (sx, -0.66, top), STONE)

    # --- the workshop ----------------------------------------------------------------------
    fx0, fx1, fy, wh = -0.34, 0.44, 0.30, 0.17
    k.box(fx1 - fx0, 0.16, wh, ((fx0 + fx1) / 2, 0.44, z), WHITE)                 # the long hall
    k.roof(0.84, 0.3, 0.075, ((fx0 + fx1) / 2, 0.41, z + wh), ROOF)              # clay tiles
    doors = ((-0.265, -0.135, COBALT), (-0.02, 0.12, TERRACOTTA), (0.245, 0.375, TURQUOISE))
    edges = [fx0] + [v for a, b, _ in doors for v in (a, b)] + [fx1]
    for a, b in zip(edges[0::2], edges[1::2]):                                     # the piers
        k.box(b - a, 0.06, wh, ((a + b) / 2, fy + 0.03, z), WHITE)
        k.box(b - a + 0.002, 0.004, 0.026, ((a + b) / 2, fy - 0.001, z), INDIGO[0])  # indigo base
    dh = 0.135
    for n, (a, b, col) in enumerate(doors):
        cx, ww = (a + b) / 2, b - a
        k.box(ww, 0.06, wh - dh, (cx, fy + 0.03, z + dh), WHITE)                    # lintel
        for sx in (a - 0.004, b + 0.004):                                          # painted jambs
            k.box(0.008, 0.006, dh + 0.008, (sx, fy - 0.002, z), col)
        k.box(ww + 0.016, 0.006, 0.009, (cx, fy - 0.002, z + dh), col)             # and head
        k.box(ww, 0.004, dh, (cx, fy + 0.058, z), LIT, lit=True)                   # the lit workshop
        # the timber leaves, swung open outwards
        for side, hx in ((-1, a), (1, b)):
            ang = math.radians(62) * side
            lw = ww / 2
            ax, ay = hx + side * 0.003, fy - 0.004
            dx, dy = side * math.cos(ang) * lw / 2, -abs(math.sin(ang)) * lw / 2
            rz = math.atan2(dy, dx)
            k.box(lw, 0.006, dh * 0.97, (ax + dx, ay + dy, z), WOOD, rz=rz)
            k.box(lw * 0.7, 0.008, 0.006, (ax + dx, ay + dy, z + dh * 0.33), WOOD_DARK, rz=rz)
            k.box(lw * 0.7, 0.008, 0.006, (ax + dx, ay + dy, z + dh * 0.7), WOOD_DARK, rz=rz)
    # inside, against the light: a bench, a machine, a maker
    k.box(0.09, 0.02, 0.045, (-0.2, fy + 0.045, z), WOOD_DARK)
    k.box(0.05, 0.022, 0.07, (0.31, fy + 0.044, z), GRAPHITE)
    k.person((0.07, fy + 0.04, z), COBALT, h=0.07)
    # windows with painted frames and timber grilles on the end piers
    for cx, col in ((-0.3025, OCHRE), (0.4075, COBALT)):
        k.box(0.044, 0.006, 0.07, (cx, fy - 0.002, z + 0.06), col)
        k.box(0.032, 0.007, 0.056, (cx, fy - 0.002, z + 0.067), LIT, lit=True)
        for i in range(3):
            k.box(0.003, 0.009, 0.056, (cx - 0.01 + i * 0.01, fy - 0.003, z + 0.067), WOOD_DARK)
    k.box(fx1 - fx0 + 0.01, 0.07, 0.012, ((fx0 + fx1) / 2, fy + 0.032, z + wh - 0.004), STONE)  # cornice

    # The parapet over the middle door: a white bay in the colonial manner, stepped at the top,
    # carrying the gears; the great gear's upper teeth break its line against the sky.
    gx, gz = 0.05, z + 0.32
    pt = gz + 0.04
    k.box(0.34, 0.05, pt - (z + wh) + 0.002, (gx, fy + 0.025, z + wh - 0.002), WHITE)
    k.box(0.36, 0.056, 0.012, (gx, fy + 0.025, z + wh - 0.004), STONE)
    k.box(0.36, 0.058, 0.012, (gx, fy + 0.026, pt), STONE)                          # its cornice
    for sx in (gx - 0.13, gx + 0.13):                                               # stepped shoulders
        k.box(0.06, 0.046, 0.03, (sx, fy + 0.028, pt + 0.012), WHITE)
        k.box(0.068, 0.05, 0.008, (sx, fy + 0.028, pt + 0.042), STONE)
    for sx in (gx - 0.17, gx + 0.17):                                               # pilasters
        k.box(0.022, 0.008, pt - z, (sx, fy - 0.003, z), WHITE)

    # The great gear and the small one, meshed: 16 teeth to 8, so the small one turns twice as fast.
    gy = fy - 0.014
    rp, alpha = 0.125, math.radians(-28)
    big = k.part("spin_y_0.4_gear", (gx, gy, gz))
    gear(k, (gx, gy, gz), rp, 16, 0.016, GOLD, big, alpha + math.pi / 16, rp - 1.2 * 2 * rp / 16 - 0.026)
    for i in range(5):
        a = alpha + i * TAU / 5
        beam(k, (gx + math.cos(a) * 0.03, gy, gz + math.sin(a) * 0.03),
             (gx + math.cos(a) * 0.085, gy, gz + math.sin(a) * 0.085), 0.012, 0.016, GOLD, big)
    axle(k, 0.034, 0.02, (gx, gy, gz), GOLD, seg=14, part=big)
    axle(k, 0.016, 0.026, (gx, gy - 0.002, gz), ACCENT, seg=10, part=big)
    axle(k, 0.01, 0.04, (gx, fy + 0.005, gz), GRAPHITE, seg=8)                      # the axle in the wall
    px, pz = gx + (rp + rp / 2) * math.cos(alpha), gz + (rp + rp / 2) * math.sin(alpha)
    small = k.part("spin_y_-0.8_pinion", (px, gy, pz))
    gear(k, (px, gy, pz), rp / 2, 8, 0.014, STEEL, small, alpha + math.pi, 0.016)
    axle(k, 0.019, 0.022, (px, gy, pz), GRAPHITE, seg=10, part=small)
    axle(k, 0.008, 0.06, (px, fy + 0.02, pz), GRAPHITE, seg=8)
    k.box(0.05, 0.016, 0.05, (px, fy + 0.006, pz - 0.025), STEEL)                   # its bracket

    # Solar glass on the clay roof, either side of the parapet.
    slope = math.atan2(0.075, 0.15)
    for x0, x1 in ((-0.33, -0.14), (0.3, 0.43)):
        for i in range(2):
            yy = fy - 0.02 + 0.04 + i * 0.05
            zz = z + wh + (yy - (fy - 0.035)) * math.tan(slope) + 0.004
            k.box(x1 - x0, 0.042, 0.004, ((x0 + x1) / 2, yy, zz), SOLAR, rx=slope)
    # bougainvillea over the left corner, wall lanterns by the middle door
    k.blob(0.045, (fx0 + 0.02, fy - 0.01, z + 0.13), BOUGAINVILLEA, scale=(1.2, 0.5, 1.0))
    for sx in (-0.045, 0.145):
        k.box(0.014, 0.012, 0.02, (sx, fy - 0.008, z + 0.11), LIT, lit=True)
        k.box(0.018, 0.016, 0.004, (sx, fy - 0.008, z + 0.13), GRAPHITE)

    # A ladder against the right of the facade.
    for sx in (0.39, 0.42):
        beam(k, (sx, fy - 0.07, z), (sx, fy - 0.006, z + 0.205), 0.004, 0.006, WOOD)
    for i in range(1, 6):
        f = i / 6
        k.box(0.034, 0.004, 0.004, (0.405, fy - 0.07 + 0.064 * f, z + 0.205 * f), WOOD)

    # --- the yard ------------------------------------------------------------------------
    # The robot cell: the arm, its bench and the piece it is shaping.
    robot(k, 0.1, 0.05, z, -0.35, "sway_0.45_robot")
    k.box(0.15, 0.07, 0.008, (0.21, -0.03, z + 0.052), WOOD)
    for dx in (-0.065, 0.065):
        for dy in (-0.028, 0.028):
            k.box(0.006, 0.006, 0.052, (0.21 + dx, -0.03 + dy, z), GRAPHITE)
    k.box(0.05, 0.03, 0.018, (0.2, -0.03, z + 0.06), WOOD_DARK)
    k.box(0.03, 0.022, 0.01, (0.25, -0.025, z + 0.06), INDIGO[2])
    # The tool wall: a pegboard on two posts, tools hung in rows.
    tx, ty = -0.19, -0.06
    for sx in (-0.08, 0.08):
        k.box(0.01, 0.01, 0.11, (tx + sx, ty + 0.004, z), WOOD_DARK)
    k.box(0.16, 0.008, 0.08, (tx, ty, z + 0.03), "#cdb48e")
    for i in range(6):
        cx = tx - 0.06 + i * 0.024
        k.box(0.004, 0.004, 0.03, (cx, ty - 0.005, z + 0.07), WOOD if i % 2 else TERRACOTTA)
        k.box(0.014, 0.005, 0.006, (cx, ty - 0.006, z + 0.094), GRAPHITE if i % 2 else STEEL)
        k.box(0.006, 0.004, 0.024, (cx + 0.006, ty - 0.005, z + 0.04), STEEL if i % 3 else GRAPHITE)
    k.box(0.15, 0.03, 0.004, (tx, ty - 0.016, z + 0.034), WOOD_DARK)
    # Red tool chests and toolboxes.
    for x, y, h in ((0.34, 0.12, 0.06), (0.4, 0.12, 0.045)):
        k.box(0.05, 0.035, h, (x, y, z), CHEST_RED)
        for j in range(3):
            k.box(0.046, 0.002, 0.002, (x, y - 0.018, z + h * (0.3 + 0.22 * j)), STEEL)
    for x, y, col in ((-0.07, -0.1, CHEST_RED), (0.3, -0.12, ACCENT)):
        k.box(0.036, 0.018, 0.016, (x, y, z), col)
        k.box(0.026, 0.004, 0.006, (x, y, z + 0.016), GRAPHITE)
    # Timber planks stacked by the left door.
    for i in range(3):
        k.box(0.13, 0.03, 0.008, (-0.2, 0.2 - i * 0.002, z + i * 0.009), WOOD if i % 2 else "#a8764e", rz=0.05 * i)

    # Tomorrow's making in the middle of the yard: a gantry printer laying a small earthen kiln,
    # ring on ring of clay, the old craft's material in a new hand.
    qx, qy = 0.04, -0.25
    for dx in (-0.085, 0.085):
        for dy in (-0.055, 0.055):
            k.box(0.008, 0.008, 0.16, (qx + dx, qy + dy, z), STEEL)
        k.box(0.012, 0.13, 0.01, (qx + dx, qy, z + 0.16), GRAPHITE)
    k.box(0.18, 0.016, 0.012, (qx, qy, z + 0.15), WHITE)
    k.box(0.026, 0.028, 0.03, (qx + 0.04, qy, z + 0.12), WHITE)
    k.box(0.005, 0.005, 0.048, (qx + 0.04, qy, z + 0.074), GRAPHITE)
    k.cyl(0.05, 0.07, (qx, qy, z), TERRACOTTA, seg=16, r2=0.042)
    for i in range(3):
        k.cyl(0.0506 - i * 0.0028, 0.003, (qx, qy, z + 0.018 * (i + 1)), "#8e4a32", seg=16)
    k.cyl(0.035, 0.002, (qx, qy, z + 0.07), BASALT, seg=16)

    # A cargo e-trike, its box loaded with bolts of indigo cloth for the shops.
    at = frame(-0.2, -0.3, z, 0.35)
    k.box(0.07, 0.05, 0.035, at(0.03, 0, 0.02), WOOD, rz=0.35)
    for i in range(3):
        rod(k, at(0.008 + i * 0.022, -0.022, 0.062), at(0.008 + i * 0.022, 0.022, 0.062), 0.008, INDIGO[i % 3 + 1], seg=8)
    beam(k, at(-0.005, 0, 0.03), at(-0.06, 0, 0.034), 0.006, 0.006, GRAPHITE)
    rod(k, at(-0.05, 0, 0.03), at(-0.045, 0, 0.065), 0.003, GRAPHITE, seg=4)
    k.box(0.016, 0.01, 0.004, at(-0.045, 0, 0.065), GRAPHITE, rz=0.35)
    for dx, dy in ((0.03, -0.028), (0.03, 0.028), (-0.065, 0)):
        axle(k, 0.014, 0.005, at(dx, dy, 0.014), BASALT, seg=8, rz=0.35)
    k.person((-0.27, -0.33, z), TURQUOISE, h=0.066)

    # A garden island at the front left: grass, an izote, a bench in the shade of the lamp.
    k.poly([(-0.66, -0.46), (-0.38, -0.46), (-0.38, -0.3), (-0.66, -0.3)], 0.006, top, GRASS)
    izote(k, -0.6, -0.4, z, s=1.1)
    k.bench((-0.47, -0.4, z))
    k.bush((-0.42, -0.33, z), r=0.03, colour=LEAF_LIGHT)

    # The van at its charging post.
    van(k, 0.42, -0.24, z, 0.42)
    k.box(0.016, 0.012, 0.075, (0.58, -0.17, z), GRAPHITE)
    k.box(0.012, 0.004, 0.02, (0.58, -0.177, z + 0.045), STEEL)
    beam(k, (0.575, -0.178, z + 0.04), (0.49, -0.2, z + 0.03), 0.003, 0.003, GRAPHITE)

    # The water tank on its tower at the right.
    wx, wy = 0.66, 0.27
    for dx, dy in ((-0.045, -0.045), (0.045, -0.045), (0.045, 0.045), (-0.045, 0.045)):
        rod(k, (wx + dx * 1.2, wy + dy * 1.2, z), (wx + dx, wy + dy, z + 0.2), 0.005, STEEL, seg=5)
    for side in ((-0.045, -0.045, 0.045, -0.045), (-0.045, -0.045, -0.045, 0.045)):
        beam(k, (wx + side[0] * 1.1, wy + side[1] * 1.1, z + 0.08), (wx + side[2] * 1.1, wy + side[3] * 1.1, z + 0.08), 0.004, 0.004, STEEL)
    k.box(0.11, 0.11, 0.008, (wx, wy, z + 0.2), GRAPHITE)
    k.cyl(0.062, 0.085, (wx, wy, z + 0.208), WHITE, seg=14)
    k.cyl(0.064, 0.03, (wx, wy, z + 0.293), WHITE, seg=14, r2=0.012)
    for i in range(4):
        k.box(0.026, 0.004, 0.003, (wx - 0.06, wy - 0.05, z + 0.03 + i * 0.045), STEEL)
    rod(k, (wx - 0.045, wy - 0.02, z + 0.21), (fx1 + 0.002, wy + 0.04, z + 0.12), 0.004, GRAPHITE, seg=5)

    # --- the indigo yard at the left ----------------------------------------------------
    for (x0, x1, y, n0) in ((-0.74, -0.4, -0.17, 0), (-0.72, -0.38, -0.03, 2)):
        for sx in (x0, x1):
            k.cyl(0.006, 0.135, (sx, y, z), WOOD_DARK, seg=5)
        k.box(x1 - x0, 0.003, 0.003, ((x0 + x1) / 2, y, z + 0.128), GRAPHITE)
        n = 6
        for i in range(n):
            cx = x0 + (i + 0.5) * (x1 - x0) / n
            ln = 0.085 + 0.014 * ((i + n0) % 3)
            k.box((x1 - x0) / n * 0.78, 0.003, ln, (cx, y, z + 0.128 - ln), INDIGO[(i + n0) % 4], rx=0.06 * ((i % 2) * 2 - 1))
    for i, x in enumerate((-0.7, -0.6, -0.5)):
        k.cyl(0.03, 0.032, (x, 0.08, z), STONE, seg=10)
        k.cyl(0.025, 0.004, (x, 0.08, z + 0.03), INDIGO[0] if i != 1 else INDIGO[1], seg=10)
    k.person((-0.55, -0.1, z), INDIGO[2], h=0.066)
    k.person((-0.44, 0.06, z), WHITE, h=0.064)

    # --- Santa Lucía, small and white, at the back left -------------------------------------
    cx, cy, crz = -0.58, 0.37, 0.52
    at = frame(cx, cy, z, crz)
    k.box(0.15, 0.22, 0.13, at(0, 0.03), WHITE, rz=crz)
    k.roof(0.25, 0.17, 0.05, at(0, 0.035, 0.13), ROOF, rz=crz + math.pi / 2)
    k.box(0.2, 0.03, 0.17, at(0, -0.085), WHITE, rz=crz)
    k.roof(0.03, 0.21, 0.055, at(0, -0.085, 0.17), WHITE, rz=crz + math.pi / 2)
    k.box(0.21, 0.034, 0.008, at(0, -0.085, 0.165), STONE, rz=crz)
    for sx in (-0.085, 0.085):
        k.box(0.05, 0.05, 0.23, at(sx, -0.08), WHITE, rz=crz)
        k.box(0.058, 0.058, 0.01, at(sx, -0.08, 0.23), STONE, rz=crz)
        k.box(0.04, 0.04, 0.05, at(sx, -0.08, 0.24), WHITE, rz=crz)
        k.box(0.018, 0.042, 0.026, at(sx, -0.08, 0.252), BASALT, rz=crz)
        k.cyl(0.024, 0.03, at(sx, -0.08, 0.29), WHITE, seg=8, r2=0.004)
        k.box(0.003, 0.003, 0.03, at(sx, -0.08, 0.316), GOLD, rz=crz)
        k.box(0.014, 0.003, 0.003, at(sx, -0.08, 0.333), GOLD, rz=crz)
    k.box(0.05, 0.006, 0.08, at(0, -0.102), WOOD_DARK, rz=crz)
    k.box(0.03, 0.006, 0.03, at(0, -0.102, 0.11), LIT, rz=crz, lit=True)
    for i in range(2):
        k.box(0.16 - i * 0.03, 0.03, 0.012, at(0, -0.12 - 0.026 + i * 0.012, i * 0.012), STONE, rz=crz)

    # --- the neighbours on the street in from the front -------------------------------------
    houses = ((0.32, COBALT, OCHRE), (0.58, TERRACOTTA, TURQUOISE))
    for t, door, band in houses:
        for side in (-1, 1):
            ex, ey = side * 0.84 * t, -0.97 + 0.485 * t
            hx, hy = ex - side * 0.5 * 0.125, ey + 0.866 * 0.125
            casa(k, hx, hy, z, -0.52 * side, door=door if side < 0 else band, band=band if side < 0 else door)
            sw = frame(hx, hy, top, -0.52 * side)
            k.box(0.17, 0.035, 0.006, sw(0, -0.075), STONE, rz=-0.52 * side)

    # Planters, izote and lamps along the street and round the yard.
    for x, y in ((-0.16, -0.78), (0.16, -0.78)):
        izote(k, x, y, z)
    for x, y in ((-0.3, -0.36), (0.5, 0.06), (-0.3, 0.24), (0.47, -0.42)):
        planter(k, x, y, z)
    for x, y in ((-0.12, -0.48), (0.12, -0.48), (-0.36, -0.3), (0.56, -0.02), (-0.12, -0.86)):
        k.lamp((x, y, z), h=0.13)

    # The maquilishuat trees behind the workshop, and a green one at the front right corner.
    maquilishuat(k, -0.22, 0.66, z, h=0.32)
    maquilishuat(k, 0.33, 0.63, z, h=0.28)
    k.tree((0.7, -0.1, z), h=0.24, colour=LEAF)

    # People at work and passing through.
    for (x, y), col in zip(((0.26, -0.09), (-0.19, -0.12), (0.38, 0.2), (0.33, -0.33), (0.13, -0.3),
                            (-0.05, -0.62), (0.06, -0.7), (0.2, 0.22), (-0.06, -0.08), (0.2, -0.4)),
                           (OCHRE, COBALT, CHEST_RED, WHITE, INDIGO[1], TERRACOTTA, TURQUOISE, GRAPHITE,
                            WHITE, OCHRE)):
        k.person((x, y, z), col, h=0.066)


run(build, "services")
