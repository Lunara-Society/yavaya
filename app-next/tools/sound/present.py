#!/usr/bin/env python3
"""The nine seconds of music under "Roxi presenta tu producto": wooden bars over a warm low chord, with a soft
knock when the product lands in her hand. Written and played here, so nobody else owns it.
Run: python3 tools/sound/present.py present.wav"""
import math
import struct
import sys
import wave

RATE = 44100
SECONDS = 8.9
LANDS = 58 / 60
BARS = [(1.0, 1.0, 4.6), (3.93, 0.26, 13.0), (9.2, 0.07, 30.0)]
total = int(RATE * SECONDS)
sound = [0.0] * total


def note(half_steps: float) -> float:
    return 440.0 * 2 ** (half_steps / 12)


def add(at: float, seconds: float, value) -> None:
    start = int(at * RATE)
    for i in range(int(seconds * RATE)):
        if start + i >= total:
            return
        sound[start + i] += value(i / RATE)


def bar(at: float, half_steps: int, loud: float) -> None:
    pitch = note(half_steps)
    add(at, 1.3, lambda t: loud * min(1.0, t / 0.004) * sum(level * math.exp(-decay * t) * math.sin(2 * math.pi * pitch * ratio * t) for ratio, level, decay in BARS))


def pad(at: float, seconds: float, chord, loud: float) -> None:
    def value(t: float) -> float:
        swell = min(1.0, t / 0.9) * min(1.0, (seconds - t) / 0.9)
        return loud * swell * sum(math.sin(2 * math.pi * note(n) * t + 0.35 * math.sin(2 * math.pi * 0.31 * t + k)) + 0.18 * math.sin(4 * math.pi * note(n) * t) for k, n in enumerate(chord)) / len(chord)
    add(at, seconds, value)


# D major, G, A, D: it starts at home and comes back to it.
for at, chord in ((0.0, [-31, -24, -19, -15]), (2.2, [-26, -19, -14, -10]), (4.4, [-24, -17, -12, -8]), (6.4, [-31, -24, -19, -15])):
    pad(at, 2.9, chord, 0.42)
add(LANDS, 0.5, lambda t: 0.9 * math.exp(-19 * t) * math.sin(2 * math.pi * (96 - 40 * t) * t))
BEAT = 0.275
TUNE = [None, None, None, None, 5, 9, 12, 17, 10, 14, 17, 14, 10, 14, 17, 22, 12, 16, 19, 16, 12, 16, 19, 24, 5, 9, 12, 17, 21, None, 17, None]
for index, step in enumerate(TUNE):
    if step is not None:
        bar(LANDS + (index - 4) * BEAT, step, 0.34 if index % 4 else 0.48)

peak = max(abs(value) for value in sound)
fade = int(RATE * 1.1)
with wave.open(sys.argv[1], "wb") as out:
    out.setnchannels(1)
    out.setsampwidth(2)
    out.setframerate(RATE)
    out.writeframes(b"".join(struct.pack("<h", int(value / peak * 0.72 * min(1.0, (total - i) / fade) * 32767)) for i, value in enumerate(sound)))
