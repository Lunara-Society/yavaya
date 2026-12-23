"""The house of "La vida no viene con instrucciones": a long corridor of tiles and painted lime, at night, and along its wall what every
house has: a tap that drips, some boards, the meter of the light, a motorcycle, a table with papers, two chairs, a slate, a window, a
bench. Each has its own bulb. In metres; the wall is at z = 0, one walks along it to the right, and looks at it from +z."""
import json
import math
import os

import bpy
import numpy as np
from mathutils import Matrix, Vector

import things
from church import opening
from glass import Slab
from moto import moto
from goods import box, paint, placed, tube, turned, wood
from room import lime, tiled
from stuff import Matter, keyed, lamp, mesh_of, place, straight
from town import Shape

HERE = os.path.dirname(os.path.abspath(__file__))
# Where along the wall each thing is.
AT = {'tap': 0.0, 'table': 3.1, 'light': 6.3, 'moto': 9.6, 'papers': 12.8, 'chairs': 15.8, 'slate': 18.8, 'window': 21.6, 'bench': 24.6}
FROM, TO, TALL = -5.0, 30.0, 3.3
# How strong the bulb over each of them is.
BULB, GLOW = 34, 55.0
# The hole of the window: how wide its half is, where it starts, where its sides end, and how thick the wall is.
HALF, SILL, SIDES, THICK = 0.56, 0.86, 2.02, 0.42


def broad(wide, longest):
    """Whether a board that stands on its end shows us its edge, and has to be turned: `wide` is what it measures lying (right, up, front)."""
    return longest == 2 or wide[1] < wide[2]


class House:
    def __init__(self, folder):
        self.folder = folder
        scene = bpy.context.scene
        self.sky()
        floor, wall, beam, dark = tiled(), lime(), wood('beam', (0.20, 0.105, 0.050), (0.085, 0.042, 0.020), (1, 1, 9)), Matter('skirting')
        dark.give(Base_Color=(0.10, 0.075, 0.05), Roughness=0.9)
        mesh_of('floor', np.array([(FROM, 0.4, 0), (TO, 0.4, 0), (TO, -7.5, 0), (FROM, -7.5, 0)], float), np.array([(0, 3, 2, 1)]), [floor.it], flat=True)
        s = Shape()
        window = AT['window']
        opening(s, window, HALF, SIDES, SILL, TALL + 0.3, 2.0, 0.0, THICK, 0)
        for a, b, low, high in ((FROM, window - 1.0, 0.0, TALL + 0.3), (window + 1.0, TO, 0.0, TALL + 0.3), (window - 1.0, window + 1.0, 0.0, SILL)):
            s.add([(a, low, 0), (b, low, 0), (b, high, 0), (a, high, 0)], [(0, 1, 2, 3)], 0)
        s.add([(window - HALF, SILL, 0.0), (window + HALF, SILL, 0.0), (window + HALF, SILL, -THICK), (window - HALF, SILL, -THICK)], [(0, 1, 2, 3)], 0)
        bpy.context.scene.collection.objects.link(bpy.data.objects.new('wall', s.mesh('wall', [wall.it])))
        box(((FROM + window - 0.0) / 2, 0.055, 0.010), (window - FROM, 0.11, 0.022), dark, 0.004)
        box(((window + TO) / 2, 0.055, 0.010), (TO - window, 0.11, 0.022), dark, 0.004)
        for k in range(int((TO - FROM) / 0.8)):
            box((FROM + 0.4 + 0.8 * k, TALL - 0.05, 2.4), (0.12, 0.16, 5.6), beam, 0.01)
        mesh_of('boards', np.array([(FROM, 0.4, TALL + 0.05), (TO, 0.4, TALL + 0.05), (TO, -5.4, TALL + 0.05), (FROM, -5.4, TALL + 0.05)], float), np.array([(0, 1, 2, 3)]), [beam.it], flat=True)
        # Behind us the yard: posts that hold the roof, and the sky between them.
        for k in range(12):
            turned([(0.0, 0.0), (0.13, 0.0), (0.13, 0.30), (0.085, 0.36), (0.080, 2.9), (0.11, 3.0), (0.11, TALL), (0.0, TALL)], beam, (FROM + 1.4 + 3.1 * k, 0.0, 5.3), 24)
        self.bulbs = {name: self.bulb(name, x, power=BULB * (0.62 if name == 'light' else 1.0)) for name, x in AT.items()}
        self.window(window, beam)
        self.furnish()
        self.hour(0.0)

    # --- light ---------------------------------------------------------------------------------------------------------------------------

    def sky(self):
        """From the middle of the night, through the first red, to the morning; `hour` says when it is."""
        world = bpy.data.worlds.new('sky')
        bpy.context.scene.world = world
        world.use_nodes = True
        tree = world.node_tree
        where, apart = tree.nodes.new('ShaderNodeTexCoord'), tree.nodes.new('ShaderNodeSeparateXYZ')
        tree.links.new(where.outputs['Generated'], apart.inputs[0])
        ramps = []
        for low, middle, high in (((0.0030, 0.0044, 0.0085), (0.0024, 0.0042, 0.0100), (0.0010, 0.0022, 0.0070)), ((0.95, 0.36, 0.12), (0.42, 0.24, 0.26), (0.050, 0.090, 0.21)), ((0.70, 0.76, 0.80), (0.36, 0.55, 0.82), (0.12, 0.30, 0.66))):
            ramp = tree.nodes.new('ShaderNodeValToRGB')
            ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (*low, 1), (*high, 1)
            ramp.color_ramp.elements.new(0.24).color = (*middle, 1)
            tree.links.new(apart.outputs['Z'], ramp.inputs[0])
            ramps.append(ramp)
        self.dawn, self.noon = (tree.nodes.new('ShaderNodeMix') for _ in range(2))
        for mix, a, b in ((self.dawn, ramps[0].outputs[0], ramps[1].outputs[0]), (self.noon, None, ramps[2].outputs[0])):
            mix.data_type = 'RGBA'
            if a:
                tree.links.new(a, mix.inputs[6])
            tree.links.new(b, mix.inputs[7])
        tree.links.new(self.dawn.outputs[2], self.noon.inputs[6])
        tree.links.new(self.noon.outputs[2], tree.nodes['Background'].inputs[0])

    def hour(self, part):
        """0 is the night, a half the moment when the sun comes up, 1 the morning. The bulbs are the film's own business."""
        dawn, noon = min(1.0, part * 2), max(0.0, part * 2 - 1)
        self.dawn.inputs['Factor'].default_value, self.noon.inputs['Factor'].default_value = dawn, noon
        self.now = part
        # The sun: it comes up behind the hills in front of the window, and then it is in the corridor.
        high = -0.35 + 4.4 * max(0.0, part - 0.38)
        self.disc.location = place((AT['window'] + 5.0 + 1.6 * part, -3.0 + 62.0 * max(0.0, part - 0.30), -150))
        self.disc.hide_render = part < 0.30 or part > 0.90
        # The air between here and the hills has the colour of the hour.
        for air in self.airs:
            air.dials['air'].outputs[0].default_value = 0.010 + 0.22 * dawn + 0.16 * noon
            air.dials['blue'].outputs[0].default_value = noon
        self.ray.data.energy = 5.2 * max(0.0, part - 0.42) ** 0.8 * 1.6
        self.ray.data.color = (1.0, 0.58 + 0.34 * noon, 0.28 + 0.56 * noon)
        self.ray.rotation_quaternion = Vector((-0.30 - 0.20 * noon, -0.86, -0.18 - 0.75 * noon)).to_track_quat('-Z', 'Y')
        self.yard.data.energy = 10 + 210 * dawn * 0.35 + 340 * noon
        self.yard.data.color = (0.50 + 0.36 * dawn, 0.62 + 0.24 * dawn, 1.0)
        self.warm.data.energy = 210 * noon

    def bulb(self, name, x, y=2.36, z=1.15, power=BULB):
        glow = Matter(f'bulb {name}')
        glow.give(Base_Color=(0, 0, 0), Emission_Color=(1.0, 0.62, 0.26), Emission_Strength=glow.dial('lit', 0.0))
        glass = turned([(0.0, 0.0), (0.018, 0.004), (0.030, 0.022), (0.032, 0.040), (0.024, 0.062), (0.012, 0.080), (0.012, 0.095), (0.0, 0.096)], glow, (x, y, z), 24)
        glass.visible_shadow = False
        tube([(x, y + 0.09, z), (x, TALL, z)], 0.006, paint('cord', (0.03, 0.026, 0.022), 0.7), smooth=False)
        light = bpy.data.lights.new(f'lamp {name}', 'POINT')
        light.energy, light.color, light.shadow_soft_size = 0.0, (1.0, 0.64, 0.31), 0.06
        it = bpy.data.objects.new(f'lamp {name}', light)
        it.location = place((x, y - 0.03, z))
        bpy.context.scene.collection.objects.link(it)
        # What a bulb gives back from the floor and the roof, so that the front of a thing is seen too.
        soft = lamp(f'around {name}', place((x + 0.5, 1.25, 3.6)), place((x, 0.7, 0.3)), (2.4, 1.7), 0, (1.0, 0.70, 0.42))
        return {'light': light, 'glow': glow, 'power': power, 'soft': soft, 'things': (it, glass)}

    def lit(self, name, level):
        one = self.bulbs[name]
        one['light'].energy = one['power'] * level
        one['soft'].data.energy = 0.42 * one['power'] * level
        one['glow'].dials['lit'].outputs[0].default_value = GLOW * level

    def spared(self, *slabs):
        for one in self.bulbs.values():
            for thing in (*one['things'], one['soft']):
                for slab in slabs:
                    slab.spared(thing)

    # --- the window -------------------------------------------------------------------------------------------------------------------------

    def window(self, x, beam):
        """Its shutters are open; outside there are hills, a village that still sleeps, and where the sun comes up."""
        green = paint('shutter', (0.030, 0.105, 0.095), 0.5, 0.0, 0.2, grain=0.2, scale=12)
        for side in (-1, 1):
            for k in range(4):
                box((x + side * (HALF + 0.07 + 0.135 * k), (SILL + SIDES) / 2 + 0.16, 0.022), (0.128, SIDES - SILL + 0.30, 0.026), green, 0.004)
            for y in (SILL + 0.18, SIDES + 0.02):
                box((x + side * (HALF + 0.27), y, 0.042), (0.52, 0.075, 0.018), green, 0.004)
        box((x, SILL - 0.02, 0.02), (2 * HALF + 0.22, 0.045, 0.16), beam, 0.008)
        for k in range(5):
            px = x - HALF + (k + 0.5) * 2 * HALF / 5
            top = SIDES + math.sqrt(max(0.0, HALF ** 2 - (px - x) ** 2)) + 0.01
            turned([(0.0, 0.0), (0.011, 0.0), (0.011, 0.34), (0.021, 0.40), (0.010, 0.46), (0.022, 0.60), (0.010, 0.74), (0.021, 0.80), (0.011, 0.86), (0.011, top - SILL), (0.0, top - SILL)], beam, (px, SILL, -THICK + 0.10), 16)
        # The land outside, down to where the hills begin.
        land = Matter('land outside')
        land.give(Base_Color=(0.016, 0.026, 0.016), Roughness=0.97)
        mesh_of('land outside', np.array([(x - 90, 1.2, -3.0), (x + 90, 1.2, -3.0), (x + 90, 140, -3.0), (x - 90, 140, -3.0)], float), np.array([(0, 1, 2, 3)]), [land.it], flat=True)
        self.airs = []
        # Far away: a volcano and the hills before it.
        for name, middle, away, wide, high, color, seed in (('volcano', x - 9.0, -120, 74, 26.0, (0.030, 0.040, 0.055), 3), ('hills', x + 6, -84, 90, 7.5, (0.020, 0.030, 0.034), 5), ('near hills', x - 4, -60, 60, 3.4, (0.012, 0.018, 0.018), 9)):
            m = Matter(name)
            thick = {'volcano': 1.0, 'hills': 0.55, 'near hills': 0.16}[name]
            m.give(Base_Color=color, Roughness=0.95, Emission_Color=m.mixed(m.dial('blue', 0.0), (0.80 * thick, 0.40 * thick, 0.30 * thick), (0.40 * thick, 0.56 * thick, 0.80 * thick)), Emission_Strength=m.dial('air', 0.01))
            self.airs.append(m)
            chance = np.random.default_rng(seed)
            across = np.linspace(-1, 1, 120)
            shape = np.exp(-np.abs(across * 2.6) ** 1.25) if name == 'volcano' else 0.55 + 0.45 * np.interp(across, np.linspace(-1, 1, 9), chance.uniform(0.2, 1.0, 9))
            line = high * (shape + 0.012 * np.convolve(chance.normal(0, 1, 126), np.ones(7) / 7, 'valid'))
            points = [(middle + a * wide / 2, -away, -3.0) for a in across] + [(middle + a * wide / 2, -away, max(-2.0, b)) for a, b in zip(across, line)]
            mesh_of(name, np.array(points), np.array([(k, k + 1, 121 + k, 120 + k) for k in range(119)]), [m.it], flat=True)
        # The sun itself, and what it sends through the window.
        m = Matter('sun')
        m.give(Base_Color=(0, 0, 0), Emission_Color=(1.0, 0.40, 0.08), Emission_Strength=7.0)
        self.disc = turned([(4.4 * math.cos(a), 4.4 * math.sin(a)) for a in np.linspace(-math.pi / 2, math.pi / 2, 25)], m, (0, 0, 0), 64)
        light = bpy.data.lights.new('ray', 'SUN')
        light.angle = math.radians(0.7)
        self.ray = bpy.data.objects.new('ray', light)
        self.ray.rotation_mode = 'QUATERNION'
        bpy.context.scene.collection.objects.link(self.ray)
        self.yard = lamp('the yard', place((12.0, 2.7, 7.0)), place((12.0, 0.9, 0.0)), (30.0, 2.6), 10, (0.5, 0.62, 1.0))
        # In the morning the sun comes in low from one side, over the table.
        self.warm = lamp('the morning', place((AT['table'] + 3.6, 2.2, 3.4)), place((AT['table'], 0.7, 0.6)), (0.8, 0.8), 0, (1.0, 0.72, 0.42))
        # The houses of the others, down there: a few windows, for when somebody lights his.
        self.others = []
        chance = np.random.default_rng(14)
        for k in range(26):
            px, py, away = x + float(chance.uniform(-13, 16)), float(chance.uniform(-1.2, 0.5)), -float(chance.uniform(38, 56))
            glow = Matter(f'far window {k}')
            glow.give(Base_Color=(0, 0, 0), Emission_Color=(1.0, 0.60, 0.24), Emission_Strength=glow.dial('lit', 0.0))
            mesh_of('far window', np.array([(px - 0.12, -away, py), (px + 0.12, -away, py), (px + 0.12, -away, py + 0.17), (px - 0.12, -away, py + 0.17)]), np.array([(0, 1, 2, 3)]), [glow.it], flat=True)
            self.others.append(glow)

    # --- what there is in it --------------------------------------------------------------------------------------------------------------------

    def furnish(self):
        whole, self.tap = things.gathered('sink', things.sink)
        self.sink = things.stands(whole, AT['tap'])
        self.boards = things.table()
        whole, self.meter = things.gathered('meter', things.meter)
        things.stands(whole, AT['light'] - 0.42, 0.0, 1.68)
        shelf = wood('shelf', (0.34, 0.19, 0.09), (0.18, 0.09, 0.04), (9, 1, 1))
        box((AT['light'] + 0.30, 0.86, 0.17), (1.10, 0.032, 0.34), shelf, 0.005)
        for x in (-0.12, 0.72):
            box((AT['light'] + x, 0.76, 0.12), (0.035, 0.17, 0.22), shelf, 0.005)
        whole, self.fan = things.gathered('fan', things.fan)
        things.stands(whole, AT['light'] + 0.24, 0.17, 0.876, 12)
        self.bill = things.sheet('bill', things.written('bill', os.path.join(HERE, 'films', 'goods', 'bill.jpg')), 0.216, 0.280)
        self.bill.location, self.bill.rotation_euler = place((AT['light'] + 0.13, 1.42, 0.004)), (0, 0, 0)
        whole, self.moto = things.gathered('moto', moto)
        things.stands(whole, AT['moto'], 0.62, 0.0, -14)
        whole, _ = things.gathered('coffee', things.cup)
        things.stands(whole, AT['table'] - 0.05, 1.05, 0.75, -30)
        self.breakfast = [*whole.children_recursive, placed('bread', AT['table'] - 0.27, 0.86, 0.75, 10, 0.62)]
        # The table by the wall, with what arrives in a house without being asked: a message and a letter.
        top = wood('side table', (0.36, 0.18, 0.075), (0.16, 0.07, 0.028), (9, 1, 1))
        x = AT['papers']
        box((x, 0.735, 0.24), (1.05, 0.030, 0.46), top, 0.006)
        box((x, 0.670, 0.24), (0.96, 0.095, 0.38), top, 0.006)
        for a in (-1, 1):
            for z in (0.07, 0.41):
                box((x + a * 0.455, 0.36, z), (0.050, 0.72, 0.050), top, 0.005)
        self.night = Slab('night', 0.078)
        self.night.it.rotation_euler, self.night.it.location = (math.radians(-90 + 0.6), 0, math.radians(14)), place((x - 0.27, 0.7535, 0.27))
        self.night.show(os.path.join(HERE, 'films', 'goods', 'message.jpg'))
        self.letters = {}
        for name in ('escuela', 'carta'):
            page = things.sheet(name, things.written(name, os.path.join(HERE, '..', '..', 'reading', f'{name}.jpg')), 0.216, 0.280, 0.004)
            page.rotation_euler, page.location = (math.radians(-90), 0, math.radians(-9)), place((x + 0.20, 0.7512, 0.385))
            self.letters[name] = page
        for side, turn in ((-1, 62), (1, -62)):
            whole, _ = things.gathered('chair', things.chair)
            things.stands(whole, AT['chairs'] + side * 0.50, 0.70, 0.0, turn)
        # A slate on a stool with a back, where somebody learns.
        rosa = json.load(open(os.path.join(HERE, 'films', 'goods', 'rosa.json')))
        whole, self.slate = things.gathered('slate', lambda: things.slate(rosa['ways'], rosa['thick']))
        whole.rotation_euler, whole.location = (math.radians(-12), 0, 0), place((AT['slate'], 0.80, 0.20))
        desk = wood('desk', (0.42, 0.23, 0.105), (0.22, 0.11, 0.045), (9, 1, 1))
        box((AT['slate'], 0.745, 0.28), (0.96, 0.030, 0.50), desk, 0.006)
        for a in (-1, 1):
            for z in (0.08, 0.48):
                box((AT['slate'] + a * 0.42, 0.365, z), (0.050, 0.73, 0.050), desk, 0.005)
        whole, _ = things.gathered('bench', things.bench)
        things.stands(whole, AT['bench'], 0.33)
        self.hers = placed('hat', AT['bench'] - 0.34, 0.33, 0.455, 20)
        self.his = placed('hat', AT['bench'] + 0.30, 0.34, 0.455, -35, 0.94)

    def served(self, seen):
        """Coffee and bread on the table that they made; before there is a table, there is nothing on it."""
        for thing in self.breakfast:
            thing.hide_render = not seen

    def assembled(self, parts):
        """How far each part of the table has come: `parts` says it, for the time before, now and after, from 0 (against the wall) to 1."""
        x0 = AT['table']
        for k, (thing, (middle, wide)) in enumerate(zip(self.boards, things.table_parts())):
            lean_x, _ = things.leaning(k)
            thing.rotation_mode = 'QUATERNION'
            longest = max(range(3), key=lambda axis: wide[axis])
            half = wide[longest] / 2
            # Waiting: it stands on one end, leaning back on the wall.
            stand_ = {0: Matrix.Rotation(math.radians(90), 4, 'Y'), 1: Matrix.Identity(4), 2: Matrix.Rotation(math.radians(90), 4, 'X')}[longest].to_quaternion()
            lean = math.radians(8.0)
            waits_turn = Matrix.Rotation(-lean, 4, 'X').to_quaternion() @ Matrix.Rotation(math.radians(90 if longest != 1 and broad(wide, longest) else 0), 4, 'Z').to_quaternion() @ stand_
            waits_at = place((x0 + lean_x, half * math.cos(lean) + 0.012, 0.055 + half * math.sin(lean) + 0.028 * (k % 2)))
            home_at, home_turn = place((x0 + middle[0], middle[1], middle[2] + 0.95)), Matrix.Identity(4).to_quaternion()
            for frame, when in enumerate(parts):
                part = when(k)
                up = math.sin(math.pi * part)
                at = waits_at.lerp(home_at, part)
                at.z += 0.42 * up
                at.y -= 0.18 * up
                thing.location, thing.rotation_quaternion = at, waits_turn.slerp(home_turn, part)
                keyed(thing, frame, 'location', 'rotation_quaternion')
            straight(thing)
