// @ts-nocheck
// Roadmap 1.9 / plan D4: the L3 Gunner is beatable from the perches with only
// the intended verbs (climb, charge to Max Power, release), on the real engine
// step, across several seeds, and NOT by standing on the floor.
import { describe, expect, it } from 'vitest'
import { delayed, fight, floorCharger, floorFacer, floorFighter, makeGame, perchCharger, roamer } from './bossBot'

describe('L3 Gunner: height plus charge wins', () => {
  for (const seed of [1, 7, 42]) {
    it(`a perch charger beats the boss (seed ${seed})`, () => {
      const r = fight(makeGame(2, seed), perchCharger, 180)
      expect(r.won, JSON.stringify(r)).toBe(true)
    })
  }
  it('standing under it and charging, dodging nothing, still loses', () => {
    const r = fight(makeGame(2, 3), delayed(floorCharger), 90)
    expect(r.won).toBe(false)
    expect(r.deaths.length).toBeGreaterThanOrEqual(2)
  })
  it('two deaths in the arena raise the coaching hint; a crack clears it', () => {
    const g = makeGame(2, 5)
    const shown = []
    g.ui.showHint = (k) => shown.push(k)
    const r = fight(g, floorCharger, 40)
    expect(r.deaths.length).toBeGreaterThanOrEqual(2)
    expect(shown[0]).toBe('volt.hint.boss')
    // the first armor crack clears it
    let hidden = 0
    g.ui.hideHint = () => { hidden++ }
    g.phase = 'playing'; g.introT = 0; g.hintT = 5; g.world.boss.armor -= 1
    g._step(1 / 120)
    expect(g.hintT).toBe(0)
    expect(hidden).toBeGreaterThan(0)
    // a fresh stage starts the count again
    g.loadLevel(0); g.loadLevel(2)
    expect(g.deathsHere).toBe(0)
  })
})

describe('L6 Storm Flicker (Diver): the same verbs win', () => {
  it('a perch charger who steps out of the dive lane wins most seeds', () => {
    const wins = [2, 9, 17, 23].filter((seed) => fight(makeGame(6, seed), perchCharger, 180).won).length
    expect(wins).toBeGreaterThanOrEqual(3)
  })
  it('7 health bars, and a careless floor player does not get through them', () => {
    const r = fight(makeGame(6, 4), delayed(floorCharger), 40)
    expect(r.won).toBe(false)
  })
})

describe('L9 Bastion Flicker (Warden): no shield, more health', () => {
  it('has 8 health bars and no relay stations', () => {
    const g = makeGame(9)
    expect(g.world.boss.maxArmor).toBe(8)
    expect(g.world.boss.shielded).toBe(false)
    expect(g.world.enemies.some((e) => e.type === 'relay')).toBe(false)
  })
  for (const seed of [17, 34]) {
    it(`a perch charger beats the Warden (seed ${seed})`, () => {
      const r = fight(makeGame(9, seed), perchCharger, 240)
      expect(r.won, JSON.stringify(r)).toBe(true)
    })
  }
  it('standing and charging on the floor does not beat it', () => { for (const seed of [5, 17]) expect(fight(makeGame(9, seed), delayed(floorCharger), 60).won).toBe(false) })
})

describe('L12 The Final Flicker (Overlord): the hardest fight', () => {
  it('9 health bars', () => { expect(makeGame(12).world.boss.maxArmor).toBe(9) })
  it('standing your ground no longer wins it: the finale comes down on a camper', () => {
    for (const seed of [31, 62, 93]) expect(fight(makeGame(12, seed), floorFacer, 180).won, 'seed ' + seed).toBe(false)
  })
  it('a player who moves between shots can win it', () => {
    const wins = [31, 62, 93, 124, 155, 186].filter((seed) => fight(makeGame(12, seed), roamer, 240).won).length
    expect(wins).toBeGreaterThanOrEqual(2)
  })
})

// the owner's rule (2026-11-29): every boss can also be beaten from the floor. It is the hard way: slams come more often and
// in pairs, and a shot from down there wins back far less energy.
describe('every boss can be beaten from the floor, by a player who reads it', () => {
  const SEEDS = [8, 15, 22, 29, 36, 43, 50, 57]
  const wins = (lv, pol) => SEEDS.filter((seed) => fight(makeGame(lv, seed), delayed(pol), 240).won).length
  // (the finale holds a wall at the ball's height: what wins there is moving between shots, not waiting for a perfect one)
  for (const [lv, name, least, reader] of [[2, 'Gunner', 6, floorFighter], [6, 'Storm Flicker', 6, floorFighter], [9, 'Bastion Flicker', 3, floorFighter], [12, 'The Final Flicker', 5, roamer]] as const) {
    it(`${name}: careful floor play wins, careless floor play mostly does not`, () => {
      const careful = reader === roamer ? SEEDS.filter((seed) => fight(makeGame(lv, seed), roamer, 240).won).length : wins(lv, reader), careless = wins(lv, floorCharger)
      expect(careful).toBeGreaterThanOrEqual(least)
      expect(careless).toBeLessThanOrEqual(3)
    }, 120000)
  }
})
