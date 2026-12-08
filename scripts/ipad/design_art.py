# The 오늘 tab's art from the designer's file (npm run ipad:design-art; this Mac only):
#   BI정리/symbol_261126_1Artboard 11 copy_오늘탭디자인.ai, one page, 738.6 x 1121.2 pt.
#
# It takes, as vectors and verbatim:
#   - the small C symbol (top left, next to CURLOWN): the symbol for small sizes,
#   - the five bottom-nav icons (오늘, 레시피, 읽을거리, 내 컬, 처음으로),
#   - the › chevron of [레시피 시작 ›] and [자세히 보기 ›] (the rightChevron glyph of the file's embedded Pyeojin Gothic
#     SemiBold subset, an OFL font),
#   - the page's dot pattern: one tile of the file's tiling pattern P0 and where it sits on the page.
# and writes src/ipad/art/design.generated.ts. Units are the file's points; the chevron is in em.
#
#   uv run --with pymupdf --with fonttools python -I scripts/ipad/design_art.py [path/to/file.ai]
import io
import json
import math
import sys
from pathlib import Path

import pymupdf
from fontTools.cffLib import CFFFontSet
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

ROOT = Path(__file__).resolve().parents[2]
AI = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT.parents[0] / 'BI정리' / 'symbol_261126_1Artboard 11 copy_오늘탭디자인.ai'
OUT = ROOT / 'src/ipad/art/design.generated.ts'

BURGUNDY = (0.31, 0.047, 0.157)
PERIWINKLE = (0.773, 0.824, 0.973)
DOT = (0.929, 0.949, 1.0)


def f2(v: float) -> str:
    s = f'{v:.2f}'.rstrip('0').rstrip('.')
    return '0' if s in ('-0', '') else s


def near(a, b, tol=0.01):
    return a is not None and all(abs(x - y) < tol for x, y in zip(a, b))


def path_d(drawings, dx=0.0, dy=0.0) -> str:
    """SVG path data of PyMuPDF drawings (lines, curves, rects, quads), shifted by (dx, dy)."""
    out = []
    for d in drawings:
        cur = None
        start = None
        for it in d['items']:
            kind = it[0]
            if kind == 're':
                r = it[1]
                out.append(f'M{f2(r.x0 + dx)} {f2(r.y0 + dy)}H{f2(r.x1 + dx)}V{f2(r.y1 + dy)}H{f2(r.x0 + dx)}Z')
                cur = None
                continue
            if kind == 'qu':
                q = it[1]
                pts = [q.ul, q.ur, q.lr, q.ll]
                out.append('M' + 'L'.join(f'{f2(p.x + dx)} {f2(p.y + dy)}' for p in pts) + 'Z')
                cur = None
                continue
            p0 = it[1]
            if cur is None or abs(cur.x - p0.x) > 1e-3 or abs(cur.y - p0.y) > 1e-3:
                if cur is not None:
                    out.append('Z')
                out.append(f'M{f2(p0.x + dx)} {f2(p0.y + dy)}')
                start = p0
            if kind == 'l':
                p1 = it[2]
                out.append(f'L{f2(p1.x + dx)} {f2(p1.y + dy)}')
                cur = p1
            elif kind == 'c':
                _, a, b, c, e = it
                out.append(f'C{f2(b.x + dx)} {f2(b.y + dy)} {f2(c.x + dx)} {f2(c.y + dy)} {f2(e.x + dx)} {f2(e.y + dy)}')
                cur = e
        if cur is not None:
            out.append('Z')
    return ''.join(out)


ANGLES = 40


def dot_polygons(dots, dx, dy) -> str:
    """
    Each dot in the file is a circle plus a slightly rough twin on top (a hand-drawn edge). Drawn verbatim that is
    ~500 kB of curves; the union of the two, sampled every 360/ANGLES degrees around the circle's centre, keeps the
    rough edge at 1/10 pt and is small. The rough twin is star-shaped around the centre, so the union is the larger
    radius at each angle.
    """
    circles = [d for d in dots if len(d['items']) == 4]
    rough = [d for d in dots if len(d['items']) != 4]
    out = []
    for c in circles:
        r = c['rect']
        cx, cy, rc = (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, (r.width + r.height) / 4
        twin = min(rough, key=lambda d: math.hypot((d['rect'].x0 + d['rect'].x1) / 2 - cx, (d['rect'].y0 + d['rect'].y1) / 2 - cy), default=None)
        best = [rc] * ANGLES
        if twin is not None and math.hypot((twin['rect'].x0 + twin['rect'].x1) / 2 - cx, (twin['rect'].y0 + twin['rect'].y1) / 2 - cy) < 1:
            radii: list[list[float]] = [[] for _ in range(ANGLES)]
            for it in twin['items']:
                if it[0] != 'c':
                    continue
                p0, p1, p2, p3 = it[1:]
                for k in range(8):
                    t = k / 8
                    x = (1 - t) ** 3 * p0.x + 3 * (1 - t) ** 2 * t * p1.x + 3 * (1 - t) * t * t * p2.x + t ** 3 * p3.x
                    y = (1 - t) ** 3 * p0.y + 3 * (1 - t) ** 2 * t * p1.y + 3 * (1 - t) * t * t * p2.y + t ** 3 * p3.y
                    a = math.atan2(y - cy, x - cx) % (2 * math.pi)
                    radii[int(a / (2 * math.pi) * ANGLES) % ANGLES].append(math.hypot(x - cx, y - cy))
            best = [max(rc, max(v)) if v else rc for v in radii]
        pts = [(cx + best[i] * math.cos((i + 0.5) * 2 * math.pi / ANGLES) + dx, cy + best[i] * math.sin((i + 0.5) * 2 * math.pi / ANGLES) + dy) for i in range(ANGLES)]
        s = f'M{pts[0][0]:.1f} {pts[0][1]:.1f}'
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            s += f'l{bx - ax:.1f} {by - ay:.1f}'
        out.append(s.replace('-0.0', '0.0').replace('.0 ', ' ').replace('.0l', 'l') + 'Z')
    return ''.join(out)


def art(drawings):
    r = drawings[0]['rect']
    for d in drawings[1:]:
        r = r | d['rect']
    return {'box': [round(r.x0, 2), round(r.y0, 2), round(r.width, 2), round(r.height, 2)], 'd': path_d(drawings)}


def main():
    doc = pymupdf.open(str(AI))
    page = doc[0]
    dr = page.get_drawings()

    # The burgundy and periwinkle glyph-like shapes: the header symbol (top left) and the nav icons (bottom row).
    small = [d for d in dr if near(d.get('fill'), BURGUNDY) and d['rect'].y1 < 90 and d['rect'].x1 < 110]
    assert len(small) == 1, small
    nav = sorted((d for d in dr if d['rect'].y0 > 990 and (near(d.get('fill'), BURGUNDY) or near(d.get('fill'), PERIWINKLE))), key=lambda d: d['rect'].x0)
    # five icons, left to right; the return icon is two shapes (arrow head and loop)
    groups: list[list] = []
    for d in nav:
        if groups and d['rect'].x0 < groups[-1][-1]['rect'].x1 + 4:
            groups[-1].append(d)
        else:
            groups.append([d])
    assert len(groups) == 5, [len(g) for g in groups]
    # five icons in the file; the fifth (return) is replaced by the owner's Asset 201.svg (src/ipad/art/returnIcon.ts)
    icons = dict(zip(['today', 'recipes', 'reading', 'mycurl'], (art(g) for g in groups[:4])))

    # The dot pattern: PyMuPDF lists the tile's dots in page coordinates (pattern matrix applied); the tile repeats
    # every XStep x YStep pattern units.
    pat = doc.xref_get_key(page.xref, 'Resources/Pattern/P0')
    xref = int(pat[1].split()[0])
    m = [float(v) for v in doc.xref_get_key(xref, 'Matrix')[1].strip('[]').split()]
    xstep = float(doc.xref_get_key(xref, 'XStep')[1]) * m[0]
    ystep = float(doc.xref_get_key(xref, 'YStep')[1]) * m[3]
    dots = [d for d in dr if near(d.get('fill'), DOT)]
    # tile origin: pattern space (0, YStep) is its top-left corner; PDF y is up, the page's y is down
    page_h = page.rect.height
    ox = m[4]
    oy = page_h - (m[5] + float(doc.xref_get_key(xref, 'YStep')[1]) * m[3])
    tile_d = dot_polygons(dots, -ox, -oy)
    # where the page's (0, 0) falls inside the tile
    tile = {'w': round(xstep, 3), 'h': round(ystep, 3), 'x': round(-ox % xstep, 3), 'y': round(-oy % ystep, 3), 'd': tile_d, 'count': tile_d.count('M')}

    # the chevron: glyph 'rightChevron' of the embedded Pyeojin Gothic SemiBold subset
    chevron = None
    for f in page.get_fonts():
        if 'PyeojinGothic-SemiBold' not in f[3]:
            continue
        _, _, _, buf = doc.extract_font(f[0])
        cff = CFFFontSet()
        cff.decompile(io.BytesIO(buf), None)
        top = cff[cff.fontNames[0]]
        cs = top.CharStrings
        g = cs['rightChevron']
        upm = round(1 / top.FontMatrix[0])
        pen = SVGPathPen(cs, ntos=lambda v: (f'{v:.4f}'.rstrip('0').rstrip('.') or '0'))
        g.draw(TransformPen(pen, (1 / upm, 0, 0, -1 / upm, 0, 0)))
        bp = BoundsPen(cs)
        g.draw(bp)
        x0, y0, x1, y1 = bp.bounds
        g.decompile()
        chevron = {'d': pen.getCommands(), 'advance': round(g.width / upm, 4) if hasattr(g, 'width') else None,
                   'box': [round(x0 / upm, 4), round(-y1 / upm, 4), round((x1 - x0) / upm, 4), round((y1 - y0) / upm, 4)]}
    assert chevron, 'no chevron glyph'

    lines = [
        '// Generated by scripts/ipad/design_art.py (npm run ipad:design-art) from',
        '// BI정리/symbol_261126_1Artboard 11 copy_오늘탭디자인.ai — do not edit.',
        '// Units: the file\'s points (y down), except CHEVRON, which is in em (baseline at y = 0, pen at x = 0).',
        '',
        'export interface DesignArt { box: [number, number, number, number]; d: string }',
        'export type NavIconName = \'today\' | \'recipes\' | \'reading\' | \'mycurl\'',
        '',
        '/** The small C symbol: the symbol for small sizes (next to CURLOWN in the header). */',
        f'export const SMALL_SYMBOL: DesignArt = {json.dumps(art(small))}',
        '',
        '/** The bottom nav\'s tab icons, left to right (처음으로 has the owner\'s own: returnIcon.ts). */',
        'export const NAV_ICONS: Record<NavIconName, DesignArt> = {',
        *[f'  {k}: {json.dumps(v)},' for k, v in icons.items()],
        '}',
        '',
        '/** The › of [레시피 시작 ›] and [자세히 보기 ›]: box is the ink, advance the glyph\'s width. */',
        f'export const CHEVRON = {json.dumps(chevron)} as const',
        '',
        '/**',
        ' * One tile of the page\'s dot pattern (w x h pt, its dots in d) and where the page\'s top-left corner falls in it',
        ' * (x, y): a tile placed at (-x, -y) and repeated lines the dots up with the design.',
        ' */',
        f'export const DOT_TILE = {json.dumps(tile)} as const',
        '',
    ]
    OUT.write_text('\n'.join(lines))
    print(f'wrote {OUT.relative_to(ROOT)}: small symbol, {len(icons)} nav icons, chevron, {len(dots)} dots in a {xstep:.1f} x {ystep:.1f} pt tile')


if __name__ == '__main__':
    main()
