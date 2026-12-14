# Volt Ball — level design philosophy

Reusable rules for designing and redesigning stages. Written 14 Dec 2026 after the 0.11.0 fit tests (two tests, 4:08 and
4:02 average): five builds in a row had the same playtime curve, whatever we changed in tutorials, hooks and coaching.
Players were not leaving at one hard spot. They drifted away at a steady rate through stages that asked for nothing:
flat ground, a foe now and then, no gap to clear, nothing to fall into.

> A stage is a sequence of small decisions under light pressure. If a player can hold right and win, they will leave.

---

## 1. The four steps (Nintendo's level formula, kishōtenketsu)

Every stage has **one idea** (one mechanic, or one gimmick). It walks that idea through four beats, in order:

| Beat | What it does | What it must NOT do |
| --- | --- | --- |
| **1. Introduce** | Present the mechanic in a safe zone: no enemies, no real penalty. Capsules or a simple path invite the player to try it, so they learn by doing. | Explain in text. Punish the first try. |
| **2. Develop** | Straightforward variations of the same idea: light hazards, movement, spacing that asks for slightly better timing. | Add a second new idea. Overwhelm. |
| **3. Twist** | Flip an expectation: the mechanic behaves differently, or appears in a new context, so the player adapts what they just learned. | Become a wall. A twist surprises; it does not block. |
| **4. Conclude (test)** | One final challenge or payoff that uses everything, right before the goal or checkpoint. Then the stage ends, and the next stage brings a fresh idea, so the mechanic stays sharp and never overstays its welcome. | Drag on, or repeat the develop beat. |

How the beats map onto a Volt Ball stage:

- Each beat is roughly one to two phone screens (a phone held sideways shows ~900 world units).
- Mark the beats with `l.marks` (`y1`…`y3`): the fit-test funnel reports each one as `room / Sxx / y1…`.
- A boss fight follows the same arc, driven by its health bars: each torn-off bar changes the arena (see the Gunner).

## 2. Platforming is the game

The reference games are Mega Man X, Super Mario Bros. 3 and Silksong. What they share, and what the first stages lacked:

1. **The ground has holes.** Pits, gaps, dips and drops are the most basic decision a platformer offers: jump now, or not.
   A stage that is one unbroken floor has no decisions in it.
2. **Height changes all the time.** Steps up, ledges, stairs of blocks, plateaus, drops. The camera should almost never
   see a flat line from edge to edge. Aim for a new height every 300–500 units.
3. **Danger is real but cheap.** A real pit kills. On a `gentle` stage (the first three) a life comes back on the last
   ground the ball touched (`game.js _die`), so a fall costs about two seconds and an "oof". That is the
   Mario contract: the threat is real enough to care about, and the price is low enough to try again at once.
4. **The ground can be the obstacle.** Moving lifts (`move`), crumbling slabs (`crumble`), spring pads, storm cables,
   updrafts and timed spike strips (`traps` with a `period`). Introduce each one safely before it hangs over a pit.
5. **Something to want, off the straight line.** A capsule arc over every gap (it shows the jump's shape and pays for
   it), a big capsule on a high ledge, a tank down a side path. The player chooses risk for reward.
6. **Enemies are placed for the terrain.** A walker on the far side of a gap, a drone over a pit, a turret on a ledge
   above. A foe on flat ground with nothing around it is a speed bump, not a situation.
7. **Rhythm.** Alternate tension and release: a run of jumps, then a breather with capsules; a hard gap, then a beacon.
   Something new happens every 5–8 seconds of play.

### Movement budget (tuning.js, Dec 2026)

Design with these numbers, and test every gap with the engine (`tests/volt/routes.test.ts`):

| Move | Reach |
| --- | --- |
| Single jump, height | ~149 (`jumpVel` 880, `gravity` 2600) |
| Double jump, height | ~298 |
| Running single jump, distance | ~220–244: **gaps a novice must clear: ≤ 180** |
| Running double jump, distance | ~483 at best |
| Dash | ~168 (1050 × 0.16 s) on top of a jump: jump + dash ≈ 400 |
| Step a novice walks up with one jump | ≤ 120 |
| Run speed | 360 per second: a 900-unit screen takes 2.5 s at full speed |

## 3. Teaching rules (owner, Dec 2026)

- **Signposts, not text.** A wordless post sign before a mechanic (`k.sign(u, kind)`), a capsule trail along a jump's
  arc, a ghost demo when the player stalls. Never a lightbox, never a paragraph.
- **Teach by putting the mechanic in the only path.** An optional mechanic beside the main path is skipped by most
  first-timers. If plain walking performs the mechanic (the first cable is walked onto), it is learned.
- **Nothing is a wall.** Every blocker has a way on for a player who only moves, jumps once and taps the shot. That way is
  slower: a fuse that shorts out, a spring pad that rises after a few seconds, a lift that comes round, a storm bolt that
  breaks the crystal. Skilled players should never have to wait for it.
- **Two ways through a hard spot: the skilled way and the patient way.** Example: a pit too wide for one jump is crossed
  by a jump + dash, or by riding a slow lift that crosses it every few seconds.
- **Early foes read as foes.** High contrast, one silhouette, one behaviour. No shields or jellyfish shapes before the
  first boss.
- **Short spectacle on stage 1.** First-time spectacle (the exit charge-up, cut-ins) is half as long on the first stage.

## 4. What the data has taught us (P4D fit tests, Dec 2026)

- **Read the shape of the loss, not just its size.** A spike at one progress band means *frustration* (a wall, a
  hard foe, an unclear goal): fix that spot. An even bleed across every band means *boredom*: no fix to one spot
  helps, and the stage needs more decisions per second. Spark in 0.11.0 lost about 1.5 points of all sessions for every
  10 % of the stage, evenly, and nobody died there.
- **Zero deaths is a warning sign, not a success.** Stages 1–3 had almost no deaths in 0.10.x–0.11.0 (under 1 % of
  sessions each). Nothing was at stake.
- **The first 30 seconds decide most sessions.** In 0.11.0 about 21 % of all sessions were gone before 20 % of Spark, and
  half were still in Spark at 45 s. The first screen after the arrival must already ask for a jump, over something.
- **The idle signal.** `idle / S01 / p10` (8 %) and `blocked / S01 / p10` (4 %): players who land and do not know what
  to do. Give the first screen something to jump over, something to collect, and something that moves toward the goal.
- **Compare like with like.** Fit-test averages swing on single long sessions. Compare the share still playing at
  1 / 3 / 5 / 8 minutes, and a 30-minute-capped mean. Use the progress bands (`prog`) for where players leave, and
  remember they round to the nearest tenth.

## 5. Checklist for a new or reworked stage

1. Name the stage's one idea. Write the four beats in the header comment of its builder.
2. Lay the floor with holes: at least one real pit per beat after the introduction, each with a capsule arc.
3. Give the height a shape: no flat stretch longer than ~600 units without a step, a ledge or a gap.
4. Introduce every moving or breaking surface over safe ground before it hangs over a pit.
5. Place each foe *for* a piece of terrain.
6. Give every blocker a patient way, and check it with the novice bot (`tests/volt/stageBot.ts`: no dash, no double
   jump, no burst).
7. Put the beat marks (`l.marks`) on the beat boundaries, so the next fit test tells us which beat loses players.
8. Walk it in the browser on a phone viewport (`blur-probe.mjs`, screenshots), then read the next fit test's `prog`,
   `death_at`, `idle` and `room` rows against this stage's beats.
