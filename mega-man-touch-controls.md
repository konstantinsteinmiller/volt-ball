# Mega Man X (iOS) touch controls: the fallback scheme

*Written 4 Dec 2026, when Volt Ball switched its touch pad to a **jump button + locked charge** (`src/game/volt/touchCharge.js`,
`TouchControls.vue`). If the locked charge does not work out in the next Poki playtests, this is the scheme to build instead.*

## Why this file exists

The 0.7.5 Poki recordings showed that the flick-up jump on the movement stick did not work for most phone players. They could
not steer a wall jump in Spark's chimney with the same thumb that jumped. The replacement puts jump back on a button under
the right thumb. That raises the old problem the flick was meant to solve: **the right thumb cannot hold a charge and tap
jump at the same time.**

We chose to solve it with the **locked charge**:
- A tap fires the quick shot.
- Held past 0.25 s, the charge locks: the thumb lifts and the charge keeps growing.
- The next tap fires it.

Capcom's iOS port of *Mega Man X* (2011) met the same problem with the same character set (run, jump, wall-kick, dash, charged
buster). Its answer was an **auto-charge option**. This file records that scheme, and how it would map onto Volt Ball, so we
can switch quickly.

## What the iOS port does (as documented)

| Part | Mega Man X on iOS |
|---|---|
| Movement | Virtual d-pad under the left thumb (left / right, and up / down for ladders) |
| Right thumb | Separate **Shot**, **Jump** and **Dash** buttons |
| Wall kick | Jump while sliding down a wall, holding toward it: the console rule, unchanged |
| Charging | **Hold Shot** to charge, release to fire, as on the SNES. Options exist because this is hard on glass. |
| iOS-only options | **Auto-fire**, **auto-charge**, **auto-ladder latch** (CheatCC's list of iOS-only options) |
| Auto-charge | The buster charges by itself. A tap of Shot fires whatever charge has built up, so a charge never needs a thumb held on Shot. |
| Weapons | A quick-select menu: charge the buster, then switch to a special weapon without wasting its energy |

**Reception, in short.**
- App Store reviewers say manual charging on the touch screen "is really hard if you want to play like the original". That
  is the reason the auto option exists.
- The same reviews complain that the on-screen buttons cover the play area.
- Some reviewers say the toggle misbehaved (auto-charge still on when set off).

**Not verified.** We could not find an official Capcom description of auto-charge's exact timing. That covers how fast it
fills, whether it pauses while you shoot, and whether a tap right after a shot is a small shot. Treat those details as
design decisions for us, not as copied facts.

Sources:
- [CheatCC: Mega Man X iOS options](https://www.cheatcc.com/?p=45300)
- [App Store: Mega Man X, reviews](https://apps.apple.com/gb/app/mega-man-x/id469343097)
- [GameRevolution: iPhone weapon quick-select](https://www.gamerevolution.com/?p=54133)

## How it would map onto Volt Ball

The difference that matters: **Mega Man's charge is free; Volt Ball's costs Volt** (`costBeamMax` 35, charge-scaled, the "one
bar" economy). A naive auto-charge would turn every tap into a full 35-Volt shot, and a first-timer would run the bar dry
just by tapping. Fit test 0.5.1 already lost 40 % of its sessions to an empty bar in stage 1. So the port needs one change
from Capcom's version:

**Auto-charge, with the cost paid only for what was asked for:**
1. While no shot is pressed and the player has Volt, the beam charge builds by itself. It takes the same `beamMaxHold`
   (2.5 s) to reach full. The ball's charge glow and the Volt bar's cost ghost (`skills.previewCost`) show it.
2. **A tap fires the stored charge.** The charge then restarts from zero, so a second tap right after is the quick bolt.
3. **Nothing is spent until a shot fires.** The charge is only a promise, as it is today.
4. **Low Volt caps it.** The charge stops building at what the player can afford, which `chargeReserve` already does.
5. **A "quick shot" escape:** a double tap, or a hold, fires only the weakest bolt and keeps the stored charge. This needs a
   playtest to decide; leave it out of the first cut.
6. **The burst stays manual** (hold, then tap with the lock). Two auto-charging skills would compete for one bar.

**What it changes for the player.**
- Better than the lock: no hold to learn at all, and the charged shot is there whenever they want it.
- Worse than the lock:
  - Every first shot after a pause is a big shot. Volt drains faster in fights, so check `balance.test.ts` and the policy
    sims for the careless player.
  - The quick-bolt spam that works against swarms needs taps spaced under ~0.3 s.

## How to switch (implementation sketch)

1. **A flag:** `TUNING.touchCharge = 'lock' | 'auto'`, read once at boot; the default stays `'lock'`.
   - Expose it in Options → Controls on touch devices.
   - For an A/B test, pick it per Poki playtest build (`.env.poki-playtest`).
2. **`touchCharge.js`:** add an `AutoCharge` class beside `TouchCharge`, with the same surface for `game.setTouchHold` (`press`,
   `release`, `charging`, `locked`, `drop`).
   - `press` fires: `uiHold` goes from true to false over two steps, so `skills.update` sees a release.
   - Between presses, `uiHold.beam` is held true by the engine whenever the charge should build. That takes a small engine
     hook in `game._step`, right where `HINT_MODE.locked` is set.
3. **`skills.js`:** nothing changes. It already charges while held and fires on release.
4. **Lessons.** On touch, the energy lesson's "HOLD" coach becomes "TAP" (the charge pours in by itself). The armor lesson
   shows "wait for the glow, then TAP". The tips `chargeTouch` and `burstTouch` need a new text for the beam in 39 locales.
5. **Tests:**
   - `tests/volt/touchControls.test.ts` gets an auto-charge block: a tap after 2.5 s idle is Max Power, and a tap right after
     a shot is the weakest bolt.
   - Re-run the careless and average policy sims in `balance.test.ts` and `firstStages.test.ts`: the empty-bar death rate on
     stages 1–3 must not rise.

## When to switch

Read the next Poki fit test on mobile (P4D game events, `reports/p4d-events-*`; see the P4D data API memory note):
- **Keep the lock** if `lesson/energy` done/shown and `lesson/armor` done/shown hold up, and charged shots (`fx` / skill
  events) are a real share of shots on touch.
- **Switch to auto-charge** if touch players almost never fire a full charge, or if the armor lesson's completion on touch
  falls far behind desktop: they never found the lock.
