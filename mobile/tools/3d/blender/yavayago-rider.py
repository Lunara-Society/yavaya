"""
YavayaGo's world model (AX-D077): Roxi riding a retro delivery motorcycle with
the YAVAYA delivery box, made in Blender from the owner's two references (a
black and gold retro motorcycle with a top box; Roxi in her black jacket with
gold piping and scaled shoulders, black cargo trousers and boots).

Modelled in real metres: the bike faces +X, stands on z = 0, and the rear
wheel's hub is the origin of nothing in particular; each moving part (the two
wheels, her hair) is written with its own pivot so the app can turn it. No
brand marks: the bike carries no maker's name, and the box carries a plain
gold plate, never an invented logo (identity lock).

Run with Blender 5 (or `pip install bpy`):

  python yavayago-rider.py -- <out folder> [--no-render]   # bpy module
  blender -b --python yavayago-rider.py -- <out folder>

Writes rider.json (the parts as triangles with a colour each, for
tools/3d/pack-model.mjs), rider.glb (the same model with plain materials) and
preview-*.png (Cycles renders, to judge the shapes).
"""
import json
import math
import os
import sys

import bpy  # first: it sets up Blender's own modules (bmesh, mathutils)
import bmesh
from mathutils import Vector

OUT = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "."
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)

# --- Palette (sRGB): the references' black, gold and chrome, Roxi's hair ------------------
INK = "#121214"        # gloss black: tank, box, helmet
LEATHER = "#18171a"    # her jacket and trousers
TOP = "#0b0b0c"        # the black top under her open jacket
BELT = "#0f0e0f"
BOOT = "#0d0d0e"
RUBBER = "#151515"
ENGINE = "#2c2d31"
FIN = "#3b3d43"
CHROME = "#c9cbd0"
GOLD = "#c9a046"
GOLD_DEEP = "#9c7630"
SEAT = "#201c19"
VISOR = "#22303c"
HAIR = "#dcbb7e"       # blonde
HAIR_LIGHT = "#eed7a6"
HAIR_DARK = "#4a3424"  # the darker lengths underneath
LENS = "#fff3d2"       # light-giving parts (the app draws them unlit)
TAIL = "#e0303a"
AMBER = "#ffad42"

objects = []  # (object, part, colour, lit)


def keep(ob, color, part="body", lit=False):
    objects.append((ob, part, color, lit))
    return ob


def at(ob, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    ob.location = loc
    ob.rotation_euler = rot
    ob.scale = scale
    return ob


def box(size, loc, color, rot=(0, 0, 0), part="body", bevel=0.0, lit=False):
    bpy.ops.mesh.primitive_cube_add(size=1)
    ob = at(bpy.context.object, loc, rot, size)
    if bevel:
        bpy.context.view_layer.update()
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        m = ob.modifiers.new("bevel", "BEVEL")
        m.width, m.segments, m.limit_method = bevel, 1, "ANGLE"
    return keep(ob, color, part, lit)


def cyl(radius, depth, loc, color, rot=(0, 0, 0), seg=14, part="body", lit=False, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=radius, depth=depth)
    return keep(at(bpy.context.object, loc, rot, scale), color, part, lit)


def cone(r1, r2, depth, loc, color, rot=(0, 0, 0), seg=14, part="body"):
    bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r1, radius2=r2, depth=depth)
    return keep(at(bpy.context.object, loc, rot), color, part)


def ball(radius, loc, color, scale=(1, 1, 1), rot=(0, 0, 0), seg=14, rings=9, part="body", lit=False):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=radius)
    return keep(at(bpy.context.object, loc, rot, scale), color, part, lit)


def torus(major, minor, loc, color, rot=(0, 0, 0), seg=24, mseg=8, part="body", scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_torus_add(major_segments=seg, minor_segments=mseg, major_radius=major, minor_radius=minor)
    return keep(at(bpy.context.object, loc, rot, scale), color, part)


def limb(a, b, r_a, r_b, color, seg=10, part="body"):
    """A tapered round piece from point a to point b (arms, legs, fork tubes)."""
    a, b = Vector(a), Vector(b)
    d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r_a, radius2=r_b, depth=d.length)
    ob = bpy.context.object
    ob.location = (a + b) / 2
    ob.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    return keep(ob, color, part)


def tube(points, radius, color, part="body"):
    """A thin round piece along a smooth curve (gold piping, helmet stripes)."""
    return loft(points, [radius] * len(points), [radius] * len(points), color, seg=5, part=part, side=(1, 0, 0), res=3)


def frames(path, side=(0, 1, 0)):
    """For each point of a path: the tangent, the side direction and the third axis (a sweep frame)."""
    pts = [Vector(p) for p in path]
    side = Vector(side)
    out = []
    for i, c in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        s = side - t * side.dot(t)
        if s.length < 1e-6:
            s = Vector((1, 0, 0)) - t * t.x
        s.normalize()
        out.append((c, t, s, t.cross(s)))
    return out


def smooth_path(path, values, res):
    """Catmull-Rom through the path (and straight interpolation of the widths), res points per span."""
    pts = [Vector(p) for p in path]
    if res <= 1:
        return pts, values
    out, vals = [], [[] for _ in values]
    for i in range(len(pts) - 1):
        p0, p1, p2 = pts[max(i - 1, 0)], pts[i], pts[i + 1]
        p3 = pts[min(i + 2, len(pts) - 1)]
        for k in range(res):
            u = k / res
            u2, u3 = u * u, u * u * u
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3))
            for v, src in zip(vals, values):
                v.append(src[i] + (src[i + 1] - src[i]) * u)
    out.append(pts[-1])
    for v, src in zip(vals, values):
        v.append(src[-1])
    return out, vals


def loft(path, wid, dep, color, seg=10, part="body", side=(0, 1, 0), res=1, caps=True, lit=False):
    """A swept shape with an elliptical section that changes along the path: bodies, limbs, hair, fenders.

    wid is the half-width along the side direction, dep the half-depth across it.
    """
    pts, (wid, dep) = smooth_path(path, [list(wid), list(dep)], res)
    verts, faces = [], []
    for i, (c, _, s, n) in enumerate(frames(pts, side)):
        for k in range(seg):
            th = k / seg * math.tau
            verts.append(c + s * math.cos(th) * wid[i] + n * math.sin(th) * dep[i])
    rings = len(pts)
    for i in range(rings - 1):
        for k in range(seg):
            a, b = i * seg + k, i * seg + (k + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    if caps:
        faces.append(tuple(reversed(range(seg))))
        faces.append(tuple((rings - 1) * seg + k for k in range(seg)))
    mesh = bpy.data.meshes.new("loft")
    mesh.from_pydata([tuple(v) for v in verts], [], faces)
    mesh.validate()
    ob = bpy.data.objects.new("loft", mesh)
    bpy.context.collection.objects.link(ob)
    return keep(ob, color, part, lit)


def arc(centre, radius, a0, a1, n, y=0.0):
    """Points on an arc in the bike's side plane (x forward, z up) around a hub."""
    return [(centre.x + math.cos(a0 + (a1 - a0) * i / (n - 1)) * radius, y,
             centre.z + math.sin(a0 + (a1 - a0) * i / (n - 1)) * radius) for i in range(n)]


def bend(a, c, l1, l2, pole):
    """Two-bone reach: where the elbow (or knee) sits between a and c, bending toward the pole."""
    a, c, pole = Vector(a), Vector(c), Vector(pole)
    d = c - a
    span = min(d.length, l1 + l2 - 1e-4)
    u = d.normalized()
    x = (l1 * l1 - l2 * l2 + span * span) / (2 * span)
    h = math.sqrt(max(l1 * l1 - x * x, 0.0))
    p = pole - a
    p = (p - u * p.dot(u)).normalized()
    return a + u * x + p * h


# --- Wheels: each its own part, pivot at its hub (the app spins them) ---------------------
FRONT = Vector((0.74, 0, 0.33))
REAR = Vector((-0.70, 0, 0.33))


def wheel(part, disc):
    side = (math.pi / 2, 0, 0)
    torus(0.27, 0.066, (0, 0, 0), RUBBER, rot=side, seg=22, mseg=6, part=part)
    torus(0.205, 0.014, (0, 0, 0), GOLD, rot=side, seg=22, mseg=4, part=part)  # the gold rim line
    cyl(0.05, 0.16, (0, 0, 0), ENGINE, rot=side, seg=10, part=part)
    if disc:
        cyl(0.15, 0.012, (0, -0.07, 0), CHROME, rot=side, seg=16, part=part)  # brake disc, right side
    for i in range(8):  # cast spokes
        a = i / 8 * math.tau
        box((0.16, 0.026, 0.022), (math.cos(a) * 0.12, 0, math.sin(a) * 0.12), ENGINE, rot=(0, -a, 0), part=part)


wheel("frontWheel", True)
wheel("rearWheel", False)

# --- Frame, engine, exhaust (the exhaust on the right, as on the reference) ----------------
box((0.44, 0.24, 0.3), (0.02, 0, 0.44), ENGINE, bevel=0.03)
for i in range(5):  # the finned cylinder, leaning forward
    box((0.25, 0.27, 0.022), (0.09 + i * 0.012, 0, 0.6 + i * 0.038), FIN, rot=(0, -0.22, 0))
box((0.2, 0.2, 0.05), (0.13, 0, 0.8), ENGINE, rot=(0, -0.22, 0), bevel=0.015)
cyl(0.1, 0.03, (-0.04, -0.135, 0.42), CHROME, rot=(math.pi / 2, 0, 0), seg=16)  # engine covers
cyl(0.065, 0.03, (0.15, -0.135, 0.37), CHROME, rot=(math.pi / 2, 0, 0), seg=12)
cyl(0.09, 0.03, (-0.02, 0.135, 0.44), ENGINE, rot=(math.pi / 2, 0, 0), seg=14)
loft([(0.22, -0.1, 0.66), (0.36, -0.14, 0.5), (0.3, -0.16, 0.27), (0.05, -0.17, 0.23), (-0.3, -0.18, 0.27)],
     [0.03] * 5, [0.03] * 5, CHROME, seg=8, res=3, side=(0, 0, 1), caps=False)
loft([(-0.28, -0.18, 0.27), (-0.5, -0.19, 0.31), (-0.76, -0.19, 0.36)],
     [0.05, 0.058, 0.05], [0.05, 0.058, 0.05], CHROME, seg=12, side=(0, 0, 1))  # silencer
limb((-0.18, 0, 0.62), (0.52, 0, 0.98), 0.03, 0.03, ENGINE, seg=8)  # top tube under the tank
for s in (1, -1):
    limb((-0.16, s * 0.1, 0.5), (-0.7, s * 0.09, 0.33), 0.024, 0.02, ENGINE, seg=8)  # swing arm
    limb((-0.46, s * 0.15, 0.8), (-0.64, s * 0.13, 0.4), 0.032, 0.026, CHROME, seg=10)  # shock
    limb((-0.2, s * 0.12, 0.8), (-1.0, s * 0.12, 0.9), 0.014, 0.014, ENGINE, seg=6)  # subframe to the rack
box((0.3, 0.22, 0.2), (-0.32, 0, 0.66), INK, bevel=0.02)  # side panels under the seat

# --- Tank (black with a gold panel each side), seat, fenders -------------------------------
ball(0.3, (0.2, 0, 0.86), INK, scale=(1.0, 0.56, 0.42), seg=18, rings=10)
for s in (1, -1):
    ball(0.15, (0.21, s * 0.155, 0.85), GOLD, scale=(1.0, 0.07, 0.36), seg=14, rings=6)
box((0.66, 0.29, 0.085), (-0.36, 0, 0.83), SEAT, rot=(0, 0.05, 0), bevel=0.03)
loft(arc(FRONT, 0.35, 0.3, 2.0, 7), [0.075] * 7, [0.012] * 7, INK, seg=6, side=(0, 1, 0))
loft(arc(REAR, 0.35, 1.15, 2.85, 7), [0.085] * 7, [0.012] * 7, INK, seg=6, side=(0, 1, 0))

# --- Fork, handlebar, headlight, mirrors, lights -------------------------------------------
for s in (1, -1):
    limb((FRONT.x, s * 0.1, 0.33), (0.55, s * 0.1, 0.98), 0.024, 0.028, CHROME, seg=8)
    limb((0.62, s * 0.1, 0.8), (0.55, s * 0.1, 0.98), 0.032, 0.034, INK, seg=8)  # fork covers
    loft([(0.47, s * 0.04, 1.05), (0.47, s * 0.2, 1.09), (0.42, s * 0.31, 1.1)], [0.013] * 3, [0.013] * 3,
         INK, seg=6, side=(0, 0, 1), caps=False)  # bar, swept back
    cyl(0.021, 0.11, (0.41, s * 0.36, 1.1), RUBBER, rot=(math.pi / 2, 0, 0), seg=8)  # grip
    limb((0.45, s * 0.24, 1.1), (0.43, s * 0.29, 1.29), 0.009, 0.009, INK, seg=6)  # mirror stalk
    ball(0.045, (0.43, s * 0.3, 1.32), INK, scale=(0.35, 1.0, 0.8), seg=12, rings=6)  # round mirror
    ball(0.024, (0.6, s * 0.18, 0.88), AMBER, seg=8, rings=5, part="glow", lit=True)  # front signals
    ball(0.02, (-1.03, s * 0.13, 0.7), AMBER, seg=8, rings=5, part="glow", lit=True)  # rear signals
cyl(0.1, 0.13, (0.63, 0, 0.93), CHROME, rot=(0, math.pi / 2, 0), seg=16)
cyl(0.082, 0.02, (0.7, 0, 0.93), LENS, rot=(0, math.pi / 2, 0), seg=16, part="glow", lit=True)
box((0.025, 0.12, 0.05), (-1.04, 0, 0.74), TAIL, part="glow", lit=True)

# --- The delivery box on its rack: black with gold plates, no logo (identity lock) ---------
box((0.38, 0.3, 0.03), (-0.84, 0, 0.88), ENGINE)  # rack
box((0.44, 0.44, 0.38), (-0.84, 0, 1.09), INK, bevel=0.03)
box((0.452, 0.452, 0.018), (-0.84, 0, 1.235), GOLD_DEEP)  # the lid seam: a band round the box, under the black lid
box((0.012, 0.26, 0.1), (-1.062, 0, 1.08), GOLD)  # back plate
for s in (1, -1):
    box((0.26, 0.012, 0.1), (-0.84, s * 0.222, 1.08), GOLD)  # side plates

# --- Roxi: her black quilted jacket with gold piping and scaled shoulders, open over a black
# top; black cargo trousers; black boots; long blonde hair with darker lengths. A full-face
# helmet, black with gold, as the delivery rider in the reference wears. ------------------
SPINE = [(-0.25, 0, 0.89), (-0.23, 0, 0.97), (-0.19, 0, 1.1), (-0.14, 0, 1.23), (-0.1, 0, 1.34), (-0.07, 0, 1.42), (-0.05, 0, 1.47)]
SPINE_W = [0.15, 0.17, 0.13, 0.15, 0.175, 0.14, 0.06]
SPINE_D = [0.12, 0.125, 0.1, 0.115, 0.11, 0.09, 0.055]
loft(SPINE, SPINE_W, SPINE_D, LEATHER, seg=12, res=2)
spine = frames(SPINE)


def front_of(i, f, lift=1.03):
    """A point on the front of her torso at ring i, a fraction f of the way out to her side."""
    c, _, s, n = spine[i]
    return c + s * f * SPINE_W[i] * lift - n * math.sqrt(max(1 - f * f, 0.0)) * SPINE_D[i] * lift


# The open front: her black top in the V, the zip edges in gold.
loft([front_of(5, 0.0, 0.92), front_of(4, 0.0, 0.97), front_of(3, 0.0, 0.99)], [0.06, 0.045, 0.01], [0.012] * 3,
     TOP, seg=6, side=(0, 1, 0))
for s in (1, -1):
    tube([front_of(5, s * 0.45), front_of(4, s * 0.3), front_of(3, s * 0.04), front_of(2, s * 0.02)], 0.006, GOLD)
    tube([front_of(5, s * 0.85), front_of(4, s * 0.62), front_of(3, s * 0.52), front_of(2, s * 0.5)], 0.0055, GOLD)
# The belt at her waist, buckled in brass.
loft([(-0.205, 0, 1.06), (-0.195, 0, 1.1)], [0.142, 0.138], [0.108, 0.104], BELT, seg=12)
box((0.02, 0.05, 0.035), tuple(front_of(2, 0.0, 1.08) + Vector((0, 0, -0.02))), GOLD_DEEP)
# Stand-up collar with two brass studs.
loft([(-0.05, 0, 1.45), (-0.04, 0, 1.52)], [0.075, 0.07], [0.065, 0.06], LEATHER, seg=10, caps=False)
for s in (1, -1):
    ball(0.009, (0.015, s * 0.045, 1.5), GOLD_DEEP, seg=6, rings=4)

# Scaled shoulders: rows of pointed leather plates, each row longer and lower.
for s in (1, -1):
    for row in range(3):
        for k in range(3):
            a = -0.45 + k * 0.45
            base = Vector((-0.08 + math.sin(a) * 0.07, s * (0.15 + row * 0.028), 1.425 - row * 0.045))
            tip = base + Vector((math.sin(a) * 0.03 - 0.015, s * (0.05 + row * 0.012), -0.07 - row * 0.012))
            loft([base, (base + tip) / 2, tip], [0.034, 0.03, 0.003], [0.011, 0.009, 0.002], LEATHER, seg=4, side=(1, 0, 0))

# Arms, bent at the elbow, gloved hands on the grips.
for s in (1, -1):
    sh = Vector((-0.08, s * 0.17, 1.37))
    wr = Vector((0.38, s * 0.34, 1.12))
    el = bend(sh, wr, 0.3, 0.28, (0.05, s * 0.55, 0.95))
    loft([sh, (sh + el) / 2, el, (el + wr) / 2, wr], [0.058, 0.05, 0.043, 0.04, 0.032], [0.058, 0.05, 0.043, 0.04, 0.032],
         LEATHER, seg=8, side=(0, 0, 1))
    loft([wr + Vector((-0.02, 0, 0)), wr + Vector((0.04, s * 0.01, -0.005))], [0.036, 0.03], [0.045, 0.035],
         BOOT, seg=8, side=(0, 0, 1))  # glove around the grip
# Legs: knees in against the tank, boots on the pegs.
for s in (1, -1):
    hp = Vector((-0.2, s * 0.1, 0.95))
    an = Vector((0.0, s * 0.215, 0.44))
    kn = bend(hp, an, 0.42, 0.41, (0.45, s * 0.3, 1.0))
    loft([hp, hp * 0.5 + kn * 0.5, kn, kn * 0.55 + an * 0.45, an], [0.092, 0.08, 0.062, 0.058, 0.046],
         [0.095, 0.078, 0.066, 0.06, 0.046], LEATHER, seg=10, side=(0, 0, 1))
    mid = hp * 0.45 + kn * 0.55
    box((0.075, 0.025, 0.085), tuple(mid + Vector((0, s * 0.075, -0.01))), LEATHER, rot=(0, 0.4, 0))  # cargo pocket
    ball(0.05, tuple(kn + Vector((0.025, 0, 0))), LEATHER, scale=(0.7, 1.0, 1.1), seg=8, rings=5)  # knee panel
    shaft_top = an + (kn - an).normalized() * 0.15
    loft([an + Vector((0, 0, -0.03)), shaft_top], [0.054, 0.058], [0.058, 0.06], BOOT, seg=10, side=(0, 0, 1))
    torus(0.05, 0.007, tuple(an + Vector((0, 0, 0.0))), GOLD_DEEP, seg=10, mseg=4)  # ankle strap
    loft([(-0.07, s * 0.215, 0.395), (0.02, s * 0.215, 0.39), (0.14, s * 0.21, 0.375)], [0.045, 0.05, 0.042],
         [0.045, 0.04, 0.03], BOOT, seg=8, side=(0, 1, 0), res=2)  # foot
    box((0.2, 0.1, 0.018), (0.03, s * 0.215, 0.345), RUBBER)  # sole
    cyl(0.016, 0.12, (0.0, s * 0.2, 0.33), ENGINE, rot=(math.pi / 2, 0, 0), seg=8)  # foot peg

# Neck and helmet: gloss black, smoked visor, a gold stripe pair over the top, a gold edge round the visor.
HEAD = Vector((0.0, 0, 1.6))
loft([(-0.045, 0, 1.47), (-0.02, 0, 1.53)], [0.05, 0.048], [0.05, 0.048], LEATHER, seg=8)
ball(0.148, HEAD, INK, scale=(1.08, 0.93, 1.0), seg=18, rings=10)
ball(0.105, HEAD + Vector((0.07, 0, -0.07)), INK, scale=(0.9, 1.2, 0.75), seg=12, rings=6)  # chin bar
visor = [HEAD + Vector((math.cos(a) * 0.165, math.sin(a) * 0.142, -0.005)) for a in (-1.35, -0.7, 0.0, 0.7, 1.35)]
loft(visor, [0.05, 0.056, 0.058, 0.056, 0.05], [0.012] * 5, VISOR, seg=6, side=(0, 0, 1), res=3)
for s in (1, -1):
    pts = [HEAD + Vector((math.cos(a) * 0.158, s * 0.035, math.sin(a) * 0.15)) for a in (0.55, 1.1, 1.65, 2.2, 2.75)]
    tube(pts, 0.008, GOLD)
tube([HEAD + Vector((0.1, s * 0.11, 0.05)) for s in (1, 0.5, 0, -0.5, -1)], 0.006, GOLD)

# Hair: long and blonde over darker lengths, out from under the helmet and streaming back
# over her shoulders in the wind. Ribbons, not strands, so it reads as hair from afar. Its
# pivot is at the back of the helmet so the app can let it sway.
HAIR_ROOT = HEAD + Vector((-0.11, 0, -0.08))
ribbons = [  # (across, colour, width, drop, length)
    (-0.07, HAIR_DARK, 0.04, -0.03, 0.92),
    (0.07, HAIR_DARK, 0.04, -0.03, 0.92),
    (-0.1, HAIR, 0.04, 0.0, 0.85),
    (0.1, HAIR, 0.04, 0.0, 0.85),
    (-0.045, HAIR_LIGHT, 0.042, 0.02, 1.0),
    (0.045, HAIR, 0.042, 0.02, 1.0),
    (0.0, HAIR_LIGHT, 0.045, 0.035, 0.95),
    (-0.02, HAIR_DARK, 0.03, 0.05, 0.75),
]
for y, colour, w, dz, length in ribbons:
    r = HAIR_ROOT
    pts = [
        (r.x + 0.06, y * 0.7, r.z + 0.05 + dz * 0.5),
        (r.x - 0.04, y * 0.95, r.z - 0.04 + dz),
        (r.x - 0.16 * length, y * 1.2, r.z - 0.2 * length + dz),
        (r.x - 0.3 * length, y * 1.3, r.z - 0.32 * length + dz + 0.01),
        (r.x - 0.46 * length, y * 1.32, r.z - 0.38 * length + dz + 0.05),
    ]
    loft(pts, [w * 1.1, w * 1.3, w * 1.25, w * 0.9, 0.006], [0.022, 0.026, 0.022, 0.016, 0.004], colour, seg=6, part="hair",
         side=(0, 1, 0), res=2)

# --- Write the model -----------------------------------------------------------------------
PIVOTS = {"body": Vector((0, 0, 0)), "glow": Vector((0, 0, 0)), "frontWheel": FRONT, "rearWheel": REAR, "hair": HAIR_ROOT}
# The wheels were built at the origin; move them onto their hubs.
for ob, part, _, _ in objects:
    if part == "frontWheel":
        ob.location = Vector(ob.location) + FRONT
    elif part == "rearWheel":
        ob.location = Vector(ob.location) + REAR

bpy.context.view_layer.update()
deps = bpy.context.evaluated_depsgraph_get()


def triangles(ob, pivot):
    """World-space triangles of an object (modifiers and curves evaluated), relative to its part's pivot."""
    ev = ob.evaluated_get(deps)
    mesh = ev.to_mesh()
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    mw = ob.matrix_world
    tris = [[tuple(mw @ v.co - pivot) for v in f.verts] for f in bm.faces]
    bm.free()
    ev.to_mesh_clear()
    return tris


parts = {}
for ob, part, colour, lit in objects:
    entry = parts.setdefault(part, {"pivot": list(PIVOTS[part]), "lit": lit, "tris": []})
    entry["tris"] += [{"c": colour, "v": t} for t in triangles(ob, PIVOTS[part])]

counts = {k: len(v["tris"]) for k, v in parts.items()}
with open(os.path.join(OUT, "rider.json"), "w") as f:
    json.dump({"units": "metres", "forward": "+X", "up": "+Z", "parts": parts}, f)
print("triangles", counts, "total", sum(counts.values()))

# Plain materials for the .glb and the preview renders.
mats = {}


def material(colour, lit):
    key = (colour, lit)
    if key not in mats:
        m = bpy.data.materials.new(colour)
        m.use_nodes = True
        bsdf = m.node_tree.nodes.get("Principled BSDF")
        rgb = [int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5)]
        lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
        bsdf.inputs["Base Color"].default_value = (*lin, 1)
        gloss = colour in (INK, CHROME, GOLD, GOLD_DEEP, VISOR)
        bsdf.inputs["Roughness"].default_value = 0.25 if gloss else 0.6
        bsdf.inputs["Metallic"].default_value = 1.0 if colour in (CHROME, GOLD, GOLD_DEEP) else 0.0
        if lit:
            bsdf.inputs["Emission Color"].default_value = (*lin, 1)
            bsdf.inputs["Emission Strength"].default_value = 3.0
        mats[key] = m
    return mats[key]


for ob, part, colour, lit in objects:
    if ob.type == "MESH":
        ob.data.materials.clear()
        ob.data.materials.append(material(colour, lit))
    else:
        ob.data.materials.clear()
        ob.data.materials.append(material(colour, lit))
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "rider.glb"), export_format="GLB", export_apply=True)

if "--no-render" in sys.argv:
    sys.exit(0)

# Preview renders (Cycles on the CPU): three-quarter front, side, rear, and the rider close.
bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0, 0))
floor = bpy.context.object
fm = bpy.data.materials.new("floor")
fm.use_nodes = True
fm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.05, 0.045, 0.04, 1)
fm.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.35
floor.data.materials.append(fm)
world = bpy.data.worlds.new("w")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.02, 0.016, 0.012, 1)
bpy.context.scene.world = world
key = bpy.data.lights.new("key", "AREA")
key.energy, key.size, key.color = 900, 3, (1.0, 0.85, 0.65)
kob = bpy.data.objects.new("key", key)
kob.location = (2.5, -2.5, 3.5)
kob.rotation_euler = (0.8, 0, 0.8)
bpy.context.collection.objects.link(kob)
rim = bpy.data.lights.new("rim", "AREA")
rim.energy, rim.size = 500, 2
rob = bpy.data.objects.new("rim", rim)
rob.location = (-3, 2.5, 2.5)
rob.rotation_euler = (-0.9, 0, -2.4)
bpy.context.collection.objects.link(rob)
cam = bpy.data.cameras.new("cam")
cam.lens = 50
cob = bpy.data.objects.new("cam", cam)
bpy.context.collection.objects.link(cob)
bpy.context.scene.camera = cob
sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.device = "CPU"
sc.cycles.samples = 32
sc.render.resolution_x, sc.render.resolution_y = 960, 640
target = Vector((-0.05, 0, 0.75))
views = (("front", (3.2, -3.0, 1.6), target), ("side", (0.0, -4.4, 1.1), target), ("rear", (-3.4, -2.4, 1.9), target),
         ("rider", (1.6, -1.5, 1.7), Vector((-0.05, 0, 1.2))))
for name, pos, aim in views:
    cob.location = pos
    cob.rotation_euler = (aim - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = os.path.join(OUT, f"preview-{name}.png")
    bpy.ops.render.render(write_still=True)
print("done", OUT)
