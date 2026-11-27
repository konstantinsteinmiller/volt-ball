/**
 * The three Volt Flicker art styles and the nine sheets every style must paint.
 * ONE subject list, three style blocks: the sheets compare 1:1.
 * Source of the subject list: smash-success-hit-roadmap.md section 4.
 */

export const STYLES = {
  A: {
    id: 'glowfi',
    name: 'GLOW-FI',
    tag: 'Glossy neon vector cyberpunk',
    palette: [
      ['#070b16', 'Void navy'], ['#1a1f4a', 'Deep indigo'], ['#2ef2ff', 'Electric cyan'],
      ['#8b5cff', 'Ultraviolet'], ['#ffe23a', 'Volt yellow'], ['#ff4a5e', 'Danger coral']
    ],
    block: `STYLE - "GLOW-FI": glossy neon vector cyberpunk, like a premium vector game-UI illustration.
- Rendering: smooth vector gradients, perfectly clean curves, glassy specular highlights, a thin emissive neon RIM LIGHT along every edge. NO black outlines: shapes are separated by light and by value, never by ink. Soft inner glows are allowed INSIDE a shape; no big bloom spreading outside it.
- Shape language: rounded, sleek and symmetrical. Circles, capsules, rounded hexagons, smooth arcs, cut-corner tech plates. Minimal interior detail, big clean readable silhouettes, polished like a product render.
- Palette: void navy #070b16 and deep indigo #1a1f4a for bodies and shadow; electric cyan #2ef2ff and ultraviolet #8b5cff for energy and friendly light; volt yellow #ffe23a for hot power and pickups; danger coral #ff4a5e for everything hostile. NEVER use magenta or hot pink anywhere in the artwork (magenta is the keying ground).
- Mood: futuristic, slick, high-contrast, glowing against dark.
- AVOID: black comic outlines, painterly brush texture, pixel art, hand-drawn wobble, photorealism, dull matte colours.`
  },
  B: {
    id: 'stormink',
    name: 'STORM INK',
    tag: 'Hand-painted storm and comic ink',
    palette: [
      ['#2b3a55', 'Storm slate'], ['#3b2a6b', 'Bruised indigo'], ['#fff3b0', 'Lightning white'],
      ['#ffd23a', 'Sulfur yellow'], ['#e8562a', 'Rust orange'], ['#1fb3a6', 'Squall teal']
    ],
    block: `STYLE - "STORM INK": hand-painted gouache with bold comic ink, like a dramatic graphic-novel cover.
- Rendering: visible brush strokes and dry-brush texture, 3-step cel shading, halftone dot shadows, speed lines. EVERY shape has a thick black brush-ink outline whose weight varies (heavy on the shadow side, thinner on the light side), at its heaviest about 2.5% of the shorter side of its panel. Lightning is drawn as thick jagged ink-and-paint bolts: a white-yellow core, a sulfur yellow edge, a black ink contour, with heavy forks.
- Shape language: jagged, angular, spiky and asymmetric. Dynamic diagonals, exaggerated silhouettes, chiselled armour plates, torn-cloud edges. Strong drama and weight.
- Palette: storm slate #2b3a55 and bruised indigo #3b2a6b for mass and shadow, sulfur yellow #ffd23a and lightning white #fff3b0 for power, rust orange #e8562a for hostile machines and rust, squall teal #1fb3a6 for secondary energy, warm cream highlights. Muted, gritty and sooty except for the lightning, which is the brightest thing. NEVER use magenta or hot pink in the artwork.
- Mood: a violent thunderstorm, heroic and gritty.
- AVOID: clean vector gradients, glossy plastic, neon glow, pixel art, soft airbrush, photorealism, thin hairline outlines.`
  },
  C: {
    id: 'pixelforge',
    name: 'PIXEL FORGE 16',
    tag: 'Chunky readable 16-bit HD pixel art',
    palette: [
      ['#0b0b1e', 'Ink outline'], ['#3d5a9e', 'Steel blue'], ['#3d9bff', 'Bright blue'],
      ['#6ef0ff', 'Cyan'], ['#ffec3d', 'Yellow'], ['#ff8a2b', 'Orange'], ['#ff3b3b', 'Red'], ['#4bd36a', 'Green']
    ],
    block: `STYLE - "PIXEL FORGE 16": chunky 16-bit-era pixel art in the spirit of Mega Man 2 and SNES action games, drawn at a clean high-definition scale.
- Rendering: TRUE PIXEL ART. Every sprite is built from big, hard-edged square pixels of ONE consistent size across the whole image (like a 16x16 tile magnified 8x with nearest-neighbour scaling). NO anti-aliasing, NO blur, NO smooth gradients, NO sub-pixel detail: only flat colour ramps of 3 to 4 shades per material, hue-shifted shading, and ordered dithering for any gradient. A crisp 1-pixel dark outline (#0b0b1e) around every sprite. Glow and energy are made of stepped, banded pixel rings.
- Shape language: blocky, chunky, grid-aligned and instantly readable; thick silhouettes with strong simple shapes, 2-pixel highlights, big expressive eyes.
- Palette (limited, about 24 colours in total): ink #0b0b1e, steel blue #3d5a9e, bright blue #3d9bff, cyan #6ef0ff, yellow #ffec3d, orange #ff8a2b, red #ff3b3b, green #4bd36a, white. NEVER use magenta or hot pink in the artwork (magenta is the keying ground).
- Mood: bright, punchy, nostalgic console action, an arcade classic.
- AVOID: smooth vector shapes, anti-aliased edges, painterly texture, photorealism, mixed pixel sizes, blurry upscaled pixels, soft glows.`
  }
}

const MAGENTA = `BACKGROUND - read this before anything else. Fill every pixel that is not part of a drawing with solid, flat, pure magenta #FF00FF, edge to edge, like a green screen: red 255, green 0, blue 255. Not pink, not mauve, not a tinted or soft version of it. NOT transparent (never a checkerboard), NOT white, NOT a card, panel or rectangle behind the drawings. The magenta touches the outline of every drawing on all sides. No drop shadow on the ground, no vignette, no gradient. The drawings themselves contain no magenta or hot pink. Keep any glow tight and inside the drawing's own outline: a halo spreading into the magenta cannot be keyed. NOTHING is ever see-through: paint every energy, shield, glass or ghost element as solid opaque colour.`

const NO_TEXT = `CAPTIONS: under each drawing put ONE short plain caption in white sans-serif capitals, naming it with the first words of its panel line (for example IDLE, GROUND BLOCK, GUNNER INTACT). The captions are the only text allowed. NO other text, numbers, logos or watermarks. NO drawn panel borders, boxes, grid lines, guides or dividers: the panels are only an invisible layout, separated by plain magenta with generous empty space between them.`

const SIDE = `THE VIEW: a flat 2D side view for a Mega Man 2-style platformer, square on from the side, no perspective and no three-quarter turn, unless a panel explicitly says otherwise.`

const GAME = `GAME CONTEXT: "Volt Flicker", a 2D side-scrolling platformer. The hero Volt is a small round creature made of living lightning: a glowing plasma-orb body with a blazing white-hot core, two bright expressive eyes, and crackling arcs around it. Its one resource, Volt, is its health, its ammo and its clock at once. Enemies and bosses are hostile machines of the electrical grid. Facing: Volt faces RIGHT, enemies and bosses face LEFT.`

/** A sheet: id, title, grid, items[] (panel order, left to right, top to bottom). */
export const SHEETS = [
  {
    id: 'player', title: 'Player: Volt states', sprite: true, cols: 5, rows: 2,
    intro: `a sprite sheet of the hero VOLT in 9 poses plus 1 lightning texture`,
    items: [
      'IDLE: calm hover, standing, gentle crackle of small arcs, eyes open and friendly.',
      'RUN: leaning forward mid-stride, body slightly stretched, trailing sparks behind it.',
      'JUMP: rising upward, body stretched tall, eyes looking up, a short trail below.',
      'WALL-SLIDE: pressed against a short vertical wall slab on its LEFT side (draw only a small chunk of wall edge), sliding down, sparks spitting where it touches the wall.',
      'DASH: a fast horizontal dash to the right, body squashed long and thin, a strong afterimage speed trail behind it.',
      'CHARGING: body compressed and gathering energy, bright rings and sparks converging INTO the core, glowing brighter, determined eyes.',
      'FIRING: leaning back from recoil, spitting a short bright beam stub to the right from its front, the core flared.',
      'HURT: flinching, eyes squeezed shut, flashing washed-out white, sparks scattered outward, small and shaken.',
      'OVERPOWERED: blazing max power, noticeably larger, golden-white core, a spiky crown of lightning and an energy aura hugging its outline, confident eyes.',
      'LIGHTNING ARC TEXTURE: not a creature. A single horizontal jagged forking lightning bolt that spans the panel width left to right, a seamless-looking strip texture with small side branches.'
    ],
    consistency: `Panels 1 to 9 are the SAME creature in different poses: identical body shape, identical eyes, identical colours, identical size (about 60% of the panel height; the Overpowered panel is bigger, about 75%).`
  },
  {
    id: 'enemies', title: 'Enemies: 7 types plus shield bubble', sprite: true, cols: 4, rows: 2,
    intro: `a sprite sheet of 7 ENEMY machines plus 1 shield bubble`,
    items: [
      'PATROL (walker): a small, simple ground robot on two stubby legs, mid-step, one eye-lens, patrols a floor.',
      'FLOAT (drone): a hovering drone with a rotor ring or anti-gravity pad underneath, floating, one sensor eye.',
      'CHARGER (rusher): low, heavy ram-headed machine with a horn or battering ram, caught mid-charge leaning hard to the left.',
      'SHIELDED: a sturdy guard-bot standing behind a solid opaque hexagon-pattern energy shield dome held in front of it.',
      'SHOOTER (turret): a fixed gun turret on a small base with a long barrel aimed LEFT, a glowing muzzle.',
      'TANK (armored): a big heavy armoured crawler on treads with thick overlapping plates and a stubby cannon; the biggest of the seven.',
      'RELAY (warden shield node): a floating pylon-crystal node with an orbiting ring, the beacon that projects a shield onto other enemies.',
      'SHIELD BUBBLE: only an empty round opaque hexagon-pattern energy dome shell, drawn as a thick solid ring with a darker solid centre. No creature inside.'
    ],
    consistency: `All 7 enemies are ONE hostile faction of electrical-grid machines: they share a colour family, an eye-lens motif and a danger colour, and read as clearly hostile against the friendly hero. Keep each at about 65% of the panel height (the tank 80%).`
  },
  {
    id: 'bosses-a', title: 'Bosses 1-4: Gunner, Diver, Warden, Overlord', sprite: true, cols: 4, rows: 2,
    intro: `a sprite sheet of 4 BOSSES, each shown twice: intact, then armor-cracked`,
    items: [
      'GUNNER, intact: a hulking battle mech with two big arm cannons and a glowing chest core.',
      'GUNNER, armor-cracked: the same mech with armor plates split open and falling away, a jagged glowing crack across the chest, one cannon smoking, sparks.',
      'DIVER, intact: a sleek raptor-like flying machine with swept metal wings, a sharp beak and talons, in a plunging diving pose.',
      'DIVER, armor-cracked: the same raptor with a cracked wing plate, a broken beak tip, exposed glowing wiring, sparks.',
      'WARDEN, intact: a tall armoured sentinel with a ring of orbiting shield-relay nodes around it, stern and shielded.',
      'WARDEN, armor-cracked: the same sentinel with shattered shield nodes, split armour, its inner core exposed and glowing.',
      'OVERLORD, intact: the FINAL boss: a towering crowned colossus on a throne-like body, several arms, a huge glowing red core, the biggest and most menacing of all.',
      'OVERLORD, armor-cracked: the same colossus with its crown broken, plates blown off, its huge core cracked wide open and blazing.'
    ],
    consistency: `Each boss pair is the same boss twice, same silhouette and colours, only the damage differs. Bosses are large: about 85% of the panel height. All face LEFT. The four bosses share one colour family and read as the hostile grid, but each has a distinct silhouette.`
  },
  {
    id: 'bosses-b', title: 'Bosses 5-9: Blackout, Tide, Rail, Threshold, Magnet', sprite: true, cols: 5, rows: 2,
    intro: `a sprite sheet of 5 BOSSES. The TOP row is the 5 bosses intact. The BOTTOM row is the same 5 bosses armor-cracked, in the same order`,
    items: [
      'BLACKOUT, intact: a hooded dark machine that swallows light, one single bright eye and a glowing lightbulb-shaped core, black cloak-like plating.',
      'TIDE, intact: a water-plant boss shaped like an armoured crab or angler machine with a water-tank body, pressure-jet cannons and streaming water.',
      'RAIL, intact: a locomotive-like boss with a bright headlamp front, pantograph arms and rail wheels, a power-line grinder.',
      'THRESHOLD, intact: a boss built from floating angular plates that hover apart around a bright core, flickering between solid and outline (paint every plate solid and opaque).',
      'MAGNET, intact: a foundry golem with a horseshoe-magnet head, one red pole and one blue pole, scrap metal orbiting it.',
      'BLACKOUT, armor-cracked: the same hooded machine with its cloak plating split, its core cracked and leaking light.',
      'TIDE, armor-cracked: the same crab-machine with a split water tank, leaking water, dented plates.',
      'RAIL, armor-cracked: the same locomotive with a broken front, a bent pantograph, a cracked boiler glowing.',
      'THRESHOLD, armor-cracked: the same floating plates with several plates shattered and the core exposed and cracked.',
      'MAGNET, armor-cracked: the same golem with its horseshoe head split, one pole broken, plates fallen away.'
    ],
    consistency: `Each boss column is the same boss twice, identical silhouette and colours, only the damage differs. Bosses are large: about 85% of the panel height. All face LEFT. Five clearly different silhouettes, one hostile-grid colour family. They must feel like the same cast as the earlier four bosses: Gunner (a battle mech), Diver (a raptor), Warden (a sentinel), Overlord (a crowned colossus).`
  },
  {
    id: 'tiles', title: 'Tiles and props', sprite: true, cols: 5, rows: 3,
    intro: `a TILE and PROP sheet of 15 level pieces for a side-scrolling platformer`,
    items: [
      'GROUND BLOCK: a solid, square, tileable floor block with a lit top edge.',
      'THIN PLATFORM: a wide, thin one-way ledge platform, very flat and long.',
      'WALL: a tall vertical wall segment, a wall-jump surface, tileable top to bottom.',
      'MOVING PLATFORM: a floating platform with small thrusters or rail clamps underneath, built to glide.',
      'DOOR, closed: a tall sealed tech door.',
      'DOOR, open: the same door, open, a bright gap.',
      'BREAKABLE CRYSTAL, intact: a solid cut energy crystal block, glowing from within.',
      'BREAKABLE CRYSTAL, cracked: the same crystal block with bright cracks, about to shatter.',
      'TRAP STRIP, idle: a low floor hazard strip with its spikes retracted, dormant.',
      'TRAP STRIP, armed: the same strip with its spikes raised and glowing hot.',
      'SWITCH, off: a wall or floor switch lever, dark and inactive.',
      'SWITCH, on: the same switch, lit and active.',
      'CONDUCTOR NODE, off: a lightning-rod node, dark and unpowered.',
      'CONDUCTOR NODE, powered: the same node, charged, arcing with energy.',
      'OP-GATE BLOCKER: a heavy barrier gate that only opens for an Overpowered player, with a golden lock emblem.'
    ],
    consistency: `All 15 pieces share one material and colour system, so they assemble into one believable level. Tile-like pieces (ground, wall, crystal) are drawn as clean squares or rectangles that could repeat. Paired states (closed/open, intact/cracked, idle/armed, off/on) must keep the same silhouette and differ only by their state.`
  },
  {
    id: 'fx', title: 'Pickups, exit gate and VFX', sprite: true, cols: 6, rows: 3,
    intro: `a sprite sheet of 4 PICKUP/EXIT objects and 14 VFX sprites`,
    items: [
      'SMALL CAPSULE: a small energy capsule pickup.',
      'BIG CAPSULE: a larger, richer energy capsule pickup.',
      'ENERGY TANK: a canister-shaped E-tank pickup, rare and valuable.',
      'EXTRACTION GATE: the stage exit, a tall archway portal gate, glowing.',
      'CHARGED BEAM, LOW: a thin, short horizontal beam, spanning the panel width.',
      'CHARGED BEAM, MID: a thicker horizontal forked beam with a few branches.',
      'CHARGED BEAM, MAX: a HUGE horizontal forked bolt filling the panel height, with a massive core and heavy branching forks.',
      'RADIAL DISCHARGE RING: an expanding circular shockwave ring of lightning.',
      'TAP BOLT: a small, quick lightning bolt shot.',
      'ENEMY BULLET: a small hostile energy bullet.',
      'BOSS BULLET: a large hostile energy orb bullet.',
      'BOOMERANG: a spinning boomerang blade of energy.',
      'FEATHER: a sharp storm-feather blade projectile.',
      'SPARK: a tiny cluster of electric sparks.',
      'HIT BURST: a bright impact starburst flash.',
      'DEATH BURST: a big explosion burst with flying fragments.',
      'CAPSULE PICKUP: a small rising sparkle burst of collected energy.',
      'OVERPOWERED AURA: a flame-like aura ring of power around an empty centre (no creature).'
    ],
    consistency: `Pickups glow in the friendly power colours, hostile projectiles in the danger colour. Each sprite stays centred and tight in its own cell.`
  },
  {
    id: 'ui', title: 'UI kit', sprite: true, cols: 0, rows: 4, ui: true,
    intro: `a UI KIT sheet of 15 interface pieces, with NO text printed on the pieces themselves (only the short caption under each piece)`,
    layoutOverride: `LAYOUT: four rows of separate pieces.
Row 1 (2 pieces, each wide): (1) VOLT BAR FRAME, empty: a long horizontal energy bar frame with ruler ticks and an empty dark track; (2) the SAME frame with the track filled about 70% with a glowing power-colour fill.
Row 2 (4 pieces): HEX ICON BUTTONS, each a hexagon button with a pictogram: (3) LEVELS: a grid of squares; (4) MUTE: a speaker with a slash; (5) PAUSE: two vertical bars; (6) EDITOR: a wrench or pencil.
Row 3 (5 pieces): (7) BOSS PORTRAIT FRAME with a Gunner-mech bust inside; (8) BOSS PORTRAIT FRAME, locked: a padlock inside; (9) BOSS PORTRAIT FRAME, selected: highlighted brighter; (10) WIN CARD: a blank result plate with a star emblem; (11) LOSE CARD: a blank result plate with a broken-bolt emblem.
Row 4 (4 pieces): round TOUCH BUTTONS with a pictogram: (12) JUMP: an up arrow; (13) DASH: chevrons pointing right; (14) BEAM: a lightning bolt; (15) BURST: concentric rings.
(That is 15 pieces in total: 2 + 4 + 5 + 4.)`,
    items: [],
    consistency: `All pieces are one family: same material, same edge treatment, same corner treatment.`
  },
  {
    id: 'bg', title: 'Parallax background: circuit city', sprite: false,
    intro: `ONE full-bleed 16:9 BACKGROUND painting for stage 1`,
    custom: `This is a BACKGROUND, not a sprite sheet: no magenta, no panels. One single landscape 16:9 image, wide, 1920x1080 proportions.
SCENE: "Circuit city", the stage-1 world of Volt Flicker: a giant futuristic city built like a circuit board and power grid, at night during an electrical storm. It must read as THREE clearly separated depth layers, as for parallax scrolling:
  FAR layer: the stormy sky with distant lightning and a faint skyline, lowest contrast, hazy.
  MID layer: mid-distance towers, pylons, glowing circuit traces and machinery, medium contrast.
  NEAR layer: darker foreground silhouettes of cables, pylons and rooftop structures along the bottom and edges, with the highest contrast.
The CENTRE and lower middle must stay calm and low in contrast so a small character and enemies remain readable on top of it. No characters, no creatures, no text, no UI, no logo. No platforms or floors in the picture (the game draws those).`
  },
  {
    id: 'cover', title: 'Cover 16:9', sprite: false,
    intro: `ONE full-bleed 16:9 KEY ART COVER image for the game's portal thumbnail`,
    custom: `This is a COVER, not a sprite sheet: no magenta, no panels. One single landscape 16:9 image, 1920x1080 proportions, composed to pop as a small thumbnail on a game portal.
COMPOSITION: the hero VOLT, the small round lightning-creature, in the left third, blazing and mid-jump, firing a HUGE charged lightning beam diagonally across the frame into a looming colossal boss machine (a crowned colossus with a blazing red core) filling the right half. A storm-lit circuit city is behind them. One strong focal point (the beam hitting the boss), a very bright energy colour against a dark scene, exaggerated scale contrast (tiny hero, giant boss), big readable shapes, high contrast, dramatic lighting, empty space at the top-left kept calm. NO text, NO title, NO logo, NO UI, NO watermark, NO borders.`
  }
]

const pos = (s, i) => `row ${Math.floor(i / s.cols) + 1}, column ${(i % s.cols) + 1}`

export const buildPrompt = (styleKey, sheet, { hasStyleRef = false } = {}) => {
  const st = STYLES[styleKey]
  const out = []
  out.push(`Generate ONE image now (not a description): ${sheet.intro}, in the art style described below.`)
  if (hasStyleRef) {
    out.push(`The ATTACHED image is a finished sheet of the same game in the same art style. Use it ONLY as a STYLE reference: copy its rendering technique, colours, line treatment and level of finish. It is never a subject: do not repeat its characters or poses.`)
  }
  out.push(GAME)
  if (sheet.sprite) {
    const total = sheet.ui ? 15 : sheet.cols * sheet.rows
    if (sheet.ui) {
      out.push(`WHAT COMES BACK IS A UI SHEET, NOT ONE PICTURE. One landscape 16:9 image holding 15 SEPARATE interface pieces on a flat magenta ground, laid out as described under LAYOUT. Not 1 big picture, not 8, not 30.`)
      out.push(sheet.layoutOverride)
    } else {
      out.push(`WHAT COMES BACK IS A SPRITE SHEET, NOT ONE PICTURE. One landscape 16:9 image holding exactly ${total} SEPARATE drawings, laid out ${sheet.cols} across and ${sheet.rows} down, read left to right along the top row and then the next rows. Exactly ${total} drawings: not 1, not ${total - 2}, not ${total + 4}. Exactly ${sheet.rows} rows of ${sheet.cols}: do not add a row or a column. One big drawing filling the canvas is the wrong answer.`)
      out.push(`THE PANELS, in reading order (every drawing sits in the centre of its own invisible equal cell, with a clear magenta gap around it):\n` + sheet.items.map((t, i) => `${i + 1}. (${pos(sheet, i)}) ${t}`).join('\n'))
    }
    out.push(sheet.consistency)
    out.push(SIDE)
    out.push(st.block)
    out.push(MAGENTA)
    out.push(NO_TEXT)
    out.push(`BEFORE YOU CALL IT DONE: count the drawings (${total}); confirm the ground is flat #FF00FF touching every drawing; confirm every drawing has its short caption, there is no other text and no drawn box; confirm every drawing is in the same art style and the same scale family; hold the sheet at thumbnail size and check the silhouettes still read.`)
    out.push(`OUTPUT: one landscape 16:9 image, ${total} drawings on a flat pure magenta #FF00FF ground.`)
  } else {
    out.push(sheet.custom)
    out.push(st.block)
    out.push(`This is full-bleed scene art: use the style's palette and rendering, but do NOT use a magenta ground. NO text, letters, numbers, logos or watermarks anywhere.`)
    out.push(`OUTPUT: one landscape 16:9 image.`)
  }
  return out.filter(Boolean).join('\n\n')
}
