/**
 * ─── SUCCESS (10 s): "height plus charge" ────────────────────────────────────
 *
 * WHAT THE VIEWER SEES: the spark on the perch under the Gunner. It charges, the arcs pull in, the Max Power
 * beam tears into the hull: armor plates fly off, the screen freezes and slows, the refuel capsules arc home.
 * Twice more, the volleys telegraphed in between, and the third crack kills it: chain explosions, a white wash.
 *
 * BEAT SHEET  (10 s @ 30 fps = 300 frames)
 *   0.0–2.6  the charge build-up on the perch
 *   2.6      crack 1 (hitstop, slow-mo, debris, homing capsules)
 *   ~5.5     crack 2
 *   ~8.4     crack 3 = the kill; the defeat spectacle runs to the end
 */

import * as g from './_drive.mjs'

export default {
  id: 'success',
  label: 'Height plus charge',

  async setup(ctx) {
    await g.boot(ctx)
    await g.toGunnerPerch(ctx, 3)
    ctx.log.info(`opening state: ${JSON.stringify(await g.state(ctx))}`)
  },

  async record(ctx) {
    ctx.beat('opening')
    for (let k = 1; k <= 3; k++) {
      await g.maxShot(ctx)
      if (k === 1) ctx.beat('poster')
      ctx.log.info(`crack ${k}: ${JSON.stringify(await g.state(ctx))}`)
      await ctx.wait(250)
    }
    await ctx.wait(ctx.durationMs)
  }
}
