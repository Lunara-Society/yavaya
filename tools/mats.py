"""What the city is made of."""
import math, bpy
from kit import *

# ── What things are made of ────────────────────────────────────────────
def wall_mat(name, rough=0.9, grime=0.5):
    m = N(name); p = m.pos(); g = m.noise(p, 0.35, 6, 0.65); f = m.noise(p, 2.6, 6, 0.7); z = m.split(p)[2]
    c = m.mix(m.ramp(g, 0.35, 0.75, 0, grime), m.paint(), (0.10, 0.075, 0.05, 1)); c = m.mix(m.math('MULTIPLY', m.ramp(z, 1.4, 0.0), 0.45), c, (0.07, 0.055, 0.04, 1))
    return m.set(color=c, rough=rough, normal=m.bump(f, 0.25, 0.05), spec=0.25)
def tile_mat(name, wide=0.30, long=0.42, real=False):
    m = N(name); u = m.split(m.uv()); x = m.math('DIVIDE', u[0], wide); y = m.math('DIVIDE', u[1], long)
    col = m.math('FLOOR', x); row = m.math('FLOOR', m.math('ADD', y, m.math('MULTIPLY', m.math('FRACT', m.math('MULTIPLY', m.math('SINE', m.math('MULTIPLY', col, 12.9898)), 43758.5)), 0.5)))
    one = m.math('FRACT', m.math('MULTIPLY', m.math('SINE', m.math('ADD', m.math('MULTIPLY', col, 127.1), m.math('MULTIPLY', row, 311.7))), 43758.5453))
    arch = m.math('ABSOLUTE', m.math('SINE', m.math('MULTIPLY', x, math.pi))); step = m.math('FRACT', y)
    p = m.pos(); big = m.noise(p, 0.22, 6, 0.62); fine = m.noise(p, 3.1, 5, 0.6); tone = m.split(m.paint())[0]
    c = m.mix(one, (0.34, 0.125, 0.062, 1), (0.17, 0.060, 0.034, 1)); c = m.mix(m.ramp(big, 0.42, 0.72, 0, 0.8), c, (0.060, 0.050, 0.038, 1)); c = m.mix(m.ramp(fine, 0.55, 0.8, 0, 0.5), c, (0.30, 0.20, 0.13, 1))
    c = m.mix(1.0, c, m.paint_grey(tone), 'MULTIPLY'); c = m.mix(m.math('MULTIPLY', m.ramp(arch, 0.45, 0.0), 0.85), c, (0.012, 0.008, 0.006, 1))
    h = m.math('ADD', m.math('MULTIPLY', arch, 1.0), m.math('MULTIPLY', step, 0.45)); h = m.math('ADD', h, m.math('MULTIPLY', one, 0.25))
    return m.set(color=c, rough=0.82, normal=m.bump(h, 1.0, 0.10), spec=0.35)
def paint_grey(self, v):
    c = self.add('ShaderNodeCombineColor'); [self.link(v, c.inputs[i]) for i in range(3)]; return c.outputs[0]
N.paint_grey = paint_grey
def plain(name, hexa=None, rough=0.8, **kw):
    m = N(name); return m.set(color=rgb(hexa) if hexa else m.paint(), rough=rough, **kw)
def street_mat():
    m = N('street'); p = m.pos(); a = m.noise(p, 0.08, 6, 0.6); b = m.noise(p, 1.7, 6, 0.7); c = m.mix(a, (0.050, 0.046, 0.042, 1), (0.095, 0.084, 0.070, 1))
    wet = m.ramp(m.noise(p, 0.11, 4, 0.55), 0.50, 0.62); return m.set(color=c, rough=m.math('SUBTRACT', 0.66, m.math('MULTIPLY', wet, 0.24)), normal=m.bump(b, 0.18, 0.04), spec=0.5)
def paved(name):
    """Flagstones, each of its own tone."""
    m = N(name); u = m.split(m.pos()); x, y = m.math('DIVIDE', u[0], 1.1), m.math('DIVIDE', u[1], 1.1); i = m.math('ADD', m.math('MULTIPLY', m.math('FLOOR', x), 127.1), m.math('MULTIPLY', m.math('FLOOR', y), 311.7)); r = m.math('FRACT', m.math('MULTIPLY', m.math('SINE', i), 43758.5))
    j = m.math('MINIMUM', m.math('PINGPONG', x, 0.5), m.math('PINGPONG', y, 0.5)); c = m.mix(r, rgb('#6f614e'), rgb('#8b7a62')); c = m.mix(m.ramp(j, 0.045, 0.0), c, rgb('#2f2820')); c = m.mix(m.ramp(m.noise(m.pos(), 0.3, 5), 0.4, 0.75, 0, 0.5), c, rgb('#4a4034')); return m.set(color=c, rough=0.72, spec=0.3)
def leaf_mat(name, a, b, trans=0.35):
    m = N(name); i = m.add('ShaderNodeObjectInfo'); c = m.mix(i.outputs['Random'], rgb(a), rgb(b)); c = m.mix(1.0, c, m.paint(), 'MULTIPLY'); m.set(color=c, rough=0.55, spec=0.4)
    t = m.add('ShaderNodeBsdfTranslucent'); m.link(c, t.inputs[0]); x = m.add('ShaderNodeMixShader'); x.inputs[0].default_value = trans; m.link(m.b.outputs[0], x.inputs[1]); m.link(t.outputs[0], x.inputs[2]); m.link(x.outputs[0], m.o.inputs[0]); return m.m
def leaf_like(name, trans=0.45):
    m = N(name); c = m.paint(); m.set(color=c, rough=0.85, spec=0.2); t = m.add('ShaderNodeBsdfTranslucent'); m.link(c, t.inputs[0]); x = m.add('ShaderNodeMixShader'); x.inputs[0].default_value = trans; m.link(m.b.outputs[0], x.inputs[1]); m.link(t.outputs[0], x.inputs[2]); m.link(x.outputs[0], m.o.inputs[0]); return m.m
def window_mat(name, warm, power):
    """A room behind a window: lighter low down and in the middle, and no two alike."""
    m = N(name); u = m.split(m.uv()); g = m.ramp(u[1], 1.05, 0.0, 0.35, 1.0); cx = m.ramp(m.math('ABSOLUTE', m.math('SUBTRACT', u[0], 0.5)), 0.62, 0.0, 0.5, 1.0); k = m.split(m.paint())[0]
    e = m.add('ShaderNodeEmission'); m.link(m.mix(k, rgb(warm), rgb('#ffcf8a')), e.inputs[0]); m.link(m.math('MULTIPLY', m.math('MULTIPLY', m.math('MULTIPLY', g, cx), k), power), e.inputs[1]); m.link(e.outputs[0], m.o.inputs[0]); return m.m
def water_mat():
    m = N('water'); p = m.pos(); mp = m.add('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.0, 0.55, 1); mp.inputs['Rotation'].default_value = (0, 0, 0.5); m.link(p, mp.inputs[0])
    a = m.noise(mp.outputs[0], 0.045, 4, 0.5); b = m.noise(mp.outputs[0], 0.33, 5, 0.55); c = m.noise(mp.outputs[0], 1.4, 3, 0.5); h = m.math('ADD', m.math('MULTIPLY', a, 2.0), m.math('ADD', m.math('MULTIPLY', b, 0.55), m.math('MULTIPLY', c, 0.10)))
    return m.set(color=(0.004, 0.021, 0.024, 1), rough=0.11, normal=m.bump(h, 0.9, 1.5), spec=0.5, ior=1.33)
def make():
    return dict(wall=wall_mat('wall'), church=wall_mat('church', 0.8, 0.12), trim=wall_mat('trim', 0.7, 0.12), dome=plain('dome', rough=0.42), church_roof=tile_mat('church_roof'), tiles=tile_mat('tiles', 0.42, 0.55), tiles_near=tile_mat('tiles_near'), ridge=plain('ridge', '#5b2b1c'), wood=plain('wood'),
         lit=window_mat('lit', '#ff9a3c', 3.4), pane=plain('pane', '#0a0d10', 0.15), hole=plain('hole', '#050403', 0.9), church_lit=window_mat('church_lit', '#ffab4c', 1.35), bell=window_mat('bell', '#ffb45a', 1.1), street=street_mat(), walk=plain('walk', '#6d6254', 0.9), plaza=paved('plaza'), grass=plain('grass', '#16240f', 0.95), stone=plain('stone', '#8b7f6c', 0.8), iron=plain('iron', '#0c0d0e', 0.5),
         bark=plain('bark', '#4b3a2a', 0.9), palm=leaf_mat('palm', '#28481b', '#3a5a22'), leaf=leaf_mat('leaf', '#1c3a17', '#2f4d1d'), water=water_mat(), land=plain('land', '#0b120d', 0.95), lamp=glow('lamp', '#ffc37a', 26), mint=glow('mint', '#36f5d0', 2.6), mint_far=glow('mint_far', '#25cdb3', 1.5, True), farlight=glow('farlight', '#ffb45f', 5.0),
         plain=plain('plain', rough=0.7), cloth=leaf_like('cloth'), car=plain('car', rough=0.25, coat=0.6), paper=plain('paper', rough=0.9), leaves=leaf_like('leaves', 0.4), sign=glow('sign', '#ffffff', 2.2, 'color'), lamp_soft=glow('lamp_soft', '#ffe2a8', 9), fount=glow('fount', '#b9fff0', 7))
