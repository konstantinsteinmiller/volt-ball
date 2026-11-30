"""Tidy the two charge-up sheets (roadmap #6) into even grids the slicer can cut.

The painter drew divider lines between the auras and cut their bases flat at the cell edge, and let the light column stand
across both rows of the second sheet. Here each drawing is lifted out on its own, the aura bases are rounded off with an
ink line, and everything is laid out again on flat magenta.

    python scripts/art/volt/pumpCells.py && node scripts/art/volt/slice.mjs pump-aura pump-fx
"""
from PIL import Image, ImageDraw

MAGENTA = (255, 0, 255)
INK = (18, 12, 26)
P = 'art-sheets/painted/'


def lay(cells, cw, ch, cols, out):
    sheet = Image.new('RGB', (cw * cols, ch * ((len(cells) + cols - 1) // cols)), MAGENTA)
    for i, cell in enumerate(cells):
        x = (i % cols) * cw + (cw - cell.width) // 2
        y = (i // cols) * ch + (ch - cell.height) // 2
        sheet.paste(cell, (x, y))
    sheet.save(out)
    print(out, sheet.size)


aura = Image.open(P + 'pump-aura.jpg').convert('RGB')
cells = []
for top, bottom in ((8, 378), (392, 764)):
    for left, right in ((8, 453), (467, 912), (926, 1368)):
        cell = aura.crop((left, top, right, bottom))
        w, h = cell.size
        # a round base: keep the inside of a half ellipse over the bottom 90 px, ink along its edge
        depth = 90
        mask = Image.new('L', (w, h), 0)
        d = ImageDraw.Draw(mask)
        d.rectangle((0, 0, w, h - depth), fill=255)
        d.ellipse((w * 0.14, h - depth * 2, w * 0.86, h - 6), fill=255)
        clean = Image.composite(cell, Image.new('RGB', (w, h), MAGENTA), mask)
        edge = ImageDraw.Draw(clean)
        px = clean.load()
        inked = []
        for x in range(w):
            for y in range(h - depth, h - 5):
                r, g, b = px[x, y]
                below = px[x, y + 4]
                if not (r > 200 and g < 80 and b > 200) and (below[0] > 200 and below[1] < 80 and below[2] > 200):
                    inked.append((x, y))
        for x, y in inked:
            edge.ellipse((x - 3, y - 2, x + 3, y + 4), fill=INK)
        cells.append(clean)
lay(cells, 520, 440, 3, P + 'pump-aura-cells.png')

fx = Image.open(P + 'pump-fx.jpg').convert('RGB')
boxes = [(58, 42, 312, 682), (385, 90, 918, 322), (990, 36, 1334, 378), (405, 452, 662, 678), (732, 456, 922, 668), (992, 468, 1314, 672)]
lay([fx.crop(b) for b in boxes], 600, 700, 3, P + 'pump-fx-cells.png')
