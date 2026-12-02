// Flick the stick up to jump (touch): the thresholds, the cone and the re-arm that gives the double jump.
import { describe, expect, it } from 'vitest'
import { UP_FIRE, UP_REARM, stickJump, upPush } from '@/game/volt/stickJump'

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
