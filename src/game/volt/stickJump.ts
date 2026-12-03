/**
 * FLICK UP TO JUMP — the touch stick's jump (owner, 2026-12-02: a separate jump button made "jump, then release the charged
 * shot mid-air" impossible with two thumbs; now the left thumb moves AND jumps, the right one holds the charge).
 *
 * Past UP_FIRE of the stick's reach, inside a cone of UP_CONE_DEG either side of straight up, the hero jumps; holding it there
 * holds jump (a higher jump, and the climb aboard the airship). Back under UP_REARM it lets go and is armed again, so a second
 * flick is the double jump. The gap between the two lines keeps a thumb resting near the edge from chattering; the cone keeps a
 * run along the floor (mostly sideways) from jumping by accident, and running while jumping is a diagonal push.
 */
export const UP_FIRE = 0.55
export const UP_REARM = 0.3
export const UP_CONE_DEG = 60
const CONE = Math.tan((UP_CONE_DEG * Math.PI) / 180)

/** How far up the stick is pushed, 0..1 of its reach — 0 outside the upward cone. dx/dy in pixels, screen axes (y down). */
export const upPush = (dx: number, dy: number, reach: number): number => (dy < 0 && Math.abs(dx) <= -dy * CONE ? -dy / reach : 0)

/** The jump's next state from the stick: 'fire' (jump now, and hold), 'release' (let go, re-armed), or null (no change). */
export const stickJump = (up: boolean, dx: number, dy: number, reach: number): 'fire' | 'release' | null => {
  if (!up && upPush(dx, dy, reach) >= UP_FIRE) return 'fire'
  if (up && -dy / reach < UP_REARM) return 'release'
  return null
}

/**
 * THE PUMP (owner, 3 Dec 2026: "almost all mobile and tablet players fail the double-jump wall: it needs two flicks in quick
 * succession"). Pulling all the way back under UP_REARM and flicking past UP_FIRE again is two full strokes of a thumb. So a
 * held stick also lets go once the knob drops REPUMP below the highest push of this flick, and fires again once it rises REPUSH
 * above the lowest point after that (and is past UP_FIRE): a small pump of the thumb is a second flick.
 */
export const REPUMP = 0.25
export const REPUSH = 0.15

export interface StickJumpState { up: boolean; peak: number; trough: number }
export const createStickJump = (): StickJumpState => ({ up: false, peak: 0, trough: 0 })

/** `stickJump` with the pump: updates `s` and returns 'fire', 'release' or null. */
export const stickJumpStep = (s: StickJumpState, dx: number, dy: number, reach: number): 'fire' | 'release' | null => {
  const push = upPush(dx, dy, reach)
  if (s.up) {
    s.peak = Math.max(s.peak, push)
    if (-dy / reach < UP_REARM || push < s.peak - REPUMP) { s.up = false; s.trough = push; return 'release' }
    return null
  }
  s.trough = Math.min(s.trough, push)
  if (push >= UP_FIRE && push >= s.trough + REPUSH) { s.up = true; s.peak = push; return 'fire' }
  return null
}
