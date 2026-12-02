// run8: the tank helper on touch, step by step (tap the callout, tap the chip) and the auto-save, with the engine's gates logged
import { serveDist, launch, waitPlayable, sleep } from './lib.mjs'
const S = 'C:/Users/konst/AppData/Local/Temp/claude/cf52bb9cee2150a1/69de19d4-83e4-4d28-ad03-940418b113e9/scratchpad'
const srv = await serveDist(S + '/new-dist'); const b = await launch(process.argv[2] || 'landscape'); const { page, cdp } = b
const tap = async (x, y) => { const p = [{ x, y, id: 9, radiusX: 8, radiusY: 8, force: 1 }]; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: p }); await sleep(60); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: p }) }
const st = () => page.evaluate(() => { const e = window.__prism.engine; return { time: +e.time.toFixed(2), debt: e.player.debtTimer, x: Math.round(e.player.x), volt: +e.player.volt.toFixed(1), tanks: window.__prism.tanks(), alive: e.player.alive, phase: e.phase, held: e.held, paused: e.host.isPaused(), lesson: e.tut?.cur?.id ?? null, ts: e.tut?.timeScale, tips: e.tips?.timeScale, tip: e.tips?.cur?.id ?? e.tips?.active ?? null, freeze: e.juice.freezeT, slow: e.juice.slowmoT, hint: !!document.querySelector('.tank-hint'), modal: document.querySelector('[role=dialog], .modal, .f-modal')?.className ?? null } })
try {
  await page.goto(srv.url); await waitPlayable(page)
  await page.waitForFunction(() => !window.__prism.engine.heroHidden && !window.__prism.engine.held, null, { timeout: 20000 })
  await page.evaluate(() => { const p = window.__prism; p.loadLevel(0); p.skipIntro(); p.engine.tut?.retire?.() }); await sleep(800); await page.evaluate(() => { const p = window.__prism; p.engine.world.enemies = []; p.engine.flyby = null; p.engine.prism_state.tanks = 2; p.setVolt(22) })
  await sleep(500); console.log('low', JSON.stringify(await st()))
  const r = await page.evaluate(() => { const g = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2] }; return { hint: g('.tank-hint'), chip: g('.tank-chip'), under: document.elementFromPoint(...g('.tank-hint'))?.className } })
  console.log('rects', JSON.stringify(r))
  await tap(...r.hint); await sleep(500); console.log('after tap on callout', JSON.stringify(await st()))
  await tap(...r.chip); await sleep(500); console.log('after tap on chip', JSON.stringify(await st()))
  await page.evaluate(() => { const p = window.__prism; p.setVolt(-5); p.player.debtTimer = 0.01 })
  await sleep(150); console.log('after flatline 150ms', JSON.stringify(await st()))
  await sleep(500); console.log('after flatline 650ms', JSON.stringify(await st()))
} finally { await b.close(); await srv.close() }
process.exit(0)
