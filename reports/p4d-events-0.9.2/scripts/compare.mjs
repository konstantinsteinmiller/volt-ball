// node compare.mjs — prints 0.9.2 against 0.9.1, every count also as a share of the sessions that started Spark
import { readFileSync } from 'node:fs'
const load = (p) => JSON.parse(readFileSync(p)).rows
const A = load('data/labels.json'), B = load('../p4d-events-0.9.1/data/labels.json')
const g = (R, c, a, l) => R.filter((r) => r.category === c && (a == null || r.action === a) && (l == null || r.label === l)).reduce((s, r) => s + r.gameplays, 0)
const nA = g(A, 'reach', 'S01', 'first'), nB = g(B, 'reach', 'S01', 'first')
const row = (name, c, a, l) => { const x = g(A, c, a, l), y = g(B, c, a, l); console.log(name.padEnd(34), String(x).padStart(5), (100 * x / nA).toFixed(1).padStart(6) + '%', ' | 0.9.1', String(y).padStart(5), (100 * y / nB).toFixed(1).padStart(6) + '%') }
const sect = (t) => console.log('\n== ' + t)
const labels = (c, a) => [...new Set([...A, ...B].filter((r) => r.category === c && (a == null || r.action === a)).map((r) => (a == null ? r.action + '|' : '') + r.label))].sort()
sect('base'); row('loads', 'game', 'loading'); row('first visit', 'session', 'first', 'yes'); for (const l of labels('session', 'start')) row('start ' + l, 'session', 'start', l)
sect('reach'); for (const s of ['S01', 'S02', 'S03', 'S04', 'S05', 'S06', 'S07', 'S08']) row('reach ' + s, 'reach', s, 'first')
for (const s of ['S01', 'S02', 'S03', 'S04', 'S05']) { sect('prog ' + s); row('start', 'reach', s, 'first'); for (let p = 10; p <= 100; p += 10) row(`p${p}`, 'prog', s, 'p' + p) }
for (const c of ['stuck', 'idle', 'leave', 'death_at', 'blocked', 'stuckwall', 'revive_at']) { sect(c); for (const s of ['S01', 'S02', 'S03', 'S04', 'S05']) for (const l of labels(c, s)) row(`${c} ${s} ${l}`, c, s, l) }
for (const c of ['gate', 'first_shot', 'clear', 'room', 'mini', 'hook', 'lesson', 'tip', 'jump', 'bside', 'leave_as', 'quit_as', 'focus', 'played', 'first_input', 'summary', 'perf', 'wj', 'tank', 'time', 'capsules', 'death', 'bound', 'load']) { sect(c); for (const l of labels(c)) { const [a, lab] = l.split('|'); row(`${c} ${a} ${lab}`, c, a, lab) } }
