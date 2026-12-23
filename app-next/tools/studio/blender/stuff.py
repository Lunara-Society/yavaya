"""What every film of the big camera is made with: matter, shapes, lamps and the camera itself. Used by film.py (our machines) and by
story/world.py (the told films). Needs Blender's own module for Python: pip install bpy."""
import math

import bpy
from mathutils import Matrix, Vector

SHUTTER = 0.5
WATER = 1.333

def place(point):
    return Vector((point[0], -point[2], point[1]))


def clamp(value, low=0.0, high=1.0):
    return max(low, min(high, value))


def soft(low, high, value):
    t = clamp((value - low) / (high - low))
    return t * t * (3 - 2 * t)


class Matter:
    """One material, put together from Blender's nodes."""

    def __init__(self, name):
        self.it = bpy.data.materials.new(name)
        self.it.use_nodes = True
        self.tree = self.it.node_tree
        self.main = self.tree.nodes['Principled BSDF']
        self.dials = {}

    def node(self, kind, **settings):
        node = self.tree.nodes.new(f'ShaderNode{kind}')
        for key, value in settings.items():
            if key in node.inputs:
                node.inputs[key].default_value = value
            else:
                setattr(node, key, value)
        return node

    def link(self, out, into):
        self.tree.links.new(out, into)
        return self

    def dial(self, name, value=0.0):
        """A number that changes with the film."""
        if name not in self.dials:
            self.dials[name] = self.node('Value')
            self.dials[name].outputs[0].default_value = value
        return self.dials[name].outputs[0]

    def math(self, how, a, b=None, hold=False):
        node = self.node('Math', operation=how, use_clamp=hold)
        for i, value in enumerate(x for x in (a, b) if x is not None):
            if isinstance(value, (int, float)):
                node.inputs[i].default_value = value
            else:
                self.link(value, node.inputs[i])
        return node.outputs[0]

    def between(self, value, low, high, to_low=0.0, to_high=1.0):
        node = self.node('MapRange', interpolation_type='SMOOTHSTEP')
        for key, number in (('From Min', low), ('From Max', high), ('To Min', to_low), ('To Max', to_high)):
            node.inputs[key].default_value = number
        self.link(value, node.inputs['Value'])
        return node.outputs['Result']

    def mixed(self, part, a, b):
        node = self.node('Mix', data_type='RGBA')
        for value, into in ((part, node.inputs['Factor']), (a, node.inputs[6]), (b, node.inputs[7])):
            if isinstance(value, tuple):
                into.default_value = (*value, 1) if len(value) == 3 else value
            elif isinstance(value, (int, float)):
                into.default_value = value
            else:
                self.link(value, into)
        return node.outputs[2]

    def noise(self, scale, detail=6, stretch=(1, 1, 1), rough=0.55):
        where = self.node('TexCoord').outputs['Object']
        if stretch != (1, 1, 1):
            mapped = self.node('Mapping', Scale=stretch)
            self.link(where, mapped.inputs['Vector'])
            where = mapped.outputs['Vector']
        noise = self.node('TexNoise', Scale=scale, Detail=detail, Roughness=rough)
        self.link(where, noise.inputs['Vector'])
        return noise.outputs[0]

    def hidden(self, far):
        """How deep in a corner it is: 0 in the open, 1 where nothing gets in."""
        node = self.node('AmbientOcclusion', samples=1, Distance=far)
        return self.math('SUBTRACT', 1.0, node.outputs['AO'])

    def bumps(self, height, much, far=0.001, edge=0.0):
        bump = self.node('Bump', Strength=much, Distance=far)
        self.link(height, bump.inputs['Height'])
        if edge:
            bevel = self.node('Bevel', samples=2, Radius=edge)
            self.link(bevel.outputs['Normal'], bump.inputs['Normal'])
        self.link(bump.outputs['Normal'], self.main.inputs['Normal'])

    def give(self, **values):
        for key, value in values.items():
            into = self.main.inputs[key.replace('_', ' ')]
            if isinstance(value, (int, float)):
                into.default_value = value
            elif isinstance(value, tuple):
                into.default_value = (*value, 1)
            else:
                self.link(value, into)
        return self

    def shines(self, blade=1.6):
        """The light it can give off: of what is wrong, of what is new, and of the blade as it passes."""
        height = self.node('SeparateXYZ')
        self.link(self.node('NewGeometry').outputs['Position'], height.inputs[0])
        near = self.math('ABSOLUTE', self.math('ADD', height.outputs['Y'], self.dial('blade', 9.0)))
        cut = self.math('MULTIPLY', self.between(near, 0.0, 0.0045, 1.0, 0.0), self.dial('cutting'))
        facing = self.node('LayerWeight', Blend=0.35).outputs['Facing']
        embers = self.math('MULTIPLY', self.math('ADD', self.math('MULTIPLY', self.between(self.noise(74, 5), 0.47, 0.64), 1.0), self.math('MULTIPLY', facing, 0.35)), self.dial('wrong'))
        new = self.math('MULTIPLY', self.math('POWER', facing, 3.0), self.dial('new'))
        color = self.mixed(self.math('MULTIPLY', self.dial('wrong'), 8.0, True), (1.0, 0.58, 0.20), (1.0, 0.15, 0.012))
        strength = self.math('ADD', self.math('MULTIPLY', cut, blade), self.math('ADD', self.math('MULTIPLY', embers, 1.35), self.math('MULTIPLY', new, 0.10)))
        return self.give(Emission_Color=color, Emission_Strength=strength)


def cast_metal(name, bright, worn, dark, rough=(0.16, 0.36), grain=0.10, edge=0.0, scratched=0.022):
    """Metal that was poured, polished long ago, and used since: darker in its corners, duller where hands do not reach."""
    m = Matter(name)
    corner = m.between(m.hidden(0.035), 0.18, 0.72)
    clouds = m.between(m.noise(7, 8), 0.38, 0.68)
    color = m.mixed(m.math('MULTIPLY', corner, 0.85), m.mixed(m.math('MULTIPLY', clouds, 0.55), bright, worn), dark)
    dull = m.math('ADD', m.between(m.noise(16, 9, rough=0.68), 0.30, 0.74, *rough), m.math('MULTIPLY', corner, 0.22))
    m.give(Base_Color=color, Metallic=1.0, Roughness=dull)
    fine = m.math('ADD', m.math('MULTIPLY', m.noise(210, 3), grain), m.math('MULTIPLY', m.between(m.noise(42, 2, (1, 1, 14)), 0.56, 0.62), scratched))
    m.bumps(fine, 0.35, 0.0012, edge)
    return m.shines()


def turned_metal(name, bright, rough, rings=0.0, edge=0.0):
    """Metal off a lathe, or plated: even and clean, with a breath of fingers on it."""
    m = Matter(name)
    smudge = m.between(m.noise(11, 7, rough=0.62), 0.40, 0.72, rough, rough + 0.13)
    m.give(Base_Color=m.mixed(m.math('MULTIPLY', m.between(m.hidden(0.02), 0.2, 0.8), 0.6), bright, tuple(v * 0.25 for v in bright)), Metallic=1.0, Roughness=smudge)
    m.bumps(m.math('ADD', m.math('MULTIPLY', m.noise(60, 2, (0.2, 0.2, 9)), rings), m.math('MULTIPLY', m.noise(240, 2), 0.03)), 0.25, 0.0008, edge)
    return m.shines()


def enamel(name, color):
    m = Matter(name)
    m.give(Base_Color=m.mixed(m.between(m.noise(9, 6), 0.45, 0.75), color, tuple(v * 0.55 for v in color)), Roughness=0.38, Coat_Weight=0.8, Coat_Roughness=m.between(m.noise(20, 6), 0.4, 0.75, 0.03, 0.20))
    m.bumps(m.noise(34, 4), 0.10, 0.0015)
    return m.shines()


def rubber(name):
    m = Matter(name)
    m.give(Base_Color=m.mixed(m.between(m.noise(38, 6), 0.42, 0.7), (0.016, 0.016, 0.018), (0.05, 0.046, 0.042)), Roughness=m.between(m.noise(60, 6), 0.3, 0.7, 0.42, 0.72))
    m.bumps(m.math('ADD', m.noise(130, 5), m.math('MULTIPLY', m.between(m.noise(26, 5, (1, 1, 3)), 0.52, 0.60), 1.6)), 0.55, 0.0016)
    return m.shines()


def cut_metal(name, color):
    """A wall that was cut through: bare, with the slanted strokes of the saw, and its edge polished."""
    m = Matter(name)
    turned = m.node('Mapping', Rotation=(0, math.radians(45), 0), Scale=(1, 1, 1))
    m.link(m.node('TexCoord').outputs['Object'], turned.inputs['Vector'])
    wave = m.node('TexWave', Scale=130.0, Distortion=1.6, Detail=3.0)
    m.link(turned.outputs['Vector'], wave.inputs['Vector'])
    m.give(Base_Color=color, Metallic=1.0, Roughness=m.between(m.noise(30, 6), 0.3, 0.7, 0.20, 0.36))
    m.bumps(wave.outputs[1], 0.30, 0.0009, 0.0026)
    return m.shines(0.5)


def clear_water(name, tint=None, stirred=0.0):
    """Water. It bends the light, and where there is much of it, it has a colour."""
    m = Matter(name)
    m.give(Base_Color=(1.0, 1.0, 1.0), Roughness=0.0, IOR=WATER, Transmission_Weight=1.0)
    if tint:
        inside = m.node('VolumeAbsorption', Color=(*tint, 1), Density=9.0)
        m.link(inside.outputs[0], m.tree.nodes['Material Output'].inputs['Volume'])
    if stirred:
        flow = m.node('Mapping')
        m.link(m.node('TexCoord').outputs['Object'], flow.inputs['Vector'])
        moved = m.node('CombineXYZ')
        m.link(m.dial('flow'), moved.inputs['X'])
        m.link(moved.outputs[0], flow.inputs['Location'])
        noise = m.node('TexNoise', Scale=26.0, Detail=3.0)
        m.link(flow.outputs[0], noise.inputs['Vector'])
        m.bumps(noise.outputs[0], stirred, 0.004)
    return m


def black_glass(name):
    m = Matter(name)
    m.give(Base_Color=(0.0010, 0.0014, 0.0020), Roughness=m.between(m.noise(1.6, 5), 0.35, 0.7, 0.012, 0.05), IOR=1.85)
    return m


def mesh_of(name, points, faces, matters, normals=None, kinds=None, flat=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points.tolist(), [], faces.tolist())
    for matter in matters:
        mesh.materials.append(matter)
    if kinds is not None:
        mesh.polygons.foreach_set('material_index', kinds)
    mesh.polygons.foreach_set('use_smooth', [not flat] * len(faces))
    mesh.update()
    if normals is not None:
        mesh.normals_split_custom_set_from_vertices(normals.tolist())
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(thing)
    return thing


def keyed(thing, frame, *paths):
    for path in paths:
        thing.keyframe_insert(path, frame=frame)


def straight(thing):
    """From one picture to the next in a straight line, so that the blur is even."""
    action = thing.animation_data and thing.animation_data.action
    if not action:
        return
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                for curve in bag.fcurves:
                    for key in curve.keyframe_points:
                        key.interpolation = 'LINEAR'


def lamp(name, at, to, size, power, color):
    light = bpy.data.lights.new(name, 'AREA')
    light.shape, light.size, light.size_y, light.energy, light.color = 'RECTANGLE', size[0], size[1], power, color
    thing = bpy.data.objects.new(name, light)
    thing.location = at
    thing.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(thing)
    return thing


class Camera:
    def __init__(self):
        self.lens = bpy.data.cameras.new('camera')
        self.it = bpy.data.objects.new('camera', self.lens)
        self.it.rotation_mode = 'QUATERNION'
        scene = bpy.context.scene
        scene.collection.objects.link(self.it)
        scene.camera = self.it
        self.lens.sensor_fit = 'VERTICAL'
        self.lens.clip_start = 0.01
        self.lens.dof.use_dof = True
        self.lens.dof.aperture_blades = 0

    def set(self, *moments):
        last = None
        for frame, moment in enumerate(moments):
            view = moment['view']
            at, to = place(view['from']), place(view['to'])
            turn = (to - at).to_track_quat('-Z', 'Y') @ Matrix.Rotation(math.radians(view.get('roll') or 0), 4, 'Z').to_quaternion()
            if last and last.dot(turn) < 0:
                turn.negate()
            last = turn
            self.it.location, self.it.rotation_quaternion = at, turn
            keyed(self.it, frame, 'location', 'rotation_quaternion')
        straight(self.it)
        view = moments[1]['view']
        self.lens.angle = math.radians(view['fov'])
        ahead = (place(view['to']) - place(view['from'])).normalized()
        self.lens.dof.focus_distance = (place(view.get('sharp') or view['to']) - place(view['from'])).dot(ahead)
        opened = view.get('open') or 0
        self.lens.dof.use_dof = opened > 0
        if opened:
            self.lens.dof.aperture_fstop = self.lens.lens * 0.001 / (2 * opened)


def camera_settings(scene, wide, size, rays):
    scene.render.engine = 'CYCLES'
    cycles = scene.cycles
    cycles.device = 'CPU'
    cycles.samples = rays
    cycles.use_adaptive_sampling = True
    cycles.adaptive_threshold = 0.012
    cycles.use_denoising = True
    cycles.denoiser = 'OPENIMAGEDENOISE'
    cycles.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    cycles.denoising_prefilter = 'ACCURATE'
    cycles.max_bounces, cycles.transmission_bounces, cycles.glossy_bounces, cycles.diffuse_bounces = 9, 8, 4, 2
    cycles.sample_clamp_indirect = 5
    cycles.blur_glossy = 0.4
    scene.render.use_motion_blur = True
    scene.render.motion_blur_shutter = SHUTTER
    scene.render.resolution_x, scene.render.resolution_y = wide, round(wide * size[1] / size[0])
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure = 0.35
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_depth = '8'
    scene.render.dither_intensity = 1.0
