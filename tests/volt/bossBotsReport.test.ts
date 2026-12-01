// @ts-nocheck
// The playtest report's boss bots (tools/playtest, reports/pt-*): every boss x play style x difficulty x 8 seeds on the real engine step.
//   PT_BOSS=gunner PT_OUT=reports/pt-2026-11-28/boss-bots-gunner.json npx vitest run tests/volt/bossBotsReport.test.ts
// (off in a normal test run). Play styles: perch (climbs, charges), floorFacer, roamer, floorFighter (a dodging bot, 0.2 s late).
import { describe, it } from 'vitest'
import { writeFileSync } from 'node:fs'
import { delayed, fight, floorFacer, floorFighter, makeGame, perchCharger, roamer } from './bossBot'
import { LEVELS } from '@/game/volt/levels.js'
import { applyDifficulty } from '@/game/volt/difficulty.js'

const BOSSES = { gunner: 3, diver: 6, warden: 9, overlord: 12 }
const POLS = { perch: perchCharger, floorFacer, roamer, floorFighter: delayed(floorFighter) }
describe.runIf(process.env.PT_BOSS)('boss bots', () => {
  it('runs', () => {
    const boss = process.env.PT_BOSS!, id = BOSSES[boss], idx = LEVELS.findIndex((l) => l.id === id), out = []
    for (const diff of ['easy', 'medium', 'hard', 'challenger']) {
      applyDifficulty(diff)
      for (const [pol, fn] of Object.entries(POLS)) {
        let wins = 0, deaths = 0; const ts = []
        for (let seed = 1; seed <= 8; seed++) {
          const f = typeof fn === 'function' && pol === 'floorFighter' ? delayed(floorFighter) : fn
          const r = fight(makeGame(idx, seed * 31), f, 150)
          if (r.won) { wins++; ts.push(r.t) }
          deaths += r.deaths.length
        }
        ts.sort((a, b) => a - b)
        out.push({ diff, boss, pol, wins, N: 8, t: ts.length ? Math.round(ts[ts.length >> 1]) : null, deaths: +(deaths / 8).toFixed(2) })
      }
    }
    applyDifficulty('easy')
    writeFileSync(process.env.PT_OUT!, JSON.stringify(out, null, 1))
  }, 3_600_000)
})
