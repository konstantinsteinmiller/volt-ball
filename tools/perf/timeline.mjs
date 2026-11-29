// The first seconds after load: worst frame per second and the shader programs compiled so far (a slow compile shows as a run of long frames).
//   node tools/perf/timeline.mjs [--q tier=high&aa=1&watch=0] [--view 1366x768@1.25] [--secs 40]
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url))
const require = createRequire(join(resolve(here, '..', '..'), 'package.json'))
const { chromium } = require('playwright-core')
const args = process.argv.slice(2)
const val = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d)
const [vw, vh, dpr] = val('view', '1366x768@1.25').split(/[x@]/).map(Number)
const secs = Number(val('secs', 40))
mkdirSync(join(here, 'out'), { recursive: true })
const browser = await chromium.launchPersistentContext(join(tmpdir(), 'perf-tl-' + Date.now()), {
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, viewport: { width: vw, height: vh }, deviceScaleFactor: dpr,
  args: ['--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
})
const page = browser.pages()[0]
await page.goto(`http://127.0.0.1:5791/?perf=1&${val('q', 'tier=high&aa=1&watch=0')}`)
await page.waitForFunction(() => window.__tof?.duel?.step === 'throw', null, { timeout: 240000 })
await page.evaluate(() => window.__tof.director.throwPressed())
await page.waitForTimeout(secs * 1000)
const tl = await page.evaluate(() => window.__perf.timeline())
const buckets = []
for (const [t, dt, prog] of tl) {
  const k = Math.floor(t / 1000)
  const b = (buckets[k] ??= { t: k, worst: 0, programs: 0, frames: 0 })
  b.worst = Math.max(b.worst, dt); b.programs = prog; b.frames++
}
const list = buckets.filter(Boolean)
const max = Math.max(...list.map((b) => b.worst), 1)
writeFileSync(join(here, 'out', 'timeline.json'), JSON.stringify({ buckets: list, max }, null, 2))
console.log(list.map((b) => `${b.t}s worst ${b.worst}ms frames ${b.frames} programs ${b.programs}`).join('\n'))
await browser.close()
try { rmSync(join(tmpdir()), { recursive: false, force: false }) } catch {}
