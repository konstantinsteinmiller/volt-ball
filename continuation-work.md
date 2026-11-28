# Volt Ball: continuation work (handoff to another account, 2026-11-28)

Repo folder `__p/volt-flicker`, remote `origin` → https://github.com/konstantinsteinmiller/volt-ball.git.
Last commit on `main`: `64dd312`. **Everything since is UNCOMMITTED. Commit only when the owner asks.**
Delete the junk `bash.exe.stackdump` before committing.

Last verified: full suite **779 passed, 1 skipped**; type-check clean; production build OK.

## Read first

- User-level `CLAUDE.md`: heavy jobs go through the worker budget; drive your own browser; probe every
  screenshot with `render-sharpness-guard` (`scripts/blur-probe.mjs image|live`); every user-facing string
  in all 39 locales; stop your own servers; no file-edit lists in summaries.
- Project rules that may not be in the new account's memory:
  - Art style is **Storm Ink**: hero = limbless lightning ball; enemies/bosses = cute Mega Man X-like
    cut-out rigs. Gemini (Art Desk) is **text-only** on this account, daily cap 40.
  - The game is **Volt Ball** (renamed from Volt Flicker). Never delete painted UI art.
  - Do not spawn subagents unless the owner asks. Never publish to a portal without their go-ahead.
- `smash-success-hit-roadmap.md` (progress log at the bottom), `running-work.md` (older handoff), `roadmap.md`
  (the owner's own short task list).

---

## TASK A — `roadmap.md` #hot-1: faster startup (DONE, ticked)

### What is built

- `src/game/volt/assetPlan.js`: pure lists. `stageArt(level, {weapons, tanks})` = what a stage can show;
  `backgroundArt(...)` = next stages in play order, then earlier ones, then the rest; `FIRST_SFX`.
- `src/game/volt/bootArt.ts`: called from `main.ts` right after the save hydrates, so the stage's art
  downloads alongside the app shell.
- `src/game/volt/art.js`: `loadArt(keys, onProgress, width)`; `__art.status().misses` logs any sprite
  drawn before it arrived (`__art.clearMisses()`).
- `src/views/VoltScene.vue` `loadStageFirst`: critical art → loader clears (cap 9 s); background tier
  after the loader is gone; `game.onStage` asks for a stage's art on every stage change.
- `game.held`: `'all'` = no draw, no step behind the loader; `'sim'` = still stage painted; `null` = play.
- `FLogoProgress.vue`: bar follows the art progress; canvas percentage redrawn at most 10×/s;
  `markLoaderGone()` releases background work. `src/use/useSceneReady.ts` holds those signals.
- Sound: gameplay and UI recordings fetch only after the loader goes (synth covers until then).
- `vite.config.ts` `warmGameplayChunks`: modulepreloads `VoltScene` (it still named the predecessor's
  `GameScene`, so the hint never fired).
- Tests: `tests/volt/assetPlan.test.ts`; `tests/splashTeardown.test.ts` updated.

### Measured (production build, ~4 Mbit + 60 ms latency, cache off)

| | before | after |
|---|---|---|
| playable, 4× CPU slowdown | 12.4–13.3 s | **6.5–9.6 s** |
| playable, normal CPU | not measured | 4.6–5.6 s |
| sprites ready when the loader clears | 39–52 of 119 asked for (pop-in) | stage complete, **no pop-ins** |

The sfx the measure still counts "before playable" start at the loader's fade, during its 0.5 s fade-out.

### Verified (2026-11-28)

- All 12 stages: no pop-ins with the background tier off (`popin.mjs`), after the `bootArt` change.
- Returning player on stage 10, ~4 Mbit + 4x CPU: 13.3–14.1 s / 3.6 MB / 180 requests before,
  **10.6–12.0 s / ~1.9 MB / 119 requests** now.
- CrazyGames (obfuscated) and GamePix (single file) builds boot under their portal hostnames, no pop-ins,
  no errors (`smoke.mjs`, host mapped via `VB_CHROME=--host-resolver-rules=...`). Screens probe SHARP.
- Found and fixed on the way: the painted UI was **missing in every relative-base portal build** (CSS
  variable URLs resolved against `assets/`); `art.js` `fromPage()` makes them absolute.
- Optional later: stage 10+ needs ~1.1 MB of art before play; re-encoding backdrops/rigs smaller is the
  next lever (`compress-images-pipeline`, then probe sharpness).

---

## TASK B — the open loop: release to smash hit; fun, onboarding and controls clarity at 9/10

Owner's words: "whats missing for the smash-success-hit release? Pull through it and iterate until the
fun is at 9/10 and onboarding and controls clearance is at 9/10." **Interrupted by task A; just started.**

Be honest with the owner: fun cannot be certified by bots or by Claude. My last self-scores (before this
round): fun 7.5, controls 8.5, onboarding 8, polish 9. Onboarding and replay work since then is listed
below and has not been re-scored.

### Release gaps found so far (in priority order)

- [ ] **No music at all.** `public/audio/music/` is empty; only SFX and a low-Volt drone. Likely the
      biggest miss for fun and polish. The playbook (Phase 3c) describes composing one in code
      (`scripts/music/` holds the predecessor's tools); it must obey the ad / pause / mute gates.
- [ ] **CrazyGames build audit fails**: `node scripts/audit-builds.mjs crazy-web` →
      "31 predecessor asset(s) shipped (e.g. audio/sfx/arrive.ogg)". Probably the audit's rule is stale
      (those are Volt's own picked sounds) — confirm and fix the rule, then audit all portal modes.
- [ ] Walk `new-web-game-playbook` Phases 6–7 for CrazyGames: ad audio mute guarantee, ad before result,
      rewarded gating, gameplayStart/Stop (must not fire during the loader or a tip), platform mute/pause,
      forced-dark pass, 320×658 and 764×385 viewport QA, locale sweep (CJK, Arabic RTL) of the new
      strings (tips, finale, boss rush), cross-browser run.
- [ ] Leftovers to remove: `__audioDebugSnapshot` "TEMP TEST HARNESS" in `src/use/useAssets.ts`;
      predecessor code still bundled (check chunk list); `description.md` does not mention boss rush,
      beacons or the new mechanics.
- [ ] Leaderboard worker URL still `volt-flicker-leaderboard…workers.dev` (blank it or redeploy; ask).
- [ ] Preview videos predate the portrait boss framing and painted chips
      (`node tools/preview-video/record.mjs --quality high`, ~45 min).
- [ ] `roadmap.md` #1: "add a robot to jump in like in MegaMan X" — not started; ask what exactly.

### Fun / onboarding / controls ideas not yet done

- Human playtest (3–5 people, phones included) — the only real validation. Ask the owner.
- Finale balance: a bot that stands, faces and times charges wins in ~27 s without dying.
- Stages 4+ difficulty with enemies on is unmeasured (the explorer removes foes and strikes).
- Portrait phones: much empty sky, small hero in normal stages.
- Telemetry funnel (stage start, death position, clear, quit): needs the owner to say where data goes.
- Four more boss stages (Blackout, Tide, Rail, Magnet): large content, owner decision.

### Already done in this round of sessions (do not redo)

Painted UI everywhere (select, options, boss plate/bar, splash, weapon + tank chips); painted beacon,
spring, vent, slab, jetpack, beetle wings, weapon icons; stages 7–12 redesigned/rebalanced (`LEVELS_REV` 13);
beacons that hold (no full restart); finale rework; boss rush; secrets on every platforming stage; chain-kill
reward; 14 one-time mechanic tips (`tips.js`) on top of the stage 1–3 coach (`tutorial.js`); campaign ending
card; portrait boss framing + off-screen arrow; off-screen turrets silenced; CrazyGames covers in
`art/covers/` (untested CTR); preview videos.

---

## Handy commands

- Tests: `node "$HOME/.claude/skills/worker-budget/budget.mjs" run -- pnpm -s vitest run`
- Types: `pnpm -s type-check` (does not check pug/sass; a build or a page load does)
- Dev: `node node_modules/vite/bin/vite.js --port 5931 --strictPort --host 127.0.0.1` (title "Volt Ball")
- Startup tools: `tools/perf/startup/` — `h.mjs` (private headless Chrome helper), `hot.mjs <url> [runs] [save]`,
  `tl.mjs <url>` (timeline), `popin.mjs`, `smoke.mjs <url> [name]`, `seed.mjs [stage]`, `prof.mjs <url>`. Run against `vite preview` of a fresh build
  (`vite build --outDir <tmp>`); screenshots go to `%TEMP%/volt-shots`. `h.mjs`/measure scripts read `sharp`
  from `__p/mega-droid`.
- Stage completability explorer: copy `tools/perf/startup/stage-explorer.test.ts.txt` to
  `tests/volt/zz_explore.test.ts`, run with `STAGES=1,2,4,5,7,8,10,11 … vitest run tests/volt/zz_explore
  --disableConsoleIntercept --pool=threads`, delete it after.
- i18n: `node scripts/i18n/addkey.mjs scripts/i18n/volt-strings.mjs <key> <values.json>` (or `setkey.mjs` to
  replace), then `node scripts/i18n/merge-volt.mjs`.
- Art: `node scripts/art/volt/paint.mjs <job>`, `degrid.mjs <raw> <out>`, `slice.mjs [id]`; covers
  `covers.mjs`. Debug handle in the browser: `window.__prism` (dev and localhost only); the coach is
  silenced with `__prism.tut.retire(); __prism.engine.tips.retire()`.

Skill with the whole path of this project (migration → polish → release): `~/.claude/skills/smash-success-hit-web-game/SKILL.md`.

## Added 2026-11-28 (late)

- #art-1 done: hero is now a live-drawn fluffy ball (render.js `fluffBody`), separate animated lightning arcs
  (`drawBallArcs`), new big eyes. A painted fluff sheet (`hero-fluff` job in prompts.mjs) was blocked by Gemini's
  own quota; if it resets, paint it and decide whether to prefer it over the code-drawn body.
- Backgrounds: unblurred and re-cut at 1920 (slice.mjs upscales + sharpens), plus a painted parallax MID layer
  (`bg/par-<backdrop>`, mirrored tiling, `drawMidLayer`) for all 8 backdrops.
- Beam: each slice of the fat beam runs to its own wall (`skills.js` rows / `beamRects`), rounded muzzle cap kept.
- #sound-1: `scripts/music/volt/` (compose.mjs, render.mjs, analyze.mjs, report.mjs, install.mjs) makes 6 loops
  (run-1..3, boss-1..3). Listening report: `node report.mjs`, serve `out/report` and open. After the owner picks:
  `node install.mjs <run-id> <boss-id>`. Player wiring is done (`audio.js` music(), crossfade, duck, gate-safe);
  defaults installed: run-1, boss-1. Not yet checked by ear: only measured (seams, loudness, harsh band).
