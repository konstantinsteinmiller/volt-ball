# Volt Ball: Smash-Success-Hit Roadmap (CrazyGames)

Goal: turn Volt Ball into a top-performing **CrazyGames** platformer. It should
stay a real 2D Mega Man 2-style platformer, so no daily missions and no daily
rewards. You clear a stage, get past its obstacles, and reach an extraction gate
or a boss.

Targets: **10+ min average playtime** (15+ is a stretch), **5%+ thumbnail CTR**
and **10%+ D1 retention**.

Engine: `src/game/volt/` inside the Vue 3 + Vite portal shell (migrated from
the trials-of-faith codebase on 2026-11-26). The tech-plate F-kit renders the UI,
one blob (`volt_ball_state`) holds the save, and there is one build per portal.

---

## 1. Assessment (2026-11-26)

| | Score | Note |
|---|---|---|
| Premise | **7–8/10** | Volt is health, ammo and clock in one meter. That is a one-thumbnail hook. |
| Current build | **4–5/10** | Level design, art and controls hold it back. All three are fixable. |

### Strengths
- **The hook.** Every shot spends the meter that keeps you alive.
- **Mega Man X-grade movement.** Coyote time, jump buffering, wall slide and wall
  jump, double jump, dash, and beam-jump recoil from a charged shot.
- **Four bosses with distinct brains:** gunner, diver, warden and overlord.
  They already have telegraphs, hitstop and slow-mo.
- **Overpowered state:** a built-in power-fantasy moment.

### Blockers (measured in headless Chrome)
1. **The tension doesn't bite.** The drain is 0.5%/s, about 200 s to empty.
   Level 4 holds 17 capsules, 7 of them big. Meanwhile one enemy bump costs 18%:
   holding right lost 27% Volt in 1.4 s on level 4 and in 1.7 s on level 11.
   Volt is lost to bumps, not spent on choices.
2. **Flat levels.** They are floors and rectangles with patrollers scattered
   along them, not authored screen-by-screen problems.
3. **The art reads as programmer neon.** Only the player crackles. The max beam
   is a white rectangle, breakable walls look like wooden planks, and the
   screen is mostly empty navy.
4. **Control trap.** Radial was on Ctrl and jump on W, so Ctrl+W closes the
   browser tab, and a page cannot block that. The first screen also teaches
   five actions with two-key combos.
5. **Short, and not on a portal.** There are 8 stages plus 4 boss arenas, with
   no SDK, no cloud save and no `gameplayStart`/`gameplayStop`. The pixel ratio
   is capped at 2, so 3× phones render below native resolution.
6. The Overpowered state's bloom measured SOFT on the sharpness probe
   (0.176 against the 0.18 line).

### Platform fit
| Platform | Fit | Why |
|---|---|---|
| **CrazyGames** | Best | Desktop-heavy, keyboard players, harder action games accepted. **Launch here first.** |
| Poki | Possible | Younger, more mobile audience; the playtest judges the first minutes. Needs excellent onboarding and touch controls. |
| YouTube Playables | Weak | Instant comprehension and short sessions on phones. Skip it, or make a separate bite-size spin-off. |

### Targets, judged from the build (not from portal data)
- **10+ min playtime: realistic.** Retries build long sessions. It needs about
  15–20 good stages and a fair difficulty curve.
- **15+ min playtime: stretch.** The median player must be unable to finish the
  campaign in one sitting.
- **5%+ CTR: achievable.** It depends almost entirely on the cover image and the
  title. Today's visuals wouldn't get there.
- **10%+ D1 retention: the hardest.** It comes from an unfinished campaign plus
  a save that works, which is what the boss select provides.

---

## 2. The core idea: Mega Man 2's own retention engine

**Boss select instead of dailies.** Pick from eight boss stages in any order.
Beating a boss unlocks its weapon, and each weapon spends Volt differently.
- **A reason to come back:** "I still have four bosses left."
- **Replay value:** "Which order is easiest?"
- **A loadout:** your premise grows into the whole game.

Proposed bosses, weapons and stage gimmicks. These are proposals, and the costs
are starting values to tune.

| Boss | Weapon (Volt cost) | Stage gimmick (Volt as world currency) |
|---|---|---|
| Gunner (exists) | Arc Mortar (6%) | Conductors you charge to power movers |
| Diver (exists) | Storm Feather (5%) | Updraft vents and long drops |
| Warden (exists) | Boomer Coil (6%) | Relay doors and blink chases |
| Blackout (new) | Flash Pulse (8%) | Dark stage: your glow is your light radius |
| Tide (new) | Shock Wave (7%) | Water that a radial blast electrifies |
| Rail (new) | Rail Dash (4%) | Power lines you dash-grind along |
| Threshold (new) | Phase Shield (10%) | Platforms that exist only above 50% Volt |
| Magnet (new) | Polarity Shot (6%) | Pull and push metal platforms |
| **Overlord (exists)** | n/a | Final castle after all eight |

### Stage grammar: four beats per stage
1. **Teach:** the gimmick is shown safely, with no way to die from it.
2. **Develop:** it is combined with enemies and terrain.
3. **Twist:** it is used in a new way.
4. **Test:** mastery, then the extraction gate or the boss door.

Build stages around the verbs players love most: **height plus the charged shot.**
- Wall-jump shafts that lead to vantage points.
- Turrets you can only kill by charging from above.
- Gaps you can only cross with a beam-jump.
- Boss weak points exposed only from high ground.

Level rules:
- Enemies sit *on terrain features* (ledges, shaft tops, pit edges), never on
  the spawn floor.
- No damage source within the first ~3 s of a stage.
- Capsules are rewards for a detour or a risk, not a carpet.

---

## 3. Phased plan

### Phase 1: Levels 1–3 vertical slice (NOW; ignore levels 4–12)
Prove the whole recipe on the first three levels before building more content.

- [x] **1.1 Volt economy rebalance.** Contact damage 18% → 10%, bullet damage
      8% → 6%. Fewer capsules, placed as rewards. The charged shot is the
      spending decision. Keep the 0.5%/s drain.
- [x] **1.2 Control fix.** Remove Ctrl. The bindings become:
  - Move: A/D or arrows
  - Jump: Space, W or Up
  - Dash: E or L
  - Charge shot: J, Shift or left mouse button
  - Discharge: K or right mouse button
  - Pause: Esc

  Add **gamepad** support (standard mapping). The first-screen legend shows only
  what level 1 needs.
- [x] **1.3 Level 1 rebuild, "Spark".** Four beats teaching move, jump and wall
      jump, then the charged shot from height, then the beam-jump. No damage
      near spawn. Ends at an extraction gate.
- [x] **1.4 Level 2 rebuild, "Conductor".** The gimmick is **conductors**:
      shooting or discharging a conductor node *spends Volt* to power a mover
      or a door. A wall-jump shaft leads to a vantage turret, and a radial
      blast reaches a switch through a wall.
- [x] **1.5 Level 3, Gunner boss polish.** Weak-point windows are reachable
      from high ground (raised perches). Telegraphed volleys. Capsule drops on
      each armor crack stay.
- [x] **1.6 Lightning art pass (procedural first).**
  - The beam becomes a forked bolt with branches, not a white rectangle.
  - The player's arcs jump to nearby walls and enemies.
  - Sparks while wall-sliding.
  - Chain lightning on kills.
  - Breakables become cracked energy crystals, not wooden planks.
- [x] **1.7 Futuristic tech-plate UI, copied from `__p/mega-droid`.**
  - Russo One font.
  - Cut-corner plates with the neon edge drawn down the cuts.
  - A Volt bar with ruler ticks.
  - Hex icon buttons.
  - A stage-select modal and the win/lose cards in the same material.
- [x] **1.8 Render sharpness.** Draw at the native pixel ratio (no cap of 2),
      and keep the bloom from making Overpowered SOFT.
- [x] **1.9 Verify.** A headless physics bot clears levels 1–3, the sharpness
      probe passes, and a first-timer death heatmap is recorded.

### Phase 2: Art direction locked
- [x] Choose one of the **three art styles** in the art-style report (painted with
      Art Desk). Each style covers every element in §4. **Picked: B, Storm Ink**
      (2026-11-27).
- [x] Hand-painted sprites go through `art-generation-pipeline`, behind an
      art-override flag so the procedural fallback stays.
      - Sprites: 48 are cut from the approved Storm Ink sheets by `scripts/art/volt/slice.mjs`. That covers the hero's 9 states, 7 enemies plus the shield bubble, the 4 bosses intact and cracked, the props, pickups and shots, and the backdrop plates.
      - Renderer: the procedural layer is restyled to match, with ink-contoured lightning, slate slabs with halftone and the Storm Ink palette.
      - Switch: `?art=off`, `__art.off()`, or the `VITE_ENABLE_ART_OVERRIDES` build flag.
      - Motion stays code, so the paint is one body per state: painted per-frame character cycles repaint the character (ANIMATE.md).
- [x] Per-stage parallax backdrop: eight Storm Ink plates (storm city, conductor plant, Threshold ridge, vault, sky, bastion, reactor shaft, throne hall), mapped per stage in `levels.js`. Each is baked once darker and softer, so gameplay reads first.
- [x] Painted burst flipbooks (hit, death explosion, armor crack, four frames each).
- [x] Painted UI, second pass: the result card's stat boxes and badges, the HUD buttons on painted hex sockets, the stage gem, the Volt meter in the painted ruler frame, the touch pad and the key legend.
- [x] **The hero is a ball of lightning** (user direction, 2026-11-27): no limbs, no painted shadow. The Art Desk painted one body per power state (normal, drained, overcharged, hit). The body ROLLS with distance travelled, the ink face stays upright, and lightning grips the floor and walls it touches. The squash and stretch, blink, frown, wince and droop are drawn in code, so every frame is the same character.
- [x] **Cute enemies and bosses as cut-out rigs** (user direction: cute like Mega Man X, not realistic machines). Every animated foe is painted as PARTS: body, legs, gun, rotor, drill, wings, pincer. The code moves them: a walk cycle on a distance clock, a turret that aims, glows, fires a 3-ball burst and recoils, a spinning rotor, a charger that winds up then rushes, hovering guard jets, a tank that lobs shells, boss wind-up, strike and recoil, and ink cracks per plate lost. A destroyed robot throws its own parts. Each projectile matches the weapon that fires it.
- [x] The charged shot is a FAT inked beam that shows its whole hit area, and arcs lightning to every foe it strikes. A charge can no longer kill you: it stops at what you can afford, or from 10 % Volt it goes all-in and leaves a 4 % reserve.
- [x] Storm Ink terrain: inked masonry and girders with a cream walking lip, and ground that runs on below the screen.
- [x] The hero arrives as a lightning strike at stage start, respawn and continue (the Mega Man X beam-in).
- [x] **Painted UI kit in the Volt style** (first pass: button plates per tone, the title plaque, window corners and the painted close over the F-components, in `src/assets/css/art-ui.sass`; the tech plates stay as the fallback). Take over the trials-of-faith
      painted F-component structure (corners, plaque, ribbon, studs, sprigs,
      painted buttons). Its art is restored to `src/assets/ui-kit` and
      `src/components/rune`, and the original components are kept in
      `reference/trials-of-faith-ui/`. Repaint every slot with Art Desk in the
      chosen art style, cut it with `scripts/art/ui-cut.py`, and keep the
      tech-plate CSS as the fallback.

### Phase 3: Portal launch (CrazyGames), following the `new-web-game-playbook` phases
- [x] CrazyGames SDK: `gameplayStart`/`gameplayStop`, loading events, and
      `happytime` on boss kills (GamePix `happyMoment` too).
- [x] Cloud save wiring: progress is the `volt_progress` key of the `volt_ball_state`
      blob that SaveManager mirrors to every portal.
- [x] Extend the save with unlocked bosses, weapons and best times (Phase 4).
      Personal bests per stage (time, Volt left, hits) are their own key of the
      blob; weapons derive from the stages cleared, so they need no field.
- [x] Midgame ads **between stages only**, never during play. Mute audio during
      ads. The paced interstitial (about 2 min of ACTIVE play) plays after the
      result card, on Next / Replay / Stages, as trials-of-faith shipped it; every
      ad await is capped (6 s never-opened, 60 s ceiling).
- [x] Optional rewarded ad: "continue at checkpoint with full Volt", gated on
      the ad being ready. Offered on the second death of a normal stage, once per
      run, never in a boss arena.
- [ ] Cover and thumbnail aimed at 5%+ CTR: the lightning creature arcing into a
      boss. Generate several variants and A/B test them.
- [x] i18n for the HUD strings.

### Phase 4: The boss-select campaign
- [ ] A stage-select screen in the Mega Man 2 3×3 grid (the player in the centre).
- [ ] Five new stages (Blackout, Tide, Rail, Threshold, Magnet), each built in
      the four beats. **Threshold is built** (stage 4, replacing Power Surge and
      keeping its OVERPOWERED finale); four to go.
- [x] A weapon system: each weapon has its own Volt cost, and you switch with Q
      or the shoulder buttons. Built:
      - the Gunner's **Arc Mortar** (6 %, a lobbed shell that bursts in a radius);
      - the Diver's **Storm Feather** (5 %, three piercing darts in a fan);
      - the Warden's **Boomer Coil** (6 %, a piercing loop that sweeps behind you).
      The Overlord, the finale, has none.
- [ ] Rebuild levels 4–12 into the remaining boss stages and the Overlord castle.
      - 2026-11-27: stages 2, 4 and 5 lengthened with new acts built on the stage set pieces, and the stage 6 arena gained updrafts (see the progress log).
      Done so far:
      - Stage 4 (Threshold) is new and stage 5 (Sealed Vault) is reworked in the four beats. Both are route-tested.
      - Stages 7, 8, 10 and 11 had rule fixes only: no enemies near spawn, capsules to budget. A lint over every stage enforces both.
      - Every boss is sim-verified beatable with the intended verbs. Bot results: Gunner 6 plates in about 17 s of perfect play; Diver 4 plates, 9 of 10 wins in a median 55 s with a dive costing 16 %; Warden 31–48 s with its relays; Overlord 6 plates, about half of runs won in about 60 s with about 6 deaths. These follow the capsule fix.

### Phase 5: Depth for the long tail (no dailies)
- [x] Per-stage medals for time, Volt left and no-hit: Speed (par per stage),
      Power (60 %+ left) and Untouched, derived from the saved bests. They show on
      the result card and the stage select.
- [x] Hidden energy tanks (Mega Man 2's E-tanks) behind wall-jump secrets.
      There are three: a secret ledge above stage 1's chimney, stage 4's detour top and
      stage 5's top landing. Each is found once ever and carried (max 4); T, the
      gamepad's Y or the HUD chip refills Volt to 100 %.
- [ ] Boss rush unlocked after the castle.
- [ ] Telemetry funnel: stage start, death position, clear and quit.

---

## 4. Asset list (input for the art-style report)

Every one of these must exist in each candidate art style.

- **Player:** the Volt core in idle, run, jump, wall-slide, dash, charging,
  firing, hurt and Overpowered states. Plus the lightning arc texture.
- **Enemies:**
  - patrol (walker)
  - float (drone)
  - charger (rusher)
  - shielded (with shield bubble)
  - shooter (turret)
  - tank (armored)
  - relay (warden shield node)
- **Bosses:** Gunner, Diver, Warden, Overlord, plus the five proposed (Blackout,
  Tide, Rail, Threshold, Magnet). Each needs an armor-cracked state.
- **Tiles:** ground block, thin platform, wall, moving platform, door (closed and
  open), breakable crystal (intact, cracked), trap strip (idle, armed), switch
  (off, on), conductor node (off, powered), OP-gate blocker.
- **Pickups:** small capsule, big capsule, (future) energy tank.
- **Exit:** the extraction gate.
- **VFX:** the forked charged beam (low, mid, max), the radial discharge ring,
  the tap bolt, enemy bullet, boss bullet, boomerang, feather, spark, hit burst,
  death burst, capsule pickup, Overpowered aura.
- **Backgrounds:** a 3-layer parallax per stage theme (circuit city, storm sky,
  substation, blackout, flooded plant, power lines, magnet foundry, castle).
- **UI:**
  - Volt bar frame
  - hex icon buttons: levels, mute, pause, editor
  - stage-select boss portraits
  - win and lose cards
  - touch buttons: jump, dash, beam, burst
- **Promotion:** cover 16:9 1920×1080, 9:16 1080×1920, square 800×800, and the
  logo.

---

## 5. Progress log
- 2026-11-26: assessment written; Phase 1 started.
- 2026-11-26: Phase 1 mostly landed. Done: 1.1–1.4, 1.6–1.8, and most of 1.5
  (perches, boss intro plate, HUD boss bar, anger tint, defeat spectacle).
  Verified by a headless route bot (PASS  L1 teach: hop the step + clear the gap  — x=1001 y=678 t=2.52s
PASS  L1 teach: wall-jump the chimney to the block top  — x=1641 y=338 t=1.80s
PASS  L1 chimney is NOT skippable with plain jumps  — x=1466 y=678 timeout
PASS  L1 develop: get up on the walker ledge  — x=2421 y=558 t=1.38s
PASS  L1 twist: climb the stairs to the perch  — x=2934 y=338 t=3.82s
PASS  L1 twist: perch → turret pillar  — x=3242 y=378 t=0.82s
PASS  L1 test: the crystal plug blocks the corridor  — x=3686 y=678 timeout
PASS  L1 test: plug broken → exit reachable  — x=4152 y=678 t=1.57s
PASS  L2 teach: DASH crosses the low-ceiling pit  — x=1110 y=958 t=0.87s
PASS  L2 teach: plain jumping does NOT cross it  — x=1076 y=1018 timeout
PASS  L2 teach: the dash pit is escapable (safe)  — x=866 y=918 t=0.79s
PASS  L2 develop: the tall wall blocks without power  — x=1666 y=877 timeout
PASS  L2 develop: powered lift carries you over the wall  — x=1963 y=958 t=3.06s
PASS  L2 twist: powered bridge crosses the lethal pit  — x=3202 y=958 t=2.51s
PASS  L2 test: wall-jump the chimney to the turret block  — x=3463 y=578 t=1.75s
PASS  L2 test: block top → extraction gate  — x=3567 y=578 t=0.61s
PASS  L3: high perch reachable from the 280 perch  — x=24 y=158 t=1.20s

all route checks passed, 17 checks)
  and browser gameplay gates (perch-only turret kill, max-only plug, radial-only
  conductor, perch-only boss damage). The blur probe is SHARP everywhere, the 3×
  phone ratio is 1.00, and Overpowered went from SOFT to SHARP.
  Open in 1.5: the boss core opening downward during its wind-up, and armor-plate
  debris. Open in 1.9: a first-timer death heatmap and a perf p95 check under
  throttle. Portrait play is still desktop-first: the camera shows a lot of empty
  sky in tall portrait.
- 2026-11-26: migrated to the trials-of-faith architecture (see the implementation plan log).
  Phase 3 groundwork is now in place: the CrazyGames SDK, gameplayStart/Stop, the pause and
  audio gates, cloud save, i18n for 39 locales, and a Volt logo, icons and splash.
- 2026-11-27: the night shift.
  - Phase 1 closed:
    - the boss hint after two deaths;
    - the Gunner at 6 armor plates, with escalation by the share of armor lost and crack capsules that home on the player;
    - the art-style report, published.
  - Phase 3 mostly done: the paced stage-end interstitial with capped awaits, the rewarded continue, personal bests and portal happy moments.
  - Phase 4 started:
    - the weapon system with the Arc Mortar;
    - stage 4 rebuilt as **Threshold**, platforms that exist only at or above 50 % Volt, route-tested in all four beats.
- 2026-11-27 (later): Phase 4 and 5 progress.
  - Three boss weapons are in (Mortar, Feather, Coil).
  - Stage 5 is reworked in the four beats, and every stage passes the new level-rules lint.
  - All four bosses are balanced against bot sims.
  - Medals are in.
  - Fixed: the stage select overflowed sideways on desktop. The fit probe now checks horizontal scroll and clipped cards too.
- 2026-11-27 (evening): Storm Ink production, second wave, plus a playtest of levels 1 and 2.
  - The hero is a painted, rolling lightning ball.
  - Enemies and bosses are cute cut-out rigs with real animation states.
  - The charged shot is a fat beam with hit arcs, and it can no longer kill you.
  - The terrain is inked masonry, and the HUD, touch pad and legend are painted.
  - Playtest fixes:
    - damage and enemy-hit sounds;
    - a wall-jump marker;
    - one HOLD verb;
    - the legend fades under the hero;
    - the portrait camera is wider and leads the hero.
  - Level design (SMB3 rule of three, Mega Man X secrets):
    - level 1 introduces the walker alone, then on a ledge, then under a drone, and adds an optional high route;
    - level 2 adds a secret energy tank.
  - Gameplay randomness is fully seeded, so the boss sims replay exactly.
- 2026-11-27 (night): user feedback pass.
  - The Gunner is a cute flying SAUCER, held up by three thruster flames, with its cannon swinging under the belly.
  - Bosses carry an inked armor gauge and bold glowing cracks that spark.
  - Enemies show an inked health bar after a hit.
  - Wall slide is Mega Man X style: the hero clings facing out and shoots away from the wall.
  - The charge is a painted capacitor ring:
    - six cells light up one by one;
    - sparks spiral in, and orbs orbit from half charge;
    - at full, a white-hot teal ring under a lightning crown.
  - Sound pass: `tools/sound-lab` has 31 in-game sounds × 5 ElevenLabs designs, a pick page, and picks saved to `tools/sound-lab/picks.json`. The winners will replace the synthesized sounds.
- 2026-11-27 (late night): the game is now **Volt Ball** (painted logo, app icon, save-key migration). The sound pass landed: 31 picked ElevenLabs takes play in the game (`public/audio/sfx`, 373 kB), with synthesis as the fallback.
  - **Energy:** LAST STAND (user design). An emptying shot under 25 % leaves you at 5 %, once; it re-arms above 30 %.
  - **Tutorial** (Fable 5.2 agent), first-time players only, spread over stages 1–3:
    - wordless freeze-and-lightbox lessons with a ghost demo for move, jump, double jump, wall jump and dash;
    - "the one bar": the Volt bar is born from the ball, ♥ LIFE = ⚡ AMMO, and a charge visibly spends the bar;
    - the first-boss armor lesson: only a full charge cracks a plate (−1).
  - **Gunner:** 4 plates (was 6).
  - **New stage set pieces** (`hazards.js`): spring coils, crumbling slabs (a head-bump knocks them loose), storm updrafts, sky strikes (a ledge above is shelter, and strikes fry enemies), and the blackout chase.
  - **Stage 2** gained act III, "the substation roofs": springs and crumbling slabs, taught safe and then over a lethal pit. Length 3700 → 6000.
  - **Stage 4** gained a second half: the OVERPOWERED rush, the spring tower (updraft, sky strike, crumble, floating spring) and the first blackout chase. Length 4000 → 7600.
  - **Stage 5** gained the updraft shaft, the storm roof and the alarm chase. Length 3000 → 6200.
  - **Stage 6:** the diver arena has two updraft escape columns.
  - Every new act is route-tested through the real engine (`tests/volt/acts.test.ts`), and the boss sims still pass.
- 2026-11-27 (handoff session): polish pass and the level redesign.
  - UI: painted stage select, options (slider, switch, select), boss name plate, armor bar
    and hint, ink splash and loading screens. Fixed a style-order error that had stopped the
    game scene from loading.
  - Art: painted grid-tap beacon, spring pad, fan vent and crumbling slab; inked gates; bigger
    switches. The boss sheet is re-cut from its raw, so the gorilla fist and the wing tip are whole.
  - Boss rooms are shown whole in landscape; the Overlord stands on the floor.
  - Stages 7, 8, 10 and 11 extended with new acts (route-tested). Warden arena got corner
    launch pads, the Overlord arena two sky strikes. Pars updated for 2, 4, 5, 7, 8, 10, 11.
- 2026-11-28: rebalance of 10–12 and a playtest pass.
  - A lit beacon now holds: a second death returns to it (progress kept) instead of
    restarting the stage. Beacons per layer on 10 and 11, and new ones on 1, 4, 7, 8.
  - Stages 10 and 11: three crowded foes removed, chargers moved off the layer entrances.
  - Finale: 5 plates, longer wall time, opens on the far wall (the old opening flew
    through the spawn), plates crack only while it clings, counter-dash per crack.
    It flies on a painted rocket pack; the Warden got beetle wings.
  - Off-screen turrets no longer fire. A campaign ending card with the medal tally.
  - Engine explorer: all non-boss stages finishable, no soft locks (doors forced open,
    foes and strikes removed).
- 2026-11-28 (later): onboarding, replay and phone pass.
  - One-time tips for the later mechanics (`src/game/volt/tips.js`): beacon, spring, crumble,
    switch, weapon, threshold, surge wall, overpowered, updraft, strike, chase, tank, relays,
    finale wall. Painted weapon and tank chips.
  - Chain kills show their count and send a capsule. A hidden energy tank on 7, 8, 10, 11;
    the stage cards show found / not found.
  - **Boss rush** (Phase 5) after the finale, with its own best time.
  - Portrait boss rooms frame hero and boss; an arrow points at an off-screen boss.
  - The loader holds the logo until the game is drawn (a slow device saw a blank screen).
- 2026-11-28 (night): playtest report (`reports/pt-2026-11-28/report.html`) and the fixes from it.
  - Difficulty in Options (easy = the shipped balance, medium, hard, challenger; `difficulty.js`, bot-checked per boss).
  - Portrait: hero 50% larger, hero lower on screen, sky drones fill the open sky (`portrait.js`).
  - Calm camera: dead-zone follow, velocity look-ahead, time-based easing, gentler shake (test in `camera.test.ts`).
  - Bosses: crack lines removed; the diver is repainted wingless (`rig-diver`) with socketed metal wings.
  - Hero lightning is painted (`hero-bolts` sheet) and animated per slot; walkers keep their feet on the floor.
  - Storm Ink loading bar (`loading-bar` sheet) in index.html and FLogoProgress.
  - Release pass: 9/9 portal builds clean at 8.3 MB; audio unlock for the page's life; iframe focus; store copy updated.
  - Not done (needs the owner): human playtest, telemetry destination, leaderboard worker URL, live-portal ad tests.
- 2026-11-28 (late night): combat and onboarding overhaul.
  - Bosses: no shields; more health (6/7/8/9 bars); every shot wears a bar down in proportion to its charge (a tap is a
    sliver, half a charge half a bar); each bar gives back more energy than the full shot costs (BOSS_REFUND 50 vs 35).
    New move kits (Hades/HK/MMX-style): gunner fan/rain/pillars/ring, diver dive/swoop/slam, warden boomerang/horn-rush/storm,
    overlord dash/pound. Boss weapons: Arc Mortar bites from the floor, Storm Feather shoots bullets down, Boomer Coil
    returns and refunds. Overpowered: +35 % speed, two contact kills, then a normal 100 %; guardians are immune.
  - Stages: a guardian seals every normal gate (padlock + tether), the double-jump gate and sign on stage 1, phase walls
    (any dash passes) with a tip, three more burst passages (4, 7, 8), tips with a 3 s countdown that cannot be dismissed early.
  - Art: painted sky strike (rune, cloud, bolt, burst), mid-layer top fades into the far plate, painted hero arcs.

- 2026-11-29: tower climbs (stages 1, 2, 4, 5, 7, 8), attack balance (coil multi-hit, energy refunds, burst reach), burst aim marks, bosses answer camping, playtest-report fixes, boot loading bar. Open: weak-device frame rate, human playtest, telemetry, roadmap #art-2 and #art-3.
