"""Cover #1, the "evolution" hero cover: fighter-1 -> arrow -> a huge, shining fighter-50.

    python scripts/art/hero-cover.py                 # the whole #Cover1 set
    python scripts/art/hero-cover.py --only 1920x1080,800x800

Built from the shipped sprites alone (no painter): fighter-1 from its shipped
webp (never upscaled — the 1-20 art is 256 px and goes soft), fighter-50 keyed
out of its 1024 px painted master so the hero stays sharp at poster size. No
text, no logo (the user adds branding later); the logo space is the dark corner
away from the hero.

Every aspect FAMILY is rendered once at its largest size with its own layout
(landscape / square / portrait) and every deliverable in it is a pure resize,
so a portrait cover is never a crop of the landscape one.
Output: src/assets/merge-golf-army/assets/promotion/hero/cover1_<w>x<h>.{jpg,webp} and a cover1-logo_ twin with the
shipped logo BOTTOM-RIGHT on every layout — CrazyGames rejects a logo in the top-left corner
(its badges sit there). Landscape logo twins are re-rendered with the hero nudged up-left to
clear that corner; square and portrait already leave it empty.
"""
import argparse
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
SMALL_SRC = ROOT / 'public/images/units/fighter-1.webp'
HERO_MASTER = ROOT / 'art-sheets/painted/unit-fighter-50.jpg'
LOGO = ROOT / 'public/images/logo/logo_512x512.png'
OUT_DIR = ROOT / 'src/assets/merge-golf-army/assets/promotion/hero'

# family render size -> deliverables cut from it (aspect within 0.5%)
FAMILIES = {
    (1920, 1080): [(1920, 1080), (1280, 720)],
    (1080, 1920): [(1080, 1920)],
    (1024, 1536): [(800, 1200)],
    (1024, 1024): [(1024, 1024), (800, 800), (628, 628), (512, 512), (256, 256)],
    (1360, 850): [(1360, 850)],
    (1024, 768): [(512, 384)],
    (1024, 680): [(512, 340)],
    (1280, 550): [(1280, 550)],
    (1000, 600): [(200, 120)],
}


def lerp(a, b, t):
    return a + (b - a) * t


def rgba(arr):
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGBA')


def key_magenta(img):
    a = np.asarray(img.convert('RGB'), np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = np.minimum(r, b) - g  # magenta-ness: red and blue high, green low
    alpha = np.clip(1 - (m - 60) / 120, 0, 1)
    # despill: pull r/b down toward g where the edge was tinted
    spill = np.clip((np.minimum(r, b) - g) / 255, 0, 1)
    lim = np.maximum(g, np.minimum(r, b) - spill * 200)
    r2 = np.where(r > lim, lim + (r - lim) * alpha, r)
    b2 = np.where(b > lim, lim + (b - lim) * alpha, b)
    im = rgba(np.dstack([r2, g, b2, alpha * 255]))
    im.putalpha(im.getchannel('A').filter(ImageFilter.MinFilter(3)))  # erode one pixel of fringe
    return im.crop(im.getbbox())


# mirrored: the shipped fighter-50 is flipped to face right (art-sheets/edited.json)
HERO_SRC = key_magenta(Image.open(HERO_MASTER)).transpose(Image.FLIP_LEFT_RIGHT)
SMALL_RAW = Image.open(SMALL_SRC).convert('RGBA')
SMALL_RAW = SMALL_RAW.crop(SMALL_RAW.getbbox())


def layout(W, H, logo=False):
    """Positions in px. M = short side; HS = hero's long side; head = arrowhead scale."""
    a, M = W / H, min(W, H)
    head = 1.0
    if a >= 1.25:  # landscape: small left, arrow arcs over, hero right
        HS = 0.86 * H if a >= 1.55 else 0.80 * H
        hx = 0.665 * W if a >= 1.7 else W - 0.50 * HS
        hero_c = (hx, 0.53 * H)
        if logo:  # free the bottom-right corner: smaller hero, up and left
            HS *= 0.90
            hero_c = (hx - 0.05 * W, 0.47 * H)
        small_c = (min(0.165 * W, 0.293 * H), 0.66 * H)
        a0 = (small_c[0] + 0.04 * M, small_c[1] - 0.115 * M)
        a2 = (hero_c[0] - 0.547 * HS, hero_c[1] - 0.035 * HS)
        a1 = (a0[0] + 0.04 * M, a2[1] - 0.34 * M)
    elif a >= 0.8:  # square: hero up-right, small bottom-left, arrow arcs up and over into the sphere
        HS = 0.72 * M
        hero_c = (W - 0.50 * HS - 0.02 * W, 0.42 * H)
        small_c = (0.17 * W, 0.81 * H)
        a0 = (small_c[0] + 0.02 * M, small_c[1] - 0.13 * M)
        a2 = (hero_c[0] - 0.36 * HS, hero_c[1] + 0.10 * HS)
        a1 = (a0[0] - 0.01 * M, a2[1] - 0.04 * M)
        head = 0.8
    else:  # portrait: hero on top, small bottom-left, arrow sweeps right then up
        tall = a < 0.62  # 9:16 has the height for a bigger hero than 2:3
        HS = (0.88 if tall else 0.78) * W
        hero_c = (0.52 * W, (0.40 if tall else 0.36) * H)
        small_c = (0.25 * W, (0.83 if tall else 0.85) * H)
        a0 = (small_c[0] + 0.12 * M, small_c[1] - 0.04 * M)
        a2 = (hero_c[0] - 0.02 * HS, hero_c[1] + 0.47 * HS)
        a1 = (a2[0] + 0.04 * M, a0[1] + 0.02 * M)
    return HS, hero_c, small_c, (a0, a1, a2), head


def logo_box(W, H):
    """(x, y, size) of the logo — bottom-right always: CrazyGames rejects a top-left logo."""
    a, M = W / H, min(W, H)
    if a >= 1.25:
        size = 0.30 * H
        return W - size - 0.015 * H, H - size - 0.015 * H, size
    if a >= 0.8:
        size = 0.24 * M
        return W - size - 0.015 * M, H - size - 0.015 * M, size
    size = (0.40 if a < 0.62 else 0.36) * W
    return W - size - 0.02 * W, H - size - 0.015 * H, size


def outlined_logo(size):
    """The shipped logo with the same dark outline the hand-made logo covers use."""
    logo = Image.open(LOGO).convert('RGBA')
    pad = max(2, round(size * 0.03))
    inner = size - 2 * pad
    logo = logo.resize((inner, inner), Image.LANCZOS)
    canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    canvas.paste(logo, (pad, pad), logo)
    ring = canvas.getchannel('A').point(lambda a: 255 if a > 40 else 0).filter(ImageFilter.MaxFilter(2 * pad - 1 | 1))
    stroke = Image.new('RGBA', canvas.size, (14, 10, 18, 255))
    stroke.putalpha(ring)
    return Image.alpha_composite(stroke, canvas)


def with_logo(img):
    x, y, size = logo_box(*img.size)
    size = round(size)
    # soft dark halo so the logo lifts off the stars and rays
    halo = Image.new('L', img.size, 0)
    halo.paste(outlined_logo(size).getchannel('A'), (round(x), round(y)))
    halo = halo.filter(ImageFilter.GaussianBlur(size * 0.06)).point(lambda a: a * 0.55)
    base = img.convert('RGBA')
    shade = Image.new('RGBA', img.size, (6, 4, 16, 0))
    shade.putalpha(halo)
    base.alpha_composite(shade)
    base.alpha_composite(outlined_logo(size), (round(x), round(y)))
    return base.convert('RGB')


def render(W, H, seed=7, logo=False):
    M = min(W, H)
    S = M / 1080  # every size is keyed to the short side of the 16:9 master
    rng = random.Random(seed)
    HS, HERO_C, SMALL_C, (A0, A1, A2), HEAD = layout(W, H, logo)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

    def radial(cx, cy, r):
        return np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2) / r

    def glow_layer(color, alpha):
        a = np.zeros((H, W, 4), np.float32)
        a[..., :3] = color
        a[..., 3] = np.clip(alpha, 0, 1) * 255
        return rgba(a)

    def add(base, layer):
        """Additive blend of an RGBA layer (premultiplied by its alpha) onto RGB base."""
        l = np.asarray(layer, np.float32)
        b = np.asarray(base, np.float32) + l[..., :3] * (l[..., 3:4] / 255)
        return Image.fromarray(np.clip(b, 0, 255).astype(np.uint8), 'RGB')

    def over(base, layer, pos=(0, 0)):
        base = base.convert('RGBA')
        base.alpha_composite(layer, (int(pos[0]), int(pos[1])))
        return base.convert('RGB')

    # ---------- sprites ----------
    hs = HS / max(HERO_SRC.size)
    hero = HERO_SRC.resize((round(HERO_SRC.width * hs), round(HERO_SRC.height * hs)), Image.LANCZOS)
    hero = hero.filter(ImageFilter.UnsharpMask(radius=1.4 * S, percent=70, threshold=2))
    ss = min(0.237 * M / max(SMALL_RAW.size), 1.0)
    small = SMALL_RAW.resize((round(SMALL_RAW.width * ss), round(SMALL_RAW.height * ss)), Image.LANCZOS)
    small = small.filter(ImageFilter.UnsharpMask(radius=1.0, percent=60, threshold=2))

    # ---------- background: deep space, warm behind the hero ----------
    L = max(W, H)
    t = np.clip(radial(HERO_C[0], HERO_C[1], 1.05 * L), 0, 1)[..., None]
    inner, mid, outer = (np.array(c, np.float32) for c in ((92, 22, 110), (30, 10, 62), (6, 5, 20)))
    bg = np.where(t < 0.45, lerp(inner, mid, t / 0.45), lerp(mid, outer, (t - 0.45) / 0.55))
    # a cool pool behind the small fighter so it reads as "before"
    dl = np.clip(radial(SMALL_C[0], SMALL_C[1] + 0.05 * M, 0.42 * M), 0, 1)[..., None]
    bg = lerp(np.array([20, 40, 90], np.float32), bg, dl)
    base = Image.fromarray(np.clip(bg, 0, 255).astype(np.uint8), 'RGB')

    # nebula: blurred noise clouds, violet + teal + ember
    for col, scale, amt in (((140, 50, 200), 18, 70), ((30, 140, 190), 26, 45), ((220, 80, 60), 30, 30)):
        sc = max(2, round(scale * S))
        n = np.random.default_rng(rng.randint(0, 1 << 30)).random((H // sc + 2, W // sc + 2)).astype(np.float32)
        nimg = Image.fromarray((n * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC).filter(ImageFilter.GaussianBlur(40 * S))
        na = np.asarray(nimg, np.float32) / 255
        base = add(base, glow_layer(col, np.clip((na - 0.5) * 3, 0, 1) * (amt / 255)))

    # stars
    stars = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(stars)
    for _ in range(int(420 * (W * H) / (1920 * 1080))):
        x, y = rng.random() * W, rng.random() * H
        r = rng.choice([0.6, 0.8, 1.0, 1.0, 1.4, 2.0]) * max(S, 0.6)
        v = rng.randint(140, 255)
        sd.ellipse((x - r, y - r, x + r, y + r), fill=(v, v, 255, v))
    base = add(base, stars.filter(ImageFilter.GaussianBlur(0.4 * S)))
    base = add(base, stars.filter(ImageFilter.GaussianBlur(2.5 * S)))

    # ---------- god rays behind the hero ----------
    SS = 2
    rays = Image.new('L', (W * SS, H * SS), 0)
    rd = ImageDraw.Draw(rays)
    cx, cy = HERO_C[0] * SS, HERO_C[1] * SS
    n_rays, R = 28, 2.2 * L * SS
    for i in range(n_rays):
        a0 = (i / n_rays) * 2 * math.pi + 0.08
        wdt = (2 * math.pi / n_rays) * (0.32 + 0.22 * rng.random())
        rd.polygon([(cx, cy), (cx + R * math.cos(a0), cy + R * math.sin(a0)),
                    (cx + R * math.cos(a0 + wdt), cy + R * math.sin(a0 + wdt))], fill=rng.randint(150, 255))
    rays = rays.resize((W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(3 * S))
    fall = np.clip(1 - radial(*HERO_C, 0.95 * L), 0, 1) ** 1.6
    base = add(base, glow_layer((255, 190, 90), np.asarray(rays, np.float32) / 255 * fall * 0.55))

    # big warm bloom
    d = radial(*HERO_C, 0.72 * HS)
    base = add(base, glow_layer((255, 140, 40), np.exp(-d * d * 2.2) * 0.85))
    base = add(base, glow_layer((255, 235, 190), np.exp(-d * d * 9) * 0.9))

    # cyan shockwave rings — the cool accent nothing else in the frame has
    rings = Image.new('RGBA', (W * SS, H * SS), (0, 0, 0, 0))
    gd = ImageDraw.Draw(rings)
    rcy = cy + 0.14 * HS * SS
    for rx, ry, wdt, al in ((0.65, 0.233, 7, 230), (0.767, 0.285, 4, 150), (0.884, 0.337, 3, 90)):
        rxp, ryp = rx * HS * SS, ry * HS * SS
        gd.ellipse((cx - rxp, rcy - ryp, cx + rxp, rcy + ryp), outline=(120, 240, 255, al), width=max(2, int(wdt * S * SS)))
    rings = rings.resize((W, H), Image.LANCZOS)
    base = add(base, rings.filter(ImageFilter.GaussianBlur(14 * S)))
    base = add(base, rings.filter(ImageFilter.GaussianBlur(4 * S)))
    base = over(base, rings)

    # ---------- small fighter: modest spotlight, cool pool, contact shadow ----------
    sx, sy = SMALL_C[0] - small.width / 2, SMALL_C[1] - small.height / 2
    dsm = radial(SMALL_C[0], SMALL_C[1] + small.height * 0.45, 0.20 * M)
    base = add(base, glow_layer((120, 170, 255), np.exp(-dsm * dsm * 3) * 0.35))
    shadow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).ellipse((SMALL_C[0] - small.width * 0.42, SMALL_C[1] + small.height * 0.40,
                                    SMALL_C[0] + small.width * 0.42, SMALL_C[1] + small.height * 0.52), fill=(0, 0, 0, 150))
    base = over(base, shadow.filter(ImageFilter.GaussianBlur(10 * S)))
    sglow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    sglow.alpha_composite(small, (int(sx), int(sy)))
    sa = np.asarray(sglow.getchannel('A').filter(ImageFilter.GaussianBlur(18 * S)), np.float32) / 255
    base = add(base, glow_layer((255, 120, 30), sa * 0.45))
    base = over(base, small, (sx, sy))

    # ---------- the arrow: a tapering, white-hot swoosh ----------
    def bez(p0, p1, p2, t):
        return ((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
                (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1])

    AS, N = 4, 160
    A0s, A1s, A2s = [(p[0] * AS, p[1] * AS) for p in (A0, A1, A2)]
    head_len = 0.15 * M * AS * HEAD
    samples = [bez(A0s, A1s, A2s, i / N) for i in range(N + 1)]
    lens = [0.0]
    for i in range(1, N + 1):
        lens.append(lens[-1] + math.dist(samples[i], samples[i - 1]))
    shaft_end = lens[-1] - head_len
    pts, nrm, wid = [], [], []
    for i, p in enumerate(samples):
        if lens[i] > shaft_end:
            break
        q, o = samples[min(i + 1, N)], samples[max(i - 1, 0)]
        dx, dy = q[0] - o[0], q[1] - o[1]
        ln = math.hypot(dx, dy) or 1
        pts.append(p)
        nrm.append((-dy / ln, dx / ln))
        wid.append(lerp(0.010, 0.040, (lens[i] / shaft_end) ** 0.7) * M * AS)
    left = [(p[0] + n[0] * w, p[1] + n[1] * w) for p, n, w in zip(pts, nrm, wid)]
    right = [(p[0] - n[0] * w, p[1] - n[1] * w) for p, n, w in zip(pts, nrm, wid)]
    # arrowhead along the curve's end tangent
    tip, bp = samples[-1], pts[-1]
    tl = math.hypot(tip[0] - bp[0], tip[1] - bp[1])
    ux, uy = (tip[0] - bp[0]) / tl, (tip[1] - bp[1]) / tl
    px, py = -uy, ux
    hw = 0.11 * M * AS * HEAD
    back = (bp[0] - ux * head_len * 0.12, bp[1] - uy * head_len * 0.12)
    tipx = (bp[0] + ux * head_len, bp[1] + uy * head_len)
    sh = wid[-1] * 0.8
    poly = (left + [(bp[0] + px * sh + ux * 6, bp[1] + py * sh + uy * 6),
                    (back[0] + px * hw, back[1] + py * hw), tipx, (back[0] - px * hw, back[1] - py * hw),
                    (bp[0] - px * sh + ux * 6, bp[1] - py * sh + uy * 6)] + right[::-1])

    mask = Image.new('L', (W * AS, H * AS), 0)
    ImageDraw.Draw(mask).polygon(poly, fill=255)
    mask_s = mask.resize((W, H), Image.LANCZOS)
    outline = mask_s.filter(ImageFilter.MaxFilter(max(3, int(11 * S) | 1)))

    # gradient along the arrow's run: ember orange -> gold -> hot yellow at the head
    vx, vy = tipx[0] / AS - A0[0], tipx[1] / AS - A0[1]
    vl2 = vx * vx + vy * vy
    g3 = np.clip(((xx - A0[0]) * vx + (yy - A0[1]) * vy) / vl2, 0, 1)[..., None]
    c0, c1, c2 = np.array([235, 60, 10.]), np.array([255, 170, 20.]), np.array([255, 236, 120.])
    grad = np.zeros((H, W, 4), np.float32)
    grad[..., :3] = np.where(g3 < 0.5, lerp(c0, c1, g3 / 0.5), lerp(c1, c2, (g3 - 0.5) / 0.5))
    core = np.asarray(mask_s.filter(ImageFilter.MinFilter(max(3, int(17 * S) | 1))).filter(ImageFilter.GaussianBlur(6 * S)), np.float32) / 255
    grad[..., :3] = lerp(grad[..., :3], np.array([255, 255, 240.]), core[..., None] * 0.45)
    grad[..., 3] = np.asarray(mask_s, np.float32)

    ol = Image.new('RGBA', (W, H), (40, 8, 30, 0))
    ol.putalpha(outline)
    base = add(base, glow_layer((255, 150, 40), np.asarray(outline.filter(ImageFilter.GaussianBlur(26 * S)), np.float32) / 255 * 0.9))
    base = over(base, ol)
    base = over(base, rgba(grad))

    # chevrons riding the arrow (speed marks)
    chev = Image.new('RGBA', (W * AS, H * AS), (0, 0, 0, 0))
    cd = ImageDraw.Draw(chev)
    for u in (0.42, 0.58, 0.74):
        i = min(int(u * len(pts)), len(pts) - 2)
        p, n, w = pts[i], nrm[i], wid[i] * 0.55
        q = pts[i + 1]
        dx, dy = q[0] - p[0], q[1] - p[1]
        ln = math.hypot(dx, dy)
        dx, dy = dx / ln, dy / ln
        cd.line([(p[0] + n[0] * w - dx * w, p[1] + n[1] * w - dy * w), (p[0] + dx * w * 0.6, p[1] + dy * w * 0.6),
                 (p[0] - n[0] * w - dx * w, p[1] - n[1] * w - dy * w)],
                fill=(255, 255, 255, 235), width=max(2, int(w * 0.38)), joint='curve')
    chev = chev.resize((W, H), Image.LANCZOS)
    chev.putalpha(ImageChops.multiply(chev.getchannel('A'), mask_s))
    base = over(base, chev)

    # trail sparks shed off the arrow
    spk = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    kd = ImageDraw.Draw(spk)
    for _ in range(70):
        i = int(rng.random() * (len(pts) - 1))
        p, n = pts[i], nrm[i]
        off = (rng.random() - 0.5) * 2 * (wid[i] / AS + 40 * S)
        x, y = p[0] / AS + n[0] * off, p[1] / AS + n[1] * off + rng.random() * 30 * S
        r = (0.8 + rng.random() * 2.6) * max(S, 0.5)
        kd.ellipse((x - r, y - r, x + r, y + r), fill=(255, rng.randint(170, 240), 90, 255))
    base = add(base, spk.filter(ImageFilter.GaussianBlur(3 * S)))
    base = over(base, spk)

    # ---------- hero: outer aura, cyan rim, the sprite, gloss ----------
    hx, hy = HERO_C[0] - hero.width / 2, HERO_C[1] - hero.height / 2
    hl = Image.new('L', (W, H), 0)
    hl.paste(hero.getchannel('A'), (int(hx), int(hy)))
    for blur, col, amt in ((60, (255, 120, 20), 1.0), (24, (255, 210, 120), 0.9), (8, (255, 250, 230), 0.8)):
        a = np.asarray(hl.filter(ImageFilter.MaxFilter(max(3, int(5 * S) | 1))).filter(ImageFilter.GaussianBlur(blur * S)), np.float32) / 255
        base = add(base, glow_layer(col, a * amt))
    # thin cyan rim — an outline of light that no other unit gets
    rim = ImageChops.subtract(hl.filter(ImageFilter.MaxFilter(max(3, int(11 * S) | 1))),
                              hl.filter(ImageFilter.MaxFilter(max(3, int(3 * S) | 1))))
    rim_layer = Image.new('RGBA', (W, H), (150, 245, 255, 0))
    rim_layer.putalpha(rim.filter(ImageFilter.GaussianBlur(1.5 * S)))
    base = add(base, glow_layer((90, 220, 255), np.asarray(rim.filter(ImageFilter.GaussianBlur(10 * S)), np.float32) / 255 * 0.9))
    base = over(base, rim_layer)
    base = over(base, hero, (hx, hy))

    # glossy sweep across the planet: a diagonal light band clipped to the sprite
    band = 1 - np.clip(np.abs(((xx - HERO_C[0]) + (yy - HERO_C[1]) * 0.7) + 0.14 * HS) / (0.081 * HS), 0, 1)
    band *= np.asarray(hl, np.float32) / 255
    base = add(base, glow_layer((255, 245, 225), band ** 1.5 * 0.28))

    # ---------- glints, flare, embers ----------
    def glint(img, x, y, size, streak=0.0):
        lay = Image.new('L', (W, H), 0)
        ld = ImageDraw.Draw(lay)
        for ang, lng, thick in ((0, 1.0, 0.07), (90, 1.0, 0.07), (45, 0.45, 0.05), (135, 0.45, 0.05)):
            a = math.radians(ang)
            dx, dy = math.cos(a) * size * lng, math.sin(a) * size * lng
            nx, ny = -math.sin(a) * size * thick, math.cos(a) * size * thick
            ld.polygon([(x - dx, y - dy), (x + nx, y + ny), (x + dx, y + dy), (x - nx, y - ny)], fill=255)
        core = np.exp(-radial(x, y, size * 0.18) ** 2 * 2)
        a = np.asarray(lay.filter(ImageFilter.GaussianBlur(max(1, size * 0.02))), np.float32) / 255
        img = add(img, glow_layer((255, 250, 235), np.maximum(a, core)))
        img = add(img, glow_layer((255, 200, 120), np.asarray(lay.filter(ImageFilter.GaussianBlur(size * 0.12)), np.float32) / 255 * 0.6))
        if streak:  # anamorphic lens streak
            st = np.exp(-((yy - y) / (3.5 * S)) ** 2) * np.exp(-np.abs(xx - x) / streak)
            img = add(img, glow_layer((255, 220, 170), st * 0.8))
            st2 = np.exp(-((yy - y) / (16 * S)) ** 2) * np.exp(-np.abs(xx - x) / (streak * 0.6))
            img = add(img, glow_layer((120, 200, 255), st2 * 0.25))
        return img

    # the planet's own specular highlight, top right of the (mirrored) sprite
    base = glint(base, hx + hero.width * 0.61, hy + hero.height * 0.155, 0.163 * HS, streak=0.49 * HS)
    base = glint(base, hx + hero.width * 0.13, hy + hero.height * 0.62, 0.087 * HS)
    base = glint(base, hx + hero.width * 0.92, hy + hero.height * 0.33, 0.07 * HS)
    base = glint(base, hx + hero.width * 0.70, hy + hero.height * 0.95, 0.058 * HS)
    base = glint(base, tipx[0] / AS, tipx[1] / AS, 0.07 * M)

    emb = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ed = ImageDraw.Draw(emb)
    for _ in range(110):
        ang = rng.random() * 2 * math.pi
        rad = (0.465 + rng.random() * 0.44) * HS
        x = HERO_C[0] + math.cos(ang) * rad * 1.15
        y = HERO_C[1] + math.sin(ang) * rad * 0.85
        r = (1 + rng.random() ** 3 * 5) * max(S, 0.5)
        col = (255, rng.randint(150, 235), rng.randint(40, 120), 255) if rng.random() < 0.8 else (140, 235, 255, 255)
        ed.ellipse((x - r, y - r, x + r, y + r), fill=col)
    base = add(base, emb.filter(ImageFilter.GaussianBlur(4 * S)))
    base = add(base, emb.filter(ImageFilter.GaussianBlur(1 * S)))

    # ---------- grade: vignette + gentle contrast ----------
    vc = (lerp(W / 2, HERO_C[0], 0.25), lerp(H / 2, HERO_C[1], 0.25))
    v = np.clip(radial(vc[0], vc[1], 0.78 * L), 0, 1.4)
    vig = 1 - 0.62 * np.clip(v - 0.35, 0, 1) ** 1.4
    b = 255 * ((np.asarray(base, np.float32) * vig[..., None]) / 255) ** 0.96
    return Image.fromarray(np.clip(b, 0, 255).astype(np.uint8), 'RGB')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', default='', help='comma list of deliverable sizes, e.g. 1920x1080,800x800')
    ap.add_argument('--seed', type=int, default=7)
    args = ap.parse_args()
    only = {s.strip() for s in args.only.split(',') if s.strip()}
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for (fw, fh), sizes in FAMILIES.items():
        sizes = [s for s in sizes if not only or f'{s[0]}x{s[1]}' in only]
        if not sizes:
            continue
        master = render(fw, fh, args.seed)
        # a logo twin only needs its own render where the layout moves for the logo
        logo_master = render(fw, fh, args.seed, logo=True) if layout(fw, fh, True) != layout(fw, fh) else master
        for w, h in sizes:
            assert abs((w / h) / (fw / fh) - 1) < 0.005, (w, h, fw, fh)
            fit = lambda m: m if (w, h) == (fw, fh) else m.resize((w, h), Image.LANCZOS)
            # written generously; scripts compress them afterwards (compress-images-pipeline)
            for name, out in (('cover1', fit(master)), ('cover1-logo', with_logo(fit(logo_master)))):
                stem = OUT_DIR / f'{name}_{w}x{h}'
                out.save(stem.with_suffix('.jpg'), quality=92, subsampling=0, optimize=True)
                out.save(stem.with_suffix('.webp'), quality=92, method=6)
                print(stem.with_suffix('.jpg').relative_to(ROOT))


if __name__ == '__main__':
    main()
