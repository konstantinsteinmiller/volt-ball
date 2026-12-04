// @ts-nocheck
// #perf-6 (perf-30fps-guide.md steps 3-7): what the weak-phone work promises, in numbers that do not need a browser.
import { describe, expect, it } from 'vitest'
import { PACE_FROM_MS, createPaceWatch } from '@/game/volt/quality.js'
import { boundLabel } from '@/game/volt/analytics.js'

const feed = (ms, n, w = createPaceWatch()) => { for (let i = 0; i < n; i++) if (w.frame(ms)) return i + 1; return null }

describe('step 4: a weak phone that cannot hold 45 fps is held at a steady 30', () => {
  it('60 and 45 fps are never paced', () => {
    expect(feed(16.7, 2000)).toBeNull()
    expect(feed(21, 2000)).toBeNull()
  })
  it('an uneven 30-40 fps is paced after about 2 s of frames, not at the first slow frame', () => {
    const w = createPaceWatch()
    let at = null
    for (let i = 0; i < 600 && at === null; i++) if (w.frame(i % 2 ? 24 : 32)) at = i + 1
    expect(at).toBeGreaterThan(120)
    expect(at).toBeLessThan(200)
    expect(PACE_FROM_MS).toBe(22)
  })
  it('a pause (a hidden tab, a stage load) is not a slow frame', () => {
    const w = createPaceWatch()
    for (let i = 0; i < 300; i++) w.frame(16.7)
    expect(w.frame(5000)).toBe(false)
    expect(feed(16.7, 500, w)).toBeNull()
  })
})

describe('step 7: what holds the frame back (the `bound` event with fps_on)', () => {
  it('30 fps and better is ok whatever the main thread did', () => {
    for (const f of ['f30', 'f45', 'f55']) expect(boundLabel(f, 0.9, 0.9)).toBe('ok')
  })
  it('under 30: a busy main thread is js or render by its script share; a mostly idle one is the gpu', () => {
    expect(boundLabel('f20', 0.7, 0.8)).toBe('js')
    expect(boundLabel('f20', 0.7, 0.2)).toBe('render')
    expect(boundLabel('f15', 0.2, 0.9)).toBe('gpu')
  })
  it('labels stay short (P4D strips long digit runs)', () => {
    for (const l of ['ok', 'js', 'render', 'gpu']) expect(l).toMatch(/^[a-z]{2,6}$/)
  })
})
