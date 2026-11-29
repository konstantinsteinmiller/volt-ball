// @ts-nocheck
// The view scales with the window (roadmap #2): resizing never cuts the play field off.
import { describe, expect, it } from 'vitest'
import { NARROW_W, VIEW_H, VIEW_W, fitScale } from '@/game/volt/viewport.js'
import { TUNING } from '@/game/volt/tuning.js'

const seen = (w, h) => ({ w: w / fitScale(w, h), h: h / fitScale(w, h) })

describe('viewport', () => {
  it('keeps the design height', () => expect(VIEW_H).toBe(TUNING.viewH))
  it('the same shape shows the same slice of the level at any size', () => {
    for (const [w, h] of [[1920, 1080], [1024, 768], [800, 800], [390, 844]]) {
      const a = seen(w, h), b = seen(w / 2, h / 2)
      expect(a.w).toBeCloseTo(b.w, 5)
      expect(a.h).toBeCloseTo(b.h, 5)
    }
  })
  it('a wide window never shows less than the design box, however narrow it gets down to 4:3', () => {
    for (let w = 2400; w >= 1000; w -= 50) {
      const v = seen(w, 720)
      expect(v.w, String(w)).toBeGreaterThanOrEqual(VIEW_W - 0.01)
      expect(v.h, String(w)).toBeGreaterThanOrEqual(VIEW_H - 0.01)
    }
  })
  it('narrowing a window never jumps and never shrinks the height', () => {
    let prev = seen(1600, 800)
    for (let w = 1595; w >= 300; w -= 5) {
      const v = seen(w, 800)
      expect(Math.abs(v.w - prev.w), String(w)).toBeLessThan(14)
      expect(v.h, String(w)).toBeGreaterThanOrEqual(VIEW_H - 0.01)
      prev = v
    }
  })
  it('phones are framed as before', () => {
    expect(seen(390, 844).w).toBeCloseTo(NARROW_W, 5) // portrait
    expect(seen(844, 390).h).toBeCloseTo(VIEW_H, 5) // landscape
  })
})
