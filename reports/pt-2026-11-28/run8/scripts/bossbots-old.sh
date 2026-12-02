#!/bin/sh
# run8: the same boss bots on the previous pass's build (git worktree of 580b9f4), same day
cd "/c/Users/konst/AppData/Local/Temp/claude/cf52bb9cee2150a1/69de19d4-83e4-4d28-ad03-940418b113e9/scratchpad/old580"
for b in gunner diver warden overlord; do
  VITEST_MAX_WORKERS=1 PT_BOSS=$b PT_OUT="/c/Users/konst/Documents/__p/volt-flicker/reports/pt-2026-11-28/run8/old-580b9f4/boss-$b.json" npx vitest run tests/volt/bossBotsReport.test.ts > "/c/Users/konst/Documents/__p/volt-flicker/reports/pt-2026-11-28/run8/old-580b9f4/boss-$b.log" 2>&1 &
done
wait
