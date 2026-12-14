// node scripts/cmp.mjs [category-filter-regex]  — every label: count and % of reach/S01/first for 0.10.3 | 0.10.1 | 0.10.0 | 0.9.3
import { readFileSync } from 'node:fs'
const V = ['v0110', 'v1003', 'v1001', 'v1000']
const R = Object.fromEntries(V.map((t) => [t, JSON.parse(readFileSync(`data/labels-${t}.json`)).rows]))
const g = (t, c, a, l) => R[t].filter((r) => r.category === c && (a == null || r.action === a) && (l == null || r.label === l)).reduce((s, r) => s + r.gameplays, 0)
const N = Object.fromEntries(V.map((t) => [t, g(t, 'reach', 'S01', 'first')]))
const re = new RegExp(process.argv[2] || '.')
const keys = [...new Set(V.flatMap((t) => R[t].map((r) => `${r.category}|${r.action}|${r.label}`)))].filter((k) => re.test(k)).sort()
console.log('N(S01)', JSON.stringify(N))
for (const k of keys) { const [c, a, l] = k.split('|'); console.log(k.padEnd(36), V.map((t) => { const x = g(t, c, a, l); return `${String(x).padStart(5)} ${(100 * x / N[t]).toFixed(1).padStart(5)}%` }).join(' | ')) }
