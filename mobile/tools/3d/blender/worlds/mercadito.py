"""
Mercadito (AX-D085): Chichicastenango tomorrow. Market stalls in the woven colours of the
huipiles, under three white tensile sails; Santo Tomás, white on its stone steps, at the back;
an ochre colonial portal with lit upper windows; a garden tower rising behind the market; a
great ceiba giving shade; flower sellers, a fountain, and a delivery drone circling from its pad.
Run: python mercadito.py -- <out folder> [--no-render]
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from wkit import (COBBLE, GOLD, GRAPHITE, GRASS, LEAF_LIGHT, LIT, MOSS, OCHRE, PAVING, ROOF, STEEL, STONE,
                  STUCCO, TERRACOTTA, TEXTILE, WATER, WHITE, WOOD, WOOD_DARK, run)

PRODUCE = ["#d9452b", "#e8a23a", "#6a9a3c", "#8a3a6a", "#e8d36a", "#c0603a"]
FLOWERS = ["#e8e0d0", "#e05a7a", "#f0b030", "#c0303a", "#f4f0e8"]


def stall(k, x, y, z, n, rz=0.0):
    """One stall: a timber table of produce, a woven awning and its keeper behind it."""
    c, s = math.cos(rz), math.sin(rz)

    def at(dx, dy, dz=0.0):
        return (x + dx * c - dy * s, y + dx * s + dy * c, z + dz)

    k.box(0.12, 0.07, 0.04, at(0, 0), WOOD, rz=rz)
    for j in range(3):
        k.box(0.032, 0.05, 0.014, at(-0.038 + j * 0.038, 0, 0.04), PRODUCE[(n + j) % len(PRODUCE)], rz=rz, bevel=0.003)
    for cx in (-0.055, 0.055):
        k.cyl(0.0035, 0.1, at(cx, 0.03), WOOD_DARK, seg=5)
    for j in range(3):
        k.box(0.04, 0.085, 0.005, at(-0.04 + j * 0.04, 0.0, 0.1), TEXTILE[(n + j) % len(TEXTILE)], rz=rz, rx=-0.28)
    k.person(at(0.0, 0.06), TEXTILE[(n + 3) % len(TEXTILE)], rz=rz, h=0.062)


def build(k):
    top = k.hexbase(COBBLE, rim=STONE)
    z = top + 0.004
    # A garden frames the square; the paved square in the middle; a stone walk in from the front corner.
    k.poly(k.hexpoints(0.94), 0.003, top, GRASS)
    k.poly(k.hexpoints(0.74), 0.005, top, PAVING)
    k.ribbon([(0, -0.93), (0, -0.7)], 0.09, top, STONE, h=0.005)

    # Santo Tomás on its steps at the back, fronting the viewer.
    for i in range(5):
        k.box(0.46 - i * 0.03, 0.1 - i * 0.012, 0.018, (0, 0.47 + i * 0.01, z + i * 0.018), STONE)
    base = z + 5 * 0.018
    k.box(0.32, 0.2, 0.2, (0, 0.62, base), WHITE)
    k.roof(0.3, 0.2, 0.06, (0, 0.62, base + 0.2), colour=ROOF)
    k.arcade((0, 0.515, base), w=0.24, h=0.14, n=3, colour=WHITE, depth=0.02, trim=STUCCO)
    k.box(0.34, 0.02, 0.05, (0, 0.52, base + 0.2), WHITE)
    for sx in (-0.16, 0.16):
        k.box(0.075, 0.075, 0.3, (sx, 0.55, base), WHITE)
        k.box(0.085, 0.085, 0.012, (sx, 0.55, base + 0.3), STUCCO)
        k.cyl(0.032, 0.07, (sx, 0.55, base + 0.312), WHITE, seg=8, r2=0.0)
        k.box(0.026, 0.004, 0.045, (sx, 0.511, base + 0.2), "#3a2a20")
        k.cyl(0.004, 0.03, (sx, 0.55, base + 0.38), GOLD, seg=4)
    k.box(0.07, 0.006, 0.11, (0, 0.508, base), WOOD_DARK)
    k.box(0.05, 0.005, 0.05, (0, 0.508, base + 0.14), LIT, lit=True)

    # The ochre portal at the back left: a colonial arcade below, warm windows above.
    pz, (px, py), prz = z, (-0.47, 0.36), -0.55
    c, s = math.cos(prz), math.sin(prz)
    k.box(0.34, 0.14, 0.2, (px, py, pz), OCHRE, rz=prz)
    k.arcade((px + 0.075 * s, py - 0.075 * c, pz), w=0.32, h=0.1, n=4, colour=OCHRE, depth=0.02, rz=prz, trim=WHITE)
    for i in range(4):
        dx = -0.12 + i * 0.08
        k.box(0.03, 0.004, 0.04, (px + dx * c + 0.071 * s, py + dx * s - 0.071 * c, pz + 0.13), LIT, rz=prz, lit=True)
    k.roof(0.36, 0.16, 0.05, (px, py, pz + 0.2), colour=ROOF, rz=prz)

    # Tomorrow, behind the market: a garden tower with a solar crown.
    k.green_tower((0.46, 0.36, z), w=0.17, d=0.15, h=0.74, floors=10, rz=0.45)
    k.cyl(0.004, 0.06, (0.46, 0.36, z + 0.74), STEEL, seg=4)

    # The market under three white sails, alternate corners high and low.
    for i, sx in enumerate((-0.28, 0.0, 0.28)):
        a, b = (0.3, 0.2) if i % 2 else (0.2, 0.3)
        corners = [(sx - 0.14, -0.33, z + a), (sx + 0.14, -0.33, z + b), (sx + 0.14, 0.13, z + a), (sx - 0.14, 0.13, z + b)]
        k.sail(corners, WHITE, n=4)
        for cx, cy, cz in corners:
            k.cyl(0.0045, cz - z, (cx, cy, z), STEEL, seg=6)
            k.cyl(0.012, 0.006, (cx, cy, z), STONE, seg=8)
    for n, (x, y) in enumerate([(-0.33, -0.2), (-0.16, -0.2), (0.0, -0.2), (0.16, -0.2), (0.33, -0.2),
                                (-0.3, 0.02), (-0.1, 0.02), (0.1, 0.02), (0.3, 0.02)]):
        stall(k, x, y, z, n, rz=0.0 if y < -0.1 else math.pi)

    # Flower sellers at the front of the market: buckets of lilies, marigolds and roses.
    for n, x in enumerate((-0.22, -0.16, 0.16, 0.22)):
        for j in range(3):
            bx, by = x + (j - 1) * 0.022, -0.39
            k.cyl(0.01, 0.018, (bx, by, z), TERRACOTTA, seg=8)
            k.blob(0.014, (bx, by, z + 0.026), FLOWERS[(n + j) % len(FLOWERS)])
    k.person((-0.19, -0.43, z), TEXTILE[0], h=0.064)
    k.person((0.19, -0.43, z), TEXTILE[4], h=0.064)

    # The fountain on the front walk, with a gold plaque.
    k.cyl(0.085, 0.026, (0, -0.6, z), STONE, seg=16)
    k.cyl(0.072, 0.006, (0, -0.6, z + 0.022), WATER, seg=16)
    k.cyl(0.02, 0.05, (0, -0.6, z + 0.026), STONE, seg=8, r2=0.012)
    k.cyl(0.03, 0.008, (0, -0.6, z + 0.07), STONE, seg=10)
    k.box(0.04, 0.004, 0.012, (0, -0.687, z), GOLD)

    # The ceiba at the left, cypresses by the church, palms and planters at the front.
    k.ceiba((-0.6, -0.02, z), h=0.56, colour=MOSS)
    for sx in (-0.29, 0.29):
        k.cypress((sx, 0.56, z), h=0.3)
    for sx in (-0.62, 0.62):
        k.palm((sx, -0.32, z), h=0.3, lean=0.12 * -sx)
    for x, y in ((-0.38, -0.66), (0.38, -0.66), (-0.7, -0.38), (0.7, -0.38)):
        k.box(0.07, 0.07, 0.028, (x, y, z), TERRACOTTA)
        k.bush((x, y, z + 0.028), r=0.036, colour=LEAF_LIGHT)
    for x, y in ((-0.46, -0.48), (0.46, -0.48), (-0.12, -0.72), (0.12, -0.72), (0.62, 0.05)):
        k.lamp((x, y, z), h=0.15)
    for x, rz in ((-0.3, 0.45), (0.3, -0.45)):
        k.box(0.08, 0.022, 0.012, (x, -0.52, z + 0.016), WOOD, rz=rz)
        k.box(0.08, 0.02, 0.016, (x, -0.52, z), STONE, rz=rz)

    # People in the square.
    for (x, y), col in zip([(-0.42, -0.55), (-0.08, -0.48), (0.06, -0.5), (0.44, -0.6), (0.5, -0.2), (-0.48, -0.18),
                            (-0.04, 0.32), (0.1, 0.36), (-0.2, -0.76), (0.24, -0.72), (0.6, -0.5)], TEXTILE * 2):
        k.person((x, y, z), col, h=0.066)

    # The drone pad at the right, and the delivery drone circling over the market.
    k.cyl(0.07, 0.008, (0.62, -0.14, z), GRAPHITE, seg=16)
    k.torus(0.058, 0.003, (0.62, -0.14, z + 0.009), GOLD, seg=24, mseg=4)
    name = k.part("orbit_0.3_drone", (0.42, -0.05, z + 0.44))
    k.drone((0.42, -0.05, z + 0.44), part=name)
    k.box(0.02, 0.02, 0.018, (0.42, -0.05, z + 0.42), OCHRE, part=name)

    # A quetzal circling the ceiba, slower than the drone, the other way.
    bird = k.part("orbit_-0.22_quetzal", (-0.58, 0.18, z + 0.5))
    k.quetzal((-0.58, 0.18, z + 0.5), rz=math.pi / 2, part=bird)

    # December: a fir by the portal.
    k.xmas_tree((-0.3, 0.44, z), h=0.22)


run(build, "mercadito")
