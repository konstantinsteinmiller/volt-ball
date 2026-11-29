"""Re-cell paintings whose layout came back different from the grid the slicer expects (captions, panel frames, stacked
drawings). The raw painting is kept; a corrected copy `<id>-cells.png` is what sheets.mjs slices.
  python -I scripts/art/volt/relayout.py
"""
from PIL import Image

MAGENTA = (255, 0, 255)
DIR = 'art-sheets/painted'
# id -> list of boxes (left, top, right, bottom) in the raw painting, one per grid column
BOXES = {
    'tower-tiles': [(30, 26, 334, 712), (362, 26, 674, 712), (702, 26, 1015, 712), (1044, 396, 1350, 712)],
    'hint-arrows': [(20, 40, 560, 740), (580, 70, 1340, 380), (580, 405, 1340, 725)],
}

for sheet, boxes in BOXES.items():
    raw = Image.open(f'{DIR}/{sheet}.jpg').convert('RGB')
    cw = max(r - l for l, _, r, _ in boxes) + 120
    ch = max(b - t for _, t, _, b in boxes) + 80
    out = Image.new('RGB', (cw * len(boxes), ch), MAGENTA)
    for i, (l, t, r, b) in enumerate(boxes):
        part = raw.crop((l, t, r, b))
        out.paste(part, (i * cw + (cw - part.width) // 2, ch - 40 - part.height))
    out.save(f'{DIR}/{sheet}-cells.png')
    print(sheet, out.size)
