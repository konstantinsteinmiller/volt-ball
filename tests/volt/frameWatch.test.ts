// The automatic low-effects tier: it drops only when the device is steadily slow, and only once.
import { describe, expect, it } from 'vitest'
import { createFrameWatch, WATCH } from '@/game/volt/frameWatch.js'

const feed = (w: ReturnType<typeof createFrameWatch>, ms: number, n: number) => {
  let drops = 0
  for (let i = 0; i < n; i++) if (w.frame(ms / 1000)) drops++
  return drops
}

describe('frame watch', () => {
  it('a 60 fps device keeps its effects', () => {
    const w = createFrameWatch()
    expect(feed(w, 16.7, WATCH.window * 5)).toBe(0)
    expect(w.low).toBe(false)
  })
  it('a steadily slow device drops the tier exactly once', () => {
    const w = createFrameWatch()
    expect(feed(w, 40, WATCH.window * 3)).toBe(1)
    expect(w.low).toBe(true)
  })
  it('a few hitches and a hidden-tab gap do not count', () => {
    const w = createFrameWatch()
    for (let i = 0; i < WATCH.window * 4; i++) w.frame((i % 10 === 0 ? 60 : i % 97 === 0 ? 3000 : 16) / 1000)
    expect(w.low).toBe(false)
  })
})
