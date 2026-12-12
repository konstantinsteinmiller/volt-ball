// @ts-nocheck — drives engine internals
// Roadmap #14 (owner, 4 Dec 2026): the Overlord's airship crosses and drops a foe once or twice on every normal stage (not the
// bosses, not the airship stage), with more kinds than Spark's prize carrier.
import { describe, expect, it } from 'vitest'
import { LEVELS } from '@/game/volt/levels.js'
import { DROP_AT, DROP_KINDS, OPEN_DROP, dropSpots, openingDrop } from '@/game/volt/hooks.js'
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
  it('more than one kind across the stages, and the gentle stages drop only the prize, the plain drone or the pack of nibbling bugs', () => {
    const kinds = new Set(normal.flatMap(({ l }) => dropSpots(l).map((d) => d.kind)))
    expect(kinds.size).toBeGreaterThanOrEqual(4)
    // (Generator Yard's ambush is the first hour's own red bugs: hp 12, a nibble each — firstHour.js)
    for (const { l } of normal.filter(({ l }) => l.gentle)) for (const d of dropSpots(l)) expect(['carrier', 'float', 'swarm']).toContain(d.kind)
    expect(DROP_KINDS.swarm.foe).toMatchObject({ hp: 12 })
    expect(DROP_KINDS.swarm.foe.bite).toBeLessThan(3)
  })
})

describe('a drop, played', () => {
  for (const { l, i } of normal) {
    const spots = dropSpots(l)
    it(`${l.name}: the ship crosses, the foe falls harmless and lands on its floor`, () => {
      const g = makeGame(i); g.introT = 0; g.tut?.retire?.(); g.tips?.retire?.(); g.flyby = null
      const d = g.world.drops.find((q) => !q.opening), s = spots[0], p = g.player
      g._view = { camX: s.x - 900, camY: s.y - 560, w: 1450, h: 720, scale: 1 }
      // where the ball waits: inside the ship's window, on open floor at the drop's height (not inside a step on the way)
      const inside = (x) => g.world.platforms.some((q) => q.x < x + p.w && q.x + q.w > x && q.y < s.y - 2 && q.y + q.h > s.y - p.h)
      const at = [s.x - DROP_AT.from + 40, s.x - 400, s.x - 300, s.x - 220].find((x) => !inside(x))
      p.reset(at, s.y - p.h, 1); p.onGround = true
      g._step(DT)
      expect(d.state).toBe('cross')
      let fell = false, harmless = true, landed = null
      for (let t = 0; t < 8 && !(landed && !d.ship); t += DT) {
        p.x = at; p.y = s.y - p.h; p.vy = 0; p.volt = 100; g.flyby = null
        g._step(DT)
        if (d.foe?.drop) { fell = true; if (!d.foe.noContact) harmless = false }
        else if (fell && !landed) landed = { x: d.foe.x + d.foe.w / 2, bottom: d.foe.y + d.foe.h }
      }
      expect(fell, 'it fell').toBe(true)
      expect(harmless, 'harmless while falling').toBe(true)
      const e = d.foe
      expect(e.alive).toBe(true)
      expect(e.type).toBe(DROP_KINDS[d.kind].type)
      expect(landed.bottom + DROP_KINDS[d.kind].hover + (DROP_KINDS[d.kind].pack?.[0][1] ?? 0)).toBeCloseTo(s.y, 0)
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
    expect(g.world.drops.find((q) => !q.opening).state).toBe('missed')
    expect(g.world.drops.find((q) => !q.opening).ship).toBeNull()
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

// 0.8.6 fit test, report action 2: every stage starts with something happening within 2 s, and a small reward at its spawn
describe('the opening drop', () => {
  const gentle = normal.filter(({ l }) => l.gentle)
  it('every gentle stage past Spark has one, on the spawn floor a short roll ahead; Spark, bosses and the others have none', () => {
    expect(gentle.map(({ l }) => l.id)).toEqual(expect.arrayContaining([14, 15]))
    for (const { l } of gentle) {
      const o = openingDrop(l)
      expect(o, l.name).toBeTruthy()
      expect(o.kind).toBe('carrier')
      expect(o.x - l.spawn.x, l.name).toBeGreaterThanOrEqual(OPEN_DROP.min)
      expect(o.x - l.spawn.x, l.name).toBeLessThanOrEqual(OPEN_DROP.max)
      expect(o.x1, l.name).toBeLessThan(o.x); expect(o.x2, l.name).toBeGreaterThan(o.x)
    }
    for (const l of LEVELS.filter((q) => q.boss || q.id === 1 || !q.gentle)) expect(openingDrop(l), l.name).toBeNull()
  })
  for (const { l, i } of gentle) {
    it(`${l.name}: the ship is in the sky within half a second and its prize has landed within 2.5 s, the ball standing still`, () => {
      const g = makeGame(i); g.introT = 0; g.tut?.retire?.(); g.tips?.retire?.(); g.flyby = null
      const d = g.world.drops.find((q) => q.opening), p = g.player
      expect(d).toBeTruthy()
      g._view = { camX: l.spawn.x - 400, camY: d.y - 560, w: 1450, h: 720, scale: 1 }
      let crossedAt = null, landedAt = null
      for (let t = 0; t < 4 && landedAt == null; t += DT) {
        g.uiMove = 0; g.flyby = null; p.volt = 100
        g._step(DT)
        if (crossedAt == null && d.state === 'cross') crossedAt = t
        if (d.foe && !d.foe.drop && landedAt == null) landedAt = t
      }
      expect(crossedAt, 'the ship set off').not.toBeNull()
      expect(crossedAt).toBeLessThan(0.6)
      expect(landedAt, 'the prize landed').not.toBeNull()
      expect(landedAt).toBeLessThan(2.5)
      expect(d.foe.carrier).toBe(true)
      // ...and a second visit in the same session has none (once a stage, a session)
      g.loadLevel(i)
      expect(g.world.drops.some((q) => q.opening)).toBe(false)
    })
  }
})
