// Volt Ball frame-cost probe (roadmap #perf-2): plays a few stages on a CPU-throttled phone profile and records the fps plus where
// one frame's JS time goes (the drawScene sections, the sim step). Output: tools/perf/out/volt-probe.json, then `node tools/perf/volt-report.mjs`.
//   node tools/perf/volt-probe.mjs [--url http://localhost:5394/] [--throttle 4] [--secs 8] [--levels 0,3,7,10] [--view 844x390@3] [--variant a,b] [--out file]
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const require = createRequire(join(resolve(here, '..', '..'), 'package.json'))
const { chromium } = require('playwright-core')
const args = process.argv.slice(2)
const val = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d)
const base = val('url', 'http://localhost:5394/')
const throttle = Number(val('throttle', 4))
const secs = Number(val('secs', 8))
const levels = val('levels', '0,3,7,10').split(',').map(Number)
const [vw, vh, dpr] = val('view', '844x390@3').split(/[x@]/).map(Number)
const variants = val('variant', 'base').split(',')
const outFile = val('out', join(here, 'out', 'volt-probe.json'))
const query = val('q', '')
const reps = Number(val('reps', 1))

const browser = await chromium.launch({ channel: 'chrome', headless: val('headless', '0') === '1', args: ['--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] })
const results = []
for (let rep = 0; rep < reps; rep++) for (const variant of variants) for (const level of levels) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true, locale: 'en-US' })
  const page = await ctx.newPage()
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle })
  await page.addInitScript(() => {
    // the WORK counter: how many canvas calls a frame makes (and which). Unlike milliseconds it does not move with machine load.
    const proto = CanvasRenderingContext2D.prototype, calls = (window.__calls = {})
    for (const n of ['fill', 'stroke', 'fillRect', 'strokeRect', 'clearRect', 'drawImage', 'createRadialGradient', 'createLinearGradient', 'createPattern', 'beginPath', 'arc', 'save', 'fillText', 'clip']) {
      const f = proto[n]; proto[n] = function (...a) { calls[n] = (calls[n] || 0) + 1; return f.apply(this, a) }
    }
  })
  await page.goto(`${base}?lite=0&${query}`) // the tier is set per variant below, never by the in-play watch
  await page.waitForFunction(() => window.__prism, null, { timeout: 90000 })
  await page.evaluate(({ l, variant }) => { const p = window.__prism; p.skipIntro?.(); p.loadLevel(l); p.setVolt(9999)
    const e = p.engine, T = p.tuning
    for (const v of variant.split('+')) {
      if (v === 'nobloom') T.bloom = false
      if (v === 'bloomon') T.bloom = true
      if (v === 'thin2') e.juice.particles.thin = 2
      if (v === 'lite') e.setLite(true)
      if (v === 'nohud') { const st = document.createElement('style'); st.textContent = 'body *:not(canvas):not(.volt-scene){visibility:hidden!important} .touch-controls,.touch-controls *{visibility:hidden!important}'; document.head.append(st) }
      if (v === 'noanim') { const st = document.createElement('style'); st.textContent = '*,*::before,*::after{animation:none!important;transition:none!important;filter:none!important;backdrop-filter:none!important;box-shadow:none!important;text-shadow:none!important}'; document.head.append(st) }
      if (v === 'nobake') p.perf.skip.bake = true
      if (v === 'nobackdrop') p.perf.skip.backdrop = true
      if (v === 'lowres') { e.setLite(true); e.setLowRes(true) }
    }
  }, { l: level, variant })
  await page.waitForTimeout(3500) // art in, loader gone
  const r = await page.evaluate(async (secs) => {
    const p = window.__prism, perf = p.perf
    perf.acc = {}; perf.frames = 0; perf.on = true; for (const k in window.__calls) delete window.__calls[k]
    const times = []
    let last = performance.now(), stop = last + secs * 1000
    p.setMove(1)
    await new Promise((res) => { const f = (t) => { times.push(t - last); last = t; if (t > stop) res(); else { if (times.length % 90 === 0) p.setMove(-p.engine.uiMove || 1); requestAnimationFrame(f) } }; requestAnimationFrame(f) })
    perf.on = false
    const calls = {}; let callsTotal = 0; for (const k in window.__calls) { calls[k] = +(window.__calls[k] / perf.frames).toFixed(1); callsTotal += window.__calls[k] / perf.frames }
    const t = times.slice(5).sort((a, b) => a - b)
    const per = {}; for (const k in perf.acc) per[k] = +(perf.acc[k] / perf.frames).toFixed(3)
    const eng = p.engine
    return { fps: +(1000 / (t.reduce((a, b) => a + b, 0) / t.length)).toFixed(1), medianMs: +t[t.length >> 1].toFixed(1), p95Ms: +t[(t.length * 0.95) | 0].toFixed(1), frames: perf.frames, per, calls, callsTotal: +callsTotal.toFixed(0), tier: { lite: !!eng.lowRes, dpr: eng.dpr, css: [eng.cssW, eng.cssH] } }
  }, secs)
  const total = Object.values(r.per).reduce((a, b) => a + b, 0)
  results.push({ rep, variant, level: level + 1, ...r, jsMs: +total.toFixed(2) })
  console.log(`${variant} L${level + 1}: ${r.fps} fps, median ${r.medianMs} ms, p95 ${r.p95Ms} ms, js/frame ${total.toFixed(1)} ms, ${r.callsTotal} canvas calls/frame (throttled ${throttle}x)`)
  await ctx.close()
}
await browser.close()
mkdirSync(dirname(outFile), { recursive: true })
writeFileSync(outFile, JSON.stringify({ throttle, view: [vw, vh, dpr], secs, results }, null, 1))
