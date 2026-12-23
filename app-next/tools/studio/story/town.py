"""A town of Central America at night, after the rain: blocks of houses wall to wall along streets of stone, tile roofs, painted
walls, doors of wood, and windows that somebody may light. In metres; y is up and what faces us faces +z, as in the app."""
import math
import random

import bpy
import numpy as np
from mathutils import Matrix, Vector

from stuff import Matter, mesh_of, place

BLOCK, STREET, WALK = 34.0, 7.0, 1.1
PITCH = BLOCK + STREET
DEEP = 7.4
OURS = 9.0
# How these towns are painted, seen by day; the night does the rest.
PAINT = ((0.62, 0.24, 0.13), (0.74, 0.47, 0.14), (0.13, 0.34, 0.40), (0.66, 0.60, 0.50), (0.50, 0.15, 0.16), (0.20, 0.32, 0.50), (0.70, 0.40, 0.22), (0.34, 0.44, 0.26), (0.55, 0.36, 0.44), (0.72, 0.66, 0.42))


class Shape:
    """Boxes and boards put into one mesh, each with what it is made of."""

    def __init__(self):
        self.points, self.faces, self.kinds = [], [], []

    def add(self, points, faces, kind):
        start = len(self.points)
        self.points += [tuple(p) for p in points]
        self.faces += [tuple(start + i for i in face) for face in faces]
        self.kinds += [kind] * len(faces)

    def box(self, x, y, z, wide, high, deep, kind):
        """`x`, `y`, `z` is its middle, its foot and its front."""
        a, b, c, d, e, f = x - wide / 2, x + wide / 2, y, y + high, z - deep, z
        self.add([(a, c, f), (b, c, f), (b, d, f), (a, d, f), (a, c, e), (b, c, e), (b, d, e), (a, d, e)], [(0, 1, 2, 3), (1, 5, 6, 2), (5, 4, 7, 6), (4, 0, 3, 7), (3, 2, 6, 7), (4, 5, 1, 0)], kind)

    def mesh(self, name, matters):
        points = np.array(self.points, float)
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(np.stack([points[:, 0], -points[:, 2], points[:, 1]], 1).tolist(), [], self.faces)
        for matter in matters:
            mesh.materials.append(matter)
        mesh.polygons.foreach_set('material_index', self.kinds)
        mesh.update()
        return mesh


WALL, FOOT, WOOD, FRAME, PANE, TILE, DARK, STONE = range(8)


def tiles(shape, wide, low, high, front, back, seed):
    """One slope of a roof, of barrel tiles: from its eave (`low`, `front`) to its ridge (`high`, `back`)."""
    chance = random.Random(seed)
    long = math.hypot(high - low, back - front)
    along, up = np.array([(high - low) / long, (back - front) / long]), np.array([(front - back) / long, (high - low) / long])
    up = up if up[0] > 0 else -up
    across, rows = 0.27, max(4, round(long / 0.42))
    for i in range(round(wide / across)):
        x = -wide / 2 + (i + 0.5) * wide / round(wide / across)
        for row in range(rows):
            a, b = row * long / rows - 0.06, (row + 1) * long / rows
            lift, twist = chance.uniform(0, 0.012), chance.uniform(-0.012, 0.012)
            ring = []
            for at, r, over in ((a, 0.125, 0.045), (b, 0.105, 0.0)):
                for step in range(6):
                    angle = math.pi * step / 5
                    out = math.sin(angle) * r + over + lift
                    ring.append((x + math.cos(angle) * r + twist, low + along[0] * at + up[0] * out, front + along[1] * at + up[1] * out))
            shape.add(ring, [(k, k + 1, k + 7, k + 6) for k in range(5)] + [(5, 4, 3, 2, 1, 0)], TILE)


def house(wide, tall, door, windows, seed, hole=None):
    """A house whose front is at z = 0. `door` and `windows` are where their middles are. `hole` is a window as large as a film."""
    s = Shape()
    s.box(0, 0, 0, wide, tall, DEEP, WALL)
    s.box(0, 0, 0.035, wide, 0.72, 0.035, FOOT)
    s.box(0, tall - 0.16, 0.06, wide, 0.12, 0.06, FOOT)
    if door is not None:
        s.box(door, 0.16, 0.05, 1.34, 2.55, 0.05, FRAME)
        s.box(door, 0.16, 0.075, 1.12, 2.42, 0.05, WOOD)
        for side in (-0.29, 0.29):
            for y in (0.42, 1.22, 1.88):
                s.box(door + side, y, 0.10, 0.42, 0.56 if y > 1.5 else 0.66, 0.03, WOOD)
        s.box(door, 0, 0.30, 1.5, 0.15, 0.3, STONE)
    for x in windows:
        s.box(x, 0.98, 0.07, 1.30, 1.86, 0.07, FRAME)
        s.box(x, 1.07, 0.075, 1.08, 1.68, 0.06, DARK)
        s.box(x, 1.07, 0.078, 1.08, 1.68, 0.002, PANE)
        s.box(x, 0.90, 0.20, 1.44, 0.09, 0.2, STONE)
        for bar in range(-3, 4):
            s.box(x + bar * 0.165, 1.05, 0.155, 0.018, 1.72, 0.018, DARK)
        for y in (1.45, 2.35):
            s.box(x, y, 0.16, 1.16, 0.022, 0.018, DARK)
    if hole is not None:
        x, y, w, h = hole
        for side in (-1, 1):
            s.box(x + side * (w / 2 + 0.06), y - h / 2, 0.10, 0.12, h, 0.10, FRAME)
            # The shutters, open against the wall.
            s.box(x + side * (w / 2 + 0.12 + w / 4 + 0.02), y - h / 2 - 0.06, 0.09, w / 2, h + 0.12, 0.05, WOOD)
            for k in range(7):
                s.box(x + side * (w / 2 + 0.12 + w / 4 + 0.02), y - h / 2 + 0.06 + k * h / 7, 0.115, w / 2 - 0.12, h / 7 - 0.07, 0.03, WOOD)
        for level in (-1, 1):
            s.box(x, y + level * (h / 2 + 0.06) - 0.06, 0.106, w + 0.25, 0.12, 0.106, FRAME)
        s.box(x, y - h / 2 - 0.21, 0.26, w + 0.5, 0.09, 0.26, STONE)
    ridge = tall + 1.55
    out = 0.62
    drop = out * (ridge - tall) / (DEEP / 2)
    tiles(s, wide + 0.06, tall - drop, ridge, out, -DEEP / 2, seed)
    tiles(s, wide + 0.06, tall - drop, ridge, -DEEP - out, -DEEP / 2, seed + 1)
    s.box(0, tall - drop - 0.05, out - 0.05, wide, 0.05, out - 0.05, WOOD)
    for side in (-1, 1):
        x = side * (wide / 2 - 0.01)
        s.add([(x, tall, 0), (x, tall, -DEEP), (x, ridge - 0.05, -DEEP / 2)], [(0, 1, 2)], WALL)
    # The ridge itself: tiles laid across.
    for i in range(round(wide / 0.4)):
        x0 = -wide / 2 + i * 0.4
        ring = [(x0 + dx, ridge + 0.02 + math.sin(math.pi * k / 5) * 0.13, -DEEP / 2 + math.cos(math.pi * k / 5) * 0.16) for dx in (0, 0.42) for k in range(6)]
        s.add(ring, [(k, k + 1, k + 7, k + 6) for k in range(5)], TILE)
    return s


def matters():
    wall = Matter('wall')
    paint = wall.node('ObjectInfo')
    old = wall.between(wall.noise(0.9, 8, rough=0.66), 0.42, 0.74)
    wall.give(Base_Color=wall.mixed(wall.math('MULTIPLY', old, 0.55), paint.outputs['Color'], (0.20, 0.17, 0.14)), Roughness=0.86)
    wall.bumps(wall.noise(16, 6), 0.35, 0.01)
    foot = Matter('foot')
    own = foot.node('ObjectInfo')
    foot.give(Base_Color=foot.mixed(0.72, own.outputs['Color'], (0.055, 0.035, 0.028)), Roughness=0.7)
    wood = Matter('wood')
    wood.give(Base_Color=wood.mixed(wood.between(wood.noise(3, 6, (9, 9, 0.7)), 0.35, 0.7), (0.17, 0.082, 0.036), (0.060, 0.028, 0.013)), Roughness=0.42)
    wood.bumps(wood.noise(8, 5, (12, 12, 0.6)), 0.3, 0.004)
    frame = Matter('frame')
    frame.give(Base_Color=(0.30, 0.20, 0.12), Roughness=0.5)
    # A window: somebody may be home. How much light there is, is the fourth number of the house's colour.
    pane = Matter('pane')
    who = pane.node('ObjectInfo')
    where = pane.node('TexCoord').outputs['Object']
    apart = pane.node('SeparateXYZ')
    pane.link(where, apart.inputs[0])
    high = pane.between(apart.outputs['Z'], 1.0, 2.8)
    curtain = pane.between(pane.noise(2.2, 3, (5, 5, 0.35)), 0.30, 0.72, 0.55, 1.15)
    color = pane.mixed(high, (1.0, 0.30, 0.050), (1.0, 0.50, 0.145))
    pane.give(Base_Color=(0.006, 0.007, 0.010), Roughness=0.06, Emission_Color=color, Emission_Strength=pane.math('MULTIPLY', pane.math('MULTIPLY', who.outputs['Alpha'], curtain), 2.6))
    tile = Matter('tile')
    ours = tile.node('ObjectInfo')
    each = tile.node('NewGeometry').outputs['Random Per Island']
    clay = tile.mixed(each, (0.42, 0.150, 0.075), (0.22, 0.080, 0.046))
    moss = tile.math('MULTIPLY', tile.between(tile.noise(0.5, 6), 0.50, 0.72), 0.6)
    tile.give(Base_Color=tile.mixed(moss, clay, (0.045, 0.042, 0.030)), Roughness=tile.between(ours.outputs['Random'], 0.0, 1.0, 0.30, 0.46), Specular_IOR_Level=0.55)
    tile.bumps(tile.noise(11, 5), 0.25, 0.006)
    dark = Matter('dark')
    dark.give(Base_Color=(0.012, 0.012, 0.014), Roughness=0.45)
    stone = Matter('stone')
    stone.give(Base_Color=(0.16, 0.15, 0.14), Roughness=0.55)
    stone.bumps(stone.noise(9, 6), 0.4, 0.01)
    return [m.it for m in (wall, foot, wood, frame, pane, tile, dark, stone)]


def ground(half=420, m=None):
    """Streets of round stones, wet; the yards inside the blocks are dark. Its dial `dry` is how much the sun has dried them."""
    m = m or Matter('street')
    dry = m.dial('dry', 0.0)
    where = m.node('TexCoord').outputs['Object']
    cells = m.node('TexVoronoi', Scale=3.6, feature='DISTANCE_TO_EDGE')
    each = m.node('TexVoronoi', Scale=3.6)
    m.link(where, cells.inputs['Vector']).link(where, each.inputs['Vector'])
    joint = m.between(cells.outputs[0], 0.0, 0.16)
    tone = m.node('SeparateColor')
    m.link(each.outputs['Color'], tone.inputs[0])
    stone = m.mixed(tone.outputs[0], (0.040, 0.037, 0.036), (0.088, 0.080, 0.074))
    wet = m.between(m.noise(0.16, 5), 0.40, 0.62)
    pale = m.mixed(tone.outputs[0], (0.150, 0.128, 0.108), (0.300, 0.262, 0.220))
    shine = m.math('SUBTRACT', m.between(joint, 0.0, 1.0, 0.10, 0.34), m.math('MULTIPLY', wet, 0.20))
    m.give(Base_Color=m.mixed(dry, m.mixed(joint, (0.012, 0.010, 0.009), stone), m.mixed(joint, (0.075, 0.060, 0.048), pale)), Roughness=m.math('ADD', shine, m.math('MULTIPLY', dry, 0.52)), IOR=1.45)
    m.bumps(joint, 0.55, 0.03)
    return mesh_of('street', np.array([(-half, -half, 0), (half, -half, 0), (half, half, 0), (-half, half, 0)], float), np.array([(0, 1, 2, 3)]), [m.it], flat=True)


def grown(seed):
    """A tree of a patio: a mango, an avocado. A trunk, and leaves by the hundred, so that the moon finds holes in it."""
    chance = np.random.default_rng(seed)
    bark, leaf = Matter('bark'), Matter('leaf')
    bark.give(Base_Color=(0.055, 0.040, 0.028), Roughness=0.9)
    each = leaf.node('NewGeometry').outputs['Random Per Island']
    leaf.give(Base_Color=leaf.mixed(each, (0.018, 0.052, 0.016), (0.040, 0.085, 0.022)), Roughness=0.42)
    s = Shape()
    trunk = [(math.cos(k * math.pi / 4) * r, y, math.sin(k * math.pi / 4) * r) for y, r in ((0, 0.28), (3.4, 0.17)) for k in range(8)]
    s.add(trunk, [(k, (k + 1) % 8, 8 + (k + 1) % 8, 8 + k) for k in range(8)], 0)
    clouds = [(chance.normal(0, 1.25), 4.6 + chance.normal(0, 0.75), chance.normal(0, 1.25), chance.uniform(1.0, 1.7)) for _ in range(8)]
    for cx, cy, cz, r in clouds:
        for _ in range(190):
            way = chance.normal(size=3)
            way /= np.linalg.norm(way)
            at = np.array((cx, cy, cz)) + way * r * chance.uniform(0.72, 1.0)
            side = np.cross(way, chance.normal(size=3))
            side /= np.linalg.norm(side)
            down = np.cross(way, side) * 0.34
            side = side * 0.16
            s.add([at - down, at + side, at + down, at - side], [(0, 1, 2, 3)], 1)
    return s.mesh(f'tree {seed}', [bark.it, leaf.it])


class Town:
    """`blocks` says which ones there are: (column, row); row 0 is ours and the numbers go down as they go away."""

    HOLE = (0.0, 1.98, 1.02, 1.02 * 16 / 9)

    def __init__(self, columns=range(-3, 4), rows=range(-7, 2), seed=7):
        self.chance = random.Random(seed)
        made = matters()
        kinds = [(7.4, 3.7, -2.2, (0.3, 2.3)), (8.6, 4.1, 0.0, (-2.6, 2.6)), (10.2, 3.9, -3.4, (-0.9, 1.4, 3.6)), (6.6, 4.3, 1.7, (-1.3,)), (9.4, 3.6, 3.2, (-3.0, -0.4)), (7.8, 4.4, -2.3, (0.4, 2.5))]
        self.meshes = [(wide, house(wide, tall, door, windows, 10 * i).mesh(f'house {i}', made)) for i, (wide, tall, door, windows) in enumerate(kinds)]
        self.trees = [grown(seed) for seed in (1, 2, 3)]
        self.ours = house(OURS, 4.35, -3.1, (3.1,), 99, self.HOLE).mesh('our house', made)
        self.houses = {}
        yard = Matter('yard')
        yard.give(Base_Color=(0.014, 0.016, 0.012), Roughness=0.95)
        walk = Matter('walk')
        walk.give(Base_Color=(0.105, 0.098, 0.090), Roughness=walk.between(walk.noise(0.8, 5), 0.35, 0.7, 0.22, 0.5))
        walk.bumps(walk.noise(6, 6), 0.3, 0.01)
        for column in columns:
            for row in rows:
                x, z = column * PITCH, row * PITCH - PITCH / 2 + STREET / 2
                self.block(column, row, x, z, yard.it, walk.it)
        ground()

    def show(self, file, warm=0.0):
        """What is seen in our window, and how much of its lamp."""
        if file != getattr(self, 'showing', None):
            self.showing, old = file, self.picture.image
            self.picture.image = bpy.data.images.load(file)
            bpy.data.images.remove(old)
        self.window.dials['warm'].outputs[0].default_value = warm

    def put(self, mesh, x, z, turn, key, lit, paint=None):
        thing = bpy.data.objects.new(f'house {key}', mesh)
        thing.location, thing.rotation_euler = (x, -z, 0.14), (0, 0, math.radians(turn))
        color = paint or self.chance.choice(PAINT)
        thing.color = (*color, lit)
        bpy.context.scene.collection.objects.link(thing)
        self.houses[key] = thing
        return thing

    def block(self, column, row, x, z, yard, walk):
        half = BLOCK / 2
        for name, size, matter in (('walk', half + WALK, walk), ('yard', half - DEEP + 0.4, yard)):
            top = 0.14 if name == 'walk' else 0.16
            s = Shape()
            s.box(x, 0, z + size, 2 * size, top, 2 * size, 0)
            thing = bpy.data.objects.new(f'{name} {column} {row}', s.mesh(name, [matter]))
            bpy.context.scene.collection.objects.link(thing)
        for side, (turn, dx, dz) in enumerate(((0, 0, half), (90, half, 0), (180, 0, -half), (270, -half, 0))):
            # The fronts and the backs go from corner to corner; the sides fit between them.
            room = BLOCK if side in (0, 2) else BLOCK - 2 * DEEP
            stretches = [(-room / 2, room / 2)]
            if (column, row, side) == (0, 0, 0):
                self.put(self.ours, x, z + half, 0, 'ours', 0.0, (0.66, 0.42, 0.16))
                stretches = [(-room / 2, -OURS / 2), (OURS / 2, room / 2)]
            i = 0
            for start, end in stretches:
                row_of = []
                while sum(wide for wide, _ in row_of) < end - start - 2.5:
                    row_of.append(self.chance.choice(self.meshes))
                stretch = (end - start) / sum(wide for wide, _ in row_of)
                at = start
                for wide, mesh in row_of:
                    middle = at + wide * stretch / 2
                    at += wide * stretch
                    angle = math.radians(turn)
                    hx, hz = x + dx + middle * math.cos(angle), z + dz - middle * math.sin(angle)
                    thing = self.put(mesh, hx, hz, turn, (column, row, side, i), self.chance.uniform(0.35, 1.0) if self.chance.random() < 0.16 else 0.0)
                    thing.scale = (stretch * 0.999, 1, self.chance.uniform(0.94, 1.08))
                    i += 1
        for _ in range(self.chance.choice((1, 2, 2, 3))):
            tree = bpy.data.objects.new('tree', self.chance.choice(self.trees))
            wide = half - DEEP - 3.2
            tree.location = (x + self.chance.uniform(-wide, wide), -(z + self.chance.uniform(-wide, wide)), 0.1)
            tree.rotation_euler.z, tree.scale = self.chance.uniform(0, 6.28), (self.chance.uniform(0.8, 1.35),) * 3
            bpy.context.scene.collection.objects.link(tree)


def lantern(x, z, high=4.6, power=130):
    light = bpy.data.lights.new('lantern', 'POINT')
    light.energy, light.color, light.shadow_soft_size = power, (1.0, 0.60, 0.27), 0.12
    thing = bpy.data.objects.new('lantern', light)
    thing.location = (x, -z, high)
    bpy.context.scene.collection.objects.link(thing)
    return thing


def golden_way(points, name='way', wide=0.20, turn=2.6, glow=3.4):
    """A line of light laid on the street from one door to another: it goes around the corners, and grows from its start."""
    path, last = [], None
    for i, (x, z) in enumerate(points):
        if 0 < i < len(points) - 1:
            a, b = np.array(points[i - 1], float), np.array(points[i + 1], float)
            here = np.array((x, z), float)
            into, out = (here - a) / np.linalg.norm(here - a), (b - here) / np.linalg.norm(b - here)
            path += [tuple((1 - t) ** 2 * (here - into * turn) + 2 * t * (1 - t) * here + t * t * (here + out * turn)) for t in np.linspace(0, 1, 9)]
        else:
            path.append((x, z))
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution, curve.use_fill_caps = '3D', wide / 2, 3, True
    line = curve.splines.new('POLY')
    line.points.add(len(path) - 1)
    for point, (x, z) in zip(line.points, path):
        point.co = (x, -z, 0.05, 1)
    m = Matter(name)
    m.give(Base_Color=(0.9, 0.55, 0.16), Metallic=1.0, Roughness=0.3, Emission_Color=(1.0, 0.43, 0.065), Emission_Strength=glow)
    curve.materials.append(m.it)
    thing = bpy.data.objects.new(name, curve)
    thing.scale = (1, 1, 0.35)
    thing.location.z = 0.12
    curve.bevel_factor_mapping_end = 'SPLINE'
    curve.bevel_factor_end = 0
    bpy.context.scene.collection.objects.link(thing)
    return thing


def dusk():
    """The sky after the sun has gone: a last warm line behind the volcano, and night above."""
    world = bpy.data.worlds.new('dusk')
    bpy.context.scene.world = world
    world.use_nodes = True
    tree = world.node_tree
    where, height, ramp = (tree.nodes.new(f'ShaderNode{kind}') for kind in ('TexCoord', 'SeparateXYZ', 'ValToRGB'))
    for out, into in ((where.outputs['Generated'], height.inputs[0]), (height.outputs['Z'], ramp.inputs[0]), (ramp.outputs[0], tree.nodes['Background'].inputs[0])):
        tree.links.new(out, into)
    ramp.color_ramp.interpolation = 'EASE'
    stops = ((0.0, (0.34, 0.145, 0.085)), (0.035, (0.25, 0.130, 0.120)), (0.12, (0.075, 0.078, 0.150)), (0.40, (0.022, 0.034, 0.082)), (1.0, (0.012, 0.020, 0.050)))
    while len(ramp.color_ramp.elements) < len(stops):
        ramp.color_ramp.elements.new(0.5)
    for stop, (at, color) in zip(ramp.color_ramp.elements, stops):
        stop.position, stop.color = at, (*color, 1)
    # It lights the roofs more than it shows: whoever stands there at that hour sees them well.
    seen, much = tree.nodes.new('ShaderNodeLightPath'), tree.nodes.new('ShaderNodeMapRange')
    much.inputs['To Min'].default_value, much.inputs['To Max'].default_value = 3.2, 1.0
    tree.links.new(seen.outputs['Is Camera Ray'], much.inputs['Value'])
    tree.links.new(much.outputs['Result'], tree.nodes['Background'].inputs[1])
    return world


def moon(strength=1.1, high=40, turn=152):
    """The moon, behind the town and to the left: it draws the edge of every tile."""
    sun = bpy.data.lights.new('moon', 'SUN')
    sun.energy, sun.color, sun.angle = strength, (0.50, 0.66, 1.0), math.radians(2)
    thing = bpy.data.objects.new('moon', sun)
    thing.rotation_euler = (math.radians(90 - high), 0, math.radians(turn))
    bpy.context.scene.collection.objects.link(thing)
    return thing


def volcano(x, z, wide, high, seed=3, color=(0.012, 0.014, 0.022)):
    chance = np.random.default_rng(seed)
    around, rings = 96, 22
    points = [(x, high * 0.955, z)]
    for r in range(1, rings + 1):
        part = r / rings
        for k in range(around):
            angle = 2 * math.pi * k / around
            rough = 1 + 0.05 * math.sin(angle * 7 + seed) + 0.03 * math.sin(angle * 17 + 2 * seed) * part + 0.012 * chance.normal()
            tall = high * ((1 - part) ** 1.55) * (1 if part > 0.10 else 0.965 + 0.3 * part)
            points.append((x + math.cos(angle) * wide * part * rough, tall, z + math.sin(angle) * wide * part * rough))
    faces = [(0, 1 + k, 1 + (k + 1) % around) for k in range(around)]
    quads = [(1 + (r - 1) * around + k, 1 + r * around + k, 1 + r * around + (k + 1) % around, 1 + (r - 1) * around + (k + 1) % around) for r in range(1, rings) for k in range(around)]
    m = Matter('volcano')
    m.give(Base_Color=color, Roughness=1.0)
    mesh = bpy.data.meshes.new('volcano')
    mesh.from_pydata([(a, -c, b) for a, b, c in points], [], faces + quads)
    mesh.materials.append(m.it)
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    thing = bpy.data.objects.new('volcano', mesh)
    bpy.context.scene.collection.objects.link(thing)
    return thing
