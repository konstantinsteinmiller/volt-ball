How pass 8 (2026-12-02 evening, tree at 10c7abb) was run. Every heavy job through the worker-budget wrapper; every browser
is a private headless system Chrome on a fresh profile with --mute-audio (lib.mjs); every build is served by lib.mjs on a random
127.0.0.1 port that refuses to start unless the page title is "Volt Ball".

- builds:      new = `vite build --outDir <scratch>/new-dist` from the working tree; old = a git worktree of 580b9f4 (pass 7's commit,
               node_modules by junction, unlinked before the worktree was removed), built the same way.
- tests:       npx vitest run --reporter=json --outputFile=run8/vitest.json
- boss bots:   bossbots.sh (current tree) and bossbots-old.sh (the 580b9f4 worktree), 4 bosses in parallel, one worker each;
               bosscmp.mjs <dirA> <dirB> prints the cell differences. Results: run8/boss-*.json, run8/old-580b9f4/boss-*.json
- new stages:  clear.bot.ts (vitest, config vitest.bot.config.ts, not part of the suite): best-first search over the real movement,
               leg by leg, spawn to exit door, foes/doors/robot walls left out (see the file head). -> run8/stage-clear.json
               dump.bot.ts printed the loaded layouts the waypoints were read from.
- first 30 s:  first30.mjs <dist> run8/shots <desktop|phone|landscape>  (fresh save, real keyboard / CDP touch)
- touch:       touch.mjs <dist> run8/shots <landscape|phone>  (CDP Input.dispatchTouchEvent; touchrel.mjs found that a touchEnd
               lists the points released, so one finger can lift while the other stays down)
- features:    features.mjs <dist> run8/shots <profile>  (fly-bys, taunt + laugh via an audio probe, tank helper + auto-save, gentle
               respawn, progress strip, result card, finale framing, zone overlap); tankdbg.mjs and door.mjs are the follow-ups.
- all stages:  allstages.mjs <dist> run8/shots <profile>  then sheet.mjs for the three overview sheets (n8-stages-*.png)
- timings:     timing.sh = fpsab.mjs (old/new alternating, 4x CPU 5 rounds, fast and no-GPU 3 rounds, stages by id 1,4,8,12,
               throttle applied after boot) then load8.mjs (6 fast + 3 slow runs per build, alternating)
- sharpness:   blur-all.mjs run8/shots run8/blur.json  (render-sharpness-guard blur-probe.mjs image on every screenshot taken)
The evidence screenshots used by the report are the n8-*.png in the report folder. The 68 run8/shots/*.png that b5f8a38 committed
mid-pass stay as committed; the later ones (all-stage, touch and feature shots, ~35) were probed and then kept out of the
repository to keep it small. Every verdict is in run8/blur.json.
