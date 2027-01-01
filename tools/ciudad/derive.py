"""From what the workshop drew to the files that the site serves: `python derive.py <folder of the workshop> <platform/public/ciudad> [what ...]`.

  picture   the city, wide for a computer and, for a telephone, the half of it where the four real places are, with its full height
  facts     for each point of it: is it water (red), does the wind move it (green), how far is it (blue)
  lights    the pool of light of each place, cut to its box: only how much light, so that the page gives it its colour
  places    the fifteen miniatures, whole and in the three parts that rise one after the other
  share     what a shared link shows
AVIF first; WebP for the telephones that do not read it."""
import sys, os, json, glob, numpy as np
from PIL import Image, ImageFilter
SRC, OUT = sys.argv[1], sys.argv[2]; what = set(sys.argv[3:]) or {'picture', 'facts', 'lights', 'places', 'share'}; os.makedirs(OUT, exist_ok=True)
PHONE = (0.33, 0.83); NEAREST, FARTHEST = 90.0, 40000.0
ORDER = 'mercadito services work yavayago community sanctuary animals hogar movilidad salud aprender negocios campo barrio diaspora'.split()
def save(im, name, avif, webp, alpha=None):
    im.save(f'{OUT}/{name}.avif', quality=avif, speed=3); im.save(f'{OUT}/{name}.webp', quality=webp, method=6, **({} if alpha is None else {'alpha_quality': alpha}))
    print(f'{name:24s} {im.size[0]}x{im.size[1]}  avif {os.path.getsize(f"{OUT}/{name}.avif") / 1024:6.1f} KB  webp {os.path.getsize(f"{OUT}/{name}.webp") / 1024:6.1f} KB')
def crisp(im, w, h): return im.resize((w, h), Image.LANCZOS, reducing_gap=3.0).filter(ImageFilter.UnsharpMask(0.6, 46, 2))

if what & {'picture', 'share'}:
    city = Image.open(f'{SRC}/city.png').convert('RGB'); W, H = city.size
if 'picture' in what:
    middle = city.crop((round(PHONE[0] * W), 0, round(PHONE[1] * W), H)); mw, mh = middle.size
    for w, q in ((720, 50), (900, 48), (1080, 46)): save(crisp(middle, w, round(mh * w / mw)), f'granada-{w}', q, q + 22)
    for w, q in ((1440, 52), (2400, 47)): save(crisp(city, w, round(H * w / W)), f'granada-ancha-{w}', q, q + 22)
    # Only for whoever walks through the city and goes near.
    save(city, f'granada-ancha-{W}', 44, 64)
if 'facts' in what:
    flat = np.load(f'{SRC}/flat.npy'); d = np.load(f'{SRC}/city-clean.npz')['Depth']; d = np.where(d > 1e8, FARTHEST, d)
    b = np.clip(np.log(np.clip(d, NEAREST, FARTHEST) / NEAREST) / np.log(FARTHEST / NEAREST), 0, 1)
    def made(w):
        h = round(w / (d.shape[1] / d.shape[0])); near = np.array(Image.fromarray(b.astype(np.float32)).resize((w, h), Image.BOX)); rg = [np.array(Image.fromarray(flat[..., i].astype(np.float32)).resize((w, h), Image.BOX)) for i in (0, 1)]
        return Image.fromarray((np.clip(np.stack([rg[0], rg[1], near], -1), 0, 1) * 255 + 0.5).astype(np.uint8))
    for name, w, crop in (('datos', 1280, True), ('datos-ancha', 1280, False)):
        im = made(w)
        if crop: im = im.crop((round(PHONE[0] * im.width), 0, round(PHONE[1] * im.width), im.height))
        im.save(f'{OUT}/{name}.webp', quality=82, method=6); print(name, im.size, round(os.path.getsize(f'{OUT}/{name}.webp') / 1024, 1), 'KB')
if 'lights' in what:
    for k in ORDER:
        x = np.load(f'{SRC}/lights/{k}.npy'); y = np.clip(1 - np.exp(-x * 0.95), 0, 1) ** (1 / 1.45); y = np.clip((y - 0.045) / 0.955, 0, 1)
        # Let go little by little at the edge of its box, so that no edge is ever seen.
        h, w = y.shape; e = lambda n: np.clip(np.minimum(np.arange(n) + 1, n - np.arange(n)) / (n * 0.07), 0, 1); y = y * (e(h)[:, None] * e(w)[None]) ** 0.8
        k2 = min(1.0, 420 / w); a = Image.fromarray((y * 255 + 0.5).astype(np.uint8)).resize((max(2, round(w * k2)), max(2, round(h * k2))), Image.LANCZOS)
        im = Image.new('LA', a.size, (255, 0)); im.putalpha(a); im = im.convert('RGBA'); im.save(f'{OUT}/luz-{k}.webp', quality=40, method=6, alpha_quality=62)
    print('lights', round(sum(os.path.getsize(f'{OUT}/luz-{k}.webp') for k in ORDER) / 1024, 1), 'KB in all')
if 'places' in what:
    for k in ORDER:
        whole = Image.open(f'{SRC}/models/{k}-basebodyroof.png'); parts = {p: Image.open(f'{SRC}/models/{k}-{f}.png') for p, f in (('a', 'base'), ('b', 'body'), ('c', 'roof'))}
        # The same frame for the whole and for its parts, without the empty edge that no part uses.
        l, t, r, b_ = whole.getbbox()
        al = np.array(whole)[..., 3]; ys, xs = np.where(al > 10); l, t, r, b_ = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        for p in parts.values(): q = np.array(p)[..., 3]; yy, xx = np.where(q > 10); l, t, r, b_ = (min(l, xx.min()), min(t, yy.min()), max(r, xx.max() + 1), max(b_, yy.max() + 1)) if len(xx) else (l, t, r, b_)
        m = 8; box = (max(0, l - m), max(0, t - m), min(whole.width, r + m), min(whole.height, b_ + m)); cut = whole.crop(box); w = 720; h = round(cut.height * w / cut.width)
        save(cut.resize((w, h), Image.LANCZOS), f'lugar-{k}', 52, 74, 82); save(cut.resize((280, round(280 * h / w)), Image.LANCZOS), f'lugar-{k}-280', 54, 76, 84)
        for p, im in parts.items(): save(im.crop(box).resize((w, h), Image.LANCZOS), f'lugar-{k}-{p}', 50, 72, 82)
if 'share' in what:
    im = city.crop((round(W * 0.10), round(H * 0.20), round(W * 0.92), round(H * 0.20) + round(W * 0.82 * 630 / 1200))).resize((1200, 630), Image.LANCZOS); im.save(f'{SRC}/share-base.png')
