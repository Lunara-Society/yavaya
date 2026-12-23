"""The sound of a told film: Elena, and under her the marimba and the night.
  python mix.py <film> <set> <out.wav>

`set` holds said.json and voice/<line>.wav. What plays under her is the film's own list of cues, in sound.py's words. While she speaks
the music goes down, and comes back when she is quiet; the sounds of things (`over`) stay as they are, for they are what is seen."""
import importlib
import os
import subprocess
import sys
import wave

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, '..'), HERE, os.path.join(HERE, 'films')]
import numpy as np

from sound import LOUD, PEAK, RATE, held, loudness, played, save

# How she is brought close: the rumble out, a little warmth, a little edge, and her quiet words raised to the others.
CLOSE = 'highpass=f=70,equalizer=f=180:t=q:w=1:g=1.5,equalizer=f=3500:t=q:w=1.2:g=1.2,acompressor=threshold=-22dB:ratio=2.2:attack=12:release=160'
VOICE, MUSIC, THINGS = -16.0, -21.5, -25.0
UNDER_DB, BEFORE_S, DOWN_S, UP_S = -8.0, 0.18, 0.22, 0.9


def heard(file):
    with wave.open(file) as sound:
        return np.frombuffer(sound.readframes(sound.getnframes()), '<i2').astype(float).reshape(-1, sound.getnchannels()).mean(1) / 32768


def brought_close(sound):
    save('/dev/shm/far.wav', np.stack([sound, sound]))
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '/dev/shm/far.wav', '-af', CLOSE, '-ar', str(RATE), '-ac', '2', '-c:a', 'pcm_s16le', '/dev/shm/close.wav'], check=True)
    return heard('/dev/shm/close.wav')


def at_level(sound, level):
    return sound * 10 ** ((level - loudness(sound)) / 20)


def under(voice, seconds):
    """How much of the music is left at each moment."""
    step = RATE // 100
    speaking = np.zeros(int(seconds * 100) + 1)
    for line in voice.order:
        for word in voice.said[line]['words']:
            a, b = (voice.start[line] + word[key] for key in ('at', 'until'))
            speaking[max(0, int((a - BEFORE_S) * 100)):int((b + 0.12) * 100)] = 1
    now, level = 0.0, np.empty_like(speaking)
    for i, wanted in enumerate(speaking):
        now += (wanted - now) * (1 - np.exp(-0.01 / ((DOWN_S if wanted > now else UP_S) / 3)))
        level[i] = now
    whole = np.interp(np.arange(int(seconds * RATE)) / step, np.arange(len(level)), level)
    return 10 ** (UNDER_DB * whole / 20)


def main():
    name, folder, out = sys.argv[1:4]
    film = importlib.import_module(name).film(folder)
    many = int(film.seconds * RATE)
    voice = np.zeros(many)
    for line in film.voice.order:
        own, start = heard(os.path.join(folder, 'voice', f'{line}.wav')), int(film.voice.start[line] * RATE)
        voice[start:start + len(own)] += own[:many - start]
    voice = brought_close(voice)[:many]
    voice = np.pad(voice, (0, many - len(voice)))
    voice = at_level(np.stack([voice, voice]), VOICE)
    music, things = (played([cue for cue in film.cues if bool(cue.get('over')) == over], film.seconds) for over in (False, True))
    music, things = at_level(music, MUSIC) * under(film.voice, film.seconds), at_level(things, THINGS)
    mixed = voice + music + things
    mixed *= np.minimum(1, (many - np.arange(many)) / (0.8 * RATE))
    for _ in range(3):
        mixed = held(mixed * 10 ** ((LOUD - loudness(mixed)) / 20), PEAK)
    save(out, mixed)
    print(f'sound: {loudness(mixed):.1f} LUFS, highest {20 * np.log10(np.abs(mixed).max()):.1f} dB; she is at {loudness(voice):.1f}, the music at {loudness(music):.1f}, the things at {loudness(things):.1f}')


main()
