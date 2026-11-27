"""Cut the painted Volt Flicker logo versions (art-sheets/logo/tof/painted/{a,b}.jpg) into transparent logos.

    python scripts/art/tof/logo-cut.py            # both versions
    python scripts/art/tof/logo-cut.py a

Per version, into art/assets/promotion/logo/:
    logo-<v>.png           transparent, cropped to the lettering, 1024 px on the long side
    logo-<v>_512.png, _256.png, _120.png (badge) and logo-<v>.webp
    logo-<v>-flat.png      one-colour (ivory) fallback for engraving / watermark / tiny favicons
Magenta (#FF00FF) is keyed out; the pink fringe the JPEG leaves on the edge is replaced by the nearest interior colour.
"""
import os
import sys
import numpy as np
from scipy import ndimage as ndi
from PIL import Image, ImageFilter

SRC = 'art-sheets/logo/tof/painted'
OUT = 'art/assets/promotion/logo'
os.makedirs(OUT, exist_ok=True)
versions = sys.argv[1:] or ['a', 'b']


def key(path):
    im = Image.open(path).convert('RGB')
    a = np.asarray(im).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    loose = (r > 150) & (b > 140) & ((r - g) > 70) & ((b - g) > 60)
    lab, _ = ndi.label(loose)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(edge))
    # enclosed pure magenta (gaps inside the lettering) is background too
    bg |= (r > 215) & (b > 215) & (g < 90)
    solid = ~bg
    # take the matte one pixel in so no pink rim survives, then soften it
    solid = ndi.binary_erosion(solid, iterations=1)
    solid = ndi.binary_opening(solid, iterations=1)
    # replace colour on the 3 px band at the edge by the nearest interior colour (kills the pink despill)
    interior = ndi.binary_erosion(solid, iterations=3)
    _, idx = ndi.distance_transform_edt(~interior, return_indices=True)
    rgb = np.asarray(im).copy()
    band = solid & ~interior
    rgb[band] = rgb[idx[0][band], idx[1][band]]
    alpha = Image.fromarray((solid * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(0.9))
    out = Image.fromarray(rgb).convert('RGBA')
    out.putalpha(alpha)
    return out.crop(out.getbbox())


def flat(rgba):
    """One-colour ivory version: the logo's light parts (gold, cream, highlights) stay, the dark plate and outlines drop out."""
    a = np.asarray(rgba).astype(float)
    lum = 0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]
    k = np.clip((lum - 70) / 70, 0, 1)
    k = ndi.gaussian_filter(k, 0.6) * (a[..., 3] / 255)
    out = np.zeros(a.shape, dtype='uint8')
    out[..., 0], out[..., 1], out[..., 2] = 255, 244, 214
    out[..., 3] = np.clip(k * 255, 0, 255).astype('uint8')
    return Image.fromarray(out, 'RGBA')


for v in versions:
    src = os.path.join(SRC, f'{v}.jpg')
    if not os.path.exists(src):
        print('missing', src)
        continue
    logo = key(src)
    big = logo.copy()
    big.thumbnail((1024, 1024), Image.LANCZOS)
    big.save(os.path.join(OUT, f'logo-{v}.png'))
    big.save(os.path.join(OUT, f'logo-{v}.webp'), quality=92, method=6)
    for n in (512, 256, 120):
        s = logo.copy()
        s.thumbnail((n, n), Image.LANCZOS)
        s.save(os.path.join(OUT, f'logo-{v}_{n}.png'))
    f = flat(big)
    f.save(os.path.join(OUT, f'logo-{v}-flat.png'))
    print(v, 'cut', logo.size, '->', big.size)
