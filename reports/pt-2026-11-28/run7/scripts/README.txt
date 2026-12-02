How pass 7 (2026-12-02) was run (all through the worker-budget wrapper):
- tests:      npx vitest run --reporter=json --outputFile=run7/vitest.json
- boss bots:  PT_BOSS=<gunner|diver|warden|overlord> PT_OUT=run7/boss-<name>.json npx vitest run tests/volt/bossBotsReport.test.ts   (4 in parallel)
- builds:     old = git worktree of a26f1c4 (the parent of the golden-gate commit), new = the working tree (same sources as 73e7d55); vite dev servers on 5952 (old) and 5951 (new), production builds for the load runs
- frame time: node scripts/ab.mjs <oldUrl> <newUrl> run7/fps-ab.json --rounds 5   (headed Chrome, private profile, --mute-audio, CPU 4x, old/new alternating, order swapped each round; stages 1,4,9,12; "desktop" = 1280x720 with touch emulation like tools/perf/volt-probe.mjs, "phone" = 390x844 @3x)
- 13 stages:  same script, --rounds 1 --levels 1,2,4,5,6,7,9,10,12 --secs 3 -> run7/fps-stages.json
- load:       node scripts/load.mjs <oldDist> <newDist> run7/load.json --runs 5 --slowruns 3   (500 KB/s + 4x CPU for the slow runs)
- shots:      node scripts/shots.mjs <url> reports/pt-2026-11-28   then blur-probe.mjs image on each n7-*.png
