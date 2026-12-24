"""Writes type.json: the outlines the views draw their text with.

GitHub shows SVGs as images, and those cannot load web fonts, so the text is
drawn from glyph outlines instead. Only needed to change a typeface or weight.

  pip install fonttools brotli uharfbuzz
  python extract-type.py GemunuLibre.woff2 AnekLatin.woff2

Both typefaces come from Google Fonts under the SIL Open Font License 1.1.
"""
import io
import json
import pathlib
import sys

import uharfbuzz as hb
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

CHARS = [chr(c) for c in range(32, 127)] + list("’‘“”–—·×©é")
display, body = sys.argv[1:3]
FACES = {"display": (display, 700), "body": (body, 400), "medium": (body, 500), "bold": (body, 600)}


def face(path, weight):
    font = instantiateVariableFont(TTFont(path), {"wght": weight})
    font.flavor = None
    buffer = io.BytesIO()
    font.save(buffer)
    shaper = hb.Font(hb.Face(buffer.getvalue()))
    k = 1000 / font["head"].unitsPerEm
    cmap, glyphs = font.getBestCmap(), font.getGlyphSet()
    chars = [c for c in CHARS if ord(c) in cmap]

    def width(text):
        buf = hb.Buffer()
        buf.add_str(text)
        buf.guess_segment_properties()
        hb.shape(shaper, buf, {"liga": False, "clig": False, "calt": False})
        return sum(p.x_advance for p in buf.glyph_positions)

    alone = {c: width(c) for c in chars}
    out = {"glyphs": {}, "kern": {}}
    for c in chars:
        pen = SVGPathPen(glyphs, ntos=lambda v: str(round(v)))
        glyphs[cmap[ord(c)]].draw(TransformPen(pen, (k, 0, 0, -k, 0, 0)))
        out["glyphs"][c] = [round(alone[c] * k), pen.getCommands()]
    for a in chars:
        for b in chars:
            delta = round((width(a + b) - alone[a] - alone[b]) * k)
            if delta:
                out["kern"][a + b] = delta
    return out


data = {"license": "Gemunu Libre and Anek Latin, SIL Open Font License 1.1"}
data.update({name: face(*spec) for name, spec in FACES.items()})
target = pathlib.Path(__file__).with_name("type.json")
target.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
