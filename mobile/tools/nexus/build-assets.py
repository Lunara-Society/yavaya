"""Builds the Nexus home's runtime art from the owner's masters (run with -I).

  python -I tools/nexus/build-assets.py <roxi-source.webp> <roxi-mask.png> <world-atlas dir>

Inputs, all the owner's own or public-domain:
  - Roxi: the owner's reference (art/roxi/roxi-obsidian-source.webp) and its matte
    (BiRefNet portrait, art/roxi/roxi-obsidian-matte.png).
  - The Guardian: the website's black-and-gold parts (platform/public/first-light/guardian2-*).
  - YAVAYA letters: cut from the website logo (platform/public/brand/logo-1080.webp).
  - Globe: Natural Earth via world-atlas 2.0.2 (ISC; data public domain).
  - Portals: assets/aether/districts/*.webp (the AX-04R art run).
"""
import json, sys, os, colorsys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
MOBILE = os.path.normpath(os.path.join(HERE, '..', '..'))
REPO = os.path.dirname(MOBILE)
OUT = os.path.join(MOBILE, 'assets', 'nexus')
os.makedirs(os.path.join(OUT, 'portals'), exist_ok=True)
os.makedirs(os.path.join(OUT, 'guardian'), exist_ok=True)
roxi_src, roxi_mask, atlas = sys.argv[1:4]

# Roxi: crop to her silhouette, 2048 px tall, alpha from the matte.
im = Image.open(roxi_src).convert('RGB')
m = Image.open(roxi_mask).convert('L')
bb = m.point(lambda v: 255 if v > 12 else 0).getbbox()
pad = 24
box = (max(bb[0] - pad, 0), max(bb[1] - pad, 0), min(bb[2] + pad, im.width), min(bb[3] + 4, im.height))
cut = im.crop(box); cut.putalpha(m.crop(box))
H = 2048
cut = cut.resize((round(cut.width * H / cut.height), H), Image.LANCZOS)
cut.save(os.path.join(OUT, 'roxi.webp'), 'WEBP', quality=90, method=6)
# The phone's 3D room uploads Roxi through expo-gl, whose decoder reads only PNG and
# JPEG (a WebP there crashed app 0.7.0). Same pixels, decoded from the WebP above.
Image.open(os.path.join(OUT, 'roxi.webp')).convert('RGBA').save(os.path.join(OUT, 'roxi-gl.png'), optimize=True)
print('roxi', cut.size, 'crop', box)

# The Guardian, in parts (so the wings can move) and whole.
FL = os.path.join(REPO, 'platform', 'public', 'first-light')
whole = None
for part in ('wing-l', 'wing-r', 'tail', 'body'):
    p = Image.open(os.path.join(FL, f'guardian2-{part}-840.webp')).convert('RGBA')
    p.resize((560, 560), Image.LANCZOS).save(os.path.join(OUT, 'guardian', f'{part}.webp'), 'WEBP', quality=90, method=6)
    whole = p if whole is None else Image.alpha_composite(whole, p)
    print('guardian', part, p.getchannel('A').getbbox())
whole = whole.crop(whole.getchannel('A').getbbox())
whole.thumbnail((512, 512), Image.LANCZOS)
whole.save(os.path.join(OUT, 'guardian', 'whole.webp'), 'WEBP', quality=90, method=6)

# YAVAYA letters, cut from the website logo (gold on black marble).
import cv2
logo = np.asarray(Image.open(os.path.join(REPO, 'platform', 'public', 'brand', 'logo-1080.webp')).convert('RGB'))[1080:1230].copy()
hsv = cv2.cvtColor(logo, cv2.COLOR_RGB2HSV)
core = ((hsv[..., 2] > 110) & (hsv[..., 1] > 90)).astype(np.uint8)
core = cv2.morphologyEx(core, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats(core, 8)
keep = np.isin(lab, [i for i in range(1, n) if st[i][4] > 2500 and st[i][3] > 60]).astype(np.uint8)
keep = cv2.morphologyEx(keep, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
keep = cv2.morphologyEx(keep, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
a = cv2.GaussianBlur(keep.astype(np.float32), (3, 3), 0)
ys, xs = np.where(keep > 0)
y0, y1, x0, x1 = max(ys.min() - 4, 0), ys.max() + 4, xs.min() - 4, xs.max() + 4
Image.fromarray(np.dstack([logo, (a * 255).astype(np.uint8)])[y0:y1, x0:x1]).save(os.path.join(OUT, 'wordmark.webp'), 'WEBP', quality=92, method=6)

# Globe: equirectangular 1024 x 512. Red = land, green = Central America (Mexico to Panama).
topo = json.load(open(os.path.join(atlas, 'countries-50m.json')))
sx, sy = topo['transform']['scale']; tx, ty = topo['transform']['translate']
arcs = []
for arc in topo['arcs']:
    x = y = 0; pts = []
    for dx, dy in arc:
        x += dx; y += dy; pts.append((x * sx + tx, y * sy + ty))
    arcs.append(pts)
def ring(idx):
    out = []
    for i in idx:
        a = arcs[i] if i >= 0 else arcs[~i][::-1]
        out.extend(a if not out else a[1:])
    return out
GW, GH = 1024, 512
proj = lambda p: ((p[0] + 180) / 360 * GW, (90 - p[1]) / 180 * GH)
land = Image.new('L', (GW, GH), 0); ca = Image.new('L', (GW, GH), 0)
CA = {'Mexico', 'Guatemala', 'Belize', 'Honduras', 'El Salvador', 'Nicaragua', 'Costa Rica', 'Panama'}
for g in topo['objects']['countries']['geometries']:
    polys = g['arcs'] if g['type'] == 'MultiPolygon' else [g['arcs']] if g['type'] == 'Polygon' else []
    target = [land] + ([ca] if g.get('properties', {}).get('name') in CA else [])
    for poly in polys:
        for k, r in enumerate(poly):
            pts = [proj(p) for p in ring(r)]
            if len(pts) < 3 or max(p[0] for p in pts) - min(p[0] for p in pts) > GW * 0.9:
                continue  # skip the antimeridian-wrapped rings (Russia, Fiji)
            for t in target:
                ImageDraw.Draw(t).polygon(pts, fill=255 if k == 0 else 0)
land = land.filter(ImageFilter.GaussianBlur(0.8)); ca = ca.filter(ImageFilter.GaussianBlur(0.8))
Image.merge('RGB', (land, ca, Image.new('L', (GW, GH), 0))).save(os.path.join(OUT, 'globe.png'), optimize=True)

# Portals: 384 x 384 squares from the district art; Espacio Violeta is Salud's lotus turned violet.
DIST = os.path.join(MOBILE, 'assets', 'aether', 'districts')
def square(path):
    p = Image.open(path).convert('RGB'); w, h = p.size; s = min(w, h)
    top = int((h - s) * 0.52)
    return p.crop(((w - s) // 2, top, (w - s) // 2 + s, top + s)).resize((384, 384), Image.LANCZOS)
for f in sorted(os.listdir(DIST)):
    if f.endswith('.webp') and f != 'home.webp':
        square(os.path.join(DIST, f)).save(os.path.join(OUT, 'portals', f), 'WEBP', quality=86, method=6)
lotus = np.asarray(square(os.path.join(DIST, 'salud.webp'))).astype(np.float32) / 255
hsv = np.asarray(Image.fromarray((lotus * 255).astype(np.uint8)).convert('HSV')).astype(np.int32)
hsv[..., 0] = (hsv[..., 0] + int((0.78 - 0.45) * 255)) % 256  # teal lotus -> violet
hsv[..., 1] = np.minimum(255, hsv[..., 1] * 1.25).astype(np.int32)
Image.fromarray(hsv.astype(np.uint8), 'HSV').convert('RGB').save(os.path.join(OUT, 'portals', 'violeta.webp'), 'WEBP', quality=86, method=6)
print('done')
