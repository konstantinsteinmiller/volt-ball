// Builds tools/perf/out/report.html from the lab's JSON results, and serves nothing: open the file.
//   node tools/perf/report.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const out = join(here, 'out')
const load = (f) => (existsSync(join(out, f)) ? JSON.parse(readFileSync(join(out, f), 'utf8')) : null)
const A1 = load('ablate-aa1.json')
const A0 = load('ablate-aa0.json')
const TL = load('timeline.json')
const LOWB = load('low-boot.json')
const MIDB = load('mid-boot.json')
const POKI = load('poki-probe.json')
const MEDIAN = (a) => { const b = [...a].sort((x, y) => x - y); const n = b.length; return n ? (n % 2 ? b[(n - 1) >> 1] : (b[n / 2 - 1] + b[n / 2]) / 2) : 0 }
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])

/** Per variant: median frame time over its reps, and the median of the baselines measured right next to it (interleaved). */
const rows = (R) => {
  const by = {}
  R.results.forEach((r, i) => {
    ;(by[r.id] ??= { id: r.id, label: r.label, ms: [], gpu: [], render: [], near: [] }).ms.push(r.report.frame.p50)
    by[r.id].gpu.push(r.report.gpu.p50)
    by[r.id].render.push(r.report.render.p50)
    // the baseline run just before this one
    const prev = R.results[i - 1]
    if (r.id !== 'base' && prev && prev.id === 'base') by[r.id].near.push(prev.report.frame.p50)
  })
  return Object.values(by).map((v) => ({ ...v, msM: MEDIAN(v.ms), nearM: MEDIAN(v.near), gpuM: MEDIAN(v.gpu), renderM: MEDIAN(v.render) }))
}

const bars = (list, base, unit = 'ms') => {
  const max = Math.max(...list.map((r) => Math.max(r.msM, r.nearM || 0)), 1)
  return list.map((r) => {
    const ref = r.id === 'base' ? r.msM : r.nearM || base
    const d = ref ? ((r.msM - ref) / ref) * 100 : 0
    const w = (r.msM / max) * 100, wr = ((ref || 0) / max) * 100
    const cls = r.id === 'base' ? 'base' : d < -5 ? 'win' : d > 5 ? 'bad' : 'flat'
    return `<div class="row ${cls}"><div class="lab">${esc(r.label)}</div><div class="track"><i class="ref" style="width:${wr}%"></i><b style="width:${w}%"></b></div><div class="num">${r.msM.toFixed(0)} ${unit}${r.id === 'base' ? '' : `<small>${d > 0 ? '+' : ''}${d.toFixed(0)}%</small>`}</div></div>`
  }).join('')
}

const section = (R, title, note) => {
  if (!R) return ''
  const list = rows(R)
  const base = MEDIAN(list.find((r) => r.id === 'base')?.ms ?? [0])
  const b = R.results.find((r) => r.id === 'base')?.report
  const info = R.info
  const phases = b ? ['tweens', 'dice', 'world', 'camera', 'hud', 'render', 'gpu'].map((p) => [p, b[p].p50]) : []
  const pmax = Math.max(...phases.map((p) => p[1]), 1)
  return `<section><h2>${esc(title)}</h2><p class="note">${note}</p>
  <p class="env">${esc(info.renderer)} · canvas ${info.canvas} (css ${info.css}, dpr ${info.dpr}) · view ${R.view} · CPU throttle ${R.throttle}× · ${R.secs} s per sample</p>
  <h3>What each cost is worth <small>(frame time, lower is better; the pale bar is the baseline measured right before)</small></h3>
  <div class="chart">${bars(list.filter((r) => !r.id.startsWith('tier-')), base)}</div>
  <h3>The quality tiers <small>(the new weaker-device versions, measured on their own)</small></h3>
  <div class="chart">${bars([list.find((r) => r.id === 'base'), ...list.filter((r) => r.id.startsWith('tier-'))].filter(Boolean), base)}</div>
  <h3>Where the time of one frame goes (as shipped) <small>ms, median</small></h3>
  <div class="chart">${phases.map(([p, v]) => `<div class="row"><div class="lab">${p === 'gpu' ? 'gpu — raster wait (software rasteriser here)' : p === 'render' ? 'render — draw-call encoding (CPU)' : p === 'hud' ? 'hud — the director / store callback' : p === 'world' ? 'world — torches, dust, sprites, shrines' : p === 'dice' ? 'dice — pose + shadow blobs' : p}</div><div class="track"><b style="width:${(v / pmax) * 100}%"></b></div><div class="num">${v.toFixed(1)} ms</div></div>`).join('')}</div>
  </section>`
}

const baseMs = (R) => (R ? MEDIAN(R.results.filter((r) => r.id === 'base').map((r) => r.report.frame.p50)) : 0)
const tierRows = [
  ['High (as shipped): full look, 1.5x supersampling, 4x multisampling, five lights', baseMs(A1)],
  ['Mid: native pixel ratio, no multisampling, two lights (no rim, no torch lights), half the effects', baseMs(MIDB)],
  ['Low: native pixel ratio, no multisampling, NO lights (unlit), no halos / dust / floor plane', baseMs(LOWB)]
].filter((r) => r[1] > 0)
const tiers = tierRows.length ? `<section><h2>The three tiers, each as a device boots into it</h2><p class="note">Same machine, same scene, software rasteriser. A device with no GPU is detected at boot and starts on Low; a known weak GPU starts on Mid; the 25 fps watchdog moves a table down from wherever it started.</p><div class="chart">${tierRows.map(([l, v], i) => `<div class="row ${i === 0 ? 'base' : 'win'}"><div class="lab">${esc(l)}</div><div class="track"><b style="width:${(v / tierRows[0][1]) * 100}%"></b></div><div class="num">${v.toFixed(0)} ms<small>${(1000 / v).toFixed(0)} fps</small></div></div>`).join('')}</div></section>` : ''
const timeline = TL ? `<section><h2>The first seconds</h2><p class="note">Frame time from the first frame after load, in 1 s buckets: the worst frame and the shader programs compiled by then.</p><div class="chart">${TL.buckets.map((b) => `<div class="row"><div class="lab">${b.t} s · ${b.programs} programs</div><div class="track"><b style="width:${Math.min(100, (b.worst / TL.max) * 100)}%"></b></div><div class="num">${b.worst} ms</div></div>`).join('')}</div></section>` : ''
const poki = POKI ? `<section><h2>Poki recorder on top</h2><p class="note">${POKI.note}</p></section>` : ''

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Frame cost report</title>
<style>
:root{--bg:#0d1b2a;--card:#14283c;--edge:#2b4766;--ink:#f6efd8;--dim:#9fb3c8;--gold:#f5c542;--green:#4ade80;--red:#ff6a4a;color-scheme:dark}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,sans-serif;padding:24px 16px 80px}
main{max-width:980px;margin:0 auto}h1{margin:0 0 6px;font-size:28px}h2{color:var(--gold);margin:0 0 4px}h3{font-size:15px;margin:20px 0 8px}h3 small{color:var(--dim);font-weight:400}
section{background:var(--card);border:1px solid var(--edge);border-radius:16px;padding:18px;margin:0 0 22px}.note,.env,.lead{color:var(--dim);margin:2px 0 6px}.env{font-size:13px}
.row{display:grid;grid-template-columns:minmax(160px,330px) 1fr 110px;gap:10px;align-items:center;padding:3px 0}.lab{font-size:14px}
.track{position:relative;height:18px;background:#0b1a2a;border-radius:9px;overflow:hidden}.track b{position:absolute;inset:0 auto 0 0;background:#5aa0e0;border-radius:9px}.track i.ref{position:absolute;inset:0 auto 0 0;background:#2d4a6a;border-radius:9px}
.win .track b{background:var(--green)}.bad .track b{background:var(--red)}.flat .track b{background:#8a97a8}.base .track b{background:var(--gold)}.track b{z-index:1}
.num{font-variant-numeric:tabular-nums;text-align:right;font-size:14px}.num small{display:block;color:var(--dim)}.win .num small{color:var(--green)}.bad .num small{color:var(--red)}
table{border-collapse:collapse;width:100%;font-size:14px}td,th{border-bottom:1px solid var(--edge);padding:6px 8px;text-align:left;vertical-align:top}th{color:var(--dim);font-weight:600}
code{background:#0b1a2a;padding:1px 5px;border-radius:5px}
@media(max-width:640px){.row{grid-template-columns:1fr 90px}.track{grid-column:1/-1;order:3}}
</style></head><body><main>
<h1>Frame cost report</h1>
<p class="lead">Measured on a software rasteriser (a device with no usable GPU), the harshest stand-in for the 1–3 fps Poki playtesters. Generated ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC.</p>
${section(A1, 'Full look, multisampling on (what a Chromebook-class GPU starts with)', 'The table as it shipped (0.3.4): supersampled pixel ratio, 4× multisampling, five lights, tone mapping, glow sprites. Each row switches ONE cost off at runtime and is compared with the baseline run right before it.')}
${A0 ? section(A0, 'Multisampling off at boot (the tiers below mid start this way)', 'The same table created without multisampling (it can only be chosen when the context is made): the lights, tone mapping and pixel ratio again.') : ''}
${tiers}${timeline}${poki}
<section><h2>What this says</h2>
<table>
<tr><th>Finding</th><th>Evidence</th></tr>
<tr><td><b>The whole problem is raster, not JavaScript.</b></td><td>Per frame: tweens 0.1 ms, dice 0.1, world 0.1, camera 0.1, HUD callback 0, draw-call encoding ~3 ms, then 190–230 ms waiting for the rasteriser. With the 3D world hidden the same page runs at 60 fps: the HUD (DOM) is free, the 3D is not.</td></tr>
<tr><td><b>Pixels are the biggest lever.</b></td><td>The high tier draws at pixel ratio 1.875 on a 1.25 display (supersampling) plus 4× multisampling. Native ratio: 233 → 83 ms (−67 %). Multisampling off: 233 → 200 ms (−14 %).</td></tr>
<tr><td><b>The 3D lights are the second.</b></td><td>Five lights (three directional, one hemisphere, up to two point) on standard (PBR) materials: all lights out → 233 → 133 ms (−43 %); 200 → 100 ms (−50 %) without multisampling.</td></tr>
<tr><td><b>The first seconds are shader links.</b></td><td>Three frames of 1.1–1.5 s each in the first 4 s (render p95 1378 ms; long tasks 1515 / 1426 / 1140 ms), then 4–5 fps. A device that is slow to raster AND slow to link is what "1–3 fps for 20+ seconds" looks like. Pre-compiling did not help on the software rasteriser (see perf-todo.md, item 3).</td></tr>
<tr><td><b>Not worth touching.</b></td><td>Halo sprites, die shadow blobs, tone mapping, die outlines, and every HUD shadow / filter / animation: each within ±7 % (noise).</td></tr>
<tr><td><b>New: three tiers + a frame-rate watchdog.</b></td><td>high 233 ms (4.3 fps) → mid ~67 ms (15 fps) → low ~33 ms (30 fps) on the same machine, same scene, each booted into. Under 25 fps the table drops a tier; under 10 fps it goes straight to low, which removes <b>every</b> 3D light (unlit materials with the sun baked into the vertices). The tier is remembered per device, and weak GPUs (Mali, old Adreno, PowerVR, Intel HD) start on mid.</td></tr>
</table>
<p class="note">Limits: a software rasteriser is a proxy for a device with no GPU, not for a Mali-G52. Absolute fps will differ on a Chromebook; the ranking of costs (pixels, lights) is what carries over. Claims about real GPUs stay "desktop-proxy-only" until a real device confirms them. The Poki recorder's own cost is not in these numbers (see perf-todo.md, item 4).</p>
</section>
</main></body></html>`
writeFileSync(join(out, 'report.html'), html)
console.log('wrote', join(out, 'report.html'))
