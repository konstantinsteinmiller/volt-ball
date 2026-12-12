// node build.mjs — writes ../report.html from ../data (P4D query results, fit-test day 7 Dec 2026 only) and the prose below.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const J = (p) => JSON.parse(readFileSync(join(root, p)))
const A = J('data/labels.json').rows, AD = J('data/labelsDev.json').rows
const B = J('../p4d-events-0.8.6/data/labels.json').rows, BD = J('../p4d-events-0.8.6/data/labelsDev.json').rows
const fit = J('data/fit-tests.json').data
const geo = J('data/stage-geometry.json')
const style = readFileSync(join(here, 'style.css.html'), 'utf8')

const sum = (R, c, a, l) => R.filter((r) => r.category === c && (a == null || r.action === a) && (l == null || r.label === l)).reduce((s, r) => s + r.gameplays, 0)
const sumD = (R, v, c, a, l) => R.filter((r) => r.device_category === v && r.category === c && (a == null || r.action === a) && (l == null || r.label === l)).reduce((s, r) => s + r.gameplays, 0)
const g = (c, a, l) => sum(A, c, a, l), b = (c, a, l) => sum(B, c, a, l)
const pc = (x, n) => `${Math.round(100 * x / n)} %`
const pc1 = (x, n) => `${(100 * x / n).toFixed(1)} %`
const mmss = (x) => { const s = Math.round(x); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }

// ── the fit tests ───────────────────────────────────────────────────────────
const test = (id) => { const a = fit.find((x) => x.id.startsWith(id)).attributes; const d = a.durations.map(Number).sort((x, y) => x - y); return { a, d, N: d.length, mean: d.reduce((x, y) => x + y, 0) / d.length } }
const T = test('69024117'), T86a = test('1f3dad0a'), T86b = test('b48fbeaa'), T75 = test('486d0136')
const durs = T.d, N = T.N, mean = T.mean
const q = (p) => durs[Math.min(N - 1, Math.floor(p * N))]

// ── bars ────────────────────────────────────────────────────────────────────
const bars = (items, { max, drops = true, cls = '' } = {}) => {
  const top = max ?? Math.max(...items.map((i) => i.v))
  let out = '<div class="bars">'
  items.forEach((it, k) => {
    out += `<div class="lbl" title="${it.l}">${it.l}</div><div class="track"><div class="fill ${it.cls ?? cls}" style="width:${(100 * it.v / top).toFixed(1)}%"></div></div><div class="v">${it.v}</div>`
    if (it.note) out += `<div class="drop">${it.note}</div>`
    else if (drops && k > 0 && items[k - 1].v - it.v >= 12) {
      const d = items[k - 1].v - it.v
      out += `<div class="drop">−${d} (${Math.round(100 * d / items[k - 1].v)} %)</div>`
    }
  })
  return out + '</div>'
}
const edges = [[0, 15, '0–15 s'], [15, 30, '15–30 s'], [30, 60, '30–60 s'], [60, 90, '1–1.5 min'], [90, 120, '1.5–2 min'], [120, 180, '2–3 min'], [180, 240, '3–4 min'], [240, 300, '4–5 min'], [300, 360, '5–6 min'], [360, 480, '6–8 min'], [480, 600, '8–10 min'], [600, 900, '10–15 min'], [900, 1200, '15–20 min'], [1200, 1e9, `20+ min (max ${Math.round(durs[N - 1] / 60)})`]]
const hist = edges.map(([a, c, l]) => ({ l, v: durs.filter((x) => x >= a && x < c).length, cls: a >= 480 ? 'b2' : '' }))

// ── time share by segment ───────────────────────────────────────────────────
const tot = durs.reduce((x, y) => x + y, 0)
const segs = [[0, 60, 'under 1 min'], [60, 120, '1–2 min'], [120, 240, '2–4 min'], [240, 480, '4–8 min'], [480, 900, '8–15 min'], [900, 1e9, '15 min +']].map(([a, c, l]) => { const s = durs.filter((x) => x >= a && x < c); return { l, n: s.length, t: s.reduce((x, y) => x + y, 0) } })
const capMean = (c) => durs.reduce((s, x) => s + Math.max(x, c), 0) / N

// ── active-play survival (played marks) and the per-minute quit rate ────────
const S1 = g('reach', 'S01', 'first'), S1b = b('reach', 'S01', 'first')
const marks = ['s15', 's30', 's45', 'm1', 'm2', 'm3', 'm5', 'm8', 'm10', 'm15']
const markLbl = { s15: '15 s', s30: '30 s', s45: '45 s', m1: '1 min', m2: '2 min', m3: '3 min', m5: '5 min', m8: '8 min', m10: '10 min', m15: '15 min' }
const surv = Object.fromEntries(marks.map((m) => [m, g('played', m) / S1]))
const survB = Object.fromEntries(marks.map((m) => [m, b('played', m) / S1b]))
const hz = (a, c, mins) => 1 - Math.pow(surv[c] / surv[a], 1 / mins)
const hazards = [['m1', 'm2', 1, '1 → 2 min'], ['m2', 'm3', 1, '2 → 3 min'], ['m3', 'm5', 2, '3 → 5 min'], ['m5', 'm8', 3, '5 → 8 min'], ['m8', 'm10', 2, '8 → 10 min'], ['m10', 'm15', 5, '10 → 15 min']]

// ── stages ──────────────────────────────────────────────────────────────────
const ST = ['S01', 'S02', 'S03', 'S04', 'S05', 'S06']
const stName = { S01: 'Spark', S02: 'Gap Run', S03: 'Generator Yard', S04: 'Conductor', S05: 'Gunner (boss)', S06: 'Threshold' }
const reach = (R, s) => sum(R, 'reach', s, 'first')
const clears = (R, s) => R.filter((r) => r.category === 'time' && r.action === s).reduce((x, r) => x + r.gameplays, 0)
const inputs = (R, s) => R.filter((r) => r.category === 'first_input' && r.action === s && r.label !== 'never').reduce((x, r) => x + r.gameplays, 0)
const prog = (s, labels) => [{ l: 'started', v: g('reach', s, 'first') }, ...labels.map(([p, l]) => ({ l: `${p} ${l}`, v: g('prog', s, p) }))]
const P = {
  S01: prog('S01', [['p10', 'past the run-in capsules'], ['p20', 'low block + slabs'], ['p30', 'the slabs'], ['p40', 'first walker (p32)'], ['p50', 'the 110 gate (p43)'], ['p60', 'second walker + mid drop'], ['p70', 'chimney (p65–69)'], ['p80', 'chimney top'], ['p90', 'the gate floor'], ['p100', 'at / over the guardian tank']]),
  S02: prog('S02', [['p10', 'the charged field'], ['p20', 'dash gap 1'], ['p30', 'dash gap 2'], ['p40', 'static yard'], ['p50', 'mid drop (p44) + vault (p46–50)'], ['p60', 'vault door'], ['p70', 'armor turret, carrier drop'], ['p80', 'armored turret ledges'], ['p90', 'shielded walker + its door (p79–85)'], ['p100', 'gate guardian']]),
  S03: prog('S03', [['p10', 'walker ledge + drone'], ['p20', 'pillar turret'], ['p30', 'charger, tower door (p30)'], ['p40', 'in the tower'], ['p50', 'tower top'], ['p60', 'robot yard'], ['p70', ''], ['p80', 'turrets on the roof (p72–78)'], ['p90', 'turret, tank (p89–93)'], ['p100', 'guardian turret']]),
  S04: prog('S04', [['p10', 'first walker'], ['p20', 'burst switch, mech'], ['p30', 'siege tank (p34)'], ['p40', 'door (p40)'], ['p50', 'carrier drop, shielded'], ['p60', 'switch + drifter'], ['p70', 'the lethal-pit bridge, tower door'], ['p80', 'the 5-room tower'], ['p90', 'tower top'], ['p100', 'exit']]),
  S05: prog('S05', [['p20', ''], ['p30', ''], ['p40', ''], ['p50', ''], ['p60', ''], ['p70', ''], ['p80', ''], ['p90', ''], ['p100', 'boss down']])
}
const gateIn = g('prog', 'S01', 'p100'), gateOut = clears(A, 'S01'), gateInB = b('prog', 'S01', 'p100'), gateOutB = clears(B, 'S01')
P.S01[10].note = `then only ${gateOut} clear Spark: ${gateIn - gateOut} (${pc(gateIn - gateOut, gateIn)}) stand at the tank and never get through. ${g('stuck', 'S01', 'p100')} of them stood there 30 s`
P.S04[9].note = `−${P.S04[8].v - P.S04[9].v} (${pc(P.S04[8].v - P.S04[9].v, P.S04[8].v)}): the five-room tower, the same wall as in 0.8.6`

// ── per-device ──────────────────────────────────────────────────────────────
const devRow = (v, label) => {
  const r = (R, c, a, l) => sumD(R, v, c, a, l)
  const cells = (R) => { const st = r(R, 'reach', 'S01', 'first'); return [st, r(R, 'prog', 'S01', 'p10') / st, r(R, 'prog', 'S01', 'p100') / st, r(R, 'reach', 'S02', 'first') / st, r(R, 'reach', 'S03', 'first') / st, r(R, 'reach', 'S04', 'first') / st, r(R, 'played', 'm3') / st, r(R, 'played', 'm8') / st] }
  const a = cells(AD), o = cells(BD)
  const f = (k) => `<td class="n">${Math.round(100 * a[k])} %<span class="note"> / ${Math.round(100 * o[k])}</span></td>`
  return `<tr><td>${label}</td><td class="n">${a[0]}<span class="note"> / ${o[0]}</span></td>${[1, 2, 3, 4, 5, 6, 7].map(f).join('')}</tr>`
}

// ── the rank model: who ends where, and what 8 minutes takes ────────────────
const shares = [1, ...['S02', 'S03', 'S04', 'S05'].map((s) => reach(A, s) / S1)]
const cuts = [...shares.slice(1).map((s) => Math.round((1 - s) * N)), N]
let lo = 0
const groups = cuts.map((c) => { const a = durs.slice(lo, c); lo = c; return { n: a.length, mean: a.reduce((x, y) => x + y, 0) / a.length, lo: a[0], hi: a[a.length - 1] } })
const groupNames = ['ended in Spark', 'ended in Gap Run', 'ended in Generator Yard', 'ended in Conductor', 'reached the Gunner (stage 5) or further']
const gm = groups.map((x) => x.mean)
const model = (c) => { const r = [1]; for (const x of c) r.push(r[r.length - 1] * x); let s = 0; for (let k = 0; k < 5; k++) s += (r[k] - (r[k + 1] ?? 0)) * gm[k]; return s }
const base = [reach(A, 'S02') / S1, reach(A, 'S03') / reach(A, 'S02'), reach(A, 'S04') / reach(A, 'S03'), reach(A, 'S05') / reach(A, 'S04')]
const gapFix = (P.S02[9].v / P.S02[8].v < 0.92) ? 0.92 / (P.S02[9].v / P.S02[8].v) : 1
const towerFix = 0.75 / (P.S04[9].v / P.S04[8].v)
const sparkGate = (gateIn / S1) * 0.95
const scen = [
  ['Today (0.9.0)', base],
  ['① Spark’s guardian gets 95 % through (today 80 %)', [sparkGate, base[1], base[2], base[3]]],
  ['② Half the hand-over no-shows play on', [base[0], base[1] * 1.06, base[2] * 1.05, base[3]]],
  ['③ Gap Run’s armor yard keeps 92 % (today 82 %)', [base[0], base[1] * gapFix, base[2], base[3]]],
  ['④ Conductor’s tower keeps 75 % (today 48 %)', [base[0], base[1], base[2], base[3] * towerFix]],
  ['①–④ together', [sparkGate, base[1] * gapFix * 1.06, base[2] * 1.05, base[3] * towerFix]],
  ['Every stage keeps 60 % of its players', [0.6, 0.6, 0.6, 0.6]],
  ['Every stage keeps 70 % of its players', [0.7, 0.7, 0.7, 0.7]]
]
const scenRows = scen.map(([l, c], k) => `<tr${k === 5 ? ' style="font-weight:600"' : ''}><td>${l}</td>${c.map((x) => `<td class="n">${Math.round(100 * x)} %</td>`).join('')}<td class="n">${mmss(model(c))}</td></tr>`).join('')

// ── 0.9.0 vs 0.8.6, the changes that shipped ────────────────────────────────
const cmp = (label, x, y, nX, nY, verdict, cls) => `<tr><td>${label}</td><td class="n">${pc1(x, nX)}</td><td class="n">${pc1(y, nY)}</td><td><span class="tag ${cls}">${verdict}</span></td></tr>`

// hand-overs: sessions that loaded the stage but never pressed anything on it
const noInput = (s) => reach(A, s) - inputs(A, s), noInputB = (s) => reach(B, s) - inputs(B, s)

const sp = geo[0], gr = geo[1]
const tank = sp.enemies.find((e) => e.g)

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Volt Ball 0.9.0 Event Analysis</title>
${style}
</head>
<body>
<main>

<h1>Volt Ball 0.9.0: why the average stays at 4 minutes, and what 8 takes</h1>
<p class="sub">P4D Player Fit Test on “Volt Ball 0.9.0” (version <code>f8faa964</code>, commit <code>26b6f36</code>): any device, landscape, ${N} players, 7 Dec 2026, average ${mmss(mean)}. The game events are those of 7 Dec only: ${g('game', 'loading')} game loads (${sumD(AD, 'desktop', 'game', 'loading')} desktop, ${sumD(AD, 'mobile', 'game', 'loading')} phone, ${sumD(AD, 'tablet', 'game', 'loading')} tablet), ${g('session', 'first', 'yes')} of them first visits. The 103 loads of this version on 5 Dec are left out because they came before the test. Compared with the 0.8.6 test (5 Dec, ${S1b} sessions). Read on 7 Dec 2026 from P4D’s query API. Raw results are in <code>data/</code>, and <code>scripts/build.mjs</code> builds this page from them.</p>

<nav>
<a href="#headline">Headline</a><a href="#changed">What 0.9.0 changed</a><a href="#playtime">Where the 4:00 comes from</a><a href="#eight">What 8 minutes takes</a>
<a href="#funnel">Stage funnel</a><a href="#spark">① Spark’s gate</a><a href="#handover">② Hand-overs</a><a href="#gaprun">③ Gap Run</a><a href="#deep">④ Generator Yard + Conductor</a>
<a href="#bored">Bored or stuck?</a><a href="#devices">Devices</a><a href="#actions">Actions, ranked</a><a href="#hook">The attention hook</a><a href="#analytics">Analytics gaps</a>
</nav>

<div class="kpis" id="headline">
<div class="kpi warn"><b>${mmss(mean)}</b><span>average playtime. The two 0.8.6 tests had ${mmss(T86a.mean)} and ${mmss(T86b.mean)}: three 500-player tests within 3 s of each other. Goal 8:00</span></div>
<div class="kpi good"><b>${pc(gateIn, S1)}</b><span>of the players reach Spark’s exit now (0.8.6: ${pc(gateInB, S1b)}). The spawn, the lowered gate and the chimney all lose fewer</span></div>
<div class="kpi bad"><b>${gateIn - gateOut}</b><span>of them (${pc(gateIn - gateOut, gateIn)}) then stand at the guardian tank and never get through. The biggest single leak again (0.8.6: ${gateInB - gateOutB}, ${pc(gateInB - gateOutB, gateInB)})</span></div>
<div class="kpi warn"><b>${pc(reach(A, 'S02'), S1)} / ${pc(reach(A, 'S03'), S1)} / ${pc(reach(A, 'S04'), S1)} / ${pc(reach(A, 'S05'), S1)}</b><span>reached stage 2 / 3 / 4 / 5 (0.8.6: ${pc(reach(B, 'S02'), S1b)} / ${pc(reach(B, 'S03'), S1b)} / ${pc(reach(B, 'S04'), S1b)} / ${pc(reach(B, 'S05'), S1b)})</span></div>
<div class="kpi"><b>${pc(segs[4].t + segs[5].t, tot)}</b><span>of all playtime comes from the ${segs[4].n + segs[5].n} players (${pc(segs[4].n + segs[5].n, N)}) who stay 8 minutes or more</span></div>
<div class="kpi bad"><b>${mmss(capMean(180))}</b><span>would be the average even if <i>nobody</i> left before 3 minutes. Fixing early quits alone cannot reach 8:00</span></div>
</div>

<div class="card">
<h3>The answer in seven lines</h3>
<ol>
<li><b>0.9.0 fixed the inside of Spark, and the average did not move.</b> ${pc(gateIn, S1)} reach Spark’s exit (was ${pc(gateInB, S1b)}), but only ${pc(reach(A, 'S02'), S1)} get out of it (was ${pc(reach(B, 'S02'), S1b)}), and no more players than before reach stage 3. The players gained inside Spark were lost at the next wall: first the gate, then Gap Run. Their stuck seconds used to count as playtime too.</li>
<li><b>Spark’s guardian tank does not work as a lesson.</b> ${gateIn} players reach it, ${gateOut} get through. A simulation of a player who holds right and jumps shows why: the tank is jumped over in one hop, the sealed gate does not stop the ball, and the ball ends up against the stage’s right edge with the tank behind it. Fire pressed there goes the wrong way. One turn-and-tap kills the tank.</li>
<li><b>Every stage hand-over loses about one player in ten who never presses a key on the new stage</b> (${noInput('S02')} on Gap Run, ${noInput('S03')} on Generator Yard). A cleared stage is still a natural place to stop.</li>
<li><b>Gap Run’s armor yard is the next wall:</b> the shielded walker and the door behind it lose ${P.S02[8].v - P.S02[9].v} players (${pc(P.S02[8].v - P.S02[9].v, P.S02[8].v)}, 0.8.6: ${pc(b('prog', 'S02', 'p80') - b('prog', 'S02', 'p90'), b('prog', 'S02', 'p80'))}). The new mid-stage airship drop lands its walker in the vault lesson (44 % along, the burst sign is at 46 %).</li>
<li><b>Conductor’s five-room tower still loses half of the players who enter it</b> (${P.S04[8].v} → ${P.S04[9].v}). These are the best players in the test: they have already played 10 minutes.</li>
<li><b>Each stage a player gets past roughly doubles their session:</b> Spark-only players average ${Math.round(gm[0])} s, Gap Run ${Math.round(gm[1])} s, Generator Yard ${mmss(gm[2])}, Conductor ${mmss(gm[3])}. The average is set by how many players get past each stage end.</li>
<li><b>Fixing the four leaks above reaches about ${mmss(model(scen[5][1]))}.</b> 8:00 needs about 70 % of the players to go on at every one of the first four stage ends; today it is 34–51 %. That takes structural reasons to go on: a boss early, and a reward at every clear (see <a href="#eight">What 8 minutes takes</a>).</li>
</ol>
<div class="callout"><b>No 5-minute cohort in this test either.</b> Only ${durs.filter((x) => x >= 290 && x < 310).length} of ${N} durations fall between 4:50 and 5:10. P4D’s playtime chart rounds into wide bins, and its 75th percentile is ${q(0.75)} s: a quarter of the players play 4½ minutes or more. The real 5–10 minute group (${durs.filter((x) => x >= 300 && x < 600).length} players) ends on Generator Yard and Conductor, in their towers.</div>
</div>

<h2 id="changed">What 0.9.0 changed, measured</h2>
<div class="card scroll">
<table>
<tr><th>Change (0.8.6 report action)</th><th class="n">0.9.0</th><th class="n">0.8.6</th><th>Verdict</th></tr>
${cmp('Storm Flutter at 2 s, the opening drop: still playing at 15 s', g('played', 's15'), b('played', 's15'), S1, S1b, 'worked: +6 pts', 'fixed')}
${cmp('…still playing at 1 min', g('played', 'm1'), b('played', 'm1'), S1, S1b, 'gone by 1 min', 'watch')}
${cmp('Lowered gate (110 tall): Spark p40 → p50 lost', g('prog', 'S01', 'p40') - g('prog', 'S01', 'p50'), b('prog', 'S01', 'p40') - b('prog', 'S01', 'p50'), S1, S1b, 'worked', 'fixed')}
${cmp('Stuck at the gate (stuck S01 p40)', g('stuck', 'S01', 'p40'), b('stuck', 'S01', 'p40'), S1, S1b, 'worked', 'fixed')}
${cmp('Reach Spark’s exit (p100)', gateIn, gateInB, S1, S1b, 'worked: +11 pts', 'fixed')}
${cmp('Guardian tank: of those at the exit, cleared Spark', gateOut, gateOutB, gateIn, gateInB, 'worse', 'open')}
${cmp('Stuck 30 s at Spark’s exit', g('stuck', 'S01', 'p100'), b('stuck', 'S01', 'p100'), S1, S1b, 'worse', 'open')}
${cmp('Gap Run: died at the charged field (death_at S02 p10)', g('death_at', 'S02', 'p10'), b('death_at', 'S02', 'p10'), S1, S1b, 'worked: −6 pts', 'fixed')}
${cmp('Gap Run: stuck at the field (stuck S02 p10)', g('stuck', 'S02', 'p10'), b('stuck', 'S02', 'p10'), S1, S1b, 'worked', 'fixed')}
${cmp('Gap Run: stuck at the vault (stuck S02 p50)', g('stuck', 'S02', 'p50'), b('stuck', 'S02', 'p50'), S1, S1b, 'worse (the mid drop lands here)', 'open')}
${cmp('Gap Run: of those who start it, cleared', P.S02[10].v, b('prog', 'S02', 'p100'), reach(A, 'S02'), reach(B, 'S02'), 'slightly worse', 'open')}
${cmp('Generator Yard tower: stuck in the climb (stuck S03 p40)', g('stuck', 'S03', 'p40'), b('stuck', 'S03', 'p40'), S1, S1b, 'better', 'fixed')}
${cmp('Conductor B-side open on the first visit: entered', g('bside', 'S04', 'enter'), b('bside', 'S04', 'enter'), reach(A, 'S04'), reach(B, 'S04'), `${g('bside', 'S04', 'won')} won its core`, 'fixed')}
${cmp('Conductor: of those who start it, cleared', P.S04[10].v, b('prog', 'S04', 'p100'), reach(A, 'S04'), reach(B, 'S04'), 'better (small n)', 'watch')}
${cmp('Reached the Gunner (stage 5)', reach(A, 'S05'), reach(B, 'S05'), S1, S1b, 'better (small n)', 'watch')}
</table>
<p class="note">Shares are of the sessions that started Spark (${S1} and ${S1b}), except where the row says “of those”. With about 500 sessions a difference under ~4 points is within chance.</p>
</div>

<h2 id="playtime">Where the ${mmss(mean)} comes from</h2>
<div class="two">
<div class="card">
<h3>Playtime, ${N} players (P4D durations)</h3>
${bars(hist, { drops: false })}
<p class="note">Median ${q(0.5)} s, 75th percentile ${q(0.75)} s, 90th ${q(0.9)} s. ${pc(durs.filter((x) => x < 60).length, N)} leave inside a minute, ${pc(durs.filter((x) => x < 120).length, N)} inside two.</p>
</div>
<div class="card">
<h3>Who the playtime comes from</h3>
<table>
<tr><th>Played</th><th class="n">players</th><th class="n">share of all playtime</th></tr>
${segs.map((s) => `<tr><td>${s.l}</td><td class="n">${s.n}</td><td class="n">${pc(s.t, tot)}</td></tr>`).join('')}
</table>
<p class="note">The ${segs[0].n + segs[1].n} players who leave within 2 minutes are ${pc(segs[0].n + segs[1].n, N)} of the test and ${pc(segs[0].t + segs[1].t, tot)} of its playtime. If none of them had left before 3 minutes, the average would be ${mmss(capMean(180))}.</p>
</div>
</div>

<div class="card">
<h3>Still playing after… (active play, the game’s own clock)</h3>
<table>
<tr><th>after</th>${marks.map((m) => `<th class="n">${markLbl[m]}</th>`).join('')}</tr>
<tr><td>0.9.0</td>${marks.map((m) => `<td class="n">${Math.round(100 * surv[m])} %</td>`).join('')}</tr>
<tr><td>0.8.6</td>${marks.map((m) => `<td class="n">${Math.round(100 * survB[m])} %</td>`).join('')}</tr>
</table>
<p>The share of the remaining players who leave in each minute: <b>${hazards.map(([a, c, m, l]) => `${l}: ${Math.round(100 * hz(a, c, m))} %`).join(' · ')}</b>.</p>
<p>An 8-minute average means that no more than about <b>12 % of the players still playing leave in any minute</b>, from the first minute on (the average of a steady loss is 1 ÷ the rate). Today 44 % leave in the first minute. Even after minute 3 the rate is still 15–19 %, and it climbs again to ${Math.round(100 * hz('m10', 'm15', 5))} % past 10 minutes, where the long players hit Conductor’s tower.</p>
</div>

<h2 id="eight">What 8 minutes takes</h2>
<div class="card">
<p>The players are ranked by playtime and matched to how far they got (the share reaching each stage). That gives what each group plays:</p>
<table>
<tr><th>Group</th><th class="n">players</th><th class="n">mean playtime</th><th class="n">range</th></tr>
${groups.map((x, k) => `<tr><td>${groupNames[k]}</td><td class="n">${x.n}</td><td class="n">${mmss(x.mean)}</td><td class="n">${mmss(x.lo)}–${mmss(x.hi)}</td></tr>`).join('')}
</table>
<p class="note">Rank model: the true matching is not one-to-one, but P4D gives durations without the stage, and stage depth and playtime go together very closely in every test so far. The last group’s mean is lifted by a few tabs left open (the longest ran ${Math.round(durs[N - 1] / 60)} minutes), so the deep scenarios read high: “70 % everywhere” is 8–10 minutes depending on how those are counted.</p>
<p style="margin-top:12px">Keeping each group’s playtime as it is and changing only how many players go on at each stage end:</p>
<div class="scroll"><table>
<tr><th>Scenario</th><th class="n">Spark → 2</th><th class="n">2 → 3</th><th class="n">3 → 4</th><th class="n">4 → boss</th><th class="n">average</th></tr>
${scenRows}
</table></div>
<p>The model reproduces today’s average (${mmss(model(base))} against ${mmss(mean)} measured). <b>Plugging the four leaks of this report is worth about ${Math.round(model(scen[5][1]) - model(base))} s.</b> That is the biggest step available, but it is not 8 minutes. 8 minutes needs about 70 % of the players to go on at every stage end. Two things raise that across the board, not leak by leak:</p>
<ul>
<li><b>A peak inside the first 4 minutes.</b> The Gunner is stage 5, and ${pc(reach(A, 'S05'), S1)} of the players see it. ${P.S05.at(-1).v} of the ${reach(A, 'S05')} who reach it beat it. Bosses are the game’s best content, and almost nobody gets there. A short boss duel at the end of Gap Run (the Storm Flutter, which already taunts the player on Spark) turns the stage-2 exit from a stopping point into a goal.</li>
<li><b>A reward at every clear that changes the next stage.</b> Today a clear gives a banner. If each of the first four clears handed over something new to use (a weapon, an upgrade bought with capsules, a skin), every stage end would carry a reason to try the next one. Capsules are collected eagerly: ${g('capsules', 'S01', 'c100')} Spark runs took every capsule, ${g('capsules', 'S01', 'c90')} took 90 %. Replay goals are not the lever: you noted nobody replays levels (the secrets map is gone as of today).</li>
<li><b>Shorter stages 3 and 4.</b> Generator Yard and Conductor take 2–8 minutes each, and their towers are where the long players stop. More, shorter stages give more clears, so more rewards, and the walls come in smaller pieces.</li>
</ul>
</div>

<h2 id="funnel">Stage funnel</h2>
<div class="card">
${bars(ST.map((s) => ({ l: `${s} ${stName[s]}`, v: reach(A, s) })))}
<p class="note">Sessions that loaded each stage (<code>reach / Sxx / first</code>). 0.8.6: ${ST.map((s) => reach(B, s)).join(' · ')} of ${S1b}.</p>
</div>

<h2 id="spark">① Spark: the guardian tank</h2>
<div class="two">
<div class="card">
<h3>Spark, furthest tenth reached</h3>
${bars(P.S01)}
<p class="note">Bands are the hero’s x from the spawn (${sp.x0}) to the exit centre (${sp.x1}), rounded to tenths, so a band is ${Math.round((sp.x1 - sp.x0) / 10)} units wide. The tank stands at ${tank.x}–${tank.x + 72}, ${tank.p} % along, so “p100” means the ball reached the tank or got past it.</p>
</div>
<div class="card">
<h3>What happens at the tank</h3>
<p>A simulation on the 0.9.0 build (Spark, ball 360 units before the tank, full Volt):</p>
<ul>
<li><b>A player who holds right and jumps</b> (never fires) clears the 72-tall tank in one hop, runs <i>past</i> the sealed exit (it is the dynamo, not a wall) and ends up at x 3659, about 100 units beyond the exit, wall-jumping against the stage’s boundary (${sp.w}). The tank is now <i>behind</i> them, to the left.</li>
<li><b>In the gap between the tank and the exit, facing the gate, tapping fire:</b> every shot flies right, into nothing. The tank lobs shells: Volt 90 → 38 in 6 s, 4 hits, gate still sealed.</li>
<li><b>The same spot, one press left, then a tap:</b> the tank dies at once and the gate opens.</li>
</ul>
<p>The guardian tip (shown to ${g('tip', 'guardian', 'S01')} players) draws an arrow to the tank, and the bouncing charge icon sits over it. A player holding right, looking at the sealed exit next to them, reads that as “the exit is broken”. ${g('stuck', 'S01', 'p100')} stood 30 s there. The 0.8.6 walker at least walked into the player.</p>
</div>
</div>
<div class="card">
<p><b>The fix is to make it unskippable, not to explain it more:</b> the tether becomes a lightning curtain from the tank up to the sky that the ball bounces off softly (no damage), so the ball always meets the tank head-on. And a fire press while a live guardian is behind the ball, with the sealed exit in front, turns the ball toward the guardian. Any player who presses fire at all then gets through. ${gateIn - gateOut} players are at stake, ${pc(gateIn - gateOut, S1)} of the whole test, worth about +${Math.round(model(scen[1][1]) - model(base))} s on the average.</p>
<p class="note">The rest of Spark: the spawn loses ${P.S01[0].v - P.S01[1].v} (${g('idle', 'S01', 'p0')} sat there 15 s without a press, ${sumD(AD, 'desktop', 'idle', 'S01', 'p0')} of them on desktop, which is 11 % of desktop sessions; see <a href="#devices">Devices</a>). ${g('blocked', 'S01', 'p10')} pushed against the first low block without jumping (${sumD(AD, 'mobile', 'blocked', 'S01') + sumD(AD, 'tablet', 'blocked', 'S01')} on touch), and the jump coach then got ${g('lesson', 'jump', 'done')} of ${g('lesson', 'jump', 'shown')} over it. The chimney loses ${P.S01[7].v - P.S01[8].v} (the wall-jump net rose ${g('stuckwall', 'S01', 'p70')} times).</p>
</div>

<h2 id="handover">② Hand-overs: one player in ten stops at a cleared stage</h2>
<div class="card">
<table>
<tr><th>Stage loaded by itself</th><th class="n">loaded</th><th class="n">never pressed a key on it</th><th class="n">0.8.6</th></tr>
${['S02', 'S03', 'S04'].map((s) => `<tr><td>${s} ${stName[s]}</td><td class="n">${reach(A, s)}</td><td class="n">${noInput(s)} (${pc(noInput(s), reach(A, s))})</td><td class="n">${noInputB(s)} (${pc(noInputB(s), reach(B, s))})</td></tr>`).join('')}
</table>
<p>The road strip on the clear banner did not change this. The banner itself says “done”: 2.6 s of STAGE CLEAR is a natural moment to close the tab. <b>Make the clear a cliffhanger instead:</b> the dynamo’s launch carries the ball straight into the next stage, mid-motion, with no hold. Something is already happening when it lands (the airship drop in view, the Storm Flutter carrying something off toward the right), and the stage’s name slides in small over play. The “stage clear” moment moves to the first seconds of the next stage, where the player is already moving.</p>
</div>

<h2 id="gaprun">③ Gap Run</h2>
<div class="two">
<div class="card">
<h3>Gap Run, furthest tenth reached</h3>
${bars(P.S02)}
<p class="note">Band width ${Math.round((gr.x1 - gr.x0) / 10)} units. Shielded walker (hp 250) at ${gr.enemies.find((e) => e.t === 'shielded' && !e.g).x} (p${gr.enemies.find((e) => e.t === 'shielded' && !e.g).p}), its door at ${gr.doors[1].x} (p${gr.doors[1].p}). Mid drop: a walker at ${gr.drops[0].x} (p${gr.drops[0].p}), a carrier at ${gr.drops[1].x} (p${gr.drops[1].p}).</p>
</div>
<div class="card">
<h3>What it says</h3>
<ul>
<li><b>The charged field is fixed:</b> deaths there fell from ${b('death_at', 'S02', 'p10')} to ${g('death_at', 'S02', 'p10')}, and stuck reports from ${b('stuck', 'S02', 'p10')} to ${g('stuck', 'S02', 'p10')}. The narrower field, the hatch and the ghost worked.</li>
<li><b>The armor yard’s walker and door:</b> p80 → p90 lost ${P.S02[8].v - P.S02[9].v} (0.8.6: ${b('prog', 'S02', 'p80') - b('prog', 'S02', 'p90')}), with ${g('stuck', 'S02', 'p80')} stuck and ${g('death_at', 'S02', 'p80')} deaths there. 250 hp behind a shield means a burst plus about three full charges, while the armored turret behind the player keeps firing. That is the hardest fight in the first ten minutes, on a teaching stage.</li>
<li><b>The vault got harder:</b> ${g('stuck', 'S02', 'p50')} stuck there (was ${b('stuck', 'S02', 'p50')}) and ${g('death_at', 'S02', 'p50')} deaths (was ${b('death_at', 'S02', 'p50')}). The new mid-stage drop puts a walker at ${gr.drops[0].x}, right between the burst ghost (${gr.tut[0].x}) and the burst sign (${gr.signs[1].x}): the player has to fight in the middle of a lesson.</li>
</ul>
<p><b>Fix:</b> the walker’s hp 250 → 100 (one burst and one full charge), and its door opens when the walker dies <i>or</i> the turret does. Move the mid drop to the flat after the second dash gap (about ${gr.x0 + Math.round(0.3 * (gr.x1 - gr.x0))}, p30), away from the vault.</p>
</div>
</div>

<h2 id="deep">④ Generator Yard and Conductor: where the long players stop</h2>
<div class="two">
<div class="card">
<h3>Generator Yard</h3>
${bars(P.S03)}
</div>
<div class="card">
<h3>Conductor</h3>
${bars(P.S04)}
</div>
</div>
<div class="card">
<ul>
<li><b>At the 8-minute mark</b> the ${g('played', 'm8')} players still playing are on Generator Yard (${g('played', 'm8', 'S03')}) and Conductor (${g('played', 'm8', 'S04')}). At 10 minutes, ${g('played', 'm10', 'S04')} of ${g('played', 'm10')} are on Conductor. The game’s most committed players spend their minutes 5–15 in two towers, and most never leave them.</li>
<li><b>Conductor’s tower:</b> ${P.S04[8].v} enter, ${P.S04[9].v} come out the top (0.8.6: ${b('prog', 'S04', 'p80')} → ${b('prog', 'S04', 'p90')}), with ${g('stuck', 'S04', 'p80')} stuck reports. Cut it from five rooms to three, and let the wall-jump net rise after 10 s in every room, not only at the foot.</li>
<li><b>Generator Yard:</b> its losses are spread out (the start ${P.S03[0].v - P.S03[1].v}, the tower door ${P.S03[2].v - P.S03[3].v}, the tower ${P.S03[4].v - P.S03[5].v}, the rooftop turrets ${P.S03[7].v - P.S03[8].v}, the guardian turret ${P.S03[9].v - P.S03[10].v}). Climb stuck reports fell (${g('stuck', 'S03', 'p40')}, was ${b('stuck', 'S03', 'p40')}). Shorten the stage after the tower: the rooftop turrets and the tank before the guardian are a long second act after the climb.</li>
<li><b>The Conductor B-side</b> now opens on the first visit: ${g('bside', 'S04', 'enter')} of ${reach(A, 'S04')} went in, ${g('bside', 'S04', 'won')} won its core, ${g('bside', 'S04', 'back')} came back. It does not cost the stage: ${pc(P.S04[10].v, reach(A, 'S04'))} clear Conductor (0.8.6: ${pc(b('prog', 'S04', 'p100'), reach(B, 'S04'))}).</li>
<li><b>The Gunner:</b> ${P.S05.at(-1).v} of ${reach(A, 'S05')} beat it, then ${reach(A, 'S06')} load stage 6. The boss works. The problem is that ${pc(reach(A, 'S05'), S1)} of the players get there.</li>
</ul>
</div>

<h2 id="bored">Bored or stuck?</h2>
<div class="card scroll">
<table>
<tr><th>Stage</th><th class="n">stuck 30 s (any tenth)</th><th class="n">idle 15 s (any tenth)</th><th class="n">deaths reported</th><th>reads as</th></tr>
${['S01', 'S02', 'S03', 'S04'].map((s) => { const st = g('stuck', s), id = g('idle', s), d = g('death_at', s); return `<tr><td>${s} ${stName[s]}</td><td class="n">${st}</td><td class="n">${id}</td><td class="n">${d}</td><td>${st > 2 * id ? 'walls, not boredom' : 'mixed'}</td></tr>` }).join('')}
</table>
<p>As in 0.8.6, players leave at walls rather than out of boredom. The only idle hotspot is the spawn: ${g('idle', 'S01', 'p0')} sessions without a press for 15 s there, ${sumD(AD, 'desktop', 'idle', 'S01', 'p0')} of them desktop. Counts are sessions that sent the event at least once, so they are not exclusive.</p>
</div>

<h2 id="devices">Devices: the test had more phones and weaker hardware</h2>
<div class="card scroll">
<table>
<tr><th>Device</th><th class="n">started</th><th class="n">past p10</th><th class="n">Spark exit</th><th class="n">stage 2</th><th class="n">stage 3</th><th class="n">stage 4</th><th class="n">3 min</th><th class="n">8 min</th></tr>
${devRow('desktop', 'Desktop')}${devRow('mobile', 'Phone')}${devRow('tablet', 'Tablet')}
</table>
<p class="note">0.9.0, then 0.8.6 after the slash.</p>
<ul>
<li><b>The audience shifted:</b> ${pc(g('session', 'start', 'touch'), S1)} touch sessions (0.8.6: ${pc(b('session', 'start', 'touch'), S1b)}), ${pc(g('perf', 'boot', 'weak-gpu'), S1)} flagged weak GPU at boot (0.8.6: ${pc(b('perf', 'boot', 'weak-gpu'), S1b)}), median frame rate ${T.a.fps_median} (0.8.6 tests: ${T86a.a.fps_median}, ${T86b.a.fps_median}). Phones played shorter in every test, so this mix cost a few seconds of average that the build did not lose.</li>
<li><b>Desktop:</b> ${pc(sumD(AD, 'desktop', 'reach', 'S01', 'first') - sumD(AD, 'desktop', 'prog', 'S01', 'p10'), sumD(AD, 'desktop', 'reach', 'S01', 'first'))} never get 350 units from the spawn (phones: ${pc(sumD(AD, 'mobile', 'reach', 'S01', 'first') - sumD(AD, 'mobile', 'prog', 'S01', 'p10'), sumD(AD, 'mobile', 'reach', 'S01', 'first'))}). The focus prompt showed in ${g('focus', 'prompt', 'S01')} Spark sessions and focus came in ${g('focus', 'gained', 'S01')}. And ${pc(sumD(AD, 'desktop', 'prog', 'S01', 'p100') - sumD(AD, 'desktop', 'reach', 'S02', 'first'), sumD(AD, 'desktop', 'prog', 'S01', 'p100'))} of the desktop players who reach the tank never get through (phones ${pc(sumD(AD, 'mobile', 'prog', 'S01', 'p100') - sumD(AD, 'mobile', 'reach', 'S02', 'first'), sumD(AD, 'mobile', 'prog', 'S01', 'p100'))}). Keyboard players hold → and press fire, which is exactly the simulated runner.</li>
</ul>
</div>

<h2 id="actions">Actions, ranked</h2>

<div class="card act p1">
<div class="head"><h3>1. Spark’s guardian: unskippable, and fire turns toward it</h3><span><span class="tag open">${gateIn - gateOut} players</span><span class="tag watch">≈ +${Math.round(model(scen[1][1]) - model(base))} s</span></span></div>
<ul>
<li>The tether becomes a lightning curtain from the tank to the top of the screen: solid for the ball (a soft bounce back, no damage) while the tank lives, gone with it. The ball can no longer jump the tank, so it always faces it.</li>
<li>Belt and braces: a fire press while the ball stands between a live guardian and its sealed exit turns the ball toward the guardian first.</li>
<li>The sealed exit is a closed door you bump into (it already knocks), not a dynamo you run past. Nothing past it but the boundary.</li>
<li>Watch: <code>time / S01</code> ÷ <code>prog / S01 / p100</code>, today ${pc(gateOut, gateIn)}, target ≥ 95 %.</li>
</ul>
</div>

<div class="card act p1">
<div class="head"><h3>2. A clear is a launch, not a stop</h3><span><span class="tag open">≈ ${noInput('S02') + noInput('S03') + noInput('S04')} players at three hand-overs</span><span class="tag watch">≈ +${Math.round(model(scen[2][1]) - model(base))} s</span></span></div>
<ul>
<li>The dynamo’s launch carries straight into the next stage, mid-motion: no STAGE CLEAR hold. The banner and the road strip shrink to a strip that slides over the first seconds of play.</li>
<li>The first second of each stage already holds something to react to: the opening drop in view, a capsule row under the ball’s landing.</li>
<li>Watch: sessions that load a stage and never press on it (today ${noInput('S02')} / ${noInput('S03')} / ${noInput('S04')}).</li>
</ul>
</div>

<div class="card act p2">
<div class="head"><h3>3. Gap Run: a fair armor yard, and the drop out of the lesson</h3><span><span class="tag open">≈ ${P.S02[8].v - P.S02[9].v} players</span><span class="tag watch">≈ +${Math.round(model(scen[3][1]) - model(base))} s</span></span></div>
<ul>
<li>The shielded walker 250 → 100 hp. Its door opens when it dies <i>or</i> when the armored turret does.</li>
<li>Move Gap Run’s mid drop from the vault (p44) to the flat after the second dash gap (p30). The vault stays a lesson with nothing else in it.</li>
<li>Watch: <code>prog S02 p90 ÷ p80</code>, today ${pc(P.S02[9].v, P.S02[8].v)}, target ≥ 92 %.</li>
</ul>
</div>

<div class="card act p2">
<div class="head"><h3>4. Conductor’s tower: three rooms, a net in each</h3><span><span class="tag open">≈ ${P.S04[8].v - P.S04[9].v} of the best players</span><span class="tag watch">≈ +${Math.round(model(scen[4][1]) - model(base))} s</span></span></div>
<ul>
<li>Five rooms → three. The wall-jump net rises after 10 s without progress in every room.</li>
<li>Watch: <code>prog S04 p90 ÷ p80</code>, today ${pc(P.S04[9].v, P.S04[8].v)}, target ≥ 75 %.</li>
</ul>
</div>

<div class="card act p2">
<div class="head"><h3>5. A boss at the end of Gap Run</h3><span><span class="tag watch">the first peak, at minute 3–4 instead of minute 12+</span></span></div>
<ul>
<li>The Storm Flutter, which taunts the player on Spark, is fought at Gap Run’s gate: a short duel (two phases, about 45 s) instead of the shielded guardian. Its defeat hands over the first new weapon, which today waits for the Gunner.</li>
<li>Generator Yard’s guardian turret becomes a mini-boss in the same way later.</li>
</ul>
</div>

<div class="card act p2">
<div class="head"><h3>6. Every clear hands over something new</h3><span><span class="tag watch">raises every stage’s continuation, not one leak</span></span></div>
<ul>
<li>Capsules become a currency spent between stages (the road strip is the shop): a longer Volt bar, a faster charge, a skin. Each first clear of stages 1–4 also unlocks one thing outright.</li>
<li>Show the next unlock on the road strip at every clear: “2 stages to the Storm Cannon”.</li>
</ul>
</div>

<div class="card act p3">
<div class="head"><h3>7. Desktop spawn: an attract loop</h3><span><span class="tag open">≈ ${sumD(AD, 'desktop', 'reach', 'S01', 'first') - sumD(AD, 'desktop', 'prog', 'S01', 'p10')} desktop players</span></span></div>
<ul>
<li>No input for 3 s after the arrival: the ghost rolls the first 300 units and back, the → and Space keycaps pulse over the ball, and the focus prompt covers the whole canvas (“click to play”) while the frame has no focus.</li>
</ul>
</div>

<div class="card act p3">
<div class="head"><h3>8. Shorter second acts</h3><span><span class="tag watch">the 5–10 minute group</span></span></div>
<ul>
<li>Generator Yard ends shortly after its tower (the rooftop turrets and the tank before the guardian go, or move to a later stage). The first four stages get shorter, so more clears and more rewards come per minute.</li>
</ul>
</div>

<h2 id="hook">The attention hook</h2>
<div class="card">
<p><b>What the data says about the 0.9.0 opening:</b> the Storm Flutter 2 s after the lightning arrival and the opening drop raised “still playing at 15 s” from ${pc(b('played', 's15'), S1b)} to ${pc(g('played', 's15'), S1)}. At 45 s it is still ${pc(g('played', 's45'), S1)} against ${pc(b('played', 's45'), S1b)}, and by 1 minute the difference is gone (${pc(g('played', 'm1'), S1)} vs ${pc(b('played', 'm1'), S1b)}). The hook buys attention, but the first minute does not yet turn it into a reason to stay. The airship came into view in ${pc(g('hook', 'S01', 'seen'), S1)} of the sessions, and its drone was shot in only ${pc(g('hook', 'S01', 'shot'), S1)}. The new mid-Spark drop fell in ${g('hook', 'S01', 'drop')} sessions.</p>
<p><b>What would turn attention into play:</b></p>
<ul>
<li><b>A guaranteed first kill inside 20 s, with a payout.</b> Today 3 players in 4 never shoot the opening drone, and the first fire many of them press is at the tank. Let the Storm Flutter fly-by drop a slow, fat drone that drifts straight at the ball, and pop it for a burst of capsules. The fire lesson (${g('lesson', 'energy', 'done')} of ${g('lesson', 'energy', 'shown')} learn it) then has a target in front of the ball.</li>
<li><b>The Storm Flutter as the run’s rival</b> (action 5): it taunts on Spark, steals the dynamo’s spark at Spark’s exit, and flees to the right. The player has a reason to follow from the first 10 seconds, and a fight to look forward to at minute 3.</li>
<li><b>Life in the background toward the right:</b> lightning striking a far tower every 6–8 s, sparks running along the power lines toward the exit. It shows the way and tells the player the world goes on.</li>
</ul>
</div>

<h2 id="analytics">Analytics gaps to close before the next fit test</h2>
<div class="card">
<ul>
<li><b>Guardians:</b> <code>gate / S01 / knock</code> (the ball touched a sealed exit), <code>gate / S01 / past</code> (the ball stood beyond the guardian with it alive), <code>gate / S01 / open</code>. Today the tank’s story had to come from a simulation.</li>
<li><b>First shot:</b> <code>first / shot / S01</code> with the progress band. Only the opening drone’s <code>hook / shot</code> hints at who ever fires.</li>
<li><b>Hand-overs:</b> <code>clear / Sxx / banner</code> when the clear shows. Today a player who closed the tab during the banner still “reaches” the next stage.</li>
<li><b>Towers:</b> progress there is x only, so a climb reads as stuck. Send the room (<code>room / S04 / r3</code>).</li>
<li><b>Mid drops:</b> <code>hook / S02 / dropshot</code> when the dropped foe dies, and <code>dropdeath</code> when it kills the ball.</li>
</ul>
<p class="note">Method: counts are P4D <code>gameplays</code> per (category, action, label) from <code>dbt_p4d_game_events_v2</code>, version f8faa964, date = 7 Dec 2026 (the test day), so each count is the number of sessions that sent that event at least once. 0.8.6 numbers are from its report’s data (version 2eaab87a, date ≥ 4 Dec, ${S1b} sessions). Progress bands are the hero’s x between the spawn and the exit centre, rounded to tenths (analytics.js <code>tens</code>). Stage geometry was dumped from the 0.9.0 build (<code>data/stage-geometry.json</code>). Fit-test durations come from <code>/player_fit_tests</code>. Spark clears are <code>time / S01</code>. “Never pressed” is <code>reach</code> minus all <code>first_input</code> rows except “never” (a session that leaves without pressing sends nothing).</p>
</div>

</main>
</body>
</html>
`
writeFileSync(join(root, 'report.html'), html)
console.log('report.html', html.length)
