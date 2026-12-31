"""Writes the table that src/server/domains/roxi/writing/meaning.ts reads: small numbers, the words from the most said to the least."""
import re
import struct
import sys
from pathlib import Path

import numpy as np
from wordfreq import top_n_list

from ear import sound

work, out = Path(sys.argv[1]), Path(sys.argv[2])
student, care = np.load(work / 'student.npz'), np.load(work / 'care.npz')
words, count = [str(w) for w in student['words']], student['count']
assert [str(w) for w in care['words']] == words
LETTERS = r'[a-záéíóúüñ]{2,}'
real = {sound(w) for w in top_n_list('es', 60_000) if re.fullmatch(LETTERS, w)} | {sound(w) for w in top_n_list('en', 4_000)}
real |= {sound(line.split('|')[0]) for line in Path('ours.txt').read_text().splitlines()}
# A word that hardly anybody said and that is in no list is somebody's name or a slip.
keep = [i for i in np.argsort(-count, kind='stable') if (count[i] >= 6 or words[i] in real) and re.fullmatch('[a-z]{1,24}', words[i])]
table, body = student['W'].astype(np.float32)[keep], care['h'].astype(np.float32)[keep]
loud = np.maximum(np.abs(table).max(1) / 127, 1e-9)
most = float(np.abs(body).max() / 127)
names = '\n'.join(words[i] for i in keep).encode()
out.write_bytes(b'RXM2' + struct.pack('<III', len(keep), table.shape[1], len(names)) + names + loud.astype('<f4').tobytes()
                + np.round(table / loud[:, None]).astype(np.int8).tobytes() + struct.pack('<f', most) + np.round(body / most).astype(np.int8).tobytes())
print(len(keep), 'words', table.shape[1], 'numbers', out.stat().st_size, 'bytes')
