#!/usr/bin/env python3
"""Plays the sound of a film: python3 sound.py <cues.json> <out.wav>

`cues.json` is {seconds, cues: [{at, play, …}]}: when each sound is heard and which player makes it. Everything is made here,
by arithmetic, from nothing: no recording, no licence, no credit to give. Every sound is built as real ones are: what touches,
what rings, and the room it is in. `at` is the moment of the blow, whatever comes before it (a breath, a sweep) starts earlier.
The end is brought to -14 LUFS, what the social networks play at, and never over -1 dB."""
import json
import re
import subprocess
import sys
import wave

import numpy as np

RATE = 48000
LOUD = -14.0
PEAK = 10 ** (-1.2 / 20)
rng = np.random.default_rng(1927)


def time(seconds):
    return np.arange(int(seconds * RATE)) / RATE


def ring(t, pitch, fall, phase=0.0):
    return np.exp(-t * fall) * np.sin(2 * np.pi * pitch * t + phase)


def glide(t, pitches):
    """A note whose pitch changes: `pitches` says how high it is at each moment."""
    return np.sin(2 * np.pi * np.cumsum(pitches) / RATE)


def band(sound, low, high, soft=0.5):
    """Keeps what is between two pitches, with slopes, not walls."""
    many = len(sound)
    wide = np.fft.rfft(sound)
    at = np.maximum(np.fft.rfftfreq(many, 1 / RATE), 1e-3)
    keep = 1 / (1 + (low / at) ** (2 / soft)) / (1 + (at / high) ** (2 / soft))
    return np.fft.irfft(wide * keep, many)


def hiss(seconds):
    return rng.standard_normal(int(seconds * RATE))


# ---------------------------------------------------------------- the players: each gives (sound, where its blow is)

def drip(size=1.0, deep=0.0, **_):
    """A drop on water: a tick, and the bubble it leaves, whose note goes up as it closes; often there is a second one."""
    t = time(0.5)
    body = np.zeros_like(t)
    for start, pitch, up, fall, loud in ((0.0, 640, 2.2, 34, 0.9), (0.058, 930, 3.4, 30, 0.65), (0.112, 1420, 2.0, 46, 0.22)):
        own = np.maximum(t - start, 0)
        note = glide(t, np.where(t >= start, pitch / size * (1 + up * own / (0.05 + own) * 0.55), 0.0))
        body += loud * note * np.exp(-own * fall) * (t >= start) * np.minimum(own / 0.0015, 1)
    tick = band(hiss(0.5), 2600, 9000) * np.exp(-t * 420) * 0.22
    low = ring(t, 150 / size, 26) * 0.35 * deep
    return body * 0.8 + tick + low, 0.0


BARS = ((1.0, 1.0, 3.2), (3.93, 0.32, 9.0), (9.4, 0.09, 26.0))


def marimba(note=60, long=1.0, buzz=0.16, **_):
    """A bar of rosewood over its resonator; the skin over the hole of it buzzes a little, as in Central America."""
    t = time(2.4 * long)
    pitch = 440 * 2 ** ((float(note) - 69) / 12)
    faster = (pitch / 262) ** 0.55 / long
    clean = sum(level * np.exp(-fall * faster * t) * np.sin(2 * np.pi * pitch * times * t) for times, level, fall in BARS if pitch * times < 16000)
    skin = np.tanh(3.2 * clean) - clean
    mallet = band(hiss(len(t) / RATE), 300, 2600) * np.exp(-t * 210) * 0.30
    end = np.minimum((t[-1] - t) / 0.05, 1)
    return (np.minimum(t / 0.0016, 1) * (clean + buzz * np.exp(-5 * t) * skin) + mallet) * end * 0.8, 0.0


def roll(note=48, seconds=2.0, swell=0.5, **_):
    """The same bar struck again and again with two hands, so that it sings."""
    sound = np.zeros(int((float(seconds) + 2.6) * RATE))
    strikes = np.arange(0, float(seconds), 0.066)
    for i, start in enumerate(strikes):
        part = start / float(seconds)
        loud = (0.35 + 0.65 * np.sin(np.pi * min(1, part / max(0.05, float(swell))) / 2)) * (1 if part < 0.86 else (1 - part) / 0.14) * (0.92 if i % 2 else 1.0)
        one, _ = marimba(note, 0.8, 0.06)
        at = int((start + rng.uniform(-0.004, 0.004)) * RATE) if i else 0
        sound[at:at + len(one)] += one[:len(sound) - at] * loud * 0.42
    return sound, 0.0


def blade(seconds=1.1, **_):
    """The blade of light: air that is drawn in, and then a long thin edge of metal."""
    before, after = float(seconds), 1.8
    t = time(before + after)
    grows = np.clip(t / before, 0, 1)
    air = hiss(before + after)
    swept = sum(band(air, low, high) * np.exp(-((grows - middle) / 0.22) ** 2) for low, high, middle in ((300, 900, 0.35), (900, 2600, 0.68), (2600, 8000, 1.0)))
    swept *= grows ** 2 * np.exp(-np.maximum(t - before, 0) * 9)
    own = np.maximum(t - before, 0)
    edge = sum(level * np.exp(-own * fall) * np.sin(2 * np.pi * pitch * own * (1 + 0.0006 * np.sin(own * 31 + i))) for i, (pitch, level, fall) in enumerate(((2093, 0.30, 2.6), (3136, 0.24, 3.2), (4730, 0.16, 4.4), (6271, 0.12, 5.8), (8410, 0.06, 8.0)))) * (t >= before) * np.minimum(own / 0.004, 1)
    under = np.sin(2 * np.pi * 55 * t) * grows ** 3 * np.exp(-own * 3.4) * 0.55
    return swept * 0.75 + edge * 0.55 + under, before


def ember(seconds=2.0, **_):
    """Something that is wrong and glows: a low breath, and it crackles, far apart."""
    t = time(float(seconds))
    body = band(hiss(float(seconds)), 38, 130) * 2.2 * np.sin(np.pi * np.clip(t / float(seconds), 0, 1)) ** 0.8
    crackle = np.zeros_like(t)
    for at in rng.uniform(0.1, float(seconds) - 0.1, 9):
        i = int(at * RATE)
        crackle[i:i + 900] += band(hiss(900 / RATE), 1400, 6000) * np.exp(-np.arange(900) / 90) * rng.uniform(0.1, 0.35)
    return body * 0.55 + crackle * 0.5, 0.0


def metal(pitch=1.0, weight=1.0, **_):
    """A piece of brass that comes off: thread against thread, and it rings when it is free."""
    t = time(1.3)
    sound = np.zeros_like(t)
    for i, at in enumerate(np.linspace(0, 0.15, 6)):
        k = int(at * RATE)
        n = int(0.022 * RATE)
        sound[k:k + n] += band(hiss(n / RATE), 1500 * pitch, 5200 * pitch) * np.exp(-np.arange(n) / (0.0035 * RATE)) * (0.10 + 0.035 * i)
    own = np.maximum(t - 0.17, 0)
    for times, level, fall in ((1.0, 0.5, 7.5), (2.76, 0.42, 9.0), (5.40, 0.30, 12.0), (8.93, 0.16, 17.0)):
        sound += (t >= 0.17) * level * np.exp(-own * fall) * np.sin(2 * np.pi * 612 * pitch * times * own) * np.minimum(own / 0.0008, 1) * 0.42
    sound += (t >= 0.17) * ring(own, 180 * pitch, 40) * 0.30 * weight
    return sound, 0.17


def seat(weight=1.0, **_):
    """It closes: heavy, soft and right."""
    t = time(0.9)
    thud = glide(t, 62 + 70 * np.exp(-t * 34)) * np.exp(-t * 9.5) * 0.95 * weight
    click = band(hiss(0.9), 900, 4200) * np.exp(-t * 260) * 0.5
    brass = sum(level * ring(t, pitch, fall) for pitch, level, fall in ((742, 0.16, 16), (1980, 0.12, 22), (3310, 0.07, 30)))
    return thud + click + brass, 0.0


def crickets(seconds=4.0, **_):
    """The night outside. Two crickets, far away, that do not agree."""
    t = time(float(seconds))
    sound = np.zeros_like(t)
    for pitch, every, start, side in ((4310, 0.92, 0.10, 0.6), (4720, 1.13, 0.47, 0.4)):
        phase = (t - start) % every
        chirps = sum(np.exp(-((phase - at) / 0.011) ** 2) for at in (0.04, 0.085, 0.13, 0.175))
        sound += side * chirps * np.sin(2 * np.pi * pitch * t + 0.8 * np.sin(2 * np.pi * 27 * t))
    return sound * 0.5, 0.0


def night(seconds=4.0, **_):
    """The room itself when nothing is heard in it."""
    return band(hiss(float(seconds)), 60, 420, 0.9) * 0.5, 0.0


def swell(seconds=2.0, note=36, **_):
    """A low note that grows under the picture until its moment, and lets go."""
    before = float(seconds)
    t = time(before + 0.9)
    pitch = 440 * 2 ** ((float(note) - 69) / 12)
    grows = np.clip(t / before, 0, 1) ** 2.2 * np.exp(-np.maximum(t - before, 0) * 7)
    return sum(level * np.sin(2 * np.pi * pitch * times * t + i) for i, (times, level) in enumerate(((1, 0.8), (1.004, 0.5), (2, 0.28), (3.01, 0.10)))) * grows * 0.6, before


def strings(notes=(57, 64), seconds=6.0, bright=1500, **_):
    """Many bows that hold the same chord and do not quite agree: it comes slowly, and goes as slowly."""
    seconds = float(seconds)
    t = time(seconds + 2.2)
    sound = np.zeros_like(t)
    for note in notes:
        pitch = 440 * 2 ** ((float(note) - 69) / 12)
        for apart in (-5.5, -1.5, 2.0, 6.0):
            # Each bow has its own hand: a little out of tune, and that little is never still.
            hand = 2 ** ((apart + 2.2 * np.sin(2 * np.pi * rng.uniform(0.12, 0.31) * t + rng.uniform(0, 6.28)) + 1.6 * np.sin(2 * np.pi * rng.uniform(4.6, 5.6) * t + rng.uniform(0, 6.28))) / 1200)
            turn = 2 * np.pi * np.cumsum(pitch * hand) / RATE + rng.uniform(0, 6.28)
            sound += sum(np.sin(k * turn) / k ** 1.35 for k in range(1, 9) if pitch * k < 7000) * (0.85 + 0.15 * np.sin(2 * np.pi * rng.uniform(0.07, 0.2) * t + rng.uniform(0, 6.28)))
    grows = np.clip(t / min(1.6, seconds / 2), 0, 1) ** 1.4 * np.clip((seconds + 2.2 - t) / 2.6, 0, 1) ** 1.3
    return band(sound, 90, float(bright), 0.8) * grows * 0.10, 0.0


def tick(pitch=1.0, **_):
    """A tooth of brass that lets another one go by."""
    t = time(0.12)
    return band(hiss(0.12), 1800 * pitch, 7000 * pitch) * np.exp(-t * 330) * 0.5 + ring(t, 2350 * pitch, 95) * 0.22 + ring(t, 640 * pitch, 120) * 0.16, 0.0


def touch(**_):
    """A finger on glass."""
    t = time(0.22)
    return glide(t, 118 + 90 * np.exp(-t * 60)) * np.exp(-t * 34) * 0.7 + band(hiss(0.22), 700, 3000) * np.exp(-t * 420) * 0.35, 0.0


def plucked(pitch, seconds, soft):
    """One string of gut that is pulled and let go: what it was at the start goes round and round in it, a little duller each time."""
    long = max(2, int(round(RATE / pitch)))
    start = np.convolve(rng.uniform(-1, 1, long + 8), np.ones(9) / 9 if soft else np.ones(3) / 3, 'valid')[:long]
    start = np.pad(start, (0, long - len(start))) - start.mean()
    # It is pulled near its end, not in the middle: the harmonics that have a knot there are missing.
    start = start - np.roll(start, int(long * 0.17))
    rounds = int(seconds * RATE / long) + 1
    keep = 0.001 ** (1 / (pitch * min(seconds, 4.2 * (196 / pitch) ** 0.45)))
    out, last = np.empty((rounds, long)), start
    for i in range(rounds):
        out[i] = last
        last = keep * (0.52 * last + 0.48 * np.roll(last, 1))
    return out.ravel()[:int(seconds * RATE)]


def guitar(notes=(48, 55, 60, 64, 67), apart=0.028, seconds=2.6, soft=1, **_):
    """A guitar with gut strings: a thumb that goes over them, or one note alone."""
    seconds = float(seconds)
    sound = np.zeros(int((seconds + 0.5) * RATE))
    for i, note in enumerate(notes):
        one = plucked(440 * 2 ** ((float(note) - 69) / 12), seconds, float(soft) > 0)
        at = int(i * float(apart) * RATE)
        sound[at:at + len(one)] += one[:len(sound) - at] * (0.80 + 0.06 * i)
    # The box answers at the pitches it was built for.
    body = sum(band(sound, middle * 0.82, middle * 1.22) * level for middle, level in ((102, 0.9), (205, 0.8), (410, 0.35)))
    end = np.minimum((len(sound) / RATE - time(len(sound) / RATE)[:len(sound)]) / 0.3, 1)
    return (sound * 0.55 + body * 0.75) * end * 0.9, 0.0


def bell(note=60, seconds=5.0, **_):
    """A bell of bronze in a tower: what is struck, and the notes that stay in it, the lowest the longest."""
    t = time(float(seconds))
    pitch = 440 * 2 ** ((float(note) - 69) / 12)
    parts = ((0.5, 0.55, 0.42), (1.0, 0.75, 0.75), (1.183, 0.62, 0.95), (1.506, 0.34, 1.3), (2.0, 0.80, 1.5), (2.514, 0.26, 2.3), (2.662, 0.20, 2.6), (3.011, 0.30, 3.0), (4.166, 0.18, 4.4), (5.433, 0.10, 6.0))
    # Two that are almost the same make it beat, as every cast bell does.
    sound = sum(level * np.exp(-t * fall) * (np.sin(2 * np.pi * pitch * times * t) + 0.6 * np.sin(2 * np.pi * pitch * times * 1.0011 * t + 1)) for times, level, fall in parts)
    clapper = band(hiss(float(seconds)), 700, 5200) * np.exp(-t * 70) * 0.5
    end = np.minimum((float(seconds) - t) / 0.6, 1)
    return (np.minimum(t / 0.002, 1) * sound * 0.30 + clapper) * end, 0.0


def bird(seed=1, **_):
    """One of those that sing on the wires when the sun comes up."""
    own = np.random.default_rng(int(seed))
    t = time(1.3)
    sound, start = np.zeros_like(t), 0.02
    for _ in range(int(own.integers(3, 6))):
        long, low, high = own.uniform(0.055, 0.13), own.uniform(2700, 3600), own.uniform(3900, 5200)
        part = np.clip((t - start) / long, 0, 1)
        here = (t >= start) & (t < start + long)
        way = low + (high - low) * (part if own.random() < 0.6 else 1 - part) + 170 * np.sin(2 * np.pi * 38 * t)
        sound += here * np.sin(np.pi * part) ** 0.8 * np.sin(2 * np.pi * np.cumsum(np.where(here, way, 0)) / RATE)
        start += long + own.uniform(0.03, 0.10)
    return sound * 0.5, 0.0


def shutter(**_):
    """A photo is taken: it opens, and it closes."""
    t = time(0.25)
    sound = np.zeros_like(t)
    for at, level in ((0.0, 0.8), (0.062, 1.0)):
        own = np.maximum(t - at, 0)
        sound += (t >= at) * level * (band(hiss(0.25), 1600, 7200) * np.exp(-own * 190) * 0.8 + ring(own, 310, 95) * 0.28)
    return sound, 0.0


def switch(**_):
    """A bulb that somebody turns on: the switch, and the thread in it that warms."""
    t = time(0.8)
    click = band(hiss(0.8), 900, 5200) * np.exp(-t * 300) * 0.7 + ring(t, 520, 130) * 0.3
    thread = (ring(t, 2790, 8) * 0.045 + ring(t, 4180, 11) * 0.03) * np.minimum(t / 0.01, 1)
    return click + thread, 0.0


def buzz(times=2, **_):
    """A phone that has something to say, on a wooden table."""
    t = time(0.32 * int(times) + 0.1)
    here = ((t % 0.32) < 0.19) & (t < 0.32 * int(times))
    motor = np.tanh(2.4 * np.sin(2 * np.pi * 172 * t)) * 0.5 + 0.3 * np.sin(2 * np.pi * 344 * t)
    wood = band(hiss(len(t) / RATE), 300, 1900) * (np.sin(2 * np.pi * 172 * t) > 0.6) * 0.6
    smooth = np.convolve(here.astype(float), np.ones(480) / 480, 'same')
    return band(motor, 90, 1200) * smooth * 0.7 + wood[:len(t)] * smooth * 0.5, 0.0


PLAYERS = {name: globals()[name] for name in ('drip', 'marimba', 'roll', 'blade', 'ember', 'metal', 'seat', 'crickets', 'night', 'swell', 'strings', 'tick', 'touch', 'guitar', 'bell', 'bird', 'shutter', 'switch', 'buzz')}


# ---------------------------------------------------------------- the room and the desk

def room(seconds, bright, early):
    """What a room answers: a few walls first, then all of them at once."""
    t = time(seconds)
    sides = []
    for _ in range(2):
        tail = band(hiss(seconds), 140, bright) * np.exp(-t * 6.9 / seconds)
        tail[:int(0.012 * RATE)] *= np.linspace(0, 1, int(0.012 * RATE))
        walls = np.zeros_like(t)
        for _ in range(9):
            walls[int(rng.uniform(0.006, 0.048) * RATE)] += rng.uniform(-1, 1) * early
        sides.append(tail * 0.055 + walls * 0.35)
    return np.stack(sides)


def answered(dry, answer):
    many = 1 << int(np.ceil(np.log2(dry.shape[1] + answer.shape[1])))
    wet = np.fft.irfft(np.fft.rfft(dry, many) * np.fft.rfft(answer, many), many)
    return wet[:, :dry.shape[1]]


def loudness(sound):
    save('/dev/shm/measure.wav', sound)
    told = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', '/dev/shm/measure.wav', '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    # The last "I: -18.3 LUFS" of what ffmpeg says is the whole film. Try it: https://regex101.com/r/kY3tQn/1
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', told)[-1])


def held(sound, most):
    """Nothing over the top: it is turned down a moment before, and let go slowly."""
    over = np.maximum(np.abs(sound).max(0) / most, 1.0)
    ahead = int(0.004 * RATE)
    need = 1 / np.lib.stride_tricks.sliding_window_view(np.pad(over, (0, ahead), constant_values=1.0), ahead + 1).max(1)
    gain = np.empty_like(need)
    now, back = 1.0, np.exp(-1 / (0.12 * RATE))
    for i, wanted in enumerate(need):
        now = wanted if wanted < now else 1 - (1 - now) * back
        now = min(now, wanted)
        gain[i] = now
    return sound * np.convolve(np.pad(gain, (ahead // 2, ahead - ahead // 2), mode='edge'), np.ones(ahead + 1) / (ahead + 1), 'valid')


def save(name, sound):
    with wave.open(name, 'wb') as out:
        out.setnchannels(2)
        out.setsampwidth(2)
        out.setframerate(RATE)
        out.writeframes((np.clip(sound.T, -1, 1) * 32767 + rng.uniform(-0.5, 0.5, sound.T.shape)).astype('<i2').tobytes())


def played(cues, seconds):
    """All of them together, each in its place in the room."""
    many = int(seconds * RATE)
    dry, near, far = (np.zeros((2, many)) for _ in range(3))
    for cue in cues:
        sound, blow = PLAYERS[cue['play']](**{key: value for key, value in cue.items() if key not in ('at', 'play', 'loud', 'side', 'room', 'hall')})
        sound = sound * 10 ** (float(cue.get('loud', 0)) / 20)
        start = int(round((cue['at'] - blow) * RATE))
        if start < 0:
            sound, start = sound[-start:], 0
        sound = sound[:max(0, many - start)]
        turn = (float(cue.get('side', 0)) + 1) * np.pi / 4
        for bus, much in ((dry, 1.0), (near, float(cue.get('room', 0.5))), (far, float(cue.get('hall', 0.15)))):
            bus[:, start:start + len(sound)] += np.outer([np.cos(turn), np.sin(turn)], sound) * much
    return dry + answered(near, room(0.5, 5200, 1.0)) + answered(far, room(2.4, 3600, 0.3))


def main():
    told = json.load(open(sys.argv[1]))
    mixed = played(told['cues'], told['seconds'])
    many = mixed.shape[1]
    mixed *= np.minimum(1, (many - np.arange(many)) / (0.25 * RATE))
    mixed *= 0.5 / np.abs(mixed).max()
    for _ in range(3):
        mixed = held(mixed * 10 ** ((LOUD - loudness(mixed)) / 20), PEAK)
    save(sys.argv[2], mixed)
    print(f'sound: {loudness(mixed):.1f} LUFS, highest {20 * np.log10(np.abs(mixed).max()):.1f} dB')


if __name__ == '__main__':
    main()
