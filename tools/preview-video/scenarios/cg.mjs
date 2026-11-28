/**
 * ─── CRAZYGAMES preview (18.5 s): cover → the Gunner falls → the new weapon ───
 *
 * CrazyGames' rules (docs/requirements/game-covers): 15-20 s, no sound, no fast-forwarding, no cursor, no black
 * screens or bars, and the static cover as the opening frame. The game runs at 1x throughout.
 *
 * BEAT SHEET (seconds of video)
 *   0.0   the portal cover (art/covers/volt-ball-<W>x<H>.png, served by the dev server only; it never ships in a
 *         build). Without one the clip opens straight on the fight.
 *   0.5   the perch fight: four Max Power cracks, the volleys tightening
 *   ~14   the kill, the white wash
 *   ~16   the result card: medals and the ARC MORTAR banner
 */

import * as g from './_drive.mjs'

const COVER_S = 0.5

export default {
  id: 'cg',
  label: 'CrazyGames preview',

  async setup(ctx) {
    await g.boot(ctx)
    await g.toGunnerPerch(ctx, 4)
    const { width, height } = ctx.page.viewportSize()
    const ratio = width / height
    const cover = ratio > 1 ? '1920x1080' : '800x1200' // 9:16 crops the 2:3 cover's sides
    ctx.hasCover = await ctx.evaluate(async (src) => {
      const img = new Image()
      img.id = 'cg-cover'
      img.src = src
      img.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;object-fit:cover;z-index:2147483647'
      try { await img.decode() } catch { return false }
      document.body.appendChild(img)
      return true
    }, `/art/covers/volt-ball-${cover}.png`)
    ctx.log.info(`cover ${ctx.hasCover ? cover : 'none yet'}, opening state: ${JSON.stringify(await g.state(ctx))}`)
  },

  async record(ctx) {
    if (ctx.hasCover) {
      await ctx.wait(COVER_S * 1000)
      await ctx.evaluate(() => document.getElementById('cg-cover')?.remove())
    }
    for (let k = 1; k <= 7; k++) { // spare shots: a take where one misses still ends in the kill
      await g.maxShot(ctx)
      ctx.log.info(`crack ${k}: ${JSON.stringify(await g.state(ctx))}`)
      await ctx.wait(200)
      if (await ctx.evaluate(() => !window.__prism.world.boss?.alive)) break
    }
    await g.untilWon(ctx, 4000)
    ctx.beat('result')
    await ctx.wait(ctx.durationMs)
  }
}
