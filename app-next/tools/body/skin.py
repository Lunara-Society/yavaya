# Gives the body of bodyMesh.ts its joints and says how much each point of the skin follows each bone, from the
# skeleton and the weights MakeHuman released with the same mesh (CC0). Run after export.py:
#   python3 tools/body/skin.py <folder with MakeHuman's files> <app-next/src/engine>
import sys, json, base64
import numpy as np
src=sys.argv[1].rstrip('/')+'/'; out=sys.argv[2].rstrip('/')+'/'
V=np.array([[float(x) for x in l.split()[1:4]] for l in open(src+'makehuman_data_3dobjs_base.obj') if l.startswith('v ')])
rig=json.load(open(src+'makehuman_data_rigs_default.mhskel')); raw=np.load(src+'raw.npz',allow_pickle=False); P=np.load(src+'soft.npz')['P']; q=np.load(src+'final.npz')['q']
names=[str(b) for b in raw['bones']]
# --- 163 bones become the 21 that a posture needs
def part(n):
    side=n[-1] if n.endswith(('.L','.R')) else ''; b=n.split('.')[0]
    for key,starts in (('pelvis',('root','pelvis','spine05')),('belly',('spine04','spine03')),('chest',('spine02','spine01','breast')),('neck',('neck',)),
        ('collar',('clavicle','shoulder')),('arm',('upperarm',)),('fore',('lowerarm',)),('hand',('wrist','metacarpal','finger1')),('fingers',('finger',)),
        ('thigh',('upperleg',)),('shin',('lowerleg',)),('foot',('foot','toe'))):
        if b.startswith(starts): return key+(side if key in ('collar','arm','fore','hand','fingers','thigh','shin','foot') else '')
    return 'head'
BONES=['pelvis','belly','chest','neck','head']+[b+s for s in 'LR' for b in ('collar','arm','fore','hand','fingers')]+[b+s for s in 'LR' for b in ('thigh','shin','foot')]
W=np.zeros((len(P),len(BONES)))
for i,n in enumerate(names): W[:,BONES.index(part(n))]+=raw['B'][:,i]
W/=W.sum(1,keepdims=True)+1e-9
# --- the points of the exported mesh are these, some of them twice (zone borders)
lo,hi=P[:,1].min(),P[:,1].max(); centre=np.array([0,(lo+hi)/2,.35]); scale=2/(hi-lo)
where={tuple(k):i for i,k in enumerate(np.round((P-centre)*scale*30000).astype(int).tolist())}
vi=np.array([where[tuple(k)] for k in q.astype(int).tolist()]); w=W[vi]
top=np.argsort(-w,1)[:,:3]; tw=np.take_along_axis(w,top,1); tw/=tw.sum(1,keepdims=True)
a=np.round(tw[:,0]*255).astype(int); b=np.minimum(np.round(tw[:,1]*255).astype(int),255-a)
blob=np.concatenate([top.astype('u1'),a[:,None].astype('u1'),b[:,None].astype('u1')],1).tobytes()
# --- joints, taken through the same turns that put the arms down and the feet together (zones.py)
def turned(p,side,kind):
    sg=1 if side=='L' else -1; p=p.copy()
    def turn(pivot,angle,axis):
        c,s=np.cos(angle),np.sin(angle)
        R={'z':np.array([[c,-s,0],[s,c,0],[0,0,1]]),'x':np.array([[1,0,0],[0,c,-s],[0,s,c]])}[axis]
        return (p-pivot)@R.T+pivot
    if kind=='arm':
        pivot=np.array([sg*1.62,5.45,-.15]); p=turn(pivot,-sg*np.radians(27),'z'); p=turn(pivot,np.radians(6),'x')
    if kind in ('leg','foot'): p=turn(np.array([sg*.95,.35,.1]),-sg*np.radians(7.5),'z')
    if kind=='foot': p=turn(np.array([sg*1.15,-7.3,.1]),sg*np.radians(7.5),'z')
    return p
def joint(bone,end='head',side='',kind=''): return (turned(V[rig['joints'][rig['bones'][bone][end]]].mean(0),side,kind)-centre)*scale
J={'pelvis':joint('root'),'belly':joint('spine04'),'chest':joint('spine02'),'neck':joint('neck01'),'head':joint('head')}
for s in 'LR':
    J.update({'collar'+s:joint(f'clavicle.{s}'),'arm'+s:joint(f'upperarm01.{s}','head',s,'arm'),'fore'+s:joint(f'lowerarm01.{s}','head',s,'arm'),'hand'+s:joint(f'wrist.{s}','head',s,'arm'),
        'fingers'+s:joint(f'finger3-1.{s}','head',s,'arm'),'thigh'+s:joint(f'upperleg01.{s}','head',s,'leg'),'shin'+s:joint(f'lowerleg01.{s}','head',s,'leg'),'foot'+s:joint(f'foot.{s}','head',s,'foot')})
tips={f'tip{s}':joint(f'finger3-3.{s}','tail',s,'arm') for s in 'LR'}|{f'toe{s}':joint(f'toe1-2.{s}','tail',s,'foot') for s in 'LR'}
# --- where each palm looks: across the knuckles and along the hand, to the side its fingers curl to
def palm(s):
    along=J['fingers'+s]-J['hand'+s]; along/=np.linalg.norm(along)
    across=joint(f'finger2-1.{s}','head',s,'arm')-joint(f'finger5-1.{s}','head',s,'arm'); n=np.cross(along,across); n/=np.linalg.norm(n)
    curl=tips['tip'+s]-J['fingers'+s]; curl-=along*(curl@along)
    return n*np.sign(curl@n)
palms={s:palm(s) for s in 'LR'}
fmt=lambda d:'{ '+', '.join(f"{k}: [{', '.join(f'{v:.4f}' for v in p)}]" for k,p in d.items())+' }'
open(out+'bodySkin.ts','w').write(f"""/**
 * The joints of the body in bodyMesh.ts, and how much each point of its skin follows each bone. Made by tools/body/skin.py from
 * the skeleton and the weights MakeHuman released with the same mesh (CC0, see bodyMesh.ts); do not edit by hand.
 *
 * Layout of `data` (base64): vertices x 5 uint8: three bones (their place in BONES), then the share of the first and of the second,
 * out of 255; the third takes the rest.
 */
export const BONES = {json.dumps(BONES)} as const;
export type Bone = (typeof BONES)[number];
export type Point = readonly [number, number, number];
export const JOINTS: Record<Bone, Point> = {fmt({b:J[b] for b in BONES})};
/** The ends of the middle fingers and of the big toes. */
export const TIPS = {fmt(tips)} as const satisfies Record<string, Point>;
/** Where the palms look. */
export const PALMS = {fmt(palms)} as const satisfies Record<string, Point>;
export const SKIN = '{base64.b64encode(blob).decode()}';
""")
for k in BONES: print(k,np.round(J[k],3))
print({k:np.round(v,3).tolist() for k,v in tips.items()}, 'bytes',len(blob),'lost third+',float((1-np.take_along_axis(w,top,1).sum(1)).max()))
