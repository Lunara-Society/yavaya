"""The twenty pieces of the city, joined as they came: every layer by itself, before anything is cleaned or weighed.
`python join.py <folder with tile-0 … tile-19> city.npz`"""
import sys, glob, os, numpy as np
import look
RUN = sys.argv[1]; NX, NY = 5, 4
def tile(i):
    f = glob.glob(f'{RUN}/tile-{i}/*.exr'); return look.layers(f[0]) if f else None
T = {i: tile(i) for i in range(NX * NY)}; have = [i for i in T if T[i]]; print('have', len(have)); ref = T[have[0]]
print({k: v.shape for k, v in ref.items()}); hs = [next(T[r * NX + c] for c in range(NX) if T[r * NX + c])['Combined'].shape[0] for r in range(NY)]; ws = [next(T[r * NX + c] for r in range(NY) if T[r * NX + c])['Combined'].shape[1] for c in range(NX)]; print(hs, ws, sum(hs), sum(ws))
out = {}
KEEP = lambda k: k not in ('Combined', 'Denoising Specular Albedo', 'Denoising Roughness', 'Denoising Depth')
for k, v in ref.items():
    if not KEEP(k): continue
    rows = []
    for r in range(NY): rows.append(np.concatenate([T[r * NX + c][k] if T[r * NX + c] else np.zeros((hs[r], ws[c]) + v.shape[2:], v.dtype) for c in range(NX)], 1))
    out[k.replace(' ', '_')] = np.concatenate(rows, 0).astype(np.float32 if k == 'Depth' else np.float16)
np.savez(sys.argv[2], **out); print('joined', {k: v.shape for k, v in out.items()})
