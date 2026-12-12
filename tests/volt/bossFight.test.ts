// @ts-nocheck
// Roadmap 1.9 / plan D4: the L3 Gunner is beatable from the perches with only
// the intended verbs (climb, charge to Max Power, release), on the real engine
// step, across several seeds, and NOT by standing on the floor.
import { describe, expect, it } from 'vitest'
import { delayed, fight, floorCharger, floorFacer, floorFighter, makeGame, perchCharger, roamer } from './bossBot'
import { FIRST_BOSS_FLOOR, firstBossTanks } from '@/game/volt/game.js'

describe('L3 Gunner: height plus charge wins', () => {
  for (const seed of [1, 7, 42]) {
    it(`a perch charger beats the boss (seed ${seed})`, () => {
      const r = fight(makeGame(3, seed), perchCharger, 180)
      expect(r.won, JSON.stringify(r)).toBe(true)
    })
  }
  it('standing under it and charging, dodging nothing, still loses', () => {
    const r = fight(makeGame(3, 3), delayed(floorCharger), 90)
    expect(r.won).toBe(false)
    expect(r.deaths.length).toBeGreaterThanOrEqual(2)
  })
  it('two deaths in the arena raise the coaching hint; a crack clears it', () => {
    const g = makeGame(3, 5)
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
    g.loadLevel(0); g.loadLevel(3)
    expect(g.deathsHere).toBe(0)
  })
})

// bot playtest, 12 Dec 2026: a first-timer's tanks were gone after the first try, every retry was harder than the one before,
// and one run gave up after seven. The first boss is the first place the first hour can end for good: it must not.
describe('the first boss never walls a player: its retries come with energy tanks', () => {
  it('none for the first two lives, one from the second death, two from the fourth', () => {
    expect([0, 1, 2, 3, 4, 5, 9].map(firstBossTanks)).toEqual([0, 0, 1, 1, 2, 2, 2])
  })
  it('the second death in the arena fills one tank for the retry (and saves it); a tank still carried is not doubled', () => {
    const saves = []
    const g = makeGame(3, 5, undefined, { save: (s) => saves.push(s.tanks) })
    g._die(); expect(g.deathsHere).toBe(1); expect(g.prism_state.tanks | 0).toBe(0)
    g._die(); expect(g.deathsHere).toBe(2); expect(g.prism_state.tanks).toBe(1); expect(saves.at(-1)).toBe(1)
    g._die(); expect(g.prism_state.tanks).toBe(1)
    g._die(); expect(g.prism_state.tanks).toBe(2)
    // ...and a tank carried into a later death saves that life by itself: a second bar
    const p = g.player
    g.introT = 0; p.volt = 0.2; p.debtTimer = 0
    for (let t = 0; t < 1 && (g.prism_state.tanks | 0) === 2; t += 1 / 120) g._step(1 / 120)
    expect(g.phase).toBe('playing')
  })
  it('from the second death on it keeps its wounds: the plates torn off stay off (what is left is its whole bar: it opens calm again), never fewer than two; the first retry is the whole fight', () => {
    const g = makeGame(3, 5)
    const full = g.world.boss.maxArmor
    expect(full).toBeGreaterThanOrEqual(5)
    // the first death, the boss two plates down: the retry is the fight as it is
    g.world.boss.armor = full - 2
    g._die()
    expect(g.world.boss.armor).toBe(full)
    // the second death, two plates down: they stay off, and the plates left are the whole bar
    g.world.boss.armor = full - 2
    g._die()
    expect(g.world.boss.armor).toBe(full - 2); expect(g.world.boss.maxArmor).toBe(full - 2); expect(g.world.boss.bar).toBe(1)
    // ...a death that made no progress does not heal it
    g._die()
    expect(g.world.boss.armor).toBe(full - 2)
    // ...and one plate from the end it comes back with two: there is a fight
    g.world.boss.armor = 1
    g._die()
    expect(g.world.boss.armor).toBe(FIRST_BOSS_FLOOR)
    expect(g.world.boss.maxArmor).toBe(FIRST_BOSS_FLOOR)
    // leaving the arena forgets it all
    g.loadLevel(0); g.loadLevel(3)
    expect(g.world.boss.armor).toBe(full); expect(g.world.boss.maxArmor).toBe(full); expect(g.deathsHere).toBe(0)
  })
  it('so a first-timer who tears off two plates a life is through in a handful of lives, not never', () => {
    // (the playtest's first-timer: no plate on the first life, then two or three a life)
    const g = makeGame(3, 5)
    let lives = 1
    for (const torn of [0, 2, 2, 2, 2]) {
      g.world.boss.armor = Math.max(0, g.world.boss.armor - torn)
      if (g.world.boss.armor <= 0) break
      g._die(); lives++
    }
    expect(g.world.boss.armor).toBeLessThanOrEqual(FIRST_BOSS_FLOOR)
    expect(lives).toBeLessThanOrEqual(5)
  })
  it('a later boss gives nothing, and neither does the boss rush', () => {
    const g = makeGame(7, 5)
    g._die(); g._die(); g._die()
    g.world.boss.armor = 1
    g._die()
    expect(g.prism_state.tanks | 0).toBe(0)
    expect(g.world.boss.armor).toBe(g.world.boss.maxArmor)
    const r = makeGame(3, 5)
    r.rush = { time: 0, hits: 0, i: 0 }
    r._die(); r._die(); r._die()
    expect(r.prism_state.tanks | 0).toBe(0)
  })
})

describe('L6 Storm Flutter (Diver): the same verbs win', () => {
  it('a perch charger who steps out of the dive lane wins most seeds', () => {
    const wins = [2, 9, 17, 23].filter((seed) => fight(makeGame(7, seed), perchCharger, 180).won).length
    expect(wins).toBeGreaterThanOrEqual(3)
  })
  it('7 health bars, and a careless floor player does not get through them', () => {
    const r = fight(makeGame(7, 4), delayed(floorCharger), 40)
    expect(r.won).toBe(false)
  })
})

describe('L9 Bastion Flicker (Warden): no shield, more health', () => {
  it('has 8 health bars and no relay stations', () => {
    const g = makeGame(10)
    expect(g.world.boss.maxArmor).toBe(8)
    expect(g.world.boss.shielded).toBe(false)
    expect(g.world.enemies.some((e) => e.type === 'relay')).toBe(false)
  })
  for (const seed of [17, 34]) {
    it(`a perch charger beats the Warden (seed ${seed})`, () => {
      const r = fight(makeGame(10, seed), perchCharger, 240)
      expect(r.won, JSON.stringify(r)).toBe(true)
    })
  }
  it('standing and charging on the floor does not beat it', () => { for (const seed of [5, 17]) expect(fight(makeGame(10, seed), delayed(floorCharger), 60).won).toBe(false) })
})

describe('L12 The Final Flicker (Overlord): the hardest fight', () => {
  it('9 health bars', () => { expect(makeGame(13).world.boss.maxArmor).toBe(9) })
  it('standing your ground no longer wins it: the finale comes down on a camper', () => {
    for (const seed of [31, 62, 93]) expect(fight(makeGame(13, seed), floorFacer, 180).won, 'seed ' + seed).toBe(false)
  })
  it('a player who moves between shots can win it', () => {
    const wins = [31, 62, 93, 124, 155, 186].filter((seed) => fight(makeGame(13, seed), roamer, 240).won).length
    expect(wins).toBeGreaterThanOrEqual(2)
  })
})

// the owner's rule (2026-11-29): every boss can also be beaten from the floor. It is the hard way: slams come more often and
// in pairs, and a shot from down there wins back far less energy.
describe('every boss can be beaten from the floor, by a player who reads it', () => {
  const SEEDS = [8, 15, 22, 29, 36, 43, 50, 57]
  const runs = (lv, pol) => SEEDS.map((seed) => fight(makeGame(lv, seed), delayed(pol), 240))
  const wins = (lv, pol) => runs(lv, pol).filter((r) => r.won).length
  // (the finale holds a wall at the ball's height: what wins there is moving between shots, not waiting for a perfect one)
  for (const [lv, name, least, reader] of [[3, 'Gunner', 6, floorFighter], [7, 'Storm Flutter', 6, floorFighter], [10, 'Bastion Flicker', 3, floorFighter], [13, 'The Final Flicker', 5, roamer]] as const) {
    it(`${name}: careful floor play wins, careless floor play mostly does not`, () => {
      const sloppy = runs(lv, floorCharger)
      // (the FIRST boss hands a retry an energy tank from the second death on — game.js firstBossTanks. What is measured here is
      // the fight as it is, on its first two lives; that the tanks then carry a careless player through is its own test below)
      const careful = reader === roamer ? SEEDS.filter((seed) => fight(makeGame(lv, seed), roamer, 240).won).length : wins(lv, reader)
      const careless = sloppy.filter((r) => r.won && (lv !== 3 || r.deaths.length < 2)).length
      expect(careful).toBeGreaterThanOrEqual(least)
      if (lv === 3) expect(sloppy.filter((r) => r.won).length, 'with the retry tanks').toBeGreaterThanOrEqual(4)
      // (the finale: its wall-dashes make a floor charger miss a lot, and a missed big shot costs only two thirds since 2026-12-02 —
      // careless floor play wins 4–5 of 8 there now (it was at most 3). Owner's call, 2026-12-02: kept on purpose — it helps
      // players survive bad or unlucky play.)
      expect(careless).toBeLessThanOrEqual(name === 'The Final Flicker' ? 5 : 3)
    }, 120000)
  }
})
