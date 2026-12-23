"""The market of a town at dusk, as in the app (src/engine/streetScene.ts) and as it is: a street of wet stones between painted houses,
stalls of wood under striped cloth, a bulb in each, fruit in boxes, flags from side to side, and the church where the street ends.
In metres; the street goes away along -z, and we stand in the middle of it."""
import math

import bpy
import numpy as np
from mathutils import Vector

from church import Church
from goods import placed, turned
from stalls import APART, FIRST, WALL, on, stand
from stuff import Matter, mesh_of, place
from town import PAINT, Shape, dusk, ground, house, matters, moon

# How strong the bulb of a stall is, in watts of light.
BULB = 40
# How bright the glass of a bulb is when one looks at it.
GLOW = 60.0
CLOTHS = ((0.42, 0.055, 0.045), (0.035, 0.20, 0.21), (0.55, 0.30, 0.05), (0.05, 0.10, 0.30), (0.12, 0.24, 0.07))
FRUITS = ((0.86, 0.33, 0.025), (0.66, 0.045, 0.022), (0.24, 0.40, 0.035), (0.80, 0.56, 0.045), (0.42, 0.055, 0.16), (0.055, 0.11, 0.035))
FLAGS = ((0.72, 0.42, 0.06), (0.50, 0.06, 0.09), (0.035, 0.26, 0.28), (0.75, 0.68, 0.52), (0.10, 0.16, 0.42))


def woods():
    m = Matter('plank')
    each = m.node('NewGeometry').outputs['Random Per Island']
    vein = m.noise(5, 9, (9, 9, 0.8), 0.62)
    own = m.mixed(each, (0.235, 0.135, 0.070), (0.120, 0.066, 0.034))
    worn = m.between(m.noise(2.2, 5), 0.42, 0.70)
    m.give(Base_Color=m.mixed(m.math('MULTIPLY', worn, 0.35), m.mixed(m.math('MULTIPLY', m.between(vein, 0.30, 0.74), 0.75), own, (0.060, 0.030, 0.015)), (0.26, 0.215, 0.165)), Roughness=m.between(vein, 0.3, 0.7, 0.50, 0.70))
    m.bumps(vein, 0.35, 0.004)
    return m


def cloth(color):
    """Cotton in broad stripes: the lamp behind it comes through."""
    m = Matter('cloth')
    across = m.node('TexCoord').outputs['UV']
    apart = m.node('SeparateXYZ')
    m.link(across, apart.inputs[0])
    stripe = m.between(m.math('ABSOLUTE', m.math('SUBTRACT', m.math('FRACT', m.math('MULTIPLY', apart.outputs['X'], 7.0)), 0.5)), 0.24, 0.26)
    both = m.mixed(stripe, color, (0.74, 0.66, 0.50))
    m.give(Base_Color=both, Roughness=0.9)
    m.bumps(m.noise(140, 3), 0.25, 0.002)
    through, blend = m.node('BsdfTranslucent'), m.node('MixShader')
    m.link(both, through.inputs['Color'])
    blend.inputs[0].default_value = 0.42
    m.link(m.main.outputs[0], blend.inputs[1]).link(through.outputs[0], blend.inputs[2])
    m.link(blend.outputs[0], m.tree.nodes['Material Output'].inputs['Surface'])
    return m


def awning(matter, seed):
    """Pulled from the back of the stall to its front, hanging a little, with a wavy edge."""
    chance = np.random.default_rng(seed)
    across, along = 84, 12
    points, uv, faces = [], [], []
    for row in range(along + 4):
        v = row / along
        for k in range(across + 1):
            u = k / across
            x = (u - 0.5) * 2.56
            if row <= along:
                y, z = 2.62 - 0.46 * v - 0.075 * math.sin(math.pi * v) * (0.7 + 0.3 * math.cos(u * 6.28 * 3)), -0.62 + 1.66 * v
            else:
                w = (row - along) / 3
                y, z = 2.16 - w * (0.20 + 0.06 * abs(math.cos(u * math.pi * 7))), 1.04 + 0.02 * w + 0.02 * math.sin(u * 44 + seed) * w
            points.append((x, -z, y + float(chance.normal(0, 0.0012))))
            uv.append((u, v))
    for row in range(along + 3):
        for k in range(across):
            a = row * (across + 1) + k
            faces.append((a, a + 1, a + across + 2, a + across + 1))
    thing = mesh_of('awning', np.array(points), np.array(faces), [matter.it])
    own = thing.data.uv_layers.new(name='at')
    own.data.foreach_set('uv', np.array([uv[i] for face in faces for i in face]).ravel())
    return thing


def frame(seed):
    """What a carpenter leaves: a counter of boards on four posts, a shelf, and a back of planks."""
    s = Shape()
    chance = np.random.default_rng(seed)
    for x in (-1.12, 1.12):
        s.box(x, 0, 0.62, 0.075, 2.18, 0.075, 0)
        s.box(x, 0, -0.50, 0.075, 2.60, 0.075, 0)
        s.box(x, 0.80, 0.60, 0.05, 0.07, 1.06, 0)
        s.box(x, 2.12, 0.62, 0.05, 0.06, 1.14, 0)
    for k in range(5):
        s.box(0, 0.10 + 0.155 * k, 0.60 + float(chance.uniform(-0.004, 0.004)), 2.30, 0.145, 0.028, 0)
    for k in range(4):
        s.box(0, 0.865, 0.66 - 0.165 * k, 2.36, 0.035, 0.155, 0)
    for k in range(15):
        s.box(-1.05 + 0.15 * k, 0.0, -0.44 + float(chance.uniform(-0.004, 0.004)), 0.142, 2.42 + float(chance.uniform(-0.02, 0.02)), 0.022, 0)
    s.box(0, 2.10, 0.64, 2.34, 0.06, 0.05, 0)
    return s


# What is sold in each stall, from the first on the left: nobody sells the same as who is beside.
SOLD = ('fruit', 'bread', 'pots', 'guitars', 'cloths', 'fruit', 'fruit', 'pots', 'bread', 'cloths', 'fruit', 'fruit', 'pots', 'cloths', 'guitars', 'fruit')


class Market:
    def __init__(self, pairs=8, goods=(), sold=SOLD, hung=None):
        """`hung` is how far to one side the bulb of a stall hangs, where it would be in front of something."""
        self.hung = hung or {}
        self.sky(dusk())
        moon(0.8, 34, 160)
        self.stones = Matter('street')
        ground(90, self.stones)
        made = matters()
        chance = np.random.default_rng(21)
        kinds = [house(wide, tall, door, windows, 40 + 7 * i).mesh(f'house {i}', made) for i, (wide, tall, door, windows) in enumerate(((7.4, 4.1, -2.2, (0.3, 2.3)), (8.6, 4.4, 0.0, (-2.6, 2.6)), (6.6, 4.7, 1.7, (-1.3,)), (7.8, 4.3, -2.3, (0.4, 2.5))))]
        wides = (7.4, 8.6, 6.6, 7.8)
        deep = -FIRST + pairs * APART + 7
        for side in (-1, 1):
            z, k = 8.0, 0
            while z > -deep:
                i = int(chance.integers(0, 4))
                thing = bpy.data.objects.new('house', kinds[i])
                thing.location, thing.rotation_euler = place((side * (WALL + 0.55), 0.0, z - wides[i] / 2)), (0, 0, math.radians(-side * 90))
                thing.color = (*PAINT[(k * 3 + (5 if side > 0 else 0)) % len(PAINT)], float(chance.uniform(0.5, 1.0)) if chance.random() < 0.55 else 0.0)
                bpy.context.scene.collection.objects.link(thing)
                z, k = z - wides[i], k + 1
        self.wood = woods()
        self.cloths = [cloth(color) for color in CLOTHS]
        self.frames = [frame(seed).mesh(f'frame {seed}', [self.wood.it]) for seed in range(3)]
        self.crates = [self.crate(seed) for seed in range(3)]
        self.fruit = self.fruits()
        self.lamps, self.shining = {}, []
        for i in range(pairs * 2):
            self.stall(i, chance, sold[i % len(sold)])
        self.goods = [self.good(name, i, *where) for name, i, *where in goods]
        self.flags(pairs)
        self.church = Church(-deep - 3.0)
        self.hour(0.0)

    def sky(self, world):
        """The hour: from dusk, as the market is in the app, to the middle of the morning, which is when it is good to meet somebody."""
        tree = world.node_tree
        back = tree.nodes['Background']
        height = next(node for node in tree.nodes if node.bl_idname == 'ShaderNodeSeparateXYZ')
        old = back.inputs[0].links[0].from_socket
        day, both, self.time = (tree.nodes.new(f'ShaderNode{kind}') for kind in ('ValToRGB', 'Mix', 'Value'))
        both.data_type = 'RGBA'
        for stop, (at, color) in zip(day.color_ramp.elements, ((0.0, (0.62, 0.70, 0.78)), (1.0, (0.10, 0.26, 0.62)))):
            stop.position, stop.color = at, (*color, 1)
        middle = day.color_ramp.elements.new(0.30)
        middle.color = (0.26, 0.46, 0.80, 1)
        tree.links.new(height.outputs['Z'], day.inputs[0])
        # A few clouds, long and thin: only by day.
        where, squeezed, cloud, thick, white = (tree.nodes.new(f'ShaderNode{kind}') for kind in ('TexCoord', 'Mapping', 'TexNoise', 'ValToRGB', 'Mix'))
        white.data_type = 'RGBA'
        squeezed.inputs['Scale'].default_value = (1.0, 1.0, 3.4)
        cloud.inputs['Scale'].default_value, cloud.inputs['Detail'].default_value, cloud.inputs['Roughness'].default_value = 2.6, 9.0, 0.60
        thick.color_ramp.elements[0].position, thick.color_ramp.elements[1].position = 0.50, 0.72
        thick.color_ramp.elements[0].color, thick.color_ramp.elements[1].color = (0, 0, 0, 1), (0.82, 0.82, 0.82, 1)
        white.inputs[7].default_value = (0.92, 0.92, 0.94, 1)
        for out, into in ((where.outputs['Generated'], squeezed.inputs[0]), (squeezed.outputs[0], cloud.inputs[0]), (cloud.outputs[0], thick.inputs[0]), (thick.outputs[0], white.inputs['Factor']), (day.outputs[0], white.inputs[6])):
            tree.links.new(out, into)
        for out, into in ((self.time.outputs[0], both.inputs['Factor']), (old, both.inputs[6]), (white.outputs[2], both.inputs[7]), (both.outputs[2], back.inputs[0])):
            tree.links.new(out, into)
        self.sun = bpy.data.lights.new('sun', 'SUN')
        self.sun.color, self.sun.angle = (1.0, 0.90, 0.74), math.radians(0.8)
        thing = bpy.data.objects.new('sun', self.sun)
        # From behind whoever walks in, and from the left: it falls on the awnings and on the front of the church.
        thing.rotation_mode = 'QUATERNION'
        thing.rotation_quaternion = Vector((0.52, 0.62, -0.72)).to_track_quat('-Z', 'Y')
        bpy.context.scene.collection.objects.link(thing)

    def hour(self, part):
        self.time.outputs[0].default_value = part
        self.sun.energy = 4.2 * part ** 1.6
        self.church.hour(part)
        self.stones.dials['dry'].outputs[0].default_value = part
        # By day the eye closes a little.
        bpy.context.scene.view_settings.exposure = 0.7 - 0.45 * part

    def paper(self, file, i, x, y, z, wide=0.216, turn=0.0):
        """A sheet that was printed and tacked to the stall: it curls a little where nothing holds it."""
        m = Matter('sheet')
        picture = m.node('TexImage', image=bpy.data.images.load(file), extension='EXTEND')
        m.link(m.node('TexCoord').outputs['UV'], picture.inputs['Vector'])
        m.give(Base_Color=picture.outputs[0], Roughness=0.75)
        tall, across, along = wide * 11 / 8.5, 16, 20
        points, uv, faces = [], [], []
        for row in range(along + 1):
            v = row / along
            for k in range(across + 1):
                u = k / across
                lift = 0.016 * (1 - v) ** 2 * (0.35 + abs(u - 0.5) * 1.3) + 0.0015 * math.sin(u * 9 + v * 4)
                points.append(((u - 0.5) * wide, -lift, v * tall))
                uv.append((u, v))
        for row in range(along):
            for k in range(across):
                a = row * (across + 1) + k
                faces.append((a, a + 1, a + across + 2, a + across + 1))
        thing = mesh_of('sheet', np.array(points), np.array(faces), [m.it])
        thing.data.uv_layers.new(name='at').data.foreach_set('uv', np.array([uv[n] for face in faces for n in face]).ravel())
        px, pz = on(i, x, z)
        thing.location, thing.rotation_euler = place((px, y, pz)), (0, 0, math.radians(stand(i)[2] + turn))
        tack = Matter('tack')
        tack.give(Base_Color=(0.55, 0.42, 0.20), Metallic=1.0, Roughness=0.3)
        for side in (-1, 1):
            head = turned([(0.0, 0.004), (0.003, 0.0036), (0.0045, 0.0015), (0.0045, 0.0)], tack, (0, 0, 0), 16)
            head.parent = thing
            head.location, head.rotation_euler = (side * (wide / 2 - 0.014), -0.001, tall - 0.012), (math.radians(90), 0, 0)
        return thing

    def book(self, file, i, x, z, turn=0.0):
        """The notebook that everybody who sells on credit has, open where it was written last, with its pencil on it."""
        cover, edge, wood_, tip, page = Matter('cover'), Matter('pages'), Matter('pencil'), Matter('graphite'), Matter('written')
        old = cover.between(cover.noise(9, 8), 0.40, 0.72)
        cover.give(Base_Color=cover.mixed(old, (0.055, 0.075, 0.13), (0.15, 0.17, 0.21)), Roughness=0.7)
        edge.give(Base_Color=(0.62, 0.55, 0.42), Roughness=0.9)
        wood_.give(Base_Color=(0.80, 0.46, 0.05), Roughness=0.35)
        tip.give(Base_Color=(0.60, 0.42, 0.26), Roughness=0.8)
        picture = page.node('TexImage', image=bpy.data.images.load(file), extension='EXTEND')
        page.link(page.node('TexCoord').outputs['UV'], picture.inputs['Vector'])
        page.give(Base_Color=picture.outputs[0], Roughness=0.86)
        # Its pages come out of the spine, go up, and lie down towards the edges.
        half, deep, across = 0.148, 0.208, 72
        points, uv, faces, kinds = [], [], [], []
        for k in range(across + 1):
            u = k / across * 2 - 1
            high = 0.0045 + 0.0125 * (4 * abs(u) * (1 - abs(u))) ** 0.62 * (1 - 0.30 * abs(u))
            for z_, y in ((0.0, high), (-deep, high), (0.0, 0.0022), (-deep, 0.0022)):
                points.append((u * half, z_, y))
                uv.append(((u + 1) / 2, -z_ / deep))
        for k in range(across):
            a, b = 4 * k, 4 * k + 4
            faces += [(a, b, b + 1, a + 1), (a + 2, b + 2, b, a), (b + 3, a + 3, a + 1, b + 1)]
            kinds += [0, 1, 1]
        for a in (0, 4 * across):
            faces.append((a, a + 1, a + 3, a + 2))
            kinds.append(1)
        thing = mesh_of('notebook', np.array([(x_, -(z_ + deep / 2), y) for x_, z_, y in points]), np.array(faces), [page.it, edge.it], kinds=kinds)
        thing.data.uv_layers.new(name='at').data.foreach_set('uv', np.array([uv[n] for face in faces for n in face]).ravel())
        px, pz = on(i, x, z)
        thing.location, thing.rotation_euler = place((px, 0.9005, pz)), (0, 0, math.radians(stand(i)[2] + turn))
        s = Shape()
        s.box(0, 0.0, deep / 2 + 0.003, 2 * half + 0.008, 0.0022, deep + 0.006, 0)
        self.put(s.mesh('cover', [cover.it]), i, x, 0.90, z, turn)
        pencil = turned([(0.0, 0.0), (0.0016, 0.004), (0.0036, 0.016), (0.0038, 0.150), (0.0034, 0.156), (0.0, 0.157)], wood_, (0, 0, 0), 6)
        pencil.parent = thing
        pencil.location, pencil.rotation_euler = (0.040, -0.072, 0.0205), (math.radians(88), 0, math.radians(-68))
        return thing

    def put(self, mesh, i, x=0.0, y=0.0, z=0.0, turn=0.0, size=1.0):
        px, pz = on(i, x, z)
        thing = bpy.data.objects.new(mesh.name, mesh)
        thing.location, thing.rotation_euler, thing.scale = place((px, y, pz)), (0, 0, math.radians(stand(i)[2] + turn)), (size,) * 3
        bpy.context.scene.collection.objects.link(thing)
        return thing

    @staticmethod
    def crate(seed):
        s = Shape()
        for side in (-1, 1):
            for y in (0.0, 0.075):
                s.box(0, y, side * 0.17 + 0.008, 0.52, 0.062, 0.014, 0)
                s.box(side * 0.256, y, 0.17, 0.014, 0.062, 0.34, 0)
        s.box(0, 0.0, 0.17, 0.50, 0.012, 0.34, 0)
        return s

    def fruits(self):
        """One mesh for each kind: round, or longer, with the dimple where it hung."""
        out = []
        for n, color in enumerate(FRUITS):
            m = Matter(f'fruit {n}')
            who = m.node('ObjectInfo').outputs['Random']
            m.give(Base_Color=m.mixed(m.between(m.math('ADD', m.noise(5, 5), m.math('MULTIPLY', who, 0.3)), 0.45, 0.85), color, tuple(c * 0.55 for c in color)), Roughness=0.32, Coat_Weight=0.2, Coat_Roughness=0.2, Subsurface_Weight=0.0)
            m.bumps(m.noise(120, 2), 0.15, 0.002)
            long = (1.0, 0.95, 1.25, 0.95, 0.95, 1.4)[n]
            many, rings = 20, 12
            points = [(0.0555 * math.sin(a) * math.cos(b), 0.0555 * math.sin(a) * math.sin(b), 0.0555 * long * (math.cos(a) - 0.10 * math.exp(-(a / 0.35) ** 2))) for a in np.linspace(0.02, math.pi - 0.02, rings) for b in np.linspace(0, 2 * math.pi, many, endpoint=False)]
            faces = [(r * many + k, (r + 1) * many + k, (r + 1) * many + (k + 1) % many, r * many + (k + 1) % many) for r in range(rings - 1) for k in range(many)]
            mesh = bpy.data.meshes.new(f'fruit {n}')
            mesh.from_pydata(points, [], faces)
            mesh.materials.append(m.it)
            mesh.polygons.foreach_set('use_smooth', [True] * len(faces))
            out.append(mesh)
        return out

    def good(self, name, i, x, y, z, turn=0.0, size=1.0, lean=0.0):
        """Something that is sold, on a stall."""
        px, pz = on(i, x, z)
        return placed(name, px, pz, y, stand(i)[2] + turn, size, lean)

    def boxes(self, i, chance, places, first):
        """Boxes of fruit, each heaped as whoever sells it heaps it: one more row where two leave a hollow."""
        for k, x in enumerate(places):
            kind = (first + 2 * k) % len(self.fruit)
            self.put(self.crate_meshes[k % 3], i, x, 0.90, 0.24, float(chance.uniform(-4, 4)))
            for rows, columns, high in ((3, 4, 0.957), (2, 3, 1.034), (1, 2, 1.111)):
                for a in range(rows):
                    for b in range(columns):
                        fx, fz = x + (b - (columns - 1) / 2) * 0.114 + float(chance.normal(0, 0.004)), 0.24 + (a - (rows - 1) / 2) * 0.106 + float(chance.normal(0, 0.004))
                        one = self.put(self.fruit[kind], i, fx, high + float(chance.normal(0, 0.003)), fz)
                        one.rotation_euler = (*(float(v) for v in chance.uniform(-0.6, 0.6, 2)), float(chance.uniform(0, 6.28)))

    def fill(self, i, chance, what):
        if what == 'fruit':
            self.boxes(i, chance, (-0.80, -0.26, 0.28, 0.82), i)
        if what == 'fruit, half':
            self.boxes(i, chance, (-0.84, -0.30), i)
        if what == 'bread':
            for x, z, size in ((-0.76, 0.26, 0.80), (-0.18, 0.14, 0.86), (0.80, 0.18, 0.80)):
                self.good('bread', i, x, 0.90, z, float(chance.uniform(0, 360)), size)
        if what == 'pots':
            for x, z, size in ((-0.86, 0.30, 0.62), (-0.36, 0.20, 0.78), (0.22, 0.32, 0.55), (0.76, 0.22, 0.70)):
                self.good('pot', i, x, 0.90, z, float(chance.uniform(0, 360)), size)
            for x, size in ((-0.9, 0.9), (0.55, 1.05)):
                self.good('pot', i, x, 0.0, 1.05, float(chance.uniform(0, 360)), size)
        if what == 'pot, one':
            for x, z, size, turn in ((-0.84, 0.22, 0.50, 120), (-0.03, -0.06, 0.70, 14), (0.80, 0.20, 0.55, 250)):
                self.good('pot', i, x, 0.90, z, turn, size)
        if what == 'guitars':
            for x, turn in ((-0.62, 4), (0.02, -3), (0.64, 2)):
                self.good('guitar', i, x, 1.02, -0.26, turn, 0.98)
            self.good('stool', i, 0.60, 0.0, 1.10, 30)
        if what == 'cloths':
            self.good('cloths', i, 0.0, 2.02, -0.20)
            self.good('cloths', i, 0.10, 1.72, 0.10, 0.0, 0.88)

    def stall(self, i, chance, what):
        self.put(self.frames[i % 3], i)
        cover = awning(self.cloths[i % len(self.cloths)], i)
        px, pz = on(i, 0, 0)
        cover.location, cover.rotation_euler = place((px, 0, pz)), (0, 0, math.radians(stand(i)[2]))
        if not hasattr(self, 'crate_meshes'):
            self.crate_meshes = [s.mesh(f'crate {n}', [self.wood.it]) for n, s in enumerate(self.crates)]
        self.fill(i, chance, what)
        if i % 3 == 0 and what != 'empty':
            self.good('hat', i, -1.12, 1.62, 0.72, 90, 1.0, -78)
        self.lamps[i] = self.bulb(f'{i}', i, self.hung.get(i, 0.0), 1.98, 0.30, BULB)

    def bulb(self, name, i, x, y, z, power):
        """A bulb that hangs in a stall, and the light it gives: its lamp, its glass, and how strong it is when it is on."""
        glow = Matter(f'bulb {name}')
        glow.give(Base_Color=(0, 0, 0), Emission_Color=(1.0, 0.62, 0.26), Emission_Strength=glow.dial('lit', GLOW))
        bx, bz = on(i, x, z)
        glass = turned([(0.0, 0.0), (0.018, 0.004), (0.030, 0.022), (0.032, 0.040), (0.024, 0.062), (0.012, 0.080), (0.012, 0.095), (0.0, 0.096)], glow, (bx, y, bz), 24)
        glass.visible_shadow = False
        light = bpy.data.lights.new(f'lamp {name}', 'POINT')
        light.energy, light.color, light.shadow_soft_size = power, (1.0, 0.61, 0.27), 0.05
        lamp = bpy.data.objects.new(f'lamp {name}', light)
        lamp.location = place((bx, y - 0.02, bz))
        bpy.context.scene.collection.objects.link(lamp)
        self.shining += [lamp, glass]
        return light, glow, power

    def spared(self, *slabs):
        """No bulb shows itself in what is read."""
        for thing in self.shining:
            for slab in slabs:
                slab.spared(thing)

    def lit(self, i, level):
        """How much a stall's bulb is on; `i` can be a bulb too."""
        light, glow, power = self.lamps[i] if isinstance(i, int) else i
        light.energy = power * level
        glow.dials['lit'].outputs[0].default_value = GLOW * level

    def flags(self, pairs):
        made = []
        for color in FLAGS:
            m = Matter('flag')
            m.give(Base_Color=color, Roughness=0.85)
            through, blend = m.node('BsdfTranslucent'), m.node('MixShader')
            through.inputs['Color'].default_value = (*color, 1)
            m.link(m.main.outputs[0], blend.inputs[1]).link(through.outputs[0], blend.inputs[2])
            m.link(blend.outputs[0], m.tree.nodes['Material Output'].inputs['Surface'])
            made.append(m.it)
        rope = Matter('rope')
        rope.give(Base_Color=(0.10, 0.08, 0.06), Roughness=0.9)
        points, faces, kinds = [], [], []
        for line in range(pairs // 2 + 1):
            z = FIRST + 1.2 - line * APART * 1.7
            a, b = np.array((-WALL, 4.75, z + 0.9 * (-1) ** line)), np.array((WALL, 4.75, z - 0.9 * (-1) ** line))
            way = [a + (b - a) * t - np.array((0, 0.75 * (1 - (2 * t - 1) ** 2), 0)) for t in np.linspace(0, 1, 60)]
            curve = bpy.data.curves.new('rope', 'CURVE')
            curve.dimensions, curve.bevel_depth = '3D', 0.006
            spline = curve.splines.new('POLY')
            spline.points.add(len(way) - 1)
            for point, (x, y, zz) in zip(spline.points, way):
                point.co = (x, -zz, y, 1)
            curve.materials.append(rope.it)
            bpy.context.scene.collection.objects.link(bpy.data.objects.new('rope', curve))
            for k in range(2, 57, 4):
                p, q = way[k], way[k + 3]
                low = (p + q) / 2 - np.array((0, 0.42, 0)) + np.array((0, 0, 0.05 * math.sin(k * 1.7 + line)))
                start = len(points)
                points += [(v[0], -v[2], v[1]) for v in (p, q, low)]
                faces.append((start, start + 1, start + 2))
                kinds.append((k // 4 + line) % len(made))
        mesh_of('flags', np.array(points), np.array(faces), made, kinds=kinds, flat=True)
