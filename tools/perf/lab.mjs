// Frame-cost lab: runs the duel on a software rasteriser (a device with no usable GPU), switches one cost off at a time and records what each
// is worth. Variants are interleaved with a baseline so drift shows. Output: tools/perf/out/results.json (then `node tools/perf/report.mjs`).
//   node tools/perf/lab.mjs [--url http://127.0.0.1:5791/] [--view 1366x768@1.25] [--throttle 1] [--secs 6] [--reps 2] [--state lock|resolve]
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..', '..')
const require = createRequire(join(root, 'package.json'))
const { chromium } = require('playwright-core')
const args = process.argv.slice(2)
const val = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d)
const URL = val('url', 'http://127.0.0.1:5791/') + '?perf=1' + (val('q', '') ? '&' + val('q', '') : '')
const [vw, vh, dpr] = val('view', '1366x768@1.25').split(/[x@]/).map(Number)
const throttle = Number(val('throttle', 1))
const secs = Number(val('secs', 6))
const reps = Number(val('reps', 2))
const state = val('state', 'lock')
const outFile = val('out', join(here, 'out', `results-${state}-${vw}x${vh}-t${throttle}.json`))
mkdirSync(dirname(outFile), { recursive: true })

const CSS_OFF = '.hud *, .hud *::before, .hud *::after { box-shadow:none!important; filter:none!important; backdrop-filter:none!important; animation:none!important; text-shadow:none!important; transition:none!important }'
const ALL = [
  { id: 'base', label: 'As shipped' },
  { id: 'lights', label: 'No 3D lights (all five)', stage: ['lights'] },
  { id: 'sprites', label: 'No halo / glow sprites', stage: ['sprites'] },
  { id: 'outlines', label: 'No die outline shells', stage: ['outlines'] },
  { id: 'blobs', label: 'No die shadow blobs', stage: ['blobs'] },
  { id: 'tonemap', label: 'No tone mapping', stage: ['tonemap'] },
  { id: 'dpr1', label: 'Pixel ratio 1 (no supersampling)', stage: ['dpr1'] },
  { id: 'dprHalf', label: 'Pixel ratio 0.5', stage: ['dprHalf'] },
  { id: 'hudcss', label: 'HUD without shadows / filters / animations', css: CSS_OFF },
  { id: 'hudhide', label: 'HUD hidden', css: '.hud{visibility:hidden!important}' },
  { id: 'world', label: 'Whole 3D world hidden (HUD + empty canvas)', stage: ['world'] },
  { id: 'floor', label: 'Floor plane off (cleared to its colour instead)', stage: ['floor'] },
  { id: 'fog', label: 'Fog off', stage: ['fog'] },
  { id: 'torus', label: 'Torus meshes hidden (rings of the stands and shrines)', stage: ['geo:TorusGeometry'] },
  { id: 'cylinders', label: 'Cylinder meshes hidden (pillars, tokens, bowls)', stage: ['geo:CylinderGeometry'] },
  { id: 'boxes', label: 'Box meshes hidden (slab, stands)', stage: ['geo:BoxGeometry'] },
  { id: 'tier-mid', label: 'Tier mid (native ratio, no point lights, fewer sprites)', tier: 'mid', once: true },
  { id: 'tier-low', label: 'Tier low (no 3D lights at all, unlit materials, no halos)', tier: 'low', once: true },
  { id: 'all', label: 'Lights + sprites + outlines + blobs + supersampling + HUD effects off', stage: ['lights', 'sprites', 'outlines', 'blobs', 'dpr1'], css: CSS_OFF }
]

const only = val('only', '').split(',').filter(Boolean)
const VARIANTS = ALL.filter((v) => v.id === 'base' || !only.length || only.includes(v.id))
const profile = join(tmpdir(), 'perf-lab-' + Date.now())
const browser = await chromium.launchPersistentContext(profile, {
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  viewport: { width: vw, height: vh }, deviceScaleFactor: dpr,
  args: ['--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
})
const page = browser.pages()[0] || (await browser.newPage())
page.on('pageerror', (e) => console.log('PAGEERR', e.message))
const cdp = await browser.newCDPSession(page)
if (throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle })
await page.goto(URL)
const ev = (f, a) => page.evaluate(f, a)
const until = async (cond, ms = 240000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(cond)) return true; await page.waitForTimeout(250) } return false }
if (!(await until(() => window.__tof?.duel?.step === 'throw'))) throw new Error('never reached the throw step')
await ev(() => window.__tof.director.throwPressed())
if (!(await until(() => window.__tof.duel.step === 'lock'))) throw new Error('never reached the lock step')
const info = await ev(() => {
  const gl = document.createElement('canvas').getContext('webgl')
  const ext = gl.getExtension('WEBGL_debug_renderer_info')
  const cv = document.querySelector('canvas.table')
  return { renderer: gl.getParameter(ext.UNMASKED_RENDERER_WEBGL), canvas: `${cv.width}x${cv.height}`, css: `${cv.clientWidth}x${cv.clientHeight}`, dpr: devicePixelRatio, tier: window.__tof.stage.lowTier ? 'low' : 'high' }
})
console.log('env', JSON.stringify(info), 'throttle', throttle)
if (state === 'resolve') {
  // keep everything, seal nothing: the longest FX-heavy stretch of a round is the resolve; loop it by replaying rounds is not possible,
  // so the lab samples the table while a round resolves (see `sample`)
}

const apply = async (v, on) => {
  if (v.tier) { if (on) await ev((t) => window.__tof.stage.setTier(t, 'set'), v.tier); return }
  await ev(({ v, on }) => {
    for (const k of v.stage ?? []) window.__tof.stage.lab(k, on)
    let st = document.getElementById('perf-css')
    if (v.css) {
      if (!st) { st = document.createElement('style'); st.id = 'perf-css'; document.head.appendChild(st) }
      st.textContent = on ? v.css : ''
    }
  }, { v, on })
}
const sample = async () => {
  await ev(() => window.__perf.reset())
  await page.waitForTimeout(secs * 1000)
  return ev(() => window.__perf.report())
}
const results = []
const order = []
for (let r = 0; r < reps; r++) for (const v of VARIANTS) { if (v.once) continue; if (v.id !== 'base') order.push({ v: VARIANTS[0], rep: r }); order.push({ v, rep: r }) }
order.push({ v: VARIANTS[0], rep: reps })
// the tiers only go down: measured last, one after the other, each against the full look just before
for (const v of VARIANTS) if (v.once) for (let r = 0; r < reps; r++) order.push({ v, rep: r })
for (const { v, rep } of order) {
  await apply(v, true)
  await page.waitForTimeout(1500)
  const rep_ = await sample()
  await apply(v, false)
  const f = rep_._frames
  console.log(`${v.id.padEnd(9)} r${rep} fps ${String(f.fps).padStart(5)}  frame p50 ${String(rep_.frame.p50).padStart(7)} p95 ${String(rep_.frame.p95).padStart(7)}  render ${rep_.render.p50}  gpu ${rep_.gpu.p50}  hud ${rep_.hud.p50}  world ${rep_.world.p50}  calls ${f.calls}`)
  results.push({ id: v.id, label: v.label, rep, report: rep_ })
}
writeFileSync(outFile, JSON.stringify({ at: new Date().toISOString(), info, throttle, state, view: `${vw}x${vh}@${dpr}`, secs, results }, null, 2))
console.log('wrote', outFile)
await browser.close()
try { rmSync(profile, { recursive: true, force: true }) } catch {}
