// run8 shared helpers: a static server for a production build (own random port, title checked) and a private headless Chrome,
// always muted, on a fresh --user-data-dir that is deleted afterwards.
import { createRequire } from 'node:module'
import http from 'node:http'
import { readFileSync, existsSync, statSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, extname } from 'node:path'
const require = createRequire('C:/Users/konst/Documents/__p/volt-flicker/package.json')
export const { chromium } = require('playwright-core')

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.wasm': 'application/wasm', '.jpg': 'image/jpeg' }

/** Serve a dist folder on 127.0.0.1:<random>; refuses to return unless the served page's <title> is Volt Ball. */
export async function serveDist(dir) {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'
    const f = join(dir, p)
    if (!existsSync(f) || statSync(f).isDirectory()) { res.statusCode = 404; return res.end() }
    res.setHeader('content-type', MIME[extname(f)] || 'application/octet-stream'); res.end(readFileSync(f))
  })
  await new Promise((r) => srv.listen(0, '127.0.0.1', r))
  const url = `http://127.0.0.1:${srv.address().port}/`
  const html = await (await fetch(url)).text()
  const title = (/<title>([^<]*)<\/title>/.exec(html) || [])[1]
  if (title !== 'Volt Ball') { srv.close(); throw new Error(`wrong app on ${url}: ${title}`) }
  return { url, close: () => new Promise((r) => srv.close(r)) }
}

export const PROFILES = {
  desktop: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
  desktopTouch: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  landscape: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
}

/** A private headless Chrome (system Chrome, new headless), muted. opts.swgpu = no GPU (software raster). */
export async function launch(profile, { swgpu = false, cpu = 1, net = null } = {}) {
  const ud = mkdtempSync(join(tmpdir(), 'pt8-'))
  const args = ['--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows']
  if (swgpu) args.push('--disable-gpu', '--disable-gpu-compositing')
  const ctx = await chromium.launchPersistentContext(ud, { channel: 'chrome', headless: true, locale: 'en-US', ...PROFILES[profile], args })
  const page = ctx.pages()[0] ?? (await ctx.newPage())
  const cdp = await ctx.newCDPSession(page)
  if (cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu })
  if (net) { await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: net, uploadThroughput: net }) }
  const errs = []
  page.on('pageerror', (e) => errs.push('pageerror ' + String(e.message).slice(0, 200)))
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console ' + m.text().slice(0, 200)) })
  page.on('requestfailed', (r) => errs.push('reqfail ' + r.url().slice(-80)))
  const close = async () => { await ctx.close().catch(() => {}); try { rmSync(ud, { recursive: true, force: true }) } catch {} }
  return { ctx, page, cdp, errs, close }
}

/** Wait until the stage is playable: debug API, the game canvas, no splash. */
export const waitPlayable = (page, timeout = 120000) => page.waitForFunction(() => window.__prism && document.querySelector('.volt-canvas') && !document.querySelector('.splash-backdrop'), null, { timeout, polling: 25 })

/** Records every sound the game starts (pt.mjs's probe, trimmed). */
export function audioProbe() {
  const L = (window.__ptAudio = { t0: performance.now(), ev: [], urls: new WeakMap() })
  const of = window.fetch
  window.fetch = function (...a) {
    const url = String((a[0] && a[0].url) || a[0])
    return of.apply(this, a).then((r) => { if (/\.(ogg|mp3|wav)(\?|$)/i.test(url)) { const ab = r.arrayBuffer.bind(r); r.arrayBuffer = () => ab().then((b) => { L.urls.set(b, url); return b }) } return r })
  }
  const od = BaseAudioContext.prototype.decodeAudioData
  BaseAudioContext.prototype.decodeAudioData = function (buf, ok, err) {
    const url = L.urls.get(buf)
    const p = od.call(this, buf, ok && ((b) => { if (url) L.urls.set(b, url); ok(b) }), err)
    return p && p.then ? p.then((b) => { if (url) L.urls.set(b, url); return b }) : p
  }
  const os = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (...a) { try { if (this.buffer) L.ev.push({ t: +((performance.now() - L.t0) / 1000).toFixed(2), file: (L.urls.get(this.buffer) || '?').split('/').pop() }) } catch {} return os.apply(this, a) }
  const op = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function (...a) { try { L.ev.push({ t: +((performance.now() - L.t0) / 1000).toFixed(2), file: (this.currentSrc || this.src || '?').split('/').pop(), el: true }) } catch {} return op.apply(this, a) }
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
