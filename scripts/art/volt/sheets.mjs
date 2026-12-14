/**
 * Volt Ball — the Storm Ink production art manifest.
 *
 * Every painted sprite the renderer can draw, and the sheet it is cut from. The
 * v1 sources are the approved Storm Ink style sheets (art-styles/painted/B-*.jpg):
 * the user picked that set, so production keeps those exact drawings instead of
 * re-rolling them (every re-roll is a different hand). New sheets (backdrops,
 * burst frames, the painted UI kit, hi-res reprints) are added here with
 * `source: 'art-sheets/painted/<id>.png'` once painted.
 *
 * rows: one entry per row of the sheet, top to bottom; each row lists the item ids
 * left to right (null = an item in the sheet we do not ship). The slicer finds
 * the drawings itself (text-only painting: there is no reference lattice), so the
 * order here is the contract.
 *
 * mode: 'grid' (an even lattice: every object belongs to the cell its centre is in,
 * so a muzzle flash touching the next drawing or a floor shadow stays with its
 * owner) or the default 'cluster' (irregular sheets: proximity clusters, the
 * biggest per row band, left to right).
 *
 * faces: the direction the drawing faces in the sheet ('right' | 'left' | 'front'),
 * so the renderer flips it to the entity's own facing.
 */
export const ART_SHEETS = [
  // The hero is no longer painted: it is a drawn Storm Ink lightning ball (render.js
  // drawInkBall), so every frame is the same character. B-player.jpg stays as reference.
  {
    id: 'hero-ball', source: 'art-sheets/painted/hero-fluff', kind: 'hero', mode: 'grid', faces: 'front', captions: false,
    rows: [['ball', 'ball-drained'], ['ball-over', 'ball-hit']]
  },
  // cut-out rigs: every animated enemy is separate parts the renderer moves (render.js RIGS)
  {
    id: 'rig-a', source: 'art-sheets/painted/rig-a', kind: 'rig', mode: 'grid', // captioned: the slicer drops the labels
    faces: { 'walker-body': 'right', 'walker-leg': 'right', 'turret-base': 'front', 'turret-gun': 'right', 'drone-body': 'right', 'drone-rotor': 'front', 'tank-hull': 'right', 'tank-turret': 'right' },
    rows: [['walker-body', 'walker-leg', 'turret-base', 'turret-gun'], ['drone-body', 'drone-rotor', 'tank-hull', 'tank-turret']]
  },
  {
    id: 'rig-b', source: 'art-sheets/painted/rig-b', kind: 'rig', mode: 'grid',
    faces: { 'charger-body': 'right', 'charger-leg': 'right', 'charger-drill': 'right', 'guard-body': 'right', 'guard-arm': 'right', 'guard-leg': 'right', 'shell': 'right', 'tank-shell': 'right' },
    rows: [['charger-body', 'charger-leg', 'charger-drill', 'guard-body'], ['guard-arm', 'guard-leg', 'shell', 'tank-shell']]
  },
  {
    id: 'rig-bosses', source: 'art-sheets/painted/rig-bosses', kind: 'rig', mode: 'grid',
    faces: { 'gunner-body': 'right', 'gunner-cannon': 'right', 'warden-body': 'right', 'warden-pincer': 'right', 'overlord-body': 'right', 'overlord-arm': 'right' },
    rows: [['gunner-body', 'gunner-cannon', null, null], [null, null, 'overlord-body', 'overlord-arm']]
  },
  // the ride-in robot (roadmap #1): the sheet came back with drawn dividers, so each part was cut out first (…-cells.png)
  { id: 'rig-mech-body', source: 'art-sheets/painted/rig-mech-body-cells', kind: 'rig', mode: 'grid', faces: 'right', captions: false, maxH: 360, rows: [['mech-body']] },
  { id: 'rig-mech-arm', source: 'art-sheets/painted/rig-mech-arm-cells', kind: 'rig', mode: 'grid', faces: 'right', captions: false, maxH: 200, rows: [['mech-arm']] },
  { id: 'rig-mech-leg', source: 'art-sheets/painted/rig-mech-leg-cells', kind: 'rig', mode: 'grid', faces: 'right', captions: false, maxH: 240, rows: [['mech-leg']] },
  { id: 'rig-mech-sign', source: 'art-sheets/painted/rig-mech-sign-cells', kind: 'ui', mode: 'grid', faces: 'front', captions: false, maxH: 260, rows: [['sign-mech']] },
  { id: 'mech-gate', source: 'art-sheets/painted/mech-gate', kind: 'prop', mode: 'grid', faces: 'front', captions: false, maxH: 380, rows: [['mech-gate', 'mech-gate-dented']] },
  // the later stages' foes and the stage 7 foreman (the foreman sheet ignored its grid: cut into …-cells.png first)
  { id: 'rig-flyers', source: 'art-sheets/painted/rig-flyers', kind: 'rig', mode: 'grid', faces: { 'bomber-body': 'right', 'swarm-bug': 'right', 'chick-body': 'right' }, rows: [['bomber-body', 'bomber-prop', 'bomb', 'swarm-bug'], ['swarm-wing', 'chick-body', 'chick-wing', 'bomb-blast']] },
  { id: 'rig-brute-body', source: 'art-sheets/painted/brute-body-cells', kind: 'rig', mode: 'grid', faces: 'right', captions: false, maxH: 340, rows: [['brute-body']] },
  { id: 'rig-brute-arm', source: 'art-sheets/painted/brute-arm-cells', kind: 'rig', mode: 'grid', faces: 'right', captions: false, maxH: 340, rows: [['brute-arm']] },
  { id: 'rig-brute-leg', source: 'art-sheets/painted/brute-leg-cells', kind: 'rig', mode: 'grid', faces: 'right', captions: false, maxH: 200, rows: [['brute-leg']] },
  { id: 'mech-wrecked', source: 'art-sheets/painted/mech-wrecked-cells', kind: 'prop', mode: 'grid', faces: 'right', captions: false, maxH: 340, rows: [['mech-wrecked']] },
  { id: 'hero-bolts', source: 'art-sheets/painted/hero-bolts', kind: 'fx', mode: 'grid', faces: 'right', maxH: 160, rows: [['hero-bolt-1', 'hero-bolt-2', 'hero-bolt-3', 'hero-bolt-4'], ['hero-bolt-5', 'hero-bolt-6', 'hero-spark', 'hero-crackle']] },
  // roadmap #6: the Storm Dynamo charge-up (tidied first by pumpCells.py)
  { id: 'pump-aura', source: 'art-sheets/painted/pump-aura-cells', kind: 'fx', mode: 'grid', faces: 'front', captions: false, maxH: 340, rows: [['aura-1a', 'aura-2a', 'aura-3a'], ['aura-1b', 'aura-2b', 'aura-3b']] },
  { id: 'pump-fx', source: 'art-sheets/painted/pump-fx-cells', kind: 'fx', mode: 'grid', faces: 'front', captions: false, maxH: 420, rows: [['lift-column', 'lift-ring', 'lift-burst'], ['rock-1', 'rock-2', 'rock-3']] },
  // roadmap #5: the airship stage
  { id: 'air-ship', source: 'art-sheets/painted/air-ship-cells', kind: 'air', mode: 'grid', faces: 'right', captions: false, maxH: 160, rows: [['ship-park', 'ship-fly'], ['ship-hurt', 'ship-wreck']] },
  { id: 'air-fortress', source: 'art-sheets/painted/air-fortress', kind: 'air', mode: 'grid', faces: 'left', captions: false, maxH: 250, rows: [['fort', 'fort-hurt'], ['fort-wreck', null]] },
  { id: 'air-rocket', source: 'art-sheets/painted/air-fortress', kind: 'air', mode: 'grid', faces: 'right', captions: false, maxH: 64, rows: [[null, null], [null, 'rocket']] },
  { id: 'extractor', source: 'art-sheets/painted/extractor', kind: 'prop', mode: 'grid', faces: 'front', maxH: 420, rows: [['extractor-off', 'extractor-on', 'extractor-full']] },
  { id: 'tower-tiles', source: 'art-sheets/painted/tower-tiles-cells', kind: 'prop', mode: 'grid', faces: 'front', maxH: 420, rows: [['wall-smooth', null, 'sign-climb', 'switch-post']] },
  { id: 'wall-column', source: 'art-sheets/painted/wall-column-cells', kind: 'prop', mode: 'grid', faces: 'front', maxH: 420, captions: false, rows: [['wall-climb']] },
  { id: 'stone-tile', source: 'art-sheets/painted/stone-tile-seamless', kind: 'tile', name: 'stone', mode: 'opaque', maxW: 1135 },
  { id: 'secrets-kit', source: 'art-sheets/painted/secrets-kit', kind: 'ui', mode: 'grid', faces: 'front', maxH: 160, captions: false, rows: [['map-found', 'map-missed', 'map-hero']] },
  { id: 'tower-beams', source: 'art-sheets/painted/tower-beams', kind: 'prop', mode: 'grid', faces: 'front', maxH: 90, rows: [['girder'], ['hatch'], ['power-floor']] },
  { id: 'sign-dash', source: 'art-sheets/painted/sign-dash', kind: 'ui', mode: 'grid', faces: 'front', captions: false, maxH: 260, rows: [['sign-dash']] },
  { id: 'sign-burst', source: 'art-sheets/painted/sign-burst', kind: 'ui', mode: 'grid', faces: 'front', captions: false, maxH: 260, rows: [['sign-burst']] },
  { id: 'sign-charge', source: 'art-sheets/painted/sign-charge', kind: 'ui', mode: 'grid', faces: 'front', captions: false, maxH: 260, rows: [['sign-charge']] },
  // the hero's airship in the sky (hooks.js ESCORT): its engine jet in three flicker frames and its cannon bolt (the hull is air/ship-fly)
  { id: 'sign-volt', source: 'art-sheets/painted/sign-volt', kind: 'ui', mode: 'grid', faces: 'front', captions: false, maxH: 260, rows: [['sign-volt']] },
  { id: 'air-gate', source: 'art-sheets/painted/air-gate', kind: 'air', mode: 'grid', faces: 'front', captions: false, maxH: 64, rows: [['gate-a', 'gate-b'], ['gate-off', 'gate-flash']] },
  { id: 'air-escort', source: 'art-sheets/painted/air-escort', kind: 'air', mode: 'grid', faces: 'right', captions: false, maxH: 96, rows: [['jet-a', 'jet-b'], ['jet-c', 'bolt']] },
  // the sleep mark over a sleeping foe (render.js drawSnooze)
  { id: 'fx-snooze', source: 'art-sheets/painted/fx-snooze', kind: 'fx', mode: 'grid', faces: 'front', captions: false, maxH: 96, rows: [['snooze-z']] },
  { id: 'hint-arrows', source: 'art-sheets/painted/hint-arrows-cells', kind: 'ui', mode: 'grid', faces: 'front', maxH: 260, rows: [['sign-double', 'hint-arrow', 'hint-arrow-lit']] },
  { id: 'loading-bar', source: 'art-sheets/painted/loading-bar', kind: 'ui', mode: 'grid', faces: 'front', maxH: 110, rows: [['loadbar-frame'], ['loadbar-fill'], ['loadbar-spark']] },
  { id: 'strike-fx', source: 'art-sheets/painted/strike-fx', kind: 'fx', mode: 'grid', faces: 'front', maxH: 300, rows: [['strike-rune', 'strike-bolt', 'strike-cloud'], [null, null, 'strike-burst']] },
  { id: 'rig-diver', source: 'art-sheets/painted/rig-diver', kind: 'rig', mode: 'grid', faces: { 'diver-body': 'right', 'diver-wing': 'right' }, rows: [['diver-body', 'diver-wing']] },
  // one painting, two kinds: the gunner's saucer (a rig part) and the hero's charge ring (fx)
  {
    id: 'fx-charge-rig', source: 'art-sheets/painted/fx-charge', kind: 'rig', mode: 'grid', faces: 'front',
    rows: [['gunner-ufo', 'ufo-flame', null, null], [null, null, null, null]]
  },
  {
    id: 'fx-charge', source: 'art-sheets/painted/fx-charge', kind: 'fx', mode: 'grid', faces: 'front',
    rows: [[null, null, 'charge-ring', 'charge-cell'], ['charge-cell-hot', 'spark', 'charge-orb', 'charge-crown']]
  },
  // the game logo (logo-a won over logo-b): sparks float free, so the whole cell is the logo
  { id: 'logo-a', source: 'art-sheets/painted/logo-a', kind: 'brand', mode: 'grid', faces: 'front', captions: false, maxH: 420, rows: [['logo']] },
  { id: 'checkpoint', source: 'art-sheets/painted/checkpoint', kind: 'prop', mode: 'grid', faces: 'front', rows: [['grid-off', 'grid-on', 'grid-charge']] },
  { id: 'flight', source: 'art-sheets/painted/flight', kind: 'rig', mode: 'grid', faces: 'front', captions: false, rows: [['jetpack', null, 'booster-flame']] },
  { id: 'weapon-icons', source: 'art-sheets/painted/weapon-icons', kind: 'ui', mode: 'grid', faces: 'front', captions: false, maxH: 128, rows: [['wpn-buster', 'wpn-mortar', 'wpn-feather', 'wpn-coil']] },
  // art-todo 4b: the hero's attack effects, the strips the game tiles, and the small world pieces (prompts.mjs)
  { id: 'hero-fx', source: 'art-sheets/painted/hero-fx', kind: 'fx', mode: 'grid', faces: { 'beam-muzzle': 'front', 'beam-impact': 'right', 'ring-tap': 'front', 'ring-big': 'front', 'dial-face': 'front', 'boss-pointer': 'right', padlock: 'front', scorch: 'front' }, maxH: 256, rows: [['beam-muzzle', 'beam-impact', 'ring-tap', 'ring-big'], ['dial-face', 'boss-pointer', 'padlock', 'scorch']] },
  { id: 'fx-strips', source: 'art-sheets/painted/fx-strips', kind: 'fx', mode: 'grid', faces: 'front', captions: false, maxH: 256, rows: [['beam-1'], ['beam-2'], ['laser'], ['hp-frame']] },
  { id: 'world-pieces', source: 'art-sheets/painted/world-pieces', kind: 'prop', mode: 'grid', faces: 'front', captions: false, maxH: 256, rows: [['vault', 'vault-open', 'power-floor-off', 'pip-full'], ['pip-empty', 'wind', 'lock-on', 'smoke']] },
  // the touch buttons and the level-select button: one icon per action (prompts.mjs control-icons)
  { id: 'control-icons', source: 'art-sheets/painted/control-icons', kind: 'ui', mode: 'grid', faces: 'front', captions: false, maxH: 256, rows: [['ctl-levels', 'ctl-beam', 'ctl-burst', 'ctl-dash'], ['ctl-jump', 'ctl-punch', 'ctl-eject', 'ctl-rise']] },
  // the tutorial overlay's own pieces and the charged field's rail (prompts.mjs lesson-ui)
  { id: 'lesson-ui', source: 'art-sheets/painted/lesson-ui', kind: 'ui', mode: 'grid', faces: 'front', captions: false, maxH: 256, rows: [['countdown-ring', 'countdown-ring-lit', 'arrow-straight'], ['skip-frame', 'skip-icon', 'zap-rail']] },
  // the touch jump coach's thumbstick, in three pieces the game moves apart (prompts.mjs stick-ui)
  { id: 'stick-ui', source: 'art-sheets/painted/stick-ui', kind: 'ui', mode: 'grid', faces: 'front', captions: false, maxH: 256, rows: [['stick-base', 'stick-knob', 'stick-arrow']] },
  { id: 'dashcrystal', source: 'art-sheets/painted/dashcrystal', kind: 'prop', mode: 'grid', faces: 'front', captions: false, rows: [['dashcrystal', 'dashcrystal-spent']] },
  { id: 'warden-parts', source: 'art-sheets/painted/warden-parts', kind: 'rig', mode: 'grid', faces: 'right', captions: false, rows: [['warden-body', 'beetle-wing', 'warden-pincer']] },
  { id: 'bside', source: 'art-sheets/painted/bside', kind: 'prop', mode: 'grid', faces: 'front', captions: false, rows: [['bdoor', 'bcore']] },
  { id: 'rails', source: 'art-sheets/painted/rails', kind: 'prop', mode: 'grid', faces: 'front', captions: false, rows: [['pylon', 'cable']] },
  { id: 'warp', source: 'art-sheets/painted/warp', kind: 'fx', mode: 'grid', faces: 'front', captions: false, rows: [['warp-gate', 'warp-column']] },
  { id: 'bolt', source: 'art-sheets/painted/bolt', kind: 'prop', mode: 'grid', faces: 'right', captions: false, rows: [['bolt-stand', 'bolt-spring', 'bolt-cage']] },
  { id: 'barrel', source: 'art-sheets/painted/barrel', kind: 'prop', mode: 'grid', faces: 'front', captions: false, rows: [['barrel']] },
  { id: 'machine', source: 'art-sheets/painted/machine', kind: 'prop', mode: 'grid', faces: 'front', captions: false, rows: [['machine', 'machine-smashed']] },
  { id: 'marks', source: 'art-sheets/painted/marks', kind: 'fx', mode: 'grid', faces: 'front', captions: false, rows: [['check', 'cross']] },
  { id: 'pointers', source: 'art-sheets/painted/pointers', kind: 'ui', mode: 'grid', faces: 'front', captions: false, maxH: 260, rows: [['mouse-left', 'mouse-right', 'finger']] },
  { id: 'hover', source: 'art-sheets/painted/hover', kind: 'prop', mode: 'grid', faces: 'front', captions: false, maxH: 140, rows: [['hover-pod', 'hover-pod-off']] },
  { id: 'setpieces', source: 'art-sheets/painted/setpieces', kind: 'prop', faces: 'front', captions: false, rows: [['spring', 'spring-squash', 'vent'], [null, 'slab']] },
  {
    id: 'enemies', source: 'art-styles/painted/B-enemies.jpg', kind: 'enemy', mode: 'grid',
    faces: { patrol: 'right', float: 'right', charger: 'right', shielded: 'right', shooter: 'right', tank: 'right', relay: 'front', bubble: 'front' },
    rows: [
      ['patrol', 'float', 'charger', 'shielded'],
      ['shooter', 'tank', 'relay', 'bubble']
    ]
  },
  {
    id: 'bosses', source: 'art-styles/painted/B-bosses-a.jpg', kind: 'boss', mode: 'grid',
    faces: { gunner: 'front', 'gunner-cracked': 'front', diver: 'left', 'diver-cracked': 'left', warden: 'front', 'warden-cracked': 'front', overlord: 'front', 'overlord-cracked': 'front' },
    rows: [
      ['gunner', 'gunner-cracked', 'diver', 'diver-cracked'],
      ['warden', 'warden-cracked', 'overlord', 'overlord-cracked']
    ]
  },
  {
    id: 'props', source: 'art-styles/painted/B-tiles.jpg', kind: 'prop', faces: 'front',
    rows: [
      [null, null, null, null, 'door'],
      ['door-open', 'crystal', 'crystal-cracked', 'trap', 'trap-armed'],
      ['switch', 'switch-on', 'node', 'node-on', 'blocker']
    ]
  },
  {
    // a full-bleed backdrop plate: no key, no trim, no lattice (PROMPT-ANATOMY.md §10)
    id: 'bg-storm', source: 'art-styles/painted/B-bg.jpg', kind: 'bg', mode: 'opaque', name: 'storm', maxW: 1920,
    rows: []
  },
  // ── production paintings (scripts/art/volt/paint.mjs); a source without an
  // extension is found as .png or .jpg, and a sheet not painted yet is skipped ──
  { id: 'bg-conductor', source: 'art-sheets/painted/bg-conductor', kind: 'bg', mode: 'opaque', name: 'conductor', maxW: 1920, rows: [] },
  { id: 'bg-threshold', source: 'art-sheets/painted/bg-threshold', kind: 'bg', mode: 'opaque', name: 'threshold', maxW: 1920, rows: [] },
  { id: 'bg-vault', source: 'art-sheets/painted/bg-vault', kind: 'bg', mode: 'opaque', name: 'vault', maxW: 1920, rows: [] },
  { id: 'bg-sky', source: 'art-sheets/painted/bg-sky', kind: 'bg', mode: 'opaque', name: 'sky', maxW: 1920, rows: [] },
  { id: 'bg-bastion', source: 'art-sheets/painted/bg-bastion', kind: 'bg', mode: 'opaque', name: 'bastion', maxW: 1920, rows: [] },
  { id: 'bg-reactor', source: 'art-sheets/painted/bg-reactor', kind: 'bg', mode: 'opaque', name: 'reactor', maxW: 1920, rows: [] },
  { id: 'bg-throne', source: 'art-sheets/painted/bg-throne', kind: 'bg', mode: 'opaque', name: 'throne', maxW: 1920, rows: [] },
  { id: 'par-storm', source: 'art-sheets/painted/par-storm', kind: 'bg', mode: 'grid', faces: 'front', captions: false, maxH: 768, rows: [['par-storm']] },
  { id: 'par-conductor', source: 'art-sheets/painted/par-conductor', kind: 'bg', mode: 'grid', faces: 'front', captions: false, maxH: 768, rows: [['par-conductor']] },
  { id: 'par-threshold', source: 'art-sheets/painted/par-threshold', kind: 'bg', mode: 'grid', faces: 'front', captions: false, maxH: 768, rows: [['par-threshold']] },
  { id: 'par-vault', source: 'art-sheets/painted/par-vault', kind: 'bg', mode: 'grid', faces: 'front', captions: false, maxH: 768, rows: [['par-vault']] },
  { id: 'par-sky', source: 'art-sheets/painted/par-sky', kind: 'bg', mode: 'grid', faces: 'front', captions: false, maxH: 768, rows: [['par-sky']] },
  { id: 'par-bastion', source: 'art-sheets/painted/par-bastion', kind: 'bg', mode: 'grid', faces: 'front', captions: false, maxH: 768, rows: [['par-bastion']] },
  { id: 'par-reactor', source: 'art-sheets/painted/par-reactor', kind: 'bg', mode: 'grid', faces: 'front', captions: false, maxH: 768, rows: [['par-reactor']] },
  { id: 'par-throne', source: 'art-sheets/painted/par-throne', kind: 'bg', mode: 'grid', faces: 'front', captions: false, maxH: 768, rows: [['par-throne']] },
  {
    id: 'fx-bursts', source: 'art-sheets/painted/fx-bursts', kind: 'fx', mode: 'grid', faces: 'front', captions: false, // no text was painted: a line of sparks is not a caption
    rows: [
      ['hit-1', 'hit-2', 'hit-3', 'hit-4'],
      ['death-1', 'death-2', 'death-3', 'death-4'],
      ['crack-1', 'crack-2', 'crack-3', 'crack-4']
    ]
  },
  {
    // cluster mode: the painter stacked the divider and the meter frame (both
    // wide) in the left of row 3, so a grid cell would hold both; ordering by a
    // coarse x bucket, then by y, reads them top to bottom
    id: 'ui-kit', source: 'art-sheets/painted/ui-kit', kind: 'ui', faces: 'front', maxH: 512, orderBucket: 120, captions: false,
    rows: [
      ['corner', 'plaque', 'btn-primary', 'btn-secondary'],
      ['btn-danger', 'socket', 'close', 'ribbon'],
      ['divider', 'bar', 'stud', 'gem']
    ]
  },
  {
    id: 'pickups', source: 'art-styles/painted/B-fx.jpg', kind: 'pickup', faces: 'front',
    rows: [
      ['capsule', 'capsule-big', 'tank', 'gate', null, null],
      [null, null, null, 'bullet', 'boss-bullet', 'boomerang'],
      ['feather', null, null, 'death-burst', null, null]
    ]
  }
]

/** Output: public/images/art/<kind>/<id>.webp, plus public/images/art/art.json (sizes, facing). */
export const OUT_DIR = 'public/images/art'
export const MAX_H = 256
