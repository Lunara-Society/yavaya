"""Roxi's window: a small window of the same street, with its shutters open and flowers on the sill. `python window.py day out.png 2400 945 256`

The opening is left empty (transparent), so that the page can put whoever is at it behind the picture (platform/src/ui/plaza/window.tsx)."""
import sys, time, math, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from doors import SUN, SHADE, moon, hanging_lamp

W, H, LOW = 3.80, 1.50, 0.78          # what the picture takes in, in metres, and how low it begins
CX, WW, WH, FOOT = -.80, .80, .90, 1.05   # the window: its middle, its width, its height, and how high it stands

def scene(night):
    fresh(); wood, dark = painted_wood('#1d7a64', .35), painted_wood('#1d7a64', .35, flat=True); trim = wall_paint('#fbf1dd', None, worn=.18, seed=61)
    wall(-5, 5, 4.2, [(CX, WW, WH, 0, FOOT)], wall_paint('#2f74cf', '#173a86', .62, worn=.3, seed=24))
    a = WW / 2; moulding([(CX - a, FOOT - .02), (CX - a, FOOT + WH), (CX + a, FOOT + WH), (CX + a, FOOT - .02)], SURROUND, trim)
    box(CX - a - .22, CX + a + .22, -.19, .02, FOOT - .10, FOOT - .02, trim, .012, 'sill'); box(CX - a - .17, CX + a + .17, -.12, .02, FOOT - .16, FOOT - .10, trim, .012, 'under')
    # The shutters, opened flat against the wall.
    for s in (1, -1):
        L = leaf(.40, WH + .06, wood, [.5, .5], iron(), s, knocker=False, rail=dark); L.location = (CX + s * (a + .165), -.075, FOOT - .02)
        cylinder((CX + s * (a + .20), -.085, FOOT + WH / 2), (CX + s * (a + .20), -.02, FOOT + WH / 2), .008, iron(), 12)
    for x, n, c in ((CX - a - .05, 31, '#d8321f'), (CX + a + .06, 32, '#e2572b')):
        put('planter_pot_clay', (x, -.105, FOOT - .02), n, .52); flowers((x, -.105, FOOT + .075), .105, .20, c, count=30, seed=n, size=.030)
    if night: moon(); hanging_lamp(CX, 2.22, .34, 34, .06)
    else: sky(strength=.9); sun(**SUN); dapple(77, at=(1.1, 0, 1.9), direction=SHADE, count=330, spread=(.8, .5), size=.085, far=(1.8, 3.6)); dapple(78, at=(-1.9, 0, 2.2), direction=SHADE, count=160, spread=(.5, .4), size=.085, far=(1.8, 3.6), keep=[(CX - a, CX + a, FOOT, FOOT + WH)])
    camera(W, at=(0, -8, 1.5), look_z=LOW + H / 2, aspect=W / H)

if __name__ == '__main__':
    when, out = sys.argv[1:3]; w, h, n = (int(x) for x in sys.argv[3:6]); t0 = time.time(); scene(when == 'night'); ready((w, h), samples=n, exposure=.25 if when == 'night' else .12, film=True); shoot(out); print(when, round(time.time() - t0, 1), 's')
