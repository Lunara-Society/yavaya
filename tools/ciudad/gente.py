"""Whoever and whatever goes about the city: cars, pickups, mototaxis, motorbikes, the yellow buses, the carriages with a horse of
Granada, the boats of the lake, the food stalls and the people who walk. Each one small, seen from the height of the city's own
camera and turned a little each time, so that the page can drive them along the real streets (`platform/src/ui/ciudad`).
`python gente.py <folder> [what ...]` draws the pieces; `python gente.py <folder> join` puts them on one sheet.

Nothing here is anybody: no number plate, no name, no face. Ten points of the sheet are one metre."""
import sys, os, math, json
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True); WHAT = sys.argv[2:]
PER_METRE = 10.0; HEIGHT = 21.0                                  # how high the camera stands over the horizon, in degrees: as at 550 m in the picture
# name: (width and height of its cell in points, how many turns are drawn from 0 to 180 degrees, steps of its walk, how high its ground is in the cell)
CELLS = dict(car=(64, 44, 9, 1), taxi=(64, 44, 9, 1), pickup=(64, 44, 9, 1), mototaxi=(48, 44, 9, 1), moto=(40, 40, 9, 1), coach=(76, 52, 9, 1), bus=(112, 76, 9, 1), boat=(84, 48, 9, 1), stall=(44, 48, 1, 1),
             man=(16, 26, 5, 4), woman=(16, 26, 5, 4), child=(16, 26, 5, 4))

def draw(names):
    import bpy
    from mathutils import Vector
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    def mat(name, colour, rough=.5, metal=0., glow=0., tint=None):
        m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; lin = lambda h: tuple((int(h[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)) + (1,)
        b.inputs['Base Color'].default_value = lin(colour); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
        if glow: b.inputs['Emission Color'].default_value = lin(tint or colour); b.inputs['Emission Strength'].default_value = glow
        return m
    M = {k: mat(k, *v) for k, v in dict(white=('#d9dcd6', .35), red=('#a32a1e', .35), blue=('#1f4f7a', .35), silver=('#8f979a', .3, .6), yellow=('#e0a01c', .4), black=('#15171a', .5), tyre=('#0b0b0c', .9), glass=('#0d1a1f', .1), lit=('#ffd89a', .5, 0., 2.6), front=('#fff1cf', .5, 0., 9.), rear=('#ff2a18', .5, 0., 5.),
                                       wood=('#5a3a20', .8), leather=('#3a1d12', .6), horse=('#4a2d1a', .7), horse2=('#b9ad9c', .7), cloth=('#b3392a', .8), cloth2=('#e9dfc9', .8), green=('#2b6a4d', .7), skin=('#8a5a3c', .7), jeans=('#26384f', .8), shirt=('#d8d2c2', .8), shirt2=('#c2543a', .8), skirt=('#2f6f74', .8), dress=('#d98a26', .8), hair=('#120c08', .9), hull=('#d8d5c8', .5), stripe=('#c8402c', .5), coal=('#ff8a3c', .5, 0., 7.)).items()}
    made = []
    def put(o, m):
        o.data.materials.append(M[m]); sc.collection.objects.link(o) if o.name not in sc.collection.objects else None; made.append(o); return o
    def solid(profile, width, m, y=0., bevel=.05):
        """A side seen from its side, as wide as said."""
        n = len(profile); v = [(x, y - width / 2, z) for x, z in profile] + [(x, y + width / 2, z) for x, z in profile]; f = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
        me = bpy.data.meshes.new('solid'); me.from_pydata(v, [], f); me.validate(); o = bpy.data.objects.new('solid', me)
        if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2
        o = put(o, m); bpy.context.view_layer.update(); bpy.context.view_layer.objects.active = o
        return o
    def box(x0, x1, y0, y1, z0, z1, m, bevel=.02): return solid([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], y1 - y0, m, (y0 + y1) / 2, bevel)
    def rod(a, b, r, m, n=10, r2=None):
        a, b = Vector(a), Vector(b); d = b - a; bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r, radius2=r if r2 is None else r2, depth=d.length, location=(a + b) / 2); o = bpy.context.object; o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); o.data.materials.append(M[m]); made.append(o); return o
    def ball(c, r, m, squash=(1, 1, 1)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=r, location=c); o = bpy.context.object; o.scale = squash; o.data.materials.append(M[m]); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; made.append(o); return o
    def wheel(x, y, r, w=.2, m='tyre'): rod((x, y - w / 2, r), (x, y + w / 2, r), r, m, 18); rod((x, y - w / 2 - .01, r), (x, y + w / 2 + .01, r), r * .5, 'silver', 12)
    def lamps(x0, x1, half, z, zr=None):
        for s in (-1, 1): box(x1 - .05, x1 + .03, s * half - .14, s * half + .14, z - .09, z + .09, 'front', 0); box(x0 - .03, x0 + .05, s * half - .13, s * half + .13, (zr or z) - .08, (zr or z) + .08, 'rear', 0)
    def person(x, y, z, top, legs, turn=0., seated=False, tall=1.68, step=0, skirt=None):
        """`step`: the four moments of a step."""
        k = tall / 1.68; c, s = math.cos(turn), math.sin(turn); at = lambda a, b, h: (x + (a * c - b * s) * k, y + (a * s + b * c) * k, z + h * k)
        if seated: rod(at(0, 0, 0), at(0, 0, .55), .2 * k, top, 10, .17 * k); ball(at(0, 0, .74), .115 * k, 'skin'); ball(at(-.02, 0, .79), .12 * k, 'hair', (1, 1, .8)); return
        swing = (.34, 0., -.34, 0.)[step]; lift = (0., .05, 0., .05)[step]
        for side, w in ((.09, swing), (-.09, -swing)): rod(at(0, side, .84 + lift), at(w, side, .02), .085 * k, skirt or legs, 8, .05 * k)
        if skirt: rod(at(0, 0, .38 + lift), at(0, 0, .95 + lift), .27 * k, skirt, 12, .15 * k)
        rod(at(0, 0, .82 + lift), at(0, 0, 1.38 + lift), .16 * k, top, 10, .19 * k)
        for side, w in ((.23, -swing), (-.23, swing)): rod(at(0, side, 1.34 + lift), at(w * .8, side * 1.1, .86 + lift), .055 * k, 'skin', 8, .045 * k)
        ball(at(.01, 0, 1.53 + lift), .115 * k, 'skin'); ball(at(-.025, 0, 1.58 + lift), .125 * k, 'hair', (1, 1, .85))
    def horse(x, m='horse', step=0):
        ball((x, 0, 1.2), .5, m, (1.55, .62, .72)); rod((x + .5, 0, 1.3), (x + .96, 0, 1.72), .3, m, 10, .19); ball((x + 1.12, 0, 1.66), .17, m, (1.7, .8, .9)); [ball((x + .96, b, 1.9), .05, m, (.7, .6, 1.6)) for b in (-.08, .08)]; rod((x - .72, 0, 1.3), (x - .95, 0, .7), .07, 'hair', 8, .03); rod((x + .42, 0, 1.62), (x + .9, 0, 1.94), .06, 'hair', 6)
        for a, b, w in ((.48, .2, .16), (.48, -.2, -.16), (-.5, .2, -.16), (-.5, -.2, .16)): rod((x + a, b, 1.05), (x + a + w, b, .03), .11, m, 8, .06)
    def make(k, step):
        if k in ('car', 'taxi'):
            c = 'silver' if k == 'car' else 'white'
            solid([(-2.1, .32), (2.1, .32), (2.12, .72), (1.15, .86), (-1.75, .92), (-2.12, .84)], 1.72, c, bevel=.09); solid([(-1.72, .86), (1.1, .84), (.42, 1.42), (-1.25, 1.44)], 1.46, 'glass', bevel=.06); solid([(-1.24, 1.4), (.4, 1.39), (.34, 1.47), (-1.18, 1.49)], 1.4, c, bevel=.03); lamps(-2.12, 2.1, .62, .66, .74)
            if k == 'taxi': box(-.55, -.15, -.3, .3, 1.48, 1.66, 'lit')
            [wheel(a, b, .31) for a in (-1.3, 1.32) for b in (-.8, .8)]
        elif k == 'pickup':
            solid([(-2.6, .45), (2.5, .45), (2.52, .98), (1.25, 1.08), (-2.6, 1.05)], 1.8, 'red', bevel=.07); solid([(-.75, 1.05), (1.25, 1.04), (.72, 1.72), (-.62, 1.74)], 1.6, 'glass', bevel=.06); solid([(-.62, 1.7), (.7, 1.68), (.66, 1.78), (-.58, 1.8)], 1.55, 'red', bevel=.03); box(-2.45, -.85, -.74, .74, 1.0, 1.09, 'black'); lamps(-2.6, 2.5, .68, .82); person(-1.4, .3, 1.05, 'shirt2', 'jeans', seated=True); person(-2.0, -.35, 1.05, 'shirt', 'jeans', seated=True)
            [wheel(a, b, .38, .24) for a in (-1.65, 1.6) for b in (-.82, .82)]
        elif k == 'mototaxi':
            solid([(-1.25, .35), (.55, .35), (.9, .7), (.55, 1.05), (-1.25, 1.0)], 1.25, 'blue', bevel=.08); solid([(-1.3, 1.62), (.55, 1.6), (.42, 1.74), (-1.2, 1.8)], 1.34, 'blue', bevel=.05); [rod((a, b, 1.0), (a, b, 1.66), .03, 'silver', 6) for a in (-1.2, .48) for b in (-.58, .58)]; person(.1, 0, .72, 'shirt', 'jeans', seated=True); person(-.8, .2, .72, 'dress', 'jeans', seated=True); wheel(1.05, 0, .25, .12); [wheel(-.85, b, .25, .14) for b in (-.6, .6)]; box(.92, 1.0, -.12, .12, .78, 1.0, 'front', 0); [box(-1.3, -1.24, s * .5 - .1, s * .5 + .1, .7, .86, 'rear', 0) for s in (-1, 1)]
        elif k == 'moto':
            wheel(.66, 0, .31, .1); wheel(-.62, 0, .31, .12); solid([(-.75, .55), (.3, .5), (.5, .85), (-.1, .86), (-.8, .78)], .26, 'red', bevel=.04); rod((.66, 0, .32), (.42, 0, 1.02), .035, 'silver', 6); rod((.42, -.33, 1.02), (.42, .33, 1.02), .03, 'black', 6); rod((-.2, 0, .8), (-.02, 0, 1.38), .2, 'shirt2', 10, .19); ball((.02, 0, 1.56), .15, 'white'); [rod((-.15, b, .85), (.18, b * 1.2, .38), .09, 'jeans', 8, .06) for b in (-.14, .14)]; [rod((0, b, 1.3), (.4, b * 1.2, 1.04), .05, 'skin', 8) for b in (-.22, .22)]; box(.5, .6, -.1, .1, .78, .96, 'front', 0); box(-.86, -.8, -.08, .08, .68, .8, 'rear', 0)
        elif k == 'coach':
            solid([(-2.9, .75), (-.7, .75), (-.55, 1.15), (-.95, 1.2), (-1.1, .95), (-2.2, .95), (-2.35, 1.4), (-2.9, 1.4)], 1.35, 'green', bevel=.06); solid([(-2.95, 2.15), (-1.15, 2.2), (-1.2, 2.3), (-2.9, 2.32)], 1.5, 'cloth2', bevel=.04); [rod((a, b, 1.1), (a, b, 2.2), .03, 'wood', 6) for a in (-2.85, -1.2) for b in (-.62, .62)]
            [wheel(-2.45, b, .55, .07, 'wood') for b in (-.75, .75)]; [wheel(-.9, b, .42, .07, 'wood') for b in (-.7, .7)]; rod((-.6, .35, .8), (1.7, .35, .95), .03, 'wood', 6); rod((-.6, -.35, .8), (1.7, -.35, .95), .03, 'wood', 6); horse(1.55, 'horse2'); person(-.85, 0, 1.15, 'shirt', 'jeans', seated=True); person(-2.1, .28, 1.0, 'dress', 'jeans', seated=True); person(-2.1, -.28, 1.0, 'shirt2', 'jeans', seated=True); [ball((-.75, b, 1.45), .09, 'lit') for b in (-.72, .72)]
        elif k == 'bus':
            solid([(-4.9, .6), (3.55, .6), (3.55, 2.95), (-4.9, 2.95)], 2.35, 'yellow', bevel=.14); solid([(3.5, .6), (4.95, .6), (4.95, 1.45), (4.7, 1.62), (3.5, 1.7)], 2.0, 'yellow', bevel=.1); [box(-4.95, 3.6, s * 1.18 - .01, s * 1.18 + .01, 1.35, 1.47, 'black', 0) for s in (-1, 1)]; [box(-4.55 + i * .98, -3.8 + i * .98, -1.195, 1.195, 1.72, 2.45, 'lit', 0) for i in range(8)]; box(3.5, 3.58, -1.0, 1.0, 1.75, 2.6, 'glass', 0); box(3.45, 3.6, -.7, .7, 2.66, 2.86, 'lit', 0); lamps(-4.9, 4.95, .78, 1.1); [wheel(a, b, .5, .28) for a in (-3.1, 3.95) for b in (-1.0, 1.0)]
        elif k == 'boat':
            solid([(-3.1, .15), (2.3, .12), (3.7, .75), (-3.1, .7)], 1.75, 'hull', bevel=.12); solid([(-3.12, .55), (3.35, .6), (3.6, .72), (-3.12, .7)], 1.8, 'stripe', bevel=.05); box(-2.9, 2.2, -.7, .7, .62, .7, 'wood'); solid([(-2.6, 2.0), (1.3, 2.05), (1.25, 2.15), (-2.55, 2.12)], 1.7, 'cloth2', bevel=.03); [rod((a, b, .6), (a, b, 2.05), .03, 'silver', 6) for a in (-2.5, 1.2) for b in (-.75, .75)]; [person(a, b, .7, t, 'jeans', seated=True) for a, b, t in ((-2.7, 0, 'shirt'), (-1.3, .4, 'dress'), (-1.3, -.4, 'shirt2'), (-.1, .4, 'skirt'), (-.1, -.4, 'shirt'))]; ball((-.6, 0, 1.88), .11, 'lit'); ball((3.3, 0, .95), .07, 'front')
        elif k == 'stall':
            box(-.8, .8, -.45, .45, .25, .95, 'wood'); [wheel(a, .4, .25, .06) for a in (-.5, .5)]; rod((.1, .1, .9), (.1, .1, 2.35), .03, 'silver', 6)
            for i in range(10):
                a0, a1 = i * math.pi / 5, (i + 1) * math.pi / 5; me = bpy.data.meshes.new('c'); me.from_pydata([(.1 + 1.35 * math.cos(a0), .1 + 1.35 * math.sin(a0), 2.0), (.1 + 1.35 * math.cos(a1), .1 + 1.35 * math.sin(a1), 2.0), (.1, .1, 2.5)], [], [(0, 1, 2)]); put(bpy.data.objects.new('c', me), 'cloth' if i % 2 else 'cloth2')
            box(-.55, .1, -.3, .25, .96, 1.02, 'coal', 0); ball((.35, 0, 1.75), .09, 'lit'); person(.15, .85, 0, 'shirt2', 'jeans', turn=-1.57, skirt='skirt')
        elif k in ('man', 'woman', 'child'): person(0, 0, 0, dict(man='shirt', woman='dress', child='shirt2')[k], 'jeans', tall=dict(man=1.74, woman=1.62, child=1.2)[k], step=step, skirt='skirt' if k == 'woman' else None)
    # The light of a street at night: lamps over it, warm, and a little of the moon.
    def sun(energy, colour, toward, angle): L = bpy.data.lights.new('l', 'SUN'); L.energy = energy; L.color = colour; L.angle = angle; o = bpy.data.objects.new('l', L); o.rotation_euler = Vector(toward).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
    sun(2.0, (1., .74, .42), (.25, .55, -1), 1.3); sun(.55, (.55, .85, 1.), (-.5, .2, -.8), .6)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.10, .15, .16, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
    bpy.ops.mesh.primitive_plane_add(size=60); floor = bpy.context.object; floor.is_shadow_catcher = True
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; h = math.radians(HEIGHT); cam.location = (0, -80 * math.cos(h), 80 * math.sin(h)); cam.rotation_euler = (math.pi / 2 - h, 0, 0)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 96; sc.cycles.use_denoising = True; sc.render.film_transparent = True; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.view_settings.view_transform = 'Standard'; sc.render.threads_mode = 'FIXED'; sc.render.threads = 3
    BIG = 3
    for k in names:
        cw, ch, turns, steps = CELLS[k]; sc.render.resolution_x, sc.render.resolution_y = cw * BIG, ch * BIG; cam.data.ortho_scale = max(cw, ch) / PER_METRE
        # Its ground stands at a fifth of the cell, from below.
        cam.data.shift_y = (ch * .5 - ch * .24) / max(cw, ch)
        for step in range(steps):
            for o in made: bpy.data.objects.remove(o, do_unlink=True)
            made.clear(); make(k, step); pivot = bpy.data.objects.new('p', None); sc.collection.objects.link(pivot); made.append(pivot); bpy.context.view_layer.update()
            for o in made[:-1]: o.parent = pivot
            for t in range(turns):
                # 0: it goes away from whoever looks; 180: it comes. In between, to the right.
                pivot.rotation_euler = (0, 0, math.pi / 2 - (math.pi * t / (turns - 1) if turns > 1 else math.pi / 2)); sc.render.filepath = f'{OUT}/{k}-{step}-{t}.png'; bpy.ops.render.render(write_still=True)
        print('drawn', k, flush=True)

def join():
    from PIL import Image
    import numpy as np
    W = 1024; x = y = row = 0; where = {}; cells = []
    for k, (cw, ch, turns, steps) in sorted(CELLS.items(), key=lambda c: -c[1][1]):
        for step in range(steps):
            if x + cw * turns > W: x, y, row = 0, y + row, 0
            where.setdefault(k, [x, y, cw, ch, turns, steps]); 
            for t in range(turns): cells.append((k, step, t, x + t * cw, y))
            x += cw * turns; row = max(row, ch)
    print('needs', y + row); H = 512; sheet = Image.new('RGBA', (W, H))
    for k, step, t, cx, cy in cells: cw, ch = CELLS[k][:2]; im = Image.open(f'{OUT}/{k}-{step}-{t}.png').convert('RGBa').resize((cw, ch), Image.LANCZOS).convert('RGBA'); sheet.paste(im, (cx, cy))
    sheet.save(f'{OUT}/gente.png'); sheet.save(f'{OUT}/gente.webp', quality=78, method=6, alpha_quality=80); print(json.dumps(where)); print(round(os.path.getsize(f'{OUT}/gente.webp') / 1024, 1), 'KB')

if WHAT == ['join']: join()
else: draw(WHAT or list(CELLS))
