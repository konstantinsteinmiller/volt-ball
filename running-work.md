# Volt Ball: running work (handoff, 2026-11-27, night)

The repo folder is still `__p/volt-flicker`. The remote is `origin` → https://github.com/konstantinsteinmiller/volt-ball.git.

The last commit, pushed to `main`, is `64dd312`. **Everything since is UNCOMMITTED.** Commit only when the user asks.

Read first: user-level `CLAUDE.md`, memory (`storm-ink-art`, `game-name`, `painted-ui-direction`),
`smash-success-hit-roadmap.md` (progress log).

## Done since the last push (full suite 753 green, type-check clean)

- Polish: painted stage select, options (slider, switch, select), boss plate / bar / hint, ink splash and loader.
- Art: painted grid beacon, spring pad, fan vent, crumbling slab; inked gates; bigger switches;
  boss sheet re-cut from raw with the new `scripts/art/volt/degrid.mjs`.
- Boss rooms are shown whole in landscape; the Overlord stands on the floor.
- Levels: 7 (8200), 8 (7100), 10 (5800), 11 (4600) have new acts, route-tested in `tests/volt/acts.test.ts`;
  stage 9 has corner launch pads, stage 12 two sky strikes. `LEVELS_REV` 10; pars updated.
- Gameplay from the earlier session: grid taps, a full charge pulverises projectiles, stage 5 tank moved.
- CrazyGames covers in `art/covers/` (`node scripts/art/volt/covers.mjs`).
- Preview videos re-recorded.

## Done 2026-11-28 (also uncommitted; full suite 755 green, type-check clean)

- Rebalance of 10-12, beacons that hold, finale rework + jetpack, Warden wings, turret range,
  campaign ending card. `LEVELS_REV` 12. Details in the roadmap progress log.

## Done 2026-11-28 (later; uncommitted; full suite 773 green, type-check clean)

- Tips for later mechanics, painted weapon/tank chips, chain rewards, secrets on 7/8/10/11, boss rush,
  portrait boss framing, loader holds until the scene is drawn. `LEVELS_REV` 13.

## Open: what a success hit still needs (not buildable by guessing)

- **A human playtest**, then a CrazyGames Basic Launch for real playtime / retention / CTR numbers.
  Fun is not validated at 9/10; nobody but bots has played the new content.
- Telemetry funnel (stage start, death position, clear, quit): needs a decision on where data goes.
- Four more boss stages (Blackout, Tide, Rail, Magnet) from roadmap Phase 4: large content.
- Cover A/B (only after publishing). Load time on a real low-end phone (~15 s at 4x throttle, headless).
- Preview videos show the old portrait boss framing.
- `bash.exe.stackdump` is junk; delete before committing.
- Leaderboard worker URL `volt-flicker-leaderboard…workers.dev`: kept until redeployed under a new name.

## Handy commands

- Tests: `node "$HOME/.claude/skills/worker-budget/budget.mjs" run -- pnpm -s vitest run`
- Dev server: `node node_modules/vite/bin/vite.js --port <free> --strictPort --host 127.0.0.1` (title "Volt Ball")
- Art: `node scripts/art/volt/paint.mjs <job>` (daily cap 40), `degrid.mjs <raw> <out>`, `slice.mjs [id] [--debug]`
- Videos: `node tools/preview-video/record.mjs --quality high [--formats 10s,30s,crazygames]`
- Sounds: `tools/sound-lab/picks.json`, `node tools/sound-lab/install.mjs`
