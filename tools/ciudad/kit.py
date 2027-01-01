"""Short tools for the city: piles of faces that become one mesh for each material, and materials with few words."""
import math, random
import numpy as np
import bpy

def rgb(hexa, a=1.0):
    c = [int(hexa.lstrip('#')[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (a,)

class Pile:
    """Faces of one material. Each with its corners, where they fall on the surface (metres) and a colour of its own."""
    def __init__(self, name, mat): self.name, self.mat, self.v, self.f, self.uv, self.c, self.n = name, mat, [], [], [], [], 0
    def face(self, pts, uv=None, col=(1, 1, 1, 1)):
        k = len(pts); self.v.extend(pts); self.f.append(k); self.uv.extend(uv or [(0, 0)] * k); self.c.extend([col] * k); self.n += k
    def quad(self, a, b, c, d, col=(1, 1, 1, 1), uv=None): self.face((a, b, c, d), uv, col)
    def box(self, x0, y0, z0, x1, y1, z1, col=(1, 1, 1, 1), m=None, skip=''):
        """A box in its own place; `m` puts it in the world: (origin, along, across)."""
        p = [(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
        if m: p = [m(q) for q in p]
        for name, i in (('-z', (0, 2, 3, 1)), ('+z', (4, 5, 7, 6)), ('-y', (0, 1, 5, 4)), ('+y', (3, 2, 6, 7)), ('-x', (2, 0, 4, 6)), ('+x', (1, 3, 7, 5))):
            if name in skip.split(): continue
            self.face([p[j] for j in i], None, col)
    def build(self, smooth=False, coll=None):
        if not self.f: return None
        me = bpy.data.meshes.new(self.name); v = np.asarray(self.v, np.float32); k = np.asarray(self.f, np.int32)
        me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel())
        me.loops.add(len(v)); me.loops.foreach_set('vertex_index', np.arange(len(v), dtype=np.int32))
        start = np.concatenate([[0], np.cumsum(k)[:-1]]).astype(np.int32)
        me.polygons.add(len(k)); me.polygons.foreach_set('loop_start', start); me.polygons.foreach_set('loop_total', k)
        uv = me.uv_layers.new(name='m'); uv.data.foreach_set('uv', np.asarray(self.uv, np.float32).ravel())
        ca = me.color_attributes.new('paint', 'FLOAT_COLOR', 'CORNER'); ca.data.foreach_set('color', np.asarray(self.c, np.float32).ravel())
        me.materials.append(self.mat); me.update(); me.validate()
        if smooth: me.polygons.foreach_set('use_smooth', np.ones(len(k), bool))
        ob = bpy.data.objects.new(self.name, me); (coll or bpy.context.scene.collection).objects.link(ob); return ob

def mesh(name, v, f, mat=None, smooth=False, link=True):
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.update()
    if mat: me.materials.append(mat)
    if smooth: me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    ob = bpy.data.objects.new(name, me)
    if link: bpy.context.scene.collection.objects.link(ob)
    return ob

class N:
    """A material, node by node, with short names."""
    def __init__(self, name):
        self.m = bpy.data.materials.new(name); self.m.use_nodes = True; self.t = self.m.node_tree; self.n = self.t.nodes
        self.b = next(x for x in self.n if x.type == 'BSDF_PRINCIPLED'); self.o = next(x for x in self.n if x.type == 'OUTPUT_MATERIAL')
    def add(self, kind, **p):
        x = self.n.new(kind)
        for k, v in p.items(): setattr(x, k, v)
        return x
    def link(self, a, b): self.t.links.new(a, b)
    def put(self, sock, v):
        if hasattr(v, 'links'): self.link(v, sock)
        else: sock.default_value = v
    def math(self, op, a, b=None, c=None, clamp=False):
        x = self.add('ShaderNodeMath', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)):
            if v is not None: self.put(x.inputs[i], v)
        return x.outputs[0]
    def mix(self, f, a, b, mode='MIX'):
        x = self.add('ShaderNodeMix', data_type='RGBA', blend_type=mode, clamp_factor=True)
        for s, v in ((x.inputs['Factor'], f), (x.inputs[6], a), (x.inputs[7], b)): self.put(s, v)
        return x.outputs[2]
    def paint(self): return self.add('ShaderNodeVertexColor', layer_name='paint').outputs[0]
    def uv(self): x = self.add('ShaderNodeUVMap'); x.uv_map = 'm'; return x.outputs[0]
    def pos(self): return self.add('ShaderNodeNewGeometry').outputs['Position']
    def split(self, v): x = self.add('ShaderNodeSeparateXYZ'); self.link(v, x.inputs[0]); return x.outputs
    def noise(self, v, scale, detail=5, rough=0.55):
        x = self.add('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = scale; x.inputs['Detail'].default_value = detail; x.inputs['Roughness'].default_value = rough
        if v is not None: self.link(v, x.inputs['Vector'])
        return x.outputs[0]
    def ramp(self, x, lo, hi, a=0.0, b=1.0):
        m = self.add('ShaderNodeMapRange', clamp=True, interpolation_type='SMOOTHSTEP'); self.put(m.inputs[0], x)
        for i, v in enumerate((lo, hi, a, b)): m.inputs[i + 1].default_value = v
        return m.outputs[0]
    def bump(self, h, strength, dist, normal=None):
        b = self.add('ShaderNodeBump'); b.inputs['Strength'].default_value = strength; b.inputs['Distance'].default_value = dist; self.link(h, b.inputs['Height'])
        if normal is not None: self.link(normal, b.inputs['Normal'])
        return b.outputs[0]
    def set(self, **kw):
        names = dict(color='Base Color', rough='Roughness', normal='Normal', metal='Metallic', coat='Coat Weight', emit='Emission Color', power='Emission Strength', trans='Transmission Weight', alpha='Alpha', spec='Specular IOR Level', ior='IOR', sss='Subsurface Weight')
        for k, v in kw.items(): self.put(self.b.inputs[names[k]], v)
        return self.m

def glow(name, hexa, power, own=False):
    """Light itself: a surface that only shines."""
    m = N(name); e = m.add('ShaderNodeEmission'); e.inputs[0].default_value = rgb(hexa); e.inputs[1].default_value = power
    if own == 'color': m.link(m.paint(), e.inputs[0])
    elif own: m.link(m.math('MULTIPLY', m.split(m.paint())[0], power), e.inputs[1])
    m.link(e.outputs[0], m.o.inputs[0]); m.m.cycles.emission_sampling = 'NONE' if power < 3 else 'FRONT_BACK'; return m.m
