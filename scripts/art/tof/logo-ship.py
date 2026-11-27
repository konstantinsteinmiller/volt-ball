"""Ship one of the two logo versions as THE game logo (the one-line switch for #Logo-1).

    python scripts/art/tof/logo-ship.py a        # or b   (back to the old one:  python scripts/art/tof/logo-ship.py old)

Writes public/images/brand/tof-logo.png / tof-logo.webp (1024 px) and tof-logo_384.webp, the three files the loading screen,
index.html's preload and the cover compositor (scripts/art/tof/cover-cut.py) read. Afterwards re-run the covers with the new logo:
    python scripts/art/tof/cover-cut.py
The painted app icons (icon-192/512) are the ankh emblem and are NOT touched.
"""
import os
import sys
from PIL import Image

v = (sys.argv[1] if len(sys.argv) > 1 else '').lower()
SRC = {'a': 'art/assets/promotion/logo/logo-a.png', 'b': 'art/assets/promotion/logo/logo-b.png', 'old': 'art/assets/promotion/logo/previous/tof-logo-old.png'}
if v not in SRC or not os.path.exists(SRC[v]):
    sys.exit('usage: logo-ship.py a|b|old')
im = Image.open(SRC[v]).convert('RGBA')
im.thumbnail((1024, 1024), Image.LANCZOS)
im.save('public/images/brand/tof-logo.png')
im.save('public/images/brand/tof-logo.webp', quality=92, method=6)
s = im.copy()
s.thumbnail((384, 384), Image.LANCZOS)
s.save('public/images/brand/tof-logo_384.webp', quality=90, method=6)
print('shipped', v, im.size)
