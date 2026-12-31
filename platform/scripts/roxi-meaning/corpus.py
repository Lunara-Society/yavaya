"""What the model reads: everyday Spanish, and each word by itself. Leaves out every question of the exams.

In the folder, before this:
  spa.tsv.bz2      https://downloads.tatoeba.org/exports/per_language/spa/spa_sentences.tsv.bz2       CC BY 2.0 FR
  oasst.jsonl.gz   https://huggingface.co/datasets/OpenAssistant/oasst2 (2023-11-05_oasst2_ready.messages.jsonl.gz)   Apache 2.0
  massive.tgz      https://amazon-massive-nlu-dataset.s3.amazonaws.com/amazon-massive-dataset-1.1.tar.gz   CC BY 4.0
  model/           model_quantized.onnx and tokenizer.json of https://huggingface.co/Xenova/multilingual-e5-base   MIT
"""
import bz2
import collections
import gzip
import json
import random
import re
import sys
import tarfile
from pathlib import Path

from wordfreq import top_n_list

from ear import listen

work = Path(sys.argv[1])
random.seed(7)
ours = json.loads((work / 'ours.json').read_text())
norm = lambda text: ' '.join(listen(text))
kept_out = {norm(text) for text in ours['exams']}
out, seen = [], set()


def add(source, texts):
    before = len(out)
    for text in texts:
        text = ' '.join(text.split())
        key = norm(text)
        if key and key not in kept_out and (source, key) not in seen and len(text) <= 180:
            seen.add((source, key))
            out.append((source, text))
    print(source, len(out) - before)


add('own', [phrase for all_ in ours['phrases'].values() for phrase in all_] + ours['titles'] + ours['asks'])
massive = tarfile.open(work / 'massive.tgz')
spanish = next(name for name in massive.getnames() if 'es-ES' in name)
add('massive', [json.loads(line)['utt'] for line in massive.extractfile(spanish).read().decode().splitlines()])
SENTENCE = re.compile(r'(?<=[.?!:;])\s+|\n+')
asked = [part.strip(' -*•#\t') for line in gzip.open(work / 'oasst.jsonl.gz', 'rt') for m in [json.loads(line)] if m['lang'] == 'es' for part in SENTENCE.split(m['text'])]
asked = [part for part in asked if 3 <= len(part.split()) <= 26]
said = [line.split('\t')[2].strip() for line in bz2.open(work / 'spa.tsv.bz2', 'rt')]
said = [text for text in said if 3 <= len(text.split()) <= 22]
random.shuffle(asked)
random.shuffle(said)
add('oasst', asked[:130_000])
add('tatoeba', said[:170_000])

common = [w for w in top_n_list('es', 60_000) if re.fullmatch(r'[a-záéíóúüñ]{3,}', w)]
# More sentences, only for the words that were hardly in those: what is met twice is badly learned.
count = collections.Counter(w for _, text in out for w in set(listen(text)))
good = {listen(w)[0] for w in common}
rare = []
for text in asked[130_000:] + said[170_000:]:
    few = [w for w in set(listen(text)) if w in good and count[w] < 25]
    if few and len(rare) < 62_000:
        rare.append(text)
        count.update(set(listen(text)))
add('more', rare)

random.shuffle(common[3_000:])
add('word', common[:45_000])
FRAMES = ['necesito {}', 'mi {}', '{} en mi casa', 'cómo {}', 'quiero {}', 'qué hago con {}', 'un problema con {}', '{} para vender']
add('word2', [random.choice(FRAMES).format(w) for w in common[:36_000]])
# The words of our countries: the model is told what they mean, and the table learns it for the word itself.
taught = []
for line in Path('ours.txt').read_text().splitlines():
    word, means = line.strip().split('|')
    first = re.split(r'[;,]', means)[0].strip()
    taught += [(word, means), (f'mi {word}', f'mi {first}'), (f'necesito {word}', f'necesito {first}'), (f'el {word} de la casa', f'{first} de la casa'), (f'cómo {word}', f'cómo {first}')]
known = {listen(word)[0] for word, _ in taught if ' ' not in word}
out = [(s, t) for s, t in out if not (s in ('word', 'word2') and known & set(listen(t)))]
# (where from, what the table reads, what the model reads)
rows = [(s, t, t) for s, t in out] + [('ours', a, b) for a, b in taught] * 2
(work / 'corpus.json').write_text(json.dumps(rows, ensure_ascii=False))
print('all', len(rows))
