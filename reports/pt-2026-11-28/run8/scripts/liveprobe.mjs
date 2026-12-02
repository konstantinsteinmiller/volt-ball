// run8: the LIVE sharpness probe (canvas backing-store ratio over 20 s, CPU 4x) on both builds, phone 3x, landscape 3x, desktop 1x.
//   node liveprobe.mjs <oldDist> <newDist> <outDir>
import { serveDist } from './lib.mjs'
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
const [oldDist, newDist, out] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const PROBE = 'C:/Users/konst/.claude/skills/render-sharpness-guard/scripts/blur-probe.mjs'
const srv = { old: await serveDist(oldDist), new: await serveDist(newDist) }
const res = []
const run = (args) => new Promise((ok) => { const c = spawn(process.execPath, [PROBE, ...args], { stdio: ['ignore', 'pipe', 'pipe'] }); let s = ''; c.stdout.on('data', (d) => { s += d }); c.stderr.on('data', (d) => { s += d }); c.on('close', (code) => ok({ code, s })) })
for (const [vp, dpr] of [['390x844', 3], ['844x390', 3], ['1280x720', 1]]) for (const b of ['old', 'new']) {
  const dir = `${out}/live-${b}-${vp}`
  const r = await run(['live', srv[b].url + '?lite=0', '--viewport', vp, '--dpr', String(dpr), '--seconds', '20', '--throttle', '4', '--out', dir, '--project', 'C:/Users/konst/Documents/__p/volt-flicker'])
  const ratio = [...r.s.matchAll(/ratio[^\n]*/gi)].map((m) => m[0]).slice(0, 4)
  const overall = (/OVERALL[^\n]*/.exec(r.s) || [''])[0]
  res.push({ build: b, vp, dpr, code: r.code, ratio, overall, tail: r.s.trim().split('\n').slice(-18).join('\n') })
  console.log(b, vp, dpr, r.code, overall, ratio.join(' | '))
}
writeFileSync(`${out}/live.json`, JSON.stringify(res, null, 1))
await srv.old.close(); await srv.new.close()
process.exit(0)
