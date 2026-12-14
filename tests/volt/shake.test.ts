// @ts-nocheck
// The full charge's impact punch: only when it HURTS something, once per shot, small, quartered by reduce-motion.
import { describe, expect, it, vi } from 'vitest'
import { DT, makeGame } from './bossBot'
import { Juice } from '@/game/volt/juice.js'
import { rng, rngSeed } from '@/game/volt/core.js'
import { TUNING } from '@/game/volt/tuning.js'

const MAX = TUNING.beamMaxHold

/** A real stage with open air in front of the hero; foes and boss are placed by each test. */
const range = () => {
  const g = makeGame(0)
  g.introT = 0
  const w = g.world
  w.enemies = []; w.breakables = []; w.projectiles = []; w.boss = null
  w.solids = () => []
  g.player.reset(1100, 678, 1) // (on the floor: Spark's arrival rides a cable)
  g.player.facing = 1; g.player.volt = TUNING.voltMax
  return g
}
const foe = (g, extra = {}, ahead = 150) => {
  const p = g.player
  const e = { type: 'patrol', x: p.cx + ahead, y: p.cy - 20, w: 40, h: 40, hp: 1e6, maxHp: 1e6, shield: false, alive: true, hitFlash: 0, ...extra }
  // what the live enemy update needs: a patrol standing still where it was put
  Object.assign(e, { x1: e.x, x2: e.x, baseX: e.x, baseY: e.y, phase: 0, dir: 1, vx: 0, vy: 0, shootT: 0 })
  g.world.enemies.push(e)
  return e
}
const shoot = (g, charge = MAX) => {
  const hit = vi.spyOn(g.juice, 'impact')
  g.skills.beamCharge = charge
  g.skills._fireBeam({ player: g.player, world: g.world, juice: g.juice, audio: null, view: { w: 1000, h: 640 } })
  return hit
}

describe('full-charge impact shake: when', () => {
  it('a full charge that hurts a foe punches along the shot', () => {
    const g = range(); foe(g)
    const hit = shoot(g)
    expect(hit).toHaveBeenCalledTimes(1)
    expect(hit).toHaveBeenCalledWith(1)
  })
  it('follows the facing', () => {
    const g = range(); g.player.facing = -1; foe(g, {}, -200)
    expect(shoot(g)).toHaveBeenCalledWith(-1)
  })
  it('one shot through many foes and the boss punches once', () => {
    const g = range(); foe(g); foe(g, {}, 250); foe(g, { type: 'fortress', air: true, w: 320, h: 210, y: g.player.cy - 105 }, 400)
    expect(shoot(g)).toHaveBeenCalledTimes(1)
    expect(g.world.enemies.every((e) => e.hp < e.maxHp)).toBe(true)
  })
  it('the flying fortress alone counts', () => {
    const g = range(); foe(g, { type: 'fortress', air: true, w: 320, h: 210, y: g.player.cy - 105 })
    expect(shoot(g)).toHaveBeenCalledTimes(1)
  })
  it('a boss hit counts', () => {
    const g = makeGame(3)
    g.world.enemies = []; g.world.solids = () => []
    const b = g.world.boss, p = g.player
    b.x = p.cx + 200; b.y = p.cy - b.h / 2; p.facing = 1; p.volt = TUNING.voltMax
    const armor = b.armor
    expect(shoot(g)).toHaveBeenCalledTimes(1)
    expect(b.armor).toBe(armor - 1)
  })
  it('a miss does not', () => {
    const g = range(); foe(g, {}, -200) // behind the hero
    expect(shoot(g)).not.toHaveBeenCalled()
  })
  it('a partial charge does not', () => {
    const g = range(); foe(g)
    expect(shoot(g, MAX - 0.05)).not.toHaveBeenCalled()
    expect(g.world.enemies[0].hp).toBeLessThan(1e6) // it did hit
  })
  it('a shot a shield swallows does not', () => {
    const g = range(); foe(g, { shield: true })
    expect(shoot(g)).not.toHaveBeenCalled()
  })
  it('a standing beam does not punch again step after step', () => {
    const g = range()
    delete g.world.solids // the real floor back: the hero stands on it for these steps
    foe(g)
    g.phase = 'playing'
    const hit = vi.spyOn(g.juice, 'impact')
    g.dbgHold.beam = true
    for (let i = 0; i < Math.ceil((MAX + 0.1) / DT); i++) g._step(DT)
    g.dbgHold.beam = false
    g._step(DT)
    expect(g.world.beamBlast?.max).toBe(true)
    for (let i = 0; i < 120; i++) g._step(DT)
    expect(hit).toHaveBeenCalledTimes(1)
    expect(g.juice.impactT).toBe(0) // and it has rung out
  })
})

describe('full-charge impact shake: how much', () => {
  const trace = (j: Juice) => {
    const out = []
    while (j.impactT > 0) { j.update(DT); out.push(j.offset()) }
    return out
  }
  const peak = (xs) => Math.max(0, ...xs.map((o) => Math.hypot(o.x, o.y)))

  it('is small, short and ends at rest', () => {
    const j = new Juice(); j.impact(1)
    const t = trace(j)
    expect(t.length * DT).toBeLessThanOrEqual(0.25)
    expect(peak(t)).toBeLessThanOrEqual(TUNING.shakeCap)
    expect(peak(t)).toBeGreaterThan(2)
    expect(j.offset()).toEqual({ x: 0, y: 0 })
  })
  it('shows over a release kick that has already filled the cap', () => {
    const j = new Juice(); j.kick(TUNING.shakeBeamMax); j.impact(1)
    for (let i = 0; i < Math.round(0.12 / DT); i++) j.update(DT)
    expect(j.shake).toBe(0) // the release is over
    expect(peak([j.offset()])).toBeGreaterThan(0.3) // the punch is not
  })
  it('never stacks', () => {
    const a = new Juice(), b = new Juice()
    a.impact(1)
    for (let i = 0; i < 6; i++) b.impact(1)
    expect(b.offset()).toEqual(a.offset())
    expect(a.offset().x).toBeCloseTo(TUNING.shakeImpact, 5)
  })
  it('reduce motion quarters it', () => {
    const j = new Juice(); j.reduced = true; j.impact(1)
    expect(j.offset().x).toBeCloseTo(TUNING.shakeImpact * 0.25, 5)
  })
  it('leaves the seeded gameplay dice alone, and a reset clears it', () => {
    rngSeed(7); const want = rng()
    rngSeed(7); const j = new Juice(); j.impact(-1); j.offset()
    expect(rng()).toBe(want)
    j.reset()
    expect(j.offset()).toEqual({ x: 0, y: 0 })
  })
})
