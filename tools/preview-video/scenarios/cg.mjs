/**
 * ─── CRAZYGAMES preview (18.5 s): the cover, then the best of the game ───────
 *
 * CrazyGames' rules (docs/requirements/game-covers): 15-20 s, no sound, no fast-forwarding, no cursor, no black screens or
 * bars, and the static cover as the opening frame. The game runs at 1x throughout; the cuts are hard cuts.
 */
import * as s from './_shots.mjs'

const COVER_S = 0.5

export default {
  id: 'cg',
  label: 'CrazyGames preview',

  async setup(ctx) {
    await s.boot(ctx, [3, 10, 6, 2, 0])
    const { width, height } = ctx.page.viewportSize()
    const ratio = width / height
    const cover = ratio > 1 ? '1920x1080' : ratio < 0.6 ? '1080x1920' : '800x1200'
    ctx.hasCover = await ctx.evaluate(async (src) => {
      const img = new Image()
      img.id = 'cg-cover'
      img.src = src
      img.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;object-fit:cover;z-index:2147483647;visibility:visible'
      try { await img.decode() } catch { return false }
      document.documentElement.appendChild(img) // outside <body>: the clean feed hides everything inside it
      return true
    }, `/art/covers/volt-ball-${cover}.png`)
    ctx.log.info(`cover ${ctx.hasCover ? cover : 'none'}`)
  },

  async record(ctx) {
    if (ctx.hasCover) {
      await ctx.wait(COVER_S * 1000)
      await ctx.evaluate(() => document.getElementById('cg-cover')?.remove())
    }
    await s.robot(ctx, 2800)
    await s.overpowered(ctx, 2200)
    await s.climb(ctx, 1800)
    await s.plugs(ctx, 2200)
    await s.diver(ctx, 2600)
    await s.gunner(ctx, 3600, { plates: 1, killTail: true })
    await s.dynamo(ctx, ctx.durationMs - 15_700)
  }
}
