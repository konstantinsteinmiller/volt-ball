#!/usr/bin/env python3
"""
The style board the Pantheon (tiers 51-100) is painted from.

    pnpm art:board

Tiers 51-100 have no drawing to repaint: each god is a NEW subject, described
in words (`src/game/gods.ts`), and the look it has to match is the look of the
first twenty fighters — chunky, big-headed, a furious face, bold black ink and
one glossy highlight. So the reference attached with every god's prompt is a
board of those twenty paintings on the pipeline's magenta ground, and the
prompt says what the board is for (the finish, never a subject).

Writes `art-sheets/refs/style-board-t1-20.png` and one copy per god as
`art-sheets/unit-fighter-<tier>.png` — the name the Art Desk attaches and the
slicer hashes into its receipt. `art-sheets/` is not versioned; this script is
how the references come back on a fresh clone. Deterministic: the same twenty
bitmaps always make the same bytes, so a re-run never marks a painting stale.

The board is SQUARE on purpose: Gemini returns the shape of the last attached
image, and every god comes back as a 1:1 sprite.

Requires Pillow.
"""
import os
import re
import shutil

from PIL import Image

ROOT = os.path.normpath(os.path.join(os.path.dirname(__file__), '..', '..'))
UNITS = os.path.join(ROOT, 'public', 'images', 'units')
OUT = os.path.join(ROOT, 'art-sheets')
BOARD = os.path.join(OUT, 'refs', 'style-board-t1-20.png')
MAGENTA = (255, 0, 255, 255)

COLS, ROWS, CELL, GAP = 5, 4, 256, 24


def god_tiers():
    """Tiers the gods table declares, read from the source (no TS runtime)."""
    with open(os.path.join(ROOT, 'src', 'game', 'gods.ts'), encoding='utf-8') as f:
        return [int(t) for t in re.findall(r"\{ tier: (\d+), name:", f.read())]


def build_board():
    w = COLS * CELL + (COLS + 1) * GAP
    h = ROWS * CELL + (ROWS + 1) * GAP
    side = max(w, h)
    board = Image.new('RGBA', (side, side), MAGENTA)
    y0 = (side - h) // 2
    for i in range(COLS * ROWS):
        tier = i + 1
        sprite = Image.open(os.path.join(UNITS, f'fighter-{tier}.webp')).convert('RGBA')
        sprite.thumbnail((CELL, CELL), Image.LANCZOS)
        x = GAP + (i % COLS) * (CELL + GAP) + (CELL - sprite.width) // 2
        y = y0 + GAP + (i // COLS) * (CELL + GAP) + (CELL - sprite.height) // 2
        board.alpha_composite(sprite, (x, y))
    os.makedirs(os.path.dirname(BOARD), exist_ok=True)
    # Flattened: the ground is part of the contract, never transparency.
    board.convert('RGB').save(BOARD, optimize=True)
    return side


# ─── The FOES board ──────────────────────────────────────────────────────────
# The later enemies and the bosses of waves 35-60 (`FOES` in artSheet.ts) are
# new subjects too, painted the same way from their own board: fighters 1-10 in
# the top two rows (the game's finish), then every enemy and boss that already
# ships (how an enemy here is built — footless, ending at the hips or in a
# coil). The centaur's painting faces right and the game mirrors it, so the
# board mirrors it too: every enemy on it faces the way new ones must.
FOES_BOARD = os.path.join(OUT, 'refs', 'style-board-foes.png')
ENEMIES = os.path.join(ROOT, 'public', 'enemies')
FOE_SPRITES = (
    [os.path.join(UNITS, f'fighter-{t}.webp') for t in range(1, 11)]
    + [os.path.join(ENEMIES, f'{n}_256x256.webp') for n in
       ('slime2', 'caterpillar', 'goblin', 'ogre', 'centaur', 'dryad')]
    + [os.path.join(ENEMIES, 'bosses', f'{n}_256x256.webp') for n in
       ('slime-tower', 'orc', 'fire-dragon', 'troll', 'worm', 'silver-dragon')]
)
FOE_COLS = 5
MIRRORED = {'centaur'}


def foe_ids():
    """Reference stems of the FOES table, read from the source (no TS runtime)."""
    with open(os.path.join(ROOT, 'src', 'game', 'artSheet.ts'), encoding='utf-8') as f:
        src = f.read()
    block = src[src.index('const FOES: Foe[] = ['):]
    block = block[:block.index('\n]')]
    return re.findall(r"\{ key: '((?:enemy|boss)-[a-z-]+)'", block)


def build_foes_board():
    rows = -(-len(FOE_SPRITES) // FOE_COLS)
    w = FOE_COLS * CELL + (FOE_COLS + 1) * GAP
    h = rows * CELL + (rows + 1) * GAP
    side = max(w, h)
    board = Image.new('RGBA', (side, side), MAGENTA)
    x0 = (side - w) // 2
    y0 = (side - h) // 2
    for i, path in enumerate(FOE_SPRITES):
        sprite = Image.open(path).convert('RGBA')
        if any(m in os.path.basename(path) for m in MIRRORED):
            sprite = sprite.transpose(Image.FLIP_LEFT_RIGHT)
        sprite.thumbnail((CELL, CELL), Image.LANCZOS)
        x = x0 + GAP + (i % FOE_COLS) * (CELL + GAP) + (CELL - sprite.width) // 2
        y = y0 + GAP + (i // FOE_COLS) * (CELL + GAP) + (CELL - sprite.height) // 2
        board.alpha_composite(sprite, (x, y))
    os.makedirs(os.path.dirname(FOES_BOARD), exist_ok=True)
    board.convert('RGB').save(FOES_BOARD, optimize=True)
    return side


if __name__ == '__main__':
    side = build_board()
    tiers = god_tiers()
    for t in tiers:
        shutil.copyfile(BOARD, os.path.join(OUT, f'unit-fighter-{t}.png'))
    print(f'board {side}x{side} -> {os.path.relpath(BOARD, ROOT)}; '
          f'{len(tiers)} god references (unit-fighter-{tiers[0]}..{tiers[-1]}.png)')
    fside = build_foes_board()
    foes = foe_ids()
    for stem in foes:
        shutil.copyfile(FOES_BOARD, os.path.join(OUT, f'{stem}.png'))
    print(f'foes board {fside}x{fside} -> {os.path.relpath(FOES_BOARD, ROOT)}; '
          f'{len(foes)} foe references ({", ".join(foes)})')
