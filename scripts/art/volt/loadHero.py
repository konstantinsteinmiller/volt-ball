"""The loading bar's hero (roadmap #7): the top row of art-sheets/painted/loader-hero as one strip of four equal frames,
the ball the same size and in the same place in each, so only its charge changes as the bar fills.

    python scripts/art/volt/loadHero.py     -> public/images/brand/load-hero.webp (and a preview next to the sheet)
"""
from collections import deque
from PIL import Image

SRC = 'art-sheets/painted/loader-hero.jpg'
OUT = 'public/images/brand/load-hero.webp'
FRAME = 128  # px per frame in the strip; shown at about 56 css px
# the ball's centre in each drawing of the top row, and half the side of the square cut around it
CENTRES = [(180, 188), (514, 194), (850, 197), (1176, 197)]
HALF = 182

sheet = Image.open(SRC).convert('RGBA')


def keyed(im):
    """Flat magenta ground to alpha, from the edges inwards, with a soft fringe."""
    w, h = im.size
    px = im.load()

    def magenta(r, g, b):
        m = min(r, b) - g
        return 0.0 if m < 60 or max(r, b) - min(r, b) > 110 else min(1.0, (m - 60) / 70)

    for y in range(h):
        for x in range(w):
            r, g, b, _ = px[x, y]
            k = magenta(r, g, b)
            if k > 0:
                px[x, y] = (min(r, g + 40), g, min(b, g + 40), int(255 * (1 - k)))
    return im


def largest_only(im):
    """Drop slivers of the neighbouring drawing: keep what connects to (or sits near) the ball."""
    a = im.getchannel('A')
    w, h = a.size
    data = a.load()
    seen = [[False] * w for _ in range(h)]
    keep = []
    for sy in range(h):
        for sx in range(w):
            if seen[sy][sx] or data[sx, sy] < 128:
                continue
            q, comp, edge = deque([(sx, sy)]), [], False
            seen[sy][sx] = True
            while q:
                x, y = q.popleft()
                comp.append((x, y))
                if x == 0 or x == w - 1:
                    edge = True
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny][nx] and data[nx, ny] >= 128:
                        seen[ny][nx] = True
                        q.append((nx, ny))
            keep.append((len(comp), edge, comp))
    biggest = max(n for n, _, _ in keep)
    px = im.load()
    for n, edge, comp in keep:
        if edge and n < biggest * 0.5:
            for x, y in comp:
                px[x, y] = (0, 0, 0, 0)
    return im


strip = Image.new('RGBA', (FRAME * 4, FRAME), (0, 0, 0, 0))
for i, (cx, cy) in enumerate(CENTRES):
    cell = Image.new('RGBA', (HALF * 2, HALF * 2), (255, 0, 255, 255))
    box = (cx - HALF, cy - HALF, cx + HALF, cy + HALF)
    part = sheet.crop((max(0, box[0]), max(0, box[1]), min(sheet.width, box[2]), min(384, box[3])))
    cell.paste(part, (max(0, -box[0]), max(0, -box[1])))
    strip.paste(largest_only(keyed(cell)).resize((FRAME, FRAME), Image.LANCZOS), (i * FRAME, 0))
strip.save(OUT, 'WEBP', quality=90, method=6)
preview = Image.new('RGBA', strip.size, (30, 36, 56, 255))
preview.alpha_composite(strip)
preview.convert('RGB').resize((strip.width * 2, strip.height * 2)).save('art-sheets/painted/loader-hero-strip.png')
print(OUT, strip.size)
