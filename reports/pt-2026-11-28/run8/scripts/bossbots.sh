#!/bin/sh
# run8: the four boss bot runs in parallel (one vitest each, one worker each), inside one worker-budget lease of 4
cd /c/Users/konst/Documents/__p/volt-flicker
for b in gunner diver warden overlord; do
  VITEST_MAX_WORKERS=1 PT_BOSS=$b PT_OUT=reports/pt-2026-11-28/run8/boss-$b.json npx vitest run tests/volt/bossBotsReport.test.ts > reports/pt-2026-11-28/run8/boss-$b.log 2>&1 &
done
wait
