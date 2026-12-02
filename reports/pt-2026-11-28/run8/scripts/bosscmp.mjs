// run8: boss-bot cells, two runs side by side. node bosscmp.mjs <dirA> <dirB>
import { readFileSync, existsSync } from 'node:fs'
const [A, B] = process.argv.slice(2)
const load = (d) => ['gunner', 'diver', 'warden', 'overlord'].flatMap((b) => existsSync(`${d}/boss-${b}.json`) ? JSON.parse(readFileSync(`${d}/boss-${b}.json`, 'utf8')) : [])
const a = load(A), b = load(B)
const key = (r) => `${r.boss}|${r.pol}|${r.diff}`
const bm = new Map(b.map((r) => [key(r), r]))
const tot = {}
let moved = 0
for (const r of a) {
  const s = bm.get(key(r)); if (!s) continue
  const k = `${r.boss}|${r.pol}`; (tot[k] ||= [0, 0]); tot[k][0] += r.wins; tot[k][1] += s.wins
  if (r.wins !== s.wins) { moved++; console.log('cell', key(r), r.wins, '->', s.wins, 't', r.t, '->', s.t, 'deaths', r.deaths, '->', s.deaths) }
}
console.log('moved cells', moved, 'of', a.length)
const pols = {}
for (const [k, [x, y]] of Object.entries(tot)) { console.log(k.padEnd(24), x, '->', y); const p = k.split('|')[1]; (pols[p] ||= [0, 0]); pols[p][0] += x; pols[p][1] += y }
console.log(pols)
for (const d of ['challenger']) for (const boss of ['gunner', 'diver', 'warden', 'overlord']) { const best = (arr) => Math.max(...arr.filter((r) => r.boss === boss && r.diff === d).map((r) => r.wins)); console.log(d, boss, 'best', best(a), '->', best(b)) }
// median win times
for (const boss of ['gunner', 'diver', 'warden', 'overlord']) { const ts = (arr) => arr.filter((r) => r.boss === boss && r.t != null && r.diff !== 'challenger').map((r) => r.t).sort((x, y) => x - y); const m = (x) => x.length ? x[x.length >> 1] : null; console.log('median win t', boss, m(ts(a)), '->', m(ts(b))) }
