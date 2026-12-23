#!/usr/bin/env python3
"""Keeps the best take of each line: choose.py <lines.json> <takes-dir> <out-dir>

Nobody here can hear, so three listeners do: one writes down what was said (it has to be the line, word for word), one tells people
apart by their voice (it has to be Elena), and the first one again says where the weight of each word falls ("vendés", not
"vendes"). What is left is taste: a pace like hers, a voice that moves, and no breath cut off. Each line is saved as
<out-dir>/<id>.wav (48 kHz, trimmed) and <out-dir>/said.json says when each of its words is heard.

  pip install faster-whisper librosa soundfile, on top of what say.py needs
"""
import difflib
import json
import os
import re
import sys

import librosa
import numpy as np
import soundfile
import torch
from faster_whisper import WhisperModel
from faster_whisper.tokenizer import Tokenizer
from qwen_tts import Qwen3TTSModel

HERE = os.path.dirname(os.path.abspath(__file__))
PLAIN = str.maketrans('áéíóú', 'aeiou')
# How many words a minute she says in the recording that was chosen.
PACE = 137


def words(text):
    """The words of a text and nothing else. Try it: https://regex101.com/r/kq0Xb1/1 ("¿Qué necesitás?" gives "qué", "necesitás")."""
    return re.findall(r'[\wáéíóúñü]+', text.lower())


class Listener:
    def __init__(self):
        self.model = WhisperModel('large-v3-turbo', device='cpu', compute_type='int8', cpu_threads=4)
        self.letters = Tokenizer(self.model.hf_tokenizer, True, task='transcribe', language='es')

    def hears(self, sound):
        told, _ = self.model.transcribe(sound, language='es', word_timestamps=True, condition_on_previous_text=False, initial_prompt='En Yavaya vos vendés, comprás, usás y aprendés.')
        return [word for part in told for word in part.words]

    def weigh(self, sound, text):
        """How well the sound fits the way the text is written: higher is better."""
        picture = self.model.feature_extractor(sound)[:, :3000]
        picture = np.pad(picture, ((0, 0), (0, 3000 - picture.shape[1])), constant_values=picture.min())
        inside = self.model.encode(picture)

        def score(written):
            told = self.model.model.align(inside, self.letters.sot_sequence, [self.letters.encode(' ' + written)], [3000], median_filter_width=7)[0]
            return float(np.sum(np.log(np.array(told.text_token_probs) + 1e-9)))
        ends = [word for word in dict.fromkeys(re.findall(r'\b\w+[áéí]s?\b', text)) if len(word) > 3 and word.lower() not in ('allá', 'aquí', 'así', 'está', 'inglés')]
        whole = score(text)
        return {word: round(whole - score(text.replace(word, word.translate(PLAIN))), 1) for word in ends}


class Faces:
    """Knows people by their voice."""

    def __init__(self):
        self.model = Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-1.7B-Base', device_map='cpu', dtype=torch.bfloat16)
        self.elena = self.of(os.path.join(HERE, 'elena.flac'))

    def of(self, file):
        face = self.model.create_voice_clone_prompt(ref_audio=file, x_vector_only_mode=True)[0].ref_spk_embedding.float().flatten()
        return face / face.norm()

    def like(self, file):
        return float(self.of(file) @ self.elena)


def lined_up(text, heard):
    """Each word of the line with when it is heard. What the listener wrote differently takes the time of what is around it."""
    ours, theirs = re.findall(r'\S+', text), [''.join(words(word.word)) for word in heard]
    plain = [''.join(words(word)).translate(PLAIN) for word in ours]
    times = [None] * len(ours)
    for a, b, many in difflib.SequenceMatcher(None, plain, [word.translate(PLAIN) for word in theirs], autojunk=False).get_matching_blocks():
        for k in range(many):
            times[a + k] = (heard[b + k].start, heard[b + k].end)
    for i, time in enumerate(times):
        if time is None:
            before = next((times[k][1] for k in range(i - 1, -1, -1) if times[k]), 0.0)
            after = next((times[k][0] for k in range(i + 1, len(times)) if times[k]), before + 0.4)
            times[i] = (before, max(before + 0.05, after))
    return [{'word': word, 'at': round(float(start), 3), 'until': round(float(end), 3)} for word, (start, end) in zip(ours, times)]


def main():
    lines, takes, out = json.load(open(sys.argv[1], encoding='utf8')), sys.argv[2], sys.argv[3]
    os.makedirs(out, exist_ok=True)
    listener, faces = Listener(), Faces()
    told = os.path.join(out, 'said.json')
    said = json.load(open(told, encoding='utf8')) if os.path.exists(told) else {}
    for line in lines:
        best = None
        for file in sorted(f for f in os.listdir(takes) if f.startswith(line['id'] + '-')):
            path = os.path.join(takes, file)
            sound, rate = librosa.load(path, sr=16000)
            _, (first, last) = librosa.effects.trim(sound, top_db=38)
            heard = listener.hears(sound)
            right = difflib.SequenceMatcher(None, [w.translate(PLAIN) for w in words(line['text'])], [w.translate(PLAIN) for part in heard for w in words(part.word)]).ratio()
            weights = listener.weigh(sound, line['text'])
            like = faces.like(path)
            pitch, loud = librosa.yin(sound, fmin=90, fmax=420, sr=rate), librosa.feature.rms(y=sound)[0]
            many = min(len(pitch), len(loud))
            voiced = pitch[:many][loud[:many] > loud.max() * 0.15]
            moves = float(np.percentile(voiced, 90) - np.percentile(voiced, 10))
            pace = len(words(line['text'])) / ((last - first) / rate) * 60
            wrong = sum(1 for value in weights.values() if value < -1.5)
            mark = 10 * right - 1.2 * wrong + 30 * (like - 0.97) - abs(np.log(pace / PACE)) * 2.2 - abs(moves - 60) / 90
            print(f"{file[:-4]}  {right:.2f} right, {like:.3f} her, {pace:3.0f} words a minute, moves {moves:3.0f} Hz, weight {weights} -> {mark:.2f}", flush=True)
            if best is None or mark > best[0]:
                best = (mark, path, first / rate, last / rate, heard, right)
        mark, path, first, last, heard, right = best
        sound, rate = librosa.load(path, sr=48000)
        first, last = max(0.0, first - 0.06), min(len(sound) / rate, last + 0.22)
        piece = sound[int(first * rate):int(last * rate)].copy()
        edge = int(0.012 * rate)
        piece[:edge] *= np.linspace(0, 1, edge)
        piece[-4 * edge:] *= np.linspace(1, 0, 4 * edge)
        soundfile.write(os.path.join(out, line['id'] + '.wav'), piece, rate)
        timed = lined_up(line['text'], heard)
        said[line['id']] = {'text': line['text'], 'take': os.path.basename(path), 'right': round(right, 2), 'seconds': round(len(piece) / rate, 3), 'words': [{**word, 'at': round(max(0, word['at'] - first), 3), 'until': round(word['until'] - first, 3)} for word in timed]}
        json.dump(said, open(told, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
        print(f"  kept {os.path.basename(path)}: {said[line['id']]['seconds']} s", flush=True)


main()
