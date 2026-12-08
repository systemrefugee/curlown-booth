"""Render the designer's label master as 1-dot-per-point references for the label generator.

Run:  npm run labels:master   (uv run --with pillow python -I scripts/labels/extract_master.py)
Needs Ghostscript. Reads BI정리/label-design-261118-3-outlinedai.ai (outlined text, the typesetting
reference) and BI정리/symbol_261116_3.ai (artboard "long-curly-half", the grow-out curl line used for "?").
Writes scripts/labels/master/ref_1.png … ref_6.png (632 × 1015 greyscale, anti-aliased like an
Illustrator PNG export) and line_Q.png. Artboards: 1 W13-L, 2 C22-L, 3 S22-L, 4 W13-S, 5 C22-S, 6 S22-S.
"""

import os
import sys
import subprocess
import tempfile

from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from ai_artboards import artboard_page  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
BI = os.path.normpath(os.path.join(HERE, "../../../../../../BI정리"))
LABEL = os.path.join(BI, "label-design-261118-3-outlinedai.ai")
SYMBOL = os.path.join(BI, "symbol_261116_3.ai")
OUT = os.path.join(HERE, "master")


def render(src, page, dpi, alpha=False):
    with tempfile.TemporaryDirectory() as t:
        out = os.path.join(t, "p.png")
        subprocess.run(
            ["gs", "-q", "-dNOPAUSE", "-dBATCH", f"-sDEVICE={'pngalpha' if alpha else 'pnggray'}", f"-r{dpi}",
             "-dTextAlphaBits=4", "-dGraphicsAlphaBits=4", "-dUseCropBox", f"-dFirstPage={page}", f"-dLastPage={page}",
             f"-sOutputFile={out}", src],
            check=True,
        )
        return Image.open(out).copy()


def main():
    os.makedirs(OUT, exist_ok=True)
    for page in range(1, 7):
        im = render(LABEL, page, 72)
        assert im.size == (632, 1015), im.size
        im.save(os.path.join(OUT, f"ref_{page}.png"), optimize=True)
        print(f"ref_{page}.png", im.size)
    # by name: the symbol file's artboards get added and reordered (page 38 once held this, later a swatch)
    line = render(SYMBOL, artboard_page(SYMBOL, "long-curly-half"), 300, alpha=True)
    line = line.crop(line.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox())
    line.save(os.path.join(OUT, "line_Q.png"), optimize=True)
    print("line_Q.png", line.size)


if __name__ == "__main__":
    main()
