"""
A neutral grey test body for Roxi's avatar pipeline (Operation Maximum Ascension, 03).

It is deliberately NOT Roxi: a plain mannequin with a Hips/Spine/Neck/Head rig and
three clips (Idle, Talk, Look), so the glTF path can be proven end to end without
any likeness, licence or identity question. Run with Blender 4.5:

  blender -b --python make-test-mannequin.py -- out.glb
"""
import math
import sys

import bpy

out = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "test-mannequin.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)

# Rig: four bones up the middle. Blender's front is -Y; glTF export turns it to +Z.
bpy.ops.object.armature_add(enter_editmode=True, location=(0, 0, 0))
arm = bpy.context.object
arm.name = "Mannequin"
eb = arm.data.edit_bones
hips = eb[0]
hips.name, hips.head, hips.tail = "Hips", (0, 0, 0.9), (0, 0, 1.05)
chain = [("Spine", 1.05, 1.4), ("Neck", 1.4, 1.5), ("Head", 1.5, 1.75)]
parent = hips
for name, z0, z1 in chain:
    b = eb.new(name)
    b.head, b.tail, b.parent, b.use_connect = (0, 0, z0), (0, 0, z1), parent, True
    parent = b
bpy.ops.object.mode_set(mode="OBJECT")


def part(kind, loc, scale, mat):
    if kind == "sphere":
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, location=loc)
    else:
        bpy.ops.mesh.primitive_cylinder_add(vertices=20, location=loc)
    o = bpy.context.object
    o.scale = scale
    o.data.materials.append(mat)
    return o


def material(name, rgb):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*rgb, 1)
    bsdf.inputs["Roughness"].default_value = 0.55
    return m


body = material("Body", (0.32, 0.33, 0.36))
skin = material("Head", (0.62, 0.63, 0.66))
mark = material("Front", (0.85, 0.66, 0.25))
parts = [
    part("cyl", (0.09, 0, 0.45), (0.07, 0.07, 0.45), body),
    part("cyl", (-0.09, 0, 0.45), (0.07, 0.07, 0.45), body),
    part("cyl", (0, 0, 1.08), (0.17, 0.11, 0.2), body),
    part("cyl", (0, 0, 1.3), (0.2, 0.12, 0.12), body),
    part("cyl", (0.26, 0, 1.12), (0.05, 0.05, 0.27), body),
    part("cyl", (-0.26, 0, 1.12), (0.05, 0.05, 0.27), body),
    part("cyl", (0, 0, 1.46), (0.05, 0.05, 0.06), skin),
    part("sphere", (0, 0, 1.62), (0.11, 0.12, 0.14), skin),
    # A small gold mark on the face so the head's turn reads in a render.
    part("sphere", (0, -0.11, 1.64), (0.03, 0.02, 0.03), mark),
]
bpy.ops.object.select_all(action="DESELECT")
for o in parts:
    o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
mesh = bpy.context.object
mesh.name = "MannequinBody"
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# Rigid weights by height: each vertex follows the bone at its level.
groups = {n: mesh.vertex_groups.new(name=n) for n in ("Hips", "Spine", "Neck", "Head")}
for v in mesh.data.vertices:
    z = v.co.z
    name = "Hips" if z < 1.05 else "Spine" if z < 1.4 else "Neck" if z < 1.5 else "Head"
    groups[name].add([v.index], 1.0, "REPLACE")
mesh.parent = arm
mod = mesh.modifiers.new("Armature", "ARMATURE")
mod.object = arm

arm.animation_data_create()
fps = bpy.context.scene.render.fps


def clip(name, keys, length_s):
    """keys: list of (time_s, bone, axis, degrees). Each clip loops: last key equals first."""
    action = bpy.data.actions.new(name)
    action.use_fake_user = True
    arm.animation_data.action = action
    for pb in arm.pose.bones:
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = (0, 0, 0)
    for t, bone, axis, deg in keys:
        pb = arm.pose.bones[bone]
        e = [0.0, 0.0, 0.0]
        e["XYZ".index(axis)] = math.radians(deg)
        pb.rotation_euler = e
        pb.keyframe_insert("rotation_euler", frame=1 + round(t * fps))
    track = arm.animation_data.nla_tracks.new()
    track.name = name
    track.strips.new(name, 1, action)
    arm.animation_data.action = None


clip("Idle", [(0, "Spine", "Z", -2), (2, "Spine", "Z", 2), (4, "Spine", "Z", -2)], 4)
clip("Talk", [(0, "Neck", "X", 0), (0.25, "Neck", "X", 5), (0.5, "Neck", "X", 0), (0.75, "Neck", "X", 4), (1, "Neck", "X", 0)], 1)
clip("Look", [(0, "Spine", "X", 8), (1.5, "Spine", "X", 11), (3, "Spine", "X", 8)], 3)

bpy.ops.export_scene.gltf(
    filepath=out,
    export_format="GLB",
    export_animation_mode="NLA_TRACKS",
    export_yup=True,
    export_apply=False,
)
print("WROTE", out)
