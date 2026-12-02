// Load-time probe on two production builds served from static dirs. node load.mjs <oldDir> <newDir> <out.json> [--runs 5] [--slowruns 3]
// playable = stage drawn + debug API ready (window.__prism, canvas, no splash); heroVisible = engine.heroHidden false after that.
import { createRequire } from 'node:module'
import http from 'node:http'
import { readFileSync, existsSync, statSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, extname } from 'node:path'
const require = createRequire('C:/Users/konst/Documents/__p/volt-flicker/package.json')
const { chromium } = require('playwright-core')
const a = process.argv.slice(2); const val = (n, d) => (a.includes(`--${n}`) ? a[a.indexOf(`--${n}`) + 1] : d)
const DIRS = { old: a[0], new: a[1] }, OUT = a[2], runs = +val('runs', 5), slowRuns = +val('slowruns', 3)
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.wasm': 'application/wasm' }
const servers = {}
for (const b of ['old', 'new']) {
  servers[b] = http.createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = join(DIRS[b], p); if (!existsSync(f) || statSync(f).isDirectory()) { res.statusCode = 404; return res.end() } res.setHeader('content-type', MIME[extname(f)] || 'application/octet-stream'); res.end(readFileSync(f)) })
  await new Promise((r) => servers[b].listen(0, '127.0.0.1', r))
}
const url = (b) => `http://127.0.0.1:${servers[b].address().port}/`
const results = []
async function one(build, slow) {
  const ud = mkdtempSync(join(tmpdir(), 'ptld-'))
  const ctx = await chromium.launchPersistentContext(ud, { channel: 'chrome', headless: false, locale: 'en-US', viewport: { width: 1280, height: 720 }, args: ['--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] })
  try {
    const page = ctx.pages()[0] ?? (await ctx.newPage())
    const cdp = await ctx.newCDPSession(page)
    if (slow) { await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }); await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: 500 * 1024, uploadThroughput: 500 * 1024 }) }
    const errs = []; page.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)))
    let bytes = 0; page.on('response', async (r) => { try { const b = r.headers()['content-length']; if (b) bytes += +b } catch {} })
    const t0 = Date.now()
    await page.goto(url(build), { waitUntil: 'commit' })
    const title = await page.title().catch(() => '')
    await page.waitForFunction(() => window.__prism && document.querySelector('.volt-canvas') && !document.querySelector('.splash-backdrop') , null, { timeout: 120000, polling: 25 })
    const playable = Date.now() - t0
    await page.waitForFunction(() => !window.__prism.engine.heroHidden && !window.__prism.engine.held, null, { timeout: 30000, polling: 25 })
    const hero = Date.now() - t0
    const t = await page.title()
    results.push({ build, slow, playableMs: playable, heroMs: hero, title: t, bytes, errs })
    console.log(build, slow ? 'slow' : 'fast', 'playable', playable, 'hero', hero, t, errs.length ? errs[0] : '')
  } catch (e) { console.log('FAIL', build, slow, String(e.message).slice(0, 140)); results.push({ build, slow, error: String(e.message).slice(0, 140) }) }
  finally { await ctx.close().catch(() => {}); try { rmSync(ud, { recursive: true, force: true }) } catch {} }
}
for (let i = 0; i < runs; i++) for (const b of (i % 2 ? ['new', 'old'] : ['old', 'new'])) await one(b, false)
for (let i = 0; i < slowRuns; i++) for (const b of (i % 2 ? ['new', 'old'] : ['old', 'new'])) await one(b, true)
writeFileSync(OUT, JSON.stringify(results, null, 1))
for (const s of Object.values(servers)) s.close()
process.exit(0)
