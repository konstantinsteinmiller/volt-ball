// @ts-nocheck
// The beam's painted impact (owner, 5 Dec 2026): it overlapped what stopped the beam. Its flat cut edge now sits on that
// face, the burst spraying back toward the shooter, and it is 45 % smaller.
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { IMPACT_EDGE_PX, beamStopped, impactPlacement } from '@/game/volt/render.js'

const META = JSON.parse(readFileSync('src/game/volt/art-index.json', 'utf8'))['fx/beam-impact']

describe('the beam impact', () => {
  it('lays its cut edge on the face that stopped the beam, both ways, and never crosses it', () => {
    for (const dir of [1, -1]) {
      const x1 = 500, { cx, scale } = impactPlacement(x1, dir, 40, META)
      const w = META.w * scale
      // the leading side of the painting (right when firing right; the sprite is flipped firing left)
      const lead = cx + dir * w / 2, edge = lead - dir * IMPACT_EDGE_PX * scale
      expect(edge).toBeCloseTo(x1, 6)
      expect(Math.abs(lead - x1)).toBeLessThan(2) // only the few transparent pixels past the cut reach over the face
      expect(Math.sign(x1 - cx)).toBe(dir) // the body of the splash is on the shooter's side
    }
  })
  it('is 45 % smaller than before: 1.045 beam heights tall', () => {
    const { scale } = impactPlacement(0, 1, 40, META)
    expect(META.h * scale).toBeCloseTo(40 * 1.9 * 0.55, 6)
  })
  it('the painting still has its cut edge where the code expects it (faces right, flat side at its right edge)', () => {
    expect(META.faces).toBe('right')
    expect(META.w).toBe(246)
  })
  it('shows wherever the beam stopped short of its reach, also on a wall that blocks the whole band', () => {
    expect(beamStopped({ len: 43, w: 43, reach: 300 })).toBe(true) // the flat wall: every row 43 long (it showed nothing before)
    expect(beamStopped({ len: 120, w: 300, reach: 300 })).toBe(true) // a low block: the top rows ran on
    expect(beamStopped({ len: 300, w: 300, reach: 300 })).toBe(false) // ran out of reach: it just fades
  })
})
