"""The pool of light of each place, cut to its own box: what a page lays over the picture, tinted, when somebody chooses that place.
`python lights.py <folder with place-0 …> <out/lights>`"""
import sys, os, glob, json, numpy as np
import look
from PIL import Image
RUN, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True); c = look.Clean(); boxes = {}
for t in glob.glob(f'{RUN}/place-*/boxes-*.txt'):
    for line in open(t):
        if line.startswith('BOX'): _, k, *b = line.split(); boxes[k] = [float(x) for x in b]
for k, (x0, x1, y0, y1) in sorted(boxes.items()):
    p = glob.glob(f'{RUN}/place-*/place-{k}.exr')[0]; L = look.layers(p); names = [n for n in L if n.startswith('Combined')]
    al, no = L.get('Denoising Albedo'), L.get('Denoising Normal')
    x = L['Combined']; x = c.run(np.clip(x, 0, 200), None if al is None else c.run(np.clip(al, 0, 1), hdr=False), no).max(-1); print(k, x.shape, names, 'max', round(float(x.max()), 2), 'p99', round(float(np.percentile(x, 99)), 3)); np.save(f'{OUT}/{k}.npy', x.astype(np.float32))
json.dump(boxes, open(f'{OUT}/boxes.json', 'w'))
