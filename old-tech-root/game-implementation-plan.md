# Volt Flicker: Game Implementation Plan

This is the execution checklist behind `smash-success-hit-roadmap.md` and the
2026-11-26 evaluation report. If work is interrupted, resume from the first
unchecked box. Every step names the engine seam it touches, so it can be picked
up cold.

- **Engine:** `.c3-build/run/prism/*.js` (vanilla ES modules, Canvas2D, a
  fixed 120 Hz step).
- **Dev harness:** `node .c3-build/serve.mjs`, then open `/run/`. The debug API
  is `window.__prism` (`snapshot`, `loadLevel`, `tick`, `pin`, `setMove`,
  `jump`, `dash`, `hold`, `setVolt`, `win`, `die`).
- **Export:** `pnpm build:construct-crazygames` (`.c3-build/export-html5.mjs`).

The quality bar comes from the GDD: high fidelity, never "good enough". Every
interaction gets feedback, and VFX stay inside the CPU/GPU budget (no
per-frame allocations in hot paths, pooled particles).

---

## A. Foundations (Phase 1)

### A1. Volt economy: make spending a decision (`tuning.js`, `levels.js`)
- [x] `enemyContactDrain` 18 → 10, `enemyBulletDrain` 8 → 6,
      `bossBulletDrain`/`bossBulletDmg` 9 → 7, `trapDrain` 20 → 14.
- [x] Levels 1–3: capsules become rewards for detours, risks and kills. A level
      holds at most about 8 placed capsules, and big ones only at secrets or
      after a test.
- [ ] Keep the debt grace (it's a good near-death comeback) and make it legible:
      a heartbeat sound and a red vignette while in debt.
- [x] Charge cost preview: while charging, the HUD Volt bar shows a ghost
      segment for what the shot will cost. It turns red when the shot would
      put you into debt.

### A2. Controls (`game.js`, `ui.js`)
- [x] Remove Ctrl and Shift as skill keys, because of the Ctrl+W tab-close trap.
      The bindings become:
  - Move: A/D or arrows
  - Jump: Space, W or Up
  - Dash: E, L or the shift keys
  - Beam: J or the left mouse button
  - Radial: K or the right mouse button
  - Pause / levels: Esc or P
- [x] **Gamepad** (Standard Gamepad API, polled in `_frame`): left stick or
      D-pad to move, A to jump, X to beam (hold), B to radial (hold), RB/RT to
      dash, Start to pause. The polling must not allocate.
- [x] Release all held inputs on `blur` and `visibilitychange` (no stuck charge).
- [x] The first-screen key legend shows only what the current level needs. It
      is set per level (`level.legend`) and fades out after each action is used
      once.

### A3. Native-resolution rendering (`game.js` `resize`)
- [x] Draw at the full `devicePixelRatio` (cap 3). Bloom stays at `bloomScale`,
      so the cost is bounded.
- [x] Overpowered aura: cut its full-screen-radius glow so it no longer softens
      the frame. Re-run the `blur-probe` image check on an Overpowered capture.

---

## B. Juice and lightning art (Phase 1, procedural)

All draw helpers live in `render.js`. New particle types go in `juice.js` using
the existing `ParticlePool`.

### B1. Lightning primitive
- [x] Add `bolt(ctx, x0, y0, x1, y1, opts)`, a midpoint-displacement polyline
      with optional branches. It is drawn in two passes: a wide, faint
      colour glow, then a thin white core. It is seeded per frame so it
      flickers, and stores no state.

### B2. Player (`drawPlayer`)
- [x] **Surface arcs:** every ~0.12 s the core snaps 1–3 bolts to the nearest
      solid within `90 + 110·volt` units (a cheap ray probe in 8 directions).
      Those are the "lightning that spans out".
- [x] **Enemy arcs:** a bolt to any enemy within 140 units, which reads the
      threat.
- [x] **Wall-slide sparks:** a particle stream at the contact point while
      `sliding`.
- [ ] **Run dust:** sparks at the feet on landing (scaled by fall speed) and on
      direction changes.
- [x] **Squash and stretch:** the core stretches with |vy| and squashes on
      landing (a 0.12 s spring).
- [x] **Charge build-up:** arcs pull inward and the core shrinks as the beam
      charges. At full charge the ring flashes white, the sound locks onto a
      pitch, and a 2 px tremble starts on the player only (not the camera).

### B3. Beam (`drawBeam`, `skills._fireBeam`)
- [x] Replace the white rectangle with a **forked main bolt** plus 3–7 branch
      bolts inside the damage band. Thickness and branch count scale with
      charge. The max shot gets a white core, a cyan sheath, and a
      **flash-frame**: one frame of near-white, then decay.
- [x] An impact burst where the beam stops (wall or breakable): sparks plus a
      scorch decal that fades over 1.2 s.
- [ ] Muzzle recoil: a ring pulse at the player and dust kicked back opposite
      the fire direction.

### B4. Radial (`drawRadial`)
- [x] The ring becomes 12–24 jagged bolt segments around the circumference,
      with spokes to every enemy, switch and conductor it touches.

### B5. Hits, kills and chain lightning
- [ ] Enemy hit: a white flash (already there), a knockback nudge, and a damage
      tick label for big hits only.
- [x] Kill: a **chain-lightning** bolt from the killing shot to the corpse, a
      shard burst in the enemy's colour, and capsules popping out with
      magnetism (capsules within 120 u accelerate to the player).
- [ ] Hitstop: 0.05 s on kills, 0.12 s on a boss crack (exists).
- [x] Player hit: a red chromatic flash (two offset redraws of the core), a
      0.25 s red vignette, and a Volt-bar shake in the HUD.

### B6. World dressing
- [x] Platforms get a top neon edge, inner circuit traces (deterministic per
      platform, cached to an offscreen canvas per level), and a dark gradient
      body.
- [x] Breakables become **energy crystals** with facets, plus cracks that grow
      with damage. On shatter they emit 12 crystal shards with gravity, plus a
      capsule.
- [x] Doors become a forcefield with scrolling scanlines that dissolves upward
      when opened.
- [x] Traps become arc-emitter strips with a visible charge-up (0.3 s
      telegraph) before arming.
- [x] Switches become conductor nodes. Off: a dim ring. On: a bolt runs along a
      wire to the door it opens, so the cause and effect are visible.
- [x] Exit becomes an **extraction gate**: twin pylons with a bolt between them
      that intensifies as you approach. On entering, the player is pulled in
      and teleports out as a vertical bolt.
- [x] **Parallax backdrop:** 3 layers (far storm clouds with rare sheet
      lightning, mid circuit towers, near cables), cached per level.

### B7. Audio (`audio.js`, procedural)
- [ ] Footstep ticks, a wall-slide crackle loop, landing thuds scaled by
      impact speed.
- [ ] The charge sound rises continuously, ending in a "lock" tone at full
      charge.
- [ ] Kill crunch plus capsule arpeggio pitches step up within a 1.5 s combo
      window.
- [ ] A low drone while Volt < 25% that fades with recovery (tension audio).
- [ ] Mute is respected everywhere, including any ad pause later.

### B8. Feedback rules (from the playbook)
- [x] Every refused input answers. Firing with too little Volt gives a dull
      fizz and a bar flash.
- [ ] Every damage source is telegraphed at least 0.3 s ahead (traps, turrets,
      the boss).
- [ ] Every boss attack has a readable wind-up shape, not only a colour.

---

## C. Futuristic UI (Phase 1), copied from `__p/mega-droid`

Source: `mega-droid/src/assets/css/_tech.sass` (the tech plate),
`tokens.sass` (the palette) and the Russo One font. Port them into the plain
CSS string in `ui.js`. No Vue.

- [x] Bundle Russo One locally. Portals forbid font CDNs, so copy the woff2
      into `.c3-build/run/prism/fonts/`.
- [x] Tokens become CSS custom properties: `--ui-ink`, `--ui-cyan`, `--ui-gold`,
      `--ui-danger`, `--ui-edge` and so on.
- [x] **Tech plate material:** two cut corners via `clip-path`, the neon edge
      drawn down the cuts, corner brackets, and an inset glow. States are
      recoloured through CSS variables.
- [x] HUD top bar: the level plate (stage number in a hex socket plus the
      name), and a **Volt bar** with ruler ticks every 10%, a cut fill, a cost
      ghost segment (A1), and Overpowered / debt states.
- [x] Icon buttons become hex sockets with all six sides stroked.
- [x] Message cards ("STAGE CLEAR", "RETRY") become tech plates with a title
      bar, stats (time, Volt left, hits taken) and action buttons. A gold
      plate marks the primary action.
- [x] The stage-select modal becomes a grid of tech-plate cards (number, name,
      a boss marker for boss stages). It is the precursor of the Phase 4 3×3
      boss select.
- [x] Touch controls become tech-plate buttons with at least 44 px targets, and
      their pressed state is visible.
- [ ] Verify a dpr-3 screenshot of each corner (the cut edge is continuous) and
      run the blur probe.

---

## D. Levels 1–3 (Phase 1), built in the four beats (teach, develop, twist, test)

Level rules: no damage within ~3 s of spawn; enemies sit on terrain features;
capsules are rewards. Verify every route with a headless bot driving
`Player.update`, as roadmap #11 did.

### D1. Level 1, "Spark" (movement plus the charged shot from height)
- **Teach:** a safe run, a hop, a gap, then a wall-jump chimney with no
      enemies. A capsule sits on top as the reward.
- **Develop:** a walker on a ledge below, and a perch above it. Teaches that
      shooting down a lane from height is safe.
- **Twist:** an armored turret behind a low wall that can't be hit from the
      floor. Wall-jump to the perch, then charge a big shot across the gap.
- **Test:** a breakable crystal sealing the exit corridor, plus a gap that is
      too wide to jump. A full-charge shot breaks the crystal, and its recoil
      (the beam-jump) carries you across. The extraction gate follows.
- Legend: Move, Jump, Beam (hold). Dash and Radial are introduced in level 2.

### D2. Level 2, "Conductor" (dash, the radial through walls, conductors)
- **Teach:** a dash gap with a floating capsule mid-gap.
- **Develop:** a conductor node visible behind glass. A radial burst passes
      through the wall, powers it, and a lift starts.
- **Twist:** the lift runs while powered and drains while unpowered. A shielded
      drifter needs the radial blast too: one burst for two jobs.
- **Test:** a vertical shaft climb (wall-jump plus lift) to a vantage over the
      gate turret. Charge from height, then drop to the extraction gate.

### D3. Level 3, "Gunner" boss polish
- [x] Raised perches at both sides and in the middle. The spread volley is
      aimed low, so height is safety, and the core opens downward only
      during the wind-up, so a shot from the perch connects. This rewards
      "height plus charge".
- [x] A boss intro: the camera pans to the boss, its name plate slides in on a
      tech plate, and there is a 1.2 s lock before control returns.
- [ ] Armor crack: hitstop, slow-mo, armor plates flying off as debris, and the
      boss's colour shifting to angrier tones on each crack.
- [ ] A defeat spectacle: chain explosions for 1.5 s, the screen washing white,
      then the result card.
- [x] A boss health bar on the HUD (a tech plate with armor pips) instead of
      pips over its head.

### D4. Verification
- [x] A headless bot route clears level 1 and level 2 using only intended
      verbs.
- [ ] The boss is beatable from the perches. Record the first-timer death
      positions (playbook onboarding skill).
- [x] Screenshots of every beat, run through `blur-probe.mjs image`. Run
      `blur-probe.mjs live` before shipping.
- [ ] A performance check: frame time p95 under 8 ms on a 4× CPU throttle, with
      bloom on.

---

## E. Later phases (summary; see the roadmap)
- **Phase 2:** choose 1 of the 3 painted art styles. Sprite overrides go
  through `art-generation-pipeline`, behind a flag with a procedural fallback.
- **Phase 3:** CrazyGames SDK (`gameplayStart`/`gameplayStop`, `happytime`),
  cloud save, midgame ads between stages only, ad-audio mute, the cover and
  thumbnail A/B, i18n.
- **Phase 4:** a 3×3 boss select, a weapon system with per-weapon Volt costs,
  five new gimmick stages, and the rebuild of levels 4–12 into boss stages
  plus the castle.
- **Phase 5:** medals, hidden energy tanks, boss rush, a telemetry funnel.

---

## Progress log
- 2026-11-26: plan written. Executing A → B → C → D on levels 1–3.
- 2026-11-26: A, B (mostly), C and D landed on levels 1–3. Still open:
  - the debt heartbeat sound
  - B7 audio layers (footsteps, slide loop, combo arpeggio, low-Volt drone)
  - run dust on direction changes
  - boss armor-plate debris, and the core opening downward during the wind-up
  - the death heatmap
  - the throttled perf p95 check
  - the dpr-3 corner check of every plate
