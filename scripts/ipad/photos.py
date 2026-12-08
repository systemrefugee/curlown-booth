"""Turns finished product cut-outs into small WebP files for the kiosk.

Reads (read-only, as images only) from <root>/data/curlown-types/photos/:
  manifest.json       product id -> {status, ...}
  cutout/<id>.png     transparent cut-out, used when status == "ok"
  manual/<id>.png     hand-made photo; wins over a cut-out whatever the manifest says
Writes <out>/<sha1(id)[:12]>.webp, longest side 480 px, alpha kept, and removes
.webp files in <out> that no product uses any more. scripts/ipad/products.ts then sets
`photo` from the files that exist.

Run: uv run --with pillow python -I scripts/ipad/photos.py [--root DIR] [--out DIR]
"""
import argparse
import hashlib
import json
import os
import re
import sys
import unicodedata
from pathlib import Path

from PIL import Image, ImageOps

SIDE = 480
QUALITY = 80
WARN_KB = 60
SAFE_ID = re.compile(r'^[^/\\\x00.][^/\\\x00]*$')  # no path separators, no leading dot

here = Path(__file__).resolve().parent
ap = argparse.ArgumentParser()
ap.add_argument('--root', default=os.environ.get('HP_ARCHIVE') or str(Path.home() / 'workspace' / 'hp-archive'))
ap.add_argument('--out', default=str(here.parent.parent / 'src' / 'ipad' / 'public' / 'products'))
args = ap.parse_args()

photos = Path(args.root) / 'data' / 'curlown-types' / 'photos'
out = Path(args.out)
nfc = lambda s: unicodedata.normalize('NFC', s)  # macOS file names may be NFD; products.json ids are NFC
manifest = {nfc(k): v for k, v in json.loads((photos / 'manifest.json').read_text(encoding='utf8')).items()}
products = {nfc(k) for k in json.loads((photos.parent / 'curlown-types.json').read_text(encoding='utf8'))['products']}


def png_dir(d: Path):
    """NFC id -> regular (non-symlink) png path."""
    if not d.is_dir():
        return {}
    return {nfc(p.stem): p for p in sorted(d.glob('*.png')) if p.is_file() and not p.is_symlink()}


manual = png_dir(photos / 'manual')
cutout = png_dir(photos / 'cutout')

wanted = {}  # file name -> (id, source path)
for pid in sorted(set(manifest) | set(manual)):
    if not SAFE_ID.match(pid):
        print(f'skip {pid!r}: unsafe id', file=sys.stderr)
        continue
    src = manual.get(pid)
    if src is None and manifest.get(pid, {}).get('status') == 'ok':
        src = cutout.get(pid)
    if src is None:
        continue
    if pid not in products:
        print(f'skip {pid}: not a product in curlown-types.json (misnamed file?)', file=sys.stderr)
        continue
    wanted[hashlib.sha1(pid.encode('utf8')).hexdigest()[:12] + '.webp'] = (pid, src)

out.mkdir(parents=True, exist_ok=True)
for name, (pid, src) in sorted(wanted.items()):
    with Image.open(src) as im:
        im = ImageOps.exif_transpose(im).convert('RGBA')  # hand-made files may carry an orientation tag
        im.thumbnail((SIDE, SIDE), Image.LANCZOS)  # never upscales
        im.save(out / name, 'WEBP', quality=QUALITY, method=6)
    kb = (out / name).stat().st_size / 1024
    print(f'{pid} -> {name} ({im.width}x{im.height}, {kb:.0f} KB){"  WARNING: large" if kb > WARN_KB else ""}')

for old in sorted(out.glob('*.webp')):
    if old.name not in wanted:
        old.unlink()
        print(f'removed {old.name}')
print(f'{len(wanted)} photo(s) in {out}')
