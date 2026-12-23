"""Draws the papers used to try "Leeme este papel": photographed a little askew, as people do. With each picture goes where
its words really are, which the previewer uses and the phone's own reading is compared with.

    python3 papers.py <folder with the Liberation fonts> [name,name…]
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

FONTS = Path(sys.argv[1])
HERE = Path(__file__).parent
SHEET = (1240, 1754)
PHOTO = (1500, 2000)

def font(size, bold=False): return ImageFont.truetype(str(FONTS / f"LiberationSans-{'Bold' if bold else 'Regular'}.ttf"), size)

PAPERS = {
    'receta': {'language': 'es', 'askew': [(120, 150), (1395, 95), (1440, 1880), (70, 1905)], 'blocks': [
        [('CENTRO DE SALUD', 54, True), ('Hoja de ejemplo', 34, False)],
        [('Paciente: María Pérez', 38, False), ('Edad: 67 años', 38, False)],
        [('Amoxicilina 500 mg', 46, True), ('Tomar 1 cápsula cada 8 horas por 7 días,', 38, False), ('después de comer. Terminar el trata-', 38, False), ('miento aunque se sienta mejor.', 38, False)],
        [('Losartán 50 mg', 46, True), ('Tomar 1 tableta una vez al día, por la mañana.', 38, False)],
        [('Próxima cita: 15 de enero, 8:30 a. m.', 38, True), ('Traer los exámenes de sangre.', 38, False)],
        [('Dudas: 2222-0000', 38, False)],
    ]},
    'carta': {'language': 'en', 'askew': [(95, 110), (1420, 160), (1385, 1900), (130, 1870)], 'blocks': [
        [('APPOINTMENT NOTICE', 54, True), ('Sample letter', 34, False)],
        [('Dear Mr. López,', 38, False)],
        [('Your appointment is on January 15 at 9:00 a.m.', 38, False), ('Please bring your passport, two photos and', 38, False), ('proof of address. If you cannot come, call us', 38, False), ('at least one day before.', 38, False)],
        [('Arrive 15 minutes early. No food or drinks are', 38, False), ('allowed inside the building.', 38, False)],
        [('Sincerely,', 38, False), ('The office', 38, False)],
    ]},
    'escuela': {'language': 'es', 'askew': [(105, 140), (1405, 100), (1430, 1890), (85, 1900)], 'blocks': [
        [('ESCUELA DEL BARRIO', 54, True), ('Carta de ejemplo', 34, False)],
        [('Estimada familia:', 40, False)],
        [('Reunión de padres', 48, True), ('Los esperamos el viernes 15 de enero,', 40, False), ('a las 4:00 de la tarde, en el aula', 40, False), ('de tercer grado.', 40, False)],
        [('Traer la libreta de notas y dos fotos', 40, False), ('tamaño carné.', 40, False)],
        [('Si no puede venir, avísenos con', 40, False), ('un día de tiempo.', 40, False)],
        [('Gracias. La maestra de tercero', 40, False)],
    ]},
}
ONLY = sys.argv[2].split(',') if len(sys.argv) > 2 else list(PAPERS)

def matrix(src, dst):
    """The eight numbers that take the four corners of src to those of dst."""
    rows, goals = [], []
    for (x, y), (u, v) in zip(src, dst):
        rows += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]
        goals += [u, v]
    return np.linalg.solve(np.array(rows, float), np.array(goals, float))

def move(m, x, y):
    w = m[6] * x + m[7] * y + 1
    return (m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w

for name, paper in ((name, PAPERS[name]) for name in ONLY):
    sheet = Image.new('RGB', SHEET, (246, 243, 235))
    pen = ImageDraw.Draw(sheet)
    corners = [(0, 0), (SHEET[0], 0), SHEET, (0, SHEET[1])]
    there = matrix(corners, paper['askew'])
    y, blocks = 120, []
    for block in paper['blocks']:
        lines = []
        for text, size, bold in block:
            face = font(size, bold)
            x, words = 110, []
            for word in text.split(' '):
                left, top, right, bottom = pen.textbbox((x, y), word, font=face)
                pen.text((x, y), word, font=face, fill=(38, 40, 48))
                words.append({'text': word, 'at': [round(c) for p in ((left, top), (right, top), (right, bottom), (left, bottom)) for c in move(there, *p)]})
                x = right + size * .28
            first, last = words[0]['at'], words[-1]['at']
            lines.append({'text': text, 'at': first[:2] + last[2:6] + first[6:], 'sure': .97, 'words': words})
            y += int(size * 1.62)
        blocks.append({'lines': lines})
        y += 62
    back = matrix(paper['askew'], corners)
    table = np.zeros((PHOTO[1], PHOTO[0], 3), np.float32)
    grain = np.random.default_rng(7).normal(0, 1, (PHOTO[1], PHOTO[0], 1)).astype(np.float32)
    across, down = np.meshgrid(np.linspace(0, 1, PHOTO[0]), np.linspace(0, 1, PHOTO[1]))
    table[:] = np.array([72, 52, 38])
    table *= (.82 + .12 * np.sin(down * 26 + across * 3) + .05 * np.sin(down * 140))[..., None]
    photo = Image.fromarray(np.clip(table, 0, 255).astype(np.uint8))
    laid = sheet.transform(PHOTO, Image.PERSPECTIVE, tuple(back), Image.BICUBIC)
    mask = Image.new('L', SHEET, 255).transform(PHOTO, Image.PERSPECTIVE, tuple(back), Image.BICUBIC)
    shade = Image.new('L', PHOTO, 0); shade.paste(150, (18, 26), mask)
    photo.paste((14, 9, 6), (0, 0), shade.filter(ImageFilter.GaussianBlur(26)))
    photo.paste(laid, (0, 0), mask)
    # Light from a window on the left, a soft hand, and the grain of a cheap camera.
    lit = np.asarray(photo.filter(ImageFilter.GaussianBlur(.8)), np.float32) * (1.05 - .30 * across - .10 * down)[..., None] + grain * 3.2
    Image.fromarray(np.clip(lit, 0, 255).astype(np.uint8)).save(HERE / f'{name}.jpg', quality=78)
    (HERE / f'{name}.json').write_text(json.dumps({'width': PHOTO[0], 'height': PHOTO[1], 'language': paper['language'], 'blocks': blocks}, ensure_ascii=False))
