// @ts-nocheck
// The dash passage on stage 2 (the gap run, out of the old stage 1): each gap is crossed with a jump, a double jump and a dash, and NOT without the
// dash — whatever the timing of the two jumps (a brute-force over both timings, on the real movement).
import { describe, expect, it } from 'vitest'
import { LEVELS } from '@/game/volt/levels.js'
import { DT, makeGame } from './bossBot'
import { TIP_IDS } from '@/game/volt/tips.js'

const g = makeGame(1)
g.introT = 0; g.world.enemies = []; g.world.traps = []; g.tut.retire()
g._moveDir = () => 1

/** Run at the gap, jump at its edge, double jump `second` s later, dash `dashAt` s after take-off (null: never). */
const trial = (gap, second, dashAt) => {
  const p = g.player
  p.reset(gap.x - 240, gap.y - p.h, 1); p.volt = 100; p.dashCd = 0
  let t0 = null, jumped2 = false, dashed = dashAt == null
  for (let t = 0; t < 2.6; t += DT) {
    p.volt = 100
    if (t0 == null && p.onGround && p.x + p.w >= gap.x - 4) { g._jumpInput(); t0 = t }
    if (t0 != null && !jumped2 && t - t0 >= second) { g._jumpInput(); jumped2 = true }
    if (t0 != null && !dashed && t - t0 >= dashAt) { g._dashInput(); dashed = true }
    g._step(DT)
    if (t0 != null && t - t0 > 0.2 && p.onGround) return p.x > gap.x + gap.w && Math.abs(p.y + p.h - (gap.y - gap.up)) < 3
    if (p.y > gap.y + 60) return false
  }
  return false
}
const crosses = (gap, withDash) => {
  for (let second = 0.1; second <= 0.6; second += 0.04) {
    if (!withDash) { if (trial(gap, second, null)) return true; continue }
    for (let d = 0; d <= 1.1; d += 0.05) if (trial(gap, second, d)) return true
  }
  return false
}

describe('the gap run (stage 2, Gap Run — out of the old stage 1 since the split)', () => {
  const lv = LEVELS[1]
  it('is the first yard of the gap run, with two gaps', () => {
    expect(lv.passages.find((p) => p.kind === 'dash')).toBeTruthy()
    expect(lv.dashGaps).toHaveLength(2)
  })
  lv.dashGaps.forEach((gap, i) => {
    it(`gap ${i + 1} (${gap.w} wide${gap.up ? `, ${gap.up} up` : ''}): crossed with the dash, not without`, () => {
      expect(crosses(gap, true), 'with the dash').toBe(true)
      expect(crosses(gap, false), 'without it').toBe(false)
    }, 120000)
  })
  it('the dash tip freezes the first time the hero stands before a gap, and the yard teaches the burst', () => {
    const box = { seen: TIP_IDS.filter((t) => t !== 'dash') }
    const t = makeGame(1, 1, undefined, { tips: { load: () => box.seen, save: (r) => { box.seen = r } } })
    t.introT = 0; t.world.enemies = []
    const gap = t.world.dashGaps[0]
    t.player.reset(gap.x - 150, gap.y - t.player.h, 1); t.player.onGround = true; t.tips.wait = 0
    for (let i = 0; i < 3; i++) { t.tips.frame(1 / 60); if (t.tips.timeScale > 0) t._step(1 / 120) }
    expect(t.tips.render?.id).toBe('dash')
  })
})
