// @ts-nocheck — drives engine internals
// Roadmap #14 (owner, 4 Dec 2026): the Overlord's airship crosses and drops a foe once or twice on every normal stage (not the
// bosses, not the airship stage), with more kinds than Spark's prize carrier.
import { describe, expect, it } from 'vitest'
import { LEVELS } from '@/game/volt/levels.js'
import { DROP_AT, DROP_KINDS, dropSpots } from '@/game/volt/hooks.js'
import { DT, makeGame } from './bossBot'

const normal = LEVELS.map((l, i) => ({ l, i })).filter(({ l }) => !l.boss && !l.flight && l.id !== 1)

describe('where the airship drops', () => {
  it('every normal stage has one or two drops; bosses, the airship stage and Spark (its own beat) have none from this rule', () => {
    for (const { l } of normal) {
      const n = dropSpots(l).length
      expect(n, l.name).toBeGreaterThanOrEqual(1)
      expect(n, l.name).toBeLessThanOrEqual(2)
    }
    for (const l of LEVELS.filter((q) => q.boss || q.flight)) expect(dropSpots(l), l.name).toEqual([])
  })
  it('more than one kind across the stages, and the gentle stages drop only the prize or the plain drone', () => {
    const kinds = new Set(normal.flatMap(({ l }) => dropSpots(l).map((d) => d.kind)))
    expect(kinds.size).toBeGreaterThanOrEqual(4)
    for (const { l } of normal.filter(({ l }) => l.gentle)) for (const d of dropSpots(l)) expect(['carrier', 'float']).toContain(d.kind)
  })
})

describe('a drop, played', () => {
  for (const { l, i } of normal) {
    const spots = dropSpots(l)
    it(`${l.name}: the ship crosses, the foe falls harmless and lands on its floor`, () => {
      const g = makeGame(i); g.introT = 0; g.tut?.retire?.(); g.tips?.retire?.(); g.flyby = null
      const d = g.world.drops[0], s = spots[0], p = g.player
      g._view = { camX: s.x - 900, camY: s.y - 560, w: 1450, h: 720, scale: 1 }
      p.reset(s.x - DROP_AT.from + 40, s.y - p.h, 1); p.onGround = true
      g._step(DT)
      expect(d.state).toBe('cross')
      let fell = false, harmless = true, landed = null
      for (let t = 0; t < 8 && !(landed && !d.ship); t += DT) {
        p.x = s.x - DROP_AT.from + 40; p.y = s.y - p.h; p.vy = 0; p.volt = 100; g.flyby = null
        g._step(DT)
        if (d.foe?.drop) { fell = true; if (!d.foe.noContact) harmless = false }
        else if (fell && !landed) landed = { x: d.foe.x + d.foe.w / 2, bottom: d.foe.y + d.foe.h }
      }
      expect(fell, 'it fell').toBe(true)
      expect(harmless, 'harmless while falling').toBe(true)
      const e = d.foe
      expect(e.alive).toBe(true)
      expect(e.type).toBe(DROP_KINDS[d.kind].type)
      expect(landed.bottom + DROP_KINDS[d.kind].hover).toBeCloseTo(s.y, 0)
      expect(landed.x).toBeCloseTo(s.x, 0)
      expect(d.state).toBe('done')
    })
  }
  it('a ball that dashes past the place before the ship comes leaves no ship behind it', () => {
    const { l, i } = normal[0], s = dropSpots(l)[0]
    const g = makeGame(i); g.introT = 0; g.flyby = null
    g._view = { camX: s.x - 900, camY: s.y - 560, w: 1450, h: 720, scale: 1 }
    g.player.reset(s.x, s.y - g.player.h, 1)
    g._step(DT)
    expect(g.world.drops[0].state).toBe('missed')
    expect(g.world.drops[0].ship).toBeNull()
  })
})

describe('where a drop lands', () => {
  it('never on a ride-in robot or a sign (a carrier came down on Generator Yard\'s robot)', () => {
    for (const { l } of normal) for (const d of dropSpots(l)) {
      for (const m of l.mechs || []) expect(Math.abs(m.x + (m.w || 0) / 2 - d.x), `${l.name} robot`).toBeGreaterThan(300)
      for (const s of l.signs || []) expect(Math.abs(s.x - d.x), `${l.name} sign`).toBeGreaterThan(140)
    }
  })
})
