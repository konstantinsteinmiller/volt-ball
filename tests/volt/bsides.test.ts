// @ts-nocheck
// The B-side rooms: a door in every tower's summit, a room appended to the right of the stage, a golden core for a run without a
// hit, and the crystal rooms are climbable with their crystals and not without.
import { describe, expect, it } from 'vitest'
import { LEVELS } from '@/game/volt/levels.js'
import { BSIDE_OF } from '@/game/volt/bsides.js'
import { DT, makeGame } from './bossBot'
import { climbable } from './crystalBot'

const towered = LEVELS.map((l, i) => [i, l]).filter(([, l]) => l.towers?.length)

describe('the B-side rooms', () => {
  it('every climb has a door at its summit and a room behind it, to the right of the stage', () => {
    expect(towered.map(([, l]) => l.bsideKey ?? l.id)).toEqual(Object.keys(BSIDE_OF).map(Number)) // (the generator yard keeps the old stage 1's room)
    for (const [, l] of towered) {
      const r = l.bsides[0], d = l.warps[0], c = l.cores[0]
      expect(d.to, `stage ${l.id}`).toBe(r.id)
      expect(r.x0).toBeGreaterThan(l.exit.x)           // nothing of the stage is replaced: the room lies beyond its end
      expect(c.x).toBeGreaterThan(r.x0)
      expect(c.x).toBeLessThan(r.x1)
      expect(l.w).toBe(r.x1)
      // everything the room adds sits inside it
      for (const p of l.platforms.filter((q) => q.bside === r.id)) expect(p.x, `stage ${l.id} platform`).toBeGreaterThanOrEqual(r.x0 - 1)
    }
  })
  it('a tower above the stage never lets the player climb over a wall built up to the old ceiling', () => {
    for (const [, l] of towered) {
      expect(l.top, `stage ${l.id}`).toBeLessThan(0)
      for (const list of ['platforms', 'blockers', 'doors', 'breakables']) for (const o of l[list] || []) if (!o.bside) expect(o.y === 0 && !o.move, `stage ${l.id} ${list} at ${o.x}`).toBe(false)
    }
    const l = towered[0][1], plug = l.platforms.find((p) => p.wall && p.w === 300 && p.y + p.h === 640)
    expect(plug.y).toBe(l.top)
  })
  const play = () => {
    const g = makeGame(2)
    g.introT = 0; g.tut.retire(); g.world.enemies = []
    const d = g.world.warps[0], r = g.world.bsides[0]
    return { g, d, r, p: g.player }
  }
  it('walking into the door starts the run at the start of the room, with full Volt', () => {
    const { g, d, r, p } = play()
    p.reset(d.x - 10, d.y - p.h, 1); p.volt = 40; p.onGround = true
    for (let t = 0; t < 0.3; t += DT) g._step(DT)
    expect(g.bside?.id).toBe(r.id)
    expect(p.x).toBeGreaterThan(r.x0)
    expect(p.volt).toBeGreaterThan(90)
  })
  it('a hit sends the hero back to the door and the stage keeps its untouched count', () => {
    const { g, d, p } = play()
    p.reset(d.x - 10, d.y - p.h, 1); p.onGround = true
    for (let t = 0; t < 0.3; t += DT) g._step(DT)
    const hits = g.stats.hits
    g.stats.hits++
    for (let t = 0; t < 0.2; t += DT) g._step(DT)
    expect(g.bside).toBeNull()
    expect(g.stats.hits).toBe(hits)
    expect(Math.abs(p.x - d.x)).toBeLessThan(120)
    expect(g.cores.size).toBe(0)
  })
  it('the golden core is kept for good, saved, and sends the hero back with it', () => {
    const saved = []
    const g = makeGame(2, 1, undefined, { cores: { load: () => [], save: (s) => saved.push(s) } })
    g.introT = 0; g.tut.retire(); g.world.enemies = []
    const d = g.world.warps[0], c = g.world.cores[0], p = g.player
    p.reset(d.x - 10, d.y - p.h, 1); p.onGround = true
    for (let t = 0; t < 0.3; t += DT) g._step(DT)
    expect(g.bside).toBeTruthy()
    p.x = c.x - p.w / 2; p.y = c.y - p.h / 2; p.vx = p.vy = 0
    for (let t = 0; t < 0.3; t += DT) g._step(DT)
    expect(saved).toEqual([1])
    expect(g.cores.has(1)).toBe(true)
    expect(g.bside).toBeNull()
    expect(Math.abs(p.x - d.x)).toBeLessThan(120)
    // cleared: the door is shut for good — walking back into it does nothing, now or on a later visit (owner, 3 Dec 2026)
    expect(d.sealed).toBe(true)
    for (let t = 0; t < 0.5; t += DT) g._step(DT)
    p.reset(d.x - 10, d.y - p.h, 1); p.onGround = true
    for (let t = 0; t < 0.4; t += DT) g._step(DT)
    expect(g.bside).toBeNull()
    const again = makeGame(2, 1, undefined, { cores: { load: () => [1], save: () => {} } })
    expect(again.world.warps[0].sealed).toBe(true)
  })
  it('a new try finds the room whole again (foes made anew)', () => {
    const { g, r } = play()
    g.world.enemies = [{ bside: r.id, alive: false, type: 'x' }]
    g.world.level.enemies.push({ type: 'patrol', x: r.x0 + 300, y: 600, x1: r.x0 + 300, x2: r.x0 + 400, bside: r.id })
    g.world.resetBSide(r.id)
    expect(g.world.enemies.some((e) => e.bside === r.id && e.alive)).toBe(true)
    g.world.level.enemies.pop()
  })
})
