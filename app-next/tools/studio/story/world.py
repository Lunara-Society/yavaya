"""Films the told films, picture by picture:
  python world.py <film> <set> <out> all|n[,n…]|from-to[/step] [--share i/n] [--wide 1080] [--rays 32]

`film` is the name of one of films/*.py. `set` holds what it is made of: said.json, clips/<name>/00001.jpg…, relief/ and fonts/. Each
picture is saved as <out>/<number>-<shot>.jpg, almost without loss; where two shots meet there is one of each. finish.py puts them
together."""
import argparse
import importlib
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, '..', 'blender'), HERE, os.path.join(HERE, 'films')]
import bpy
from PIL import Image

from stuff import Camera, camera_settings
from told import FPS

SIZE = (1080, 1920)


def asked(text, whole):
    if text == 'all':
        return whole
    numbers = set()
    for part in text.split(','):
        span, _, step = part.partition('/')
        first, _, last = span.partition('-')
        numbers |= set(range(int(first), int(last or first) + 1, int(step or 1)))
    return [picture for picture in whole if picture[0] in numbers]


def main():
    ask = argparse.ArgumentParser()
    for name in ('film', 'set', 'out', 'which'):
        ask.add_argument(name)
    ask.add_argument('--share', default='0/1')
    ask.add_argument('--wide', type=int, default=1080)
    ask.add_argument('--rays', type=int, default=32)
    said = ask.parse_args()
    film = importlib.import_module(said.film).film(said.set)
    mine, machines = map(int, said.share.split('/'))
    # Whole worlds first: each is built once.
    whole = sorted(asked(said.which, film.pictures()), key=lambda picture: (film.shots[picture[1]].world, picture[0]))[mine::machines]
    os.makedirs(said.out, exist_ok=True)
    built, world, camera = None, None, None
    for n, i in whole:
        shot, file = film.shots[i], os.path.join(said.out, f'{n:05d}-{i}.jpg')
        if os.path.exists(file):
            continue
        began = time.time()
        if shot.world != built:
            bpy.ops.wm.read_factory_settings(use_empty=True)
            scene = bpy.context.scene
            camera_settings(scene, said.wide, SIZE, said.rays)
            # What does not move is brought once, and not again for each picture: the same picture, a couple of seconds sooner.
            scene.render.use_persistent_data = True
            world, camera, built = film.worlds[shot.world](said.set, scene), Camera(), shot.world
            print(f'{built} is ready: {time.time() - began:.1f} s', flush=True)
            began = time.time()
        now = n / FPS
        shot.act(world, now)
        moments = [{'view': shot.view(now + step / FPS)} for step in (-1, 0, 1)]
        if hasattr(world, 'follow'):
            world.follow(moments[1]['view'])
        camera.set(*moments)
        scene.frame_set(1)
        scene.render.filepath = raw = os.path.join(said.out, f'raw-{mine}.png')
        bpy.ops.render.render(write_still=True)
        Image.open(raw).convert('RGB').save(file, quality=97, subsampling=0)
        os.remove(raw)
        print(f'picture {n}-{i} ({shot.name}): {time.time() - began:.1f} s', flush=True)


main()
