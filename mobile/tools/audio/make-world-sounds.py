"""The worlds' sounds (AX-D073; YavayaGo's added with AX-D077): a short ambience per world, played once
as it comes to the front of the home.

Unlike the interface sounds (make-sounds.py, synthesised here), these start as
ElevenLabs sound effects (eleven_text_to_sound_v3, made on the owner's paid
Creator plan, which grants commercial use). The prompts are below, so they can
be made again. This script cuts the busiest 3.4 s of each source, fades it
(quick in, long out), mixes it to mono, levels them all to one quiet loudness and
encodes it to AAC with ffmpeg.

  python3 -I tools/audio/make-world-sounds.py <folder of <id>.mp3> assets/audio/worlds [world ...]

Name worlds to remake only those; without names it remakes all of them.
"""
import json, os, subprocess, sys
import numpy as np

SR = 44100
SECONDS = 3.4
FADE_IN = 0.06
FADE_OUT = 1.1
WINDOW = 0.05
TARGET_RMS_DB = -25
PEAK_DB = -6
CLIP = 0.98

PROMPTS = {
    'mercadito': 'Busy outdoor Latin American street market ambience, distant murmur of voices in Spanish, light clatter of crates, soft and warm',
    'services': 'Small repair workshop, a ratchet screwdriver turning and a few gentle hammer taps on wood, close-mic',
    'community': 'Friendly neighbours chatting and laughing softly in a small town plaza, distant and warm',
    'sanctuary': 'Church bells ringing slowly in the distance across a quiet colonial town, soft reverb',
    'animals': 'Friendly dog giving two happy barks in a quiet backyard, birds far away',
    'work': 'Distant construction site, steady hammering and a cement mixer turning, soft',
    'violeta': 'Soft glass wind chimes in a gentle breeze, calm and warm',
    'hogar': 'Cozy home kitchen, a kettle starting to simmer and a wooden spoon tapping a clay pot',
    'movilidad': 'City bus pulling away with a soft engine rumble and an air brake hiss, distant traffic',
    'yavayago': 'A retro single-cylinder motorcycle rolling past at an easy, friendly speed: a warm low engine thrum that rises and fades, one soft gear change, quiet street ambience, no horn',
    'salud': 'Gentle creek flowing over stones, calm, a few soft birds far away',
    'aprender': 'School courtyard, a short school bell in the distance, then children chatting softly',
    'negocios': 'Old brass cash register drawer opening with a bright bell ding, coins dropping on a wooden counter',
    'campo': 'Countryside morning, birds singing and a distant rooster crowing, gentle breeze',
    'barrio': 'Lively neighbourhood street in the afternoon, children playing in the distance, a bicycle bell ringing twice',
    'diaspora': 'Airplane passing high overhead in a calm open sky, distant soft roar fading',
}


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def busiest(x):
    """Start of the SECONDS-long stretch with the most sound in it that never clips."""
    n = int(SR * SECONDS)
    if len(x) <= n:
        return 0
    hop = int(SR * WINDOW)
    rms = np.sqrt(np.convolve(x * x, np.ones(hop) / hop, mode='valid'))[::hop]
    span = n // hop
    best, start = -1.0, 0
    for k in range(0, len(rms) - span):
        seg = x[k * hop:k * hop + n]
        if np.max(np.abs(seg)) >= CLIP:
            continue
        energy = float(np.mean(rms[k:k + span]))
        if energy > best:
            best, start = energy, k * hop
    return start


def shape(x):
    n = min(len(x), int(SR * SECONDS))
    seg = x[busiest(x):][:n].astype(np.float64)
    a, r = int(SR * FADE_IN), int(SR * min(FADE_OUT, n / SR / 2))
    seg[:a] *= np.linspace(0, 1, a) ** 2
    seg[-r:] *= np.linspace(1, 0, r) ** 2
    return seg


def level(seg):
    """One loudness for all (RMS; ffmpeg's loudnorm misjudges clips this short), peaks rounded off, never clipped."""
    rms = np.sqrt(np.mean(seg * seg))
    seg = seg * 10 ** (TARGET_RMS_DB / 20) / max(rms, 1e-9)
    peak = 10 ** (PEAK_DB / 20)
    return peak * np.tanh(seg / peak)


def encode(seg, out):
    pcm = level(seg).astype(np.float32).tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-',
                    '-c:a', 'aac', '-b:a', '64k', out], input=pcm, check=True)


def main():
    src, out = sys.argv[1], sys.argv[2]
    only = sys.argv[3:] or list(PROMPTS)
    os.makedirs(out, exist_ok=True)
    made = {}
    for world in only:
        seg = shape(decode(os.path.join(src, f'{world}.mp3')))
        path = os.path.join(out, f'{world}.m4a')
        encode(seg, path)
        made[world] = {'seconds': round(len(seg) / SR, 2), 'bytes': os.path.getsize(path)}
    print(json.dumps(made, indent=1))


if __name__ == '__main__':
    main()
