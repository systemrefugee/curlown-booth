"""Find an Illustrator artboard's PDF page by its name, so scripts keep working when the designer adds,
removes or reorders artboards. Reads the names from the .ai file's private data (Illustrator keeps them
there, zstandard-compressed); artboard N is PDF page N.

Needs pypdf and zstandard (uv run --with pypdf --with zstandard ...).
"""

import re

import pypdf
import zstandard

_NAME = re.compile(
    rb"%_[-\d.]+ [-\d.]+ /RealPointRelToROrigin\r%_ \(PositionPoint1\) ,\r"
    rb"%_[-\d.]+ [-\d.]+ /RealPointRelToROrigin\r%_ \(PositionPoint2\) ,\r"
    rb"%_[\d.]+ /Real \(PAR\) ,\r%_\(([^()\r\n]{1,80})\) /UnicodeString \(Name\)"
)


def artboard_names(path):
    reader = pypdf.PdfReader(path)
    private = reader.pages[0]["/PieceInfo"]["/Illustrator"]["/Private"]
    keys = sorted((k for k in private if k.startswith("/AIPrivateData")), key=lambda k: int(k[len("/AIPrivateData"):]))
    raw = b"".join(private[k].get_object().get_data() for k in keys)
    marker = b"%AI24_ZStandard_Data"
    body = raw[raw.find(marker) + len(marker):] if marker in raw else raw
    text = zstandard.ZstdDecompressor().decompressobj().decompress(body)
    names = [n.decode("utf-8", "replace") for n in _NAME.findall(text)]
    if len(names) != len(reader.pages):
        raise SystemExit(f"{path}: found {len(names)} artboard names for {len(reader.pages)} pages")
    return names


def artboard_page(path, name):
    names = artboard_names(path)
    matches = [i + 1 for i, n in enumerate(names) if n == name]
    if len(matches) != 1:
        raise SystemExit(f"{path}: artboard '{name}' found {len(matches)} times (artboards: {', '.join(names)})")
    return matches[0]
