// @ts-nocheck
// The crystal rooms must be climbable by a person, not only by a search (owner, 2026-12-01: "pretty much only absolute perfect play").
// A jump rises 149 and a crystal catches within about 45 of its centre, so each crystal must sit within a short hop of what the climber
// stands or hangs on: the last crystal (at most 100 up and 110 across), a slab it can stand on (at most 125 above its top), or the
// floor (at most 235: a double jump). A crystal the climber can only reach by perfect timing fails this.
import { describe, expect, it } from 'vitest'
import { ROOMS } from '@/game/volt/towers.js'

const UP = 100, ACROSS = 110, FROM_SLAB = 125, FROM_FLOOR = 235
const record = (room) => {
  const r = { crystals: [], slabs: [], updrafts: [], traps: [] }
  const noop = () => {}
  const k = new Proxy({}, { get: (_, name) => {
    if (name === 'crystal') return (u, v) => r.crystals.push({ u, v })
    if (name === 'slab') return (u, top, w) => r.slabs.push({ u, top, w })
    if (name === 'updraft') return (u, v0, w, h) => r.updrafts.push({ u, v0, w, h })
    if (name === 'trap') return (u, top, w) => r.traps.push({ u, top, w })
    return noop
  } })
  ROOMS[room].build(k, 't')
  return r
}

describe('every spark-crystal room is a ladder of short hops', () => {
  for (const key of ['sparkTeach', 'sparkLadder', 'sparkWind', 'sparkNeedles', 'sparkLong']) {
    it(`${key}: each crystal is a short hop from the one, the ledge or the floor below it`, () => {
      const r = record(key)
      const cs = [...r.crystals].sort((a, b) => a.v - b.v)
      const bad = []
      cs.forEach((c, i) => {
        const prev = cs.slice(0, i).some((p) => c.v - p.v > 0 && c.v - p.v <= UP && Math.abs(c.u - p.u) <= ACROSS)
        const slab = r.slabs.some((s) => c.v - s.top > 0 && c.v - s.top <= FROM_SLAB && c.u > s.u - 140 && c.u < s.u + s.w + 140)
        const floor = c.v <= FROM_FLOOR
        const wind = r.updrafts.some((u) => c.v - (u.v0 + u.h) <= 220 && c.v >= u.v0)
        if (!prev && !slab && !floor && !wind) bad.push(`(${c.u}, ${c.v})`)
      })
      expect(bad, `${key}: crystals out of a short hop`).toEqual([])
    })
    it(`${key}: no crystal sits in a spike shutter's strip`, () => {
      const r = record(key)
      const hit = r.crystals.filter((c) => r.traps.some((t) => t.top > 30 && c.v + 24 > t.top - 14 && c.v - 24 < t.top && c.u + 20 > t.u && c.u - 20 < t.u + t.w))
      expect(hit).toEqual([])
    })
  }
})
