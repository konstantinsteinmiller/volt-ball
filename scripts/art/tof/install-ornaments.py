#!/usr/bin/env python
"""
Turn the painted ornament pieces (public/images/ornament/*.webp, cut by `pnpm art:tof cut`) into the bundled UI-kit files the
game imports (src/components/rune/uiKitArt.ts -> src/assets/ui-kit/*.webp).

  python scripts/art/tof/install-ornaments.py

  corner   -> corner-tl/tr/bl/br   ONE painting (top-left), mirrored so the four always match, 192 px
  crest    -> crest                trimmed, 256 px wide (the winged sun disk on a card's top edge)
  finial   -> finial               trimmed, 192 px wide (the lotus on a card's bottom edge)
  divider  -> divider              trimmed, 1024 px wide
  ribbon   -> ribbon, ribbon-threat   768 x 170 (the 160 px tails + a stretchable middle), the threat one re-dyed red
Missing inputs are skipped, so it can run after either ornament sheet.
"""
import os, colorsys
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
SRC = os.path.join(ROOT, 'public', 'images', 'ornament')
DST = os.path.join(ROOT, 'src', 'assets', 'ui-kit')


def load(name):
    p = os.path.join(SRC, name + '.webp')
    return Image.open(p).convert('RGBA') if os.path.exists(p) else None


def trim(im, pad=2):
    a = np.asarray(im)[..., 3]
    ys, xs = np.nonzero(a > 12)
    box = (max(0, xs.min() - pad), max(0, ys.min() - pad), min(im.width, xs.max() + 1 + pad), min(im.height, ys.max() + 1 + pad))
    return im.crop(box)


def save(im, name, q=86):
    p = os.path.join(DST, name + '.webp')
    im.save(p, 'WEBP', quality=q, method=6, exact=True)
    print(f'  wrote ui-kit/{name}.webp {im.size[0]}x{im.size[1]} {os.path.getsize(p)/1024:.1f} kB')


def width_to(im, w):
    return im.resize((w, max(1, round(im.height * w / im.width))), Image.LANCZOS)


def redye(im):
    """Cloth blue -> red (hue shift), gold and everything else untouched."""
    arr = np.asarray(im).astype(np.float32) / 255.0
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    mx, mn = arr[..., :3].max(axis=2), arr[..., :3].min(axis=2)
    d = mx - mn
    s = np.where(mx > 0, d / np.maximum(mx, 1e-6), 0)
    h = np.zeros_like(mx)
    m = d > 1e-6
    rc = np.where(m, (mx - r) / np.maximum(d, 1e-6), 0)
    gc = np.where(m, (mx - g) / np.maximum(d, 1e-6), 0)
    bc = np.where(m, (mx - b) / np.maximum(d, 1e-6), 0)
    h = np.where(mx == r, bc - gc, np.where(mx == g, 2.0 + rc - bc, 4.0 + gc - rc))
    h = (h / 6.0) % 1.0
    blue = m & (h > 0.5) & (h < 0.75) & (s > 0.25)
    out = arr.copy()
    idx = np.argwhere(blue)
    for y, x in idx:
        hh, ss, vv = colorsys.rgb_to_hsv(*arr[y, x, :3])
        nr = colorsys.hsv_to_rgb(0.995, min(1.0, ss * 1.1), min(1.0, vv * 1.05))
        out[y, x, :3] = nr
    return Image.fromarray((out * 255).astype(np.uint8), 'RGBA')


os.makedirs(DST, exist_ok=True)

c = load('corner')
if c:
    tl = trim(c)
    tl = tl.resize((192, round(192 * tl.height / tl.width)), Image.LANCZOS)
    save(tl, 'corner-tl')
    save(tl.transpose(Image.FLIP_LEFT_RIGHT), 'corner-tr')
    save(tl.transpose(Image.FLIP_TOP_BOTTOM), 'corner-bl')
    save(tl.transpose(Image.FLIP_LEFT_RIGHT).transpose(Image.FLIP_TOP_BOTTOM), 'corner-br')

for name, w in (('crest', 256), ('finial', 192), ('divider', 1024)):
    im = load(name)
    if im:
        save(width_to(trim(im), w), name)

rb = load('ribbon')
if rb:
    rb = trim(rb).resize((768, 170), Image.LANCZOS)
    save(rb, 'ribbon')
    save(redye(rb), 'ribbon-threat')
print('OK')
