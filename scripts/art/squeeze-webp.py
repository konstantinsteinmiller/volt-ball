#!/usr/bin/env python3
"""
Re-encode sliced WebP sprites at the smallest quality that still clears a
measured floor — the slicer writes q0.92, which for a 256 px cartoon sprite is
about a third larger than it needs to be.

    python scripts/art/squeeze-webp.py public/images/units/fighter-51.webp …
    python scripts/art/squeeze-webp.py --only a.webp,b.webp     # the Art Desk's {files}

Per file: decode, then try lossy WebP from high quality down, keeping the
LOWEST quality whose result, composited on mid-grey, is within 38 dB PSNR of
the source and whose alpha differs by at most 8 levels anywhere. Alpha is
encoded at full quality, so edges and the chroma-keyed outline never shift.
A result that is not smaller is never written. Same floors that were used on
the hand-mirrored fighters (art-sheets/edited.json).

Requires Pillow + numpy.
"""
import argparse
import io
import os
import sys

import numpy as np
from PIL import Image

# The ✓ / → in the report crash a cp1252 console on Windows AFTER the file is
# written — and the Art Desk reads that exit 1 as a failed return and re-rolls
# the painting (two wasted generations on 2026-09-30). Print UTF-8, never crash.
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except (AttributeError, ValueError):
    pass

ROOT = os.path.normpath(os.path.join(os.path.dirname(__file__), '..', '..'))
QUALITIES = [95, 92, 90, 88, 85, 82, 80, 78, 75, 72, 70]
PSNR_FLOOR = 38.0
ALPHA_FLOOR = 8


def composite(im):
    a = np.asarray(im.convert('RGBA')).astype(np.float64)
    al = a[..., 3:4] / 255.0
    return a[..., :3] * al + 128 * (1 - al), a[..., 3]


def psnr(x, y):
    m = np.mean((x - y) ** 2)
    return 99.0 if m == 0 else 10 * np.log10(255 ** 2 / m)


def squeeze(path):
    before = os.path.getsize(path)
    src = Image.open(path).convert('RGBA')
    ref_rgb, ref_a = composite(src)
    best = None
    for q in QUALITIES:
        buf = io.BytesIO()
        src.save(buf, 'WEBP', quality=q, method=6, alpha_quality=100)
        rgb, a = composite(Image.open(io.BytesIO(buf.getvalue())))
        if psnr(ref_rgb, rgb) < PSNR_FLOOR or np.abs(ref_a - a).max() > ALPHA_FLOOR:
            break
        best = (q, buf.getvalue())
    if not best or len(best[1]) >= before:
        return before, before, None
    with open(path, 'wb') as f:
        f.write(best[1])
    return before, len(best[1]), best[0]


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('files', nargs='*')
    ap.add_argument('--only', help='comma-joined list (the Art Desk passes {files})')
    ap.add_argument('--root', default='public', help='resolve relative --only paths against this folder')
    args = ap.parse_args()
    files = list(args.files)
    if args.only:
        files += [f for f in args.only.split(',') if f]
    total_in = total_out = 0
    for f in files:
        p = f if os.path.isabs(f) or os.path.exists(f) else os.path.join(ROOT, args.root, f)
        if not p.lower().endswith('.webp') or not os.path.exists(p):
            print(f'  · skip {f}')
            continue
        a, b, q = squeeze(p)
        total_in += a
        total_out += b
        print(f'  {"✓" if q else "="} {os.path.relpath(p, ROOT)}  {a / 1024:.1f} → {b / 1024:.1f} kB' + (f'  q{q}' if q else '  (kept)'))
    if total_in:
        print(f'{total_in / 1024:.0f} kB → {total_out / 1024:.0f} kB ({100 * (1 - total_out / total_in):.0f}% smaller)')
