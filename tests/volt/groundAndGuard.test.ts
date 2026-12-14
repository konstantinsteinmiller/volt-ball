// @ts-nocheck
// Owner, 3 Dec 2026, from the Poki recordings:
//  - the guard's little jet-pack pilot, left when the burst pops its bubble, was taken for a harmless leftover ("a rocket man out
//    of a jellyfish"), and players waited at the door it keeps shut: it now turns to the ball, blinks and plinks weak shots;
//  - foes must stand ON the floor: a guard set down on a floor walks it (it bobbed into and out of the ground), an awake mimic
//    lands its hops, a drone near the floor never dips into it;
//  - walls felt like they would not hold: a jump just after leaving a wall is still the wall jump (the 0.12 s grace).
import { describe, expect, it } from 'vitest'
import { makeGame, DT } from './bossBot'
import { LEVELS, sparkX } from '@/game/volt/levels.js'
import { TUNING } from '@/game/volt/tuning.js'
import { guardBlinkColour, GUARD_BLINK, slickBand } from '@/game/volt/render.js'

/** Stage 1 emptied, the ball on flat ground, and one foe `dx` to its right, its box `lift` above the floor. */
const setup = (spec, dx = 260, lift = 0) => {
  const g = makeGame(0)
  g.introT = 0; g.tut.retire?.()
  const w = g.world, p = g.player
  const x0 = sparkX(1200), x = x0 + dx // (Spark's open run-in floor: firstHour.js, rebuilt on the jump)
  // the real floor under the foe (stage 1's ground top)
  const floor = Math.min(...LEVELS[0].platforms.filter((q) => !q.wall && q.x <= x && q.x + q.w >= x + 40 && q.y > w.spawn.y).map((q) => q.y))
  const h = spec.h ?? 40
  w.load({ ...LEVELS[0], enemies: [{ x, y: floor - h - lift, w: 40, h, ...spec }], traps: [], strikes: [], chase: null, mechs: [] })
  p.reset(x0, floor - p.h, 1); p.volt = 100; p.onGround = true
  const e = w.enemies[0]
  // every shot the foes fire, counted as it is fired (one that hits the ball leaves the list)
  const fired = []; const push = w.projectiles.push.bind(w.projectiles)
  w.projectiles.push = (...q) => { fired.push(...q); return push(...q) }
  return { g, w, p, e, floor, fired, run: (s) => { for (let t = 0; t < s; t += DT) g._step(DT) } }
}
const guardShots = (w, fired) => (fired || w.projectiles).filter((q) => q.from === 'enemy' && q.dmg === TUNING.guardShotDrain)

describe('the guard once its bubble is popped', () => {
  it('holds its fire while the bubble is up', () => {
    const { w, run } = setup({ type: 'shielded' })
    run(4)
    expect(guardShots(w)).toHaveLength(0)
  })
  it('popped, it turns to the ball and fires small, slow, weak shots at it', () => {
    const { w, e, p, fired, run } = setup({ type: 'shielded' })
    e.shield = false
    run(TUNING.guardShotFirst + 0.05)
    const shots = guardShots(w, fired)
    expect(shots.length).toBe(1)
    const s = shots[0]
    expect(s.r).toBeLessThan(8)
    expect(Math.hypot(s.vx, s.vy)).toBeCloseTo(TUNING.guardShotSpeed, 0)
    expect(TUNING.guardShotDrain).toBeLessThan(TUNING.enemyBulletDrain)
    expect(Math.sign(s.vx)).toBe(Math.sign(p.cx - (e.x + e.w / 2)))
    expect(e.dir).toBe(-1) // the ball is to its left
    run(TUNING.guardShotEvery)
    expect(guardShots(w, fired).length).toBeGreaterThanOrEqual(2)
  })
  it('out of range it waits', () => {
    const { w, e, run } = setup({ type: 'shielded' }, TUNING.guardShotRange + 300)
    e.shield = false
    run(3)
    expect(guardShots(w)).toHaveLength(0)
  })
  it('its eyes blink yellow, then red', () => {
    const seen = new Set([0, 0.09, 0.18, 0.27, 0.36].map((t) => guardBlinkColour(t)))
    expect([...seen].sort()).toEqual([...GUARD_BLINK].sort())
  })
})

describe('foes stand on the floor', () => {
  it('a guard set down on a floor walks it: no bob into or off the ground', () => {
    const { e, floor, run } = setup({ type: 'shielded' })
    let lo = Infinity, hi = -Infinity
    for (let i = 0; i < 300; i++) { run(DT); lo = Math.min(lo, e.y + e.h); hi = Math.max(hi, e.y + e.h) }
    expect(e.grounded).toBe(true)
    expect(lo).toBe(floor); expect(hi).toBe(floor)
  })
  it('a guard placed in the air hovers on its jets, and never dips into the floor', () => {
    const { e, floor, run } = setup({ type: 'shielded' }, 260, 10)
    let hi = -Infinity
    for (let i = 0; i < 600; i++) { run(DT); hi = Math.max(hi, e.y + e.h) }
    expect(e.grounded).toBe(false)
    expect(hi).toBeLessThan(floor)
  })
  it('a drone 20 above the floor bobs without touching it', () => {
    const { e, floor, run } = setup({ type: 'float', x1: 0, x2: 0 }, 260, 20)
    e.x1 = e.x2 = e.x
    let hi = -Infinity
    for (let i = 0; i < 600; i++) { run(DT); hi = Math.max(hi, e.y + e.h) }
    expect(hi).toBeLessThan(floor)
  })
  it('an awake mimic drops from capsule height and lands every hop on the floor', () => {
    const { g, w, p, e, floor, run } = setup({ type: 'mimic', w: 30, h: 30 }, 400, 25)
    w.damageEnemy(e, 1, 'beam', p.cx)
    expect(e.state).toBe('awake')
    run(0.5)
    let hi = -Infinity
    for (let i = 0; i < 240; i++) { g._step(DT); hi = Math.max(hi, e.y + e.h) }
    expect(hi).toBeCloseTo(floor, 0)
  })
  it('every foe on a floor in every stage stands exactly on it (no box a few units over its floor)', () => {
    const near = []
    LEVELS.forEach((L, i) => {
      const g = makeGame(i)
      for (const e of g.world.enemies) {
        if (e.air || e.boss || ['float', 'shielded', 'mimic', 'bomber', 'swarm', 'mirror', 'jelly', 'spider'].includes(e.type)) continue
        const by = (e.baseY ?? e.y) + e.h
        let best = null
        for (const p of g.world.platforms) if (p.x < e.x + e.w - 4 && p.x + p.w > e.x + 4 && p.y >= by - 8) { const d = p.y - by; if (best == null || d < best) best = d }
        if (best != null && best !== 0 && Math.abs(best) <= 24) near.push(`stage ${i} ${e.type} at ${Math.round(e.x)}: ${best}`)
      }
    })
    expect(near).toEqual([])
  })
})

describe('the wall grace (tuning.wallStickTime)', () => {
  /** The ball sliding down a wall on its right. */
  const onWall = () => {
    const g = makeGame(0)
    g.introT = 0; g.tut.retire?.()
    const w = g.world, p = g.player
    const floor = w.spawn.y + p.h
    w.load({ ...LEVELS[0], enemies: [], traps: [], strikes: [], chase: null, mechs: [], platforms: [...LEVELS[0].platforms.filter((q) => q.bound || q.y >= floor - 2), { x: 700, y: floor - 600, w: 30, h: 600, wall: true }] })
    p.reset(700 - p.w, floor - 400, 1); p.vy = 100; p.onGround = false
    for (let i = 0; i < 6; i++) p.update(DT, { moveDir: 1 }, w)
    expect(p.wallDir).toBe(1)
    return { g, w, p }
  }
  it('pushing away first, then jumping a moment later, is still the wall jump', () => {
    const { w, p } = onWall()
    for (let i = 0; i < 6; i++) p.update(DT, { moveDir: -1 }, w) // 50 ms pressing away
    expect(p.wallDir).toBe(0)
    p.tryJump(); p.update(DT, { moveDir: -1 }, w)
    expect(p.justWallJumped).toBe(true)
    expect(p.vx).toBeLessThan(0)
    expect(p.airJumps).toBe(TUNING.maxAirJumps)
  })
  it('after the grace, a jump is the ordinary double jump', () => {
    const { w, p } = onWall()
    for (let i = 0; i < Math.ceil((TUNING.wallStickTime + 0.05) / DT); i++) p.update(DT, { moveDir: -1 }, w)
    p.airJumps = 1
    p.tryJump(); p.update(DT, { moveDir: -1 }, w)
    expect(p.justWallJumped).toBe(false)
    expect(p.justJumped).toBe(true)
  })
  it('a slick face gives no grace either (nothing was held)', () => {
    const { w, p } = onWall()
    w.platforms.find((q) => q.wall && q.x === 700).slick = true
    p.wallGrace = 0; p.wallDir = 0
    p.update(DT, { moveDir: 1 }, w)
    p.tryJump(); p.update(DT, { moveDir: 1 }, w)
    expect(p.justWallJumped).toBe(false)
  })
})

describe('a wide slick block wears steel on its faces', () => {
  it('a band on each face, never more than a quarter of the block', () => {
    expect(slickBand({ w: 220 })).toBe(26)
    expect(slickBand({ w: 70 })).toBe(17)
    expect(slickBand({ w: 90 }) * 2).toBeLessThanOrEqual(90 / 2)
  })
})
