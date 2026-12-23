"""The city of glass: a square of polished obsidian with a phone as tall as a door for each district, in four rows that a tall picture
holds whole when it is seen from above; its name in gold at its foot, and streets of gold laid in the ground. In front of all of them
stands one more: ours."""
import math

import bpy
import numpy as np
from mathutils import Vector

from glass import Slab, night, obsidian, polished_gold, words
from stuff import Matter, lamp, mesh_of, place

# How many phones each row has, from the front to the back, and how far from one to the next.
ROWS = ((3, 1.80), (4, 1.80), (4, 2.02), (5, 1.94))
FIRST, STEP = -6.0, 5.0
# The outer ones look a little towards the middle: degrees for each unit aside.
TURN = 5.0
# Where a row's street runs, in front of its phones.
AHEAD = 1.12
FAINT, LIT = 0.05, 0.75


def spot(row, column):
    many, wide = ROWS[row]
    x = (column - (many - 1) / 2) * wide
    return x, FIRST - row * STEP, -x * TURN


def order():
    """The way through the city: along the first row to the right, back along the second, and so on, as one walks it."""
    return [(row, column) for row, (many, _) in enumerate(ROWS) for column in (range(many) if row % 2 == 0 else reversed(range(many)))]


def where(i):
    """Where the phone of the district number `i` stands: its middle, and how it is turned."""
    return spot(*order()[i])


def inlay(points, wide, matter, name='inlay'):
    """Gold laid in the stone: a flat band along a line."""
    corners, faces = [], []
    for (x0, z0), (x1, z1) in zip(points, points[1:]):
        far = math.hypot(x1 - x0, z1 - z0)
        ax, az = (x1 - x0) / far * wide / 2, (z1 - z0) / far * wide / 2
        sx, sz = -az, ax
        start = len(corners)
        corners += [(x0 - ax + sx, -(z0 - az + sz), 0.0012), (x0 - ax - sx, -(z0 - az - sz), 0.0012), (x1 + ax - sx, -(z1 + az - sz), 0.0012), (x1 + ax + sx, -(z1 + az + sz), 0.0012)]
        faces.append((start, start + 1, start + 2, start + 3))
    return mesh_of(name, np.array(corners, float), np.array(faces), [matter], flat=True)


class City:
    def __init__(self, names, font):
        """`names` are the districts, in the order they are met: (what the film calls it, what is written at its foot)."""
        Slab.kept.clear()
        night(high=(0.016, 0.022, 0.036))
        obsidian()
        letters_gold = polished_gold('letters', 0.20)
        letters_gold.give(Emission_Color=(1.0, 0.58, 0.18), Emission_Strength=letters_gold.dial('lit', 0.16))
        self.gold = letters_gold
        self.slabs, self.names, self.keys = {}, {}, [key for key, _ in names]
        self.slabs['ours'] = Slab('ours')
        self.slabs['ours'].stand(0, 0)
        for i, (key, name) in enumerate(names):
            x, z, turn = where(i)
            slab = self.slabs[key] = Slab(key)
            slab.stand(x, z, turn)
            angle = math.radians(turn)
            letters = self.names[key] = words(name, font, 0.215, 0.04, letters_gold.it, bevel=0.0024)
            ahead = 0.60
            letters.location = place((x + math.sin(angle) * ahead, 0.012, z + math.cos(angle) * ahead))
            letters.rotation_euler = (math.radians(90), 0, angle)
        self.lay_streets()
        # The lamps go with whoever looks: what shines slides over the glass as one walks.
        self.lamps = [
            (lamp('key', (0, 0, 0), (0, 0, 1), (2.4, 0.8), 150, (1.0, 0.86, 0.68)), (-3.0, 4.2, 1.2), (0.2, 1.1, -3.4)),
            (lamp('rear', (0, 0, 0), (0, 0, 1), (5.0, 0.35), 130, (1.0, 0.82, 0.58)), (1.6, 3.9, -8.6), (0, 1.0, -3.8)),
            (lamp('cool', (0, 0, 0), (0, 0, 1), (0.4, 2.8), 40, (0.56, 0.76, 1.0)), (3.9, 1.7, -1.8), (0, 1.1, -4.0)),
        ]
        # They light the gold, the ground and the edges, but they are not mirrored in the screens: those have a light of their own.
        screens = bpy.data.collections.new('screens')
        for slab in self.slabs.values():
            screens.objects.link(slab.parts[1])
        for member in screens.collection_objects:
            member.light_linking.link_state = 'EXCLUDE'
        for light, *_ in self.lamps:
            light.light_linking.receiver_collection = screens

    def lay_streets(self):
        """From ours to the first row, along each row, and from each row to the next one through a gap between its phones."""
        m = self.street = Matter('street')
        away = m.node('SeparateXYZ')
        m.link(m.node('NewGeometry').outputs['Position'], away.inputs[0])
        lit = m.between(m.math('SUBTRACT', m.dial('reach', 99.0), away.outputs['Y']), 0.0, 1.6)
        m.give(Base_Color=(0.94, 0.66, 0.26), Metallic=1.0, Roughness=0.24, Emission_Color=(1.0, 0.50, 0.12), Emission_Strength=m.math('ADD', m.math('MULTIPLY', lit, LIT), FAINT))
        wide = 0.013
        lines = [FIRST - row * STEP + AHEAD for row in range(len(ROWS))]
        for side in (-1, 1):
            inlay([(side * 0.50, 2.2), (side * 0.50, 0.5), (side * 0.9, lines[0])], wide, m.it)
        for (many, apart), z in zip(ROWS, lines):
            half = (many - 1) / 2 * apart
            inlay([(-half - 0.5, z), (half + 0.5, z)], wide, m.it)
            for column in range(many):
                x = (column - (many - 1) / 2) * apart
                inlay([(x - 0.44, z), (x - 0.44, z - AHEAD + 0.1)], wide, m.it)
                inlay([(x + 0.44, z), (x + 0.44, z - AHEAD + 0.1)], wide, m.it)
        for row, xs in enumerate(((-0.9, 0.9), (0.0,), (-2.02, 2.02))):
            for x in xs:
                inlay([(x, lines[row]), (x, lines[row + 1])], wide, m.it)

    def reach(self, far):
        """How far into the city the streets are lit: from in front of ours (-3) to the last row (24)."""
        self.street.dials['reach'].outputs[0].default_value = far

    def light(self, key, level):
        self.slabs[key].light(level)

    def follow(self, view):
        """Hangs the lamps around where the camera is, turned as it is turned."""
        (x, y, z), (tx, _, tz) = view['from'], view['to']
        turn = math.atan2(-(tx - x), -(tz - z))
        c, s = math.cos(turn), math.sin(turn)
        for light, at, to in self.lamps:
            here, aim = [(x + c * px + s * pz, py, z - s * px + c * pz) for px, py, pz in (at, to)]
            light.location = place(here)
            light.rotation_euler = (place(aim) - Vector(light.location)).to_track_quat('-Z', 'Y').to_euler()
