// @ts-nocheck
// Plan D4 / roadmap 1.9: where do FIRST-TIMERS die in the L3 Gunner arena?
// Four policies — the intended perch charger and three naive first-timer habits —
// over 10 seeds on the real engine step. Opt-in (it takes a while): run with
//   HEATMAP=1 pnpm vitest run tests/volt/deathHeatmap.test.ts
// It writes reports/death-heatmap-l3.json (deaths per policy, 100-unit cells);
// BOSS_LEVEL=5 runs the Diver arena instead (stage 6) into the same file.
import { mkdirSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { fight, floorCharger, floorSpammer, makeGame, perchCharger } from './bossBot'

const halfCharger = (g, st) => { // climbs like the expert, but releases at half charge (never a Max Power)
  const c = perchCharger(g, st)
  if (c.beam && g.skills.beamCharge > 1.2) return { ...c, beam: false }
  return c
}
const POLICIES = { perchCharger, halfCharger, floorCharger, floorSpammer }

describe.runIf(process.env.HEATMAP)('L3 first-timer death heatmap', () => {
  it('records deaths per policy', () => {
    const out = {}
    for (const [name, pol] of Object.entries(POLICIES)) {
      const runs = []
      for (let seed = 1; seed <= 10; seed++) runs.push(fight(makeGame(Number(process.env.BOSS_LEVEL) || 4, seed * 31, Number(process.env.ARMOR) || undefined), pol, 150))
      const deaths = runs.flatMap((r) => r.deaths)
      const cells = {}
      for (const d of deaths) { const k = `${Math.floor(d.x / 100) * 100},${Math.floor(d.y / 100) * 100}`; cells[k] = (cells[k] || 0) + 1 }
      out[name] = {
        wins: runs.filter((r) => r.won).length, runs: runs.length,
        medianWinT: runs.filter((r) => r.won).map((r) => +r.t.toFixed(1)).sort((a, b) => a - b)[Math.floor(runs.filter((r) => r.won).length / 2)] ?? null,
        deaths: deaths.length, deathsPerRun: +(deaths.length / runs.length).toFixed(2),
        firstDeathT: deaths.length ? Math.min(...deaths.map((d) => d.t)) : null,
        cells
      }
    }
    mkdirSync('reports', { recursive: true })
    writeFileSync('reports/death-heatmap-l3.json', JSON.stringify(out, null, 2))
    expect(out.perchCharger.wins).toBe(10)
  }, 600_000)
})
