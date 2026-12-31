"""The table learns to point where the model points, by only adding up its words. About three minutes."""
import collections
import json
import math
import sys
from pathlib import Path

import numpy as np
import torch

from ear import words_of

SIZE, EPOCHS, BATCH, FIRST, FAST = 192, 8, 1_024, 512, 0.004
# How much each kind of text counts. What people say to us counts most.
COUNTS = {'own': 3.0, 'massive': 1.0, 'oasst': 1.0, 'more': 1.0, 'tatoeba': 0.7, 'ours': 1.0, 'word': 0.5, 'word2': 0.4}
torch.manual_seed(3)
np.random.seed(3)
work = Path(sys.argv[1])
rows = json.loads((work / 'corpus.json').read_text())
teacher = np.load(work / 'teacher.npy').astype(np.float32)
source = np.array([s for s, _, _ in rows])

# The model points nearly everywhere in the same direction: that is taken out, and of the 768 numbers the 192 that tell most stay.
sentences = np.where(~np.isin(source, ['word', 'word2', 'ours']))[0]
middle = teacher[sentences].mean(0)
some = teacher[np.random.choice(sentences, 60_000, replace=False)] - middle
values, vectors = np.linalg.eigh(some.T @ some / len(some))
order = np.argsort(-values)[:SIZE]
to_small = vectors[:, order] / np.power(values[order], 0.25)[None]
unit = lambda x: x / (np.linalg.norm(x, axis=1, keepdims=True) + 1e-9)
wanted = unit((teacher - middle) @ to_small).astype(np.float32)
del teacher

texts = [words_of(t) for _, t, _ in rows]
count = collections.Counter(w for t in texts for w in t)
words = [w for w, n in count.items() if n >= 3]
at = {w: i for i, w in enumerate(words)}
ids = [[at[w] for w in t if w in at] for t in texts]
use = np.array([i for i, t in enumerate(ids) if t])
flat, lengths = np.concatenate([ids[i] for i in use]).astype(np.int64), np.array([len(ids[i]) for i in use])
starts = np.concatenate([[0], np.cumsum(lengths)[:-1]])
target, weight = torch.tensor(wanted[use]), torch.tensor([COUNTS[s] for s in source[use]], dtype=torch.float32)

# Each word begins where the model points for it alone; the more it is said, the less it says.
begin, total = np.random.randn(len(words), SIZE).astype(np.float32) * 0.02, sum(count.values())
alone = {}
for kind in ('ours', 'word'):
    for i in np.where(source == kind)[0]:
        if len(ids[i]) == 1:
            alone.setdefault(ids[i][0], i)
for word, i in alone.items():
    begin[word] = wanted[i] * min(1.0, 0.25 + 0.09 * math.log(total / count[words[word]]))
table = torch.nn.EmbeddingBag(len(words), SIZE, mode='sum', _weight=torch.tensor(begin))
learn = torch.optim.Adam(table.parameters(), lr=FAST)
steps, step = EPOCHS * (len(use) // BATCH), 0
for epoch in range(EPOCHS):
    mixed, lost = np.random.permutation(len(use)), 0.0
    for a in range(0, len(use) - BATCH + 1, BATCH):
        some = mixed[a:a + BATCH]
        n = lengths[some]
        words_here = torch.from_numpy(np.concatenate([flat[s:s + k] for s, k in zip(starts[some], n)]))
        offsets = torch.from_numpy(np.concatenate([[0], np.cumsum(n)[:-1]]))
        learn.param_groups[0]['lr'] = FAST * 0.5 * (1 + math.cos(math.pi * step / steps)) + 1e-5
        y, w = target[some], weight[some]
        s = torch.nn.functional.normalize(table(words_here, offsets), dim=1)
        loss = ((1 - (s * y).sum(1)) * w).sum() / w.sum()
        # And who is near whom, as the model sees it.
        same = torch.eye(FIRST, BATCH).bool()
        theirs, mine = (y[:FIRST] @ y.T / 0.07).masked_fill(same, -1e9), (s[:FIRST] @ s.T / 0.07).masked_fill(same, -1e9)
        loss = loss + 0.5 * torch.nn.functional.kl_div(torch.log_softmax(mine, 1), torch.softmax(theirs, 1), reduction='batchmean')
        learn.zero_grad()
        loss.backward()
        learn.step()
        lost += float(loss.detach())
        step += 1
    print('epoch', epoch, round(lost / (len(use) // BATCH), 4), flush=True)
np.savez(work / 'student.npz', W=table.weight.detach().numpy(), words=np.array(words), count=np.array([count[w] for w in words]))
