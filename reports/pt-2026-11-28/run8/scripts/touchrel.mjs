// run8: how CDP releases ONE of two touch points (pointerup on the beam button while the stick finger stays)
import { serveDist, launch, waitPlayable, sleep } from './lib.mjs'
const S = 'C:/Users/konst/AppData/Local/Temp/claude/cf52bb9cee2150a1/69de19d4-83e4-4d28-ad03-940418b113e9/scratchpad'
const srv = await serveDist(S + '/new-dist'); const b = await launch('landscape'); const { page, cdp } = b
try {
  await page.goto(srv.url); await waitPlayable(page)
  await page.evaluate(() => { window.__ev = []; for (const t of ['pointerdown', 'pointerup', 'pointercancel']) document.addEventListener(t, (e) => window.__ev.push(t + ':' + e.pointerId + ':' + (e.target.className || '').toString().slice(0, 20)), true) })
  const p = (id, x, y) => ({ x, y, id, radiusX: 8, radiusY: 8, force: 1 })
  const A = p(1, 95, 287), B = p(2, 788, 340)
  for (const variant of ['endWithRemaining', 'moveWithout']) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [A] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [A, B] })
    await sleep(200)
    if (variant === 'endWithRemaining') await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [A] }).catch((e) => console.log('err', e.message))
    else await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [A] })
    await sleep(200)
    console.log(variant, JSON.stringify(await page.evaluate(() => window.__ev.splice(0))))
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(200)
    console.log(' end all', JSON.stringify(await page.evaluate(() => window.__ev.splice(0))))
  }
} finally { await b.close(); await srv.close() }
process.exit(0)
