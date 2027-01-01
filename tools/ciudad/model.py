"""One place by itself, as a small model on nothing. `python model.py key out.exr width height samples [part,part]`"""
import sys, math, random, bpy
from mathutils import Vector
import mats, places, green
from kit import *
key, out, W, H, SPP = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5]); show = sys.argv[6].split(',') if len(sys.argv) > 6 else ['base', 'body', 'roof']
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; M = mats.make(); rnd = random.Random(11)
parts = {p: {k: Pile(f'{p}-{k}', m) for k, m in M.items()} for p in ('base', 'body', 'roof')}; K = places.Kit(parts, z=0.0, rnd=rnd); places.ALL[key](K)
objs = {p: [o for o in (x.build() for x in d.values()) if o] for p, d in parts.items()}; n = sum(len(x.f) for d in parts.values() for x in d.values())
kinds = {'palm': [green.palm('palm0', M, rnd, h=9)], 'leaf': [green.tree(f'tree{i}', M, rnd) for i in range(2)]}
for x, y, s, k, z, p in K.trees: objs[p].append(green.plant(rnd.choice(kinds[k]), (x, y), s, rnd.uniform(0, 6.28), z))
for i, (at, power, c, r) in enumerate(K.lights):
    L = bpy.data.lights.new('w', 'POINT'); L.energy = power * 1.5; L.color = rgb(c)[:3]; L.shadow_soft_size = r; o = bpy.data.objects.new('w', L); o.location = at; sc.collection.objects.link(o); o.lightgroup = 'windows'
for p, os_ in objs.items():
    for o in os_:
        if p not in show: o.visible_camera = False
        if any(o.name.startswith(f'{p}-{k}') for k in ('lit', 'church_lit', 'bell', 'lamp', 'sign', 'lamp_soft')): o.lightgroup = 'windows'
def sun(name, az, el, e, c, size=0.05):
    L = bpy.data.lights.new(name, 'SUN'); L.energy = e; L.angle = size; L.color = rgb(c)[:3]; o = bpy.data.objects.new(name, L); d = Vector((-math.sin(math.radians(az)) * math.cos(math.radians(el)), -math.cos(math.radians(az)) * math.cos(math.radians(el)), -math.sin(math.radians(el)))); o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o); o.lightgroup = name; return o
sun('moon', 35, 32, 0.55, '#a8e4ec'); sun('fill', 215, 50, 0.16, '#5fb8c0', 0.9)
w = bpy.data.worlds.new('n'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = rgb('#2a7f86'); w.node_tree.nodes['Background'].inputs[1].default_value = 0.035; w.lightgroup = 'sky'
cam = bpy.data.cameras.new('c'); cam.angle = math.radians(17); cam.clip_end = 1000; co = bpy.data.objects.new('c', cam); az, el, D = math.radians(-33), math.radians(25), 128; co.location = (D * math.sin(az) * math.cos(el), -D * math.cos(az) * math.cos(el), D * math.sin(el) + 3.2); co.rotation_euler = (Vector((0, 0, 3.2)) - co.location).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(co); sc.camera = co
sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.samples = SPP; cy.use_light_tree = True; cy.max_bounces = 6; cy.sample_clamp_indirect = 5; cy.caustics_reflective = cy.caustics_refractive = False; sc.render.film_transparent = True; sc.render.resolution_x, sc.render.resolution_y = W, H
vl = sc.view_layers[0]; [vl.lightgroups.add(name=g) for g in ('windows', 'moon', 'fill', 'sky')]; vl.use_pass_z = True; vl.cycles.denoising_store_passes = True; cy.use_denoising = False; im = sc.render.image_settings
if hasattr(im, 'media_type'): im.media_type = 'MULTI_LAYER_IMAGE'
im.file_format = 'OPEN_EXR_MULTILAYER'; im.color_depth = '16'; sc.render.filepath = out; bpy.ops.render.render(write_still=True); print(key, n, 'faces', len(K.lights), 'lights')
