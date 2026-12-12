"""
YavayaGo (AX-D085): Honduras, a logistics hub of tomorrow. At the centre the YAVAYA depot: a
sleek low black pavilion with a gold band and a cantilevered roof, its glass front lit warm, an
open loading bay facing the viewer with kraft parcels riding out on a short conveyor to a robot
arm, and a wall of parcel lockers with orange doors. Around it a paved apron of e-cargo bikes at
their charging posts, electric vans and couriers. The loop road Roxi rides rings the apron (the
app adds her on her YAVAYA motorcycle). Outside the ring: a drone tower with landing decks at
the back right, a solar canopy over parked cars at the back left, a container yard with a
gantry at the back (Puerto Cortés is Central America's great port), Honduran pines, a mango
tree with its fruit seller, lamps, palms, and the flag of Honduras over the gardens.
Run: python yavayago.py -- <out folder> [--no-render]
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from wkit import (ASPHALT, BASALT, COBALT, FOREST, GLASS, GLASS_DARK, GOLD, GRAPHITE, GRASS, LEAF, LEAF_LIGHT, LIT,
                  MOSS, PAVING, SOLAR, STEEL, STONE, TAU, TERRACOTTA, TEXTILE, WHITE, WOOD, WOOD_DARK, run)

import bmesh  # after the kit, which loads Blender's own modules first
import bpy

ACCENT = "#ff8c4a"                    # YAVAYA orange: locker doors, cargo boxes, couriers' vests
KRAFT = ("#b98a5a", "#a87c52", "#c49a6a")
TAPE = "#dcc8a4"
PAINT = "#e6dcc4"                     # pale road and bay markings
HN_BLUE = "#1aa3da"                   # the turquoise blue of the flag of Honduras
MANGO = "#f0a030"
CONTAINERS = ("#3e5a8c", "#8c3a2e", "#3f8a86", "#b8bbc0", ACCENT)

# The loop road Roxi rides: it must match the app exactly.
ROAD_R, ROAD_W, ROAD_TOP = 0.633, 0.2, 0.056
ROAD_IN, ROAD_OUT = ROAD_R - ROAD_W / 2, ROAD_R + ROAD_W / 2


# --- this world's own helpers -----------------------------------------------------------------
def ring(k, r0, r1, z, h, colour, seg=72, a0=0.0, a1=TAU, part="body"):
    """An annulus (or a sector of one) from z to z + h: roads, kerbs, hedges along a curve."""
    full = abs(a1 - a0 - TAU) < 1e-6
    n = seg if full else max(2, int(seg * (a1 - a0) / TAU))
    bm = bmesh.new()
    cols = []
    for i in range(n + (0 if full else 1)):
        a = a0 + (a1 - a0) * i / n
        c, s = math.cos(a), math.sin(a)
        cols.append([bm.verts.new((r * c, r * s, zz)) for r, zz in ((r0, z), (r1, z), (r1, z + h), (r0, z + h))])
    pairs = list(zip(cols, cols[1:])) + ([(cols[-1], cols[0])] if full else [])
    # Outer wall, top and inner wall, wound to face outward; the bottom lies on the ground unseen.
    for p, q in pairs:
        for j in range(1, 4):
            bm.faces.new((p[j], q[j], q[(j + 1) % 4], p[(j + 1) % 4]))
    if not full:
        bm.faces.new(cols[0])
        bm.faces.new(cols[-1][::-1])
    mesh = bpy.data.meshes.new("ring")
    bm.to_mesh(mesh)
    bm.free()
    ob = bpy.data.objects.new("ring", mesh)
    bpy.context.collection.objects.link(ob)
    return k.keep(ob, colour, part)


def flats(k, quads, colour, lit=False, part="body"):
    """Paint and inlays: many flat quads in one mesh, each given by four corners wound so the
    visible side sees them counter-clockwise (two triangles each, cheaper than boxes)."""
    bm = bmesh.new()
    for q in quads:
        bm.faces.new([bm.verts.new(p) for p in q])
    mesh = bpy.data.meshes.new("flats")
    bm.to_mesh(mesh)
    bm.free()
    ob = bpy.data.objects.new("flats", mesh)
    bpy.context.collection.objects.link(ob)
    return k.keep(ob, colour, part, lit)


def ground_rect(cx, cy, w, d, z, rz=0.0):
    """A flat rectangle lying on the ground, facing up."""
    c, s = math.cos(rz), math.sin(rz)
    pts = [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]
    return [(cx + x * c - y * s, cy + x * s + y * c, z) for x, y in pts]


def front_rect(cx, y, z0, w, h):
    """A flat rectangle standing on a wall that faces the viewer (-y)."""
    return [(cx - w / 2, y, z0), (cx + w / 2, y, z0), (cx + w / 2, y, z0 + h), (cx - w / 2, y, z0 + h)]


def local(x, y, z, rz):
    c, s = math.cos(rz), math.sin(rz)
    return lambda dx, dy, dz=0.0: (x + dx * c - dy * s, y + dx * s + dy * c, z + dz)


def parcel(k, at, s, rz=0.0, n=0, tape=True, part="body"):
    """A kraft-brown parcel, taped across the top."""
    x, y, z = at
    k.box(s, s * 0.8, s * 0.7, (x, y, z), KRAFT[n % len(KRAFT)], rz=rz, part=part)
    if tape:
        k.box(s * 0.22, s * 0.82, 0.0012, (x, y, z + s * 0.7), TAPE, rz=rz, part=part)


def wheels(k, p, rz, xs, r, width, colour=BASALT, seg=6):
    """Pairs of wheels as one axle cylinder each, across the vehicle (cheaper than four discs)."""
    for dx in xs:
        x, y, z = p(dx, 0.0, r)
        # The kit lifts a cylinder by half its length before turning it, so lower it to match.
        k.cyl(r, width, (x, y, z - width / 2), colour, seg=seg, rx=math.pi / 2, rz=rz)


def cargo_bike(k, at, rz=0.0):
    """A YAVAYA e-cargo bike: a long low frame, two wheels and an orange box over the front wheel."""
    p = local(*at, rz)
    wheels(k, p, rz, (-0.026, 0.03), 0.011, 0.004, seg=5)
    k.box(0.06, 0.006, 0.006, p(0.0, 0.0, 0.012), GRAPHITE, rz=rz)
    k.box(0.026, 0.022, 0.02, p(0.026, 0.0, 0.022), ACCENT, rz=rz)
    k.box(0.012, 0.007, 0.003, p(-0.02, 0.0, 0.032), BASALT, rz=rz)
    k.box(0.004, 0.018, 0.03, p(-0.004, 0.0, 0.014), GRAPHITE, rz=rz)


def charger(k, at, rz=0.0):
    """An e-bike charging post: a slim black pillar, an orange collar and a gold cap."""
    x, y, z = at
    k.box(0.012, 0.008, 0.06, (x, y, z), GRAPHITE, rz=rz)
    k.box(0.0125, 0.0085, 0.008, (x, y, z + 0.052), ACCENT, rz=rz)


def van(k, at, rz=0.0):
    """An electric delivery van: white, an orange band, dark glass, the front facing local +x."""
    p = local(*at, rz)
    k.box(0.11, 0.05, 0.046, p(0.0, 0.0, 0.008), WHITE, rz=rz)
    k.box(0.111, 0.051, 0.007, p(0.0, 0.0, 0.026), ACCENT, rz=rz)
    k.box(0.012, 0.044, 0.016, p(0.051, 0.0, 0.034), GLASS_DARK, rz=rz)
    wheels(k, p, rz, (-0.034, 0.034), 0.01, 0.054)


def car(k, at, rz=0.0, colour=WHITE):
    """A small electric car: a body, a dark glass cabin and two axles."""
    p = local(*at, rz)
    k.box(0.1, 0.048, 0.022, p(0.0, 0.0, 0.008), colour, rz=rz)
    k.box(0.052, 0.042, 0.018, p(-0.006, 0.0, 0.03), GLASS_DARK, rz=rz)
    wheels(k, p, rz, (-0.032, 0.032), 0.01, 0.052)


def palm(k, at, h=0.25, lean=0.05, colour=LEAF):
    """A lighter coconut palm than the kit's: a three-piece curving trunk and six fronds."""
    x, y, z = at
    pts = [(x + lean * h * (i / 3) ** 2, y, z + h * i / 3) for i in range(4)]
    for (ax, ay, az), (bx, by, bz) in zip(pts, pts[1:]):
        ln = math.dist((ax, ay, az), (bx, by, bz))
        k.cyl(0.011, ln, ((ax + bx) / 2, ay, (az + bz) / 2 - ln / 2), WOOD, seg=5, r2=0.009, ry=math.atan2(bx - ax, bz - az))
    tx, ty, tz = pts[-1]
    for i in range(6):
        a = i * TAU / 6 + 0.3
        # Fronds kept short (they reach about 0.37 h) so they never hang over the road.
        bpy.ops.mesh.primitive_cone_add(vertices=3, radius1=0.026, radius2=0.0, depth=h * 0.4,
                                        location=(tx + math.cos(a) * h * 0.17, ty + math.sin(a) * h * 0.17, tz - h * 0.03),
                                        rotation=(0, math.radians(100), a))
        ob = bpy.context.object
        ob.scale = (1, 0.35, 1)
        k.keep(ob, colour)


def robot(k, at, rz=0.0):
    """A sidewalk delivery robot: a white six-wheeled tub with an orange lid and a tall flag mast."""
    p = local(*at, rz)
    k.box(0.03, 0.022, 0.018, p(0, 0, 0.006), WHITE, rz=rz)
    k.box(0.026, 0.018, 0.003, p(0, 0, 0.024), ACCENT, rz=rz)
    k.box(0.032, 0.024, 0.006, p(0, 0, 0.0), BASALT, rz=rz)
    k.cyl(0.001, 0.03, p(-0.012, 0.008, 0.024), STEEL, seg=3)


def pine(k, at, h=0.32):
    """A Honduran pine (Pinus oocarpa, the national tree): a bare trunk and tiered dark crowns."""
    x, y, z = at
    k.cyl(0.007, h * 0.4, (x, y, z), WOOD_DARK, seg=5)
    for i, (r, zz, hh) in enumerate(((0.05, 0.28, 0.42), (0.034, 0.56, 0.44))):
        k.cyl(r * h / 0.32, hh * h, (x, y, z + zz * h), (FOREST, MOSS)[i], seg=6, r2=0.004)


def build(k):
    top = k.hexbase(STONE, rim=STONE)
    zg = top + 0.003                     # the garden's top
    za = ROAD_TOP                         # the apron is flush with the road

    # --- the ground: gardens outside the ring, the loop road, kerbs, the paved apron -----------
    k.poly(k.hexpoints(0.94), 0.003, top, GRASS)
    k.cyl(ROAD_IN - 0.012, za - top, (0, 0, top), PAVING, seg=32)
    ring(k, ROAD_IN, ROAD_OUT, top, ROAD_TOP - top, ASPHALT, seg=64)
    ring(k, ROAD_IN - 0.013, ROAD_IN, top, 0.011, STONE, seg=48)
    ring(k, ROAD_OUT, ROAD_OUT + 0.012, top, 0.011, STONE, seg=48)
    # The pale dashed centre line, painted flush (0.0008 proud).
    dashes = []
    for i in range(30):
        a = (i + 0.5) * TAU / 30
        dashes.append(ground_rect(ROAD_R * math.cos(a), ROAD_R * math.sin(a), 0.006, 0.05, ROAD_TOP + 0.0008, rz=a))
    flats(k, dashes, PAINT)

    # A low clipped hedge along the inner kerb frames the apron at the back and sides; the front stays open.
    ring(k, ROAD_IN - 0.034, ROAD_IN - 0.016, za, 0.012, LEAF, seg=48, a0=math.radians(-28), a1=math.radians(208))
    # The entrance: a stone forecourt between the road and the front corner.
    k.poly([(-0.15, -0.73), (-0.15, -0.852), (0.0, -0.93), (0.15, -0.852), (0.15, -0.73)], 0.004, top, PAVING)

    # --- the YAVAYA depot at the centre: low and black so Roxi shows above it as she rides ----
    zp = za + 0.01                        # top of its plinth
    k.box(0.6, 0.33, 0.01, (0, 0.12, za), STONE)
    for cx, w in ((-0.1575, 0.185), (0.1575, 0.185)):
        k.box(w, 0.24, 0.125, (cx, 0.13, zp), BASALT)
    k.box(0.13, 0.15, 0.125, (0, 0.175, zp), BASALT)            # the bay's back
    k.box(0.13, 0.09, 0.03, (0, 0.055, zp + 0.095), BASALT)     # the bay's lintel
    k.box(0.12, 0.004, 0.092, (0, 0.098, zp + 0.002), LIT, lit=True)  # the sorting hall, lit, seen through the bay
    k.cyl(0.009, 0.13, (0, 0.016, zp + 0.086 - 0.065), GRAPHITE, seg=8, ry=math.pi / 2)  # the roller door, rolled up
    for sx in (-0.05, 0.05):                                     # racks of parcels inside the bay
        k.box(0.02, 0.07, 0.004, (sx, 0.06, zp + 0.04), GRAPHITE)
        parcel(k, (sx, 0.05, zp + 0.044), 0.018, n=1, tape=False)
        parcel(k, (sx, 0.075, zp), 0.022, n=2, tape=False)
    # The gold band round the whole pavilion, just under the roof.
    k.box(0.505, 0.245, 0.01, (0, 0.13, zp + 0.112), GOLD)
    # The glass front to the left, lit warm, with slender black mullions and a transom.
    k.box(0.17, 0.004, 0.09, (-0.1575, 0.008, zp + 0.008), LIT, lit=True)
    for i in range(6):
        k.box(0.004, 0.006, 0.09, (-0.2425 + i * 0.034, 0.005, zp + 0.008), GRAPHITE)
    k.box(0.17, 0.006, 0.004, (-0.1575, 0.005, zp + 0.07), GRAPHITE)
    k.box(0.18, 0.012, 0.008, (-0.1575, 0.006, zp), GRAPHITE)
    # The wall of parcel lockers to the right: orange doors in a black frame, a dark screen.
    k.box(0.17, 0.006, 0.1, (0.1575, 0.006, zp + 0.004), GRAPHITE)
    doors, screen = [], []
    for col in range(5):
        for row in range(4):
            cx = 0.0855 + col * 0.0315
            z0 = zp + 0.012 + row * 0.022
            if col == 2 and row in (1, 2):
                continue
            doors.append(front_rect(cx, 0.0025, z0, 0.027, 0.0185))
    screen.append(front_rect(0.0855 + 2 * 0.0315, 0.0025, zp + 0.034, 0.027, 0.04))
    flats(k, doors, ACCENT)
    flats(k, screen, SOLAR)
    # The cantilevered roof: a thin black blade edged in gold, solar glass on top and the Y of
    # YAVAYA inlaid in gold at its front.
    zr = zp + 0.125
    k.box(0.68, 0.42, 0.012, (0, 0.085, zr), BASALT)
    k.box(0.682, 0.005, 0.013, (0, -0.1275, zr), GOLD)
    for sx in (-0.341, 0.341):
        k.box(0.005, 0.42, 0.013, (sx, 0.085, zr), GOLD)
    for sx in (-0.19, 0.19):
        k.solar_roof((sx, 0.115, zr + 0.012), 0.24, 0.23, tilt=0.18)
    k.box(0.1, 0.23, 0.003, (0, 0.115, zr + 0.012), GLASS_DARK)   # the glass roof over the sorting hall
    k.box(0.64, 0.05, 0.005, (0, 0.265, zr + 0.012), MOSS)        # a strip of roof garden along the back
    # The Y of YAVAYA, inlaid big on the roof's front (a flat gold, so it reads as gold from above).
    yz = zr + 0.0125
    flats(k, [ground_rect(0, -0.085, 0.018, 0.06, yz),
              ground_rect(-0.02, -0.038, 0.017, 0.052, yz, rz=0.62),
              ground_rect(0.02, -0.038, 0.017, 0.052, yz, rz=-0.62)], "#cfa64e")

    # --- the loading bay: a short conveyor, parcels riding out, a robot arm, a cargo bike -----
    k.box(0.05, 0.21, 0.01, (0, -0.06, za + 0.024), GRAPHITE)
    k.box(0.044, 0.21, 0.003, (0, -0.06, za + 0.034), BASALT)
    for sx in (-0.026, 0.026):
        k.box(0.003, 0.21, 0.006, (sx, -0.06, za + 0.034), STEEL)
        for y in (-0.15, -0.03):
            k.box(0.004, 0.004, 0.024, (sx * 0.8, y, za), GRAPHITE)
    for i, (y, s) in enumerate(((0.01, 0.028), (-0.05, 0.024), (-0.11, 0.032))):
        parcel(k, (0, y, za + 0.037), s, rz=0.1 * (i - 1), n=i)
    # The robot arm at the end of the line, lifting a parcel toward the bike.
    ax, ay = 0.06, -0.185
    k.cyl(0.016, 0.01, (ax, ay, za), GRAPHITE, seg=10)
    k.cyl(0.01, 0.012, (ax, ay, za + 0.01), STEEL, seg=8)
    k.box(0.01, 0.01, 0.05, (ax, ay, za + 0.016), WHITE, ry=-0.35, bevel=0.002)
    k.ball(0.008, (ax - 0.018, ay, za + 0.064), ACCENT, seg=8, rings=5)
    k.box(0.045, 0.008, 0.008, (ax - 0.04, ay, za + 0.058), WHITE, ry=0.25, bevel=0.002)
    parcel(k, (ax - 0.064, ay, za + 0.04), 0.022, n=2)
    cargo_bike(k, (-0.02, -0.215, za), rz=0.0)
    k.person((-0.07, -0.19, za), ACCENT, h=0.06)

    # --- the apron: bike bays and their charging posts, vans, a pallet, robots, people -------
    bays = []
    for i, x in enumerate((-0.36, -0.29, -0.22)):
        cargo_bike(k, (x, -0.31, za), rz=-math.pi / 2 + 0.02 * i)
        charger(k, (x, -0.255, za))
    for x in (-0.395, -0.325, -0.255, -0.185):
        bays.append(ground_rect(x, -0.31, 0.003, 0.09, za + 0.0008))
    bays.append(ground_rect(-0.29, -0.355, 0.213, 0.003, za + 0.0008))
    # E-bike charging row along the left of the depot.
    for i, y in enumerate((-0.07, 0.01, 0.09, 0.17)):
        charger(k, (-0.455, y, za))
        if i != 2:
            cargo_bike(k, (-0.41, y, za), rz=math.pi + 0.03)
        bays.append(ground_rect(-0.415, y + 0.04, 0.08, 0.003, za + 0.0008))
    # Two electric vans parked nose out at the right, a third backed to the rear dock.
    for y in (-0.02, 0.1):
        van(k, (0.425, y, za), rz=-math.pi / 2)
        bays.append(ground_rect(0.425, y + 0.06, 0.07, 0.003, za + 0.0008))
    van(k, (0.12, 0.36, za), rz=-math.pi / 2)
    k.box(0.06, 0.004, 0.07, (0.12, 0.252, zp), GRAPHITE)        # the rear dock door
    flats(k, bays, PAINT)
    # A pallet of parcels waiting, a courier with his tablet, two robots heading out.
    k.box(0.07, 0.05, 0.008, (0.2, -0.26, za), WOOD)
    for i, (dx, dy, dz, s) in enumerate(((-0.017, -0.01, 0, 0.03), (0.017, -0.008, 0, 0.028), (0.0, 0.012, 0, 0.032),
                                         (-0.006, -0.004, 0.022, 0.026))):
        parcel(k, (0.2 + dx, -0.26 + dy, za + 0.008 + dz), s, rz=0.15 * i, n=i, tape=(dz > 0))
    k.person((0.255, -0.27, za), ACCENT, h=0.064)
    robot(k, (0.03, -0.31, za), rz=-1.5)
    robot(k, (-0.025, -0.41, za), rz=-1.6)
    # The couriers' café at the right: Honduran coffee from a white kiosk with a lit hatch, two
    # tables under white parasols.
    kx, ky = 0.35, -0.3
    k.box(0.07, 0.05, 0.06, (kx, ky, za), WHITE)
    k.box(0.04, 0.004, 0.022, (kx, ky - 0.026, za + 0.028), LIT, lit=True)
    k.box(0.08, 0.06, 0.005, (kx, ky - 0.004, za + 0.06), "#cfa64e")
    k.box(0.05, 0.014, 0.003, (kx, ky - 0.034, za + 0.026), WOOD)
    for tx_, ty_ in ((0.265, -0.39), (0.18, -0.445)):
        k.cyl(0.012, 0.022, (tx_, ty_, za), WHITE, seg=6, r2=0.004)
        k.cyl(0.0015, 0.08, (tx_, ty_, za), STEEL, seg=4)
        k.cone(0.034, 0.018, (tx_, ty_, za + 0.07), WHITE, seg=8)
    k.person((0.29, -0.4, za), TEXTILE[3], h=0.06)
    k.person((0.155, -0.43, za), ACCENT, h=0.06)
    # A YAVAYA point at the front left: a curved-on-plan wall of lockers facing the forecourt.
    lrz = -0.56
    p = local(-0.27, -0.415, za, lrz)
    k.box(0.15, 0.03, 0.075, p(0, 0), GRAPHITE, rz=lrz)
    k.box(0.156, 0.036, 0.006, p(0, 0, 0.075), "#cfa64e", rz=lrz)
    cells = []
    for col in range(5):
        for row in range(3):
            cx_ = -0.058 + col * 0.029
            z0 = 0.008 + row * 0.022
            cells.append([p(cx_ - 0.0125, -0.0158, z0), p(cx_ + 0.0125, -0.0158, z0),
                          p(cx_ + 0.0125, -0.0158, z0 + 0.019), p(cx_ - 0.0125, -0.0158, z0 + 0.019)])
    flats(k, cells, ACCENT)
    k.person(p(-0.1, 0.0), TEXTILE[5], h=0.062)
    # A pale walk from the road to the bay, benches and planters with small palms.
    k.box(0.12, 0.26, 0.001, (0, -0.395, za), "#cbbfa8")
    for sx in (-1, 1):
        k.box(0.06, 0.06, 0.018, (sx * 0.4, -0.2, za), BASALT)
        k.box(0.054, 0.054, 0.003, (sx * 0.4, -0.2, za + 0.018), MOSS)
        palm(k, (sx * 0.4, -0.2, za + 0.018), h=0.118, lean=0.06 * sx)
    k.bench((-0.12, -0.46, za), rz=-0.2)
    # A small garden behind the depot with a shade tree and a bench for the crews.
    k.poly([(-0.42, 0.29), (-0.05, 0.29), (-0.05, 0.42), (-0.25, 0.44), (-0.36, 0.33)], 0.004, za, LEAF_LIGHT)
    k.tree((-0.22, 0.37, za), h=0.16, colour=LEAF)
    k.tree((-0.33, 0.32, za), h=0.12, colour=MOSS)
    k.bench((-0.12, 0.34, za + 0.004), rz=math.pi)
    for (x, y), col in zip(((-0.14, -0.12), (0.06, -0.27), (-0.12, -0.38), (0.3, -0.12), (-0.33, 0.12), (0.27, 0.32),
                            (-0.05, -0.47)), (ACCENT, TEXTILE[2], TEXTILE[0], ACCENT, TEXTILE[4], ACCENT, TEXTILE[5])):
        k.person((x, y, za), col, h=0.062)

    # --- outside the ring, back right: the drone tower and its landing decks ---------------
    tx, ty = 0.725, 0.418
    k.cyl(0.05, 0.016, (tx, ty, zg), GRAPHITE, seg=6)
    k.cyl(0.024, 0.55, (tx, ty, zg + 0.016), BASALT, seg=10, r2=0.018)
    for zz, (ox, oy), r in ((0.27, (0.012, 0.0), 0.058), (0.41, (-0.006, 0.01), 0.064), (0.54, (0.0, 0.0), 0.07)):
        cx, cy = tx + ox, ty + oy
        k.cyl(r, 0.008, (cx, cy, zg + zz), GRAPHITE, seg=12)
        k.cyl(r + 0.004, 0.004, (cx, cy, zg + zz + 0.002), GOLD, seg=12)   # the deck's gold rim
        flats(k, [ground_rect(cx, cy, 0.008, 0.04, zg + zz + 0.0085), ground_rect(cx, cy, 0.03, 0.008, zg + zz + 0.0086)], ACCENT)
    k.cyl(0.032, 0.04, (tx, ty, zg + 0.46), GLASS_DARK, seg=12)       # the control cabin, lit warm
    k.cyl(0.0325, 0.012, (tx, ty, zg + 0.474), LIT, seg=12, lit=True)
    # A drone resting on the low deck: a pod, crossed arms, four rotor plates.
    k.box(0.03, 0.022, 0.01, (tx + 0.01, ty - 0.02, zg + 0.279), GRAPHITE)
    for a in (0.785, -0.785):
        k.box(0.06, 0.004, 0.003, (tx + 0.01, ty - 0.02, zg + 0.287), STEEL, rz=a)
    flats(k, [ground_rect(tx + 0.01 + 0.021 * sx, ty - 0.02 + 0.021 * sy, 0.016, 0.016, zg + 0.2905)
              for sx in (-1, 1) for sy in (-1, 1)], STEEL)
    parcel(k, (tx - 0.02, ty + 0.02, zg + 0.418), 0.018, n=1, tape=False)
    # The radar on top turns slowly.
    radar = k.part("spin_z_0.7_radar", (tx, ty, zg + 0.548))
    k.cyl(0.003, 0.03, (tx, ty, zg + 0.548), STEEL, seg=5, part=radar)
    k.box(0.05, 0.006, 0.014, (tx, ty + 0.004, zg + 0.572), WHITE, part=radar, rx=0.3)
    k.ball(0.005, (tx, ty, zg + 0.58), GOLD, seg=6, rings=4, part=radar)

    # --- back left: the solar canopy over the car park -------------------------------------
    cx, cy, crz = -0.719, 0.415, math.radians(60)
    p = local(cx, cy, zg, crz)
    k.box(0.2, 0.13, 0.003, p(0, 0), "#cbbfa8", rz=crz)
    for dx in (-0.045, 0.045):
        car(k, p(dx, -0.002), rz=crz + math.pi / 2, colour=(WHITE if dx < 0 else COBALT))
        charger(k, p(dx, 0.062), rz=crz)
    k.canopy((cx, cy, zg), w=0.2, d=0.13, h=0.16, slats=5, rz=crz, tilt=0.16)
    k.box(0.2, 0.004, 0.006, p(0, -0.065, 0.155), GOLD, rz=crz)

    # --- the back: a little container yard under its gantry, Puerto Cortés in miniature ----
    for i, (x, y, lvl, n) in enumerate(((-0.11, 0.79, 0, 0), (0.0, 0.79, 0, 2), (0.11, 0.79, 0, 1),
                                         (-0.11, 0.835, 0, 3), (0.0, 0.835, 0, 4), (0.11, 0.835, 0, 2),
                                         (-0.11, 0.79, 1, 4), (0.0, 0.835, 1, 0), (-0.11, 0.835, 1, 1))):
        z = zg + lvl * 0.036
        k.box(0.104, 0.04, 0.036, (x, y, z), CONTAINERS[n])
    for sx in (-0.19, 0.19):
        for y in (0.77, 0.85):
            k.box(0.008, 0.008, 0.16, (sx, y, zg), ACCENT)
        k.box(0.01, 0.09, 0.01, (sx, 0.81, zg + 0.15), ACCENT)
    k.box(0.39, 0.012, 0.012, (0, 0.81, zg + 0.16), ACCENT)
    k.box(0.04, 0.03, 0.014, (0.05, 0.81, zg + 0.146), GRAPHITE)     # the trolley
    k.cyl(0.0012, 0.06, (0.05, 0.81, zg + 0.086), STEEL, seg=4)
    k.box(0.05, 0.02, 0.004, (0.05, 0.81, zg + 0.082), GRAPHITE)      # the spreader
    for sx in (-0.29, 0.29):
        pine(k, (sx, 0.745 + 0.0 * sx, zg), h=0.3)

    # --- the front left: a mango tree, its fruit seller and a bench in its shade ------------
    mx, my = -0.725, -0.42
    k.cyl(0.014, 0.16, (mx, my, zg), WOOD_DARK, seg=7, r2=0.01)
    for a in (0.9, 2.6, 4.4):
        k.box(0.06, 0.008, 0.008, (mx + math.cos(a) * 0.02, my + math.sin(a) * 0.02, zg + 0.15), WOOD_DARK, rz=a, ry=-0.5)
    k.blob(0.07, (mx, my, zg + 0.22), FOREST, subdiv=2, scale=(1.25, 1.25, 0.8))
    k.blob(0.045, (mx + 0.045, my + 0.035, zg + 0.2), LEAF, subdiv=1, scale=(1.2, 1.2, 0.8))
    k.blob(0.045, (mx - 0.03, my - 0.05, zg + 0.205), MOSS, subdiv=1, scale=(1.2, 1.2, 0.8))
    fx, fy = -0.67, -0.36
    k.box(0.05, 0.034, 0.024, (fx, fy, zg), WOOD, rz=0.5)
    for i in range(4):
        k.ball(0.0075, (fx - 0.012 + i * 0.008, fy - 0.003 + (i % 2) * 0.007, zg + 0.028), MANGO if i % 3 else "#d8642a",
               seg=5, rings=3, scale=(1, 0.8, 0.8))
    k.person((-0.635, -0.39, zg), TEXTILE[0], h=0.064)
    k.person((-0.7, -0.33, zg), TEXTILE[3], h=0.06)
    k.bench((-0.765, -0.36, zg), rz=-1.0)

    # --- the front right: the flag of Honduras, palms and a planter ----------------------
    fx, fy, fh = 0.635, -0.405, 0.32
    k.cyl(0.012, 0.01, (fx, fy, zg), STONE, seg=8)
    k.cyl(0.0032, fh, (fx, fy, zg), STEEL, seg=6)
    k.ball(0.005, (fx, fy, zg + fh + 0.004), GOLD, seg=6, rings=4)
    flag = k.part("sway_0.12_flag", (fx, fy, zg + fh))
    band = 0.045 / 3
    for i, col in enumerate((HN_BLUE, WHITE, HN_BLUE)):
        k.box(0.07, 0.002, band, (fx + 0.036, fy, zg + fh - 0.047 + i * band), col, part=flag)
    zs = zg + fh - 0.047 + band * 1.5
    for dx, dz in ((0.0, 0.0), (-0.012, 0.004), (-0.012, -0.004), (0.012, 0.004), (0.012, -0.004)):   # the five stars
        k.box(0.004, 0.003, 0.004, (fx + 0.036 + dx, fy, zs + dz - 0.002), HN_BLUE, part=flag)
    palm(k, (0.73, -0.425, zg), h=0.27, lean=0.03)
    for (x, y, r, col) in ((0.69, -0.47, 0.024, LEAF_LIGHT), (0.765, -0.37, 0.022, MOSS), (0.7, -0.36, 0.016, TEXTILE[0]),
                           (0.66, -0.5, 0.016, TEXTILE[4])):
        k.bush((x, y, zg), r=r, colour=col)

    # --- the front: the YAVAYA stone at the forecourt, black with its gold band ------------
    k.box(0.16, 0.03, 0.012, (0, -0.83, zg), STONE)
    k.box(0.14, 0.022, 0.06, (0, -0.83, zg + 0.012), BASALT, bevel=0.003)
    k.box(0.142, 0.0235, 0.008, (0, -0.83, zg + 0.058), GOLD)
    flats(k, [front_rect(0, -0.8415, zg + 0.026, 0.008, 0.016), front_rect(-0.008, -0.8415, zg + 0.042, 0.007, 0.012),
              front_rect(0.008, -0.8415, zg + 0.042, 0.007, 0.012)], ACCENT)
    for sx in (-1, 1):
        k.box(0.05, 0.05, 0.02, (sx * 0.11, -0.8, zg), BASALT)
        k.bush((sx * 0.11, -0.8, zg + 0.02), r=0.024, colour=LEAF_LIGHT)
    k.person((-0.05, -0.77, zg), TEXTILE[1], h=0.064)
    k.person((0.06, -0.88, zg), TEXTILE[2], h=0.062)

    # --- the garden band: hedges along the road, pines and lamps at the sides --------------
    for a0, a1 in ((-0.34, 0.34), (math.pi - 0.34, math.pi + 0.34)):
        ring(k, ROAD_OUT + 0.02, ROAD_OUT + 0.036, zg, 0.016, LEAF, seg=96, a0=a0, a1=a1)
    for sx in (-1, 1):
        for y in (-0.22, 0.22):
            k.lamp((sx * 0.8, y, zg), h=0.15)
    k.lamp((-0.18, -0.78, zg), h=0.15)
    k.lamp((0.18, -0.78, zg), h=0.15)
    for y in (-0.06, 0.08):
        pine(k, (-0.795, y, zg), h=0.3)
    # The right-hand garden: shrubs, flowers in the woven colours and a bench facing the road.
    for i, y in enumerate((-0.14, -0.08, -0.02, 0.04, 0.1, 0.16)):
        k.bush((0.8, y, zg), r=0.026 if i % 2 else 0.02, colour=(MOSS, LEAF_LIGHT)[i % 2])
        if i % 2:
            k.bush((0.775, y + 0.03, zg), r=0.013, colour=TEXTILE[i % len(TEXTILE)])
    k.bench((0.79, 0.3, zg), rz=math.pi / 2 + 0.5)

    # --- life: a delivery drone circling high over the loop road with a parcel slung below --
    dx, dy, dz = ROAD_R * math.cos(0.8), ROAD_R * math.sin(0.8), 0.55
    drone = k.part("orbit_0.26_drone", (dx, dy, dz))
    k.drone((dx, dy, dz), part=drone)
    k.cyl(0.0008, 0.02, (dx, dy, dz - 0.02), STEEL, seg=3, part=drone)
    parcel(k, (dx, dy, dz - 0.04), 0.022, n=0, part=drone)


run(build, "yavayago")
