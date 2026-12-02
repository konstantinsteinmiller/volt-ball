# Gameplay analytics for Poki playtests (roadmap #Analytics-1)

Every Poki build (also the playtest build) sends gameplay events through `PokiSDK.measure(category, what, action)`, so a
Player Fit test or any later playtest yields data per stage. Poki takes three **labels**, no numbers, so every number is a
bucket and the stage is always the middle label: `S01` … `S15`, the stage's place in **play order**. Nothing is sent on
other portals.

| category / what / action | when | answers |
|---|---|---|
| `session / start / desktop\|touch` | the page opens | device mix |
| `level / S07 / start` then `complete` or `fail` | an attempt: from the stage loading to a clear, a restart, leaving, or the tab closing | attempts and clears per stage (fail rate) |
| `reach / S07 / first` | the first time the stage is loaded in a session | the funnel: how far sessions get |
| `played / m1\|m2\|m3\|m5\|m8\|m10\|m15 / S07` | the session's active play passes that many minutes (sent live) | survival curve, and which stage players are on at each minute |
| `death / S07 / enemy\|boss\|trap\|hazard\|fall\|volt` | each lost life | deaths per stage, by cause (`fall` = below the world's edge, `volt` = ran dry with nothing to blame) |
| `death_at / S07 / p0 … p100` | each lost life | where along the stage (tens of %, toward the exit) |
| `tank / S07 / manual\|auto` | an energy tank is drunk | whether players use tanks, and how often one saved a life on its own |
| `time / S07 / s0\|s15\|s30\|s60\|s120\|s240\|s480` | attempt end | seconds of ACTIVE play per attempt (lower edge of the bucket) |
| `capsules / S07 / c0 … c100` | attempt end | share of the stage's capsules taken (tens of %) |
| `first_input / S07 / i0\|i1\|i2\|i4\|i8\|never` | first press after the stage is on screen | how long players need to start (a first-play lesson counts: they are reading it) |
| `leave / S07 / p40` | the tab goes to the background | where they look away (tens of % along the stage); NOT an end |
| `quit / S07 / p40` + `quit_in / playing\|paused\|down\|won / S07` | the page closes (`pagehide`) — best effort | the stage, how far along, what was on screen |
| `summary / maxlevel / S07`, `summary / deaths / n0 …`, `summary / attempts / n1 …`, `summary / seconds / …` | the page closes — best effort | the session in numbers |

Lessons from the 0.5.1 Player Fit test (P4D → Game Events, 2 Dec 2026)
- **Labels must start with a letter.** The old digit-range buckets (`0-15`, `60-120`, `0-1` …) never appeared on the events page;
  only `480+`, `8+` and `never` did, while letter-first labels (`c20`, `p30`) always arrived. Every bucket is letter-first now.
- **Nothing sent from `pagehide` arrived** (no `quit`, `quit_in` or `summary` row at all). Those are still sent, but the minute marks
  (`played`) and `death_at` are what to read: they leave during play.
- Stage labels were the stage **id** (`L01` …), which no longer matched play order once stages were inserted; they are `S` + play
  position since 0.5.2. Filter the events page by version when comparing.

Notes
- `leave` (tab hidden) is separate from `quit` because the player may come back.
- The first three stages are `gentle`: a death respawns at the checkpoint, so they never end in a restart `fail`. Later stages:
  a second death, or any boss death, restarts the stage, which closes the attempt as `fail` and starts a new one.
- Poki rules respected: no `/` or `^` in a label, every `start` ends in exactly one `complete` or `fail`, no ad events.
- Check it locally: `pnpm vite --mode poki` logs every `PokiSDK.measure(...)`; on a plain dev server open `/?analytics=1`
  and read the `[analytics]` lines in the console, or `window.__prism.engine.an.log`.
- Code: `src/game/volt/analytics.js` (labels, tracker), `src/utils/pokiAnalytics.ts` (bridge to the SDK), hooks in `game.js`.
