"""How much each word tells of somebody's body (writing/care.ts). First the model, which understands whole sentences, learns it from
what we wrote and says it of the 300,000; then one number for each word learns to say the same by adding up. A minute or two."""
import json
import re
import sys
from pathlib import Path

import numpy as np
import torch

from ear import listen, sound, words_of
from teach import Model

torch.manual_seed(2)
np.random.seed(2)
work = Path(sys.argv[1])
ours = json.loads((work / 'ours.json').read_text())
lists = ours['words']


# The lines of care-words.ts, read as writing/hear.ts reads them: "_" right after, " " up to two words between, "*" any ending.
def line(text):
    return [(sound(w.replace('*', '')), w.endswith('*'), i > 0) for group in text.split(' ') for i, w in enumerate(group.split('_'))]


LINES = {name: [line(x) for x in lists[name]] for name in ('ANYWAY', 'ILL', 'BODY_PARTS', 'WRONG', 'ELSEWHERE', 'UNWELL')}
is_ = lambda token, word: token == word[0] or (word[1] and token.startswith(word[0]))


def says(said, words):
    for start, first in enumerate(said):
        if not is_(first, words[0]):
            continue
        place, good = start, True
        for word in words[1:]:
            here = said[place + 1:place + 2 + (0 if word[2] else 2)]
            found = next((k for k, token in enumerate(here) if is_(token, word)), None)
            if found is None:
                good = False
                break
            place += found + 1
        if good:
            return True
    return False


def told(text):
    said = listen(text)
    has = {name: any(says(said, words) for words in all_) for name, all_ in LINES.items()}
    return [has['ANYWAY'], has['ILL'], has['BODY_PARTS'], has['WRONG'], has['BODY_PARTS'] and has['WRONG'], has['ELSEWHERE'], has['UNWELL']]


def fit(rows, yes, weight, keep_small, steps):
    """Yes or no by a straight line, with as little as possible in each number."""
    w, b = torch.zeros(rows.shape[1], requires_grad=True), torch.zeros(1, requires_grad=True)
    learn = torch.optim.LBFGS([w, b], max_iter=steps, line_search_fn='strong_wolfe')

    def loss():
        learn.zero_grad()
        out = (torch.nn.functional.binary_cross_entropy_with_logits(rows @ w + b, yes, reduction='none') * weight).sum() / weight.sum() + keep_small * (w @ w)
        out.backward()
        return out
    learn.step(loss)
    return w.detach(), float(b.detach())


# 1. The model learns it from what we wrote.
rows = json.loads((work / 'corpus.json').read_text())
source, teacher = np.array([s for s, _, _ in rows]), np.load(work / 'teacher.npy', mmap_mode='r')
whole = np.where(np.isin(source, ['tatoeba', 'oasst', 'massive', 'more']))[0]
middle = np.array(teacher[np.random.choice(whole, 40_000, replace=False)], np.float32).mean(0)
out_of = lambda phrases: [p for p in phrases if ' '.join(listen(p)) not in {' '.join(listen(e)) for e in ours['exams']}]
ill = out_of(ours['phrases']['health'] + lists['TELLING'])
not_ill = out_of([p for text in Path('care-phrases.txt').read_text().splitlines() if not text.startswith('#') for p in text.split('|') if p.strip()])
hers = [p for what, all_ in ours['phrases'].items() if what not in ours['care'] for p in all_] + ours['titles'] + ours['asks']
model = Model(work / 'model')
yes, no, other = (model(x) - middle for x in (ill, not_ill, hers))
any_ = np.array(teacher[np.random.choice(whole, 20_000, replace=False)], np.float32) - middle


def judge(negatives):
    x = np.concatenate([yes] + negatives)
    size = x.std(0).mean()
    w, b = fit(torch.tensor(x / size), torch.tensor(np.r_[np.ones(len(yes)), np.zeros(len(x) - len(yes))], dtype=torch.float32),
               torch.tensor(np.r_[np.full(len(yes), 0.5 / len(yes)), np.full(len(x) - len(yes), 0.5 / (len(x) - len(yes)))], dtype=torch.float32), 3e-4, 600)
    return w.numpy() / size, b


w, b = judge([other, no, no, no, no])
far = any_[any_ @ w + b < np.quantile(any_ @ w + b, 0.93)]
w, b = judge([other, no, no, no, no, far])
said = np.concatenate([(np.array(teacher[a:a + 50_000], np.float32) - middle) @ w + b for a in range(0, len(teacher), 50_000)])

# 2. The words learn it from the model, only where it is sure, and from us.
SURE, OF_THE_MODEL = 4.0, 0.3
surely, surely_not = whole[said[whole] > SURE], np.random.choice(whole[said[whole] < -SURE], 60_000, replace=False)
texts = [rows[i][1] for i in surely] + [rows[i][1] for i in surely_not] + ill + not_ill + hers
answers = np.r_[np.ones(len(surely)), np.zeros(len(surely_not)), np.ones(len(ill)), np.zeros(len(not_ill) + len(hers))]
weight = np.r_[np.full(len(surely), OF_THE_MODEL * len(ill) / len(surely)), np.full(len(surely_not), OF_THE_MODEL * len(ill) / len(surely_not)),
               np.ones(len(ill) + len(not_ill)), np.full(len(hers), 0.7 * len(ill) / len(hers))]
student = np.load(work / 'student.npz')
words, table = [str(x) for x in student['words']], student['W'].astype(np.float32)
table /= np.linalg.norm(table, axis=1).mean()
at = {x: i for i, x in enumerate(words)}
ids = [[at[x] for x in words_of(t) if x in at] for t in texts]
flat = torch.tensor(np.concatenate([i for i in ids if i]).astype(np.int64))
offsets = torch.tensor(np.concatenate([[0], np.cumsum([len(i) for i in ids])[:-1]]))
flags, target, weight = torch.tensor(np.array([told(t) for t in texts], np.float32)), torch.tensor(answers, dtype=torch.float32), torch.tensor(weight / weight.mean(), dtype=torch.float32)
vectors = torch.tensor(table)
where, own, add, start = (torch.zeros(n, requires_grad=True) for n in (table.shape[1], len(words), flags.shape[1], 1))
learn = torch.optim.LBFGS([where, own, add, start], max_iter=300, line_search_fn='strong_wolfe')


def loss():
    learn.zero_grad()
    each = vectors @ where + own
    score = torch.nn.functional.embedding_bag(flat, each[:, None], offsets, mode='sum')[:, 0] + flags @ add + start
    out = (torch.nn.functional.binary_cross_entropy_with_logits(score, target, reduction='none') * weight).mean() + 3e-4 * (3 * (where @ where) + 30 * (own @ own) + add @ add)
    out.backward()
    return out


learn.step(loss)
np.savez(work / 'care.npz', h=(vectors @ where + own).detach().numpy(), words=np.array(words))
names = ['ANYWAY', 'ILL', 'BODY_PARTS', 'WRONG', 'both', 'ELSEWHERE', 'UNWELL']
print('for writing/care.ts:', {n: round(float(v), 2) for n, v in zip(names, add.detach())}, 'START', round(float(start.detach()), 2))
