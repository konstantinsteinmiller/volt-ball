/**
 * ─── SUCCESS (10 s): the action keeps climbing, one cut after another ────────
 *   0.0  wall-kicking up the tower      1.6  the charged shot through the crystal plugs
 *   3.4  the robot punching steel       5.2  the OVERPOWERED rush
 *   6.9  the boss, on its last plate: it goes down
 */
import * as s from './_shots.mjs'

export default {
  id: 'success',
  label: 'The climb to the kill',

  async setup(ctx) {
    await s.boot(ctx, [3, 10, 2])
    // frame 0 is the first shot, already staged
  },

  async record(ctx) {
    await s.climb(ctx, 1800)
    ctx.beat('poster')
    await s.plugs(ctx, 2000)
    await s.robot(ctx, 1950)
    await s.overpowered(ctx, 1750)
    await s.gunner(ctx, 2500, { plates: 1, killTail: true })
  }
}
