# Art todo: what is still drawn by code instead of painted

Audit of 2026-11-30 (roadmap #10). Method: every art key the code asks for was checked against the art index (all present),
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
