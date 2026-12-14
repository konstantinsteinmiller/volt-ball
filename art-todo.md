# Art todo: what is still drawn by code instead of painted

Audit of 2026-11-30 (roadmap #10); a second audit of 2026-12-01 is section 4 at the bottom. Method: every art key the code asks for was checked against the art index (all present),
every sheet and prompt job in `scripts/art/volt/` was checked for a painted file (none missing), and every drawing function in
`src/game/volt/render.js` was checked for painted sprites. Nothing is half-painted in the pipeline; what follows is what the
renderer still draws with canvas strokes and fills.

## 1. Painted, but the game does not use the painting yet

These sheets were painted and sliced, but `render.js` still draws the object procedurally (no code references the key).
Cheapest wins: only the drawing code needs changing, no new art.

| Key | Where it is drawn by code instead | Note |
|---|---|---|
| `prop/door`, `prop/door-open` | `drawDoors` | the switch-opened steel doors |
| `prop/trap`, `prop/trap-armed` | `drawTraps` | spike shutters (also used in the spark and foe passages) |
| `prop/blocker` | the phase walls in `drawPlatforms` (line ~677) | thin walls a dash passes through |

## 1b. Painted on 2026-11-30 (Art Desk): generators (`prop/machine`, `prop/machine-smashed`) and the explosive barrel (`prop/barrel`).

Also repainted: the Bastion Flicker (warden) as three matching parts (`warden-parts`: body with the shell lifted at the rear, wing, mandible).

- **Power lines (`rails` sheet: `prop/pylon`, `prop/cable`)**: prompt and slicer entry are in `scripts/art/volt/`; Gemini refused with "limit reached" on 2026-11-30 (22:04) even though the owner saw 0 % usage. Run `DAILY_CAP=999 node scripts/art/volt/paint.mjs rails`, then `node scripts/art/volt/slice.mjs rails`, then add `add(level.rails?.length, 'prop/pylon', 'prop/cable');` to `stageArt` in `assetPlan.js`. The renderer draws a plain cable and lattice pylons until then.

- **Bolt (`bolt` sheet: `prop/bolt-stand`, `prop/bolt-spring`, `prop/bolt-cage`)**: queued for 01:25 on 2026-12-01 (after the rails sheet; Gemini's usage resets 01:12). Steps: `DAILY_CAP=999 node scripts/art/volt/paint.mjs bolt`, check the result (text, divider lines), `node scripts/art/volt/slice.mjs bolt`, add `add(level.breakables?.some((b) => b.cage) || level.passages?.some((p) => p.kind === 'kennel'), 'prop/bolt-stand', 'prop/bolt-spring', 'prop/bolt-cage');` to `stageArt` in `assetPlan.js` (and the same stand/spring pair for every stage with a `bolt` stash). A plain ink robot dog is drawn until then.

## 1c. Painted on 2026-12-01 (Art Desk): `prop/pylon` + `prop/cable` (rails sheet), Bolt (`prop/bolt-stand`, `bolt-spring`, `bolt-cage`), the Warden's warp gate (`fx/warp-gate`, `fx/warp-column`; the sheet painted two gates, the lower one was painted over before slicing). All wired in assetPlan. Nothing queued.

## 2. No painting exists at all (canvas drawing only)

Ordered by how much of the screen they take.

1. **Threshold slabs** (`drawThreshold`): the platforms that need Volt at or above a line.
2. **Slick wall fallback** (`drawSlickWall`): only used when `prop/wall-smooth` is missing; fine to leave.
3. **Switch wires** (`drawWires`) and the **locked exit padlock** (`drawGateLock`).
4. **Player beam, radial burst and burst aim** (`drawBeam`, `drawRadial`, `drawBurstAim`, `drawDischargeDial`): the weapon
   effects are strokes and gradients; only the charge ring/cells/crown and the hero's bolts are painted.
5. **Boss gauge and boss cracks overlay** (`drawBossGauge`, `drawBossCracks`; crack frames `fx/crack-*` exist for the
   enemies' hit marks only).
6. **Ride-in robot block and rig overlay** (`drawMechBlock`, `drawMechRig`): the mech body, arms and legs are painted, the
   glue pieces are not.
7. **Generic particles, rings, puffs, debris and floating labels** (`drawParticles`, `drawRings`, `drawPuffs`,
   `drawLabels`): intentionally procedural (tiny, many per frame); not worth painting.
8. **Tutorial hint glyphs** (`drawTutorial`: HOLD / TAP / WALL JUMP text marks): text, left as is.

## 3. Not audited

- Store and portal imagery (covers, screenshots, videos) is generated separately (`promotion/`, `tools/covers`).
- DOM screens (stage select, result card, menus, touch pad) take their frames from the painted `ui/*` pieces through
  `art-ui.sass`; pieces drawn with plain CSS (cut-corner plates in `_tech.sass`) were not listed one by one.

## Suggested order

1. Wire up section 1 (no painting needed).
2. Paint threshold slabs (section 2, item 1), then the beam and burst effects (item 4).
3. Re-run `node scripts/art/volt/paint.mjs --dry` to queue the new jobs, mind the daily Gemini cap.

## 4. Audit of 2026-12-01 (what would still lift the game's visual consistency)

Painted since the last audit (Art Desk, all in the game): the tutorial check and cross (`fx/check`, `fx/cross`), the coach's mice and
tapping hand (`ui/mouse-left`, `ui/mouse-right`, `ui/finger`; the old inked shapes remain as the fallback), and the hover thrusters of
moving platforms (`prop/hover-pod`, `prop/hover-pod-off`). Method: every drawing function in `render.js`, `hazardsRender.js`,
`extractRender.js` and `flightRender.js` was checked for a painted sprite, and every key in `public/images/art/art.json` was checked for
a reference in `src/`. Ordered by how much of a normal play session they are on screen, with the cheapest wins first.

### 4a. Already painted, still not drawn by the game (no painting needed, only the drawing code changes)

| Key | Where it is drawn by code instead | Note |
|---|---|---|
| `prop/door`, `prop/door-open` | `drawDoors` | the switch-opened steel doors; the new B-side rooms use them a lot (switchyard, locksmith, vaults, exam) |
| `prop/trap`, `prop/trap-armed` | `drawTraps` | spike shutters: on stages 1-5 and in every B-side room |
| `prop/blocker` | the phase walls (`blockers` in `drawPlatforms`) | thin walls a dash passes through: B-side rooms 1, 5 and 11 |
| `boss/*-cracked` (4 files) | `drawBossCracks` | the cracked boss pictures exist; the cracks are drawn as strokes |

### 4b. Needs a painting (most visible first) — DONE 2026-12-02

Painted with the Art Desk in three sheets (`hero-fx`, `fx-strips`, `world-pieces`; prompts in `scripts/art/volt/prompts.mjs`) and wired in
behind the code drawings, which stay as the fallback; checked in the game on desktop (all SHARP):

| Item | Painted (key) | Where it is drawn |
|---|---|---|
| 1 burst vaults | `prop/vault`, `prop/vault-open` | `drawVaults` over each vault box (`bsides.js` records it); open once its switch is on |
| 2 switch wires / live arcs | (no painting) | dormant wire = the painted power-line cable `prop/cable`; live wires and switches already used the hero's painted bolts |
| 3 threshold slabs | `prop/power-floor-off` | `drawThreshold`, below the line |
| 4 hero weapon effects | `fx/beam-1`, `fx/beam-2`, `fx/beam-muzzle`, `fx/beam-impact`, `fx/ring-tap`, `fx/ring-big`, `fx/dial-face`, `prop/lock-on` | `drawBeam` (band via `art.js drawBand`, flare, wall splash), `drawRadial`, `drawDischargeDial`, `drawBurstAim` lock-ons |
| 5 health bars / boss pointer | `fx/hp-frame`, `fx/boss-pointer` | `drawEnemyHp` (3-slice), `drawBossPointer` |
| 6 boss gauge | `prop/pip-full`, `prop/pip-empty` | `drawBossGauge` |
| 7 padlock (grid taps were already painted) | `fx/padlock` | `drawGateLock` |
| 8 airship effects | `fx/laser`, `prop/smoke` | `drawFlightFx` lasers, `smoke()`; the rocket flame already used `rig/booster-flame` |
| 9 updraft wind | `prop/wind` | `drawHazardsBack`, tiled up the column and rising |
| 10 scorch marks | `fx/scorch` | `drawScorches` |

Left procedural on purpose: the hero's own lightning arcs (`drawBallArcsInk`: they change colour with the hero's state, as the code-drawn
hero does), the robot's glue pieces (`drawMechBlock` is only the fallback before the rig paints in) and the crumble fallback marks
(item 11: only seen before `prop/slab` has loaded). The original list follows.


1. **Burst vaults** (B-side room of stage 10, `vault` in `bsides.js`): a walled cavity with a switch inside, built from plain slabs and walls
   today. Wants one painted vault piece (a riveted steel cell with a glowing slit, and a cracked variant) so it reads as "something is in there".
2. **Switch wires and live-switch arcs** (`drawWires`, `drawLiveSwitch`): strokes and gradients next to painted switches and nodes.
3. **Threshold slabs** (`drawThreshold`): the Volt-gated bridges of stage 3 (still section 2, item 1).
4. **Player weapon effects**: the charge beam, the discharge wave, the burst aim and the dial (`drawBeam`, `drawRadial`, `drawBurstAim`,
   `drawDischargeDial`, `drawBallArcsInk`): the most-seen unpainted effect in play. A painted beam body (three frames, tileable), a
   wave ring and a dial face would remove the last "vector" look from the hero's attacks.
5. **Enemy health bars and boss pointer** (`drawEnemyHp`, `drawBossPointer`): plain rectangles and a flat arrow beside painted foes.
   A small painted bar frame plus a painted off-screen arrow.
6. **Boss gauge** (`drawBossGauge`): the armor pips next to the boss; the HUD pip art exists for the boss overlay only.
7. **Locked-exit padlock** (`drawGateLock`) and **grid taps** (`drawGrid` in `hazardsRender.js`).
8. **Airship effects** (`drawFlightFx`, `drawRocket`): exhaust, rocket trails and the hurt flashes of stage 5.
9. **Wind ribbons of updrafts** (`drawHazardsBack`): the vent at the foot is painted, the column itself is strokes.
10. **Scorch marks** (`drawScorches`) and the **ride-in robot glue pieces** (`drawMechBlock`, `drawMechRig`).
11. **Crumbling-slab fallback marks** (`drawCrumbleMarks`): only seen before `prop/slab` has loaded.

### 4b+. Painted on 2026-12-04 (Art Desk)

- **Spark critter** (`anim/critter`, sheet `foe-critter`: four idle poses, four hop poses), drawn by `drawCritter`; the ink chick stays as
  the fallback.
- **Dash sign** (`ui/sign-dash`), the board before every charged field (roadmap #13), with the dash key on a keyboard.
- **Touch stick** (`ui/stick-base`, `ui/stick-knob`; `ui/stick-arrow` is unused since the flick-up helper went): the joystick in
  `TouchControls.vue` wears them; the CSS ring and ball stay as the fallback (4c's first item).
- The airship drops (roadmap #14) reuse painted foes and the painted ship; the far walker (#13) is a silhouette drawn in code on purpose
  (an inked IK rig whose feet stay planted; a painting could not walk).

### 4b+++. Painted on 2026-12-14 (Art Desk)

- **Volt sign** (`ui/sign-volt`, sheet `sign-volt`, 1 x 1), the board at Threshold's start (secondAct.js): split in two, a bar past
  its mark over a gold slab the ball stands on, and a bar short of it over a dashed slab the ball falls through. `drawVoltSignFace`
  stays as the fallback. (The first roll came back as two signs with lightning across them: the prompt now forbids both.)
- **Storm gate caps** (`air/gate-a`, `-b`, `-off`, `-flash`, sheet `air-gate`, 2 x 2): the emitter caps of Sky Raid's storm gates
  (flight.js GATE), lit in two flicker frames, overloaded for 0.3 s after a hit, spent after it. The face strip is the bottom edge:
  the top cap hangs from the gap's edge, the bottom one is the same painting mirrored. The ink bars stay as the fallback.

### 4b++. Painted on 2026-12-12 (Art Desk)

- **Charge sign** (`ui/sign-charge`, sheet `sign-charge`), the board before Generator Yard's armored turret: a charged ball, the thick
  beam, an armor plate cracking. `drawSigns` draws it and hangs the hero's own charge ring on its corner (`drawChargeTag`: the shot
  button's icon in a socket, the six cells filling) — the painting says what, the tag says hold. `drawChargeSignFace` stays as the
  fallback.
- **The hero's airship in the sky** (`drawEscort`, hooks.js ESCORT): its engine jet in three flicker frames (`air/jet-a`, `-b`, `-c`)
  and its cannon bolt (`air/bolt`), sheet `air-escort` (2 x 2). The hull is `air/ship-fly`, the ship of the airship stage, on purpose:
  the ship the player sees here is the one they fly later. The gradient jets and line tracers stay as the fallback.
- **The sleep mark** (`fx/snooze-z`, sheet `fx-snooze`, 1 x 1): the Z that rises off a sleeping foe (`drawSnooze`: Generator Yard's
  nest of five sleepers). One painting drawn three times, small to big, fading as it rises (`snoozeMark`). The inked strokes stay
  as the fallback while it loads.

### 4c. Interface pieces that are CSS, not painted

The painted UI kit covers plates, buttons, sockets and the energy and progress bars. Still plain CSS or tech plates, so a little off the
painted look beside them:

- ~~**The touch joystick**~~: painted 2026-12-04 (above).
- **The four touch action buttons** use `+tech-hex` plus a painted skin only on some skins; worth one painted hexagon per colour.
- **Key caps** (`.cap` in the key legend, `kbd` on the weapon, tank and Bolt chips, the Controls tab's `.bind-key`): CSS keycaps; one painted
  keycap (and a wide one for Space) would unify the legend, the chips and the Controls tab.
- **Options tabs and the key-binding rows** (`OptionsModal.vue`): tab buttons and row plates are flat CSS.
- **Coach overlay pieces** (`tutorialDraw.ts`): the dim with halftone, the spotlight rings, the dashed arrow (`drawArrow`), the tag
  plates, the countdown and hold rings and the plate-crack are inked canvas shapes. The check, cross, mice and hand are painted now.
- **Generic form controls** (`FSwitch`, `FSelect`, `FSlider`): the switch track and knob, the select list and the slider.

### 4d. Left procedural on purpose

Particles, rings, puffs, debris and floating labels (tiny and many per frame), tutorial text marks, the slick-wall fallback.

### 4e. Suggested order

1. Section 4a: four drawing changes, no painting, the B-side rooms look right at once.
2. Section 4b items 1 (vaults), 4 (weapon effects) and 5 (health bars): the most visible gaps.
3. Section 4c: one painted keycap and one painted joystick base and knob.
