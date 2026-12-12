"""
Hogar (AX-D085): Costa Rica, tropical modern, a house that builds itself room by room. On a pale
travertine terrace at the back stands the villa: at the left the finished wing, warm wood with a
long glass front lit from inside, a deep white roof that overhangs on slender columns and carries a
green roof, a timber deck and an infinity pool whose turquoise water spills over the terrace edge;
in the middle the next rooms are still an exposed frame of fresh timber, its roof half laid; at the
right a slab waits with locating pins while a small mobile crane lowers a prefabricated room module,
clad in warm wood with a window, gently into place. Around it the jungle garden: broad trees,
banana plants, heliconias with red-orange bracts, a stone path of stepping stones, a hammock slung
between two palms, an electric car under a carport roofed with solar glass, and the cone of Arenal
small in the back-left corner. A toucan circles over the canopy.
Run: python hogar.py -- <out folder> [--no-render]
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from wkit import (BASALT, FOREST, GLASS_DARK, GRAPHITE, GRASS, JADE, LEAF, LEAF_LIGHT, LIT, MOSS,  # noqa: E402
                  OCHRE, SOLAR, STEEL, STONE, TAU, TEXTILE, WHITE, WOOD, WOOD_DARK, run)

ACCENT = "#d9a27e"        # the world's accent: the module's warm cladding and the hammock
TRAVERTINE = "#c9c0b0"
TIMBER = "#c9a06a"        # fresh, unweathered timber of the frame
POOL = "#43c2c4"
HELICONIA = ("#e0522a", "#f08a30")
VOLCANO = "#5d5852"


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


def broad_tree(k, x, y, z, h=0.3, tones=(FOREST, LEAF)):
    """A broad rainforest tree: a straight trunk and a wide, layered crown."""
    k.cyl(0.014, h * 0.62, (x, y, z), WOOD_DARK, seg=6, r2=0.01)
    k.blob(h * 0.42, (x, y, z + h * 0.8), tones[0], scale=(1.3, 1.3, 0.52))
    k.blob(h * 0.3, (x + h * 0.22, y - h * 0.1, z + h * 0.68), tones[1], scale=(1.25, 1.25, 0.58))


def banana(k, x, y, z, h=0.12, turn=0.0):
    """A banana plant: a soft green stem and long broad leaves arching out."""
    k.cyl(0.009, h, (x, y, z), "#7d8f3c", seg=5, r2=0.007)
    for i in range(6):
        a = turn + i * TAU / 6
        rise = 0.035 if i % 2 else 0.015
        beam(k, (x, y, z + h - 0.01), (x + math.cos(a) * 0.08, y + math.sin(a) * 0.08, z + h + rise), 0.026, 0.003,
             LEAF_LIGHT if i % 2 else LEAF)


def heliconia(k, x, y, z, s=1.0):
    """A heliconia clump: upright stems with stacked red-orange bracts and paddle leaves."""
    for j, (dx, dy, hh) in enumerate(((0.0, 0.0, 0.1), (0.018, 0.01, 0.08))):
        sx, sy = x + dx * s, y + dy * s
        rod(k, (sx, sy, z), (sx, sy, z + hh * s), 0.0025, LEAF, seg=4)
        for b in range(3):
            side = 1 if b % 2 else -1
            k.box(0.016 * s, 0.005 * s, 0.007 * s, (sx + side * 0.006 * s, sy, z + (hh - 0.012 - b * 0.016) * s),
                  HELICONIA[(b + j) % 2], ry=side * 0.5)
    for a in (0.6, 2.4, 4.2):
        beam(k, (x, y, z + 0.01), (x + math.cos(a) * 0.05 * s, y + math.sin(a) * 0.05 * s, z + 0.07 * s), 0.016 * s, 0.002,
             LEAF_LIGHT)


def build(k):
    top = k.hexbase(MOSS, r=0.966, rim=STONE)   # the stone rim then ends at radius 0.97
    z = top + 0.006
    # The ground: a deep planted margin, a lawn inside it, and a driveway in from the front left.
    k.poly(k.hexpoints(0.84), 0.004, top, GRASS)
    k.poly([(-0.7, -0.6), (-0.52, -0.66), (-0.27, -0.52), (-0.27, -0.42), (-0.5, -0.42)], 0.005, top, STONE)

    # --- the terrace and the villa ------------------------------------------------------
    tz = top + 0.04
    k.box(0.94, 0.48, 0.04, (0.05, 0.3, top), TRAVERTINE)
    k.box(0.95, 0.49, 0.006, (0.05, 0.3, tz - 0.006), "#d8d0c2")                 # its coping
    for i in range(2):                                                             # steps up from the path
        k.box(0.12, 0.03, 0.013 * (i + 1), (0.08, 0.045 - i * 0.0, top), TRAVERTINE)
    k.box(0.12, 0.024, 0.026, (0.08, 0.044, top), TRAVERTINE)
    k.box(0.12, 0.022, 0.013, (0.08, 0.022, top), TRAVERTINE)

    # The finished wing: a long glass front lit warm between wood walls, a timber sun screen.
    wx0, wx1, wy0, wy1, wh = -0.4, -0.02, 0.3, 0.5, 0.13
    k.box(wx1 - wx0, wy1 - wy0, wh, ((wx0 + wx1) / 2, (wy0 + wy1) / 2, tz), WOOD)
    k.box(0.33, 0.004, wh - 0.012, (-0.205, wy0 - 0.003, tz + 0.004), LIT, lit=True)
    for i in range(6):                                                             # mullions
        k.box(0.004, 0.006, wh - 0.012, (-0.37 + i * 0.066, wy0 - 0.006, tz + 0.004), GRAPHITE)
    for i in range(7):                                                             # wood louvres
        k.box(0.006, 0.01, wh - 0.02, (-0.36 + i * 0.012, wy0 - 0.012, tz + 0.01), WOOD_DARK)
    for i in range(5):                                                             # slats on the end wall
        k.box(0.004, 0.006, wh, (wx0 - 0.002, 0.33 + i * 0.04, tz), WOOD_DARK)
    k.box(0.06, 0.03, 0.04, (-0.15, wy0 + 0.03, tz), "#4a5560")                 # a sofa inside
    k.person((-0.1, wy0 + 0.04, tz), GRAPHITE, h=0.07)
    # the deep white roof and its green roof, held on slender columns at the front
    k.box(0.48, 0.32, 0.014, (-0.21, 0.4, tz + wh), WHITE)
    k.box(0.42, 0.26, 0.012, (-0.21, 0.41, tz + wh + 0.014), LEAF_LIGHT)
    for i in range(5):
        k.bush((-0.38 + i * 0.085, 0.42 + (i % 2) * 0.05, tz + wh + 0.02), r=0.022, colour=LEAF if i % 2 else MOSS)
    for sx in (-0.43, 0.01):
        k.cyl(0.005, wh, (sx, 0.255, tz), WHITE, seg=6)
    # the deck and the infinity pool, its water spilling over the terrace's front edge
    k.box(0.4, 0.06, 0.004, (-0.21, 0.265, tz), WOOD)
    k.box(0.34, 0.15, 0.004, (-0.21, 0.155, tz - 0.003), POOL)
    for sx, sy, w, d in ((-0.385, 0.155, 0.01, 0.15), (-0.035, 0.155, 0.01, 0.15), (-0.21, 0.233, 0.36, 0.01)):
        k.box(w, d, 0.006, (sx, sy, tz - 0.003), "#e9e4da")
    k.box(0.34, 0.004, 0.034, (-0.21, 0.058, top + 0.004), "#2f9ea3")
    k.box(0.34, 0.03, 0.003, (-0.21, 0.045, top + 0.001), POOL)
    for sx in (-0.3, -0.24):                                                       # loungers
        k.box(0.03, 0.06, 0.01, (sx, 0.265, tz + 0.004), WHITE, rx=0.0)
        k.box(0.03, 0.02, 0.008, (sx, 0.29, tz + 0.012), WHITE, rx=-0.6)
    k.person((-0.12, 0.265, tz), TEXTILE[2], h=0.068)
    k.person((-0.33, 0.21, tz), TEXTILE[0], h=0.066)

    # The next rooms as an exposed timber frame: posts, beams, braces, half its roof laid.
    fx0, fx1 = -0.01, 0.22
    for x in (fx0, (fx0 + fx1) / 2, fx1):
        for y in (wy0 + 0.005, wy1 - 0.005):
            k.box(0.011, 0.011, wh, (x, y, tz), TIMBER)
        k.box(0.012, wy1 - wy0, 0.012, (x, (wy0 + wy1) / 2, tz + wh - 0.012), TIMBER)
    for y in (wy0 + 0.005, wy1 - 0.005):
        k.box(fx1 - fx0 + 0.012, 0.012, 0.012, ((fx0 + fx1) / 2, y, tz + wh - 0.012), TIMBER)
    k.box(fx1 - fx0, 0.01, 0.01, ((fx0 + fx1) / 2, wy1 - 0.005, tz + 0.06), TIMBER)
    for i in range(4):                                                             # roof joists
        k.box(0.008, wy1 - wy0, 0.008, (fx0 + 0.04 + i * 0.05, (wy0 + wy1) / 2, tz + wh), TIMBER)
    for x0, x1 in ((fx0, (fx0 + fx1) / 2), (fx1, (fx0 + fx1) / 2)):               # braces
        beam(k, (x0, wy1 - 0.006, tz + 0.01), (x1, wy1 - 0.006, tz + wh - 0.02), 0.007, 0.007, TIMBER)
    k.box(0.12, 0.32, 0.014, (0.05, 0.4, tz + wh + 0.008), WHITE)                 # roof, half laid
    k.box(0.08, 0.03, 0.012, (0.15, 0.2, tz), TIMBER)                             # timber stacked by
    k.box(0.08, 0.03, 0.012, (0.15, 0.2, tz + 0.012), "#b48a58", rz=0.06)
    k.person((0.105, 0.36, tz), OCHRE, h=0.068)
    k.box(0.016, 0.016, 0.006, (0.105, 0.36, tz + 0.064), OCHRE)                # hard hat

    # The slab waiting for the module, with its four locating pins.
    mx, my, mw, md, mh = 0.345, 0.4, 0.19, 0.17, 0.11
    k.box(0.22, 0.2, 0.012, (mx, my, tz), "#bdb5a6")
    for dx in (-0.085, 0.085):
        for dy in (-0.075, 0.075):
            k.cyl(0.004, 0.02, (mx + dx, my + dy, tz + 0.012), STEEL, seg=5)
    k.person((mx - 0.13, my - 0.12, tz), OCHRE, h=0.068)
    k.person((mx + 0.12, my - 0.12, tz), WHITE, h=0.068)

    # The room module coming down on the crane: it, its slings and its hook bob gently together.
    mz = tz + 0.1
    tip = (mx, my, tz + 0.48)
    mod = k.part("bob_0.012_module", (mx, my, mz + mh / 2))
    k.box(mw, md, mh, (mx, my, mz), ACCENT, part=mod)
    for i in range(7):
        k.box(0.004, 0.004, mh, (mx - 0.084 + i * 0.028, my - md / 2 - 0.002, mz), "#b9845e", part=mod)
    k.box(0.1, 0.006, 0.06, (mx + 0.02, my - md / 2 - 0.003, mz + 0.03), GRAPHITE, part=mod)
    k.box(0.09, 0.007, 0.05, (mx + 0.02, my - md / 2 - 0.004, mz + 0.035), GLASS_DARK, part=mod)
    k.box(mw + 0.012, md + 0.012, 0.01, (mx, my, mz + mh), WHITE, part=mod)
    hook = (mx, my, tz + 0.31)
    k.box(0.022, 0.022, 0.026, (mx, my, tz + 0.3), GRAPHITE, part=mod)
    for dx in (-0.085, 0.085):
        for dy in (-0.075, 0.075):
            beam(k, (mx, my, tz + 0.302), (mx + dx, my + dy, mz + mh + 0.01), 0.003, 0.003, GRAPHITE, mod)
    k.box(0.003, 0.003, tip[2] + 0.006 - hook[2], (mx, my, hook[2]), GRAPHITE, part=mod)

    # The mobile crane at the front right: carrier, outriggers, turret and a telescopic boom.
    cx, cy = 0.58, -0.04
    k.box(0.25, 0.08, 0.022, (cx, cy, z + 0.016), GRAPHITE)
    k.box(0.06, 0.082, 0.05, (cx + 0.1, cy, z + 0.03), WHITE)
    k.box(0.04, 0.084, 0.022, (cx + 0.105, cy, z + 0.052), GLASS_DARK)
    for i in range(3):
        rod(k, (cx - 0.08 + i * 0.065, cy - 0.044, z + 0.015), (cx - 0.08 + i * 0.065, cy + 0.044, z + 0.015), 0.015, BASALT, seg=8)
    for dx in (-0.09, 0.06):
        for side in (-1, 1):
            k.box(0.012, 0.07, 0.008, (cx + dx, cy + side * 0.065, z + 0.02), OCHRE)
            k.box(0.022, 0.022, 0.006, (cx + dx, cy + side * 0.1, z), GRAPHITE)
            k.box(0.006, 0.006, 0.02, (cx + dx, cy + side * 0.1, z + 0.004), STEEL)
    tx, ty = cx - 0.03, cy + 0.01
    k.box(0.07, 0.07, 0.035, (tx, ty, z + 0.038), OCHRE)
    k.box(0.04, 0.06, 0.03, (tx + 0.05, ty, z + 0.04), GRAPHITE)                 # counterweight
    pivot = (tx - 0.01, ty + 0.01, z + 0.07)
    f = 0.55
    mid = tuple(pivot[i] + (tip[i] - pivot[i]) * f for i in range(3))
    beam(k, pivot, mid, 0.034, 0.03, OCHRE)
    beam(k, mid, tip, 0.024, 0.022, OCHRE)
    beam(k, (tip[0], tip[1], tip[2] + 0.0), (tip[0] + 0.0001, tip[1], tip[2]), 0.001, 0.001, OCHRE)
    k.box(0.036, 0.03, 0.04, (tip[0], tip[1], tip[2] - 0.02), GRAPHITE)             # the boom head
    ram0 = (tx, ty, z + 0.05)
    ram1 = tuple(pivot[i] + (tip[i] - pivot[i]) * 0.3 for i in range(3))
    rod(k, ram0, ram1, 0.007, STEEL, seg=6)

    # --- the garden -----------------------------------------------------------------------
    # Stepping stones from the front corner up to the terrace steps.
    for i, (x, y) in enumerate(((0.0, -0.84), (0.02, -0.74), (0.04, -0.64), (0.06, -0.54), (0.07, -0.44),
                                (0.08, -0.34), (0.08, -0.24), (0.08, -0.14), (0.08, -0.04))):
        k.box(0.06, 0.04, 0.005, (x, y, top), STONE, rz=0.15 * ((i % 3) - 1))
    for x, y in ((-0.06, -0.6), (0.16, -0.5), (-0.02, -0.2), (0.18, -0.12)):
        k.lamp((x, y, z), h=0.07)

    # The carport roofed with solar glass, an electric car charging beneath it.
    px, py = -0.38, -0.48
    k.canopy((px, py, z), w=0.22, d=0.15, h=0.1, slats=4, colour=SOLAR, frame=STEEL, rz=0.35, tilt=0.12)
    k.car((px, py, z), rz=0.35, colour=WHITE)
    k.box(0.012, 0.012, 0.05, (px + 0.1, py + 0.04, z), GRAPHITE)

    # The hammock between two palms at the front right, someone resting in it.
    p1, p2 = (0.26, -0.6), (0.5, -0.46)
    k.palm((p1[0], p1[1], z), h=0.3, lean=-0.08)
    k.palm((p2[0], p2[1], z), h=0.32, lean=0.08)
    pts = [(p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t, z + 0.085 - 0.06 * math.sin(math.pi * t))
           for t in (0.0, 0.18, 0.5, 0.82, 1.0)]
    for a, b in zip(pts, pts[1:]):
        w = 0.004 if a in (pts[0], pts[3]) else 0.04
        beam(k, a, b, w, 0.004, ACCENT if w > 0.01 else WOOD_DARK)
    rod(k, (pts[1][0] + 0.02, pts[1][1] + 0.01, pts[1][2] + 0.01), (pts[3][0] - 0.03, pts[3][1] - 0.01, pts[3][2] + 0.01), 0.01, TEXTILE[1], seg=6)
    k.ball(0.01, (pts[1][0] + 0.012, pts[1][1] + 0.006, pts[1][2] + 0.022), "#a8774f", seg=6, rings=4)

    # The jungle: broad trees, bananas and heliconias round the sides and behind the house.
    for x, y, h, tones in ((-0.74, 0.02, 0.32, (FOREST, LEAF)), (-0.62, -0.24, 0.26, (JADE, LEAF_LIGHT)),
                           (0.7, 0.3, 0.34, (FOREST, JADE)), (-0.18, 0.7, 0.36, (FOREST, LEAF)),
                           (0.26, 0.68, 0.34, (JADE, FOREST)), (0.74, -0.24, 0.24, (LEAF, FOREST))):
        broad_tree(k, x, y, z, h=h, tones=tones)
    for x, y, t in ((-0.52, 0.0, 0.2), (-0.78, -0.18, 0.8), (0.62, 0.14, 0.5), (0.52, 0.46, 0.1), (0.05, 0.62, 0.4)):
        banana(k, x, y, z, turn=t)
    for x, y in ((-0.48, -0.12), (-0.24, -0.2), (0.3, -0.2), (0.4, -0.3), (-0.12, -0.42), (0.22, -0.4),
                 (-0.56, 0.18), (0.6, 0.26)):
        heliconia(k, x, y, z)
    for x, y, r in ((-0.3, -0.06, 0.03), (0.28, -0.06, 0.028), (-0.66, 0.12, 0.035), (0.46, 0.12, 0.03),
                    (-0.06, -0.72, 0.028), (0.2, -0.7, 0.03)):
        k.bush((x, y, z), r=r, colour=LEAF_LIGHT if r < 0.03 else MOSS)

    # Arenal, small and perfect, in the back-left corner with forest at its foot.
    vx, vy = -0.64, 0.36
    k.volcano((vx, vy, top), r=0.16, h=0.3, colour=VOLCANO, crater=0.022)
    k.cyl(0.075, 0.11, (vx, vy, top + 0.19), "#78726b", seg=18, r2=0.022)
    for dx, dy, s in ((0.1, -0.1, 0.07), (-0.08, -0.12, 0.06), (0.13, 0.04, 0.05)):
        k.blob(s, (vx + dx, vy + dy, top + s * 0.4), FOREST, scale=(1.3, 1.3, 0.6))

    # A keel-billed toucan circling high over the canopy.
    bx, by, bz = -0.52, -0.46, z + 0.5
    bird = k.part("orbit_-0.25_toucan", (bx, by, bz))
    k.ball(0.014, (bx, by, bz), BASALT, seg=8, rings=5, scale=(1.5, 1, 1), part=bird)
    k.ball(0.008, (bx + 0.01, by - 0.002, bz - 0.002), "#f0c430", seg=6, rings=4, part=bird)
    k.box(0.026, 0.01, 0.012, (bx + 0.03, by, bz - 0.003), "#e8862a", part=bird)
    k.box(0.024, 0.008, 0.003, (bx - 0.025, by, bz), BASALT, part=bird, ry=0.2)
    k.box(0.012, 0.05, 0.002, (bx - 0.002, by, bz + 0.004), BASALT, part=bird)


run(build, "hogar")
