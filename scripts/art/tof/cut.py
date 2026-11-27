#!/usr/bin/env python
"""
Cut one painted return into its drop-in WebP files.

  python scripts/art/tof/cut.py <spec.json>

spec: { "painting": path, "kind": "portrait"|"emblem", "cols": n, "rows": n, "cut": px, "out": public dir,
        "targets": [relative webp path per panel, row-major], "debug": optional dir }

Loud by design (art-generation-pipeline SLICER.md): it REFUSES (exit 2, nothing written) when the grid is not what was asked
for, and prints what it corrected when it does correct.
  portrait  panels are found by the magenta cross; falls back to exact halves with a warning. Full-bleed, no alpha.
  emblem    the magenta ground is keyed to alpha (unmixed, so the fringe carries no pink), clusters are assigned to the
            requested cells by centroid, one emblem per cell, padded to a square, transparent.
"""
import json, sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

spec = json.load(open(sys.argv[1], encoding='utf8'))
img = Image.open(spec['painting']).convert('RGB')
W, H = img.size
px = np.asarray(img).astype(np.float32)
cols, rows, cut = spec['cols'], spec['rows'], spec['cut']
targets = spec['targets']
out = spec['out']
warns = []


def refuse(msg):
    print('REFUSED: ' + msg)
    sys.exit(2)


def save(im, rel):
    path = os.path.join(out, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, 'WEBP', quality=spec.get('quality', 82), method=6, exact=True)
    print(f'  wrote {rel}  {im.size[0]}x{im.size[1]}  {os.path.getsize(path)/1024:.1f} kB')


R, G, B = px[..., 0], px[..., 1], px[..., 2]
magenta = (R > 190) & (B > 190) & (G < 110)


def longest_run(profile, lo, hi, thr):
    best = None
    start = None
    for i in range(lo, hi):
        if profile[i] > thr:
            if start is None:
                start = i
        elif start is not None:
            if best is None or i - start > best[1] - best[0]:
                best = (start, i)
            start = None
    if start is not None and (best is None or hi - start > best[1] - best[0]):
        best = (start, hi)
    return best


if spec['kind'] == 'scene':
    # one full-bleed picture: long side to `cut`, aspect kept, no magenta allowed to survive
    if magenta.mean() > 0.02:
        warns.append(f'{magenta.mean()*100:.1f}% of the picture reads magenta: it should have no magenta at all')
    want = spec.get('aspect')
    if want:
        aw, ah = [float(v) for v in want.split(':')]
        if abs((W / H) - (aw / ah)) > 0.08 * (aw / ah):
            warns.append(f'aspect {W}x{H} ({W/H:.2f}) is not the requested {want} ({aw/ah:.2f})')
    k = cut / max(W, H)
    im = img.resize((max(1, round(W * k)), max(1, round(H * k))), Image.LANCZOS) if k < 1 else img
    save(im, targets[0])
elif spec['kind'] == 'portrait':
    assert cols == 2 and rows == 2
    colp = magenta.mean(axis=0)
    rowp = magenta.mean(axis=1)
    vx = longest_run(colp, int(W * .35), int(W * .65), .7)
    hy = longest_run(rowp, int(H * .35), int(H * .65), .7)
    if vx is None or hy is None:
        warns.append('magenta cross not found: cutting at exact halves')
        g = int(round(W * 24 / 1024))
        vx = (W // 2 - g // 2, W // 2 + g // 2)
        hy = (H // 2 - g // 2, H // 2 + g // 2)
    xs = [(0, vx[0]), (vx[1], W)]
    ys = [(0, hy[0]), (hy[1], H)]
    panels = [(x0, y0, x1, y1) for (y0, y1) in ys for (x0, x1) in xs]
    for (x0, y0, x1, y1) in panels:
        w, h = x1 - x0, y1 - y0
        if min(w, h) < 200:
            refuse(f'a panel is only {w}x{h} px: the grid is not 2 x 2')
        if abs(w - h) > 0.12 * max(w, h):
            warns.append(f'panel {w}x{h} is not square: centre-cropped')
    ims = []
    for (x0, y0, x1, y1) in panels:
        inset = 3
        x0 += inset
        y0 += inset
        x1 -= inset
        y1 -= inset
        side = min(x1 - x0, y1 - y0)
        cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
        box = (cx - side // 2, cy - side // 2, cx - side // 2 + side, cy - side // 2 + side)
        sub = img.crop(box)
        pm = magenta[box[1]:box[3], box[0]:box[2]].mean()
        if pm > 0.01:
            warns.append(f'a panel still holds {pm*100:.1f}% magenta: it is probably not a full-bleed painting')
        ims.append(sub.resize((cut, cut), Image.LANCZOS))
    # distinctness: the four moods must not be the same picture
    small = [np.asarray(i.resize((32, 32))).astype(np.float32) for i in ims]
    for a in range(4):
        for b in range(a + 1, 4):
            if np.abs(small[a] - small[b]).mean() < 2.0:
                refuse(f'panels {a+1} and {b+1} are the same picture: the moods did not come back')
    for im, rel in zip(ims, targets):
        save(im, rel)
else:
    # key colour = the ground's own median, not an assumed #FF00FF
    if magenta.sum() < 0.2 * W * H:
        refuse('less than 20% of the image is magenta ground: not an icon sheet on #FF00FF')
    K = np.median(px[magenta], axis=0)
    d = np.sqrt(((px - K) ** 2).sum(axis=2))
    a = np.clip((d - 36.0) / (120.0 - 36.0), 0, 1)
    solid = a > 0.5
    dil = ndi.binary_dilation(solid, iterations=max(6, W // 120))
    lab, n = ndi.label(dil)
    if n == 0:
        refuse('nothing but ground')
    cw, ch = W / cols, H / rows
    cells = {}
    for i in range(1, n + 1):
        m = lab == i
        if (m & solid).sum() < 0.002 * W * H:
            continue  # a speck
        ys_, xs_ = np.nonzero(m & solid)
        c = int(ys_.mean() // ch) * cols + int(xs_.mean() // cw)
        cells.setdefault(c, []).append(i)
    need = len(targets)
    if len(cells) != need:
        refuse(f'found emblems in {len(cells)} cells, wanted {need}: cells {sorted(c + 1 for c in cells)}')
    if max(cells) >= need:
        refuse(f'an emblem sits in cell {max(cells)+1}, which must stay empty')
    for c in range(need):
        if c not in cells:
            refuse(f'cell {c+1} has no emblem')
    # un-mix the ground out of the fringe so no pink survives
    af = a[..., None]
    fg = np.where(af > 0.02, (px - (1 - af) * K) / np.maximum(af, 0.02), px)
    fg = np.clip(fg, 0, 255)
    rgba = np.dstack([fg, a * 255]).astype(np.uint8)
    for c in range(need):
        m = np.isin(lab, cells[c])
        reg = m & (a > 0.08)
        ys_, xs_ = np.nonzero(reg)
        x0, x1, y0, y1 = xs_.min(), xs_.max() + 1, ys_.min(), ys_.max() + 1
        bw, bh = int(x1 - x0), int(y1 - y0)
        if max(bw, bh) < 0.25 * min(cw, ch):
            refuse(f'emblem {c+1} is only {bw}x{bh} px')
        layer = rgba.copy()
        layer[~ndi.binary_dilation(m, iterations=4)] = 0  # a neighbour's edge must not leak in
        sub = Image.fromarray(layer).crop((x0, y0, x1, y1))
        if spec.get('keepAspect'):
            # an ornament keeps its own proportions (a wide divider, a corner): a small even margin, longest side = cut
            pad = max(2, int(max(bw, bh) * 0.03))
            canvas = Image.new('RGBA', (bw + 2 * pad, bh + 2 * pad), (0, 0, 0, 0))
            canvas.paste(sub, (pad, pad))
            k = cut / max(canvas.size)
            res = canvas.resize((max(1, round(canvas.width * k)), max(1, round(canvas.height * k))), Image.LANCZOS)
        else:
            side = int(max(bw, bh) * 1.10)
            canvas = Image.new('RGBA', (side, side), (0, 0, 0, 0))
            canvas.paste(sub, ((side - bw) // 2, (side - bh) // 2))
            res = canvas.resize((cut, cut), Image.LANCZOS)
        arr = np.asarray(res).astype(np.int32)
        # a painted glow that came back pinkish (the model tints the glow with the key colour): drop soft, pink-tinted pixels.
        # Gold, wood, skin and blue never have blue above green with a strong red, so real artwork is untouched.
        halo = (arr[..., 3] > 0) & (arr[..., 3] < 235) & (arr[..., 0] - arr[..., 1] > 40) & (arr[..., 2] - arr[..., 1] > 12) & (arr[..., 0] > 150)
        if halo.any():
            arr[halo, 3] = 0
            res = Image.fromarray(arr.astype(np.uint8), 'RGBA')
            warns.append(f'emblem {c+1}: removed {int(halo.sum())} pink-tinted glow pixels')
        pink = (arr[..., 0] > 170) & (arr[..., 2] > 170) & (arr[..., 1] < 110) & (arr[..., 3] > 40)
        if pink.mean() > 0.01:
            warns.append(f'emblem {c+1}: {pink.mean()*100:.1f}% of pixels still read magenta')
        if bw / cw > 0.98 or bh / ch > 0.98:
            warns.append(f'emblem {c+1} touches its cell edge')
        save(res, targets[c])
        if spec.get('debug'):
            os.makedirs(spec['debug'], exist_ok=True)
            bg = Image.new('RGBA', res.size, (22, 36, 58, 255))
            bg.alpha_composite(res)
            bg.convert('RGB').save(os.path.join(spec['debug'], f"{os.path.basename(targets[c]).replace('.webp','')}-onnavy.png"))

for w in warns:
    print('  WARN: ' + w)
print('OK')
