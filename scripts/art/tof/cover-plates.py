"""Cover PLATES for Volt Flicker: the game's own painted cast composited at each cover aspect, no painter involved.

    python scripts/art/tof/cover-plates.py                         # 4 scenarios x the 16:9 family
    python scripts/art/tof/cover-plates.py --scenario s2 --family 16x9,1x1,9x16,2x3,8x5,4x3,3x2

A plate is the BLOCKING picture handed to Gemini (who is in it, where, how big) and, with no painter, it is also the
"old, non-painted cover" the painted ones are compared against. Sizes are fractions of the plate's SHORT side, never its
width, so a die that reads in 16:9 is not a speck in 9:16. Output: art-sheets/promotion/tof/plates/<scenario>-<family>.png
"""
import argparse
import math
import random
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[3]
IMG = ROOT / 'public/images'
OUT = ROOT / 'art-sheets/promotion/tof/plates'

FAMILIES = {
    '16x9': (1920, 1080), '9x16': (1080, 1920), '2x3': (1024, 1536), '1x1': (1024, 1024),
    '8x5': (1360, 850), '4x3': (1024, 768), '3x2': (1024, 680),
}

_cache = {}


def load(rel, mode='RGBA'):
    key = (rel, mode)
    if key not in _cache:
        _cache[key] = Image.open(IMG / rel).convert(mode)
    return _cache[key]


def orient(W, H):
    r = W / H
    if r < 0.8:
        return 'port'
    if r < 1.25:
        return 'sq'
    return 'land'


def glow(canvas, cx, cy, rx, ry, color, strength=1.0):
    """Radial additive-ish glow: colour at the centre fading to nothing."""
    m = Image.radial_gradient('L').resize((max(2, int(rx * 2)), max(2, int(ry * 2))), Image.BICUBIC)
    m = m.point(lambda v: int(max(0, 255 - v) ** 1.6 / 255 ** 0.6 * strength))
    layer = Image.new('RGBA', m.size, color + (255,))
    layer.putalpha(m)
    paste_clipped(canvas, layer, int(cx - rx), int(cy - ry))


def paste_clipped(canvas, layer, x, y):
    W, H = canvas.size
    lw, lh = layer.size
    x0, y0 = max(0, x), max(0, y)
    x1, y1 = min(W, x + lw), min(H, y + lh)
    if x1 <= x0 or y1 <= y0:
        return
    crop = layer.crop((x0 - x, y0 - y, x1 - x, y1 - y))
    canvas.alpha_composite(crop, (x0, y0))


def rays(canvas, cx, cy, n, color, length, alpha, seed=3, spread=1.0):
    W, H = canvas.size
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    rnd = random.Random(seed)
    for i in range(n):
        a = (i / n) * math.tau + rnd.uniform(-0.05, 0.05)
        w = rnd.uniform(0.025, 0.06) * spread
        l = length * rnd.uniform(0.7, 1.0)
        d.polygon([(cx, cy), (cx + math.cos(a - w) * l, cy + math.sin(a - w) * l), (cx + math.cos(a + w) * l, cy + math.sin(a + w) * l)],
                  fill=color + (alpha,))
    lay = lay.filter(ImageFilter.GaussianBlur(max(2, W // 300)))
    canvas.alpha_composite(lay)


def sparks(canvas, cx, cy, n, radius, size, color=(255, 232, 140), seed=5):
    d = ImageDraw.Draw(canvas)
    rnd = random.Random(seed)
    for _ in range(n):
        a = rnd.uniform(0, math.tau)
        r = radius * (rnd.random() ** 0.7)
        x, y = cx + math.cos(a) * r, cy + math.sin(a) * r
        s = size * rnd.uniform(0.3, 1.0)
        d.polygon([(x, y - s), (x + s * .3, y - s * .3), (x + s, y), (x + s * .3, y + s * .3), (x, y + s), (x - s * .3, y + s * .3), (x - s, y), (x - s * .3, y - s * .3)],
                  fill=color + (235,))


def shards(canvas, cx, cy, n, radius, size, colors, seed=7):
    d = ImageDraw.Draw(canvas)
    rnd = random.Random(seed)
    for _ in range(n):
        a = rnd.uniform(0, math.tau)
        r = radius * (rnd.random() ** 0.6)
        x, y = cx + math.cos(a) * r, cy + math.sin(a) * r
        s = size * rnd.uniform(0.4, 1.0)
        rot = rnd.uniform(0, math.tau)
        pts = [(x + math.cos(rot + k * 2.1 + rnd.uniform(-.4, .4)) * s * rnd.uniform(0.5, 1), y + math.sin(rot + k * 2.1) * s * rnd.uniform(0.5, 1)) for k in range(3)]
        d.polygon(pts, fill=rnd.choice(colors) + (255,), outline=(40, 24, 12, 255))


def place(canvas, im, cx, cy, size, rot=0, shadow=True, flip=False):
    """Paste `im` scaled so its larger side is `size`, centred on (cx, cy), rotated, with a soft contact shadow."""
    w, h = im.size
    k = size / max(w, h)
    im = im.resize((max(1, int(w * k)), max(1, int(h * k))), Image.LANCZOS)
    if flip:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    if rot:
        im = im.rotate(rot, Image.BICUBIC, expand=True)
    if shadow:
        sh = Image.new('RGBA', im.size, (0, 0, 0, 0))
        sh.putalpha(im.split()[3].point(lambda v: int(v * 0.55)))
        sh = sh.filter(ImageFilter.GaussianBlur(max(2, size // 22)))
        paste_clipped(canvas, sh, int(cx - im.width / 2 + size * 0.04), int(cy - im.height / 2 + size * 0.07))
    paste_clipped(canvas, im, int(cx - im.width / 2), int(cy - im.height / 2))


def medallion(name, mood='idle'):
    """A god portrait as a round-cornered RGBA medallion with a gold ring (the portraits ship with their own coloured disc)."""
    im = load(f'portraits/{name}-{mood}.webp', 'RGB')
    s = im.size[0]
    pad = int(s * 0.03)
    mask = Image.new('L', (s * 2, s * 2), 0)
    ImageDraw.Draw(mask).ellipse((pad * 2, pad * 2, s * 2 - pad * 2, s * 2 - pad * 2), fill=255)
    mask = mask.resize((s, s), Image.LANCZOS)
    out = im.convert('RGBA')
    out.putalpha(mask)
    ring = Image.new('RGBA', (s * 2, s * 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(ring)
    d.ellipse((pad * 2, pad * 2, s * 2 - pad * 2, s * 2 - pad * 2), outline=(60, 30, 8, 255), width=int(s * 0.07))
    d.ellipse((pad * 2 + s * 0.03, pad * 2 + s * 0.03, s * 2 - pad * 2 - s * 0.03, s * 2 - pad * 2 - s * 0.03), outline=(255, 205, 80, 255), width=int(s * 0.05))
    ring = ring.resize((s, s), Image.LANCZOS)
    out.alpha_composite(ring)
    return out


GLYPH_ORDER = ['axe', 'arrow', 'helm', 'shield', 'hand']


def _glyph_for(glyph, k):
    """The k-th visible face of a die: the game's own icons, never dots. Face 0 is the die's named glyph."""
    return GLYPH_ORDER[(GLYPH_ORDER.index(glyph) + k * 2) % len(GLYPH_ORDER)]


def die(glyph, size=512, tilt=0.0):
    """An ivory die drawn as a cube. Front, top AND side faces each carry one of the game's real die-face icons (no pips)."""
    S = size * 2
    pad = int(S * 0.08)
    f = int(S * 0.62)                       # front face edge
    dx, dy = int(S * 0.17), int(S * 0.15)   # depth offset (up and right)
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    x0, y0 = pad, S - pad - f
    x1, y1 = x0 + f, y0 + f
    ink = (58, 30, 16, 255)
    top = [(x0, y0), (x1, y0), (x1 + dx, y0 - dy), (x0 + dx, y0 - dy)]
    side = [(x1, y0), (x1 + dx, y0 - dy), (x1 + dx, y1 - dy), (x1, y1)]
    d.polygon(top, fill=(255, 250, 232, 255), outline=ink)
    d.polygon(side, fill=(207, 184, 140, 255), outline=ink)
    r = int(f * 0.14)
    d.rounded_rectangle((x0, y0, x1, y1), radius=r, fill=(246, 232, 200, 255), outline=ink, width=int(S * 0.012))
    d.line([(x0 + r, y0 + int(S * .018)), (x1 - r, y0 + int(S * .018))], fill=(255, 255, 250, 255), width=int(S * 0.018))
    # front face icon
    g = load(f'glyphs/{glyph}.webp')
    gs = int(f * 0.78)
    img.alpha_composite(g.resize((gs, gs), Image.LANCZOS), (x0 + (f - gs) // 2, y0 + (f - gs) // 2))
    # side face icon: the glyph squeezed to the face's width and sheared up with it, darkened like the face
    sg = load(f'glyphs/{_glyph_for(glyph, 1)}.webp').resize((int(dx * 0.8), int(f * 0.8)), Image.LANCZOS)
    sg = Image.eval(sg, lambda v: v)  # keep
    cols = sg.width
    for i in range(cols):
        col = sg.crop((i, 0, i + 1, sg.height))
        col = Image.merge('RGBA', [col.split()[0].point(lambda v: int(v * .82)), col.split()[1].point(lambda v: int(v * .82)),
                                   col.split()[2].point(lambda v: int(v * .82)), col.split()[3]])
        shift = int(dy * 0.8 * (i + dx * 0.1) / dx)
        img.alpha_composite(col, (x1 + int(dx * 0.1) + i, y0 + int(f * 0.1) - shift))
    # top face icon: the glyph squashed to the face's height and sheared right with it
    tg = load(f'glyphs/{_glyph_for(glyph, 2)}.webp').resize((int(f * 0.56), int(dy * 0.78)), Image.LANCZOS)
    rows = tg.height
    for j in range(rows):
        row = tg.crop((0, j, tg.width, j + 1))
        shift = int(dx * (rows - j) / rows * 0.8)
        img.alpha_composite(row, (x0 + int(f * 0.2) + shift, y0 - dy + int(dy * 0.1) + j))
    img = img.crop(img.getbbox())
    return img.resize((int(img.width / 2), int(img.height / 2)), Image.LANCZOS)


def lapis_base(W, H, tint=(1.0, 1.0, 1.0)):
    S = min(W, H)
    tile = load('brand/lapis-tile.webp', 'RGB')
    ts = int(S * 0.8)
    tile = tile.resize((ts, ts), Image.LANCZOS)
    base = Image.new('RGB', (W, H))
    for y in range(0, H, ts):
        for x in range(0, W, ts):
            base.paste(tile, (x, y))
    return base.convert('RGBA')


def sand_floor(W, H, top):
    """The cream table the dice are thrown on, as a plane filling the lower part of the frame."""
    sand = load('table/sand.webp', 'RGB')
    ts = int(min(W, H) * 0.7)
    sand = sand.resize((ts, ts), Image.LANCZOS)
    lay = Image.new('RGB', (W, H))
    for y in range(0, H, ts):
        for x in range(0, W, ts):
            lay.paste(sand, (x, y))
    lay = lay.convert('RGBA')
    m = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(m)
    d.polygon([(0, int(H * top)), (W, int(H * top)), (W, H), (0, H)], fill=255)
    m = m.filter(ImageFilter.GaussianBlur(max(2, H // 60)))
    lay.putalpha(m)
    return lay


def vignette(canvas, cx, cy, strength=0.62):
    W, H = canvas.size
    m = Image.radial_gradient('L').resize((W * 2, H * 2), Image.BICUBIC)
    m = m.crop((int(W - cx), int(H - cy), int(2 * W - cx), int(2 * H - cy)))
    m = m.point(lambda v: int(max(0, v - 95) * 255 / 160 * strength))
    dark = Image.new('RGBA', (W, H), (8, 10, 36, 255))
    dark.putalpha(m)
    canvas.alpha_composite(dark)


# ---------------------------------------------------------------------------------------------------------------------
# Scenarios.  Every layout is a function (W, H, orient) -> draws onto an RGBA canvas.  Positions are fractions of W/H,
# sizes fractions of the SHORT side S.

def s1_the_throw(c, W, H, o):
    """Six ivory dice hurled at the camera, the axe face of the nearest one enormous; Anubis watching from the gold light."""
    S = min(W, H)
    fx, fy = {'land': (0.5, 0.46), 'sq': (0.5, 0.5), 'port': (0.5, 0.52)}[o]
    glow(c, W * fx, H * fy, W * 0.55, H * 0.6, (255, 196, 90), 1.0)
    rays(c, W * fx, H * (fy - 0.04), 22, (255, 230, 150), max(W, H) * 0.8, 70)
    # Anubis behind, medallion in the light
    ax, ay, asz = {'land': (0.5, 0.30, 0.62), 'sq': (0.5, 0.27, 0.58), 'port': (0.5, 0.25, 0.7)}[o]
    place(c, medallion('anubis'), W * ax, H * ay, S * asz, shadow=False)
    # dice: (glyph, cx, cy, size, rot)
    dice = {
        'land': [('shield', .16, .62, .22, -18), ('helm', .84, .66, .24, 14), ('hand', .27, .85, .16, 24), ('arrow', .62, .9, .14, -20),
                 ('axe', .5, .66, .56, -6)],
        'sq': [('shield', .16, .66, .24, -18), ('helm', .84, .68, .26, 14), ('hand', .25, .9, .16, 24), ('arrow', .76, .92, .16, -20),
               ('axe', .5, .68, .6, -6)],
        'port': [('shield', .2, .66, .28, -18), ('helm', .8, .64, .3, 14), ('hand', .24, .88, .2, 24), ('arrow', .78, .9, .2, -20),
                 ('axe', .5, .72, .7, -6)],
    }[o]
    for g, x, y, sz, r in dice:
        place(c, die(g), W * x, H * y, S * sz, rot=r)
    sparks(c, W * fx, H * (fy + 0.08), 40, S * 0.5, S * 0.03, seed=11)


def s2_the_duel(c, W, H, o):
    """Anubis and Ammit face to face across the table, two dice in the air between them, gold clash light."""
    S = min(W, H)
    fx, fy = 0.5, {'land': 0.48, 'sq': 0.5, 'port': 0.5}[o]
    glow(c, W * fx, H * fy, W * 0.4, H * 0.45, (255, 214, 110), 1.0)
    rays(c, W * fx, H * fy, 18, (255, 236, 170), max(W, H) * 0.7, 60, seed=9)
    if o == 'port':
        place(c, medallion('anubis'), W * .5, H * .22, S * .84, shadow=False)
        place(c, medallion('ammit'), W * .5, H * .78, S * .84, shadow=False, flip=False)
        place(c, die('axe'), W * .38, H * .5, S * .4, rot=-14)
        place(c, die('helm'), W * .66, H * .5, S * .34, rot=16)
    else:
        sz = {'land': .74, 'sq': .52}[o]
        px = {'land': (.24, .76), 'sq': (.25, .75)}[o]
        py = {'land': .5, 'sq': .4}[o]
        place(c, medallion('anubis'), W * px[0], H * py, S * sz, shadow=False)
        place(c, medallion('ammit'), W * px[1], H * py, S * sz, shadow=False)
        if o == 'land':
            place(c, die('axe'), W * .46, H * .5, S * .3, rot=-14)
            place(c, die('helm'), W * .56, H * .52, S * .26, rot=16)
        else:
            place(c, die('axe'), W * .43, H * .78, S * .3, rot=-14)
            place(c, die('helm'), W * .58, H * .8, S * .26, rot=16)
    sparks(c, W * fx, H * fy, 50, S * 0.5, S * 0.03, seed=13)


def s3_the_smash(c, W, H, o):
    """A huge axe smashing a blue helm to gold-edged shards, dice flung out of the impact, Set looming behind."""
    S = min(W, H)
    fx, fy = {'land': (0.52, 0.54), 'sq': (0.5, 0.56), 'port': (0.5, 0.56)}[o]
    glow(c, W * fx, H * fy, W * 0.5, H * 0.55, (255, 190, 80), 1.0)
    rays(c, W * fx, H * fy, 26, (255, 236, 170), max(W, H) * 0.9, 75, seed=21)
    sx, sy, ssz = {'land': (.2, .3, .6), 'sq': (.5, .2, .5), 'port': (.5, .17, .66)}[o]
    place(c, medallion('set'), W * sx, H * sy, S * ssz, shadow=False)
    place(c, load('glyphs/helm.webp'), W * (fx + 0.05), H * (fy + 0.05), S * {'land': .5, 'sq': .5, 'port': .62}[o], rot=-8)
    shards(c, W * fx, H * fy, 26, S * 0.46, S * 0.05, [(46, 96, 170), (255, 205, 80), (30, 60, 130)], seed=4)
    place(c, load('glyphs/axe.webp'), W * (fx - 0.12), H * (fy - 0.1), S * {'land': .85, 'sq': .85, 'port': 1.0}[o], rot=-30)
    for g, x, y, sz, r in {'land': [('hand', .84, .3, .18, 20), ('shield', .86, .56, .2, -15), ('arrow', .2, .82, .16, 25)],
                           'sq': [('hand', .84, .3, .2, 20), ('shield', .84, .84, .22, -15), ('arrow', .16, .84, .18, 25)],
                           'port': [('hand', .8, .36, .22, 20), ('shield', .8, .86, .26, -15), ('arrow', .2, .84, .22, 25)]}[o]:
        place(c, die(g), W * x, H * y, S * sz, rot=r)
    sparks(c, W * fx, H * fy, 50, S * 0.5, S * 0.03, seed=17)


def s4_the_weighing(c, W, H, o):
    """The Weighing of the Heart: Ammit rising behind the golden scales, a die in one pan, god stones glowing below."""
    S = min(W, H)
    # temple hall backdrop (the game's own act-3 painting), cover-fit and dimmed
    bg = load('story/act-3.webp', 'RGB')
    k = max(W / bg.width, H / bg.height)
    bg = bg.resize((int(bg.width * k), int(bg.height * k)), Image.LANCZOS)
    c.paste(bg.crop(((bg.width - W) // 2, int(bg.height * 0.18) if o != 'land' else int(bg.height * 0.3), (bg.width - W) // 2 + W,
                     (int(bg.height * 0.18) if o != 'land' else int(bg.height * 0.3)) + H)), (0, 0))
    fx, fy = 0.5, 0.45
    glow(c, W * fx, H * fy, W * 0.45, H * 0.5, (255, 214, 120), 1.0)
    rays(c, W * fx, H * fy, 20, (255, 236, 170), max(W, H) * 0.8, 55, seed=31)
    ax, ay, asz = {'land': (.72, .4, .7), 'sq': (.7, .32, .56), 'port': (.5, .22, .8)}[o]
    place(c, medallion('ammit'), W * ax, H * ay, S * asz, shadow=False)
    # scales: beam, two pans, chains
    d = ImageDraw.Draw(c)
    cx = {'land': W * .32, 'sq': W * .38, 'port': W * .5}[o]
    cy = {'land': H * .5, 'sq': H * .55, 'port': H * .6}[o]
    span = S * {'land': .5, 'sq': .5, 'port': .62}[o]
    gold, ink = (255, 205, 70, 255), (60, 30, 8, 255)
    d.rectangle((cx - S * .02, cy - span * .9, cx + S * .02, cy + span * .55), fill=gold, outline=ink, width=3)
    d.rounded_rectangle((cx - span * .6, cy - span * .92, cx + span * .6, cy - span * .86), radius=8, fill=gold, outline=ink, width=3)
    for sx_, drop in ((-1, .05), (1, .0)):
        px, py = cx + sx_ * span * .55, cy - span * .6 + drop * S * 2
        d.line([(cx + sx_ * span * .58, cy - span * .89), (px, py)], fill=gold, width=4)
        d.line([(cx + sx_ * span * .58, cy - span * .89), (px - span * .2, py + span * .2)], fill=gold, width=4)
        d.line([(cx + sx_ * span * .58, cy - span * .89), (px + span * .2, py + span * .2)], fill=gold, width=4)
        d.pieslice((px - span * .24, py + span * .12 - span * .12, px + span * .24, py + span * .12 + span * .26), 0, 180, fill=gold, outline=ink, width=3)
    place(c, die('hand'), cx - span * .55, cy - span * .6 + 0.05 * S * 2 - S * .06, S * .24, rot=-8)
    place(c, load('ui/faith2.webp'), cx + span * .55, cy - span * .6 - S * .04, S * .2)
    sparks(c, W * fx, H * fy, 40, S * 0.5, S * 0.028, seed=19)
    for i, g in enumerate(['anubis', 'set', 'ra']):
        x = {'land': (.12, .22, .32), 'sq': (.2, .5, .8), 'port': (.2, .5, .8)}[o][i]
        y = {'land': .88, 'sq': .9, 'port': .9}[o]
        place(c, load(f'stones/{g}.webp'), W * x, H * y, S * .2)


SCENARIOS = {'s1': ('The throw', s1_the_throw), 's2': ('The duel', s2_the_duel), 's3': ('The smash', s3_the_smash), 's4': ('The weighing', s4_the_weighing)}


def build(sid, fam):
    W, H = FAMILIES[fam]
    o = orient(W, H)
    S = min(W, H)
    fn = SCENARIOS[sid][1]
    c = lapis_base(W, H)
    if sid != 's4':
        c.alpha_composite(sand_floor(W, H, 0.74 if o != 'port' else 0.8))
        glow(c, W * .5, H * .85, W * .6, H * .25, (255, 220, 140), 0.5)
    fn(c, W, H, o)
    vignette(c, W * 0.5, H * 0.5)
    return c.convert('RGB')


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--scenario', default='s1,s2,s3,s4')
    ap.add_argument('--family', default='16x9')
    a = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    for sid in a.scenario.split(','):
        for fam in a.family.split(','):
            im = build(sid, fam)
            im.save(OUT / f'{sid}-{fam}.png')
            print('plate', sid, fam, im.size)
