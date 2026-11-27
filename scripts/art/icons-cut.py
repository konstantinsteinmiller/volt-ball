"""Cut the magenta-keyed icon-*.jpg paintings into transparent 192px WebP icons (src/assets/merge-golf-army/assets/golf-icons).
Loose magenta is removed where it touches the border; pure magenta is removed everywhere (enclosed gaps such as
trophy handles) so pinks inside the artwork survive."""
import os
import numpy as np
from scipy import ndimage as ndi
from PIL import Image, ImageFilter
SRC = 'art-sheets/painted'; OUT = 'src/assets/merge-golf-army/assets/golf-icons'; SIZE = 192
os.makedirs(OUT, exist_ok=True)
for f in sorted(os.listdir(SRC)):
    if not (f.startswith('icon-') and f.endswith('.jpg')): continue
    im = Image.open(os.path.join(SRC, f)).convert('RGB')
    a = np.asarray(im).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    loose = (r > 170) & (b > 150) & ((r - g) > 110) & ((b - g) > 90)
    strict = (r > 215) & (b > 215) & (g < 70)
    lab, n = ndi.label(loose)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(edge)) | strict
    alpha = Image.fromarray(np.where(bg, 0, 255).astype('uint8')).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
    rgba = im.convert('RGBA'); rgba.putalpha(alpha)
    rgba = rgba.crop(rgba.getbbox())
    s = max(rgba.size); sq = Image.new('RGBA', (s, s), (0, 0, 0, 0)); sq.paste(rgba, ((s - rgba.width) // 2, (s - rgba.height) // 2))
    sq.resize((SIZE, SIZE), Image.LANCZOS).save(os.path.join(OUT, f[5:-4] + '.webp'), 'WEBP', quality=92)
    print(f[5:-4])
