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

/** A parallax MID layer: a horizontal band of silhouettes on magenta, mirrored and tiled by the game. */
const parallax = (design) => [
  `Generate ONE image now (not a description): a PARALLAX MID-GROUND LAYER for a 2D side-scrolling game backdrop, in the art style described below.`,
  GAME,
  `THE LAYER: ${design}`,
  `COMPOSITION: one wide landscape 16:9 image. The scenery stands on the BOTTOM edge of the image and rises to roughly 75% of the image height at its tallest; the silhouettes touch the bottom edge along its whole width. EVERYTHING above and between them is flat pure #FF00FF magenta (the game shows its sky through it). It will be tiled sideways by mirroring, so keep the left and right edges calm: the same low height, nothing important touching either side.`,
  `LOOK: dark storm-slate and deep teal masses with thick black ink outlines, halftone shading, a few small warm sulfur-yellow lit windows or lamps and a thin cream rim light on the top edges. Distant and moody: LESS contrast than a foreground object, nothing glowing brighter than a lamp. NO characters, NO ground texture, NO sky.`,
  `THE VIEW: flat 2D side view, square on, no perspective.`,
  STYLE,
  MAGENTA,
  NO_TEXT,
  `OUTPUT: one landscape 16:9 image: the scenery band on flat pure magenta #FF00FF. PNG if you can.`
].join('\n\n')

/** Every production job. `out` = art-sheets/painted/<id>.(png|jpg). */
export const JOBS = [
  // roadmap #6: the Storm Dynamo charge-up, painted (the code drew its flames, column, rings and rocks)
  { id: 'pump-aura', prompt: sheet({
    intro: 'a sheet of six POWER-UP FLAME AURAS for a super-charge scene: tall flames of pure electric energy that burn BEHIND the hero', cols: 3, rows: 2,
    cells: [
      'GOLD AURA, frame A: one tall flame of energy shaped like a burning crown, wide at the bottom, many sharp tongues licking upward; layers from outside in: deep orange, sulfur yellow, cream-white heart.',
      'BLUE AURA, frame A: the same kind of tall flame, in storm blue: deep blue outside, bright cyan, white heart, with two small jagged lightning forks inside it.',
      'VIOLET AURA, frame A: the same kind of tall flame, the biggest and wildest: deep violet outside, bright lilac, white heart, with several jagged lightning forks breaking out of it.',
      'GOLD AURA, frame B: the SAME gold flame as cell 1 a moment later: same size and colours, the tongues flickered into different positions.',
      'BLUE AURA, frame B: the SAME blue flame as cell 2 a moment later, tongues and forks in different positions.',
      'VIOLET AURA, frame B: the SAME violet flame as cell 3 a moment later, tongues and forks in different positions.'
    ],
    consistency: 'Every flame is EMPTY of any creature: NO face, NO ball, NO character, only fire-like energy. Each is one solid opaque shape with a thick black ink outline and halftone shading, symmetrical enough to centre on a ball, its widest part low.',
    scale: 'SIZE: each flame fills about 85% of its cell height.'
  }) },
  { id: 'pump-fx', prompt: sheet({
    intro: 'a sheet of six EFFECT PIECES for the same super-charge scene', cols: 3, rows: 2,
    cells: [
      'LIFT-OFF COLUMN: one straight VERTICAL pillar of light, much taller than wide, the same width from top to bottom, cut off flat at both ends, sulfur-yellow edges with jagged electric ripples and a cream-white core.',
      'FLOOR SHOCK RING: one wide FLAT ring seen almost edge-on, a thin ellipse much wider than tall, sulfur yellow with a cream inner edge and small jagged spikes pointing outward; its middle is empty magenta.',
      'BURST RING: one round jagged explosion ring seen from the front, like a comic impact star outline, sulfur yellow and cream with spikes all around; its middle is empty magenta.',
      'ROCK 1: one small chunk of broken storm-slate floor tile, angular, with a thick ink outline.',
      'ROCK 2: a smaller sharper shard of the same slate with one cream rivet.',
      'ROCK 3: a bent scrap of rusty metal plate with two bolts.'
    ],
    consistency: 'All pieces are solid opaque shapes with thick black ink outlines and halftone shading; NO creatures, NO faces.',
    scale: 'SIZE: the column and rings fill about 85% of their cell, the rocks about 50%.'
  }) },
  // roadmap #7: the loading bar's character, charging up as the bar fills
  { id: 'loader-hero', prompt: sheet({
    intro: 'a sheet of FOUR states of the hero charging up, for a loading bar', cols: 4, rows: 1,
    cells: [
      'EMPTY: a small fluffy BALL of living electricity with NO arms and NO legs, its whole outline spiky and fuzzy like a puffed-up fur ball, a thick black ink outline, TWO VERY BIG round eyes with white highlights, a tiny cute mouth, completely uncharged: pale chalk WHITE and light grey, no yellow at all, no glow, no bolts, sleepy half-closed grey eyes, small flat mouth.',
      'HALF: the SAME hero, waking up: cream-white with a pale yellow rim, open teal eyes, a small smile, one little yellow lightning bolt poking out.',
      'CHARGED: the SAME hero, full of power: bright sulfur yellow with a cream-white middle, big shining teal eyes, happy open smile, three little lightning bolts poking out.',
      'OVERCHARGED: the SAME hero, blazing: bright yellow with a white-hot middle, fierce excited eyes with brows pushed down, a wide grin, many big lightning bolts bursting out all around.'
    ],
    consistency: 'It is ONE character in four moods: exactly the same body size, the same fuzzy outline and the same face position in all four. Cute and chunky, NO arms, NO legs, NO ground.',
    scale: 'SIZE: the ball itself is the same size in every cell, about 60% of the cell width; bolts may reach further.'
  }) },
  { id: 'tower-tiles', prompt: sheet({
    intro: 'a sheet of four building pieces for the climbing towers of a platformer level', cols: 4, rows: 1,
    cells: [
      'SMOOTH CASING WALL: one tall narrow column segment of polished dark storm-slate steel, about four times as tall as it is wide: perfectly smooth, no ledges, no rivets to grab, two long diagonal cream glints, a thick black ink outline on both long sides. It is a repeating segment: the top and bottom ends are cut flat and look identical so copies stack seamlessly. It must read as slippery.',
      'CLIMBING WALL: one tall narrow column segment of rough riveted storm-slate masonry, same proportions as drawing 1: chunky blocks with deep mortar joints, jutting grip studs and warm cream edges down both sides. Repeating segment with flat identical top and bottom. It must read as easy to cling to.',
      'CLIMB SIGNPOST: a short riveted steel post with a squared board, thick cream rim and dark navy face. On the face, three bold chevrons pointing straight UP, stacked, the top one sulfur yellow and glowing. No letters. The foot of the post is at the very bottom of the drawing.',
      'SWITCH STAND: a squat sturdy pedestal that holds a wall switch up from the floor: a wide riveted foot plate, a thick short steel post with a teal cable wound round it, and a flat square mounting plate on top. Seen straight from the front. The foot is at the very bottom of the drawing. NO switch and NO lever on it.'
    ],
    consistency: 'All four share one material language: storm-slate steel, cream edges, small teal and sulfur accents, thick ink.',
    scale: 'Drawings 1 and 2 are the same size, filling most of the cell height; drawings 3 and 4 are shorter.'
  }) },
  { id: 'stone-tile', prompt: [
    'Generate ONE image now (not a description): a full-bleed flat MASONRY WALL TEXTURE for the ground and walls of a 2D side-scrolling platformer, in the art style described below.',
    GAME,
    'THE TEXTURE: a wall of storm-slate blue-grey stone blocks seen perfectly flat and square on. EXACTLY 6 horizontal courses of equal height from top to bottom, and about 6 blocks across, each block about twice as wide as it is tall, seams staggered from course to course. Deep dark inked mortar joints running perfectly straight and horizontal between courses. Rounded chunky hand-drawn block corners, a few small cracks and pits, soft halftone shading in the lower part of each block, a faint cream highlight on each top edge, now and then one small steel rivet.',
    'IT FILLS THE IMAGE edge to edge, corner to corner: no magenta, no sky, no frame, no vignette, no border, no ledge, no cap on top, no ground line, no characters or objects.',
    'EVEN LIGHT: the same brightness and contrast everywhere (it is repeated side by side as a tile), no light source, no gradient, no darker corners. Calm and medium-dark so a bright hero reads in front of it.',
    STYLE,
    'OUTPUT: one landscape 16:9 image, full bleed, no text.'
  ].join(String.fromCharCode(10, 10)) },
  { id: 'wall-column', prompt: sheet({
    intro: 'one tall climbing wall column for a platformer level', cols: 1, rows: 1,
    cells: [
      'CLIMBING COLUMN: one very tall, very narrow pillar of storm-slate blue-grey masonry, about seven times as tall as it is wide, built from SINGLE blocks stacked one on another: each course is exactly ONE block spanning the whole width, never two blocks side by side. About 7 or 8 equal courses, deep dark inked joints, rounded chunky corners, small cracks, a warm cream edge down both long sides to grab, and a few small jutting teal grip studs. Repeating segment: top and bottom are cut flat through a mortar joint and look identical so copies stack seamlessly.'
    ],
    consistency: 'Same hand-drawn storm-slate stone, thick black ink and halftone as the ground of the level.',
    scale: 'The column fills almost the whole picture height, centred, with plain magenta left and right.'
  }) },
  { id: 'secrets-kit', prompt: sheet({
    intro: 'a sheet of three round map markers for the treasure map of a platformer', cols: 3, rows: 1,
    cells: [
      'FOUND SOCKET: a round medallion seen straight on: a thick riveted warm gold ring with a thick black ink outline around a flat deep teal disc, a few tiny gold sparkles on the ring. The centre of the disc is EMPTY (the game puts an item there).',
      'MISSING SOCKET: the same size round medallion, but its riveted ring is dull storm-slate steel and its dark navy disc carries one big bold hand-inked glowing teal question mark.',
      'HERO MARKER: the hero Volt as a map token: a small round ball of fluffy sulfur-yellow static electricity with two big cute teal eyes, a tiny smile and two short lightning bolts, thick black ink outline.'
    ],
    consistency: 'All three share thick black ink outlines, halftone shading and the same size.',
    scale: 'Each drawing fills most of its cell, centred, with plain magenta around it.'
  }) },
  { id: 'tower-beams', prompt: sheet({
    intro: 'a sheet of three long horizontal platform pieces for a platformer level', cols: 1, rows: 3,
    cells: [
      'STEEL GIRDER: one long thin walkway beam segment, about ten times as wide as it is tall: a flat cream walking lip along the top, below it an inked slate steel truss of zig-zag braces. It is a repeating segment: the left and right ends are cut flat and look identical so copies join seamlessly.',
      'FLOOR HATCH: one wide trap-door leaf, about six times as wide as it is tall: heavy steel plate painted with bold sulfur-yellow and black diagonal hazard stripes, riveted ends, a round rust-red lock lamp exactly in the middle.',
      'POWER PLATFORM: one long thin energy walkway segment, same proportions as drawing 1: two slim steel rails with ceramic insulators holding a solid glowing sulfur-yellow energy bar between them, a few tiny sparks, flat bright top edge. Repeating segment with flat identical left and right ends. It must read as a floor made of electricity that could switch off.'
    ],
    consistency: 'Thick black ink outlines and the same storm-slate steel across all three.',
    scale: 'Each piece spans nearly the whole picture width, centred in its row with clear magenta above and below.'
  }) },
  { id: 'extractor', prompt: sheet({
    intro: 'a sheet of the same big extraction machine of a platformer level in three states', cols: 3, rows: 1,
    cells: [
      'THE STORM DYNAMO, dormant: a wide low round dais of riveted slate steel with a flat glowless teal disc set in its top. From the back of the dais rise two tall curved Tesla pylons, one at the far left and one at the far right, bending inward like the two halves of an open cradle, each wound with fat copper coil rings and tipped with a round dull glass insulator ball. Between them is a LARGE EMPTY open space where a hero will stand: nothing in the middle, no beam, no ring across it. Two small cable boxes at the foot. Dim, unlit lamps. Seen straight from the front.',
      'THE SAME STORM DYNAMO, awake: identical shape, size and position. The teal disc glows, the two insulator balls shine pale yellow, three small lamps on the dais are lit, a few short sparks cling to the coils. The middle stays completely empty.',
      'THE SAME STORM DYNAMO, overcharged: identical shape, size and position. The disc blazes white-yellow, both insulator balls are blinding gold with fat jagged lightning crawling down the coil rings, the coil rings glow orange hot. No lightning crosses the empty middle.'
    ],
    consistency: 'The three drawings are the SAME machine with the SAME silhouette, proportions and camera: only the light and the sparks change.',
    scale: 'Each machine is a little wider than it is tall and fills most of its cell; the flat underside of the dais sits at the bottom.'
  }) },
  // the dash reminder before the charged field (roadmap #13), drawn to match the double-jump signpost of hint-arrows
  { id: 'sign-dash', prompt: sheet({
    intro: 'ONE in-world hint drawing for a platformer: an instruction signpost', cols: 1, rows: 1,
    cells: [
      'A SIGNPOST: a short riveted slate-steel post carrying a squared board with a thick cream rim and a dark navy face. Painted on the face, large and simple: at the left a small cream ball shooting fast to the RIGHT with three bold sulfur-yellow speed streaks trailing behind it, passing straight through a narrow upright pale-blue zig-zag band in the middle of the board and coming out unharmed on the right, ending in a bold arrowhead pointing right. It means dash straight through. No letters or numbers. The post stands upright, its foot at the very bottom of the drawing.'
    ],
    consistency: 'One drawing only, centred.',
    scale: 'The signpost is a little taller than it is wide and fills most of the image height.'
  }) },
  // the burst reminder at a switch only a burst reaches (owner, 5 Dec 2026: Gap Run's vault, Conductor's lift), matching sign-dash
  { id: 'sign-burst', prompt: sheet({
    intro: 'ONE in-world hint drawing for a platformer: an instruction signpost', cols: 1, rows: 1,
    cells: [
      'A SIGNPOST: a short riveted slate-steel post carrying a squared board with a thick cream rim and a dark navy face. Painted on the face, large and simple: at the left a small cream ball giving off three bold concentric rings of bright teal-cyan energy that spread out to the right; the rings pass straight through a short upright grey stone wall in the middle of the board, and on the right, behind that wall, a round switch lamp lights up bright green with a few tiny teal sparks. It means: the burst goes through the wall and turns on the switch. No letters or numbers. The post stands upright, its foot at the very bottom of the drawing.'
    ],
    consistency: 'One drawing only, centred. Same style as the other signposts: thick black ink outline, a little halftone shading.',
    scale: 'The signpost is a little taller than it is wide and fills most of the image height.'
  }) },
  // the charged shot's reminder before an armored foe (firstHour.js: Generator Yard's armored turret), matching sign-dash and sign-burst
  { id: 'sign-charge', prompt: sheet({
    intro: 'ONE in-world hint drawing for a platformer: an instruction signpost', cols: 1, rows: 1,
    cells: [
      'A SIGNPOST: a short riveted slate-steel post carrying a squared board with a thick cream rim and a dark navy face. Painted on the face, large and simple: at the left a small cream ball wrapped in one thick bright sulfur-yellow ring of gathered energy, with a few short sparks crackling round the ring; out of the ball one VERY THICK blazing beam (white-yellow core, sulfur-yellow edge) shoots straight to the right across the board and smashes into an upright rust-orange armor plate at the right, which cracks in two with three chips flying off. It means: charge the shot up, and the big beam breaks armor. No letters or numbers. The post stands upright, its foot at the very bottom of the drawing.'
    ],
    consistency: 'One drawing only, centred. Same style as the other signposts: thick black ink outline, a little halftone shading.',
    scale: 'The signpost is a little taller than it is wide and fills most of the image height.'
  }) },
  // the volt floor's reminder at Threshold's start (secondAct.js: k.sign(560, 'volt')), matching sign-dash, sign-burst and sign-charge
  { id: 'sign-volt', prompt: sheet({
    intro: 'ONE in-world hint drawing for a platformer: an instruction signpost', cols: 1, rows: 1,
    cells: [
      'A SIGNPOST: a short riveted slate-steel post carrying a squared board with a thick cream rim and a dark navy face. The face is split into a LEFT half and a RIGHT half by a thin cream line. LEFT HALF: at the top a short horizontal energy bar with a cream notch mark in its middle, filled bright sulfur-yellow from the left to well PAST the notch; below it a small cream ball standing safely on a solid glowing gold floor slab. RIGHT HALF: at the top the same bar, but filled only a little, in rust-orange, stopping SHORT of the notch; below it the same gold floor slab drawn only as a faint dashed outline, and the small cream ball falling down through it, with a bold downward arrow under the ball. It means: with the bar past the mark the gold floor holds you, below the mark you fall through. No letters or numbers. The post stands upright, its foot at the very bottom of the drawing.'
    ],
    consistency: 'ONE single signpost only, centred, never two copies. NO lightning bolts, NO sparks and NO effects anywhere around or across the signpost: the magenta around it stays empty. Same style as the other signposts: thick black ink outline, a little halftone shading.',
    scale: 'The signpost is a little taller than it is wide and fills most of the image height.'
  }) },
  // the storm gate's emitter heads (flight.js GATE, Sky Raid's twist): the caps the two lightning columns leave from, which the code drew as an ink bar
  { id: 'air-gate', prompt: sheet({
    // (2 x 2: long flat shapes come back two by two whatever the prompt says, so the sheet asks for four)
    intro: 'a sheet of four small drawings of ONE machine part for a platformer: the emitter cap a lightning column shoots out of, in four states', cols: 2, rows: 2,
    cells: [
      'EMITTER CAP, lit, frame A: a squat horizontal cap of dark riveted gunmetal steel, about three times as wide as it is tall, with rounded ends, two rows of rivets, and a teal-cyan copper coil ring wrapped round its middle. Its whole BOTTOM edge is one flat glowing face strip of bright sulfur-yellow with a white-hot centre line, facing straight DOWN. A short thick stub sticks up from the middle of its top edge. Seen exactly from the side. No lightning, no glow halo around it.',
      'THE SAME EMITTER CAP, lit, frame B: identical shape, size, position and colours as drawing 1, only the face strip flickers: brighter and whiter, with two tiny sulfur sparks sitting ON the strip itself.',
      'THE SAME EMITTER CAP, spent: identical shape, size and position, but powered down: the face strip is dull dark slate-teal with no light at all, the coil ring dark, a small grey scorch mark on its side.',
      'THE SAME EMITTER CAP, overloaded: identical shape, size and position, the face strip blazing pure white, the coil ring glowing hot orange, the steel lit pale from below.'
    ],
    consistency: 'All four drawings are the SAME part with the SAME silhouette, proportions and camera: only the light changes. Thick black ink outline, solid opaque painted colour, a little halftone shading, nothing see-through, no glow beyond the outline.',
    scale: 'Every drawing lies horizontal, about three times as wide as it is tall, and fills about three quarters of the width of its cell.'
  }) },
  // the hero's own airship crossing the sky (hooks.js ESCORT): its two engine jets and its cannon bolts, which the code drew as gradients and lines
  { id: 'air-escort', prompt: sheet({
    // (2 x 2: asked for three in one row, the painter laid these long shapes out two by two anyway — the sheet now asks for what a 16:9 canvas gives)
    intro: 'a sheet of four small EFFECT drawings for a fast little airship in a platformer: its engine jet flame in three flicker frames, and one cannon bolt', cols: 2, rows: 2,
    cells: [
      'JET FLAME, frame A: one long engine exhaust flame lying flat and horizontal. Its wide blunt root is at the RIGHT end (where it leaves an engine nozzle that is NOT drawn) and it streams to the LEFT, narrowing into three ragged pointed tongues. Layers from outside in: deep squall teal, bright cyan, a cream-white heart running along its middle. No engine, no ship, no smoke.',
      'JET FLAME, frame B: the SAME flame as cell 1 a moment later: the same length, thickness and colours, its root at the right, but the tongues have flickered into different lengths and one small teal ember has torn off just beyond the tip.',
      'JET FLAME, frame C: the SAME flame once more, a moment later again: the same length, thickness and colours, its root at the right, the tongues in a third arrangement. No ember.',
      'CANNON BOLT: one short fat bolt of energy flying to the RIGHT like a little comet: a pointed blazing white-yellow head at the right, a sulfur-yellow body, and a short ragged tail of two or three tongues at the left. No gun, no ship.'
    ],
    consistency: 'All four drawings share one hand: the same thick black ink outline and the same painted, solid, opaque colour (nothing see-through, no soft glow). Cells 1, 2 and 3 are the same flame in three flicker frames, the same size and in the same place in their cells.',
    scale: 'Every drawing lies horizontal and is about three times as wide as it is tall. The three flames fill about three quarters of the width of their cells; the bolt is about two thirds as long as a flame.'
  }) },
  // the sleep mark over a sleeping foe (render.js drawSnooze: Generator Yard's nest of sleepers), which the code drew as inked strokes
  { id: 'fx-snooze', prompt: sheet({
    intro: 'ONE small comic EFFECT drawing for a platformer: the sleep mark that floats up from a sleeping creature', cols: 1, rows: 1,
    cells: [
      'A single big comic-book sleep mark: ONE bold capital letter Z, drawn by hand as a chunky solid shape (a thick top bar, a thick diagonal, a thick bottom bar), leaning a little to the right as if drifting upward. Filled with warm cream-yellow, a slightly paler highlight along its top edges, a little halftone shading in its lower corner. Nothing else: no creature, no bubble, no second letter, no stars.'
    ],
    consistency: 'One drawing only, centred. Thick black ink outline all round, solid opaque painted colour, nothing see-through, no glow.',
    scale: 'The letter is about as wide as it is tall and fills about two thirds of the image height.'
  }) },
  { id: 'hint-arrows', prompt: sheet({
    intro: 'a sheet of three in-world hint drawings for a platformer: one instruction signpost and two jump arrows', cols: 3, rows: 1,
    cells: [
      'A SIGNPOST: a short riveted slate-steel post carrying a squared board with a thick cream rim and a dark navy face. Painted on the face, large and simple: a small cream dot at the lower left, a bold sulfur-yellow arc hopping up from it to a second small cream dot, then a second higher arc ending in a bold arrowhead pointing right. It means jump, then jump again in mid air. No letters or numbers. The post stands upright, its foot at the very bottom of the drawing.',
      'A JUMP ARROW, quiet version: one bold hand-inked brush stroke in warm cream, starting as a thin tail at the LEFT, swelling and bulging gently UPWARD in a shallow arc, ending at the RIGHT in a broad barbed arrowhead. Thick black ink outline, a little halftone shading, a few flecks of dry brush at the tail. Long and horizontal, about three times as wide as tall.',
      'THE SAME JUMP ARROW, lit version: identical shape and direction as drawing 2, painted bright sulfur yellow with a white-hot core line and two tiny electric sparks at the head. Thick black ink outline.'
    ],
    consistency: 'Drawings 2 and 3 have the SAME silhouette, size and direction: only the colour and the sparks differ.',
    scale: 'The signpost is a little taller than it is wide; each arrow fills most of its cell width.'
  }) },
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
    id: 'hero-bolts', grid: { cols: 4, rows: 2 },
    prompt: sheet({
      intro: 'a sheet of 8 separate painted LIGHTNING BOLT drawings for the hero, a cute ball of static electricity (the game places, turns and flickers them around the hero)',
      cols: 4, rows: 2,
      cells: [
        'BOLT 1, LONG: ONE single chunky comic-book zigzag lightning bolt lying HORIZONTAL, its thick flat base at the LEFT end and its sharp tip at the RIGHT end, three sharp kinks, bright sulfur-yellow with a cream-white highlight stripe along one side, thick black ink outline.',
        'BOLT 2, MEDIUM: ONE single chunky zigzag lightning bolt lying HORIZONTAL, base at the LEFT, sharp tip at the RIGHT, two sharp kinks, sulfur-yellow with a cream-white highlight, thick black ink outline.',
        'BOLT 3, SHORT: ONE single short fat zigzag lightning bolt lying HORIZONTAL, base at the LEFT, tip at the RIGHT, one sharp kink, sulfur-yellow with a cream highlight, thick black ink outline.',
        'BOLT 4, FORKED: ONE single lightning bolt lying HORIZONTAL, base at the LEFT, splitting into two prongs near the RIGHT end, chunky, sulfur-yellow with a cream highlight, thick black ink outline.',
        'BOLT 5, THIN LONG: ONE single slender jagged lightning bolt lying HORIZONTAL, base at the LEFT, tip at the RIGHT, four small kinks, sulfur-yellow with a cream core line, thick black ink outline.',
        'BOLT 6, HOT: ONE single chunky zigzag lightning bolt lying HORIZONTAL, base at the LEFT, tip at the RIGHT, two kinks, blazing white-hot cream centre with a sulfur-yellow edge, thick black ink outline.',
        'SPARK: ONE small bright four-pointed star-shaped electric spark, cream-white centre, sulfur-yellow points, thick black ink outline.',
        'CRACKLE: ONE tiny jagged crackle of lightning (like a small W or lightning squiggle), lying HORIZONTAL, sulfur-yellow with a cream core and a thick black ink outline.'
      ],
      consistency: 'All 8 drawings share one hand: the same thick black ink outline, the same warm sulfur-yellow and cream colours, a little halftone shading, hand-inked comic style exactly like the dandelion-puff lightning design: chunky, bold, cute and unmistakably electric. Each drawing alone, fully separate, no ball, no face, no glow halo, NO motion lines. LAYOUT: one single continuous flat magenta field, NO panel borders, NO dividing lines, NO boxes, NO captions, NO labels, NO text of any kind; the 8 drawings sit in an even grid of exactly two rows of four, each centred in its own quarter-by-half of the image.',
      scale: 'SIZE: the bolts fill about 80% of their cell width; the spark and the crackle about 50%.'
    })
  },
  {
    id: 'loading-bar', grid: { cols: 1, rows: 3 },
    prompt: sheet({
      intro: 'a sheet of 3 separate drawings for a game LOADING BAR, in a storm-and-ink comic style: an empty bar frame, the glowing lightning fill that goes inside it, and a spark head',
      cols: 1, rows: 3,
      cells: [
        'LOADING BAR FRAME: ONE very long, very wide horizontal gauge frame, about 9 times wider than tall, seen straight-on: a chunky storm-slate metal casing with a thick black ink outline, a cream inner rim, riveted rounded end caps with a small teal bolt on each end, a few tiny hairline lightning cracks engraved in the casing, halftone shading. The inner trough is EMPTY: flat dark navy with a faint halftone, nothing inside it. It fills most of the width of its row.',
        'LOADING BAR FILL: ONE long horizontal strip of living electric energy, exactly as long and as tall as the TROUGH of that frame (about 9 times wider than tall, no casing), flat rectangular ends: bright teal at the LEFT blending through cream to sulfur-yellow at the RIGHT, painted zigzag lightning bolts crackling inside it, a white-hot cream core line through the middle, halftone speckles, a thin black ink line on its top and bottom edges. Fully opaque.',
        'LOADING SPARK: ONE small bright electric spark burst, a cream-white core with eight sharp sulfur-yellow and teal points, a thick black ink outline, drawn alone.'
      ],
      consistency: 'All 3 drawings share one hand and the same colours: the Storm Ink look of the game, thick black ink outlines, cream, storm-slate, teal and sulfur-yellow, halftone shading. Each drawing alone on flat magenta in its own row, fully separate. LAYOUT: one single continuous flat magenta field, NO panel borders, NO dividing lines, NO boxes, NO captions, NO labels, NO text of any kind; three rows, each drawing centred in its row.',
      scale: 'SIZE: the frame and the fill both span about 90% of the image width; the spark about 15% of the width.'
    })
  },
  {
    id: 'machine', grid: { cols: 2, rows: 1 },
    prompt: sheet({
      intro: 'a sprite sheet of ONE POWER GENERATOR MACHINE for a side-view 2D platformer, in 2 states: whole, and smashed',
      cols: 2, rows: 1,
      cells: [
        'WHOLE: a cute chunky toy-like factory generator machine, standing on the ground, seen straight from the side: a squat storm-slate steel cabinet with big rivets, a round glass dome on top glowing teal with a cream-white lightning bolt inside it, two fat copper coils on its sides, thick black cables plugged into its base, a rust-orange and sulfur-yellow hazard stripe across its front and a small round plain sulfur-yellow glowing button lamp in the middle of its front (NO letters, NO words, NO text anywhere on the machine). Taller than wide, about 4 to 5.',
        'SMASHED: the SAME machine, same size and base, but wrecked by a giant fist: the cabinet caved in and bent, the glass dome shattered with only jagged shards left, the coils hanging loose, the teal glow gone dark, a few small cream sparks and one thin wisp of grey smoke, cables snapped. Still clearly the same machine.'
      ],
      consistency: 'Both drawings are the SAME object on the same base at the same size. Cute, chunky, toy-like proportions matching the cute robots of the game: thick black ink outline, halftone shading, storm slate, cream, sulfur yellow, teal and rust orange. NO ground drawn, NO shadow, NO motion lines. Each drawing alone, fully separate, with a wide band of plain magenta around it (sparks and smoke stay inside their cell).',
      scale: 'SIZE: each machine fills about 80% of its cell height, both exactly the same size.'
    })
  },
  {
    id: 'barrel', grid: { cols: 1, rows: 1 },
    prompt: sheet({
      intro: 'a sheet with ONE EXPLOSIVE BARREL for a side-view 2D platformer',
      cols: 1, rows: 1,
      cells: [
        'EXPLOSIVE BARREL: a cute chunky toy-like oil drum standing upright, seen straight from the side: glossy rust-red steel with two fat sulfur-yellow hazard bands, a thick black-ink flame-and-lightning warning emblem on its middle, big rivets, a little fuse cap on top with a tiny glowing cream-white spark, a hairline crack or two. Slightly wider in the middle, about 0.75 as wide as it is tall.'
      ],
      consistency: 'Cute, chunky, toy-like proportions matching the cute robots of the game: thick black ink outline, halftone shading, storm slate, cream, sulfur yellow, teal and rust orange. NO ground drawn, NO shadow, NO motion lines. One drawing alone with a wide band of plain magenta around it.',
      scale: 'SIZE: the barrel fills about 80% of its cell height, centred.'
    })
  },
  {
    id: 'warden-parts', grid: { cols: 3, rows: 1 },
    prompt: sheet({
      intro: 'a sprite sheet of ONE BOSS ROBOT built from 3 separate PARTS that are assembled later, for a side-view 2D platformer: a beetle BODY, one flight WING and one MANDIBLE claw',
      cols: 3, rows: 1,
      cells: [
        'BODY: a big round chubby armored ladybug-style beetle robot boss like a toy, seen from the side facing RIGHT: a glossy dark teal domed shell with cream polka dots whose two halves are lifted slightly apart at the rear, leaving a plain dark empty gap under the back edge of the shell (NO wings drawn anywhere), a big cream-white round face at the front with angry slanted black eyebrows and big black-and-white eyes, a small pink snout ring in the middle of the face, six tiny teal legs under it. NO claws, NO mandibles, NO wings on it: they are separate parts.',
        'WING: ONE translucent mint-green dragonfly-like wing seen flat: a long teardrop shape with dark ink veins and a pale glassy fill, its round base at the lower-left with a small silver bolt, the wing pointing up and to the right.',
        'MANDIBLE: ONE curved golden crescent claw seen flat: a thick sulfur-yellow horn with a serrated inner edge, a round bolt hub at its base at the lower-left, the tip curving up and to the right, a cream highlight along its back.'
      ],
      consistency: 'All 3 share one hand: cute, chunky, toy-like, thick black ink outline, halftone shading, storm slate, cream, teal and sulfur yellow, matching the cute robots of the game. Each part alone, fully separate, on flat magenta, with a wide band of plain magenta between and around them. NO text, NO letters. Do NOT draw a dividing line between the cells.',
      scale: 'SIZE: the body fills about 85% of its cell; the wing and the mandible each fill about 70% of their cells, each about half the height of the body.'
    })
  },
  {
    id: 'bside', grid: { cols: 2, rows: 1 },
    prompt: sheet({
      intro: 'a sprite sheet of 2 secret-room objects for a side-view 2D platformer',
      cols: 2, rows: 1,
      cells: [
        'SECRET DOOR: a small arched doorway seen straight from the front, standing on the ground: a thick ornate sulfur-gold frame with rivets and a keystone carved with a lightning-bolt star, and inside the arch a softly glowing teal-and-cream swirling portal of light (not a flat colour: swirls and sparkles). Cute, chunky, toy-like. Taller than wide, about 3 to 4.',
        'GOLDEN CORE: a cute chunky glowing golden energy core, a faceted round gem-orb in polished gold with a bright cream-white heart, a thick black ink outline, a ring of small gold bolts around its middle and three short sulfur lightning bolts crackling around it (all inside its cell). Floating, NO stand, NO ground. As wide as it is tall.'
      ],
      consistency: 'Both share one hand: thick black ink outline, halftone shading, storm slate, cream, sulfur-yellow gold and teal, matching the cute robots of the game. NO letters, NO words, NO text anywhere. NO ground drawn, NO shadow. Each drawing alone, fully separate on flat magenta, with a wide band of plain magenta between and around them. Do NOT draw a dividing line between the cells.',
      scale: 'SIZE: the door fills about 85% of its cell height; the core about 70% of its cell width.'
    })
  },
  {
    id: 'rails', grid: { cols: 2, rows: 1 },
    prompt: sheet({
      intro: 'a sprite sheet of 2 parts of a storm POWER LINE for a side-view 2D platformer: a pylon and a cable segment',
      cols: 2, rows: 1,
      cells: [
        'PYLON: a tall slender steel power pylon seen straight from the front: a storm-slate lattice tower narrowing to the top, two wide crossarms near the top each with three fat teal glass insulators hanging from them, rivets, a few thick black cables hanging off the arms, a thick black ink outline, halftone shading, a faint sulfur glow on the insulators. About 1 to 4 (as wide as a quarter of its height). Standing on the ground, NO ground drawn.',
        'CABLE SEGMENT: ONE short straight piece of a thick high-voltage power cable seen from the side, perfectly horizontal, about 8 times as long as it is thick: a black-ink outline, a dark slate braided rubber sheath with cream highlights and halftone shading, and a thin glowing sulfur-yellow core line running through its middle; BOTH ENDS CUT FLAT AND IDENTICAL so segments can be laid end to end without a seam.'
      ],
      consistency: 'Both share one hand: cute, chunky, comic storm-ink look, thick black ink outlines, halftone shading, storm slate, cream, teal and sulfur yellow, matching the rest of the game. NO letters, NO words. Each part alone, fully separate on flat magenta, with a wide band of plain magenta between and around them. Do NOT draw a dividing line between the cells.',
      scale: 'SIZE: the pylon fills about 90% of its cell height; the cable segment fills about 85% of its cell width and stays thin.'
    })
  },
  {
    id: 'warp', grid: { cols: 2, rows: 1 },
    prompt: sheet({
      intro: 'a sheet of 2 separate painted pieces for a game TELEPORT effect of a mechanical beetle boss, in the hand-inked storm comic style',
      cols: 2, rows: 1,
      cells: [
        'WARP GATE: a teleport portal lying flat on the ground seen from a low side angle, so it is a wide flat ELLIPSE about three times as wide as tall: a thick dark slate metal rim with riveted segments and carved rune notches, inside it a glowing swirling cyan and white vortex of light spiraling to a bright white centre, small electric sparks at the rim.',
        'WARP COLUMN: a tall narrow beam of cyan and white light rising straight up from a point, widest at the bottom and fading to nothing at the top, with thin bright streak lines, sparkles and a few small floating light motes inside it.'
      ],
      consistency: 'Both belong together: same cyan electric light, thick black ink outline on the metal parts, halftone shading, storm style. NO letters, NO words, NO text anywhere. NO ground, NO shadow, NO background scenery. Each drawing alone, fully separate on flat magenta, with a wide band of plain magenta between and around them. Do NOT draw a dividing line between the cells.',
      scale: 'SIZE: the gate fills about 85% of the width of its cell; the column fills about 85% of the height of its cell.'
    })
  },
  {
    id: 'marks', grid: { cols: 2, rows: 1 },
    prompt: sheet({
      intro: 'a sheet of 2 separate painted tutorial marks for a side-view 2D platformer, in the hand-inked storm comic style',
      cols: 2, rows: 1,
      cells: [
        'CHECKMARK: ONE fat, chunky, hand-brushed tick mark (a short left stroke and a long right stroke, tapered brush ends, slightly uneven like a comic-book inker drew it) in bright sulfur yellow with a lighter cream highlight along the top edge, halftone shading on the underside, a thick black ink outline, a few tiny yellow electric sparks around it.',
        'CROSS: ONE fat, chunky, hand-brushed X mark made of two crossing brush strokes in warm red-orange with a lighter highlight, halftone shading, a thick black ink outline, a few tiny sparks.'
      ],
      consistency: 'Both belong together: same brush hand, thick black ink outline, halftone shading, storm style. NO letters, NO words, NO background scenery, NO ground. Each drawing alone, fully separate on flat magenta, with a wide band of plain magenta between and around them. Do NOT draw a dividing line between the cells.',
      scale: 'SIZE: each mark fills about 80% of its cell.'
    })
  },
  {
    id: 'pointers', grid: { cols: 3, rows: 1 },
    prompt: sheet({
      intro: 'a sheet of 3 separate painted tutorial pointer icons for a side-view 2D platformer, in the hand-inked storm comic style',
      cols: 3, rows: 1,
      cells: [
        'MOUSE, LEFT BUTTON: a computer mouse seen from above, upright (the cable end at the top), a chubby rounded cream-white body with two button halves split by a line near the top: the LEFT button half glowing bright sulfur yellow, the right half plain cream; thick black ink outline, halftone shading on the lower body, a few tiny yellow sparks.',
        'MOUSE, RIGHT BUTTON: the SAME mouse, seen from above, upright, with the RIGHT button half glowing bright teal-cyan and the left half plain cream; thick black ink outline, halftone shading, a few tiny cyan sparks.',
        'TAPPING FINGER: a cartoon hand with ONE extended index finger pointing diagonally up and to the LEFT, the fingertip at the top-left of the picture, the other fingers curled into a fist and the wrist cut off at the bottom-right; chubby cream skin with a small nail, thick black ink outline, halftone shading, a tiny burst of sulfur-yellow sparks at the fingertip.'
      ],
      consistency: 'All three belong together: same brush hand, thick black ink outline, halftone shading, storm style, matching the rest of the game. NO letters, NO words, NO background scenery, NO ground, NO shadow. Each drawing alone, fully separate on flat magenta, with a wide band of plain magenta between and around them. Do NOT draw a dividing line between the cells.',
      scale: 'SIZE: each icon fills about 80% of its cell height.'
    })
  },
  {
    id: 'hover', grid: { cols: 2, rows: 1 },
    prompt: sheet({
      intro: 'a sheet of 2 separate painted hover thrusters for the underside of a floating platform in a side-view 2D platformer, in the hand-inked storm comic style',
      cols: 2, rows: 1,
      cells: [
        'HOVER POD, ON: a small chunky slate-metal thruster pod seen from the side, a short rounded drum with riveted collars, its nozzle pointing DOWN and blasting a short cone of bright sulfur-yellow and white flame with a few tiny sparks; thick black ink outline, halftone shading, as tall as it is wide (flame included).',
        'HOVER POD, OFF: the SAME pod, dead: dull grey-blue metal, the nozzle dark and empty, a faint wisp of smoke, no flame, no glow; thick black ink outline, halftone shading.'
      ],
      consistency: 'Both belong together: same pod, same brush hand, thick black ink outline, halftone shading, storm slate, cream and sulfur yellow. NO letters, NO words, NO background scenery, NO ground. Each drawing alone, fully separate on flat magenta, with a wide band of plain magenta between and around them. Do NOT draw a dividing line between the cells.',
      scale: 'SIZE: each pod fills about 75% of its cell height.'
    })
  },
  {
    id: 'bolt', grid: { cols: 3, rows: 1 },
    prompt: sheet({
      intro: 'a sprite sheet of BOLT, a cute little robot storm-dog companion for a side-view 2D platformer, in 3 poses',
      cols: 3, rows: 1,
      cells: [
        'STANDING: Bolt barking happily, seen from the side facing RIGHT: a small chubby toy-like robot puppy with a round slate-blue body, a big rounded head with a teal glowing visor-eye and a wagging sulfur-yellow lightning-bolt tail, two small antenna ears shaped like little lightning bolts, stubby legs with round feet, a tiny collar with a lightning tag, mouth open in a bark. Standing on all four legs.',
        'SPRING: the SAME Bolt curled up and squashed into a spring pad: his body is a flat round cushion on top of a thick sulfur-yellow coil spring with three fat windings, his head resting forward on the cushion with a happy teal visor, ears flopped, the lightning-bolt tail sticking out behind. As wide as it is tall.',
        'CAGE: the SAME Bolt sitting sad and small inside a chunky steel cage: slate bars with a hazard-striped base, a round padlock on the front, big pleading teal visor-eyes looking out between the bars, his tail bolt drooping, ears down. Cute, not scary.'
      ],
      consistency: 'All 3 show the SAME little robot dog: cute, chunky, toy-like, thick black ink outline, halftone shading, storm slate, cream, teal and sulfur yellow, matching the cute robots of the game. NO letters, NO words, NO text anywhere. NO ground drawn, NO shadow. Each drawing alone, fully separate on flat magenta, with a wide band of plain magenta between and around them. Do NOT draw a dividing line between the cells.',
      scale: 'SIZE: each drawing fills about 75% of its cell; the standing Bolt is about as tall as wide, the spring about as wide as tall, the cage slightly taller than wide.'
    })
  },
  {
    id: 'strike-fx', grid: { cols: 2, rows: 2 },
    prompt: sheet({
      intro: 'a sheet of 4 separate painted pieces for a game SKY-STRIKE hazard (a marked lightning strike from the storm clouds), in the hand-inked storm comic style',
      cols: 2, rows: 2,
      cells: [
        'WARNING RUNE: a flat circular ground-seal drawn straight from above: two concentric inked rings in storm-slate with sulfur-yellow rune notches around the rim, a bold white-hot lightning bolt symbol in the middle, small cracks, halftone shading. Thick black ink outline. It will be squashed flat and laid on the floor.',
        'STORM CLOUD CAP: ONE wide dark inked thundercloud seen from the side, bulging rounded lobes in deep slate and indigo with cream rim-light on its lower edges, a few small sulfur sparks crackling in its belly, flat flat-bottomed underside where a bolt will leave it, thick black ink outline, halftone shading.',
        'LIGHTNING COLUMN: ONE tall vertical thick lightning bolt hanging straight DOWN, zigzagging only slightly, about 5 times taller than wide, sulfur-yellow edges with a bright white core stripe, two short side forks, a thick black ink outline, flat top end and a pointed bottom tip.',
        'IMPACT BURST: where the bolt hits the ground: a bright starburst splash seen from the side, white-hot cream core with sulfur-yellow and teal sharp rays spreading sideways and up, scorched black ink flecks, thick black ink outline.'
      ],
      consistency: 'All 4 drawings share one hand: thick black ink outlines, storm slate, indigo, cream, sulfur-yellow and teal with a little halftone shading, exactly the look of the rest of the game. Each drawing alone, fully separate. LAYOUT: one single continuous flat magenta field, NO panel borders, NO dividing lines, NO boxes, NO captions, NO labels, NO text; two rows of two, each drawing centred in its quarter of the image.',
      scale: 'SIZE: the rune and the cloud about 80% of their cell width; the column about 90% of its cell height; the burst about 75% of its cell.'
    })
  },
  {
    id: 'rig-diver', grid: { cols: 2, rows: 1 },
    prompt: sheet({
      intro: 'a CUT-OUT ANIMATION PARTS sheet for ONE CUTE boss robot bird, two pieces (the game moves the pieces itself, like a paper puppet)',
      cols: 2, rows: 1,
      cells: [
        'DIVER BODY: a round chubby robot bird boss like a toy eagle, glossy rust-orange with a cream belly, a sharp little yellow beak, TWO BIG fierce round eyes with heavy angry brows, little talon feet, a short fan of tail feathers. Side view facing RIGHT. IMPORTANT: the body has ABSOLUTELY NO WINGS: no wing, no folded wing, no wing shape, no feathered arm on its side, its flank is a smooth plain rounded rust-orange surface with ONLY one round metal socket bolt on the upper back where a wing will be attached later.',
        'DIVER WING: ONE single big rounded robot wing on its own, spread out and pointing up-and-back to the LEFT, teal metal feathers with cream tips, a round shoulder bolt at its RIGHT-bottom end.'
      ],
      consistency: 'CUTE, NOT REALISTIC: chunky rounded toy-like proportions, big head, big round expressive eyes, smooth glossy plating with few panel lines: a charismatic 16-bit action-platformer boss robot, cute but menacing. Both pieces share one hand: the same thick black ink outline, the same halftone shading, the same rust-orange, teal and cream colours with sulfur-yellow accents. Each piece is drawn ALONE, fully separate, never assembled; the joint is a round bolt so the wing can turn around it. NO motion lines, NO shadow on the ground.',
      scale: 'SIZE: the body fills about 80% of its cell; the wing about as big as the body.'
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
  { id: 'logo-b', prompt: logo('ONE logo with the words stacked: VOLT on the top line and BALL on the line below, both in fat chunky rounded comic block letters, sulfur-yellow with cream highlights, a rust-orange inner bevel and a thick black ink outline. A jagged lightning bolt slashes diagonally between the two lines. The HERO peeks from the right side of the logo: a round glowing ball of lightning with a black ink outline, two big round teal eyes and a cheeky grin, small lightning arcs reaching from him to the letters.') },
  {
    id: 'checkpoint', grid: { cols: 3, rows: 1 },
    prompt: sheet({
      intro: 'a sprite sheet of ONE CHECKPOINT OBJECT, a "grid tap" charging beacon, in 3 states',
      cols: 3, rows: 1,
      cells: [
        'DORMANT: a cute chunky charging beacon standing on the ground, like a toy power post: a sturdy storm-slate base with rivets and a cable plugged into the ground, a tall rounded body like a big battery with three empty slate charge bars on its front, and on top a big round glass lamp with a sulfur-yellow lightning-bolt emblem inside, DARK and unlit; a small furled slate pennant on a short mast at its side. Clearly an object you would run to.',
        'ACTIVE: the SAME beacon, same shape and size: the round lamp on top now GLOWS bright sulfur-yellow and cream, the lightning-bolt emblem blazing white, the three charge bars on its body lit teal, the pennant unfurled and flying, a few small jagged sparks around the lamp.',
        'CHARGING: the SAME beacon, same shape and size: everything lit as ACTIVE plus short thick sulfur lightning arcs crackling all around the lamp, every arc short and ending well INSIDE its own cell with a wide band of plain magenta beyond it (nothing may touch or cross the edge of the picture), the charge bars pulsing bright white-teal.'
      ],
      consistency: 'All 3 drawings are the SAME object in the same pose and size; only the light changes. Cute, chunky, toy-like proportions matching the game\'s cute robots: thick black ink outline, halftone shading, storm slate, cream, sulfur yellow and teal. It must read at a glance, even small, as "a checkpoint / charging station". Standing upright on its base, front view slightly from the side, NO ground drawn, NO shadow.',
      scale: 'SIZE: each beacon fills about 80% of its cell\'s height, all three exactly the same size, taller than wide (about 1:2).'
    })
  },
  {
    id: 'dashcrystal', grid: { cols: 2, rows: 1 },
    prompt: sheet({
      intro: 'a sprite sheet of ONE SPARK CRYSTAL, a floating air-dash refill pickup, in 2 states',
      cols: 2, rows: 1,
      cells: [
        'READY: a cute chunky floating crystal shard, a tall diamond-cut gem with a few flat facets, glowing mint-teal with a cream-white core and a bright cream highlight on its upper left, a tiny sulfur-yellow lightning bolt glinting inside it, two or three small teal sparkles hovering around it (all well inside the cell).',
        'SPENT: the SAME crystal, same shape and size, but dull and empty: a pale slate-grey glass shell with a thin teal outline, no glow, no bolt inside, a hairline crack, faintly see-through.'
      ],
      consistency: 'Both drawings are the SAME object in the same pose and size; only the light changes. Cute, chunky, toy-like: thick black ink outline, halftone shading, storm slate, cream, sulfur yellow and teal, matching the other pickups of the game. It must read at a glance, even small, as "a refill crystal". Floating, NO ground drawn, NO shadow, NO motion lines.',
      scale: 'SIZE: each crystal fills about 70% of its cell height, both exactly the same size, taller than wide (about 1:2).'
    })
  },
  {
    id: 'setpieces', grid: { cols: 4, rows: 1 },
    prompt: sheet({
      intro: 'a sprite sheet of 4 separate LEVEL GADGETS for a side-view 2D platformer, each seen straight from the side',
      cols: 4, rows: 1,
      cells: [
        'SPRING PAD, READY: a cute chunky toy launch spring: a flat storm-slate base plate with two rivets at the bottom, a thick teal coil spring with three fat round windings standing on it, and on top a wide rounded sulfur-yellow bounce cap with a cream highlight and a small black lightning-bolt emblem. As wide as it is tall.',
        'SPRING PAD, SQUASHED: the SAME spring, same base plate and same cap, but the coil is pressed flat so the whole gadget is only about half as tall.',
        'WIND VENT: a low wide floor fan grate: a squat storm-slate housing with rivets, a row of slats across the top, a teal fan glowing between the slats. About four times as wide as it is tall. NO wind drawn.',
        'CRUMBLING SLAB: a wide thin cracked stone-and-rust platform slab, a flat level top edge, deep zigzag cracks through it, rust-orange hazard patches, a few chips missing from the underside. About five times as wide as it is tall.'
      ],
      consistency: 'All 4 share one hand: cute, chunky, toy-like, thick black ink outline, halftone shading, storm slate, cream, sulfur yellow, teal and rust orange. Each drawing alone, fully separate, NO ground drawn, NO shadow, NO motion lines.',
      scale: 'SIZE: each drawing fills about 80% of its cell WIDTH and sits at the vertical middle of its cell.'
    })
  },
  {
    id: 'cover-wide',
    prompt: 'Paint ONE wide landscape 16:9 picture, game cover key art. In the lower left foreground, very large and filling about half the picture height, the HERO: a round ball of living lightning with NO arms and NO legs, cream-white core shading to a sulfur-yellow rim, a thick black ink outline, TWO BIG round teal eyes with white highlights, a fierce excited grin, crackling lightning arcs around him, charging up and leaping toward the upper right, firing a thick white-yellow lightning beam from his side. In the upper right, the VILLAIN: a cute but angry flying-saucer robot boss like a toy UFO, a wide teal disk hull with cream trim and round sulfur-yellow lights, a glass dome with a grumpy robot face with two big eyes and heavy brows, a stubby cannon under its belly, recoiling as the beam hits its hull with a burst of sparks. Keep the top left corner calm and dark (the title is added there later). Style: bold hand-inked comic game key art, thick black ink outlines, halftone shading, flat punchy colours (sulfur yellow, teal, rust orange, cream) against a dark storm-blue sky with huge lightning bolts over a city of power pylons. Very high contrast, the hero is by far the brightest thing. Full-bleed painting, NO text, NO letters, NO logo, NO frame, NO border, NO UI.'
  },
  {
    id: 'cover-tall',
    prompt: 'Paint ONE tall portrait 2:3 picture, game cover key art. In the lower half, huge and close to the viewer, filling most of the width, the HERO: a round ball of living lightning with NO arms and NO legs, cream-white core shading to a sulfur-yellow rim, a thick black ink outline, TWO BIG round teal eyes with white highlights, a fierce excited grin, crackling lightning arcs around him, leaping straight up and firing a thick white-yellow lightning beam upward. Above him in the upper middle, the VILLAIN: a cute but angry flying-saucer robot boss like a toy UFO, a wide teal disk hull with cream trim and round sulfur-yellow lights, a glass dome with a grumpy robot face with two big eyes and heavy brows, a stubby cannon under its belly, hit by the beam with a burst of sparks. Keep the very top quarter fairly calm and dark (the title is added there later). Style: bold hand-inked comic game key art, thick black ink outlines, halftone shading, flat punchy colours (sulfur yellow, teal, rust orange, cream) against a dark storm-blue sky with huge lightning bolts over a city of power pylons. Very high contrast, the hero is by far the brightest thing. Full-bleed painting, NO text, NO letters, NO logo, NO frame, NO border, NO UI.'
  },
  { id: 'cover-square', prompt: "Paint ONE SQUARE 1:1 picture, game cover key art. In the lower left, huge and close to the viewer, the HERO: a round ball of living lightning with NO arms and NO legs, cream-white core shading to a sulfur-yellow rim, a thick black ink outline, TWO BIG round teal eyes with white highlights, a fierce excited grin, crackling lightning arcs around him, firing a thick white-yellow lightning beam diagonally up to the right. In the upper right, the VILLAIN: a cute but angry flying-saucer robot boss like a toy UFO, a wide teal disk hull with cream trim and round sulfur-yellow lights, a glass dome with a grumpy robot face with two big eyes and heavy brows, a stubby cannon under its belly, hit by the beam with a burst of sparks. Keep the bottom right corner and the top left corner calm and dark (the title is added later). Style: bold hand-inked comic game key art, thick black ink outlines, halftone shading, flat punchy colours (sulfur yellow, teal, rust orange, cream) against a dark storm-blue sky with huge lightning bolts over a city of power pylons. Very high contrast, the hero is by far the brightest thing. Full-bleed painting, NO text, NO letters, NO logo, NO frame, NO border, NO UI." },
  {
    id: 'flight', grid: { cols: 3, rows: 1 },
    prompt: sheet({
      intro: 'a CUT-OUT ANIMATION PARTS sheet: 3 separate FLIGHT GEAR pieces for cute robot bosses (the game attaches them itself, like a paper puppet)',
      cols: 3, rows: 1,
      cells: [
        'ROCKET JETPACK: one big chunky toy rocket backpack seen from the side: TWO fat rust-orange rocket boosters side by side with cream nose caps and sulfur-yellow bands, joined by a storm-slate harness plate with rivets, a wide dark round nozzle at the BOTTOM of each booster. Upright. NO flames, NO robot wearing it.',
        'BEETLE WING: ONE single long rounded insect wing on its own, translucent pale teal with thick dark veins and a thick black ink outline, a round bolt at its LEFT-bottom end, spreading up and to the RIGHT.',
        'BOOSTER FLAME: one single rocket exhaust flame pointing straight DOWN: an opaque long teardrop, cream-white core, then teal, then sulfur-yellow edge, thick black ink outline. Much taller than wide.'
      ],
      consistency: 'CUTE, NOT REALISTIC: chunky toy proportions, smooth glossy plating, thick black ink outline, halftone shading, rust-orange, teal, cream, sulfur yellow and storm slate, matching a cute 16-bit action-platformer boss cast. Each piece drawn ALONE, fully separate, never assembled. NO motion lines, NO shadow, NO ground.',
      scale: 'SIZE: each piece fills about 75% of its cell height.'
    })
  },
  {
    id: 'weapon-icons', grid: { cols: 4, rows: 1 },
    prompt: sheet({
      intro: 'a sheet of 4 GAME UI WEAPON ICONS for a cute action platformer, each a single bold emblem that reads at 32 pixels',
      cols: 4, rows: 1,
      cells: [
        'VOLT BUSTER ICON: a round glowing orb of lightning, cream core with a sulfur-yellow rim, with one short fat lightning bolt shooting out of it to the RIGHT.',
        'ARC MORTAR ICON: one fat round bomb shell, rust orange with a cream band and a sulfur-yellow electric spark crackling on its fuse, tilted up to the right.',
        'STORM FEATHER ICON: one single big sharp feather like a throwing dart, teal with cream tip and a white quill, angled up to the right, one tiny spark.',
        'BOOMER COIL ICON: a curved boomerang made of a coiled spring wire, lilac purple and cream, with two small round sulfur caps at its ends.'
      ],
      consistency: 'All 4 icons share one hand: chunky, simple, very thick black ink outline, flat colours with a little halftone shading, centred, same visual size. Each icon drawn ALONE. NO frame, NO circle background, NO badge, NO text, NO shadow.',
      scale: 'SIZE: each icon fills about 75% of its cell.'
    })
  },
  // art-todo 4b (2026-12-02): the hero's attack effects and the small in-world signs that were still canvas strokes
  {
    id: 'hero-fx', grid: { cols: 4, rows: 2 },
    prompt: sheet({
      intro: 'a sheet of 8 GAME EFFECT AND SIGN SPRITES for a cute action platformer, each a single bold drawing',
      cols: 4, rows: 2,
      cells: [
        'BEAM MUZZLE FLARE: a round, crackling burst of lightning where a laser beam leaves its gun: a white-hot round core, a ring of short jagged sulfur-yellow spikes all around it, a few tiny sparks. Round and compact.',
        'BEAM IMPACT SPLASH: a beam of lightning hitting a wall that is to the RIGHT: a jagged splash fanning out up, down and back to the LEFT, white-hot centre on the right side, sulfur-yellow forks, small flying chips. Flat on its right side where the wall is.',
        'TAP WAVE RING: ONE thin perfect circle drawn as a ring of crackling sulfur-yellow lightning with a white inner lip and a black ink contour, like a shockwave seen flat on. The INSIDE of the ring is plain background (nothing drawn inside it). The ring line is thin: about one twelfth of the circle\'s width.',
        'BIG WAVE RING: ONE perfect circle drawn as a ring of crackling teal lightning with a white inner lip and a black ink contour, a bit thicker than the yellow ring. The INSIDE of the ring is plain background (nothing drawn inside it).',
        'PRESSURE DIAL FACE: a round dial seen flat on: a thick dark teal ring track with a black ink contour, and EIGHT short stubby triangular spikes evenly spaced around the OUTSIDE of the ring, pointing outward, dark teal. The INSIDE of the ring is plain background. No needle, no numbers.',
        'BOSS POINTER ARROW: one chunky arrowhead pointing to the RIGHT, rust orange with a cream highlight and a tiny sulfur lightning bolt on it, very thick black ink outline, like a warning sign that says "the boss is that way".',
        'PADLOCK: one chunky closed padlock seen from the front: a rust-red body with rivets and a dark keyhole, a thick steel-grey shackle on top, thick black ink outline.',
        'SCORCH MARK: a burnt splat seen flat on a wall: a jagged star of black soot and charred dark brown, with a few small glowing orange embers in its centre. Irregular, flat, no depth.'
      ],
      consistency: 'All 8 share one hand: Storm Ink comic style, chunky shapes, very thick black ink outline, bold flat colours with a little halftone shading, centred, the same visual weight. Each drawing ALONE. NO frame, NO background shape, NO text, NO shadow.',
      scale: 'SIZE: each drawing fills about 75% of its cell (the rings and the dial: about 85%, perfectly round).'
    })
  },
  {
    id: 'fx-strips', grid: { cols: 1, rows: 4 },
    prompt: sheet({
      intro: 'a sheet of 4 LONG HORIZONTAL STRIPS for a cute action platformer, each one band that runs the FULL WIDTH of the image so the game can tile it end to end',
      cols: 1, rows: 4,
      cells: [
        'HERO BEAM BODY, FRAME A: a thick horizontal band of lightning running edge to edge: a white-hot cream core along its middle, sulfur-yellow and amber edges, jagged little forks crawling along its top and bottom edges, a black ink contour along the top and bottom. Its LEFT and RIGHT ends are cut off flat at the image edges. Same thickness all the way along.',
        'HERO BEAM BODY, FRAME B: the SAME band as frame A, same colours, thickness and position, but its forks and core flicker in different places (the next frame of the same beam). Ends cut off flat at the image edges.',
        'ENEMY LASER BODY: a thick horizontal band of an enemy laser running edge to edge: a pale cream-pink core, hot red and rust-orange edges, a black ink contour along the top and bottom, a few small sparks. Ends cut off flat at the image edges. Same thickness all along.',
        'HEALTH BAR FRAME: one long, thin, empty bar frame running edge to edge: a dark slate inner groove (EMPTY, dark, no fill), a riveted steel rim with a thick black ink contour. Its LEFT and RIGHT ends cut off flat at the image edges.'
      ],
      consistency: 'All 4 strips share one hand: Storm Ink comic style, thick black ink contours, flat colours with a little halftone shading. Each strip is centred vertically in its row and fills about 45% of the row\'s height. Plain magenta between the strips. NO frame, NO text.',
      scale: 'SIZE: every strip runs the full width of the image, edge to edge, and is about 45% of its row\'s height.'
    })
  },
  {
    id: 'world-pieces', grid: { cols: 4, rows: 2 },
    prompt: sheet({
      intro: 'a sheet of 8 GAME PROPS AND MARKERS for a cute action platformer, each a single bold drawing',
      cols: 4, rows: 2,
      cells: [
        'STEEL VAULT CELL: a squat riveted steel box seen square from the front, storm-slate plates with heavy bolts at the corners, one narrow horizontal slit in its front glowing teal, as if something powered is locked inside.',
        'STEEL VAULT CELL, BLOWN OPEN: the SAME box, same size and position, its front plate cracked and bent outward, the slit torn wide open, teal sparks spilling out.',
        'POWERED FLOOR, SWITCHED OFF: a long flat metal floor slab seen square from the side, dull grey-slate and unlit, faint dark yellow hazard ticks along its top edge, a thick black ink outline. Long and thin: about five times as wide as it is tall.',
        'ARMOR PIP, FULL: one slanted parallelogram plate (leaning right), bright sulfur yellow with a cream highlight stripe across its top, thick black ink outline. Small and simple, about twice as wide as tall.',
        'ARMOR PIP, EMPTY: the SAME slanted parallelogram plate, same size, but empty: dark slate inside, a thin cream rim, thick black ink outline.',
        'WIND RIBBON: a TALL vertical column of curling teal and white wind ribbons rising straight up, like an updraft, its TOP and BOTTOM ends cut off flat at the cell edges so it can be tiled upward. About a third as wide as it is tall.',
        'LOCK-ON RETICLE: a targeting marker seen flat on: four thick teal corner brackets around an empty square centre, a small lightning spark at each corner, thick black ink outline. The centre is plain background.',
        'SMOKE PUFF: one round billowing puff of dark slate smoke with a lighter grey top and a thick black ink outline, solid and opaque, like comic smoke.'
      ],
      consistency: 'All 8 share one hand: Storm Ink comic style, chunky shapes, very thick black ink outline, bold flat colours with a little halftone shading, centred, the same visual weight. Each drawing ALONE. NO frame, NO background shape, NO text, NO shadow.',
      scale: 'SIZE: each drawing fills about 75% of its cell (the wind ribbon runs the full cell height).'
    })
  },
  // the touch buttons and the level-select button (owner, 2026-12-02): an icon that says SUPER CLEARLY what each one does. Each
  // icon takes its button's colour (beam gold, burst teal, dash cream, jump sky blue). Row 2: what the same buttons turn into
  // aboard the robot (punch, eject) and the airship (rise).
  {
    id: 'control-icons', grid: { cols: 4, rows: 2 },
    prompt: sheet({
      intro: 'a sheet of 8 GAME UI CONTROL ICONS for a cute action platformer: each one shows at a glance, with no words, WHAT ITS BUTTON DOES, and still reads at 32 pixels',
      cols: 4, rows: 2,
      cells: [
        'LEVEL SELECT ICON (open the stage map): a small folded paper STAGE MAP seen flat from straight above, warm cream paper with slate ink, a bold dotted trail winding across it from left to right linking three fat round stage stops (two filled sulfur yellow, one empty) and ending at a red diamond boss marker with a tiny pennant flag on it.',
        'BEAM ICON (fire the charged shot): a small round lightning orb at the LEFT firing ONE huge, thick, straight horizontal lightning beam that blasts to the RIGHT across the whole cell, white-hot core and sulfur-yellow edges, the far end bursting into a jagged splash. Unmistakably a big laser shot going right.',
        'BURST ICON (discharge all around): a lightning orb in the exact centre with a bold teal shockwave RING around it and 8 short, jagged teal-and-white bolts radiating outward evenly in ALL directions, like a star. Unmistakably a blast that hits everything around.',
        'DASH ICON (dash sideways): a lightning orb rushing to the RIGHT, three long horizontal cream speed streaks trailing behind it to the left, and one big bold cream double-chevron arrow pointing RIGHT in front of it. Unmistakably a fast sideways dash.',
        'JUMP ICON (jump): one big, fat, bold UP arrow in sky blue with a thick ink outline, and under it a small lightning orb springing up off a short ground line with two little dust puffs. Unmistakably jumping up.',
        'PUNCH ICON (punch, in the robot suit): a big chunky robot fist of rust-orange metal plates with cream knuckles, punching to the RIGHT, three bold impact lines and a small jagged starburst at the knuckles.',
        'EJECT ICON (leave the robot suit): a robot cockpit hatch at the bottom, its rust-orange lid flung open, the lightning orb popping straight UP out of it, with one bold cream UP arrow above the orb.',
        'RISE ICON (climb in the air, on the airship): two stacked, fat, sky-blue UPWARD chevrons above three curved white wind gust lines, like air lifting something up.'
      ],
      consistency: 'All 8 icons share one hand: chunky, simple, very thick black ink outline, bold flat colours with a little halftone shading, centred, the same visual size and weight, each built from ONE clear idea. Each icon drawn ALONE. NO frame, NO circle or hexagon background, NO badge, NO button shape, NO text, NO shadow.',
      scale: 'SIZE: each icon fills about 75% of its cell.'
    })
  },
  // playtest-flaws (3 Dec 2026, the owner): the lesson's countdown ring, its skip button (a frame of its own, not the usual
  // button) with its own icon, a straight arrow for every pointer, and the charged field's emitter rail
  {
    id: 'lesson-ui', grid: { cols: 3, rows: 2 },
    prompt: sheet({
      intro: 'a sheet of 6 GAME UI AND EFFECT SPRITES for the tutorial overlay of a cute action platformer, each a single bold drawing',
      cols: 3, rows: 2,
      cells: [
        'COUNTDOWN RING, EMPTY: ONE perfect circle drawn as a thick ring track of dark slate-blue riveted metal with a thick black ink contour on its outer and inner edge, like an empty gauge. The INSIDE of the ring is plain background (nothing drawn inside it). The ring band is about one sixth of the width of the circle.',
        'COUNTDOWN RING, LIT: the SAME ring, exactly the same size, thickness and contour, but its whole track is filled with glowing sulfur-yellow electric energy: a white-hot thin inner line, tiny crackling sparks along it. The INSIDE of the ring is plain background.',
        'STRAIGHT POINTER ARROW: one chunky straight arrow lying flat and pointing to the RIGHT: a thick cream shaft with a sulfur-yellow edge and a big bold triangular head on the RIGHT end, a very thick black ink outline, a little halftone shading. About three times as long as it is tall.',
        'SKIP BUTTON PLATE: a small SQUARE button plate with softly rounded corners, NOT a hexagon and NOT a metal tech plate: a chunky sulfur-yellow enamel badge with a thick black ink outline, a dark ink-blue square inset in its middle (plain, EMPTY: the icon is drawn separately), and four small rivets in its corners. Seen square on.',
        'SKIP ICON: a fast-forward symbol: two fat right-pointing triangles side by side and a fat vertical bar right after them, cream white with a thin sulfur-yellow rim light, thick black ink outline. Nothing else.',
        'CHARGED-FIELD EMITTER RAIL: one long thin horizontal metal rail lying flat, dark slate-blue with a thick black ink outline, a row of small glowing cyan-white electric diodes along its length, short crackling cyan sparks rising from its top edge. About eight times as long as it is tall.'
      ],
      consistency: 'All 6 share one hand: Storm Ink comic style, chunky shapes, very thick black ink outline, bold flat colours with a little halftone shading, centred, the same visual weight. Each drawing ALONE. NO frame, NO background shape, NO text, NO shadow.',
      scale: 'SIZE: each drawing fills about 75% of its cell (the two rings: about 85%, perfectly round and exactly the same size; the arrow and the rail: about 85% of the cell width).'
    })
  },
  // the touch jump coach (owner, 3 Dec 2026: "paint this flick up joypad helper with a moving thumb stick image"): the stick's base,
  // its knob and the up arrow as THREE separate pieces, so the game moves the knob up inside the base itself (a moving part is
  // never baked into its socket) and pulses the arrow above it
  {
    id: 'stick-ui', grid: { cols: 3, rows: 1 },
    prompt: sheet({
      intro: 'a sheet of 3 simple GAME UI ICONS that together make ONE on-screen ANALOG JOYSTICK control for a cute mobile platformer game, each piece drawn on its own',
      cols: 3, rows: 1,
      cells: [
        'JOYSTICK BASE (a round control pad, seen straight from above): ONE perfect circle: a wide dark ink-blue round dish with a raised rim of slate-blue riveted metal, a thick black ink contour, a thin cyan glowing line just inside the rim, and a small cyan up-pointing notch on the rim at the very TOP (where the stick is pushed to jump). The middle of the dish is plain dark ink-blue and EMPTY: the knob is drawn separately.',
        'JOYSTICK KNOB (the round cap that moves, seen straight from above): ONE perfect round knob about HALF as wide as the base: a glossy sky-blue domed cap with a bright cyan-white highlight on its upper-left, a ring of small grip ridges around its edge, a thick black ink outline. Nothing around it.',
        'UP ARROW (flick up to jump): one big, fat, bold arrow pointing straight UP: a sulfur-yellow head and short shaft with a cream highlight edge, a very thick black ink outline, two small motion lines under its tail. About as tall as it is wide.'
      ],
      consistency: 'All 3 share one hand: Storm Ink comic style, chunky shapes, very thick black ink outline, bold flat colours with a little halftone shading, centred, the same visual weight. Each piece ALONE. NO frame, NO background shape, NO text, NO shadow.',
      scale: 'SIZE: the base fills about 85% of its cell and is perfectly round; the knob is exactly half the width of the base and perfectly round; the arrow fills about 70% of its cell.'
    })
  },
  {
    id: 'hero-v1', grid: { cols: 2, rows: 2 },
    prompt: sheet({
      intro: 'a sprite sheet of the HERO, VOLT, a CUTE yet very ELECTRIC ball of living lightning, design "PLASMA GLOBE", in 4 power states',
      cols: 2, rows: 2,
      cells: [
        'VOLT, NORMAL: a round glass-like orb of plasma: a bright cream core, and many thin sulfur and teal lightning filaments reaching from the core to the rim like a plasma globe, tiny sparks dancing just outside the thick black ink outline. Warm, friendly, toy-like and cute, but unmistakably made of electricity. NO face, NO eyes, NO mouth.',
        'VOLT, DRAINED: the SAME ball and design, same outline and same structure, but all light drained to pale grey and slate grey, dull and almost dead. NO face.',
        'VOLT, OVERCHARGED: the SAME ball and design, now blazing white-gold and much more crackling, with extra bright sparks. NO face.',
        'VOLT, HIT: the SAME ball and design, flashing near-white with rust-red accents, the outline slightly jagged as if shaken. NO face.'
      ],
      consistency: 'All 4 drawings are ONE character: exactly the same circle size, outline weight and design; only colours and glow change. Storm Ink hand-inked comic style: thick black ink outline, halftone shading used SPARINGLY and evenly. THIS BALL WILL ROTATE IN THE GAME, so it must be lit EVENLY all round: NO highlight spot, NO one-sided shading, NO shadow under it, NO legs, arms, ears or tail, NO face (the game draws the face on top). Flat 2D.',
      scale: 'SIZE: each ball fills about 70% of its cell height, all four exactly the same size.'
    })
  },
  {
    id: 'hero-v2', grid: { cols: 2, rows: 2 },
    prompt: sheet({
      intro: 'a sprite sheet of the HERO, VOLT, a CUTE yet very ELECTRIC ball of living lightning, design "SPARK FLUFF", in 4 power states',
      cols: 2, rows: 2,
      cells: [
        'VOLT, NORMAL: a round fluffy ball of static: the rim is a ring of many short chunky zigzag lightning tufts all around (like a cute dandelion puff made of tiny bolts), cream core, sulfur-yellow tufts, thick black ink outline around the whole shape. Warm, friendly, toy-like and cute, but unmistakably made of electricity. NO face, NO eyes, NO mouth.',
        'VOLT, DRAINED: the SAME ball and design, same outline and same structure, but all light drained to pale grey and slate grey, dull and almost dead. NO face.',
        'VOLT, OVERCHARGED: the SAME ball and design, now blazing white-gold and much more crackling, with extra bright sparks. NO face.',
        'VOLT, HIT: the SAME ball and design, flashing near-white with rust-red accents, the outline slightly jagged as if shaken. NO face.'
      ],
      consistency: 'All 4 drawings are ONE character: exactly the same circle size, outline weight and design; only colours and glow change. Storm Ink hand-inked comic style: thick black ink outline, halftone shading used SPARINGLY and evenly. THIS BALL WILL ROTATE IN THE GAME, so it must be lit EVENLY all round: NO highlight spot, NO one-sided shading, NO shadow under it, NO legs, arms, ears or tail, NO face (the game draws the face on top). Flat 2D.',
      scale: 'SIZE: each ball fills about 70% of its cell height, all four exactly the same size.'
    })
  },
  {
    id: 'hero-v3', grid: { cols: 2, rows: 2 },
    prompt: sheet({
      intro: 'a sprite sheet of the HERO, VOLT, a CUTE yet very ELECTRIC ball of living lightning, design "SWIRL BOLT", in 4 power states',
      cols: 2, rows: 2,
      cells: [
        'VOLT, NORMAL: a round ball with ONE thick spiral lightning bolt swirling from the centre out to the rim like a cute galaxy swirl, cream core, sulfur and teal swirl, a few tiny sparks, thick black ink outline. Warm, friendly, toy-like and cute, but unmistakably made of electricity. NO face, NO eyes, NO mouth.',
        'VOLT, DRAINED: the SAME ball and design, same outline and same structure, but all light drained to pale grey and slate grey, dull and almost dead. NO face.',
        'VOLT, OVERCHARGED: the SAME ball and design, now blazing white-gold and much more crackling, with extra bright sparks. NO face.',
        'VOLT, HIT: the SAME ball and design, flashing near-white with rust-red accents, the outline slightly jagged as if shaken. NO face.'
      ],
      consistency: 'All 4 drawings are ONE character: exactly the same circle size, outline weight and design; only colours and glow change. Storm Ink hand-inked comic style: thick black ink outline, halftone shading used SPARINGLY and evenly. THIS BALL WILL ROTATE IN THE GAME, so it must be lit EVENLY all round: NO highlight spot, NO one-sided shading, NO shadow under it, NO legs, arms, ears or tail, NO face (the game draws the face on top). Flat 2D.',
      scale: 'SIZE: each ball fills about 70% of its cell height, all four exactly the same size.'
    })
  },
  {
    id: 'hero-v4', grid: { cols: 2, rows: 2 },
    prompt: sheet({
      intro: 'a sprite sheet of the HERO, VOLT, a CUTE yet very ELECTRIC ball of living lightning, design "TEAL CROWN", in 4 power states',
      cols: 2, rows: 2,
      cells: [
        'VOLT, NORMAL: a round ball with a cream-white core, a sulfur-yellow ring and an outer ring of SHORT teal electric arcs jumping off the surface all around (chunky, cute, evenly spaced), thick black ink outline. Warm, friendly, toy-like and cute, but unmistakably made of electricity. NO face, NO eyes, NO mouth.',
        'VOLT, DRAINED: the SAME ball and design, same outline and same structure, but all light drained to pale grey and slate grey, dull and almost dead. NO face.',
        'VOLT, OVERCHARGED: the SAME ball and design, now blazing white-gold and much more crackling, with extra bright sparks. NO face.',
        'VOLT, HIT: the SAME ball and design, flashing near-white with rust-red accents, the outline slightly jagged as if shaken. NO face.'
      ],
      consistency: 'All 4 drawings are ONE character: exactly the same circle size, outline weight and design; only colours and glow change. Storm Ink hand-inked comic style: thick black ink outline, halftone shading used SPARINGLY and evenly. THIS BALL WILL ROTATE IN THE GAME, so it must be lit EVENLY all round: NO highlight spot, NO one-sided shading, NO shadow under it, NO legs, arms, ears or tail, NO face (the game draws the face on top). Flat 2D.',
      scale: 'SIZE: each ball fills about 70% of its cell height, all four exactly the same size.'
    })
  },
  {
    id: 'hero-v5', grid: { cols: 2, rows: 2 },
    prompt: sheet({
      intro: 'a sprite sheet of the HERO, VOLT, a CUTE yet very ELECTRIC ball of living lightning, design "BOLT COIL", in 4 power states',
      cols: 2, rows: 2,
      cells: [
        'VOLT, NORMAL: a round ball made of a coiled glowing wire: concentric loops of sulfur-yellow lightning wrapped around a bright cream core like a tesla coil ball, a ring of tiny round teal sparks orbiting just outside, thick black ink outline. Warm, friendly, toy-like and cute, but unmistakably made of electricity. NO face, NO eyes, NO mouth.',
        'VOLT, DRAINED: the SAME ball and design, same outline and same structure, but all light drained to pale grey and slate grey, dull and almost dead. NO face.',
        'VOLT, OVERCHARGED: the SAME ball and design, now blazing white-gold and much more crackling, with extra bright sparks. NO face.',
        'VOLT, HIT: the SAME ball and design, flashing near-white with rust-red accents, the outline slightly jagged as if shaken. NO face.'
      ],
      consistency: 'All 4 drawings are ONE character: exactly the same circle size, outline weight and design; only colours and glow change. Storm Ink hand-inked comic style: thick black ink outline, halftone shading used SPARINGLY and evenly. THIS BALL WILL ROTATE IN THE GAME, so it must be lit EVENLY all round: NO highlight spot, NO one-sided shading, NO shadow under it, NO legs, arms, ears or tail, NO face (the game draws the face on top). Flat 2D.',
      scale: 'SIZE: each ball fills about 70% of its cell height, all four exactly the same size.'
    })
  },
  { id: 'par-storm', prompt: parallax('a ruined storm-struck city skyline: stacked factory blocks, chimneys, water towers, a few pylons and sagging cables, broken roofs.') },
  { id: 'par-conductor', prompt: parallax('a power-plant yard: rows of transformers, insulator stacks, cooling stacks and gantries, pipework and thick cables between pylons.') },
  { id: 'par-threshold', prompt: parallax('a ridge of tall lattice high-voltage pylons of different heights marching sideways, cables looping between them, low rocky hills at the bottom.') },
  { id: 'par-vault', prompt: parallax('the inside of a sealed vault: riveted steel pillars and wall panels of different heights, conduit bundles, caged lamps hanging low, round bulkhead doors.') },
  { id: 'par-sky', prompt: parallax('towering stormy cloud banks like a mountain range of anvil clouds with wind-torn edges, a few broken pylon tips poking out of them.') },
  { id: 'par-bastion', prompt: parallax('a fortress wall line: crenellated armoured walls, tall shield-relay towers with teal beacon rings, cable banners and searchlight posts.') },
  { id: 'par-reactor', prompt: parallax('reactor pipework and catwalk silhouettes: big coolant pipes, vertical stacks, gantry walkways with railings, valve wheels, steam wisps.') },
  { id: 'par-throne', prompt: parallax('a gothic machine-cathedral: tall pointed pillars of cables and gears, arches, hanging chains and a few hanging lamps, rubble at the bottom.') },
  {
    id: 'hero-fluff', grid: { cols: 2, rows: 2 },
    prompt: sheet({
      intro: 'a sprite sheet of the HERO, VOLT, a CUTE round ball of static-electric fluff, in 4 power states',
      cols: 2, rows: 2,
      cells: [
        'VOLT, NORMAL: a perfectly round, soft, fluffy ball like a dandelion puff or a pom-pom: a bright cream-white fluffy core and a ring of many short soft fluffy fur tufts around the rim in warm sulfur-yellow, a thin black ink outline following the fluffy silhouette. It is ONLY fluff: NO lightning bolts, NO sparks, NO zigzags anywhere (the game animates the lightning separately). NO face, NO eyes, NO mouth.',
        'VOLT, DRAINED: the SAME fluffy ball, same silhouette and tufts, but all colour drained to pale grey and slate grey, limp and dull. NO lightning, NO face.',
        'VOLT, OVERCHARGED: the SAME fluffy ball, same silhouette, now blazing white-gold, the tufts standing up a little more, brighter and puffier. NO lightning, NO face.',
        'VOLT, HIT: the SAME fluffy ball, same silhouette, flashing near-white with rust-red tinted tuft tips, the tufts blown slightly flatter on one side. NO lightning, NO face.'
      ],
      consistency: 'All 4 drawings are ONE character: exactly the same circle size and fluffy silhouette; only colours and puffiness change. Storm Ink hand-inked comic style, warm and cuddly. THIS BALL WILL ROTATE IN THE GAME: lit EVENLY all round, NO highlight spot, NO one-sided shading, NO shadow under it, NO legs, arms, ears or tail, NO face, and absolutely NO lightning bolts or zigzag shapes: only soft fluff. Flat 2D.',
      scale: 'SIZE: each ball fills about 70% of its cell height, all four exactly the same size.'
    })
  },
  {
    // the ride-in robot (roadmap #1): a cut-out rig the game moves itself, plus the signpost that explains it
    id: 'rig-mech', grid: { cols: 2, rows: 2 },
    prompt: sheet({
      intro: 'a CUT-OUT ANIMATION PARTS sheet for ONE friendly RIDE-IN ROBOT SUIT (an empty walking exoskeleton the small round hero hops into and drives, in the spirit of the ride armour of 16-bit action platformers), three separate pieces, plus one signpost',
      cols: 2, rows: 2,
      cells: [
        'ROBOT SUIT TORSO: a big chunky rounded walking-machine torso seen from the side, facing RIGHT: sulfur-yellow armour plating with teal panels and cream trim, broad round shoulders, a round hip bolt underneath, a short exhaust pipe at the back. In its MIDDLE a LARGE ROUND OPEN COCKPIT: a perfectly circular dark navy hole with a thick cream rim, completely EMPTY, big enough to be about half the torso height: the hero will sit in it. NO head, NO face, NO eyes, NO pilot, NO arms, NO legs.',
        'ROBOT SUIT ARM: ONE single powerful arm on its own, held horizontal and pointing exactly RIGHT: a round shoulder bolt at the LEFT end, a short thick teal upper arm, then a GIANT sulfur-yellow boxing fist with big rounded knuckles and cream bands at the RIGHT end. The fist is as thick as the whole arm is long divided by two. Just the one arm.',
        'ROBOT SUIT LEG: ONE single short sturdy leg standing vertical: a round hip bolt at the TOP, a thick teal shin with a cream piston, and a very big flat rust-orange boot at the BOTTOM pointing RIGHT. Just the one leg.',
        'HOP-IN SIGNPOST: a short riveted steel post carrying a squared board with a thick cream rim and a dark navy face. On the face, painted with NO letters: a small round fluffy yellow ball on the left with a bold curved sulfur-yellow arrow hopping from it into the round open cockpit of a little yellow robot suit on the right. The foot of the post is at the very bottom of the drawing.'
      ],
      consistency: 'CUTE, NOT REALISTIC: chunky rounded toy-like proportions, smooth glossy plating with few panel lines, never grim or military: a heroic, friendly machine that is clearly NOT an enemy (no face at all). All drawings share one hand with the game: thick black ink outlines, halftone shading, sulfur-yellow, teal, cream and rust-orange. Each piece is drawn ALONE, fully separate, never assembled; joints are round bolts so pieces can turn around them. NO motion lines, NO shadow on the ground.',
      scale: 'SIZE: the torso fills about 85% of its cell height; the arm about 80% of its cell width; the leg about 75% of its cell height; the signpost about 85% of its cell height.'
    })
  },
  {
    id: 'mech-gate', grid: { cols: 2, rows: 1 },
    prompt: sheet({
      intro: 'a sheet of two states of ONE tall STEEL BARRICADE that blocks a corridor in a platformer level and can only be punched down by a robot fist',
      cols: 2, rows: 1,
      cells: [
        'STEEL BARRICADE, WHOLE: one tall narrow solid slab of heavy riveted steel, about FOUR AND A HALF times as tall as it is wide, seen square from the front: dark blue-grey plates, thick rivets, two broad diagonal sulfur-yellow and black hazard-stripe bands (one near the top, one near the bottom), and in its middle a round cream badge carrying a PICTURE of a clenched black fist, seen from the front, knuckles up (a drawn icon only: never any letters or words). Flat top and bottom ends, thick black ink outline.',
        'STEEL BARRICADE, DENTED: the SAME barricade, same size and shape, after one hard punch: a deep fist-shaped dent in the middle with cracks radiating from it, plates buckled, a few rivets popped, the stripes bent.'
      ],
      consistency: 'Both drawings are the SAME object at exactly the same size, only the damage differs. One hand with the game: thick black ink outlines, halftone shading, storm-slate blue, cream, sulfur-yellow. NO shadow, NO debris flying around, NO ground.',
      scale: 'SIZE: each barricade fills about 90% of its cell height.'
    })
  },
  {
    id: 'rig-flyers', grid: { cols: 4, rows: 2 },
    prompt: sheet({
      intro: 'a CUT-OUT ANIMATION PARTS sheet for three new CUTE flying enemy robots (each split into separate pieces the game moves itself, like a paper puppet)',
      cols: 4, rows: 2,
      cells: [
        'BOMBER BODY: a round chubby little flying bomber robot like a toy blimp, teal belly and rust-orange back, TWO BIG round eyes under a cream pilot cap, an open round hatch underneath, a short mast on top. Side view facing RIGHT. NO propeller, NO bomb.',
        'BOMBER PROPELLER: one flat two-bladed propeller seen from the side, perfectly horizontal, rust-orange blades with cream tips and a hub in the middle. Much wider than tall.',
        'BOMB: one small round cartoon bomb, dark navy ball with a cream band and a short fuse with a sulfur spark on top.',
        'SWARM BUG: one tiny round robot gnat, rust-orange body, one big cream eye, a little sulfur stinger at the back. Side view facing RIGHT. NO wings.',
        'SWARM WING: one single small rounded insect wing of teal metal with a cream edge, pointing up, a round bolt at its bottom.',
        'HATCHLING BODY: a very small round chubby robot chick like a baby toy eagle, rust-orange with a cream belly, a tiny yellow beak, TWO BIG cheeky eyes. Side view facing RIGHT. NO wings.',
        'HATCHLING WING: one single tiny rounded teal wing with a cream tip, spread up and back to the LEFT, a round bolt at its right-bottom end.',
        'BOMB BLAST: one round cartoon explosion burst, sulfur-yellow and rust-orange spikes with a white-hot centre and a thick black ink outline.'
      ],
      consistency: 'CUTE, NOT REALISTIC: chunky rounded toy-like proportions, big round expressive eyes, smooth glossy plating with few panel lines: friendly-mischievous 16-bit action-platformer enemy robots, never grim or military. All drawings share one hand: the same thick black ink outline, the same halftone shading, the same rust-orange, teal and cream colours with sulfur-yellow accents. Each piece is drawn ALONE, fully separate, never assembled; joints are round bolts so pieces can turn around them. NO motion lines, NO muzzle flash, NO shadow on the ground.',
      scale: 'SIZE: each piece fills about 65% of its cell; the gnat, the hatchling and the bomb are small pieces.'
    })
  },

  {
    id: 'rig-brute', grid: { cols: 2, rows: 2 },
    prompt: sheet({
      intro: 'a CUT-OUT ANIMATION PARTS sheet for ONE big CUTE-but-grumpy mini-boss, a scrapyard foreman robot, plus one wrecked robot suit',
      cols: 2, rows: 2,
      cells: [
        'FOREMAN BODY: a big round heavy robot torso-and-head like a toy digger, rust-orange armour with cream hazard trim, a sulfur-yellow hard hat, TWO BIG grumpy eyes with heavy brows, a round shoulder bolt and a round hip bolt. Side view facing RIGHT. NO arms, NO legs.',
        'FOREMAN ARM: ONE single thick arm hanging straight DOWN: a round shoulder bolt at the TOP, a huge teal wrecking-claw hand at the BOTTOM. Just the one arm.',
        'FOREMAN LEG: ONE single short very thick leg standing vertical: a round hip bolt at the TOP, a wide flat dark boot pointing right at the BOTTOM. Just the one leg.',
        'WRECKED ROBOT SUIT: the same friendly sulfur-yellow and teal ride-in robot suit seen from the side facing RIGHT, BROKEN and powerless: slumped down on bent legs, arms hanging limp to the ground, cracked armour plates, scorch marks, a dent, loose cables sticking out, its round cockpit empty and dark with a cracked rim, a small puff of grey smoke on top. All parts attached in one drawing.'
      ],
      consistency: 'CUTE, NOT REALISTIC: chunky rounded toy-like proportions, big round expressive eyes, smooth glossy plating with few panel lines: friendly-mischievous 16-bit action-platformer enemy robots, never grim or military. All drawings share one hand: the same thick black ink outline, the same halftone shading, the same rust-orange, teal and cream colours with sulfur-yellow accents. Each piece is drawn ALONE, fully separate, never assembled; joints are round bolts so pieces can turn around them. NO motion lines, NO muzzle flash, NO shadow on the ground.',
      scale: 'SIZE: each drawing fills about 80% of its cell.'
    })
  },

  {
    id: 'pitch-a', grid: { cols: 4, rows: 2 },
    prompt: sheet({
      intro: 'a CONCEPT sheet of 8 different new enemy ideas for the game, one complete creature per drawing',
      cols: 4, rows: 2,
      cells: [
        'MAGNET MOLE: a round mole robot half out of the ground with a big horseshoe magnet on its head.',
        'MIRROR DRONE: a floating robot holding a round polished mirror shield in front of itself.',
        'VOLT LEECH: a chubby leech robot with a round sucker mouth and a glowing belly tank.',
        'CAPACITOR JELLY: a floating jellyfish robot whose dome is a glass capacitor with sulfur charge inside.',
        'FUSE RUNNER: a little running barrel robot with a lit fuse on its head and a panicked face.',
        'SHUTTER SNAIL: a snail robot with a roll-down steel shutter shell, peeking out shyly.',
        'CABLE SPIDER: a round spider robot with cable legs, firing a plug on a cord.',
        'POLARITY TWINS: two small round robots, one with a plus badge and one with a minus badge, joined by a crackling arc.'
      ],
      consistency: 'CUTE, NOT REALISTIC: chunky rounded toy-like proportions, big round expressive eyes, smooth glossy plating with few panel lines: friendly-mischievous 16-bit action-platformer enemy robots, never grim or military. All drawings share one hand: the same thick black ink outline, the same halftone shading, the same rust-orange, teal and cream colours with sulfur-yellow accents. Each piece is drawn ALONE, fully separate, never assembled; joints are round bolts so pieces can turn around them. NO motion lines, NO muzzle flash, NO shadow on the ground.',
      scale: 'SIZE: each creature fills about 75% of its cell.'
    })
  },

  {
    id: 'pitch-b', grid: { cols: 4, rows: 2 },
    prompt: sheet({
      intro: 'a CONCEPT sheet of 8 drawings of new enemy ideas for the game, one complete creature per drawing',
      cols: 4, rows: 2,
      cells: [
        'PUMP CLOUD: a floating cloud-shaped robot with a hand pump, dripping raindrops.',
        'THIEF MAGPIE: a robot magpie flying off with a glowing capsule in its beak.',
        'PISTON STOMPER: a square cute block robot on a big piston, flat head, mid stomp.',
        'MIMIC CAPSULE: a glowing energy capsule that has opened a toothy mouth and little feet.',
        'GYRO WHEEL: a spiked wheel robot with a small face in its steady centre.',
        'WELDER BEAVER: a beaver robot with a welding torch tail building a small steel slab.',
        'BLACKOUT MOTH: a big soft moth robot with dark wings that swallow the light, two lamp eyes.',
        'BLACKOUT MOTH FROM ABOVE: the same moth robot seen from above, wings spread.'
      ],
      consistency: 'CUTE, NOT REALISTIC: chunky rounded toy-like proportions, big round expressive eyes, smooth glossy plating with few panel lines: friendly-mischievous 16-bit action-platformer enemy robots, never grim or military. All drawings share one hand: the same thick black ink outline, the same halftone shading, the same rust-orange, teal and cream colours with sulfur-yellow accents. Each piece is drawn ALONE, fully separate, never assembled; joints are round bolts so pieces can turn around them. NO motion lines, NO muzzle flash, NO shadow on the ground.',
      scale: 'SIZE: each creature fills about 75% of its cell.'
    })
  }
]
