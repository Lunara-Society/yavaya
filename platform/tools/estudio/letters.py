"""The outlines of our two typefaces, for the 3D letters of the studio (docs/STUDIO-3D.md).

A browser can write with a font but does not give away its shapes, so they are
taken out here once. One weight of each, with nothing overlapping (a solid
letter cannot be cut from crossed lines), and the space that each pair of
letters asks for.

    pip install fonttools brotli skia-pathops uharfbuzz
    python tools/estudio/letters.py        # writes public/estudio/letters.json
"""
import io, json, pathlib
import uharfbuzz as hb
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import OverlapMode, instantiateVariableFont

ROOT = pathlib.Path(__file__).resolve().parents[2]
SAID = ' !"#$%&\'()*+,-./0123456789:;?@ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz¡¿°ºª·ÁÉÍÓÚÜÑáéíóúüñÇçÃãÕõÂâÊêÔô’“”–—•₡€'
KERNED = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzÁÉÍÓÚÑáéíóúñ.,-'
out = {}
for name, file, weight in (('serif', 'fraunces', 640), ('sans', 'jakarta', 800)):
    font = instantiateVariableFont(TTFont(ROOT / f'public/fonts/{file}.woff2'), {'wght': weight}, overlap=OverlapMode.REMOVE)
    font.flavor = None
    k = 1000 / font['head'].unitsPerEm
    glyphs, cmap = font.getGlyphSet(), font.getBestCmap()
    letters = {}
    for char in SAID:
        if ord(char) not in cmap: continue
        pen = SVGPathPen(glyphs, ntos=lambda v: str(round(v)))
        glyphs[cmap[ord(char)]].draw(TransformPen(pen, (k, 0, 0, k, 0, 0)))
        letters[char] = [round(glyphs[cmap[ord(char)]].width * k), pen.getCommands()]
    raw = io.BytesIO(); font.save(raw)
    shaper = hb.Font(hb.Face(raw.getvalue()))
    def wide(text):
        buffer = hb.Buffer(); buffer.add_str(text); buffer.guess_segment_properties()
        hb.shape(shaper, buffer, {'kern': True, 'liga': False, 'clig': False, 'calt': False})
        return sum(p.x_advance for p in buffer.glyph_positions) * k
    kern = {}
    for a in KERNED:
        for b in KERNED:
            by = round(wide(a + b) - letters[a][0] - letters[b][0])
            if abs(by) >= 12: kern[a + b] = by
    os2 = font['OS/2']
    out[name] = {'cap': round(os2.sCapHeight * k), 'x': round(os2.sxHeight * k), 'letters': letters, 'kern': kern}
    print(name, len(letters), 'letters', len(kern), 'pairs', 'missing', [c for c in SAID if ord(c) not in cmap])
target = ROOT / 'public/estudio/letters.json'
target.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')))
print(target.stat().st_size // 1024, 'KB')
