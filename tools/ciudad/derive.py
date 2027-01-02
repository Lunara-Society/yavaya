"""From what the workshop drew to the files that the site serves: `python derive.py <folder of the workshop> <platform/public/ciudad> [what ...]`.

  picture   the city, wide for a computer and, for a telephone, the half of it where the four real places are, with its full height
  facts     for each point of it: is it water (red, over six tenths) or how much of its light comes from a window (red, under half), does
            the wind move it (green), how near is it (blue: one over its distance)
  form      its edges, in the light of the picture, and which way each wall and roof looks, in its two colours
  people    the sheet with who goes about in it (gente.py)
  lights    the pool of light of each place, cut to its box: only how much light, so that the page gives it its colour
  places    the fifteen miniatures, whole and in the three parts that rise one after the other
  day       the same city by day, in the two pictures of day.py: `dia` and `soles`, for a telephone and for a computer
  windows   the lit windows, one by one, for windows.ts (after the facts)
  share     what a shared link shows
AVIF first; WebP for the telephones that do not read it."""
import sys, os, json, glob, numpy as np
from PIL import Image, ImageFilter
SRC, OUT = sys.argv[1], sys.argv[2]; what = set(sys.argv[3:]) or {'picture', 'day', 'facts', 'form', 'people', 'lights', 'places', 'windows', 'share'}; os.makedirs(OUT, exist_ok=True)
PHONE = (0.33, 0.83); NEAREST, FARTHEST = 319.0, 40000.0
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
if 'day' in what:
    for name, q in (('dia', 54), ('soles', 44)):
        whole = Image.open(f'{SRC}/{name}.png').convert('RGB'); W, H = whole.size; middle = whole.crop((round(PHONE[0] * W), 0, round(PHONE[1] * W), H))
        for im, cut, w in ((middle, '', 900), (whole, '-ancha', 1800)):
            im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS, reducing_gap=3.0); save(im.filter(ImageFilter.UnsharpMask(0.6, 40, 2)) if name == 'dia' else im, f'{name}{cut}', q, q + 20)
if what & {'facts', 'form'}:
    flat = np.load(f'{SRC}/flat.npy').astype(np.float32); K = np.load(f'{SRC}/city-clean.npz'); d = K['Depth']; sky = d > 1e8; d = np.where(sky, FARTHEST, d).astype(np.float32); big = d.shape[::-1]
    def made(layers, w, phone):
        """Each layer, small, and only the part of it that a telephone is shown."""
        out = []
        for a in layers:
            at = lambda x: round(x * a.shape[1]); a = a[:, at(PHONE[0]):at(PHONE[1])] if phone else a; out.append(np.array(Image.fromarray(a.astype(np.float32)).resize((w, round(a.shape[0] * w / a.shape[1])), Image.BOX)))
        return out
if 'facts' in what:
    near = np.clip((1 / np.clip(d, NEAREST, FARTHEST) - 1 / FARTHEST) / (1 / NEAREST - 1 / FARTHEST), 0, 1)
    import look, math, shapely, view
    h, w = flat.shape[:2]; half = lambda a: np.array(Image.fromarray(a.astype(np.float32)).resize((w, h), Image.BOX))
    light = {k: half((K[k].astype(np.float32) * g).mean(-1)) for k, g in look.GAIN.items() if k in K.files}; window = light['windows'] / np.maximum(1e-4, sum(light.values())) * np.clip(light['windows'] * 9, 0, 1) * (half(d) < 1100) * np.clip(1 - flat[..., 1] * 6, 0, 1)
    # The places of Yavaya are never dark: theirs are not among the windows that somebody puts out.
    C = view.CAMERA; at, to = [C[k] for k in ('cx', 'cy', 'cz')], [C[k] for k in ('tx', 'ty', 'tz')]; n = math.dist(at, to); ahead = [(b - a) / n for a, b in zip(at, to)]; flat_ = math.hypot(ahead[0], ahead[1]); right = (ahead[1] / flat_, -ahead[0] / flat_); up = (-right[1] * 0 + right[1] * ahead[2], -right[0] * ahead[2]); zoom = 0.5 / math.tan(math.radians(C['lens'] / 2))
    yy, xx = np.mgrid[0:h, 0:w]; qx, qy, far = ((xx + .5) / w - .5) / zoom, (.5 - (yy + .5) / h) / zoom / (w / h), half(d); X, Y = [at[i] + far * (ahead[i] + qx * right[i] + qy * up[i]) for i in (0, 1)]
    for k in view.SITES: window[shapely.contains_xy(view.foot(k).buffer(20 if k == 'sanctuary' else 7), X, Y)] = 0
    window = np.clip((window - .22) / .5, 0, 1)
    for name, w, phone in (('datos', 640, True), ('datos-ancha', 1280, False)):
        water, wind, shut, close = made((flat[..., 0], flat[..., 1], window, near), w, phone)[:4]; im = Image.fromarray((np.clip(np.stack([np.maximum(water, shut * .45), wind, close], -1), 0, 1) * 255 + 0.5).astype(np.uint8))
        im.save(f'{OUT}/{name}.webp', quality=82, method=6); print(name, im.size, round(os.path.getsize(f'{OUT}/{name}.webp') / 1024, 1), 'KB')
if 'form' in what:
    wide = lambda a: np.array(Image.fromarray(a).resize(big, Image.BILINEAR)); water, leaf = wide(flat[..., 0]), wide(flat[..., 1]); n = K['Normal'].astype(np.float32); n /= np.maximum(1e-4, np.linalg.norm(n, axis=-1, keepdims=True)); n[sky] = (0, 0, 1)
    # An edge is where what is behind is farther than the slope of what is in front explains, or where two faces meet. Leaves and waves have too many of both.
    bend = lambda a, ax: np.abs(np.roll(a, 1, ax) + np.roll(a, -1, ax) - 2 * a); jump = np.maximum(bend(1 / d, 0), bend(1 / d, 1)) * d; fold = np.maximum(1 - (n * np.roll(n, 1, 0)).sum(-1), 1 - (n * np.roll(n, 1, 1)).sum(-1)); fold[sky] = 0
    edge = np.maximum(np.clip((jump - .006) / .03, 0, 1) * np.where(leaf > .15, .35, 1) * (1 - np.clip(water * 4, 0, 1) * .9), np.clip((fold - .25) / .5, 0, 1) * .8 * np.clip(1 - leaf * 3, 0, 1) * np.clip(1 - water * 4, 0, 1) * (d < 2500)) * (1 - np.clip((d - 1500) / 1500, 0, 1) * .25)
    for side in (edge[:3], edge[-3:], edge[:, :3], edge[:, -3:]): side[:] = 0
    from scipy.ndimage import gaussian_filter
    edge = gaussian_filter(edge.astype(np.float32), 1.1)
    for name, w, phone in (('forma', 900, True), ('forma-ancha', 1440, False)):
        e, x, y = made((edge, n[..., 0], n[..., 1]), w, phone); k = np.minimum(1, 1 / np.maximum(np.hypot(x, y), 1e-4)); light, cb, cr = 60 + 136 * np.clip(e * 1.75, 0, 1) ** .85, x * k * 33, y * k * 33
        save(Image.fromarray(np.clip(np.stack([light + 1.402 * cr, light - .344136 * cb - .714136 * cr, light + 1.772 * cb], -1) + .5, 0, 255).astype(np.uint8)), name, 40, 45)
if 'people' in what: save(Image.open(f'{SRC}/gente.png'), 'gente', 40, 50, 40)
if 'lights' in what:
    for k in ORDER:
        x = np.load(f'{SRC}/lights/{k}.npy'); y = np.clip(1 - np.exp(-x * 0.95), 0, 1) ** (1 / 1.45); y = np.clip((y - 0.045) / 0.955, 0, 1)
        # Let go little by little at the edge of its box, so that no edge is ever seen.
        h, w = y.shape; e = lambda n: np.clip(np.minimum(np.arange(n) + 1, n - np.arange(n)) / (n * 0.07), 0, 1); y = y * (e(h)[:, None] * e(w)[None]) ** 0.8
        k2 = min(1.0, 420 / w); a = Image.fromarray((y * 255 + 0.5).astype(np.uint8)).resize((max(2, round(w * k2)), max(2, round(h * k2))), Image.LANCZOS)
        im = Image.new('LA', a.size, (255, 0)); im.putalpha(a); im = im.convert('RGBA'); im.save(f'{OUT}/luz-{k}.webp', quality=40, method=6, alpha_quality=62)
    print('lights', round(sum(os.path.getsize(f'{OUT}/luz-{k}.webp') for k in ORDER) / 1024, 1), 'KB in all')
if 'places' in what:
    # Only the ones that were drawn this time: the others are still the ones of before.
    for k in [k for k in ORDER if os.path.exists(f'{SRC}/models/{k}-basebodyroof.png')]:
        whole = Image.open(f'{SRC}/models/{k}-basebodyroof.png'); parts = {p: Image.open(f'{SRC}/models/{k}-{f}.png') for p, f in (('a', 'base'), ('b', 'body'), ('c', 'roof'))}
        # The same frame for the whole and for its parts, without the empty edge that no part uses.
        l, t, r, b_ = whole.getbbox()
        al = np.array(whole)[..., 3]; ys, xs = np.where(al > 10); l, t, r, b_ = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        for p in parts.values(): q = np.array(p)[..., 3]; yy, xx = np.where(q > 10); l, t, r, b_ = (min(l, xx.min()), min(t, yy.min()), max(r, xx.max() + 1), max(b_, yy.max() + 1)) if len(xx) else (l, t, r, b_)
        m = 8; box = (max(0, l - m), max(0, t - m), min(whole.width, r + m), min(whole.height, b_ + m)); cut = whole.crop(box); w = 720; h = round(cut.height * w / cut.width)
        save(cut.resize((w, h), Image.LANCZOS), f'lugar-{k}', 52, 74, 82); save(cut.resize((280, round(280 * h / w)), Image.LANCZOS), f'lugar-{k}-280', 54, 76, 84)
        for p, im in parts.items(): save(im.crop(box).resize((w, h), Image.LANCZOS), f'lugar-{k}-{p}', 50, 72, 82)
if 'windows' in what:
    # Each window by itself, to put its light out and light it again: where it is, half of its width and of its height, in thousandths of the picture, and how far it is.
    from scipy.ndimage import label, find_objects
    im = np.array(Image.open(f'{OUT}/datos-ancha.webp').convert('RGB')).astype(np.float32) / 255; r = im[..., 0]; h, w = r.shape; lake = label(r > .55)[0] > 0; lit = (r > .12) & ~lake & (np.arange(h)[:, None] > .4 * h); marks, n = label(lit); out = []
    for i, box in enumerate(find_objects(marks), 1):
        ys, xs = box; here = marks[box] == i; tall, wide = ys.stop - ys.start, xs.stop - xs.start
        if not 3 <= here.sum() <= 130 or wide > 15 or tall > 15 or r[box][here].max() < .3: continue
        far = 1 / (float(np.median(im[..., 2][box][here])) * (1 / NEAREST - 1 / FARTHEST) + 1 / FARTHEST)
        if far < 900: out.append((here.sum(), [round((xs.start + wide / 2) / w * 1000), round((ys.start + tall / 2) / h * 1000), round((wide / 2 + 1.5) / w * 1000), round((tall / 2 + 1.5) / h * 1000), round(far)]))
    out = [q for _, q in sorted(out, key=lambda q: -q[0])[:170]]; print(len(out), 'windows of', n); print('WINDOWS', json.dumps([v for q in sorted(out) for v in q], separators=(',', ':')))
if 'share' in what:
    im = city.crop((round(W * 0.10), round(H * 0.20), round(W * 0.92), round(H * 0.20) + round(W * 0.82 * 630 / 1200))).resize((1200, 630), Image.LANCZOS); im.save(f'{SRC}/share-base.png')
