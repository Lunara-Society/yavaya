"""Central America carved in obsidian, at night, over black water: its real mountains and coasts (the app's own relief, taken out by
relief.mjs), its towns with their lights on, and one line of gold that goes through all of them."""
import json
import math
import os

import bpy
import numpy as np
from mathutils import Vector

from glass import night
from stuff import Matter, lamp, mesh_of, place

WIDTH, PEAK, FINER = 3.0, 0.27, 4
# How long, in parts of the whole wave, each town takes to be fully lit.
SOFT = 0.22
# Real places: how they are called, where they are, and how much light they have, 1 to 10.
TOWNS = (
    ('Ciudad de Guatemala', 14.634, -90.507, 10), ('Quetzaltenango', 14.835, -91.518, 5), ('Cobán', 15.471, -90.371, 3), ('Huehuetenango', 15.319, -91.471, 3), ('Escuintla', 14.305, -90.785, 3), ('Puerto Barrios', 15.727, -88.594, 3), ('Flores', 16.930, -89.892, 2), ('Chiquimula', 14.800, -89.546, 2),
    ('Ciudad de Belice', 17.504, -88.196, 3), ('Belmopán', 17.251, -88.759, 2),
    ('San Salvador', 13.693, -89.218, 9), ('Santa Ana', 13.994, -89.560, 4), ('San Miguel', 13.483, -88.183, 4),
    ('San Pedro Sula', 15.504, -88.025, 8), ('Tegucigalpa', 14.072, -87.192, 9), ('La Ceiba', 15.763, -86.797, 4), ('Choluteca', 13.300, -87.191, 3), ('Comayagua', 14.451, -87.638, 3), ('Juticalpa', 14.667, -86.219, 2),
    ('Managua', 12.136, -86.251, 9), ('León', 12.434, -86.878, 5), ('Masaya', 11.974, -86.094, 4), ('Granada', 11.934, -85.956, 4), ('Estelí', 13.092, -86.354, 3), ('Matagalpa', 12.926, -85.918, 3), ('Bluefields', 12.014, -83.764, 2), ('Chinandega', 12.629, -87.131, 3), ('Rivas', 11.437, -85.827, 2), ('Puerto Cabezas', 14.035, -83.388, 2), ('Juigalpa', 12.106, -85.365, 2),
    ('San José', 9.928, -84.091, 9), ('Liberia', 10.635, -85.438, 3), ('Limón', 9.991, -83.036, 3), ('Puntarenas', 9.976, -84.838, 3), ('San Isidro', 9.373, -83.703, 2), ('Ciudad Quesada', 10.324, -84.428, 2),
    ('Ciudad de Panamá', 8.982, -79.520, 10), ('David', 8.427, -82.431, 4), ('Santiago', 8.100, -80.983, 3), ('Chitré', 7.966, -80.429, 3), ('Colón', 9.359, -79.901, 4), ('Bocas del Toro', 9.340, -82.242, 2),
)
# The two great lakes of Nicaragua and the island in the larger one, which the relief does not have: longitude and latitude around them.
LAKES = (
    ((-85.95, 11.93), (-85.80, 12.07), (-85.60, 12.05), (-85.42, 11.92), (-85.20, 11.75), (-85.02, 11.50), (-84.84, 11.24), (-84.79, 11.13), (-84.93, 11.03), (-85.20, 11.06), (-85.42, 11.13), (-85.62, 11.24), (-85.76, 11.37), (-85.84, 11.52), (-85.90, 11.72)),
    ((-86.62, 12.43), (-86.48, 12.53), (-86.28, 12.50), (-86.12, 12.38), (-86.08, 12.26), (-86.20, 12.17), (-86.36, 12.20), (-86.52, 12.30)),
)
OMETEPE = (-85.585, 11.505, 0.13, 0.075)
# The road that goes through all of them, from north to south.
ROAD = ('Huehuetenango', 'Quetzaltenango', 'Ciudad de Guatemala', 'Santa Ana', 'San Salvador', 'San Miguel', 'Choluteca', 'Estelí', 'Managua', 'Masaya', 'Rivas', 'Liberia', 'Puntarenas', 'San José', 'San Isidro', 'David', 'Santiago', 'Ciudad de Panamá')


class Land:
    def __init__(self, folder):
        told = json.load(open(os.path.join(folder, 'relief.json'), encoding='utf8'))
        self.columns, self.rows, self.told = told['columns'], told['rows'], told
        shape = (self.rows, self.columns)
        self.height = (np.fromfile(os.path.join(folder, 'height.u16'), '<u2').reshape(shape) / 65535.0) ** 1.35 * PEAK
        self.coast = np.fromfile(os.path.join(folder, 'coast.u8'), 'u1').reshape(shape) / 255.0
        self.scale = WIDTH / (self.columns - 1)
        self.deep = (self.rows - 1) * self.scale
        night(high=(0.020, 0.028, 0.046), low=(0.0012, 0.0016, 0.0026))
        self.places = {name: self.at(latitude, longitude) for name, latitude, longitude, _ in TOWNS}
        # When each town's lights come on: from Guatemala to Panama, along the land.
        along = [self.places[name][0] * 0.79 + self.places[name][2] * 0.61 for name, *_ in TOWNS]
        self.turn = {name: (far - min(along)) / (max(along) - min(along)) for (name, *_), far in zip(TOWNS, along)}
        self.carve()
        self.water()
        self.light_up()
        self.lamps = [
            lamp('moon', (-3.2, 1.2, 3.6), (0, 0, 0), (2.4, 1.2), 150, (0.60, 0.74, 1.0)),
            lamp('warm', (3.6, -1.4, 1.5), (0, 0, 0), (0.7, 2.6), 46, (1.0, 0.74, 0.46)),
            lamp('rear', (0.6, 4.2, 1.7), (0, 0, 0.1), (5.0, 0.5), 60, (0.80, 0.86, 1.0)),
        ]
        # The lamps are for the mountains: the water mirrors the towns and the gold, and not them.
        dry = bpy.data.collections.new('water')
        dry.objects.link(self.sea)
        for member in dry.collection_objects:
            member.light_linking.link_state = 'EXCLUDE'
        for light in self.lamps:
            light.light_linking.receiver_collection = dry

    def sampled(self, field, row, column):
        """The value of a field between its points."""
        row, column = np.clip(row, 0, self.rows - 1.001), np.clip(column, 0, self.columns - 1.001)
        i, j = np.floor(row).astype(int), np.floor(column).astype(int)
        v, u = row - i, column - j
        v, u = v * v * (3 - 2 * v), u * u * (3 - 2 * u)
        return (field[i, j] * (1 - u) + field[i, j + 1] * u) * (1 - v) + (field[i + 1, j] * (1 - u) + field[i + 1, j + 1] * u) * v

    def cell(self, latitude, longitude):
        x = (longitude + 180) / 360 * self.told['world']
        y = (1 - math.asinh(math.tan(math.radians(latitude))) / math.pi) / 2 * self.told['world']
        return (x - self.told['left']) / self.told['step'], (y - self.told['top']) / self.told['step']

    def at(self, latitude, longitude):
        """A place on Earth, on our land: x, how high, z."""
        column, row = self.cell(latitude, longitude)
        return column * self.scale - WIDTH / 2, float(self.sampled(self.height, np.array(row), np.array(column))), row * self.scale - self.deep / 2

    def ashore(self, x, z):
        """How far from the water a point is: over a half is land."""
        row, column = np.array((z + self.deep / 2) / self.scale), np.array((x + WIDTH / 2) / self.scale)
        return float(self.with_lakes(self.sampled(self.coast, row, column), row, column))

    def carve(self):
        rows, columns = (self.rows - 1) * FINER + 1, (self.columns - 1) * FINER + 1
        row, column = np.meshgrid(np.arange(rows) / FINER, np.arange(columns) / FINER, indexing='ij')
        high, coast = self.sampled(self.height, row, column), self.sampled(self.coast, row, column)
        # Ridges finer than the map has, where there are mountains.
        chance = np.random.default_rng(5)
        fine = np.zeros_like(high)
        for size, much in ((26, 1.0), (13, 0.55), (6.5, 0.30), (3.2, 0.16)):
            grid = chance.normal(size=(int(rows / size) + 3, int(columns / size) + 3))
            r, c = np.arange(rows) / size, np.arange(columns) / size
            i, j = r.astype(int), c.astype(int)
            v, u = (r - i)[:, None], (c - j)[None, :]
            v, u = v * v * (3 - 2 * v), u * u * (3 - 2 * u)
            layer = (grid[i][:, j] * (1 - u) + grid[i][:, j + 1] * u) * (1 - v) + (grid[i + 1][:, j] * (1 - u) + grid[i + 1][:, j + 1] * u) * v
            fine += (0.5 - np.abs(layer)) * much
        high = high + fine * np.clip(high / PEAK, 0, 1) ** 0.8 * 0.013
        coast = self.with_lakes(coast, row, column)
        shore = np.clip((coast - 0.5) / 0.055, 0, 1)
        # It goes on sinking under the water, so that the sea draws the shore and not the net the land is made of.
        high = np.where(coast >= 0.5, 0.004 * np.clip((coast - 0.5) / 0.02, 0, 1) + high * shore, (coast - 0.5) * 0.25)
        x, z = column * self.scale - WIDTH / 2, row * self.scale - self.deep / 2
        keep = coast > 0.40
        number = np.full(keep.shape, -1)
        number[keep] = np.arange(keep.sum())
        a, b, c, d = number[:-1, :-1], number[:-1, 1:], number[1:, 1:], number[1:, :-1]
        whole = (a >= 0) & (b >= 0) & (c >= 0) & (d >= 0)
        faces = np.stack([a[whole], d[whole], c[whole], b[whole]], 1)
        points = np.stack([x[keep], -z[keep], high[keep]], 1)
        people, turn = self.peopled(x[keep], z[keep])
        m = Matter('land')
        edge = m.node('Attribute', attribute_name='coast').outputs['Fac']
        tall = m.node('SeparateXYZ')
        m.link(m.node('NewGeometry').outputs['Position'], tall.inputs[0])
        high_up = m.between(tall.outputs['Z'], 0.02, 0.20)
        stone = m.mixed(high_up, (0.0065, 0.0085, 0.0100), (0.070, 0.062, 0.052))
        # The shore is a band of gold laid into the stone: it is what lets everybody recognise the land from far away.
        gold = m.between(edge, 0.532, 0.546, 1.0, 0.0)
        m.give(Base_Color=m.mixed(gold, stone, (0.94, 0.62, 0.22)), Metallic=gold, Roughness=m.math('SUBTRACT', m.between(m.noise(34, 6), 0.35, 0.7, 0.22, 0.42), m.math('MULTIPLY', gold, 0.10)), IOR=1.6,
               Emission_Color=(1.0, 0.43, 0.085), Emission_Strength=m.math('ADD', m.math('MULTIPLY', gold, 0.16), self.streets(m)))
        m.bumps(m.math('ADD', m.noise(60, 8, rough=0.7), m.math('MULTIPLY', m.noise(190, 4), 0.4)), 0.30, 0.0030)
        mesh = bpy.data.meshes.new('land')
        mesh.vertices.add(len(points))
        mesh.vertices.foreach_set('co', points.astype('f4').ravel())
        mesh.loops.add(faces.size)
        mesh.loops.foreach_set('vertex_index', faces.astype('i4').ravel())
        mesh.polygons.add(len(faces))
        mesh.polygons.foreach_set('loop_start', np.arange(0, faces.size, 4, dtype='i4'))
        mesh.polygons.foreach_set('use_smooth', [True] * len(faces))
        mesh.attributes.new('coast', 'FLOAT', 'POINT').data.foreach_set('value', coast[keep].astype('f4'))
        mesh.attributes.new('people', 'FLOAT', 'POINT').data.foreach_set('value', people.astype('f4'))
        mesh.attributes.new('turn', 'FLOAT', 'POINT').data.foreach_set('value', turn.astype('f4'))
        mesh.materials.append(m.it)
        mesh.update(calc_edges=True)
        self.stone = m
        thing = bpy.data.objects.new('land', mesh)
        bpy.context.scene.collection.objects.link(thing)
        self.it = thing

    def peopled(self, x, z):
        """Where people live, seen from the sky at night: how lit each point can be, and when its turn comes."""
        lit, turn = np.zeros(len(x)), np.zeros(len(x))
        for name, _, _, much in TOWNS:
            tx, _, tz = self.places[name]
            near = np.exp(-(((x - tx) ** 2 + (z - tz) ** 2) / (2 * (0.0085 + 0.0027 * much) ** 2)))
            turn = np.where(near > lit, self.turn[name], turn)
            lit = np.maximum(lit, near)
        return lit, turn

    def streets(self, m):
        """The lights of the towns laid on the ground: brighter in the middle, in threads, as streets are."""
        people, turn = (m.node('Attribute', attribute_name=name).outputs['Fac'] for name in ('people', 'turn'))
        cells = m.node('TexVoronoi', feature='DISTANCE_TO_EDGE', Scale=230.0)
        m.link(m.node('TexCoord').outputs['Object'], cells.inputs['Vector'])
        threads = m.between(cells.outputs['Distance'], 0.0, 0.07, 1.0, 0.06)
        awake = m.between(m.math('SUBTRACT', m.math('MULTIPLY', m.dial('dawn'), 1.0 + SOFT), turn), 0.0, SOFT)
        return m.math('MULTIPLY', m.math('MULTIPLY', m.math('POWER', people, 1.8), threads), m.math('MULTIPLY', awake, 11.0))

    def wake(self, part):
        """The lights come on from north to south: 0 all dark, 1 everybody awake."""
        self.stone.dials['dawn'].outputs[0].default_value = part
        for name, turn in self.turn.items():
            level = min(1.0, max(0.0, (part * (1 + SOFT) - turn) / SOFT))
            self.lit(name, level * level * (3 - 2 * level))

    def with_lakes(self, coast, row, column):
        """How far inland each point is, once the lakes are taken out: under a half is water."""
        for lake in LAKES:
            around = np.array([self.cell(latitude, longitude) for longitude, latitude in lake])
            a, b = around, np.roll(around, -1, axis=0)
            far = np.full(coast.shape, 1e9)
            inside = np.zeros(coast.shape, bool)
            for (ax, ay), (bx, by) in zip(a, b):
                part = np.clip(((column - ax) * (bx - ax) + (row - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0, 1)
                far = np.minimum(far, np.hypot(column - ax - part * (bx - ax), row - ay - part * (by - ay)))
                inside ^= ((ay > row) != (by > row)) & (column < (bx - ax) * (row - ay) / (by - ay + 1e-12) + ax)
            coast = np.minimum(coast, 0.5 + np.where(inside, -far, far) * 42 / 255)
        x, y = self.cell(OMETEPE[1], OMETEPE[0])
        wide = OMETEPE[2] / 360 * self.told['world'] / self.told['step']
        island = 1 - np.hypot((column - x) / wide, (row - y) / (wide * OMETEPE[3] / OMETEPE[2]))
        return np.where(island > 0, np.maximum(coast, 0.5 + island * 0.25), coast)

    def water(self):
        m = Matter('sea')
        m.give(Base_Color=(0.0010, 0.0016, 0.0026), Roughness=m.between(m.noise(1.2, 5), 0.35, 0.7, 0.05, 0.13), IOR=1.45)
        m.bumps(m.math('ADD', m.noise(26, 5), m.math('MULTIPLY', m.noise(90, 3), 0.4)), 0.12, 0.004)
        far = 60
        self.sea = mesh_of('sea', np.array([(-far, -far, 0), (far, -far, 0), (far, far, 0), (-far, far, 0)], float), np.array([(0, 1, 2, 3)]), [m.it], flat=True)

    def light_up(self):
        """A town: a handful of small buildings, taller the more its people share, whose windows are on, and the light they throw on their hills."""
        chance = np.random.default_rng(11)
        self.windows, self.glows = {}, {}
        for name, _, _, much in TOWNS:
            x, high, z = self.places[name]
            m = Matter(f'windows of {name}')
            rows = m.node('TexBrick', Scale=1.0, offset=0.5)
            for key, value in (('Color1', (1.0, 0.33, 0.05, 1)), ('Color2', (1.0, 0.47, 0.12, 1)), ('Mortar', (0.004, 0.004, 0.005, 1))):
                rows.inputs[key].default_value = value
            for key, value in (('Mortar Size', 0.26), ('Brick Width', 0.9), ('Row Height', 0.55), ('Mortar Smooth', 0.1)):
                rows.inputs[key].default_value = value
            m.link(m.node('TexCoord').outputs['UV'], rows.inputs['Vector'])
            m.give(Base_Color=(0.010, 0.010, 0.012), Roughness=0.4, Emission_Color=rows.outputs[0], Emission_Strength=m.dial('lit'))
            points, faces, uv = [], [], []
            for _ in range(9 + 4 * much):
                reach = 0.009 + 0.0032 * much
                bx, bz = x + chance.normal(0, reach), z + chance.normal(0, reach)
                if self.ashore(bx, bz) < 0.53:
                    continue
                wide, deep, tall = chance.uniform(0.0030, 0.0054), chance.uniform(0.0030, 0.0054), chance.uniform(0.004, 0.006 + 0.0020 * much)
                foot = float(self.sampled(self.height, np.array((bz + self.deep / 2) / self.scale), np.array((bx + WIDTH / 2) / self.scale)))
                start = len(points)
                for y in (foot - 0.01, foot + tall):
                    points += [(bx - wide / 2, -(bz + deep / 2), y), (bx + wide / 2, -(bz + deep / 2), y), (bx + wide / 2, -(bz - deep / 2), y), (bx - wide / 2, -(bz - deep / 2), y)]
                for k in range(4):
                    a, b = k, (k + 1) % 4
                    faces.append((start + a, start + b, start + 4 + b, start + 4 + a))
                    across, up = (wide if k % 2 == 0 else deep) / 0.0017, (tall + 0.01) / 0.0032
                    uv += [0, 0, across, 0, across, up, 0, up]
                faces.append((start + 4, start + 5, start + 6, start + 7))
                uv += [0.02, 0.02] * 4
            thing = mesh_of(name, np.array(points), np.array(faces), [m.it], flat=True)
            thing.data.uv_layers.new(name='at').data.foreach_set('uv', uv)
            self.windows[name] = (m, much)
            light = bpy.data.lights.new(name, 'POINT')
            light.color, light.shadow_soft_size = (1.0, 0.60, 0.26), 0.012
            glow = bpy.data.objects.new(name + ' glow', light)
            glow.location = (x, -z, high + 0.032 + 0.004 * much)
            glow.visible_glossy = False
            bpy.context.scene.collection.objects.link(glow)
            self.glows[name] = (light, 0.012 * much)

    def lit(self, name, level):
        self.windows[name][0].dials['lit'].outputs[0].default_value = 3.4 * level
        light, power = self.glows[name]
        light.energy = power * level

    def road(self, names=ROAD, wide=0.0032, glow=2.2):
        """The line of gold over the hills, through every town of the list. `grown(part)` says how much of it there is."""
        stops = [np.array((self.places[name][0], self.places[name][2])) for name in names]
        path = []
        for i in range(len(stops) - 1):
            a, b, c, d = stops[max(0, i - 1)], stops[i], stops[i + 1], stops[min(len(stops) - 1, i + 2)]
            for t in np.linspace(0, 1, 40, endpoint=i == len(stops) - 2):
                path.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        curve = bpy.data.curves.new('road', 'CURVE')
        curve.dimensions, curve.bevel_depth, curve.bevel_resolution, curve.use_fill_caps = '3D', wide / 2, 2, True
        line = curve.splines.new('POLY')
        line.points.add(len(path) - 1)
        highs = [float(self.sampled(self.height, np.array((z + self.deep / 2) / self.scale), np.array((x + WIDTH / 2) / self.scale))) for x, z in path]
        highs = np.convolve(np.pad(np.maximum.reduce([np.roll(highs, k) for k in range(-4, 5)]), 6, 'edge'), np.ones(13) / 13, 'valid')
        for point, (x, z), high in zip(line.points, path, highs):
            point.co = (x, -z, high + 0.010, 1)
        m = Matter('road')
        m.give(Base_Color=(0.9, 0.55, 0.16), Metallic=1.0, Roughness=0.3, Emission_Color=(1.0, 0.43, 0.065), Emission_Strength=glow)
        curve.materials.append(m.it)
        curve.bevel_factor_mapping_start = curve.bevel_factor_mapping_end = 'SPLINE'
        thing = bpy.data.objects.new('road', curve)
        bpy.context.scene.collection.objects.link(thing)
        return thing
