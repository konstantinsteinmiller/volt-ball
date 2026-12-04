// @ts-nocheck — drives engine internals
// Owner, 4 Dec 2026: the flick-up jump is gone (Poki recordings: phone players could not steer a wall jump with the thumb that
// also jumped). Jump is a button again; a charge held past a beat LOCKS (the thumb lifts, the charge keeps growing, a tap fires
// it); and on a touch pad the jump button alone climbs a chimney.
import { describe, expect, it } from 'vitest'
import { TUNING as T } from '@/game/volt/tuning.js'
import { LOCK_AFTER, TouchCharge } from '@/game/volt/touchCharge.js'
import { LEVELS, SPARK_OPEN as SO } from '@/game/volt/levels.js'
import { DT, makeGame } from './bossBot'

describe('the locked charge (touchCharge.js)', () => {
  const clocked = () => { const c = { t: 0 }; return { c, tc: new TouchCharge(() => c.t) } }
  it('a tap is a tap: lifted before the lock, the skill lets go (the quick shot)', () => {
    const { c, tc } = clocked()
    expect(tc.press('beam', true)).toEqual({ held: true, start: true })
    c.t = LOCK_AFTER - 0.05
    expect(tc.release('beam')).toBe(false)
    expect(tc.locked('beam')).toBe(false)
  })
  it('a hold locks: lifted after the lock the skill stays held, and the next tap lets go (fires)', () => {
    const { c, tc } = clocked()
    tc.press('beam', true); c.t = LOCK_AFTER + 0.01
    expect(tc.charging('beam')).toBe(true)
    expect(tc.release('beam')).toBe(true)
    expect(tc.locked('beam')).toBe(true)
    c.t = 3
    expect(tc.press('beam', true)).toEqual({ held: false, start: false }) // fires on the press, not the lift
    expect(tc.release('beam')).toBe(false)
    expect(tc.locked('beam')).toBe(false)
  })
  it('each skill locks on its own', () => {
    const { c, tc } = clocked()
    tc.press('radial', true); c.t = 1; tc.release('radial')
    expect(tc.locked('radial')).toBe(true)
    expect(tc.locked('beam')).toBe(false)
    expect(tc.press('beam', true).held).toBe(true)
  })
  it('a press that is no charge (the robot, a boss weapon) never locks', () => {
    const { c, tc } = clocked()
    tc.press('beam', false); c.t = 2
    expect(tc.release('beam')).toBe(false)
    expect(tc.locked('beam')).toBe(false)
  })
  it('drop forgets every lock', () => {
    const { c, tc } = clocked()
    tc.press('beam', true); c.t = 1; tc.release('beam')
    expect(tc.drop()).toEqual({ beam: true, radial: false })
    expect(tc.locked('beam')).toBe(false)
  })
})

/** A level floor, nothing on it; the touch charge on a clock the test moves with the steps. */
const flat = () => {
  const g = makeGame(0); g.introT = 0; g.tut.retire?.(); g.tips.retire?.()
  g.world.enemies = []; g.world.traps = []; g.world.breakables = []
  g.world.platforms = [{ x: 0, y: 720, w: 6000, h: 200 }]
  g.player.reset(900, 678, 1)
  const clock = { t: 0 }
  g.touchCharge = new TouchCharge(() => clock.t)
  const step = (n) => { for (let i = 0; i < n; i++) { g.player.volt = Math.max(g.player.volt, 90); g._step(DT); clock.t += DT } }
  step(120)
  return { g, step }
}

describe('the locked charge in play', () => {
  it('a quick tap still fires the weakest bolt', () => {
    const { g, step } = flat()
    g.setTouchHold('beam', true); step(6); g.setTouchHold('beam', false); step(2)
    expect(g.world.beamBlast).toBeTruthy()
    expect(g.world.beamBlast.max).toBe(false)
  })
  it('held past the lock and lifted: nothing fires, the charge runs on to full and waits; a tap fires Max Power', () => {
    const { g, step } = flat()
    g.setTouchHold('beam', true); step(Math.ceil(LOCK_AFTER / DT) + 4); g.setTouchHold('beam', false)
    step(2); g.world.beamBlast = null
    step(Math.ceil(T.beamMaxHold / DT) + 60) // long past full: it waits
    expect(g.world.beamBlast).toBeNull()
    expect(g.skills.beamCharge).toBeCloseTo(T.beamMaxHold, 2)
    g.setTouchHold('beam', true); step(2)
    expect(g.world.beamBlast?.max).toBe(true)
    g.setTouchHold('beam', false); step(30)
    expect(g.touchCharge.locked('beam')).toBe(false)
  })
  it('while a charge is locked the same thumb jumps (the beam-jump: charge, jump, fire at the top)', () => {
    const { g, step } = flat()
    const p = g.player
    g.setTouchHold('beam', true); step(40); g.setTouchHold('beam', false)
    g.touchJump(); step(20)
    expect(p.onGround).toBe(false)
    expect(g.skills.beamActive).toBe(true)
  })
  it('a respawn or boarding throws a locked charge away without a shot', () => {
    const { g, step } = flat()
    g.setTouchHold('radial', true); step(40); g.setTouchHold('radial', false)
    expect(g.touchCharge.locked('radial')).toBe(true)
    g._resetSkills(); g.world.radial = null; step(4)
    expect(g.uiHold.radial).toBe(false)
    expect(g.world.radial).toBeFalsy()
  })
  it('the world\'s HOLD hint says TAP while the charge waits', async () => {
    const { HINT_MODE } = await import('@/game/volt/render.js')
    const { g, step } = flat()
    g.setTouchHold('beam', true); step(40); g.setTouchHold('beam', false); step(1)
    expect(HINT_MODE.locked.beam).toBe(true)
    g.setTouchHold('beam', true); step(1)
    expect(HINT_MODE.locked.beam).toBe(false)
  })
})

/**
 * Spark's chimney (stone wall 1380–1404, the block from 1500, its top at 380) with the jump button: a tap every `every` seconds.
 * The stick pushes toward the block; with `letGo` the thumb leaves it once the ball is at the block's face (jump taps alone from
 * there). Returns whether the ball stands on the block.
 */
const chimney = (touch: boolean, letGo: boolean, every = 0.22) => {
  const g = makeGame(0); g.introT = 0; g.tut.retire?.(); g.tips.retire?.(); g.world.enemies = []
  const p = g.player
  p.reset(SO + 1435, 678, 1); p.volt = 100
  g.touchPlay = touch
  g.uiMove = 1
  let next = 0, at = false
  for (let t = 0; t < 8; t += DT) {
    if (!at && p.x + p.w >= SO + 1499) { at = true; if (letGo) g.uiMove = 0 }
    if (at && t >= next) { g.touchJump(); g.touchPlay = touch; next = t + every }
    if (p.y + p.h < 375) g.uiMove = 1 // over the top: onto the block
    g._step(DT)
    if (p.onGround && p.y + p.h <= 382 && p.x > SO + 1500) return true
  }
  return false
}

describe('touch wall jumps: the jump button alone climbs', () => {
  it('Spark\'s chimney: at the wall, the stick let go, tapping jump climbs it', () => {
    expect(chimney(true, true)).toBe(true)
  })
  it('...and with the thumb still resting toward the block', () => {
    expect(chimney(true, false)).toBe(true)
  })
  it('...at a slower, calmer tap too', () => {
    expect(chimney(true, true, 0.3)).toBe(true)
    expect(chimney(true, false, 0.3)).toBe(true)
  })
  it('the assists are touch-only: keys tapping jump with nothing held do not climb it (they steer, as before)', () => {
    expect(chimney(false, true)).toBe(false)
  })
  it('a steel face is never a wall, even in reach', () => {
    const g = makeGame(0); g.introT = 0; g.tut.retire?.(); g.tips.retire?.(); g.world.enemies = []
    const p = g.player
    // beside Spark's double-jump gate (steel, 600–690), in the air, the air jump spent
    p.reset(SO + 600 - p.w - 4, 520, 1); p.onGround = false; p.vy = 0; p.airJumps = 0
    g.touchPlay = true; g.touchJump(); g._step(DT)
    expect(p.vy).toBeGreaterThanOrEqual(0) // no wall jump off steel
  })
})

describe('touch wall jumps: every tower\'s chimney room, jump taps and the stick toward the panel', () => {
  const towers = LEVELS.map((l, i) => ({ i, l })).filter(({ l }) => l.towers?.length)
  for (const { i, l } of towers) {
    const t = l.towers[0]
    // (only the climbs that open with the chimney room: its walls are 0–18 and 140–164 of the room, mirrored — towers.js)
    if (!['t1', 't2', 't4', 't5', 't7', 't8'].includes(t.id)) continue
    it(`${l.name}: up the chimney with taps`, () => {
      const g = makeGame(i); g.introT = 0; g.tut.retire?.(); g.tips.retire?.(); g.world.enemies = []
      const p = g.player
      p.reset(t.x + 680, t.floorY - p.h, 1); p.volt = 100; p.onGround = true
      g.touchPlay = true; g.uiMove = 1
      let next = 0, out = false
      for (let s = 0; s < 8 && !out; s += DT) {
        if (s >= next) { g.touchJump(); next = s + 0.22 }
        g._step(DT)
        out = p.y + p.h < t.floorY - 380 - 4
      }
      expect(out).toBe(true)
    })
  }
})
