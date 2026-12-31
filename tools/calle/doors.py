"""Fifteen doors of one street, one for each district. `python doors.py mercadito closed out.png 450 600 32`"""
import sys, time, math, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

W, H, LOW = 3.0, 5.0, -0.35           # what the picture takes in, in metres, and how low it begins; above the roofs there is nothing, so that any sky can be put there
WD, HD = 1.30, 2.36                   # the opening of a door
SIGN = (2.66, 3.10, 2.14)             # the board: its foot, its head, its width
SUN = dict(azimuth=-40, height=40, power=4.6)
SHADE = (math.sin(math.radians(-40)) * math.cos(math.radians(40)), -math.cos(math.radians(-40)) * math.cos(math.radians(40)), math.sin(math.radians(40)))

D = {
 'mercadito': dict(wall='#17a06a', band='#0b5a41', door='#f3a821', trim='#f6ecd6', sign='#f8efd9', edge='#0b5a41', seed=1, room='#f1c667'),
 'services':  dict(wall='#17a3b5', band='#0a5b6b', door='#e9603a', trim='#f6ecd6', sign='#f8efd9', edge='#0a5b6b', seed=2, room='#e9e2cf', panels=[.30, .40, .30]),
 'work':      dict(wall='#2a62cc', band='#173a86', door=None, wood='wood_shutter', trim='#f4ead2', sign='#f8efd9', edge='#173a86', seed=3, room='#f0d9a0', panels=[.18, .32, .32, .18]),
 'yavayago':  dict(wall='#f4892a', band='#a8430f', door='#1d6b86', trim='#fbeed2', sign='#f8efd9', edge='#a8430f', seed=4, room='#f6d79a'),
 'community': dict(wall='#a677d6', band='#5f3a93', door='#f6c945', trim='#fbf1dd', sign='#f8efd9', edge='#5f3a93', seed=5, room='#f0b7a0', panels=[.24, .52, .24]),
 'sanctuary': dict(wall='#f6efdf', band='#d9a640', door=None, wood='wooden_panels', trim='#e2b04c', sign='#fffaf0', edge='#b98422', seed=6, room='#f6e3b0', worn=.15),
 'animals':   dict(wall='#86b53f', band='#3d6d22', door='#f7f0dc', trim='#fdf5e2', sign='#f8efd9', edge='#3d6d22', seed=7, room='#dfe8b2', panels=[.38, .62]),
 'hogar':     dict(wall='#d8693c', band='#8d3a1e', door='#2c7d5c', trim='#fbeed2', sign='#f8efd9', edge='#8d3a1e', seed=8, room='#f4dcae'),
 'movilidad': dict(wall='#6f9ab8', band='#34566f', door='#f5c22b', trim='#f8f1df', sign='#f8efd9', edge='#34566f', seed=9, room='#dfe6e8', panels=[.5, .5]),
 'salud':     dict(wall='#8fd3b6', band='#2f8468', door='#fbf6e8', trim='#fdf8ec', sign='#fffaf0', edge='#2f8468', seed=10, room='#e4f1e6', worn=.2, panels=[.30, .40, .30]),
 'aprender':  dict(wall='#f7bb2c', band='#b7621a', door='#2557a8', trim='#fdf3d8', sign='#f8efd9', edge='#b7621a', seed=11, room='#fbe6a8', panels=[.24, .24, .24, .28]),
 'negocios':  dict(wall='#5a6975', band='#363c43', door='#d2432d', trim='#efe8d8', sign='#f8efd9', edge='#c8372a', seed=12, room='#efe0c0', panels=[.34, .32, .34]),
 'campo':     dict(wall='#a9ab48', band='#5e6325', door=None, wood='wood_cabinet_worn_long', plank=True, trim='#f1e5c4', sign='#f8efd9', edge='#5e6325', seed=13, room='#e8d59a'),
 'barrio':    dict(wall='#f27d66', band='#b23c3b', door='#14a39b', trim='#fdf0dc', sign='#f8efd9', edge='#b23c3b', seed=14, room='#fbd9b0', panels=[.22, .56, .22]),
 'diaspora':  dict(wall='#5d66cd', band='#2c3489', door='#f3e8cf', trim='#f7f0dd', sign='#f8efd9', edge='#2c3489', seed=15, room='#e6dcc4', panels=[.30, .44, .26]),
}

def shell(k, d, state, half=3.2):
    """The wall with its opening, its frame, its board, its roof and its pavement."""
    arch = 0.62 if k == 'sanctuary' else 0; worn = d.get('worn', .3); wood = painted_wood('#5d4030', .5); trim = wall_paint(d['trim'], None, worn=.18, seed=d['seed'] + 20)
    w = wall_paint(d['wall'], d['band'], 0.70, worn=worn, seed=d['seed'], clean=.1 if k == 'sanctuary' else 0); holes = [(0, WD, HD, arch, 0)]; high, top = {'barrio': 3.50, 'campo': 3.62}.get(k, 3.49), None
    if k == 'sanctuary':
        # A chapel: its front goes up in two curves to the wall of the bell.
        curve = [(1.42 - .86 * math.sin(math.pi / 2 * i / 12), 3.42 + .26 * (1 - math.cos(math.pi / 2 * i / 12))) for i in range(13)]; cap = [(.48 * math.cos(math.pi * i / 20), 4.02 + .30 * math.sin(math.pi * i / 20)) for i in range(21)]
        top = curve + [(.56, 3.74), (.48, 3.76)] + cap + [(-.48, 3.76), (-.56, 3.74)] + [(-x, z) for x, z in reversed(curve)]; high = 3.42; holes.append((0, .44, .46, .22, 3.72))
    if k in ('negocios', 'movilidad'): high = 4.02
    wall(-half, half, high, holes, w, top=top); moulding(arch_points(WD, HD, arch), SURROUND, trim); sign(d['sign'], d['edge'], *SIGN)
    if k == 'sanctuary':
        moulding([(-half, 3.42)] + [(x, z) for x, z in reversed(top)] + [(half, 3.42)], [(-.02, -.03), (-.02, .05), (.02, .07), (.055, .07), (.075, .03), (.075, -.44), (-.02, -.44)], trim, name='coping'); brass = plain('#b98a35', .28, 1.0); bell((0, .20, 3.80), .125, brass); cylinder((-.24, .20, 4.05), (.24, .20, 4.05), .022, wood, 12)
        cx = plain('#5b4630', .5); box(-.018, .018, .16, .20, 4.36, 4.62, cx, .003); box(-.085, .085, .162, .198, 4.51, 4.545, cx, .003)
    elif k in ('negocios', 'movilidad'):
        moulding([(-half, high), (half, high)], [(-.16, -.02), (-.16, .03), (-.12, .05), (-.07, .10), (-.02, .13), (.05, .14), (.05, -.44)], trim, name='cornice')
        if k == 'negocios': awning(-half, half, 3.90, .32, .36, '#c8372a', '#f7efdd', .25)
        else: moulding([(-half, 3.36), (half, 3.36)], [(-.05, -.02), (-.05, .03), (-.02, .05), (.02, .05), (.05, .03), (.05, -.02)], trim, name='belt')
    elif k == 'campo': thatch(-half, half, 3.50, .28, 3.0, .52, seed=d['seed'])
    elif k == 'barrio': zinc(-half, half, 3.44)
    else: eave(-half, half, 3.40, clay(), wood, out=.30, seed=d['seed'])
    ground(-half - 1, half + 1, -1.25, 0.45, 0.0, surface('stone_pavers', 1.9, bright=1.25)); box(-half - 1, half + 1, -1.40, -1.25, -0.4, 0.004, surface('concrete_pavement', 1.6, bright=1.2), .02)
    ground(-7, 7, -9, -1.40, -0.16, surface('cobblestone_floor_08', 1.9, bright=1.15))

def leaves(k, d):
    ir = iron(); P = d.get('panels', [.22, .46, .32]); h = HD - .035; w = WD / 2 - .003
    if d['door']: st, ra, he = painted_wood(d['door'], .4), painted_wood(d['door'], .4, flat=True), None
    else: st = old_wood(d['wood'], 1.4, bright=1.25); ra, he = None, None
    for s in (1, -1):
        L = leaf(w, h, st, P, ir, s, rail=ra, heart=he); L.location = (-s * WD / 2, .17, 0)
    box(-.028, .028, .150, .176, .03, h, ra or st, .006, 'astragal')

PATIO = {'mercadito': '#f4c25a', 'services': '#f0e6cd', 'work': '#e9b45c', 'yavayago': '#7fb9c4', 'community': '#f2a97e', 'sanctuary': '#f7ecd2', 'animals': '#f3d27a', 'hogar': '#f0c98a', 'movilidad': '#eadfc6', 'salud': '#cfe6d3', 'aprender': '#f6dd9a', 'negocios': '#eec07a', 'campo': '#e6c884', 'barrio': '#8fcfc4', 'diaspora': '#f3c9a0'}

def room(k, d):
    """Behind the door: the passage of an old house, and at its end the patio with the sun in it."""
    rnd = random.Random(d['seed'] * 7); c = wall_paint(d['room'], None, worn=.22, seed=d['seed'] + 40); a, z1, y0, y1 = 1.15, 2.95, .42, 4.0; square = d['seed'] % 3 == 1
    for x0, x1 in ((-a - .1, -a), (a, a + .1)): box(x0, x1, y0, y1, 0, z1, c, 0, 'side')
    box(-a - .1, a + .1, y0, y1, z1, z1 + .1, painted_wood('#6b4a30', .3), 0, 'ceiling'); ground(-a - 2, a + 2, .42, 9, .002, surface('patterned_terracotta_tiling' if d['seed'] % 2 else 'terracotta_floor_tiles', 1.5, bright=1.7))
    for i in range(5): box(-a, a, .8 + i * .75, .92 + i * .75, 2.82, 2.95, painted_wood('#5a3d28', .3, flat=True), .006, 'beam')
    wall(-a - .1, a + .1, z1, [(0, 1.60, 2.36, 0 if square else .62, 0)], c, thick=.3, y=y1); g = wall_paint(PATIO[k], None, worn=.45, seed=d['seed'] + 60); box(-4, 4, 8.6, 8.8, 0, 5.0, g, 0, 'patio-wall'); s = 1 if d['seed'] % 2 else -1
    put('pachira_aquatica_01', (s * .60, 7.7, .28), rnd.uniform(0, 6), 1.05, ['pachira_aquatica_01_leaves_d', 'pachira_aquatica_01_bark_d']); put('planter_pot_clay', (s * .60, 7.7, 0), 0, 1.9); put('potted_plant_02', (-s * .62, 6.6, 0), rnd.uniform(0, 6), 1.0); put('potted_plant_01', (-s * 1.0, 7.7, 0), rnd.uniform(0, 6), 1.25); put('fern_02', (s * .80, 6.4, .20), rnd.uniform(0, 6), .55, 'fern_02_b'); put('planter_pot_clay', (s * .80, 6.4, 0), 0, 1.2); put('anthurium_botany_01', (-s * .20, 8.1, .0), rnd.uniform(0, 6), .8, 'anthurium_botany_01_a')
    if d['seed'] % 4 == 1: bougainvillea((-1.4 * s, 8.45, 2.75), (.6 * s, 8.45, 2.95), 1.3, d['seed'], count=1100, size=.05)
    lamp((0, 1.6, 2.75), 24, '#ffd9a0', .5); lamp((-2.2, 5.0, 6.0), 330, '#fff0d6', 1.0, to=(0, 7.6, .6))

# --- What stands beside each door ------------------------------------------------------
P = -.42      # how far from the wall things stand

def kennel(at, turn, wall_c, roof_c):
    """A dog's house, big enough to be known from far away."""
    w = painted_wood(wall_c, .35); r = painted_wood(roof_c, .35, flat=True); a, d, h, top = .27, .56, .40, .66; before = set(bpy.data.objects)
    arch = [(-.125, .03)] + [(.125 * math.cos(math.pi - math.pi * i / 14), .25 + .125 * math.sin(math.pi * i / 14)) for i in range(15)] + [(.125, .03)]
    me = bpy.data.meshes.new('front'); bm = bmesh.new(); edges = []
    for L in ([(-a, 0), (a, 0), (a, h), (0, top), (-a, h)], arch): vs = [bm.verts.new((x, 0, z)) for x, z in L]; edges += [bm.edges.new((vs[i], vs[(i + 1) % len(vs)])) for i in range(len(vs))]
    bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=False, edges=edges); e = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:]); bmesh.ops.translate(bm, verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, .02, 0)); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free(); bevel(obj('front', me, w), .003)
    for x in (-a, a): box(x - .008, x + .008, .02, d, 0, h, w, .002)
    box(-a, a, d - .02, d, 0, h, w, .002); box(-a, a, 0, d, .0, .03, plain('#2a1c12', .9), 0); L = math.hypot(a + .06, top - h + .05); ang = math.atan2(top - h, a)
    for sd in (-1, 1): o = box(0, L, -.05, d + .03, 0, .022, r, .004); o.matrix_world = Matrix.Translation((0, 0, top + .012)) @ Matrix.Diagonal((sd, 1, 1, 1)) @ Euler((0, ang, 0)).to_matrix().to_4x4()
    M = Matrix.Translation(at) @ Euler((0, 0, turn)).to_matrix().to_4x4()
    for o in set(bpy.data.objects) - before: o.matrix_world = M @ o.matrix_world

def bowl(at, r, colour, inside='#e9e2d2'):
    lathe([(0, 0), (r * .98, 0), (r * 1.05, r * .10), (r * .84, r * .56), (r * .80, r * .58), (r * .72, r * .50), (r * .62, r * .22), (0, r * .20)], at, plain(colour, .3, coat=.4), 48, 'bowl')

def bus_stop(x, y, side=.46):
    """The post of a stop: a blue square with a bus on it, that needs no word."""
    pole = plain('#c9ccce', .45, .6); blue, white = plain('#1c5fae', .35), plain('#f6f4ee', .4); z = 1.86; cylinder((x, y, 0), (x, y, z + .02), .021, pole, 16); a = side / 2
    def rr(cx, cz, w, h, r, n=6): return [(cx + sx * (w / 2 - r) + r * math.cos(t), cz + sz * (h / 2 - r) + r * math.sin(t)) for sx, sz, q in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)) for t in [math.pi / 2 * (q + i / n) for i in range(n + 1)]]
    f = y - .03; plate(rr(x, z, side, side, .035), f, .008, white, 'rim', .002); plate(rr(x, z, side * .92, side * .92, .028), f - .003, .006, blue, 'blue', .001)
    k = side; plate(rr(x, z + .012 * k, .62 * k, .56 * k, .07 * k), f - .006, .006, white, 'bus', .001); plate(rr(x, z + .085 * k, .50 * k, .25 * k, .03 * k), f - .009, .006, blue, 'glass', .001)
    for sx in (-1, 1): plate(rr(x + sx * .19 * k, z - .185 * k, .085 * k, .05 * k, .02 * k), f - .009, .006, blue, 'light', .001); plate(rr(x + sx * .20 * k, z - .30 * k, .11 * k, .10 * k, .02 * k), f - .006, .006, white, 'wheel', .001)

def cross(x, z, s, colour, y=-.045):
    """The green cross of a pharmacy; never the red one, which belongs to the Red Cross."""
    a, b = s / 2, s / 6; g = plain(colour, .3, coat=.3); w = plain('#fbf8f0', .4); O = lambda a, b: [(x - b, z - a), (x + b, z - a), (x + b, z - b), (x + a, z - b), (x + a, z + b), (x + b, z + b), (x + b, z + a), (x - b, z + a), (x - b, z + b), (x - a, z + b), (x - a, z - b), (x - b, z - b)]
    plate(O(a + .02, b + .02), y, .045, w, 'rim', .004); plate(O(a, b), y - .008, .02, g, 'cross', .004)

def things(k, d, wide=False):
    maize, beans, coffee = skin('#f0b429', '#e39a17', rough=.5), skin('#8e2f22', '#6f2018', rough=.35), skin('#5a3420', '#3f2413', rough=.4)
    if k == 'mercadito':
        lime, mango, tomato = skin('#5f9a1e', '#8cbf2c'), skin('#e9a11f', '#d8492a', '#7f9d35', spots='#7a4a12'), skin('#d3281b', '#e4472a', rough=.28)
        crate((-1.14, P + .02, 0), .03); M = crate((-1.13, P, .27), -.05); heap(lime, M, (.24, .16, .24), .035, 60, 1, (1, 1, 1.12)); M = crate((-1.08, P - .44, 0), .10, (.50, .34, .20)); heap(tomato, M, (.21, .13, .17), .04, 34, 2, (1, 1, .84))
        crate((1.14, P + .02, 0), -.04); M = crate((1.13, P, .27), .06); heap(mango, M, (.23, .15, .24), .052, 28, 3, (.86, .80, 1.18)); put('bananas', (1.00, P - .42, 0), .5, 1.55, 'bananas_bunch'); put('bananas', (1.27, P - .40, 0), 2.3, 1.5, 'bananas_bunch')
    elif k == 'services':
        put('wooden_ladder_02', (-1.12, -.40, 0), .35, 1.05); tin((-1.00, -.95, 0), .085, .17, plain('#d9d6cf', .3, .7), plain('#f2b51d', .25), seed=1); tin((-1.24, -.98, 0), .085, .17, plain('#d9d6cf', .3, .7), plain('#17a06a', .25), seed=2)
        put('wooden_crate_01', (1.13, P, 0), .08, .84, 'wooden_crate_01'); put('metal_toolbox', (1.10, P, .28), .12, 1.25, None); put('wooden_bucket_01', (1.14, P - .46, 0), .4, .78)
    elif k == 'work':
        put('painted_wooden_chair_01', (-1.13, P, 0), .45, 1.0); put('fishermans_hat', (-1.11, P + .02, .46), .4, 1.0); put('metal_toolbox', (-1.02, P - .50, 0), -.2, .9, None); put('standing_chalkboard_01', (1.16, P - .05, 0), -.35, .78)
    elif k == 'yavayago':
        put('hand_truck', (-1.10, P, 0), 2.7, .95); put('cardboard_box_01', (-1.12, P - .30, .06), .1, .95); put('cardboard_box_01', (-1.10, P - .28, .38), -.08, .8)
        put('cardboard_box_01', (1.14, P, 0), 1.6, 1.15); put('cardboard_box_01', (1.10, P, .39), 1.45, .95); put('cardboard_box_01', (1.16, P + .02, .71), 1.75, .62)
    elif k == 'community':
        put('Rockingchair_01', (-1.14, P - .05, 0), .42, .95); put('Rockingchair_01', (1.16, P - .05, 0), -.42, .95); bougainvillea((-1.80, -.20, 3.42), (-.88, -.22, 3.46), 1.5, 3) if not wide else None
    elif k == 'sanctuary':
        for s in (-1, 1): put('planter_pot_clay', (s * 1.20, P + .02, 0), .3 * s, 1.55); flowers((s * 1.20, P + .02, .28), .25, .46, '#fbf7ec', count=34, seed=3 + s, size=.055); put('brass_candleholders', (s * .93, P - .12, 0), .2 * s, 1.45, 'brass_candleholder_01')
    elif k == 'animals':
        kennel((-1.15, P - .42, 0), .22, '#d9482f', '#f7f0dc'); bowl((-.98, P - .62, 0), .10, '#2f7fc1'); put('potted_plant_02', (1.20, P + .06, 0), .4, .80); put('concrete_cat_statue', (1.02, P - .38, 0), -.45, 1.3)
    elif k == 'hogar':
        put('potted_plant_01', (-1.14, P, 0), .4, .92); put('wooden_broom', (.98, -.12, 0), .1, 1.0, None, (-.10, .06)); put('potted_plant_02', (1.24, P - .1, 0), .2, .7)
    elif k == 'movilidad':
        put('old_tyre', (-1.12, -.16, .30), .12, 1.0, None, (-.22, 0), floor=False); bus_stop(1.20, -.30); put('vintage_suitcase', (1.12, P - .28, 0), .22, .72, 'vintage_suitcase_01')
    elif k == 'salud':
        put('wheelchair_01', (-1.13, P - .1, 0), .55, .82); put('painted_wooden_stool', (1.14, P, 0), .3, 1.0); put('medical_box', (1.14, P, .58), .2, .8); cross(1.15, 1.92, .44, '#138a5b')
    elif k == 'aprender':
        put('SchoolDesk_01', (-1.13, P, 0), .35, .92); put('food_apple_01', (-1.02, P - .06, .80), .4, 1.0); put('SchoolChair_01', (1.14, P, 0), -.45, .92)
        for i, (c, w) in enumerate((('#c43c2b', .26), ('#1f6f8f', .24), ('#e9b13a', .22))): box(-.13 * w / .26, .13 * w / .26, -.09, .09, 0, .035, plain(c, .6), .006).matrix_world = Matrix.Translation((-1.22, P + .02, .805 + i * .036)) @ Euler((0, 0, .3 - i * .25)).to_matrix().to_4x4()
    elif k == 'negocios':
        put('small_wooden_table_01', (-1.14, P, 0), .05, .95); put('CashRegister_01', (-1.14, P, .53), .25, .62); sack((1.27, P + .02, 0), .19, .44, maize, 1); sack((.98, P - .30, 0), .18, .40, beans, 2); sack((1.32, P - .42, 0), .17, .36, coffee, 3)
    elif k == 'campo':
        put('rusted_spade_01', (-1.26, -.14, 0), .2, 1.05, None, (-.12, .10)); sack((-1.12, P - .04, 0), .21, .50, maize, 4); M = crate((1.12, P, 0), .05); heap(skin('#c9713a', '#a9532a', rough=.7), M, (.24, .16, .24), .042, 40, 7, (.8, .8, 1.5)); put('watering_can_metal_01', (1.14, P - .46, 0), 1.35, 1.3)
        put('fishermans_hat', (1.14, -.06, 1.62), 0, 1.25, None, (1.42, 0), floor=False); cylinder((1.14, 0, 1.70), (1.14, -.05, 1.70), .008, iron(), 10)
    elif k == 'barrio':
        put('plastic_monobloc_chair_01', (-1.12, P - .05, 0), .45, .95); put('wooden_crate_01', (1.14, P, 0), .06, .8, 'wooden_crate_01'); put('boombox', (1.14, P, .27), .1, .82); put('football', (.98, P - .48, 0), 0, 1.0, 'football_inflated')
        papel(-1.62, 1.62, 3.375, .05, ['#e8b21e', '#1f9e92', '#c42a6b', '#2f6fc4', '#e2572b', '#5ba03a'], 4, y=-.15, size=(.25, .165)) if not wide else None
    elif k == 'diaspora':
        put('vintage_suitcase', (-1.13, P, 0), .3, .9, 'vintage_suitcase_01'); put('vintage_suitcase', (-1.15, P + .02, .50), .1, .72, 'vintage_suitcase_02'); put('cardboard_box_01', (1.14, P, 0), 1.7, 1.05); put('korean_public_payphone_01', (1.16, -.18, 1.44), 0, .92, floor=False)

def moon():
    """The street by night: a little blue from the sky, and what the lamps give."""
    w = bpy.data.worlds.new('night'); bpy.context.scene.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = rgb('#27406e'); bg.inputs[1].default_value = .55; sun(azimuth=36, height=52, power=.55, colour='#9db8ff', soft=2.0); lamp((0, -5.2, 3.0), 95, '#ffcf96', 2.2, to=(0, 0, 1.3))

def hanging_lamp(x, z, out=.42, power=70, up=.16):
    """A lamp of enamel on a bent arm, as over the shops."""
    ir = iron(); shade = plain('#1f3d36', .3, coat=.3); prev = None
    for i in range(13):
        t = i / 12; p = (x, -.02 - out * math.sin(t * math.pi / 2), z + up * math.sin(t * math.pi * .86))
        if prev: cylinder(prev, p, .009, ir, 10)
        prev = p
    q = Vector(prev); lathe([(.016, .10), (.03, .10), (.05, .07), (.125, .005), (.13, 0), (.122, .002), (.045, .062), (0, .066)], (q.x, q.y, q.z - .11), shade, 36, 'shade'); ball((q.x, q.y, q.z - .085), .028, glow('#ffd08a', 26), sub=2)
    l = bpy.data.lights.new('bulb', 'SPOT'); l.energy = power; l.color = rgb('#ffc37a')[:3]; l.spot_size = math.radians(128); l.spot_blend = .7; l.shadow_soft_size = .04; o = bpy.data.objects.new('bulb', l); bpy.context.scene.collection.objects.link(o); o.location = (q.x, q.y, q.z - .10); o.rotation_euler = (math.radians(9), 0, 0)

def scene(k, state):
    """`state`: closed, open or still, and with -night after it, the same when the lamps are lit."""
    fresh(); d = D[k]; night = state.endswith('-night'); what = state.split('-')[0]
    if what == 'still': return still(k, d, night)
    shell(k, d, state); things(k, d)
    if what == 'open': room(k, d)
    else: leaves(k, d); box(-WD, WD, .30, .34, 0, 3.0, plain('#0d0a08', 1.0) if not night else glow('#ffb867', 2.2), 0, 'dark')
    if night: moon(); hanging_lamp(-.66, 3.20, .52, 78); hanging_lamp(.66, 3.20, .52, 78)
    else:
        sky(strength=.9); sun(**SUN); dapple(d['seed'] + 5, at=(1.4 if d['seed'] % 2 else -1.6, 0, 3.0), direction=SHADE, count=300 if k != 'community' else 140, spread=(1.1, .8), keep=[(-SIGN[2] / 2, SIGN[2] / 2, SIGN[0], SIGN[1])])
    camera(W, at=(0, -11, 1.5), look_z=LOW + H / 2, aspect=W / H)

SW, SH, SLOW = 6.6, 2.75, -.47        # the wide picture of a district: metres it takes in, and how low it begins

def still(k, d, night):
    """The same wall and the same things, wide: they stand to the right, and to the left there is room for a title."""
    wall(-9, 9, 4.6, [], wall_paint(d['wall'], d['band'], .62, worn=d.get('worn', .3), seed=d['seed'] + 3)); ground(-9, 9, -6, .4, 0, surface({0: 'terracotta_floor_tiles', 1: 'patterned_terracotta_tiling', 2: 'stone_pavers'}[d['seed'] % 3], 1.7, bright=1.5)); before = set(bpy.data.objects); things(k, d, True); bpy.context.view_layer.update()
    for o in set(bpy.data.objects) - before:
        if o.parent: continue
        x = sum((o.matrix_world @ Vector(c)).x for c in o.bound_box) / 8 if o.type == 'MESH' else o.matrix_world.translation.x
        o.matrix_world = Matrix.Translation((1.78 if x < 0 else .92, 0, 0)) @ o.matrix_world
    rnd = random.Random(d['seed'])
    if k == 'community':
        bougainvillea((1.9, -.16, 2.52), (3.5, -.18, 2.60), 1.15, 3, count=3000); put('small_wooden_table_01', (1.36, P - .02, 0), .05, .62); put('tea_set_01', (1.36, P - .02, .36), .4, .9, ['tea_set_01_teapot', 'tea_set_01_saucer', 'tea_set_01_cup'])
    if k == 'barrio': papel(-3.6, 3.6, 2.32, .13, ['#e8b21e', '#1f9e92', '#c42a6b', '#2f6fc4', '#e2572b', '#5ba03a'], 4, y=-.22, size=(.30, .22))
    if k == 'mercadito':
        sack((-.02, P + .02, 0), .22, .50, skin('#f0b429', '#e39a17', rough=.5), 6); sack((.20, P - .44, 0), .19, .40, skin('#8e2f22', '#6f2018', rough=.35), 7)
    if k == 'sanctuary':
        for i, (x, y, z) in enumerate(((1.20, P + .10, 1.9), (1.36, P + .02, 1.4), (1.51, P + .12, 1.65))): put('brass_candleholders', (x, y, 0), i * .7, z, 'brass_candleholder_01')
    if k not in ('hogar', 'animals', 'community'): put('potted_plant_02' if d['seed'] % 2 else 'potted_plant_01', (2.92, -.45, 0), rnd.uniform(0, 6), .95 if d['seed'] % 2 else 1.0)
    if night: moon(); hanging_lamp(1.35, 2.42, .55, 105); hanging_lamp(-1.6, 2.42, .55, 70)
    else: sky(strength=.9); sun(**SUN); dapple(d['seed'] + 9, at=(-2.6, 0, 2.2), direction=SHADE, count=560, spread=(1.5, 1.0), far=(2.4, 4.6)); dapple(d['seed'] + 19, at=(2.6, 0, 2.6), direction=SHADE, count=260, spread=(1.0, .6), far=(2.4, 4.6))
    camera(SW, at=(0, -11, 1.35), look_z=SLOW + SH / 2, aspect=SW / SH)

if __name__ == '__main__':
    k, state, out = sys.argv[1:4]; w, h, n = (int(x) for x in sys.argv[4:7]); t0 = time.time(); scene(k, state); r = bpy.context.scene.render
    if state.startswith('open') and 'whole' not in sys.argv: r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = .5 - WD / 2 / W, .5 + WD / 2 / W, -LOW / H, (HD - LOW) / H
    ready((w, h), samples=n, exposure=.12 if not state.endswith('-night') else .25, film='still' not in state); shoot(out); print(k, state, round(time.time() - t0, 1), 's')
