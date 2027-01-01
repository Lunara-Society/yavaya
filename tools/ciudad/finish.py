"""The picture of the city, from its layers: `python finish.py city.npz out.png [group=gain] [haze=] [scale=] [glow=]`."""
import sys, time, numpy as np
import look
from PIL import Image
t = time.time(); C = sys.argv[1].replace('.npz', '-clean.npz')
if not __import__('os').path.exists(C): z = np.load(sys.argv[1]); L = {k.replace('Denoising_', 'Denoising '): z[k].astype(np.float32) for k in z.files}
g = dict(look.GAIN); kw = {}
for a in sys.argv[3:]:
    k, v = a.split('=')
    if k in g: g[k] = float(v)
    else: kw[k] = float(v)
# Cleaned once, and kept: the mix is tried many times.
import os
if not os.path.exists(C):
    c = look.Clean(); al, no = c.run(np.clip(L['Denoising Albedo'], 0, 1), hdr=False), L['Denoising Normal']; out = {'Depth': L['Depth']}
    for k in look.GAIN:
        if f'Combined_{k}' in L: out[k] = c.run(np.clip(L[f'Combined_{k}'], 0, 400), al, no).astype(np.float16); print(k, round(time.time() - t), 's', flush=True)
    np.savez(C, **out)
K = np.load(C); tot = None
for k, v in g.items():
    if k in K.files: x = K[k].astype(np.float32) * v; tot = x if tot is None else tot + x
d = K['Depth']; d = np.where(d > 1e8, 40000, d); haze = kw.get('haze', 1.0)
f = haze * (0.50 * (1 - np.exp(-np.maximum(0, d - 260) / 1500.0)) + 0.16 * (1 - np.exp(-np.maximum(0, d - 2000) / 9000.0))); f = np.clip(f, 0, 0.9)[..., None] * (d < 30000)[..., None]
tot = tot * (1 - f * 0.72) + look.lin('#0c5a5c') * 0.16 * f
tot = look.bloom(tot * kw.get('scale', 1.0), tot.shape[1])
y = look.srgb(look.film(tot)); H, W = y.shape[:2]
# The ground ends at the upper right, and the lamps there light its edge as if it were a wall: only the lamps are left, and quieter.
soft = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1)); yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); xx *= 3840 / W; yy *= 3840 / W
m = soft(xx, 3590, 3680) * soft(yy, 742, 764) * (1 - soft(yy, 804, 830)); k = 0.15 + 0.62 * soft((y * [0.2126, 0.7152, 0.0722]).sum(-1), 0.66, 0.97); y = y * (1 - m * (1 - k))[..., None] * (1 - m[..., None] * np.array([0, 0.16, 0.42]))
Image.fromarray((np.clip(y, 0, 1) * 255 + 0.5).astype(np.uint8)).save(sys.argv[2]); print(round(time.time() - t), 's')
