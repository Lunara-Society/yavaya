#!/usr/bin/env python3
"""The rescue call's ringtone (assets/sound/llamada.mp3): written and played here, so nobody else owns it.

Wooden bars struck softly, two short phrases and a rest, six times: 24 seconds, as long as a phone rings
before it gives up. Run: python3 tools/sound/ring.py && the ffmpeg line it prints."""
import math
import struct
import sys
import wave

RATE = 44100
RINGS = 6
RING_SECONDS = 4.0
STEP = 0.142
# Half steps from A4. None is a rest.
PHRASE = [7, 12, 16, 19, 16, 12, 14, None, 7, 11, 14, 19, 14, 11, 12, None]
# A bar of wood: its own note, and two overtones that die much sooner.
PARTIALS = [(1.0, 1.0, 5.2), (3.93, 0.34, 15.0), (9.2, 0.10, 34.0)]

total = int(RATE * RINGS * RING_SECONDS)
sound = [0.0] * total


def strike(at: float, half_steps: int, loud: float) -> None:
    start = int(at * RATE)
    pitch = 440.0 * 2 ** (half_steps / 12)
    for i in range(int(RATE * 0.9)):
        if start + i >= total:
            return
        t = i / RATE
        soft = min(1.0, t / 0.003)
        sound[start + i] += loud * soft * sum(level * math.exp(-decay * t) * math.sin(2 * math.pi * pitch * ratio * t) for ratio, level, decay in PARTIALS)


for ring in range(RINGS):
    for index, note in enumerate(PHRASE):
        if note is not None:
            strike(ring * RING_SECONDS + index * STEP, note, 0.62 if index % 4 else 0.86)
            # The same bar an octave below, quieter: it gives a small speaker something to hold.
            strike(ring * RING_SECONDS + index * STEP, note - 12, 0.22)

peak = max(abs(value) for value in sound)
with wave.open(sys.argv[1] if len(sys.argv) > 1 else "ring.wav", "wb") as out:
    out.setnchannels(1)
    out.setsampwidth(2)
    out.setframerate(RATE)
    out.writeframes(b"".join(struct.pack("<h", int(value / peak * 0.92 * 32767)) for value in sound))
print("ffmpeg -y -i ring.wav -codec:a libmp3lame -b:a 80k assets/sound/llamada.mp3")
