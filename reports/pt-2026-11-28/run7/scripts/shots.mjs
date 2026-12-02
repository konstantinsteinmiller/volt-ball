// Screenshots of the working tree: the eight B-side rooms, painted doors and traps, the hero spawn. Headed Chrome, private profile, muted.
//   node shots.mjs <url> <outDir>
import { createRequire } from 'node:module'
import { mkdtempSync, rmSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const require = createRequire('C:/Users/konst/Documents/__p/volt-flicker/package.json')
const { chromium } = require('playwright-core')
const [url, out] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const ud = mkdtempSync(join(tmpdir(), 'ptsh-'))
const ctx = await chromium.launchPersistentContext(ud, { channel: 'chrome', headless: false, locale: 'en-US', viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, args: ['--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] })
try {
  const page = ctx.pages()[0] ?? (await ctx.newPage())
  const errs = []; page.on('pageerror', (e) => errs.push(String(e.message).slice(0, 200))); page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)) })
  await page.goto(url + '?lite=0')
  const title = await page.title(); console.log('TITLE', title); if (!/Volt Ball/.test(title)) throw new Error('wrong app')
  // hero spawn: the first seconds after the loader
  await page.waitForFunction(() => window.__prism && document.querySelector('.volt-canvas') && !document.querySelector('.splash-backdrop'), null, { timeout: 90000, polling: 25 })
  const t0 = Date.now()
  const hidden0 = await page.evaluate(() => window.__prism.engine.heroHidden)
  await page.screenshot({ path: join(out, 'n7-spawn-0.png') })
  await page.waitForTimeout(1000); const hidden1 = await page.evaluate(() => window.__prism.engine.heroHidden)
  await page.waitForFunction(() => window.__prism.engine.heroHidden === false, null, { timeout: 8000, polling: 25 })
  const tHero = Date.now() - t0
  await page.waitForTimeout(250); await page.screenshot({ path: join(out, 'n7-spawn-lightning.png') })
  await page.waitForTimeout(2500); await page.screenshot({ path: join(out, 'n7-spawn-done.png') })
  console.log('SPAWN heroHiddenAtLoaderGone', hidden0, 'at+1s', hidden1, 'heroShownAfterMs', tHero)
  await page.evaluate(() => { window.__prism.tut?.retire?.(); window.__prism.engine.tips?.retire?.() })
  const IDS = [1, 2, 4, 5, 7, 8, 10, 11]
  for (const id of IDS) {
    const r = await page.evaluate((id) => {
      const p = window.__prism, e = p.engine, lv = p.engine.world; const idx = [...Array(13).keys()].find((i) => true)
      return null
    }, id)
  }
  for (const id of IDS) {
    const info = await page.evaluate(async (id) => {
      const p = window.__prism, e = p.engine
      const { LEVELS } = await import('/src/game/volt/levels.js')
      const i = LEVELS.findIndex((l) => l.id === id)
      p.loadLevel(i); p.skipIntro?.(); p.setVolt(9999); e.tut?.retire?.()
      return { i, rooms: (e.world.bsides || []).map((b) => b.id), doors: e.world.doors.length, traps: e.world.traps.length }
    }, id)
    await page.waitForTimeout(2500)
    const ok = await page.evaluate((id) => { const e = window.__prism.engine, w = e.world; const r = w.bsides?.[0]; if (!r) return false; const d = w.doors.find((x) => x.id === r.door) || w.doors[0]; e._enterBSide(d, r); return true }, id)
    await page.waitForTimeout(1800)
    await page.screenshot({ path: join(out, `n7-bside-${id}.png`) })
    const lv = await page.evaluate(() => { const e = window.__prism.engine; return { bside: e.bside?.id, x: Math.round(e.player.x), y: Math.round(e.player.y), doors: e.world.doors.filter((d) => d.bside).length, traps: e.world.traps.length } })
    console.log('BSIDE', id, JSON.stringify(info), ok, JSON.stringify(lv))
  }
  // painted doors / traps in the main stages: pin the hero beside the first tall door and the first trap of a few stages
  for (const id of [1, 3, 6, 9, 12, 13]) {
    const found = await page.evaluate(async (id) => {
      const p = window.__prism, e = p.engine
      const { LEVELS } = await import('/src/game/volt/levels.js')
      const i = LEVELS.findIndex((l) => l.id === id); if (i < 0) return null
      p.loadLevel(i); p.skipIntro?.(); p.setVolt(9999)
      const w = e.world
      const door = w.doors.find((d) => d.w <= d.h && !d.bside), trap = w.traps.find((t) => !t.bside)
      const t = door || trap; if (!t) return { id, none: true, boss: !!w.boss }
      p.pin(t.x - 120, t.y - 80)
      return { id, door: door ? [door.x, door.y, door.w, door.h] : null, trap: trap ? [trap.x, trap.y, trap.w, trap.h] : null }
    }, id)
    if (!found || found.none) { console.log('PROPS', id, JSON.stringify(found)); continue }
    await page.waitForTimeout(2200)
    await page.screenshot({ path: join(out, `n7-props-${id}.png`) })
    console.log('PROPS', JSON.stringify(found))
  }
  console.log('ERRORS', JSON.stringify(errs.slice(0, 8)))
} finally { await ctx.close().catch(() => {}); try { rmSync(ud, { recursive: true, force: true }) } catch {} }
process.exit(0)
