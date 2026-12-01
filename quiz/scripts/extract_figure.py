#!/usr/bin/env python3
"""Cut one full-body figure out of a composite setting sheet.

Many official character pages show a bust next to the full-body art, or a
front view next to a back view. This keeps only the tallest figure (the
leftmost one when several are equally tall, which is the front view on
these sheets) and writes a transparent PNG to scripts/overrides/<id>.png,
which build_roster.py then prefers over the archive image.

    python3 quiz/scripts/extract_figure.py <character-id> [...]  [--pick N]

Hand-checked crop ranges for sheets whose parts touch live in scripts/crops.json.
--pick N chooses the N-th tall figure from the left instead of the first.
Requires numpy and scipy (pip install numpy scipy).
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

SITE = Path(__file__).resolve().parent.parent
ARCHIVE = SITE.parent
OUT = SITE / "scripts" / "overrides"


def archive_image(cid):
    src = (ARCHIVE / "data" / "characters.js").read_text(encoding="utf-8")
    data = json.loads(src[src.index("{") : src.rindex("}") + 1])
    c = next(x for x in data["seedData"] if x["id"] == cid)
    rel = c.get("image") or data["assetData"].get(c.get("fullImageAsset") or "") or data["assetData"][c["imageAsset"]]
    return ARCHIVE / rel


def foreground(im):
    """Boolean mask of figure pixels. Uses alpha when present, else flood-fills the flat background from the border."""
    rgba = np.asarray(im.convert("RGBA")).astype(np.int16)
    alpha = rgba[..., 3]
    if alpha.min() < 200:
        return alpha > 24, rgba
    rgb = rgba[..., :3]
    border = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    bg = np.median(border, axis=0)
    close = np.abs(rgb - bg).max(axis=2) <= 14
    labels, _ = ndimage.label(close)
    edge = set(np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))) - {0}
    background = np.isin(labels, list(edge))
    rgba[..., 3] = np.where(background, 0, 255)
    return ~background, rgba


def extract(cid, pick=0):
    spec = json.loads((SITE / "scripts" / "crops.json").read_text(encoding="utf-8")).get(cid)
    # "src" points at a downloaded sheet kept in scripts/sources/; otherwise use the archive image.
    src = SITE / "scripts" / spec["src"] if spec and spec.get("src") else archive_image(cid)
    im = Image.open(src)
    if spec:
        w, h = im.size
        im = im.convert("RGBA")
        for x0, y0, x1, y1 in spec.get("erase", []):
            im.paste((0, 0, 0, 0), (int(x0 * w), int(y0 * h), int(x1 * w), int(y1 * h)))
        a, b = spec["x"]
        top, bottom = spec.get("y", [0, 1])
        im = im.crop((int(a * w), int(top * h), int(b * w), int(bottom * h)))
        if Image.open(src).mode != "RGBA":  # keep the opaque-sheet flood fill working
            flat = Image.new("RGB", im.size, (255, 255, 255)); flat.paste(im, mask=im.getchannel("A")); im = flat
    mask, rgba = foreground(im)
    # Bridge hairline gaps (thin outlines, strands) so one figure stays one component.
    labels, n = ndimage.label(ndimage.binary_dilation(mask, iterations=2 if spec else 3))
    boxes = ndimage.find_objects(labels)
    h = mask.shape[0]
    heights = [(s[0].stop - s[0].start) if s else 0 for s in boxes]
    tallest = max(heights)
    tall = sorted((i for i, hh in enumerate(heights) if hh >= 0.88 * tallest), key=lambda i: boxes[i][1].start)
    keep = tall[min(pick, len(tall) - 1)]
    ys, xs = boxes[keep]
    region = labels == keep + 1
    if spec:
        # Inside a hand-set crop, also keep detached bits (hair tips, held props) that sit within the figure's span.
        sizes = ndimage.sum(mask, labels, range(1, n + 1))
        for i, s in enumerate(boxes):
            if s and i != keep and sizes[i] > max(30, 0.002 * mask.sum()) and s[1].start > 0 and s[1].stop < mask.shape[1]:
                region |= labels == i + 1
    out = rgba.copy()
    out[..., 3] = np.where(region & mask, out[..., 3], 0)
    pad = max(4, h // 80)
    y0, y1 = max(0, ys.start - pad), min(h, ys.stop + pad)
    x0, x1 = max(0, xs.start - pad), min(mask.shape[1], xs.stop + pad)
    result = Image.fromarray(out[y0:y1, x0:x1].astype(np.uint8), "RGBA")
    OUT.mkdir(parents=True, exist_ok=True)
    target = OUT / f"{cid}.png"
    result.save(target)
    print(f"{cid}: {im.size} -> {result.size} ({len(tall)} tall figure(s), kept #{tall.index(keep) + 1})")


if __name__ == "__main__":
    args = sys.argv[1:]
    pick = 0
    if "--pick" in args:
        i = args.index("--pick")
        pick = int(args[i + 1]) - 1
        del args[i : i + 2]
    for cid in args:
        extract(cid, pick)


def cutout(source, cid):
    """Remove the flat border background of a single-figure portrait and trim it (used for downloaded art)."""
    im = Image.open(source)
    mask, rgba = foreground(im)
    ys, xs = np.nonzero(mask)
    pad = max(4, im.height // 80)
    box = (max(0, xs.min() - pad), max(0, ys.min() - pad), min(im.width, xs.max() + pad + 1), min(im.height, ys.max() + pad + 1))
    out = Image.fromarray(rgba.astype(np.uint8), "RGBA").crop(box)
    OUT.mkdir(parents=True, exist_ok=True)
    out.save(OUT / f"{cid}.png")
    return out.size
