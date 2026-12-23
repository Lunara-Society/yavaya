"""Pictures of things that are sold, for the stalls and the ads in the films: nobody's photos, made here.
  python goods.py <out-dir> [name,name…|all] [pixels] [rays]"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, '..', 'blender'), HERE]
import bpy
import numpy as np
from mathutils import Vector

from stuff import Camera, Matter, camera_settings, lamp, mesh_of, place

out, only, size, rays = [*sys.argv[1:], *(None, 'all', 900, 64)[len(sys.argv[1:]):]]


def paint(name, color, rough=0.45, metal=0.0, coat=0.0, grain=0.0, scale=30):
    m = Matter(name)
    m.give(Base_Color=color, Roughness=rough, Metallic=metal, Coat_Weight=coat, Coat_Roughness=0.08)
    if grain:
        m.bumps(m.noise(scale, 6), grain, 0.004)
    return m


def tube(points, wide, matter, closed=False, smooth=True):
    curve = bpy.data.curves.new('tube', 'CURVE')
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution, curve.use_fill_caps = '3D', wide / 2, 4, True
    line = curve.splines.new('NURBS' if smooth else 'POLY')
    line.points.add(len(points) - 1)
    for point, (x, y, z) in zip(line.points, points):
        point.co = (x, -z, y, 1)
    line.use_cyclic_u = closed
    if smooth:
        line.use_endpoint_u, line.order_u, curve.resolution_u = not closed, min(4, len(points)), 10
    curve.materials.append(matter.it)
    thing = bpy.data.objects.new('tube', curve)
    bpy.context.scene.collection.objects.link(thing)
    return thing


def ring(middle, across, wide, matter, axis='z', many=72):
    x, y, z = middle
    turn = np.linspace(0, 2 * math.pi, many, endpoint=False)
    where = {'z': lambda a: (x + across * math.cos(a), y + across * math.sin(a), z), 'y': lambda a: (x + across * math.cos(a), y, z + across * math.sin(a))}[axis]
    return tube([where(a) for a in turn], wide, matter, closed=True)


def turned(profile, matter, middle=(0, 0, 0), many=128, uv=False):
    """What a potter makes: `profile` is how far from the middle and how high, from the foot to the lip."""
    x, y, z = middle
    points = np.array([(x + far * math.cos(a), -(z + far * math.sin(a)), y + high) for far, high in profile for a in np.linspace(0, 2 * math.pi, many, endpoint=False)])
    faces = np.array([(i * many + k, i * many + (k + 1) % many, (i + 1) * many + (k + 1) % many, (i + 1) * many + k) for i in range(len(profile) - 1) for k in range(many)])
    return mesh_of('turned', points, faces, [matter.it])


def box(middle, wide, matter, round_=0.004, turn=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=place(middle))
    thing = bpy.context.object
    thing.scale, thing.rotation_euler = (wide[0], wide[2], wide[1]), (0, 0, turn)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    soft = thing.modifiers.new('soft', 'BEVEL')
    soft.width, soft.segments = round_, 3
    thing.data.materials.append(matter.it)
    return thing


def smooth_path(keys, many):
    """Through all the points, softly."""
    keys = np.array(keys, float)
    out_ = []
    for i in range(len(keys) - 1):
        a, b, c, d = keys[max(0, i - 1)], keys[i], keys[i + 1], keys[min(len(keys) - 1, i + 2)]
        for t in np.linspace(0, 1, many, endpoint=i == len(keys) - 2):
            out_.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return [tuple(point) for point in out_]


def wood(name='wood', light=(0.52, 0.30, 0.14), dark=(0.26, 0.12, 0.045), stretch=(1, 1, 9)):
    m = Matter(name)
    grain = m.noise(7, 9, stretch, 0.62)
    m.give(Base_Color=m.mixed(m.between(grain, 0.34, 0.68), light, dark), Roughness=m.between(grain, 0.3, 0.7, 0.32, 0.5), Coat_Weight=0.25, Coat_Roughness=0.2)
    m.bumps(grain, 0.12, 0.003)
    return m


def bike():
    blue, black, steel, tyre = paint('blue', (0.012, 0.13, 0.36), 0.25, 0.25, 0.9), paint('black', (0.012, 0.012, 0.014), 0.5), paint('steel', (0.72, 0.72, 0.74), 0.22, 1.0), paint('tyre', (0.014, 0.014, 0.015), 0.75, grain=0.3, scale=90)
    back, front, high = (-0.53, 0.34), (0.55, 0.34), 0.34
    for x, y in (back, front):
        ring((x, y, 0), 0.315, 0.05, tyre)
        ring((x, y, 0), 0.284, 0.018, steel)
        ring((x, y, 0), 0.020, 0.030, steel)
        for k in range(28):
            a = 2 * math.pi * k / 28
            b = a + (0.42 if k % 2 else -0.42)
            tube([(x + 0.018 * math.cos(b), y + 0.018 * math.sin(b), 0.022 * (-1) ** (k // 2)), (x + 0.284 * math.cos(a), y + 0.284 * math.sin(a), 0)], 0.0024, steel, smooth=False)
    crank, seat, head, neck = (-0.10, 0.30, 0), (-0.225, 0.80, 0), (0.375, 0.86, 0), (0.41, 0.735, 0)
    for a, b, wide in ((crank, seat, 0.032), (crank, neck, 0.040), (seat, head, 0.034), ((head[0] - 0.012, head[1] + 0.03, 0), (neck[0] + 0.012, neck[1] - 0.03, 0), 0.046)):
        tube([a, b], wide, blue, smooth=False)
    for side in (-1, 1):
        tube([(*back, side * 0.052), (-0.32, 0.325, side * 0.045), (crank[0], crank[1], side * 0.02)], 0.020, blue)
        tube([(*back, side * 0.052), (-0.33, 0.62, side * 0.034), (seat[0] + 0.01, seat[1] - 0.04, side * 0.012)], 0.016, blue)
        tube([(neck[0] + 0.012, neck[1] - 0.02, side * 0.02), (0.445, 0.66, side * 0.058), (*front, side * 0.055)], 0.028, black)
        tube([(head[0] + 0.03, head[1] + 0.115, 0), (head[0] + 0.02, head[1] + 0.13, side * 0.10), (head[0] - 0.02, head[1] + 0.135, side * 0.30)], 0.024, black)
        tube([(head[0] - 0.012, head[1] + 0.134, side * 0.23), (head[0] - 0.03, head[1] + 0.136, side * 0.34)], 0.034, tyre, smooth=False)
        tube([(crank[0], crank[1], side * 0.05), (crank[0] + side * 0.11, crank[1] - side * 0.125, side * 0.068)], 0.020, steel, smooth=False)
        box((crank[0] + side * 0.11, crank[1] - side * 0.125, side * 0.11), (0.09, 0.02, 0.07), black)
    tube([(head[0] - 0.012, head[1] + 0.03, 0), (head[0] - 0.02, head[1] + 0.09, 0), (head[0] + 0.03, head[1] + 0.115, 0)], 0.030, black)
    tube([seat, (seat[0] - 0.030, seat[1] + 0.125, 0)], 0.026, steel, smooth=False)
    for k in range(9):
        t = k / 8
        ring((seat[0] - 0.14 + 0.24 * t, seat[1] + 0.140 + 0.012 * math.sin(3 * t), 0), 0.001, 0.05, black, 'y', 8)
    saddle = []
    for t in np.linspace(0, 1, 12):
        half = 0.072 * (1 - t) ** 1.5 + 0.018
        saddle.append([(seat[0] - 0.155 + 0.26 * t, seat[1] + 0.150 - 0.030 * abs(a) ** 3 + 0.012 * (1 - t) ** 2, half * a) for a in np.linspace(-1, 1, 9)])
    points = np.array([(x, -z, y) for row in saddle for x, y, z in row])
    faces = np.array([(i * 9 + k, i * 9 + k + 1, (i + 1) * 9 + k + 1, (i + 1) * 9 + k) for i in range(11) for k in range(8)])
    thing = mesh_of('saddle', points, faces, [black.it])
    thick = thing.modifiers.new('thick', 'SOLIDIFY')
    thick.thickness, thick.offset = 0.034, -1
    ring((crank[0], crank[1], 0.045), 0.085, 0.010, steel)
    ring((crank[0], crank[1], 0.045), 0.060, 0.010, steel)
    ring((*back, 0.045), 0.042, 0.022, steel)
    for sign in (-1, 1):
        tube([(crank[0], crank[1] + sign * 0.088, 0.045), (back[0], back[1] + sign * 0.050, 0.045)], 0.009, black, smooth=False)
    return (0.55, 0.92, 2.9), (0.0, 0.50, 0), 33


def hammock():
    stripes = ((0.70, 0.055, 0.035), (0.86, 0.50, 0.06), (0.035, 0.19, 0.27), (0.80, 0.72, 0.58), (0.09, 0.30, 0.12))
    many, long_ = 92, 64
    rows = [[] for _ in stripes]
    points, faces, which = [], [], []
    for i in range(long_ + 1):
        t = i / long_ * 2 - 1
        spread = 0.50 * (1 - abs(t) ** 2.6) + 0.05
        for k in range(many + 1):
            s = k / many * 2 - 1
            deep = 0.52 * (1 - t * t) * (1 - 0.35 * abs(s) ** 2.2)
            points.append((t * 1.05, -(s * spread + 0.02 * math.sin(9 * t + 5 * s)), 1.02 - deep + 0.010 * math.sin(17 * s + 3 * t)))
    for i in range(long_):
        for k in range(many):
            faces.append((i * (many + 1) + k, i * (many + 1) + k + 1, (i + 1) * (many + 1) + k + 1, (i + 1) * (many + 1) + k))
            which.append((k * 23 // many) * 7 % len(stripes))
    matters = []
    for n, color in enumerate(stripes):
        m = paint(f'thread {n}', color, 0.85)
        weave = m.node('TexChecker', Scale=150.0)
        m.link(m.node('TexCoord').outputs['Object'], weave.inputs['Vector'])
        m.bumps(m.math('ADD', weave.outputs['Fac'], m.noise(60, 4)), 0.7, 0.006)
        matters.append(m.it)
    thing = mesh_of('cloth', np.array(points), np.array(faces), matters)
    thing.data.polygons.foreach_set('material_index', which)
    thick = thing.modifiers.new('thick', 'SOLIDIFY')
    thick.thickness = 0.012
    rope, post = paint('rope', (0.78, 0.68, 0.50), 0.9), wood('post', (0.34, 0.20, 0.10), (0.16, 0.08, 0.03), (6, 6, 1))
    for side in (-1, 1):
        for k in range(15):
            s = k / 14 * 2 - 1
            tube([(side * 1.04, 1.02 + 0.004 * k, s * 0.055), (side * 1.20, 1.12, s * 0.030), (side * 1.36, 1.24, 0)], 0.010, rope)
        ring((side * 1.36, 1.25, 0), 0.03, 0.014, rope)
        tube([(side * 1.38, 1.26, 0), (side * 1.52, 1.36, 0)], 0.022, rope, smooth=False)
        for k in range(12):
            z = -0.40 + 0.80 * k / 11
            low = 1.02 - 0.52 * 0.66
        tube([(side * 1.56, 0, 0), (side * 1.55, 0.9, 0.01), (side * 1.56, 1.75, 0)], 0.11, post)
    return (0.9, 1.75, 4.0), (0, 0.80, 0), 34


def pot():
    m = Matter('clay')
    tall = m.node('SeparateXYZ')
    m.link(m.node('NewGeometry').outputs['Position'], tall.inputs[0])
    waves = m.node('TexWave', wave_type='BANDS', bands_direction='Z', Scale=11.0, Distortion=0.0)
    m.link(m.node('TexCoord').outputs['Object'], waves.inputs['Vector'])
    band = m.math('MULTIPLY', m.between(tall.outputs['Z'], 0.30, 0.305), m.between(tall.outputs['Z'], 0.52, 0.525, 1.0, 0.0))
    angle = m.math('ARCTAN2', tall.outputs['Y'], tall.outputs['X'])
    teeth = m.math('ABSOLUTE', m.math('SINE', m.math('MULTIPLY', angle, 9.0)))
    middle = m.math('SUBTRACT', m.math('MULTIPLY', m.math('SUBTRACT', tall.outputs['Z'], 0.32), 5.4), teeth)
    tooth = m.math('MULTIPLY', band, m.between(middle, -0.02, 0.02, 1.0, 0.0))
    lines = m.math('MULTIPLY', band, m.between(m.math('ABSOLUTE', m.math('SUBTRACT', m.math('ABSOLUTE', m.math('SUBTRACT', tall.outputs['Z'], 0.41)), 0.098)), 0.004, 0.007, 1.0, 0.0))
    clay = m.mixed(m.between(m.noise(5, 7), 0.35, 0.7), (0.40, 0.105, 0.035), (0.29, 0.065, 0.02))
    m.give(Base_Color=m.mixed(lines, m.mixed(tooth, m.mixed(band, clay, (0.72, 0.52, 0.32)), (0.030, 0.018, 0.014)), (0.030, 0.018, 0.014)), Roughness=0.38, Coat_Weight=0.35, Coat_Roughness=0.22)
    m.bumps(m.noise(70, 4), 0.10, 0.002)
    keys = [(0.0, 0.0), (0.11, 0.0), (0.135, 0.02), (0.21, 0.14), (0.275, 0.30), (0.285, 0.42), (0.235, 0.54), (0.145, 0.62), (0.115, 0.68), (0.135, 0.735), (0.160, 0.755), (0.150, 0.765), (0.120, 0.74), (0.100, 0.68), (0.12, 0.60)]
    turned(smooth_path(keys, 9), m)
    small = [(far * 0.52, high * 0.40) for far, high in keys]
    turned(smooth_path(small, 7), m, (0.47, 0, 0.16))
    return (0.5, 0.92, 2.5), (0.11, 0.37, 0), 25


def guitar():
    top, side_, dark, steel, ivory = wood('spruce', (0.80, 0.53, 0.24), (0.66, 0.38, 0.14), (14, 1, 1)), wood('rose', (0.22, 0.075, 0.03), (0.08, 0.022, 0.01)), paint('ebony', (0.012, 0.009, 0.008), 0.35, coat=0.4), paint('steel', (0.75, 0.70, 0.60), 0.25, 1.0), paint('ivory', (0.85, 0.80, 0.68), 0.4)
    half = smooth_path([(0.0, 0.0), (0.12, 0.004), (0.185, 0.07), (0.182, 0.155), (0.125, 0.25), (0.118, 0.29), (0.140, 0.37), (0.110, 0.44), (0.04, 0.462), (0.0, 0.463)], 8)
    shape = half + [(-x, y) for x, y in reversed(half[1:-1])]
    n = len(shape)
    deep = 0.095
    points = np.array([(x, 0.0, y) for x, y in shape] + [(x, deep, y) for x, y in shape])
    body = mesh_of('front', points[:n] * 1.0, np.array([range(n)]), [top.it], flat=True)
    mesh_of('back', points[n:], np.array([range(n)[::-1]]), [side_.it], flat=True)
    mesh_of('sides', points, np.array([(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]), [side_.it])
    tube([(x, y, 0.001) for x, y in shape], 0.007, ivory, closed=True)
    hole = np.array([(0.044 * math.cos(a), -0.0012, 0.305 + 0.044 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 64, endpoint=False)])
    mesh_of('hole', hole, np.array([range(64)]), [dark.it], flat=True)
    for far in (0.049, 0.057):
        ring((0, 0.305, 0.001), far, 0.0035, dark if far < 0.05 else side_)
    box((0, 0.62, 0.010), (0.054, 0.52, 0.018), dark)
    box((0, 0.60, -0.012), (0.050, 0.48, 0.030), side_, 0.012)
    box((0, 0.955, -0.010), (0.070, 0.17, 0.018), side_, 0.006)
    box((0, 0.118, 0.007), (0.15, 0.022, 0.012), dark)
    for k in range(15):
        box((0, 0.875 - 0.505 * (1 - 0.9439 ** (k + 1)) * 1.02, 0.0198), (0.054, 0.0018, 0.0022), steel, 0.0005)
    box((0, 0.879, 0.020), (0.054, 0.006, 0.010), ivory, 0.001)
    for k in range(6):
        x = (k - 2.5) * 0.0083
        tube([(x * 1.35, 0.118, 0.016), (x, 0.879, 0.0262), (x * 1.6, 0.92 + 0.02 * (k % 3), 0.004)], 0.0013, steel, smooth=False)
        side = -1 if k < 3 else 1
        y = 0.905 + 0.045 * (k % 3)
        tube([(side * 0.034, y, -0.010), (side * 0.050, y, -0.010)], 0.005, steel, smooth=False)
        box((side * 0.057, y, -0.010), (0.016, 0.020, 0.008), ivory, 0.003)
    for thing in list(bpy.context.scene.collection.objects):
        if thing.type in ('MESH', 'CURVE'):
            thing.matrix_world = __import__('mathutils').Matrix.Rotation(math.radians(-9), 4, 'Y') @ __import__('mathutils').Matrix.Rotation(math.radians(-10), 4, 'X') @ thing.matrix_world
    return (0.42, 0.72, 2.7), (0.04, 0.50, 0), 25


def bread():
    straw, crust, sugar = Matter('straw'), Matter('crust'), Matter('sugar')
    weave = straw.node('TexBrick', Scale=1.0, offset=0.5)
    straw.give(Base_Color=straw.mixed(straw.between(straw.noise(20, 6), 0.3, 0.7), (0.62, 0.41, 0.19), (0.36, 0.20, 0.075)), Roughness=0.7)
    top = crust.node('SeparateXYZ')
    crust.link(crust.node('NewGeometry').outputs['Normal'], top.inputs[0])
    crust.give(Base_Color=crust.mixed(crust.between(crust.math('ADD', top.outputs['Z'], crust.math('MULTIPLY', crust.noise(7, 6), 0.5)), 0.2, 1.15), (0.80, 0.50, 0.20), (0.42, 0.155, 0.035)), Roughness=0.36, Coat_Weight=0.25, Coat_Roughness=0.3)
    crust.bumps(crust.noise(26, 7), 0.25, 0.006)
    sugar.give(Base_Color=(0.93, 0.80, 0.55), Roughness=0.75)
    sugar.bumps(sugar.noise(120, 3), 0.9, 0.006)
    for row in range(9):
        far, high = 0.30 + 0.013 * row, 0.02 + 0.024 * row
        many = 60
        for phase in (0, 1):
            tube([((far + 0.007 * (-1) ** (k + phase + row)) * math.cos(2 * math.pi * k / many), high + 0.006 * phase, (far + 0.007 * (-1) ** (k + phase + row)) * math.sin(2 * math.pi * k / many)) for k in range(many)], 0.016, straw, closed=True)
    ring((0, 0.245, 0), 0.415, 0.034, straw, 'y')
    turned([(0.0, 0.01), (0.31, 0.012), (0.40, 0.23)], straw)
    chance = np.random.default_rng(4)
    spots = [(0.0, 0.0, 0.33)] + [(0.24 * math.cos(a), 0.24 * math.sin(a), 0.27) for a in np.linspace(0.2, 2 * math.pi + 0.2, 6, endpoint=False)] + [(0.115 * math.cos(a), 0.115 * math.sin(a), 0.385) for a in np.linspace(0.5, 2 * math.pi + 0.5, 3, endpoint=False)]
    for i, (x, z, y) in enumerate(spots):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=40, radius=0.105, location=place((x, y, z)))
        roll = bpy.context.object
        roll.scale, roll.rotation_euler = (1.0, 1.0, 0.62), (chance.uniform(-0.25, 0.25), chance.uniform(-0.25, 0.25), chance.uniform(0, 3))
        bpy.ops.object.shade_smooth()
        roll.data.materials.append(crust.it)
        if i % 2 == 0:
            turn = roll.matrix_world.copy()
            bpy.context.view_layer.update()
            for k in range(-2, 3):
                line = []
                for t in np.linspace(-1, 1, 13):
                    px, pz = k * 0.030, t * math.sqrt(max(0, 0.092 ** 2 - (k * 0.030) ** 2))
                    up = 0.62 * math.sqrt(max(0, 0.107 ** 2 - px * px - pz * pz))
                    at = roll.matrix_world @ Vector((px, pz, up / 0.62))
                    line.append((at.x, at.z, -at.y))
                tube(line, 0.013, sugar)
    return (0.35, 1.30, 2.2), (0, 0.22, 0), 27


GOODS = {'bike': bike, 'hammock': hammock, 'pot': pot, 'guitar': guitar, 'bread': bread}
for name in GOODS if only == 'all' else only.split(','):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    eye, aim, fov = GOODS[name]()
    # A wall and a floor of lime plaster in one piece, and the light of a window.
    wall = Matter('wall')
    wall.give(Base_Color=wall.mixed(wall.between(wall.noise(1.3, 8), 0.3, 0.75), (0.66, 0.56, 0.43), (0.52, 0.42, 0.30)), Roughness=0.92)
    wall.bumps(wall.noise(9, 9), 0.22, 0.010)
    bend = [(5.0, 0.0), (-0.7, 0.0)] + [(-0.7 - 0.5 * math.sin(a), 0.5 - 0.5 * math.cos(a)) for a in np.linspace(0.1, math.pi / 2, 12)] + [(-1.2, 5.0)]
    mesh_of('wall', np.array([(x, -z, y) for z, y in bend for x in (-6, 6)]), np.array([(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(bend) - 1)]), [wall.it])
    lamp('window', place((-2.6, 3.0, 2.4)), place((0, 0.4, 0)), (1.5, 1.8), 170, (1.0, 0.93, 0.82))
    lamp('sky', place((2.8, 2.2, 2.6)), place((0, 0.4, 0)), (2.4, 2.4), 34, (0.75, 0.86, 1.0))
    camera = Camera()
    view = {'view': {'from': eye, 'to': aim, 'fov': fov, 'open': 0.012, 'sharp': aim}}
    camera.set(view, view, view)
    scene = bpy.context.scene
    camera_settings(scene, int(size), (1, 1), int(rays))
    scene.render.use_motion_blur = False
    scene.view_settings.exposure = 0.5
    scene.render.image_settings.file_format, scene.render.image_settings.quality = 'JPEG', 92
    scene.frame_set(1)
    scene.render.filepath = os.path.join(out, name + '.jpg')
    bpy.ops.render.render(write_still=True)
    print('picture of', name, flush=True)
