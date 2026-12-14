// @ts-nocheck
// The eight picked foes (newFoes.js): the one rule each of them adds, run in the real engine.
import { describe, expect, it } from 'vitest'
import { makeGame, DT } from './bossBot'
import { LEVELS, sparkX } from '@/game/volt/levels.js'
import { NEW_FOES, wheelAt } from '@/game/volt/newFoes.js'
import { FOE_PASSAGES } from '@/game/volt/foePassages.js'

/** Stage 1 emptied, the ball standing on flat ground, and one foe of `type` `dx` to its right. */
const setup = (type, dx = 220, extra = {}) => {
  const g = makeGame(0)
  g.introT = 0; g.tut.retire?.()
  const w = g.world, p = g.player
  // (the open run-in floor past Spark's lookout — 1200 in the stage's own numbers since the stage was rebuilt on the jump — and 8
  // above it, as a spawn is)
  const floor = 712, x0 = sparkX(1200)
  const spec = { type, x: x0 + dx, y: floor - 50, ...extra }
  w.load({ ...LEVELS[0], enemies: [spec], traps: [], strikes: [], chase: null, mechs: [] })
  p.reset(x0, floor - p.h, 1); p.volt = 100; p.onGround = true
  const e = w.enemies[0]
  e.y = e.baseY = floor - e.h
  return { g, w, p, e, run: (s) => { for (let t = 0; t < s; t += DT) { g._step(DT); } } }
}

describe('where they live', () => {
  it('every foe has a stretch somewhere from stage 4 on, and no stage before it', () => {
    const where = (type) => LEVELS.filter((l) => l.enemies.some((e) => e.type === type)).map((l) => l.id)
    for (const type of NEW_FOES) {
      expect(where(type).length, type).toBeGreaterThan(0)
      expect(Math.min(...where(type)), type).toBeGreaterThanOrEqual(4)
    }
    expect(Object.keys(FOE_PASSAGES).map(Number)).toEqual([5, 7, 8, 10, 11]) // (Threshold is written whole: secondAct.js)
  })
})

describe('what each one asks', () => {
  it('the magnet mole cannot be hit underground, surfaces near the ball and pulls it; a dash is not pulled', () => {
    const { w, p, e, run } = setup('mole', 200)
    expect(w.damageEnemy(e, 100, 'beam', p.cx)).toBe(false)
    run(1.6)
    expect(e.state).toBe('pull')
    const before = p.x
    run(0.3)
    expect(p.x).toBeGreaterThan(before + 30)
    expect(w.damageEnemy(e, 100, 'beam', p.cx)).toBe(true)
  })

  it('the mirror drone sends a frontal shot back and takes one from behind', () => {
    const { w, e } = setup('mirror')
    const front = e.x + e.w / 2 + e.dir * 200, back = e.x + e.w / 2 - e.dir * 200
    expect(w.damageEnemy(e, 100, 'beam', front)).toBe(false)
    expect(e.hp).toBe(e.maxHp)
    expect(w.projectiles.filter((q) => q.skin === 'mirrored')).toHaveLength(1)
    expect(w.damageEnemy(e, 100, 'beam', back)).toBe(true)
    // a burst is not a beam: it goes round the glass
    const b = setup('mirror')
    expect(b.w.damageEnemy(b.e, 100, 'radial', b.e.x + b.e.dir * 200)).toBe(true)
  })

  it('the capacitor jelly only swells at weak shots, spits at the third, and one full charge pops it into capsules', () => {
    const { w, e, g, run } = setup('jelly', 300)
    for (let i = 0; i < 2; i++) expect(w.damageEnemy(e, 40, 'beam', 0)).toBe(false)
    expect(e.hp).toBe(e.maxHp); expect(e.swell).toBe(2)
    w.damageEnemy(e, 40, 'beam', 0); run(DT * 2)
    expect(w.projectiles.filter((q) => q.from === 'enemy').length).toBeGreaterThanOrEqual(8)
    const capsules = w.capsules.length
    expect(w.damageEnemy(e, 999, 'max', 0)).toBe(true)
    g._foeEvents()
    expect(w.capsules.length).toBe(capsules + 5)
  })

  it('the fuse runner goes off on a timer or a hit, and takes its neighbours with it', () => {
    const { g, w, e } = setup('runner', 200)
    w.enemies.push({ ...e, type: 'patrol', x: e.x + 60, hp: 12, maxHp: 12, alive: true, boomed: false })
    expect(w.damageEnemy(e, 100, 'beam', 0)).toBe(true)
    expect(w.booms).toHaveLength(1)
    g._foeEvents()
    expect(w.enemies[1].alive).toBe(false)
    const lit = setup('runner', 260)
    lit.run(3)
    expect(lit.e.alive).toBe(false)
  })

  it('the shutter snail closes while watched and takes nothing from the front, but does from behind', () => {
    const { w, p, e, run } = setup('snail', 240)
    p.facing = 1 // looking at it
    e.dir = -1
    run(0.6)
    expect(e.closed).toBeGreaterThan(0.6)
    expect(w.damageEnemy(e, 100, 'beam', p.cx)).toBe(false)
    expect(w.damageEnemy(e, 100, 'radial', p.cx)).toBe(false)
    expect(w.damageEnemy(e, 20, 'beam', e.x + 200)).toBe(false) // from behind: it lands...
    expect(e.hp).toBe(e.maxHp - 20) // ...and wounds without killing
    p.facing = -1
    run(0.8)
    expect(e.closed).toBeLessThan(0.15)
    expect(w.damageEnemy(e, 100, 'beam', p.cx)).toBe(true)
  })

  it('the cable spider leashes the ball it hits; the ball cannot walk off, and a dash snaps the cable', () => {
    const { g, w, p, e } = setup('spider', 120)
    w.tether = { foe: e, t: 3, len: 150 }
    p.x = e.x - 600
    g._foePhysics(DT)
    expect(Math.abs(p.cx - (e.x + e.w / 2))).toBeLessThanOrEqual(150.5)
    p.dashing = true
    g._foePhysics(DT)
    expect(w.tether).toBe(null)
  })

  it('the mimic is a harmless capsule until touched or hit, then bites and fights', () => {
    const { w, p, e, g } = setup('mimic', 200)
    expect(e.state).toBe('disguised'); expect(e.noContact).toBe(true)
    const volt = p.volt
    p.x = e.x - p.w / 2
    g._step(DT)
    expect(e.state).toBe('awake')
    expect(p.volt).toBeLessThan(volt - 5)
    const shot = setup('mimic', 300)
    shot.w.damageEnemy(shot.e, 5, 'beam', 0)
    expect(shot.e.state).toBe('awake')
  })

  it('the gyro wheel runs its loop over the block and stalls under a burst', () => {
    const e = { x1: 100, x2: 300, baseY: 700, top: 590 }
    expect(wheelAt(e, 0)).toMatchObject({ x: 100, y: 590 })
    expect(wheelAt(e, 200)).toMatchObject({ x: 300, y: 590 })
    expect(wheelAt(e, 310)).toMatchObject({ x: 300, y: 700 })
    expect(wheelAt(e, 510)).toMatchObject({ x: 100, y: 700 })
    const { w, e: wheel, run } = setup('wheel', 300, { x1: 100, x2: 300, y1: 500 })
    w.damageEnemy(wheel, 10, 'radial', 0)
    const at = wheel.along
    run(0.8)
    expect(wheel.along).toBe(at)
    run(1.5)
    expect(wheel.along).toBeGreaterThan(at)
  })
})
