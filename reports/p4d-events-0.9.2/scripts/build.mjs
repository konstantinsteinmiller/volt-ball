// node build.mjs — writes ../report.html from ../data (P4D query results, fit test 9–10 Dec 2026) and the prose below.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const J = (p) => JSON.parse(readFileSync(join(root, p)))
const A = J('data/labels.json').rows, AD = J('data/labelsDev.json').rows
const B = J('../p4d-events-0.9.1/data/labels.json').rows, BD = J('../p4d-events-0.9.1/data/labelsDev.json').rows
const fit = J('data/fit-tests.json').data
const errs = J('data/errors.json').rows
const style = readFileSync(join(here, 'style.css.html'), 'utf8')

const sum = (R, c, a, l) => R.filter((r) => r.category === c && (a == null || r.action === a) && (l == null || r.label === l)).reduce((s, r) => s + r.gameplays, 0)
const sumD = (R, v, c, a, l) => R.filter((r) => r.device_category === v && r.category === c && (a == null || r.action === a) && (l == null || r.label === l)).reduce((s, r) => s + r.gameplays, 0)
const g = (c, a, l) => sum(A, c, a, l), b = (c, a, l) => sum(B, c, a, l)
const pc = (x, n) => `${Math.round(100 * x / n)} %`
const pc1 = (x, n) => `${(100 * x / n).toFixed(1)} %`
const mmss = (x) => { const s = Math.round(x); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }

// ── the fit tests ───────────────────────────────────────────────────────────
const test = (id) => { const a = fit.find((x) => x.id.startsWith(id)).attributes; const d = a.durations.map(Number).sort((x, y) => x - y); return { a, d, N: d.length, mean: d.reduce((x, y) => x + y, 0) / d.length } }
const T = test('aa88b65e'), T91 = test('ef8fa512'), T90 = test('69024117')
const durs = T.d, N = T.N, mean = T.mean
const q = (d, p) => d[Math.min(d.length - 1, Math.floor(p * d.length))]
const over = (d, s) => d.filter((x) => x >= s).length / d.length
const capped = (d, c) => d.reduce((s, x) => s + Math.min(x, c), 0) / d.length

// ── bars ────────────────────────────────────────────────────────────────────
const bars = (items, { max, drops = true, cls = '' } = {}) => {
  const top = max ?? Math.max(...items.map((i) => i.v))
  let out = '<div class="bars">'
  items.forEach((it, k) => {
    out += `<div class="lbl" title="${it.l}">${it.l}</div><div class="track"><div class="fill ${it.cls ?? cls}" style="width:${(100 * it.v / top).toFixed(1)}%"></div></div><div class="v">${it.v}${it.was != null ? `<span class="note"> / ${it.was}</span>` : ''}</div>`
    if (it.note) out += `<div class="drop">${it.note}</div>`
    else if (drops && k > 0 && items[k - 1].v - it.v >= 12) {
      const d = items[k - 1].v - it.v
      out += `<div class="drop">−${d} (${Math.round(100 * d / items[k - 1].v)} %)</div>`
    }
  })
  return out + '</div>'
}
const edges = [[0, 30, '0–30 s'], [30, 60, '30–60 s'], [60, 120, '1–2 min'], [120, 180, '2–3 min'], [180, 240, '3–4 min'], [240, 300, '4–5 min'], [300, 360, '5–6 min'], [360, 480, '6–8 min'], [480, 600, '8–10 min'], [600, 900, '10–15 min'], [900, 1e9, '15 min +']]
const histRow = (d) => edges.map(([a, c]) => d.filter((x) => x >= a && x < c).length)
const H = histRow(durs), H91 = histRow(T91.d)
const histTable = edges.map(([, , l], k) => `<tr><td>${l}</td><td class="n">${H[k]}</td><td class="n">${H91[k]}</td><td class="n" style="color:var(--${H[k] - H91[k] >= 5 ? 'good' : H[k] - H91[k] <= -5 ? 'bad' : 'mute'})">${H[k] - H91[k] > 0 ? '+' : ''}${H[k] - H91[k]}</td></tr>`).join('')
const tot = durs.reduce((x, y) => x + y, 0)

// ── stages ──────────────────────────────────────────────────────────────────
const S1 = g('reach', 'S01', 'first'), S1b = b('reach', 'S01', 'first')
const reach = (R, s) => sum(R, 'reach', s, 'first')
const prog = (s, labels) => [{ l: 'started', v: g('reach', s, 'first'), was: b('reach', s, 'first') }, ...labels.map(([p, l]) => ({ l: `${p} ${l}`, v: g('prog', s, p), was: b('prog', s, p) }))]
const P = {
  S01: prog('S01', [['p10', 'the run-in, the low block'], ['p20', 'the slabs'], ['p30', 'the power line (p23–36)'], ['p40', 'first walker under it (p33)'], ['p50', 'the 110 gate (p43)'], ['p60', 'second walker, mid drop (p55–57)'], ['p70', 'chimney (p65–75)'], ['p80', 'chimney top'], ['p90', 'the gate floor, the curtain'], ['p100', 'at the tank / gate open']]),
  S02: prog('S02', [['p10', 'charged field, carrier drop'], ['p20', 'dash gap 1 (p16)'], ['p30', 'dash gap 2 (p27), mid drop (p31)'], ['p40', 'burst sign, the vault (p43–45)'], ['p50', 'vault door (p48), two ledges (p50–52)'], ['p60', 'armor yard opens (p54), ledges (p59–62)'], ['p70', 'armored turret (p65), shielded walker (p70)'], ['p80', 'walker’s door (p75), the bird’s yard (p77)'], ['p90', 'the Storm Flutter’s yard'], ['p100', 'at the gate']]),
  S03: prog('S03', [['p10', 'walker + drone'], ['p20', 'pillar turret'], ['p30', 'charger (p32), tower door (p35)'], ['p40', 'the fan shaft (p37–48)'], ['p50', 'fan 2, the summit, the chute, the plug (p45–55)'], ['p60', 'the yard: suit, generator (p58–63)'], ['p70', 'lift + deck'], ['p80', 'deck, charger, drone'], ['p90', 'drop off the deck'], ['p100', 'beacon, gate, exit']]),
  S04: prog('S04', [['p10', 'first walker'], ['p20', 'burst switch, mech'], ['p30', 'crates'], ['p40', 'siege tank, door'], ['p50', 'carrier drop, shielded walker'], ['p60', 'switch, drifter, pit bridge'], ['p70', 'turret (p65), the tower: conduit, ferry (p69–76)'], ['p80', 'the ferry’s right side and the summit (p75–77), the drop outside'], ['p90', 'past the crumble trench (p85–95)'], ['p100', 'guardian, exit']])
}
const rooms3 = { r1: g('room', 'S03', 'r1'), r2: g('room', 'S03', 'r2'), r1b: b('room', 'S03', 'r1'), r2b: b('room', 'S03', 'r2') }
const gy = { p50: g('prog', 'S03', 'p50'), p60: g('prog', 'S03', 'p60'), stuck: g('stuck', 'S03', 'p50'), stuckB: b('stuck', 'S03', 'p50'), stuck40: g('stuck', 'S03', 'p40'), stuck40B: b('stuck', 'S03', 'p40') }
P.S03[5].note = `${gy.p50} reached the top of the shaft or got round it, ${gy.p60} went on (−${gy.p50 - gy.p60}). ${gy.stuck} sessions stood 30 s in this tenth (0.9.1: ${gy.stuckB}): the summit over the hatch (below)`
const cond = { r1: g('room', 'S04', 'r1'), r2: g('room', 'S04', 'r2'), r3: g('room', 'S04', 'r3'), out: g('prog', 'S04', 'p90'), r3b: b('room', 'S04', 'r3'), outB: b('prog', 'S04', 'p90'), bs: g('bside', 'S04', 'enter'), bsB: b('bside', 'S04', 'enter'), won: g('bside', 'S04', 'won'), stuck: g('stuck', 'S04', 'p80'), stuckB: b('stuck', 'S04', 'p80') }
P.S04[9].note = `${cond.r3} reached the summit, ${cond.out} got out of the tower (0.9.1: ${cond.r3b} → ${cond.outB}). The block by the wall did not change it`
const mini = { enter: g('mini', 'S02', 'enter'), p2: g('mini', 'S02', 'p2'), p1: g('mini', 'S02', 'p1'), won: g('mini', 'S02', 'won'), enterB: b('mini', 'S02', 'enter'), wonB: b('mini', 'S02', 'won') }
P.S02[10].note = `${mini.enter} met the Storm Flutter, ${mini.won} beat it (${pc(mini.won, mini.enter)}; 0.9.1: ${pc(mini.wonB, mini.enterB)})`
const gate = { in: g('prog', 'S01', 'p90'), out: reach(A, 'S02'), inB: b('prog', 'S01', 'p90'), outB: reach(B, 'S02') }

const stages = ['S01', 'S02', 'S03', 'S04', 'S05', 'S06']
const stName = { S01: 'Spark', S02: 'Gap Run', S03: 'Generator Yard', S04: 'Conductor', S05: 'Gunner (boss)', S06: 'Threshold' }
const keep = (R, k) => reach(R, stages[k + 1]) / reach(R, stages[k])
const funnelRows = stages.slice(0, 5).map((s, k) => `<tr><td>${stName[s]}</td><td class="n">${reach(A, s)}</td><td class="n">${pc(reach(A, s), S1)}</td><td class="n">${reach(A, s) - reach(A, stages[k + 1])}</td><td class="n"><b>${pc(reach(A, stages[k + 1]), reach(A, s))}</b></td><td class="n">${pc(reach(B, stages[k + 1]), reach(B, s))}</td></tr>`).join('')

// survival at each mark, all stages
const marks = ['s15', 's30', 's45', 'm1', 'm2', 'm3', 'm5', 'm8', 'm10', 'm15']
const markLbl = { s15: '15 s', s30: '30 s', s45: '45 s', m1: '1 min', m2: '2 min', m3: '3 min', m5: '5 min', m8: '8 min', m10: '10 min', m15: '15 min' }
const whereRows = marks.map((m) => { const t = g('played', m); return `<tr><td>${markLbl[m]}</td><td class="n">${pc1(t, S1)}</td><td class="n">${pc1(b('played', m), S1b)}</td>${stages.slice(0, 5).map((s) => `<td class="n">${g('played', m, s) || ''}</td>`).join('')}</tr>` }).join('')

// ── the rank model ──────────────────────────────────────────────────────────
const shares = [1, ...['S02', 'S03', 'S04', 'S05'].map((s) => reach(A, s) / S1)]
const cuts = [...shares.slice(1).map((s) => Math.round((1 - s) * N)), N]
let lo = 0
const groups = cuts.map((c) => { const a = durs.slice(lo, c); lo = c; return { n: a.length, mean: a.reduce((x, y) => x + y, 0) / a.length } })
const groupNames = ['ended in Spark', 'ended in Gap Run', 'ended in Generator Yard', 'ended in Conductor', 'reached the Gunner or further']
const gm = groups.map((x) => x.mean)
// the same model with every duration capped at 30 minutes (one session ran ${Math.round(durs[N - 1] / 60)} minutes)
let lo2 = 0
const gmCap = cuts.map((c) => { const a = durs.slice(lo2, c).map((x) => Math.min(x, 1800)); lo2 = c; return a.reduce((x, y) => x + y, 0) / a.length })
const modelCap = (c) => { const r = [1]; for (const x of c) r.push(r[r.length - 1] * x); let s = 0; for (let k = 0; k < 5; k++) s += (r[k] - (r[k + 1] ?? 0)) * gmCap[k]; return s }
const model = (c) => { const r = [1]; for (const x of c) r.push(r[r.length - 1] * x); let s = 0; for (let k = 0; k < 5; k++) s += (r[k] - (r[k + 1] ?? 0)) * gm[k]; return s }
const base = [0, 1, 2, 3].map((k) => keep(A, k))
const gyFixed = Math.min(0.85, base[2] * gy.p50 / gy.p60)
const condFixed = base[3] * (0.85 * cond.r3) / cond.out
const scen = [
  ['Today (0.9.2)', base],
  [`A · the summits let 85 % out, and nobody loops (Gen. Yard ${pc(reach(A, 'S04'), reach(A, 'S03'))} → ${pc(gyFixed, 1)}, Conductor ${pc(base[3], 1)} → ${pc(condFixed, 1)})`, [base[0], base[1], gyFixed, condFixed]],
  [`B · Gap Run back to its 0.9.1 rate (today ${pc(base[1], 1)})`, [base[0], keep(B, 1), base[2], base[3]]],
  [`C · Spark keeps 64 % (today ${pc(base[0], 1)})`, [0.64, base[1], base[2], base[3]]],
  ['A–C together', [0.64, keep(B, 1), gyFixed, condFixed]],
  ['Every stage keeps 70 % of its players', [0.7, 0.7, 0.7, 0.7]]
]
const scenRows = scen.map(([l, c], k) => `<tr${k === 4 ? ' style="font-weight:600"' : ''}><td>${l}</td>${c.map((x) => `<td class="n">${Math.round(100 * x)} %</td>`).join('')}<td class="n">${mmss(model(c))}</td><td class="n">${mmss(modelCap(c))}</td></tr>`).join('')

// ── A–F measured ────────────────────────────────────────────────────────────
const cmp = (label, x, y, nX, nY, verdict, cls) => `<tr><td>${label}</td><td class="n">${pc1(x, nX)}</td><td class="n">${pc1(y, nY)}</td><td><span class="tag ${cls}">${verdict}</span></td></tr>`
const vault = { at: g('prog', 'S02', 'p40'), past: g('prog', 'S02', 'p50'), atB: b('prog', 'S02', 'p40'), pastB: b('prog', 'S02', 'p50'), stuck: g('stuck', 'S02', 'p40'), stuckB: b('stuck', 'S02', 'p40') }
const mid = { a: g('prog', 'S02', 'p40'), z: g('prog', 'S02', 'p80'), aB: b('prog', 'S02', 'p40'), zB: b('prog', 'S02', 'p80') }

// ── per-device ──────────────────────────────────────────────────────────────
const devRow = (v, label) => {
  const r = (R, c, a, l) => sumD(R, v, c, a, l)
  const cells = (R) => { const st = r(R, 'reach', 'S01', 'first'); return [st, r(R, 'reach', 'S02', 'first') / st, r(R, 'reach', 'S03', 'first') / st, r(R, 'reach', 'S04', 'first') / st, r(R, 'reach', 'S05', 'first') / st, r(R, 'played', 'm3') / st, r(R, 'played', 'm5') / st, r(R, 'played', 'm8') / st] }
  const a = cells(AD), o = cells(BD)
  const f = (k) => `<td class="n">${Math.round(100 * a[k])} %<span class="note"> / ${Math.round(100 * o[k])}</span></td>`
  return `<tr><td>${label}</td><td class="n">${a[0]}<span class="note"> / ${o[0]}</span></td>${[1, 2, 3, 4, 5, 6, 7].map(f).join('')}</tr>`
}
const dv = (v, R, c, a, l) => sumD(R, v, c, a, l)
const devStage = (v, label) => `<tr><td>${label}</td>
<td class="n">${dv(v, AD, 'prog', 'S02', 'p100')}/${dv(v, AD, 'prog', 'S02', 'p40')}<span class="note"> / ${dv(v, BD, 'prog', 'S02', 'p100')}/${dv(v, BD, 'prog', 'S02', 'p40')}</span></td>
<td class="n">${dv(v, AD, 'mini', 'S02', 'won')}/${dv(v, AD, 'mini', 'S02', 'enter')}<span class="note"> / ${dv(v, BD, 'mini', 'S02', 'won')}/${dv(v, BD, 'mini', 'S02', 'enter')}</span></td>
<td class="n">${dv(v, AD, 'room', 'S03', 'r2')}/${dv(v, AD, 'room', 'S03', 'r1')}<span class="note"> / ${dv(v, BD, 'room', 'S03', 'r2')}/${dv(v, BD, 'room', 'S03', 'r1')}</span></td>
<td class="n">${dv(v, AD, 'reach', 'S04', 'first')}/${dv(v, AD, 'reach', 'S03', 'first')}<span class="note"> / ${dv(v, BD, 'reach', 'S04', 'first')}/${dv(v, BD, 'reach', 'S03', 'first')}</span></td>
<td class="n">${dv(v, AD, 'prog', 'S04', 'p90')}/${dv(v, AD, 'room', 'S04', 'r3')}<span class="note"> / ${dv(v, BD, 'prog', 'S04', 'p90')}/${dv(v, BD, 'room', 'S04', 'r3')}</span></td>
<td class="n">${dv(v, AD, 'reach', 'S06', 'first')}/${dv(v, AD, 'reach', 'S05', 'first')}<span class="note"> / ${dv(v, BD, 'reach', 'S06', 'first')}/${dv(v, BD, 'reach', 'S05', 'first')}</span></td></tr>`

const gameErrs = errs.filter((e) => e.p4d_game_version_id.startsWith('b107c11a'))
const errFetch = gameErrs.filter((e) => /Failed to fetch/.test(e.error_message)).reduce((s, e) => s + e.errors, 0)
const errLost = gameErrs.filter((e) => /contextlost/.test(e.error_message)).reduce((s, e) => s + e.errors, 0)
const errOther = gameErrs.filter((e) => !/Failed to fetch|contextlost/.test(e.error_message)).reduce((s, e) => s + e.errors, 0)

const act = (pri, title, tag, body) => `<div class="card act p${pri}"><div class="head"><h3>${title}</h3><span>${tag}</span></div>${body}</div>`
const fig = (src, cap) => `<figure style="margin:12px 0"><img src="img/${src}" alt="${cap}" style="width:100%;border-radius:8px"><figcaption class="note">${cap}</figcaption></figure>`

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Volt Ball 0.9.2 Event Analysis</title>
${style}
</head>
<body>
<main>

<h1>Volt Ball 0.9.2: 4:41, and the summits are now the wall</h1>
<p class="sub">P4D Player Fit Test on “Volt Ball 0.9.2” (version <code>b107c11a</code>, the build with the 0.9.1 report’s actions A–F): any device, landscape, ${N} players, 9–10 Dec 2026, average ${mmss(mean)}. Game events of 9 and 10 Dec for this version: ${g('game', 'loading')} game loads (${sumD(AD, 'desktop', 'game', 'loading')} desktop, ${sumD(AD, 'mobile', 'game', 'loading')} phone, ${sumD(AD, 'tablet', 'game', 'loading')} tablet). ${S1} sessions started Spark. Compared with the 0.9.1 test (8–9 Dec, ${S1b} sessions). Read on 10 Dec 2026 from P4D’s query API. Raw results are in <code>data/</code>, and <code>scripts/build.mjs</code> builds this page from them. With about 500 sessions a difference under ~4 points is within chance.</p>

<nav>
<a href="#headline">Headline</a><a href="#changed">What A–F did</a><a href="#playtime">Playtime</a><a href="#funnel">Stage funnel</a>
<a href="#summits">The summits</a><a href="#genyard">Generator Yard</a><a href="#conductor">Conductor</a><a href="#gaprun">Gap Run</a><a href="#spark">Spark</a><a href="#gunner">The Gunner</a>
<a href="#devices">Devices</a><a href="#errors">Errors</a><a href="#eight">What 8 minutes takes</a><a href="#actions">Actions, ranked</a><a href="#analytics">Analytics gaps</a>
</nav>

<div class="kpis" id="headline">
<div class="kpi warn"><b>${mmss(mean)}</b><span>average playtime (0.9.1: ${mmss(T91.mean)}, 0.9.0: ${mmss(T90.mean)}). Flat. Capped at 30 minutes per player it is ${mmss(capped(durs, 1800))} against ${mmss(capped(T91.d, 1800))}: one ${Math.round(durs[N - 1] / 60)}-minute session holds the average up. Goal 8:00</span></div>
<div class="kpi warn"><b>${pc(over(durs, 180), 1)} / ${pc(over(durs, 300), 1)} / ${pc(over(durs, 480), 1)}</b><span>played 3 / 5 / 8 minutes or more (0.9.1: ${pc(over(T91.d, 180), 1)} / ${pc(over(T91.d, 300), 1)} / ${pc(over(T91.d, 480), 1)}). Median ${mmss(q(durs, 0.5))} (was ${mmss(q(T91.d, 0.5))})</span></div>
<div class="kpi good"><b>${pc(reach(A, 'S04'), reach(A, 'S03'))}</b><span>of Generator Yard’s players finish it (0.9.1: ${pc(reach(B, 'S04'), reach(B, 'S03'))}). The fan shaft and the half-length yard worked: 30-second stalls in the climb fell from ${gy.stuck40B} to ${gy.stuck40}</span></div>
<div class="kpi bad"><b>${gy.stuck}</b><span>sessions stood 30 s at Generator Yard’s summit (0.9.1: ${gy.stuckB}). Its exit corner is the hatch the fan comes up through: hold right and the ball falls back into the fan, again and again</span></div>
<div class="kpi bad"><b>${cond.r3} → ${cond.out}</b><span>reached Conductor’s summit and got out of the tower (0.9.1: ${cond.r3b} → ${cond.outB}). The block by the wall changed nothing in real play. ${cond.bs} of the ${cond.r3} walked into the glowing B-side door first</span></div>
<div class="kpi bad"><b>${pc(reach(A, 'S03'), reach(A, 'S02'))}</b><span>of Gap Run’s players finish it (0.9.1: ${pc(reach(B, 'S03'), reach(B, 'S02'))}). The loss is spread over its middle, from the vault to the bird’s yard, and is mostly on desktop</span></div>
</div>

<div class="card">
<h3>The answer in seven lines</h3>
<ol>
<li><b>0.9.2 is a wash: ${mmss(T91.mean)} → ${mmss(mean)}.</b> The share still playing at 3, 5 and 8 minutes is 1–4 points lower than in 0.9.1 and the long tail is longer. Inside the noise, both ways.</li>
<li><b>Two of the six actions clearly worked.</b> Generator Yard (A) now passes ${pc(reach(A, 'S04'), reach(A, 'S03'))} of its players instead of ${pc(reach(B, 'S04'), reach(B, 'S03'))}. Spark’s gate (F) keeps ${pc(gate.out, gate.in)} of the players on its floor (was ${pc(gate.outB, gate.inB)}), and 30-second stalls there fell from ${b('stuck', 'S01', 'p90')} to ${g('stuck', 'S01', 'p90')}. The Storm Flutter (D) kills half as often (deaths in its yard ${g('death_at', 'S02', 'p90')}, was ${b('death_at', 'S02', 'p90')}).</li>
<li><b>Conductor’s summit (B) did not move:</b> ${cond.out} of ${cond.r3} got out, the same 25 as before. A simulated player gets out 51 times in 90, but real players do not find the block. The summit’s brightest thing is the B-side door, and ${pc(cond.bs, cond.r3)} of them go through it first.</li>
<li><b>Generator Yard’s summit is the new worst spot.</b> In a two-room climb the summit’s exit corner is the hatch the ball came up through, so a player who holds right drops back into the fan and is carried up again. In a simulation, holding right never gets out in 30 s. ${gy.stuck} sessions stood 30 s there and ${gy.p50 - gy.p60} never went on. The same summit ends stage 10’s climb.</li>
<li><b>Gap Run lost ground:</b> ${pc(reach(A, 'S03'), reach(A, 'S02'))} finish it (was ${pc(reach(B, 'S03'), reach(B, 'S02'))}). From the vault to the bird’s yard it lost ${pc(mid.a - mid.z, mid.a)} of its players (was ${pc(mid.aB - mid.zB, mid.aB)}), a few at every tenth, mostly on desktop. The vault’s help (E) did not change the vault.</li>
<li><b>Spark’s power line (C) is seen by ${pc(g('tip', 'rail', 'S01'), S1)} of the players and makes Spark faster, but the early leak is unchanged:</b> ${pc(S1 - P.S01[3].v, S1)} end before p30 (was ${pc(S1b - P.S01[3].was, S1b)}), most of them before the cable is even on screen.</li>
<li><b>8:00 still needs every one of the first four stage ends to keep about 70 %;</b> today they keep ${base.map((x) => pc(x, 1)).join(' / ')}. Fixing both summits is the biggest single step left (rank model: ${mmss(modelCap(scen[1][1]))}–${mmss(model(scen[1][1]))}).</li>
</ol>
</div>

<h2 id="changed">What the 0.9.1 report’s actions did</h2>
<div class="card scroll">
<table>
<tr><th>Action (0.9.1 report)</th><th class="n">0.9.2</th><th class="n">0.9.1</th><th>Verdict</th></tr>
${cmp('A · Generator Yard: of those who start it, reached Conductor', reach(A, 'S04'), reach(B, 'S04'), reach(A, 'S03'), reach(B, 'S03'), 'worked: +11 pts (target 60 %)', 'fixed')}
${cmp('A · …entered the first tower room → reached the summit', rooms3.r2, rooms3.r2b, rooms3.r1, rooms3.r1b, 'worked: fans beat the chimney', 'fixed')}
${cmp('A · …stood 30 s in the climb (stuck p40, of those who reached it)', gy.stuck40, gy.stuck40B, g('prog', 'S03', 'p40'), b('prog', 'S03', 'p40'), 'worked', 'fixed')}
${cmp('A · …stood 30 s at the summit and after it (stuck p50)', gy.stuck, gy.stuckB, gy.p50, b('prog', 'S03', 'p50'), 'new problem: the summit loop', 'open')}
${cmp('B · Conductor: of those in the summit, got out of the tower', cond.out, cond.outB, cond.r3, cond.r3b, 'no change (target 85 %)', 'open')}
${cmp('B · …took the B-side door (of those in the summit)', cond.bs, cond.bsB, cond.r3, cond.r3b, 'the door the eye goes to', 'open')}
${cmp('C · Spark: of those who start it, past p30 (the power line)', P.S01[3].v, P.S01[3].was, S1, S1b, 'no change', 'watch')}
${cmp('C · …stood 30 s before p20 (stuck p0 + p10)', g('stuck', 'S01', 'p0') + g('stuck', 'S01', 'p10'), b('stuck', 'S01', 'p0') + b('stuck', 'S01', 'p10'), S1, S1b, 'fewer stalls in the run-in', 'fixed')}
${cmp('D · Storm Flutter: of those who met it, beat it', mini.won, mini.wonB, mini.enter, mini.enterB, 'within chance', 'watch')}
${cmp('D · …died in its yard (death_at p90)', g('death_at', 'S02', 'p90'), b('death_at', 'S02', 'p90'), mini.enter, mini.enterB, 'worked: deaths halved', 'fixed')}
${cmp('D · Gap Run deaths with an empty bar', g('death', 'S02', 'volt'), b('death', 'S02', 'volt'), reach(A, 'S02'), reach(B, 'S02'), 'better', 'fixed')}
${cmp('E · Gap Run’s vault: of those at it (p40), past its door (p50)', vault.past, vault.pastB, vault.at, vault.atB, 'not better', 'open')}
${cmp('E · …stood 30 s at the vault', vault.stuck, vault.stuckB, vault.at, vault.atB, 'same', 'open')}
${cmp('F · Spark’s gate: of those on its floor (p90), reached Gap Run', gate.out, gate.outB, gate.in, gate.inB, 'worked: +3 pts', 'fixed')}
${cmp('F · …stood 30 s on the gate floor (stuck p90)', g('stuck', 'S01', 'p90'), b('stuck', 'S01', 'p90'), gate.in, gate.inB, 'worked', 'fixed')}
</table>
<p class="note">A share is of all sessions that started Spark unless the row says “of those”. Tags: <span class="tag fixed">worked</span> <span class="tag watch">watch</span> <span class="tag open">open</span>.</p>
</div>

<h2 id="playtime">Playtime</h2>
<div class="two">
<div class="card scroll"><h3>Fit-test durations, ${N} players each</h3>
<table><tr><th>played</th><th class="n">0.9.2</th><th class="n">0.9.1</th><th class="n">Δ</th></tr>${histTable}</table>
<p class="note">Median ${q(durs, 0.5)} s (0.9.1: ${q(T91.d, 0.5)}), 75th percentile ${q(durs, 0.75)} s (was ${q(T91.d, 0.75)}), 90th ${q(durs, 0.9)} s (was ${q(T91.d, 0.9)}). ${H[0] + H[1]} players left inside a minute (was ${H91[0] + H91[1]}).</p></div>
<div class="card scroll"><h3>Still playing, and where</h3>
<table><tr><th>at</th><th class="n">0.9.2</th><th class="n">0.9.1</th><th class="n">Spark</th><th class="n">Gap Run</th><th class="n">Gen. Yard</th><th class="n">Cond.</th><th class="n">Gunner</th></tr>${whereRows}</table>
<p class="note">Share of the sessions that started Spark, by the game’s own active-play clock. The stage columns are 0.9.2 counts. Every mark from 30 s to 8 minutes is 1–4 points below 0.9.1; 10 and 15 minutes are above.</p></div>
</div>
<div class="callout"><b>The “5-minute cohort”</b>: ${durs.filter((x) => x >= 300 && x < 600).length} players stopped between 5 and 10 minutes (0.9.1: ${T91.d.filter((x) => x >= 300 && x < 600).length}). At the 5-minute mark ${g('played', 'm5', 'S03')} sessions are on Generator Yard (was ${b('played', 'm5', 'S03')}) and ${g('played', 'm5', 'S02')} on Gap Run; at 8 minutes ${g('played', 'm8', 'S03')} on Generator Yard and ${g('played', 'm8', 'S04')} on Conductor. These are the players who reach the summits. ${pc(durs.filter((x) => x >= 480).reduce((x, y) => x + y, 0), tot)} of all playtime comes from the ${durs.filter((x) => x >= 480).length} who stay 8 minutes or more.</div>

<h2 id="funnel">Stage funnel</h2>
<div class="card scroll">
<table><tr><th>Stage</th><th class="n">started</th><th class="n">of all</th><th class="n">ended here</th><th class="n">went on</th><th class="n">0.9.1 went on</th></tr>${funnelRows}</table>
<p class="note">By rank, players who end in Spark average ${Math.round(gm[0])} s, Gap Run ${mmss(gm[1])}, Generator Yard ${mmss(gm[2])}, Conductor ${mmss(gm[3])}, the Gunner or later ${mmss(gm[4])}.</p>
</div>

<h2 id="summits">The summits: where the deeper players stop</h2>
<div class="card">
<p>Every climb ends in the same summit room (towers.js). After the 0.9.1 report it builds its way out on the side where the tower’s exit wall is:</p>
<ul>
<li><b>Climbs with an odd number of rooms before the summit</b> (Conductor, stages 6, 8, 11, 13, 14): the exit wall is across the room from the hatch, on solid floor. 0.9.2 put a brick block against it there.</li>
<li><b>Climbs with an even number</b> (Generator Yard, stage 10): the exit wall stands over the hatch the ball came up through. The only way out is the high step above the hatch, reached from a low step on the left, and then a jump over the wall.</li>
</ul>
<p>Both lose players, for different reasons.</p>
</div>

<h2 id="genyard">Generator Yard: the climb is fixed, its summit loops</h2>
<div class="card">${bars(P.S03)}
<div class="two">
<div>${fig('genyard-fans.png', 'The fan shaft (0.9.2): fan 1 on its table by the door, the ledge, fan 2 on its shelf by the exit wall. Blur probe: SHARP.')}</div>
<div>${fig('genyard-summit.png', 'Its summit: fan 2 comes up through the hatch right at the exit wall (striped). Holding right puts the ball back over the hatch. Blur probe: SHARP.')}</div>
</div>
<p class="ev">The fan shaft works: ${rooms3.r2} of ${rooms3.r1} who entered it reached the summit (chimney in 0.9.1: ${rooms3.r2b} of ${rooms3.r1b}), and 30-second stalls in the climb fell from ${gy.stuck40B} to ${gy.stuck40}. The cut yard after it keeps most of them (p60 → p100: ${P.S03[6].v} → ${P.S03[10].v}).</p>
<p class="ev"><b>The new loss is one tenth: p50</b> (45–55 %: fan 2, the summit, the drop outside and the crate plug). ${gy.stuck} sessions stood 30 s there (0.9.1: ${gy.stuckB}), ${gy.p50 - gy.p60} never got past it. The crate plug and the drop were the same in 0.9.1, when this tenth lost nobody. What changed is how the ball arrives: the second fan carries it up through the hatch right beside the exit wall.</p>
<p class="ev"><b>Simulated</b> (data/summit-sim.txt): a ball that arrives the way the fan delivers it and holds right <b>never gets out in 30 s</b>. One that also double-jumps falls back down the hatch 21 times in 30 s, and the fan returns it every time. Stage 10’s summit (four rooms) fails the same way, falling back 26–43 times. The way out exists (left, the low step, the high step, the wall), but it means turning away from the exit wall and climbing back over the hatch.</p>
</div>

<h2 id="conductor">Conductor: the summit nobody leaves by the wall</h2>
<div class="card">${bars(P.S04)}
<div class="two">
<div>${fig('conductor-summit.png', 'Conductor’s summit (0.9.2). The B-side door glows top left; the block with its lift cap stands against the striped exit wall, right. Nothing says the way on is over that wall. Blur probe: SHARP.')}</div>
<div>
<p class="ev">The rooms keep their players (${cond.r1} → ${cond.r2} → ${cond.r3}). Then ${cond.out} get out of the tower, the same as in 0.9.1 (${cond.r3b} → ${cond.outB}). ${cond.stuck} sessions stood 30 s in that tenth (was ${cond.stuckB}).</p>
<p class="ev"><b>${cond.bs} of the ${cond.r3} went into the B-side door</b> (0.9.1: ${cond.bsB} of ${cond.r3b}). It is the brightest, most door-like thing in the summit and it is where the ball arrives. Behind it is the hardest room in the game: ${cond.won} won it, ${g('bside', 'S04', 'out')} were thrown out (hit or empty bar), ${g('bside', 'S04', 'back')} walked back out. Every one of them comes back to the summit facing the same unmarked wall.</p>
<p class="ev">A simulated hold-right-and-jump player gets over the block 51 times in 90. Real players do not, which says the block is not read as the way out. A tall striped wall reads as “no”, and its top is 360 units above the floor, near the top of the screen.</p>
<p class="ev">Phone: ${sumD(AD, 'mobile', 'prog', 'S04', 'p90')} of ${sumD(AD, 'mobile', 'room', 'S04', 'r3')} got out. Desktop: ${sumD(AD, 'desktop', 'prog', 'S04', 'p90')} of ${sumD(AD, 'desktop', 'room', 'S04', 'r3')}.</p>
</div></div>
<p class="ev">Outside the tower: deaths at p90 (the spring and crumble slabs after the trench) rose to ${g('death_at', 'S04', 'p90')} (was ${b('death_at', 'S04', 'p90')}), but nearly everyone there goes on (p90 → p100: ${P.S04[9].v} → ${P.S04[10].v}).</p>
</div>

<h2 id="gaprun">Gap Run: the middle leaks</h2>
<div class="card">${bars(P.S02)}
<div class="two">
<div>
<p class="ev">From the vault (p40) to the bird’s yard (p80), Gap Run lost ${mid.a - mid.z} of ${mid.a} (${pc(mid.a - mid.z, mid.a)}); 0.9.1 lost ${mid.aB - mid.zB} of ${mid.aB} (${pc(mid.aB - mid.zB, mid.aB)}). No single tenth explains it: the vault ${vault.at} → ${vault.past}, the two ledges and the armor yard’s entrance ${P.S02[5].v} → ${P.S02[6].v}, the turret and the walker ${P.S02[6].v} → ${P.S02[8].v}.</p>
<p class="ev">This stretch is four lessons in a row: burst through a wall, a door, a charged shot through armor, a shield popped with the burst. It has no platforming between them except two plain ledges. On desktop it lost ${pc(sumD(AD, 'desktop', 'prog', 'S02', 'p40') - sumD(AD, 'desktop', 'prog', 'S02', 'p80'), sumD(AD, 'desktop', 'prog', 'S02', 'p40'))} (0.9.1: ${pc(sumD(BD, 'desktop', 'prog', 'S02', 'p40') - sumD(BD, 'desktop', 'prog', 'S02', 'p80'), sumD(BD, 'desktop', 'prog', 'S02', 'p40'))}). On phones it lost ${pc(sumD(AD, 'mobile', 'prog', 'S02', 'p40') - sumD(AD, 'mobile', 'prog', 'S02', 'p80'), sumD(AD, 'mobile', 'prog', 'S02', 'p40'))} (was ${pc(sumD(BD, 'mobile', 'prog', 'S02', 'p40') - sumD(BD, 'mobile', 'prog', 'S02', 'p80'), sumD(BD, 'mobile', 'prog', 'S02', 'p40'))}).</p>
<p class="ev"><b>Gap Run got slower:</b> ${g('time', 'S02', 's60')} sessions cleared it in 1–2 minutes of active play (was ${b('time', 'S02', 's60')}), ${g('time', 'S02', 's120')} in 2–4 minutes (was ${b('time', 'S02', 's120')}). The only gameplay changes on this stage were the vault’s help (visual) and the Storm Flutter (D). The bird’s first round now swaps its strike for a feather volley, so it shoots more often. That would make the fight longer, not the middle.</p>
</div>
<div>${fig('gaprun-vault-help.png', 'The vault’s help (E): rings and the discharge button after 10 s at the dark switch. Blur probe: SHARP.')}
<p class="ev">The Storm Flutter: ${mini.won} of ${mini.enter} beat it (${pc(mini.won, mini.enter)}, was ${pc(mini.wonB, mini.enterB)}). On phones ${sumD(AD, 'mobile', 'mini', 'S02', 'won')}/${sumD(AD, 'mobile', 'mini', 'S02', 'enter')} (was ${sumD(BD, 'mobile', 'mini', 'S02', 'won')}/${sumD(BD, 'mobile', 'mini', 'S02', 'enter')}), on desktop ${sumD(AD, 'desktop', 'mini', 'S02', 'won')}/${sumD(AD, 'desktop', 'mini', 'S02', 'enter')} (was ${sumD(BD, 'desktop', 'mini', 'S02', 'won')}/${sumD(BD, 'desktop', 'mini', 'S02', 'enter')}). The desktop drop is ${sumD(BD, 'desktop', 'mini', 'S02', 'enter') - sumD(BD, 'desktop', 'mini', 'S02', 'won')} → ${sumD(AD, 'desktop', 'mini', 'S02', 'enter') - sumD(AD, 'desktop', 'mini', 'S02', 'won')} players: too few to call.</p></div>
</div></div>

<h2 id="spark">Spark</h2>
<div class="card">${bars(P.S01)}
<p class="ev">The power line is seen (rail tip: ${g('tip', 'rail', 'S01')} sessions) and Spark is quicker: ${g('time', 'S01', 's30')} cleared it in 30–60 s of active play, ${g('time', 'S01', 's60')} in 1–2 minutes (0.9.1: ${b('time', 'S01', 's30')}, ${b('time', 'S01', 's60')}). The early loss did not move. ${S1 - P.S01[1].v} sessions (${pc(S1 - P.S01[1].v, S1)}) end before p10, which is the first two seconds of rolling, and ${P.S01[1].v - P.S01[3].v} more before p30. The cable starts at p23, off the first screen.</p>
<p class="ev">The gate (F) works. The tank steps up and the icon flares after the second bump: ${pc(gate.out, gate.in)} of the players on the gate floor go on (was ${pc(gate.outB, gate.inB)}), and 30-second stalls there fell from ${b('stuck', 'S01', 'p90')} to ${g('stuck', 'S01', 'p90')}.</p>
</div>

<h2 id="gunner">The Gunner: a different crowd arrives</h2>
<div class="card">
<p class="ev">${reach(A, 'S05')} reached the Gunner (stage 5) and ${reach(A, 'S06')} beat it (0.9.1: ${reach(B, 'S05')} → ${reach(B, 'S06')}). That looks like a collapse, but the crowd changed. Generator Yard now lets phone players through, so ${sumD(AD, 'mobile', 'reach', 'S05', 'first')} of the ${reach(A, 'S05')} were on phones (0.9.1: ${sumD(BD, 'mobile', 'reach', 'S05', 'first')} of ${reach(B, 'S05')}) and only ${sumD(AD, 'desktop', 'reach', 'S05', 'first')} on desktop (was ${sumD(BD, 'desktop', 'reach', 'S05', 'first')}). Deaths before the boss door (p10–p50) rose from ${[10, 20, 30, 40, 50].reduce((s, p) => s + b('death_at', 'S05', 'p' + p), 0)} to ${[10, 20, 30, 40, 50].reduce((s, p) => s + g('death_at', 'S05', 'p' + p), 0)}. On these numbers it is a watch item: play the Gunner on a phone before changing it.</p>
</div>

<h2 id="devices">Devices</h2>
<div class="card scroll">
<table><tr><th>device</th><th class="n">started</th><th class="n">reach 2</th><th class="n">reach 3</th><th class="n">reach 4</th><th class="n">reach 5</th><th class="n">3 min</th><th class="n">5 min</th><th class="n">8 min</th></tr>
${devRow('desktop', 'Desktop')}${devRow('mobile', 'Phone')}${devRow('tablet', 'Tablet')}</table>
<table style="margin-top:14px"><tr><th>device</th><th class="n">Gap Run p40 → p100</th><th class="n">bird beaten</th><th class="n">GY climb r1 → r2</th><th class="n">GY → Conductor</th><th class="n">Cond. summit → out</th><th class="n">Gunner → stage 6</th></tr>
${devStage('desktop', 'Desktop')}${devStage('mobile', 'Phone')}${devStage('tablet', 'Tablet')}</table>
<p class="note">0.9.1 after the slash. Phones gained the most from Generator Yard (${sumD(AD, 'mobile', 'reach', 'S04', 'first')} reached Conductor, was ${sumD(BD, 'mobile', 'reach', 'S04', 'first')}). Desktop lost the most on Gap Run. Tablet samples are too small to read.</p>
</div>

<h2 id="errors">Errors</h2>
<div class="card">
<p class="ev">No game errors in 0.9.2. The Errors table for this version has ${errFetch} “Failed to fetch” (network; ${gameErrs.filter((e) => /Failed to fetch/.test(e.error_message) && e.device_category === 'mobile').reduce((s, e) => s + e.errors, 0)} on phones), ${errLost} <code>contextlost</code> rows (Poki’s SDK, not the game) and ${errOther} others. The new render code (cable, switch rings, flaring icon) threw nothing.</p>
</div>

<h2 id="eight">What 8 minutes takes</h2>
<div class="card scroll">
<p>The rank model: sort the ${N} durations, give the shortest to the sessions that ended in Spark, the next to Gap Run and so on (the share that ended in each stage comes from the events). A stage end that keeps more players moves them into a longer group.</p>
<table><tr><th>scenario</th><th class="n">Spark</th><th class="n">Gap Run</th><th class="n">Gen. Yard</th><th class="n">Conductor</th><th class="n">average</th><th class="n">capped at 30 min</th></tr>${scenRows}</table>
<p class="note">Model check: “today” gives ${mmss(model(base))} against the measured ${mmss(mean)}. Groups: ${groups.map((x, k) => `${groupNames[k]} ${x.n} (${mmss(x.mean)})`).join(', ')}. The “reached the Gunner or further” group holds the ${Math.round(durs[N - 1] / 60)}-minute session, which is why every scenario that sends more players deep moves the average a lot. The last column caps every duration at 30 minutes; use it as the cautious figure.</p>
<div class="callout"><b>Fixing both summits is worth about ${Math.round(modelCap(scen[1][1]) - modelCap(base))}–${Math.round(model(scen[1][1]) - model(base))} s on its own</b> (capped / uncapped), more than any other single change. Together with Gap Run back at its 0.9.1 rate and Spark at 64 %, the model reaches ${mmss(modelCap(scen[4][1]))}–${mmss(model(scen[4][1]))}. The rest of the way to 8:00 has to come from what is past Conductor being worth going on to.</div>
</div>

<h2 id="actions">Actions, ranked</h2>
${act(1, 'A · Rebuild the summit’s way out, once, for every climb', '<span class="tag open">biggest lever</span>', `
<p class="ev">The summits stop the players who would otherwise reach 8 minutes. Generator Yard: ${gy.stuck} stood 30 s at the top, ${gy.p50 - gy.p60} never went on. Conductor: ${cond.out} of ${cond.r3} got out. Every later climb uses the same room. A structure, not a hint:</p>
<ul>
<li><b>The hatch shuts behind you.</b> Once the ball is up in the summit, a shutter slides over the hatch with a clang. No falling back into the fan and no loop, and the corner by the exit wall becomes floor in both kinds of summit.</li>
<li><b>A doorway in the exit wall, at floor height, lit.</b> Lowering the lip to one jump is the cheap version. The doorway shows the way, which the block did not.</li>
<li><b>The ride down is the payoff.</b> Spark’s power line runs from the doorway, outside the tower, down to the ground past the drop. The climb ends with a speed ride the player already knows from minute one. It is the same move with a new view, and it carries the ball over Conductor’s crumble trench.</li>
<li><b>The B-side door moves off the path:</b> up on the high step, or lit only after the exit is open, so it is a secret again and not the first door in sight.</li>
<li>Targets: Generator Yard’s summit tenth loses nobody, as in 0.9.1. 85 % of Conductor’s summit players get out (today ${pc(cond.out, cond.r3)}). Check: a hold-right player gets out of every summit in a simulation, both frames.</li>
</ul>`)}
${act(2, 'B · Gap Run’s middle: one platforming beat between the lessons', '<span class="tag open">variety</span>', `
<p class="ev">From the vault to the bird’s yard is four lessons in a row with two plain ledges between them, and it lost ${pc(mid.a - mid.z, mid.a)} of its players (0.9.1: ${pc(mid.aB - mid.zB, mid.aB)}). One structure there that is not a lesson:</p>
<ul>
<li>Replace the two ledges after the vault door (p50–52) with <b>a fan from Generator Yard’s shaft</b>, carrying the ball up and over the armor yard’s wall to a high capsule arc. The armor yard is then seen from above before it is fought.</li>
<li>Or <b>crumble slabs over the armor yard’s pit</b> (Conductor’s trench pieces): a short run where the floor falls away behind the ball.</li>
<li>Find why Gap Run got slower first (see the analytics gaps): clears in 1–2 minutes fell from ${b('time', 'S02', 's60')} to ${g('time', 'S02', 's60')}.</li>
</ul>`)}
${act(2, 'C · Spark’s first screen: show the cable from the spawn', '<span class="tag watch">cheap</span>', `
<p class="ev">${pc(S1 - P.S01[1].v, S1)} leave before p10, before the power line is on screen. Start the cable on the first screen: its first pylon by the spawn, sparks running along it toward the slab. It is a promise in the first second, and it costs no stage length. Measure: p10 above ${pc(P.S01[1].v, S1)}.</p>`)}
${act(3, 'D · The Gunner on a phone', '<span class="tag watch">check</span>', `
<p class="ev">${sumD(AD, 'mobile', 'reach', 'S05', 'first')} phone players reached it and ${sumD(AD, 'mobile', 'reach', 'S06', 'first')} beat it. Play it on a phone, and check the dodge windows and the touch buttons’ reach during the fight, before changing anything.</p>`)}

<h2 id="analytics">Analytics gaps to close before the next test</h2>
<div class="card">
<ul>
<li><b>Leaving a tower:</b> <code>room / Sxx / out</code> when the ball crosses the exit wall. Today the summit’s exit is read off tenths that straddle the tower’s edge.</li>
<li><b>The summit loop:</b> <code>room / Sxx / fallback</code> the first time a ball drops back down the summit’s hatch. It proves action A’s shutter directly.</li>
<li><b>Gap Run’s middle:</b> markers at the vault door, the armor yard’s turret and the walker’s door (<code>room / S02 / y1–y3</code>) with the seconds from the stage start. That shows where the slower clears spend their time.</li>
<li><b>The B-side’s cost:</b> <code>bside / Sxx / quit</code> when a session ends inside a B-side room. Those sessions send no <code>prog</code>, so today they look like summit losses.</li>
</ul>
</div>

<p class="note">Method: counts are P4D <code>gameplays</code> per (category, action, label) from <code>dbt_p4d_game_events_v2</code>, version b107c11a, dates 9–10 Dec 2026 (the test ran from 9 Dec about 22:00 UTC; the version’s other loads on 9 Dec were the deploy’s own QA pass, a handful of sessions), so each count is the number of sessions that sent that event at least once. 0.9.1 numbers come from its report’s data (version 39cbd5a9, 8–9 Dec). Progress bands are the hero’s x between the spawn and the exit centre, rounded to the nearest tenth, so p50 means 45–55 %. Stage positions were read from the 0.9.2 levels built the way the game builds them (data/stage-map-genyard.txt). The summit simulations run the real engine (data/summit-sim.txt). Fit-test durations come from <code>/player_fit_tests</code>; errors from <code>dbt_p4d_game_errors_per_gameplay</code>.</p>
</main>
</body>
</html>`

writeFileSync(join(root, 'report.html'), html)
console.log('report.html', html.length, 'model today', mmss(model(base)), mmss(modelCap(base)), 'measured', mmss(mean), 'A', mmss(model(scen[1][1])), mmss(modelCap(scen[1][1])), 'A–C', mmss(model(scen[4][1])), mmss(modelCap(scen[4][1])))
