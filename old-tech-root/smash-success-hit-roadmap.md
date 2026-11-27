# Volt Flicker: Smash-Success-Hit Roadmap (CrazyGames)

Goal: turn Volt Flicker into a top-performing **CrazyGames** platformer. It should
stay a real 2D Mega Man 2-style platformer, so no daily missions and no daily
rewards. You clear a stage, get past its obstacles, and reach an extraction gate
or a boss.

Targets: **10+ min average playtime** (15+ is a stretch), **5%+ thumbnail CTR**
and **10%+ D1 retention**.

Engine: the playable game is the vanilla-JS Prism engine in
`.c3-build/run/prism/*.js`, exported by `pnpm build:construct-crazygames`.
The Vue app in `src/` is left over from another game and is not the shipped game.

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
- [ ] **1.5 Level 3, Gunner boss polish.** Weak-point windows are reachable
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
- [ ] **1.9 Verify.** A headless physics bot clears levels 1–3, the sharpness
      probe passes, and a first-timer death heatmap is recorded.

### Phase 2: Art direction locked
- [ ] Choose one of the **three art styles** in the art-style report (painted with
      Art Desk). Each style covers every element in §4.
- [ ] Hand-painted sprites go through `art-generation-pipeline`, behind an
      art-override flag so the procedural fallback stays.
- [ ] Per-stage parallax backdrop.

### Phase 3: Portal launch (CrazyGames), following the `new-web-game-playbook` phases
- [ ] CrazyGames SDK: `gameplayStart`/`gameplayStop`, loading events, and
      `happytime` on boss kills.
- [ ] Cloud save of `prism_state` (unlocked bosses, weapons, best times).
- [ ] Midgame ads **between stages only**, never during play. Mute audio during
      ads, and show the ad before the result screen.
- [ ] Optional rewarded ad: "continue at checkpoint with full Volt", gated on
      the ad being ready.
- [ ] Cover and thumbnail aimed at 5%+ CTR: the lightning creature arcing into a
      boss. Generate several variants and A/B test them.
- [ ] i18n for the HUD strings.

### Phase 4: The boss-select campaign
- [ ] A stage-select screen in the Mega Man 2 3×3 grid (the player in the centre).
- [ ] Five new stages (Blackout, Tide, Rail, Threshold, Magnet), each built in
      the four beats.
- [ ] A weapon system: each weapon has its own Volt cost, and you switch with Q
      or the shoulder buttons.
- [ ] Rebuild levels 4–12 into the remaining boss stages and the Overlord castle.

### Phase 5: Depth for the long tail (no dailies)
- [ ] Per-stage medals for time, Volt left and no-hit.
- [ ] Hidden energy tanks (Mega Man 2's E-tanks) behind wall-jump secrets.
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
