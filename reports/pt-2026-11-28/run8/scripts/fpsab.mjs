// run8 A/B frame time: the previous pass's build (580b9f4) against the current tree, both PRODUCTION builds on static servers,
// alternating builds (order swapped each round), private headless Chrome, muted, ?lite=0 (full tier forced on both).
//   node fpsab.mjs <oldDist> <newDist> <out.json> [--rounds 5] [--ids 1,4,8,12] [--conds cpu4,fast,swgpu] [--profiles desktop,phone]
// Stages are matched by level id (the run's order changed: stage 1 was split in three). Per stage: 3 s settle, then 4 s of
// running left and right, every frame's time recorded; canvas calls per frame counted (a load-proof cost measure).
import { serveDist, launch, waitPlayable, sleep } from './lib.mjs'
import { writeFileSync } from 'node:fs'
const a = process.argv.slice(2)
const val = (n, d) => (a.includes(`--${n}`) ? a[a.indexOf(`--${n}`) + 1] : d)
const [oldDist, newDist, OUT] = a
const rounds = +val('rounds', 5), ids = val('ids', '1,4,8,12').split(',').map(Number), conds = val('conds', 'cpu4,fast,swgpu').split(','), profs = val('profiles', 'desktop,phone').split(',')
const roundsFor = (c) => (c === 'cpu4' ? rounds : Math.min(rounds, +val('minor', 3)))
const COND = { fast: { cpu: 1 }, cpu4: { cpu: 4 }, swgpu: { cpu: 1, swgpu: true } }
const srv = { old: await serveDist(oldDist), new: await serveDist(newDist) }
const results = []
async function one(build, prof, cond, round) {
  const b = await launch(prof, { swgpu: !!COND[cond].swgpu }) // boot unthrottled (a 4x boot took ~3 min headless); the throttle goes on before the stages
  try {
    const { page } = b
    await page.addInitScript(() => {
      const proto = CanvasRenderingContext2D.prototype, calls = (window.__calls = {})
      for (const n of ['fill', 'stroke', 'fillRect', 'strokeRect', 'clearRect', 'drawImage', 'createRadialGradient', 'createLinearGradient', 'createPattern', 'beginPath', 'arc', 'save', 'fillText', 'clip']) { const f = proto[n]; proto[n] = function (...x) { calls[n] = (calls[n] || 0) + 1; return f.apply(this, x) } }
    })
    await page.goto(srv[build].url + '?lite=0')
    if ((await page.title()) !== 'Volt Ball') throw new Error('wrong app')
    await waitPlayable(page)
    await page.waitForFunction(() => !window.__prism.engine.heroHidden && !window.__prism.engine.held, null, { timeout: 30000 })
    // play index of each stage id in each build (read once from the builds: 580b9f4 has 13 stages, the current tree 15)
    const map = build === 'old' ? { 1: 0, 4: 3, 8: 8, 12: 12, 2: 1 } : { 1: 0, 4: 5, 8: 10, 12: 14, 2: 3, 14: 1, 15: 2 }
    if (COND[cond].cpu > 1) await b.cdp.send('Emulation.setCPUThrottlingRate', { rate: COND[cond].cpu })
    for (const id of ids) {
      const idx = map[id]; if (idx == null) continue
      await page.evaluate((l) => { const p = window.__prism; p.loadLevel(l); p.skipIntro?.(); p.engine.tut?.retire?.(); p.engine.tips?.retire?.(); p.setVolt(9999) }, idx)
      await sleep(3000)
      const r = await page.evaluate(async (secs) => {
        const p = window.__prism
        for (const k in window.__calls) delete window.__calls[k]
        const times = []; let frames = 0, last = performance.now(); const stop = last + secs * 1000
        p.setMove(1)
        await new Promise((res) => { const f = (t) => { times.push(t - last); frames++; last = t; if (t > stop) res(); else { if (times.length % 90 === 0) p.setMove(-p.engine.uiMove || 1); requestAnimationFrame(f) } }; requestAnimationFrame(f) })
        p.setMove(0)
        let ct = 0; for (const k in window.__calls) ct += window.__calls[k] / frames
        const t = times.slice(5).sort((x, y) => x - y)
        return { avg: +(t.reduce((x, y) => x + y, 0) / t.length).toFixed(2), med: +t[t.length >> 1].toFixed(2), p95: +t[(t.length * 0.95) | 0].toFixed(2), frames, calls: Math.round(ct), lite: !!p.tuning?.lite }
      }, 4)
      results.push({ round, cond, prof, build, id, idx, ...r, errs: b.errs.slice(0, 3) })
      console.log(new Date().toISOString().slice(11, 19), `r${round} ${cond} ${prof} ${build} id${id}: avg ${r.avg} med ${r.med} p95 ${r.p95} calls ${r.calls}${b.errs.length ? ' ERR ' + b.errs[0] : ''}`)
    }
  } catch (e) { console.log('FAIL', build, prof, cond, String(e.message).slice(0, 160)); results.push({ round, cond, prof, build, error: String(e.message).slice(0, 160) }) }
  finally { await b.close() }
}
for (const cond of conds) for (let round = 0; round < roundsFor(cond); round++) for (const prof of profs) {
  for (const build of round % 2 ? ['new', 'old'] : ['old', 'new']) await one(build, prof, cond, round)
  writeFileSync(OUT, JSON.stringify(results, null, 1))
}
await srv.old.close(); await srv.new.close()
console.log('done', results.length)
process.exit(0)
