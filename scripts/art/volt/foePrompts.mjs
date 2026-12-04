/**
 * The eight foes the owner picked from the pitch (2026-11-30): one animation sheet each, 4 x 2 — the top row the walk (or
 * idle-move) cycle, the bottom row the attack. Cut by scripts/art/volt/animCut.py, which needs every frame drawn at the same
 * size in the same place.
 *
 *   node scripts/art/volt/paint.mjs foe-mole foe-mirror foe-jelly foe-runner foe-snail foe-spider foe-mimic foe-wheel
 */

const FRAMES = 'ANIMATION RULES - these matter more than anything: this is ONE single character shown in 8 animation frames. In every cell the character has EXACTLY the same size, the same proportions, the same colours, the same number of parts and the same camera: only its POSE changes. It faces RIGHT in all eight. It stands on the same invisible ground line in every cell and is centred the same way. Row 1 (cells 1 to 4) is a looping movement cycle that flows back from cell 4 to cell 1. Row 2 (cells 5 to 8) is one attack, in order. NO electricity, NO lightning bolts, NO sparks, NO motion lines, NO dust, NO shadow, NO ground, NO effects of any kind around the character: the game adds those itself.'

const sheet = (who, walk, attack) => [
  'Generate ONE image now (not a description): an ANIMATION SPRITE SHEET for a 2D side-scrolling platformer, in the art style described below.',
  `THE CHARACTER: ${who} CUTE AND READABLE like a 16-bit action-platformer enemy: chunky toy proportions, glossy plating, big expressive eyes, thick black ink outlines, halftone shading, flat punchy colours (rust orange, teal, cream, sulfur yellow, storm slate).`,
  'WHAT COMES BACK: one landscape 16:9 image holding exactly 8 drawings, 4 across and 2 down, each centred in its own invisible equal cell with plain space around it.',
  `THE FRAMES in reading order:\n${[...walk, ...attack].map((t, i) => `${i + 1}. (row ${i < 4 ? 1 : 2}, column ${(i % 4) + 1}) ${t}`).join('\n')}`,
  FRAMES,
  'BACKGROUND: every pixel that is not the character is solid flat pure magenta #FF00FF, edge to edge. NO panel borders, NO grid lines, NO dividers, NO text, NO numbers, NO labels.',
  'THE VIEW: flat 2D side view, square on, no perspective, no three-quarter turn.',
  'OUTPUT: one landscape 16:9 image, 8 frames on flat pure magenta.'
].join('\n\n')

export const FOE_JOBS = [
  // Spark's critter (hooks.js, roadmap #12 hook; painted 4 Dec 2026): it waits ahead of the ball and hops on, looking back at it
  { id: 'foe-critter', prompt: sheet(
    'SPARK CRITTER: a tiny friendly volt creature, not a robot: a plump round sulfur-yellow body like a chubby chick made of warm light, a cream belly, two big round black-and-white eyes, rosy little cheeks, two tiny stubby ink-black feet, and on top of its head one short zig-zag tuft shaped like a lightning bolt. Small and cute, a little mascot the player wants to catch.',
    ['standing, looking over its shoulder to the LEFT (back at the player), body upright', 'standing, body squashed a little wider and lower (a breath)', 'standing, body stretched a little taller, eyes blinking half shut', 'standing, looking over its shoulder again, tuft wobbling to one side'],
    ['crouch: body squashed low and wide, feet braced, ready to hop', 'take-off: body stretched tall and thin, feet pushing off, leaning RIGHT', 'mid-air: body round, feet tucked under, eyes happy', 'landing: body squashed flat on its feet, cheeks puffed']) },
  { id: 'foe-mole', prompt: sheet(
    'MAGNET MOLE: a round robot mole in rust orange with a cream snout, tiny goggled eyes, big metal digging claws, and a red-and-cream HORSESHOE MAGNET strapped on top of its head. Only its upper body shows, popping out of a small neat mound of dark soil that is part of the drawing.',
    ['peeking: only the magnet and the top of its head above the soil mound', 'rising: head and eyes above the mound', 'up: whole upper body out, claws resting on the mound edge', 'sinking: head and eyes above the mound again'],
    ['wind-up: upper body out, claws raised, magnet tilted back, eyes narrowed', 'pulling 1: leaning forward, magnet pointed forward to the RIGHT, claws spread', 'pulling 2: same lean, claws further spread, mouth open with effort', 'recover: slumped and dizzy on the mound']) },
  { id: 'foe-mirror', prompt: sheet(
    'MIRROR DRONE: a small hovering teal robot with one big eye and two little rotor pods, holding in front of it (on its RIGHT side) a large tall oval MIRROR SHIELD with a cream frame and a pale blue glass.',
    ['hovering, rotors level', 'hovering, rotor blades turned, body a little higher', 'hovering, rotors level, eye half blinking', 'hovering, rotor blades turned, body a little lower'],
    ['pulls the mirror close, eye narrowed', 'braces: mirror pushed forward, body leaning back', 'mirror flashes: glass painted solid bright cream', 'settles back to the hover']) },
  { id: 'foe-jelly', prompt: sheet(
    'CAPACITOR JELLY: a floating robot jellyfish: a round translucent-looking but solid-painted teal dome with a cream rim, two big sleepy eyes, a row of three little cylindrical battery cells inside the dome, and five short cable tentacles with plug tips below.',
    ['drifting, tentacles hanging straight', 'drifting, tentacles swept slightly left', 'drifting, dome squashed a little, tentacles curled', 'drifting, tentacles swept slightly right'],
    ['swelling: dome visibly rounder and bigger, eyes wide', 'swollen: dome very round, battery cells glowing sulfur yellow, cheeks puffed', 'about to burst: eyes squeezed shut, dome stretched tight', 'deflated and dizzy: dome small and wrinkled']) },
  { id: 'foe-runner', prompt: sheet(
    'FUSE RUNNER: a little round black-iron robot bomb in storm slate with a rust orange band, two skinny legs with big cream boots, two big eyes, and a short curly FUSE sticking out of its top with a small flame-shaped tip.',
    ['running: left leg forward, right leg back', 'running: legs passing under the body, body a little up', 'running: right leg forward, left leg back', 'running: legs passing under the body, body a little down'],
    ['fuse lit: stops, eyes wide, fuse tip a bright flame', 'panic sprint: leaning far forward, mouth open, fuse half burnt', 'body swollen and red hot, eyes spinning', 'cracking apart: body split by cream cracks, boots flying slightly apart']) },
  { id: 'foe-snail', prompt: sheet(
    'SHUTTER SNAIL: a robot snail: a cream and teal soft-looking metal body with two eye stalks, carrying on its back a big rounded rust-orange shell shaped like a garage with a corrugated STEEL ROLLER SHUTTER on its front side.',
    ['crawling: body stretched long', 'crawling: body half gathered', 'crawling: body bunched short', 'crawling: body half stretched'],
    ['shutter halfway down: head pulled halfway into the shell, steel shutter half closed', 'fully closed: head hidden, the corrugated shutter completely down', 'shutter opening again: head peeking out, mouth open', 'spitting: head out, cheeks puffed, spitting a small cream bolt forward']) },
  { id: 'foe-spider', prompt: sheet(
    'CABLE SPIDER: a round teal robot spider hanging from a single black cable from above, with a cream face, four big eyes, six short jointed legs, and a big two-pronged ELECTRIC PLUG as its tail that it can fire.',
    ['hanging, legs curled in', 'hanging, legs half spread', 'hanging, legs fully spread', 'hanging, legs half spread, swayed a little'],
    ['aiming: legs pulled back, plug pointed forward to the RIGHT', 'firing: plug thrust forward, body recoiling, eyes squeezed', 'reeling: legs gripping the cable, straining', 'relaxing, plug back under the body']) },
  { id: 'foe-mimic', prompt: sheet(
    'MIMIC CAPSULE: a capsule-shaped energy canister (cream glass tube with sulfur yellow liquid and teal metal caps) that is secretly a monster: it grows two big eyes, a wide jagged-toothed mouth across its middle and two tiny cream legs.',
    ['hopping: crouched on its tiny legs, eyes open', 'hopping: legs pushing off, body up a little', 'hopping: in the air, legs tucked', 'hopping: landing, body squashed'],
    ['disguised: a plain innocent capsule, NO face, NO legs', 'waking: one eye opening, a crack of the mouth', 'BITE: mouth wide open showing big cream teeth, lunging forward', 'chomp: mouth snapped shut, eyes squeezed with glee']) },
  { id: 'foe-wheel', prompt: sheet(
    'GYRO WHEEL: a robot monocycle: one thick rust-orange tyre with cream spikes around its rim, and inside the ring a small teal robot head with two big eyes that stays upright while the tyre turns.',
    ['rolling: tyre spikes at position one', 'rolling: tyre rotated an eighth turn', 'rolling: tyre rotated a quarter turn', 'rolling: tyre rotated three eighths of a turn'],
    ['revving: head leaning forward, eyes narrowed', 'charging: head tucked low, spikes extended a little', 'full spin: spikes fully extended, eyes fierce', 'stunned: head dizzy with swirly eyes, spikes retracted']) }
]
