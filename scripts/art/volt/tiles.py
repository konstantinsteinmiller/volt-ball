"""Cut the two terrain paintings into pieces that repeat without a seam. The raw paintings stay.
  python -I scripts/art/volt/tiles.py

  stone-tile.jpg  -> stone-tile-seamless.png   a whole number of courses and blocks, edges cross-faded
  wall-column.jpg -> wall-column-cells.png     the middle column, mortar joint to mortar joint
"""
import numpy as np
from PIL import Image

DIR = 'art-sheets/painted'
FADE = 14


def joints(profile, expect):
    """Centres of the dark mortar lines in a brightness profile, roughly `expect` apart."""
    dark = np.where(profile < profile.mean() * 0.55)[0]
    runs = []
    for i in dark:
        if runs and i - runs[-1][-1] <= 3:
            runs[-1].append(i)
        else:
            runs.append([i])
    out = []
    for r in runs:
        c = int(np.mean(r))
        if not out or c - out[-1] > expect * 0.6:
            out.append(c)
    return out


def wrap(a, start, length, axis):
    """`length` pixels from `start`, the first FADE of them blended with what follows the end, so copies join."""
    a = np.moveaxis(a, axis, 0).astype(np.float32)
    out = a[start:start + length].copy()
    after = a[start + length:start + length + FADE]
    k = np.linspace(0, 1, len(after))[:, None, None]
    out[:len(after)] = after * (1 - k) + out[:len(after)] * k
    return np.moveaxis(out, 0, axis)


tile = np.array(Image.open(f'{DIR}/stone-tile.jpg').convert('RGB'))
grey = tile.mean(axis=2)
rows = [y for y in joints(grey.mean(axis=1), 98) if y > 250]          # the two top courses have double lines
y0 = rows[0]
course = (rows[-1] - rows[0]) / (len(rows) - 1)
n_rows = 4 if y0 + 4 * course + FADE <= tile.shape[0] else 2         # even: the courses are staggered
cols = joints(grey[int(y0 + 12):int(y0 + course - 12)].mean(axis=0), 230)
block = (cols[-1] - cols[0]) / (len(cols) - 1)
n_cols = int((tile.shape[1] - cols[0] - FADE) // block)
w, h = round(n_cols * block), round(n_rows * course)
cut = wrap(wrap(tile, cols[0], w, 1), y0, h, 0)
Image.fromarray(cut.clip(0, 255).astype(np.uint8)).save(f'{DIR}/stone-tile-seamless.png')
print('stone', (w, h), 'course', round(course, 1), 'block', round(block, 1), n_cols, 'x', n_rows)

col = Image.open(f'{DIR}/wall-column.jpg').convert('RGB')
a = np.array(col).astype(np.float32)
mid = a[:, 615:760].mean(axis=2).mean(axis=1)
ys = [y for y in joints(mid, 105) if 100 < y < 670]
crop = col.crop((560, ys[0], 812, ys[-1]))
out = Image.new('RGB', (crop.width + 200, crop.height + 80), (255, 0, 255))
out.paste(crop, (100, 40))
out.save(f'{DIR}/wall-column-cells.png')
print('column joints', ys, 'courses', len(ys) - 1)
