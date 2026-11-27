#!/usr/bin/env python3
"""
Battlefield-readiness check for sliced fighter sprites — the defects that make
a unit look bad in play and that a glance at the painting misses.

    python scripts/art/check-units.py 51-100            # a tier range
    python scripts/art/check-units.py 51,54,97 --sheet out.png

Per sprite (public/images/units/fighter-<tier>.webp) and, when it is still in
art-sheets/painted/, the painting it was cut from:

  cropped   the painting's subject runs into the canvas edge — a hand, a
            weapon or a crown cut off flat. Measured on the PAINTING, because
            the slicer's contain-fit re-centres a cropped figure and hides it.
  magenta   opaque pixels that are still chroma-key magenta or hot pink —
            a fringe or a patch the key missed.
  holes     transparent pockets fully enclosed by the figure — paint the key
            ate (a pink robe, a violet cape) or a gap that should be solid.
  specks    detached opaque islands away from the body — keyed-out leftovers,
            or sparks the painter scattered (often intended; judged by eye).
  fill      how much of the 256 square the figure spans on its longer axis;
            tiers 1-20 ship at ~0.99, the contain-fit targets 0.96.

It never edits anything. `--sheet` also writes a review sheet: every sprite on
the arena's dark ground at play size, over a checkerboard (holes and fringes
show), and as a 64 px thumbnail (what a phone shows).

Requires Pillow + numpy.
"""
import argparse
import glob
import os

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.normpath(os.path.join(os.path.dirname(__file__), '..', '..'))


def tiers_of(spec):
    out = []
    for part in spec.split(','):
        if '-' in part:
            a, b = part.split('-')
            out += list(range(int(a), int(b) + 1))
        elif part:
            out.append(int(part))
    return out


def label(mask):
    """4-connected components of a boolean mask: (labels, sizes)."""
    h, w = mask.shape
    lab = np.zeros((h, w), np.int32)
    sizes = [0]
    n = 0
    for y0 in range(h):
        for x0 in range(w):
            if not mask[y0, x0] or lab[y0, x0]:
                continue
            n += 1
            stack = [(y0, x0)]
            lab[y0, x0] = n
            size = 0
            while stack:
                y, x = stack.pop()
                size += 1
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    yy, xx = y + dy, x + dx
                    if 0 <= yy < h and 0 <= xx < w and mask[yy, xx] and not lab[yy, xx]:
                        lab[yy, xx] = n
                        stack.append((yy, xx))
            sizes.append(size)
    return lab, sizes


def painting_of(tier):
    hits = glob.glob(os.path.join(ROOT, 'art-sheets', 'painted', f'unit-fighter-{tier}.*'))
    return hits[0] if hits else None


def crop_check(path):
    """Fraction of the painting's border that is NOT magenta-ish ground."""
    im = np.asarray(Image.open(path).convert('RGB')).astype(int)
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    ground = (r > 150) & (b > 150) & (g < 110)
    band = 3
    edge = np.concatenate([ground[:band].ravel(), ground[-band:].ravel(),
                           ground[:, :band].ravel(), ground[:, -band:].ravel()])
    return 1 - edge.mean(), im.shape[1] / im.shape[0]


def check(tier):
    p = os.path.join(ROOT, 'public', 'images', 'units', f'fighter-{tier}.webp')
    if not os.path.exists(p):
        return {'tier': tier, 'missing': True}
    im = np.asarray(Image.open(p).convert('RGBA')).astype(int)
    a = im[..., 3]
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    solid = a > 128
    h, w = a.shape
    ys, xs = np.where(solid)
    fill = max(xs.max() - xs.min() + 1, ys.max() - ys.min() + 1) / max(w, h) if len(xs) else 0
    magenta = solid & (r > 170) & (b > 150) & (g < 90) & (np.abs(r - b) < 90)
    # Enclosed transparent pockets: transparent components not touching the border.
    clear = a < 40
    lab, sizes = label(clear)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    holes = sorted((sizes[i] for i in range(1, len(sizes)) if i not in border and sizes[i] >= 12), reverse=True)
    # Detached islands.
    lab2, sizes2 = label(solid)
    main = int(np.argmax(sizes2[1:]) + 1) if len(sizes2) > 1 else 0
    specks = sorted((sizes2[i] for i in range(1, len(sizes2)) if i != main and sizes2[i] >= 6), reverse=True)
    out = {
        'tier': tier,
        'fill': round(float(fill), 3),
        'magenta_px': int(magenta.sum()),
        'holes': holes[:5],
        'specks': len(specks),
        'speck_px': int(sum(specks)),
    }
    src = painting_of(tier)
    if src:
        edge, ratio = crop_check(src)
        out['cropped'] = round(float(edge), 3)
        out['ratio'] = round(float(ratio), 2)
    return out


def verdict(c):
    if c.get('missing'):
        return 'MISSING'
    flags = []
    if c.get('cropped', 0) > 0.01:
        flags.append(f"cropped {c['cropped']:.0%} of border")
    if c['magenta_px'] > 25:
        flags.append(f"magenta {c['magenta_px']}px")
    if c['holes'] and c['holes'][0] >= 40:
        flags.append(f"holes {c['holes']}")
    if c['speck_px'] > 400:
        flags.append(f"specks {c['specks']} ({c['speck_px']}px)")
    if c['fill'] < 0.85:
        flags.append(f"small fill {c['fill']}")
    return 'ok' if not flags else '; '.join(flags)


def sheet(tiers, out, names):
    cell, thumb, pad = 256, 64, 10
    colw = cell * 2 + thumb + pad * 4
    cols = 2
    rows = (len(tiers) + cols - 1) // cols
    W, H = cols * colw, rows * (cell + 28)
    board = Image.new('RGB', (W, H), (40, 44, 40))
    d = ImageDraw.Draw(board)
    checker = Image.new('RGB', (cell, cell))
    cd = ImageDraw.Draw(checker)
    for y in range(0, cell, 16):
        for x in range(0, cell, 16):
            cd.rectangle([x, y, x + 15, y + 15], fill=(255, 255, 255) if (x + y) // 16 % 2 else (200, 200, 200))
    for i, t in enumerate(tiers):
        x0 = (i % cols) * colw + pad
        y0 = (i // cols) * (cell + 28)
        d.text((x0, y0 + 6), f'T{t} {names.get(t, "")}', fill=(255, 230, 0))
        p = os.path.join(ROOT, 'public', 'images', 'units', f'fighter-{t}.webp')
        if not os.path.exists(p):
            d.text((x0, y0 + 40), 'MISSING', fill=(255, 80, 80))
            continue
        s = Image.open(p).convert('RGBA')
        dark = Image.new('RGBA', (cell, cell), (58, 66, 58, 255))
        dark.alpha_composite(s)
        board.paste(dark.convert('RGB'), (x0, y0 + 24))
        ch = checker.convert('RGBA')
        ch.alpha_composite(s)
        board.paste(ch.convert('RGB'), (x0 + cell + pad, y0 + 24))
        tb = Image.new('RGBA', (thumb, thumb), (58, 66, 58, 255))
        tb.alpha_composite(s.resize((thumb, thumb), Image.LANCZOS))
        board.paste(tb.convert('RGB'), (x0 + 2 * cell + 2 * pad, y0 + 24))
    board.save(out)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('tiers')
    ap.add_argument('--sheet')
    args = ap.parse_args()
    tiers = tiers_of(args.tiers)
    names = {}
    try:
        import re
        src = open(os.path.join(ROOT, 'src', 'game', 'gods.ts'), encoding='utf-8').read()
        names = {int(t): n for t, n in re.findall(r"\{ tier: (\d+), name: '((?:[^'\\]|\\.)*)'", src)}
        names.update({int(t): n for t, n in re.findall(r'\{ tier: (\d+), name: "([^"]*)"', src)})
    except OSError:
        pass
    for t in tiers:
        c = check(t)
        print(f"T{t:<4} {names.get(t, ''):<16} {verdict(c):<60} {c}")
    if args.sheet:
        sheet(tiers, args.sheet, names)
        print('sheet ->', args.sheet)
