"""
Animals (AX-D085): Costa Rica, the edge of the Monteverde cloud forest, tomorrow. A meadow
where dogs and cats are at home: a dog house with a red roof, an automated feeder, a pond with
lily pads crossed by a little timber bridge. The hero is the animal-care pavilion: a vault of
living green roof on white ribs, its glass front warm and lit. Beside it a paddock with a horse
and a Brahman cow behind a rail fence, and a timber barn roofed in solar glass. At the back the
cloud forest rises: tall trees with mossy crowns and hanging moss, a cecropia with a sloth
hanging from its branch, a toucan on a limb, and a slim waterfall falling down a rocky corner
into a stream that feeds the pond. A pair of scarlet macaws circles overhead.
Run: python animals.py -- <out folder> [--no-render]
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from wkit import (BASALT, FOREST, GLASS_DARK, GRAPHITE, GRASS, LEAF, LEAF_LIGHT, LIT, MOSS, PAVING,
                  SAND, SOLAR, STEEL, STONE, STUCCO, TAU, TEXTILE, VOLCANIC, WATER, WHITE, WOOD,
                  WOOD_DARK, run)

import bpy  # wkit has already set Blender up; we only need it to build our own meshes
from mathutils import Vector

ACCENT = "#9DDB63"        # the world's accent: the living roof of the care pavilion
MEADOW = "#71904a"
MEADOW_LIGHT = "#86a85a"
FOREST_FLOOR = "#4a6436"
MOSSY_BARK = "#6d6852"
CROWNS = ("#3f6b34", "#4e7d3c", "#5b8a44", "#355c2e")
HANGING_MOSS = "#8fae62"
FALLS = "#d8eef4"          # white water of the falls
FOAM = "#bfe0e8"
BARN_RED = "#b3352b"
SCARLET = "#cf2b25"
MACAW_YELLOW = "#f0c23a"
MACAW_BLUE = "#2f62b8"
TOUCAN_BEAK = "#f2a21e"
BIB = "#f4d34a"
SLOTH = "#9b8668"
HELICONIA = "#e0502a"
HAY = "#d8bf74"


# --- small geometry helpers this world needs ---------------------------------------------------
def bar(k, p, q, r, colour, seg=5, r2=None, part="body", lit=False):
    """A round bar from point p to point q (branches, legs, necks, limbs)."""
    p, q = Vector(p), Vector(q)
    d = q - p
    e = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_euler()
    m = (p + q) / 2
    return k.cyl(r, d.length, (m.x, m.y, m.z - d.length / 2), colour, seg=seg, r2=r2, part=part, lit=lit,
                 rx=e.x, ry=e.y, rz=e.z)


def egg(k, r, centre, colour, scale=(1, 1, 1), rz=0.0, ry=0.0, seg=8, rings=5, part="body"):
    """A rounded body, scaled and then turned to face rz (animal bodies and heads)."""
    ob = k.ball(r, centre, colour, seg=seg, rings=rings, scale=scale, part=part)
    ob.rotation_euler = (0, ry, rz)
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


def outline(cx, cy, rx, ry, n=14, wob=0.08, seed=0.0, rot=0.0):
    """An organic closed outline (pond, clearing), counter-clockwise."""
    pts = []
    c, s = math.cos(rot), math.sin(rot)
    for i in range(n):
        a = TAU * i / n
        w = 1 + wob * math.sin(3 * a + seed) + wob * 0.5 * math.sin(5 * a + 2 * seed)
        px, py = rx * w * math.cos(a), ry * w * math.sin(a)
        pts.append((cx + px * c - py * s, cy + px * s + py * c))
    return pts


def path(k, pts, w, z, colour, h=0.005):
    """A path or stream along a polyline: each stretch runs a little past its joints, so the turns
    close without seams (and without the round joint pieces of the kit's ribbon)."""
    for i, ((ax, ay), (bx, by)) in enumerate(zip(pts, pts[1:])):
        ln = math.hypot(bx - ax, by - ay)
        # Alternate stretches stand a hair higher, so where two overlap one cleanly covers the other.
        k.box(ln + w * 0.8, w, h + (i % 2) * 0.0008, ((ax + bx) / 2, (ay + by) / 2, z), colour, rz=math.atan2(by - ay, bx - ax))


def local(x, y, z, rz):
    """A function that maps a figure's own coordinates (x forward) into the world."""
    c, s = math.cos(rz), math.sin(rz)
    return lambda dx, dy, dz: (x + dx * c - dy * s, y + dx * s + dy * c, z + dz)


def check_inside(k):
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
            print(f"[animals] outside the hexagon by {worst - 0.8405:.3f}: {colour} at {tuple(round(c, 2) for c in ob.location)}")


# --- animals ---------------------------------------------------------------------------------
def dog(k, x, y, z, rz, coat, ears=None, tail=None, lying=False):
    """A dog: round body, head with a muzzle and floppy ears, four legs and a tail held up.
    With `tail` given, the tail is that moving part and wags."""
    P = local(x, y, z, rz)
    ears = ears or coat
    lift = 0.0 if lying else 0.022
    if not lying:
        for dx in (-0.016, 0.016):
            for dy in (-0.0075, 0.0075):
                k.cyl(0.0042, 0.024, P(dx, dy, 0), coat, seg=4)
    egg(k, 0.0145, P(0, 0, lift + 0.012), coat, scale=(1.75, 1.0, 0.92), rz=rz, seg=7, rings=4)
    k.ball(0.012, P(0.029, 0, lift + 0.03), coat, seg=7, rings=4)
    k.box(0.014, 0.011, 0.009, P(0.041, 0, lift + 0.021), coat, rz=rz)
    k.box(0.005, 0.006, 0.005, P(0.049, 0, lift + 0.026), BASALT, rz=rz)
    for side in (-1, 1):
        k.box(0.008, 0.004, 0.015, P(0.026, side * 0.012, lift + 0.019), ears, rz=rz, rx=side * 0.25)
    base = Vector(P(-0.024, 0, lift + 0.02))
    tip = Vector(P(-0.04, 0, lift + 0.04))
    name = k.part(tail, tuple(base)) if tail else "body"
    bar(k, base, tip, 0.0035, coat, seg=4, r2=0.002, part=name)


def cat(k, x, y, z, rz, coat, sitting=True):
    """A cat: sitting upright with pointed ears and its tail curled round, or walking tail up."""
    P = local(x, y, z, rz)
    if sitting:
        egg(k, 0.012, P(0, 0, 0.014), coat, scale=(1.05, 0.95, 1.35), rz=rz, seg=7, rings=4)
        k.ball(0.0105, P(0.006, 0, 0.034), coat, seg=7, rings=4)
        for side in (-1, 1):
            k.cyl(0.0045, 0.009, P(0.007, side * 0.0055, 0.041), coat, seg=4, r2=0.0)
        bar(k, P(-0.01, 0, 0.004), P(-0.002, 0.016, 0.002), 0.003, coat, seg=4)
        bar(k, P(-0.002, 0.016, 0.002), P(0.012, 0.012, 0.002), 0.003, coat, seg=4)
    else:
        for dx in (-0.012, 0.012):
            k.box(0.005, 0.013, 0.016, P(dx, 0, 0), coat, rz=rz)
        egg(k, 0.011, P(0, 0, 0.022), coat, scale=(1.8, 0.85, 0.8), rz=rz, seg=7, rings=4)
        k.ball(0.0095, P(0.022, 0, 0.032), coat, seg=7, rings=4)
        for side in (-1, 1):
            k.cyl(0.004, 0.008, P(0.023, side * 0.005, 0.038), coat, seg=4, r2=0.0)
        bar(k, P(-0.018, 0, 0.026), P(-0.026, 0, 0.05), 0.0028, coat, seg=4)


def horse(k, x, y, z, rz, coat, mane):
    """A horse: long legs, a deep body, a raised neck, a long head and a dark mane and tail."""
    P = local(x, y, z, rz)
    for dx in (-0.03, 0.03):
        for dy in (-0.011, 0.011):
            k.cyl(0.0055, 0.05, P(dx, dy, 0), coat, seg=5, r2=0.0045)
    egg(k, 0.022, P(0, 0, 0.062), coat, scale=(1.85, 0.82, 0.88), rz=rz)
    bar(k, P(0.03, 0, 0.068), P(0.05, 0, 0.1), 0.01, coat, seg=6, r2=0.008)
    bar(k, P(0.048, 0, 0.104), P(0.074, 0, 0.084), 0.008, coat, seg=6, r2=0.0055)
    bar(k, P(0.026, 0, 0.082), P(0.047, 0, 0.112), 0.004, mane, seg=4)
    for side in (-1, 1):
        k.cyl(0.003, 0.01, P(0.047, side * 0.004, 0.108), coat, seg=4, r2=0.0)
    bar(k, P(-0.04, 0, 0.07), P(-0.05, 0, 0.032), 0.005, mane, seg=4, r2=0.003)


def cow(k, x, y, z, rz, coat, dark):
    """A Brahman cow, as on Costa Rica's pastures: pale coat, a hump, long ears and short horns."""
    P = local(x, y, z, rz)
    for dx in (-0.026, 0.026):
        for dy in (-0.012, 0.012):
            k.cyl(0.0058, 0.04, P(dx, dy, 0), coat, seg=4)
    egg(k, 0.024, P(0, 0, 0.055), coat, scale=(1.65, 0.9, 0.85), rz=rz)
    k.ball(0.012, P(0.018, 0, 0.078), coat, seg=6, rings=4)
    egg(k, 0.012, P(0.046, 0, 0.062), coat, scale=(1.5, 0.85, 0.9), rz=rz, ry=0.5, seg=7, rings=4)
    k.box(0.01, 0.014, 0.01, P(0.059, 0, 0.049), dark, rz=rz)
    for side in (-1, 1):
        k.box(0.004, 0.012, 0.007, P(0.04, side * 0.015, 0.06), coat, rz=rz, rx=side * 0.5)
        bar(k, P(0.042, side * 0.006, 0.072), P(0.044, side * 0.013, 0.081), 0.0022, STUCCO, seg=4)
    bar(k, P(-0.038, 0, 0.065), P(-0.044, 0, 0.03), 0.0025, coat, seg=4)
    k.box(0.006, 0.006, 0.012, P(-0.045, 0, 0.022), dark, rz=rz)


def macaw(k, x, y, z, heading, part):
    """A scarlet macaw in flight: red body and long red tail, wings banded red, yellow and blue."""
    P = local(x, y, z, heading)
    egg(k, 0.011, P(0, 0, 0), SCARLET, scale=(2.0, 0.85, 0.8), rz=heading, part=part, seg=8, rings=4)
    k.ball(0.0085, P(0.022, 0, 0.004), SCARLET, seg=6, rings=4, part=part)
    k.box(0.006, 0.0095, 0.006, P(0.024, 0, 0.0005), WHITE, rz=heading, part=part)
    k.box(0.007, 0.004, 0.006, P(0.031, 0, -0.001), STUCCO, rz=heading, part=part, ry=0.4)
    k.box(0.05, 0.009, 0.003, P(-0.042, 0, -0.003), SCARLET, rz=heading, part=part, ry=0.08)
    k.box(0.014, 0.008, 0.0032, P(-0.071, 0, -0.0055), MACAW_BLUE, rz=heading, part=part, ry=0.08)
    for side in (-1, 1):
        for i, (col, w) in enumerate(((SCARLET, 0.024), (MACAW_YELLOW, 0.02), (MACAW_BLUE, 0.032))):
            dy = side * (0.012 + sum((0.016, 0.02, 0.028)[:i]) + (0.016, 0.02, 0.028)[i] / 2)
            k.box(w, (0.016, 0.02, 0.028)[i], 0.0026, P(-0.002 - i * 0.003, dy, 0.002 + abs(dy) * 0.22), col,
                  rz=heading, part=part, rx=side * 0.22)


def toucan(k, x, y, z, rz):
    """A chestnut-mandibled toucan on its perch: black body, yellow bib and a great orange-yellow beak."""
    P = local(x, y, z, rz)
    egg(k, 0.013, P(0, 0, 0.018), BASALT, scale=(1.0, 0.95, 1.45), rz=rz, ry=-0.35)
    k.ball(0.0105, P(0.006, 0, 0.04), BASALT, seg=8, rings=5)
    k.box(0.006, 0.016, 0.014, P(0.012, 0, 0.026), BIB, rz=rz)
    bar(k, P(0.014, 0, 0.041), P(0.052, 0, 0.033), 0.0075, TOUCAN_BEAK, seg=6, r2=0.0025)
    bar(k, P(0.03, 0, 0.033), P(0.05, 0, 0.031), 0.003, WOOD_DARK, seg=4, r2=0.0015)
    k.box(0.024, 0.009, 0.004, P(-0.022, 0, 0.004), BASALT, rz=rz, ry=-0.9)
    k.box(0.006, 0.006, 0.004, P(0.004, 0.011, 0.041), "#7ac0e8", rz=rz)


def sloth(k, branch_a, branch_b, t, face):
    """A three-toed sloth hanging under a branch by all four limbs, its masked face turned to us."""
    a, b = Vector(branch_a), Vector(branch_b)
    along = (b - a).normalized()
    mid = a.lerp(b, t)
    body = mid + Vector((0, 0, -0.03))
    egg(k, 0.021, tuple(body), SLOTH, scale=(1.55, 1.0, 0.85), rz=math.atan2(along.y, along.x), seg=8, rings=5)
    for sgn in (-1, 1):
        hand = mid + along * sgn * 0.024
        for off in (-0.007, 0.007):
            side = Vector((-along.y, along.x, 0)) * off
            bar(k, body + along * sgn * 0.016 + side + Vector((0, 0, 0.004)), hand + side, 0.0042, SLOTH, seg=4)
    head = body + along * 0.028 + Vector((0, 0, -0.004)) + Vector(face) * 0.004
    k.ball(0.014, tuple(head), "#b59f80", seg=8, rings=5)
    fx, fy, _ = face
    k.box(0.016, 0.004, 0.0045, (head.x + fx * 0.011, head.y + fy * 0.011, head.z - 0.0005), "#3a2e24",
          rz=math.atan2(fy, fx) + math.pi / 2)
    k.box(0.006, 0.003, 0.004, (head.x + fx * 0.0125, head.y + fy * 0.0125, head.z - 0.007), "#3a2e24",
          rz=math.atan2(fy, fx) + math.pi / 2)


# --- plants ----------------------------------------------------------------------------------
def cloud_tree(k, x, y, z, h, tone, lean=(0.0, 0.0), limbs=(-0.35, math.pi + 0.35), moss=False, bromeliad=True, fine=True):
    """A cloud-forest tree: a mossy trunk, two great limbs, a layered crown, strands of hanging moss
    and a red bromeliad in the fork."""
    top = Vector((x + lean[0] * h, y + lean[1] * h, z + h * 0.66))
    bar(k, (x, y, z), top, 0.022 * h / 0.6, MOSSY_BARK, seg=6, r2=0.012 * h / 0.6)
    for k_, ang in enumerate(limbs):
        tip = top + Vector((math.cos(ang) * h * 0.24, math.sin(ang) * h * 0.2, h * 0.12))
        bar(k, top - Vector((0, 0, h * 0.12)), tip, 0.008, MOSSY_BARK, seg=4, r2=0.005)
        k.blob(h * 0.15, tuple(tip + Vector((0, 0, h * 0.03))), CROWNS[(k_ + 1) % 4], subdiv=1, scale=(1.4, 1.3, 0.6))
    k.blob(h * 0.25, tuple(top + Vector((0, 0, h * 0.2))), tone, subdiv=2 if fine else 1, scale=(1.3, 1.25, 0.62))
    k.blob(h * 0.16, tuple(top + Vector((h * 0.08, -h * 0.1, h * 0.31))), CROWNS[(CROWNS.index(tone) + 2) % 4] if tone in CROWNS else MOSS,
           subdiv=1, scale=(1.3, 1.3, 0.62))
    if moss:
        for i in range(2):
            a = 0.8 + i * 2.6
            px, py = top.x + math.cos(a) * h * 0.2, top.y + math.sin(a) * h * 0.18
            k.box(0.005, 0.005, h * 0.14, (px, py, top.z + h * 0.02), HANGING_MOSS)
    if bromeliad:
        k.cone(0.012, 0.018, tuple(top + Vector((0.008, -0.012, -h * 0.11))), "#c8343a", seg=5)


def cecropia(k, x, y, z, h):
    """The cecropia: a pale ringed trunk, candelabra branches and umbrellas of palmate leaves.
    Returns the low horizontal branch the sloth hangs from."""
    bar(k, (x, y, z), (x + 0.01, y, z + h * 0.78), 0.013, "#cfc9b9", seg=6, r2=0.009)
    hub = Vector((x + 0.01, y, z + h * 0.72))
    for i, ang in enumerate((0.3, 2.4, 4.3)):
        tip = hub + Vector((math.cos(ang) * h * 0.2, math.sin(ang) * h * 0.17, h * 0.14 + i * 0.01))
        bar(k, hub, tip, 0.006, "#cfc9b9", seg=5, r2=0.004)
        k.cyl(0.07, 0.016, tuple(tip), "#86a36a", seg=7, r2=0.018)
        k.cyl(0.05, 0.012, tuple(tip + Vector((0.01, 0.01, 0.012))), "#9fbb84", seg=7, r2=0.01)
    k.cyl(0.06, 0.018, tuple(hub + Vector((0, 0, h * 0.24))), "#86a36a", seg=7, r2=0.016)
    a = Vector((x + 0.008, y - 0.005, z + h * 0.5))
    b = a + Vector((-0.11, -0.1, 0.012))
    bar(k, a, b, 0.0065, "#cfc9b9", seg=5, r2=0.004)
    k.cyl(0.04, 0.012, tuple(b + Vector((0, 0, 0.004))), "#86a36a", seg=7, r2=0.012)
    return a, b


def tree_fern(k, x, y, z, h, rz=0.0):
    """A tree fern: a slim dark trunk and a crown of arching fronds."""
    k.cyl(0.009, h, (x, y, z), WOOD_DARK, seg=5, r2=0.007)
    for i in range(7):
        a = rz + i * TAU / 7
        bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.022, radius2=0.0, depth=h * 0.75,
                                        location=(x + math.cos(a) * h * 0.3, y + math.sin(a) * h * 0.3, z + h * 0.96),
                                        rotation=(0, math.radians(104), a))
        ob = bpy.context.object
        ob.scale = (1, 0.3, 1)
        k.keep(ob, LEAF if i % 2 else LEAF_LIGHT)


def heliconia(k, x, y, z, rz=0.0):
    """A clump of heliconia: upright paddle leaves and a red-orange flower spike."""
    for i in range(2):
        a = rz + i * math.pi
        k.box(0.012, 0.003, 0.05, (x + math.cos(a) * 0.008, y + math.sin(a) * 0.008, z), LEAF, rz=a, rx=0.2, bevel=0.0)
    k.box(0.006, 0.006, 0.03, (x, y, z + 0.02), HELICONIA, rz=rz, rx=0.15)


# --- buildings -------------------------------------------------------------------------------
def care_pavilion(k, cx, yf, z, W=0.46, H=0.25, D=0.38):
    """The animal-care pavilion, the hero: a vault of living green roof on white ribs, running back
    from a leaning white lip over a warm glass front; the vault narrows and lowers to the forest."""
    nu, nv = 10, 7

    def pt(u, v, grow=1.0):
        ang = math.pi * u
        a = W / 2 * (1 - 0.28 * v ** 1.3) * grow
        b = H * (1 - 0.42 * v ** 1.4) * grow
        y = yf + v * D - 0.075 * math.sin(ang) * max(0.0, 1 - v / 0.3) ** 2
        return (cx + a * math.cos(ang), y, z + b * math.sin(ang))

    def shell(v0, v1, nv_, grow, colour, thick):
        verts = [pt(i / nu, v0 + (v1 - v0) * j / nv_, grow) for j in range(nv_ + 1) for i in range(nu + 1)]
        faces = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i)
                 for j in range(nv_) for i in range(nu)]
        return mesh(k, verts, faces, colour, solid=thick)

    shell(0.0, 1.0, nv, 1.0, ACCENT, 0.008)
    for v in (0.0, 0.5, 1.0):
        shell(max(0.0, v - 0.022), min(1.0, v + 0.022), 1, 1.03, WHITE, 0.01)
    # The plinth the pavilion stands on, running out in front as a terrace.
    k.box(W + 0.06, D + 0.06, 0.012, (cx, yf + D / 2 - 0.02, z - 0.012), PAVING)
    # The glass front, set back under the lip, warm with the light of the treatment rooms.
    vf = 0.3
    yg = yf + vf * D
    arc = [pt(i / nu, vf, 0.96) for i in range(nu + 1)]
    verts = [(p[0], yg, p[2]) for p in arc]
    mesh(k, verts, [tuple(range(len(verts)))], LIT, lit=True, solid=0.004)
    a = W / 2 * (1 - 0.28 * vf ** 1.3) * 0.96
    b = H * (1 - 0.42 * vf ** 1.4) * 0.96
    for i in range(1, 7):
        dx = -a + i * 2 * a / 7
        hh = b * math.sqrt(max(0.0, 1 - (dx / a) ** 2))
        k.box(0.006, 0.008, hh, (cx + dx, yg - 0.004, z), WHITE)
    k.box(2 * a * 0.9, 0.008, 0.006, (cx, yg - 0.004, z + b * 0.55), WHITE)
    k.box(0.05, 0.01, 0.07, (cx, yg - 0.007, z), GLASS_DARK)
    # The back closes against the forest in stone.
    back = [pt(i / nu, 1.0, 0.97) for i in range(nu + 1)]
    mesh(k, [(p[0], p[1] - 0.004, p[2]) for p in back], [tuple(range(nu + 1))], STONE, solid=0.008)
    # A low wing of consulting rooms on the left, its flat roof planted too.
    k.box(0.15, 0.13, 0.07, (cx - W / 2 - 0.04, yf + 0.2, z), WHITE)
    k.box(0.16, 0.14, 0.012, (cx - W / 2 - 0.04, yf + 0.2, z + 0.07), ACCENT)
    for i in range(3):
        k.box(0.03, 0.004, 0.035, (cx - W / 2 - 0.09 + i * 0.045, yf + 0.134, z + 0.022), LIT, lit=True)
    # A sign by the path: a white board with the green cross of animal care.
    sx, sy = cx + W / 2 + 0.02, yf - 0.03
    k.box(0.006, 0.006, 0.06, (sx, sy, z), GRAPHITE)
    k.box(0.05, 0.006, 0.035, (sx, sy, z + 0.05), WHITE)
    k.box(0.022, 0.007, 0.007, (sx, sy - 0.001, z + 0.064), ACCENT)
    k.box(0.007, 0.007, 0.022, (sx, sy - 0.001, z + 0.057), ACCENT)


def solar_barn(k, x, y, z, w=0.22, d=0.16, h=0.1, rz=0.0):
    """A timber barn with board-and-batten walls, a big door and its whole front roof in solar glass."""
    c, s = math.cos(rz), math.sin(rz)

    def at(dx, dy, dz=0.0):
        return (x + dx * c - dy * s, y + dx * s + dy * c, z + dz)

    k.box(w, d, h, at(0, 0), WOOD, rz=rz)
    for i in range(7):
        k.box(0.005, 0.004, h, at(-w / 2 + 0.015 + i * (w - 0.03) / 6, -d / 2 - 0.002), WOOD_DARK, rz=rz)
    rw, rd, rh = w * 1.1, d * 1.18, h * 0.5
    k.roof(rw, rd, rh, at(0, 0, h), colour=BARN_RED, rz=rz)
    slope = math.atan2(rh, rd / 2)
    ln = math.hypot(rh, rd / 2)
    k.box(rw * 0.94, ln * 0.9, 0.004, at(0, -rd / 4 - 0.002, h + rh / 2 + 0.001), SOLAR, rz=rz, rx=slope)
    k.box(0.07, 0.006, 0.075, at(0, -d / 2 - 0.004), WOOD_DARK, rz=rz)
    k.box(0.074, 0.007, 0.006, at(0, -d / 2 - 0.005, 0.075), WHITE, rz=rz)
    k.box(0.03, 0.005, 0.022, at(0.07, -d / 2 - 0.003, 0.05), LIT, rz=rz, lit=True)
    k.box(0.03, 0.005, 0.022, at(-0.07, -d / 2 - 0.003, 0.05), LIT, rz=rz, lit=True)
    # A rainwater tank at its side.
    k.cyl(0.03, 0.08, at(w / 2 + 0.035, 0.02), STEEL, seg=8)
    k.cyl(0.031, 0.006, at(w / 2 + 0.035, 0.02, 0.08), WHITE, seg=8)


def dog_house(k, x, y, z, rz):
    """A timber dog house with a red roof and a round-topped door."""
    P = local(x, y, z, rz)
    k.box(0.1, 0.085, 0.06, P(0, 0, 0), WOOD, rz=rz)
    k.roof(0.116, 0.1, 0.045, P(0, 0, 0.06), colour=BARN_RED, rz=rz + math.pi / 2)
    fx, fy, _ = P(0.051, 0, 0)
    k.box(0.004, 0.03, 0.03, (fx, fy, z), BASALT, rz=rz)
    k.cyl(0.015, 0.004, (fx, fy, z + 0.03), BASALT, seg=6, ry=math.pi / 2, rz=rz)
    k.box(0.004, 0.06, 0.006, P(0.053, 0, 0.0), WOOD_DARK, rz=rz)


def feeder(k, x, y, z):
    """The automated feeder: a squat white hopper with a dark sensing window and a green band, on a
    stone pad, with steel bowls round it that it fills on its own."""
    k.cyl(0.055, 0.006, (x, y, z), STONE, seg=10)
    k.cyl(0.026, 0.036, (x, y, z + 0.006), WHITE, seg=10, r2=0.036)
    k.cyl(0.0365, 0.007, (x, y, z + 0.03), ACCENT, seg=10)
    k.cyl(0.036, 0.016, (x, y, z + 0.042), WHITE, seg=10, r2=0.018)
    k.box(0.022, 0.008, 0.012, (x, y - 0.03, z + 0.012), GLASS_DARK, rx=-0.25)
    for i in range(3):
        a = i * TAU / 3 + 0.9
        k.cyl(0.011, 0.008, (x + math.cos(a) * 0.046, y + math.sin(a) * 0.046, z + 0.004), STEEL, seg=6, r2=0.013)
        k.cyl(0.009, 0.004, (x + math.cos(a) * 0.046, y + math.sin(a) * 0.046, z + 0.009), "#8a5a34", seg=6)


def footbridge(k, x, y, z, rz, span=0.13, width=0.045):
    """A little arched timber footbridge with rails."""
    P = local(x, y, z, rz)
    rise = 0.022
    n = 4
    for i in range(n):
        u0, u1 = i / n, (i + 1) / n
        a = Vector(P(-span / 2 + span * u0, 0, rise * math.sin(math.pi * u0)))
        b = Vector(P(-span / 2 + span * u1, 0, rise * math.sin(math.pi * u1)))
        m = (a + b) / 2
        d = b - a
        k.box(d.length + 0.004, width, 0.006, (m.x, m.y, m.z - 0.003), WOOD, rz=rz, ry=-math.atan2(d.z, span / n))
    for u0, u1 in ((0.0, 0.5), (0.5, 1.0)):
        dz = rise * (math.sin(math.pi * u1) - math.sin(math.pi * u0))
        for side in (-1, 1):
            k.box(math.hypot(span / 2, dz), 0.004, 0.004, P(-span / 2 + span * (u0 + u1) / 2, side * width / 2,
                  rise * (math.sin(math.pi * u0) + math.sin(math.pi * u1)) / 2 + 0.024), WOOD_DARK, rz=rz, ry=-math.atan2(dz, span / 2))
    for u in (0.0, 1.0):
        for side in (-1, 1):
            k.cyl(0.0025, 0.028, P(-span / 2 + span * u, side * width / 2, rise * math.sin(math.pi * u)), WOOD_DARK, seg=4)


# --- the world -------------------------------------------------------------------------------
def build(k):
    top = k.hexbase(MEADOW, r=0.966, rim=STONE)
    z = top + 0.004

    # The ground: a grass border, the cloud-forest floor across the back, a meadow path.
    k.poly(k.hexpoints(0.95), 0.003, top, MEADOW_LIGHT)
    k.poly(k.hexpoints(0.9), 0.0035, top, MEADOW)
    forest = [(-0.82, 0.3), (-0.6, 0.4), (-0.36, 0.36), (-0.14, 0.46), (0.12, 0.42), (0.34, 0.34),
              (0.56, 0.4), (0.82, 0.36), (0.82, 0.47), (0.0, 0.94), (-0.82, 0.47)]
    k.poly(forest, 0.0045, top, FOREST_FLOOR)
    path(k, [(0.0, -0.87), (0.02, -0.66), (0.06, -0.38), (0.06, -0.06)], 0.07, top, SAND, h=0.0055)
    path(k, [(0.03, -0.55), (-0.12, -0.46), (-0.22, -0.42)], 0.045, top, SAND)
    path(k, [(-0.12, 0.03), (-0.3, 0.16), (-0.42, 0.24)], 0.04, top, SAND)
    path(k, [(-0.55, 0.3), (-0.63, 0.34)], 0.04, top, SAND)

    # The rocky back corner and its slim waterfall, falling into a pool.
    rocks = [(-0.44, 0.56, 0.11, (1.3, 1.0, 1.9), VOLCANIC), (-0.33, 0.6, 0.1, (1.1, 1.0, 1.6), STONE),
             (-0.54, 0.5, 0.09, (1.0, 1.0, 1.4), STONE), (-0.24, 0.54, 0.075, (1.2, 1.0, 1.0), VOLCANIC),
             (-0.38, 0.63, 0.08, (1.2, 1.0, 1.8), STONE), (-0.5, 0.42, 0.05, (1.3, 1.0, 0.8), VOLCANIC),
             (-0.6, 0.38, 0.04, (1.2, 1.0, 0.8), VOLCANIC)]
    for x, y, r, sc, col in rocks:
        k.blob(r, (x, y, z + r * sc[2] * 0.55), col, subdiv=1, scale=sc)
    for x, y, zz, r in ((-0.44, 0.56, 0.3, 0.07), (-0.33, 0.62, 0.25, 0.06)):
        k.blob(r, (x, y, z + zz), MOSS, subdiv=1, scale=(1.3, 1.2, 0.45))
    k.box(0.03, 0.03, 0.006, (-0.385, 0.565, z + 0.3), WATER)
    k.box(0.026, 0.006, 0.29, (-0.385, 0.49, z + 0.006), FALLS, rx=-0.12)
    k.box(0.012, 0.005, 0.2, (-0.36, 0.475, z + 0.006), FOAM, rx=-0.1)
    k.water(outline(-0.39, 0.42, 0.075, 0.045, n=12, wob=0.1, seed=1.0), top, WATER)
    k.poly(outline(-0.388, 0.428, 0.035, 0.02, n=8, wob=0.1), 0.006, top, FOAM)

    # The stream down to the pond, and the pond with its lily pads and edging stones.
    path(k, [(-0.41, 0.4), (-0.46, 0.3), (-0.5, 0.2), (-0.48, 0.12)], 0.042, top, WATER, h=0.0055)
    pond = outline(-0.47, 0.01, 0.17, 0.12, n=16, wob=0.07, seed=2.0, rot=0.2)
    k.water(pond, top, WATER)
    k.water(outline(-0.47, 0.01, 0.1, 0.065, n=12, wob=0.06, seed=2.0, rot=0.2), top + 0.001, "#286078")
    for i, (px, py) in enumerate(pond):
        if i % 3 == 0 and not (-0.55 < px < -0.42 and py > 0.08):
            k.blob(0.016, (px, py, z + 0.002), STONE if i % 4 else VOLCANIC, subdiv=1, scale=(1.3, 1.0, 0.5))
    for i, (px, py) in enumerate([(-0.56, 0.02), (-0.52, -0.06), (-0.42, -0.05), (-0.37, 0.03), (-0.5, 0.06), (-0.6, -0.03), (-0.44, 0.07)]):
        k.cyl(0.017, 0.002, (px, py, top + 0.0062), "#5f9440" if i % 2 else "#78a84e", seg=6)
        if i % 2 == 0:
            k.cone(0.007, 0.008, (px + 0.004, py, top + 0.008), "#f0a8c4" if i % 4 else WHITE, seg=5)
    footbridge(k, -0.48, 0.255, top + 0.004, rz=0.35)

    # The cloud forest: tall trees with mossy crowns, tree ferns at the edges.
    both, right, left = (-0.35, math.pi + 0.35), (-0.35,), (math.pi + 0.35,)
    for x, y, h, tone, lean, limbs in ((-0.04, 0.66, 0.7, CROWNS[0], (0.0, -0.02), both),
                                       (-0.2, 0.58, 0.58, CROWNS[3], (0.0, 0.0), right),
                                       (0.46, 0.44, 0.52, CROWNS[2], (0.0, 0.0), both),
                                       (-0.6, 0.34, 0.46, CROWNS[1], (0.02, 0.0), right),
                                       (0.66, 0.4, 0.44, CROWNS[0], (-0.02, 0.0), left)):
        cloud_tree(k, x, y, z, h, tone, lean=lean, limbs=limbs, fine=len(limbs) == 2 or h > 0.5)
    for x, y, h in ((-0.72, 0.14, 0.14), (-0.73, -0.12, 0.13), (-0.12, 0.44, 0.14)):
        tree_fern(k, x, y, z, h, rz=x * 3)

    # The cecropia with its sloth, and the toucan on a limb of the forest's edge.
    a, b = cecropia(k, 0.3, 0.52, z, 0.62)
    sloth(k, a, b, 0.62, (0.25, -1.0, 0.0))
    perch_a, perch_b = Vector((-0.2, 0.58, z + 0.3)), Vector((-0.15, 0.46, z + 0.32))
    bar(k, perch_a, perch_b, 0.006, MOSSY_BARK, seg=5, r2=0.004)
    toucan(k, -0.157, 0.48, z + 0.322, rz=-0.3)

    # The care pavilion, the hero, and the path's lamps.
    care_pavilion(k, 0.08, 0.0, z)
    for x, y in ((0.13, -0.24), (-0.03, -0.62)):
        k.lamp((x, y, z), h=0.11)

    # The paddock: a rail fence round a horse and a Brahman cow, the barn roofed in solar glass.
    k.poly([(0.3, -0.42), (0.76, -0.42), (0.76, 0.12), (0.3, 0.12)], 0.0045, top, "#7f9450")
    k.poly(outline(0.6, 0.04, 0.12, 0.06, n=10, wob=0.08), 0.005, top, "#9a8a62")
    solar_barn(k, 0.6, 0.21, z)
    k.fence([(0.49, 0.13), (0.3, 0.13), (0.3, -0.06)], z, h=0.035, colour=WOOD)
    k.fence([(0.3, -0.18), (0.3, -0.42), (0.76, -0.42), (0.76, 0.13), (0.71, 0.13)], z, h=0.035, colour=WOOD)
    k.box(0.006, 0.12, 0.035, (0.335, -0.12, z), WOOD_DARK, rz=0.5)
    horse(k, 0.46, -0.22, z, 0.35, "#8a4a2a", "#3a2418")
    cow(k, 0.63, -0.08, z, math.pi + 0.5, "#e6dfd2", "#4a4440")
    k.box(0.09, 0.03, 0.022, (0.62, -0.33, z), WOOD)
    k.box(0.08, 0.022, 0.003, (0.62, -0.33, z + 0.021), WATER)
    for hx, hy in ((0.38, 0.04), (0.42, 0.06)):
        k.cyl(0.018, 0.03, (hx, hy - 0.015, z + 0.018), HAY, seg=8, rx=math.pi / 2)

    # The dogs' meadow: a lawn of its own with two agility hurdles, the dog house, the feeder,
    # dogs and cats, a child and the vet.
    k.poly(outline(-0.36, -0.33, 0.24, 0.15, n=14, wob=0.06, seed=0.7, rot=0.35), 0.0045, top, "#80a453")
    for hx, hy, hr in ((-0.47, -0.2, 0.5), (-0.53, -0.31, 0.2)):
        P = local(hx, hy, z, hr)
        for side in (-1, 1):
            k.box(0.006, 0.006, 0.04, P(0, side * 0.03, 0), WHITE, rz=hr)
        k.box(0.006, 0.064, 0.005, P(0, 0, 0.026), BARN_RED, rz=hr)
    k.poly(outline(0.3, -0.62, 0.13, 0.065, n=12, wob=0.1, seed=1.7, rot=-0.5), 0.0045, top, "#8fac58")
    for side in (-1, 1):
        k.box(0.012, 0.012, 0.085, (side * 0.055, -0.8, z), WOOD_DARK)
    k.box(0.13, 0.014, 0.012, (0.0, -0.8, z + 0.085), WOOD)
    k.box(0.05, 0.006, 0.016, (0.0, -0.808, z + 0.067), ACCENT)
    dog_house(k, -0.3, -0.42, z, rz=-0.6)
    cat(k, -0.31, -0.43, z + 0.104, -0.6 + math.pi / 2, "#e8e2d6")
    feeder(k, -0.1, -0.3, z)
    dog(k, -0.19, -0.27, z, -0.3, "#c8954e", ears="#8a5c3c", tail="sway_0.5_tail")
    dog(k, -0.02, -0.38, z, 2.6, "#2c2a29", ears="#2c2a29")
    dog(k, -0.24, -0.52, z, -2.2, "#efe8dc", ears="#8a5c3c", lying=True)
    cat(k, -0.06, -0.24, z, 2.2, "#d9822e")
    cat(k, -0.32, -0.12, z, 0.4, "#8c8378", sitting=False)
    k.person((-0.15, -0.46, z), TEXTILE[0], h=0.058)
    k.person((0.15, -0.08, z), WHITE, h=0.07)
    dog(k, 0.2, -0.13, z, -0.4, "#a06a3c", ears="#5a3a26")
    k.person((0.26, -0.5, z), TEXTILE[2], h=0.07)
    k.person((0.04, -0.6, z), TEXTILE[4], h=0.068)
    k.person((-0.02, -0.62, z), TEXTILE[3], h=0.066)
    for x, rz in ((-0.18, 0.5), (0.2, -0.5)):
        k.bench((x, -0.66, z), rz=rz)

    # Heliconias, bushes and flowers soften the edges.
    for i, (x, y) in enumerate(((-0.58, -0.3), (-0.5, -0.4), (-0.42, -0.55), (-0.28, -0.66), (0.2, -0.7),
                                (0.34, -0.6), (-0.72, -0.2), (-0.62, 0.12))):
        heliconia(k, x, y, z, rz=i * 1.3)
    for i, (x, y, r) in enumerate(((-0.66, -0.36, 0.04), (-0.14, -0.78, 0.035), (0.16, -0.78, 0.035), (0.5, -0.55, 0.04),
                                   (-0.36, -0.68, 0.035), (0.8, -0.2, 0.04), (0.8, 0.3, 0.04), (-0.1, 0.36, 0.04))):
        k.bush((x, y, z), r=r, colour=LEAF_LIGHT if i % 2 else LEAF)
    for i, (x, y) in enumerate(((-0.08, -0.82), (0.1, -0.86), (-0.44, -0.47), (0.44, -0.62))):
        for j in range(3):
            k.cone(0.011, 0.014, (x + (j - 1) * 0.016, y + (j % 2) * 0.01, z), ("#f0a8c4", MACAW_YELLOW, WHITE, HELICONIA)[(i + j) % 4], seg=5)

    # A pair of scarlet macaws circling over the meadow, and one perched on the forest's edge.
    pair = k.part("orbit_0.32_macaws", (0.44, -0.1, 0.74))
    for dx, dy, dz in ((0.0, 0.0, 0.0), (-0.05, 0.075, -0.03)):
        x, y = 0.44 + dx, -0.1 + dy
        macaw(k, x, y, 0.74 + dz, math.atan2(y, x) + math.pi / 2, pair)
    check_inside(k)


run(build, "animals")
