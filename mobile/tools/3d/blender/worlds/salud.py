"""
Salud (AX-D085): Belize's Caribbean coast tomorrow. The hero is a clinic in the island colonial
style: a white two-storey timber house on short stilts, wide verandas on both floors behind white
railings, sea-green shutters, a red zinc hip roof and a green cross standing over the door. A modern
wing of glass and white joins it on the left by a glass bridge; under its canopy an electric
ambulance waits at a charging post, and from the drone pad on its roof a medical drone circles the
world. In front lies a healing garden: a reflecting pool from which a gold heartbeat line rises out
of the water, raised beds of medicinal plants, a sea grape tree, palms, hibiscus, benches and
people. Behind, the Caribbean: white sand, turquoise shallows and deeper water, mangroves on their
roots, a pier and a small water ambulance rocking at its side. The flag of Belize flies by the door.
Run: python salud.py -- <out folder> [--no-render]
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from wkit import (BASALT, GLASS, GLASS_DARK, GOLD, GRAPHITE, LEAF, LEAF_LIGHT, LIT, PAVING, SOLAR, STEEL,  # noqa: E402
                  STONE, TEXTILE, WHITE, WOOD, WOOD_DARK, run)
import bpy  # noqa: E402  (after the kit, which loads Blender's modules first)

AQUA = "#8cefd6"          # the world's accent: drone pad ring, ambulance and boat stripes, nurses' scrubs
CLAPBOARD = "#f4f1ea"     # white painted timber
SEAGREEN = "#3a8f7a"      # shutters and doors
CROSS = "#2f9e57"         # the clinic's green cross
ZINC = "#a5473b"          # red zinc roof
UNDER = "#4a4038"         # the shade under a raised house
SAND_WHITE = "#e9ddbd"    # Caribbean sand
SHALLOWS = "#86d6c6"
LAGOON = "#3fa9ae"
DEEP = "#22708f"
POOL = "#4e93a3"          # the reflecting pool
LAWN = "#6e9448"
MANGROVE = "#3a5f33"
SEAGRAPE = "#62843c"
SEAGRAPE_RED = "#8f6a3a"
HIBISCUS = ["#d04a5a", "#e8a33a", "#f0e6d6"]
SOIL = "#5a4232"
CONCRETE = "#c4bfb4"
BELIZE_BLUE = "#1f4fa0"
BELIZE_RED = "#c8202e"
SKIN = ["#a8774f", "#8a5a3a", "#c49270", "#6e4630"]

APOTHEM = 0.97 * math.cos(math.pi / 6)   # the pedestal's flat sides: nothing still may pass them


# --- small helpers this world needs -------------------------------------------------------------
def frame(x0, y0, z0, rz):
    """Local coordinates for a rotated building: at(dx, dy, dz) gives the world point."""
    c, s = math.cos(rz), math.sin(rz)

    def at(dx, dy, dz=0.0):
        return (x0 + dx * c - dy * s, y0 + dx * s + dy * c, z0 + dz)
    return at


def mesh(k, verts, faces, colour, part="body", lit=False):
    """A mesh straight from vertices and faces (faces wound outward)."""
    me = bpy.data.meshes.new("m")
    me.from_pydata(verts, [], faces)
    me.update()
    ob = bpy.data.objects.new("m", me)
    bpy.context.collection.objects.link(ob)
    return k.keep(ob, colour, part, lit)


def hip_roof(k, w, d, h, at, colour, rz=0.0):
    """A hip roof, as on Belize's colonial houses: four slopes up to a short ridge along x."""
    x, y, z = at
    hw, hd = w / 2, d / 2
    r = max(hw - hd, 0.0)
    c, s = math.cos(rz), math.sin(rz)

    def p(px, py, pz):
        return (x + px * c - py * s, y + px * s + py * c, z + pz)
    v = [p(-hw, -hd, 0), p(hw, -hd, 0), p(hw, hd, 0), p(-hw, hd, 0), p(-r, 0, h), p(r, 0, h)]
    return mesh(k, v, [(0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4), (3, 2, 1, 0)], colour)


def strip(k, pts, y, z, colour, thick=0.008, depth=0.014, part="body"):
    """A flat metal strip standing upright along a polyline of (x, height) points, as a sculptor
    bends a ribbon of gold: each run is a thin slab turned about y."""
    for (u0, w0), (u1, w1) in zip(pts, pts[1:]):
        ln = math.hypot(u1 - u0, w1 - w0) + thick * 0.9
        a = math.atan2(w1 - w0, u1 - u0)
        k.box(ln, depth, thick, ((u0 + u1) / 2, y, z + (w0 + w1) / 2 - thick / 2), colour, ry=-a, part=part)


def offset(pts, d):
    """A polyline moved sideways by d (to the right of its direction of travel)."""
    out = []
    for i, (x, y) in enumerate(pts):
        nx = ny = 0.0
        for a, b in ((i - 1, i), (i, i + 1)):
            if 0 <= a and b < len(pts):
                dx, dy = pts[b][0] - pts[a][0], pts[b][1] - pts[a][1]
                ln = math.hypot(dx, dy)
                nx, ny = nx + dy / ln, ny - dx / ln
        ln = math.hypot(nx, ny)
        out.append((x + nx / ln * d, y + ny / ln * d))
    return out


def path(k, pts, width, z, colour, h=0.006):
    """A walk along a polyline: straight slabs that overlap at the bends (no round joints)."""
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        ln = math.hypot(bx - ax, by - ay) + width * 0.5
        k.box(ln, width, h, ((ax + bx) / 2, (ay + by) / 2, z), colour, rz=math.atan2(by - ay, bx - ax))


def shrub(k, at, r, colour):
    """A low rounded shrub, lighter on triangles than the kit's bush."""
    k.ball(r, (at[0], at[1], at[2] + r * 0.5), colour, seg=7, rings=4, scale=(1, 1, 0.7))


def bloom(k, at, colour, s=0.014):
    """A cluster of flowers on a shrub: a small soft block of colour."""
    k.box(s, s, s * 0.8, at, colour, rz=0.5)


def palm(k, at, h=0.3, lean=0.12, colour=LEAF):
    """A coconut palm, as the kit draws it but with a lighter three-piece trunk."""
    x, y, z = at
    pts = [(x + lean * h * (i / 3) ** 2, y, z + h * i / 3) for i in range(4)]
    for (ax, ay, az), (bx, by, bz) in zip(pts, pts[1:]):
        ln = math.dist((ax, ay, az), (bx, by, bz))
        k.cyl(0.012, ln, ((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2 - ln / 2), WOOD, seg=5, r2=0.01,
              ry=math.atan2(bx - ax, bz - az))
    tx, ty, tz = pts[-1]
    for i in range(7):
        a = i * math.tau / 7
        bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.03, radius2=0.0, depth=h * 0.55,
                                        location=(tx + math.cos(a) * h * 0.22, ty + math.sin(a) * h * 0.22, tz - h * 0.04),
                                        rotation=(0, math.radians(100), a))
        ob = bpy.context.object
        ob.scale = (1, 0.35, 1)
        k.keep(ob, colour)


def person(k, at, colour, h=0.066, skin=0):
    k.person(at, colour, h=h, skin=SKIN[skin % len(SKIN)])


def hex_check(k):
    """Report anything still that pokes past the pedestal's six sides."""
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    normals = [(math.cos(a), math.sin(a)) for a in (i * math.pi / 3 for i in range(6))]
    bad = []
    for ob, part, colour, lit in k.items:
        ev = ob.evaluated_get(deps)
        me = ev.to_mesh()
        pts = [ob.matrix_world @ v.co for v in me.vertices]
        TALLY[colour] = TALLY.get(colour, 0) + sum(len(p.vertices) - 2 for p in me.polygons)
        ev.to_mesh_clear()
        far = max((max(nx * p.x + ny * p.y for nx, ny in normals) for p in pts), default=0)
        rad = max((math.hypot(p.x, p.y) for p in pts), default=0)
        if (far > APOTHEM + 0.001 or rad > 0.971) and not part.startswith("orbit"):
            bad.append((round(far, 3), round(rad, 3), colour, tuple(round(c, 2) for c in ob.matrix_world.translation)))
    for b in sorted(bad, reverse=True)[:8]:
        print("[salud] past the hexagon:", b)
    print("TALLY", sorted(TALLY.items(), key=lambda t: -t[1])[:16])


# --- the pieces of the world ---------------------------------------------------------------------
def clinic(k, cx, cy, z):
    """The clinic: a Caribbean colonial house of white timber on short stilts, two storeys of wide
    verandas behind white railings, sea-green shutters folded open beside warm windows, a red zinc
    hip roof with a little lantern, and the green cross standing over the door."""
    W, D = 0.40, 0.21
    y0, y1 = cy - D / 2, cy + D / 2            # veranda edge (front) and back wall
    sh = 0.036                                 # the stilts
    fl = 0.012                                 # floor slab
    h1, h2 = 0.085, 0.08                       # storey heights
    wy = y0 + 0.062                            # the front wall, behind the veranda
    z1 = z + sh + fl                           # ground-floor veranda floor
    z2 = z1 + h1                               # upper floor slab underside
    z2f = z2 + 0.01                            # upper veranda floor
    z3 = z2f + h2                              # eaves

    # Short stilts over a shaded crawl space, as Belize houses stand clear of storm water.
    k.box(W - 0.03, D - 0.03, sh, (cx, cy, z), UNDER)
    for i in range(6):
        px = cx - W / 2 + 0.012 + i * (W - 0.024) / 5
        k.box(0.012, 0.012, sh, (px, y0 + 0.008, z), CLAPBOARD)
        k.box(0.012, 0.012, sh, (px, y1 - 0.008, z), CLAPBOARD)
    # Floor slabs, walls and the clapboard lines that read as timber.
    k.box(W, D, fl, (cx, cy, z + sh), CLAPBOARD)
    k.box(W - 0.04, y1 - wy, h1, (cx, (wy + y1) / 2, z1), CLAPBOARD)
    k.box(W, D, 0.01, (cx, cy, z2), CLAPBOARD)
    k.box(W - 0.04, y1 - wy, h2, (cx, (wy + y1) / 2, z2f), CLAPBOARD)
    for zz in (z1 + 0.028, z1 + 0.058, z2f + 0.026, z2f + 0.054):
        k.box(W - 0.038, 0.002, 0.0025, (cx, wy - 0.001, zz), "#d9d4c8")

    # Windows with sea-green shutters folded open, warm light inside; a double door below.
    def window(x, zb, hh, door=False):
        ww = 0.036 if door else 0.03
        k.box(ww, 0.004, hh, (x, wy - 0.002, zb), LIT, lit=True)
        k.box(ww + 0.006, 0.005, 0.005, (x, wy - 0.002, zb + hh), CLAPBOARD)
        for sx in (-1, 1):
            k.box(0.015, 0.004, hh, (x + sx * (ww / 2 + 0.0085), wy - 0.003, zb), SEAGREEN)
    for x in (-0.145, -0.07, 0.07, 0.145):
        window(cx + x, z1 + 0.02, 0.05)
    k.box(0.046, 0.004, 0.064, (cx, wy - 0.002, z1), SEAGREEN)
    k.box(0.002, 0.005, 0.064, (cx, wy - 0.003, z1), WOOD_DARK)
    k.box(0.046, 0.004, 0.012, (cx, wy - 0.002, z1 + 0.066), LIT, lit=True)
    for x in (-0.15, -0.075, 0.0, 0.075, 0.15):
        window(cx + x, z2f + 0.012 if x == 0 else z2f + 0.018, 0.058 if x == 0 else 0.048, door=x == 0)

    # The veranda posts and white railings, both floors; the ground floor opens at the stair.
    for i in range(7):
        px = cx - W / 2 + 0.006 + i * (W - 0.012) / 6
        k.box(0.008, 0.008, h1, (px, y0 + 0.006, z1), CLAPBOARD)
        k.box(0.008, 0.008, h2, (px, y0 + 0.006, z2f), CLAPBOARD)
        k.box(0.016, 0.004, 0.006, (px, y0 + 0.006, z2 - 0.006), CLAPBOARD)   # bracket under the slab
    gap = 0.035
    for sx in (-1, 1):                                                      # ground floor, two runs
        a, b = cx + sx * gap, cx + sx * (W / 2 - 0.004)
        k.box(abs(b - a), 0.006, 0.005, ((a + b) / 2, y0 + 0.006, z1 + 0.03), CLAPBOARD)
        k.box(abs(b - a), 0.005, 0.004, ((a + b) / 2, y0 + 0.006, z1 + 0.004), CLAPBOARD)
        for j in range(6):
            bx = a + (b - a) * (j + 0.5) / 6
            k.box(0.003, 0.003, 0.026, (bx, y0 + 0.006, z1 + 0.004), CLAPBOARD)
    k.box(W - 0.008, 0.006, 0.005, (cx, y0 + 0.006, z2f + 0.032), CLAPBOARD)   # upper floor, one run
    k.box(W - 0.008, 0.005, 0.004, (cx, y0 + 0.006, z2f + 0.004), CLAPBOARD)
    for j in range(15):
        bx = cx - W / 2 + 0.012 + j * (W - 0.024) / 14
        k.box(0.003, 0.003, 0.028, (bx, y0 + 0.006, z2f + 0.004), CLAPBOARD)
    for sx in (-1, 1):                                                      # side railings, upper floor
        k.box(0.006, wy - y0, 0.005, (cx + sx * (W / 2 - 0.004), (y0 + wy) / 2, z2f + 0.032), CLAPBOARD)

    # The front stair up to the ground-floor veranda.
    for i in range(3):
        k.box(0.066, 0.016 * (3 - i), (i + 1) * (sh + fl) / 3, (cx, y0 - 0.008 * (3 - i), z), CLAPBOARD)

    # The red zinc hip roof over both verandas, a little lantern on the ridge.
    k.box(W + 0.006, D + 0.006, 0.008, (cx, cy, z3), CLAPBOARD)               # the fascia board
    hip_roof(k, W + 0.034, D + 0.034, 0.09, (cx, cy, z3 + 0.006), ZINC)
    k.box(0.05, 0.05, 0.032, (cx, cy + 0.02, z3 + 0.07), CLAPBOARD)
    for sx in (-1, 1):
        k.box(0.004, 0.051, 0.02, (cx + sx * 0.013, cy + 0.02, z3 + 0.076), SEAGREEN)
    hip_roof(k, 0.066, 0.066, 0.03, (cx, cy + 0.02, z3 + 0.102), ZINC)

    # The green cross on a white board, standing on the front slope over the door.
    sy, sz = y0 + 0.04, z3 + 0.05
    k.box(0.08, 0.008, 0.08, (cx, sy, sz), CLAPBOARD)
    k.box(0.058, 0.006, 0.018, (cx, sy - 0.003, sz + 0.031), CROSS)
    k.box(0.018, 0.006, 0.058, (cx, sy - 0.003, sz + 0.011), CROSS)
    k.box(0.006, 0.006, 0.03, (cx - 0.025, sy + 0.004, sz - 0.022), CLAPBOARD)
    k.box(0.006, 0.006, 0.03, (cx + 0.025, sy + 0.004, sz - 0.022), CLAPBOARD)
    return z3 + 0.12


def modern_wing(k, at, z):
    """The wing of tomorrow: three floors of glass between thin white slabs that run past the
    glass, white fins, a living green wall on its flank, a canopy over the emergency bay and, on the
    roof, the medical drone pad with a drone resting on charge. `at` is its local frame."""
    w, d, fh = 0.24, 0.18, 0.074
    k.box(w - 0.02, d - 0.02, fh * 3, at(0, 0), GLASS_DARK, rz=ROT)
    for f in range(3):
        zz = f * fh
        k.box(w - 0.018, d - 0.018, fh * 0.42, at(0, 0, zz + fh * 0.22), LIT, rz=ROT, lit=True)
        k.box(w + 0.012, d + 0.012, 0.009, at(0, 0, zz + fh - 0.009), WHITE, rz=ROT)
    k.box(w + 0.012, d + 0.012, 0.012, at(0, 0, 0), WHITE, rz=ROT)
    for i in range(6):                                                    # white fins on the front
        fx = -w / 2 + 0.01 + i * (w - 0.02) / 5
        k.box(0.006, 0.014, fh * 3, at(fx, -d / 2 - 0.004), WHITE, rz=ROT)
    k.box(0.006, d * 0.8, fh * 2.3, at(-w / 2 - 0.004, 0.0, 0.03), LEAF, rz=ROT)   # the green wall
    for j in range(4):
        k.box(0.007, d * 0.8, 0.008, at(-w / 2 - 0.005, 0.0, 0.05 + j * 0.04), LEAF_LIGHT, rz=ROT)
    # The canopy over the emergency bay, on two slim posts.
    k.box(0.2, 0.13, 0.01, at(0.0, -d / 2 - 0.065, 0.072), WHITE, rz=ROT)
    for sx in (-0.088, 0.088):
        k.cyl(0.004, 0.072, at(sx, -d / 2 - 0.12), STEEL, seg=6)
    k.box(0.07, 0.004, 0.05, at(0.0, -d / 2 - 0.004, 0.012), LIT, rz=ROT, lit=True)   # the bay doors
    # The drone pad on the roof: dark deck, aqua ring, white cross; solar glass behind.
    top = 3 * fh
    k.cyl(0.072, 0.006, at(0.02, -0.01, top), GRAPHITE, seg=16)
    k.torus(0.06, 0.003, at(0.02, -0.01, top + 0.007), AQUA, seg=20, mseg=3)
    k.box(0.05, 0.012, 0.002, at(0.02, -0.01, top + 0.006), WHITE, rz=ROT)
    k.box(0.012, 0.05, 0.002, at(0.02, -0.01, top + 0.006), WHITE, rz=ROT)
    k.solar_roof(at(-0.088, 0.0, top), 0.05, 0.16, rz=ROT, tilt=0.3)
    k.box(0.006, d + 0.01, 0.02, at(w / 2 + 0.004, 0, top), WHITE, rz=ROT)        # parapet
    return top


def medical_drone(k, at, rz=0.0, part="body"):
    """A medical drone: a white body with an aqua band and a green cross on top, four rotors on
    graphite arms, and a white case under it."""
    x, y, z = at
    k.box(0.05, 0.036, 0.016, (x, y, z), CLAPBOARD, rz=rz, part=part, bevel=0.005)
    k.box(0.051, 0.037, 0.004, (x, y, z + 0.006), AQUA, rz=rz, part=part)
    k.box(0.024, 0.008, 0.002, (x, y, z + 0.016), CROSS, rz=rz, part=part)
    k.box(0.008, 0.024, 0.002, (x, y, z + 0.016), CROSS, rz=rz, part=part)
    for a in (0.6, 2.54, 3.74, 5.68):
        dx, dy = math.cos(a + rz) * 0.036, math.sin(a + rz) * 0.036
        k.box(0.036, 0.004, 0.003, (x + dx / 2, y + dy / 2, z + 0.01), GRAPHITE, rz=a + rz, part=part)
        k.cyl(0.017, 0.002, (x + dx, y + dy, z + 0.014), STEEL, seg=7, part=part)
    k.box(0.024, 0.02, 0.016, (x, y, z - 0.018), CLAPBOARD, rz=rz, part=part)
    k.box(0.012, 0.021, 0.004, (x, y, z - 0.012), CROSS, rz=rz, part=part)


def ambulance(k, x, y, z, rz):
    """An electric ambulance: white box body, low cab, an aqua stripe, a green cross on its side."""
    at = frame(x, y, z, rz)
    k.box(0.098, 0.056, 0.054, at(-0.018, 0, 0.012), CLAPBOARD, rz=rz, bevel=0.006)
    k.box(0.046, 0.054, 0.036, at(0.052, 0, 0.012), CLAPBOARD, rz=rz, bevel=0.007)
    k.box(0.02, 0.05, 0.018, at(0.064, 0, 0.03), GLASS_DARK, rz=rz)
    k.box(0.15, 0.058, 0.008, at(0.008, 0, 0.026), AQUA, rz=rz)
    for side in (-1, 1):
        k.box(0.024, 0.002, 0.008, at(-0.02, side * 0.029, 0.046), CROSS, rz=rz)
        k.box(0.008, 0.002, 0.024, at(-0.02, side * 0.029, 0.038), CROSS, rz=rz)
    k.box(0.03, 0.02, 0.006, at(0.02, 0, 0.066), STEEL, rz=rz)
    for dx in (-0.045, 0.048):
        for dy in (-0.026, 0.026):
            k.cyl(0.011, 0.008, at(dx, dy - 0.004 if dy > 0 else dy - 0.004, 0.011), BASALT, seg=6, rx=math.pi / 2, rz=rz)


def water_ambulance(k, at, rz, part):
    """The water ambulance that runs to the cayes: a white launch with an aqua band, a cabin with
    dark glass and the green cross on its roof."""
    f = frame(at[0], at[1], at[2], rz)
    k.box(0.13, 0.042, 0.022, f(0, 0), CLAPBOARD, rz=rz, part=part, bevel=0.009)
    k.box(0.122, 0.043, 0.007, f(0.0, 0, 0.011), AQUA, rz=rz, part=part)
    k.box(0.048, 0.034, 0.026, f(-0.012, 0, 0.022), CLAPBOARD, rz=rz, part=part, bevel=0.004)
    k.box(0.05, 0.035, 0.009, f(-0.012, 0, 0.034), GLASS_DARK, rz=rz, part=part)
    k.box(0.024, 0.008, 0.002, f(-0.012, 0, 0.048), CROSS, rz=rz, part=part)
    k.box(0.008, 0.024, 0.002, f(-0.012, 0, 0.048), CROSS, rz=rz, part=part)


def mangrove(k, x, y, z, s=1.0):
    """A red mangrove: a low dense crown held up on arching prop roots standing in the shallows."""
    for a in (5.2, 0.2, 4.2):
        rx, ry = x + math.cos(a) * 0.03 * s, y + math.sin(a) * 0.03 * s
        k.cyl(0.003, 0.036 * s, (rx, ry, z), WOOD_DARK, seg=3, rx=-math.sin(a) * 0.6, ry=math.cos(a) * 0.6)
    k.ball(0.05 * s, (x, y, z + 0.045 * s), MANGROVE if s > 0.88 else LEAF, seg=8, rings=4, scale=(1.2, 1.25, 0.5))


def sea_grape(k, x, y, z):
    """The sea grape of the Belize shore: low twisting trunks and broad round leaves, some reddening."""
    for a, lean in ((0.4, 0.4), (2.4, 0.5), (4.3, 0.35)):
        k.cyl(0.007, 0.1, (x + math.cos(a) * 0.012, y + math.sin(a) * 0.012, z), WOOD_DARK, seg=5,
              rx=-math.sin(a) * lean, ry=math.cos(a) * lean)
    for dx, dy, dz, r, col in ((0, 0, 0.12, 0.075, SEAGRAPE), (0.06, -0.02, 0.1, 0.05, LEAF),
                               (-0.055, 0.02, 0.105, 0.052, SEAGRAPE), (0.01, 0.05, 0.11, 0.045, SEAGRAPE_RED)):
        k.ball(r, (x + dx, y + dy, z + dz), col, seg=8, rings=5, scale=(1.3, 1.2, 0.55))


def herb_bed(k, x, y, z, n):
    """A raised timber bed of medicinal plants: aloe, lemongrass, noni and marigold in rows."""
    k.box(0.15, 0.054, 0.026, (x, y, z), WOOD)
    k.box(0.14, 0.044, 0.004, (x, y, z + 0.024), SOIL)
    kinds = [("#7fa38a", 0.012, 0.03), ("#6f9a4a", 0.009, 0.04), ("#3f7a3a", 0.016, 0.026), ("#e8a33a", 0.01, 0.02)]
    for j in range(5):
        col, r, h = kinds[(n + j) % len(kinds)]
        k.cone(r, h, (x - 0.056 + j * 0.028, y + (0.008 if j % 2 else -0.008), z + 0.027), col, seg=5)


def build(k):
    global ROT
    top = k.hexbase(PAVING, r=0.966, rim=STONE)
    z = top + 0.004

    # --- the ground: lawn, the Caribbean at the back right, white sand between -----------------
    k.poly(k.hexpoints(0.94), 0.003, top, LAWN)
    coast = [(-0.16, 0.85), (0.02, 0.74), (0.22, 0.62), (0.40, 0.48), (0.54, 0.33), (0.62, 0.16),
             (0.66, 0.0), (0.70, -0.16), (0.76, -0.28), (0.814, -0.34)]
    inland = offset(coast, 0.075)
    inland[0] = (-0.235, 0.805)
    inland[-1] = (0.814, -0.44)
    k.poly(inland + coast[::-1], 0.004, top, SAND_WHITE)
    k.poly(coast + [(0.814, 0.47), (0.0, 0.94)], 0.005, top, SHALLOWS)
    lagoon = [(-0.09, 0.888), (0.06, 0.79), (0.27, 0.67), (0.46, 0.52), (0.60, 0.37), (0.68, 0.2),
              (0.73, 0.04), (0.77, -0.12), (0.814, -0.2), (0.814, 0.47), (0.0, 0.94)]
    k.poly(lagoon, 0.006, top, LAGOON)
    deep = [(-0.02, 0.926), (0.14, 0.84), (0.34, 0.72), (0.52, 0.57), (0.66, 0.42), (0.75, 0.25),
            (0.80, 0.08), (0.814, 0.02), (0.814, 0.47), (0.0, 0.94)]
    k.poly(deep, 0.007, top, DEEP)

    # Paths of pale stone: the walk in from the front corner, a cross walk before the pool, the
    # forecourt before the clinic, and a timber boardwalk across the sand to the pier.
    k.ribbon([(0, -0.93), (0, -0.07)], 0.085, top, CONCRETE, h=0.006)
    k.ribbon([(-0.36, -0.07), (0.36, -0.07)], 0.06, top, CONCRETE, h=0.006)
    for sx in (-0.33, 0.33):
        k.ribbon([(sx, -0.07), (sx, 0.2)], 0.05, top, CONCRETE, h=0.006)
    k.poly([(-0.27, 0.16), (0.27, 0.16), (0.27, 0.36), (-0.27, 0.36)], 0.006, top, CONCRETE)
    path(k, [(0.27, 0.27), (0.38, 0.33), (0.45, 0.38)], 0.04, top, WOOD, h=0.008)
    # The ambulance drive in from the left side.
    path(k, [(-0.8, 0.02), (-0.62, 0.06), (-0.46, 0.12), (-0.27, 0.19)], 0.085, top, CONCRETE)

    # --- the hero: the colonial clinic, and the modern wing joined to it -----------------------
    clinic(k, 0.0, 0.45, z)
    ROT = 0.3
    wing = frame(-0.46, 0.33, z, ROT)
    pad_top = modern_wing(k, wing, z)
    # The glass bridge from the wing's upper floor to the clinic's side.
    a, b = wing(0.12, 0.05, 0.0), (-0.195, 0.459)
    ln = math.hypot(b[0] - a[0], b[1] - a[1])
    mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    ang = math.atan2(b[1] - a[1], b[0] - a[0])
    k.box(ln + 0.01, 0.044, 0.05, (mid[0], mid[1], z + 0.145), GLASS, rz=ang)
    k.box(ln + 0.01, 0.04, 0.02, (mid[0], mid[1], z + 0.16), LIT, rz=ang, lit=True)
    k.box(ln + 0.01, 0.05, 0.008, (mid[0], mid[1], z + 0.195), WHITE, rz=ang)
    k.box(ln + 0.01, 0.05, 0.008, (mid[0], mid[1], z + 0.138), WHITE, rz=ang)

    # The electric ambulance under the canopy, its charging post beside it.
    ax, ay, _ = wing(0.0, -0.2)
    ambulance(k, ax, ay, z, ROT)
    px, py, _ = wing(0.11, -0.19)
    k.box(0.014, 0.014, 0.055, (px, py, z), WHITE, rz=ROT)
    k.box(0.015, 0.015, 0.008, (px, py, z + 0.038), AQUA, rz=ROT)

    # --- the healing garden ---------------------------------------------------------------------
    # The reflecting pool, and the gold heartbeat rising out of its water and going back in.
    k.box(0.5, 0.13, 0.02, (0, 0.03, z), STONE)
    k.box(0.47, 0.1, 0.0215, (0, 0.03, z), POOL)
    wz = z + 0.0215
    ecg = [(-0.215, -0.012), (-0.19, 0.035), (-0.11, 0.035), (-0.096, 0.052), (-0.082, 0.035),
           (-0.045, 0.035), (-0.034, 0.02), (-0.013, 0.175), (0.007, 0.004), (0.022, 0.035), (0.064, 0.035),
           (0.084, 0.068), (0.104, 0.035), (0.19, 0.035), (0.215, -0.012)]
    strip(k, ecg, 0.03, wz, GOLD, thick=0.011, depth=0.016)

    # Low hedges and hibiscus between the pool and the forecourt.
    for i, x in enumerate((-0.22, -0.13, 0.13, 0.22)):
        k.box(0.07, 0.03, 0.022, (x, 0.125, z), LEAF)
        bloom(k, (x - 0.02, 0.118, z + 0.02), HIBISCUS[i % 2])
        bloom(k, (x + 0.018, 0.13, z + 0.02), HIBISCUS[(i + 1) % 3])

    # Raised beds of medicinal plants on the right, a gardener tending them.
    n = 0
    for y in (-0.2, -0.32):
        for x in (0.16, 0.31, 0.46):
            herb_bed(k, x, y, z, n)
            n += 1
    person(k, (0.39, -0.26, z), "#7a9a5a", skin=1)
    k.box(0.02, 0.014, 0.012, (0.415, -0.265, z), "#c9a86a")                 # her basket

    # The sea grape tree on the left, with benches in its shade facing the pool.
    sea_grape(k, -0.38, -0.27, z)
    for x, y, rz in ((-0.2, -0.19, 0.0), (-0.48, -0.13, -0.3), (0.18, -0.44, 0.0)):
        k.bench((x, y, z), rz=rz)
    person(k, (-0.22, -0.185, z + 0.012), TEXTILE[2], h=0.052, skin=2)
    person(k, (-0.18, -0.185, z + 0.012), "#d9c4a0", h=0.052, skin=0)

    # Palms along the beach and in the garden; hibiscus in clay planters along the walk.
    for x, y, h, lean in ((0.52, 0.12, 0.34, 0.16), (0.6, -0.14, 0.3, 0.14), (0.33, 0.5, 0.33, 0.12),
                          (-0.6, -0.3, 0.3, -0.12), (-0.42, -0.52, 0.27, 0.08), (-0.06, 0.7, 0.32, -0.08)):
        palm(k, (x, y, z), h=h, lean=lean)
    # A striped hammock slung between the two garden palms, for an afternoon of rest.
    ha, hb = (-0.6, -0.3), (-0.42, -0.52)
    mid = ((ha[0] + hb[0]) / 2, (ha[1] + hb[1]) / 2)
    nx, ny = 0.0175 * 0.77, 0.0175 * 0.63
    for (p, q) in ((ha, mid), (mid, hb)):
        zp, zq = (z + 0.05, z + 0.028) if p == ha else (z + 0.028, z + 0.05)
        k.sail([(p[0] - nx, p[1] - ny, zp), (q[0] - nx, q[1] - ny, zq), (q[0] + nx, q[1] + ny, zq), (p[0] + nx, p[1] + ny, zp)],
               TEXTILE[0] if p == ha else TEXTILE[4], n=1, thick=0.003)
    for x, y in ((-0.1, -0.5), (0.1, -0.5), (-0.1, -0.74), (0.1, -0.74)):
        k.box(0.05, 0.05, 0.024, (x, y, z), "#b05a3c")
        shrub(k, (x, y, z + 0.024), 0.026, LEAF_LIGHT)
        bloom(k, (x + 0.01, y - 0.014, z + 0.04), HIBISCUS[0], s=0.012)
    for x, y, col in ((-0.3, -0.64, HIBISCUS[0]), (-0.55, 0.0, HIBISCUS[0]), (0.5, 0.3, HIBISCUS[0]),
                      (-0.24, -0.4, HIBISCUS[1]), (0.22, -0.64, HIBISCUS[1])):
        shrub(k, (x, y, z), 0.036, LEAF)
        bloom(k, (x - 0.012, y - 0.022, z + 0.026), col)
        bloom(k, (x + 0.018, y - 0.014, z + 0.022), col)
    # Low clipped hedges along the two front sides frame the garden, with a gap for the walk.
    for (ax, ay), (bx, by) in (((-0.76, -0.4), (-0.06, -0.8)), ((0.06, -0.8), (0.76, -0.4))):
        for t0, t1 in ((0.0, 0.3), (0.36, 0.64), (0.7, 1.0)):
            x0, y0_ = ax + (bx - ax) * t0, ay + (by - ay) * t0
            x1, y1_ = ax + (bx - ax) * t1, ay + (by - ay) * t1
            k.box(math.hypot(x1 - x0, y1_ - y0_), 0.03, 0.02, ((x0 + x1) / 2, (y0_ + y1_) / 2, z), LEAF,
                  rz=math.atan2(y1_ - y0_, x1 - x0))
    # The glasshouse where the medicinal seedlings are raised: white frame, glass walls and roof.
    gx, gy = 0.38, -0.56
    k.box(0.17, 0.1, 0.006, (gx, gy, z), STONE)
    k.box(0.16, 0.09, 0.06, (gx, gy, z + 0.006), GLASS)
    k.roof(0.17, 0.1, 0.04, (gx, gy, z + 0.066), colour=GLASS)
    for sx in (-0.08, -0.027, 0.027, 0.08):
        k.box(0.005, 0.094, 0.062, (gx + sx, gy, z + 0.006), WHITE)
    k.box(0.172, 0.006, 0.006, (gx, gy, z + 0.104), WHITE)
    k.box(0.03, 0.004, 0.048, (gx, gy - 0.047, z + 0.006), LIT, lit=True)

    # Lamps along the walks.
    for x, y in ((-0.06, -0.3), (0.06, -0.62), (-0.36, 0.08), (0.36, 0.08), (-0.06, -0.86), (0.6, 0.48)):
        k.lamp((x, y, z), h=0.12)

    # The flag of Belize by the forecourt: blue with a red band top and bottom, the white disc.
    fx, fy, fh = 0.3, 0.22, 0.22
    flag = k.part("sway_0.12_belize", (fx, fy, z + fh))
    k.flag((fx, fy, z), [BELIZE_RED] + [BELIZE_BLUE] * 6 + [BELIZE_RED], h=fh, part=flag)
    k.cyl(0.0075, 0.004, (fx + 0.03, fy, z + fh - 0.02), WHITE, seg=10, rx=math.pi / 2, part=flag)
    k.cyl(0.01, 0.012, (fx, fy, z), STONE, seg=8)

    # --- the sea: mangroves on their roots, the pier and the water ambulance ----------------------
    sz = top + 0.007
    # A mangrove thicket standing in the shallows along the right-hand shore, crowns touching.
    for x, y, s in ((0.655, 0.22, 0.85), (0.68, 0.13, 1.0), (0.7, 0.04, 0.9), (0.715, -0.04, 1.05),
                    (0.74, -0.12, 0.85), (0.765, -0.2, 0.8), (0.785, -0.27, 0.62)):
        mangrove(k, x, y, sz - 0.004, s)
    # The pier: a timber deck on piles running out over the shallows.
    p0, ang = (0.43, 0.37), math.atan2(0.71, 0.70)
    c, s = math.cos(ang), math.sin(ang)
    L = 0.25
    k.box(L, 0.048, 0.008, (p0[0] + c * L / 2, p0[1] + s * L / 2, sz + 0.014), WOOD, rz=ang)
    for i in range(5):
        t = 0.03 + i * (L - 0.04) / 4
        for side in (-1, 1):
            k.cyl(0.005, 0.024, (p0[0] + c * t - s * side * 0.02, p0[1] + s * t + c * side * 0.02, sz - 0.004), WOOD_DARK, seg=5)
    k.box(L, 0.004, 0.004, (p0[0] + c * L / 2 + s * 0.022, p0[1] + s * L / 2 - c * 0.022, sz + 0.035), WOOD, rz=ang)
    k.lamp((p0[0] + c * (L - 0.01) + s * 0.02, p0[1] + s * (L - 0.01) - c * 0.02, sz + 0.022), h=0.08)
    # The water ambulance alongside, rocking gently.
    bx, by = p0[0] + c * 0.15 + s * 0.06, p0[1] + s * 0.15 - c * 0.06
    boat = k.part("bob_0.004_waterambulance", (bx, by, sz))
    water_ambulance(k, (bx, by, sz - 0.004), ang, boat)

    # --- people ------------------------------------------------------------------------------------
    person(k, (-0.04, 0.3, z), AQUA, skin=1)                     # a nurse at the stair
    person(k, (0.05, 0.28, z), "#f4f1ea", skin=2)                # a doctor in white
    person(k, (0.1, 0.24, z), TEXTILE[0], skin=3)
    person(k, (0.14, 0.235, z), TEXTILE[4], h=0.045, skin=0)     # a child
    person(k, (-0.33, 0.12, z), AQUA, skin=0)                    # a nurse by the ambulance
    person(k, (0.04, -0.4, z), TEXTILE[3], skin=2)
    person(k, (-0.05, -0.58, z), TEXTILE[5], skin=1)
    person(k, (-0.02, -0.6, z), TEXTILE[1], h=0.05, skin=3)
    person(k, (0.33, -0.08, z), TEXTILE[2], skin=0)
    person(k, (0.55, 0.53, sz + 0.022), "#f4f1ea", skin=3)       # the boat's crew on the pier
    person(k, (0.42, 0.04, z), TEXTILE[4], skin=1)
    # Two recovery loungers on the sand facing the sea, a striped towel on one.
    for lx, ly in ((0.555, 0.235), (0.6, 0.17)):
        k.box(0.06, 0.026, 0.01, (lx, ly, z), WHITE, rz=0.95)
        k.box(0.024, 0.026, 0.006, (lx - 0.02, ly - 0.028, z + 0.012), WHITE, rz=0.95, ry=-0.6)
    k.box(0.04, 0.02, 0.002, (0.6, 0.17, z + 0.01), TEXTILE[2], rz=0.95)
    # A patient in a wheelchair taking the air with a nurse behind her.
    wx, wy = -0.12, -0.13
    k.box(0.026, 0.024, 0.016, (wx, wy, z + 0.012), GRAPHITE)
    for sx in (-1, 1):
        k.cyl(0.012, 0.003, (wx + sx * 0.014, wy, z), STEEL, seg=10, rx=0.0, ry=math.pi / 2)
    person(k, (wx, wy, z + 0.012), "#e8c547", h=0.05, skin=2)
    person(k, (wx, wy + 0.035, z), AQUA, skin=3)

    # --- the medical drone, circling the world above it all ------------------------------------
    dx, dy, _ = wing(0.02, -0.01)
    drone = k.part("orbit_0.3_meddrone", (dx, dy, z + 0.58))
    medical_drone(k, (dx, dy, z + 0.58), rz=ROT, part=drone)

    hex_check(k)


ROT = 0.3
TALLY = {}
run(build, "salud")
