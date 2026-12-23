"""The corridor of a house: a floor of cement tiles, a wall of lime painted in two colours, and a window behind us with its bars. The sun
comes in through it and crosses the wall, one day after another. In metres; the wall is at z = 0 and we look at it from +z."""
import math

import bpy
import numpy as np

from goods import box, placed, turned, wood
from stuff import Matter, lamp, mesh_of, place

# The window behind us: its middle, how wide and how high, and how far from the wall it is.
WINDOW = {'x': 0.0, 'y': 1.75, 'wide': 1.45, 'high': 1.60, 'far': 5.0}

# What comes from the open sky, in watts: through the door on the right, and from the yard on the left.
FILL, BACK = 34, 20


def tiled():
    """Cement tiles, twenty centimetres each, as they were pressed one by one: a star in the middle, a quarter of a flower in each corner."""
    m = Matter('tiles')
    apart = m.node('SeparateXYZ')
    m.link(m.node('TexCoord').outputs['Object'], apart.inputs[0])

    def across(axis):
        """From the middle of a tile to its edge: 0 to 1."""
        return m.math('MULTIPLY', m.math('ABSOLUTE', m.math('SUBTRACT', m.math('FRACT', m.math('MULTIPLY', apart.outputs[axis], 5.0)), 0.5)), 2.0)
    u, v = across('X'), across('Y')
    corner = m.math('SQRT', m.math('ADD', m.math('POWER', m.math('SUBTRACT', 1.0, u), 2.0), m.math('POWER', m.math('SUBTRACT', 1.0, v), 2.0)))
    star = m.math('MINIMUM', m.math('ADD', u, v), m.math('MULTIPLY', m.math('MAXIMUM', u, v), 1.42))
    edge = lambda value, at: m.between(value, at - 0.012, at + 0.012, 1.0, 0.0)
    worn = m.between(m.noise(1.1, 6), 0.35, 0.75)
    cream, red, blue = (0.56, 0.47, 0.34), (0.30, 0.052, 0.030), (0.040, 0.090, 0.115)
    color = m.mixed(edge(corner, 0.56), cream, blue)
    color = m.mixed(edge(corner, 0.46), color, cream)
    color = m.mixed(edge(corner, 0.34), color, red)
    color = m.mixed(edge(star, 0.62), color, red)
    color = m.mixed(edge(star, 0.46), color, cream)
    color = m.mixed(edge(star, 0.24), color, blue)
    joint = m.between(m.math('MAXIMUM', u, v), 0.975, 0.99)
    each = m.node('TexWhiteNoise', noise_dimensions='2D')
    whole = m.node('CombineXYZ')
    for axis, into in (('X', 0), ('Y', 1)):
        m.link(m.math('FLOOR', m.math('MULTIPLY', apart.outputs[axis], 5.0)), whole.inputs[into])
    m.link(whole.outputs[0], each.inputs['Vector'])
    color = m.mixed(m.math('MULTIPLY', each.outputs['Value'], 0.16), color, (0.20, 0.16, 0.12))
    m.give(Base_Color=m.mixed(joint, m.mixed(m.math('MULTIPLY', worn, 0.30), color, (0.34, 0.29, 0.22)), (0.10, 0.085, 0.065)), Roughness=m.math('ADD', m.between(worn, 0, 1, 0.16, 0.36), m.math('MULTIPLY', joint, 0.4)), IOR=1.5)
    m.bumps(m.math('SUBTRACT', m.math('MULTIPLY', m.noise(14, 4), 0.15), joint), 0.35, 0.0025)
    return m


def lime():
    """Lime over adobe, painted: dark below, where hands and chairs touch it, and light above, with a line between them."""
    m = Matter('lime')
    tall = m.node('SeparateXYZ')
    m.link(m.node('TexCoord').outputs['Object'], tall.inputs[0])
    hand = m.math('ADD', tall.outputs['Z'], m.math('MULTIPLY', m.math('SUBTRACT', m.noise(3.0, 4), 0.5), 0.012))
    old, spots = m.between(m.noise(0.9, 8, rough=0.62), 0.34, 0.72), m.between(m.noise(2.6, 9, rough=0.7), 0.60, 0.72)
    above, below = m.mixed(old, (0.74, 0.58, 0.36), (0.60, 0.42, 0.22)), m.mixed(old, (0.050, 0.155, 0.165), (0.030, 0.098, 0.112))
    color = m.mixed(m.between(hand, 1.055, 1.060), below, (0.30, 0.055, 0.032))
    color = m.mixed(m.between(hand, 1.095, 1.100), color, above)
    m.give(Base_Color=m.mixed(m.math('MULTIPLY', spots, 0.55), color, (0.62, 0.55, 0.44)), Roughness=0.88)
    m.bumps(m.math('ADD', m.noise(3.4, 8), m.math('MULTIPLY', spots, -0.5)), 0.42, 0.012)
    return m


class Room:
    def __init__(self):
        scene = bpy.context.scene
        world = bpy.data.worlds.new('day')
        scene.world, world.use_nodes = world, True
        self.sky = world.node_tree.nodes['Background']
        floor, wall, beam, dark = tiled(), lime(), wood('beam', (0.20, 0.105, 0.050), (0.085, 0.042, 0.020), (1, 1, 9)), Matter('dark')
        dark.give(Base_Color=(0.10, 0.075, 0.05), Roughness=0.9)
        mesh_of('floor', np.array([(-6, 0, 0), (6, 0, 0), (6, -9.5, 0), (-6, -9.5, 0)], float), np.array([(0, 3, 2, 1)]), [floor.it], flat=True)
        mesh_of('wall', np.array([(-6, 0, 0), (6, 0, 0), (6, 0, 4), (-6, 0, 4)], float), np.array([(0, 1, 2, 3)]), [wall.it], flat=True)
        box((0, 0.055, 0.010), (12, 0.11, 0.022), dark, 0.004)
        # The roof: beams and boards, high up, only for what it does to the light.
        for k in range(13):
            box((-4.8 + 0.8 * k, 3.25, 2.6), (0.12, 0.16, 5.4), beam, 0.01)
        mesh_of('boards', np.array([(-6, 0, 3.36), (6, 0, 3.36), (6, -5.2, 3.36), (-6, -5.2, 3.36)], float), np.array([(0, 1, 2, 3)]), [dark.it], flat=True)
        # The wall behind us, with the hole of the window: the sun only comes in through it.
        x, y, w, h, far = (WINDOW[key] for key in ('x', 'y', 'wide', 'high', 'far'))
        a, b, c, d = x - w / 2, x + w / 2, y - h / 2, y + h / 2
        sides = [(-6, a, 0, 4), (b, 6, 0, 4), (a, b, 0, c), (a, b, d, 4)]
        points = np.array([p for l, r, low, high in sides for p in ((l, -far, low), (r, -far, low), (r, -far, high), (l, -far, high))], float)
        mesh_of('behind', points, np.array([[4 * i + k for k in range(4)] for i in range(4)]), [dark.it], flat=True)
        for k in range(7):
            rod = turned([(0.0, c - 0.02), (0.016, c - 0.02), (0.016, y - 0.30), (0.026, y - 0.24), (0.014, y - 0.18), (0.030, y), (0.014, y + 0.18), (0.026, y + 0.24), (0.016, y + 0.30), (0.016, d + 0.02), (0.0, d + 0.02)], beam, (a + (k + 0.5) * w / 7, 0, far), 20)
            rod.name = f'bar {k}'
        for high in (c, y, d):
            box((x, high, far), (w + 0.1, 0.05, 0.06), beam, 0.006)
        self.sun = bpy.data.lights.new('sun', 'SUN')
        self.sun.angle = math.radians(0.6)
        self.ray = bpy.data.objects.new('sun', self.sun)
        self.ray.rotation_mode = 'QUATERNION'
        scene.collection.objects.link(self.ray)
        self.fill = lamp('sky through the door', place((3.4, 2.3, 2.9)), place((-0.4, 0.9, 0)), (1.6, 2.2), FILL, (0.80, 0.88, 1.0))
        self.back = lamp('from the yard', place((-3.2, 1.9, 3.2)), place((0.3, 0.7, 0)), (1.4, 1.8), BACK, (1.0, 0.86, 0.68))
        self.day(0.62)

    def day(self, part):
        """Where the sun is: 0 as it rises, 1 as it goes down. Its light goes along the wall from one side to the other, low, high and low again."""
        from mathutils import Vector
        part = max(0.0, min(1.0, part))
        noon = math.sin(math.pi * part)
        # What is lit is found from the window: the middle of the patch, on the wall or on the floor below it.
        aim = Vector((-2.9 + 5.8 * part, 0.0, 1.55 - 1.15 * noon))
        window = Vector((WINDOW['x'], -WINDOW['far'], WINDOW['y']))
        self.ray.rotation_quaternion = (aim - window).to_track_quat('-Z', 'Y')
        up = min(1.0, noon * 2.2)
        self.sun.energy = 11 * up
        self.sun.color = (1.0, 0.60 + 0.30 * noon, 0.28 + 0.52 * noon)
        self.sky.inputs[0].default_value = (0.30 + 0.30 * noon, 0.36 + 0.30 * noon, 0.52 + 0.18 * noon, 1)
        self.sky.inputs[1].default_value = 0.05 + 0.20 * up
        for light, most in ((self.fill, FILL), (self.back, BACK)):
            light.data.energy = most * (0.10 + 0.90 * up)
