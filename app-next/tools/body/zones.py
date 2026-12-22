import numpy as np, json, base64, sys
src=sys.argv[1].rstrip('/')+'/'  # the folder build.py wrote to
d=np.load(src+'raw.npz',allow_pickle=False); P=d['P'].copy(); Q=d['quads']; B=d['B']; bones=list(d['bones'])
n=len(P)
# --- soften: a mannequin, not a nude. Face features, chest and hips are relaxed; hands and feet keep their shape.
E=np.concatenate([Q[:,[0,1]],Q[:,[1,2]],Q[:,[2,3]],Q[:,[3,0]]]); E=np.unique(np.sort(E,1),axis=0); E=E[E[:,0]!=E[:,1]]
deg=np.zeros(n); np.add.at(deg,E[:,0],1); np.add.at(deg,E[:,1],1)
def lap(X):
    S=np.zeros_like(X); np.add.at(S,E[:,0],X[E[:,1]]); np.add.at(S,E[:,1],X[E[:,0]]); return S/deg[:,None]
def w(*names):
    s=np.zeros(n)
    for i,b in enumerate(bones):
        if any(b.startswith(x) for x in names): s+=B[:,i]
    return np.clip(s,0,1)
headw=w('head','jaw','oris','orbicularis','levator','oculi','temporalis','risorius','special','tongue','eye')
torso=w('spine','breast','pelvis','root','clavicle')
soft=np.clip(headw*.9+torso*.95+w('upperleg')*.5+w('neck','shoulder','upperarm','lowerarm','lowerleg')*.3,0,1)
front=np.clip((P[:,2]-.35)/.5,0,1)
for it in range(44):
    k=soft.copy()
    if it>=10: k*=np.clip(torso*1.0+headw*.8*front,0,1)
    if it>=20: k*=np.clip(w('breast')*1.0+w('pelvis','root')*1.0+headw*.75*front,0,1)
    L=lap(P)-P; P+= .6*k[:,None]*L
    L=lap(P)-P; P-= .34*k[:,None]*L*(1 if it<16 else .35)
# --- a standing person at rest: arms down by the sides, feet closer together (linear blend skinning)
def turn(side,names,pivot,angle,axis):
    m=w(*[x+'' for x in names]); m=np.zeros(n)
    for i,b in enumerate(bones):
        if b.endswith('.'+side) and any(b.startswith(x) for x in names): m+=B[:,i]
    m=np.clip(m,0,1); c,s_=np.cos(angle),np.sin(angle)
    R={'z':np.array([[c,-s_,0],[s_,c,0],[0,0,1]]),'x':np.array([[1,0,0],[0,c,-s_],[0,s_,c]]),'y':np.array([[c,0,s_],[0,1,0],[-s_,0,c]])}[axis]
    Q=(P-pivot)@R.T+pivot
    P[:]=P+(Q-P)*m[:,None]
ARM=('upperarm','lowerarm','wrist','finger','metacarpal'); FORE=('lowerarm02','wrist','finger','metacarpal'); LEG=('upperleg','lowerleg','foot','toe')
for side,sg in (('L',1),('R',-1)):
    turn(side,ARM,np.array([sg*1.62,5.45,-.15]),-sg*np.radians(27),'z')
    turn(side,ARM,np.array([sg*1.62,5.45,-.15]),np.radians(6),'x')
    turn(side,LEG,np.array([sg*.95,.35,.1]),-sg*np.radians(7.5),'z')
    turn(side,('foot','toe'),np.array([sg*1.15,-7.3,.1]),sg*np.radians(7.5),'z')
for it in range(3):
    a=np.clip(w('shoulder','clavicle','upperarm01','upperleg01')*.7,0,1); P+=.4*a[:,None]*(lap(P)-P)
np.save(src+'soft.npy',P)
# triangles and smooth normals
T=np.concatenate([Q[:,[0,1,2]],Q[:,[0,2,3]]]); T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]
fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])
N=np.zeros_like(P)
for k in range(3): np.add.at(N,T[:,k],fn)
N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
# drop what is inside the head (mouth sac, tongue, eye sockets): anything a ray from outside cannot reach is invisible anyway,
# but in a glass body it would show. Keep the connected skin whose normals look outwards from the head's axis.
np.savez(src+'soft.npz',P=P,N=N,T=T)
print('tris',len(T))
