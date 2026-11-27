"""Cut the magenta-keyed title logo (art-sheets/painted/cover-logo-title.jpg) into a transparent PNG.

    python scripts/art/logo-cut.py

Writes public/images/logo/mga-logo_1024.png (the cut, cropped to the lettering) and mga-logo_512.png.
Loose magenta touching the border is removed; pure magenta is removed everywhere (enclosed gaps).
"""
import os
import numpy as np
from scipy import ndimage as ndi
from PIL import Image, ImageFilter

SRC = 'art-sheets/painted/cover-logo-title.jpg'
OUT = 'public/images/logo'
os.makedirs(OUT, exist_ok=True)
im = Image.open(SRC).convert('RGB')
a = np.asarray(im).astype(int)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
loose = (r > 170) & (b > 150) & ((r - g) > 110) & ((b - g) > 90)
strict = (r > 215) & (b > 215) & (g < 90)
lab, n = ndi.label(loose)
edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
bg = np.isin(lab, list(edge)) | strict
alpha = Image.fromarray(np.where(bg, 0, 255).astype('uint8')).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.0))
rgba = im.convert('RGBA')
rgba.putalpha(alpha)
rgba = rgba.crop(rgba.getbbox())
big = rgba.copy()
big.thumbnail((1024, 1024), Image.LANCZOS)
big.save(os.path.join(OUT, 'mga-logo_1024.png'))
small = rgba.copy()
small.thumbnail((512, 512), Image.LANCZOS)
small.save(os.path.join(OUT, 'mga-logo_512.png'))
print(big.size, small.size)
