// @ts-nocheck — reads engine internals
// Roadmap #13 (owner, 4 Dec 2026): the full-charge icons at the first boss, the dash sign before the charged field, and the far
// walker that plods on four planted feet instead of sliding on two.
import { describe, expect, it } from 'vitest'
import { LEVELS } from '@/game/volt/levels.js'
import { WALKER, walkerPose } from '@/game/volt/render.js'
import { stageArt } from '@/game/volt/assetPlan.js'
const assetsFor = (l) => [...stageArt(l)]

describe('the far walker walks', () => {
  it('a foot on the ground stays where it was put while the body moves over it (no sliding)', () => {
    const dt = 1 / 60
    for (let i = 0; i < 4; i++) {
      let planted = 0
      for (let t = 0; t < WALKER.cycle * 3; t += dt) {
        const a = walkerPose(t), b = walkerPose(t + dt)
        if (a.feet[i].lift === 0 && b.feet[i].lift === 0 && b.feet[i].ph > a.feet[i].ph) {
          planted++
          expect(Math.abs((a.x + a.feet[i].x) - (b.x + b.feet[i].x)), `foot ${i} at ${t.toFixed(2)}`).toBeLessThan(1e-6)
        }
      }
      expect(planted).toBeGreaterThan(100)
    }
  })
  it('three feet carry it at any moment (a four-beat walk), and each one lifts in its turn', () => {
    for (let t = 0; t < WALKER.cycle; t += 0.05) {
      const down = walkerPose(t).feet.filter((f) => f.lift === 0).length
      expect(down).toBeGreaterThanOrEqual(3)
    }
    const lifted = new Set()
    for (let t = 0; t < WALKER.cycle; t += 0.05) walkerPose(t).feet.forEach((f, i) => { if (f.lift > 5) lifted.add(i) })
    expect([...lifted].sort()).toEqual([0, 1, 2, 3])
  })
})

describe('the hints', () => {
  it('the first boss (Gunner) hangs full-charge icons in the air, clear of the floor, and loads the shot icon', () => {
    const l = LEVELS.find((q) => q.name === 'Gunner')
    expect(l.chargeHints.length).toBeGreaterThanOrEqual(2)
    for (const h of l.chargeHints) expect(h.y).toBeLessThan(680 - 120)
    expect(assetsFor(l)).toContain('ui/ctl-beam')
  })
  it('every charged field has a dash sign standing before it on the same floor', () => {
    const withZaps = LEVELS.filter((l) => l.zaps?.length)
    expect(withZaps.length).toBeGreaterThan(0)
    for (const l of withZaps) {
      for (const z of l.zaps) {
        const sign = (l.signs || []).find((s) => s.kind === 'dash' && s.x < z.x && z.x - s.x < 260 && Math.abs(s.y - (z.y + z.h)) < 10)
        expect(sign, `${l.name}: zap at ${z.x}`).toBeTruthy()
      }
      expect(assetsFor(l)).toContain('ui/ctl-dash')
    }
  })
})
