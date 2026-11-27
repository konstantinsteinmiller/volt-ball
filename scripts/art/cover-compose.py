"""Cover scenarios 1-4: Gemini-painted CHARACTERLESS backdrops + the game's own sprites composited on top.

    python scripts/art/cover-compose.py            # all four scenarios
    python scripts/art/cover-compose.py --only 1,3

Why: an image model repaints characters into its own (wrong) designs, so every creature here is a shipped
sprite (public/images/units, public/enemies/bosses). Backdrops come from art-sheets/painted/cover-s<N>.jpg.
Every portal size is cut from the 1920x1080 master by a focal crop (a portrait cover is never a squashed landscape);
a logo twin (only with --logo) puts the given logo BOTTOM-RIGHT (CrazyGames badges sit top-left).
Output: src/assets/merge-golf-army/assets/promotion/s<N>/cover_<w>x<h>.{jpg,webp} and cover-logo_<w>x<h>.* (formats per size as requested).
"""
import argparse
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

ROOT = Path(__file__).resolve().parents[2]
PUB = ROOT / 'public'
LOGO = None  # set by --logo <png>; the shipped public/images/logo is still the Merge Idle War logo, so no default
OUT = ROOT / 'src/assets/merge-golf-army/assets/promotion'
W, H = 1920, 1080

# (w, h, formats without logo, formats with logo)
SIZES = [
    (800, 800, ('jpg', 'webp'), ('jpg', 'webp')), (1920, 1080, ('jpg', 'webp'), ('jpg', 'webp')),
    (1080, 1920, ('jpg',), ('jpg',)), (800, 1200, ('webp',), ('webp',)),
    (1360, 850, (), ('jpg',)), (800, 450, (), ('webp',)), (400, 225, (), ('jpg',)),
    (512, 512, (), ('jpg',)), (628, 628, (), ('jpg',)), (512, 384, (), ('jpg',)), (512, 340, (), ('jpg',)),
]


def spr(rel, h):
    s = Image.open(PUB / rel).convert('RGBA')
    s = s.resize((round(s.width * h / s.height), h), Image.LANCZOS)
    return s.filter(ImageFilter.UnsharpMask(1.2, 60, 2))


def glow(im, cx, cy, r, col, a=170):
    g = Image.new('RGBA', im.size, (0, 0, 0, 0))
    ImageDraw.Draw(g).ellipse((cx - r, cy - r, cx + r, cy + r), fill=col + (a,))
    g = g.filter(ImageFilter.GaussianBlur(r * 0.5))
    im.alpha_composite(g)


def shadow(im, cx, cy, w):
    g = Image.new('RGBA', im.size, (0, 0, 0, 0))
    ImageDraw.Draw(g).ellipse((cx - w / 2, cy - w * 0.13, cx + w / 2, cy + w * 0.13), fill=(0, 0, 0, 120))
    im.alpha_composite(g.filter(ImageFilter.GaussianBlur(10)))


def put(im, s, cx, cy, gl=None, sh=True, flip=False):
    if flip:
        s = s.transpose(Image.FLIP_LEFT_RIGHT)
    if gl:
        glow(im, cx, cy, int(max(s.size) * 0.7), gl)
    if sh:
        shadow(im, cx, cy + s.height * 0.46, s.width * 0.8)
    im.alpha_composite(s, (int(cx - s.width / 2), int(cy - s.height / 2)))


def dots(im, a, b, n=16, r0=7, r1=15):
    d = ImageDraw.Draw(im)
    for i in range(n):
        t = i / (n - 1)
        x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
        r = r0 + (r1 - r0) * t
        d.ellipse((x - r - 3, y - r - 3, x + r + 3, y + r + 3), fill=(5, 8, 12, 255))
        d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255, 255))


U = lambda n: f'images/units/fighter-{n}.webp'
# scenario -> (focal x, focal y as fractions of 1920x1080, layout function)

def s1(im):
    dots(im, (520, 760), (1180, 470))
    put(im, spr(U(50), 600), 1330, 400, (255, 200, 40))
    put(im, spr(U(1), 250), 380, 800, (120, 220, 255))
    return 0.62, 0.5


def s2(im):
    put(im, spr(U(30), 640), 960, 520, (255, 215, 70), )
    for n, (x, y, h) in zip([1, 3, 5, 8, 12], [(420, 800, 220), (560, 330, 260), (1460, 300, 280), (1540, 800, 330), (300, 520, 240)]):
        put(im, spr(U(n), h), x, y)
    return 0.5, 0.5


def s3(im):
    put(im, spr('enemies/bosses/orc_256x256.webp', 640), 1450, 330, (255, 70, 40))
    for i, n in enumerate([6, 10, 14, 18, 22]):
        put(im, spr(U(n), 230 + i * 26), 260 + i * 230, 700 + (i % 2) * 70)
    put(im, spr(U(25), 320), 330, 900)
    return 0.62, 0.45


def s4(im):
    put(im, spr(U(50), 640), 960, 560, (255, 215, 70))
    for n, (x, y) in zip([2, 5, 9], [(330, 880), (1620, 880), (520, 560)]):
        put(im, spr(U(n), 210), x, y)
    return 0.5, 0.5


SCEN = {1: s1, 2: s2, 3: s3, 4: s4}


def crop(master, w, h, fx, fy):
    a = w / h
    cw, ch = (W, round(W / a)) if a >= W / H else (round(H * a), H)
    if cw > W or ch > H:
        cw, ch = (round(H * a), H) if a < W / H else (W, round(W / a))
    x0 = min(max(round(fx * W - cw / 2), 0), W - cw)
    y0 = min(max(round(fy * H - ch / 2), 0), H - ch)
    return master.crop((x0, y0, x0 + cw, y0 + ch)).resize((w, h), Image.LANCZOS)


def add_logo(im):
    """The title logo keeps its own aspect, sits BOTTOM-RIGHT (CrazyGames badges cover the top-left) and never leaves the frame."""
    logo = Image.open(LOGO).convert('RGBA')
    wide = im.width / im.height > 1.3
    lw = round(im.width * (0.27 if wide else 0.5))
    lw = min(lw, round(im.height * 0.62 * logo.width / logo.height))
    lh = round(lw * logo.height / logo.width)
    logo = logo.resize((lw, lh), Image.LANCZOS)
    m = round(min(im.width, im.height) * 0.035)
    out = im.convert('RGBA')
    out.alpha_composite(logo, (im.width - lw - m, im.height - lh - m))
    return out.convert('RGB')


def save(im, path, ext):
    path.parent.mkdir(parents=True, exist_ok=True)
    if ext == 'jpg':
        im.save(path, quality=90, optimize=True)
    else:
        im.save(path, quality=88, method=6)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', default='1,2,3,4')
    ap.add_argument('--logo', default=None, help='Volt Ball logo png; without it only the no-logo covers are written')
    args = ap.parse_args()
    global LOGO
    LOGO = Path(args.logo) if args.logo else None
    for n in (int(x) for x in args.only.split(',')):
        src = ROOT / f'art-sheets/painted/cover-s{n}.jpg'
        if not src.exists():
            print(f's{n}: no painted backdrop yet ({src.name})')
            continue
        im = Image.open(src).convert('RGBA').resize((W, H), Image.LANCZOS)
        im = ImageEnhance.Contrast(im).enhance(1.05)
        fx, fy = SCEN[n](im)
        master = im.convert('RGB')
        master.save(OUT / f's{n}' / 'master_1920x1080.jpg', quality=92) if (OUT / f's{n}').exists() else (OUT / f's{n}').mkdir(parents=True, exist_ok=True) or master.save(OUT / f's{n}' / 'master_1920x1080.jpg', quality=92)
        for w, h, plain, logo in SIZES:
            c = crop(master, w, h, fx, fy)
            for ext in plain:
                save(c, OUT / f's{n}' / f'cover_{w}x{h}.{ext}', ext)
            if logo and LOGO:
                lc = add_logo(c)
                for ext in logo:
                    save(lc, OUT / f's{n}' / f'cover-logo_{w}x{h}.{ext}', ext)
        print(f's{n}: done')


if __name__ == '__main__':
    main()
