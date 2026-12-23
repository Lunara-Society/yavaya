"""What a told film is made of: a voice, and everything else in its time. Elena's words say when things happen; a film (films/*.py)
says what. A picture depends only on its number, so that many machines can share the work."""
import json
import math
import os
from dataclasses import dataclass, field
from typing import Callable

import numpy as np

FPS = 30


def curve(x1, y1, x2, y2):
    """How something moves from here to there, as in the app and in film.ts."""
    def at(a, b, t):
        return 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3

    def of(part):
        if part <= 0:
            return 0.0
        if part >= 1:
            return 1.0
        low, high = 0.0, 1.0
        for _ in range(30):
            middle = (low + high) / 2
            low, high = (middle, high) if at(x1, x2, middle) < part else (low, middle)
        return at(y1, y2, (low + high) / 2)
    return of


arrive, leave, travel, glide = curve(0.16, 1, 0.3, 1), curve(0.6, 0, 0.9, 0.35), curve(0.65, 0, 0.35, 1), curve(0.3, 0, 0.2, 1)


def even(part):
    return max(0.0, min(1.0, part))


def grown(now, start, seconds, how=arrive):
    """From 0 to 1: it starts at `start` and takes `seconds`."""
    return how((now - start) / seconds)


class Voice:
    """The lines, one after another, each with the silence that comes before it."""

    def __init__(self, file, order, first=1.0, gap=0.45, gaps=None):
        self.said = json.load(open(file, encoding='utf8'))
        self.order, self.start = order, {}
        now = first
        for i, line in enumerate(order):
            now += (gaps or {}).get(line, gap) if i else 0
            self.start[line] = now
            now += self.said[line]['seconds']
        self.end_of_all = now

    def end(self, line):
        return self.start[line] + self.said[line]['seconds']

    def word(self, line, text, which=0, end=False):
        """When a word of a line is heard. `which` when it is said more than once."""
        plain = text.lower()
        found = [word for word in self.said[line]['words'] if word['word'].lower().strip('¿?¡!.,;:«»…') == plain]
        if not found:
            raise KeyError(f'{text} is not in {line}: {self.said[line]["text"]}')
        return self.start[line] + found[which]['until' if end else 'at']


def path(keys, how=None):
    """A way through several points without a corner: `keys` are [(when, values)…]. It is still at both ends."""
    times = np.array([time for time, _ in keys], float)
    back = [(round(a, 2), round(b, 2)) for a, b in zip(times, times[1:]) if b <= a]
    if back:
        raise ValueError(f'the way goes back in time: {back}')
    values = np.array([value for _, value in keys], float)
    many = len(keys)
    slopes = np.zeros_like(values)
    for i in range(1, many - 1):
        before, after = times[i] - times[i - 1], times[i + 1] - times[i]
        a, b = (values[i] - values[i - 1]) / before, (values[i + 1] - values[i]) / after
        # Where the way turns back it stops; where it goes on it does not run past the point (Fritsch and Carlson's rule).
        same = a * b > 0
        w1, w2 = 2 * after + before, after + 2 * before
        with np.errstate(divide='ignore', invalid='ignore'):
            slopes[i] = np.where(same, (w1 + w2) / (w1 / np.where(same, a, 1) + w2 / np.where(same, b, 1)), 0)

    def at(now):
        if how:
            now = times[0] + (times[-1] - times[0]) * how((now - times[0]) / (times[-1] - times[0]))
        if now <= times[0]:
            return values[0]
        if now >= times[-1]:
            return values[-1]
        i = int(np.searchsorted(times, now, 'right')) - 1
        wide = times[i + 1] - times[i]
        t = (now - times[i]) / wide
        return (2 * t ** 3 - 3 * t ** 2 + 1) * values[i] + (t ** 3 - 2 * t ** 2 + t) * wide * slopes[i] + (-2 * t ** 3 + 3 * t ** 2) * values[i + 1] + (t ** 3 - t ** 2) * wide * slopes[i + 1]
    return at


def camera(*keys, how=None):
    """The camera at each moment, through several places: each is (when, from, to, degrees it takes in, how open its lens is, what is sharp)."""
    whole = [(when, (*eye, *aim, fov, *(more[0:1] or (0.0,)), *(more[1] if len(more) > 1 else aim))) for when, eye, aim, fov, *more in keys]
    way = path(whole, how)

    def at(now):
        value = way(now)
        return {'from': tuple(value[0:3]), 'to': tuple(value[3:6]), 'fov': float(value[6]), 'open': float(max(0, value[7])), 'sharp': tuple(value[8:11])}
    return at


def around(to, turn, tilt, far):
    """Where to stand to look at something: from which side and how high, in degrees, and how far."""
    side, up = math.radians(turn), math.radians(tilt)
    return (to[0] + math.sin(side) * math.cos(up) * far, to[1] + math.sin(up) * far, to[2] + math.cos(side) * math.cos(up) * far)


class Reel:
    """The app's screens and the other films that are shown inside this one: folders of pictures, thirty for each second."""

    def __init__(self, folder):
        self.folder, self.many = folder, {}

    def picture(self, clip, seconds):
        """The file of a clip at a second of it. Before it starts it shows its first picture, and once it is over the last one."""
        if clip not in self.many:
            self.many[clip] = len(os.listdir(os.path.join(self.folder, clip)))
        return os.path.join(self.folder, clip, f'{min(self.many[clip] - 1, max(0, int(seconds * FPS + 1e-3))) + 1:05d}.jpg')


def playing(plays, now):
    """What a phone shows: `plays` are [(since when, clip, how fast, from which second of it)…], in order. Its file, once `reel.picture`
    is asked for it. A clip can go on from a later second while nothing moves in it: nobody sees what was left out."""
    start, clip, *more = next((play for play in reversed(plays) if play[0] <= now + 1e-6), plays[0])
    fast, first = (*more, 1.0, 0.0)[:2] if len(more) != 1 else (more[0], 0.0)
    return clip, first + (now - start) * fast


@dataclass
class Shot:
    name: str
    world: str
    """The world it is filmed in (world.py). A 'plate' is one of the reel's clips, laid on as it is."""
    start: float
    view: Callable = None
    act: Callable = lambda world, now: None
    """Puts everything where it is at a moment."""
    fade: float = 0.0
    """How long it takes to cover the one before."""
    clip: str = ''


@dataclass
class Film:
    name: str
    seconds: float
    shots: list
    voice: Voice
    worlds: dict
    """How each world is built: a name and what builds it."""
    captions: list = field(default_factory=list)
    signs: list = field(default_factory=list)
    cues: list = field(default_factory=list)

    def layers(self, now):
        """The shots that are seen at a moment, from the lowest: (which, how much it covers)."""
        seen = []
        for i, shot in enumerate(self.shots):
            after = self.shots[i + 1] if i + 1 < len(self.shots) else None
            if shot.start <= now + 1e-6 and (after is None or now < after.start + after.fade - 1e-6):
                part = 1.0 if shot.fade == 0 else even((now - shot.start) / shot.fade)
                seen.append((i, part * part * (3 - 2 * part)))
        return seen

    def pictures(self):
        """Everything the camera has to film: the number of the picture and the shot it belongs to."""
        return [(n, i) for n in range(round(self.seconds * FPS)) for i, _ in self.layers(n / FPS) if self.shots[i].world != 'plate']
