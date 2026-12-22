"""Draws the body's outline from src/engine/bodyMesh.ts, for the printed sheet: the same figure the app
shows in glass, as one flat line. Run with `python3 -I tools/body/outline.py` from app-next."""
import base64, re
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

SCALE, WIDTH, HEIGHT, OUT_W, OUT_H = 760, 1000, 1700, 100, 200
source = Path('src/engine/bodyMesh.ts').read_text()
vertices = int(re.search(r'vertices: (\d+)', source).group(1))
triangles = int(re.search(r'triangles: (\d+)', source).group(1))
data = base64.b64decode(re.search(r"data:\s*'([^']+)'", source).group(1))
at = np.frombuffer(data, '<i2', vertices * 3).reshape(-1, 3) / 30000
faces = np.frombuffer(data, '<u2', triangles * 3, vertices * 6 + vertices * 4).reshape(-1, 3)
flat = np.stack([WIDTH / 2 + at[:, 0] * SCALE, HEIGHT / 2 - at[:, 1] * SCALE], 1)
picture = Image.new('L', (WIDTH, HEIGHT), 0)
draw = ImageDraw.Draw(picture)
for face in faces:
    draw.polygon([tuple(flat[i]) for i in face], fill=255)
solid = np.array(picture) > 0

# Walk the edge once, clockwise, keeping the figure on the right hand (Moore's neighbourhood).
ys, xs = np.nonzero(solid)
start = (int(xs[ys == ys.min()].min()), int(ys.min()))
around = [(1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1), (0, -1), (1, -1)]
path, here, facing = [start], start, 0
while True:
    for turn in range(8):
        k = (facing + 6 + turn) % 8
        x, y = here[0] + around[k][0], here[1] + around[k][1]
        if 0 <= x < WIDTH and 0 <= y < HEIGHT and solid[y, x]:
            here, facing = (x, y), k
            break
    if here == start:
        break
    path.append(here)

def simplify(points, slack):
    keep = np.zeros(len(points), bool)
    keep[[0, -1]] = True
    todo = [(0, len(points) - 1)]
    while todo:
        a, b = todo.pop()
        if b <= a + 1:
            continue
        line = points[b] - points[a]
        off = points[a + 1:b] - points[a]
        length = np.hypot(*line)
        away = np.abs(line[0] * off[:, 1] - line[1] * off[:, 0]) / length if length else np.hypot(off[:, 0], off[:, 1])
        worst = int(away.argmax())
        if away[worst] > slack:
            middle = a + 1 + worst
            keep[middle] = True
            todo += [(a, middle), (middle, b)]
    return points[keep]

line = simplify(np.array(path, float), 2.2)
unit = OUT_H / (2.08 * SCALE)
out = np.stack([OUT_W / 2 + (line[:, 0] - WIDTH / 2) * unit, OUT_H / 2 + (line[:, 1] - HEIGHT / 2) * unit], 1)
text = 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in out) + 'Z'
Path('src/engine/bodyOutline.ts').write_text(f'''/**
 * The outline of the body in bodyMesh.ts, seen from the front, in a {OUT_W} x {OUT_H} box: what is printed on the
 * sheet for the doctor. Seen from behind it is the same line, mirrored. Made by tools/body/outline.py.
 */
export const OUTLINE = '{text}';

/** Where a point of the body (feet -1, head +1) falls in that box. */
export const onOutline = (x: number, y: number): {{ x: number; y: number }} => ({{ x: {OUT_W / 2:g} + x * {SCALE * unit:.3f}, y: {OUT_H / 2:g} - y * {SCALE * unit:.3f} }});
''')
print(len(path), len(line), len(text))
