"""The church where the street of the market ends: ochre and white, two towers with their bells, a gable that curves, and its door open.
It is nobody's church in particular, and like many between Granada and Antigua. In metres; its front is at `z`, and it looks at us."""
import math

import bpy
import numpy as np

from goods import turned
from stuff import Matter, mesh_of, place
from town import Shape

WALL, TRIM, FOOT, HOLLOW, ROOF, WOOD = range(6)
# How strong its lamps are, in watts of light: the one of the square, each lantern, and what burns inside.
SQUARE, LANTERN, INSIDE = 74, 11, 16
DOOR, SPRING = 0.80, 1.98


def matters():
    wall, trim, foot, hollow, roof, wood = (Matter(name) for name in ('ochre', 'white', 'plinth', 'hollow', 'dome', 'leaf'))
    # Lime that many winters have washed: paler where it was painted last, darker where the water runs.
    tall = wall.node('SeparateXYZ')
    wall.link(wall.node('TexCoord').outputs['Object'], tall.inputs[0])
    washed = wall.between(wall.noise(0.9, 9, rough=0.62), 0.34, 0.70)
    runs = wall.between(wall.noise(2.6, 7, (3.2, 3.2, 0.16), 0.6), 0.52, 0.74)
    low = wall.between(tall.outputs['Z'], 0.4, 2.2, 1.0, 0.0)
    ochre = wall.mixed(washed, (0.630, 0.305, 0.052), (0.735, 0.425, 0.110))
    stained = wall.mixed(wall.math('MULTIPLY', runs, 0.42), ochre, (0.36, 0.20, 0.075))
    wall.give(Base_Color=wall.mixed(wall.math('MULTIPLY', low, 0.30), stained, (0.34, 0.21, 0.11)), Roughness=0.92)
    wall.bumps(wall.math('ADD', wall.noise(6, 9), wall.math('MULTIPLY', washed, 0.6)), 0.35, 0.014)
    trim.give(Base_Color=trim.mixed(trim.math('MULTIPLY', trim.between(trim.noise(2.2, 8, rough=0.62), 0.42, 0.74), 0.7), (0.74, 0.69, 0.60), (0.46, 0.39, 0.30)), Roughness=0.9)
    trim.bumps(trim.noise(9, 8), 0.25, 0.008)
    foot.give(Base_Color=foot.mixed(foot.noise(2.2, 8), (0.20, 0.145, 0.11), (0.33, 0.26, 0.20)), Roughness=0.85)
    foot.bumps(foot.noise(8, 9), 0.4, 0.012)
    hollow.give(Base_Color=(0.030, 0.022, 0.018), Roughness=0.8)
    roof.give(Base_Color=roof.mixed(roof.between(roof.noise(3.4, 8), 0.35, 0.7), (0.34, 0.090, 0.040), (0.20, 0.060, 0.032)), Roughness=0.7)
    roof.bumps(roof.noise(12, 6), 0.4, 0.012)
    wood.give(Base_Color=wood.mixed(wood.noise(3, 8, (7, 7, 0.7)), (0.115, 0.050, 0.020), (0.060, 0.026, 0.011)), Roughness=0.5)
    return [m.it for m in (wall, trim, foot, hollow, roof, wood)]


def arch(half, spring, foot=0.0, many=22):
    """Up one side, over, and down the other."""
    return [(-half, foot), (-half, spring)] + [(-half * math.cos(a), spring + half * math.sin(a)) for a in np.linspace(0, math.pi, many)[1:-1]] + [(half, spring), (half, foot)]


def strip(shape, way, wide, z, deep, kind, out=None):
    """A band along a way on the wall, standing out of it: `wide` to its left."""
    way = np.array(way, float)
    along = np.gradient(way, axis=0)
    along /= np.linalg.norm(along, axis=1)[:, None]
    side = np.stack([-along[:, 1], along[:, 0]], 1) if out is None else np.array(out, float)
    outer = way + side * wide
    many = len(way)
    points = [(*p, z) for p in way] + [(*p, z) for p in outer] + [(*p, z - deep) for p in way] + [(*p, z - deep) for p in outer]
    faces = []
    for i in range(many - 1):
        a, b, c, d = i, i + 1, many + i, many + i + 1
        faces += [(a, b, d, c), (c, d, d + 2 * many, c + 2 * many), (b, a, a + 2 * many, b + 2 * many)]
    shape.add(points, faces, kind)


def opening(shape, x, half, spring, foot, top, wide, z, deep, kind):
    """A piece of wall with a round-headed hole in it, and how thick it is."""
    way = [(x + a, b) for a, b in arch(half, spring, foot)]
    points, faces = [], []
    for (a, b), (c, d) in zip(way[1:-1], way[2:-1]):
        start = len(points)
        points += [(a, b, z), (c, d, z), (c, top, z), (a, top, z)]
        faces.append((start, start + 1, start + 2, start + 3))
    for low, high in ((x - wide / 2, x - half), (x + half, x + wide / 2)):
        start = len(points)
        points += [(low, foot, z), (high, foot, z), (high, top, z), (low, top, z)]
        faces.append((start, start + 1, start + 2, start + 3))
    for (a, b), (c, d) in zip(way, way[1:]):
        start = len(points)
        points += [(a, b, z), (a, b, z - deep), (c, d, z - deep), (c, d, z)]
        faces.append((start, start + 1, start + 2, start + 3))
    shape.add(points, faces, kind)


def blind(shape, x, half, spring, foot, z, frame):
    """A window that is dark: its hollow, and the white around it."""
    way = [(x + a, b) for a, b in arch(half, spring, foot)]
    shape.add([(a, b, z + 0.004) for a, b in way], [tuple(range(len(way)))], HOLLOW)
    strip(shape, way, frame, z + 0.05, 0.05, TRIM)
    shape.box(x, foot - 0.09, z + 0.10, 2 * half + 2 * frame + 0.08, 0.09, 0.10, TRIM)


GABLE = ((1.75, 4.74), (1.74, 4.95), (1.62, 5.12), (1.42, 5.20), (1.26, 5.28), (1.17, 5.46), (1.08, 5.70), (0.90, 5.90), (0.66, 6.00), (0.50, 6.08), (0.42, 6.24), (0.32, 6.44), (0.16, 6.56), (0.0, 6.60))


class Church:
    def __init__(self, z):
        s = Shape()
        # The middle: its front with the door, two pilasters, and the gable over the cornice.
        opening(s, 0.0, DOOR, SPRING, 0.0, 4.6, 3.6, z, 0.55, WALL)
        strip(s, arch(DOOR, SPRING), 0.17, z + 0.08, 0.08, TRIM)
        s.box(0, SPRING + DOOR + 0.02, z + 0.12, 0.26, 0.34, 0.12, TRIM)
        for side in (-1, 1):
            s.box(side * 1.42, 0.50, z + 0.10, 0.26, 3.86, 0.10, TRIM)
            s.box(side * 1.42, 4.20, z + 0.14, 0.36, 0.16, 0.14, TRIM)
            s.box(side * 1.38, 0.0, z + 0.13, 0.78, 0.50, 0.13, FOOT)
        for low, high, out in ((4.42, 0.12, 0.16), (4.54, 0.10, 0.24), (4.64, 0.12, 0.32)):
            s.box(0, low, z + out, 3.5 + out, high, out + 0.4, TRIM)
        blind(s, 0.0, 0.26, 3.72, 3.42, z, 0.09)
        half = [*GABLE]
        whole = half + [(-x, y) for x, y in half[-2::-1]]
        s.add([(x, y, z) for x, y in whole], [tuple(range(len(whole)))], WALL)
        s.add([(x, y, z - 0.4) for x, y in whole], [tuple(reversed(range(len(whole))))], WALL)
        strip(s, whole, -0.11, z + 0.07, 0.47, TRIM)
        round_ = [(0.30 * math.cos(a), 5.52 + 0.30 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 40)]
        s.add([(x, y, z + 0.004) for x, y in round_[:-1]], [tuple(range(39))], HOLLOW)
        strip(s, round_, 0.10, z + 0.05, 0.05, TRIM, [(math.cos(a), math.sin(a)) for a in np.linspace(0, 2 * math.pi, 40)])
        # Steps, and the nave behind, for whoever looks from above.
        s.box(0, 0.0, z + 1.00, 4.3, 0.13, 1.0, FOOT)
        s.box(0, 0.13, z + 0.62, 3.9, 0.13, 0.62, FOOT)
        s.box(0, 4.30, z - 0.55, 6.6, 0.30, 11.0, ROOF)
        for side in (-1, 1):
            s.box(side * 3.2, 0, z - 0.55, 0.3, 4.4, 11.0, WALL)
        for side in (-1, 1):
            self.tower(s, side * 2.75, z)
        # What one sees through the door: the side walls, the floor and the end of the nave, and its two leaves folded in.
        a, b, c, d, e = -2.2, 2.2, 0.26, 3.6, 7.5
        s.add([(a, c, z - 0.55), (b, c, z - 0.55), (b, c, z - e), (a, c, z - e), (a, d, z - 0.55), (b, d, z - 0.55), (b, d, z - e), (a, d, z - e)], [(0, 1, 2, 3), (0, 3, 7, 4), (1, 5, 6, 2), (3, 2, 6, 7), (4, 7, 6, 5)], WALL)
        s.box(0, 0.0, z, 2 * DOOR, 0.26, 0.55, FOOT)
        for side in (-1, 1):
            x, far = side * (DOOR - 0.01), side * (DOOR - 0.16)
            s.add([(x, 0.27, z - 0.40), (far, 0.27, z - 1.14), (far, 2.36, z - 1.14), (x, 2.36, z - 0.40)], [(0, 1, 2, 3)], WOOD)
        thing = bpy.data.objects.new('church', s.mesh('church', matters()))
        bpy.context.scene.collection.objects.link(thing)
        self.bells(z)
        self.lights(z)

    @staticmethod
    def tower(s, x, z):
        front = z + 0.35
        s.box(x, 0, front, 2.0, 6.0, 2.0, WALL)
        s.box(x, 0, front + 0.09, 2.18, 0.55, 2.18, FOOT)
        for a in (-1, 1):
            s.box(x + a * 0.89, 0.55, front + 0.06, 0.22, 5.45, 0.06, TRIM)
        for low, high, out in ((2.92, 0.12, 0.13), (3.04, 0.07, 0.20), (5.90, 0.12, 0.14), (6.02, 0.10, 0.22), (7.42, 0.10, 0.12), (7.52, 0.10, 0.20)):
            s.box(x, low, front + out, 2.0 + 2 * out, high, 2.0 + 2 * out, TRIM)
        blind(s, x, 0.30, 4.55, 3.80, front, 0.11)
        blind(s, x, 0.24, 1.95, 1.35, front, 0.09)
        # The belfry: open on its four sides, with an arch in each.
        for back in (0.0, -1.62):
            opening(s, x, 0.50, 6.86, 6.12, 7.42, 1.80, front - 0.10 + back, 0.18, WALL)
        for a in (-1, 1):
            for b in (0, 1):
                s.box(x + a * 0.78, 6.12, front - 0.12 - b * 1.44, 0.28, 1.30, 0.28, WALL)

    @staticmethod
    def bells(z):
        bronze, iron, tile = Matter('bronze'), Matter('iron'), Matter('tile')
        bronze.give(Base_Color=bronze.mixed(bronze.between(bronze.noise(7, 6), 0.4, 0.7), (0.30, 0.175, 0.055), (0.10, 0.13, 0.085)), Metallic=1.0, Roughness=0.42)
        iron.give(Base_Color=(0.03, 0.028, 0.026), Metallic=0.6, Roughness=0.5)
        tile.give(Base_Color=tile.mixed(tile.between(tile.noise(2.4, 8), 0.35, 0.7), (0.36, 0.095, 0.040), (0.22, 0.060, 0.030)), Roughness=0.62)
        tile.bumps(tile.noise(14, 5), 0.3, 0.010)
        cross = Shape()
        for x, foot in ((-2.75, 9.02), (2.75, 9.02), (0.0, 6.66)):
            cross.box(x, foot, z - 0.10 if x == 0 else z - 0.60, 0.055, 0.62, 0.055, 0)
            cross.box(x, foot + 0.34, z - 0.10 if x == 0 else z - 0.60, 0.36, 0.055, 0.055, 0)
        bpy.context.scene.collection.objects.link(bpy.data.objects.new('crosses', cross.mesh('crosses', [iron.it])))
        for side in (-1, 1):
            middle = (side * 2.75, 0.0, z - 0.64)
            turned([(0.0, 6.98), (0.06, 6.98), (0.13, 6.94), (0.17, 6.84), (0.20, 6.66), (0.26, 6.50), (0.34, 6.42), (0.32, 6.41), (0.25, 6.48), (0.0, 6.60)], bronze, middle, 48)
            turned([(1.06, 7.62), (1.05, 7.80), (0.98, 8.10), (0.80, 8.42), (0.52, 8.66), (0.26, 8.78), (0.24, 8.80), (0.24, 8.96), (0.30, 8.98), (0.20, 9.06), (0.05, 9.12), (0.0, 9.12)], tile, middle, 64)

    def lights(self, z):
        self.lamps = []
        for name, x, y, ahead, power, color in (('square', 0.0, 3.5, 2.3, SQUARE, (1.0, 0.70, 0.40)), ('left lantern', -1.10, 2.42, 0.36, LANTERN, (1.0, 0.60, 0.26)), ('right lantern', 1.10, 2.42, 0.36, LANTERN, (1.0, 0.60, 0.26)), ('nave', 0.0, 2.7, -3.4, INSIDE, (1.0, 0.56, 0.22))):
            light = bpy.data.lights.new(name, 'POINT')
            light.energy, light.color, light.shadow_soft_size = power, color, 0.12
            lamp = bpy.data.objects.new(name, light)
            lamp.location = place((x, y, z + ahead))
            bpy.context.scene.collection.objects.link(lamp)
            self.lamps.append((light, power))
        self.flame = Matter('flame')
        self.flame.give(Base_Color=(0, 0, 0), Emission_Color=(1.0, 0.56, 0.20), Emission_Strength=self.flame.dial('lit', 26.0))
        cage = Matter('cage')
        cage.give(Base_Color=(0.03, 0.026, 0.022), Metallic=0.7, Roughness=0.4)
        for x in (-1.10, 1.10):
            glass = turned([(0.0, 2.32), (0.045, 2.32), (0.065, 2.50), (0.0, 2.50)], self.flame, (x, 0.0, z + 0.22), 16)
            glass.visible_shadow = False
            turned([(0.10, 2.50), (0.085, 2.54), (0.02, 2.62), (0.0, 2.63)], cage, (x, 0.0, z + 0.22), 16)
            turned([(0.0, 2.28), (0.055, 2.28), (0.055, 2.31), (0.0, 2.31)], cage, (x, 0.0, z + 0.22), 16)
            arm = Shape()
            arm.box(x, 2.60, z + 0.23, 0.025, 0.025, 0.23, 0)
            bpy.context.scene.collection.objects.link(bpy.data.objects.new('arm', arm.mesh('arm', [cage.it])))

    def hour(self, part):
        """By day only the sun; inside a candle or two are left."""
        for light, power in self.lamps:
            light.energy = power * (1 - part * (0.80 if light.name.startswith('nave') else 1.0))
        self.flame.dials['lit'].outputs[0].default_value = 26.0 * (1 - part)
