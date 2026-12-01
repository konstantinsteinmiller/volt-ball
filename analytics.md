# Gameplay analytics for Poki playtests (roadmap #Analytics-1)

Every Poki build (also the playtest build) sends gameplay events through `PokiSDK.measure(category, what, action)`, so a
Player Fit test or any later playtest yields data per stage. Poki takes three **labels**, no numbers, so every number is a
bucket and the stage is always the middle label (`L01` … `L13`, the stage id). Nothing is sent on other portals.

| category / what / action | when | answers |
|---|---|---|
| `session / start / desktop\|touch` | the page opens | device mix |
| `level / L07 / start` then `complete` or `fail` | an attempt: from the stage loading to a clear, a restart, leaving, or the tab closing | attempts and clears per stage (fail rate) |
| `reach / L07 / first` | the first time the stage is loaded in a session | the funnel: how far sessions get |
| `summary / maxlevel / L07` | page closing | highest stage reached per session |
| `death / L07 / enemy\|boss\|trap\|hazard\|fall\|volt` | each lost life | deaths per stage, by cause (`fall` = below the world's edge, `volt` = ran dry with nothing to blame) |
| `summary / deaths / n0 … n20+` | page closing | deaths per session |
| `time / L07 / 0-15 … 480+` | attempt end | seconds of ACTIVE play per attempt (paused or behind a menu does not count) |
| `capsules / L07 / c0 … c100` | attempt end | share of the stage's capsules taken (tens of %) |
| `first_input / L07 / 0-1 … 8+ \| never` | first press after the stage is on screen | how long players need to start (a first-play lesson counts: they are reading it) |
| `leave / L07 / p40` | the tab goes to the background | where they look away (tens of % along the stage); NOT an end |
| `quit / L07 / p40` + `quit_in / playing\|paused\|down\|won / L07` | the page closes (`pagehide`) | the stage, how far along, and what was on screen when the session ended |
| `summary / attempts / n1 …`, `summary / seconds / …` | page closing | attempts and active play per session |

Notes
- A `quit` is sent on `pagehide`, in the same tick as the SDK call (best effort: a browser may drop it on a hard kill).
  `leave` (tab hidden) is separate because the player may come back.
- A second death on a normal stage, or any boss death, restarts the stage: that closes the attempt as `fail` and starts a new one.
- Poki rules respected: no `/` or `^` in a label, every `start` ends in exactly one `complete` or `fail`, no ad events.
- Check it locally: `pnpm vite --mode poki` logs every `PokiSDK.measure(...)`; on a plain dev server open `/?analytics=1`
  and read the `[analytics]` lines in the console, or `window.__prism.engine.an.log`.
- Code: `src/game/volt/analytics.js` (labels, tracker), `src/utils/pokiAnalytics.ts` (bridge to the SDK), hooks in `game.js`.
