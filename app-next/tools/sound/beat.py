#!/usr/bin/env python3
"""The beat for a chest that has to be pushed (assets/sound/ritmo.mp3 and ritmo-30-2.mp3): written and played here.

110 a minute, between the 100 and 120 of the Red Cross's guidelines. A knock on hollow wood, which a small speaker gives
loud and a tired head can follow. In the second file, after 30 pushes, six seconds of rest with two long soft tones: a
breath each. The last pushes climb, so the hands know the rest is coming. The same numbers are in src/engine/rhythm.ts,
which counts along: change both or neither. Run: python3 tools/sound/beat.py && the ffmpeg lines it prints."""
import math
import struct
import wave

RATE = 44100
BEAT = 60 / 110
PUSHES = 30
PAUSE = 6.0
BREATHS = (0.9, 3.3)
BREATH = 1.0
MINUTE = 110
CLIMBS = 5
# Hollow wood: a low body that dies slowly, a bright knock that dies at once.
BODY = [(1.0, 1.0, 17.0), (2.71, 0.5, 34.0), (5.1, 0.28, 70.0), (8.4, 0.16, 120.0)]


def knock(sound: list, at: float, pitch: float, loud: float) -> None:
    start = int(at * RATE)
    for i in range(int(RATE * 0.3)):
        t = i / RATE
        soft = min(1.0, t / 0.0012)
        # The same sound goes round: what is left of the last knock is heard at the beginning.
        sound[(start + i) % len(sound)] += loud * soft * sum(level * math.exp(-decay * t) * math.sin(2 * math.pi * pitch * ratio * t) for ratio, level, decay in BODY)


def breath(sound: list, at: float) -> None:
    start = int(at * RATE)
    for i in range(int(RATE * (BREATH + 0.5))):
        t = i / RATE
        swell = min(1.0, t / 0.35) * min(1.0, max(0.0, (BREATH + 0.5 - t) / 0.5))
        rise = 262.0 + 34.0 * min(1.0, t / BREATH)
        sound[(start + i) % len(sound)] += 0.5 * swell * (math.sin(2 * math.pi * rise * t) + 0.4 * math.sin(4 * math.pi * rise * t) + 0.18 * math.sin(6 * math.pi * rise * t))


# Pressed against its ceiling, so it carries across a street from a small speaker.
DRIVE = 2.4


def save(name: str, sound: list) -> None:
    top = max(abs(value) for value in sound)
    sound = [math.tanh(value / top * DRIVE) for value in sound]
    peak = max(abs(value) for value in sound)
    with wave.open(f"{name}.wav", "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(RATE)
        out.writeframes(b"".join(struct.pack("<h", int(value / peak * 0.95 * 32767)) for value in sound))
    print(f"ffmpeg -y -i {name}.wav -codec:a libmp3lame -b:a 48k assets/sound/{name}.mp3")


only = [0.0] * round(MINUTE * BEAT * RATE)
for n in range(MINUTE):
    knock(only, n * BEAT, 620.0, 1.0)
save("ritmo", only)

both = [0.0] * round((PUSHES * BEAT + PAUSE) * RATE)
for n in range(PUSHES):
    climb = max(0, n - (PUSHES - CLIMBS) + 1)
    knock(both, n * BEAT, 620.0 * 2 ** (climb / 12), 1.0)
for at in BREATHS:
    breath(both, PUSHES * BEAT + at)
save("ritmo-30-2", both)
