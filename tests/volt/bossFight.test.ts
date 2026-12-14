// @ts-nocheck
// Roadmap 1.9 / plan D4: the L3 Gunner is beatable from the perches with only
// the intended verbs (climb, charge to Max Power, release), on the real engine
// step, across several seeds, and NOT by standing on the floor.
import { describe, expect, it } from 'vitest'
import { delayed, fight, floorCharger, floorFacer, floorFighter, floorSpammer, makeGame, perchCharger, roamer } from './bossBot'
import { TUNING } from '@/game/volt/tuning.js'
const GT_TELE = TUNING.bossTelegraph
import { FIRST_BOSS_FLOOR, firstBossTanks } from '@/game/volt/game.js'
import { GUNNER_SLAM, GUNNER_VENT, ventX } from '@/game/volt/enemies.js'

describe('L3 Gunner: height plus charge wins', () => {
  for (const seed of [1, 7, 42]) {
    it(`a perch charger beats the boss (seed ${seed})`, () => {
      const r = fight(makeGame(3, seed), perchCharger, 180)
      expect(r.won, JSON.stringify(r)).toBe(true)
    })
  }
  it('standing under it and charging, dodging nothing, loses its first life (most seeds); the retries carry it', () => {
    // (0.10.3 report, action A: the first boss is beaten by the floor game too, but a ball that dodges nothing still pays a life)
    const runs = [3, 8, 15, 22, 29, 36].map((seed) => fight(makeGame(3, seed), delayed(floorCharger), 240))
    expect(runs.filter((r) => r.won && r.deaths.length === 0).length).toBeLessThanOrEqual(2)
    expect(runs.filter((r) => r.won).length).toBeGreaterThanOrEqual(5)
  })
  it('the first death in the arena raises the coaching hint; a crack clears it', () => {
    const g = makeGame(3, 5)
    const shown = []
    g.ui.showHint = (k) => shown.push(k)
    const r = fight(g, floorCharger, 40)
    expect(r.deaths.length).toBeGreaterThanOrEqual(1)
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

// 0.10.3 report, action A (13 Dec 2026): 22 % of the phone players who reached the Gunner beat it, and its slam's body ended
// more lives than anything else. Four plates, a slam that marks its column 0.75 s ahead, and after every fan it settles on the
// floor to vent, away from the ball and harmless, with a charge icon over it: the floor game's window, every round.
describe('the Gunner, a first boss a phone player beats', () => {
  const step = (g, t) => { for (let s = 0; s < t; s += 1 / 120) g._step(1 / 120) }
  it('has four plates', () => { expect(makeGame(3).world.boss.maxArmor).toBe(4) })
  it('its slam marks the column 0.75 s before it falls (other bosses: 0.3 s), and rises longer to make room for it', () => {
    const g = makeGame(3, 1); g.introT = 0
    const b = g.world.boss
    b.state = 'sway'; b.cool = 0; b.bag = ['slam']
    step(g, 1 / 120)
    expect(b.state).toBe('rise'); expect(b.lock).toBe(GUNNER_SLAM.lock)
    let marked = null, fell = null
    for (let t = 0; t < 3 && fell == null; t += 1 / 120) {
      g._step(1 / 120)
      if (marked == null && g.world.strikes.some((s) => s.once)) marked = t
      if (b.state === 'plunge') fell = t
    }
    expect(fell - marked).toBeGreaterThanOrEqual(GUNNER_SLAM.lock - 0.03)
  })
  it('after a fan it settles on the floor, clear of the ball, and sits there to vent; touching it then costs nothing', () => {
    const g = makeGame(3, 2); g.introT = 0
    const b = g.world.boss, p = g.player
    b.state = 'sway'; b.cool = 0; b.bag = ['fan']
    step(g, GT_TELE + 0.05)
    expect(b.state).toBe('sink')
    step(g, GUNNER_VENT.sink + 0.02)
    expect(b.state).toBe('grounded')
    expect(Math.abs(b.y + b.h - 680)).toBeLessThan(2)
    expect(p.cx < b.x - 100 || p.cx > b.x + b.w + 100).toBe(true)
    // the charge icon bobs over it
    const icon = g.world.chargeHints.find((h) => h.always)
    expect(icon.hidden).toBe(false)
    // walk into it: no hit
    g.world.projectiles = []; p.invuln = 0
    p.x = b.x + b.w / 2 - p.w / 2; p.y = b.y + b.h - p.h; const v = p.volt
    g._step(1 / 120)
    expect(p.volt).toBeGreaterThanOrEqual(v - 1)
    step(g, GUNNER_VENT.vent + 1)
    expect(b.state).not.toBe('grounded')
    expect(icon.hidden).toBe(true)
  })
  it('settles beside the ball, never on it, wherever the ball stands', () => {
    const world = { w: 1400 }
    for (const pcx of [60, 300, 700, 1100, 1340]) for (const bx of [40, 400, 580, 900, 1120]) {
      const x = ventX(world, { x: bx, w: 240 }, { cx: pcx })
      expect(x).toBeGreaterThanOrEqual(40); expect(x).toBeLessThanOrEqual(1400 - 40 - 240)
      expect(pcx < x - 40 || pcx > x + 240 + 40, `ball ${pcx}, boss ${bx} → ${x}`).toBe(true)
    }
  })
  it('a floor player who charges, faces it and jumps a shockwave half the time wins on the first or second life', () => {
    const casual = () => { const d = delayed(roamer, 42); return (g, st) => { const c = d(g, st); if (c.jump && ((st.t * 7) | 0) % 2) c.jump = false; return c } }
    const runs = [31, 62, 93, 124, 155, 186].map((seed) => fight(makeGame(3, seed), casual(), 240))
    for (const r of runs) { expect(r.won).toBe(true); expect(r.deaths.length).toBeLessThanOrEqual(1) }
  })
  it('a player who only taps, never charging, gets through it within six lives more often than not', () => {
    const runs = [31, 62, 93, 124, 155, 186].map((seed) => fight(makeGame(3, seed), floorSpammer, 240))
    expect(runs.filter((r) => r.won).length).toBeGreaterThanOrEqual(3)
  })
})

// bot playtest, 12 Dec 2026: a first-timer's tanks were gone after the first try, every retry was harder than the one before,
// and one run gave up after seven. The first boss is the first place the first hour can end for good: it must not.
describe('the first boss never walls a player: its retries come with energy tanks', () => {
  it('none for the first life, one from the first death, two from the third (0.10.3 report, action A)', () => {
    expect([0, 1, 2, 3, 4, 5, 9].map(firstBossTanks)).toEqual([0, 1, 1, 2, 2, 2, 2])
  })
  it('the first death in the arena fills one tank for the retry (and saves it); a tank still carried is not doubled', () => {
    const saves = []
    const g = makeGame(3, 5, undefined, { save: (s) => saves.push(s.tanks) })
    g._die(); expect(g.deathsHere).toBe(1); expect(g.prism_state.tanks).toBe(1); expect(saves.at(-1)).toBe(1)
    g._die(); expect(g.deathsHere).toBe(2); expect(g.prism_state.tanks).toBe(1)
    g._die(); expect(g.prism_state.tanks).toBe(2)
    // ...and a tank carried into a later death saves that life by itself: a second bar
    const p = g.player
    g.introT = 0; p.volt = 0.2; p.debtTimer = 0
    for (let t = 0; t < 1 && (g.prism_state.tanks | 0) === 2; t += 1 / 120) g._step(1 / 120)
    expect(g.phase).toBe('playing')
  })
  it('from the first death on it keeps its wounds: the plates torn off stay off (what is left is its whole bar: it opens calm again), down to one', () => {
    const g = makeGame(3, 5)
    const full = g.world.boss.maxArmor
    expect(full).toBe(4)
    // the first death, two plates down: they stay off, and the plates left are the whole bar
    g.world.boss.armor = full - 2
    g._die()
    expect(g.world.boss.armor).toBe(full - 2); expect(g.world.boss.maxArmor).toBe(full - 2); expect(g.world.boss.bar).toBe(1)
    // ...a death that made no progress does not heal it
    g._die()
    expect(g.world.boss.armor).toBe(full - 2)
    // ...and one plate from the end it comes back with that one plate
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
    for (const torn of [0, 1, 1, 1, 1]) {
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
      // (the FIRST boss hands a retry an energy tank and keeps its wounds from the first death on — game.js firstBossTanks. What
      // is measured here is the fight as it is, on its first life; that the retries then carry a careless player through is above)
      const careful = reader === roamer ? SEEDS.filter((seed) => fight(makeGame(lv, seed), roamer, 240).won).length : wins(lv, reader)
      const careless = sloppy.filter((r) => r.won && (lv !== 3 || r.deaths.length < 1)).length
      expect(careful).toBeGreaterThanOrEqual(least)
      if (lv === 3) expect(sloppy.filter((r) => r.won).length, 'with the retry tanks').toBeGreaterThanOrEqual(4)
      // (the finale: its wall-dashes make a floor charger miss a lot, and a missed big shot costs only two thirds since 2026-12-02 —
      // careless floor play wins 4–5 of 8 there now (it was at most 3). Owner's call, 2026-12-02: kept on purpose — it helps
      // players survive bad or unlucky play.)
      expect(careless).toBeLessThanOrEqual(name === 'The Final Flicker' ? 5 : 3)
    }, 120000)
  }
})
