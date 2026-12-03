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
| `played / s15\|s30\|s45\|m1\|m2\|m3\|m5\|m8\|m10\|m15 / S07` | the session's active play passes that mark (sent live) | survival curve (the first minute in 15 s steps), and which stage players are on at each mark |
| `prog / S07 / p10 … p100` | the first time this session the hero gets that far along the stage (live) | **where a session ended**: its last `prog` (pagehide events never arrive) |
| `idle / S07 / p40` | 10 s with no press while the stage is on screen (a lesson holding the world counts), once per stage and place (live) | boring, lost or gone — and where |
| `stuck / S07 / p40` | 30 s of active play without getting any further, once per stage and place (live) | a hurdle that is being fought — and where |
| `revive / S01 / <cause>` + `revive_at / S01 / p40` | stage 1 caught a life: empty bar, no tank left (not a death) | what would have killed a first-timer on Spark |
| `lesson / move\|double\|energy… / shown\|done\|early\|skip` | each first-play lesson: shown, answered, done before it showed, or cut short by the skip button | which lesson loses players |
| `tip / zap\|dash… / S07` | a context tip opens (once per stage) | which tips players meet, and where |
| `focus / prompt\|gained / S07` | the "click to continue" prompt over a game in an iframe without keyboard focus, and the click that cleared it | how many desktop players pressed keys that never reached the game |
| `death / S07 / enemy\|boss\|trap\|hazard\|fall\|volt` | each lost life | deaths per stage, by cause (`fall` = below the world's edge, `volt` = ran dry with nothing to blame) |
| `death_at / S07 / p0 … p100` | each lost life | where along the stage (tens of %, toward the exit) |
| `tank / S07 / manual\|auto` | an energy tank is drunk | whether players use tanks, and how often one saved a life on its own |
| `time / S07 / s0\|s15\|s30\|s60\|s120\|s240\|s480` | attempt end | seconds of ACTIVE play per attempt (lower edge of the bucket) |
| `capsules / S07 / c0 … c100` | attempt end | share of the stage's capsules taken (tens of %) |
| `first_input / S07 / i0\|i1\|i2\|i4\|i8\|never` | first press after the stage is on screen | how long players need to start (a first-play lesson counts: they are reading it) |
| `leave / S07 / p40` + `leave_as / idle\|stuck\|dying\|moving / S07` | the tab goes to the background | where they look away, and in what state; NOT an end |
| `quit / S07 / p40` + `quit_in / playing\|paused\|down\|won / S07` + `quit_as / idle\|stuck\|dying\|moving\|none / S07` | the page closes (`pagehide`) — best effort | the stage, how far along, what was on screen, the player's state |
| `summary / maxlevel / S07`, `summary / deaths / n0 …`, `summary / attempts / n1 …`, `summary / seconds / …` | the page closes — best effort | the session in numbers |

Lessons from the 0.5.1 Player Fit test (P4D → Game Events, 2 Dec 2026)
- **Labels must start with a letter.** The old digit-range buckets (`0-15`, `60-120`, `0-1` …) never appeared on the events page;
  only `480+`, `8+` and `never` did, while letter-first labels (`c20`, `p30`) always arrived. Every bucket is letter-first now.
- **Nothing sent from `pagehide` arrived** (no `quit`, `quit_in` or `summary` row at all). Those are still sent, but the minute marks
  (`played`) and `death_at` are what to read: they leave during play.
- Stage labels were the stage **id** (`L01` …), which no longer matched play order once stages were inserted; they are `S` + play
  position since 0.5.2. Filter the events page by version when comparing.

Lessons from the 0.6.1 Player Fit test (P4D, 592 desktop loads, 3 Dec 2026; `reports/p4d-events-0.6.1/report.html`)
- **Why `pagehide` events never arrive:** Poki's SDK does not send `measure()` itself — it posts every event to the poki.com page
  (`window.parent.postMessage`), which sends it. A closing tab takes that page with it. So where a session ended is read from what
  was sent LIVE: the last `prog`, and `idle` / `stuck` at that place; `leave_as` / `quit_as` add the state when they do arrive.
- **The player's state** (`leave_as`, `quit_as`): `idle` = no press for 10 s (boring, lost, or away) · `dying` = two lives lost (or
  stage 1 revives) in the same tenth of the stage · `stuck` = 30 s of active play without getting further · `moving` = progressing.
  Read with the position: many `idle` at one place = a dull or unclear stretch; `dying` / `stuck` = a hurdle too hard for some.
- P4D's **Failed** and **Left** columns undercount: a `level / fail` from a closing tab is lost too. Read "reached the next stage".

Notes
- `leave` (tab hidden) is separate from `quit` because the player may come back.
- Stage 1 never takes a life (an empty bar with no tank left revives in place: `revive`); stages 1–3 hand over to the next stage
  without a result card.
- The first four stages are `gentle`: a death respawns at the checkpoint, so they never end in a restart `fail`. Later stages:
  a second death, or any boss death, restarts the stage, which closes the attempt as `fail` and starts a new one.
- Poki rules respected: no `/` or `^` in a label, every `start` ends in exactly one `complete` or `fail`, no ad events.
- Check it locally: `pnpm vite --mode poki` logs every `PokiSDK.measure(...)`; on a plain dev server open `/?analytics=1`
  and read the `[analytics]` lines in the console, or `window.__prism.engine.an.log`.
- Code: `src/game/volt/analytics.js` (labels, tracker), `src/utils/pokiAnalytics.ts` (bridge to the SDK), hooks in `game.js`.
