/**
 * ─── SUCCESS (30 s): "the Gunner, start to finish" ───────────────────────────
 *
 * The whole first boss at its shipping 4 plates: four Max Power cracks from the perch, the volleys tightening as
 * the armor goes, the kill, the white wash, and the result card with its medals and the NEW WEAPON banner.
 */

import * as g from './_drive.mjs'

export default {
  id: 'success-30s',
  label: 'The Gunner, start to finish',

  async setup(ctx) {
    await g.boot(ctx)
    await g.toGunnerPerch(ctx, 4)
  },

  async record(ctx) {
    ctx.beat('opening')
    for (let k = 1; k <= 7; k++) { // spare shots: a take where one misses still ends in the kill
      await g.maxShot(ctx)
      if (k === 2) ctx.beat('poster')
      ctx.log.info(`crack ${k}: ${JSON.stringify(await g.state(ctx))}`)
      await ctx.wait(200)
      if (await ctx.evaluate(() => !window.__prism.world.boss?.alive)) break
    }
    await g.untilWon(ctx, 4000)
    ctx.beat('result')
    await ctx.wait(ctx.durationMs)
  }
}
