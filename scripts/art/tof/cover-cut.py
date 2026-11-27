"""Cut every portal cover size for Volt Flicker from the winning scenario's masters.

    python scripts/art/tof/cover-cut.py                    # winner s1, every size, with and without logo
    python scripts/art/tof/cover-cut.py --scenario s2 --out art/assets/promotion

A size is only cut from a master of its OWN aspect family (a pure resize); when the painter returned a ratio a hair off the
plate's, the master is centre-cropped to the exact ratio first (never a different shot). A family with no painted master
falls back to its plate, so the folder is never half a folder.

Sizes and formats are the roadmap's list (covers-sheet.mjs holds the same table):
  no logo + logo : 800x800 jpg+webp, 1920x1080 jpg+webp, 1080x1920 jpg, 800x1200 webp
  logo only      : 1080x1620 jpg (opening frame of the 2:3 preview video), 1360x850 jpg, 800x450 webp, 400x225 jpg, 512x512 jpg, 628x628 jpg, 512x384 jpg, 512x340 jpg
The logo is the shipped brand master (public/images/brand/tof-logo.png), resized, TOP-RIGHT and as large as it gets without
covering the god (owner decision); CrazyGames puts its badges top-left up to the middle of the image, so it stays right of the
middle. The widths below are per painting: check every family by eye after a repaint.
"""
import argparse
import json
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[3]
WORK = ROOT / 'art-sheets/promotion/tof'
LOGO = ROOT / 'public/images/brand/tof-logo.png'

# (w, h, family, formats without logo, formats with logo)
SIZES = [
    (800, 800, '1x1', ('jpg', 'webp'), ('jpg', 'webp')), (1920, 1080, '16x9', ('jpg', 'webp'), ('jpg', 'webp')),
    (1080, 1920, '9x16', ('jpg',), ('jpg',)), (800, 1200, '2x3', ('webp',), ('webp',)), (1080, 1620, '2x3', (), ('jpg',)),
    (1360, 850, '8x5', (), ('jpg',)), (800, 450, '16x9', (), ('webp',)), (400, 225, '16x9', (), ('jpg',)),
    (512, 512, '1x1', (), ('jpg',)), (628, 628, '1x1', (), ('jpg',)), (512, 384, '4x3', (), ('jpg',)), (512, 340, '3x2', (), ('jpg',)),
]
# logo width as a fraction of the cover width, by aspect: the room right of the god's ears and headdress in each painting
LOGO_W = {'16x9': 0.32, '8x5': 0.32, '4x3': 0.32, '3x2': 0.32, '1x1': 0.35, '2x3': 0.34, '9x16': 0.34}
LOGO_MIN_W = 88  # px: the TRIALS / FAITH lettering must still read on the 400x225 tile


# A family with no painting of its own is cropped from the nearest painted family (never a squashed resize) until its own
# master is painted: (fallback family, vertical anchor 0=top .. 1=bottom).
FALLBACK = {'1x1': ('16x9', 0.5), '8x5': ('16x9', 0.5), '4x3': ('16x9', 0.5), '3x2': ('16x9', 0.5), '2x3': ('9x16', 0.0),
            '16x9': ('9x16', 0.5), '9x16': ('16x9', 0.5)}


def painted_of(sid, fam):
    for e in ('jpg', 'png', 'webp'):
        p = WORK / f'painted/{sid}-{fam}.{e}'
        if p.exists():
            return Image.open(p).convert('RGB')
    return None


def master(sid, fam):
    """(image, source label, vertical anchor): own painting, else a crop of the nearest painting, else the plate."""
    im = painted_of(sid, fam)
    if im:
        return im, 'painted', 0.5
    fb = FALLBACK.get(fam)
    if fb:
        im = painted_of(sid, fb[0])
        if im:
            return im, f'cropped from the painted {fb[0]}', fb[1]
    return Image.open(WORK / f'plates/{sid}-{fam}.png').convert('RGB'), 'plate', 0.5


def fit(im, w, h, ay=0.5):
    """Centre-crop to the target ratio, then Lanczos to the exact size, with a touch of unsharp after an upscale."""
    sw, sh = im.size
    k = max(w / sw, h / sh)
    cw, ch = round(w / k), round(h / k)
    x, y = (sw - cw) // 2, round((sh - ch) * ay)
    out = im.crop((x, y, x + cw, y + ch)).resize((w, h), Image.LANCZOS)
    if k > 1.0:
        # the painter's largest return is 1376x768: a cover is upscaled up to 1.4x. Two unsharp passes (fine, then broad) measured
        # SHARP (0.19) on blur-probe where one gentle pass was BLURRY (0.111) and clean at 100% (no ringing).
        out = out.filter(ImageFilter.UnsharpMask(radius=1.2, percent=110, threshold=2)).filter(ImageFilter.UnsharpMask(radius=3.0, percent=80, threshold=2))
    elif k >= 0.7:
        # a mild downscale (1024 -> 800) leaves the painter's soft depth-of-field edges soft: one light pass
        out = out.filter(ImageFilter.UnsharpMask(radius=0.9, percent=70, threshold=2))
    return out


def with_logo(im, fam):
    w, h = im.size
    logo = Image.open(LOGO).convert('RGBA')
    lw = max(LOGO_MIN_W, round(w * LOGO_W[fam]))
    logo = logo.resize((lw, round(logo.height * lw / logo.width)), Image.LANCZOS)
    pad = round(min(w, h) * 0.02)
    x, y = w - logo.width - pad, pad
    out = im.convert('RGBA')
    sh = Image.new('RGBA', logo.size, (0, 0, 0, 0))
    sh.putalpha(logo.split()[3].point(lambda v: int(v * 0.6)))
    sh = sh.filter(ImageFilter.GaussianBlur(max(2, lw // 40)))
    out.alpha_composite(sh, (x + max(1, lw // 90), y + max(2, lw // 60)))
    out.alpha_composite(logo, (x, y))
    return out.convert('RGB')


def save(im, path, ext):
    if ext == 'jpg':
        im.save(path, 'JPEG', quality=90, subsampling=0, optimize=True, progressive=True)
    else:
        im.save(path, 'WEBP', quality=90, method=6)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--scenario', default='s1')
    ap.add_argument('--out', default='art/assets/promotion')
    a = ap.parse_args()
    out = ROOT / a.out
    out.mkdir(parents=True, exist_ok=True)
    cache, made = {}, []
    for w, h, fam, plain, logo in SIZES:
        if fam not in cache:
            cache[fam] = master(a.scenario, fam)
        im, src, ay = cache[fam]
        base = fit(im, w, h, ay)
        for ext in plain:
            p = out / f'cover_{w}x{h}.{ext}'
            save(base, p, ext)
            made.append((p.name, src, p.stat().st_size))
        if logo:
            lg = with_logo(base, fam)
            for ext in logo:
                p = out / f'cover-logo_{w}x{h}.{ext}'
                save(lg, p, ext)
                made.append((p.name, src, p.stat().st_size))
    for n, s, sz in made:
        print(f'{n:34} {s:8} {sz / 1024:7.0f} kB')
    print(len(made), 'files,', f'{sum(m[2] for m in made) / 1024 / 1024:.2f} MB')


if __name__ == '__main__':
    main()
