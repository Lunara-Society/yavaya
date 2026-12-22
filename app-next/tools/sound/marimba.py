#!/usr/bin/env python3
"""The marimba that rises with the sun (assets/sound/sol-1.mp3 to sol-8.mp3, and sol-arriba.mp3): written and played here.

"Buenos días" (src/sunrise) plays one bar for each part of the way the finger takes the sun, and a rolled chord when it
is up. A marimba's bar sounds its note and, two octaves above, another that dies sooner; the ones of Central America also
buzz, because of a thin skin over a hole in each resonator (the "charleo"), so there is a little of that at the start.
C major, going up: G C E G C E G C. Run: python3 tools/sound/marimba.py && the ffmpeg lines it prints."""
import math
import struct
import wave

RATE = 44100
NOTES = [196.00, 261.63, 329.63, 392.00, 523.25, 659.26, 783.99, 1046.50]
CHORD = [261.63, 329.63, 392.00, 523.25]
# How each bar sounds: times its note, how loud, and how fast it dies.
BAR = [(1.0, 1.0, 3.4), (3.93, 0.34, 9.0), (9.4, 0.10, 26.0)]
ROLL_EVERY = 0.062
ROLL_FOR = 1.05
MALLET = 0.0016


def bar(sound: list, at: float, pitch: float, loud: float) -> None:
    start = int(at * RATE)
    # Short bars ring for less time than long ones.
    faster = (pitch / 262.0) ** 0.55
    for i in range(min(int(RATE * 1.7), len(sound) - start)):
        t = i / RATE
        soft = min(1.0, t / MALLET)
        clean = sum(level * math.exp(-decay * faster * t) * math.sin(2 * math.pi * pitch * ratio * t) for ratio, level, decay in BAR)
        buzz = math.tanh(3.2 * clean) - clean
        sound[start + i] += loud * soft * (clean + 0.16 * math.exp(-5.0 * t) * buzz)


def save(name: str, sound: list, peak: float) -> None:
    fade = int(RATE * 0.05)
    for i in range(fade):
        sound[-1 - i] *= i / fade
    top = max(abs(value) for value in sound)
    with wave.open(f"{name}.wav", "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(RATE)
        out.writeframes(b"".join(struct.pack("<h", int(value / top * peak * 32767)) for value in sound))
    print(f"ffmpeg -y -loglevel error -i {name}.wav -codec:a libmp3lame -b:a 64k assets/sound/{name}.mp3 && rm {name}.wav")


for number, pitch in enumerate(NOTES, 1):
    one = [0.0] * int(RATE * 1.5)
    bar(one, 0.0, pitch, 1.0)
    save(f"sol-{number}", one, 0.82)

# Two mallets in each hand, rolling: it swells, and then it is let ring.
rolled = [0.0] * int(RATE * 3.1)
for hit in range(int(ROLL_FOR / ROLL_EVERY)):
    where = hit * ROLL_EVERY
    swell = 0.35 + 0.65 * math.sin(math.pi * min(1.0, where / ROLL_FOR + 0.18) * 0.5)
    bar(rolled, where, CHORD[hit % 2], swell)
    bar(rolled, where + 0.006, CHORD[2 + hit % 2], swell * 0.9)
for pitch in CHORD:
    bar(rolled, ROLL_FOR + 0.02, pitch, 0.95)
save("sol-arriba", rolled, 0.9)
