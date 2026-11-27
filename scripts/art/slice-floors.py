"""Slice the painted floor atlas (art-sheets/floors-atlas.webp, 5 x 2 seamless 256 px tiles in BIOMES order) into one file per
biome: public/images/arena/floors/floor-<biome>.webp (~15 kB each), so the game can preload just the floor the player is about
to see and prefetch the next one, instead of one 160 kB atlas for all ten.

    python scripts/art/slice-floors.py
"""
import os
from PIL import Image

BIOMES = ['meadow', 'desert', 'frost', 'volcano', 'swamp', 'sky', 'crystal', 'ruins', 'abyss', 'cosmos']
COLS, ROWS = 5, 2
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'art-sheets', 'floors-atlas.webp')
OUT = os.path.join(ROOT, 'public', 'images', 'arena', 'floors')
os.makedirs(OUT, exist_ok=True)
atlas = Image.open(SRC).convert('RGB')
tw, th = atlas.width // COLS, atlas.height // ROWS
total = 0
for i, biome in enumerate(BIOMES):
    sx, sy = (i % COLS) * tw, (i // COLS) * th
    tile = atlas.crop((sx, sy, sx + tw, sy + th))
    path = os.path.join(OUT, f'floor-{biome}.webp')
    tile.save(path, 'WEBP', quality=88, method=6)
    total += os.path.getsize(path)
    print(biome, tile.size, os.path.getsize(path))
print('total', total)
