// run8: the sharpness probe (render-sharpness-guard blur-probe.mjs image) on every screenshot of this pass; verdict per image.
//   node blur-all.mjs <dir> <out.json> [--par 3]
import { readdirSync, writeFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { join } from 'node:path'
const [dir, out] = process.argv.slice(2)
const par = +(process.argv.includes('--par') ? process.argv[process.argv.indexOf('--par') + 1] : 3)
const PROBE = 'C:/Users/konst/.claude/skills/render-sharpness-guard/scripts/blur-probe.mjs'
const files = readdirSync(dir).filter((f) => f.endsWith('.png')).sort()
const res = {}
const run = (f) => new Promise((ok) => {
  const c = spawn(process.execPath, [PROBE, 'image', join(dir, f), '--project', 'C:/Users/konst/Documents/__p/volt-flicker'], { stdio: ['ignore', 'pipe', 'pipe'] })
  let s = ''; c.stdout.on('data', (d) => { s += d }); c.stderr.on('data', (d) => { s += d })
  c.on('close', (code) => {
    const regions = [...s.matchAll(/^\S+\s+acutance.*\b(SHARP|SOFT|BLURRY)\s*$/gm)].map((m) => m[1])
    const ov = (/OVERALL (SHARP|SOFT|BLURRY)/.exec(s) || [])[1] || 'UNKNOWN'
    const soft = regions.filter((v) => v !== 'SHARP').length
    const overall = ov + (soft ? ` (${soft} of ${regions.length} regions SOFT)` : '')
    const drop = +((/mean acutance drop ([\d.]+)/.exec(s) || [])[1] || 0)
    res[f] = { code, overall, ov, soft, regions: regions.length, drop, out: s.trim().split('\n').slice(-14).join('\n') }
    console.log(f, overall); ok()
  })
})
const queue = [...files]
await Promise.all(Array.from({ length: par }, async () => { while (queue.length) await run(queue.shift()) }))
writeFileSync(out, JSON.stringify(res, null, 1))
const tally = {}; for (const v of Object.values(res)) tally[v.ov] = (tally[v.ov] || 0) + 1
console.log(files.length, 'images', JSON.stringify(tally))
