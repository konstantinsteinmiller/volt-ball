# Volt Ball: Game Implementation Plan

This is the execution checklist behind `smash-success-hit-roadmap.md` and the
2026-11-26 evaluation report. If work is interrupted, resume from the first
unchecked box. Every step names the engine seam it touches, so it can be picked
up cold.

- **Engine:** `src/game/volt/*.js` (plain ES modules, Canvas2D, a fixed 120 Hz
  step) inside the Vue 3 + Vite shell taken over from trials-of-faith. The HUD and
  menus are Vue (`src/components/volt/`), built on the tech-plate F-kit, and they
  reach the engine through `src/game/volt/host.ts`.
- **Dev:** `pnpm dev`. In dev builds F2 opens the level editor, and the debug API
  is `window.__prism` (`snapshot`, `loadLevel`, `tick`, `pin`, `setMove`,
  `jump`, `dash`, `hold`, `setVolt`, `win`, `die`, `skipIntro`).
- **Verify:** `pnpm test`. `tests/volt/routes.test.ts` is the route bot,
  `tests/volt/i18nKeys.test.ts` covers every key, and `tests/i18nParity.test.ts`
  checks the 39 locales.
- **Builds:** one per portal (`pnpm build:crazy-web`, `build:poki`, … in package.json).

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
- [x] Keep the debt grace (it's a good near-death comeback) and make it legible:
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
- [x] **Run dust:** sparks at the feet on landing (scaled by fall speed) and on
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
- [x] Muzzle recoil: a ring pulse at the player and dust kicked back opposite
      the fire direction.

### B4. Radial (`drawRadial`)
- [x] The ring becomes 12–24 jagged bolt segments around the circumference,
      with spokes to every enemy, switch and conductor it touches.

### B5. Hits, kills and chain lightning
- [x] Enemy hit: a white flash (already there), a knockback nudge, and a damage
      tick label for big hits only.
- [x] Kill: a **chain-lightning** bolt from the killing shot to the corpse, a
      shard burst in the enemy's colour, and capsules popping out with
      magnetism (capsules within 120 u accelerate to the player).
- [x] Hitstop: 0.05 s on kills, 0.12 s on a boss crack (exists).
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
- [x] Footstep ticks, a wall-slide crackle loop, landing thuds scaled by
      impact speed.
- [x] The charge sound rises continuously, ending in a "lock" tone at full
      charge.
- [x] Kill crunch plus capsule arpeggio pitches step up within a 1.5 s combo
      window.
- [x] A low drone while Volt < 25% that fades with recovery (tension audio).
- [x] Mute is respected everywhere, including any ad pause later.

### B8. Feedback rules (from the playbook)
- [x] Every refused input answers. Firing with too little Volt gives a dull
      fizz and a bar flash.
- [x] Every damage source is telegraphed at least 0.3 s ahead (traps, turrets,
      the boss).
- [x] Every boss attack has a readable wind-up shape, not only a colour.

---

## C. Futuristic UI (Phase 1), copied from `__p/mega-droid`

Source: `mega-droid/src/assets/css/_tech.sass` (the tech plate),
`tokens.sass` (the palette) and the Russo One font. Port them into the plain
CSS string in `ui.js`. No Vue.

- [x] Bundle Russo One locally. Portals forbid font CDNs, so copy the woff2
      through `@fontsource/russo-one` (imported in main.ts).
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
- [x] Verify a dpr-3 screenshot of each corner (the cut edge is continuous) and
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
- [x] Armor crack: hitstop, slow-mo, armor plates flying off as debris, and the
      boss's colour shifting to angrier tones on each crack.
- [x] A defeat spectacle: chain explosions for 1.5 s, the screen washing white,
      then the result card.
- [x] A boss health bar on the HUD (a tech plate with armor pips) instead of
      pips over its head.

### D4. Verification
- [x] A headless bot route clears level 1 and level 2 using only intended
      verbs.
- [x] The boss is beatable from the perches. Record the first-timer death
      positions (playbook onboarding skill).
- [x] Screenshots of every beat, run through `blur-probe.mjs image`. Run
      `blur-probe.mjs live` before shipping.
- [ ] A performance check: frame time p95 under 8 ms on a 4× CPU throttle, with
      bloom on. **Not met in headless Chrome; needs a real phone.** Unthrottled,
      the frame (step + draw) is p50 1.9 ms / p95 3.3 ms. Under a CDP 4× throttle
      it reads p50 30 ms / p95 67 ms, but 42 % of that is native canvas flush
      (`(program)`), which the throttle inflates super-linearly (2× gives p95
      21 ms). The one JS hotspot it found, Vue re-rendering the whole HUD on
      every Volt tick, is fixed (VoltMeter split + quarter-percent writes).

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
- 2026-11-27 (day): **Storm Ink art direction, in the game.**
  - The user picked style B.
  - Production v1 cuts the approved sheets rather than re-rolling them, since each re-roll is a different hand. 48 sprites come out of `scripts/art/volt/slice.mjs`, which keys magenta, finds objects, drops captions and cuts by grid or cluster.
  - The renderer draws one painted body per state. Squash, stretch, arcs, rings and bursts stay code; painted per-frame character cycles repaint the character (ANIMATE.md).
  - The procedural layer moves to Storm Ink: ink-contoured lightning, slate slabs with halftone, the palette, and a baked darkened backdrop plate.
  - The stage backdrops, the burst flipbooks and the painted UI kit are painted text-only (this Gemini account refuses attachments) by `scripts/art/volt/paint.mjs`.
  - The art layer can be switched off with `?art=off` and has a build flag. The art-index import means no missing sprite is ever requested.
- 2026-11-27 (dawn):
  - Energy tanks are in: route-tested, saved (`found` only grows), with a HUD chip, all 39 locales.
  - A design bug from before tonight: a full player's capsules tipped them OVERPOWERED on stages 1–3 (the chimney-summit big capsule at about 95 % reached 129 %), so the stage-1 turret died to OVERPOWERED contact instead of the perch shot it exists to teach. Stages 1–3 now refuel to 100 % and no further (`noOvercharge`); stage 4's finale still teaches OVERPOWERED. A test pins it.
  - `window.__prism` is now installed only in dev builds and on localhost.
- 2026-11-27 (later still): two more fixes.
  - The coaching hint now names what works against each boss: height plus charge for the Gunner and Diver, the relays first for the Warden, and "hold the charge, it comes to your height" for the Overlord (39 locales).
  - The preview-video scenarios are ported to Volt (`pnpm preview:video`, `preview:video:cg`): the Gunner fought from the perch, to the new-weapon result card. The CrazyGames cover frame is used once a cover exists.
- 2026-11-27 (late): the remaining stages and bosses brought under test.
  - Stages:
    - `tests/volt/levelRules.test.ts` lints every stage: nothing hostile near spawn, a capsule budget, an exit or a boss. Stages 7, 8, 10 and 11 had rule fixes, not four-beat rebuilds.
    - Stage 5 (Sealed Vault) is reworked in four beats and route-tested in `tests/volt/vault.test.ts`.
  - Bosses (bot-verified in `tests/volt/bossFight.test.ts`):
    - Diver: 4 plates, a dive costs 16 %.
    - Warden: a relay hunter wins.
    - Overlord: 6 plates, enrage over the last third.
    - All re-tuned after a crack's homing drops were cut from three big capsules to one big and one small. Three bigs tipped a perch player Overpowered, with contact immunity, mid-fight. The preview take showed it.
  - Progression:
    - Weapons: Storm Feather (Diver) and Boomer Coil (Warden) join the Arc Mortar.
    - Medals: Speed, Power and Untouched per stage.
- 2026-11-27 (later): Phase 1 decisions applied and Phase 3–4 work begun.
  - Done:
    - **Boss:** the death hint after two deaths in one arena (all 39 locales), and the Gunner at 6 plates with escalation by the share lost and homing crack drops. The 10-seed sim: perch play wins 10 of 10 (about 17 s for a perfect player after the capsule fix).
    - **Ads:** the paced interstitial after the result card, with every await capped, and the rewarded continue.
    - **Progression:** per-stage bests with "New best!", happy moments on boss kills, and the Arc Mortar (Q / LB / HUD chip, unlock banner).
    - **Stage 4 THRESHOLD:** route-tested beat by beat on the real engine step, with the meter marking the 50 % line.
  - Caught: a sass block pasted into a pug template passed the type-check (vue-tsc does not parse pug); crawling the dev module graph found it. Run `crawl` after template edits.
- 2026-11-27: **Phase 1 juice and audio complete.**
  - Done:
    - Audio: synthesised layers for the debt heartbeat, footsteps, the
      wall-slide crackle, a rising charge tone with its lock, a combo
      pentatonic on kills and capsules, and the low-Volt drone. All of them
      are under the master gain, and silenced on pause, menus and stage end.
    - Effects: muzzle ring and recoil dust, turn dust, an enemy knockback nudge,
      damage numbers for big hits, and hitstop on every kill.
    - Boss: armor plates tear off as debris, the jaw splits on the wind-up with
      a tracer fan, turrets draw an aim line, and the defeat washes the screen
      white.
    - The stage select fits phone landscape (4 × 3) and tall portrait (2 × 6),
      and long German names stay inside the cards.
  - Verified: `tests/volt/bossFight.test.ts` (the real engine step) shows a perch
    charger beating the Gunner on 3 seeds, while a floor player can't crack it.
    The blur probe rates 19 of 20 captures SHARP (the soft one is the deliberate
    white wash), and the dpr-3 corner edges are continuous.
  - The first-timer heatmap (`HEATMAP=1`, written to `reports/death-heatmap-l3.json`):
    - The perch charger wins 10 of 10 runs, median 16.9 s, with no deaths.
    - The half-charge, floor-charge and floor-spam habits win 0 of 10. They
      die every 11–17 s, from debt they spent themselves.
    - Tuning decision pending: the boss is short for an expert and a wall for a
      first-timer.
- 2026-11-26: **migrated to the trials-of-faith architecture.**
  - Changes:
    - The Vue 3 + Vite shell now hosts the engine in src/game/volt.
    - The tech-plate F-kit from mega-droid replaces the painted Rune & Gold kit.
    - Russo One is the UI face, led per language only where it covers every letter (measured).
    - Progress lives in the single save blob.
    - The engine follows the pause and audio gates.
    - The portal gameplay bracket follows the stages.
    - The UI strings are in all 39 locales.
    - The dice-duel code and its assets are removed.
  - Verified: type-check is clean and all 64 test files pass, including the route bot. The browser
    gameplay gates pass in dev and in a CrazyGames production build. The blur probe is SHARP on
    desktop and phone, and the canvas renders at ratio 1.00 at dpr 3.
- 2026-11-27 (evening): the art direction changed with the user:
  - the hero is a limbless lightning ball (painted body, code face);
  - every enemy and boss is a cute cut-out rig (`render.js` RIGS and BOSS_RIGS, sheets `rig-a`, `rig-b` and `rig-bosses`).
  - A first playtest of levels 1 and 2 drove a fix list: the self-kill charge, silent damage, untaught wall-jump, mixed verbs, the legend covering play, the narrow portrait view and a flat beam. All are fixed.
  - Cosmetic effects draw from `Math.random`, gameplay from the seeded `rng`.
