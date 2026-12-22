import sys
import numpy as np, base64, json
src=sys.argv[1].rstrip('/')+'/'  # the folder build.py wrote to
r=np.load(src+'raw.npz',allow_pickle=False); s=np.load(src+'soft.npz'); P=s['P'];N=s['N'];T=s['T'];B=r['B'];bones=[str(b) for b in r['bones']]
bi={b:i for i,b in enumerate(bones)}
def w(*names,side=None):
    t=np.zeros(len(P))
    for b,i in bi.items():
        if any(b.startswith(x) for x in names) and (side is None or b.endswith('.'+side)): t+=B[:,i]
    return t
print('L mean x', (P[:,0]*w('upperarm',side='L')).sum()/w('upperarm',side='L').sum(), 'front z sample', P[w('oris')>.5].mean(0), 'height',P[:,1].min(),P[:,1].max())
def joint(a,b,side):
    m=(w(a,side=side)>.28)&(w(b,side=side)>.28); return P[m].mean(0)
el={k:joint('upperarm','lowerarm',k) for k in 'LR'}; kn={k:joint('upperleg','lowerleg',k) for k in 'LR'}; wr={k:joint('lowerarm','wrist',k) for k in 'LR'}; an={k:joint('lowerleg','foot',k) for k in 'LR'}
print('elbow',el,'knee',kn,'wrist',wr,'ankle',an)
c=(P[T[:,0]]+P[T[:,1]]+P[T[:,2]])/3
fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); area=np.linalg.norm(fn,axis=1); fn/=area[:,None]+1e-9
def fw(*n,side=None): x=w(*n,side=side); return (x[T[:,0]]+x[T[:,1]]+x[T[:,2]])/3
Z=np.zeros(len(T),int)
headw=fw('head','jaw','oris','orbicularis','levator','oculi','temporalis','risorius','special','tongue','eye')
neck=fw('neck'); arm={k:fw('upperarm','lowerarm','wrist','finger','metacarpal','shoulder',side=k) for k in 'LR'}
hand={k:fw('wrist','finger','metacarpal',side=k) for k in 'LR'}; fore={k:fw('lowerarm',side=k) for k in 'LR'}; up={k:fw('upperarm',side=k) for k in 'LR'}; sh={k:fw('shoulder',side=k) for k in 'LR'}
leg={k:fw('upperleg','lowerleg','foot','toe',side=k) for k in 'LR'}; foot={k:fw('foot','toe',side=k) for k in 'LR'}; low={k:fw('lowerleg',side=k) for k in 'LR'}
front=c[:,2]>np.interp(c[:,1],[-1,1,3,5,6.4],[.15,.2,.2,.1,.0])
# torso first
tor=np.ones(len(T),bool)
Z[:]=0
Z[tor&front&(c[:,1]>=3.55)]=4; Z[tor&~front&(c[:,1]>=2.9)]=5
Z[tor&front&(c[:,1]<3.55)&(c[:,1]>=2.35)]=6; Z[tor&front&(c[:,1]<2.35)&(c[:,1]>=1.15)]=7
Z[tor&~front&(c[:,1]<2.9)&(c[:,1]>=1.35)]=8
Z[tor&front&(c[:,1]<1.15)]=9; Z[tor&~front&(c[:,1]<1.35)]=10
# legs
for k,o in (('L',0),('R',1)):
    m=leg[k]>.5
    hip=c[:,1]>-.35
    Z[m&~hip]=21+o
    d=np.linalg.norm(c-kn[k],axis=1); Z[(m)&(np.abs(c[:,1]-kn[k][1])<.62)]=23+o
    Z[m&(c[:,1]<=kn[k][1]-.62)]=25+o
    Z[(foot[k]>.42)|(m&(c[:,1]<an[k][1]+.05))]=27+o
# neck and head
Z[(neck>.42)]=3
Z[headw>.5]=1
face=(headw>.5)&(c[:,2]>np.interp(c[:,1],[5.8,6.4,7.0,8.0],[1.0,.75,.62,.95]))&(c[:,1]<7.72)
Z[face]=2
# arms
for k,o in (('L',0),('R',1)):
    a=arm[k]>.5
    ax=np.abs(c[:,0]); e=np.linalg.norm(c-el[k],axis=1)
    Z[a]=13+o
    Z[(sh[k]+up[k]>.5)&(np.linalg.norm(c-np.array([np.sign(el[k][0])*1.7,5.2,-.15]),axis=1)<1.0)]=11+o
    Z[a&(e<.55)]=15+o
    Z[(fore[k]>.5)&(e>=.55)]=17+o
    Z[hand[k]>.5]=19+o
print({int(z):int((Z==z).sum()) for z in np.unique(Z)})
# remove faces inside the head: seen from outside they never show, in glass they would
inside=np.zeros(len(T),bool)
ax=np.stack([np.zeros(len(T)),c[:,1],np.full(len(T),.55)],1)
rad=c-ax; rad/=np.linalg.norm(rad,axis=1)[:,None]+1e-9
deep=np.linalg.norm(c-np.array([0,7.1,.9]),axis=1)
inside=(headw>.6)&((fn*rad).sum(1)<-.1)&(np.linalg.norm((c-ax)[:,[0,2]],axis=1)<1.35)&(c[:,1]<P[:,1].max()-.5)
print('inside removed',inside.sum())
T2=T[~inside];Z2=Z[~inside]
# split vertices along zone borders, so each vertex knows one zone
key=T2.reshape(-1)*64+np.repeat(Z2,3)
u,inv=np.unique(key,return_inverse=True); vi=u//64; vz=u%64
idx=inv.reshape(-1,3)
pos=P[vi]; nor=N[vi]
cy=(P[:,1].min()+P[:,1].max())/2; scale=1/((P[:,1].max()-P[:,1].min())/2)
q=np.round((pos-np.array([0,cy,.35]))*scale*30000).astype('<i2'); nn=np.round(nor*127).astype('i1')
print('verts',len(q),'tris',len(idx),'range',q.min(0),q.max(0))
assert len(q)<65536
# order triangles front to back is not needed; reorder indices for the vertex cache by zone
order=np.argsort(Z2,kind='stable'); idx=idx[order]
np.savez(src+'final.npz',q=q,nn=nn,z=vz.astype('u1'),idx=idx.astype('<u2'))
blob=q.tobytes()+np.concatenate([nn,vz.astype('i1')[:,None]],1).tobytes()+idx.astype('<u2').tobytes()
print('bytes',len(blob))
cent={}
for z in np.unique(vz):
    m=vz==z; pts=q[m]/30000; cent[int(z)]=[[round(float(v),3) for v in pts.mean(0)],[round(float(v),3) for v in np.maximum(pts.std(0)*1.3,.028)]]
open(src+'body.json','w').write(json.dumps({'vertices':len(q),'triangles':len(idx),'centres':cent,'data':base64.b64encode(blob).decode()}))
