# Turns MakeHuman's CC0 base mesh into the app's body: only the body, softened like a mannequin,
# with every face tagged with the body zone it belongs to.
import json, sys, base64
import numpy as np
src=sys.argv[1].rstrip('/')+'/'  # where MakeHuman's files are
V=[];F=[];group=None
for line in open(src+'makehuman_data_3dobjs_base.obj'):
    if line.startswith('v '): V.append([float(x) for x in line.split()[1:4]])
    elif line.startswith('g '): group=line.split()[1]
    elif line.startswith('f ') and group=='body':
        F.append([int(p.split('/')[0])-1 for p in line.split()[1:]])
V=np.array(V)
used=np.unique(np.concatenate([np.array(f) for f in F]))
remap=-np.ones(len(V),int); remap[used]=np.arange(len(used))
P=V[used]; quads=[[remap[i] for i in f] for f in F]
print('verts',len(P),'faces',len(quads),'bbox',P.min(0),P.max(0), 'sizes',set(len(q) for q in quads))
W=json.load(open(src+'w.mhw'))['weights']
bones=sorted(W); B=np.zeros((len(P),len(bones)))
for b,name in enumerate(bones):
    for i,w in W[name]:
        if i<len(remap) and remap[i]>=0: B[remap[i],b]=w
np.savez(src+'raw.npz',P=P,quads=np.array([q if len(q)==4 else q+[q[2]] for q in quads]),B=B,bones=np.array(bones))
top=B.argmax(1)
from collections import Counter
print(Counter(bones[t] for t in top).most_common(80))
