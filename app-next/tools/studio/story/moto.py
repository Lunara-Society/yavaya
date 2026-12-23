"""The motorcycle of "Tu moto al día", the one that the app itself draws (src/engine/motoShape.ts), as a real thing in the told films.
  node moto.ts <folder>; python moto.py <folder>     packs it into films/goods/moto.npz
It stands on z = 0 with its front to the left, leaning on its stand."""
import glob
import math
import os
import sys

import numpy as np

FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'films', 'goods', 'moto.npz')


def pack(folder):
    points, faces, kinds, looks, start = [], [], [], [], 0
    for i in range(len(glob.glob(f'{folder}/*-index.u32'))):
        read = lambda name, wide: np.fromfile(f'{folder}/{i}-{name}.f32', np.float32).reshape(-1, wide)
        place_, tint, fact = read('position', 3), read('tint', 3), read('fact', 4)
        index = np.fromfile(f'{folder}/{i}-index.u32', np.uint32).reshape(-1, 3).astype(np.int64)
        look = np.round(np.concatenate([tint, fact[:, [0, 1, 3]]], 1)[index[:, 0]], 4)
        # A point that several faces share is kept once, so that it is round where it should be.
        once, where = np.unique(np.round(place_, 5), axis=0, return_inverse=True)
        points.append(once)
        faces.append(where.reshape(-1)[index] + start)
        looks.append(look)
        start += len(once)
    looks, kinds = np.unique(np.concatenate(looks), axis=0, return_inverse=True)
    faces, kinds = np.concatenate(faces), kinds.reshape(-1)
    whole = (faces[:, 0] != faces[:, 1]) & (faces[:, 1] != faces[:, 2]) & (faces[:, 0] != faces[:, 2])
    np.savez_compressed(FILE, points=np.concatenate(points).astype(np.float32), faces=faces[whole].astype(np.uint32), kinds=kinds[whole].astype(np.uint8), looks=looks.astype(np.float32))
    print(start, 'points', whole.sum(), 'faces', len(looks), 'looks', os.path.getsize(FILE) // 1000, 'kB')


def matter(i, look, paint):
    from stuff import Matter
    red, green, blue, gloss, metal, painted = map(float, look)
    m = Matter(f'moto {i}')
    if painted:
        m.give(Base_Color=paint, Roughness=0.22, Metallic=0.25, Coat_Weight=1.0, Coat_Roughness=0.03)
    elif metal < 0:
        m.give(Base_Color=(0.017, 0.017, 0.018), Roughness=0.82)
        m.bumps(m.noise(150, 4), 0.3, 0.001)
    else:
        rough = 0.05 + 0.62 * (1 - gloss)
        used = m.noise(38, 6)
        m.give(Base_Color=(red, green, blue), Metallic=max(0.0, metal), Roughness=m.between(used, 0.3, 0.75, rough * 0.8, rough * 1.35))
    return m.it


def moto(paint=(0.33, 0.012, 0.010)):
    import bpy
    from stuff import mesh_of
    kept = np.load(FILE)
    points = kept['points'].astype(float)
    thing = mesh_of('moto', np.stack([points[:, 0], -points[:, 2], points[:, 1]], 1), kept['faces'].astype(int), [matter(i, look, paint) for i, look in enumerate(kept['looks'])])
    thing.data.polygons.foreach_set('material_index', kept['kinds'].astype(np.int32))
    thing.data.polygons.foreach_set('use_smooth', np.ones(len(kept['faces']), bool))
    thing.data.set_sharp_from_angle(angle=math.radians(34))
    thing.rotation_euler = (math.radians(5.5), 0, 0)
    return thing


if __name__ == '__main__':
    pack(sys.argv[1])
