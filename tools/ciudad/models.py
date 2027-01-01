"""The fifteen miniatures, whole and in three layers, ready for the page: cleaned, lit, with their glow in the transparency.
They are seen on the dark page and not in the middle of a lit city: what the streets give there is given here by a warmer fill.
`python models.py <folder with model-0 …> <out/models> [only these]`"""
import sys, os, glob, numpy as np
import look
from PIL import Image
RUN, OUT, only = sys.argv[1], sys.argv[2], sys.argv[3:]; os.makedirs(OUT, exist_ok=True)
MIX = (('windows', 1.45, (1, 1, 1)), ('moon', 5.5, (1.04, .92, .88)), ('fill', 50, (1.95, .84, .70)), ('sky', 8, (1.06, .94, .9)))
# Still water is a mirror, and there the moon is white all over it.
WATER = {'diaspora': {'moon': .6, 'sky': 2.2}}
c = look.Clean()
def one(path):
    key = os.path.basename(path).split('-')[1]
    L = look.layers(path); f = look.OpenEXR.File(path, separate_channels=True); ch = {n: v for p in f.parts for n, v in p.channels.items()}; A = next(v.pixels for n, v in ch.items() if n.endswith('Combined.A')).astype(np.float32)
    A = c.run(np.repeat(np.clip(A, 0, 1)[..., None], 3, -1), hdr=False)[..., 0]
    alb = c.run(np.clip(L['Denoising Albedo'], 0, 1), hdr=False); tot = 0
    for g, w, tint in MIX:
        w = WATER.get(key, {}).get(g, w)
        x = L.get(f'Combined_{g}')
        if x is not None: tot = tot + c.run(np.clip(x, 0, 300), alb, L['Denoising Normal']) * w * np.array(tint, np.float32)
    tot = look.bloom(tot, tot.shape[1], amounts=((0.0016, 0.34), (0.006, 0.16), (0.02, 0.07)), over=0.75)
    y = look.srgb(look.film(tot)); light = np.clip(y.max(-1), 0, 1); a = np.clip(np.maximum(A, light * (1 - A) * 0.9 + A * A), 0, 1); rgb = np.where(a[..., None] > 1e-3, y / np.maximum(a[..., None], 1e-3), 0)
    return Image.fromarray((np.clip(np.dstack([rgb, a]), 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')
for p in sorted(glob.glob(f'{RUN}/model-*/model-*.exr')):
    _, key, part = os.path.basename(p)[:-4].split('-'); o = f'{OUT}/{key}-{part}.png'
    if only and f'{key}-{part}' not in only: continue
    one(p).save(o)
