// run8: the static yard's tall door in Gap Run, with the hero beside it (desktop), and its state
import { serveDist, launch, waitPlayable, sleep } from './lib.mjs'
const [dist, out] = process.argv.slice(2)
const srv = await serveDist(dist); const b = await launch('desktop'); const { page } = b
try {
  await page.goto(srv.url); await waitPlayable(page)
  await page.waitForFunction(() => !window.__prism.engine.heroHidden && !window.__prism.engine.held, null, { timeout: 20000 })
  await page.evaluate(() => { const p = window.__prism; p.loadLevel(1); p.skipIntro(); p.engine.tut?.retire?.(); p.engine.tips?.retire?.() })
  await sleep(1000)
  for (const [name, x] of [['door-left', 3200], ['door-vault', 2900]]) {
    await page.evaluate((x) => { const p = window.__prism; p.engine.world.enemies = []; p.pin(x, 640); p.setVolt(100) }, x)
    await sleep(1800)
    const info = await page.evaluate(() => { const e = window.__prism.engine, v = e._view; return { hero: [Math.round(e.player.x), Math.round(e.player.y)], cam: [Math.round(v.camX), Math.round(v.camY), +v.scale.toFixed(2)], doors: e.world.doors.map((d) => ({ id: d.id, x: d.x, y: d.y, h: d.h, open: d.open, openT: d.openT, screenX: Math.round((d.x - v.camX) * v.scale) })), sw: e.world.switches.map((s) => ({ x: s.x, on: s.on })) } })
    console.log(name, JSON.stringify(info))
    await page.screenshot({ path: `${out}/ft-desktop-${name}.png` })
  }
} finally { await b.close(); await srv.close() }
process.exit(0)
