// @ts-nocheck
// The gap of Gap Run (firstHour.js): crossed with a jump, a double jump and a dash, and NOT without the dash — whatever the timing
// of the two jumps (a brute-force over both timings, on the real movement). A ball that falls short is in a shallow pit a plain
// jump leaves by either side.
import { describe, expect, it } from 'vitest'
import { LEVELS } from '@/game/volt/levels.js'
import { GAP } from '@/game/volt/firstHour.js'
import { DT, makeGame } from './bossBot'
import { TIP_IDS } from '@/game/volt/tips.js'

const AT = LEVELS.findIndex((l) => l.id === 14)
const g = makeGame(AT)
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
  for (let second = 0.1; second <= 0.7; second += 0.04) {
    if (!withDash) { if (trial(gap, second, null)) return true; continue }
    for (let d = 0; d <= 1.1; d += 0.05) if (trial(gap, second, d)) return true
  }
  return false
}

describe("Gap Run's gap", () => {
  const lv = LEVELS[AT]
  it('is the one gap of the stage the jumps do not carry', () => {
    expect(lv.dashGaps).toHaveLength(1)
    expect(lv.dashGaps[0]).toMatchObject({ x: GAP.gap[0], w: GAP.gap[1] - GAP.gap[0] })
  })
  lv.dashGaps.forEach((gap, i) => {
    it(`gap ${i + 1} (${gap.w} wide${gap.up ? `, ${gap.up} up` : ''}): crossed with the dash, not without`, () => {
      expect(crosses(gap, true), 'with the dash').toBe(true)
      expect(crosses(gap, false), 'without it').toBe(false)
    }, 120000)
  })
  it('a ball that falls in is unhurt, and a plain jump leaves the pit by either side', () => {
    const gap = lv.dashGaps[0], p = g.player
    for (const dir of [1, -1]) {
      p.reset(gap.x + gap.w / 2, gap.y - p.h, dir); p.volt = 80; p.vx = 0
      g._moveDir = () => 0
      for (let t = 0; t < 1; t += DT) g._step(DT)
      expect(p.alive).toBe(true)
      expect(p.volt).toBeGreaterThan(75)
      expect(p.y + p.h).toBeGreaterThan(gap.y + 60) // on the pit's floor
      g._moveDir = () => dir
      let out = false
      for (let t = 0; t < 4 && !out; t += DT) {
        if (p.onGround && Math.abs(p.vx) < 20 && t > 0.3) g._jumpInput() // pushed against the pit's side: one plain jump
        g._step(DT)
        out = p.onGround && Math.abs(p.y + p.h - gap.y) < 3 && (dir > 0 ? p.x > gap.x + gap.w : p.x + p.w < gap.x)
      }
      expect(out, dir > 0 ? 'out to the right' : 'out to the left').toBe(true)
    }
    g._moveDir = () => 1
  })
  it('the dash tip shows the first time the hero stands before the gap, without stopping the world (the first hour: liveTips)', () => {
    const box = { seen: TIP_IDS.filter((t) => t !== 'dash') }
    const t = makeGame(AT, 1, undefined, { tips: { load: () => box.seen, save: (r) => { box.seen = r } } })
    t.introT = 0; t.world.enemies = []
    const gap = t.world.dashGaps[0]
    t.player.reset(gap.x - 150, gap.y - t.player.h, 1); t.player.onGround = true; t.tips.wait = 0
    for (let i = 0; i < 3; i++) { t.tips.frame(1 / 60); if (t.tips.timeScale > 0) t._step(1 / 120) }
    expect(t.tips.render?.id).toBe('dash')
    expect(t.tips.render.frozen).toBe(false)
    expect(t.tips.timeScale).toBe(1)
  })
})
