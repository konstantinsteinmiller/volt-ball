/**
 * ─── FAIL (30 s): "I had it" ─────────────────────────────────────────────────
 * Tower, plugs, the robot, a secret: everything works. The flyer boss, the rush, the first boss down to its
 * last plate... and then the big shot sails past and it finishes the job.
 */
import * as s from './_shots.mjs'

export default {
  id: 'fail-30s',
  label: 'I had it',

  async setup(ctx) {
    await s.boot(ctx, [3, 5, 6, 10, 2])
  },

  async record(ctx) {
    await s.climb(ctx, 2600)
    ctx.beat('poster')
    await s.plugs(ctx, 2600)
    await s.robot(ctx, 3400)
    await s.pickups(ctx, 2400)
    await s.diver(ctx, 5000)
    await s.overpowered(ctx, 3000)
    await s.gunner(ctx, 5000, { plates: 3 })
    await s.nearMiss(ctx, ctx.durationMs - 24_000)
  }
}
