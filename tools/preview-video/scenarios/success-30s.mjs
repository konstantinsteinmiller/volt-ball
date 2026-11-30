/**
 * ─── SUCCESS (30 s) ──────────────────────────────────────────────────────────
 * Tower climb → crystal plugs → capsules and the secret tank → the robot → the flyer boss → OVERPOWERED → the first boss,
 * rampage and all, to its fall → the Storm Dynamo charge-up and the launch.
 */
import * as s from './_shots.mjs'

export default {
  id: 'success-30s',
  label: 'Every trick, then the Dynamo',

  async setup(ctx) {
    await s.boot(ctx, [3, 5, 6, 10, 2, 0])
  },

  async record(ctx) {
    await s.climb(ctx, 2600)
    ctx.beat('poster')
    await s.plugs(ctx, 2600)
    await s.pickups(ctx, 2000)
    await s.robot(ctx, 3400)
    await s.diver(ctx, 4200)
    await s.overpowered(ctx, 2600)
    await s.gunner(ctx, 7600, { plates: 2, killTail: true })
    await s.dynamo(ctx, ctx.durationMs - 25_000)
  }
}
