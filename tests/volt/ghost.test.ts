// @ts-nocheck
// The best-run ghost: records, replays, keeps only a faster run, and ignores runs from an older layout.
import { describe, expect, it } from 'vitest'
import { createRecorder, ghostAt, keepGhost, loadGhost } from '@/game/volt/ghost.js'

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) } }
const run = (secs, speed, time = secs) => {
  const r = createRecorder()
  for (let t = 0; t <= secs; t += 1 / 120) r.add(t, t * speed, 100, 1)
  return r.finish(time, { w: 4000 })
}

describe('best-run ghost', () => {
  it('replays where the hero was', () => {
    const g = run(5, 200)
    expect(ghostAt(g, 2.5).x).toBeCloseTo(500, -1.5)
    expect(ghostAt(g, 60)).toBe(null)
  })
  it('jumps on a respawn instead of gliding across the stage', () => {
    const r = createRecorder()
    r.add(0, 3000, 100, 1); r.add(0.1, 200, 100, 1); r.add(0.2, 220, 100, 1)
    const g = r.finish(0.2, { w: 4000 })
    expect(ghostAt(g, 0.05).x).toBe(3000)
  })
  it('keeps only a faster run', () => {
    const s = mem(), level = { w: 4000 }
    expect(keepGhost(1, level, run(9, 100), s)).toBe(true)
    expect(keepGhost(1, level, run(12, 100), s)).toBe(false)
    expect(keepGhost(1, level, run(6, 100), s)).toBe(true)
    expect(loadGhost(1, level, s).t).toBe(6)
  })
  it('drops a run made on another layout, and survives a broken store', () => {
    const s = mem()
    keepGhost(1, { w: 4000 }, run(9, 100), s)
    expect(loadGhost(1, { w: 5200 }, s)).toBe(null)
    expect(loadGhost(1, { w: 4000 }, { getItem: () => '{oops' })).toBe(null)
  })
})
