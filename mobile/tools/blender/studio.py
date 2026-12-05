"""
YAVAYA — the black studio backdrop (Omnis, chapter I). Built procedurally in
Blender and rendered with Cycles on the CPU (no GPU needed), then used as the
home's backdrop under the live stage shader (floor projections, lights, dust).

Run:  blender -b -P tools/blender/studio.py -- <out.png> [width height samples]

Composition matches the stage: Roxi stands at the origin, about 1.9 m from a
camera 1.0 m above the floor, so her feet land near 78 % of the screen height
and the horizon near 43 %. The floor around her stays clear for the projected
information; gold is used only for thin photonic lines.
"""
import math
import sys

import bpy

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = argv[0] if argv else "/tmp/studio.png"
W = int(argv[1]) if len(argv) > 1 else 720
H = int(argv[2]) if len(argv) > 2 else 1560
SAMPLES = int(argv[3]) if len(argv) > 3 else 96

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ---------- materials ----------
def principled(name, base, metallic=0.0, rough=0.5, coat=0.0, emit=None, strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*base, 1)
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = rough
    if "Coat Weight" in b.inputs:
        b.inputs["Coat Weight"].default_value = coat
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = strength
    return m

# Black titanium: dark, metallic, finely rough.
TITANIUM = principled("BlackTitanium", (0.018, 0.018, 0.02), metallic=0.9, rough=0.32)
# Optical obsidian floor: near-black, glossy, a clear coat for long reflections.
OBSIDIAN = principled("OpticalObsidian", (0.006, 0.006, 0.007), metallic=0.0, rough=0.08, coat=1.0)
# Liquid gold: thin photonic lines, emissive, used sparingly.
GOLD = principled("LiquidGold", (1.0, 0.62, 0.2), emit=(1.0, 0.6, 0.18), strength=9.0)
GOLD_SOFT = principled("LiquidGoldSoft", (1.0, 0.62, 0.2), emit=(1.0, 0.62, 0.22), strength=2.2)
# Phantom blue: the cool counter light of the technology.
PHANTOM = principled("PhantomBlue", (0.3, 0.6, 1.0), emit=(0.32, 0.62, 1.0), strength=3.0)
PHANTOM_DIM = principled("PhantomBlueDim", (0.3, 0.6, 1.0), emit=(0.32, 0.62, 1.0), strength=0.9)

def add(obj, mat):
    obj.data.materials.append(mat)
    return obj

def box(name, loc, size, mat):
    bpy.ops.mesh.primitive_cube_add(location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = (size[0] / 2, size[1] / 2, size[2] / 2)
    bpy.ops.object.transform_apply(scale=True)
    bev = o.modifiers.new("bevel", "BEVEL")
    bev.width = min(size) * 0.04
    bev.segments = 2
    return add(o, mat)

# ---------- floor ----------
bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 60, 0))
add(bpy.context.active_object, OBSIDIAN)

# Seams in the floor: very thin, faint gold, receding to the apse (perspective lines).
# They start behind Roxi, so the floor around her stays clear for the projected information.
SEAM = principled("SeamGold", (1.0, 0.62, 0.2), emit=(1.0, 0.62, 0.22), strength=0.7)
for x in (-1.6, 1.6):
    box("seam", (x, 44, 0.002), (0.01, 80, 0.002), SEAM)

# ---------- colonnade ----------
COL_X = 3.4
for k in range(14):
    y = 3.0 + k * 4.2
    for side in (-1, 1):
        x = side * (COL_X + k * 0.02)
        # Plinth, shaft, capital: monumental and plain.
        box("plinth", (x, y, 0.25), (1.2, 1.2, 0.5), TITANIUM)
        box("shaft", (x, y, 5.5), (0.8, 0.8, 10.0), TITANIUM)
        box("capital", (x, y, 10.8), (1.25, 1.25, 0.6), TITANIUM)
        # One photonic line down the inner face of every column (gold), fading with distance by itself.
        # Selective gold: one column in three carries a gold line, the others a faint phantom line.
        box("photon", (x - side * 0.41, y, 5.5), (0.012, 0.03, 9.6), GOLD if k % 3 == 0 else PHANTOM_DIM)

# Arches overhead joining the colonnades, every second bay.
for k in range(0, 14, 2):
    y = 3.0 + k * 4.2
    bpy.ops.mesh.primitive_torus_add(major_radius=COL_X, minor_radius=0.32, major_segments=96, minor_segments=12,
                                     location=(0, y, 11.1), rotation=(math.pi / 2, 0, 0))
    a = bpy.context.active_object
    # Keep the upper half: an arch.
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="DESELECT")
    bpy.ops.object.mode_set(mode="OBJECT")
    for v in a.data.vertices:
        v.select = v.co.y < -0.05  # local y becomes world height after the rotation: drop the lower half
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.delete(type="VERT")
    bpy.ops.object.mode_set(mode="OBJECT")
    add(a, TITANIUM)
    # A thin gold edge along the arch's underside.
    bpy.ops.mesh.primitive_torus_add(major_radius=COL_X - 0.33, minor_radius=0.012, major_segments=96, minor_segments=6,
                                     location=(0, y - 0.2, 11.1), rotation=(math.pi / 2, 0, 0))
    g = bpy.context.active_object
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="DESELECT")
    bpy.ops.object.mode_set(mode="OBJECT")
    for v in g.data.vertices:
        v.select = v.co.y < -0.05
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.delete(type="VERT")
    bpy.ops.object.mode_set(mode="OBJECT")
    add(g, GOLD_SOFT)

# ---------- the apse: a great arch at the end, lit from behind ----------
box("apse_left", (-4.2, 64, 9), (2.2, 2.0, 18), TITANIUM)
box("apse_right", (4.2, 64, 9), (2.2, 2.0, 18), TITANIUM)
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 66, 9), rotation=(math.pi / 2, 0, 0))
glow = bpy.context.active_object
glow.scale = (4.2, 16, 1)
glow_mat = principled("ApseLight", (1, 0.7, 0.35), emit=(1.0, 0.66, 0.32), strength=0.45)
add(glow, glow_mat)

# ---------- lights ----------
def area(name, loc, rot, size, energy, color):
    bpy.ops.object.light_add(type="AREA", location=loc, rotation=rot)
    l = bpy.context.active_object
    l.name = name
    l.data.size = size
    l.data.energy = energy
    l.data.color = color
    return l

# A warm key from high behind Roxi (her back light), cool rims from the sides.
area("key", (0, 6, 9), (math.radians(-35), 0, 0), 4, 900, (1.0, 0.75, 0.45))
area("rimL", (-6, 2, 4), (0, math.radians(-70), 0), 3, 260, (0.45, 0.65, 1.0))
area("rimR", (6, 2, 4), (0, math.radians(70), 0), 3, 260, (0.45, 0.65, 1.0))

# ---------- world: infinite black, with a faint warm haze ----------
world = bpy.data.worlds.new("Void")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.0008, 0.0008, 0.001, 1)

# ---------- camera ----------
bpy.ops.object.camera_add(location=(0, -1.9, 1.0), rotation=(math.radians(90), 0, 0))
cam = bpy.context.active_object
cam.data.lens = 24
cam.data.sensor_fit = "VERTICAL"
cam.data.sensor_height = 36
cam.data.shift_y = -0.07
cam.data.clip_end = 400
scene.camera = cam

# ---------- render ----------
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 6
scene.cycles.glossy_bounces = 3
scene.cycles.transparent_max_bounces = 2
scene.render.resolution_x = W
scene.render.resolution_y = H
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = "AgX"
scene.view_settings.exposure = -0.4

# Depth haze through the compositor: the mist pass darkens the far end into the void.
scene.view_layers[0].use_pass_mist = True
scene.world.mist_settings.start = 6
scene.world.mist_settings.depth = 70
scene.use_nodes = True
nt = scene.node_tree
for n in list(nt.nodes):
    nt.nodes.remove(n)
rl = nt.nodes.new("CompositorNodeRLayers")
mix = nt.nodes.new("CompositorNodeMixRGB")
mix.blend_type = "MIX"
mix.inputs[2].default_value = (0.004, 0.0035, 0.003, 1)
glare = nt.nodes.new("CompositorNodeGlare")
glare.glare_type = "FOG_GLOW"
glare.quality = "HIGH"
glare.threshold = 0.6
glare.size = 7
out = nt.nodes.new("CompositorNodeComposite")
nt.links.new(rl.outputs["Image"], mix.inputs[1])
nt.links.new(rl.outputs["Mist"], mix.inputs[0])
nt.links.new(mix.outputs[0], glare.inputs[0])
nt.links.new(glare.outputs[0], out.inputs[0])

scene.render.filepath = OUT
scene.render.image_settings.file_format = "PNG"
bpy.ops.render.render(write_still=True)
print("WROTE", OUT)
