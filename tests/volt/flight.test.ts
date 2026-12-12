// @ts-nocheck
// The airship stage (roadmap #5), through the real Game step.
import { describe, expect, it } from 'vitest'
import { DT, makeGame } from './bossBot'
import { fly, SKY } from './flightBot'
import { LEVELS, PAR } from '@/game/volt/levels.js'
import { FORT_DROP, flying } from '@/game/volt/flight.js'
import { unlockedWeapons } from '@/game/volt/weapons.js'
import { stageArt } from '@/game/volt/assetPlan.js'

const run = (g, s) => { for (let t = 0; t < s; t += DT) g._step(DT) }
/** The stage, with the ball already hopped into the skimmer and up in the sky. */
const aboard = () => {
  const g = makeGame(SKY); g.introT = 0
  g.player.x = g.world.flight.ship.x; g.player.y = g.world.flight.ship.y
  run(g, 2)
  return g
}

describe('where it sits', () => {
  it('follows stage 4 (sixth: three stages and the Gunner come before Threshold), with its own id, and the boss weapons still unlock at their bosses', () => {
    expect(SKY).toBe(5)
    expect(LEVELS.map((l) => l.id)).toEqual([1, 14, 15, 3, 4, 13, 5, 6, 7, 8, 9, 10, 11, 12])
    expect(PAR[13]).toBeGreaterThan(60)
    const bosses = LEVELS.map((l, i) => (l.boss ? i : -1)).filter((i) => i >= 0)
    expect(bosses).toEqual([3, 7, 10, 13])
    bosses.slice(0, 3).forEach((i, n) => expect(unlockedWeapons(i + 2)).toHaveLength(n + 2))
    expect(stageArt(LEVELS[SKY])).toEqual(expect.arrayContaining(['air/ship-fly', 'air/fort', 'anim/gunship']))
  })
})

describe('the ride', () => {
  it('walking into the parked skimmer boards it, and it takes off by itself', () => {
    const g = makeGame(SKY); g.introT = 0
    g.uiMove = 1
    for (let t = 0; t < 6 && !flying(g.world.flight); t += DT) g._step(DT)
    expect(flying(g.world.flight)).toBe(true)
    run(g, 2)
    expect(g.world.flight.stage).toBe('cruise')
    expect(g.player.fly).toBe(true)
  })

  it('the screen scrolls on its own; JUMP held climbs, let go it sinks, and it never leaves the sky band', () => {
    const g = aboard(), f = g.world.flight, p = g.player
    g.world.enemies = []; f.wave = 999
    const x = f.camX
    g.dbgHold.up = true; run(g, 2.5)
    expect(f.camX).toBeGreaterThan(x + 300)
    expect(p.y).toBe(f.cfg.top)
    g.dbgHold.up = false; run(g, 1)
    expect(p.y).toBeGreaterThan(f.cfg.top + 30)
    g.dbgHold.down = true; run(g, 3)
    expect(p.y + p.h).toBeCloseTo(f.cfg.bottom, 0)
    expect(g.phase).toBe('playing')
  })

  it('shots cost Volt, kills drop capsules that come to the ship, and nothing tips it OVERPOWERED', () => {
    const g = aboard(), f = g.world.flight, p = g.player
    g.world.enemies = []; f.wave = 999
    p.volt = 60
    const e = { type: 'skydrone', x: p.x + 220, y: p.y, w: 40, h: 36, hp: 20, maxHp: 20, alive: true, hitFlash: 0, phase: 0, dir: -1, vx: 0, vy: 0, baseX: 0, baseY: 0, x1: 0, x2: 0, air: { off: 1000, y0: p.y, t: 0 } }
    g.world.enemies.push(e)
    e.alive = false
    g._step(DT)
    expect(g.world.capsules.filter((c) => !c.taken && c.homeT != null).length).toBe(1)
    run(g, 2)
    expect(p.volt).toBeGreaterThan(60)
    p.volt = 100; g.world.capsules.push({ x: p.cx, y: p.cy, w: 30, h: 30, big: true, taken: false, bob: 0 })
    g._step(DT)
    expect(p.volt).toBeLessThanOrEqual(100)
    expect(p.over).toBe(false)
  })

  it('the gate stays shut until the fortress is down and the ball has landed', () => {
    const g = aboard()
    expect(g.world.exitLocked).toBe(true)
  })

  it('the fortress arrives, sheds capsules as it is hit, and its fall throws the ball clear to land by the dynamo', () => {
    const g = aboard(), f = g.world.flight, p = g.player
    g.world.enemies = []; f.wave = 999; f.t = f.cfg.cruise
    run(g, 3)
    expect(f.stage).toBe('boss')
    expect(f.fort.alive).toBe(true)
    const before = g.world.capsules.length
    g.world.damageEnemy(f.fort, FORT_DROP + 10, 'max', p.cx)
    p.invuln = 9; run(g, 0.1)
    expect(g.world.capsules.length).toBeGreaterThanOrEqual(before + 1)
    expect(g.world.damageEnemy(f.fort, 5000, 'radial', p.cx)).toBe(false) // a burst only rattles it
    expect(g.world.damageEnemy(f.fort, 1e6, 'max', p.cx)).toBe(true)
    run(g, 0.1)
    expect(f.stage).toBe('bail')
    expect(p.fly).toBe(false)
    expect(p.x).toBeGreaterThanOrEqual(f.cfg.landX)
    run(g, 4)
    expect(f.stage).toBe('done')
    expect(p.onGround).toBe(true)
    expect(f.wreck.down && f.fall.down).toBe(true)
    expect(g.world.exitLocked).toBe(false)
    expect(g.world.exit.x - p.x).toBeGreaterThan(0)
  })

  it('dying in the air starts the flight again where it was: aboard, never back at the walk', () => {
    const g = aboard(), f = g.world.flight
    g.world.enemies = []; f.wave = 999; f.t = f.cfg.cruise
    run(g, 3)
    g.player.alive = false; g._step(DT)
    expect(g.world.flight.stage).toBe('boss')
    expect(g.player.fly).toBe(true)
    expect(g.player.volt).toBe(100)
    expect(g.world.flight.fort.hp).toBe(g.world.flight.fort.maxHp)
  })
})

describe('a pilot can finish it', () => {
  it('a careful pilot gets through on most seeds', () => {
    const runs = [1, 2, 3, 4].map((s) => fly(s, 1))
    expect(runs.filter((r) => r.won).length, JSON.stringify(runs)).toBeGreaterThanOrEqual(3)
  }, 200_000)
  it('sitting in the middle tapping does not get through unharmed', () => {
    const r = fly(1, 0, 90)
    expect(r.won && r.deaths === 0, JSON.stringify(r)).toBe(false)
  }, 100_000)
})
