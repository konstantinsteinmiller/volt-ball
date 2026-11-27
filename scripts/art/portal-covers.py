"""Cut the GameMonetize + GamePix cover sets from the AC promotion masters.

    python scripts/art/portal-covers.py

Sources (src/assets/merge-golf-army/assets/promotion/AC):
  cover_1920x1080.jpg   landscape master (1376x768 painted return)
  cover_1024x1024.jpg   square master
  cover-logoC_1920x1080.webp / cover-logo_800x800.jpg   the hand-made logo covers

A size whose aspect matches a master is a pure resize of it (the logo variant is
a resize of the hand-made logo cover). Every other aspect is a focal crop of the
landscape master, and its logo variant gets the shipped logo composited
bottom-left with the same dark outline the hand-made covers use.
"""
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
AC = ROOT / 'src/assets/merge-golf-army/assets/promotion/AC'
OUT = ROOT / 'src/assets/merge-golf-army/assets/promotion'
LOGO = ROOT / 'public/images/logo/logo_512x512.png'

LAND = Image.open(AC / 'cover_1920x1080.jpg').convert('RGB')
SQUARE = Image.open(AC / 'cover_1024x1024.jpg').convert('RGB')
LAND_LOGO = Image.open(AC / 'cover-logoC_1920x1080.webp').convert('RGB')
SQUARE_LOGO = Image.open(AC / 'cover-logo_800x800.jpg').convert('RGB')

# Focal centre of the landscape master as fractions (the phoenix, nudged right
# so the frightened orc's face stays in every crop).
FOCUS_X, FOCUS_Y = 0.535, 0.42

TARGETS = {
    'gamemonetize': [(512, 384), (512, 512), (512, 340), (1280, 720), (1280, 550), (200, 120)],
    'gamepix': [(1360, 850), (512, 512), (512, 384), (512, 340), (256, 256)],
}


def crop_to(img, w, h, fx=FOCUS_X, fy=FOCUS_Y):
    sw, sh = img.size
    want = w / h
    if sw / sh > want:  # too wide -> trim sides
        cw, ch = round(sh * want), sh
    else:  # too tall -> trim top/bottom
        cw, ch = sw, round(sw / want)
    x = min(max(round(fx * sw - cw / 2), 0), sw - cw)
    y = min(max(round(fy * sh - ch / 2), 0), sh - ch)
    return img.crop((x, y, x + cw, y + ch)).resize((w, h), Image.LANCZOS)


def outlined_logo(height):
    logo = Image.open(LOGO).convert('RGBA')
    pad = max(2, round(height * 0.03))
    size = height - 2 * pad
    logo = logo.resize((size, size), Image.LANCZOS)
    canvas = Image.new('RGBA', (height, height), (0, 0, 0, 0))
    canvas.paste(logo, (pad, pad), logo)
    alpha = canvas.getchannel('A').point(lambda a: 255 if a > 40 else 0)
    ring = alpha.filter(ImageFilter.MaxFilter(2 * pad - 1 | 1))
    stroke = Image.new('RGBA', canvas.size, (14, 10, 18, 255))
    stroke.putalpha(ring)
    out = Image.alpha_composite(stroke, canvas)
    return out


def with_logo(img):
    w, h = img.size
    # Hand-made covers: logo ~41% of the height, hugging the bottom-left.
    lh = round(min(h * 0.46, w * 0.36))
    logo = outlined_logo(lh)
    base = img.convert('RGBA')
    base.alpha_composite(logo, (round(w * 0.005), h - lh + round(lh * 0.02)))
    return base.convert('RGB')


def same_aspect(a, b):
    return abs(a[0] / a[1] - b[0] / b[1]) / (b[0] / b[1]) < 0.01


def build(w, h):
    if same_aspect((w, h), (16, 9)):
        return LAND.resize((w, h), Image.LANCZOS), LAND_LOGO.resize((w, h), Image.LANCZOS)
    if w == h:
        return SQUARE.resize((w, h), Image.LANCZOS), SQUARE_LOGO.resize((w, h), Image.LANCZOS)
    clean = crop_to(LAND, w, h)
    return clean, with_logo(clean)


def save(img, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, 'JPEG', quality=90, subsampling=0, optimize=True, progressive=True)


for portal, sizes in TARGETS.items():
    for w, h in sizes:
        clean, logo = build(w, h)
        save(clean, OUT / portal / f'cover_{w}x{h}.jpg')
        save(logo, OUT / portal / f'cover-logo_{w}x{h}.jpg')
        print(portal, f'{w}x{h}')
