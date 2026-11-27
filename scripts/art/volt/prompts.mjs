/**
 * Storm Ink production prompts (text-only: this account's Gemini refuses image
 * attachments, so every clause the painter needs is in the words).
 *
 * One style block for every job (PROMPT-ANATOMY.md §8): the approved STORM INK
 * block, word for word, so new sheets match the sheets the user picked.
 */
import { STYLES } from '../../../art-styles/tools/styles.mjs'

export const STYLE = STYLES.B.block

const GAME = `GAME CONTEXT: "Volt Ball", a 2D side-scrolling platformer in the spirit of Mega Man 2. The hero Volt is a small round ball made of living lightning with a cute face; the enemies and bosses are hostile machines of a storm-wrecked electrical grid.`

const MAGENTA = `BACKGROUND - read this before anything else. Fill every pixel that is not part of a drawing with solid, flat, pure magenta #FF00FF, edge to edge, like a green screen: red 255, green 0, blue 255. Not pink, not mauve, not a darker or tinted magenta, and NO darker magenta boxes or cells behind the drawings. NOT transparent (never a checkerboard), NOT white, NOT a card, panel or rectangle behind a drawing. The magenta touches the outline of every drawing on all sides. No drop shadow on the ground, no vignette. The drawings contain no magenta or hot pink, and no pink glow. NOTHING is ever see-through: every flash, flame, smoke puff or shard is painted as solid opaque colour; a thing that is ending SHRINKS or breaks into fewer, smaller pieces, it never fades or turns ghostly.`

const NO_TEXT = `NO TEXT AT ALL: no captions, labels, numbers, letters, logos or watermarks anywhere. NO drawn panel borders, boxes, grid lines or dividers: the cells are an invisible layout, separated by plain flat magenta with generous empty space (at least a tenth of a cell) between drawings.`

/** A full-bleed stage backdrop (no magenta: it IS the background). */
const backdrop = (theme) => [
  `Generate ONE image now (not a description): a full-bleed 16:9 BACKGROUND PAINTING for one stage of a side-scrolling platformer, in the art style described below.`,
  GAME,
  `THE SCENE: ${theme}`,
  `IT FILLS THE IMAGE, edge to edge, corner to corner. There is NO magenta anywhere and NO frame, border, vignette, card or rounded corner: it is itself the background the game is drawn on.`,
  `COMPOSITION FOR GAMEPLAY - the game draws its platforms, the hero and the enemies over the MIDDLE band of this picture (from about a quarter to about nine tenths of its height). Keep that band calm, darker and lower in contrast: distant silhouettes and soft storm haze only, no bright lightning, no strong highlights, no big dark shapes that could be mistaken for a platform or a floor. Put the drama (lightning forks, bright clouds, rim light) along the TOP edge and the outer left and right edges. NO characters, creatures, robots or machines that look alive; NO platforms, floors, ledges or ground in the foreground (the game draws its own); NO text or UI. It must still work when only its middle 60% is visible.`,
  STYLE,
  `OUTPUT: one landscape 16:9 image, full bleed, no magenta, no text.`
].join('\n\n')

/** A sprite sheet on magenta, `cols` x `rows`, cells described row by row. */
const sheet = ({ intro, cols, rows, cells, consistency, scale }) => [
  `Generate ONE image now (not a description): ${intro}, in the art style described below.`,
  GAME,
  `WHAT COMES BACK IS A SPRITE SHEET, NOT ONE PICTURE. One landscape 16:9 image holding exactly ${cols * rows} SEPARATE drawings, laid out ${cols} across and ${rows} down, read left to right along the top row, then the next rows. Exactly ${cols * rows}: not 1, not ${cols * rows - 2}, not ${cols * rows + 4}. Exactly ${rows} rows of ${cols}: do not add a row or a column. One big drawing filling the canvas is the wrong answer.`,
  `THE CELLS, in reading order (every drawing sits centred in its own invisible equal cell):\n` + cells.map((t, i) => `${i + 1}. (row ${Math.floor(i / cols) + 1}, column ${(i % cols) + 1}) ${t}`).join('\n'),
  consistency,
  scale,
  `THE VIEW: a flat 2D side view, square on, no perspective and no three-quarter turn.`,
  STYLE,
  MAGENTA,
  NO_TEXT,
  `BEFORE YOU CALL IT DONE: count the drawings (${cols * rows}) and the rows (${rows}); confirm the ground is flat pure #FF00FF touching every drawing with no darker cells; confirm there is no text and no drawn box; confirm nothing is see-through; hold it at thumbnail size and check every silhouette still reads.`,
  `OUTPUT: one landscape 16:9 image, ${cols * rows} drawings on flat pure magenta #FF00FF. PNG if you can.`
].join('\n\n')

/** The game logo on magenta: the ONE prompt in the project whose text must be painted. */
const logo = (design) => [
  `Generate ONE image now (not a description): the GAME LOGO for a web game called "VOLT BALL", in the art style described below.`,
  GAME,
  `THE LOGO: ${design}`,
  `THE TEXT: the logo spells exactly "VOLT BALL" - V, O, L, T, then B, A, L, L - every letter correct and clearly legible, nothing else. No tagline, no subtitle, no other words, letters or numbers anywhere.`,
  `It must read at a glance at thumbnail size (a 200 pixel wide game tile): bold silhouette, strong contrast, few thin details.`,
  STYLE,
  MAGENTA,
  `OUTPUT: one landscape 16:9 image, the logo centred and filling about 80% of the width, on flat pure magenta #FF00FF. PNG if you can.`
].join('\n\n')

/** Every production job. `out` = art-sheets/painted/<id>.(png|jpg). */
export const JOBS = [
  { id: 'bg-conductor', prompt: backdrop('a storm-lashed power plant at night: rows of transformer yards, insulator stacks and cooling stacks fading into rain, thick black cables sagging between pylons, sulfur-yellow lightning forking over the plant along the top edge.') },
  { id: 'bg-threshold', prompt: backdrop('a high ridge of giant high-voltage pylons marching away under a boiling storm sky, gold energy humming along the lines, a far city glow on the horizon, lightning along the top edge.') },
  { id: 'bg-vault', prompt: backdrop('the inside of a vast sealed underground substation vault: riveted steel walls, huge circular vault doors far in the gloom, caged lamps, conduit bundles climbing into darkness, a faint teal energy shimmer in the haze.') },
  { id: 'bg-sky', prompt: backdrop('open stormy sky high above a ruined grid city: towering anvil clouds, wind-torn cloud edges, the tops of a few broken pylons poking up at the bottom edge, a raptor-shaped silhouette of cloud, violent lightning around the edges of the frame.') },
  { id: 'bg-bastion', prompt: backdrop('a fortified relay bastion: armoured walls with tall shield-relay towers, beacon rings glowing teal, banners of cable, a dark storm behind, searchlight beams along the top edge.') },
  { id: 'bg-reactor', prompt: backdrop('a vertical reactor shaft seen from inside: tiers of catwalk silhouettes far behind, coolant pipes, a molten orange reactor glow far below at the bottom edge, rust and steam, sparks raining.') },
  { id: 'bg-throne', prompt: backdrop('the overlord\'s throne hall at the top of the grid: a colossal cathedral of machinery, giant crowned throne silhouette far in the back, rust-orange and sulfur light pouring through broken windows along the top, chains and cables hanging.') },
  {
    id: 'fx-bursts', grid: { cols: 4, rows: 3 },
    prompt: sheet({
      intro: 'a sprite sheet of 3 IMPACT EFFECTS, each shown as 4 frames left to right',
      cols: 4, rows: 3,
      cells: [
        'HIT BURST frame 1: a small hot white-yellow star flash with a black ink outline.',
        'HIT BURST frame 2: the star at its biggest, splitting into 6 sharp sulfur-yellow shards.',
        'HIT BURST frame 3: the shards flying outward and shrinking, a ring of small sparks.',
        'HIT BURST frame 4: only 5 tiny sparks left, far apart.',
        'DEATH EXPLOSION frame 1: a machine bursting: a hard white-yellow core flash with jagged rays.',
        'DEATH EXPLOSION frame 2: a big rust-orange fireball with black ink smoke puffs and flying bolts and metal plates.',
        'DEATH EXPLOSION frame 3: the fireball breaking into chunky smoke puffs, debris and embers flying apart.',
        'DEATH EXPLOSION frame 4: a few small smoke puffs, three falling metal fragments and embers.',
        'ARMOR CRACK frame 1: a dark slate armour plate with a jagged glowing gold crack across it.',
        'ARMOR CRACK frame 2: the plate splitting in two with a bright gold flash bursting out of the crack.',
        'ARMOR CRACK frame 3: the two halves and many slate shards flying apart from a gold starburst.',
        'ARMOR CRACK frame 4: a scatter of small slate shards and gold sparks.'
      ],
      consistency: 'Each row is ONE effect over time: the same colours and the same ink in its 4 frames, getting bigger then breaking up. All 12 drawings share one art style.',
      scale: 'SIZE: the biggest frame of each row fills about 85% of its cell; frame 1 about half that.'
    })
  },
  {
    id: 'ui-kit', grid: { cols: 4, rows: 3 },
    prompt: sheet({
      intro: 'a sheet of 12 PAINTED USER-INTERFACE PIECES for the game\'s menus and HUD',
      cols: 4, rows: 3,
      cells: [
        'PANEL CORNER: one ornamental top-left corner piece for a menu window: a jagged storm-slate metal bracket with a sulfur-yellow lightning inlay and rivets, an L shape.',
        'TITLE PLAQUE: a wide empty banner plate for a window title, jagged comic ink edges, storm slate with a cream rim, wider than tall (about 4:1). EMPTY: no text.',
        'PRIMARY BUTTON: a wide empty sulfur-yellow button plate with jagged cut corners, a darker lower lip and a cream highlight (about 3:1). EMPTY: no text.',
        'SECONDARY BUTTON: the same button shape in storm slate with a cream rim. EMPTY: no text.',
        'DANGER BUTTON: the same button shape in rust orange. EMPTY: no text.',
        'HEX SOCKET: an empty hexagon icon socket, storm slate with a thick ink rim and rivets. EMPTY: no icon.',
        'CLOSE BUTTON: a small square rust-orange plate with a bold cream X.',
        'RIBBON BANNER: a wide torn cloth ribbon banner in sulfur yellow with folded ends (about 5:1). EMPTY: no text.',
        'DIVIDER: a long thin horizontal ornamental divider bar: a slate rod with a small lightning-bolt centrepiece (about 8:1).',
        'VOLT BAR FRAME: a long empty meter frame with ruler ticks along its top edge, storm slate with a cream rim (about 7:1). EMPTY inside.',
        'RIVET STUD: one small round metal rivet with a sulfur-yellow glint.',
        'MEDAL GEM: one cut gem medallion in a slate setting, sulfur-yellow facets.'
      ],
      consistency: 'All 12 pieces are ONE interface kit: the same slate metal, the same jagged comic ink edges, the same cream rims and sulfur-yellow accents, matching each other exactly in finish.',
      scale: 'SIZE: each piece fills about 80% of its cell\'s width (the small rivet and gem about 40%).'
    })
  },
  {
    id: 'hero-ball', grid: { cols: 2, rows: 2 },
    prompt: sheet({
      intro: 'a sprite sheet of the HERO, VOLT, a ball of living lightning, in 4 power states',
      cols: 2, rows: 2,
      cells: [
        'VOLT, NORMAL: a perfectly round ball, a glowing cream-white core shading out to a sulfur-yellow rim, a thick confident black ink outline. Inside it, three bold sulfur-orange lightning forks, each with its own thin black ink outline, run from near the centre out to the rim, evenly spaced like the spokes of a wheel. NO face, NO eyes, NO mouth.',
        'VOLT, DRAINED: the SAME ball, same outline, same three forks in the same places, but the core is pale grey and the rim slate grey, the forks dull grey: a nearly empty battery. NO face.',
        'VOLT, OVERCHARGED: the SAME ball, same forks in the same places, now blazing white-gold with the forks bright white, and a few tiny jagged sparks touching the outer ink outline. NO face.',
        'VOLT, HIT: the SAME ball, same forks in the same places, flashing near-white with the forks rust-red, the outline slightly jagged as if shaken. NO face.'
      ],
      consistency: 'All 4 drawings are ONE character: exactly the same circle size, the same outline weight and the same three forks in the same positions; only the colours change. THIS BALL WILL ROTATE IN THE GAME (it rolls), so: lit EVENLY all round, NO highlight spot, NO shading on one side, NO halftone on one side, NO shadow under it, NO legs, arms, hands, feet, tail or ears, NO face (the game draws the face on top). A plain sphere-like disc, flat 2D.',
      scale: 'SIZE: each ball fills about 70% of its cell\'s height, all four exactly the same size.'
    })
  },
  {
    id: 'rig-a', grid: { cols: 4, rows: 2 },
    prompt: sheet({
      intro: 'a CUT-OUT ANIMATION PARTS sheet for 4 CUTE little enemy robots (each robot split into separate pieces that the game moves itself, like a paper puppet)',
      cols: 4, rows: 2,
      cells: [
        'WALKER BODY: a round, chubby little robot head-and-body in one piece, like a toy: glossy rust-orange shell, a cream face plate with TWO BIG round expressive eyes (dark pupils, white highlights) and a tiny mischievous mouth, a short antenna with a teal tip, a little hip bolt underneath. Facing RIGHT. NO legs.',
        'WALKER LEG: ONE single short stubby round leg standing vertical: a round hip bolt at the TOP, a rounded teal shin, a big round boot at the BOTTOM pointing right. Toy-like. Just the one leg.',
        'TURRET BASE: a squat rounded dome-shaped pedestal like a toy, teal with cream rivets, a cute little face with two sleepy eyes on its front, a round pivot socket on top. NO gun.',
        'TURRET GUN: a chunky rounded toy cannon on its own: a fat rust-orange housing with a round pivot hub at its LEFT end and ONE short fat cannon barrel pointing exactly RIGHT, horizontal, with a cream ring at the muzzle. NO muzzle flash.',
        'DRONE BODY: a round little flying robot like a ball, glossy teal, ONE BIG cute round eye with a white highlight facing right, two tiny stub wings, a short mast on top, a cream glowing hover-ring underneath. NO rotor blades.',
        'DRONE ROTOR: one flat rotor blade seen from the side, perfectly horizontal, rust-orange with cream rounded tips, a hub in the middle. Much wider than tall.',
        'TANK HULL: a small chubby toy tank body, rust-orange with cream trim, big round road wheels in its treads and a cute angry face with two big eyes on its front, side view facing right. NO turret: a round turret ring on its roof.',
        'TANK TURRET: the tank turret on its own: a round teal dome with a pivot at its LEFT-bottom and one short fat cannon barrel pointing exactly RIGHT, horizontal. NO muzzle flash.'
      ],
      consistency: 'CUTE, NOT REALISTIC: chunky rounded toy-like proportions, big heads, big round expressive eyes, short stubby limbs, smooth glossy plating with few panel lines: friendly-mischievous 16-bit action-platformer enemy robots, never grim or military. All 8 pieces share one hand: the same thick black ink outline, the same halftone shading, the same rust-orange, teal and cream colours with small sulfur-yellow accents. Each piece is drawn ALONE, fully separate, never assembled; joints are round bolts so pieces can turn around them. NO motion lines, NO muzzle flash, NO shadow on the ground.',
      scale: 'SIZE: each piece fills about 70% of its cell; the walker leg about two thirds as tall as the walker body, the rotor about 1.6 times as wide as the drone body.'
    })
  },
  {
    id: 'rig-b', grid: { cols: 4, rows: 2 },
    prompt: sheet({
      intro: 'a CUT-OUT ANIMATION PARTS sheet for 2 CUTE little enemy robots plus 2 projectiles (each robot split into separate pieces that the game moves itself, like a paper puppet)',
      cols: 4, rows: 2,
      cells: [
        'CHARGER BODY: a round chubby beetle-like little robot, glossy rust-orange shell with cream stripes, a cream face with TWO BIG determined round eyes and angry little brows, facing RIGHT, a round drill socket at its front-right. NO legs, NO drill.',
        'CHARGER LEG: ONE single short stubby bent toy leg: a round hip bolt at the TOP, a round teal foot with three little toes at the BOTTOM. Just the one leg.',
        'CHARGER DRILL: a short fat sulfur-yellow cone drill bit with a rounded tip and spiral grooves pointing exactly RIGHT, horizontal, its flat base at the left.',
        'GUARD TORSO: a big round chunky guard robot head-and-torso like a toy knight: teal plating, a big rounded helmet with a visor showing TWO BIG stern round eyes, round shoulder bolt, round hip bolts underneath, facing RIGHT. NO arms, NO legs.',
        'GUARD ARM: ONE single short chunky round arm hanging straight DOWN: a round shoulder bolt at the TOP, a big round mitten fist at the BOTTOM. Just the one arm.',
        'GUARD LEG: ONE single short chunky round leg standing vertical: a round hip bolt at the TOP, a big round boot pointing right at the BOTTOM. Just the one leg.',
        'TURRET SHELL: one small round glowing cannon ball flying RIGHT: a rust-orange ball with a white-hot glint and a short cream streak behind it, horizontal.',
        'TANK SHELL: one fat round-nosed cartoon shell flying RIGHT: a teal shell casing with a rust-orange rounded nose and a cream band, a small puff of exhaust at its tail, horizontal.'
      ],
      consistency: 'CUTE, NOT REALISTIC: chunky rounded toy-like proportions, big heads, big round expressive eyes, short stubby limbs, smooth glossy plating with few panel lines: friendly-mischievous 16-bit action-platformer enemy robots, never grim or military. All 8 drawings share one hand: the same thick black ink outline, the same halftone shading, the same rust-orange, teal and cream colours with small sulfur-yellow accents. Each piece is drawn ALONE, fully separate, never assembled; joints are round bolts so pieces can turn around them. NO motion lines on the robot parts, NO shadow on the ground.',
      scale: 'SIZE: each robot piece fills about 70% of its cell (legs and arm about two thirds as tall as their torso); the two projectiles about 40% of the cell width.'
    })
  },
  {
    id: 'rig-bosses', grid: { cols: 4, rows: 2 },
    prompt: sheet({
      intro: 'a CUT-OUT ANIMATION PARTS sheet for 4 CUTE boss robots, two pieces each (the game moves the pieces itself, like a paper puppet)',
      cols: 4, rows: 2,
      cells: [
        'GUNNER BODY: a big round chubby artillery robot boss like a toy, glossy teal armour with cream plates, a big cream face with TWO BIG fierce round eyes and heavy angry brows, little round feet, a round cannon socket on its RIGHT side. Facing RIGHT. NO cannon.',
        'GUNNER CANNON: one fat short round cannon arm on its own, rust-orange with a cream muzzle ring, a round pivot hub at its LEFT end, the barrel pointing exactly RIGHT, horizontal. NO muzzle flash.',
        'DIVER BODY: a round chubby robot bird boss like a toy eagle, glossy rust-orange with a cream belly, a sharp little yellow beak, TWO BIG fierce round eyes, little talon feet, a round shoulder bolt on its back. Side view facing RIGHT. NO wings.',
        'DIVER WING: ONE single big rounded robot wing on its own, spread out and pointing up-and-back to the LEFT, teal metal feathers with cream tips, a round shoulder bolt at its RIGHT-bottom end.',
        'WARDEN BODY: a big round chubby robot stag-beetle boss like a toy, glossy dark teal shell with cream spots, a cream face with TWO BIG stern round eyes, stubby legs, a round jaw bolt at its front-RIGHT. Facing RIGHT. NO pincers.',
        'WARDEN PINCER: ONE single big curved pincer horn on its own, sulfur-yellow, curving forward to the RIGHT with jagged teeth on its inner edge, a round bolt at its LEFT end.',
        'OVERLORD BODY: the biggest boss: a round chubby gorilla-like robot king like a toy, glossy rust-orange armour, a cream face with TWO BIG furious round eyes and big brows, a small sulfur-yellow crown, short stubby legs, a round shoulder bolt on its RIGHT side. Facing RIGHT. NO arms.',
        'OVERLORD ARM: ONE single huge round robot arm hanging straight DOWN: a round shoulder bolt at the TOP, a giant round fist with sulfur-yellow knuckles at the BOTTOM. Just the one arm.'
      ],
      consistency: 'CUTE, NOT REALISTIC: chunky rounded toy-like proportions, big heads, big round expressive eyes, stubby limbs, smooth glossy plating with few panel lines: charismatic 16-bit action-platformer boss robots, cute but menacing, never grim or military. All 8 pieces share one hand and match the game\'s little enemy robots: the same thick black ink outline, the same halftone shading, the same rust-orange, teal and cream colours with sulfur-yellow accents. Each piece is drawn ALONE, fully separate, never assembled; joints are round bolts so pieces can turn around them. NO motion lines, NO muzzle flash, NO shadow on the ground.',
      scale: 'SIZE: each body fills about 80% of its cell; each part keeps its natural size relative to its own body (the cannon about half the gunner body wide, the wing about as big as the diver body, the pincer about two thirds of the warden body, the arm about as tall as the overlord body).'
    })
  },
  {
    id: 'fx-charge', grid: { cols: 4, rows: 2 },
    prompt: sheet({
      intro: 'a sheet of 8 separate drawings: a CUTE FLYING-SAUCER BOSS ROBOT and its thruster flame, plus the pieces of a painted ELECTRIC CHARGE RING for the hero',
      cols: 4, rows: 2,
      cells: [
        'GUNNER SAUCER: a cute chunky flying-saucer boss machine like a toy UFO, seen from the side: a wide rounded teal disk hull with cream trim, a ring of small round sulfur-yellow lights along its rim, a clear glass dome on top with a cute ANGRY robot face inside (two big fierce round eyes, heavy brows, a frown), three short round thruster nozzles pointing DOWN under the disk, a round cannon socket under the middle. NO cannon, NO flames.',
        'THRUSTER FLAME: one single downward jet flame from a nozzle: an opaque teardrop flame pointing straight DOWN, cream-white core, sulfur-yellow then rust-orange edge, thick black ink outline. Taller than wide.',
        'CHARGE RING FRAME: a perfectly circular empty ring band like a capacitor gauge, drawn flat and face-on: a thick storm-slate metal band with a cream inner rim, a thick black ink outline on both edges, 8 small rivets evenly around it and 8 thin divider notches evenly around it. The middle of the ring is EMPTY (flat magenta shows through the hole).',
        'CHARGE CELL, LIT: ONE single curved segment of that ring (one eighth of the circle, a short curved arc piece), glowing sulfur-yellow with a white-hot zigzag lightning inside it, thick black ink outline. Its curve bows UP (the outside of the circle is at the top).',
        'CHARGE CELL, OVERLOAD: the SAME curved segment shape, now blazing white with electric teal edges and a brighter lightning zigzag inside. Its curve bows UP.',
        'SPARK MOTE: one small bright four-pointed electric spark star, cream-white core, sulfur-yellow points, thick black ink outline.',
        'CHARGE ORB: one small glowing round orb of lightning, cream core with a sulfur-yellow rim and a tiny zigzag inside, thick black ink outline.',
        'FULL-CHARGE CROWN: a circular ring of jagged lightning spikes pointing OUTWARD all around an EMPTY middle (magenta in the middle), sulfur-yellow and white with a black ink outline, like a starburst halo.'
      ],
      consistency: 'Everything shares the game\'s cute hand-inked comic style: the same thick black ink outline, halftone shading, teal, cream, sulfur-yellow and rust-orange. The three ring pieces must match each other exactly: the cells are cut from the same ring as the frame (same band thickness and curvature). Each drawing alone, fully separate.',
      scale: 'SIZE: the saucer fills about 85% of its cell width; the ring frame and the crown about 80% of their cells; the cells, spark and orb about 45% of their cells.'
    })
  },
  { id: 'logo-a', prompt: logo('ONE horizontal wordmark that reads exactly VOLT BALL on one line. The letter O in VOLT is the HERO himself: a round glowing ball of lightning, cream-white core shading to a sulfur-yellow rim, a thick black ink outline, a short sulfur lightning fork across it, two big round teal eyes with white highlights and a small happy smile. The other letters are fat chunky rounded comic block letters, sulfur-yellow with a cream highlight on top, a deep teal drop-shadow extrusion below and a thick black ink outline around everything. Little ink lightning sparks crackle off the letters.') },
  { id: 'logo-b', prompt: logo('ONE logo with the words stacked: VOLT on the top line and BALL on the line below, both in fat chunky rounded comic block letters, sulfur-yellow with cream highlights, a rust-orange inner bevel and a thick black ink outline. A jagged lightning bolt slashes diagonally between the two lines. The HERO peeks from the right side of the logo: a round glowing ball of lightning with a black ink outline, two big round teal eyes and a cheeky grin, small lightning arcs reaching from him to the letters.') }
]