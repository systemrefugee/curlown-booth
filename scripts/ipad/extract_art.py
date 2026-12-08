"""Copy the iPad demo's brand art out of the designer's files, path for path.

Run:  npm run ipad:art
Needs Inkscape and Ghostscript. Reads BI정리/ (CURLOWN_BI, default ROOT/../../../../BI정리, as the booth script):
  symbol_261126_1.ai, artboards by name: "icons", "logotype-a", "symbol-default", "Artboard 8" (pattern tiles) and,
    per strand, "<prefix>-full" / "<prefix>-half" (STRAND_SOURCES: long-a, long-wavy, long-curly, long-spiral)
  label-design-261118-3-outlinedai.ai, artboards W13-L C22-L S22-L W13-S C22-S S22-S: the hair silhouettes
Writes, under --out (default src/ipad):
  art.generated.ts          icons, wordmark, symbol, silhouettes and strands (path data verbatim, artboard points;
                            the page draws them in currentColor)
  art/patterns/p1-p8.svg    the eight pattern tiles of "Artboard 8" in reading order, in their own colours
  strand-time/<key>/NN.png  per strand, one draw-time map per loop (see extract_strand)

Options: --symbol FILE, --label FILE, --out DIR, --strand KEY=PREFIX (repeatable, adds to or replaces STRAND_SOURCES).
Everything is written to a staging folder first and swapped in once the whole run has worked.

The strand method is scripts/booth/extract_art.py's: trace the strand's centre line (the skeleton of <prefix>-full,
followed straight through each loop's crossing), measure how far the stroke reaches to each side, and write one
draw-time map per loop in which every ink pixel holds the index of the line point it belongs to. Revealing a loop
where that time has passed draws it as drawn, thick and thin parts included, with a leading edge straight across the
stroke; nothing is reshaped. One change: what counts as ink no longer depends on the art's colour (INK_COVERAGE), so
long-a in burgundy gives exactly the booth's long-a in chocolate.
The other strands differ in how their paths divide into tail, loops, hook and straight run (STRAND_SHAPES): curly
as long-a, one path per loop; spiral two paths per coil, traced piece by piece; wavy's waves are cut again, along a
vertical line, where they settle into the straight run.
"""

import argparse
import copy
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, label, median_filter, uniform_filter1d
from scipy.spatial import cKDTree
from skimage.measure import approximate_polygon, find_contours
from skimage.morphology import skeletonize
from svgpathtools import CubicBezier, Line, parse_path

sys.path.insert(0, os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib")))
from ai_artboards import artboard_page  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "../.."))
BI = os.environ.get("CURLOWN_BI") or os.path.normpath(os.path.join(ROOT, "../../../../BI정리"))
SYMBOL_FILE = "symbol_261126_1.ai"
LABEL_FILE = "label-design-261118-3-outlinedai.ai"
BURGUNDY = "rgb(30.999756%, 4.699707%, 15.699768%)"  # the brand art's colour in symbol_261126_1.ai (#4F0C28)
LABEL_INK = "rgb(13.729858%, 12.159729%, 12.548828%)"  # the label file's black (#231F20)

# strand key -> artboard prefix ("<prefix>-full", "<prefix>-half"). Keys missing here are drawn as STRANDS.a. How
# each strand's paths divide into tail, loops, hook and straight run: STRAND_SHAPES.
STRAND_SOURCES = {"a": "long-a", "wavy": "long-wavy", "curly": "long-curly", "spiral": "long-spiral"}
STRAND_NAMES = ("a", "wavy", "curly", "spiral")
# loops each strand must have: long-a is the booth's strand (17 loops, as scripts/booth/extract_art.py asserts);
# wavy has 9 waves between the tail's half wave and the hook, curly 14 curls between the tail's and the hook's,
# spiral 25 coils after the tail's first
EXPECTED_LOOPS = {"a": 17, "wavy": 9, "curly": 14, "spiral": 25}

# Where each icon sits on the "icons" artboard (points); a filled path belongs to the box holding its centre. The
# captions under the icons fall outside every box (they are typeset text today; if outlined, they are dropped here).
ICON_BOXES = {
    "symbol": (230, 150, 380, 290), "loop": (510, 150, 660, 290), "spiral": (790, 150, 940, 290),
    "wave": (1075, 150, 1215, 290), "return": (230, 420, 380, 545), "question": (530, 420, 640, 545),
    "exclamation": (830, 420, 900, 545), "discovery": (1080, 420, 1230, 545),
}
# label artboard per silhouette (curl-length); the silhouette is the label's path centred in SILHOUETTE_BOX
SILHOUETTE_ARTBOARDS = {"W-L": "W13-L", "C-L": "C22-L", "S-L": "S22-L", "W-S": "W13-S", "C-S": "C22-S", "S-S": "S22-S"}
SILHOUETTE_BOX = (55, 195, 286, 425)
# The pattern tiles are drawn with a fine rough edge of ~0.2 pt Bézier pieces: verbatim, two tiles are 11-13 MB.
# Their paths are flattened and simplified to within this many points (0.2 device px when a tile covers the whole
# iPad screen) and pattern content that never shows inside its tile is left out.
PATTERN_TOLERANCE = 0.02

SVG_NS = "http://www.w3.org/2000/svg"
XLINK_NS = "http://www.w3.org/1999/xlink"
SVG = "{" + SVG_NS + "}"
HREF = "{" + XLINK_NS + "}href"
ET.register_namespace("", SVG_NS)
ET.register_namespace("xlink", XLINK_NS)

_svg_cache = {}


def page_svg(ai, name):
    """The artboard as Inkscape's plain SVG (artboard points, y down)."""
    key = (ai, name)
    if key not in _svg_cache:
        with tempfile.TemporaryDirectory() as t:
            out = os.path.join(t, "p.svg")
            subprocess.run(["inkscape", "--pdf-poppler", f"--pages={artboard_page(ai, name)}", "--export-type=svg",
                            "--export-plain-svg", f"--export-filename={out}", ai], check=True, capture_output=True)
            _svg_cache[key] = open(out, encoding="utf-8").read()
    return _svg_cache[key]


def art_paths(ai, name, fill):
    """The artboard's filled paths in `fill`, with their boxes (x0, y0, x1, y1). Typeset text is <use> glyphs and
    transformed paths, so it never shows up here."""
    paths = []
    for m in re.finditer(r"<path\b(.*?)/>", page_svg(ai, name), re.S):
        a = m.group(1)
        f = re.search(r'\sfill="([^"]*)"', a)
        if not f or f.group(1) != fill or 'transform="' in a:
            continue
        d = re.search(r'\sd="([^"]*)"', a).group(1).strip()
        x0, x1, y0, y1 = parse_path(d).bbox()
        paths.append({"d": d, "box": (x0, y0, x1, y1)})
    return paths


def centre(box):
    return (box[0] + box[2]) / 2, (box[1] + box[3]) / 2


def inside(pt, box):
    return box[0] <= pt[0] <= box[2] and box[1] <= pt[1] <= box[3]


def union(boxes):
    return (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))


def r(v):
    return round(v, 3)


def art(paths, box=None):
    x0, y0, x1, y1 = box or union([p["box"] for p in paths])
    return {"box": [r(x0), r(y0), r(x1 - x0), r(y1 - y0)], "paths": [p["d"] for p in paths]}


# ---------------------------------------------------------------------------------------------------------- icons

def extract_icons(ai):
    icons, dropped = {}, 0
    for p in art_paths(ai, "icons", BURGUNDY):
        c = centre(p["box"])
        names = [n for n, b in ICON_BOXES.items() if inside(c, b)]
        if names:
            icons.setdefault(names[0], []).append(p)
        else:
            dropped += 1
    assert set(icons) == set(ICON_BOXES), sorted(icons)
    return {name: art(icons[name]) for name in ICON_BOXES}, dropped


def extract_wordmark(ai):
    paths = sorted(art_paths(ai, "logotype-a", BURGUNDY), key=lambda p: p["box"][0])
    assert len(paths) == 7, f"CURLOWN should be 7 letters, found {len(paths)} paths"
    return art(paths)


def extract_symbol(ai):
    paths = art_paths(ai, "symbol-default", BURGUNDY)
    main = max(paths, key=lambda p: (p["box"][2] - p["box"][0]) * (p["box"][3] - p["box"][1]))
    mb = main["box"]  # the symbol is the big shape and whatever touches it; a caption sits apart below
    keep = [p for p in paths if p["box"][0] < mb[2] and p["box"][2] > mb[0] and p["box"][1] < mb[3] and p["box"][3] > mb[1]]
    return art(keep)


def extract_silhouettes(label_ai):
    found = {}
    for sid, board in SILHOUETTE_ARTBOARDS.items():
        found[sid] = [p for p in art_paths(label_ai, board, LABEL_INK) if inside(centre(p["box"]), SILHOUETTE_BOX)]
        assert found[sid], f"no silhouette on {board}"
    # one frame for all six, as on the label: short hair stays smaller than long, and nothing is cut off
    frame = union([p["box"] for ps in found.values() for p in ps])
    return {sid: art(ps, frame) for sid, ps in found.items()}


# -------------------------------------------------------------------------------------------------------- patterns

def d_box(d):
    x0, x1, y0, y1 = parse_path(d).bbox()
    return (x0, y0, x1, y1)


def href(el):
    return el.get(HREF) or el.get("href") or ""


def refs(el):
    out = []
    for e in el.iter():
        for v in e.attrib.values():
            out += re.findall(r"url\(#([^)]+)\)", v)
        if href(e).startswith("#"):
            out.append(href(e)[1:])
    return out


ARGS = {"M": 2, "L": 2, "C": 6, "Z": 0}


def flatten(d, tol=0.005):
    """Subpaths of an absolute M/L/C/Z path as point arrays, curves sampled to within `tol`."""
    subs, cur, cx, cy = [], [], 0.0, 0.0
    for c, args in re.findall(r"([MLCZ])([^MLCZ]*)", d):
        a = [float(x) for x in args.split()]
        assert len(a) == ARGS[c], f"{c} with {len(a)} numbers: only one coordinate set per command is read"
        if c == "M":
            if cur:
                subs.append(cur)
            cur, (cx, cy) = [(a[0], a[1])], (a[0], a[1])
        elif c == "L":
            cur.append((a[0], a[1]))
            cx, cy = a[0], a[1]
        elif c == "C":
            p0, p1, p2, p3 = np.array([cx, cy]), np.array(a[0:2]), np.array(a[2:4]), np.array(a[4:6])
            dev = max(np.linalg.norm(p1 - (2 * p0 + p3) / 3), np.linalg.norm(p2 - (p0 + 2 * p3) / 3))
            n = max(1, int(np.ceil(np.sqrt(dev / tol))))
            for k in range(1, n + 1):
                u = k / n
                m = 1 - u
                q = m ** 3 * p0 + 3 * m * m * u * p1 + 3 * m * u * u * p2 + u ** 3 * p3
                cur.append((q[0], q[1]))
            cx, cy = a[4], a[5]
        elif c == "Z" and cur:
            subs.append(cur)
            cur = []
    if cur:
        subs.append(cur)
    return [np.array(s) for s in subs]


def simplify(P, eps):
    """Douglas-Peucker: the fewest of P's points that keep every point within eps."""
    if len(P) < 3:
        return P
    keep = np.zeros(len(P), bool)
    keep[0] = keep[-1] = True
    stack = [(0, len(P) - 1)]
    while stack:
        i, j = stack.pop()
        if j <= i + 1:
            continue
        a, ab = P[i], P[j] - P[i]
        seg = P[i + 1:j]
        n = np.hypot(*ab)
        dist = np.hypot(*(seg - a).T) if n < 1e-12 else np.abs(ab[0] * (seg[:, 1] - a[1]) - ab[1] * (seg[:, 0] - a[0])) / n
        k = int(np.argmax(dist))
        if dist[k] > eps:
            keep[i + 1 + k] = True
            stack += [(i, i + 1 + k), (i + 1 + k, j)]
    return P[keep]


def num(v):
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("", "-0") else s


def compact_d(d):
    """The path within PATTERN_TOLERANCE as relative lines at 0.01 pt, when that is shorter (a few long curves are
    not). Zero-area subpaths (they paint nothing) go."""
    if not re.fullmatch(r"[MLCZ0-9.\s-]*", d):
        return d  # only Inkscape's absolute M/L/C/Z output is rewritten
    out = []
    for P in flatten(d):
        Q = np.round(simplify(P, PATTERN_TOLERANCE), 2)
        if len(Q) < 3:
            continue
        steps = np.diff(Q, axis=0)
        out.append(f"M{num(Q[0, 0])} {num(Q[0, 1])}l" + " ".join(f"{num(x)} {num(y)}" for x, y in steps) + "z")
    lines = "".join(out).replace(" -", "-")
    return lines if len(lines) < len(d) else d


def content_box(el, byid):
    """Bounds of a pattern content element (its own coordinates), or None when it can't be told (then it is kept)."""
    if any(e.get("transform") for e in el.iter()):
        return None
    if el.tag == SVG + "path":
        return d_box(el.get("d"))
    if el.tag != SVG + "g":
        return None
    clip = re.fullmatch(r"url\(#([^)]+)\)", el.get("clip-path", ""))
    if clip:
        cp = byid[clip.group(1)]
        if cp.get("clipPathUnits") == "objectBoundingBox" or any(x.get("transform") for x in cp.iter()):
            return None
        cps = [p for p in cp.iter(SVG + "path")]
        if cps:
            return union([d_box(p.get("d")) for p in cps])
    ps = [p for p in el.iter(SVG + "path")]
    return union([d_box(p.get("d")) for p in ps]) if ps and not el.findall(".//" + SVG + "use") else None


def shows_in(box, w, h, win):
    """Whether content within `box` shows through a pattern of w x h tiles (content clipped to each tile) in `win`."""
    cx0, cy0, cx1, cy1 = max(box[0], 0), max(box[1], 0), min(box[2], w), min(box[3], h)
    if cx0 >= cx1 or cy0 >= cy1:
        return False
    for i in range(int(np.floor((win[0] - cx1) / w)), int(np.ceil((win[2] - cx0) / w)) + 1):
        for j in range(int(np.floor((win[1] - cy1) / h)), int(np.ceil((win[3] - cy0) / h)) + 1):
            if cx0 + i * w < win[2] and cx1 + i * w > win[0] and cy0 + j * h < win[3] and cy1 + j * h > win[1]:
                return True
    return False


def cull_pattern(pattern, tile, byid, copies):
    """Leave out the pattern's content that never shows inside `tile` (user space). Works on `copies` of the defs."""
    m = re.fullmatch(r"matrix\(([^)]*)\)", pattern.get("patternTransform", "matrix(1,0,0,1,0,0)").strip())
    if not m or pattern.get("x", "0") != "0" or pattern.get("y", "0") != "0" or pattern.get("patternUnits") != "userSpaceOnUse":
        return 0  # only plain patterns are culled: tiles at the origin, content in the pattern's own units...
    a, b, c, dd, e, f = [float(v) for v in re.split(r"[\s,]+", m.group(1).strip())]
    w, h = float(pattern.get("width")), float(pattern.get("height"))
    if b or c or pattern.get("viewBox", f"0 0 {w:g} {h:g}").split() not in (["0", "0", pattern.get("width"), pattern.get("height")], ["0", "0", f"{w:g}", f"{h:g}"]):
        return 0  # ...and a scale or flip, no rotation or skew
    xs = sorted([(tile[0] - e) / a, (tile[2] - e) / a])
    ys = sorted([(tile[1] - f) / dd, (tile[3] - f) / dd])
    win = (xs[0] - 1, ys[0] - 1, xs[1] + 1, ys[1] + 1)  # a point of margin for anti-aliasing
    dropped = 0
    for use in pattern.iter(SVG + "use"):
        src = copies.get(href(use)[1:])
        if src is None or src.get("transform") or use.get("transform") or float(use.get("x", 0)) or float(use.get("y", 0)):
            continue
        for child in list(src):
            box = content_box(child, byid)
            if box is not None and not shows_in(box, w, h, win):
                src.remove(child)
                dropped += 1
    return dropped


def extract_patterns(ai, out_dir):
    root = ET.fromstring(page_svg(ai, "Artboard 8"))
    byid = {e.get("id"): e for e in root.iter() if e.get("id")}
    body = [e for e in root if e.tag != SVG + "defs"]
    tiles = []
    for el in body:  # a tile is a rectangle filled with an Illustrator pattern, clipped to itself
        p = el.find(SVG + "path") if el.tag == SVG + "g" else None
        if p is not None and p.get("fill", "").startswith("url(#pattern"):
            tiles.append({"rect": d_box(p.get("d")), "els": [], "pattern": re.search(r"#([^)]+)", p.get("fill")).group(1)})
    assert len(tiles) == 8, f"Artboard 8 should hold 8 pattern tiles, found {len(tiles)}"
    for el in body:  # each tile's own background and pattern, in paint order
        boxes = [d_box(p.get("d")) for p in el.iter(SVG + "path")]
        c = centre(union(boxes))
        owner = [t for t in tiles if inside(c, t["rect"])]
        assert len(owner) == 1, f"{el.get('id')} belongs to {len(owner)} tiles"
        owner[0]["els"].append(el)
    mid = np.mean([t["rect"][1] for t in tiles])
    tiles.sort(key=lambda t: (t["rect"][1] > mid, t["rect"][0]))  # reading order: top row, then bottom row
    assert sum(t["rect"][1] > mid for t in tiles) == 4, "pattern tiles should be 4 x 2"

    pdir = os.path.join(out_dir, "art", "patterns")
    os.makedirs(pdir, exist_ok=True)
    for fn in os.listdir(pdir):
        if fn.endswith(".svg"):
            os.remove(os.path.join(pdir, fn))
    report = []
    order = {id(e): k for k, e in enumerate(root.iter())}
    for n, tile in enumerate(tiles, 1):
        need, todo = [], [i for el in tile["els"] for i in refs(el)]
        while todo:  # every def the tile uses, and the defs those use
            i = todo.pop()
            if i not in need:
                need.append(i)
                todo += refs(byid[i])
        top = [i for i in need if not any(byid[i] is not byid[j] and byid[i] in byid[j].iter() for j in need)]
        top.sort(key=lambda i: order[id(byid[i])])
        copies = {}
        defs = ET.Element(SVG + "defs")
        for i in top:
            el = copy.deepcopy(byid[i])
            defs.append(el)
            copies.update({e.get("id"): e for e in el.iter() if e.get("id")})
        culled = cull_pattern(copies[tile["pattern"]], tile["rect"], byid, copies)
        x0, y0, x1, y1 = tile["rect"]
        svg = ET.Element(SVG + "svg", {"viewBox": f"{num(x0)} {num(y0)} {num(x1 - x0)} {num(y1 - y0)}",
                                       "width": num(x1 - x0), "height": num(y1 - y0)})
        svg.append(defs)
        for el in tile["els"]:
            svg.append(copy.deepcopy(el))
        live, todo = set(), [i for el in svg if el is not defs for i in refs(el)]
        while todo:  # the defs still in use once the hidden content is gone
            i = todo.pop()
            if i not in live:
                live.add(i)
                todo += refs(copies[i])
        for el in list(defs):
            if not any(e.get("id") in live for e in el.iter()):
                defs.remove(el)
        used = set(refs(svg))
        for e in svg.iter():
            e.text = e.tail = None
            if e.get("id") and e.get("id") not in used:
                del e.attrib["id"]
            if e.tag == SVG + "path":
                e.set("d", compact_d(e.get("d")))
        data = ET.tostring(svg, encoding="unicode")
        with open(os.path.join(pdir, f"p{n}.svg"), "w", encoding="utf-8") as fh:
            fh.write(data + "\n")
        report.append((f"p{n}", tile["pattern"], culled, len(data) // 1024))
    return report


# --------------------------------------------------------------------------------------------------------- strands

SCALE = 4  # raster px per point for the centre line
N8 = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]
# A pixel is ink where the art covers more than this share of it: the booth's grey < 128 on its chocolate art
# (grey 54), as a share of the art colour's own grey (fill_grey) so the colour doesn't move the edge. On the darker
# burgundy art (grey 40), grey < 128 also takes in fainter edge pixels, the strokes fatten, and the centre line cuts
# across three of long-a's loops.
INK_COVERAGE = (255 - 128) / (255 - 54)
STEP = 1.5  # points between samples of the drawing order
_grey_cache = {}


def render_gray(ai, page, dpi):
    with tempfile.TemporaryDirectory() as t:
        out = os.path.join(t, "p.png")
        subprocess.run(["gs", "-q", "-dNOPAUSE", "-dBATCH", "-sDEVICE=pnggray", f"-r{dpi}", "-dGraphicsAlphaBits=4",
                        "-dUseCropBox", f"-dFirstPage={page}", f"-dLastPage={page}", f"-sOutputFile={out}", ai], check=True)
        return np.asarray(Image.open(out).convert("L"))


def fill_grey(fill):
    """The grey Ghostscript renders the art colour `fill` as (as render_gray does), from a one-colour swatch, so what
    counts as ink follows the art's known colour rather than whichever pixel of the artboard happens to be darkest."""
    if fill not in _grey_cache:
        r_, g_, b_ = (float(v) / 100 for v in re.findall(r"([\d.]+)%", fill))
        content = f"{r_:.8f} {g_:.8f} {b_:.8f} rg 0 0 10 10 re f".encode()
        objs = [b"<< /Type /Catalog /Pages 2 0 R >>", b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
                b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 10 10] /Contents 4 0 R >>",
                b"<< /Length %d >>\nstream\n%s\nendstream" % (len(content), content)]
        pdf, offsets = bytearray(b"%PDF-1.4\n"), []
        for i, o in enumerate(objs, 1):
            offsets.append(len(pdf))
            pdf += b"%d 0 obj\n%s\nendobj\n" % (i, o)
        xref = len(pdf)
        pdf += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objs) + 1) + b"".join(b"%010d 00000 n \n" % o for o in offsets)
        pdf += b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(objs) + 1, xref)
        with tempfile.TemporaryDirectory() as t:
            src, out = os.path.join(t, "swatch.pdf"), os.path.join(t, "swatch.png")
            with open(src, "wb") as fh:
                fh.write(pdf)
            subprocess.run(["gs", "-q", "-dNOPAUSE", "-dBATCH", "-sDEVICE=pnggray", f"-r{72 * SCALE}",
                            "-dGraphicsAlphaBits=4", f"-sOutputFile={out}", src], check=True)
            grey = np.asarray(Image.open(out).convert("L"))
        assert grey.min() == grey.max(), f"a swatch of {fill} should render as one grey"
        _grey_cache[fill] = int(grey[0, 0])
    return _grey_cache[fill]


def strand_ink(ai, board):
    """The artboard's ink at SCALE px per point."""
    grey = render_gray(ai, artboard_page(ai, board), 72 * SCALE).astype(int)
    return 255 - grey > INK_COVERAGE * (255 - fill_grey(BURGUNDY))


def trace(ink, start_at=None):
    """The ink shape's centre line: its skeleton walked from one end to the other, straight on through each crossing;
    points (x, y) and the half-width there, in points. By default from the leftmost end to the rightmost (a whole
    strand, tail tip to hook end); with start_at (x, y), from the end nearest that point to the end farthest from it
    along the skeleton (one piece of a strand)."""
    skel = skeletonize(ink)
    dist = distance_transform_edt(ink)
    H, W = skel.shape

    def nbrs(p):
        y, x = p
        return [(y + dy, x + dx) for dy, dx in N8 if 0 <= y + dy < H and 0 <= x + dx < W and skel[y + dy, x + dx]]

    def ends():
        ys, xs = np.nonzero(skel)
        return sorted([(y, x) for y, x in zip(ys, xs) if len(nbrs((y, x))) == 1], key=lambda p: p[1])

    def pick(e):
        if start_at is None:
            return e[0], e[-1]
        s = min(e, key=lambda p: (p[1] - start_at[0] * SCALE) ** 2 + (p[0] - start_at[1] * SCALE) ** 2)
        far, todo = {s: 0}, [s]
        for p in todo:  # breadth first along the skeleton
            for q in nbrs(p):
                if q not in far:
                    far[q] = far[p] + 1
                    todo.append(q)
        return s, max((q for q in e if q != s), key=lambda q: far.get(q, -1))

    changed = True  # prune short spurs (corners), keeping the two strand ends
    while changed:
        changed = False
        e = ends()
        keep = set(pick(e))
        for p in e:
            if p in keep:
                continue
            branch, prev, cur = [p], None, p
            while len(nbrs(cur)) <= 2 and len(branch) <= 10 * SCALE:
                nb = [q for q in nbrs(cur) if q != prev and q not in branch]
                if len(nb) != 1:
                    break
                prev, cur = cur, nb[0]
                branch.append(cur)
            if len(branch) <= 10 * SCALE and len(nbrs(cur)) > 2:
                for q in branch[:-1]:
                    skel[q] = False
                changed = True
    start, goal = pick(ends())
    path, visits = [start], {start: 1}
    while path[-1] != goal:
        cur, recent = path[-1], set(path[-8:])
        cand = [q for q in nbrs(cur) if q not in recent and visits.get(q, 0) < 2]
        assert cand, f"centre line stuck at {cur}"
        if len(cand) > 1:  # at a crossing, carry straight on
            a, b = np.array(path[max(0, len(path) - 12)]), np.array(path[-1])
            d0 = (b - a) / (np.linalg.norm(b - a) or 1)

            def score(c):
                trail = [cur, c]
                for _ in range(14):
                    nx = [q for q in nbrs(trail[-1]) if q not in trail and q not in recent]
                    if not nx:
                        break
                    last = np.array(trail[-1]) - np.array(trail[-2])
                    trail.append(max(nx, key=lambda q: np.dot(np.array(q) - np.array(trail[-1]), last)))
                v = np.array(trail[-1]) - np.array(cur)
                return float(np.dot(v / (np.linalg.norm(v) or 1), d0)) - 0.5 * visits.get(c, 0)

            cand = [max(cand, key=score)]
        path.append(cand[0])
        visits[cand[0]] = visits.get(cand[0], 0) + 1
    pts = np.array(path, float)[:, ::-1] / SCALE
    rad = np.array([dist[p] for p in path]) / SCALE
    return pts, rad


def raster_fill(d, shape):
    """Rasterise a path at SCALE: (inside by winding, inside by even-odd). Where they differ, the drawn strokes overlap."""
    path = parse_path(d)
    edges = []
    for sub_ in path.continuous_subpaths():
        pts = []
        for seg_ in sub_:
            n = max(8, int(seg_.length() * SCALE / 2))
            pts.extend(seg_.point(k / n) for k in range(n))
        pts.append(sub_.end)
        z = np.array([(q.real * SCALE, q.imag * SCALE) for q in pts])
        edges.append(np.c_[z[:-1], z[1:]])
    e = np.concatenate(edges)
    H, W = shape
    wind = np.zeros(shape, bool)
    odd = np.zeros(shape, bool)
    xs_ = np.arange(W) + 0.5
    for row in range(int(max(0, e[:, [1, 3]].min() - 1)), int(min(H, e[:, [1, 3]].max() + 2))):
        y = row + 0.5
        y0, y1 = e[:, 1], e[:, 3]
        hit = ((y0 <= y) & (y1 > y)) | ((y1 <= y) & (y0 > y))
        if not hit.any():
            continue
        h = e[hit]
        x = h[:, 0] + (y - h[:, 1]) * (h[:, 2] - h[:, 0]) / (h[:, 3] - h[:, 1])
        sign = np.where(h[:, 3] > h[:, 1], 1, -1)
        order = np.argsort(x)
        x, sign = x[order], sign[order]
        w = np.cumsum(sign)
        idx_ = np.searchsorted(x, xs_)
        wsum = np.r_[0, w][idx_]
        wind[row] = wsum != 0
        odd[row] = idx_ % 2 == 1
    return wind, odd


def piece_line(d, shape, start_at):
    """One path's own ink (rasterised on the artboard) and its centre line, from the end nearest start_at (x, y)."""
    own, _ = raster_fill(d, shape)
    ys_, xs_ = np.nonzero(own)
    m = 2 * SCALE
    y0, x0 = max(0, ys_.min() - m), max(0, xs_.min() - m)
    y1, x1 = min(shape[0], ys_.max() + m + 1), min(shape[1], xs_.max() + m + 1)
    pts, rad = trace(own[y0:y1, x0:x1], (start_at[0] - x0 / SCALE, start_at[1] - y0 / SCALE))
    return pts + [x0 / SCALE, y0 / SCALE], rad, own


def one_lap(xs, ys, rs, near=1.5, lap=20):
    """The line samples with every second lap left out. Where a curl's two strokes cross at so shallow an angle that
    their skeletons merge into one stretch (curly's), the walk can only leave the curl after going round it again;
    a crossing proper re-runs only a few samples, a second lap at least `lap`. The line keeps the first lap and goes
    on from where the second one ends."""
    pts = np.c_[xs, ys]
    tree = cKDTree(pts)
    earlier = [[i for i in tree.query_ball_point(pts[j], near) if i < j - 25] for j in range(len(pts))]
    keep = np.ones(len(pts), bool)
    j = 0
    while j < len(pts):
        k = j
        while k < len(pts) and earlier[k]:
            k += 1
        if k - j >= lap:  # samples j .. k-1 run over an earlier stretch: from where the first lap reached the second
            keep[min(earlier[k - 1]) + 1:k] = False  # lap's end, go straight on after it
        j = k + 1
    return xs[keep], ys[keep], rs[keep]


def samples(pts, rad, ink):
    """The drawing order along a traced line: every STEP pt, the point, how far the stroke reaches to its left and
    right (measured on `ink` along the line's normal, stopping at the hole or the edge; capped where two strokes cross)
    and the line's direction (rad), so a band swept along the line with those widths rebuilds the stroke with a flat
    leading edge, no round pen tip. Returns xs, ys, reach left, reach right, direction."""
    seg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    si = np.arange(0, seg[-1], STEP)
    xs, ys, rs = one_lap(np.interp(si, seg, pts[:, 0]), np.interp(si, seg, pts[:, 1]), np.interp(si, seg, rad))
    H, W = ink.shape
    # through a crossing the traced line kinks around the junction: bridge each crossing stretch (another stretch
    # of the line runs within 10 pt) with a smooth curve from where it enters to where it leaves
    tree_all = cKDTree(np.c_[xs, ys])
    crossing = np.array([any(abs(m - j) > 25 for m in tree_all.query_ball_point((xs[j], ys[j]), 10.0)) for j in range(len(xs))])
    runs, j = [], 0
    while j < len(xs):
        if crossing[j]:
            k_ = j
            while k_ + 1 < len(xs) and crossing[k_ + 1]:
                k_ += 1
            runs.append((j, k_))
            j = k_ + 1
        else:
            j += 1
    for a_, b_ in runs:
        i0_, i1_ = max(0, a_ - 1), min(len(xs) - 1, b_ + 1)
        if i0_ < 2 or i1_ > len(xs) - 3:
            continue
        p0, p1 = np.array([xs[i0_], ys[i0_]]), np.array([xs[i1_], ys[i1_]])
        t0 = np.array([xs[i0_] - xs[i0_ - 2], ys[i0_] - ys[i0_ - 2]]); t0 /= np.linalg.norm(t0)
        t1 = np.array([xs[i1_ + 2] - xs[i1_], ys[i1_ + 2] - ys[i1_]]); t1 /= np.linalg.norm(t1)
        chord = np.linalg.norm(p1 - p0)
        for j in range(a_, b_ + 1):
            u = (j - i0_) / (i1_ - i0_)
            h00, h10, h01, h11 = 2*u**3 - 3*u**2 + 1, u**3 - 2*u**2 + u, -2*u**3 + 3*u**2, u**3 - u**2
            pt = h00 * p0 + h10 * chord * t0 + h01 * p1 + h11 * chord * t1
            xs[j], ys[j] = pt
    k2 = 2
    dx = np.r_[xs[k2:], [xs[-1]] * k2] - np.r_[[xs[0]] * k2, xs[:-k2]]
    dy = np.r_[ys[k2:], [ys[-1]] * k2] - np.r_[[ys[0]] * k2, ys[:-k2]]
    ang = np.arctan2(dy, dx)

    def reach(x, y, nx, ny, cap):
        t = 0.0
        while t < cap:
            px, py = int(round((x + nx * t) * SCALE)), int(round((y + ny * t) * SCALE))
            if not (0 <= px < W and 0 <= py < H) or not ink[py, px]:
                return t
            t += 0.25
        return cap

    hl, hr = np.zeros_like(xs), np.zeros_like(xs)
    for j in range(len(xs)):
        nx, ny = -np.sin(ang[j]), np.cos(ang[j])
        cap = min(1.7 * rs[j] + 1.5, 24.0)
        hl[j], hr[j] = reach(xs[j], ys[j], nx, ny, cap), reach(xs[j], ys[j], -nx, -ny, cap)
    # at a crossing the measured reach runs into the other stroke: take it from just before and after, so each
    # stroke keeps its own width straight through; then smooth along the line
    free = np.nonzero(~crossing)[0]
    if crossing.any():
        hl[crossing] = np.interp(np.nonzero(crossing)[0], free, hl[free])
        hr[crossing] = np.interp(np.nonzero(crossing)[0], free, hr[free])
    hl = uniform_filter1d(hl, size=9, mode="nearest")
    hr = uniform_filter1d(hr, size=9, mode="nearest")
    return xs, ys, hl, hr, ang


# The designer's strand paths, cut and joined along vertical lines. Splitting splits each curve exactly where it
# crosses the line, so what is kept is the designer's outline itself, closed along the cut.

def path_ys(d, x):
    """Where (sorted heights) the outline of path d crosses the vertical line at x."""
    ys = set()
    for seg in parse_path(d):
        c = np.real(np.array(seg.poly().coeffs, complex))
        c[-1] -= x
        if not np.any(c[:-1]):
            continue  # a vertical line segment or a point
        for t in np.roots(c):
            if abs(t.imag) < 1e-9 and -1e-9 <= t.real <= 1 + 1e-9:
                ys.add(round(float(seg.point(min(1.0, max(0.0, t.real))).imag), 6))
    return sorted(ys)


def span(d, x):
    """Top and bottom of path d on the vertical line at x."""
    ys = path_ys(d, x)
    assert len(ys) >= 2, f"no ink at x {x:.2f}"
    return ys[0], ys[-1]


def edge_at(d, x, tol=0.1):
    """The straight vertical edge of path d at x (within tol) as (x, top, bottom): a cut the designer made straight
    across the strand."""
    for s in parse_path(d):
        if isinstance(s, Line) and abs(s.start.real - s.end.real) < 0.01 and abs(s.start.real - x) <= tol:
            return s.start.real, min(s.start.imag, s.end.imag), max(s.start.imag, s.end.imag)
    raise AssertionError(f"no straight cut at x {x:.2f}")


def first_x(f, a, b, step=0.25):
    """The first x in [a, b] where f(x) >= 0, to 0.001 pt."""
    prev, x = float(a), float(a)
    while x <= b:
        if f(x) >= 0:
            if x == a:
                return x
            lo, hi = prev, x
            while hi - lo > 1e-3:
                mid = (lo + hi) / 2
                lo, hi = (lo, mid) if f(mid) >= 0 else (mid, hi)
            return hi
        prev, x = x, x + step
    raise AssertionError(f"not found between x {a:.2f} and {b:.2f}")


def num3(v):
    s = f"{v:.3f}".rstrip("0").rstrip(".")
    return "0" if s in ("", "-0") else s


def seg_d(s):
    pt = lambda z: f"{num3(z.real)} {num3(z.imag)}"
    if isinstance(s, Line):
        return f"L {pt(s.end)}"
    assert isinstance(s, CubicBezier), f"only lines and cubic curves are written, not {type(s).__name__}"
    return f"C {pt(s.control1)} {pt(s.control2)} {pt(s.end)}"


def outline_d(segs):
    return f"M {num3(segs[0].start.real)} {num3(segs[0].start.imag)} " + " ".join(seg_d(s) for s in segs) + " Z"


def clip_x(d, x, keep):
    """The part of the closed path d left of the vertical line at x (keep "left") or right of it ("right"), closed
    along the line. The line must cross the outline twice, as a line straight across a strand does."""
    side = 1 if keep == "right" else -1
    (sub,) = parse_path(d).continuous_subpaths()
    segs = list(sub)
    if abs(sub.end - sub.start) > 1e-9:
        segs.append(Line(sub.end, sub.start))
    parts = []
    for seg in segs:
        c = np.real(np.array(seg.poly().coeffs, complex))
        c[-1] -= x
        ts = sorted(t.real for t in (np.roots(c) if np.any(c[:-1]) else []) if abs(t.imag) < 1e-9 and 1e-9 < t.real < 1 - 1e-9)
        done = 0.0
        for t in ts:
            a, seg = seg.split((t - done) / (1 - done))
            parts.append(a)
            done = t
        parts.append(seg)
    inside = [side * (p.point(0.5).real - x) > 0 for p in parts]
    starts = [i for i in range(len(parts)) if inside[i] and not inside[i - 1]]
    assert len(starts) == 1, f"the line at x {x:.2f} should cross the path twice"
    run, i = [], starts[0]
    while inside[i % len(parts)]:
        run.append(parts[i % len(parts)])
        i += 1
    return outline_d(run)


def turn(d):
    """The area inside path d, signed by the way its outline turns."""
    a = 0.0
    for seg in parse_path(d):
        p = [seg.point(k / 16) for k in range(17)]
        a += sum(u.real * v.imag - v.real * u.imag for u, v in zip(p, p[1:]))
    return a / 2


def join(ds):
    """Closed paths as one path, every outline turned the same way so the fill stays where they overlap (nonzero);
    an outline already turning that way is kept as written."""
    out = []
    for d in ds:
        if turn(d) >= 0:
            out.append(d.strip())
        else:
            (sub,) = parse_path(d).continuous_subpaths()
            out.append(outline_d(list(sub.reversed())))
    return " ".join(out)


def widest(paths):
    return max(paths, key=lambda p: p["box"][2] - p["box"][0])


# How each strand's artboards divide into tail, loops, hook and straight run. Each returns the parts as path data;
# per loop: d, its box, x0 / x1 (where the straight run meets it: the run starts at x0 while it is still to be drawn,
# at x1 once it is drawn); cuts (where the centre line is split between loops) or, per loop, pieces (paths traced
# one by one, in drawing order, each from the end nearest a point); bar (the straight run); which holes to expect.

def shape_loops(prefix, full, half):
    """long-a (the booth's): each loop is its own path of -full, between the tail (leftmost path) and the hook
    (rightmost); -half is the tail, the first few loops, a plain rectangle (the straight run) and the same hook."""
    tail, loops, hook = full[0], full[1:-1], full[-1]
    bar = widest(half)
    half_loops = [p for p in half[1:-1] if p is not bar]
    assert [p["d"] for p in [half[0]] + half_loops] == [p["d"] for p in full[:1 + len(half_loops)]], \
        f"{prefix}-half should start with {prefix}-full's tail and loops"
    assert hook["d"] == half[-1]["d"], "both strands end in the same hook"
    bx0, by0, bx1, by1 = bar["box"]
    return {"tail": tail["d"], "hook": hook["d"], "parts": [tail["box"], hook["box"]],
            "loops": [{"d": p["d"], "box": p["box"], "x0": p["box"][0], "x1": p["box"][2]} for p in loops],
            "cuts": [loops[0]["box"][0]] + [p["box"][2] for p in loops],
            "bar": {"y0": by0, "y1": by1, "x1": bx1, "halfX0": bx0}, "holes": "each", "loose_holes": False,
            "note": f"half shares the tail and {len(half_loops)} loops"}


def shape_cut(prefix, full, half):
    """long-curly: each loop is its own path of -full, cut straight across the strand's bottom stroke; the tail and
    hook paths hold the first and last curl. -half's straight run sits higher than that stroke (it leaves its fifth
    curl halfway up) and meets the hook in a step, so the run is drawn where the designer cut: as high and as thick
    as the stroke at the cuts, all of which are the same."""
    tail, loops, hook = full[0], full[1:-1], full[-1]
    cuts = [p["box"][0] for p in loops] + [hook["box"][0]]
    _, y0, y1 = edge_at(hook["d"], cuts[-1])
    for a, b, x in zip([tail] + loops, loops + [hook], cuts):
        for p in (a, b):
            _, e0, e1 = edge_at(p["d"], x)
            assert abs(e0 - y0) < 0.05 and abs(e1 - y1) < 0.05, f"{prefix}: the cut at x {x:.2f} is not as the others"
    return {"tail": tail["d"], "hook": hook["d"], "parts": [tail["box"], hook["box"]],
            "loops": [{"d": p["d"], "box": p["box"], "x0": cuts[i], "x1": cuts[i + 1]} for i, p in enumerate(loops)],
            "cuts": cuts, "bar": {"y0": y0, "y1": y1, "x1": cuts[-1], "halfX0": widest(half)["box"][0]},
            "holes": "each", "loose_holes": True, "smooth_times": True, "edges": True, "soft_background": True,
            "note": "one path per loop, the straight run as high as the cuts"}


def shape_coils(prefix, full, half):
    """long-spiral: each coil is two paths of -full that start at the same x, its front (rising from the bottom,
    over the top, to a free tip) and the piece of bottom under it; the white crescents are gaps. The pen draws the
    front, then the bottom, which ends where the next coil starts. The first coil (one path, a loop round a hole)
    stays with the tail, as curly's first curl does, so every join of a coil and the straight run is a cut the
    designer made straight across the bottom; the run is as high and as thick as those cuts."""
    tail0, first, body, hook = full[0], full[1], full[2:-1], full[-1]
    coils = []
    for p in body:
        if coils and abs(p["box"][0] - coils[-1][0]["box"][0]) < 0.5:
            coils[-1].append(p)
        else:
            coils.append([p])
    assert all(len(c) == 2 for c in coils), f"{prefix}: every coil should be two paths"
    coils = [sorted(c, key=lambda p: p["box"][1]) for c in coils]  # the front reaches higher than the bottom piece
    _, y0, y1 = edge_at(hook["d"], hook["box"][0])
    starts = [c[0]["box"][0] for c in coils]
    x1s = []  # where the first coil and each coil's bottom piece end, cut straight across
    for p, x in [(first, starts[0])] + [(c[1], c[1]["box"][2]) for c in coils]:
        x, e0, e1 = edge_at(p["d"], x, tol=0.2)
        assert abs(e0 - y0) < 0.05 and abs(e1 - y1) < 0.05, f"{prefix}: the cut at x {x:.2f} is not as the hook's"
        x1s.append(x)
    for a, b in zip(x1s, starts + [hook["box"][0]]):
        assert -0.1 <= a - b <= 0.5, f"{prefix}: a gap or step at x {a:.2f}"
    mid = (y0 + y1) / 2
    loops = []
    for i, (front, bottom) in enumerate(coils):
        d = join([front["d"], bottom["d"]])
        loops.append({"d": d, "box": union([front["box"], bottom["box"]]), "x0": starts[i], "x1": x1s[i + 1],
                      "pieces": [(front["d"], (starts[i], mid)), (bottom["d"], (starts[i], mid))]})
    return {"tail": join([tail0["d"], first["d"]]), "hook": hook["d"], "parts": [tail0["box"], first["box"], hook["box"]],
            "loops": loops, "bar": {"y0": y0, "y1": y1, "x1": hook["box"][0], "halfX0": widest(half)["box"][0]},
            "holes": "none", "loose_holes": True, "soft_background": True,
            "note": "two paths per coil (front, then bottom), the first coil with the tail"}


def shape_waves(prefix, full, half):
    """long-wavy: the designer cut each wave on its rising slope, halfway up, where no straight run could join it,
    and the last path is a wave and the hook. So the waves are cut again where they settle: the straight run is as
    thick as -half's, and the hook is cut off the last path where the strand is that thick, which sets the run's
    height. At each wave's trough the run starts where the wave's lower edge comes back up to the run's, and the wave
    is cut where its upper edge comes down to the run's: wave and run then share both edges, as in -half. A loop is
    one wave, trough to trough; the first half wave stays with the tail."""
    tail0, waves = full[0], full[1:]
    run = widest(half)
    thick = run["box"][3] - run["box"][1]

    def trough(p):  # where the path's lower edge is lowest
        d = p["d"]
        xs = np.arange(p["box"][0] + 0.5, p["box"][2] - 0.5, 0.5)
        k = int(np.argmax([span(d, x)[1] for x in xs]))
        a, b = xs[max(0, k - 1)], xs[min(len(xs) - 1, k + 1)]
        while b - a > 1e-3:
            m1, m2 = a + (b - a) / 3, b - (b - a) / 3
            a, b = (m1, b) if span(d, m1)[1] < span(d, m2)[1] else (a, m2)
        return float(a + b) / 2

    last = waves[-1]["d"]
    t_last = trough(waves[-1])
    xb = first_x(lambda x: thick - (span(last, x)[1] - span(last, x)[0]), t_last, t_last + 40)
    y0, y1 = span(last, xb)
    settle = []  # per wave but the last: (where the run starts, where the wave is cut)
    for p in waves[:-1]:
        d, t = p["d"], trough(p)
        x1 = first_x(lambda x: y1 - span(d, x)[1], t, t + 40)
        xc = first_x(lambda x: span(d, x)[0] - y0, x1, x1 + 40)
        settle.append((x1, xc))
    loops = []
    for i in range(len(settle)):
        nxt = clip_x(waves[i + 1]["d"], settle[i + 1][1], "left") if i + 1 < len(settle) else clip_x(last, xb, "left")
        d = join([clip_x(waves[i]["d"], settle[i][1], "right"), nxt])
        loops.append({"d": d, "box": d_box(d), "x0": settle[i][0], "x1": settle[i + 1][0] if i + 1 < len(settle) else xb})
    tail, hook = join([tail0["d"], clip_x(waves[0]["d"], settle[0][1], "left")]), clip_x(last, xb, "right")
    return {"tail": tail, "hook": hook, "parts": [d_box(tail), d_box(hook)], "loops": loops,
            "cuts": [s[1] for s in settle] + [xb], "bar": {"y0": y0, "y1": y1, "x1": xb, "halfX0": run["box"][0]},
            "holes": "none", "loose_holes": False, "soft_background": True,
            "note": f"waves cut again where they settle into the run; the hook from x {xb:.2f}"}


STRAND_SHAPES = {"a": shape_loops, "wavy": shape_waves, "curly": shape_cut, "spiral": shape_coils}


def pass_times(q, own, shape, first=0, latest=False):
    """Draw time (line point index, counted from `first`) of each pixel of `own` for the pen pass q; 10_000 elsewhere.
    Each pixel takes the earliest point whose stroke covers it (a point covers the stroke straight across it, as far
    as the stroke reaches to each side), like a pen painting a crossing on its first pass. With latest=True it also
    returns the latest point whose strip covers each pixel (10_000 where none does), for smooth_times."""
    tree_q = cKDTree(q[:, :2])
    reach_l, reach_r = q[:, 2], q[:, 3]
    # paint the strip each point covers (straight across the stroke, as far as it reaches each side), later
    # points first so the earliest wins where strips overlap
    strip = Image.new("I", (shape[1], shape[0]), 10_000)
    dstrip = ImageDraw.Draw(strip)

    def edge(j):
        x, y, an = q[j, 0], q[j, 1], q[j, 4]
        nx, ny = -np.sin(an), np.cos(an)
        l, rr = reach_l[j] + 0.6, reach_r[j] + 0.6
        return ((x + nx * l) * SCALE, (y + ny * l) * SCALE), ((x - nx * rr) * SCALE, (y - ny * rr) * SCALE)
    for j in range(len(q) - 2, -1, -1):
        (la, ra), (lb, rb) = edge(j), edge(j + 1)
        dstrip.polygon([la, lb, rb, ra], fill=int(j + first))
    t_full = np.asarray(strip, np.int32).copy()
    t_full[~own] = 10_000
    if latest:
        last = Image.new("I", (shape[1], shape[0]), 10_000)
        dlast = ImageDraw.Draw(last)
        for j in range(len(q) - 1):
            (la, ra), (lb, rb) = edge(j), edge(j + 1)
            dlast.polygon([la, lb, rb, ra], fill=int(j + first))
        t_last = np.asarray(last, np.int32).copy()
        t_last[~own] = 10_000
    # the rest lies outside every stroke's strip: outer corners of thick parts, and the fill where two arms meet at
    # a crossing. It appears with the latest pen pass close by (within 4 pt of the nearest), so a crossing's
    # joining fill comes in when the second stroke arrives, not as a lump on the first
    ly, lx = np.nonzero(own & (t_full >= 10_000))
    if len(ly):
        P_l = np.c_[lx, ly] / SCALE + 0.5 / SCALE
        dd, ii = tree_q.query(P_l, k=min(48, len(q)))
        t_full[ly, lx] = np.where(dd <= dd[:, :1] + 4.0, ii, -1).max(axis=1) + first
    return (t_full, t_last) if latest else t_full


PASS_JUMP = 40  # draw times further apart than this (in line points) between neighbouring pixels: two pen passes meet
WALL_SOFT = 1.5  # pt: how much the line where two passes meet is rounded off
SOFT_RISE = 6  # pt: past the 3 pt spread, how far a draw-time map takes to rise to its background (soft_background)


def smooth_times(q, own, t_first, t_last):
    """pass_times, smoothed where the strips leave it ragged (long-curly). Where only one strip (or two neighbours)
    covers a pixel its time stays; elsewhere — strips crossing on the inside of a tight turn, the uncovered outer
    corner of a turn, a crossing — the time is the smooth (harmonic) blend of the times around it and of the pen's
    own position on the centre line, so the leading edge sweeps round a turn instead of leaving a tooth or a
    staircase. Two pen passes (a crossing) never blend: where neighbouring times jump by more than PASS_JUMP the
    pixels are not linked, and the line where they meet is first rounded off (WALL_SOFT), so the crossing's edge
    is smooth while it waits for the second pass."""
    from scipy.ndimage import gaussian_filter, maximum_filter, minimum_filter
    from scipy.sparse import coo_matrix, diags
    from scipy.sparse.csgraph import connected_components
    from scipy.sparse.linalg import spsolve
    ys, xs = np.nonzero(own)
    y0, y1 = max(0, ys.min() - 2), min(own.shape[0], ys.max() + 3)
    x0, x1 = max(0, xs.min() - 2), min(own.shape[1], xs.max() + 3)
    O = own[y0:y1, x0:x1]
    T = np.where(O, t_first[y0:y1, x0:x1], 0).astype(float)
    TL = t_last[y0:y1, x0:x1]
    clean = O & (TL < 10_000) & (np.abs(TL - T) <= 1)
    # where two passes meet: round off the line between the early and the late side
    lo = minimum_filter(np.where(O, T, 1e6), size=2 * SCALE + 1)
    hi = maximum_filter(np.where(O, T, -1e6), size=2 * SCALE + 1)
    zone = O & (hi - lo > PASS_JUMP)
    if zone.any():
        early = zone & (T < (lo + hi) / 2)
        late = zone & ~early
        new_early = zone & (gaussian_filter(early.astype(float), WALL_SOFT * SCALE) >
                            gaussian_filter(late.astype(float), WALL_SOFT * SCALE))
        T0 = T.copy()
        for flip, side in ((new_early & late, early), (zone & ~new_early & early, late)):
            if flip.any():
                _, (iy, ix) = distance_transform_edt(~side, return_indices=True)
                T[flip] = T0[iy[flip], ix[flip]]
                clean &= ~flip
    # link neighbouring pixels of one pass
    H, W = O.shape
    idx = -np.ones((H, W), np.int64)
    idx[O] = np.arange(int(O.sum()))
    N = int(O.sum())
    rows, cols = [], []
    for dy, dx in ((0, 1), (1, 0)):
        ok = O[:H - dy, :W - dx] & O[dy:, dx:] & (np.abs(T[:H - dy, :W - dx] - T[dy:, dx:]) <= PASS_JUMP)
        a, b = idx[:H - dy, :W - dx][ok], idx[dy:, dx:][ok]
        rows += [a, b]
        cols += [b, a]
    rows, cols = np.concatenate(rows), np.concatenate(cols)
    A = coo_matrix((np.ones(len(rows)), (rows, cols)), shape=(N, N)).tocsr()
    # known: clean pixels, and the pen's own position along the centre line (where it lies in its own pass)
    val = T[O].copy()
    known = clean[O].copy()
    for j in range(len(q) - 1):
        for s in np.linspace(0, 1, 12, endpoint=False):
            cx = int((q[j, 0] * (1 - s) + q[j + 1, 0] * s) * SCALE) - x0
            cy = int((q[j, 1] * (1 - s) + q[j + 1, 1] * s) * SCALE) - y0
            if 0 <= cy < H and 0 <= cx < W and O[cy, cx] and abs(T[cy, cx] - (j + s)) <= PASS_JUMP:
                known[idx[cy, cx]] = True
                val[idx[cy, cx]] = j + s
    # a patch cut off from everything known keeps its times
    _, comp = connected_components(A, directed=False)
    reached = np.zeros(comp.max() + 1, bool)
    reached[comp[known]] = True
    known |= ~reached[comp]
    free = ~known
    if free.any():
        L = (diags(np.asarray(A.sum(axis=1)).ravel()) - A).tocsr()
        Lff = L[free][:, free]
        rhs = -(L[free][:, known] @ val[known])
        alone = Lff.diagonal() == 0  # no neighbour of its pass at all: keeps its time
        if alone.any():
            Lff = Lff + diags(alone.astype(float))
            rhs = rhs + alone * val[free]
        val[free] = spsolve(Lff.tocsc(), rhs)
    out = t_first.copy()
    sub = out[y0:y1, x0:x1]
    sub[O] = np.clip(np.rint(val), 0, 254).astype(np.int32)
    return out


def leading_edges(tile, inside, q, tx0, ty0):
    """Per line point j, where the drawn part's leading edge ends on each side when the pen is at j, as a flat
    [left x, left y, right x, right y, ...] (pt; left = the normal (-sin, cos)): the line between the loop's pixels
    drawn by then (time <= j) and those still to come, the piece of it through the pen (a crossing, where the time
    jumps by more than PASS_JUMP, is not part of it). Where no such line passes the pen, the stroke straight across.
    The pen's link (strokeLink) starts there, so the drawn part flows into it however the edge leans."""
    T = tile.astype(np.int32)
    H, W = T.shape
    out = []
    for j in range(len(q)):
        x, y, hl, hr, an = q[j]
        nx, ny = -np.sin(an), np.cos(an)
        left = (x + nx * (hl + 0.25), y + ny * (hl + 0.25))
        right = (x - nx * (hr + 0.25), y - ny * (hr + 0.25))
        drawn = inside & (T <= j)
        edge = np.zeros_like(inside)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            a = (slice(max(0, -dy), H - max(0, dy)), slice(max(0, -dx), W - max(0, dx)))
            b = (slice(max(0, dy), H - max(0, -dy)), slice(max(0, dx), W - max(0, -dx)))
            edge[a] |= drawn[a] & inside[b] & (T[b] > j) & (T[b] - T[a] <= PASS_JUMP)
        comp, count = label(edge, structure=np.ones((3, 3)))
        if count:
            ey, ex = np.nonzero(edge)
            px, py = (tx0 + ex + 0.5) / SCALE, (ty0 + ey + 0.5) / SCALE
            dist = np.hypot(px - x, py - y)
            k = int(np.argmin(dist))
            if dist[k] <= 3:
                on = comp[ey, ex] == comp[ey[k], ex[k]]
                px, py = px[on], py[on]
                s = (px - x) * nx + (py - y) * ny
                if s.max() > 0:
                    i = int(np.argmax(s))
                    left = (px[i], py[i])
                if s.min() < 0:
                    i = int(np.argmin(s))
                    right = (px[i], py[i])
                # pixel centres sit inside the outline: out to it
                ux, uy = left[0] - right[0], left[1] - right[1]
                un = np.hypot(ux, uy) or 1
                ux, uy = ux / un, uy / un
                left = (left[0] + ux * 0.15, left[1] + uy * 0.15)
                right = (right[0] - ux * 0.15, right[1] - uy * 0.15)
                # where the edge bows back (it bends round a tight turn), move the line back to its deepest point,
                # so the link starting on it leaves no gap between the line and the edge (at most 4 pt)
                back = max(0.0, float(-((px - left[0]) * uy - (py - left[1]) * ux).min()))
                back = min(back, 4.0)
                left = (left[0] - uy * back, left[1] + ux * back)
                right = (right[0] - uy * back, right[1] + ux * back)
        out += [round(float(left[0]), 1), round(float(left[1]), 1), round(float(right[0]), 1), round(float(right[1]), 1)]
    return out


def extract_strand(ai, key, prefix, tdir, expect_loops=None):
    """The strand "<prefix>-full" / "<prefix>-half" as StrandArt (divided as STRAND_SHAPES[key] says), writing its
    draw-time maps to tdir/NN.png. Returns the strand and a note on how it was divided."""
    full = sorted(art_paths(ai, f"{prefix}-full", BURGUNDY), key=lambda p: p["box"][0])
    half = sorted(art_paths(ai, f"{prefix}-half", BURGUNDY), key=lambda p: p["box"][0])
    shape = STRAND_SHAPES[key](prefix, full, half)
    loops, bar = shape["loops"], shape["bar"]
    assert loops, f"{prefix}-full has no loops"
    assert expect_loops is None or len(loops) == expect_loops, f"{prefix}-full should have {expect_loops} loops, found {len(loops)}"
    allbox = union(shape["parts"] + [p["box"] for p in loops])
    strand = {
        "box": [r(allbox[0]), r(allbox[1]), r(allbox[2] - allbox[0]), r(allbox[3] - allbox[1])],
        "tail": shape["tail"],
        "hook": shape["hook"],
        "loops": [{"x0": r(p["x0"]), "x1": r(p["x1"]), "d": p["d"]} for p in loops],
        # the straight run is a plain rectangle (y0..y1) from the last loop drawn to the hook
        "bar": {"y0": r(bar["y0"]), "y1": r(bar["y1"]), "x1": r(bar["x1"]), "halfX0": r(bar["halfX0"])},
    }
    # drawing order: per loop, samples along the centre line from where it leaves the previous loop to where it
    # joins the next one (see samples). A strand that is one line is traced whole and split where its loops are cut;
    # a strand whose loops are several pieces is traced piece by piece.
    ink = strand_ink(ai, f"{prefix}-full")
    draw = []
    if "cuts" in shape:
        pts, rad = trace(ink)
        xs, ys, hl, hr, ang = samples(pts, rad, ink)
        bottom = ys >= (bar["y0"] + bar["y1"]) / 2 - 8

        def last_bottom_index(x):
            idx = np.nonzero(bottom & (xs <= x))[0]
            return int(idx.max())
        bounds = [last_bottom_index(x) for x in shape["cuts"]]
        for i in range(len(loops)):
            a, b = bounds[i], bounds[i + 1] + 1
            draw.append({"line": np.c_[xs[a:b].round(1), ys[a:b].round(1), hl[a:b].round(1), hr[a:b].round(1),
                                       ang[a:b].round(3)].ravel().tolist()})
    else:
        piece_counts = []  # samples per piece, per loop
        for p in loops:
            parts = []
            for d, start_at in p["pieces"]:
                pts, rad, own = piece_line(d, ink.shape, start_at)
                parts.append(samples(pts, rad, own))
            piece_counts.append([len(v[0]) for v in parts])
            xs, ys, hl, hr, ang = (np.concatenate(v) for v in zip(*parts))
            draw.append({"line": np.c_[xs.round(1), ys.round(1), hl.round(1), hr.round(1), ang.round(3)].ravel().tolist()})

    # draw time per ink pixel, one small map per loop (pass_times). Times also spread 3 pt past the loop's edge (the
    # reveal only ever shows the loop's own path) so the browser's scaling never mixes an edge with the background.
    os.makedirs(tdir)
    tiles = []
    for i in range(len(loops)):
        q = np.array(draw[i]["line"]).reshape(-1, 5)
        assert len(q) < 250, "draw time is stored in 8 bits"
        lx0, lx1 = loops[i]["box"][0], loops[i]["box"][2]
        px0, px1 = int(round(lx0 * SCALE)), int(round(lx1 * SCALE))
        own, _ = raster_fill(loops[i]["d"], ink.shape)  # this loop's own pixels, from its path
        ys_i, xs_i = np.nonzero(own)
        if "pieces" in loops[i]:
            # each piece's pixels come in with its own pen pass (where pieces overlap, the first pass wins): a
            # piece's edge never waits for a later piece, and no strip spans the pen's lift from one piece to the next
            t_full = np.full(ink.shape, 10_000, np.int32)
            start = 0
            for (d, _), n in zip(loops[i]["pieces"], piece_counts[i]):
                piece_own, _ = raster_fill(d, ink.shape)
                t_full = np.minimum(t_full, pass_times(q[start:start + n], piece_own, ink.shape, start))
                start += n
            t_full[~own] = 10_000
        elif shape.get("smooth_times"):
            t_full = smooth_times(q, own, *pass_times(q, own, ink.shape, latest=True))
        else:
            t_full = pass_times(q, own, ink.shape)
        t = t_full[ys_i, xs_i]
        ty0, ty1 = int(np.floor((min(q[:, 1]) - 30) * SCALE)), int(np.ceil((max(q[:, 1]) + 30) * SCALE))
        # the map holds all of the loop's pixels, however far from its line they reach
        ty0, ty1 = min(ty0, ys_i.min() - 3 * SCALE), max(ty1, ys_i.max() + 1 + 3 * SCALE)
        ty0, ty1 = max(0, ty0), min(ink.shape[0], ty1)
        tx0, tx1 = px0 - 3 * SCALE, px1 + 3 * SCALE
        tile = np.full((ty1 - ty0, tx1 - tx0), 255, np.uint8)
        tile[ys_i - ty0, xs_i - tx0] = t.astype(np.uint8)
        inkmask = tile < 255
        away, (iy, ix) = distance_transform_edt(~inkmask, return_indices=True)
        smooth = median_filter(tile[iy, ix], size=5)  # rounds off what is left of the steps at a crossing
        tile = np.where(away <= 3 * SCALE, smooth, 255).astype(np.uint8)
        saved = tile
        if shape.get("soft_background"):
            # past the spread the map rises smoothly to 255 instead of jumping there. Safari scales the map down
            # (4 px a point to about 1 on the iPad) with a filter that rings: next to a jump of ~200 it dips ~10
            # below the times around it, about 3 pt in, which is where the loop's outline is, so bits of the outline
            # still to come showed early as faint dotted lines. A smooth rise gives it nothing to ring on.
            s = np.clip((away - 3 * SCALE) / (SOFT_RISE * SCALE), 0, 1)
            saved = np.round(smooth + (255 - smooth.astype(float)) * s * s * (3 - 2 * s)).astype(np.uint8)
        Image.fromarray(saved, "L").save(os.path.join(tdir, f"{i:02d}.png"), optimize=True)
        if shape.get("edges"):  # the strands whose pen link is strokeLink (src/ipad/strand/look.ts)
            inside = np.zeros(tile.shape, bool)
            inside[ys_i - ty0, xs_i - tx0] = True
            draw[i]["edge"] = leading_edges(tile, inside, q, tx0, ty0)
        tiles.append({"x": round(tx0 / SCALE, 3), "y": round(ty0 / SCALE, 3), "width": round((tx1 - tx0) / SCALE, 3), "height": round((ty1 - ty0) / SCALE, 3)})
    for i, tl in enumerate(tiles):
        draw[i]["time"] = tl
    # each loop's hole (the counter inside it): background not connected to the outside. A strand whose tail or hook
    # holds a curl has holes outside every loop; those parts are always drawn, so their holes are not needed.
    regions, count = label(~ink)
    border = set(np.unique(np.r_[regions[0], regions[-1], regions[:, 0], regions[:, -1]]))
    for k in range(1, count + 1):
        if k in border:
            continue
        hole = regions == k
        if hole.sum() < 50 * SCALE:
            continue
        ys_h, xs_h = np.nonzero(hole)
        cx = xs_h.mean() / SCALE
        owner = [i for i, p in enumerate(loops) if p["x0"] <= cx <= p["x1"]]
        if not owner and shape["loose_holes"]:
            continue
        assert len(owner) == 1, f"hole at x {cx:.1f} belongs to {owner}"
        assert "hole" not in draw[owner[0]], f"loop {owner[0]} has two holes"
        contour = max(find_contours(np.pad(hole, 1).astype(float), 0.5), key=len) - 1
        poly = approximate_polygon(contour, tolerance=0.4 * SCALE)
        draw[owner[0]]["hole"] = (poly[:, ::-1] / SCALE).round(1).ravel().tolist()
    if shape["holes"] == "each":
        assert all("hole" in d for d in draw), "every loop should have one hole"
    else:
        assert not any("hole" in d for d in draw), "no loop should have a hole"
        for d in draw:
            d["hole"] = []  # nothing for the pen's link to keep out of
    strand["draw"] = draw
    return strand, shape["note"]


# ----------------------------------------------------------------------------------------------------------- write

def js(v):
    return json.dumps(v, ensure_ascii=False, separators=(",", ":"))


def ts_record(entries):
    return "{\n" + "".join(f"  {js(k)}: {js(v)},\n" for k, v in entries.items()) + "}"


def ts_strand(s):
    lines = [f"  box: {js(s['box'])},", f"  tail: {js(s['tail'])},", f"  hook: {js(s['hook'])},", f"  bar: {js(s['bar'])},",
             "  loops: [", *[f"    {js(lp)}," for lp in s["loops"]], "  ],",
             "  draw: [", *[f"    {js(d)}," for d in s["draw"]], "  ],"]
    return "{\n" + "\n".join(lines) + "\n}"


def write_ts(path, sources, icons, wordmark, symbol, silhouettes, strands, notes):
    const = {k: f"STRAND_{k.upper()}" for k in strands}
    with open(path, "w", encoding="utf-8") as f:
        f.write(f"// Generated by scripts/ipad/extract_art.py from BI정리/{sources[0]} and BI정리/{sources[1]} — do not edit.\n")
        f.write("// Units: artboard points. Paths are the designer's, verbatim (some strand paths are cut or joined along a\n"
                "// vertical line, see the script); draw them in currentColor.\n\n")
        f.write("export type IconName = 'symbol' | 'loop' | 'spiral' | 'wave' | 'return' | 'question' | 'exclamation' | 'discovery'\n")
        f.write("export type SilhouetteId = 'W-L' | 'C-L' | 'S-L' | 'W-S' | 'C-S' | 'S-S'\n")
        f.write("export type StrandName = 'a' | 'wavy' | 'curly' | 'spiral'\n\n")
        f.write("/** box: [x, y, width, height], the viewBox; paths: filled path data. */\n")
        f.write("export interface Art { box: [number, number, number, number]; paths: string[] }\n\n")
        f.write("/**\n * A progress strand: <prefix>-full's tail, loops and hook, and a straight run (bar: a plain rectangle y0..y1\n"
                " * up to x1, where the hook starts; halfX0 is where <prefix>-half's run starts). Per loop, x0 and x1 are where\n"
                " * the straight run meets it while it is still to be drawn and once it is drawn.\n"
                " * draw, per loop: line is a flat [x, y, reach left, reach right, direction (rad), ...] every 1.5 pt along the\n"
                " * centre line (left = the normal (-sin, cos)); hole is the loop's counter as a flat polygon [x, y, ...], empty\n"
                " * when it has none; time is where strand-time/<STRAND_TIME[name]>/NN.png sits; each of its ink pixels holds\n"
                " * the index of its line point; edge (curly only) is, per line point, where the drawn part's leading edge\n"
                " * ends on each side when the pen is there, a flat [left x, left y, right x, right y, ...].\n */\n")
        f.write("export interface StrandArt {\n  box: [number, number, number, number]; tail: string; hook: string\n"
                "  loops: { x0: number; x1: number; d: string }[]; bar: { y0: number; y1: number; x1: number; halfX0: number }\n"
                "  draw: { line: number[]; hole: number[]; time: { x: number; y: number; width: number; height: number }; edge?: number[] }[]\n}\n\n")
        f.write("/** Artboard \"icons\": glyphs only, without their captions. */\n")
        f.write(f"export const ICONS: Record<IconName, Art> = {ts_record(icons)}\n\n")
        f.write("/** Artboard \"logotype-a\": the CURLOWN wordmark. */\n")
        f.write(f"export const WORDMARK: Art = {js(wordmark)}\n\n")
        f.write("/** Artboard \"symbol-default\": the symbol, without its caption. */\n")
        f.write(f"export const SYMBOL: Art = {js(symbol)}\n\n")
        f.write("/** The label's hair silhouettes (curl-length), all in one frame as on the printed label. */\n")
        f.write(f"export const SILHOUETTES: Record<SilhouetteId, Art> = {ts_record(silhouettes)}\n\n")
        for k, s in strands.items():
            f.write(f"/** Artboards \"{STRAND_SOURCES[k]}-full\" and \"{STRAND_SOURCES[k]}-half\": {notes[k]}. */\n")
            f.write(f"const {const[k]}: StrandArt = {ts_strand(s)}\n\n")
        f.write("/** Each curl's strand; a strand not extracted yet is drawn as long-a. */\n")
        f.write("export const STRANDS: Record<StrandName, StrandArt> = { "
                + ", ".join(f"{n}: {const.get(n, const['a'])}" for n in STRAND_NAMES) + " }\n\n")
        f.write("/** The strand-time/ folder holding each strand's draw-time maps. */\n")
        f.write("export const STRAND_TIME: Record<StrandName, string> = { "
                + ", ".join(f"{n}: {js(n if n in strands else 'a')}" for n in STRAND_NAMES) + " }\n")


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--symbol", default=os.path.join(BI, SYMBOL_FILE))
    ap.add_argument("--label", default=os.path.join(BI, LABEL_FILE))
    ap.add_argument("--out", default=os.path.join(ROOT, "src/ipad"))
    ap.add_argument("--strand", action="append", default=[], metavar="KEY=PREFIX")
    args = ap.parse_args()
    for spec in args.strand:
        key, _, prefix = spec.partition("=")
        STRAND_SOURCES[key] = prefix
    assert "a" in STRAND_SOURCES and set(STRAND_SOURCES) <= set(STRAND_NAMES), STRAND_SOURCES
    for f in (args.symbol, args.label):
        if not os.path.exists(f):
            sys.exit(f"missing {f} (set CURLOWN_BI to the BI정리 folder)")

    icons, dropped = extract_icons(args.symbol)
    wordmark = extract_wordmark(args.symbol)
    symbol = extract_symbol(args.symbol)
    silhouettes = extract_silhouettes(args.label)
    # everything is written to a staging folder first and swapped in at the end, so a failed run leaves the last
    # good output as it was
    stage = tempfile.mkdtemp(prefix=".extract-art-", dir=args.out)
    try:
        patterns = extract_patterns(args.symbol, stage)
        strands, notes = {}, {}
        for key, prefix in STRAND_SOURCES.items():
            strands[key], notes[key] = extract_strand(args.symbol, key, prefix, os.path.join(stage, "strand-time", key),
                                                      EXPECTED_LOOPS.get(key))
        write_ts(os.path.join(stage, "art.generated.ts"), (os.path.basename(args.symbol), os.path.basename(args.label)),
                 icons, wordmark, symbol, silhouettes, strands, notes)
        for n, rel in enumerate(["art/patterns", "strand-time", "art.generated.ts"]):
            target = os.path.join(args.out, rel)
            if os.path.isdir(target):
                os.rename(target, os.path.join(stage, f"old-{n}"))  # removed with the staging folder
            os.makedirs(os.path.dirname(target), exist_ok=True)
            os.replace(os.path.join(stage, rel), target)
    finally:
        shutil.rmtree(stage, ignore_errors=True)

    print("icons", {k: len(v["paths"]) for k, v in icons.items()}, "dropped (captions)", dropped)
    print("wordmark", len(wordmark["paths"]), "symbol", len(symbol["paths"]),
          "silhouettes", {k: len(v["paths"]) for k, v in silhouettes.items()}, "frame", silhouettes["W-L"]["box"])
    print("patterns (file, pattern, content culled, KB)", patterns)
    for key, s in strands.items():
        print(f"strand {key} ({STRAND_SOURCES[key]}): loops {len(s['loops'])}, {notes[key]};",
              "bar", s["bar"], "samples per loop", [len(d["line"]) // 5 for d in s["draw"]])


if __name__ == "__main__":
    main()
