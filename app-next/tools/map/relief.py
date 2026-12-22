"""Makes the live map's land: Central America's relief and borders, small enough to live in the app.

    python3 tools/map/relief.py <folder with the tiles and ne_50m.json> > src/engine/reliefMap.ts

Elevation: AWS Terrain Tiles, terrarium format, zoom 6, x 15-18, y 28-30 (named "15-28.png"), from
https://registry.opendata.aws/terrain-tiles/ (SRTM and GMTED2010 by the USGS, ETOPO1 by NOAA).
Borders: Natural Earth 1:50m countries, public domain.
"""
import base64, json, math, sys
import numpy as np
from PIL import Image, ImageDraw

folder = sys.argv[1]
ZOOM, X0, X1, Y0, Y1, TILE = 6, 15, 18, 28, 30, 256
WEST, EAST, SOUTH, NORTH = -92.7, -76.9, 7.0, 18.7
CELLS = 212
FINE = 4
OURS = ['GTM', 'BLZ', 'SLV', 'HND', 'NIC', 'CRI', 'PAN']

world = TILE * 2 ** ZOOM
px = lambda lon: (lon + 180) / 360 * world
py = lambda lat: (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * world
left, right, top, bottom = px(WEST), px(EAST), py(NORTH), py(SOUTH)

mosaic = np.zeros(((Y1 - Y0 + 1) * TILE, (X1 - X0 + 1) * TILE), np.float32)
for x in range(X0, X1 + 1):
    for y in range(Y0, Y1 + 1):
        rgb = np.asarray(Image.open(f'{folder}/{x}-{y}.png').convert('RGB'), np.float32)
        mosaic[(y - Y0) * TILE:(y - Y0 + 1) * TILE, (x - X0) * TILE:(x - X0 + 1) * TILE] = rgb[..., 0] * 256 + rgb[..., 1] + rgb[..., 2] / 256 - 32768

columns = CELLS
rows = round(columns * (bottom - top) / (right - left))
step = (right - left) / (columns - 1)

def sample(field, xs, ys):
    x = np.clip(xs, 0, field.shape[1] - 1.001); y = np.clip(ys, 0, field.shape[0] - 1.001)
    i, j = x.astype(int), y.astype(int); u, v = x - i, y - j
    return (field[j, i] * (1 - u) + field[j, i + 1] * u) * (1 - v) + (field[j + 1, i] * (1 - u) + field[j + 1, i + 1] * u) * v

grid_x, grid_y = np.meshgrid(left + np.arange(columns) * step, top + np.arange(rows) * step)
# Each cell takes the mean of what it covers, so a single peak does not become a needle.
offsets = (np.arange(3) - 1) * step / 3
height = np.mean([sample(mosaic, grid_x - X0 * TILE + dx, grid_y - Y0 * TILE + dy) for dx in offsets for dy in offsets], axis=0)

countries = json.load(open(f'{folder}/ne_50m.json'))['features']
def rings(feature):
    geometry = feature['geometry']
    polygons = geometry['coordinates'] if geometry['type'] == 'MultiPolygon' else [geometry['coordinates']]
    return [ring for polygon in polygons for ring in polygon[:1]]
cell = lambda lon, lat, k: ((px(lon) - left) / step * k, (py(lat) - top) / step * k)

fine = Image.new('L', (columns * FINE, rows * FINE), 0)
draw = ImageDraw.Draw(fine)
owner = Image.new('L', (columns, rows), 0)
draw_owner = ImageDraw.Draw(owner)
lines = []
for feature in countries:
    code = feature['properties']['ADM0_A3']
    if code not in OURS: continue
    for ring in rings(feature):
        inside = [point for point in ring if WEST < point[0] < EAST and SOUTH < point[1] < NORTH]
        if len(inside) < 4: continue
        draw.polygon([cell(*point, FINE) for point in ring], fill=255)
        draw_owner.polygon([cell(*point, 1) for point in ring], fill=OURS.index(code) + 1)
        kept = []
        for point in ring + ring[:1]:
            at = cell(*point, 1)
            if not kept or math.dist(kept[-1], at) > 0.55: kept.append(at)
        if len(kept) > 5: lines.append(kept)

# How far inside the coast each point is, in cells: what lets the coast be cut cleanly between points.
mask = np.asarray(fine) > 127
def distance(inside):
    from collections import deque
    reach = 3 * FINE
    far = np.full(inside.shape, reach, np.float32)
    span = range(-reach, reach + 1)
    for dy in span:
        for dx in span:
            d = math.hypot(dx, dy)
            if d >= reach: continue
            shifted = np.roll(np.roll(~inside, dy, 0), dx, 1)
            far = np.where(shifted & (d < far), d, far)
    return far
signed = (distance(mask) - distance(~mask)) / FINE
coast = signed[FINE // 2::FINE, FINE // 2::FINE][:rows, :columns]
coast8 = np.clip(128 + coast * 42, 0, 255).astype(np.uint8)
height = np.clip(height, 0, 4300) * (coast > -1.5)
height16 = (np.sqrt(height / 4300) * 65535).astype('<u2')
owner8 = np.asarray(owner, np.uint8)
print(f'{columns}x{rows}', 'peak', float(height.max()), 'lines', sum(map(len, lines)), file=sys.stderr)

pack = lambda array: base64.b64encode(array.tobytes()).decode()
line_points = np.array([[round(x / columns * 65535), round(y / rows * 65535)] for ring in lines for x, y in ring]).clip(0, 65535).astype('<u2')
print(f'''/* eslint-disable */
/**
 * Central America's relief and borders for the live map. Made by tools/map/relief.py: do not edit.
 * Elevation: AWS Terrain Tiles (SRTM and GMTED2010, courtesy of the U.S. Geological Survey; ETOPO1, NOAA).
 * Borders: Natural Earth, public domain.
 */
export const RELIEF = {{
  columns: {columns},
  rows: {rows},
  /** Web Mercator at zoom {ZOOM}, in pixels: where the grid's first point is and how far apart they are. */
  left: {left:.4f}, top: {top:.4f}, step: {step:.6f}, world: {world},
  /** Root of the height over 4300 m, 16 bits a point. */
  height: '{pack(height16)}',
  /** Cells inland from the coast, 128 at the shore, 42 a cell. */
  coast: '{pack(coast8)}',
  /** Country of each point, from 1: {", ".join(OURS)}. */
  owner: '{pack(owner8)}',
  /** Outlines: how many points each has, then every point, 16 bits across and down the grid. */
  rings: {json.dumps([len(ring) for ring in lines])},
  points: '{pack(line_points)}',
}};''')
