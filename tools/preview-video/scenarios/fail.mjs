/**
 * ─── FAIL (10 s): one plate left ─────────────────────────────────────────────
 * The run is going well (plugs, the OVERPOWERED rush), then the boss: one plate, the big shot sails past, and the ball fizzles
 * out right under it. The retry starts on camera.
 */
import * as s from './_shots.mjs'

export default {
  id: 'fail',
  label: 'One plate left',

  async setup(ctx) {
    await s.boot(ctx, [3, 10, 2])
  },

  async record(ctx) {
    await s.overpowered(ctx, 2000)
    await s.plugs(ctx, 2200)
    await s.nearMiss(ctx, ctx.durationMs - 4200)
  }
}
