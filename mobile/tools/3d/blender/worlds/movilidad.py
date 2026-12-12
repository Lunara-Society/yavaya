"""
Movilidad (AX-D085): Panama, the Canal, tomorrow. A lock runs left to right across the middle:
concrete walls, the upper pool and chamber held by dark steel mitre gates above the lower pool,
and in the chamber a Neopanamax container ship, long dark hull, rows of coloured boxes, a white
bridge house at the stern, an electric mule on the lock wall holding her line. Below the lock the
canal turns north and leaves at the back right under a green-grey steel arch bridge, like the
Bridge of the Americas, carrying a road over the water. A maglev guideway rings the world on
slender white pylons with a white pod circling. In front: an avenue with a junction, zebra
crossings and a lit traffic light, a diablo rojo bus reborn electric at its solar shelter, cars,
Casco Viejo houses with balconies, a viewing deck under a white sail, a mola stall, palms and the
green banks of the Chagres.
Run: python movilidad.py -- <out folder> [--no-render]
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from wkit import (ASPHALT, BASALT, COBALT, FOREST, GLASS_DARK, GRAPHITE, GRASS, LEAF, LEAF_LIGHT, LIT, MOSS, OCHRE,
                  PAVING, ROSE, SOLAR, STEEL, STONE, STUCCO, TAU, TEXTILE, WATER, WATER_DEEP, WHITE, WOOD, WOOD_DARK, run)

import bmesh  # after the kit, which loads Blender's own modules first
import bpy

ACCENT = "#4fd4f0"                    # Movilidad cyan: the pod's band, the bus's charge line, the shelter's edge
CONCRETE = "#cfc8ba"
HULL = "#2b3038"
BOOT = "#8c3a2e"                      # the red boot-topping at the waterline
BRIDGE = "#6f8a7e"                    # the green-grey of the Bridge of the Americas
PAINT = "#ece6d6"
BOXES = ("#8c3a2e", "#3e5a8c", "#3f8a86", "#d6a24a", "#b8bbc0", "#a8473a", "#5c6e4a", "#e8dcc4")

WU, WL, WALL = 0.085, 0.064, 0.118    # upper water, lower water and lock-wall tops
CH0, CH1 = 0.14, 0.27                 # the chamber's south and north faces (y)
GATE_DOWN, GATE_UP = 0.3, -0.5        # the downstream and upstream gates (x)


# --- helpers ------------------------------------------------------------------------------------
def flats(k, quads, colour, lit=False, part="body"):
    """Paint and inlays: many flat quads in one mesh, each wound to face its viewer."""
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
    c, s = math.cos(rz), math.sin(rz)
    return [(cx + x * c - y * s, cy + x * s + y * c, z) for x, y in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))]


def local(x, y, z, rz):
    c, s = math.cos(rz), math.sin(rz)
    return lambda dx, dy, dz=0.0: (x + dx * c - dy * s, y + dx * s + dy * c, z + dz)


def wheels(k, p, rz, xs, r, width, colour=BASALT, seg=6, part="body"):
    """Pairs of wheels as one axle cylinder each (the kit lifts a cylinder by half its length
    before turning it, so it is lowered to match)."""
    for dx in xs:
        x, y, z = p(dx, 0.0, r)
        k.cyl(r, width, (x, y, z - width / 2), colour, seg=seg, rx=math.pi / 2, rz=rz, part=part)


def car(k, at, rz=0.0, colour=WHITE):
    p = local(*at, rz)
    k.box(0.09, 0.044, 0.02, p(0.0, 0.0, 0.007), colour, rz=rz)
    k.box(0.048, 0.04, 0.017, p(-0.005, 0.0, 0.027), GLASS_DARK, rz=rz)
    wheels(k, p, rz, (-0.029, 0.029), 0.009, 0.048)


def palm(k, at, h=0.25, lean=0.05, colour=LEAF):
    """A coconut palm: a three-piece curving trunk and six short fronds."""
    x, y, z = at
    pts = [(x + lean * h * (i / 3) ** 2, y, z + h * i / 3) for i in range(4)]
    for (ax, ay, az), (bx, by, bz) in zip(pts, pts[1:]):
        ln = math.dist((ax, ay, az), (bx, by, bz))
        k.cyl(0.011, ln, ((ax + bx) / 2, ay, (az + bz) / 2 - ln / 2), WOOD, seg=5, r2=0.009, ry=math.atan2(bx - ax, bz - az))
    tx, ty, tz = pts[-1]
    for i in range(6):
        a = i * TAU / 6 + 0.3
        bpy.ops.mesh.primitive_cone_add(vertices=3, radius1=0.026, radius2=0.0, depth=h * 0.42,
                                        location=(tx + math.cos(a) * h * 0.18, ty + math.sin(a) * h * 0.18, tz - h * 0.03),
                                        rotation=(0, math.radians(100), a))
        ob = bpy.context.object
        ob.scale = (1, 0.35, 1)
        k.keep(ob, colour)


def jungle_tree(k, at, h=0.2, colour=FOREST):
    """A rainforest tree: a pale straight trunk and a broad crown of two masses."""
    x, y, z = at
    k.cyl(0.008, h * 0.55, (x, y, z), STONE, seg=5)
    k.blob(h * 0.3, (x, y, z + h * 0.7), colour, scale=(1.3, 1.3, 0.7))
    k.blob(h * 0.2, (x + h * 0.15, y + h * 0.05, z + h * 0.6), LEAF if colour != LEAF else MOSS, scale=(1.2, 1.2, 0.75))


def beam(k, a, b, w, h, colour, part="body"):
    """A straight member from point a to point b (a bridge chord, a cable), w wide and h deep."""
    (ax, ay, az), (bx, by, bz) = a, b
    ln = math.dist(a, b)
    rz = math.atan2(by - ay, bx - ax)
    ry = -math.atan2(bz - az, math.hypot(bx - ax, by - ay))
    k.box(ln, w, h, ((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2 - h / 2), colour, rz=rz, ry=ry, part=part)


def mule(k, at, rz=0.0):
    """An electric locomotive of the locks (a 'mule'): a silver body, a cab at each end, a cyan line."""
    p = local(*at, rz)
    k.box(0.052, 0.022, 0.016, p(0, 0, 0.002), STEEL, rz=rz)
    k.box(0.053, 0.0225, 0.003, p(0, 0, 0.009), ACCENT, rz=rz)
    for dx in (-0.019, 0.019):
        k.box(0.012, 0.02, 0.01, p(dx, 0, 0.018), GLASS_DARK, rz=rz)
    k.box(0.02, 0.018, 0.006, p(0, 0, 0.018), WHITE, rz=rz)


def diablo_rojo(k, at, rz=0.0):
    """A diablo rojo, Panama City's painted bus, reborn electric: a red body painted in bands and
    flowers, a chrome nose, a battery pod with solar glass on the roof and a cyan charge line."""
    p = local(*at, rz)
    k.box(0.21, 0.062, 0.032, p(0, 0, 0.01), "#d23a2a", rz=rz)
    k.box(0.212, 0.064, 0.008, p(0, 0, 0.03), "#e8c547", rz=rz)
    k.box(0.19, 0.0635, 0.016, p(-0.008, 0, 0.038), GLASS_DARK, rz=rz)
    k.box(0.2, 0.062, 0.006, p(-0.004, 0, 0.054), "#2e7fb8", rz=rz)
    k.box(0.014, 0.05, 0.022, p(0.106, 0, 0.01), STEEL, rz=rz)          # the chrome nose
    k.box(0.14, 0.05, 0.008, p(-0.01, 0, 0.06), SOLAR, rz=rz)          # battery pod and solar glass
    k.box(0.211, 0.0645, 0.003, p(0, 0, 0.022), ACCENT, rz=rz)         # the charge line
    for side in (-1, 1):                                               # painted flowers along each flank
        quads = []
        for i in range(5):
            dx = -0.08 + i * 0.035
            q = [p(dx - 0.01, side * 0.0322, 0.012), p(dx + 0.01, side * 0.0322, 0.012),
                 p(dx + 0.01, side * 0.0322, 0.026), p(dx - 0.01, side * 0.0322, 0.026)]
            quads.append(q if side < 0 else q[::-1])
        flats(k, quads[0::2], TEXTILE[4])
        flats(k, quads[1::2], TEXTILE[2])
    wheels(k, p, rz, (-0.065, 0.065), 0.012, 0.064)


def build(k):
    top = k.hexbase(STONE, rim=STONE)
    zg = top + 0.003

    # --- the ground: green banks everywhere, the lock's water, the canal turning north -------
    k.poly(k.hexpoints(0.94), 0.003, top, GRASS)
    edge = lambda x: (0.835 - 0.5 * x) / 0.866                  # the back-right side of the hexagon
    k.poly([(GATE_DOWN, CH0), (0.556, CH0), (0.556, edge(0.556)), (0.344, edge(0.344)), (0.344, CH1), (GATE_DOWN, CH1)],
           WL - top, top, WATER_DEEP)
    k.box(GATE_DOWN + 0.835, CH1 - CH0, WU - top, ((GATE_DOWN - 0.835) / 2, (CH0 + CH1) / 2, top), WATER)
    # The lock walls, concrete, with the mules' rails along their tops.
    for y in (CH0 - 0.02, CH1 + 0.02):
        k.box(GATE_DOWN + 0.835, 0.04, WALL - top, ((GATE_DOWN - 0.835) / 2, y, top), CONCRETE)
    rails = []
    for y in (CH0 - 0.026, CH0 - 0.014, CH1 + 0.014, CH1 + 0.026):
        rails.append(ground_rect((GATE_DOWN - 0.835) / 2, y, GATE_DOWN + 0.83, 0.0025, WALL + 0.0006))
    flats(k, rails, GRAPHITE)
    # Low concrete banks along the lower pool and the channel.
    k.ribbon([(GATE_DOWN, CH0 - 0.006), (0.562, CH0 - 0.006), (0.562, edge(0.562) - 0.004)], 0.012, top, CONCRETE, h=0.022)
    k.ribbon([(GATE_DOWN, CH1 + 0.006), (0.338, CH1 + 0.006), (0.338, edge(0.338) - 0.004)], 0.012, top, CONCRETE, h=0.022)
    # The mitre gates: dark steel leaves meeting in a V that points upstream, a walkway on top.
    for gx in (GATE_DOWN, GATE_UP):
        mid = (CH0 + CH1) / 2
        for y0 in (CH0, CH1):
            beam(k, (gx, y0, WALL - 0.002), (gx - 0.022, mid, WALL - 0.002), 0.008, WALL - top - 0.002, BASALT)
            beam(k, (gx, y0, WALL + 0.004), (gx - 0.022, mid, WALL + 0.004), 0.003, 0.004, STEEL)
        for y in (CH0 - 0.02, CH1 + 0.02):                       # the gate machinery houses
            k.box(0.04, 0.034, 0.024, (gx + 0.012, y, WALL), WHITE)
            k.box(0.044, 0.038, 0.004, (gx + 0.012, y, WALL + 0.024), GRAPHITE)

    # --- the Neopanamax ship in the chamber, gently rising and falling with the water ------
    x0, y0 = -0.07, (CH0 + CH1) / 2
    ship = k.part("bob_0.003_ship", (x0, y0, WU))
    hull = [(x0 - 0.3, y0 - 0.049), (x0 + 0.21, y0 - 0.049), (x0 + 0.3, y0), (x0 + 0.21, y0 + 0.049), (x0 - 0.3, y0 + 0.049)]
    k.poly(hull, 0.047, WU - 0.012, HULL, part=ship)
    boot = [(x + (x - x0) * 0.006, y + (y - y0) * 0.03) for x, y in hull]
    k.poly(boot, 0.006, WU - 0.002, BOOT, part=ship)
    deck = WU + 0.035
    k.poly([(x0 + 0.21, y0 - 0.03), (x0 + 0.285, y0), (x0 + 0.21, y0 + 0.03)], 0.008, deck, WHITE, part=ship)  # forecastle
    for i in range(9):                                            # nine bays of containers, two or three high
        bx = x0 - 0.215 + i * 0.049
        tiers = 3 if i in (2, 3, 5, 6) else 2
        for t in range(tiers):
            k.box(0.046, 0.094, 0.0195, (bx, y0, deck + t * 0.02), BOXES[(i * 3 + t * 5) % len(BOXES)], part=ship)
    bh = x0 - 0.272                                               # the bridge house at the stern
    k.box(0.036, 0.09, 0.074, (bh, y0, deck), WHITE, part=ship)
    k.box(0.0365, 0.0905, 0.01, (bh, y0, deck + 0.058), GLASS_DARK, part=ship)
    k.box(0.016, 0.128, 0.005, (bh + 0.008, y0, deck + 0.069), WHITE, part=ship)
    k.box(0.014, 0.026, 0.022, (bh - 0.02, y0, deck + 0.04), GRAPHITE, part=ship)
    k.box(0.0145, 0.0265, 0.004, (bh - 0.02, y0, deck + 0.056), ACCENT, part=ship)
    k.cyl(0.0015, 0.045, (x0 + 0.25, y0, deck + 0.008), STEEL, seg=4, part=ship)
    # The mules on the walls, each holding the ship on a steel line.
    for mx, my, sy in ((x0 + 0.16, CH0 - 0.02, CH0 + 0.002), (x0 - 0.1, CH1 + 0.02, CH1 - 0.002)):
        mule(k, (mx, my, WALL), rz=0.0)
        beam(k, (mx, my + (sy - my) * 0.3, WALL + 0.012), (mx + 0.03, sy, deck + 0.004), 0.0012, 0.0012, STEEL)
    for x in (-0.72, -0.3, 0.12):                                  # lamps along the south wall
        k.lamp((x, CH0 - 0.034, WALL), h=0.05)

    # --- the arch bridge over the canal at the back right ------------------------------------
    by, dz = 0.52, 0.16
    k.box(0.74, 0.06, 0.01, (0.37, by, dz - 0.01), CONCRETE)       # the deck
    flats(k, [ground_rect(0.37, by, 0.74, 0.044, dz + 0.0005)], ASPHALT)
    flats(k, [ground_rect(0.06 + i * 0.07, by, 0.03, 0.003, dz + 0.001) for i in range(10)], PAINT)
    for sy in (-0.029, 0.029):
        k.box(0.74, 0.003, 0.012, (0.37, by + sy, dz), BRIDGE)
    for px in (0.04, 0.17, 0.7):                                    # approach piers
        k.box(0.03, 0.05, dz - 0.01 - top, (px, by, top), CONCRETE)
    for px in (0.255, 0.645):                                       # the arch's springing blocks
        k.box(0.05, 0.08, 0.03, (px, by, top), CONCRETE)
    k.box(0.22, 0.06, 0.008, (-0.07, by, top), CONCRETE, ry=-0.48)  # the ramp down into the jungle

    def arch_z(x):
        return 0.078 + 0.36 * (1 - ((x - 0.45) / 0.19) ** 2)

    n = 10
    xs = [0.26 + 0.38 * i / n for i in range(n + 1)]
    for sy in (-0.031, 0.031):
        for a, b in zip(xs, xs[1:]):
            beam(k, (a, by + sy, arch_z(a)), (b, by + sy, arch_z(b)), 0.008, 0.016, BRIDGE)
        for hx in (0.31, 0.36, 0.41, 0.45, 0.49, 0.54, 0.59):     # hangers down to the deck
            k.box(0.003, 0.003, arch_z(hx) - dz - 0.012, (hx, by + sy, dz), BRIDGE)
    for hx in (0.37, 0.45, 0.53):                                   # bracing between the two ribs
        k.box(0.006, 0.062, 0.006, (hx, by, arch_z(hx) - 0.008), BRIDGE)
    car(k, (0.3, by - 0.011, dz), rz=0.0, colour=TEXTILE[4])
    car(k, (0.55, by + 0.011, dz), rz=math.pi, colour=WHITE)

    # --- the maglev guideway ringing the world, and its pod -------------------------------
    RR, RZ = 0.8, 0.3
    k.torus(RR, 0.008, (0, 0, RZ), STEEL, seg=56, mseg=4)
    for deg in (20, 75, 112, 150, 205, 247, 293, 335):
        a = math.radians(deg)
        px, py = RR * math.cos(a), RR * math.sin(a)
        k.cyl(0.0075, RZ - zg - 0.008, (px, py, zg), WHITE, seg=6, r2=0.0055)
        k.box(0.03, 0.01, 0.006, (px, py, RZ - 0.014), WHITE, rz=a)
    pod = k.part("orbit_0.35_pod", (0, -RR, RZ + 0.008))
    k.pod((0, -RR, RZ + 0.008), part=pod)
    k.box(0.102, 0.0505, 0.003, (0, -RR, RZ + 0.02), ACCENT, part=pod)

    # --- the avenue and its junction at the front --------------------------------------
    ay0, ay1 = -0.28, -0.16
    k.box(1.67, ay1 - ay0, 0.004, (0, (ay0 + ay1) / 2, top), ASPHALT)
    k.box(0.1, 0.58, 0.004, (0.12, -0.57, top), ASPHALT)
    for y, d in ((ay1 + 0.015, 0.03), (ay0 - 0.015, 0.03)):
        k.box(1.67, d, 0.008, (0, y, top), PAVING)
    for x in (0.055, 0.185):
        k.box(0.03, 0.55, 0.008, (x, -0.585, top), PAVING)
    lines = [ground_rect(x, -0.22, 0.04, 0.003, 0.0548) for x in (-0.76, -0.66, -0.56, -0.46, -0.36, -0.26, -0.16, 0.34, 0.44,
                                                                   0.54, 0.64, 0.74)]
    lines += [ground_rect(0.12, y, 0.003, 0.04, 0.0548) for y in (-0.42, -0.52, -0.62, -0.72, -0.82)]
    zebra = [ground_rect(cx, y, 0.03, 0.008, 0.0549) for cx in (0.035, 0.205) for y in [-0.27 + j * 0.0166 for j in range(7)]]
    zebra += [ground_rect(x, -0.31, 0.008, 0.03, 0.0549) for x in [0.078 + j * 0.0168 for j in range(6)]]
    flats(k, lines, PAINT)
    flats(k, zebra, WHITE)
    # Traffic lights at two corners: black heads, the amber lamp lit warm.
    for (tx, ty, arm) in ((0.035, -0.135, -1), (0.205, -0.305, 1)):
        k.cyl(0.003, 0.13, (tx, ty, zg), GRAPHITE, seg=5)
        k.box(0.003, 0.05, 0.003, (tx, ty + arm * 0.025, zg + 0.125), GRAPHITE)
        hx, hy = tx, ty + arm * 0.045
        k.box(0.01, 0.008, 0.03, (hx, hy, zg + 0.1), GRAPHITE)
        for j, (col, lit) in enumerate((("#2e5a3a", False), (LIT, True), ("#7a2620", False))):
            k.box(0.006, 0.0085, 0.006, (hx, hy, zg + 0.103 + j * 0.009), col, lit=lit)
    # The diablo rojo at its stop, and the shelter with its solar roof.
    diablo_rojo(k, (0.44, -0.19, top + 0.004), rz=math.pi)
    sx_, sy_ = 0.44, -0.11
    k.box(0.15, 0.045, 0.004, (sx_, sy_, top), PAVING)
    for cx in (-0.065, 0.065):
        k.box(0.004, 0.004, 0.08, (sx_ + cx, sy_ - 0.016, top), STEEL)
        k.box(0.004, 0.004, 0.09, (sx_ + cx, sy_ + 0.018, top), STEEL)
    k.box(0.13, 0.003, 0.06, (sx_, sy_ + 0.019, top + 0.012), GLASS_DARK)
    k.box(0.16, 0.055, 0.005, (sx_, sy_, top + 0.088), SOLAR, rx=0.12)
    k.box(0.16, 0.004, 0.006, (sx_, sy_ - 0.028, top + 0.082), ACCENT)
    k.box(0.1, 0.014, 0.004, (sx_, sy_ + 0.008, top + 0.022), WOOD)
    for i, x in enumerate((0.4, 0.44, 0.48)):
        k.person((x, sy_ - 0.002, top + 0.004), TEXTILE[(i * 2 + 1) % len(TEXTILE)], h=0.058)
    # Cars: one waiting at the light, one passing, one coming up the cross street.
    car(k, (-0.04, -0.25, top + 0.004), rz=0.0, colour=COBALT)
    car(k, (-0.42, -0.19, top + 0.004), rz=math.pi, colour=WHITE)
    car(k, (0.145, -0.45, top + 0.004), rz=math.pi / 2, colour=ROSE)
    car(k, (0.66, -0.25, top + 0.004), rz=0.0, colour="#d0d4d8")
    for x in (-0.62, -0.2, 0.3, 0.68):
        k.lamp((x, ay1 + 0.026, zg + 0.004), h=0.12)
    for x in (-0.45, 0.6):
        k.lamp((x, ay0 - 0.026, zg + 0.004), h=0.12)

    # --- north of the avenue: Casco Viejo houses, the viewing deck, the lock house -------
    for i, (wall, roof) in enumerate(((ROSE, "#9e4a30"), (OCHRE, "#8e4028"), ("#9ec3b4", "#9e4a30"))):
        hx = -0.75 + i * 0.118
        k.house((hx, -0.075, zg), w=0.11, d=0.09, h=0.085, wall=wall, roof=roof)
        k.box(0.084, 0.014, 0.003, (hx, -0.127, zg + 0.05), WOOD_DARK)          # the balcony
        k.box(0.084, 0.002, 0.012, (hx, -0.134, zg + 0.053), GRAPHITE)          # its iron rail
        k.box(0.012, 0.004, 0.006, (hx, -0.122, zg + 0.09), WHITE)              # a cornice piece
    for x, y in ((-0.76, 0.04), (-0.62, 0.05)):
        k.tree((x, y, zg), h=0.15, colour=LEAF)
    palm(k, (-0.5, 0.03, zg), h=0.2, lean=0.04)
    # The viewing deck under a white sail, people at the rail watching the ship go down.
    vx0, vx1, vy0, vy1 = -0.4, -0.08, -0.1, 0.07
    k.box(vx1 - vx0, vy1 - vy0, 0.022, ((vx0 + vx1) / 2, (vy0 + vy1) / 2, zg), STONE)
    for j in range(3):
        k.box(0.06, 0.012, 0.007 * (j + 1), (-0.24, vy0 - 0.03 + j * 0.01, zg), STONE)
    k.box(vx1 - vx0, 0.003, 0.014, ((vx0 + vx1) / 2, vy1 - 0.004, zg + 0.022), STEEL)
    corners = [(vx0 + 0.01, vy0 + 0.01, zg + 0.15), (vx1 - 0.01, vy0 + 0.01, zg + 0.1),
               (vx1 - 0.01, vy1 - 0.01, zg + 0.15), (vx0 + 0.01, vy1 - 0.01, zg + 0.1)]
    k.sail(corners, WHITE, n=4)
    for cx, cy, cz in corners:
        k.cyl(0.003, cz - zg, (cx, cy, zg), STEEL, seg=5)
    for i, x in enumerate((-0.36, -0.31, -0.25, -0.18, -0.12)):
        k.person((x, 0.05, zg + 0.022), TEXTILE[i % len(TEXTILE)], h=0.058)
    k.person((-0.2, -0.04, zg + 0.022), TEXTILE[5], h=0.058)
    # The lock house by the lower gate: white, clay-roofed, its windows lit.
    k.house((0.17, 0.04, zg), w=0.12, d=0.07, h=0.08, wall=WHITE, roof="#9e4a30")
    k.box(0.03, 0.03, 0.05, (0.24, 0.05, zg + 0.08), WHITE)
    k.roof(0.034, 0.034, 0.02, (0.24, 0.05, zg + 0.13))
    # A garden behind the shelter, palms along the lower pool.
    for x, y, h in ((0.33, 0.04, 0.2), (0.62, 0.06, 0.22), (0.72, -0.04, 0.18)):
        palm(k, (x, y, zg), h=h, lean=0.05)
    for x, y in ((0.52, 0.03), (0.42, 0.06)):
        k.bush((x, y, zg), r=0.03, colour=LEAF_LIGHT)

    # --- south of the avenue: a little plaza with a mola stall at the left, a park at the right --
    k.poly([(-0.62, -0.32), (0.035, -0.32), (0.035, -0.7), (-0.25, -0.75)], 0.004, top, PAVING)
    mx, my = -0.3, -0.45                                            # the mola stall: Guna appliqué cloths on a line
    k.box(0.1, 0.04, 0.03, (mx, my, zg), WOOD)
    for cx in (-0.05, 0.05):
        k.cyl(0.0025, 0.08, (mx + cx, my + 0.02, zg), WOOD_DARK, seg=4)
    k.box(0.11, 0.003, 0.003, (mx, my + 0.02, zg + 0.077), WOOD_DARK)
    flats(k, [[(mx - 0.045 + i * 0.023, my + 0.018, zg + 0.04), (mx - 0.027 + i * 0.023, my + 0.018, zg + 0.04),
               (mx - 0.027 + i * 0.023, my + 0.018, zg + 0.076), (mx - 0.045 + i * 0.023, my + 0.018, zg + 0.076)]
              for i in range(0, 4, 2)], "#c2304a")
    flats(k, [[(mx - 0.045 + i * 0.023, my + 0.018, zg + 0.04), (mx - 0.027 + i * 0.023, my + 0.018, zg + 0.04),
               (mx - 0.027 + i * 0.023, my + 0.018, zg + 0.076), (mx - 0.045 + i * 0.023, my + 0.018, zg + 0.076)]
              for i in range(1, 4, 2)], "#e07a2e")
    for j, col in enumerate(TEXTILE[:4]):
        k.box(0.02, 0.028, 0.004, (mx - 0.035 + j * 0.023, my, zg + 0.03), col)
    k.person((mx + 0.02, my + 0.04, zg), TEXTILE[3], h=0.06)
    for (x, y), col in zip(((-0.36, -0.53), (-0.18, -0.42), (-0.1, -0.56), (-0.48, -0.4), (0.0, -0.4), (0.26, -0.4),
                            (0.34, -0.55), (-0.05, -0.12)), TEXTILE * 2):
        k.person((x, y, zg + 0.004), col, h=0.06)
    for x, y in ((-0.55, -0.42), (-0.12, -0.66)):
        palm(k, (x, y, zg), h=0.22, lean=0.04)
    k.bench((-0.2, -0.62, zg + 0.004), rz=0.3)
    k.bench((-0.44, -0.55, zg + 0.004), rz=-0.4)
    for x, y in ((0.3, -0.62), (0.46, -0.46), (0.58, -0.36)):
        k.tree((x, y, zg), h=0.17, colour=LEAF)
    for x, y, h in ((0.4, -0.66, 0.22), (0.7, -0.38, 0.2)):
        palm(k, (x, y, zg), h=h, lean=-0.04)
    k.bench((0.34, -0.48, zg), rz=0.0)

    # --- the far bank: the Chagres jungle in green hills, the bridge's road into it --------
    k.ribbon([(-0.17, by), (-0.6, by)], 0.044, top, ASPHALT, h=0.006)
    for x, y, r, col in ((-0.62, 0.42, 0.13, FOREST), (-0.32, 0.4, 0.12, MOSS), (-0.05, 0.4, 0.1, FOREST),
                         (-0.4, 0.68, 0.16, FOREST), (-0.12, 0.7, 0.14, MOSS), (0.14, 0.72, 0.1, FOREST),
                         (-0.62, 0.6, 0.1, MOSS), (0.75, 0.25, 0.08, MOSS), (0.68, 0.4, 0.08, FOREST)):
        k.blob(r, (x, y, top - r * 0.12), col, scale=(1.4, 1.0, 0.5))
    for x, y, h in ((-0.7, 0.36, 0.2), (-0.48, 0.38, 0.18), (-0.2, 0.42, 0.22), (0.12, 0.42, 0.18), (-0.5, 0.66, 0.24),
                    (-0.26, 0.74, 0.26), (0.0, 0.66, 0.2), (0.2, 0.62, 0.2), (0.7, 0.18, 0.18), (0.72, 0.36, 0.2)):
        jungle_tree(k, (x, y, zg + 0.02), h=h, colour=(FOREST, LEAF, MOSS)[int(x * 10) % 3])
    for x, y in ((-0.3, 0.58), (0.16, 0.36), (0.62, 0.62)):
        palm(k, (x, y, zg), h=0.22, lean=0.05)


run(build, "movilidad")
