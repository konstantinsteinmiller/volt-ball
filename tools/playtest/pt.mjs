#!/usr/bin/env node
// Playtest driver: one private headless Chrome per tester, controlled over a tiny local HTTP daemon.
//   node tools/playtest/pt.mjs start <id> <url> [--phone|--landscape|--desktop|--tablet] [--lang de] [--cpu 4]
//   node tools/playtest/pt.mjs <id> shot <file.png>          screenshot of the viewport
//   node tools/playtest/pt.mjs <id> tap <x> <y>               touch/mouse tap (CSS px)
//   node tools/playtest/pt.mjs <id> drag <x1> <y1> <x2> <y2> [steps=14] [holdMs=250]   press, move, hold, release
//   node tools/playtest/pt.mjs <id> wait <ms>
//   node tools/playtest/pt.mjs <id> key <Key>                 e.g. Escape, Space, a
//   node tools/playtest/pt.mjs <id> text                      visible page text + button/aria labels
//   node tools/playtest/pt.mjs <id> logs [--clear]            console errors/warnings, page errors, failed requests
//   node tools/playtest/pt.mjs <id> audio [--raw] [--clear]   what the game made AUDIBLE since the last --clear: every sound file, how often, pitch, length, loudness (a tester cannot hear)
//   node tools/playtest/pt.mjs <id> fps [ms=3000]             measured frame rate and worst frame
//   node tools/playtest/pt.mjs <id> size <w> <h>              resize the viewport (rotate / responsive check)
//   node tools/playtest/pt.mjs <id> reload | hide | show      reload / background-tab / foreground-tab
//   node tools/playtest/pt.mjs <id> stop                      close the browser and the daemon
import { chromium } from 'playwright-core'
import http from 'node:http'
import { mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, dirname } from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const STATE = (id) => join(tmpdir(), `pt-${id}.json`)
const args = process.argv.slice(2)

const PROFILES = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  landscape: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  tablet: { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false }
}


/** Installed before any game script runs: records every sound the game starts (file, time, loop, pitch, peak / rms of the decoded buffer). A headless tester cannot hear, so this is its ears. */
function audioProbe() {
  const L = (window.__ptAudio = { t0: performance.now(), ev: [], urls: new WeakMap(), info: new WeakMap(), ctx: [] })
  const now = () => +((performance.now() - L.t0) / 1000).toFixed(2)
  const of = window.fetch
  window.fetch = function (...a) {
    const url = String((a[0] && a[0].url) || a[0])
    return of.apply(this, a).then((r) => {
      if (/\.(ogg|mp3|wav|m4a|webm|opus)(\?|$)/i.test(url)) { const ab = r.arrayBuffer.bind(r); r.arrayBuffer = () => ab().then((b) => { L.urls.set(b, url); return b }) }
      return r
    })
  }
  const od = BaseAudioContext.prototype.decodeAudioData
  BaseAudioContext.prototype.decodeAudioData = function (buf, ok, err) {
    const url = L.urls.get(buf)
    const p = od.call(this, buf, ok && ((b) => { if (url) L.urls.set(b, url); ok(b) }), err)
    return p && p.then ? p.then((b) => { if (url) L.urls.set(b, url); return b }) : p
  }
  const os = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (...a) {
    try {
      const b = this.buffer
      if (b) {
        let i = L.info.get(b)
        if (!i) {
          const d = b.getChannelData(0), step = Math.max(1, (d.length / 20000) | 0)
          let pk = 0, ss = 0, n = 0
          for (let k = 0; k < d.length; k += step) { const v = Math.abs(d[k]); if (v > pk) pk = v; ss += v * v; n++ }
          i = { dur: +b.duration.toFixed(2), peak: +pk.toFixed(2), rms: +Math.sqrt(ss / n).toFixed(3) }
          L.info.set(b, i)
        }
        L.ev.push({ t: now(), kind: 'buffer', file: (L.urls.get(b) || '?').split('/').pop(), loop: !!this.loop, rate: +(this.playbackRate ? this.playbackRate.value : 1).toFixed(2), ...i })
      }
    } catch {}
    return os.apply(this, a)
  }
  const op = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function (...a) {
    try { L.ev.push({ t: now(), kind: 'element', file: (this.currentSrc || this.src || '?').split('/').pop(), loop: this.loop, vol: +this.volume.toFixed(2), muted: this.muted }) } catch {}
    return op.apply(this, a)
  }
  const OA = window.AudioContext
  if (OA) { window.AudioContext = function (...a) { const c = new OA(...a); L.ctx.push(c); return c }; window.AudioContext.prototype = OA.prototype }
}

async function serve(id, url, profile, lang, cpu) {
  const browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--enable-unsafe-swiftshader']
  })
  const ctx = await browser.newContext({ ...PROFILES[profile], locale: lang || 'en-US' })
  await ctx.addInitScript(audioProbe)
  const page = await ctx.newPage()
  if (process.env.PT_NO_ROUNDRECT) await ctx.addInitScript(() => { delete CanvasRenderingContext2D.prototype.roundRect }) // simulate a browser without roundRect
  if (cpu > 1) {
    const cdp = await ctx.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu })
  }
  const logs = []
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) logs.push(`[${m.type()}] ${m.text().slice(0, 300)}`)
  })
  page.on('pageerror', (e) => logs.push(`[pageerror] ${String(e.message).slice(0, 300)}`))
  page.on('requestfailed', (r) => logs.push(`[requestfailed] ${r.url().slice(0, 160)}`))
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  const srv = http.createServer(async (req, res) => {
    let body = ''
    for await (const c of req) body += c
    const { cmd, a } = JSON.parse(body || '{}')
    const out = (o) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)) }
    try {
      if (cmd === 'shot') { mkdirSync(dirname(resolve(a[0])), { recursive: true }); await page.screenshot({ path: resolve(a[0]) }); return out({ ok: true, file: resolve(a[0]) }) }
      if (cmd === 'tap') { await page.mouse.move(+a[0], +a[1]); await page.mouse.down(); await page.waitForTimeout(60); await page.mouse.up(); return out({ ok: true }) }
      if (cmd === 'drag') {
        const [x1, y1, x2, y2] = a.slice(0, 4).map(Number)
        const steps = +(a[4] || 14), hold = +(a[5] || 250)
        await page.mouse.move(x1, y1); await page.mouse.down()
        for (let i = 1; i <= steps; i++) { await page.mouse.move(x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps); await page.waitForTimeout(16) }
        await page.waitForTimeout(hold); await page.mouse.up(); return out({ ok: true })
      }
      if (cmd === 'wait') { await page.waitForTimeout(+a[0] || 500); return out({ ok: true }) }
      if (cmd === 'key') { await page.keyboard.press(a[0]); return out({ ok: true }) }
      if (cmd === 'text') {
        const t = await page.evaluate(() => {
          const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && r.bottom > 0 && r.top < innerHeight }
          const btn = [...document.querySelectorAll('button,[role=button],a,[aria-label]')].filter(vis).map((e) => { const r = e.getBoundingClientRect(); return `[${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)}] ${(e.getAttribute('aria-label') || e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 60)}` })
          return `VIEWPORT ${innerWidth}x${innerHeight} dpr ${devicePixelRatio}\nTEXT:\n${document.body.innerText.slice(0, 1800)}\nCONTROLS:\n${btn.join('\n')}`
        })
        return out({ ok: true, text: t })
      }
      if (cmd === 'logs') { const l = logs.splice(0, logs.length); if (a[0] !== '--clear') logs.push(...l); return out({ ok: true, logs: l.slice(-60) }) }
      if (cmd === 'fps') {
        const r = await page.evaluate((ms) => new Promise((ok) => { let n = 0, worst = 0, last = performance.now(); const t0 = last; const f = (t) => { n++; worst = Math.max(worst, t - last); last = t; if (t - t0 < ms) requestAnimationFrame(f); else ok({ fps: +(n / ((t - t0) / 1000)).toFixed(1), worstFrameMs: +worst.toFixed(1) }) }; requestAnimationFrame(f) }), +a[0] || 3000)
        return out({ ok: true, ...r })
      }
      if (cmd === 'audio') {
        const raw = a.includes('--raw'), clear = a.includes('--clear')
        const r = await page.evaluate(({ raw, clear }) => {
          const L = window.__ptAudio
          if (!L) return { error: 'no probe' }
          const ev = L.ev.slice(), span = +((performance.now() - L.t0) / 1000).toFixed(1)
          const by = {}
          for (const e of ev) { const k = e.file; const o = (by[k] ||= { file: k, kind: e.kind, plays: 0, first: e.t, last: e.t, loop: false, dur: e.dur, peak: e.peak, rms: e.rms, rateMin: e.rate ?? 1, rateMax: e.rate ?? 1 }); o.plays++; o.last = e.t; o.loop ||= e.loop; if (e.rate != null) { o.rateMin = Math.min(o.rateMin, e.rate); o.rateMax = Math.max(o.rateMax, e.rate) } }
          // seconds with no sound start at all (a loop already running is silence of NEW events, not of sound: the loop list says what plays under it)
          const times = ev.map((e) => e.t).sort((x, y) => x - y); let longestGap = 0, at = 0, prev = 0
          for (const t of times) { if (t - prev > longestGap) { longestGap = t - prev; at = prev } prev = t }
          const out = { sinceStartS: span, events: ev.length, contexts: L.ctx.map((c) => c.state), perFile: Object.values(by).sort((x, y) => y.plays - x.plays), longestGapWithoutAnyNewSoundS: +longestGap.toFixed(1), gapStartedAtS: +at.toFixed(1) }
          if (raw) out.timeline = ev.slice(-80)
          if (clear) { L.ev.length = 0; L.t0 = performance.now() }
          return out
        }, { raw, clear })
        return out({ ok: true, text: JSON.stringify(r, null, 1) })
      }
      if (cmd === '__eval') { const r = await page.evaluate(a[0]); return out({ ok: true, text: JSON.stringify(r) }) }
      if (cmd === 'size') { await page.setViewportSize({ width: +a[0], height: +a[1] }); return out({ ok: true }) }
      if (cmd === 'reload') { await page.reload({ waitUntil: 'domcontentloaded' }); return out({ ok: true }) }
      if (cmd === 'hide' || cmd === 'show') {
        await page.evaluate((h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') }); document.dispatchEvent(new Event('visibilitychange')) }, cmd === 'hide')
        return out({ ok: true })
      }
      if (cmd === 'stop') { out({ ok: true }); await browser.close(); srv.close(); try { rmSync(STATE(id)) } catch {} ; process.exit(0) }
      out({ ok: false, error: 'unknown command ' + cmd })
    } catch (e) { out({ ok: false, error: String(e.message || e) }) }
  })
  await new Promise((r) => srv.listen(0, '127.0.0.1', r))
  writeFileSync(STATE(id), JSON.stringify({ port: srv.address().port, pid: process.pid }))
}

async function client(id, cmd, a) {
  if (!existsSync(STATE(id))) { console.log('no running tester ' + id); process.exit(1) }
  const { port } = JSON.parse(readFileSync(STATE(id), 'utf8'))
  const r = await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify({ cmd, a }) })
  const j = await r.json()
  if (j.text) console.log(j.text)
  else if (j.logs) console.log(j.logs.length ? j.logs.join('\n') : '(no errors or warnings)')
  else console.log(JSON.stringify(j))
}

if (args[0] === '__serve') {
  const [, id, url, profile, lang, cpu] = args
  serve(id, url, profile, lang === '-' ? '' : lang, +cpu)
} else if (args[0] === 'start') {
  const id = args[1], url = args[2]
  const profile = ['phone', 'landscape', 'desktop', 'tablet'].find((p) => args.includes('--' + p)) || 'phone'
  const lang = args.includes('--lang') ? args[args.indexOf('--lang') + 1] : '-'
  const cpu = args.includes('--cpu') ? args[args.indexOf('--cpu') + 1] : '1'
  const child = spawn(process.execPath, [fileURLToPath(import.meta.url), '__serve', id, url, profile, lang, cpu], { detached: true, stdio: 'ignore' })
  child.unref()
  for (let i = 0; i < 60 && !existsSync(STATE(id)); i++) await new Promise((r) => setTimeout(r, 500))
  console.log(existsSync(STATE(id)) ? `tester ${id} ready (${profile})` : 'start failed')
} else {
  await client(args[0], args[1], args.slice(2))
}
