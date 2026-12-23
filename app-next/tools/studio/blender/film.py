"""The big camera: films one of our films with real light, in Blender (Cycles).

  python film.py <score.json> <cast-dir> <out-dir> <first>-<last>[,…]|all [--share 3/18] [--wide 1080] [--rays 128] [--scene]

`score.json` says where everything is at each picture (shoot.mjs --score) and `cast-dir` holds the machines, finely finished, each
in a folder with its name (cast.ts). Pictures are numbered from the start of the film and saved as <out-dir>/00000.png; one that is there already is not
filmed again. A picture depends only on its number, so many machines can share the work (.github/workflows/film.yml):
`--share 3/18` films every eighteenth picture, from the fourth on.
`--scene` saves the Blender file of the first picture instead, to open it by hand.

Needs Blender's own module for Python: pip install bpy. It is free (GPL) and nothing of it ships with the app.
"""
import argparse
import json
import math
import os
import time

import bpy
import bmesh  # Blender's own: it is only there once bpy is.
import numpy as np
from mathutils import Matrix, Vector

from stuff import SHUTTER, Camera, Matter, black_glass, camera_settings, cast_metal, clamp, clear_water, cut_metal, enamel, keyed, lamp, mesh_of, place, rubber, soft, straight, turned_metal

# The app has y up and z towards whoever looks; Blender has z up and y away from them.
TURN = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
BACK = TURN.inverted()
GRAVITY = 4.6
# A drop falls further than its own width while the shutter is open, and is left a grey smear. It is filmed as they always are, with
# the camera that is made for it: open only this part of the time.
QUICK = 0.22


# ---------------------------------------------------------------- what things are made of


# ---------------------------------------------------------------- shapes


def turned_points(points):
    return np.stack([points[:, 0], -points[:, 2], points[:, 1]], 1)


def read(folder, name):
    points = np.fromfile(f'{folder}/{name}-position.f32', 'f4').reshape(-1, 3)
    faces = np.fromfile(f'{folder}/{name}-index.u32', 'u4').reshape(-1, 3)
    return turned_points(points), faces


def spun(profile, around=48):
    """A profile of [radius, height] turned around the upright axis."""
    angles = np.linspace(0, 2 * math.pi, around, endpoint=False)
    r, h = np.array(profile).T
    points = np.stack([np.outer(r, np.cos(angles)), np.outer(r, np.sin(angles)), np.repeat(h[:, None], around, 1)], 2).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(len(r) - 1), np.arange(around), indexing='ij')
    a, b = (i * around + j).ravel(), (i * around + (j + 1) % around).ravel()
    return points, np.stack([a, b, b + around, a + around], 1)


def modified(thing, *modifiers):
    for kind, settings in modifiers:
        modifier = thing.modifiers.new(kind, kind)
        for key, value in settings.items():
            setattr(modifier, key, value)
    graph = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(thing.evaluated_get(graph))
    thing.modifiers.clear()
    thing.data = mesh
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    return thing


def outward(thing):
    """Turns all its faces to the outside, so that it is known what is metal and what is air."""
    shape = bmesh.new()
    shape.from_mesh(thing.data)
    bmesh.ops.recalc_face_normals(shape, faces=shape.faces)
    if shape.calc_volume(signed=True) < 0:
        bmesh.ops.reverse_faces(shape, faces=shape.faces)
    shape.to_mesh(thing.data)
    shape.free()
    return thing


def melted(folder, group, many, matter, voxel, rounds):
    """Many shapes that run into each other, made one, with its joints rounded as in a mould."""
    points, faces, count = [], [], 0
    for i in range(many):
        p, f = read(folder, f'{group}{i}')
        points.append(p)
        faces.append(f + count)
        count += len(p)
    thing = mesh_of(group, np.concatenate(points), np.concatenate(faces), [matter])
    steps = [('WELD', {'merge_threshold': 1e-5}), ('REMESH', {'mode': 'VOXEL', 'voxel_size': voxel, 'use_smooth_shade': True})]
    if rounds:
        steps.append(('SMOOTH', {'factor': 0.5, 'iterations': rounds}))
    return modified(thing, *steps)


def without(thing, other, solver='MANIFOLD'):
    """Takes one shape out of another: what is left keeps the matter of whichever it came from."""
    cut = thing.modifiers.new('cut', 'BOOLEAN')
    cut.operation = 'DIFFERENCE'
    cut.object = other
    cut.solver = solver
    if hasattr(cut, 'material_mode'):
        cut.material_mode = 'TRANSFER'
    return cut


# ---------------------------------------------------------------- the drop

DROP = 0.0138


def hanging(grown, stretch):
    """The outline of a drop that hangs: a little cap that stays, and what gathers under it until it is too heavy."""
    cap, ball = 0.0105, DROP * (0.42 + 0.58 * grown)
    low = -0.0025 - 0.0135 * grown ** 1.5 - stretch * 0.022
    melt = 0.010 * (1 - 0.86 * stretch)
    top, bottom = 0.004, low - ball

    def field(r, y):
        a = math.hypot(r, (y - 0.002) * 1.7) - cap
        b = math.hypot(r, (y - low) * (0.94 - 0.10 * stretch)) - ball
        h = clamp(0.5 + 0.5 * (b - a) / melt)
        return b + (a - b) * h - melt * h * (1 - h)

    outline = []
    for i in range(61):
        y = top + (bottom * 1.02 - top) * (0.5 - 0.5 * math.cos(math.pi * i / 60))
        low_r, high_r = 0.0, 0.05
        if field(0.0, y) >= 0:
            outline.append((0.0, y))
            continue
        for _ in range(22):
            middle = (low_r + high_r) / 2
            low_r, high_r = (middle, high_r) if field(middle, y) < 0 else (low_r, middle)
        outline.append((low_r, y))
    return outline


def falling_outline():
    return [(math.sin(a) * DROP, -math.cos(a) * DROP) for a in np.linspace(0, math.pi, 33)]


class Drips:
    """The water that hangs from the lip of the tap, the drop on its way, and what it does to the pool."""

    def __init__(self, score, scene):
        self.lets_go = sorted(score['drips'])
        self.lip = place((0.274, 0.302, 0.048))
        self.fall = math.sqrt(2 * (self.lip.z - 0.004) / GRAVITY)
        water = clear_water('drop').it
        points, faces = spun(hanging(0.5, 0), 56)
        self.bead = mesh_of('bead', points, faces, [water])
        self.bead.location = self.lip
        self.drop = mesh_of('drop', *spun(falling_outline(), 48), [water])
        rings, around = 720, 360
        far = np.concatenate([np.linspace(0.0004, 0.5, 520), np.linspace(0.5, 1.6, rings - 520 + 1)[1:]])
        angles = np.linspace(0, 2 * math.pi, around, endpoint=False)
        self.far = np.repeat(far, around)
        self.flat = np.stack([np.outer(far, np.cos(angles)), np.outer(far, np.sin(angles)), np.zeros((rings, around))], 2).reshape(-1, 3)
        i, j = np.meshgrid(np.arange(rings - 1), np.arange(around), indexing='ij')
        a, b = (i * around + j).ravel(), (i * around + (j + 1) % around).ravel()
        faces = np.stack([a, b, b + around, a + around], 1)
        glass = black_glass('pool').it
        self.pool = mesh_of('pool', self.flat, faces, [glass])
        self.pool.location = (self.lip.x, self.lip.y, 0)
        # And the rest of it, from where the rings end: under them there is nothing, so that they can sink.
        rim = np.stack([np.cos(angles), np.sin(angles), np.zeros(around)], 1)
        k = np.arange(around)
        rest = mesh_of('floor', np.concatenate([rim * far[-1], rim * 60]), np.stack([k, (k + 1) % around, (k + 1) % around + around, k + around], 1)[:, ::-1], [glass], flat=True)
        rest.location = self.pool.location

    def height(self, now):
        """How high the water of the pool is at each distance from where the drops land."""
        r, h = self.far, np.zeros_like(self.far)
        for start in self.lets_go:
            t = now - start - self.fall
            if t <= 0 or t > 4:
                continue
            # First a crater, then a column that stands up in the middle of it, and sinks.
            h -= 0.020 * soft(0, 0.035, t) * (1 - soft(0.05, 0.13, t)) * np.exp(-(r / 0.022) ** 2) * (1 - 1.0 * (r / 0.024) ** 2)
            rise = soft(0.07, 0.17, t) * (1 - soft(0.19, 0.34, t))
            h += rise * (0.058 * np.exp(-(r / 0.0072) ** 2) + 0.012 * np.exp(-(r / 0.017) ** 2))
            # And the rings: short ones run ahead, and they all grow weaker as they open.
            front = 0.30 * t
            wave = 0.020 + 0.012 * t
            ring = np.cos((r - front) / wave * 2 * math.pi) * np.exp(-((r - front) / (0.030 + 0.050 * t)) ** 2)
            h += 0.0034 * soft(0.02, 0.12, t) * math.exp(-1.35 * t) * ring / np.sqrt(1 + r / 0.05) * soft(0, 0.02, front)
        return h * (1 - np.clip((r - 1.2) / 0.38, 0, 1))

    def state(self, now):
        """How much hangs, how it is stretched, and where the drop is."""
        before = [start for start in self.lets_go if start <= now]
        after = [start for start in self.lets_go if start > now]
        grown, stretch, fallen = 0.16, 0.0, None
        if after:
            left = after[0] - now
            since = now - before[-1] if before else 1 - left
            grown = 0.16 + 0.84 * soft(0.06, 0.86, since / (since + left))
            stretch = soft(0.13, 0.0, left) ** 1.6
        if before:
            since = now - before[-1]
            grown += 0.16 * math.exp(-since * 9) * math.cos(since * 46)
            if since < self.fall + 0.012:
                fallen = since
        elif not after:
            grown = 0.62
        return clamp(grown, 0.04), stretch, fallen

    def set(self, now, step, still):
        """`still` is water with nothing over it: no tap, no drop, only a breath of air on it."""
        for thing in (self.bead, self.drop):
            thing.hide_render = still
        if still:
            x, y = self.flat[:, 0], self.flat[:, 1]
            calm = self.flat.copy()
            calm[:, 2] = 0.00005 * (np.sin(x * 13 + now * 2.1) * np.sin(y * 24 - now * 1.7) + 0.7 * np.sin(x * 5 - y * 38 + now * 2.6)) * (1 - np.clip((self.far - 1.2) / 0.38, 0, 1))
            self.pool.data.vertices.foreach_set('co', calm.ravel())
            self.pool.data.update()
            return
        grown, stretch, fallen = self.state(now)
        points, _ = spun(hanging(grown, stretch), 56)
        self.bead.data.vertices.foreach_set('co', points.ravel())
        self.bead.data.update()
        pool = self.flat.copy()
        pool[:, 2] = self.height(now)
        self.pool.data.vertices.foreach_set('co', pool.ravel())
        self.pool.data.update()
        self.drop.hide_render = fallen is None
        if fallen is None:
            return
        for frame, since in ((0, fallen - step * QUICK), (1, fallen), (2, fallen + step * QUICK)):
            since = max(0.0, since)
            shiver = 1 + 0.17 * math.exp(-since * 5) * math.cos(since * 52)
            self.drop.location = self.lip + Vector((0, 0, -0.045 - 0.5 * GRAVITY * since * since - 0.16 * since))
            self.drop.scale = (1 / math.sqrt(shiver), 1 / math.sqrt(shiver), shiver)
            keyed(self.drop, frame, 'location', 'scale')


# ---------------------------------------------------------------- the set


BRONZE, BRASS, STEEL, CHROME = (0.84, 0.56, 0.25), (0.95, 0.72, 0.36), (0.60, 0.61, 0.64), (0.80, 0.81, 0.84)


def matter_of(tint, gloss, metal, name):
    """The same thing the app draws with a colour and a shine, as it is in the world."""
    near = lambda other: sum(abs(a - b) for a, b in zip(tint, other)) < 0.03
    if metal > 0.5 and near(BRONZE):
        return cast_metal(name, (0.78, 0.47, 0.17), (0.60, 0.33, 0.115), (0.075, 0.036, 0.015))
    if metal > 0.5 and near(BRASS):
        return turned_metal(name, (0.90, 0.62, 0.26), 0.13, rings=0.09)
    if metal > 0.5 and near(CHROME):
        return turned_metal(name, (0.78, 0.79, 0.81), 0.035)
    if metal > 0.5:
        return cast_metal(name, (0.50, 0.51, 0.53), (0.34, 0.35, 0.37), (0.06, 0.055, 0.05), rough=(0.24, 0.46), grain=0.16)
    if max(tint) < 0.08:
        return rubber(name)
    return enamel(name, tuple(tint))


class Machine:
    def __init__(self, folder):
        self.folder = folder
        self.told = json.load(open(f'{folder}/cast.json'))
        self.matters = []
        self.pieces = [self.piece(i, part) for i, part in enumerate(self.told['pieces'])]
        if self.told['groups']:
            self.solid()

    def things(self):
        return [*self.pieces, *([self.body, self.sharp, self.wet, self.creep] if self.told['groups'] else [])]

    def piece(self, i, part):
        points, faces = read(self.folder, f'piece{i}')
        tint, fact = (np.fromfile(f'{self.folder}/piece{i}-{key}.f32', 'f4').reshape(-1, wide) for key, wide in (('tint', 3), ('fact', 4)))
        normals = turned_points(np.fromfile(f'{self.folder}/piece{i}-normal.f32', 'f4').reshape(-1, 3))
        if i == 0 and self.told['groups']:
            faces = faces[fact[faces[:, 0], 3] < 0.5]  # Its shell is cast again, solid.
        looks = [(*map(lambda v: round(float(v), 3), (*tint[a], *fact[a, :2])),) for a in faces[:, 0]]
        kinds = sorted(set(looks))
        made = [matter_of(kind[:3], kind[3], kind[4], f'{part or "piece"}{i}-{n}') for n, kind in enumerate(kinds)]
        self.matters += [(m, part) for m in made]
        index = {kind: n for n, kind in enumerate(kinds)}
        thing = mesh_of(part or f'piece{i}', points, faces, [m.it for m in made], normals, [index[look] for look in looks])
        thing.rotation_mode = 'QUATERNION'
        return thing

    def solid(self):
        groups = self.told['groups']
        bronze = cast_metal('bronze', (0.78, 0.47, 0.17), (0.60, 0.33, 0.115), (0.075, 0.036, 0.015), edge=0.0016)
        bored = turned_metal('bored', (0.80, 0.52, 0.22), 0.26, rings=0.12)
        sawn = cut_metal('sawn', (0.80, 0.49, 0.18))
        self.matters += [(m, 'spout') for m in (bronze, bored, sawn)]
        body = melted(self.folder, 'cast', groups['cast'], bronze.it, 0.0017, 14)
        hollow = melted(self.folder, 'hollow', groups['hollow'], bored.it, 0.0014, 3)
        without(body, hollow)
        self.body = modified(body)
        bpy.data.objects.remove(hollow)
        nut = cast_metal('nut', (0.80, 0.50, 0.19), (0.62, 0.35, 0.125), (0.075, 0.036, 0.015), rough=(0.12, 0.28), edge=0.0022)
        self.matters.append((nut, 'spout'))
        points, faces = read(self.folder, 'sharp0')
        self.sharp = mesh_of('sharp', points, faces, [nut.it], flat=True)
        outward(modified(self.sharp, ('WELD', {'merge_threshold': 1e-5})))
        self.sharp.data.polygons.foreach_set('use_smooth', [False] * len(self.sharp.data.polygons))
        self.water = clear_water('water', (0.34, 0.78, 0.94), stirred=0.14)
        self.wet = melted(self.folder, 'wet', groups['wet'], self.water.it, 0.0014, 2)
        self.creep = self.trickle()
        # The blade: all that is in front of it is taken away, from a height up.
        self.blades = [self.box(name, matter.it) for name, matter in (('blade', sawn), ('blade-water', self.water))]
        for thing, blade in ((self.body, 0), (self.sharp, 0), (self.wet, 1), (self.creep, 1)):
            without(thing, self.blades[blade], 'EXACT' if thing is self.sharp else 'MANIFOLD')

    def box(self, name, matter):
        corners = np.array([(x, y, z) for x in (-0.9, 0.9) for y in (-1, 0) for z in (0, 1)], float)
        faces = np.array([(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
        thing = mesh_of(name, corners, faces, [matter], flat=True)
        thing.hide_render = True
        thing.display_type = 'WIRE'
        return thing

    def trickle(self):
        """What a worn washer lets by: a thread of water along the floor of the way, round the bend, and down."""
        way = [(0.040, 0.5478), (0.072, 0.5476), (0.094, 0.5452), (0.120, 0.5250), (0.150, 0.5155), (0.186, 0.4960), (0.212, 0.4640), (0.2235, 0.4300), (0.2262, 0.3850), (0.2262, 0.3300), (0.2262, 0.3060)]
        curve = bpy.data.curves.new('creep', 'CURVE')
        curve.dimensions = '3D'
        curve.bevel_depth = 1.0
        curve.bevel_resolution = 6
        curve.use_fill_caps = True
        line = curve.splines.new('NURBS')
        line.points.add(len(way) - 1)
        line.order_u, line.use_endpoint_u, line.resolution_u = 4, True, 40
        for i, (point, (x, y)) in enumerate(zip(line.points, way)):
            point.co = (x, 0.004, y, 1)
            point.radius = 0.0062 + 0.0022 * math.sin(i * 2.3)
        thing = bpy.data.objects.new('creep', curve)
        bpy.context.scene.collection.objects.link(thing)
        clear = clear_water('creep', None, stirred=0.5)
        self.running = clear
        mesh = bpy.data.meshes.new_from_object(thing.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(thing)
        mesh.materials.clear()
        mesh.materials.append(clear.it)
        thread = bpy.data.objects.new('creep', mesh)
        bpy.context.scene.collection.objects.link(thread)
        return modified(thread, ('REMESH', {'mode': 'VOXEL', 'voxel_size': 0.0012}), ('SMOOTH', {'factor': 0.5, 'iterations': 4}))

    def set(self, before, now, after, glows, time_now, still):
        for thing in self.things():
            thing.hide_render = still
        if still:
            return
        for i, thing in enumerate(self.pieces):
            last = None
            for frame, moment in enumerate((before, now, after)):
                own = TURN @ Matrix(np.array(moment['pieces'][i]).reshape(4, 4).T.tolist()) @ BACK
                where, turn, _ = own.decompose()
                if last and last.dot(turn) < 0:
                    turn.negate()
                last = turn
                thing.location, thing.rotation_quaternion = where, turn
                keyed(thing, frame, 'location', 'rotation_quaternion')
            straight(thing)
        state = now['now']
        blade = self.told['blade']
        at = blade['from'] + (blade['to'] - blade['from']) * min(1.0, state['open'] * 1.02)
        for matter, part in self.matters:
            dials = {'blade': at, 'cutting': clamp(4.4 * state['open'] * (1 - state['open'])), 'wrong': glows.get(part, {}).get('wrong', 0.0), 'new': glows.get(part, {}).get('new', 0.0)}
            for name, dial in matter.dials.items():
                if name in dials:
                    dial.outputs[0].default_value = dials[name]
        if not self.told['groups']:
            return
        for thing, back in zip(self.blades, (0.0, 0.0011)):
            thing.location = (0, -(at - back), blade['above'])
        cut = state['open'] > 0.002
        for thing in (self.body, self.sharp, self.wet, self.creep):
            thing.modifiers['cut'].show_render = thing.modifiers['cut'].show_viewport = cut
        self.wet.hide_render = state['supply'] < 0.5 or not cut
        self.creep.hide_render = state['supply'] < 0.5 or state['worn'] < 0.5 or not cut
        for water in (self.water, self.running):
            for name, dial in water.dials.items():
                dial.outputs[0].default_value = -time_now * (0.02 if water is self.water else 0.07)


class Name:
    """Our name over the water. The picture itself is laid on at the end, untouched (set.ts); here it only gives its light and is mirrored."""

    def __init__(self, sign, size, logo):
        whole = bpy.data.images.load(logo)
        wide, high = whole.size
        pixels = np.array(whole.pixels[:], 'f4').reshape(high, wide, 4)[::-1]
        cut = pixels[1062:1252, 110:970].copy()
        rows = np.arange(190)[:, None]
        columns = np.arange(860)[None, :]
        fade = np.clip((rows - 17) / 12, 0, 1) * np.clip((171 - rows) / 8, 0, 1) * np.clip((columns - 42) / 8, 0, 1) * np.clip((844 - columns) / 8, 0, 1)
        cut[:, :, 3] = 1
        cut[:, :, :3] *= (np.clip((cut[:, :, :3].max(2) - 0.08) / 0.24, 0, 1) * fade)[:, :, None]
        image = bpy.data.images.new('name', 860, 190)
        image.pixels.foreach_set(cut[::-1].ravel())
        image.pack()
        m = Matter('name')
        picture = m.node('TexImage', image=image)
        light, clear, both = m.node('Emission'), m.node('BsdfTransparent'), m.node('AddShader')
        m.link(picture.outputs[0], light.inputs['Color']).link(m.dial('lit'), light.inputs['Strength'])
        m.link(light.outputs[0], both.inputs[0]).link(clear.outputs[0], both.inputs[1])
        m.link(both.outputs[0], m.tree.nodes['Material Output'].inputs['Surface'])
        self.matter, self.sign, self.size = m, sign, size
        self.it = mesh_of('name', np.array([(-0.5, 0, -0.5), (0.5, 0, -0.5), (0.5, 0, 0.5), (-0.5, 0, 0.5)], float), np.array([(0, 1, 2, 3)]), [m.it], flat=True)
        own = self.it.data.uv_layers.new(name='at')
        own.data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1])
        self.it.visible_camera = False

    def set(self, view, now):
        lit = 0.0 if not self.sign['at'] <= now < self.sign['until'] else 1 - (1 - min(1.0, (now - self.sign['at']) / 0.5)) ** 3
        self.it.hide_render = lit <= 0
        far = (Vector(view['from']) - Vector(view['to'])).length
        high = 2 * far * math.tan(math.radians(view['fov']) / 2)
        wide = self.sign['wide'] * high * self.size[0] / self.size[1]
        self.it.scale = (wide, 1, wide * 190 / 860)
        self.it.location = place(view['to']) + Vector((0, 0, (0.5 - self.sign['y']) * high))
        self.matter.dials['lit'].outputs[0].default_value = 1.6 * lit


def studio():
    """The lamps of the app's studio (studioLight.ts), hung where they really would be."""
    middle = (0, 0, 0.5)
    lamps = [
        lamp('key', (-1.7, -1.7, 2.5), middle, (2.3, 0.62), 58, (1.0, 0.85, 0.66)),
        lamp('rear', (0.4, 2.3, 1.9), middle, (3.0, 0.32), 46, (1.0, 0.87, 0.68)),
        lamp('cool', (2.5, -0.7, 0.9), middle, (0.26, 1.9), 15, (0.56, 0.76, 1.0)),
        lamp('low', (-2.4, -1.0, 0.45), middle, (0.20, 1.2), 9, (1.0, 0.74, 0.46)),
        # What is behind whoever looks: it only fills what shines.
        lamp('wall', (-2.1, -4.6, 2.3), middle, (2.6, 2.2), 26, (1.0, 0.93, 0.84)),
    ]
    world = bpy.data.worlds.new('night')
    bpy.context.scene.world = world
    world.use_nodes = True
    # The room: dark, but not nothing. What shines finds a grey band at the height of the eyes, and a ceiling.
    tree = world.node_tree
    where, height, ramp = (tree.nodes.new(f'ShaderNode{kind}') for kind in ('TexCoord', 'SeparateXYZ', 'ValToRGB'))
    half = tree.nodes.new('ShaderNodeMath')
    half.operation, half.inputs[1].default_value, half.inputs[2].default_value = 'MULTIPLY_ADD', 0.5, 0.5
    for out, into in ((where.outputs['Generated'], height.inputs[0]), (height.outputs['Z'], half.inputs[0]), (half.outputs[0], ramp.inputs[0]), (ramp.outputs[0], tree.nodes['Background'].inputs[0])):
        tree.links.new(out, into)
    ramp.color_ramp.interpolation = 'EASE'
    stops = ((0.0, (0.002, 0.002, 0.003)), (0.46, (0.010, 0.011, 0.014)), (0.56, (0.085, 0.082, 0.080)), (0.70, (0.022, 0.026, 0.034)), (1.0, (0.060, 0.066, 0.078)))
    while len(ramp.color_ramp.elements) < len(stops):
        ramp.color_ramp.elements.new(0.5)
    for stop, (at, color) in zip(ramp.color_ramp.elements, stops):
        stop.position, stop.color = at, (*color, 1)
    tree.nodes['Background'].inputs[1].default_value = 1.0
    # Far behind, a wall with a little of the warm lamp on it, so that the dark has a depth.
    wall = Matter('wall')
    wall.give(Base_Color=(0.030, 0.032, 0.038), Roughness=0.9)
    mesh_of('far wall', np.array([(-14, 5.5, -1), (14, 5.5, -1), (14, 5.5, 12), (-14, 5.5, 12)], float), np.array([(0, 1, 2, 3)]), [wall.it])
    spot = bpy.data.lights.new('on the wall', 'SPOT')
    spot.energy, spot.color, spot.spot_size, spot.spot_blend, spot.shadow_soft_size = 480, (1.0, 0.80, 0.60), math.radians(62), 1.0, 0.4
    thing = bpy.data.objects.new('on the wall', spot)
    thing.location = (-1.3, 2.8, 3.6)
    thing.rotation_euler = (Vector((-0.7, 5.5, 1.5)) - thing.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(thing)
    return lamps, thing


def main():
    asked = argparse.ArgumentParser()
    for name in ('score', 'cast', 'out', 'frames'):
        asked.add_argument(name)
    asked.add_argument('--wide', type=int, default=1080)
    asked.add_argument('--rays', type=int, default=128)
    asked.add_argument('--share', default='0/1')
    asked.add_argument('--logo', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../../platform/public/brand/logo-1080.webp'))
    asked.add_argument('--scene', action='store_true')
    asked.add_argument('--kept', action='store_true')
    asked = asked.parse_args()
    score = json.load(open(asked.score))
    os.makedirs(asked.out, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    began = time.time()
    lamps, spot = studio()
    camera, drips = Camera(), Drips(score, scene)
    machines = {stage: Machine(os.path.join(asked.cast, stage)) for stage in sorted({shot['stage'] for shot in score['shots']} - {'water'})}
    name = Name(score['sign'], score['size'], asked.logo) if score.get('sign') else None
    camera_settings(scene, asked.wide, score['size'], asked.rays)
    powers = [(light, light.data.energy) for light in (*lamps, spot)]
    places = [light.location.copy() for light in lamps]
    scene.render.use_persistent_data = asked.kept
    print(f'the set is ready: {time.time() - began:.1f} s', flush=True)

    fps = score['fps']
    starts = [round(shot['start'] * fps) for shot in score['shots']]
    last_one = starts[-1] + len(score['shots'][-1]['frames']) - 2
    mine, crew = (int(part) for part in asked.share.split('/'))
    spans = f'0-{last_one}' if asked.frames == 'all' else asked.frames
    wanted = [frame for span in spans.split(',') for first, *last in [span.split('-')] for frame in range(int(first), int(last[0] if last else first) + 1)]
    for number in wanted[mine::crew]:
        file = os.path.join(asked.out, f'{number:05d}.png')
        if os.path.exists(file):
            continue
        began = time.time()
        which = max(i for i, start in enumerate(starts) if start <= number)
        frames = score['shots'][which]['frames']
        i = number - starts[which]
        before, now, after = frames[max(0, i - 1)], frames[i], frames[min(len(frames) - 1, i + 1)]
        # A light does not come on at once: it follows what was asked, as in the app.
        glows = {}
        stage = score['shots'][which]['stage']
        for part in machines[stage].told['parts'] if stage in machines else ():
            for kind in ('wrong', 'new'):
                level = 1.0 if frames[0]['glows'].get(part) == kind else 0.0
                for moment in frames[1:i + 1]:
                    asked_for = 1.0 if moment['glows'].get(part) == kind else 0.0
                    level += (asked_for - level) * (1 - math.exp(-(5 if asked_for else 16) / fps))
                glows.setdefault(part, {})[kind] = level
        scene.animation_data_clear()
        for thing in (camera.it, drips.drop, *(piece for machine in machines.values() for piece in machine.pieces)):
            thing.animation_data_clear()
        moment = number / fps
        camera.set(before, now, after)
        for own, machine in machines.items():
            machine.set(before, now, after, glows, moment, own != stage)
        drips.set(moment, 1 / fps, stage != 'tap')
        if name:
            name.set(now['view'], moment)
        straight(drips.drop)
        for light, power in powers:
            # The cool lamp stays: it is the one that is seen in water. What only fills goes first.
            light.data.energy = power * {'cool': max(0.8, now['dim']), 'wall': now['dim'] ** 2.5}.get(light.name.split('.')[0], now['dim'])
        lamps[0].location = places[0] + Vector((now['light'][0] * 1.6, 0, now['light'][1] * 0.8))
        lamps[0].rotation_euler = (Vector((0, 0, 0.5)) - lamps[0].location).to_track_quat('-Z', 'Y').to_euler()
        scene.cycles.seed = number
        scene.frame_set(1)
        scene.render.filepath = file
        if asked.scene:
            bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.abspath(asked.out), 'scene.blend'))
            return
        bpy.ops.render.render(write_still=True)
        print(f'picture {number}: {time.time() - began:.1f} s', flush=True)


main()
