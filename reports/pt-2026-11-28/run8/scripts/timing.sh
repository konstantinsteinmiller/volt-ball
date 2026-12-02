#!/bin/sh
# run8: frame-time A/B, then load A/B (one browser at a time)
S=C:/Users/konst/AppData/Local/Temp/claude/cf52bb9cee2150a1/69de19d4-83e4-4d28-ad03-940418b113e9/scratchpad
cd /c/Users/konst/Documents/__p/volt-flicker/reports/pt-2026-11-28/run8
node scripts/fpsab.mjs $S/old-dist $S/new-dist fps-ab.json --rounds 5 --minor 3 > fps-ab.log 2>&1
node scripts/load8.mjs $S/old-dist $S/new-dist load.json --runs 6 --slowruns 3 > load.log 2>&1
