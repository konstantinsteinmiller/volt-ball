import { readFileSync } from 'node:fs'
const f = JSON.parse(readFileSync('data/fit-tests.json')).data
const v = Object.fromEntries(JSON.parse(readFileSync('data/versions.json')).data.map((x) => [x.id, x.attributes.label.replace('Volt Ball ', '')]))
const bands = [[0, 30], [30, 60], [60, 120], [120, 180], [180, 240], [240, 300], [300, 360], [360, 480], [480, 600], [600, 900], [900, 1e9]]
for (const t of f.slice(0, 7)) {
  const a = t.attributes, d = a.durations.map(Number).sort((x, y) => x - y), n = d.length
  const mean = d.reduce((s, x) => s + x, 0) / n, cap = d.reduce((s, x) => s + Math.min(x, 1800), 0) / n
  const q = (p) => d[Math.floor(p * (n - 1))]
  const at = (s) => (100 * d.filter((x) => x >= s).length / n).toFixed(0)
  console.log(`${v[a.version_id]} ${a.device_category} ${new Date(a.created_at * 1000).toISOString().slice(0, 10)} n=${n} mean=${mean.toFixed(0)} eng=${a.engagement} cap30=${cap.toFixed(0)} med=${q(.5)} p75=${q(.75)} p90=${q(.9)} max=${d[n - 1]} | >=1m ${at(60)} 3m ${at(180)} 5m ${at(300)} 8m ${at(480)} 10m ${at(600)}`)
  console.log('   ' + bands.map(([lo, hi]) => `${lo}-${hi === 1e9 ? '+' : hi}:${d.filter((x) => x >= lo && x < hi).length}`).join(' '))
  // spike check 280-320 in 10 s bins
  const bins = {}; for (const x of d) if (x >= 240 && x < 360) { const b = Math.floor(x / 10) * 10; bins[b] = (bins[b] || 0) + 1 }
  console.log('   240-360 by 10s: ' + JSON.stringify(bins))
}
