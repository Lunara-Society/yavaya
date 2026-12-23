"""The world of the told films: phones of black glass with a gold edge, standing like buildings on polished obsidian, with the app's
real screens in them, and names in gold. Everything is said as the app says it: x to the right, y up, z towards whoever looks."""
import math
import os

import bpy
import numpy as np
from mathutils import Quaternion, Vector

from stuff import Matter, keyed, lamp, mesh_of, place, straight

GOLD, GOLD_WORN, GOLD_DARK = (0.94, 0.66, 0.26), (0.66, 0.42, 0.14), (0.16, 0.085, 0.022)
# A screen of the app is 412 by 892.
TALL = 892 / 412
EDGE, DEEP, ROUND = 0.013, 0.058, 0.118


def polished_gold(name='gold', rough=0.16):
    m = Matter(name)
    m.give(Base_Color=m.mixed(m.math('MULTIPLY', m.between(m.noise(6, 6), 0.40, 0.72), 0.45), GOLD, GOLD_WORN), Metallic=1.0, Roughness=m.between(m.noise(14, 7, rough=0.62), 0.35, 0.75, rough, rough + 0.14))
    m.bumps(m.noise(260, 2), 0.05, 0.0006)
    return m


def outline(wide, tall, round_, around=14):
    """A rectangle with round corners, from the bottom right one on, against the clock, and which way is out at each point."""
    points, out = [], []
    for x, y, start in ((wide / 2 - round_, -tall / 2 + round_, -90), (wide / 2 - round_, tall / 2 - round_, 0), (-wide / 2 + round_, tall / 2 - round_, 90), (-wide / 2 + round_, -tall / 2 + round_, 180)):
        for step in range(around + 1):
            angle = math.radians(start + 90 * step / around)
            out.append((math.cos(angle), math.sin(angle)))
            points.append((x + round_ * out[-1][0], y + round_ * out[-1][1]))
    return np.array(points), np.array(out)


def swept(name, path, out, profile, matter):
    """A closed band: `profile` says, all around it, how far out and how far forward it goes."""
    many, turns = len(path), len(profile)
    points = np.array([(*(path[i] + out[i] * far), ahead) for i in range(many) for far, ahead in profile])
    faces = np.array([(i * turns + k, ((i + 1) % many) * turns + k, ((i + 1) % many) * turns + (k + 1) % turns, i * turns + (k + 1) % turns) for i in range(many) for k in range(turns)])
    return mesh_of(name, np.stack([points[:, 0], -points[:, 2], points[:, 1]], 1), faces, [matter])


def flat(name, path, ahead, matter, uv=None):
    thing = mesh_of(name, np.stack([path[:, 0], np.full(len(path), -ahead), path[:, 1]], 1), np.array([range(len(path))]), [matter], flat=True)
    if uv is not None:
        own = thing.data.uv_layers.new(name='at')
        own.data.foreach_set('uv', uv.ravel())
    return thing


class Slab:
    """A phone: its glass, its gold edge, and a screen that shows one picture of a clip at a time."""

    def __init__(self, name, wide=1.0):
        self.name = name
        self.it = bpy.data.objects.new(name, None)
        bpy.context.scene.collection.objects.link(self.it)
        tall = TALL
        # All the phones of a world have the same gold and the same back; another world makes its own.
        gold = bpy.data.materials.get('edge') or polished_gold('edge', 0.13).it
        glass = bpy.data.materials.get('back') or self.back().it
        path, out = outline(1.0, tall, ROUND)
        half, soft = DEEP / 2, 0.0065
        ring = [(-EDGE, half), (-soft, half)] + [(-soft + soft * math.sin(a), half - soft + soft * math.cos(a)) for a in (0.4, 0.8, 1.2, 1.57)] + [(-soft + soft * math.cos(a), -half + soft - soft * math.sin(a)) for a in (0.0, 0.4, 0.8, 1.2)] + [(-soft, -half), (-EDGE, -half)]
        inside = path - out * EDGE
        self.image = bpy.data.images.new(name + ' shows', 8, 8)
        self.matter = self.screen()
        uv = np.stack([(inside[:, 0] + 0.5 - EDGE) / (1 - 2 * EDGE), (inside[:, 1] + tall / 2 - EDGE) / (tall - 2 * EDGE)], 1)
        self.parts = [swept(name + ' edge', path, out, ring, gold), flat(name + ' screen', inside, half - 0.0022, self.matter.it, uv), flat(name + ' back', inside[::-1], -half + 0.002, glass)]
        for part in self.parts:
            part.parent = self.it
        self.showing = None
        self.it.scale = (wide,) * 3

    @staticmethod
    def back():
        m = Matter('back')
        m.give(Base_Color=(0.004, 0.005, 0.007), Roughness=0.10, IOR=1.6)
        return m

    def screen(self):
        m = Matter(self.name + ' screen')
        self.picture = m.node('TexImage', image=self.image, extension='EXTEND', interpolation='Cubic')
        m.give(Base_Color=(0.0012, 0.0014, 0.0018), Roughness=0.03, IOR=1.5, Specular_IOR_Level=0.07, Emission_Color=self.picture.outputs[0], Emission_Strength=m.dial('light', 1.0))
        return m

    def show(self, file):
        if file == self.showing:
            return
        self.showing = file
        old, self.image = self.image, bpy.data.images.load(file)
        self.picture.image = self.image
        bpy.data.images.remove(old)

    def light(self, level):
        self.matter.dials['light'].outputs[0].default_value = level

    def spared(self, lamp_):
        """A lamp that this screen does not mirror: what is read is not blinded by it."""
        link = lamp_.light_linking
        if not link.receiver_collection:
            link.receiver_collection = bpy.data.collections.new(lamp_.name + ' spares')
        link.receiver_collection.objects.link(self.parts[1])
        link.receiver_collection.collection_objects[-1].light_linking.link_state = 'EXCLUDE'

    def seen(self, level):
        for part in self.parts:
            part.hide_render = not level

    def held(self, *moments):
        """In the hand of whoever looks. Each moment is (view, how far, to the right, up, turned, leaning back): one picture before, now
        and one after, so that it blurs as much as it moves against the camera, and not more."""
        self.it.rotation_mode = 'QUATERNION'
        last = None
        for frame, (view, far, across, up, turn, lean) in enumerate(moments):
            eye = place(view['from'])
            look = (place(view['to']) - eye).to_track_quat('-Z', 'Y')
            pose = look @ Quaternion((1, 0, 0), math.radians(-90)) @ Quaternion((0, 0, 1), math.radians(turn)) @ Quaternion((1, 0, 0), math.radians(-lean))
            if last and last.dot(pose) < 0:
                pose.negate()
            last = pose
            self.it.location, self.it.rotation_quaternion = eye + look @ Vector((across, up, -far)), pose
            keyed(self.it, frame, 'location', 'rotation_quaternion')
        straight(self.it)

    def stand(self, x, z, turn=0.0, lift=0.0, lean=0.0):
        """Its foot on the ground at x, z; turned to a side and leaning back, in degrees."""
        self.it.rotation_euler = (math.radians(-lean), 0, math.radians(turn))
        self.it.location = Vector((x, -z, lift + TALL / 2 * self.it.scale[0] * math.cos(math.radians(lean))))


def obsidian(half=60.0, veins=True):
    """The ground: black volcanic glass, polished, with a slow wave in it. Far away it is lost in the dark."""
    m = Matter('obsidian')
    slow, cloudy = m.noise(0.55, 3), m.noise(3.1, 7, rough=0.6)
    m.give(Base_Color=(0.0016, 0.0019, 0.0026), Roughness=m.between(cloudy, 0.36, 0.72, 0.045, 0.17), IOR=1.62)
    m.bumps(m.math('ADD', m.math('MULTIPLY', slow, 1.0), m.math('MULTIPLY', cloudy, 0.10)), 0.16, 0.012)
    return mesh_of('ground', np.array([(-half, -half, 0), (half, -half, 0), (half, half, 0), (-half, half, 0)], float), np.array([(0, 1, 2, 3)]), [m.it], flat=True)


def words(text, font, size, deep=0.02, matter=None, align='CENTER', bevel=0.0018):
    """Letters that stand: cut out of gold."""
    curve = bpy.data.curves.new(text, 'FONT')
    curve.body, curve.size, curve.extrude, curve.bevel_depth, curve.bevel_resolution, curve.align_x = text, size, deep / 2, bevel, 2, align
    curve.font = next((f for f in bpy.data.fonts if f.filepath == font), None) or bpy.data.fonts.load(font)
    curve.resolution_u = 8
    if matter:
        curve.materials.append(matter)
    thing = bpy.data.objects.new(text, curve)
    bpy.context.scene.collection.objects.link(thing)
    return thing


def night(low=(0.0008, 0.0010, 0.0016), high=(0.010, 0.013, 0.020), level=1.0):
    """The sky over the obsidian: almost nothing at the horizon, a breath of blue above, for what shines to find."""
    world = bpy.data.worlds.new('night')
    bpy.context.scene.world = world
    world.use_nodes = True
    tree = world.node_tree
    where, height, ramp = (tree.nodes.new(f'ShaderNode{kind}') for kind in ('TexCoord', 'SeparateXYZ', 'ValToRGB'))
    for out, into in ((where.outputs['Generated'], height.inputs[0]), (height.outputs['Z'], ramp.inputs[0]), (ramp.outputs[0], tree.nodes['Background'].inputs[0])):
        tree.links.new(out, into)
    ramp.color_ramp.interpolation = 'EASE'
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (*low, 1), (*high, 1)
    ramp.color_ramp.elements[1].position = 0.8
    tree.nodes['Background'].inputs[1].default_value = level
    return world
