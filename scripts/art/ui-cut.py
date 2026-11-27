"""Cut the magenta-keyed ui-*.jpg paintings (art-sheets/PROMPTS-UI.md) into the Rune & Gold UI kit (src/assets/ui-kit).

    python scripts/art/ui-cut.py                    # every ui-* painting
    python scripts/art/ui-cut.py art-sheets/painted/ui-corner.jpg

Loose magenta touching the border is keyed out, pure magenta everywhere (enclosed gaps), then the piece is trimmed to
its bounding box. Mirrored variants (the four corners) are written HERE from one painting, never painted twice, so
they always match. The stone texture keeps its ground and is made seamless by a 2x2 mirror tile. Everything written is then
squeezed by scripts/art/squeeze-webp.py."""
import os
import subprocess
import sys
import numpy as np
from scipy import ndimage as ndi
from PIL import Image, ImageFilter, ImageOps

SRC = 'art-sheets/painted'
OUT = 'src/assets/ui-kit'
# piece -> (longest side in px, outputs)
# Each size covers the piece's largest CSS size × 3 (a 3× phone) so it is never drawn up-scaled (render-sharpness-guard):
# corner ≤ 58 css px on a phone / 86 at 2× · ribbon ≤ 49 px tall (170 px source) · crest ≤ 44 px · close ≤ 50 px · stud ≤ 40 px
# (slider thumb) · sprig ≤ 35 px · medallion 74 px · divider ≤ 340 px wide.
SPEC = {
    'corner': 192,
    'ribbon': 768,
    'crest': 192,
    'close': 160,
    'stud': 128,
    'sprig': 128,
    'medallion': 256,
    'divider': 1024,
}


def key(im):
    a = np.asarray(im.convert('RGB')).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    loose = (r > 170) & (b > 150) & ((r - g) > 110) & ((b - g) > 90)
    # a painted drop shadow on the magenta ground comes back magenta-tinted (dark purple): it is ground too, as long as it
    # touches the border region (the flood below); the kit draws its own hard shadow in CSS
    loose |= (np.abs(r - b) < 50) & (g < 0.55 * np.minimum(r, b)) & (r > 50)
    strict = (r > 215) & (b > 215) & (g < 70)
    lab, _ = ndi.label(loose)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(edge)) | strict
    alpha = Image.fromarray(np.where(bg, 0, 255).astype('uint8')).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.0))
    rgba = im.convert('RGBA')
    rgba.putalpha(alpha)
    # de-fringe: pull the magenta cast out of half-transparent edge pixels
    px = np.asarray(rgba).astype(int)
    edge_px = (px[..., 3] > 0) & (px[..., 3] < 250)
    px[..., 0] = np.where(edge_px, np.minimum(px[..., 0], px[..., 1] + 40), px[..., 0])
    px[..., 2] = np.where(edge_px, np.minimum(px[..., 2], px[..., 1] + 40), px[..., 2])
    rgba = Image.fromarray(px.astype('uint8'), 'RGBA')
    return rgba.crop(rgba.getbbox())


def fit(im, longest):
    s = longest / max(im.size)
    return im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)


WRITTEN = []


def save(im, name):
    path = os.path.join(OUT, name + '.webp')
    im.save(path, 'WEBP', quality=90, method=6)
    WRITTEN.append(path)
    print(f'  {path}  {im.width}x{im.height}')


def recolour_cloth(im, hue):
    """The teal cloth of the ribbon re-dyed to `hue` (0-1); gold trim, ink and highlights keep their colour."""
    rgba = np.asarray(im).astype(float) / 255
    hsv = np.asarray(im.convert('RGB').convert('HSV')).astype(float) / 255
    h, sat, val = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    cloth = (h > 0.36) & (h < 0.56) & (sat > 0.18) & (val > 0.12)
    h2 = np.where(cloth, hue, h)
    s2 = np.where(cloth, np.minimum(1, sat * 1.15), sat)
    v2 = np.where(cloth, np.minimum(1, val * 1.08), val)
    out = Image.merge('HSV', [Image.fromarray((c * 255).astype('uint8')) for c in (h2, s2, v2)]).convert('RGBA')
    out.putalpha(Image.fromarray((rgba[..., 3] * 255).astype('uint8')))
    return out


def cut(path):
    stem = os.path.splitext(os.path.basename(path))[0]
    if not stem.startswith('ui-'):
        print(f'skip {path}: not a ui-* painting')
        return 1
    piece = stem[3:]
    im = Image.open(path)
    print(f'{stem}:')
    if piece == 'stone':
        tile = im.convert('RGB')
        side = min(tile.size)
        tile = tile.crop(((tile.width - side) // 2, (tile.height - side) // 2, (tile.width + side) // 2, (tile.height + side) // 2)).resize((256, 256), Image.LANCZOS)
        sheet = Image.new('RGB', (512, 512))
        sheet.paste(tile, (0, 0))
        sheet.paste(ImageOps.mirror(tile), (256, 0))
        sheet.paste(ImageOps.flip(tile), (0, 256))
        sheet.paste(ImageOps.flip(ImageOps.mirror(tile)), (256, 256))
        save(sheet, 'stone')
        return 0
    if piece not in SPEC:
        print(f'  unknown piece {piece}')
        return 1
    out = fit(key(im), SPEC[piece])
    if piece == 'corner':
        save(out, 'corner-tl')
        save(ImageOps.mirror(out), 'corner-tr')
        save(ImageOps.flip(out), 'corner-bl')
        save(ImageOps.flip(ImageOps.mirror(out)), 'corner-br')
    elif piece == 'ribbon':
        save(out, 'ribbon')
        save(recolour_cloth(out, 0.985), 'ribbon-threat')  # the defeat card: red is reserved for losses
    else:
        save(out, piece)
    return 0


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    files = sys.argv[1:] or [os.path.join(SRC, f) for f in sorted(os.listdir(SRC)) if f.startswith('ui-') and f.lower().endswith(('.jpg', '.jpeg', '.png', '.webp'))]
    code = max([cut(f) for f in files] or [0])
    # every cut ships squeezed (roadmap #8): the smallest WebP quality that clears the PSNR / alpha floors
    if WRITTEN:
        subprocess.run([sys.executable, 'scripts/art/squeeze-webp.py', '--only', ','.join(WRITTEN)], check=False)
    sys.exit(code)
