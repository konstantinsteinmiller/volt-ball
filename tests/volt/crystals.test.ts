// @ts-nocheck — drives engine internals
// Spark crystals (top-tier #4): the refill itself, and a proof over the real movement that every crystal room can be climbed
// with them and not without.
import { describe, expect, it } from 'vitest'
import { makeGame } from './bossBot'
import { climbable } from './crystalBot'
import { LEVELS } from '@/game/volt/levels.js'
import { ROOMS, ROOM_W } from '@/game/volt/towers.js'
import { updateHazards } from '@/game/volt/hazards.js'
import { TUNING as T } from '@/game/volt/tuning.js'

const spire = (id) => LEVELS.findIndex((l) => l.id === id)

describe('the crystal itself', () => {
  const set = () => {
    const g = makeGame(spire(10), 1)
    g.juice = new Proxy({}, { get: () => () => {} })
    g.world.enemies = []
    const c = g.world.crystals[0], p = g.player
    p.reset(c.x - 17, c.y - 21, 1)
    return { g, c, p }
  }
  it('gives back the air jump and the dash, then regrows', () => {
    const { g, c, p } = set()
    p.airJumps = 0; p.dashCd = 0.2
    updateHazards(g, 1 / 60)
    expect(p.airJumps).toBe(T.maxAirJumps)
    expect(p.dashCd).toBe(0)
    expect(c.t).toBeCloseTo(T.crystalRegrow)
    p.airJumps = 0
    updateHazards(g, 1 / 60) // spent: nothing
    expect(p.airJumps).toBe(0)
    for (let s = 0; s < T.crystalRegrow; s += 1 / 60) { p.x = -999; updateHazards(g, 1 / 60) }
    expect(c.t).toBe(0)
  })
  it('stays if there is nothing to give back', () => {
    const { g, c, p } = set()
    p.airJumps = T.maxAirJumps; p.dashCd = 0
    updateHazards(g, 1 / 60)
    expect(c.t).toBe(0)
  })
  it('caught in a dash, the dash ends without a cooldown', () => {
    const { g, c, p } = set()
    p.tryDash(); p.update(1 / 120, { moveDir: 0 }, g.world)
    expect(p.dashing).toBe(true)
    p.x = c.x - 17; p.y = c.y - 21
    updateHazards(g, 1 / 120)
    p.x = c.x + 400
    for (let i = 0; i < 40 && p.dashing; i++) p.update(1 / 120, { moveDir: 0 }, g.world)
    expect(p.dashCd).toBe(0)
  })
})

describe('the crystal rooms', () => {
  const spires = LEVELS.filter((l) => l.crystals?.some((c) => !c.bside)) // (the B-side rooms carry crystals too)
  it('one teaching room on stage 8, a spire each on 11 and 12, higher than any climb before them (Gap Run has its canyon: firstHour.js)', () => {
    expect(spires.map((l) => l.id)).toEqual([14, 7, 10, 11])
    const lip = (id) => LEVELS.find((l) => l.id === id).towers[0].lip
    expect(lip(10)).toBeGreaterThan(lip(8) - 400)
    expect(Math.max(lip(10), lip(11))).toBeGreaterThan(lip(8))
  })
  it('the stage is whole below the spires: nothing of it lies in the cut above the floor', () => {
    for (const id of [10, 11]) {
      const l = LEVELS.find((q) => q.id === id), t = l.towers[0]
      const inCut = (o) => o.x + (o.w || 0) > t.x && o.x < t.x + t.w
      // everything standing in the cut above the floor is the tower's own (inside its two walls)
      const stray = l.platforms.filter((p) => inCut(p) && p.y < t.floorY && (p.x < t.x + 120 || p.x + p.w > t.x + t.w - 160) && !p.bound)
      expect(stray, `stage id ${id}`).toEqual([])
    }
  })

  // each room, where it sits in its tower: from its floor to its exit ledge
  const placed = []
  const ORDER = { 7: ['chimney', 'gauntlet', 'sparkTeach'], 10: ['sparkLadder', 'sparkWind', 'sparkTeach', 'sparkLong'], 11: ['sparkLadder', 'sparkNeedles', 'sparkWind', 'sparkLong'] }
  for (const [id, rooms] of Object.entries(ORDER)) {
    let base = 0
    rooms.forEach((key, i) => {
      if (key.startsWith('spark')) placed.push([Number(id), key, i, base])
      base += ROOMS[key].h
    })
  }
  const run = (id, key, i, base, crystals) => {
    const index = spire(id), t = LEVELS[index].towers[0], mirrored = i % 2 === 0, left = t.x + 160
    const X = (u, w = 0) => left + (mirrored ? ROOM_W - u - w : u)
    const floorY = t.floorY - base, h = ROOMS[key].h
    // start beside the hatch the room is entered by, on solid floor; the goal is the exit ledge, 100 under the ceiling
    return climbable(index, { x: X(430, 34), floorY, goalY: floorY - (h - 100), x0: Math.min(X(0), X(140)), x1: Math.max(X(0), X(140)), crystals, max: crystals ? 200000 : 60000 }) // (a best-first search: Cascade's sparkTeach needed more than 120k nodes once the summit slab moved, Dec 2026)
  }
  for (const [id, key, i, base] of placed) {
    it(`stage id ${id}, room ${i + 1} (${key}): climbable with the crystals, not without`, () => {
      const yes = run(id, key, i, base, true)
      expect(yes.reached, JSON.stringify(yes)).toBe(true)
      const no = run(id, key, i, base, false)
      expect(no.reached, JSON.stringify(no)).toBe(false)
    }, 120000)
  }
})
