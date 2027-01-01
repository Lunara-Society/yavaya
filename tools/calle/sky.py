"""The sky over the street, with a volcano far behind. `python sky.py day out.png 2400 1000 64`"""
import sys, math, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

def volcano(cx, cy, R, Hh, seed, mat, res=420, crater=.055, lean=0.0):
    """A cone as they are here: steep near its mouth, long at its foot, cut by the rains."""
    me = bpy.data.meshes.new('volcano'); bm = bmesh.new(); rows = []; o3 = Vector((seed * 3.1, seed * 1.7, 0))
    for i in range(res + 1):
        row = []
        for j in range(res + 1):
            u, v = 2 * i / res - 1, 2 * j / res - 1; r = math.hypot(u, v); a = math.atan2(v, u); q = max(0.0, 1 - r)
            h = q ** 2.35 * 1.0 + .13 * q; w = noise.fractal(Vector((u * 3.2, v * 3.2, seed)), .9, 2.1, 6); rill = abs(math.sin(a * 11 + 2.2 * noise.noise(Vector((u * 4, v * 4, seed + 9))) + seed)) ** .7
            h += .030 * w * min(1, q * 3) - .040 * (1 - rill) * q ** .8 * (1 - q) * 2.4 - .030 * abs(noise.noise(Vector((math.cos(a) * 9 + seed, math.sin(a) * 9, r * 1.2)))) * q ** .6 + .012 * noise.fractal(Vector((u * 16, v * 16, seed)), .8, 2.2, 5) * min(1, q * 4)
            if r < crater * 1.6: h = min(h, .885 + .03 * math.sin(a * 2 + 1.2) + .02 * noise.noise(Vector((u * 40, v * 40, 1))) - .06 * max(0, 1 - r / crater))
            row.append(bm.verts.new((cx + u * R + lean * h * R, cy + v * R, h * Hh)))
        rows.append(row)
    for i in range(res):
        for j in range(res): bm.faces.new((rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]))
    bm.to_mesh(me); bm.free(); return obj('volcano', me, mat, True)

def far(low, high, haze, amount, top=1.0, bare=.62):
    """What covers a mountain, and the air between it and us."""
    N = Nodes('far'); p = N.add('ShaderNodeNewGeometry').outputs['Position']; z = N.add('ShaderNodeSeparateXYZ'); N.link(p, z.inputs[0]); n = N.noise(p, .9, 10, .62); n2 = N.noise(p, 9.0, 8, .7)
    h = N.math('ADD', N.math('DIVIDE', z.outputs[2], top), N.math('MULTIPLY', N.math('SUBTRACT', n, .5), .34)); col = N.mix(N.ramp(h, bare - .12, bare + .16), N.mix(N.ramp(n2, .35, .7), rgb(low), tuple(c * .55 for c in rgb(low)[:3]) + (1,)), rgb(high)); N.set(color=col, rough=1.0, spec=0.0, normal=N.bump(N.math('ADD', n2, N.math('MULTIPLY', N.noise(p, 34.0, 6, .7), .5)), .9, .10))
    e = N.add('ShaderNodeEmission'); e.inputs[0].default_value = rgb(haze); e.inputs[1].default_value = 1.0; m = N.add('ShaderNodeMixShader'); air = N.add('ShaderNodeMapRange', clamp=True); N.link(z.outputs[2], air.inputs[0])
    for i, v in enumerate((0, top, min(1, amount * 1.35), amount * .78)): air.inputs[i + 1].default_value = v
    N.link(air.outputs[0], m.inputs[0]); N.link(N.bsdf.outputs[0], m.inputs[1]); N.link(e.outputs[0], m.inputs[2]); N.link(m.outputs[0], N.out.inputs['Surface']); return N.mat

LOOK = {'night': dict(sky='qwantani_night_puresky', turn=0.0, power=.55, sun=.35, tone='#9db8ff', haze='#1c2c4f', exposure=.9), 'day': dict(sky='kloofendal_48d_partly_cloudy_puresky', turn=3.2, power=1.15, sun=5.2, tone='#ffedd0', haze='#a9c9e2', exposure=.55)}

if __name__ == '__main__':
    k, out = sys.argv[1:3]; w, h, n = (int(x) for x in sys.argv[3:6]); L = LOOK[k]; only = sys.argv[6] if len(sys.argv) > 6 else 'both'; turn = float(sys.argv[7]) if len(sys.argv) > 7 else L['turn']; name = sys.argv[8] if len(sys.argv) > 8 else L['sky']; fresh()
    wd = bpy.data.worlds.new('sky'); bpy.context.scene.world = wd; wd.use_nodes = True; t = wd.node_tree; bg = next(x for x in t.nodes if x.type == 'BACKGROUND'); env = t.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(fetch(files(name)['hdri']['4k']['hdr']['url'], f'{CACHE}/hdri/{name}_4k.hdr'))
    c = t.nodes.new('ShaderNodeTexCoord'); m = t.nodes.new('ShaderNodeMapping'); m.inputs['Rotation'].default_value = (0, 0, turn); t.links.new(c.outputs['Generated'], m.inputs[0]); t.links.new(m.outputs[0], env.inputs[0]); t.links.new(env.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = L['power']
    # One unit is a kilometre. The mountain stands on its own, so that each page can put it behind its roofs.
    if only != 'sky': volcano(2.9, 17, 8.4, 3.15, 3, far('#2f5a2c', '#6f6353', L['haze'], .27, 2.8, .72)); volcano(-7.8, 25, 9.0, 2.3, 8, far('#36623a', '#4b7447', L['haze'], .46, 2.1, 1.1)); volcano(14.0, 28, 8.5, 2.4, 5, far('#36623a', '#4b7447', L['haze'], .52, 2.1, 1.1)); volcano(-1.8, 11, 7.6, .50, 12, far('#3c6a2c', '#55813a', L['haze'], .16, .6, 1.4), crater=.001); volcano(8.4, 11.5, 7.0, .44, 15, far('#3c6a2c', '#55813a', L['haze'], .18, .6, 1.4), crater=.001)
    sun(-52, 34, L['sun'], L['tone'], .5); cam = bpy.data.cameras.new('cam'); o = bpy.data.objects.new('cam', cam); bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera = o; o.location = (0, 0, .05); o.rotation_euler = (math.pi / 2, 0, 0); cam.sensor_fit = 'HORIZONTAL'; cam.lens = 36 / (2 * math.tan(math.radians(54) / 2)); cam.shift_y = .5 * h / w - .035 if only != 'volcano' else .5 * h / w - .004; cam.clip_end = 1000
    if only == 'volcano': cam.lens = 36 / (2 * math.tan(math.radians(62) / 2)); o.rotation_euler = (math.pi / 2, 0, -math.atan2(2.9, 17))
    ready((w, h), samples=n, exposure=L['exposure'], look='AgX - Base Contrast', film=only == 'volcano'); shoot(out)
