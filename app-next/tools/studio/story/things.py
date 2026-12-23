"""What there is in the house of "La vida no viene con instrucciones": the sink with its tap, a table that is made from its boards, the
meter of the light, a fan, chairs, a slate, a bench where somebody waits. Each is made at the origin, with its back to the wall (z = 0)
and its front towards +z, in metres; house.py puts them where they are."""
import math
import os

import bpy
import numpy as np
from mathutils import Matrix, Vector

from goods import box, paint, ring, smooth_path, tube, turned, wood
from stuff import Matter, mesh_of, place

HERE = os.path.dirname(os.path.abspath(__file__))


def gathered(name, make):
    """Whatever `make` builds, hung from one point, so that it can be put anywhere."""
    before = set(bpy.data.objects)
    kept = make()
    whole = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(whole)
    for thing in set(bpy.data.objects) - before - {whole}:
        if thing.parent is None:
            thing.parent = whole
    return whole, kept


def stands(whole, x, z=0.0, y=0.0, turn=0.0):
    whole.location, whole.rotation_euler = place((x, y, z)), (0, 0, math.radians(turn))
    return whole


def concrete(name='concrete', wet=None):
    m = Matter(name)
    cloudy, fine = m.between(m.noise(3.2, 9, rough=0.64), 0.34, 0.72), m.noise(60, 6)
    m.give(Base_Color=m.mixed(cloudy, (0.34, 0.325, 0.30), (0.20, 0.19, 0.175)), Roughness=m.between(cloudy, 0, 1, 0.62, 0.42))
    m.bumps(m.math('ADD', m.math('MULTIPLY', cloudy, 0.6), fine), 0.35, 0.004)
    return m


def written(name, file, rough=0.8):
    """A sheet of paper with something printed on it; its picture is as wide as it is."""
    m = Matter(name)
    picture = m.node('TexImage', image=bpy.data.images.load(file), extension='EXTEND')
    m.link(m.node('TexCoord').outputs['UV'], picture.inputs['Vector'])
    m.give(Base_Color=picture.outputs[0], Roughness=rough)
    return m


def sheet(name, matter, wide, tall, curl=0.012, across=14, along=18):
    """It lies on its back (y up) or hangs, as whoever puts it turns it: here it stands, and its lower edge comes forward."""
    points, uv, faces = [], [], []
    for row in range(along + 1):
        v = row / along
        for k in range(across + 1):
            u = k / across
            points.append(((u - 0.5) * wide, -curl * (1 - v) ** 2 * (0.4 + abs(u - 0.5) * 1.2), v * tall))
            uv.append((u, v))
    for row in range(along):
        for k in range(across):
            a = row * (across + 1) + k
            faces.append((a, a + 1, a + across + 2, a + across + 1))
    thing = mesh_of(name, np.array(points), np.array(faces), [matter.it])
    thing.data.uv_layers.new(name='at').data.foreach_set('uv', np.array([uv[n] for face in faces for n in face]).ravel())
    return thing


# ---------------------------------------------------------------- the sink

RIM, POOL, SPOUT = 0.86, 0.71, (0.0, 1.075, 0.235)


def sink():
    """A sink of cement, as in every yard: the pool where the water waits, and beside it the ridges where one washes. Over it, the tap."""
    grey = concrete()
    brass = Matter('brass')
    worn = brass.between(brass.noise(9, 8, rough=0.62), 0.42, 0.72)
    brass.give(Base_Color=brass.mixed(worn, (0.86, 0.56, 0.20), (0.40, 0.215, 0.065)), Metallic=1.0, Roughness=brass.between(worn, 0, 1, 0.17, 0.40))
    brass.bumps(brass.noise(160, 3), 0.06, 0.0008)
    steel = paint('pipe', (0.46, 0.46, 0.47), 0.36, 1.0)
    blue = paint('cap', (0.02, 0.10, 0.34), 0.3, 0.0, 0.8)
    # The block, with the pool in it: four walls, a floor, and the slab with its ridges.
    left, right, front, back = -0.58, 0.62, 0.60, 0.0
    for middle, wide in (((-0.55, RIM / 2, 0.30), (0.06, RIM, 0.60)), ((0.09, RIM / 2, 0.30), (0.05, RIM, 0.60)), ((-0.23, RIM / 2, 0.03), (0.60, RIM, 0.06)), ((-0.23, RIM / 2, 0.57), (0.60, RIM, 0.06)), ((-0.23, 0.20, 0.30), (0.60, 0.40, 0.56))):
        box(middle, wide, grey, 0.012)
    box((0.37, 0.40, 0.30), (0.52, 0.80, 0.60), grey, 0.012)
    for k in range(13):
        tube([(0.14 + 0.0375 * k, 0.808 + 0.0, 0.05), (0.14 + 0.0375 * k, 0.800, 0.56)], 0.018, grey, smooth=False)
    # Still water, and the ring that each drop leaves in it.
    water = Matter('water')
    apart, where = water.node('SeparateXYZ'), water.node('TexCoord')
    water.link(where.outputs['Object'], apart.inputs[0])
    far = water.math('SQRT', water.math('ADD', water.math('POWER', water.math('SUBTRACT', apart.outputs['X'], SPOUT[0]), 2.0), water.math('POWER', water.math('ADD', apart.outputs['Y'], SPOUT[2]), 2.0)))
    age = water.dial('age', 1.0)
    front_ = water.math('MULTIPLY', age, 0.42)
    near_front = water.math('EXPONENT', water.math('MULTIPLY', water.math('POWER', water.math('DIVIDE', water.math('SUBTRACT', far, front_), 0.055), 2.0), -1.0))
    wave = water.math('MULTIPLY', water.math('MULTIPLY', water.math('SINE', water.math('MULTIPLY', water.math('SUBTRACT', far, front_), 260.0)), near_front), water.math('EXPONENT', water.math('MULTIPLY', age, -2.4)))
    water.give(Base_Color=(0.010, 0.020, 0.022), Roughness=0.02, IOR=1.33, Specular_IOR_Level=0.6)
    water.bumps(water.math('ADD', wave, water.math('MULTIPLY', water.noise(5, 3), 0.05)), 0.9, 0.012)
    pool = mesh_of('pool', np.array([(-0.53, -0.055, POOL), (0.07, -0.055, POOL), (0.07, -0.545, POOL), (-0.53, -0.545, POOL)], float), np.array([(0, 3, 2, 1)]), [water.it], flat=True)
    # The pipe comes up the wall; the tap comes out of it.
    x, y, z = SPOUT
    tube([(x, 0.0, 0.028), (x, y + 0.075, 0.028)], 0.027, steel, smooth=False)
    turned([(0.0, -0.022), (0.024, -0.022), (0.024, 0.022), (0.0, 0.022)], steel, (x, y + 0.085, 0.028), 24)
    lie = lambda profile, matter, at, many=48: _lying(profile, matter, at, many)
    lie([(0.0, 0.0), (0.030, 0.0), (0.030, 0.006), (0.016, 0.010), (0.015, 0.045), (0.022, 0.050), (0.025, 0.066), (0.025, 0.096), (0.021, 0.110), (0.015, 0.116), (0.0, 0.118)], brass, (x, y + 0.085, 0.030))
    turned([(0.0, 0.0), (0.020, 0.0), (0.024, 0.006), (0.024, 0.024), (0.019, 0.030), (0.017, 0.044), (0.010, 0.050), (0.0072, 0.054), (0.0072, 0.082), (0.0, 0.083)], brass, (x, y + 0.098, 0.112), 48)
    for a in (35, 125):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        tube([(x - 0.040 * c, y + 0.176, 0.112 - 0.040 * s), (x, y + 0.180, 0.112), (x + 0.040 * c, y + 0.176, 0.112 + 0.040 * s)], 0.012, brass)
        for side in (-1, 1):
            turned([(0.0, -0.008), (0.0062, -0.005), (0.0085, 0.0), (0.0062, 0.005), (0.0, 0.008)], brass, (x + side * 0.041 * c, y + 0.176, 0.112 + side * 0.041 * s), 24)
    turned([(0.0, 0.0), (0.0125, 0.0), (0.0125, 0.003), (0.010, 0.006), (0.0, 0.0072)], blue, (x, y + 0.184, 0.112), 32)
    tube([(x, y + 0.085, 0.130), (x, y + 0.086, 0.175), (x, y + 0.078, 0.212), (x, y + 0.052, z), (x, y + 0.012, z)], 0.027, brass)
    turned([(0.0098, 0.0), (0.0150, 0.0), (0.0165, 0.004), (0.0165, 0.017), (0.0140, 0.021), (0.0, 0.021)], brass, (x, y - 0.004, z), 48)
    drop = Matter('drop')
    drop.give(Base_Color=(1, 1, 1), Roughness=0.0, IOR=1.33, Transmission_Weight=1.0)
    made = turned([(0.0, 0.0), (0.0022, 0.0004), (0.0040, 0.0020), (0.0046, 0.0046), (0.0040, 0.0076), (0.0026, 0.0104), (0.0011, 0.0132), (0.0, 0.0146)], drop, (0, 0, 0), 32)
    return {'drop': made, 'water': water, 'pool': pool}


def _lying(profile, matter, at, many):
    """The same as `turned`, but it comes out of the wall: `profile` is how thick it is and how far out."""
    x, y, z = at
    points = np.array([(x + far * math.cos(a), -(z + out), y + far * math.sin(a)) for far, out in profile for a in np.linspace(0, 2 * math.pi, many, endpoint=False)])
    faces = np.array([(i * many + k, (i + 1) * many + k, (i + 1) * many + (k + 1) % many, i * many + (k + 1) % many) for i in range(len(profile) - 1) for k in range(many)])
    return mesh_of('lying', points, faces, [matter.it])


def drips(kept, now, every=1.0, first=0.0):
    """A drop gathers, lets go, and is in the water a quarter of a second later; the ring that it leaves grows until the next one."""
    drop, water = kept['drop'], kept['water']
    height = SPOUT[1] - 0.004 - POOL
    falls = math.sqrt(2 * height / 9.81)
    part = (now - first) % every
    lets_go = every - falls
    x, y, z = SPOUT
    if part < lets_go:
        grown_ = min(1.0, part / (lets_go * 0.92)) ** 0.6
        drop.scale = (0.35 + 0.65 * grown_,) * 3
        drop.location = place((x, y - 0.004 - 0.0146 * grown_ * 0.86, z))
    else:
        fell = 0.5 * 9.81 * (part - lets_go) ** 2
        drop.scale = (0.96, 0.96, 1.0 + 2.2 * (part - lets_go))
        drop.location = place((x, y - 0.018 - fell, z))
    drop.hide_render = part >= every - 0.012
    water.dials['age'].outputs[0].default_value = part + 0.0 if now >= first else 9.0


# ---------------------------------------------------------------- a table that is made from its boards

LONG, DEEP, HIGH = 1.20, 0.58, 0.75


def table_parts():
    """What the list of the app says: four boards on top, four legs, two long rails and two short ones. Where each one is on the finished table,
    and how large: ((middle), (to the right, up, towards us))."""
    top = [((0.0, HIGH - 0.0125, -DEEP / 2 + 0.145 * k + 0.0725), (LONG, 0.025, 0.1435)) for k in range(4)]
    legs = [((sx * (LONG / 2 - 0.095), (HIGH - 0.025) / 2, sz * (DEEP / 2 - 0.085)), (0.066, HIGH - 0.025, 0.066)) for sx in (-1, 1) for sz in (-1, 1)]
    long_ = [((0.0, HIGH - 0.075, sz * (DEEP / 2 - 0.085)), (LONG - 0.256, 0.095, 0.024)) for sz in (-1, 1)]
    short = [((sx * (LONG / 2 - 0.095), HIGH - 0.075, 0.0), (0.024, 0.095, DEEP - 0.236)) for sx in (-1, 1)]
    return legs + long_ + short + top


def table():
    """Its parts, each a thing of its own, so that they can come one after the other."""
    m = Matter('pine')
    each = m.node('ObjectInfo').outputs['Random']
    vein = m.noise(3.0, 9, (1.2, 14, 14), 0.60)
    knots = m.between(m.noise(2.2, 3, (0.8, 5, 5)), 0.66, 0.74)
    pale = m.mixed(each, (0.68, 0.44, 0.22), (0.58, 0.345, 0.155))
    m.give(Base_Color=m.mixed(m.math('MULTIPLY', knots, 0.55), m.mixed(m.math('MULTIPLY', m.between(vein, 0.35, 0.72), 0.6), pale, (0.44, 0.235, 0.095)), (0.20, 0.090, 0.035)), Roughness=0.52)
    m.bumps(vein, 0.10, 0.002)
    parts = []
    for (_, wide) in table_parts():
        # Along the grain is its longest side: it is made lying along x, and turned to where it belongs.
        parts.append(box((0, 0, 0), wide, m, 0.0035))
    return parts


def leaning(k):
    """Where the part number `k` waits, against the wall, before it is a table: its middle, and how it is turned (around z, then leaning)."""
    wide = table_parts()[k][1]
    x = (-0.80, -0.70, -0.60, -0.50, -0.34, -0.20, 0.52, 0.60, -0.02, 0.14, 0.30, 0.46)[k]
    return x, wide


# ---------------------------------------------------------------- the light

def meter():
    """The meter of the electricity, under its glass: a wheel that turns, and the numbers that it turns."""
    grey, dark, glass, metal = paint('case', (0.30, 0.31, 0.32), 0.5, 0.4), paint('dark', (0.03, 0.03, 0.032), 0.5), Matter('dome'), paint('wheel', (0.72, 0.72, 0.74), 0.28, 1.0)
    glass.give(Base_Color=(1, 1, 1), Roughness=0.02, IOR=1.45, Transmission_Weight=1.0)
    board = wood('board', (0.30, 0.17, 0.085), (0.16, 0.085, 0.038), (1, 1, 9))
    box((0, 0.0, 0.012), (0.30, 0.42, 0.024), board, 0.006)
    _lying([(0.0, 0.024), (0.098, 0.024), (0.098, 0.052), (0.090, 0.060), (0.0, 0.060)], grey, (0, 0.03, 0), 64)
    box((0, -0.085, 0.045), (0.12, 0.085, 0.045), grey, 0.008)
    face = written('dial', os.path.join(HERE, 'films', 'goods', 'meter.jpg'), 0.5)
    plate = mesh_of('dial', np.array([(-0.062, -0.074, -0.012), (0.062, -0.074, -0.012), (0.062, -0.074, 0.088), (-0.062, -0.074, 0.088)], float), np.array([(0, 1, 2, 3)]), [face.it], flat=True)
    plate.data.uv_layers.new(name='at').data.foreach_set('uv', np.array([(0, 0), (1, 0), (1, 1), (0, 1)], float).ravel())
    wheel = turned([(0.0, 0.0), (0.058, 0.0), (0.0585, 0.0010), (0.0585, 0.0022), (0.058, 0.0032), (0.0, 0.0032)], metal, (0, 0, 0), 96)
    mark = box((0.0, 0.0016, 0.0560), (0.012, 0.0036, 0.0060), dark, 0.0005)
    mark.parent = wheel
    wheel.location = place((0, 0.012, 0.066))
    _lying([(0.090, 0.060), (0.092, 0.075), (0.090, 0.108), (0.078, 0.134), (0.050, 0.148), (0.0, 0.152)], glass, (0, 0.03, 0), 64)
    _lying([(0.0, 0.060), (0.0001, 0.0601)], grey, (0, 0.03, 0), 8)
    ring((0, 0.03, 0.062), 0.095, 0.010, metal, 'z')
    for x in (-0.035, 0.035):
        tube([(x, 0.20, 0.020), (x, 1.50, 0.020)], 0.020, grey, smooth=False)
        tube([(x * 0.6, -0.12, 0.030), (x * 0.6, -0.24, 0.024), (x * 0.6, -1.40, 0.020)], 0.014, dark)
    return {'wheel': wheel}


def fan():
    """A fan on its foot, with the wires that keep fingers away; its blades are `turns`."""
    cream, wire, dark = paint('cream', (0.72, 0.68, 0.58), 0.35, 0.0, 0.4), paint('wire', (0.66, 0.67, 0.69), 0.25, 1.0), paint('knob', (0.04, 0.04, 0.045), 0.4)
    blue = Matter('blade')
    blue.give(Base_Color=(0.05, 0.20, 0.30), Roughness=0.22, Transmission_Weight=0.35, IOR=1.4)
    turned([(0.0, 0.0), (0.125, 0.0), (0.130, 0.012), (0.110, 0.030), (0.040, 0.042), (0.020, 0.060), (0.018, 0.200), (0.0, 0.200)], cream, (0, 0, 0), 64)
    for x in (-0.03, 0.0, 0.03):
        turned([(0.0, 0.0), (0.010, 0.0), (0.010, 0.012), (0.0, 0.013)], dark, (x, 0.030, 0.085), 20)
    high = 0.335
    _lying([(0.0, -0.085), (0.038, -0.080), (0.052, -0.055), (0.052, 0.0), (0.030, 0.010), (0.0, 0.010)], cream, (0, high, 0), 40)
    for out in (0.012, 0.096):
        for across in (0.055, 0.100, 0.145, 0.178):
            ring((0, high, out + 0.018 * (1 - (across / 0.178) ** 2) * (1 if out > 0.05 else -1)), across, 0.0026, wire, 'z', 64)
        for k in range(24):
            a = 2 * math.pi * k / 24
            sign = 1 if out > 0.05 else -1
            tube([(0.030 * math.cos(a), high + 0.030 * math.sin(a), out + 0.018 * sign), (0.110 * math.cos(a + 0.2), high + 0.110 * math.sin(a + 0.2), out + 0.011 * sign), (0.178 * math.cos(a + 0.36), high + 0.178 * math.sin(a + 0.36), out)], 0.0022, wire)
    ring((0, high, 0.054), 0.182, 0.012, cream, 'z', 72)
    turns = bpy.data.objects.new('turns', None)
    bpy.context.scene.collection.objects.link(turns)
    turns.location = place((0, high, 0.050))
    for k in range(3):
        a0 = 2 * math.pi * k / 3
        rows = []
        for t in np.linspace(0.0, 1.0, 14):
            far, wide = 0.026 + 0.132 * t, math.radians(28 + 58 * math.sin(math.pi * min(1, t * 1.05)) ** 0.7)
            rows.append([(far * math.cos(a0 + wide * (s - 0.5) + 0.35 * t), 0.016 * (s - 0.5) * (1.2 - 0.5 * t), far * math.sin(a0 + wide * (s - 0.5) + 0.35 * t)) for s in np.linspace(0, 1, 9)])
        points = np.array([p for row in rows for p in row])
        faces = np.array([(i * 9 + s, i * 9 + s + 1, (i + 1) * 9 + s + 1, (i + 1) * 9 + s) for i in range(13) for s in range(8)])
        blade = mesh_of('blade', points, faces, [blue.it])
        blade.modifiers.new('thick', 'SOLIDIFY').thickness = 0.0022
        blade.parent = turns
    hub = _lying([(0.0, -0.010), (0.026, -0.010), (0.028, 0.006), (0.020, 0.018), (0.0, 0.022)], cream, (0, 0, 0), 32)
    hub.parent = turns
    return {'turns': turns}


# ---------------------------------------------------------------- where one sits

def chair():
    """Of wood, with a seat that was woven by hand."""
    dark = wood('chair', (0.30, 0.135, 0.050), (0.13, 0.052, 0.019), (8, 8, 1))
    straw = Matter('woven')
    u, v = straw.node('TexCoord'), straw.node('SeparateXYZ')
    straw.link(u.outputs['Object'], v.inputs[0])
    lines = straw.math('ABSOLUTE', straw.math('SINE', straw.math('MULTIPLY', straw.math('MAXIMUM', straw.math('ABSOLUTE', v.outputs['X']), straw.math('ABSOLUTE', v.outputs['Y'])), 520.0)))
    straw.give(Base_Color=straw.mixed(straw.math('MULTIPLY', lines, straw.noise(30, 4)), (0.34, 0.20, 0.075), (0.68, 0.47, 0.22)), Roughness=0.75)
    straw.bumps(lines, 0.8, 0.004)
    wide, deep, seat, back = 0.21, 0.20, 0.44, 0.92
    for side in (-1, 1):
        tube([(side * wide, 0.0, -deep - 0.03), (side * wide, seat, -deep), (side * (wide - 0.004), back, -deep - 0.075)], 0.036, dark)
        tube([(side * (wide + 0.012), 0.0, deep), (side * wide, seat + 0.012, deep)], 0.036, dark, smooth=False)
        for y in (0.17, 0.30):
            tube([(side * wide, y, -deep), (side * wide, y, deep)], 0.022, dark, smooth=False)
        tube([(side * wide, seat, -deep), (side * wide, seat, deep)], 0.030, dark, smooth=False)
    for z, ys in ((deep, (0.21, 0.34)), (-deep, (0.24,))):
        for y in ys:
            tube([(-wide, y, z), (wide, y, z)], 0.022, dark, smooth=False)
    for z in (-deep, deep):
        tube([(-wide, seat, z), (wide, seat, z)], 0.030, dark, smooth=False)
    for y, lean in ((0.60, 0.020), (0.73, 0.040), (0.86, 0.062)):
        points = [(x, y + 0.018 * math.cos(x / wide * 1.5), -deep - lean - 0.016 * math.cos(x / wide * 1.45)) for x in np.linspace(-wide, wide, 9)]
        curve = tube(points, 0.016, dark)
        curve.data.bevel_mode = 'ROUND'
        curve.data.extrude = 0.026
    pad = turned([(0.0, 0.0), (0.0, 0.001)], straw, (0, 0, 0), 4)
    bpy.data.objects.remove(pad)
    rows = [[(x * wide * 0.97, seat + 0.014 + 0.010 * (1 - x * x) * (1 - z * z) - 0.006, z * deep * 0.97) for x in np.linspace(-1, 1, 25)] for z in np.linspace(-1, 1, 25)]
    points = np.array([(x, -z, y) for row in rows for x, y, z in row])
    faces = np.array([(i * 25 + k, (i + 1) * 25 + k, (i + 1) * 25 + k + 1, i * 25 + k + 1) for i in range(24) for k in range(24)])
    mesh_of('seat', points, faces, [straw.it]).modifiers.new('thick', 'SOLIDIFY').thickness = 0.022


def bench(long_=1.35):
    """The bench of a place where one waits."""
    green = paint('bench', (0.075, 0.17, 0.135), 0.42, 0.0, 0.3, grain=0.12, scale=14)
    for k in range(3):
        box((0, 0.440, -0.115 + 0.118 * k), (long_, 0.026, 0.108), green, 0.006)
    for k in range(2):
        box((0, 0.665 + 0.135 * k, -0.205 - 0.022 * k), (long_, 0.105, 0.024), green, 0.006)
    for side in (-1, 1):
        x = side * (long_ / 2 - 0.12)
        box((x, 0.215, 0.115), (0.055, 0.43, 0.050), green, 0.005)
        tube([(x, 0.0, -0.215), (x, 0.44, -0.195), (x, 0.89, -0.245)], 0.052, green)
        box((x, 0.405, -0.03), (0.045, 0.055, 0.32), green, 0.005)


# ---------------------------------------------------------------- to write on

def slate(ways, thick):
    """A slate with its frame, and a name on it that is written in gold, one stroke after the other. `ways` are the strokes as the app's own
    "Aprendé a leer" writes them (src/letters), and how `thick` they are, in parts of the slate's width, from its upper left corner."""
    stone, frame, chalk = Matter('slate'), wood('frame', (0.46, 0.27, 0.12), (0.26, 0.13, 0.05), (1, 1, 7)), paint('chalk', (0.88, 0.87, 0.83), 0.9)
    dust = stone.between(stone.noise(2.6, 8, (1, 1, 3), 0.62), 0.44, 0.78)
    stone.give(Base_Color=stone.mixed(stone.math('MULTIPLY', dust, 0.42), (0.016, 0.018, 0.020), (0.16, 0.165, 0.165)), Roughness=0.62)
    stone.bumps(stone.noise(90, 5), 0.18, 0.0015)
    wide, tall = 0.62, 0.42
    box((0, tall / 2, 0.0), (wide, tall, 0.010), stone, 0.001)
    for middle, size in (((0, tall + 0.014, 0), (wide + 0.064, 0.034, 0.026)), ((0, -0.014, 0), (wide + 0.064, 0.034, 0.026)), ((-wide / 2 - 0.015, tall / 2, 0), (0.034, tall, 0.026)), ((wide / 2 + 0.015, tall / 2, 0), (0.034, tall, 0.026))):
        box(middle, size, frame, 0.005)
    gold = Matter('written gold')
    gold.give(Base_Color=(0.94, 0.64, 0.22), Metallic=1.0, Roughness=0.24, Emission_Color=(1.0, 0.52, 0.12), Emission_Strength=0.35)
    strokes = []
    for way in ways:
        points = [((x - 0.5) * wide, tall - y * wide, 0.0065) for x, y in way]
        line = tube(points, thick * wide, gold, smooth=False)
        line.data.bevel_factor_mapping_end = 'SPLINE'
        strokes.append(line)
    stick = turned([(0.0, 0.0), (0.0055, 0.0004), (0.0060, 0.003), (0.0060, 0.062), (0.0, 0.063)], chalk, (0, 0, 0), 20)
    return {'strokes': strokes, 'chalk': stick, 'wide': wide, 'tall': tall}


def cup():
    """Coffee, in the cup of every kitchen: enamel, blue rim, and it lost a chip."""
    white, blue, coffee = Matter('enamel'), paint('rim', (0.015, 0.06, 0.26), 0.25, 0.0, 0.8), Matter('coffee')
    white.give(Base_Color=(0.78, 0.76, 0.70), Roughness=0.16, Coat_Weight=0.6, Coat_Roughness=0.05)
    coffee.give(Base_Color=(0.020, 0.0075, 0.0030), Roughness=0.04, IOR=1.36)
    turned([(0.0, 0.0), (0.036, 0.0), (0.038, 0.003), (0.0405, 0.040), (0.0415, 0.080), (0.0395, 0.080), (0.0385, 0.040), (0.036, 0.005), (0.0, 0.004)], white, (0, 0, 0), 64)
    ring((0, 0.0805, 0), 0.0408, 0.0034, blue, 'y')
    turned([(0.0, 0.066), (0.0392, 0.066)], coffee, (0, 0, 0), 64)
    tube([(0.040, 0.068, 0), (0.062, 0.066, 0), (0.070, 0.045, 0), (0.060, 0.022, 0), (0.0395, 0.018, 0)], 0.0085, white)
