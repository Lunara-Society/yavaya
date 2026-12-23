"""Puts a told film together: the pictures world.py filmed, the words as they are said, our name, and the sound.
  python finish.py <film> <set> <pictures> <out.mp4> [--sound mix.wav] [--from n] [--to n]
  python finish.py <film> <set> <pictures> <out.png> --sheet n,n,…     only looks at some of them, side by side

`pictures` holds <number>-<shot>.jpg. As many pictures as there are decide how wide the film is."""
import argparse
import importlib
import os
import re
import subprocess
import sys
from functools import lru_cache

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, 'films')]
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

from told import FPS, Reel, arrive, even

LOGO = os.path.join(HERE, '..', '..', '..', '..', 'platform', 'public', 'brand', 'logo-1080.webp')
IVORY, GOLD_HIGH, GOLD_LOW = (246, 239, 224), (255, 228, 160), (214, 160, 72)
# Of a picture 1080 wide.
SMALL, LARGE, ROW, HIGH_ROW = 63, 118, 80, 128
FAINT, SAID_S, IN_S, OUT_S, STAYS_S = 0.20, 0.14, 0.22, 0.20, 0.45
# Between words, in spaces of the letter; and how the picture darkens behind them: from how bright on, at most how much, over how many points.
SPACE, BRIGHT, DARKEST, SOFT = 1.28, 0.20, 0.50, (270, 190)
# "*gotea*{3}": a word, gold if it is between stars, that takes as many of the said words as the number says. "_" is one that is not
# written. Try it: https://regex101.com/?regex=%5E%28%23%3F%29%28%5C*%3F%29%28.%2B%3F%29%5C*%3F%28%3F%3A%5C%7B%28%5Cd%29%5C%7D%29%3F%24&testString=*yavaya.lat*%7B3%7D&flavor=python
TOKEN = re.compile(r'^(#?)(\*?)(.+?)\*?(?:\{(\d)\})?$')


class Words:
    """What is written on the screen, word by word, as it is said."""

    def __init__(self, film, fonts, wide):
        self.size = wide / 1080
        self.fonts = {name: ImageFont.truetype(os.path.join(fonts, 'jakarta-700.ttf'), round(size * self.size)) for name, size in (('small', SMALL), ('large', LARGE))}
        self.blocks = []
        for line, text, y in film.captions:
            said, start = film.voice.said[line]['words'], film.voice.start[line]
            next_ = 0
            for block in text.split('|'):
                rows, times, low = [], [], y
                if block.startswith('@'):
                    place, block = block[1:].split(' ', 1)
                    low = float(place)
                for row in block.split('/'):
                    own = []
                    for token in row.split():
                        big, gold, word, many = TOKEN.match(token).groups()
                        spoken = said[next_:next_ + int(many or 1)]
                        next_ += int(many or 1)
                        times += [(start + spoken[0]['at'], start + spoken[-1]['until'])]
                        if word != '_':
                            own.append((word, bool(gold), 'large' if big else 'small', start + spoken[0]['at']))
                    if own:
                        rows.append(own)
                if rows:
                    self.blocks.append({'rows': rows, 'from': min(at for row in rows for *_, at in row) - 0.10, 'to': times[-1][1] + STAYS_S, 'y': low})
            if next_ != len(said):
                raise ValueError(f'{line}: {len(said)} words are said and {next_} are written')
        for block, after in zip(self.blocks, self.blocks[1:]):
            block['to'] = min(block['to'], after['from'] - 0.02)
        self.blocks[-1]['to'] = film.seconds + 1

    @lru_cache(maxsize=4096)
    def drawn(self, word, gold, size, soft=0.0, grown=1.0):
        """A word on nothing: its light, its colour, and the shadow that keeps it readable over anything."""
        font = self.fonts[size]
        if grown != 1.0:
            font = font.font_variant(size=round(font.size * grown))
        edge = round(34 * self.size)
        left, top, right, bottom = font.getbbox(word)
        up, down = font.getmetrics()
        wide, high = round(right - left) + 2 * edge, up + down + 2 * edge
        mask = Image.new('L', (wide, high), 0)
        ImageDraw.Draw(mask).text((edge - left, edge), word, font=font, fill=255)
        if soft:
            mask = mask.filter(ImageFilter.GaussianBlur(soft * self.size))
        ink = np.asarray(mask, 'f4') / 255
        shadow = np.maximum(np.asarray(mask.filter(ImageFilter.GaussianBlur(13 * self.size)), 'f4') / 255 * 0.95, np.asarray(mask.filter(ImageFilter.GaussianBlur(3 * self.size)), 'f4') / 255 * 0.55)
        if gold:
            part = np.clip((np.arange(high) - edge - up * 0.22) / (up * 0.85), 0, 1)[:, None, None]
            color = np.array(GOLD_HIGH, 'f4') * (1 - part) + np.array(GOLD_LOW, 'f4') * part
            color = np.broadcast_to(color, (high, wide, 3))
        else:
            color = np.broadcast_to(np.array(IVORY, 'f4'), (high, wide, 3))
        return ink, shadow, color / 255, edge

    def lay(self, picture, now):
        high, wide, _ = picture.shape
        for block in self.blocks:
            if not block['from'] <= now < block['to']:
                continue
            here = arrive((now - block['from']) / IN_S) * (1 - even((now - block['to'] + OUT_S) / OUT_S) ** 2)
            tall = [(HIGH_ROW if row[0][2] == 'large' else ROW) * self.size for row in block['rows']]
            y = block['y'] * high - sum(tall) / 2
            self.shade(picture, y, sum(tall), max(self.wide(row) for row in block['rows']), here)
            for row, much in zip(block['rows'], tall):
                font = self.fonts[row[0][2]]
                space = font.getlength(' ') * SPACE
                lengths = [font.getlength(word) for word, *_ in row]
                x = (wide - self.wide(row)) / 2
                up, down = font.getmetrics()
                for (word, gold, size, at), length in zip(row, lengths):
                    part = even((now - at) / SAID_S)
                    level = here * (FAINT + (1 - FAINT) * part)
                    if size == 'large':
                        # A large one comes from a blur, a little larger than it is, as something one had been looking for.
                        clear = arrive((now - at) / 0.5)
                        level = here * even((now - at) / 0.22)
                        ink, shadow, color, edge = self.drawn(word, gold, size, round(9 * (1 - clear)), round(1 + 0.10 * (1 - clear), 2))
                    else:
                        ink, shadow, color, edge = self.drawn(word, gold, size)
                    px = round(x + (length - ink.shape[1] + 2 * edge) / 2) - edge if size == 'large' else round(x) - edge
                    py = round(y + (much - up - down) / 2) - edge
                    self.put(picture, ink * level, shadow * level * 0.9, color, px, py)
                    x += length + space
                y += much

    def wide(self, row):
        font = self.fonts[row[0][2]]
        return sum(font.getlength(word) for word, *_ in row) + font.getlength(' ') * SPACE * (len(row) - 1)

    def shade(self, picture, y, tall, long, here):
        """Behind words that stand on something bright (striped cloth in the sun, a page) the picture is a little darker, without an edge."""
        high, wide, _ = picture.shape
        soft_x, soft_y = SOFT[0] * self.size, SOFT[1] * self.size
        top, bottom, left, right = (int(v) for v in (max(0, y - soft_y), min(high, y + tall + soft_y), max(0, (wide - long) / 2 - soft_x), min(wide, (wide + long) / 2 + soft_x)))
        light = float((picture[top:bottom:4, left:right:4] @ np.array((0.2126, 0.7152, 0.0722), 'f4')).mean())
        much = here * min(DARKEST, max(0.0, (light - BRIGHT) * 1.7))
        if much < 0.01:
            return
        # Full behind the middle of the words, and from there on less and less in every direction, like the shade of a cloud.
        across = np.maximum(0, np.abs(np.arange(left, right) - wide / 2) - long * 0.30) / (soft_x + long * 0.20)
        down = np.maximum(0, np.abs(np.arange(top, bottom) - y - tall / 2) - tall * 0.20) / (soft_y + tall * 0.30)
        far = np.clip(np.hypot(down[:, None], across[None, :]), 0, 1)
        picture[top:bottom, left:right] *= 1 - much * (1 - far * far * (3 - 2 * far)).astype('f4')[:, :, None]

    @staticmethod
    def put(picture, ink, shadow, color, x, y):
        high, wide, _ = picture.shape
        top, left, bottom, right = max(0, y), max(0, x), min(high, y + ink.shape[0]), min(wide, x + ink.shape[1])
        if bottom <= top or right <= left:
            return
        cut = (slice(top - y, bottom - y), slice(left - x, right - x))
        under = picture[top:bottom, left:right]
        under *= 1 - shadow[cut][:, :, None]
        under += (color[cut] - under) * ink[cut][:, :, None]


class Sign:
    """Our name, as its owner drew it: the letters of the logo, cut out and never drawn again."""

    def __init__(self, wide):
        whole = np.asarray(Image.open(LOGO).convert('RGB'), 'f4') / 255
        cut = whole[1062:1252, 110:970]
        rows, columns = np.arange(190)[:, None], np.arange(860)[None, :]
        fade = np.clip((rows - 17) / 12, 0, 1) * np.clip((171 - rows) / 8, 0, 1) * np.clip((columns - 42) / 8, 0, 1) * np.clip((844 - columns) / 8, 0, 1)
        self.cut = cut * (np.clip((cut.max(2) - 0.08) / 0.24, 0, 1) * fade)[:, :, None]
        self.wide = wide
        self.kept = {}

    def lay(self, picture, sign, now):
        if not sign['at'] <= now < sign['until']:
            return
        come = arrive((now - sign['at']) / 0.9)
        level = even((now - sign['at']) / 0.3) * (1 - even((now - sign['until'] + 0.35) / 0.35))
        size = round(sign['wide'] * self.wide * (1 + 0.05 * (1 - come)))
        soft = round(10 * (1 - come)) * self.wide / 1080
        if (size, soft) not in self.kept:
            letters = Image.fromarray(np.uint8(self.cut * 255)).resize((size, round(size * 190 / 860)), Image.LANCZOS)
            self.kept[size, soft] = np.asarray(letters.filter(ImageFilter.GaussianBlur(soft)) if soft else letters, 'f4') / 255
        letters = self.kept[size, soft] * level
        high, wide, _ = picture.shape
        top, left = round(sign['y'] * high - letters.shape[0] / 2), round((wide - letters.shape[1]) / 2)
        under = picture[top:top + letters.shape[0], left:left + letters.shape[1]]
        # Behind the letters the picture is a little darker, so that they are read over anything.
        under *= 1 - 0.55 * np.clip(letters.max(2, keepdims=True) * 1.6, 0, 1)
        under[:] = 1 - (1 - under) * (1 - letters)


class Together:
    def __init__(self, film, folder, pictures):
        self.film, self.pictures = film, pictures
        self.reel = Reel(os.path.join(folder, 'clips'))
        first = next(name for name in sorted(os.listdir(pictures)) if name.endswith('.jpg'))
        self.size = Image.open(os.path.join(pictures, first)).size
        self.words, self.sign = Words(film, os.path.join(folder, 'fonts'), self.size[0]), Sign(self.size[0])
        self.grain = [np.random.default_rng(i).normal(0, 0.0042, (self.size[1], self.size[0], 1)).astype('f4') for i in range(7)]

    def layer(self, n, i):
        shot = self.film.shots[i]
        file = self.reel.picture(shot.clip, n / FPS - shot.start) if shot.world == 'plate' else os.path.join(self.pictures, f'{n:05d}-{i}.jpg')
        picture = Image.open(file).convert('RGB')
        return np.asarray(picture if picture.size == self.size else picture.resize(self.size, Image.LANCZOS), 'f4') / 255

    def shining(self, picture):
        """What is very bright spills a little around it, as in a lens: only a breath."""
        high, wide, _ = picture.shape
        bright = np.clip(picture - 0.62, 0, 1) * 1.6
        small = Image.fromarray(np.uint8(np.clip(bright, 0, 1) * 255)).resize((wide // 4, high // 4), Image.BOX)
        near, far = (np.asarray(small.filter(ImageFilter.GaussianBlur(r * wide / 1080)).resize((wide, high), Image.BILINEAR), 'f4') / 255 for r in (3.5, 14))
        return 1 - (1 - picture) * (1 - 0.20 * near - 0.16 * far)

    def picture(self, n):
        now = n / FPS
        whole = None
        for i, much in self.film.layers(now):
            own = self.layer(n, i)
            whole = own.copy() if whole is None else whole + (own - whole) * much
        whole = self.shining(whole)
        for sign in self.film.signs:
            self.sign.lay(whole, sign, now)
        self.words.lay(whole, now)
        whole *= even(now / 0.35) * even((self.film.seconds - now) / 0.7)
        # A breath of grain keeps the slow darks from turning into steps.
        return np.uint8(np.clip(whole + self.grain[n % 7], 0, 1) * 255 + 0.5)


def main():
    ask = argparse.ArgumentParser()
    for name in ('film', 'set', 'pictures', 'out'):
        ask.add_argument(name)
    ask.add_argument('--sound')
    ask.add_argument('--sheet')
    ask.add_argument('--from', dest='start', type=int, default=0)
    ask.add_argument('--to', type=int)
    said = ask.parse_args()
    film = importlib.import_module(said.film).film(said.set)
    together = Together(film, said.set, said.pictures)
    wide, high = together.size
    if said.sheet:
        numbers = [int(n) for n in said.sheet.split(',')]
        across = min(len(numbers), 8)
        sheet = Image.new('RGB', (across * (wide + 6), -(-len(numbers) // across) * (high + 6)), (60, 60, 60))
        for k, n in enumerate(numbers):
            sheet.paste(Image.fromarray(together.picture(n)), (k % across * (wide + 6), k // across * (high + 6)))
        sheet.save(said.out)
        print(sheet.size)
        return
    sound = ['-ss', str(said.start / FPS), '-i', said.sound, '-c:a', 'aac', '-b:a', '256k', '-shortest'] if said.sound else []
    kitchen = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{wide}x{high}', '-r', str(FPS), '-i', '-', *sound,
                                '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-profile:v', 'high', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', said.out], stdin=subprocess.PIPE)
    last = said.to or round(film.seconds * FPS)
    for n in range(said.start, last):
        kitchen.stdin.write(together.picture(n).tobytes())
    kitchen.stdin.close()
    kitchen.wait()
    print(f'{said.out}: {last - said.start} pictures of {wide} by {high}')


main()
