"""Cut the foe animation sheets (4 x 2: walk row, attack row) into one strip of eight consistent frames each.

Every frame is cut at ONE scale for the whole sheet and pinned the same way: feet on a common ground line for walkers, the
body's middle for flyers, and horizontally on the median of the drawing's pixels (so a stretched limb does not shove the
body sideways). Writes public/images/art/anim/<name>.webp and records it in the art index, plus a contact sheet to check.

    python scripts/art/volt/animCut.py                 every painted foe sheet
    python scripts/art/volt/animCut.py mole snail      just these
"""
import io
import json
import os
import sys
from collections import deque

from PIL import Image, ImageDraw

NAMES = ['mole', 'mirror', 'jelly', 'runner', 'snail', 'spider', 'mimic', 'wheel', 'gunship', 'bombard', 'rocketeer', 'critter']
FLYERS = {'mirror', 'jelly', 'spider', 'wheel', 'gunship', 'bombard', 'rocketeer'}
SIDE = 200  # the longer side of a frame in the shipped strip
OUT = 'public/images/art/anim'


# sheets the painter laid out differently: (columns, rows, [(column, row) of the eight frames])
GRIDS = {
    # twelve poses in 4 x 3: the walk row, then shutter half / closed / reopening / spitting
    'snail': (4, 3, [(0, 0), (1, 0), (2, 0), (3, 0), (1, 1), (1, 2), (2, 2), (3, 2)]),
}


# the painter wrote captions under the poses despite being told not to: the share of each cell cut off its bottom
CAPTION = {'mole': 0.16}


def magentaness(r, g, b):
    lo, hi = min(r, b), max(r, b)
    if hi - lo > 110:
        return 0.0
    m = lo - g
    return 0.0 if m < 60 else min(1.0, (m - 60) / 70)


def key(cell):
    cell = cell.convert('RGBA')
    px = cell.load()
    for y in range(cell.height):
        for x in range(cell.width):
            r, g, b, _ = px[x, y]
            k = magentaness(r, g, b)
            if k > 0:
                px[x, y] = (min(r, g + 40), g, min(b, g + 40), int(255 * (1 - k)))
    return cell


def clean(cell):
    """Drop divider lines and slivers of the neighbouring cell."""
    w, h = cell.size
    a = cell.getchannel('A').load()
    seen = bytearray(w * h)
    comps = []
    for sy in range(h):
        for sx in range(w):
            if seen[sy * w + sx] or a[sx, sy] < 128:
                continue
            q, comp = deque([(sx, sy)]), []
            seen[sy * w + sx] = 1
            x0 = x1 = sx
            y0 = y1 = sy
            while q:
                x, y = q.popleft()
                comp.append((x, y))
                x0, x1, y0, y1 = min(x0, x), max(x1, x), min(y0, y), max(y1, y)
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx] and a[nx, ny] >= 128:
                        seen[ny * w + nx] = 1
                        q.append((nx, ny))
            comps.append((len(comp), (x0, y0, x1, y1), comp))
    if not comps:
        return cell
    biggest = max(c[0] for c in comps)
    px = cell.load()
    for n, (x0, y0, x1, y1), comp in comps:
        line = (x1 - x0 < 7 and y1 - y0 > h * 0.6) or (y1 - y0 < 7 and x1 - x0 > w * 0.6)
        edge = x0 <= 1 or y0 <= 1 or x1 >= w - 2 or y1 >= h - 2
        if line or (edge and n < biggest * 0.4) or n < 20:
            for x, y in comp:
                px[x, y] = (0, 0, 0, 0)
    return cell


def source(name):
    for prefix in ('foe', 'air'):
        for ext in ('png', 'jpg', 'webp'):
            p = f'art-sheets/painted/{prefix}-{name}.{ext}'
            if os.path.exists(p):
                return p
    return None


def cut(name):
    src = source(name)
    if not src:
        print(f'{name}: not painted yet')
        return None
    sheet = Image.open(src).convert('RGB')
    cols, rows, picks = GRIDS.get(name, (4, 2, [(i % 4, i // 4) for i in range(8)]))
    cw, ch = sheet.width / cols, sheet.height / rows
    frames = []
    for i in range(8):
        col, row = picks[i]
        box = (int(col * cw) + 5, int(row * ch) + 5, int((col + 1) * cw) - 5, int((row + 1) * ch - ch * CAPTION.get(name, 0)) - 5)
        cell = clean(key(sheet.crop(box)))
        if name == 'snail' and i < 4:  # its walk row was painted smaller than its attack poses: bring it to their size
            def tall(at):
                c, r = at
                part = clean(key(sheet.crop((int(c * cw) + 5, int(r * ch) + 5, int((c + 1) * cw) - 5, int((r + 1) * ch) - 5))))
                b = part.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox()
                return b[3] - b[1]
            k = tall(picks[6]) / tall(picks[2])  # the two open-mouthed poses are the same drawing
            cell = cell.resize((round(cell.width * k), round(cell.height * k)), Image.LANCZOS)
        bbox = cell.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox()
        if not bbox:
            raise SystemExit(f'{name}: frame {i + 1} is empty')
        a = cell.getchannel('A').load()
        xs = [x for y in range(bbox[1], bbox[3], 2) for x in range(bbox[0], bbox[2], 2) if a[x, y] > 128]
        ax = sorted(xs)[len(xs) // 2]
        ay = (bbox[1] + bbox[3]) / 2 if name in FLYERS else bbox[3]
        frames.append((cell, bbox, ax, ay))
    half = max(max(ax - b[0], b[2] - ax) for _, b, ax, _ in frames)
    up = max(ay - b[1] for _, b, _, ay in frames)
    down = max(b[3] - ay for _, b, _, ay in frames)
    fw, fh = int(half * 2) + 4, int(up + down) + 4
    scale = SIDE / max(fw, fh)
    ow, oh = max(1, round(fw * scale)), max(1, round(fh * scale))
    strip = Image.new('RGBA', (ow * 8, oh), (0, 0, 0, 0))
    for i, (cell, b, ax, ay) in enumerate(frames):
        canvas = Image.new('RGBA', (fw, fh), (0, 0, 0, 0))
        canvas.paste(cell.crop(b), (int(round(fw / 2 - (ax - b[0]))), int(round(2 + up - (ay - b[1])))))
        strip.paste(canvas.resize((ow, oh), Image.LANCZOS), (i * ow, 0))
    os.makedirs(OUT, exist_ok=True)
    strip.save(f'{OUT}/{name}.webp', 'WEBP', quality=82, method=6)
    return strip, {'w': ow, 'h': oh, 'faces': 'right', 'from': f'foe-{name}', 'frames': 8}


def record(entries):
    for path in ('public/images/art/art.json', 'src/game/volt/art-index.json'):
        index = json.load(io.open(path, encoding='utf-8'))
        for name, meta in entries.items():
            index[f'anim/{name}'] = meta
        io.open(path, 'w', encoding='utf-8', newline='\n').write(json.dumps(index, indent=1) + '\n')


if __name__ == '__main__':
    names = sys.argv[1:] or NAMES
    done, entries = [], {}
    for name in names:
        result = cut(name)
        if result:
            strip, meta = result
            entries[name] = meta
            done.append((name, strip))
            print(f"{name}: 8 frames of {meta['w']}x{meta['h']}, {os.path.getsize(f'{OUT}/{name}.webp')} bytes")
    if entries:
        record(entries)
        W = max(s.width for _, s in done)
        sheet = Image.new('RGB', (W, sum(s.height + 18 for _, s in done)), (58, 68, 96))
        d, y = ImageDraw.Draw(sheet), 0
        for name, s in done:
            d.text((4, y + 3), name, fill='white')
            sheet.paste(s, (0, y + 16), s)
            for i in range(1, 8):
                d.line([(i * s.width // 8, y + 16), (i * s.width // 8, y + 16 + s.height)], fill=(90, 102, 140))
            y += s.height + 18
        sheet.save('art-sheets/painted/foe-strips.png')
