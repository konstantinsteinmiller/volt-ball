// Summarises tools/perf/out/volt-probe.json (or --in file): per variant and stage the median fps and the mean ms per frame of every section.
//   node tools/perf/volt-report.mjs [--in file] [--top 8]
import { readFileSync } from 'node:fs'
const a = process.argv.slice(2), val = (n, d) => (a.includes(`--${n}`) ? a[a.indexOf(`--${n}`) + 1] : d)
const { results, throttle } = JSON.parse(readFileSync(val('in', new URL('./out/volt-probe.json', import.meta.url)), 'utf8'))
const med = (v) => [...v].sort((x, y) => x - y)[v.length >> 1]
const groups = new Map()
for (const r of results) { const k = `${r.variant} L${r.level}`; (groups.get(k) || groups.set(k, []).get(k)).push(r) }
console.log(`CPU throttle ${throttle}x`)
for (const [k, rs] of groups) {
  const secs = new Set(rs.flatMap((r) => Object.keys(r.per)))
  const mean = [...secs].map((s) => [s, med(rs.map((r) => r.per[s] ?? 0))]).sort((x, y) => y[1] - x[1])
  console.log(`${k}: ${med(rs.map((r) => r.fps))} fps (median of ${rs.length}), js ${med(rs.map((r) => r.jsMs)).toFixed(1)} ms | ` + mean.slice(0, Number(val('top', 8))).map(([s, v]) => `${s.replace('draw', '')} ${v.toFixed(2)}`).join(' | '))
}
