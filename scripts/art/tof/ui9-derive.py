"""Derive the bundled UI-kit pieces from the cut of the painted sheet icons-ui-9 (run after `pnpm art:tof cut --only icons-ui-9`).

  public/images/ui/badge-cap.webp, badge-cap-on.webp  ->  src/assets/ui-kit/badge-l / badge-r / badge-on-l / badge-on-r .webp
      the painting shows the left end bracket plus a stretch of the pill body; only the bracket (up to the seam) is kept, the right end is its mirror
  public/images/ui/corner-silver.webp                 ->  src/assets/ui-kit/corner-s-tl / -tr / -bl / -br .webp (one painting, mirrored)

The cut's intermediates are removed afterwards: only slot.webp ships from public/ (the empty dice socket, a painted-art-seam image).
"""
import os
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
PUB = os.path.join(ROOT, 'public', 'images', 'ui')
KIT = os.path.join(ROOT, 'src', 'assets', 'ui-kit')
SEAM = 0.462  # the bracket ends here (0.452 of the piece, plus the dark seam line)
CAP_H = 112


def save(im, name):
    path = os.path.join(KIT, name)
    im.save(path, 'WEBP', quality=88, method=6)
    print(f'  wrote {name}  {im.size[0]}x{im.size[1]}  {os.path.getsize(path) / 1024:.1f} kB')


def cap(src, left, right):
    im = Image.open(os.path.join(PUB, src)).convert('RGBA')
    w, h = im.size
    c = im.crop((0, 0, round(w * SEAM), h))
    c = c.resize((max(1, round(c.width * CAP_H / c.height)), CAP_H), Image.LANCZOS)
    save(c, left)
    save(c.transpose(Image.FLIP_LEFT_RIGHT), right)


cap('badge-cap.webp', 'badge-l.webp', 'badge-r.webp')
cap('badge-cap-on.webp', 'badge-on-l.webp', 'badge-on-r.webp')

corner = Image.open(os.path.join(PUB, 'corner-silver.webp')).convert('RGBA')
corner = corner.resize((192, round(corner.height * 192 / corner.width)), Image.LANCZOS)
save(corner, 'corner-s-tl.webp')
save(corner.transpose(Image.FLIP_LEFT_RIGHT), 'corner-s-tr.webp')
save(corner.transpose(Image.FLIP_TOP_BOTTOM), 'corner-s-bl.webp')
save(corner.transpose(Image.ROTATE_180), 'corner-s-br.webp')

for n in ('badge-cap', 'badge-cap-on', 'corner-silver'):
    p = os.path.join(PUB, n + '.webp')
    if os.path.exists(p):
        os.remove(p)
