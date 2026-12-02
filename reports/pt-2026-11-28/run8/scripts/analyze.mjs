// run8: medians of the timing runs. node analyze.mjs <fps-ab.json> <load.json>
import { readFileSync, existsSync } from 'node:fs'
const [fpsF, loadF] = process.argv.slice(2)
const med = (a) => { const s = a.filter((x) => x != null && !Number.isNaN(x)).sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null }
const r1 = (x) => (x == null ? '-' : Math.round(x * 10) / 10)
if (existsSync(fpsF)) {
  const rows = JSON.parse(readFileSync(fpsF, 'utf8')).filter((r) => !r.error)
  const conds = [...new Set(rows.map((r) => r.cond))], profs = [...new Set(rows.map((r) => r.prof))], ids = [...new Set(rows.map((r) => r.id))]
  for (const c of conds) for (const p of profs) {
    const line = []; const all = { old: [], new: [] }, calls = { old: [], new: [] }, wins = { new: 0, old: 0 }
    for (const id of ids) {
      const o = rows.filter((r) => r.cond === c && r.prof === p && r.id === id && r.build === 'old'), n = rows.filter((r) => r.cond === c && r.prof === p && r.id === id && r.build === 'new')
      if (!o.length || !n.length) continue
      const mo = med(o.map((r) => r.avg)), mn = med(n.map((r) => r.avg)), co = med(o.map((r) => r.calls)), cn = med(n.map((r) => r.calls))
      const po = med(o.map((r) => r.p95)), pn = med(n.map((r) => r.p95))
      all.old.push(mo); all.new.push(mn); calls.old.push(co); calls.new.push(cn); if (mn < mo) wins.new++; else wins.old++
      const rng = (a) => `${r1(Math.min(...a.map((r) => r.avg)))}-${r1(Math.max(...a.map((r) => r.avg)))}`
      line.push(`id${id}: avg ${r1(mo)} -> ${r1(mn)} ms (p95 ${r1(po)} -> ${r1(pn)}; ranges old ${rng(o)} new ${rng(n)}; n=${o.length}/${n.length}) calls ${co} -> ${cn} (${Math.round((cn / co - 1) * 100)}%)`)
    }
    console.log(`== ${c} ${p}: mean of stage medians ${r1(all.old.reduce((a, b) => a + b, 0) / all.old.length)} -> ${r1(all.new.reduce((a, b) => a + b, 0) / all.new.length)} ms; stages faster in new ${wins.new}/${wins.new + wins.old}`)
    for (const l of line) console.log('  ' + l)
  }
}
if (existsSync(loadF)) {
  const rows = JSON.parse(readFileSync(loadF, 'utf8')).filter((r) => !r.error)
  for (const slow of [false, true]) for (const b of ['old', 'new']) {
    const x = rows.filter((r) => r.slow === slow && r.build === b)
    if (!x.length) continue
    console.log(`${slow ? 'slow' : 'fast'} ${b}: playable med ${med(x.map((r) => r.playableMs))} [${x.map((r) => r.playableMs).join(',')}] hero med ${med(x.map((r) => r.heroMs))} [${x.map((r) => r.heroMs).join(',')}] hero-playable med ${med(x.map((r) => r.heroMs - r.playableMs))} images med ${med(x.map((r) => r.imagesBeforePlayable))} [${x.map((r) => r.imagesBeforePlayable).join(',')}] imgKB med ${Math.round(med(x.map((r) => r.imageBytesBeforePlayable)) / 1024)}`)
  }
  console.log('errors', rows.filter((r) => r.errs?.length).length, 'failed', JSON.parse(readFileSync(loadF, 'utf8')).filter((r) => r.error).length)
}
