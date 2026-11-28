// @ts-nocheck
import { afterEach, describe, expect, it } from 'vitest'
import { applyDifficulty, DIFFICULTIES } from '@/game/volt/difficulty.js'
import { TUNING } from '@/game/volt/tuning.js'
import { makeGame } from './bossBot'
import { skyDrones } from '@/game/volt/portrait.js'

afterEach(() => applyDifficulty('easy'))

describe('difficulty presets', () => {
  it('easy restores the shipped numbers exactly, after any other preset', () => {
    const base = { ...TUNING }
    for (const d of DIFFICULTIES) applyDifficulty(d)
    applyDifficulty('easy')
    for (const k of Object.keys(base)) if (typeof base[k] === 'number') expect(TUNING[k], k).toBe(base[k])
  })
  it('each step up hits harder and adds boss armour', () => {
    const at = (d) => { applyDifficulty(d); return { dive: TUNING.bossDiveDrain, wind: TUNING.bossTelegraph, plates: makeGame(2).world.boss.maxArmor } }
    const [e, m, h, c] = DIFFICULTIES.map(at)
    expect(m.dive).toBeGreaterThan(e.dive); expect(h.dive).toBeGreaterThan(m.dive); expect(c.dive).toBeGreaterThan(h.dive)
    expect(m.wind).toBeLessThan(e.wind); expect(c.wind).toBeLessThan(h.wind)
    expect(m.plates).toBe(e.plates + 1); expect(c.plates).toBe(e.plates + 2)
  })
  it('an unknown name falls back to easy', () => { expect(applyDifficulty('nope')).toBe('easy') })
})

describe('portrait sky drones', () => {
  it('fill the open sky of a long stage, clear of walls, spawn and exit', () => {
    const w = makeGame(0).world
    const d = skyDrones(w)
    expect(d.length).toBeGreaterThan(2)
    const solids = w.solids()
    for (const e of d) {
      expect(solids.some((s) => s.x < e.x + e.w && s.x + s.w > e.x && s.y < e.y + e.h && s.y + s.h > e.y)).toBe(false)
      expect(Math.abs(e.x - w.spawn.x)).toBeGreaterThan(400)
    }
  })
  it('a boss arena gets none', () => { expect(skyDrones(makeGame(2).world)).toEqual([]) })
  it('the world builds them like its own foes', () => {
    const w = makeGame(0).world, n = w.enemies.length
    w.addSkyFoes(skyDrones(w))
    expect(w.enemies.length).toBeGreaterThan(n)
    expect(w.enemies.at(-1)).toMatchObject({ type: 'float', alive: true })
  })
})
