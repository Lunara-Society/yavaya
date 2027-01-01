"""From the layers of light to the picture: each layer is cleaned by itself, weighed, joined, and seen through the air and the lens."""
import ctypes, glob, sys, os, numpy as np
import OpenEXR
from scipy.ndimage import gaussian_filter, zoom
LIB = glob.glob(os.path.join(os.path.dirname(os.path.dirname(OpenEXR.__file__ if os.path.isdir(os.path.dirname(OpenEXR.__file__)) else OpenEXR.__file__)), 'site-packages', 'bpy', 'lib', 'libOpenImageDenoise.so.2')) or glob.glob(os.path.join(sys.prefix, 'lib', 'python*', 'site-packages', 'bpy', 'lib', 'libOpenImageDenoise.so.2'))

class Clean:
    def __init__(self):
        L = self.L = ctypes.CDLL(LIB[0]); v = ctypes.c_void_p; s = ctypes.c_size_t
        L.oidnNewDevice.restype = v; L.oidnNewDevice.argtypes = [ctypes.c_int]; L.oidnCommitDevice.argtypes = [v]; L.oidnNewFilter.restype = v; L.oidnNewFilter.argtypes = [v, ctypes.c_char_p]
        L.oidnSetSharedFilterImage.argtypes = [v, ctypes.c_char_p, v, ctypes.c_int, s, s, s, s, s]; L.oidnSetFilterBool.argtypes = [v, ctypes.c_char_p, ctypes.c_bool]; L.oidnCommitFilter.argtypes = [v]; L.oidnExecuteFilter.argtypes = [v]; L.oidnReleaseFilter.argtypes = [v]
        L.oidnGetDeviceError.argtypes = [v, ctypes.POINTER(ctypes.c_char_p)]; L.oidnGetDeviceError.restype = ctypes.c_int
        self.d = L.oidnNewDevice(1); L.oidnCommitDevice(self.d)
    def run(self, color, albedo=None, normal=None, hdr=True, aux=False):
        c = np.ascontiguousarray(color, np.float32); o = np.empty_like(c); h, w = c.shape[:2]; f = self.L.oidnNewFilter(self.d, b'RT'); keep = [c, o]
        def put(name, a): self.L.oidnSetSharedFilterImage(f, name, a.ctypes.data, 3, w, h, 0, 0, 0)
        put(b'color', c)
        for n, a in ((b'albedo', albedo), (b'normal', normal)):
            if a is not None: a = np.ascontiguousarray(a, np.float32); keep.append(a); put(n, a)
        put(b'output', o); self.L.oidnSetFilterBool(f, b'hdr', hdr); self.L.oidnSetFilterBool(f, b'cleanAux', aux); self.L.oidnCommitFilter(f); self.L.oidnExecuteFilter(f)
        e = ctypes.c_char_p(); n = self.L.oidnGetDeviceError(self.d, ctypes.byref(e))
        if n: raise RuntimeError(e.value)
        self.L.oidnReleaseFilter(f); return o

def layers(path):
    f = OpenEXR.File(path, separate_channels=True); ch = f.parts[0].channels if len(f.parts) == 1 else {k: v for p in f.parts for k, v in p.channels.items()}
    out = {}
    for name, c in ch.items():
        base, _, comp = name.rpartition('.'); out.setdefault(base.split('.', 1)[-1] if '.' in base else base, {})[comp] = c.pixels
    def stack(d, keys): return np.stack([d[k].astype(np.float32) for k in keys], -1)
    res = {}
    for k, d in out.items():
        if all(x in d for x in 'RGB'): res[k] = stack(d, 'RGB')
        elif all(x in d for x in 'XYZ'): res[k] = stack(d, 'XYZ')
        else: res[k] = next(iter(d.values())).astype(np.float32)
    return res

def srgb(x): x = np.clip(x, 0, 1); return np.where(x <= 0.0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - 0.055)
def lin(hexa): c = np.array([int(hexa.lstrip('#')[i:i + 2], 16) / 255 for i in (0, 2, 4)]); return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype(np.float32)
def film(x, white=6.0):
    """Shadows that stay black, and lights that go to their colour before they go to white."""
    a, b, c, d, e = 2.51, 0.03, 2.43, 0.59, 0.14; x = x * 0.62; y = np.clip((x * (a * x + b)) / (x * (c * x + d) + e), 0, 1)
    m = y.max(-1, keepdims=True); k = np.clip((m - 0.86) / 0.14, 0, 1) ** 2 * 0.45; return y + (m - y) * k
def bloom(x, s, amounts=((0.0012, 0.42), (0.004, 0.22), (0.013, 0.11), (0.045, 0.055)), over=0.55):
    """What a lens does with a lamp: a close halo and a wide, faint one. `s`: the width of the picture."""
    hot = np.maximum(0, x - over); hot = hot / (1 + hot * 0.12); acc = np.zeros_like(x)
    for r, k in amounts:
        sig = r * s; step = max(1, int(sig / 3)); y = hot[::step, ::step] if step > 1 else hot; g = np.stack([gaussian_filter(y[..., i], sig / step, mode='nearest') for i in range(3)], -1)
        if step > 1: g = np.stack([zoom(g[..., i], (x.shape[0] / g.shape[0], x.shape[1] / g.shape[1]), order=1)[:x.shape[0], :x.shape[1]] for i in range(3)], -1)
        acc += k * g
    return x + acc
GAIN = dict(street=3.0, windows=1.7, church=1.5, mint=0.75, moon=9.5, glint=1.0, fill=15.0, sky=6.5)
def finish(L, gain=GAIN, clean=None, scale=1.0, haze=1.0, glow=1.0, w=None):
    c = clean or Clean(); al, no = L.get('Denoising Albedo'), L.get('Denoising Normal')
    if al is not None: al, no = c.run(np.clip(al, 0, 1), hdr=False), c.run(no, hdr=False) if False else no
    tot = None
    for k, g in gain.items():
        x = L.get(f'Combined_{k}')
        if x is None: continue
        x = c.run(np.clip(x, 0, 400), al, no) * g; tot = x if tot is None else tot + x
    if tot is None: tot = c.run(L['Combined'], al, no)
    z = L['Depth'] if 'Depth' in L else L['Denoising Depth']; z = np.where(z > 1e8, 40000, z)
    # The air of the lake: nothing near, and a cold breath that takes the far streets.
    f = haze * (0.50 * (1 - np.exp(-np.maximum(0, z - 260) / 1500.0)) + 0.16 * (1 - np.exp(-np.maximum(0, z - 2000) / 9000.0))); f = np.clip(f, 0, 0.9)[..., None] * (z < 30000)[..., None]
    tot = tot * (1 - f * 0.72) + lin('#0c5a5c') * 0.16 * f
    tot = bloom(tot * scale, w or tot.shape[1]) if glow else tot * scale
    return film(tot)
if __name__ == '__main__':
    from PIL import Image
    L = layers(sys.argv[1]); print({k: v.shape for k, v in L.items()})
    g = dict(GAIN); kw = {}
    for a in sys.argv[3:]:
        k, v = a.split('=')
        if k in g: g[k] = float(v)
        else: kw[k] = float(v)
    y = finish(L, g, **kw); Image.fromarray((srgb(y) * 255 + 0.5).astype(np.uint8)).save(sys.argv[2])
