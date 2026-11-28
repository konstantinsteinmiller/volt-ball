// Helpers shared by the Volt Ball scenarios. Everything goes through the debug handle `window.__prism` (game.js installDebugApi).

/** A fresh player, English, on a clean save: wipe, reload, wait (REAL time) for the engine. */
export const boot = async (ctx) => {
  await ctx.evaluate(() => {
    localStorage.clear()
    sessionStorage.clear()
    localStorage.setItem('tof_user_language', 'en')
    localStorage.setItem('tof_user_language_explicit', '1')
  })
  await ctx.page.reload({ waitUntil: 'domcontentloaded' })
  await ctx.waitFor(() => !!window.__prism?.engine, undefined, { timeout: 180_000 })
  // dev-only chrome stays out of the picture: the level-editor button
  await ctx.page.addStyleTag({ content: '[aria-label="Level editor (F2)"] { display: none !important; }' })
}

/**
 * The Gunner arena with the player on the left perch, facing the boss, full Volt, `armor` plates
 * (the game ships 4; a short clip may stage fewer to reach the kill). The intro plate is skipped: the
 * clip opens on the fight. The boss's first volley is held back a beat so the opening frame is clean.
 */
export const toGunnerPerch = async (ctx, armor) => {
  await ctx.evaluate((armor) => {
    const P = window.__prism
    P.engine.prism_state.unlockedCount = 3 // the kill unlocks the Arc Mortar: the result card shows the banner
    P.tut.retire(); P.loadLevel(2); P.skipIntro() // no first-timer lesson in a promo clip
    const b = P.world.boss; b.armor = b.maxArmor = armor; b.fireT = 1.4
    P.pin(400, 238); P.player.facing = 1; P.setVolt(100)
  }, armor)
  await ctx.wait(400)
}

/** One Max Power shot from the perch: hold to full charge, release, and stand firm against the recoil. */
export const maxShot = async (ctx) => {
  await ctx.evaluate(() => window.__prism.hold('beam', true))
  for (let i = 0; i < 40; i++) {
    await ctx.wait(100)
    if (await ctx.evaluate(() => window.__prism.engine.skills.beamCharge >= 2.49)) break
  }
  await ctx.evaluate(() => window.__prism.hold('beam', false))
  await ctx.wait(34)
  // the recoil would carry the player off the perch; a player holding toward the boss stays on it
  await ctx.evaluate(() => { const p = window.__prism.player; p.vx = 0; if (p.x < 352) p.x = 352; if (p.x > 460) p.x = 460; p.facing = 1 })
}

export const state = (ctx) =>
  ctx.evaluate(() => {
    const s = window.__prism.snapshot()
    return { level: s.levelNum, phase: s.phase, volt: s.volt, boss: s.boss, won: s.won }
  })

/** Hold the take until the stage is won (or `maxMs` passes). */
export const untilWon = async (ctx, maxMs) => {
  for (let t = 0; t < maxMs; t += 200) {
    if (await ctx.evaluate(() => window.__prism.snapshot().won)) return true
    await ctx.wait(200)
  }
  return false
}
