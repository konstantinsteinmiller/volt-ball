// A/B frame-time probe: old (HEAD~1) vs new (working tree) dev servers, alternating, headed Chrome on a private profile, muted.
//   node ab.mjs <oldUrl> <newUrl> <out.json> [--rounds 5] [--levels 0,3,8,11] [--secs 5] [--profiles desktop,phone] [--throttle 4]
import { createRequire } from 'node:module'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const require = createRequire('C:/Users/konst/Documents/__p/volt-flicker/package.json')
const { chromium } = require('playwright-core')
const a = process.argv.slice(2)
const val = (n, d) => (a.includes(`--${n}`) ? a[a.indexOf(`--${n}`) + 1] : d)
const URLS = { old: a[0], new: a[1] }, OUT = a[2]
const rounds = +val('rounds', 5), levels = val('levels', '0,3,8,11').split(',').map(Number), secs = +val('secs', 5), throttle = +val('throttle', 4)
const PROF = { desktop: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, mouse: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false }, phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } }
const profs = val('profiles', 'desktop,phone').split(',')
const results = []
async function one(build, prof, level, round) {
  const ud = mkdtempSync(join(tmpdir(), 'ptab-'))
  const ctx = await chromium.launchPersistentContext(ud, { channel: 'chrome', headless: false, locale: 'en-US', ...PROF[prof], args: ['--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] })
  try {
    const page = ctx.pages()[0] ?? (await ctx.newPage())
    const cdp = await ctx.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle })
    const errs = []; page.on('pageerror', (e) => errs.push(String(e.message).slice(0, 200))); page.on('requestfailed', (r) => errs.push('reqfail ' + r.url().slice(-60)))
    await page.addInitScript(() => {
      const proto = CanvasRenderingContext2D.prototype, calls = (window.__calls = {})
      for (const n of ['fill', 'stroke', 'fillRect', 'strokeRect', 'clearRect', 'drawImage', 'createRadialGradient', 'createLinearGradient', 'createPattern', 'beginPath', 'arc', 'save', 'fillText', 'clip']) { const f = proto[n]; proto[n] = function (...x) { calls[n] = (calls[n] || 0) + 1; return f.apply(this, x) } }
    })
    await page.goto(`${URLS[build]}?lite=0`)
    const title = await page.title()
    if (!/Volt Ball/.test(title)) throw new Error('wrong app on ' + URLS[build] + ': ' + title)
    await page.waitForFunction(() => window.__prism, null, { timeout: 90000 })
    await page.evaluate((l) => { const p = window.__prism; p.skipIntro?.(); p.loadLevel(l); p.setVolt(9999) }, level)
    await page.waitForTimeout(5000)
    const r = await page.evaluate(async (secs) => {
      const p = window.__prism
      for (const k in window.__calls) delete window.__calls[k]
      const times = []; let frames = 0
      let last = performance.now(), stop = last + secs * 1000
      p.setMove(1)
      await new Promise((res) => { const f = (t) => { times.push(t - last); frames++; last = t; if (t > stop) res(); else { if (times.length % 90 === 0) p.setMove(-p.engine.uiMove || 1); requestAnimationFrame(f) } }; requestAnimationFrame(f) })
      let ct = 0; for (const k in window.__calls) ct += window.__calls[k] / frames
      const t = times.slice(5).sort((x, y) => x - y)
      return { avg: t.reduce((x, y) => x + y, 0) / t.length, med: t[t.length >> 1], p95: t[(t.length * 0.95) | 0], frames, calls: Math.round(ct), hidden: document.hidden }
    }, secs)
    results.push({ round, id: level + 1, prof, build, ...r, errs })
    console.log(`r${round} L${level + 1} ${prof} ${build}: avg ${r.avg.toFixed(1)} med ${r.med.toFixed(1)} p95 ${r.p95.toFixed(1)} calls ${r.calls}${errs.length ? ' ERR ' + errs[0] : ''}`)
  } catch (e) { console.log('FAIL', build, prof, level + 1, String(e.message).slice(0, 160)); results.push({ round, id: level + 1, prof, build, error: String(e.message).slice(0, 160) }) }
  finally { await ctx.close().catch(() => {}); try { rmSync(ud, { recursive: true, force: true }) } catch {} }
}
for (let round = 0; round < rounds; round++) for (const level of levels) for (const prof of profs) {
  const order = round % 2 ? ['new', 'old'] : ['old', 'new']
  for (const b of order) await one(b, prof, level, round)
  writeFileSync(OUT, JSON.stringify(results, null, 1))
}
console.log('done', results.length)
