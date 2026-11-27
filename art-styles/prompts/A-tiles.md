# A-tiles: GLOW-FI / Tiles and props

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

STYLE - "GLOW-FI": glossy neon vector cyberpunk, like a premium vector game-UI illustration.
- Rendering: smooth vector gradients, perfectly clean curves, glassy specular highlights, a thin emissive neon RIM LIGHT along every edge. NO black outlines: shapes are separated by light and by value, never by ink. Soft inner glows are allowed INSIDE a shape; no big bloom spreading outside it.
- Shape language: rounded, sleek and symmetrical. Circles, capsules, rounded hexagons, smooth arcs, cut-corner tech plates. Minimal interior detail, big clean readable silhouettes, polished like a product render.
- Palette: void navy #070b16 and deep indigo #1a1f4a for bodies and shadow; electric cyan #2ef2ff and ultraviolet #8b5cff for energy and friendly light; volt yellow #ffe23a for hot power and pickups; danger coral #ff4a5e for everything hostile. NEVER use magenta or hot pink anywhere in the artwork (magenta is the keying ground).
- Mood: futuristic, slick, high-contrast, glowing against dark.
- AVOID: black comic outlines, painterly brush texture, pixel art, hand-drawn wobble, photorealism, dull matte colours.

BACKGROUND - read this before anything else. Fill every pixel that is not part of a drawing with solid, flat, pure magenta #FF00FF, edge to edge, like a green screen: red 255, green 0, blue 255. Not pink, not mauve, not a tinted or soft version of it. NOT transparent (never a checkerboard), NOT white, NOT a card, panel or rectangle behind the drawings. The magenta touches the outline of every drawing on all sides. No drop shadow on the ground, no vignette, no gradient. The drawings themselves contain no magenta or hot pink. Keep any glow tight and inside the drawing's own outline: a halo spreading into the magenta cannot be keyed. NOTHING is ever see-through: paint every energy, shield, glass or ghost element as solid opaque colour.

CAPTIONS: under each drawing put ONE short plain caption in white sans-serif capitals, naming it with the first words of its panel line (for example IDLE, GROUND BLOCK, GUNNER INTACT). The captions are the only text allowed. NO other text, numbers, logos or watermarks. NO drawn panel borders, boxes, grid lines, guides or dividers: the panels are only an invisible layout, separated by plain magenta with generous empty space between them.

BEFORE YOU CALL IT DONE: count the drawings (15); confirm the ground is flat #FF00FF touching every drawing; confirm every drawing has its short caption, there is no other text and no drawn box; confirm every drawing is in the same art style and the same scale family; hold the sheet at thumbnail size and check the silhouettes still read.

OUTPUT: one landscape 16:9 image, 15 drawings on a flat pure magenta #FF00FF ground.
```
