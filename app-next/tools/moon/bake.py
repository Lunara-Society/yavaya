"""The face of the moon for "La luna": the side that always looks at us, as one small picture.

    python3 tools/moon/bake.py <folder with NASA's files> assets/luna/cara.photo

From NASA's CGI Moon Kit (public domain; credit: NASA's Scientific Visualization Studio),
https://svs.gsfc.nasa.gov/4720/: lroc_color_poles_4k.tif (what colour each place is) and ldem_16.tif
(how high it is, in kilometres). Three pictures side by side, each the whole disc seen from the front:
how bright the ground is, and how much it leans to the east and to the north. With the leaning, the
app can light every mountain for any day of the month.
"""
import sys
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
folder, out = sys.argv[1:3]
SIDE, EDGE, RADIUS_KM = 768, 3, 1737.4
# Seen from so far away the mountains hardly show; they are raised for the light to catch them.
RAISED = 3.2
LEAN = 0.9  # the steepest ground the picture can hold

colour = np.asarray(Image.open(f'{folder}/lroc_color_poles_4k.tif').convert('L'), np.float32) / 255
height = np.asarray(Image.open(f'{folder}/ldem_16.tif'), np.float32)


def at(grid, lon, lat):
    """Bilinear, in degrees; the maps begin at 180 W, 90 N."""
    rows, cols = grid.shape
    x, y = (lon + 180) / 360 * cols - .5, (90 - lat) / 180 * rows - .5
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    u, v = x - x0, y - y0
    pick = lambda r, c: grid[np.clip(r, 0, rows - 1), c % cols]
    return (pick(y0, x0) * (1 - u) + pick(y0, x0 + 1) * u) * (1 - v) + (pick(y0 + 1, x0) * (1 - u) + pick(y0 + 1, x0 + 1) * u) * v


# Every point is drawn four times as fine and then averaged, so no edge is jagged.
FINE = 3
n = SIDE * FINE
axis = ((np.arange(n) + .5) / n * 2 - 1) * SIDE / (SIDE - EDGE * 2)
x, y = np.meshgrid(axis, -axis)
# Just past the edge the nearest place on it is used: the app's own edge is cut finer than the picture's.
far = np.maximum(np.hypot(x, y) / .9995, 1)
x, y = x / far, y / far
z = np.sqrt(np.maximum(1 - x * x - y * y, 1e-6))
lat, lon = np.degrees(np.arcsin(y)), np.degrees(np.arctan2(x, z))

step = .11
cos = np.maximum(np.cos(np.radians(lat)), .12)
per_degree = RADIUS_KM * np.pi / 180
east = (at(height, lon + step / cos, lat) - at(height, lon - step / cos, lat)) / (2 * step * per_degree)
north = (at(height, lon, np.clip(lat + step, -89.9, 89.9)) - at(height, lon, np.clip(lat - step, -89.9, 89.9))) / (2 * step * per_degree)

outside = np.hypot(*np.meshgrid(axis, -axis)) > 1.03
small = lambda a: a.reshape(SIDE, FINE, SIDE, FINE).mean((1, 3))
lean = lambda a: np.clip(small(np.where(outside, 0, -a * RAISED)) / LEAN * .5 + .5, 0, 1)
ground = at(colour, lon, lat)
shade = small(np.where(outside, ground.mean(), ground))
low, high = np.percentile(shade, [1, 99.7])
print('bright from', low, 'to', high, 'leaning up to', np.abs(east * RAISED).max(), np.abs(north * RAISED).max())
sheet = np.concatenate([np.clip(shade / high, 0, 1), lean(east), lean(north)], 1)
Image.fromarray((sheet * 255 + .5).astype(np.uint8), 'L').save(out, 'JPEG', quality=84, optimize=True)
