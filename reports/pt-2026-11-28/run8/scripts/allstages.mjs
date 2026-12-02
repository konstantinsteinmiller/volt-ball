// run8: every stage of the run (15, play order) in one viewport: a screenshot 2.5 s after the stage starts, the hero's place on
// screen, the frame rate over 2 s (unthrottled) and any console error. node allstages.mjs <distDir> <outDir> <profile>
import { serveDist, launch, waitPlayable, sleep } from './lib.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
const [dist, out, profile = 'desktop'] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const srv = await serveDist(dist)
const b = await launch(profile)
const { page } = b
const rows = []
try {
  await page.goto(srv.url)
  if ((await page.title()) !== 'Volt Ball') throw new Error('wrong app')
  await waitPlayable(page)
  await page.waitForFunction(() => !window.__prism.engine.heroHidden && !window.__prism.engine.held, null, { timeout: 20000 })
  const n = +(process.argv[5] || 15)
  for (let i = 0; i < n; i++) {
    const e0 = b.errs.length
    await page.evaluate((i) => { const p = window.__prism; p.loadLevel(i); p.skipIntro(); p.engine.tut?.retire?.(); p.engine.tips?.retire?.(); p.setVolt(100) }, i)
    await sleep(2500)
    const fps = await page.evaluate(() => new Promise((ok) => { let n = 0, worst = 0, last = performance.now(); const t0 = last; const f = (t) => { n++; worst = Math.max(worst, t - last); last = t; if (t - t0 < 2000) requestAnimationFrame(f); else ok({ fps: +(n / ((t - t0) / 1000)).toFixed(1), worst: Math.round(worst) }) }; requestAnimationFrame(f) }))
    const f = `${out}/st-${profile}-${String(i + 1).padStart(2, '0')}.png`
    await page.screenshot({ path: f })
    const info = await page.evaluate(() => { const p = window.__prism, e = p.engine, v = e._view, s = p.snapshot(), pl = e.player; const act = [...document.querySelectorAll('.act')].map((a) => a.getBoundingClientRect()).filter((r) => r.width); return { name: s.name, id: e.world.level?.id, boss: !!e.world.boss, heroCss: [Math.round((pl.cx - v.camX) * v.scale), Math.round((pl.cy - v.camY) * v.scale)], scale: +v.scale.toFixed(3), buttonsTop: act.length ? Math.round(Math.min(...act.map((r) => r.top))) : null, w: e.world.w } })
    rows.push({ i: i + 1, ...info, ...fps, shot: f.split('/').pop(), errs: b.errs.slice(e0) })
    console.log(profile, i + 1, JSON.stringify(rows[rows.length - 1]))
  }
} finally {
  writeFileSync(`${out}/allstages-${profile}.json`, JSON.stringify(rows, null, 1))
  await b.close(); await srv.close()
}
process.exit(0)
