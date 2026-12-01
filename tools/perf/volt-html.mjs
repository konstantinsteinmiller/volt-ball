// Builds tools/perf/out/volt-report.html from the probe runs listed in RUNS (roadmap #perf-2).  node tools/perf/volt-html.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
const dir = new URL('./out/', import.meta.url)
const RUNS = [
  ['volt-full.json', 'Before: full tier, bloom on (phone 844x390 @3x, CPU 4x)'],
  ['volt-variants.json', 'One cost off at a time (bloom / lite / lite + 2x)'],
  ['volt-after1.json', 'After: bloom off on touch devices, one tuft shading per ring'],
  ['volt-dpr1.json', 'Same stage at 1x pixels (shows the fill-rate limit)'],
  ['volt-bd.json', 'Backdrop drawn vs skipped (the "background canvas" idea)']
]
const med = (v) => [...v].sort((a, b) => a - b)[v.length >> 1]
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])
let body = ''
for (const [file, title] of RUNS) {
  if (!existsSync(new URL(file, dir))) continue
  const { results, throttle, view } = JSON.parse(readFileSync(new URL(file, dir), 'utf8'))
  const g = new Map()
  for (const r of results) { const k = `${r.variant} · stage ${r.level}`; (g.get(k) || g.set(k, []).get(k)).push(r) }
  body += `<h2>${esc(title)}</h2><p class=m>${view.join(' × ').replace(/ × (\d+)$/, ' @$1x')}, CPU throttle ${throttle}x, ${results.length} runs</p><table><tr><th>variant · stage<th>fps<th>JS ms/frame<th>biggest sections (ms per frame at ${throttle}x)`
  for (const [k, rs] of g) {
    const secs = [...new Set(rs.flatMap((r) => Object.keys(r.per)))].map((s) => [s, med(rs.map((r) => r.per[s] ?? 0))]).sort((a, b) => b[1] - a[1]).slice(0, 6)
    body += `<tr><td>${esc(k)}<td>${med(rs.map((r) => r.fps))}<td>${med(rs.map((r) => r.jsMs)).toFixed(1)}<td>${secs.map(([s, v]) => `${esc(s.replace('draw', ''))} ${v.toFixed(1)}`).join(' · ')}`
  }
  body += '</table>'
}
const html = `<!doctype html><meta charset=utf-8><title>Volt Ball frame cost</title><style>body{font:15px system-ui;background:#10162a;color:#e8ecf8;max-width:1000px;margin:2rem auto;padding:0 1rem}h1,h2{color:#ffd23a}table{border-collapse:collapse;width:100%;margin:.5rem 0 1.5rem}td,th{border:1px solid #2c3658;padding:.4rem .6rem;text-align:left;vertical-align:top}th{background:#1b2444}.m{color:#9aa6c8}.box{background:#1b2444;border-left:4px solid #ffd23a;padding:.6rem 1rem;margin:1rem 0}</style>
<h1>Volt Ball: where a frame goes (#perf-2)</h1>
<div class=box><b>Finding.</b> On a throttled phone the game is <b>fill-rate bound</b>, not script bound: the same busiest stage runs at ~39 fps with 1x canvas pixels and ~16 fps at 3x, while script time barely changes. Script is 17-33 ms of a 50 ms frame; the rest is the GPU filling 2532x1170 pixels. Cutting full-screen passes and pixel count is what moves fps; cutting small draws is not.</div>
<div class=box><b>Shipped.</b> (1) The full-screen bloom (blur + additive copy) no longer runs on touch devices: stage 11 went 14 to ~20 fps. (2) The ball's 30 tuft gradients per frame became one per ring: player draw 6.6 to 4.5 ms (stage 4), 9.9 to 7.8 ms (stage 11). (3) The probe: <code>node tools/perf/volt-probe.mjs --levels 3,10 --reps 3 --variant base,nobloom,lite</code> then <code>node tools/perf/volt-report.mjs</code>.</div>
<div class=box><b>Tested and not worth it.</b> Skipping the backdrop's three full-screen fills (what a background canvas would save) changed nothing beyond run noise, so it is not built. Hiding the whole HUD: +1 fps. Disabling CSS animations and filters: +3 fps.</div>
<div class=box><b>Options that cut features (not done, your call).</b> Cap the canvas at 2x on every phone (-44% pixels, but it overrides your low-res rule); thin the particles on medium phones; skip the halo gradient and arc bolts on the ball below a tier; fewer tufts (32 to 16). Run-to-run noise on this machine is about 30%, so single numbers are indicative; the table uses the median of 3 runs.</div>
${body}`
writeFileSync(new URL('volt-report.html', dir), html)
console.log('written', new URL('volt-report.html', dir).pathname)
