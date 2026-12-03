// @ts-nocheck
// Flick the stick up to jump (touch): the thresholds, the cone and the re-arm that gives the double jump.
import { describe, expect, it } from 'vitest'
import { REPUMP, REPUSH, UP_FIRE, UP_REARM, createStickJump, stickJump, stickJumpStep, upPush } from '@/game/volt/stickJump'
import { makeGame } from './bossBot'

const R = 50 // the stick's reach in px

describe('flick up to jump', () => {
  it('fires past the line, straight up or tilted inside the cone', () => {
    expect(stickJump(false, 0, -R * 0.6, R)).toBe('fire')
    expect(stickJump(false, R * 0.5, -R * 0.6, R)).toBe('fire') // up and to the right: run AND jump
    expect(stickJump(false, 0, -R * 0.5, R)).toBeNull() // short of the line
  })
  it('a push along the floor never jumps, even drifting up (outside the cone)', () => {
    expect(stickJump(false, R, -R * 0.56, R)).toBeNull() // 60.8° off vertical
    expect(upPush(R, -R * 0.3, R)).toBe(0)
    expect(stickJump(false, 0, R, R)).toBeNull() // down
  })
  it('holds while up, lets go under the re-arm line (hysteresis), and then fires again: the double jump', () => {
    expect(stickJump(true, 0, -R * 0.45, R)).toBeNull() // between the lines: still held, no chatter
    expect(stickJump(true, 0, -R * (UP_REARM - 0.01), R)).toBe('release')
    expect(stickJump(false, 0, -R * (UP_FIRE + 0.05), R)).toBe('fire')
    expect(UP_REARM).toBeLessThan(UP_FIRE)
  })
})

// owner, 3 Dec 2026: almost every phone and tablet player failed Spark's double-jump wall (two flicks in quick succession)
describe('a small pump of the thumb is a second flick', () => {
  it('drops a quarter of the reach below the top: lets go; rises again past the line: fires', () => {
    const s = createStickJump()
    expect(stickJumpStep(s, 0, -R * 0.9, R)).toBe('fire')
    expect(stickJumpStep(s, 0, -R * 1.0, R)).toBeNull() // still pushing: the peak is 1.0
    expect(stickJumpStep(s, 0, -R * 0.8, R)).toBeNull() // a wobble
    expect(stickJumpStep(s, 0, -R * 0.74, R)).toBe('release') // 0.26 under the peak: a pump
    expect(stickJumpStep(s, 0, -R * 0.74, R)).toBeNull() // no chatter at the same spot
    expect(stickJumpStep(s, 0, -R * 0.85, R)).toBeNull() // 0.11 above the trough: not yet
    expect(stickJumpStep(s, 0, -R * 0.92, R)).toBe('fire') // the second flick
  })
  it('the full stroke still works as before', () => {
    const s = createStickJump()
    expect(stickJumpStep(s, 0, -R * 0.6, R)).toBe('fire')
    expect(stickJumpStep(s, 0, -R * 0.2, R)).toBe('release')
    expect(stickJumpStep(s, 0, -R * 0.5, R)).toBeNull()
    expect(stickJumpStep(s, 0, -R * 0.6, R)).toBe('fire')
    expect([REPUMP, REPUSH]).toEqual([0.25, 0.15])
  })
})

describe('flick and hold is the double jump (touch)', () => {
  const DT = 1 / 120
  const onFloor = (g) => { const p = g.player; for (let i = 0; i < 240 && !p.onGround; i++) g._step(DT); return p }
  const jump = (g, holdFor) => {
    const p = onFloor(g), y0 = p.y
    g.setTouchRise(true); g.touchJump()
    let top = y0, t = 0
    for (; t < 1.6; t += DT) { if (t >= holdFor) g.setTouchRise(false); g._step(DT); top = Math.min(top, p.y); if (t > 0.1 && p.onGround) break }
    return y0 - top
  }
  const fresh = () => { const g = makeGame(0); g.introT = 0; g.tut.retire?.(); g.tips.retire?.(); g.world.enemies = []; g.player.x = 150; return g }
  it('held through the rise: a second jump at the top, high enough for Spark\'s 230-unit wall', () => {
    expect(jump(fresh(), 9)).toBeGreaterThan(250)
  })
  it('a short flick stays one jump (under the wall)', () => {
    expect(jump(fresh(), 0.08)).toBeLessThan(200)
  })
  it('walking off a ledge with the stick held up never jumps by itself', () => {
    const g = fresh(), p = onFloor(g)
    g.setTouchRise(true)
    p.onGround = false; p.vy = 0; p.y -= 60 // in the air without having jumped
    const airJumps = p.airJumps
    for (let i = 0; i < 60; i++) g._step(DT)
    expect(p.airJumps).toBe(airJumps)
  })
})
