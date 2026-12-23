#!/usr/bin/env python3
"""Elena says the lines of a film: say.py <lines.json> <out-dir> [takes]

`lines.json` is [{"id": "1-01", "text": "…", "say": "…"}]; `say` is how a line is spelled for her when that differs. Each line is
said several times (<out-dir>/<id>-<take>.wav); choose.py keeps the best take. One that is there already is not said again.

Elena is a voice made up for Yavaya: nobody's (Qwen3-TTS VoiceDesign, seed 7). `elena.flac` is the recording the owner chose on 23
December 2026, and ELENA are its words: from them she says everything else, always in the same voice. The model runs on this machine,
without a card; about 4 seconds for each second of voice. Both models are free for any use (Apache 2.0).

  pip install torch torchaudio --index-url https://download.pytorch.org/whl/cpu && pip install qwen-tts
"""
import json
import os
import sys
import time

import soundfile
import torch
from qwen_tts import Qwen3TTSModel

HERE = os.path.dirname(os.path.abspath(__file__))
ELENA = ('Imaginá un lugar donde cabe toda Centroamérica. Donde vendés lo que ya no usás, '
         'aprendés a arreglar la llave que gotea, y alguien se acuerda de vos cada mañana. '
         'Ese lugar se llama Yavaya. Y hoy te lo voy a mostrar.')


def main():
    lines, out = json.load(open(sys.argv[1], encoding='utf8')), sys.argv[2]
    takes = int(sys.argv[3]) if len(sys.argv) > 3 else 4
    os.makedirs(out, exist_ok=True)
    model = Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-1.7B-Base', device_map='cpu', dtype=torch.bfloat16)
    elena = model.create_voice_clone_prompt(ref_audio=os.path.join(HERE, 'elena.flac'), ref_text=ELENA)
    for line in lines:
        files = [os.path.join(out, f"{line['id']}-{take}.wav") for take in range(takes)]
        if all(os.path.exists(file) for file in files):
            continue
        began = time.time()
        torch.manual_seed(1000 + sum(map(ord, line['id'])))
        said, rate = model.generate_voice_clone(text=[line.get('say', line['text'])] * takes, language=['Spanish'] * takes, voice_clone_prompt=elena * takes)
        for file, sound in zip(files, said):
            soundfile.write(file, sound, rate)
        print(line['id'], [round(len(sound) / rate, 1) for sound in said], f's in {time.time() - began:.0f} s', flush=True)


main()
