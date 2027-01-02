"""The city by day, from its layers (`city.py … day=1`): `python day.py <layers.exr or city.npz> <out folder>`.

Two pictures, and the page makes every hour out of them (platform/src/ui/ciudad/engine.ts):

  dia    each thing in the light of the sky alone, with its own colour
  soles  how many times more light than that one each of the three suns gives there: red the one of the morning, green the one of
         noon, blue the one of the afternoon. What is zero is in their shade. Kept as its root, of MOST at the most. Where there is only
         sky, all three are full: that is how the page cuts the mountains against it."""
import sys, os, numpy as np
from PIL import Image
import look
MOST, WHOLE = 6.0, 0.8

def main(src, out):
    L = look.layers(src) if src.endswith('.exr') else {k.replace('Denoising_', 'Denoising '): v for k, v in np.load(src).items()}
    c = look.Clean(); al, no = c.run(np.clip(L['Denoising Albedo'].astype(np.float32), 0, 1), hdr=False), L['Denoising Normal'].astype(np.float32)
    one = lambda k: c.run(np.clip(L[f'Combined_{k}'].astype(np.float32), 0, 60), al, no); grey = lambda x: x @ np.array([.2126, .7152, .0722], np.float32)
    sky = one('sky'); none = L['Depth'] > 1e8; level = grey(sky)
    base = np.clip(sky / WHOLE, 0, 1); suns = np.stack([np.sqrt(np.clip(grey(one(k)) / np.maximum(level, .006) / MOST, 0, 1)) for k in ('este', 'alto', 'oeste')], -1)
    # Over the edge of the land there is nothing to keep: the page draws the sky of each hour.
    base[none] = (.35, .45, .5); suns = np.minimum(suns, .94); suns[none] = 1
    os.makedirs(out, exist_ok=True)
    for name, x in (('dia', look.srgb(base)), ('soles', suns)): Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{out}/{name}.png')
    print('by day', base.shape, 'light of the sky', [round(float(v), 3) for v in np.percentile(level[~none], (5, 50, 95, 99.5))], 'suns', [[round(float(v) ** 2 * MOST, 2) for v in np.percentile(suns[..., i][~none], (50, 95, 99.5))] for i in range(3)])

if __name__ == '__main__': main(*sys.argv[1:3])
