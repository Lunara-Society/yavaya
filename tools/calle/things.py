"""One thing for each tool of the everyday: a barber's chair for a turn, a pot for how many it feeds. `python things.py turno out.png 720 64`"""
import sys, math, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import doors

def paper(at, w, h, turn, z=0.0, lines=9, colour='#fbf8f0', seed=0, tilt=(0, 0)):
    """A sheet with writing on it that is not meant to be read."""
    M = Matrix.Translation(at) @ Euler((tilt[0], tilt[1], turn)).to_matrix().to_4x4(); rnd = random.Random(seed); o = box(-w / 2, w / 2, -h / 2, h / 2, 0, .0012, plain(colour, .7), 0); o.matrix_world = M; ink = plain('#4a4a55', .7)
    for i in range(lines):
        y = h / 2 - h * .12 - i * h * .76 / lines; a = w * .38; q = box(-a, a * rnd.uniform(.2, 1.0) if i % 4 == 3 else a * rnd.uniform(.8, 1.0), y - .0022, y + .0022, .0012, .0017, ink, 0); q.matrix_world = M

def pencil(p, q, colour='#e9b021', r=.0042):
    p, q = Vector(p), Vector(q); d = (q - p).normalized(); cylinder(p, q - d * .016, r, plain(colour, .4, coat=.3), 6); cylinder(q - d * .016, q, r, plain('#e2c08e', .7), 6, r2=.0008); cylinder(p - d * .012, p, r * 1.05, plain('#d98a86', .6), 12)

def coin(at, r, m, tilt=(0, 0)): o = cylinder((0, 0, 0), (0, 0, r * .16), r, m, 40, .001); o.matrix_world = Matrix.Translation(at) @ Euler((tilt[0], tilt[1], 0)).to_matrix().to_4x4()

def make(k):
    maize, beans = skin('#f0b429', '#e39a17', rough=.5), skin('#8e2f22', '#6f2018', rough=.35); gold = plain('#d9a63a', .28, 1.0)
    if k == 'estafa': put('mousetrap', (0, 0, 0), 2.5, 1.0); [coin((.022 * math.cos(a), .012 * math.sin(a) + .0, .019 + i * .003), .011, gold, (.1 * i, .08)) for i, a in enumerate((0, 2, 4))]
    if k == 'precios':
        M = crate((0, 0, 0), .32, (.50, .36, .20)); heap(skin('#d3281b', '#e4472a', rough=.28), M, (.21, .14, .16), .04, 40, 2, (1, 1, .84)); lime = skin('#5f9a1e', '#8cbf2c'); [ball((x, y, .036), .036, lime, (1, 1.1, 1)) for x, y in ((-.31, -.16), (-.24, -.27), (.10, -.30))]
    if k == 'bus': doors.bus_stop(0, 0, .62); box(-.20, .20, -.14, .14, 0, .05, plain('#8f8a80', .9), .012)
    if k == 'papeles':
        for i in range(5): paper((.012 * math.sin(i * 2.1), .010 * math.cos(i * 1.7), i * .0014), .216, .279, .30 + .09 * math.sin(i * 1.9), seed=i)
        put('stationery_supplies', (.0, .0, .0), 0, 1.0) if False else None; r = plain('#c7332a', .35, coat=.3); box(-.018, .018, -.010, .010, 0, .006, r, .002).matrix_world = Matrix.Translation((-.045, .122, .007)) @ Euler((0, 0, .30)).to_matrix().to_4x4()
    if k == 'cartas':
        o = box(-.115, .115, -.155, .155, 0, .022, plain('#1f5f8b', .55), .004); o.matrix_world = Euler((0, 0, .32)).to_matrix().to_4x4(); paper((.0, .0, .0225), .205, .285, .32, lines=11, seed=4); pencil((-.13, -.10, .034), (.05, .05, .030))
    if k == 'ayudas':
        put('wicker_basket_01', (0, 0, 0), .35, 1.0); [put('food_apple_01', p, i * 1.3, .92) for i, p in enumerate(((-.09, -.03, .05), (.00, -.07, .05), (.09, -.02, .05), (-.03, .05, .05), (.06, .06, .06)))]; put('bananas', (.02, .02, .10), .8, 1.0, 'bananas_bunch'); put('food_avocado_01', (-.11, .05, .07), 2.0, .8, 'food_avocado_01.001', (1.2, .2))
    if k == 'turno': put('BarberShopChair_01', (0, 0, 0), .55, 1.0)
    if k == 'juntos': sack((0, .10, 0), .23, .52, maize, 6); sack((-.30, -.22, 0), .15, .28, beans, 7); sack((.27, -.24, 0), .15, .27, skin('#efe6d0', '#ddd0b2', rough=.5), 8)
    if k == 'cortes': put('handsaw_wood', (0, .06, 0), 2.6, 1.0); put('measuring_tape_01', (.02, -.16, 0), .5, 2.0)
    if k == 'repaso':
        z = 0
        for i, (c, w, d, t) in enumerate((('#1f6f8f', .25, .18, .036), ('#c43c2b', .23, .165, .030), ('#e9b13a', .205, .15, .026))):
            a = .30 - i * .22; q = Matrix.Translation((0, 0, z)) @ Euler((0, 0, a)).to_matrix().to_4x4(); m = plain(c, .55); box(-w / 2, w / 2, -d / 2, d / 2, 0, .003, m, .001).matrix_world = q; box(-w / 2, w / 2, -d / 2, d / 2, t - .003, t, m, .001).matrix_world = q; box(-w / 2, -w / 2 + .004, -d / 2, d / 2, 0, t, m, .001).matrix_world = q; box(-w / 2 + .004, w / 2 - .005, -d / 2 + .005, d / 2 - .005, .003, t - .003, plain('#f3ecd9', .9), 0).matrix_world = q; z += t
        put('food_apple_01', (.0, .0, z), .5, .85); put('round_spectacles', (.17, -.13, 0), .4, 1.0)
    if k == 'alcanza': put('pot_enamel_01', (0, 0, 0), .6, 1.0); put('wooden_spoon', (.02, -.24, 0), .9, 1.0)
    if k == 'felicita': put('strawberry_chocolate_cake', (0, 0, 0), .5, 1.0)
    if k == 'volvi': put('vintage_suitcase', (0, 0, 0), .42, 1.0, 'vintage_suitcase_02')
    if k == 'llego': put('Lantern_01', (0, 0, 0), .5, 1.0)
    if k == 'hoy': put('Megaphone_01', (0, 0, 0), 2.3, 1.0)
    if k == 'imagen': put('Camera_01', (0, 0, 0), .5, 1.0)
    if k == 'lista':
        o = box(-.075, .075, -.11, .11, 0, .012, plain('#c43c2b', .6), .002); o.matrix_world = Euler((0, 0, .30)).to_matrix().to_4x4(); paper((0, 0, .0122), .142, .208, .30, lines=9, colour='#fdf6dd', seed=9); w = plain('#3c3c44', .4, .8)
        for i in range(12): x = -.064 + i * .0116; q = Matrix.Translation((0, 0, .012)) @ Euler((0, 0, .30)).to_matrix().to_4x4() @ Matrix.Translation((x, .110, 0)); lathe([(.0052, 0), (.0062, .0009), (.0052, .0018), (.0052, 0)], (0, 0, 0), w, 20).matrix_world = q @ Euler((0, math.pi / 2, 0)).to_matrix().to_4x4()
        pencil((-.05, -.11, .020), (.055, .02, .016), '#1f9e6a')
    if k == 'facil': paper((0, 0, 0), .20, .16, .25, lines=0); put('round_spectacles', (.01, -.01, .002), .35, 1.0)
    if k == 'guias': put('book_encyclopedia_set_01', (0, 0, 0), .45, 1.0, [f'book_encyclopedia_set_01_book0{i}' for i in range(1, 9)])

if __name__ == '__main__':
    k, out = sys.argv[1:3]; size, n = int(sys.argv[3]), int(sys.argv[4]); fresh(); make(k); bpy.context.view_layer.update(); lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    dots = []
    for o in bpy.context.scene.objects:
        if o.type != 'MESH' or o.name.startswith('Sphere'): continue
        step = max(1, len(o.data.vertices) // 3000); dots += [o.matrix_world @ v.co for v in list(o.data.vertices)[::step]]
    lo = Vector(tuple(min(p[i] for p in dots) for i in range(3))); hi = Vector(tuple(max(p[i] for p in dots) for i in range(3)))
    c = (lo + hi) / 2; R = (hi - lo).length / 2; print(k, tuple(round(x, 3) for x in hi - lo)); bpy.ops.mesh.primitive_plane_add(size=R * 40, location=(c.x, c.y, lo.z - R * .0005)); bpy.context.object.is_shadow_catcher = True
    flat = (hi.z - lo.z) < .35 * max(hi.x - lo.x, hi.y - lo.y); el = math.radians(52 if flat else 20); d = Vector((0, -math.cos(el), math.sin(el))); cam = bpy.data.cameras.new('cam'); o = bpy.data.objects.new('cam', cam); bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera = o; o.location = c + d * R * 9; o.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); cam.lens = 85; bpy.context.view_layer.update()
    # As large as it can be with a little air, and its shadow has room at the right.
    inv = o.matrix_world.inverted(); pts = [inv @ p for p in dots]; xs = [p.x / -p.z for p in pts]; ys = [p.y / -p.z for p in pts]; w = max(max(xs) - min(xs), max(ys) - min(ys)) * 1.16; cam.sensor_width = 36; cam.lens = 36 / w; cam.shift_x = (max(xs) + min(xs)) / 2 / w + .02; cam.shift_y = (max(ys) + min(ys)) / 2 / w - .005; cam.clip_start = R * .1; cam.clip_end = R * 80
    sky(strength=1.0); sun(azimuth=-40, height=48, power=4.2, soft=2.2); ready((size, size), samples=n, exposure=.25, film=True); shoot(out)
