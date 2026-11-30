/**
 * The airship stage (roadmap #5): the hero's skimmer, three flying foes (animation sheets like the other foes, cut by
 * animCut.py) and the flying fortress.
 *
 *   node scripts/art/volt/paint.mjs air-ship air-fortress air-gunship air-bombard air-rocketeer
 */

const LOOK = 'CUTE AND READABLE like a 16-bit action-platformer: chunky toy proportions, glossy plating, thick black ink outlines, halftone shading, flat punchy colours (rust orange, teal, cream, sulfur yellow, storm slate).'
const GROUND = 'BACKGROUND: every pixel that is not the drawing is solid flat pure magenta #FF00FF, edge to edge. NO panel borders, NO grid lines, NO dividers, NO text, NO captions, NO numbers, NO labels. NO electricity, NO lightning, NO sparks, NO motion lines, NO shadow, NO ground, NO flames or exhaust (the game adds those itself).'
const VIEW = 'THE VIEW: flat 2D side view, square on, no perspective, no three-quarter turn.'

const quad = (cells) => [
  'WHAT COMES BACK: one landscape 16:9 image holding exactly 4 drawings, 2 across and 2 down, each centred in its own invisible equal cell with plenty of plain space around it.',
  `THE CELLS in reading order:\n${cells.map((t, i) => `${i + 1}. (row ${i < 2 ? 1 : 2}, column ${(i % 2) + 1}) ${t}`).join('\n')}`
].join('\n\n')

const foe = (who, frames) => [
  'Generate ONE image now (not a description): an ANIMATION SPRITE SHEET for a 2D side-scrolling game, in the art style described below.',
  `THE CHARACTER: ${who} ${LOOK}`,
  'WHAT COMES BACK: one landscape 16:9 image holding exactly 8 drawings, 4 across and 2 down, each centred in its own invisible equal cell.',
  `THE FRAMES in reading order:\n${frames.map((t, i) => `${i + 1}. (row ${i < 4 ? 1 : 2}, column ${(i % 4) + 1}) ${t}`).join('\n')}`,
  'ANIMATION RULES - these matter more than anything: ONE single character in 8 frames. In every cell EXACTLY the same size, proportions, colours and number of parts: only the POSE changes. It faces RIGHT in all eight and is centred the same way. Row 1 is a looping hover cycle. Row 2 is one attack, in order.',
  GROUND, VIEW
].join('\n\n')

export const FLIGHT_JOBS = [
  { id: 'air-ship', prompt: [
    'Generate ONE image now (not a description): four drawings of THE HERO\'S AIRSHIP for a 2D side-scrolling game, in the art style described below.',
    `THE SHIP: a small one-seat robot skimmer shaped like a chunky flying robot fish: a rounded teal and cream hull, a rust orange nose, two short stubby wings with sulfur yellow tips, two round thruster nozzles at the back, and on top an OPEN round cockpit socket that is EMPTY (a round pilot sits in it later; draw no pilot). It faces RIGHT. ${LOOK}`,
    quad(['PARKED: standing on two little landing skids, level', 'FLYING: skids folded away, level', 'DAMAGED: the same flying ship with dents, cracks and a bent wing, level', 'WRECK: the same ship crumpled and broken on the ground, nose down']),
    'The ship is the SAME size and the same design in all four.', GROUND, VIEW
  ].join('\n\n') },
  { id: 'air-fortress', prompt: [
    'Generate ONE image now (not a description): a FLYING FORTRESS boss for a 2D side-scrolling game, in the art style described below.',
    `THE FORTRESS: a huge fat armoured flying battleship, like a floating iron castle: a long storm slate hull with rust orange armour bands, two round gun turrets on top, a row of rocket tubes on its front, a big round glowing teal reactor window in its middle like a grumpy eye with a heavy iron brow, and three fat propeller pods underneath. It faces LEFT. ${LOOK}`,
    quad(['INTACT: the whole fortress', 'DAMAGED: the same fortress with cracked armour bands, one bent turret and a broken pod', 'WRECKED: the same fortress badly broken, armour torn open, reactor eye cracked and dim', 'ONE single fat cartoon ROCKET on its own, cream body with rust orange fins and a teal nose cone, pointing LEFT']),
    'Cells 1 to 3 are the SAME size and the same design.', GROUND, VIEW
  ].join('\n\n') },
  { id: 'air-gunship', prompt: foe(
    'LASER GUNSHIP: a small round teal flying robot with one big eye, two little side fins and a long thick LASER BARREL sticking out to the right with a cream muzzle lens.',
    ['hovering level', 'hovering a little higher, fins tilted', 'hovering level, eye half blinking', 'hovering a little lower, fins tilted',
      'wind-up: body pulled back, eye narrowed, muzzle lens bright cream', 'charging: barrel extended, lens glowing sulfur yellow, body trembling', 'firing: barrel recoiled into the body, eye squeezed shut', 'recover: dizzy, barrel drooping']) },
  { id: 'air-bombard', prompt: foe(
    'SHELL BOMBER: a fat rust orange flying robot like a bumblebee-shaped zeppelin with cream stripes, a tiny captain face, a short upward-pointing MORTAR tube on its back and a small tail propeller.',
    ['floating, propeller blades level', 'floating a little higher, propeller turned', 'floating, eyes half blinking', 'floating a little lower, propeller turned',
      'wind-up: squashing down, cheeks puffed, mortar tube tilting back', 'loading: body swollen, a round black shell peeking out of the tube', 'firing: tube kicked back, body bounced down, mouth open', 'recover: wobbling, eyes dizzy']) },
  { id: 'air-rocketeer', prompt: foe(
    'ROCKETEER: a skinny storm slate flying robot with a cream helmet and round goggles, a rust orange jetpack on its back, holding a big teal ROCKET LAUNCHER tube on its shoulder pointing right.',
    ['hovering, legs dangling', 'hovering a little higher, legs swung back', 'hovering, legs together', 'hovering a little lower, legs swung forward',
      'aiming: launcher raised, one goggle eye closed, body braced', 'loading: a cream rocket nose showing at the front of the tube', 'firing: thrown backwards by the recoil, legs flying forward', 'recover: shaking its head, launcher lowered']) }
]
