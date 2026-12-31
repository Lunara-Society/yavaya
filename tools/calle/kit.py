"""The workshop of the doors: walls, doors, roofs, the street and what stands on it, in Blender.

Everything that is not built here (plaster, wood, tiles, fruit, chairs) comes from Poly Haven, which gives it away (CC0).
Units are metres; the wall stands on y = 0, the street is towards -y, and z is up.
"""
import json, math, os, random, re, urllib.request
import bpy, bmesh
from mathutils import Vector, Matrix, Euler, noise

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, 'cache')
UA = {'User-Agent': 'yavaya-art (https://yavaya.lat)'}

def fetch(url, path):
    if not os.path.exists(path) or os.path.getsize(path) == 0:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        data = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120).read()
        with open(path + '.part', 'wb') as f: f.write(data)
        os.replace(path + '.part', path)
    return path

def files(asset):
    return json.load(open(fetch(f'https://api.polyhaven.com/files/{asset}', f'{CACHE}/files/{asset}.json')))

# --- Materials -----------------------------------------------------------------
def rgb(hexa):
    c = [int(hexa.lstrip('#')[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (1.0,)

_images = {}
def image(path, colour):
    if path not in _images:
        im = bpy.data.images.load(path)
        im.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
        _images[path] = im
    return _images[path]

def maps(asset, res='1k'):
    f = files(asset); out = {}
    for key, name in (('Diffuse', 'diff'), ('Rough', 'rough'), ('nor_gl', 'nor'), ('Displacement', 'disp')):
        if key not in f: continue
        r = res if res in f[key] else list(f[key])[0]
        kind = 'jpg' if 'jpg' in f[key][r] else 'png'
        out[name] = fetch(f[key][r][kind]['url'], f'{CACHE}/tex/{asset}_{name}_{r}.{kind}')
    return out

class Nodes:
    """A material with a hand of short names for its nodes."""
    def __init__(self, name):
        self.mat = bpy.data.materials.new(name); self.mat.use_nodes = True
        self.t = self.mat.node_tree; self.n = self.t.nodes
        self.bsdf = next(n for n in self.n if n.type == 'BSDF_PRINCIPLED')
        self.out = next(n for n in self.n if n.type == 'OUTPUT_MATERIAL')
    def add(self, kind, **props):
        node = self.n.new(kind)
        for k, v in props.items(): setattr(node, k, v)
        return node
    def link(self, a, b): self.t.links.new(a, b)
    def value(self, node, key, val): node.inputs[key].default_value = val
    def math(self, op, a, b=None, c=None, clamp=False):
        m = self.add('ShaderNodeMath', operation=op, use_clamp=clamp)
        for i, x in enumerate((a, b, c)):
            if x is None: continue
            if hasattr(x, 'links'): self.link(x, m.inputs[i])
            else: m.inputs[i].default_value = x
        return m.outputs[0]
    def mix(self, fac, a, b, mode='MIX'):
        m = self.add('ShaderNodeMix', data_type='RGBA', blend_type=mode, clamp_factor=True)
        for sock, x in ((m.inputs['Factor'], fac), (m.inputs[6], a), (m.inputs[7], b)):
            if hasattr(x, 'links'): self.link(x, sock)
            else: sock.default_value = x
        return m.outputs[2]
    def noise(self, vec, scale, detail=6, rough=0.55):
        nz = self.add('ShaderNodeTexNoise'); self.value(nz, 'Scale', scale); self.value(nz, 'Detail', detail); self.value(nz, 'Roughness', rough)
        if vec is not None: self.link(vec, nz.inputs['Vector'])
        return nz.outputs[0]
    def ramp(self, x, low, high):
        m = self.add('ShaderNodeMapRange', clamp=True, interpolation_type='SMOOTHSTEP')
        self.link(x, m.inputs[0]); m.inputs[1].default_value = low; m.inputs[2].default_value = high
        return m.outputs[0]
    def tex(self, path, vec, colour=True):
        i = self.add('ShaderNodeTexImage', projection='BOX', projection_blend=0.25)
        i.image = image(path, colour); self.link(vec, i.inputs[0]); return i.outputs[0]
    def coords(self, size, turn=0.0, shift=(0, 0, 0)):
        c = self.add('ShaderNodeNewGeometry'); m = self.add('ShaderNodeMapping')
        m.inputs['Scale'].default_value = (1 / size,) * 3; m.inputs['Rotation'].default_value = (0, 0, turn); m.inputs['Location'].default_value = shift
        self.link(c.outputs['Position'], m.inputs[0]); return m.outputs[0]
    def local(self, size, turn=(0, 0, 0)):
        c = self.add('ShaderNodeTexCoord'); m = self.add('ShaderNodeMapping')
        m.inputs['Scale'].default_value = (1 / size,) * 3; m.inputs['Rotation'].default_value = turn
        self.link(c.outputs['Object'], m.inputs[0]); return m.outputs[0]
    def grey(self, col):
        b = self.add('ShaderNodeRGBToBW'); self.link(col, b.inputs[0]); return b.outputs[0]
    def normal(self, path, vec, strength=1.0):
        nm = self.add('ShaderNodeNormalMap'); self.value(nm, 'Strength', strength); self.link(self.tex(path, vec, False), nm.inputs['Color']); return nm.outputs[0]
    def bump(self, height, strength, distance, normal=None):
        b = self.add('ShaderNodeBump'); self.value(b, 'Strength', strength); self.value(b, 'Distance', distance); self.link(height, b.inputs['Height'])
        if normal is not None: self.link(normal, b.inputs['Normal'])
        return b.outputs[0]
    def edges(self, radius=0.01, low=0.02, high=0.22):
        b = self.add('ShaderNodeBevel', samples=4); self.value(b, 'Radius', radius); g = self.add('ShaderNodeNewGeometry'); d = self.add('ShaderNodeVectorMath', operation='DOT_PRODUCT')
        self.link(b.outputs[0], d.inputs[0]); self.link(g.outputs['Normal'], d.inputs[1]); return self.ramp(self.math('SUBTRACT', 1.0, d.outputs['Value']), low, high)
    def set(self, **kw):
        names = {'color': 'Base Color', 'rough': 'Roughness', 'normal': 'Normal', 'metal': 'Metallic', 'coat': 'Coat Weight', 'sheen': 'Sheen Weight', 'emit': 'Emission Color', 'power': 'Emission Strength', 'trans': 'Transmission Weight', 'spec': 'Specular IOR Level'}
        for k, v in kw.items():
            s = self.bsdf.inputs[names[k]]
            if hasattr(v, 'links'): self.link(v, s)
            else: s.default_value = v
        return self.mat

def wall_paint(colour, band=None, band_h=0.8, worn=0.5, seed=0, size=2.7, clean=0.0):
    """Lime paint on plaster. How it wears is taken from a photograph of a real red wall: where the paint is whole and where the sun and the rain have washed it."""
    N = Nodes('wall'); m = maps('red_plaster_weathered', '2k'); m2 = maps('painted_plaster_wall', '2k')
    pos = N.add('ShaderNodeNewGeometry').outputs['Position']; sep = N.add('ShaderNodeSeparateXYZ'); N.link(pos, sep.inputs[0]); z = sep.outputs[2]
    vec = N.coords(size, shift=(seed * 0.37, seed * 0.11, seed * 0.29)); photo = N.tex(m['diff'], vec); ch = N.add('ShaderNodeSeparateColor'); N.link(photo, ch.inputs[0])
    washed = N.ramp(N.math('DIVIDE', ch.outputs[1], ch.outputs[0]), 0.30, 0.66)
    light = N.add('ShaderNodeMapRange', clamp=True); N.link(ch.outputs[0], light.inputs[0])
    for i, v in enumerate((0.10, 0.52, 0.62, 1.30)): light.inputs[i + 1].default_value = v
    grain = N.add('ShaderNodeCombineColor'); [N.link(light.outputs[0], grain.inputs[i]) for i in range(3)]
    def coat(hexa):
        c = rgb(hexa); pale = tuple(0.62 * c[i] + 0.38 * (0.86, 0.80, 0.69)[i] for i in range(3)) + (1.0,)
        return N.mix(N.math('MULTIPLY', washed, min(1.0, 0.25 + worn * 0.9)), c, pale)
    col = coat(colour); wide = N.noise(pos, 1.3, 6, 0.6); fine = N.noise(pos, 11.0, 8, 0.7)
    if band:
        edge = N.math('ADD', z, N.math('MULTIPLY', N.math('SUBTRACT', N.noise(pos, 6.0, 5), 0.5), 0.03))
        col = N.mix(N.ramp(edge, band_h + 0.004, band_h - 0.004), col, coat(band))
    col = N.mix(0.40 + 0.45 * worn, col, N.mix(1.0, col, grain.outputs[0], 'MULTIPLY'))
    # The street splashes the foot of the wall, and the rain runs down from the roof.
    st = N.add('ShaderNodeMapping'); st.inputs['Scale'].default_value = (11.0, 11.0, 0.35); N.link(pos, st.inputs[0])
    streak = N.math('MULTIPLY', N.ramp(N.noise(st.outputs[0], 1.0, 7, 0.6), 0.50, 0.78), N.ramp(z, 2.7, 4.3))
    foot = N.ramp(N.math('ADD', z, N.math('MULTIPLY', N.math('ADD', wide, N.math('MULTIPLY', fine, 0.5)), 0.42)), 0.62, 0.24)
    dirt = N.math('MULTIPLY', N.math('ADD', N.math('MULTIPLY', streak, 0.45), N.math('MULTIPLY', foot, 0.75), clamp=True), max(0.0, 0.35 + 0.5 * worn - clean))
    col = N.mix(dirt, col, (0.115, 0.085, 0.058, 1))
    nrm = N.bump(N.noise(pos, 1.6, 3), 0.55, 0.06, N.normal(m['nor'], vec, 1.0))
    return N.set(color=col, rough=0.95, normal=nrm, spec=0.2)

def _greycol(N, v):
    """Grey round one: what the grain takes or gives, never the colour of the picture that it comes from."""
    r = N.add('ShaderNodeMapRange'); N.link(v, r.inputs[0]); r.inputs[1].default_value = 0.0; r.inputs[2].default_value = 0.5; r.inputs[3].default_value = 0.35; r.inputs[4].default_value = 1.25
    c = N.add('ShaderNodeCombineColor'); [N.link(r.outputs[0], c.inputs[i]) for i in range(3)]; return c.outputs[0]

def painted_wood(colour, worn=0.4, grain=1.0, gloss=0.42, flat=False):
    """Oil paint on old boards: the grain shows through it, its edges are rubbed bare, and there are the chips of a real door."""
    N = Nodes('wood-paint'); m = maps('fine_grained_wood', '1k'); c = maps('green_rough_planks', '1k'); info = N.add('ShaderNodeObjectInfo').outputs['Random']
    tc = N.add('ShaderNodeTexCoord').outputs['Object']; off = N.add('ShaderNodeCombineXYZ'); [N.link(N.math('MULTIPLY', info, k), off.inputs[i]) for i, k in enumerate((7.3, 3.1, 5.7))]
    base = N.add('ShaderNodeVectorMath', operation='ADD'); N.link(tc, base.inputs[0]); N.link(off.outputs[0], base.inputs[1])
    def at(size, turn=(0, 0, 0)):
        mp = N.add('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / size,) * 3; mp.inputs['Rotation'].default_value = turn; N.link(base.outputs[0], mp.inputs[0]); return mp.outputs[0]
    turn = (0, math.pi / 2, 0) if flat else (0, 0, 0)
    v = at(0.85, turn); g = N.grey(N.tex(m['diff'], v)); gr = N.add('ShaderNodeMapRange', clamp=True); N.link(g, gr.inputs[0])
    for i, x in enumerate((0.012, 0.085, 0.55, 1.18)): gr.inputs[i + 1].default_value = x
    gc = N.add('ShaderNodeCombineColor'); [N.link(gr.outputs[0], gc.inputs[i]) for i in range(3)]
    paint = N.mix(0.42 * grain, rgb(colour), N.mix(1.0, rgb(colour), gc.outputs[0], 'MULTIPLY'))
    n1 = N.noise(at(1.0), 7.0, 8, 0.72); n2 = N.noise(at(1.0), 1.8, 5)
    paint = N.mix(N.math('MULTIPLY', N.ramp(n2, 0.45, 0.80), 0.05 + 0.12 * worn), paint, (0.80, 0.73, 0.60, 1))
    pt = N.edges(0.012, 0.01, 0.12); ph = N.tex(c['diff'], at(0.9, (0, math.pi / 2 if not flat else 0, 0))); sp = N.add('ShaderNodeSeparateColor'); N.link(ph, sp.inputs[0])
    flake = N.ramp(sp.outputs[0], 0.24, 0.42); rubbed = N.math('MULTIPLY', pt, N.ramp(n1, 0.42, 0.60))
    chip = N.math('MULTIPLY', N.math('MAXIMUM', rubbed, N.math('MULTIPLY', flake, N.ramp(n2, 0.50, 0.62))), min(1.0, worn * 1.6))
    bare = N.mix(1.0, (0.40, 0.27, 0.16, 1), gc.outputs[0], 'MULTIPLY')
    z = N.add('ShaderNodeSeparateXYZ'); N.link(N.add('ShaderNodeNewGeometry').outputs['Position'], z.inputs[0])
    dust = N.math('MULTIPLY', N.ramp(N.math('ADD', z.outputs[2], N.math('MULTIPLY', n1, 0.5)), 0.75, 0.2), 0.45)
    col = N.mix(dust, N.mix(chip, paint, bare), (0.20, 0.15, 0.10, 1))
    return N.set(color=col, rough=N.math('ADD', N.math('MULTIPLY', chip, 0.35), gloss), normal=N.normal(m['nor'], v, 0.8 * grain), spec=0.4)

def old_wood(asset='wood_shutter', size=1.6, tint=None, bright=1.0, rough=0.6):
    """Wood that was only varnished."""
    N = Nodes('wood'); m = maps(asset, '1k'); v = N.local(size); col = N.tex(m['diff'], v)
    if tint: col = N.mix(0.6, col, N.mix(1.0, rgb(tint), _greycol(N, N.grey(col)), 'MULTIPLY'))
    if bright != 1.0: col = N.mix(1.0, col, (bright,) * 3 + (1,), 'MULTIPLY')
    return N.set(color=col, rough=rough, normal=N.normal(m['nor'], v, 0.9))

def surface(asset, size, tint=None, rough=None, res='2k', strength=1.0, amount=1.0, turn=0.0, disp=0.0, bright=1.0):
    """A material as it was photographed, with another colour over it if that is wanted."""
    N = Nodes(asset); m = maps(asset, res); vec = N.coords(size, turn)
    col = N.tex(m['diff'], vec)
    if bright != 1.0: col = N.mix(1.0, col, (bright, bright, bright, 1), 'MULTIPLY')
    if tint: col = N.mix(amount, col, N.mix(1.0, rgb(tint), _greycol(N, N.grey(col)), 'MULTIPLY'))
    N.set(color=col, normal=N.normal(m['nor'], vec, strength), rough=rough if rough is not None else (N.tex(m['rough'], vec, False) if 'rough' in m else 0.8))
    if disp and 'disp' in m:
        d = N.add('ShaderNodeDisplacement'); N.link(N.grey(N.tex(m['disp'], vec, False)), d.inputs[0]); d.inputs[1].default_value = 0.5; d.inputs[2].default_value = disp
        N.link(d.outputs[0], N.out.inputs['Displacement']); N.mat.displacement_method = 'BOTH'
    return N.mat

def plain(colour, rough=0.6, metal=0.0, **kw):
    N = Nodes('plain'); return N.set(color=rgb(colour), rough=rough, metal=metal, **kw)

def iron(): 
    N = Nodes('iron'); n1 = N.noise(N.local(1.0), 14, 8, 0.7)
    return N.set(color=N.mix(N.ramp(n1, 0.55, 0.8), (0.018, 0.017, 0.016, 1), (0.10, 0.045, 0.02, 1)), rough=0.55, metal=0.6, normal=N.bump(n1, 0.25, 0.003))

def glow(colour, power): 
    N = Nodes('glow'); return N.set(color=(0, 0, 0, 1), emit=rgb(colour), power=power)

def glass():
    N = Nodes('glass'); return N.set(color=(0.92, 0.97, 0.98, 1), rough=0.06, trans=0.85)

# --- Shapes ----------------------------------------------------------------------
def obj(name, mesh, mat=None, smooth=False, parent=None):
    o = bpy.data.objects.new(name, mesh); bpy.context.scene.collection.objects.link(o)
    if mat: o.data.materials.append(mat)
    if smooth: 
        for p in mesh.polygons: p.use_smooth = True
    if parent: o.parent = parent
    return o

def bevel(o, width=0.006, segments=2):
    b = o.modifiers.new('bevel', 'BEVEL'); b.width = width; b.segments = segments; b.limit_method = 'ANGLE'; b.harden_normals = False
    return o

def box(x0, x1, y0, y1, z0, z1, mat, b=0.006, name='box', parent=None):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)) @ Matrix.Diagonal((abs(x1 - x0), abs(y1 - y0), abs(z1 - z0), 1)))
    bm.to_mesh(me); bm.free(); o = obj(name, me, mat, parent=parent)
    return bevel(o, b) if b else o

def cylinder(p, q, r, mat, sides=20, b=0.0, name='cyl', r2=None, parent=None):
    p, q = Vector(p), Vector(q); d = q - p; me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=r, radius2=r if r2 is None else r2, depth=d.length)
    bm.transform(Matrix.Translation((p + q) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()); bm.to_mesh(me); bm.free()
    o = obj(name, me, mat, True, parent); return bevel(o, b) if b else o

def ball(p, r, mat, scale=(1, 1, 1), name='ball', sub=3):
    me = bpy.data.meshes.new(name); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r, matrix=Matrix.Translation(p) @ Matrix.Diagonal((*scale, 1))); bm.to_mesh(me); bm.free(); return obj(name, me, mat, True)

def arch_points(w, h, rise, steps=24):
    """The outline of an opening from its left foot round to its right one; `rise` is how high the arch is (0: square)."""
    a = w / 2
    if rise <= 0: return [(-a, 0), (-a, h), (a, h), (a, 0)]
    pts = [(-a, 0)]
    for k in range(steps + 1):
        t = math.pi - math.pi * k / steps; pts.append((a * math.cos(t), h - rise + rise * math.sin(t)))
    return pts + [(a, 0)]

def wall(x0, x1, z1, openings, mat, thick=0.42, y=0.0, top=None, name='wall'):
    """A wall with holes in it. Each opening: (centre, width, height, rise, foot)."""
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    outer = [bm.verts.new((x, y, z)) for x, z in ((x0, 0), (x1, 0), (x1, z1), (x0, z1))]
    edges = []
    # An opening that stands on the floor is a bite in the outline; a window is a hole.
    bites = sorted([o for o in openings if o[4] <= 0], key=lambda o: o[0]); holes = [o for o in openings if o[4] > 0]
    bm.verts.remove(outer[0]); bm.verts.remove(outer[1])
    line = [(x0, 0)]
    for c, w, h, rise, _ in bites: line += [(c + px, pz) for px, pz in arch_points(w, h, rise)]
    line += [(x1, 0), (x1, z1)] + (top or []) + [(x0, z1)]
    bm.free(); bm = bmesh.new()
    def loop(pts): 
        vs = [bm.verts.new((x, y, z)) for x, z in pts]; return [bm.edges.new((vs[i], vs[(i + 1) % len(vs)])) for i in range(len(vs))]
    edges += loop(line)
    for c, w, h, rise, foot in holes: edges += loop([(c + px, pz + foot) for px, pz in arch_points(w, h, rise)])
    bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=False, edges=edges)
    r = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:]); bmesh.ops.translate(bm, verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, thick, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free()
    return bevel(obj(name, me, mat), 0.012, 3)

def moulding(points, profile, mat, y=0.0, name='moulding', closed=False):
    """A profile that runs along a line on the wall: `profile` goes (outwards from the opening, out of the wall)."""
    me = bpy.data.meshes.new(name); bm = bmesh.new(); n = len(points); rows = []
    for i, p in enumerate(points):
        a = Vector(points[i - 1]) if i or closed else None; b = Vector(points[(i + 1) % n]) if i < n - 1 or closed else None; q = Vector(p)
        d1 = (q - a).normalized() if a is not None else None; d2 = (b - q).normalized() if b is not None else None
        n1 = Vector((-d1.y, d1.x)) if d1 else None; n2 = Vector((-d2.y, d2.x)) if d2 else None
        m = (n1 + n2) if n1 and n2 else (n1 or n2); m = m.normalized(); k = 1 / max(0.35, m.dot(n1 or n2))
        rows.append([bm.verts.new((q.x + m.x * u * k, y - v, q.y + m.y * u * k)) for u, v in profile])
    for i in range(n if closed else n - 1):
        r1, r2 = rows[i], rows[(i + 1) % n]
        for j in range(len(profile) - 1): bm.faces.new((r1[j], r1[j + 1], r2[j + 1], r2[j]))
    if not closed: bm.faces.new(rows[0]); bm.faces.new(list(reversed(rows[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free()
    return bevel(obj(name, me, mat), 0.004, 2)

SURROUND = [(0, -0.02), (0, 0.055), (0.03, 0.07), (0.115, 0.07), (0.13, 0.055), (0.15, 0.05), (0.155, -0.02)]
CORNICE = [(0, -0.02), (0, 0.05), (0.03, 0.09), (0.06, 0.10), (0.09, 0.15), (0.13, 0.16), (0.13, -0.02)]

def leaf(w, h, mat, panels, iron_mat=None, side=1, name='leaf', z0=0.02, thick=0.055, knocker=True, rail=None, heart=None):
    """One leaf of a door, hinged on x = 0 and reaching to side * w; `panels` are the heights of its panels from below, adding up to 1."""
    root = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(root)
    s = 0.095; g = 0.006
    def b(x0, x1, y0, y1, za, zb, bev=0.008, m=None): return box(side * x0, side * x1, y0, y1, za + z0, zb + z0, m or mat, bev, name, root)
    b(g, s, 0, thick, 0, h); b(w - s, w - g / 2, 0, thick, 0, h)
    total = h - s * (len(panels) + 1); z = 0
    b(s, w - s, 0.002, thick, 0, s, m=rail)
    z = s
    for k, part in enumerate(panels):
        ph = total * part
        b(s - 0.01, w - s + 0.01, 0.022, thick - 0.012, z - 0.01, z + ph + 0.01, 0.0, heart)
        # The raised heart of the panel, with its slope all round.
        me = bpy.data.meshes.new('panel'); bm = bmesh.new(); i0, i1 = 0.018, 0.062
        xs0, xs1, zs0, zs1 = s + i0, w - s - i0, z + i0, z + ph - i0
        if xs1 - xs0 > 0.12 and zs1 - zs0 > 0.12:
            lo = [bm.verts.new((side * x, 0.022, zz + z0)) for x, zz in ((xs0, zs0), (xs1, zs0), (xs1, zs1), (xs0, zs1))]
            d = i1 - i0; hi = [bm.verts.new((side * x, 0.004, zz + z0)) for x, zz in ((xs0 + d, zs0 + d), (xs1 - d, zs0 + d), (xs1 - d, zs1 - d), (xs0 + d, zs1 - d))]
            for i in range(4): bm.faces.new((lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]))
            bm.faces.new(hi); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(me); bevel(obj('panel', me, heart or mat, parent=root), 0.005, 2)
        bm.free(); z += ph
        b(s, w - s, 0.002, thick, z, z + s, m=rail); z += s
    if iron_mat:
        if knocker:
            kx, kz = side * (w - 0.055), 1.25 + z0
            cylinder((kx, 0.0, kz), (kx, -0.03, kz), 0.024, iron_mat, 16, 0.004, parent=root)
            me = bpy.data.meshes.new('ring'); bm = bmesh.new(); R, r = 0.048, 0.008; rows = []
            for i in range(28):
                a = 2 * math.pi * i / 28; rows.append([bm.verts.new((kx + (R + r * math.cos(c)) * math.sin(a), -0.032 + r * math.sin(c), kz - R + (R + r * math.cos(c)) * math.cos(a))) for c in [2 * math.pi * j / 10 for j in range(10)]])
            for i in range(28):
                for j in range(10): bm.faces.new((rows[i][j], rows[i][(j + 1) % 10], rows[(i + 1) % 28][(j + 1) % 10], rows[(i + 1) % 28][j]))
            bm.to_mesh(me); bm.free(); obj('ring', me, iron_mat, True, root)
        for hz in (0.35, h / 2, h - 0.3): cylinder((0, -0.004, hz + z0 - 0.06), (0, -0.004, hz + z0 + 0.06), 0.011, iron_mat, 12, parent=root)
    return root

_tile = None
def tile_mesh():
    """One barrel tile of clay, a little wider at one end, as they were shaped over a thigh."""
    global _tile
    if _tile: return _tile
    me = bpy.data.meshes.new('tile'); bm = bmesh.new(); L, rows = 0.42, []
    for k in range(6):
        t = k / 5; r = 0.088 - 0.016 * t; row = []
        for side_r in (r, r - 0.014):
            row.append([bm.verts.new((side_r * math.cos(a), L * t, side_r * math.sin(a) * 0.95)) for a in [math.pi * j / 12 for j in range(13)]])
        rows.append(row)
    for k in range(5):
        for s in range(2):
            for j in range(12): bm.faces.new((rows[k][s][j], rows[k][s][j + 1], rows[k + 1][s][j + 1], rows[k + 1][s][j]))
        for j in (0, 12): bm.faces.new((rows[k][0][j], rows[k][1][j], rows[k + 1][1][j], rows[k + 1][0][j]))
    for k in (0, 5):
        for j in range(12): bm.faces.new((rows[k][0][j], rows[k][0][j + 1], rows[k][1][j + 1], rows[k][1][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    _tile = me; return me

def clay():
    """Clay from different days of the kiln, with what the years leave on it."""
    N = Nodes('clay'); info = N.add('ShaderNodeObjectInfo'); r = info.outputs['Random']
    cr = N.add('ShaderNodeValToRGB'); N.link(r, cr.inputs[0]); e = cr.color_ramp.elements
    e[0].color = rgb('#8a3f24'); e[1].color = rgb('#d2794a'); e.new(0.35).color = rgb('#b25a34'); e.new(0.7).color = rgb('#c56c42'); e.new(0.93).color = rgb('#9c4a2c')
    v = N.local(1.0); shift = N.add('ShaderNodeVectorMath', operation='ADD'); N.link(v, shift.inputs[0]); cc = N.add('ShaderNodeCombineXYZ'); N.link(N.math('MULTIPLY', r, 40.0), cc.inputs[0]); N.link(cc.outputs[0], shift.inputs[1]); p = shift.outputs[0]
    n1 = N.noise(p, 9.0, 8, 0.7); n2 = N.noise(p, 40.0, 6, 0.7)
    col = N.mix(N.math('MULTIPLY', N.ramp(n1, 0.45, 0.75), 0.6), cr.outputs[0], (0.055, 0.045, 0.035, 1)); col = N.mix(N.math('MULTIPLY', N.ramp(n2, 0.6, 0.7), 0.35), col, (0.55, 0.52, 0.42, 1))
    return N.set(color=col, rough=0.92, normal=N.bump(n2, 0.5, 0.004), spec=0.2)

def eave(x0, x1, z, mat_clay, mat_wood, out=0.55, deep=3.6, pitch=0.45, y=0.0, seed=1, rows=None):
    """The end of a tiled roof: its beams, its boards and its tiles, which hang over the wall."""
    rnd = random.Random(seed); step = 0.205; n = int((x1 - x0) / step) + 2; me = tile_mesh(); slope = math.sin(pitch); run = math.cos(pitch)
    start = Vector((0, y - out, z)); along = Vector((0, run, slope)); up = Vector((0, -slope, run))
    rot = Euler((pitch, 0, 0)).to_matrix().to_4x4()
    # The boards under the tiles, and the beams that come out of the wall.
    me2 = bpy.data.meshes.new('boards'); bm = bmesh.new(); L = deep
    for a, b in ((x0 - .2, x1 + .2),): 
        vs = [bm.verts.new(start + along * d + Vector((xx, 0, 0)) + up * u) for d, u in ((0.05, 0), (L, 0), (L, 0.025), (0.05, 0.025)) for xx in (a, b)]
        for i in range(4): j = (i + 1) % 4; bm.faces.new((vs[2 * i], vs[2 * i + 1], vs[2 * j + 1], vs[2 * j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(me2); bm.free(); obj('boards', me2, mat_wood)
    xx = x0 + 0.12
    while xx < x1:
        bpy.context.view_layer.update(); b = box(-0.045, 0.045, 0.04, L, -0.115, -0.005, mat_wood, 0.01, 'beam'); b.matrix_world = Matrix.Translation(start + Vector((xx, 0, 0))) @ rot; xx += 0.52
    for r in range(rows or int(L / 0.31)):
        for i in range(-1, n):
            for flip in (1, 0):
                o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o)
                if not me.materials: me.materials.append(mat_clay)
                px = x0 + i * step + (0 if not flip else step / 2) + rnd.uniform(-.006, .006); d = r * 0.31 + rnd.uniform(-.015, .015) + (0.0 if not flip else 0.03)
                m = Matrix.Translation(start + along * d + up * (0.125 if not flip else 0.115) + Vector((px, 0, 0))) @ rot @ Euler((rnd.uniform(-.02, .03) + 0.035, rnd.uniform(-.03, .03), rnd.uniform(-.02, .02))).to_matrix().to_4x4()
                if flip: m = m @ Matrix.Diagonal((1, 1, -1, 1))
                o.matrix_world = m

def ground(x0, x1, y0, y1, z, mat, cuts=0, name='ground'):
    me = bpy.data.meshes.new(name); bm = bmesh.new(); nx = max(1, int((x1 - x0) * cuts)); ny = max(1, int((y1 - y0) * cuts))
    v = [[bm.verts.new((x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny, z)) for i in range(nx + 1)] for j in range(ny + 1)]
    for j in range(ny):
        for i in range(nx): bm.faces.new((v[j][i], v[j][i + 1], v[j + 1][i + 1], v[j + 1][i]))
    bm.to_mesh(me); bm.free(); return obj(name, me, mat)

# --- Things that are given away ----------------------------------------------------
_models = {}
def load(asset, res='1k'):
    """Brings a model in once; what it is made of is copied each time that it is put somewhere."""
    if asset in _models: return _models[asset]
    f = files(asset)['blend']; r = res if res in f else list(f)[0]; b = f[r]['blend']; d = f'{CACHE}/models/{asset}'
    path = fetch(b['url'], f'{d}/{asset}.blend')
    for rel, inc in b['include'].items(): fetch(inc['url'], f'{d}/{rel}')
    with bpy.data.libraries.load(path, link=False) as (src, dst): dst.objects = src.objects
    objs = [o for o in dst.objects if o and o.type in ('MESH', 'EMPTY', 'CURVE')]
    have = {os.path.basename(r).lower(): os.path.join(d, r) for r in b['include']}; stem = lambda n: re.sub(r'_[1248]k$', '', os.path.splitext(n)[0]); stems = {stem(k): v for k, v in have.items()}
    for im in bpy.data.images:
        if im.source != 'FILE' or im.filepath in have.values() or im in _images.values(): continue
        base = os.path.basename(im.filepath.replace('\\', '/')).lower(); hit = have.get(base) or stems.get(stem(base))
        if hit: im.filepath = hit; im.reload()
    _models[asset] = objs; return objs

def names(asset): return [(o.name, tuple(round(x, 2) for x in o.dimensions)) for o in load(asset)]

def put(asset, at=(0, 0, 0), turn=0.0, scale=1.0, only=None, tilt=(0, 0), floor=True, res='1k', recentre=True):
    """Stands a model on a point. `only` picks some of its objects by the beginning of their name."""
    objs = [o for o in load(asset, res) if o.type == 'MESH' and (only is None or any(o.name.startswith(n) for n in ([only] if isinstance(only, str) else only)))]
    if not objs: raise SystemExit(f'{asset}: nothing called {only}; it has {names(asset)}')
    src = {o: _world(o) for o in objs}
    lo = Vector((1e9,) * 3); hi = Vector((-1e9,) * 3)
    for o, m in src.items():
        for c in o.bound_box:
            p = m @ Vector(c); lo = Vector(map(min, lo, p)); hi = Vector(map(max, hi, p))
    c = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z if floor else (lo.z + hi.z) / 2)) if recentre else Vector((0, 0, 0))
    M = Matrix.Translation(Vector(at)) @ Euler((tilt[0], tilt[1], turn)).to_matrix().to_4x4() @ Matrix.Diagonal((scale, scale, scale, 1)) @ Matrix.Translation(-c)
    out = []
    for o, m in src.items():
        n = bpy.data.objects.new(o.name, o.data); bpy.context.scene.collection.objects.link(n); n.matrix_world = M @ m
        for mod in o.modifiers:
            if mod.type in ('SUBSURF', 'BEVEL', 'WEIGHTED_NORMAL', 'SOLIDIFY'):
                k = n.modifiers.new(mod.name, mod.type)
                for p in mod.bl_rna.properties:
                    if not p.is_readonly and p.identifier not in ('name', 'type'):
                        try: setattr(k, p.identifier, getattr(mod, p.identifier))
                        except Exception: pass
        out.append(n)
    return out

def _world(o):
    m = o.matrix_basis.copy() if hasattr(o, 'matrix_basis') else o.matrix_world.copy(); p = o.parent; inv = o.matrix_parent_inverse
    while p: m = p.matrix_basis @ inv @ m; inv = p.matrix_parent_inverse; p = p.parent
    return m

def pile(asset, spot, count, radius, seed=0, scale=1.0, only=None, high=0.0, spread=1.0, box_half=None):
    """A heap of fruit: laid in circles, each layer smaller, every piece turned its own way."""
    rnd = random.Random(seed); x, y, z = spot; done = 0; layer = 0
    while done < count and layer < 8:
        half = box_half or (0.2, 0.15); w, d = half[0] - radius * 0.9 - layer * radius * 0.9 * spread, half[1] - radius * 0.9 - layer * radius * 0.9 * spread
        if w <= -radius or d <= -radius: break
        nx = max(1, int(2 * max(w, 0) / (2 * radius)) + 1); ny = max(1, int(2 * max(d, 0) / (2 * radius)) + 1)
        for i in range(nx):
            for j in range(ny):
                if done >= count: return
                px = 0 if nx == 1 else -w + 2 * w * i / (nx - 1); py = 0 if ny == 1 else -d + 2 * d * j / (ny - 1)
                put(asset, (x + px + rnd.uniform(-.2, .2) * radius, y + py + rnd.uniform(-.2, .2) * radius, z + radius + layer * radius * 1.45 + rnd.uniform(-.1, .1) * radius), rnd.uniform(0, 6.28), scale * rnd.uniform(.92, 1.08), only, (rnd.uniform(-1.2, 1.2), rnd.uniform(-1.2, 1.2)), floor=False); done += 1
        layer += 1

# --- Light and camera ----------------------------------------------------------------
def sky(name='kloofendal_48d_partly_cloudy_puresky', strength=0.9, turn=0.0, res='1k', warm=None):
    w = bpy.data.worlds.new('sky'); bpy.context.scene.world = w; w.use_nodes = True; t = w.node_tree; bg = next(n for n in t.nodes if n.type == 'BACKGROUND')
    f = files(name)['hdri'][res]['hdr']['url']; env = t.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(fetch(f, f'{CACHE}/hdri/{name}_{res}.hdr'))
    c = t.nodes.new('ShaderNodeTexCoord'); m = t.nodes.new('ShaderNodeMapping'); m.inputs['Rotation'].default_value = (0, 0, turn); t.links.new(c.outputs['Generated'], m.inputs[0]); t.links.new(m.outputs[0], env.inputs[0])
    # The sun of the picture is put out: ours is a lamp, so that its shadows are where they are wanted.
    clip = t.nodes.new('ShaderNodeMix'); clip.data_type = 'RGBA'; clip.blend_type = 'DARKEN'; clip.inputs['Factor'].default_value = 1; clip.inputs[7].default_value = (3, 3, 3, 1); t.links.new(env.outputs[0], clip.inputs[6])
    t.links.new(clip.outputs[2], bg.inputs[0]); bg.inputs[1].default_value = strength; return w

def sun(azimuth=-38, height=46, power=4.2, colour='#fff0d8', soft=0.9):
    """`azimuth`: from where it comes, in degrees from straight ahead of the wall (negative: from the left)."""
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = power; l.color = rgb(colour)[:3]; l.angle = math.radians(soft); o = bpy.data.objects.new('sun', l); bpy.context.scene.collection.objects.link(o)
    a, h = math.radians(azimuth), math.radians(height); d = Vector((math.sin(a) * math.cos(h), -math.cos(a) * math.cos(h), math.sin(h))); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); return o

def lamp(at, power, colour='#ffd9a0', size=0.5, to=None):
    l = bpy.data.lights.new('lamp', 'AREA'); l.energy = power; l.color = rgb(colour)[:3]; l.size = size; o = bpy.data.objects.new('lamp', l); bpy.context.scene.collection.objects.link(o); o.location = at
    d = Vector(to or (at[0], at[1], at[2] - 1)) - Vector(at); o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); return o

def camera(width, at=(0, -9.5, 1.55), look_z=1.85, aspect=0.75, blur=0.0):
    """Looks straight at the wall with a long lens, so that what is upright stays upright. `width`: metres of wall that fit in it."""
    c = bpy.data.cameras.new('cam'); o = bpy.data.objects.new('cam', c); bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera = o
    o.location = at; o.rotation_euler = (math.pi / 2, 0, 0); dist = -at[1]; c.sensor_fit = 'HORIZONTAL'; c.sensor_width = 36; c.lens = 36 * dist / width
    big = max(1.0, 1 / aspect); c.shift_y = (look_z - at[2]) / width
    if blur: c.dof.use_dof = True; c.dof.focus_distance = dist; c.dof.aperture_fstop = blur
    return o

def ready(size, samples=96, exposure=0.0, look='AgX - Medium High Contrast', film=False, threads=0):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.02
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 7; c.diffuse_bounces = 4; c.glossy_bounces = 3; c.transmission_bounces = 5; c.transparent_max_bounces = 12; c.sample_clamp_indirect = 6; c.caustics_reflective = False; c.caustics_refractive = False
    s.render.resolution_x, s.render.resolution_y = size; s.render.resolution_percentage = 100; s.render.film_transparent = film; s.render.use_persistent_data = True
    if threads: s.render.threads_mode = 'FIXED'; s.render.threads = threads
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = look; s.view_settings.exposure = exposure; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA' if film else 'RGB'

def shoot(path):
    bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True)

def fresh():
    global _tile
    bpy.ops.wm.read_factory_settings(use_empty=True); _images.clear(); _models.clear(); _tile = None


# --- What a house front has ---------------------------------------------------------
def sign(colour, frame, z0, z1, width, y=-0.035, seed=5):
    """The painted board over the door. It carries no letters: the page writes the name on it, in whichever language."""
    b = painted_wood(colour, 0.12, grain=0.45, gloss=0.35, flat=True); f = painted_wood(frame, 0.3, gloss=0.35, flat=True); a = width / 2
    box(-a, a, y, y + 0.03, z0, z1, b, 0.004, 'sign'); t = 0.032
    for x0, x1, za, zb in ((-a, a, z1 - t, z1), (-a, a, z0, z0 + t), (-a, -a + t, z0 + t, z1 - t), (a - t, a, z0 + t, z1 - t)): box(x0, x1, y - 0.014, y + 0.01, za, zb, f, 0.005, 'sign-frame')
    ir = iron()
    for x in (-a * 0.82, a * 0.82): cylinder((x, y - 0.018, (z0 + z1) / 2 + (z1 - z0) * 0.5 - t / 2), (x, y - 0.010, (z0 + z1) / 2 + (z1 - z0) * 0.5 - t / 2), 0.009, ir, 12)

def dapple(seed, at=(0, 0, 2), direction=(0, -1, 1), far=(3.0, 5.5), spread=(2.2, 1.6), count=420, size=0.11, keep=()):
    """Leaves of a tree that is out of the picture: only their shadow is seen on the wall."""
    rnd = random.Random(seed); d = Vector(direction).normalized(); u = d.orthogonal().normalized(); v = d.cross(u); me = bpy.data.meshes.new('leaves'); bm = bmesh.new()
    twigs = [(rnd.gauss(0, 1) * spread[0], rnd.gauss(0, 1) * spread[1], rnd.uniform(*far)) for _ in range(max(4, count // 26))]
    for _ in range(count):
        tx, ty, tf = rnd.choice(twigs); c = Vector(at) + d * (tf + rnd.uniform(-.3, .3)) + u * (tx + rnd.gauss(0, .24)) + v * (ty + rnd.gauss(0, .24)); s = size * rnd.uniform(.6, 1.35); q = c - d * (c.y / d.y)
        if any(x0 - .16 < q.x < x1 + .16 and z0 - .16 < q.z < z1 + .16 for x0, x1, z0, z1 in keep): continue
        e = Euler((rnd.uniform(0, 6.28), rnd.uniform(0, 6.28), rnd.uniform(0, 6.28))).to_matrix(); pts = [(0, -1.0), (.34, -.45), (.40, .05), (.24, .6), (0, 1.0), (-.24, .6), (-.40, .05), (-.34, -.45)]
        bm.faces.new([bm.verts.new(c + e @ Vector((x * s, y * s, 0))) for x, y in pts])
    bm.to_mesh(me); bm.free(); o = obj('leaves', me, plain('#3c5a22')); o.visible_camera = False; o.visible_diffuse = False; o.visible_glossy = False; return o

def bougainvillea(start, end, drop=1.2, seed=3, count=2600, colour='#c4176b', size=0.034):
    """A climbing plant that hangs over the wall: paper flowers in threes, and small leaves."""
    rnd = random.Random(seed); a, b = Vector(start), Vector(end)
    def petal_material(c1, c2, name):
        N = Nodes(name); r = N.add('ShaderNodeNewGeometry').outputs['Random Per Island']; tr = N.add('ShaderNodeBsdfTranslucent'); col = N.mix(r, rgb(c1), rgb(c2)); N.link(col, tr.inputs[0]); N.set(color=col, rough=0.75, spec=0.15)
        m = N.add('ShaderNodeMixShader'); m.inputs[0].default_value = 0.35; N.link(N.bsdf.outputs[0], m.inputs[1]); N.link(tr.outputs[0], m.inputs[2]); N.link(m.outputs[0], N.out.inputs['Surface']); return N.mat
    flowers, leaves = bmesh.new(), bmesh.new(); strands = []
    for _ in range(46):
        t = rnd.random(); p = a.lerp(b, t) + Vector((rnd.gauss(0, .07), rnd.uniform(-.16, .0), rnd.gauss(0, .05))); L = drop * (0.25 + 0.75 * math.sin(math.pi * min(1, max(0, t))) ** 0.6) * rnd.uniform(.25, 1.0); dx, dy = rnd.gauss(0, .22), -rnd.uniform(.02, .30); strands.append((p, L, dx, dy))
    def on():
        p, L, dx, dy = rnd.choice(strands); k = rnd.random() ** 0.85; return p + Vector((dx * k * L, dy * math.sin(k * 2.2) * L, 0.10 * math.sin(k * 3.1) - L * k * k * 0.95 - 0.05 * k)) + Vector((rnd.gauss(0, .045), rnd.gauss(0, .035), rnd.gauss(0, .045)))
    for i in range(count):
        c = on(); e = Euler((rnd.uniform(-1.2, 1.2), rnd.uniform(-1.2, 1.2), rnd.uniform(0, 6.28))).to_matrix(); s = size * rnd.uniform(.75, 1.25)
        for k in range(3):
            q = 2.094 * k; r = Matrix.Rotation(q, 3, 'Z'); tip = [(0, 0, 0), (.42, .42, .22), (.34, .95, .42), (0, 1.35, .50), (-.34, .95, .42), (-.42, .42, .22)]
            flowers.faces.new([flowers.verts.new(c + e @ (r @ (Vector(x) * s))) for x in tip])
    for i in range(int(count * .8)):
        c = on() + Vector((0, .02, 0)); e = Euler((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(0, 6.28))).to_matrix(); s = size * rnd.uniform(.9, 1.5); pts = [(0, 0, 0), (.34, .4, .08), (.30, .85, .06), (0, 1.35, -.05), (-.30, .85, .06), (-.34, .4, .08)]
        leaves.faces.new([leaves.verts.new(c + e @ (Vector(x) * s)) for x in pts])
    for bm, m, n in ((flowers, petal_material(colour, '#e8559a', 'petals'), 'flowers'), (leaves, petal_material('#2f5a22', '#6c9a3a', 'green'), 'leaves')):
        me = bpy.data.meshes.new(n); bm.to_mesh(me); bm.free(); obj(n, me, m)
    twig = plain('#4a3524', 0.9)
    for p, L, dx, dy in strands[:26]:
        prev = None
        for i in range(7):
            k = i / 6; q = p + Vector((dx * k * L, dy * math.sin(k * 2.2) * L, 0.10 * math.sin(k * 3.1) - L * k * k * 0.95 - 0.05 * k))
            if prev is not None: cylinder(prev, q, 0.004, twig, 6)
            prev = q

def lathe(profile, at, mat, sides=40, name='lathe'):
    """Something turned: `profile` goes (radius, height) from the foot to the lip and back inside."""
    me = bpy.data.meshes.new(name); bm = bmesh.new(); rows = [[bm.verts.new((at[0] + r * math.cos(2 * math.pi * i / sides), at[1] + r * math.sin(2 * math.pi * i / sides), at[2] + z)) for i in range(sides)] for r, z in profile]
    for a, b in zip(rows, rows[1:]):
        for i in range(sides): bm.faces.new((a[i], a[(i + 1) % sides], b[(i + 1) % sides], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free(); return obj(name, me, mat, True)


def crate(at, turn=0.0, size=(.56, .40, .27), wood=None, slats=3, gap=.022, tilt=0.0):
    """A fruit box of thin boards, open above, as they come from the market."""
    w = wood or old_wood('wood_planks', 1.1, tint='#c89a62', bright=1.35); a, b, h = size[0] / 2, size[1] / 2, size[2]; t = .012; parts = []; sh = (h - gap * (slats - 1)) / slats
    for i in range(slats):
        z = i * (sh + gap)
        parts += [box(-a, a, -b, -b + t, z, z + sh, w, .002), box(-a, a, b - t, b, z, z + sh, w, .002), box(-a, -a + t, -b, b, z, z + sh, w, .002), box(a - t, a, -b, b, z, z + sh, w, .002)]
    for x in (-a + .018, a - .018):
        for y in (-b + .018, b - .018): parts.append(box(x - .014, x + .014, y - .014, y + .014, 0, h + .01, w, .002))
    parts.append(box(-a, a, -b, b, .004, .014, w, 0)); M = Matrix.Translation(at) @ Euler((tilt, 0, turn)).to_matrix().to_4x4()
    for o in parts: o.matrix_world = M @ o.matrix_world
    return M

def skin(a, b, c=None, rough=.42, spots=None, seed=0):
    """The skin of a fruit: from one colour to another round it, with its specks."""
    N = Nodes('skin'); r = N.add('ShaderNodeObjectInfo').outputs['Random']; tc = N.add('ShaderNodeTexCoord').outputs['Object']; off = N.add('ShaderNodeVectorMath', operation='ADD'); N.link(tc, off.inputs[0]); cc = N.add('ShaderNodeCombineXYZ'); [N.link(N.math('MULTIPLY', r, k), cc.inputs[i]) for i, k in enumerate((31, 17, 23))]; N.link(cc.outputs[0], off.inputs[1])
    n = N.noise(off.outputs[0], 9.0, 4); col = N.mix(N.ramp(n, .38, .64), rgb(a), rgb(b))
    if c: col = N.mix(N.ramp(N.noise(off.outputs[0], 5.0, 3), .55, .72), col, rgb(c))
    if spots: col = N.mix(N.math('MULTIPLY', N.ramp(N.noise(off.outputs[0], 95.0, 3), .62, .70), .55), col, rgb(spots))
    return N.set(color=col, rough=rough, spec=.45, coat=.15)

def heap(mat, M, half, radius, count, seed=0, scale=(1, 1, 1), stem=None, dome=.6):
    """Fruit heaped in a box: `M` is where the box stands."""
    rnd = random.Random(seed); done = []
    for _ in range(count * 14):
        if len(done) >= count: break
        x, y = rnd.uniform(-half[0], half[0]), rnd.uniform(-half[1], half[1]); z = half[2] + dome * radius * 2.4 * max(0, 1 - (x / half[0]) ** 2) * max(0, 1 - (y / half[1]) ** 2)
        lift = max([0] + [z0 + math.sqrt(max(0, (2 * radius * .84) ** 2 - (x - x0) ** 2 - (y - y0) ** 2)) - z for x0, y0, z0 in done if (x - x0) ** 2 + (y - y0) ** 2 < (2 * radius * .84) ** 2])
        if lift > radius * 1.7: continue
        done.append((x, y, z + lift)); o = ball((0, 0, 0), radius * rnd.uniform(.9, 1.08), mat, scale, 'fruit', 3); o.matrix_world = M @ Matrix.Translation((x, y, z + lift)) @ Euler((rnd.uniform(-1.4, 1.4), rnd.uniform(-1.4, 1.4), rnd.uniform(0, 6.28))).to_matrix().to_4x4()


def cloth(asset='hessian_230', size=.5, tint=None, bright=1.0):
    N = Nodes('cloth'); m = maps(asset, '1k'); v = N.local(size); col = N.tex(m['diff'], v)
    if bright != 1.0: col = N.mix(1.0, col, (bright,) * 3 + (1,), 'MULTIPLY')
    if tint: col = N.mix(1.0, col, rgb(tint), 'MULTIPLY')
    return N.set(color=col, rough=.95, normal=N.normal(m['nor'], v, 1.0), sheen=.2)

def sack(at, r=.21, h=.46, fill=None, seed=0, mat=None, grain=.011, kernels=520):
    """A sack with its mouth rolled down, full of what the land gives."""
    rnd = random.Random(seed); mat = mat or cloth(); lip = r * .92
    prof = [(0, 0), (r * .80, 0), (r * 1.02, h * .08), (r * 1.10, h * .28), (r * 1.06, h * .55), (r * .97, h * .80), (r * .93, h * .93), (r * 1.00, h * 1.0), (r * 1.05, h * .965), (r * 1.03, h * .90), (r * .96, h * .90), (r * .92, h * .97), (r * .86, h * .95), (r * .84, h * .80)]
    o = lathe(prof, at, mat, 64, 'sack')
    for v in o.data.vertices:
        p = v.co - Vector(at); a = math.atan2(p.y, p.x); k = noise.noise(Vector((math.cos(a) * 1.6 + seed, math.sin(a) * 1.6, p.z * 5))) * .11 + math.sin(a * 9 + seed) * .012 * (p.z / h) ** 3; v.co = Vector(at) + Vector((p.x * (1 + k), p.y * (1 + k), p.z * (1 + k * .25)))
    b = o.modifiers.new('s', 'SUBSURF'); b.levels = 1; b.render_levels = 1
    if fill:
        top = h * .93; ball((at[0], at[1], at[2] + top - r * .20), r * .86, fill, (1, 1, .42), 'heap'); me = bpy.data.meshes.new('kernel'); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=grain); bm.to_mesh(me); bm.free(); me.materials.append(fill); [setattr(p, 'use_smooth', True) for p in me.polygons]
        for _ in range(kernels):
            a, q = rnd.uniform(0, 6.283), math.sqrt(rnd.random()) * .86; k = bpy.data.objects.new('k', me); bpy.context.scene.collection.objects.link(k); z = top - r * .20 + r * .86 * .42 * math.sqrt(max(0, 1 - (q / .86) ** 2 * .98)); k.matrix_world = Matrix.Translation((at[0] + r * q * math.cos(a), at[1] + r * q * math.sin(a), at[2] + z)) @ Euler((rnd.uniform(0, 6), rnd.uniform(0, 6), 0)).to_matrix().to_4x4() @ Matrix.Diagonal((1, .8, .62, 1))
    return o

def tin(at, r, h, body, inside, drip=True, seed=0):
    """A tin of paint, open, with what ran down it."""
    lathe([(0, 0), (r, 0), (r, h), (r * 1.03, h), (r * 1.03, h * 1.02), (r * .95, h * 1.02), (r * .95, h * .82)], at, body, 40, 'tin'); lathe([(0, h * .86), (r * .95, h * .86)], at, inside, 40, 'paint')
    if drip:
        rnd = random.Random(seed)
        for i in range(7):
            a = -math.pi / 2 + rnd.uniform(-1.4, 1.4); L = rnd.uniform(.12, .6) * h; x, y = at[0] + r * 1.012 * math.cos(a), at[1] + r * 1.012 * math.sin(a); cylinder((x, y, at[2] + h * 1.0), (x, y, at[2] + h - L), .010, inside, 10); ball((x, y, at[2] + h - L), .012, inside, (1, 1, 1.3), sub=2)

def plate(points, y, thick, mat, name='plate', b=.004):
    """A flat shape on the wall, cut from its outline."""
    me = bpy.data.meshes.new(name); bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, y, z)) for x, z in points]); r = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, thick, 0)); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free(); return bevel(obj(name, me, mat), b)

def flowers(at, spread, height, colour, green='#4f7d2e', count=26, seed=0, size=.045, petals=6):
    """A bunch of open flowers on their stems, with leaves among them."""
    rnd = random.Random(seed); fl, lf = bmesh.new(), bmesh.new(); stem = plain(green, .7)
    for _ in range(count):
        a, q = rnd.uniform(0, 6.283), math.sqrt(rnd.random()); base = Vector(at) + Vector((spread * .35 * q * math.cos(a), spread * .35 * q * math.sin(a), 0)); top = Vector(at) + Vector((spread * q * math.cos(a), spread * q * math.sin(a), height * rnd.uniform(.62, 1.0) * (1 - .25 * q))); cylinder(base, top, .0035, stem, 6)
        n = (top - base).normalized() + Vector((rnd.uniform(-.4, .4), -.5 + rnd.uniform(-.4, .4), .2)); e = n.to_track_quat('Z', 'Y').to_matrix(); s = size * rnd.uniform(.8, 1.2)
        for ring, (m, tilt) in enumerate(((1.0, .35), (.62, .85))):
            for k in range(petals):
                r = Matrix.Rotation(6.283 * (k + .5 * ring) / petals, 3, 'Z'); tip = [(0, .08, 0), (.30, .45, .30 * tilt), (.26, .85, .62 * tilt), (0, 1.08, .70 * tilt), (-.26, .85, .62 * tilt), (-.30, .45, .30 * tilt)]; fl.faces.new([fl.verts.new(top + e @ (r @ (Vector(x) * s * m))) for x in tip])
        for _ in range(3):
            k = rnd.random(); p = base.lerp(top, k * .85); e = Euler((rnd.uniform(-1.1, 1.1), rnd.uniform(-1.1, 1.1), rnd.uniform(0, 6.28))).to_matrix(); s = size * rnd.uniform(1.0, 1.7); lf.faces.new([lf.verts.new(p + e @ (Vector(x) * s)) for x in [(0, 0, 0), (.26, .5, .1), (.2, 1.1, .05), (0, 1.6, -.1), (-.2, 1.1, .05), (-.26, .5, .1)]])
    for bm, m, n in ((fl, plain(colour, .6), 'petals'), (lf, stem, 'leaves')): me = bpy.data.meshes.new(n); bm.to_mesh(me); bm.free(); obj(n, me, m)

def awning(x0, x1, z, out, drop, a, b, stripe=.22, y=0.0):
    """Canvas in two colours over a shop, with its scalloped edge."""
    A, B = plain(a, .85, sheen=.3), plain(b, .85, sheen=.3); n = max(2, round((x1 - x0) / stripe)); w = (x1 - x0) / n
    for i in range(n):
        m = A if i % 2 == 0 else B; xa, xb = x0 + i * w, x0 + (i + 1) * w; me = bpy.data.meshes.new('canvas'); bm = bmesh.new(); steps = 8
        rows = [[bm.verts.new((x, y - out * t, z - drop * t - .035 * math.sin(math.pi * t))) for x in (xa, xb)] for t in [k / steps for k in range(steps + 1)]]
        for p, q in zip(rows, rows[1:]): bm.faces.new((p[0], p[1], q[1], q[0]))
        edge = [bm.verts.new((xa + w * k / 10, y - out, z - drop - .10 - .055 * math.sin(math.pi * k / 10))) for k in range(11)]; bm.faces.new([rows[-1][0], rows[-1][1]] + list(reversed(edge)))
        bm.to_mesh(me); bm.free(); o = obj('canvas', me, m); sd = o.modifiers.new('s', 'SOLIDIFY'); sd.thickness = .004
    ir = iron(); cylinder((x0, y - out, z - drop), (x1, y - out, z - drop), .012, ir, 12)

def papel(x0, x1, z, sag, colours, seed=0, y=-.10, size=(.30, .24)):
    """Cut paper on a string, as at the feast of a barrio."""
    rnd = random.Random(seed); n = max(3, int((x1 - x0) / (size[0] + .03))); at = lambda t: z - sag * 4 * t * (1 - t); w = size[0]; s = plain('#f2ead8', .9); prev = None
    for i in range(41):
        t = i / 40; p = (x0 + (x1 - x0) * t, y, at(t))
        if prev: cylinder(prev, p, .0025, s, 5)
        prev = p
    for i in range(n):
        t = (i + .5) / n; cx, cz = x0 + (x1 - x0) * t, at(t); N = Nodes('paper'); c = rgb(colours[i % len(colours)]); tr = N.add('ShaderNodeBsdfTranslucent'); tr.inputs[0].default_value = c; N.set(color=c, rough=.8, spec=.1); m = N.add('ShaderNodeMixShader'); m.inputs[0].default_value = .45; N.link(N.bsdf.outputs[0], m.inputs[1]); N.link(tr.outputs[0], m.inputs[2]); N.link(m.outputs[0], N.out.inputs['Surface'])
        me = bpy.data.meshes.new('papel'); bm = bmesh.new(); a = w / 2 - .012; foot = [(a - 2 * a * k / 16, -size[1] - .03 * abs(math.sin(math.pi * k / 16 * 4))) for k in range(17)]; loops = [[(-a, 0), (a, 0)] + foot]
        for hx, hz, r, e in ((0, -.115, .042, 4), (-.075, -.07, .018, 6), (.075, -.07, .018, 6), (-.08, -.165, .020, 5), (.08, -.165, .020, 5), (0, -.040, .013, 6), (0, -.200, .016, 6)): loops.append([(hx + r * math.cos(6.283 * k / e + .785), hz + r * math.sin(6.283 * k / e + .785)) for k in range(e)])
        edges = []
        for L in loops: vs = [bm.verts.new((x, 0, q)) for x, q in L]; edges += [bm.edges.new((vs[k], vs[(k + 1) % len(vs)])) for k in range(len(vs))]
        bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=False, edges=edges); bm.to_mesh(me); bm.free(); o = obj('papel', me, N.mat); o.location = (cx, y, cz); o.rotation_euler = (rnd.uniform(-.25, .25), math.atan(-sag * 4 * (1 - 2 * t) / (x1 - x0)) * -1, rnd.uniform(-.18, .18))


def slope(x0, x1, z, out, deep, pitch, thick, mat, waves=0.0, step=.076, name='roof'):
    """A sheet that lies on the slope of a roof; with `waves`, it is zinc."""
    me = bpy.data.meshes.new(name); bm = bmesh.new(); n = int((x1 - x0) / (step / 8)) if waves else 1; al, up = Vector((0, math.cos(pitch), math.sin(pitch))), Vector((0, -math.sin(pitch), math.cos(pitch))); s = Vector((0, -out, z)); rows = []
    for d in (0.0, deep): rows.append([bm.verts.new(s + al * d + Vector((x0 + (x1 - x0) * i / n, 0, 0)) + up * (thick + waves * math.sin(2 * math.pi * (x1 - x0) * i / n / step))) for i in range(n + 1)])
    for i in range(n): bm.faces.new((rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i]))
    if not waves:
        low = [[bm.verts.new(s + al * d + Vector((x, 0, 0))) for x in (x0, x1)] for d in (0.0, deep)]; bm.faces.new((low[0][0], low[0][1], low[1][1], low[1][0])); bm.faces.new((low[0][0], low[0][1], rows[0][1], rows[0][0]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free(); o = obj(name, me, mat, bool(waves))
    if waves: k = o.modifiers.new('s', 'SOLIDIFY'); k.thickness = .003
    return o

def thatch(x0, x1, z, out=.38, deep=3.4, pitch=.62, seed=1):
    """The roof of a rancho: palm, thick and uneven at its edge."""
    rnd = random.Random(seed); N = Nodes('palm'); m = maps('thatch_roof_angled', '2k'); v = N.coords(1.5); c = N.tex(m['diff'], v); g = _greycol(N, N.grey(c)); col = N.mix(1.0, rgb('#b8955a'), g, 'MULTIPLY'); r = N.noise(N.add('ShaderNodeNewGeometry').outputs['Position'], 3.0, 5)
    N.set(color=N.mix(N.math('MULTIPLY', N.ramp(r, .45, .7), .5), col, rgb('#6d5534')), rough=.95, normal=N.normal(m['nor'], v, 1.4)); slope(x0 - .1, x1 + .1, z, out, deep, pitch, .17, N.mat, name='palm')
    bm = bmesh.new(); s = Vector((0, -out, z)); up = Vector((0, -math.sin(pitch), math.cos(pitch)))
    for _ in range(int((x1 - x0) * 620)):
        x = rnd.uniform(x0, x1); q = s + Vector((x, rnd.uniform(-.015, .05), 0)) + up * rnd.uniform(.0, .19); L = rnd.uniform(.06, .19); w = rnd.uniform(.003, .009); d = Vector((rnd.gauss(0, .22), -.42 + rnd.gauss(0, .16), -.86)).normalized() * L; bm.faces.new([bm.verts.new(p) for p in (q + Vector((-w, 0, 0)), q + Vector((w, 0, 0)), q + d + Vector((w * .4, 0, 0)), q + d - Vector((w * .4, 0, 0)))])
    F = Nodes('straw'); t = F.add('ShaderNodeNewGeometry').outputs['Random Per Island']; F.set(color=F.mix(t, rgb('#c7a468'), rgb('#7d6239')), rough=.9); me = bpy.data.meshes.new('fringe'); bm.to_mesh(me); bm.free(); obj('fringe', me, F.mat)
    pole = old_wood('rough_wood', 1.0, bright=1.1)
    for x in [x0 + .3 + .62 * i for i in range(int((x1 - x0) / .62))]: cylinder((x, -out + .06, z - .03), (x, .3, z + .22), .045, pole, 14)

def zinc(x0, x1, z, out=.34, deep=3.4, pitch=.40):
    """Sheets of zinc, with the rust of the winters."""
    N = Nodes('zinc'); m = maps('worn_corrugated_iron', '2k'); v = N.coords(2.2); c = N.tex(m['diff'], v); n = N.noise(N.add('ShaderNodeNewGeometry').outputs['Position'], 2.2, 7, .65); col = N.mix(N.math('MULTIPLY', N.ramp(n, .50, .72), .75), N.mix(.55, c, (.62, .64, .65, 1)), rgb('#a5552c')); N.set(color=col, rough=.5, metal=.45)
    slope(x0 - .05, x1 + .05, z, out, deep, pitch, .03, N.mat, .010, name='zinc'); w = painted_wood('#6b4a32', .5, flat=True); al = Vector((0, math.cos(pitch), math.sin(pitch)))
    for d in (.10, 1.0): q = Vector((0, -out, z)) + al * d; box(x0, x1, q.y - .025, q.y + .025, q.z - .075, q.z - .005, w, .004)
    for x in [x0 + .25 + .75 * i for i in range(int((x1 - x0) / .75) + 1)]: o = box(-.03, .03, 0, deep, -.15, -.075, w, .004); o.matrix_world = Matrix.Translation((x, -out + .03, z)) @ Euler((pitch, 0, 0)).to_matrix().to_4x4()

def bell(at, r, metal):
    lathe([(0, r * 1.55), (r * .30, r * 1.55), (r * .52, r * 1.40), (r * .60, r * .95), (r * .72, r * .45), (r * 1.0, r * .05), (r * 1.02, 0), (r * .92, 0), (r * .62, r * .5), (r * .50, r * 1.2), (0, r * 1.3)], at, metal, 40, 'bell'); cylinder((at[0], at[1], at[2] + r * 1.5), (at[0], at[1], at[2] + r * 1.95), r * .10, metal, 12); ball((at[0], at[1], at[2] - r * .06), r * .16, metal, sub=2)
