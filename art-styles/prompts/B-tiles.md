# B-tiles: STORM INK / Tiles and props

```
Generate ONE image now (not a description): a TILE and PROP sheet of 15 level pieces for a side-scrolling platformer, in the art style described below.

GAME CONTEXT: "Volt Flicker", a 2D side-scrolling platformer. The hero Volt is a small round creature made of living lightning: a glowing plasma-orb body with a blazing white-hot core, two bright expressive eyes, and crackling arcs around it. Its one resource, Volt, is its health, its ammo and its clock at once. Enemies and bosses are hostile machines of the electrical grid. Facing: Volt faces RIGHT, enemies and bosses face LEFT.

WHAT COMES BACK IS A SPRITE SHEET, NOT ONE PICTURE. One landscape 16:9 image holding exactly 15 SEPARATE drawings, laid out 5 across and 3 down, read left to right along the top row and then the next rows. Exactly 15 drawings: not 1, not 13, not 19. Exactly 3 rows of 5: do not add a row or a column. One big drawing filling the canvas is the wrong answer.

THE PANELS, in reading order (every drawing sits in the centre of its own invisible equal cell, with a clear magenta gap around it):
1. (row 1, column 1) GROUND BLOCK: a solid, square, tileable floor block with a lit top edge.
2. (row 1, column 2) THIN PLATFORM: a wide, thin one-way ledge platform, very flat and long.
3. (row 1, column 3) WALL: a tall vertical wall segment, a wall-jump surface, tileable top to bottom.
4. (row 1, column 4) MOVING PLATFORM: a floating platform with small thrusters or rail clamps underneath, built to glide.
5. (row 1, column 5) DOOR, closed: a tall sealed tech door.
6. (row 2, column 1) DOOR, open: the same door, open, a bright gap.
7. (row 2, column 2) BREAKABLE CRYSTAL, intact: a solid cut energy crystal block, glowing from within.
8. (row 2, column 3) BREAKABLE CRYSTAL, cracked: the same crystal block with bright cracks, about to shatter.
9. (row 2, column 4) TRAP STRIP, idle: a low floor hazard strip with its spikes retracted, dormant.
10. (row 2, column 5) TRAP STRIP, armed: the same strip with its spikes raised and glowing hot.
11. (row 3, column 1) SWITCH, off: a wall or floor switch lever, dark and inactive.
12. (row 3, column 2) SWITCH, on: the same switch, lit and active.
13. (row 3, column 3) CONDUCTOR NODE, off: a lightning-rod node, dark and unpowered.
14. (row 3, column 4) CONDUCTOR NODE, powered: the same node, charged, arcing with energy.
15. (row 3, column 5) OP-GATE BLOCKER: a heavy barrier gate that only opens for an Overpowered player, with a golden lock emblem.

All 15 pieces share one material and colour system, so they assemble into one believable level. Tile-like pieces (ground, wall, crystal) are drawn as clean squares or rectangles that could repeat. Paired states (closed/open, intact/cracked, idle/armed, off/on) must keep the same silhouette and differ only by their state.

THE VIEW: a flat 2D side view for a Mega Man 2-style platformer, square on from the side, no perspective and no three-quarter turn, unless a panel explicitly says otherwise.

STYLE - "STORM INK": hand-painted gouache with bold comic ink, like a dramatic graphic-novel cover.
- Rendering: visible brush strokes and dry-brush texture, 3-step cel shading, halftone dot shadows, speed lines. EVERY shape has a thick black brush-ink outline whose weight varies (heavy on the shadow side, thinner on the light side), at its heaviest about 2.5% of the shorter side of its panel. Lightning is drawn as thick jagged ink-and-paint bolts: a white-yellow core, a sulfur yellow edge, a black ink contour, with heavy forks.
- Shape language: jagged, angular, spiky and asymmetric. Dynamic diagonals, exaggerated silhouettes, chiselled armour plates, torn-cloud edges. Strong drama and weight.
- Palette: storm slate #2b3a55 and bruised indigo #3b2a6b for mass and shadow, sulfur yellow #ffd23a and lightning white #fff3b0 for power, rust orange #e8562a for hostile machines and rust, squall teal #1fb3a6 for secondary energy, warm cream highlights. Muted, gritty and sooty except for the lightning, which is the brightest thing. NEVER use magenta or hot pink in the artwork.
- Mood: a violent thunderstorm, heroic and gritty.
- AVOID: clean vector gradients, glossy plastic, neon glow, pixel art, soft airbrush, photorealism, thin hairline outlines.

BACKGROUND - read this before anything else. Fill every pixel that is not part of a drawing with solid, flat, pure magenta #FF00FF, edge to edge, like a green screen: red 255, green 0, blue 255. Not pink, not mauve, not a tinted or soft version of it. NOT transparent (never a checkerboard), NOT white, NOT a card, panel or rectangle behind the drawings. The magenta touches the outline of every drawing on all sides. No drop shadow on the ground, no vignette, no gradient. The drawings themselves contain no magenta or hot pink. Keep any glow tight and inside the drawing's own outline: a halo spreading into the magenta cannot be keyed. NOTHING is ever see-through: paint every energy, shield, glass or ghost element as solid opaque colour.

CAPTIONS: under each drawing put ONE short plain caption in white sans-serif capitals, naming it with the first words of its panel line (for example IDLE, GROUND BLOCK, GUNNER INTACT). The captions are the only text allowed. NO other text, numbers, logos or watermarks. NO drawn panel borders, boxes, grid lines, guides or dividers: the panels are only an invisible layout, separated by plain magenta with generous empty space between them.

BEFORE YOU CALL IT DONE: count the drawings (15); confirm the ground is flat #FF00FF touching every drawing; confirm every drawing has its short caption, there is no other text and no drawn box; confirm every drawing is in the same art style and the same scale family; hold the sheet at thumbnail size and check the silhouettes still read.

OUTPUT: one landscape 16:9 image, 15 drawings on a flat pure magenta #FF00FF ground.
```
