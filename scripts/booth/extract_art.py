"""Copy the booth's icons and progress strand out of the designer's symbol file, path for path.

Run:  npm run booth:art
Needs Inkscape and Ghostscript. Reads BI정리/symbol_261116_3.ai: artboards "icons", "long-a-full" and "long-a-half" (by name). Writes src/booth/art.generated.ts. Path data is copied verbatim (artboard points); only
the colour is written as currentColor (the art is #502C1D, the booth's text colour) so the page can theme it.

For the drawing animation it also traces the strand's centre line (the skeleton of long-a-full, followed
straight through each loop's crossing), measures how far the stroke reaches to each side, and writes
src/booth/strand-time/NN.png (one per loop): every ink pixel holds the index of the line point it belongs to. Revealing a loop
where that time has passed draws it as drawn, thick and thin parts included, with a leading edge straight
across the stroke; nothing is reshaped.
"""

import json
import os
import re
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, label, median_filter, uniform_filter1d
from scipy.spatial import cKDTree
from skimage.measure import approximate_polygon, find_contours
from skimage.morphology import skeletonize
from svgpathtools import parse_path

sys.path.insert(0, os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib")))
from ai_artboards import artboard_page  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "../.."))
BI = os.environ.get("CURLOWN_BI") or os.path.normpath(os.path.join(ROOT, "../../../../BI정리"))
SYMBOL = os.path.join(BI, "symbol_261116_3.ai")
OUT = os.path.join(ROOT, "src/booth/art.generated.ts")
ARTBOARDS = ("icons", "long-a-full", "long-a-half")  # looked up by name: the file's artboards move
CHOCOLATE = "rgb(31.399536%, 17.298889%, 11.399841%)"

# Where each icon sits on the "icons" artboard (points); a filled path belongs to the box holding its centre.
ICON_BOXES = {
    "symbol": (230, 150, 380, 280), "loop": (510, 150, 660, 280), "spiral": (790, 150, 940, 280),
    "wave": (1080, 150, 1210, 280), "return": (230, 420, 380, 540), "question": (530, 420, 640, 540),
    "exclamation": (830, 420, 900, 540),
}


def svg_paths(page):
    with tempfile.TemporaryDirectory() as t:
        out = os.path.join(t, "p.svg")
        subprocess.run(["inkscape", "--pdf-poppler", f"--pages={page}", "--export-type=svg", "--export-plain-svg",
                        f"--export-filename={out}", SYMBOL], check=True, capture_output=True)
        s = open(out, encoding="utf-8").read()
    paths = []
    for m in re.finditer(r"<path\b(.*?)/>", s, re.S):
        a = m.group(1)
        fill = re.search(r'\sfill="([^"]*)"', a)
        if not fill or fill.group(1) != CHOCOLATE or 'transform="' in a:
            continue  # the artboard's typeset captions are separate, transformed text paths
        d = re.search(r'\sd="([^"]*)"', a).group(1).strip()
        x0, x1, y0, y1 = parse_path(d).bbox()
        paths.append({"d": d, "box": (x0, y0, x1, y1)})
    return paths


SCALE = 4  # raster px per point for the centre line
N8 = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]


def render_gray(page, dpi):
    with tempfile.TemporaryDirectory() as t:
        out = os.path.join(t, "p.png")
        subprocess.run(["gs", "-q", "-dNOPAUSE", "-dBATCH", "-sDEVICE=pnggray", f"-r{dpi}", "-dGraphicsAlphaBits=4",
                        "-dUseCropBox", f"-dFirstPage={page}", f"-dLastPage={page}", f"-sOutputFile={out}", SYMBOL], check=True)
        return np.asarray(Image.open(out).convert("L"))


def centre_line():
    """Ordered centre line of long-a-full from the tail tip to the hook end: (x, y, half-width) in points."""
    ink = render_gray(artboard_page(SYMBOL, "long-a-full"), 72 * SCALE) < 128
    skel = skeletonize(ink)
    dist = distance_transform_edt(ink)
    H, W = skel.shape

    def nbrs(p):
        y, x = p
        return [(y + dy, x + dx) for dy, dx in N8 if 0 <= y + dy < H and 0 <= x + dx < W and skel[y + dy, x + dx]]

    def ends():
        ys, xs = np.nonzero(skel)
        return sorted([(y, x) for y, x in zip(ys, xs) if len(nbrs((y, x))) == 1], key=lambda p: p[1])

    changed = True  # prune short spurs (corners), keeping the two strand ends
    while changed:
        changed = False
        e = ends()
        keep = {e[0], e[-1]}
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
    e = ends()
    start, goal = e[0], e[-1]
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
    return pts, rad, ink, None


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


def union(boxes):
    return (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))


def r(v):
    return round(v, 3)


def main():
    if not os.path.exists(SYMBOL):
        sys.exit(f"missing {SYMBOL} (set CURLOWN_BI to the BI정리 folder)")
    icons = {}
    for p in svg_paths(artboard_page(SYMBOL, "icons")):
        cx, cy = (p["box"][0] + p["box"][2]) / 2, (p["box"][1] + p["box"][3]) / 2
        for name, (x0, y0, x1, y1) in ICON_BOXES.items():
            if x0 <= cx <= x1 and y0 <= cy <= y1:
                icons.setdefault(name, []).append(p)
    assert set(icons) == set(ICON_BOXES), sorted(icons)
    icon_out = {}
    for name in ICON_BOXES:
        x0, y0, x1, y1 = union([p["box"] for p in icons[name]])
        icon_out[name] = {"box": [r(x0), r(y0), r(x1 - x0), r(y1 - y0)], "paths": [p["d"] for p in icons[name]]}

    full = sorted(svg_paths(artboard_page(SYMBOL, "long-a-full")), key=lambda p: p["box"][0])
    half = sorted(svg_paths(artboard_page(SYMBOL, "long-a-half")), key=lambda p: p["box"][0])
    tail, loops, hook = full[0], full[1:-1], full[-1]
    bar = max(half, key=lambda p: p["box"][2] - p["box"][0])
    assert len(loops) == 17, len(loops)
    assert [p["d"] for p in half[:6]] == [p["d"] for p in full[:6]], "long-a-half should start with long-a-full's tail and loops"
    assert hook["d"] == half[-1]["d"], "both strands end in the same hook"
    bx0, by0, bx1, by1 = bar["box"]
    allbox = union([tail["box"], hook["box"]] + [p["box"] for p in loops])
    strand = {
        "box": [r(allbox[0]), r(allbox[1]), r(allbox[2] - allbox[0]), r(allbox[3] - allbox[1])],
        "tail": tail["d"],
        "hook": hook["d"],
        "loops": [{"x0": r(p["box"][0]), "x1": r(p["box"][2]), "d": p["d"]} for p in loops],
        # long-a-half's straight run is a plain rectangle (y0..y1) from the last loop to the hook
        "bar": {"y0": r(by0), "y1": r(by1), "x1": r(bx1), "halfX0": r(bx0)},
    }
    # drawing order: per loop, samples along the centre line from where it leaves the previous loop to where it
    # joins the next one. Each sample has the stroke's reach to the left and right of the line, measured on the
    # art along the line's normal (stopping at the hole or the edge; capped where two strokes cross), so a band
    # swept along the line with those widths rebuilds the loop with a flat leading edge, no round pen tip.
    pts, rad, ink, _ = centre_line()
    seg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    STEP = 1.5
    si = np.arange(0, seg[-1], STEP)
    xs, ys, rs = (np.interp(si, seg, pts[:, 0]), np.interp(si, seg, pts[:, 1]), np.interp(si, seg, rad))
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
    bottom = ys >= (by0 + by1) / 2 - 8
    def last_bottom_index(x):
        idx = np.nonzero(bottom & (xs <= x))[0]
        return int(idx.max())
    bounds = [last_bottom_index(loops[0]["box"][0])] + [last_bottom_index(p["box"][2]) for p in loops]
    draw = []
    for i in range(len(loops)):
        a, b = bounds[i], bounds[i + 1] + 1
        draw.append({"line": np.c_[xs[a:b].round(1), ys[a:b].round(1), hl[a:b].round(1), hr[a:b].round(1),
                                   ang[a:b].round(3)].ravel().tolist()})

    # draw time per ink pixel, one small map per loop: each pixel takes the earliest line point whose stroke
    # covers it (a point covers the stroke straight across it, as far as the stroke reaches to each side), like a
    # pen painting a crossing on its first pass; pixels no point covers (outer corners of thick parts) take the
    # nearest point, preferring points straight across. Times also spread 3 pt past the loop's edge (the reveal
    # only ever shows the loop's own path) so the browser's scaling never mixes an edge with the background.
    tdir = os.path.join(ROOT, "src/booth/strand-time")
    os.makedirs(tdir, exist_ok=True)
    for f in os.listdir(tdir):
        os.remove(os.path.join(tdir, f))
    tiles = []
    for i in range(len(loops)):
        q = np.array(draw[i]["line"]).reshape(-1, 5)
        assert len(q) < 250, "draw time is stored in 8 bits"
        lx0, lx1 = loops[i]["box"][0], loops[i]["box"][2]
        px0, px1 = int(round(lx0 * SCALE)), int(round(lx1 * SCALE))
        own, _ = raster_fill(loops[i]["d"], ink.shape)  # this loop's own pixels, from its path
        ys_i, xs_i = np.nonzero(own)
        tree_q = cKDTree(q[:, :2])
        reach_l, reach_r = q[:, 2], q[:, 3]
        # paint the strip each point covers (straight across the stroke, as far as it reaches each side), later
        # points first so the earliest wins where strips overlap
        strip = Image.new("I", (ink.shape[1], ink.shape[0]), 10_000)
        dstrip = ImageDraw.Draw(strip)

        def edge(j):
            x, y, an = q[j, 0], q[j, 1], q[j, 4]
            nx, ny = -np.sin(an), np.cos(an)
            l, rr = reach_l[j] + 0.6, reach_r[j] + 0.6
            return ((x + nx * l) * SCALE, (y + ny * l) * SCALE), ((x - nx * rr) * SCALE, (y - ny * rr) * SCALE)
        for j in range(len(q) - 2, -1, -1):
            (la, ra), (lb, rb) = edge(j), edge(j + 1)
            dstrip.polygon([la, lb, rb, ra], fill=int(j))
        t_full = np.asarray(strip, np.int32).copy()
        t_full[~own] = 10_000
        # the rest of the loop lies outside every stroke's strip: outer corners of thick parts, and the fill where
        # two arms meet at a crossing. It appears with the latest pen pass close by (within 4 pt of the nearest),
        # so a crossing's joining fill comes in when the second stroke arrives, not as a lump on the first
        ly, lx = np.nonzero(own & (t_full >= 10_000))
        if len(ly):
            P_l = np.c_[lx, ly] / SCALE + 0.5 / SCALE
            dd, ii = tree_q.query(P_l, k=min(48, len(q)))
            t_full[ly, lx] = np.where(dd <= dd[:, :1] + 4.0, ii, -1).max(axis=1)
        t = t_full[ys_i, xs_i]
        ty0, ty1 = int(np.floor((min(q[:, 1]) - 30) * SCALE)), int(np.ceil((max(q[:, 1]) + 30) * SCALE))
        ty0, ty1 = max(0, ty0), min(ink.shape[0], ty1)
        tx0, tx1 = px0 - 3 * SCALE, px1 + 3 * SCALE
        tile = np.full((ty1 - ty0, tx1 - tx0), 255, np.uint8)
        tile[ys_i - ty0, xs_i - tx0] = t.astype(np.uint8)
        inkmask = tile < 255
        away, (iy, ix) = distance_transform_edt(~inkmask, return_indices=True)
        smooth = median_filter(tile[iy, ix], size=5)  # rounds off what is left of the steps at a crossing
        tile = np.where(away <= 3 * SCALE, smooth, 255).astype(np.uint8)
        Image.fromarray(tile, "L").save(os.path.join(tdir, f"{i:02d}.png"), optimize=True)
        tiles.append({"x": round(tx0 / SCALE, 3), "y": round(ty0 / SCALE, 3), "width": round((tx1 - tx0) / SCALE, 3), "height": round((ty1 - ty0) / SCALE, 3)})
    for i, tl in enumerate(tiles):
        draw[i]["time"] = tl
    worst = 1.0  # every ink pixel of a loop has a time
    # each loop's hole (the counter inside it): background not connected to the outside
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
        owner = [i for i, p in enumerate(loops) if p["box"][0] <= cx <= p["box"][2]]
        assert len(owner) == 1, f"hole at x {cx:.1f} belongs to {owner}"
        contour = max(find_contours(np.pad(hole, 1).astype(float), 0.5), key=len) - 1
        poly = approximate_polygon(contour, tolerance=0.4 * SCALE)
        draw[owner[0]]["hole"] = (poly[:, ::-1] / SCALE).round(1).ravel().tolist()
    assert all("hole" in d for d in draw), "every loop should have one hole"
    strand["draw"] = {"step": STEP, "loops": draw}

    with open(OUT, "w", encoding="utf-8") as f:
        f.write("// Generated by scripts/booth/extract_art.py from BI정리/symbol_261116_3.ai — do not edit.\n")
        f.write("// Artboards (by name): icons, long-a-full, long-a-half. Units: artboard points.\n\n")
        f.write("export const ICONS = " + json.dumps(icon_out, ensure_ascii=False, indent=2) + " as const\n\n")
        draw_json = json.dumps(strand.pop("draw"), separators=(",", ":"))
        f.write("export const STRAND = " + json.dumps(strand, ensure_ascii=False, indent=2) + " as const\n\n")
        f.write("/**\n * Drawing order per loop. line: flat [x, y, reach left, reach right, direction (rad), ...] every `step` points\n"
                " * along the centre line (left = the normal (-sin, cos)). hole: the loop's counter as a flat polygon [x, y, ...].\n"
                " * time: where src/booth/strand-time/NN.png sits (artboard points); each ink pixel holds the index of its line point.\n */\n")
        f.write("export const STRAND_DRAW: {\n  step: number\n  loops: { line: number[]; hole: number[]; time: { x: number; y: number; width: number; height: number } }[]\n} = " + draw_json + "\n")
    print("icons", {k: len(v["paths"]) for k, v in icon_out.items()}, "loops", len(loops), "bar", strand["bar"],
          "draw samples per loop", [len(d["line"]) // 5 for d in draw][:3], "time tiles", len(tiles))


if __name__ == "__main__":
    main()
