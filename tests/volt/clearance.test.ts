import { describe, expect, it } from 'vitest'
// @ts-expect-error plain js
import { LEVELS } from '@/game/volt/levels.js'
// @ts-expect-error plain js
import { WALL_GAP } from '@/game/volt/clearance.js'

type P = { x: number, y: number, w: number, h: number, wall?: boolean, bside?: string, move?: { x2: number, y2: number } }
describe('no slab or lift is pressed into a pillar', () => {
  it('leaves clear air (or a flush ledge) beside every pillar, outside the tower rooms', () => {
    const bad: string[] = []
    for (const l of LEVELS as { id: number, platforms: P[], towers?: { x: number, w: number }[] }[]) {
      const walls = l.platforms.filter((w) => !w.move && w.w <= 200 && w.h >= 100)
      for (const s of l.platforms) {
        if (s.wall || s.h > 30 || s.bside || (l.towers || []).some((t) => s.x >= t.x - 40 && s.x <= t.x + t.w + 40)) continue
        const x0 = Math.min(s.x, s.move?.x2 ?? s.x), x1 = Math.max(s.x, s.move?.x2 ?? s.x) + s.w
        const y0 = Math.min(s.y, s.move?.y2 ?? s.y), y1 = Math.max(s.y, s.move?.y2 ?? s.y) + s.h
        for (const w of walls) {
          if (Math.min(y1, w.y + w.h) - Math.max(y0, w.y) <= 0 || w.h < s.h * 3) continue
          const gap = Math.max(w.x - x1, x0 - (w.x + w.w))
          if (gap > 0 && gap < WALL_GAP) bad.push(`L${l.id} slab ${s.x},${s.y} is ${gap}px from the pillar at ${w.x}`)
          if (gap < 0 && s.w < 300) bad.push(`L${l.id} slab ${s.x},${s.y} runs into the pillar at ${w.x}`)
        }
      }
    }
    expect(bad).toEqual([])
  })
})
