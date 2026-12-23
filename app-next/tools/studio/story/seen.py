"""What a phone's camera sees in the told films, filmed in the same market where the film happens, so that the app's screens show it:
  python seen.py pot|code <out folder> [wide] [rays] [share i/n]
Pictures one after another, thirty for each second of the clip that shows them (films/puesto.clips.mjs). Of `pot` only the seconds that
the film uses are made; the others repeat the one before."""
import math
import os
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, '..', 'blender'), HERE, os.path.join(HERE, 'films')]
import bpy
from mathutils import Vector

from glass import Slab
from market import Market
from puesto import POT, SOLD, spot
from stuff import Camera, camera_settings
from told import FPS, arrive, camera, even

# The app's window onto the pot is as tall as the whole screen; the one onto the code is square.
SIZES = {'pot': (412, 892), 'code': (1, 1)}


def by_hand(now, much=1.0):
    """Nobody holds a phone quite still."""
    return tuple(much * (0.0042 * math.sin(now * 2.3 + k * 2.1) + 0.0026 * math.sin(now * 5.1 + k * 0.7)) for k in range(3))


def only_near(x, z, far=3.2):
    """What is so far away that no picture shows it goes: the machine is twice as fast without it."""
    bpy.context.view_layer.update()
    for thing in list(bpy.data.objects):
        if thing.name.startswith(('street', 'sun', 'moon')) or thing.parent or thing.users_collection == () or thing.name not in bpy.context.scene.collection.objects:
            continue
        near = min(math.hypot(px - x, -py - z) for px, py, _ in (thing.matrix_world @ Vector(corner) for corner in thing.bound_box)) if thing.type == 'MESH' else math.hypot(thing.location.x - x, -thing.location.y - z)
        if near > far:
            bpy.data.objects.remove(thing)


def pot(scene):
    Market(4, sold=SOLD)
    if os.environ.get('NEAR'):
        only_near(*spot(POT, -0.03, 0, -0.06)[::2])
    at = spot(POT, -0.03, 1.115, -0.06)
    whole, near = spot(POT, 0.10, 1.26, 0.98), spot(POT, 0.10, 1.19, 0.52)
    side = spot(POT, 0.46, 1.27, 0.72)
    detail = spot(POT, 0.0, 1.17, 0.12)
    # First all of it; then one step nearer, to what is painted on it; and then from one side, while its price is said.
    way = camera((0.0, whole, at, 44), (4.2, spot(POT, 0.06, 1.24, 0.92), at, 44), (4.31, spot(POT, 0.07, 1.22, 0.80), at, 44), (5.3, near, detail, 44), (8.2, near, detail, 44), (8.31, side, at, 44), (12.0, spot(POT, 0.40, 1.27, 0.76), at, 44))
    return way, 12.0, ((0.0, 3.9), (4.3, 5.5), (8.3, 9.9))


def code(scene):
    market = Market(8, sold=SOLD)
    market.hour(1.0)
    for i in market.lamps:
        market.lit(i, 0.0)
    slab = Slab('hers', 0.078)
    slab.show(sys.argv[-1])
    slab.light(1.5)
    slab.stand(0.0, -22.4, -4, 1.30, 6)
    middle = (0.0, 1.40, -22.4)
    way = camera((0.0, (0.05, 1.44, -22.09), middle, 34), (1.6, (0.01, 1.42, -22.16), middle, 34), (4.0, (0.0, 1.415, -22.175), middle, 34))
    return way, 4.0, ((0.0, 4.0),)


def main():
    name, out, wide, rays, share = [*sys.argv[1:6], *(None, None, '560', '24', '0/1')[len(sys.argv[1:6]):]]
    mine, machines = map(int, share.split('/'))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    way, seconds, used = globals()[name](scene)
    lens = Camera()
    camera_settings(scene, int(wide), SIZES[name], int(rays))
    # Only the camera moves: everything else is brought once.
    scene.render.use_persistent_data = True
    scene.view_settings.exposure = 0.25 if name == 'code' else 0.7
    scene.render.image_settings.file_format, scene.render.image_settings.quality = 'JPEG', 93
    os.makedirs(out, exist_ok=True)

    def view(now):
        own = way(now)
        shake = by_hand(now, 0.6 if name == 'code' else 1.0)
        return {'view': {**own, 'from': tuple(a + b for a, b in zip(own['from'], shake)), 'to': tuple(a + 0.5 * b for a, b in zip(own['to'], shake)), 'open': 0.0012}}
    file = lambda n: os.path.join(out, f'{n + 1:05d}.jpg')
    wanted = [n for n in range(round(seconds * FPS)) if any(a <= n / FPS < b for a, b in used)]
    for n in wanted[mine::machines]:
        if os.path.exists(file(n)):
            continue
        lens.set(view((n - 1) / FPS), view(n / FPS), view((n + 1) / FPS))
        scene.frame_set(1)
        scene.render.filepath = file(n)
        bpy.ops.render.render(write_still=True)
        print('picture', n, flush=True)
    if machines == 1:
        for n in range(round(seconds * FPS)):
            if not os.path.exists(file(n)):
                shutil.copy(file(n - 1), file(n))


main()
