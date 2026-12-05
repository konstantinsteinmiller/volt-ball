// node build.mjs — writes ../report.html from ../data (P4D query results) and the prose below.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const rows = JSON.parse(readFileSync(join(root, 'data/labels.json'))).rows
const dev = JSON.parse(readFileSync(join(root, 'data/labelsDev.json'))).rows
const fit = JSON.parse(readFileSync(join(root, 'data/fit-tests.json'))).data
const style = readFileSync(join(here, 'style.css.html'), 'utf8')

const g = (c, a, l) => rows.filter((r) => r.category === c && (a == null || r.action === a) && (l == null || r.label === l)).reduce((s, r) => s + r.gameplays, 0)
const gd = (v, c, a, l) => dev.filter((r) => r.device_category === v && r.category === c && (a == null || r.action === a) && (l == null || r.label === l)).reduce((s, r) => s + r.gameplays, 0)

const t = fit.find((x) => x.id.startsWith('1f3dad0a')).attributes
const durs = [...t.durations].sort((a, b) => a - b)
const N = durs.length
const mean = durs.reduce((a, b) => a + b, 0) / N
const prev = fit.find((x) => x.id.startsWith('486d0136')).attributes
const prevMean = prev.durations.reduce((a, b) => a + b, 0) / prev.durations.length
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`

// ── bar rows ────────────────────────────────────────────────────────────────
const bars = (items, { max, drops = true, cls = '' } = {}) => {
  const top = max ?? Math.max(...items.map((i) => i.v))
  let out = '<div class="bars">'
  items.forEach((it, k) => {
    out += `<div class="lbl" title="${it.l}">${it.l}</div><div class="track"><div class="fill ${it.cls ?? cls}" style="width:${(100 * it.v / top).toFixed(1)}%"></div></div><div class="v">${it.v}</div>`
    if (it.note) out += `<div class="drop">${it.note}</div>`
    else if (drops && k > 0 && items[k - 1].v - it.v >= 15) {
      const d = items[k - 1].v - it.v
      out += `<div class="drop">−${d} (${Math.round(100 * d / items[k - 1].v)} %)</div>`
    }
  })
  return out + '</div>'
}

// playtime histogram
const edges = [[0, 15, '0–15 s'], [15, 30, '15–30 s'], [30, 45, '30–45 s'], [45, 60, '45–60 s'], [60, 90, '1–1.5 min'], [90, 120, '1.5–2 min'], [120, 180, '2–3 min'], [180, 240, '3–4 min'], [240, 300, '4–5 min'], [300, 360, '5–6 min'], [360, 480, '6–8 min'], [480, 600, '8–10 min'], [600, 900, '10–15 min'], [900, 1200, '15–20 min'], [1200, 1e9, '20+ min (max 77)']]
const hist = edges.map(([a, b, l]) => ({ l, v: durs.filter((x) => x >= a && x < b).length, cls: a >= 480 ? 'b2' : '' }))

const stageNames = { S01: 'S01 Spark', S02: 'S02 Gap Run', S03: 'S03 Generator Yard', S04: 'S04 Conductor', S05: 'S05 Gunner (boss)', S06: 'S06 Threshold' }
const reach = ['S01', 'S02', 'S03', 'S04', 'S05', 'S06'].map((s) => ({ s, v: g('reach', s, 'first') }))
const prog = (s, labels) => [{ l: 'started', v: g('reach', s, 'first') }, ...labels.map(([p, l]) => ({ l: `${p} ${l}`, v: g('prog', s, p) }))]

const P = {
  S01: prog('S01', [['p10', 'first low block (needs a hop)'], ['p20', 'the opening slabs'], ['p30', 'the slow walker'], ['p40', 'the double-jump gate'], ['p50', 'pit + first foe'], ['p60', 'chimney floor'], ['p70', 'in the chimney'], ['p80', 'on the block'], ['p90', 'the guardian'], ['p100', 'the sealed gate']]),
  S02: prog('S02', [['p10', 'the charged field'], ['p20', 'dash gaps'], ['p30', ''], ['p40', 'discharge yard'], ['p50', 'the vault switch'], ['p60', ''], ['p70', 'charge yard: turret'], ['p80', 'shielded walker + door'], ['p90', 'gate guardian'], ['p100', 'exit']]),
  S03: prog('S03', [['p10', 'walker ledge + drone'], ['p20', 'perch + pillar turret'], ['p30', 'tower door'], ['p40', 'in the tower'], ['p50', 'robot yard'], ['p60', ''], ['p70', ''], ['p80', ''], ['p90', 'guardian turret'], ['p100', 'exit']]),
  S04: prog('S04', [['p10', 'dash pit'], ['p20', 'tall wall + lift'], ['p30', ''], ['p40', ''], ['p50', 'shielded drifter'], ['p60', 'bridge over the lethal pit'], ['p70', 'chimney + turret, tower door'], ['p80', 'the 5-room tower'], ['p90', 'springs + crumbles'], ['p100', 'exit']])
}
P.S01[10].note = `−${P.S01[9].v - P.S01[10].v}: and only ${g('reach', 'S02', 'first')} ever load Gap Run. ${g('stuck', 'S01', 'p100')} sat 30 s at the gate`
P.S04[9].note = `−${P.S04[8].v - P.S04[9].v} (${Math.round(100 * (P.S04[8].v - P.S04[9].v) / P.S04[8].v)} %): ${g('stuck', 'S04', 'p80')} stuck in the tower`

const marks = ['s15', 's30', 's45', 'm1', 'm2', 'm3', 'm5', 'm8', 'm10', 'm15']
const markLbl = { s15: '15 s', s30: '30 s', s45: '45 s', m1: '1 min', m2: '2 min', m3: '3 min', m5: '5 min', m8: '8 min', m10: '10 min', m15: '15 min' }
const markRow = (m) => {
  const on = (s) => g('played', m, s)
  const tot = g('played', m)
  return `<tr><td>${markLbl[m]}</td><td class="n">${tot}</td><td class="n">${on('S01')}</td><td class="n">${on('S02')}</td><td class="n">${on('S03')}</td><td class="n">${on('S04')}</td><td class="n">${tot - on('S01') - on('S02') - on('S03') - on('S04')}</td></tr>`
}

const devRow = (v, label) => {
  const st = gd(v, 'reach', 'S01', 'first')
  const p10 = gd(v, 'prog', 'S01', 'p10'), p20 = gd(v, 'prog', 'S01', 'p20')
  const pct = (a, b) => `${Math.round(100 * a / b)} %`
  return `<tr><td>${label}</td><td class="n">${st}</td><td class="n">${pct(st - p10, st)}</td><td class="n">${pct(p10 - p20, p10)}</td><td class="n">${pct(gd(v, 'prog', 'S01', 'p40') - gd(v, 'prog', 'S01', 'p50'), gd(v, 'prog', 'S01', 'p40'))}</td><td class="n">${pct(gd(v, 'prog', 'S01', 'p100') - gd(v, 'reach', 'S02', 'first'), gd(v, 'prog', 'S01', 'p100'))}</td><td class="n">${pct(gd(v, 'reach', 'S02', 'first'), st)}</td><td class="n">${pct(gd(v, 'played', 'm3'), st)}</td><td class="n">${pct(gd(v, 'played', 'm8'), st)}</td></tr>`
}

// groups by deepest stage (rank model)
const shares = [1, ...['S02', 'S03', 'S04', 'S05'].map((s) => g('reach', s, 'first') / g('reach', 'S01', 'first'))]
const cuts = [...shares.slice(1).map((s) => Math.round((1 - s) * N)), N]
let lo = 0
const groups = cuts.map((c) => { const a = durs.slice(lo, c); lo = c; return { n: a.length, mean: a.reduce((x, y) => x + y, 0) / a.length } })
const groupNames = ['never left Spark', 'ended on Gap Run', 'ended on Generator Yard', 'ended on Conductor', 'reached the Gunner (S05) or further']

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Volt Ball 0.8.6 Event Analysis</title>
${style}
</head>
<body>
<main>

<h1>Volt Ball 0.8.6: where players leave, and what 8 minutes takes</h1>
<p class="sub">P4D Player Fit Test on version “Volt Ball 0.8.6” (version <code>2eaab87a</code>, commit <code>4f44422</code>), any device, landscape, ${N} players, 5 Dec 2026, average ${mmss(mean)}. Game events: ${g('game', 'loading')} game loads (${gd('desktop', 'game', 'loading')} desktop, ${gd('mobile', 'game', 'loading')} phone, ${gd('tablet', 'game', 'loading')} tablet), ${g('session', 'first', 'yes')} of them first visits. Read on 5 Dec 2026 from P4D’s query API (the data behind the Progress Events page). Raw results are in <code>data/</code>, and this page is built from them by <code>scripts/build.mjs</code>.</p>

<nav>
<a href="#headline">Headline</a><a href="#worked">What worked</a><a href="#playtime">Where the 4:02 comes from</a><a href="#eight">What 8 minutes takes</a>
<a href="#funnel">Stage funnel</a><a href="#spark">① Spark</a><a href="#handover">② Hand-overs</a><a href="#gaprun">③ Gap Run</a><a href="#genyard">④ Generator Yard</a><a href="#conductor">⑤ Conductor</a>
<a href="#bored">Bored or stuck?</a><a href="#fps">Frame rate</a><a href="#actions">Actions, ranked</a><a href="#hook">The attention hook</a><a href="#analytics">Analytics gaps</a>
</nav>

<div class="kpis" id="headline">
<div class="kpi warn"><b>${mmss(mean)}</b><span>average playtime (P4D). 0.7.5 had ${mmss(prevMean)}: +${Math.round(mean - prevMean)} s, +${Math.round(100 * (mean / prevMean - 1))} %. Goal 8:00</span></div>
<div class="kpi"><b>${durs[N >> 1]} s</b><span>median playtime (0.7.5: 91 s). ${Math.round(100 * durs.filter((x) => x >= 180).length / N)} % played 3 min or more (0.7.5: 30 %)</span></div>
<div class="kpi good"><b>97 %</b><span>of players at Spark’s chimney get into it now (0.7.5: 50 %). The wall-jump fixes worked</span></div>
<div class="kpi bad"><b>${g('prog', 'S01', 'p100') - g('reach', 'S02', 'first')}</b><span>players stand at Spark’s sealed exit gate and never get through: the guardian that opens it is never shot</span></div>
<div class="kpi bad"><b>${Math.round(100 * (gd('desktop', 'reach', 'S01', 'first') - gd('desktop', 'prog', 'S01', 'p10')) / gd('desktop', 'reach', 'S01', 'first'))} %</b><span>of desktop players never move 170 units from the spawn (phones: ${Math.round(100 * (gd('mobile', 'reach', 'S01', 'first') - gd('mobile', 'prog', 'S01', 'p10')) / gd('mobile', 'reach', 'S01', 'first'))} %)</span></div>
<div class="kpi warn"><b>${Math.round(100 * g('reach', 'S02', 'first') / g('reach', 'S01', 'first'))} / ${Math.round(100 * g('reach', 'S03', 'first') / g('reach', 'S01', 'first'))} / ${Math.round(100 * g('reach', 'S04', 'first') / g('reach', 'S01', 'first'))} %</b><span>of sessions reached stage 2 / 3 / 4 (0.7.5: 31 / 19 / 4 %)</span></div>
</div>

<div class="card">
<h3>The answer in six lines</h3>
<ol>
<li><b>0.8.6 is a real step forward.</b> The chimney, the B-side latch and the weak-phone frame rate are fixed. The average rose from ${mmss(prevMean)} to ${mmss(mean)} and twice as many players reach stage 3. The walls that remain are new ones, further along.</li>
<li><b>Spark now has four leaks instead of one big one:</b> the spawn (${g('reach', 'S01', 'first') - g('prog', 'S01', 'p10')}, mostly desktop), the first low block on touch (${g('prog', 'S01', 'p10') - g('prog', 'S01', 'p20')}), the double-jump gate (${g('prog', 'S01', 'p40') - g('prog', 'S01', 'p50')}) and <b>the sealed exit (${g('prog', 'S01', 'p100') - g('reach', 'S02', 'first')})</b>. At the exit, ${g('tip', 'guardian', 'S01')} of ${g('prog', 'S01', 'p100')} players reach the gate with its guardian still walking. Nothing in Spark ever makes them shoot: only ${g('hook', 'S01', 'shot')} of ${g('hook', 'S01', 'seen')} shot the opening’s drone.</li>
<li><b>Every automatic stage hand-over loses 13–17 %</b> of the players who just cleared a stage (${g('reach', 'S02', 'first') - g('prog', 'S02', 'p10')} + ${g('reach', 'S03', 'first') - g('prog', 'S03', 'p10')} + ${g('reach', 'S04', 'first') - g('prog', 'S04', 'p10')}). A cleared stage is a natural place to stop, and nothing pulls them into the next one.</li>
<li><b>The 5–15 minute players end at the towers.</b> Generator Yard’s climb holds ${g('stuck', 'S03', 'p40')} stuck reports and loses ${g('prog', 'S03', 'p40') - g('prog', 'S03', 'p50')}. Conductor’s five-room tower loses ${g('prog', 'S04', 'p80') - g('prog', 'S04', 'p90')} of the ${g('prog', 'S04', 'p80')} who enter it (${Math.round(100 * (g('prog', 'S04', 'p80') - g('prog', 'S04', 'p90')) / g('prog', 'S04', 'p80'))} %). These are the most valuable players in the test: each of them already plays 9–18 minutes.</li>
<li><b>Players leave at walls, not out of boredom.</b> “Stuck” beats “idle” 2–6× on every stage. The only idle hotspot is the spawn.</li>
<li><b>Plugging every leak still only gets to about 5:45.</b> The other two minutes have to come from the players who already stay: more reasons to play stage 5 and beyond (see <a href="#eight">What 8 minutes takes</a>).</li>
</ol>
<div class="callout"><b>No 5-minute cohort.</b> Only ${durs.filter((x) => x >= 290 && x < 310).length} of ${N} durations fall between 4:50 and 5:10. What reads as “a big group plays exactly 5 minutes” is the 75th percentile, which is exactly ${durs[Math.floor(N * 0.75)]} s: a quarter of the players play 5 minutes or more. The real 5–10 minute group (${durs.filter((x) => x >= 300 && x < 600).length} players) are the ones who end on Generator Yard and Conductor.</div>
</div>

<h2 id="worked">What the 0.7.5 follow-ups changed</h2>
<div class="card scroll">
<table>
<tr><th>0.7.5 problem</th><th>fix shipped</th><th class="n">0.7.5</th><th class="n">0.8.6</th><th>verdict</th></tr>
<tr><td>Spark’s chimney: half never got out</td><td>wall-jump safety net, jump button, ghost</td><td class="n">50 % (p60→p70)</td><td class="n">${Math.round(100 * g('prog', 'S01', 'p70') / g('prog', 'S01', 'p60'))} % into, ${Math.round(100 * g('prog', 'S01', 'p80') / g('prog', 'S01', 'p60'))} % over</td><td><span class="tag fixed">fixed</span></td></tr>
<tr><td>B-side door at Generator Yard’s summit (54 walked in)</td><td>locked until the stage is cleared</td><td class="n">54 entered</td><td class="n">${g('bside', 'S03', 'enter')} entered</td><td><span class="tag fixed">fixed</span></td></tr>
<tr><td>Under 20 fps at 30 s of play (phones)</td><td>cached tiles, steady 30 fps, earlier step-down</td><td class="n">15 %</td><td class="n">${Math.round(100 * ['f0', 'f5', 'f10', 'f15'].reduce((s, f) => s + gd('mobile', 'perf', 'fps', f), 0) / ['f0', 'f5', 'f10', 'f15', 'f20', 'f25', 'f30', 'f45', 'f55'].reduce((s, f) => s + gd('mobile', 'perf', 'fps', f), 0))} %</td><td><span class="tag fixed">fixed</span></td></tr>
<tr><td>Gap Run’s charged field (36 zap deaths, 44 stuck)</td><td>field 42 % narrower, dash sign</td><td class="n">36 / 44</td><td class="n">${g('death', 'S02', 'zap')} / ${g('stuck', 'S02', 'p10')}</td><td><span class="tag open">still open</span></td></tr>
<tr><td>First 45 s: 26 % left before the chimney</td><td>new opening, attention hooks, fewer freezes</td><td class="n">26 %</td><td class="n">${Math.round(100 * (1 - g('prog', 'S01', 'p70') / g('reach', 'S01', 'first')))} % (a longer stage now)</td><td><span class="tag open">worse</span></td></tr>
<tr><td>Reached stage 2 / 3 / 4</td><td></td><td class="n">31 / 19 / 4 %</td><td class="n">${reach.slice(1, 4).map((r) => Math.round(100 * r.v / reach[0].v)).join(' / ')} %</td><td><span class="tag fixed">better</span></td></tr>
</table>
<p class="note">0.7.5 was a phone-only test, 0.8.6 an any-device one (${gd('desktop', 'game', 'loading')} desktop loads). Phones on their own: reached stage 2 ${Math.round(100 * gd('mobile', 'reach', 'S02', 'first') / gd('mobile', 'reach', 'S01', 'first'))} % (0.7.5: 31 %), played 3 min ${Math.round(100 * gd('mobile', 'played', 'm3') / gd('mobile', 'reach', 'S01', 'first'))} % (0.7.5: 23 %). The progress is not a device-mix effect.</p>
</div>

<h2 id="playtime">Where the ${mmss(mean)} comes from</h2>
<div class="two">
<div class="card">
<h3>Fit-test playtime, ${N} players (P4D durations)</h3>
${bars(hist, { drops: false })}
<p class="note">Half of all minutes played come from ${(() => { const s = [...durs].sort((a, b) => b - a); let acc = 0, k = 0; while (acc < mean * N / 2) acc += s[k++]; return `${k} players (${(100 * k / N).toFixed(1)} %)` })()}. ${durs.filter((x) => x < 120).length} of ${N} (${Math.round(100 * durs.filter((x) => x < 120).length / N)} %) left inside 2 minutes (0.7.5: 59 %).</p>
</div>
<div class="card">
<h3>Active play reached, and on which stage</h3>
<p class="note">The game’s own clock: only time with the stage playable counts. Pauses, loading and menus don’t, so these are lower than P4D’s durations.</p>
<div class="scroll"><table>
<tr><th>mark</th><th class="n">sessions</th><th class="n">Spark</th><th class="n">Gap Run</th><th class="n">Gen. Yard</th><th class="n">Conductor</th><th class="n">S05+</th></tr>
${marks.map(markRow).join('\n')}
</table></div>
<p class="note">At 5 minutes, ${g('played', 'm5', 'S03')} of ${g('played', 'm5')} are on Generator Yard. At 10 minutes, ${g('played', 'm10', 'S03')} are on Generator Yard and ${g('played', 'm10', 'S04')} on Conductor. Very few long sessions get past stage 4.</p>
</div>
</div>

<div class="card scroll">
<h3>Per device</h3>
<table>
<tr><th>device</th><th class="n">sessions</th><th class="n">lost at spawn (→p10)</th><th class="n">lost at first block (p10→p20)</th><th class="n">lost at double-jump gate</th><th class="n">lost at sealed exit</th><th class="n">reached stage 2</th><th class="n">3 min active</th><th class="n">8 min active</th></tr>
${devRow('desktop', 'desktop')}
${devRow('mobile', 'phone')}
${devRow('tablet', 'tablet')}
</table>
<p class="note">Desktop loses its players at the spawn, phones and tablets at the first block and the double-jump gate. Tablets fall off fastest after stage 2 (3 min: ${Math.round(100 * gd('tablet', 'played', 'm3') / gd('tablet', 'reach', 'S01', 'first'))} %).</p>
</div>

<h2 id="eight">What an 8-minute average takes, in numbers</h2>
<div class="card">
<p>Rank the ${N} durations and assume the players who got further are the ones who played longer. That is an approximation, but the orders of magnitude hold:</p>
<div class="scroll"><table>
<tr><th>group (deepest stage)</th><th class="n">share</th><th class="n">≈ mean playtime</th></tr>
${groups.map((x, i) => `<tr><td>${groupNames[i]}</td><td class="n">${(100 * x.n / N).toFixed(0)} %</td><td class="n">${x.mean < 120 ? Math.round(x.mean) + ' s' : (x.mean / 60).toFixed(1) + ' min'}</td></tr>`).join('\n')}
</table></div>
<p>Moving players one group deeper is worth roughly:</p>
<ul>
<li>The four Spark leaks halved (≈ 80 more players into Gap Run, half of whom then go on as today): <b>≈ 4:40</b>.</li>
<li>Plus the hand-overs and Gap Run’s three yards (≈ 30 more into Generator Yard): <b>≈ 4:50</b>.</li>
<li>Plus the two towers (≈ 25 more into Conductor, ≈ 20 more to the Gunner and beyond): <b>≈ 5:45</b>.</li>
</ul>
<div class="callout"><b>The arithmetic of 8:00.</b> Today ${(100 * groups[0].n / N).toFixed(0)} % of the players average ${Math.round(groups[0].mean)} s. Even if every one of them played 2 full minutes, the other ${(100 - 100 * groups[0].n / N).toFixed(0)} % would have to average about 15 minutes for the mean to reach 480 s. So 8:00 needs two things together. <b>(a)</b> Fix the walls above so the median player reaches stage 3 (median today: ${durs[N >> 1]} s). <b>(b)</b> Make stages 5–10 a place people stay for 15–30 minutes: the 11 players who got there today average ${(groups[4].mean / 60).toFixed(0)} minutes. A boss within the first 5 minutes, a visible unlock path and a reason to replay a stage belong to (b).</div>
</div>

<h2 id="funnel">Stage funnel (sessions that reached each stage)</h2>
<div class="card">
${bars(reach.map((r) => ({ l: stageNames[r.s], v: r.v })))}
<p class="note">Cleared (attempts): Spark ${g('level', 'S01')} → ${rows.find((r) => r.category === 'level' && r.action === 'S01').completes}, Gap Run → ${rows.find((r) => r.category === 'level' && r.action === 'S02').completes}, Generator Yard → ${rows.find((r) => r.category === 'level' && r.action === 'S03').completes}, Conductor → ${rows.find((r) => r.category === 'level' && r.action === 'S04').completes}, Gunner → ${rows.find((r) => r.category === 'level' && r.action === 'S05').completes}.</p>
</div>

<h2 id="spark">① Spark: four leaks, and the biggest is at the very end</h2>
<div class="two">
<div class="card">
<h3>How far along Spark (first time per session)</h3>
${bars(P.S01)}
<p class="note">p10 = the hero’s x from 284 to 632 (spawn 110, exit 3588). The opening is x 0–1000, the double-jump gate is at 1600, the chimney at 2380–2500, the guardian walks 3200–3440 and the gate is at 3560.</p>
</div>
<div class="card">
<h3>The four leaks, by size</h3>
<p><b>1. The sealed exit: −${g('prog', 'S01', 'p100') - g('reach', 'S02', 'first')}.</b> ${g('prog', 'S01', 'p100')} players reach the gate (p100), ${g('reach', 'S02', 'first')} ever load Gap Run. <code>stuck / S01 / p100</code> ${g('stuck', 'S01', 'p100')} (desktop ${gd('desktop', 'stuck', 'S01', 'p100')}, phone ${gd('mobile', 'stuck', 'S01', 'p100')}), <code>leave / S01 / p90</code> ${g('leave', 'S01', 'p90')}. The guardian tip (shown only beside a sealed gate with its guardian alive) fired ${g('tip', 'guardian', 'S01')} times. So nearly everyone arrives with the guardian still standing. It is the first foe in the game that <em>must</em> be shot (36 HP, two shots). It knocks the ball back on contact. And nothing before it makes a player shoot: the slow walker and the first foe can be jumped over, and only ${Math.round(100 * g('hook', 'S01', 'shot') / g('hook', 'S01', 'seen'))} % shot the opening’s drone. The guardian tip doesn’t stop the world (<code>NO_FREEZE</code>), so it is easy to miss.</p>
<p><b>2. The spawn: −${g('reach', 'S01', 'first') - g('prog', 'S01', 'p10')}</b>, ${gd('desktop', 'reach', 'S01', 'first') - gd('desktop', 'prog', 'S01', 'p10')} of them on desktop (${Math.round(100 * (gd('desktop', 'reach', 'S01', 'first') - gd('desktop', 'prog', 'S01', 'p10')) / gd('desktop', 'reach', 'S01', 'first'))} % of desktop sessions). The click-to-play focus prompt opened in ${gd('desktop', 'focus', 'prompt', 'S01')} of ${gd('desktop', 'reach', 'S01', 'first')} desktop sessions, and focus was gained in ${gd('desktop', 'focus', 'gained', 'S01')}. ${gd('desktop', 'reach', 'S01', 'first') - ['i0', 'i1', 'i2', 'i4', 'i8', 'never'].reduce((s, i) => s + gd('desktop', 'first_input', 'S01', i), 0)} desktop sessions never sent a first press at all. <code>idle / S01 / p0</code> ${g('idle', 'S01', 'p0')}, <code>leave / S01 / p0</code> ${g('leave', 'S01', 'p0')}. These players never see the airship hook, which only sets off at x 580.</p>
<p><b>3. The first low block on touch: −${g('prog', 'S01', 'p10') - g('prog', 'S01', 'p20')}</b> (phone ${gd('mobile', 'prog', 'S01', 'p10') - gd('mobile', 'prog', 'S01', 'p20')}, tablet ${gd('tablet', 'prog', 'S01', 'p10') - gd('tablet', 'prog', 'S01', 'p20')}, desktop ${gd('desktop', 'prog', 'S01', 'p10') - gd('desktop', 'prog', 'S01', 'p20')}). The 56-unit block at x 300 is the first thing that needs a jump. No lesson or tip teaches the single jump: “double” is the game’s jump lesson and it opens at the gate, 1100 units later. <code>stuck / S01 / p10</code> ${g('stuck', 'S01', 'p10')}, ${gd('mobile', 'stuck', 'S01', 'p10')} of them on phones. A phone player who hasn’t found the jump button stands in front of a knee-high step.</p>
<p><b>4. The double-jump gate: −${g('prog', 'S01', 'p40') - g('prog', 'S01', 'p50')}</b> (phone ${gd('mobile', 'prog', 'S01', 'p40') - gd('mobile', 'prog', 'S01', 'p50')} = ${Math.round(100 * (gd('mobile', 'prog', 'S01', 'p40') - gd('mobile', 'prog', 'S01', 'p50')) / gd('mobile', 'prog', 'S01', 'p40'))} %). <code>stuck / S01 / p40</code> ${g('stuck', 'S01', 'p40')}. Moving the lesson later didn’t shrink it (0.7.5 lost 8 % at the gate). The gate is a filter whenever it comes.</p>
<p class="note">Still small: the chimney (p60→p80, −${g('prog', 'S01', 'p60') - g('prog', 'S01', 'p80')}, the safety net rose ${g('stuckwall', 'S01')} times), and the pit plus the first foe (p50→p60, −${g('prog', 'S01', 'p50') - g('prog', 'S01', 'p60')}). ${g('revive_at', 'S01', 'p0')} revives at p0, the bar running dry at the spawn, are idle players: the passive drain empties a full bar in 200 s of standing still.</p>
</div>
</div>

<h2 id="handover">② Hand-overs: 13–17 % leave right after a clear</h2>
<div class="card">
<div class="scroll"><table>
<tr><th>stage loaded</th><th class="n">loaded</th><th class="n">never pressed a control there</th><th class="n">never got 10 % along</th><th class="n">share</th></tr>
${['S02', 'S03', 'S04'].map((s) => { const r = g('reach', s, 'first'), fi = ['i0', 'i1', 'i2', 'i4', 'i8', 'never'].reduce((a, i) => a + g('first_input', s, i), 0), p = g('prog', s, 'p10'); return `<tr><td>${stageNames[s]}</td><td class="n">${r}</td><td class="n">${r - fi}</td><td class="n">${r - p}</td><td class="n">${Math.round(100 * (r - p) / r)} %</td></tr>` }).join('\n')}
</table></div>
<p>Stages 1–3 hand over without a result card (<code>SEAMLESS_UNTIL = 3</code>): a banner, then the next stage loads by itself, so its <code>reach</code> fires even for a player who has already put the phone down. Either way, about one in seven players who clear a stage don’t play the next. A clear is the most natural place to stop in any game. What’s missing is a pull: a cliffhanger, a reward that is one stage away, a new ability promised. The fit test’s audience is first-timers, ${g('session', 'first', 'yes')} of ${g('session', 'first', 'yes') + g('session', 'first', 'no')}. Players who don’t know the game is ten-plus stages long see “stage cleared” as “done”.</p>
</div>

<h2 id="gaprun">③ Gap Run: the charged field still bites, the vault and the charge yard hold</h2>
<div class="two">
<div class="card">
<h3>How far along Gap Run</h3>
${bars(P.S02)}
</div>
<div class="card">
<h3>What happens there</h3>
<ul>
<li><b>The charged field (p10, x 762):</b> <code>stuck</code> ${g('stuck', 'S02', 'p10')}, <code>death_at p10</code> ${g('death_at', 'S02', 'p10')}, zap deaths ${g('death', 'S02', 'zap')} of ${g('death', 'S02')} on the stage. Narrowing it helped the funnel (−${g('prog', 'S02', 'p10') - g('prog', 'S02', 'p20')} here). It still costs the most lives. The dash lesson (the ghost that dashes) opens on stage 4 (<code>STAGE_OF.dash = 3</code>), so it was shown ${g('lesson', 'dash', 'shown')} times. On Gap Run only the tips teach the dash (dash ${g('tip', 'dash', 'S02')}, zap ${g('tip', 'zap', 'S02')}).</li>
<li><b>The vault switch (p50, x 3415):</b> <code>stuck</code> ${g('stuck', 'S02', 'p50')}, −${g('prog', 'S02', 'p50') - g('prog', 'S02', 'p60')}. The discharge through a wall is taught by a tip (<code>burst</code> ${g('tip', 'burst', 'S02')}) and has no lesson of its own.</li>
<li><b>The charge yard (p70–p80):</b> <code>stuck p80</code> ${g('stuck', 'S02', 'p80')}, −${g('prog', 'S02', 'p80') - g('prog', 'S02', 'p90')}: the armored turret, the shielded walker, the door at 5740.</li>
<li>The bar runs dry here more than anywhere: ${g('death', 'S02', 'volt')} volt deaths, and ${g('tank', 'S02')} tanks drunk (${g('tank', 'S02', 'auto')} of them automatically).</li>
</ul>
</div>
</div>

<h2 id="genyard">④ Generator Yard: the tower, then the guardian turret</h2>
<div class="two">
<div class="card">
<h3>How far along Generator Yard</h3>
${bars(P.S03)}
<p class="note">The B-side room no longer skews the data: ${g('bside', 'S03', 'enter')} entered it, so p50–p90 are real again.</p>
</div>
<div class="card">
<h3>What happens there</h3>
<ul>
<li><b>The tower (p40, x 2140–3100):</b> <code>stuck</code> ${g('stuck', 'S03', 'p40')}, the most on any stage, and −${g('prog', 'S03', 'p40') - g('prog', 'S03', 'p50')} (${Math.round(100 * (g('prog', 'S03', 'p40') - g('prog', 'S03', 'p50')) / g('prog', 'S03', 'p40'))} %). Some of the stuck reports are the climb itself: the hero goes up, not right, so 30 s in the tower reads as no progress. The loss is real. The safety net rose only ${g('stuckwall', 'S03', 'p40')} times.</li>
<li><b>The perch and its pillar turret (p20):</b> <code>stuck</code> ${g('stuck', 'S03', 'p20')}, −${g('prog', 'S03', 'p20') - g('prog', 'S03', 'p30')}.</li>
<li><b>The robot yard (p50–p90):</b> a steady −${g('prog', 'S03', 'p50') - g('prog', 'S03', 'p90')}, with <code>stuck p70</code> ${g('stuck', 'S03', 'p70')} and <code>p90</code> ${g('stuck', 'S03', 'p90')}.</li>
<li><b>The guardian turret at the gate (p90→p100):</b> −${g('prog', 'S03', 'p90') - g('prog', 'S03', 'p100')}.</li>
<li>Time on the stage: ${g('time', 'S03', 's120')} attempts lasted 2–4 min, ${g('time', 'S03', 's240')} 4–8 min and ${g('time', 'S03', 's480')} over 8 min. This is the stage the 5–8 minute players spend their minutes on.</li>
</ul>
</div>
</div>

<h2 id="conductor">⑤ Conductor: the five-room tower stops the best players</h2>
<div class="two">
<div class="card">
<h3>How far along Conductor</h3>
${bars(P.S04)}
</div>
<div class="card">
<h3>What happens there</h3>
<ul>
<li><b>The tower (p75–p85, x 6900–7540):</b> five rooms stacked about 2000 units high: chimney, gauntlet (turret + spike strip), hatch (a switch only the burst reaches), crumble, summit. <code>stuck / S04 / p80</code> ${g('stuck', 'S04', 'p80')} of the ${g('prog', 'S04', 'p80')} who got in, and only ${g('prog', 'S04', 'p90')} came out. It is the longest climb so far, and it comes on the fourth stage.</li>
<li><b>The moving bridge over the lethal pit (p60):</b> <code>death_at p60</code> ${g('death_at', 'S04', 'p60')}, falls ${g('death', 'S04', 'fall')}. It costs lives but few sessions (−${g('prog', 'S04', 'p60') - g('prog', 'S04', 'p70')}): the stage is gentle and respawns at the beacon.</li>
<li>The players here are the test’s long tail: ${g('played', 'm8', 'S04')} of them passed 8 minutes on this stage, ${g('played', 'm10', 'S04')} passed 10 and ${g('played', 'm15', 'S04')} passed 15. Every one who gets through to the Gunner boss is worth minutes, not seconds.</li>
</ul>
</div>
</div>

<h2 id="bored">Bored or stuck? Stuck.</h2>
<div class="card scroll">
<table>
<tr><th>stage</th><th class="n">idle (10 s no press)</th><th class="n">stuck (30 s no progress)</th><th class="n">deaths</th><th class="n">tanks used</th><th>reads as</th></tr>
<tr><td>S01 Spark</td><td class="n">${g('idle', 'S01')}</td><td class="n">${g('stuck', 'S01')}</td><td class="n">0 (${g('revive', 'S01')} revives)</td><td class="n">${g('tank', 'S01')}</td><td>idle only at the spawn (${g('idle', 'S01', 'p0')}). Stuck at the exit, the first block, the gate</td></tr>
<tr><td>S02 Gap Run</td><td class="n">${g('idle', 'S02')}</td><td class="n">${g('stuck', 'S02')}</td><td class="n">${g('death', 'S02')}</td><td class="n">${g('tank', 'S02')}</td><td>hard: the field, the vault, the charge yard</td></tr>
<tr><td>S03 Generator Yard</td><td class="n">${g('idle', 'S03')}</td><td class="n">${g('stuck', 'S03')}</td><td class="n">${g('death', 'S03')}</td><td class="n">${g('tank', 'S03')}</td><td>a hurdle: the tower</td></tr>
<tr><td>S04 Conductor</td><td class="n">${g('idle', 'S04')}</td><td class="n">${g('stuck', 'S04')}</td><td class="n">${g('death', 'S04')}</td><td class="n">${g('tank', 'S04')}</td><td>a hurdle: the tower</td></tr>
</table>
<p class="note"><code>leave_as</code> (the state when the tab went to the background): moving ${g('leave_as', 'moving')}, stuck ${g('leave_as', 'stuck')}, idle ${g('leave_as', 'idle')}, dying ${g('leave_as', 'dying')}. No stretch of a level shows the pattern boredom would leave: many idle reports in the middle of a stage, with nobody stuck. The players who leave “moving” are spread out with no hotspot. The levels aren’t boring in a place you could point at. The game is losing players at walls and at clears.</p>
</div>

<h2 id="fps">Frame rate: no longer a driver</h2>
<div class="card">
<p>Phones under 20 fps at 30 s of play: ${['f0', 'f5', 'f10', 'f15'].reduce((s, f) => s + gd('mobile', 'perf', 'fps', f), 0)} (0.7.5: 15 % of devices). P4D’s fit-test median is ${t.fps_median} fps (0.7.5: ${prev.fps_median}). The new <code>stuck_fps</code> settles the open question from 0.7.5. Stuck reports by drawn fps are spread the same way as all stage visits: 55+ fps is ${Math.round(100 * g('stuck_fps', 'f55') / g('stuck_fps'))} % of stuck reports and ${Math.round(100 * g('fps_on', null, 'f55') / g('fps_on'))} % of <code>fps_on</code> reports. Slow devices aren’t over-represented at the walls. <code>bound</code>: of the frames under 30 fps, nearly all are GPU-bound (${g('bound', null, 'gpu')} gpu, ${g('bound', null, 'js')} js, ${g('bound', null, 'render')} render).</p>
</div>

<h2 id="actions">Actions, ranked by how many players each one reaches</h2>

<div class="card act p1">
<div class="head"><h3>1. Spark’s guardian: make the first required shot unmissable</h3><span><span class="tag open">≈ 45 players</span><span class="tag watch">≈ +10 s avg on its own, more with what follows</span></span></div>
<p class="ev">Evidence: ${g('prog', 'S01', 'p100')} at the gate, ${g('reach', 'S02', 'first')} into Gap Run, ${g('stuck', 'S01', 'p100')} stuck there, guardian tip ${g('tip', 'guardian', 'S01')}, drone shot by ${Math.round(100 * g('hook', 'S01', 'shot') / g('hook', 'S01', 'seen'))} %.</p>
<ul>
<li><b>Teach the shot before it is required.</b> Spark’s first foe in the opening (x 1240) goes on a short patrol in a dip it can’t be jumped past, or a light barrier made of capsules hangs over it, so the first shot happens in the first 20 s. Once a session, the shot button pulses on touch and the shot key glows in the legend until the first shot lands.</li>
<li><b>Tie the guardian to the gate on screen:</b> a lightning tether from the guardian to the gate, which snaps when it falls. A player then sees why the gate is shut.</li>
<li><b>When the ball touches the sealed gate,</b> the guardian tip becomes a short half-freeze: the guardian circled, an arrow, a ghost shot. After 10 s at the gate the guardian walks to the ball, so the player can’t miss it.</li>
</ul>
<p class="note">Verify: next fit test, <code>reach S02 ÷ prog S01 p100</code> ≥ 95 % (today ${Math.round(100 * g('reach', 'S02', 'first') / g('prog', 'S01', 'p100'))} %), <code>tip guardian</code> down by half.</p>
</div>

<div class="card act p1">
<div class="head"><h3>2. A pull across every stage clear</h3><span><span class="tag open">≈ 65 players</span><span class="tag watch">≈ +15–25 s</span></span></div>
<p class="ev">Evidence: ${g('reach', 'S02', 'first') - g('prog', 'S02', 'p10')} / ${g('reach', 'S03', 'first') - g('prog', 'S03', 'p10')} / ${g('reach', 'S04', 'first') - g('prog', 'S04', 'p10')} players lost at the hand-overs to stages 2 / 3 / 4.</p>
<ul>
<li><b>The stage-clear banner shows the road:</b> a strip of stage nodes with the next one glowing and the <b>Gunner boss</b> at the end of it (“Boss in 3 stages”). First-timers then know there is more to play, and that a fight is coming.</li>
<li><b>Promise the next ability:</b> “Next: the DASH”, with a two-second ghost loop of the dash. Gap Run, Generator Yard and Conductor each teach something new, so say it before the stage starts.</li>
<li><b>Start every stage with action within 2 s:</b> the airship’s drop or a foe on screen at the spawn, not after the first stretch of floor.</li>
<li>A small reward that lands on the next stage’s spawn (a big capsule, a tank) so the first press pays at once, as on Spark.</li>
</ul>
</div>

<div class="card act p1">
<div class="head"><h3>3. Touch: teach the single jump at the first block</h3><span><span class="tag open">≈ 40 players (touch)</span><span class="tag watch">≈ +8–12 s</span></span></div>
<p class="ev">Evidence: p10→p20 loses ${gd('mobile', 'prog', 'S01', 'p10') - gd('mobile', 'prog', 'S01', 'p20') + gd('tablet', 'prog', 'S01', 'p10') - gd('tablet', 'prog', 'S01', 'p20')} on touch against ${gd('desktop', 'prog', 'S01', 'p10') - gd('desktop', 'prog', 'S01', 'p20')} on desktop. ${gd('mobile', 'stuck', 'S01', 'p10')} phones stuck at p10.</p>
<ul>
<li>The ball is pushed against a wall it could hop (on the ground, moving into it, stopped) for 1.2 s, and no jump was pressed yet this session. The jump button pulses, with the coach finger on it (the same coach the dash sign uses), and keeps pulsing until the first jump. No freeze.</li>
<li>Add the analytics for it: <code>blocked / S01 / p10</code> when that hint fires, and <code>jump / first / S01</code>.</li>
</ul>
</div>

<div class="card act p1">
<div class="head"><h3>4. Desktop: never let a key go to the portal page</h3><span><span class="tag open">≈ 40 players (desktop)</span><span class="tag watch">≈ +8 s</span></span></div>
<p class="ev">Evidence: ${Math.round(100 * (gd('desktop', 'reach', 'S01', 'first') - gd('desktop', 'prog', 'S01', 'p10')) / gd('desktop', 'reach', 'S01', 'first'))} % of desktop sessions never leave the spawn (phones ${Math.round(100 * (gd('mobile', 'reach', 'S01', 'first') - gd('mobile', 'prog', 'S01', 'p10')) / gd('mobile', 'reach', 'S01', 'first'))} %). Focus prompt ${gd('desktop', 'focus', 'prompt', 'S01')} of ${gd('desktop', 'reach', 'S01', 'first')}, idle at spawn ${gd('desktop', 'idle', 'S01', 'p0')}.</p>
<ul>
<li>Check it on poki.com itself: open the game page, press an arrow key without clicking. If the game doesn’t move, the focus prompt is the first thing a third of desktop players see.</li>
<li>Make the prompt impossible to miss: big, pulsing, centred on the ball, with the arrow keys drawn. Any click anywhere on the game focuses <em>and</em> moves the ball one step, so the first click already feels like play.</li>
<li>Show the arrow/WASD keys beside the ball at the spawn until the first press (the legend exists; put it where the eye is).</li>
<li>Add <code>focus / never / S01</code> (the prompt was up when the page closed) to size it exactly.</li>
</ul>
</div>

<div class="card act p2">
<div class="head"><h3>5. Conductor’s tower: from five rooms to three</h3><span><span class="tag open">≈ 25 players, worth 10+ min each</span><span class="tag watch">≈ +25–40 s</span></span></div>
<p class="ev">Evidence: ${g('prog', 'S04', 'p80')} enter, ${g('prog', 'S04', 'p90')} come out, ${g('stuck', 'S04', 'p80')} stuck.</p>
<ul>
<li>Cut the tower to chimney, crumble, summit. Move the gauntlet and the burst-only hatch to stage 5+ (Threshold or Sealed Vault), where the burst has been used more than once.</li>
<li>Give the tower the wall-jump safety net in each room and a beacon at its door, so a fall never costs the climb.</li>
<li>Then watch <code>prog S04 p90 ÷ p80</code> (today ${Math.round(100 * g('prog', 'S04', 'p90') / g('prog', 'S04', 'p80'))} %, target ≥ 75 %).</li>
</ul>
</div>

<div class="card act p2">
<div class="head"><h3>6. The double-jump gate on touch</h3><span><span class="tag open">≈ 45 players</span><span class="tag watch">≈ +10 s</span></span></div>
<ul>
<li>After two failed tries at the gate (a jump that lands back in front of it), the ghost loops on the gate itself and the jump button flashes twice in the rhythm: “tap… tap”.</li>
<li>Or let the gate be climbed in two steps (a hop step is already there): lower it from 230 to about 190, so a late second jump still makes it.</li>
</ul>
</div>

<div class="card act p2">
<div class="head"><h3>7. Generator Yard: the tower and the guardian turret</h3><span><span class="tag open">≈ 30 players</span><span class="tag watch">≈ +15–20 s</span></span></div>
<ul>
<li>The tower’s safety net rose ${g('stuckwall', 'S03', 'p40')} times against ${g('stuck', 'S03', 'p40')} stuck reports. Arm it sooner (10 s instead of 20) and in every room of the climb, not only at the foot.</li>
<li>The guardian turret at the gate (−${g('prog', 'S03', 'p90') - g('prog', 'S03', 'p100')}): it gets the same tether and gate tip as action 1, and a big capsule before it.</li>
<li>Fix the analytics blind spot: in a tower, send progress as height climbed (<code>climb / S03 / h40</code>), so a climb isn’t reported as stuck.</li>
</ul>
</div>

<div class="card act p2">
<div class="head"><h3>8. Gap Run: a real dash lesson at the first field, a discharge lesson at the vault</h3><span><span class="tag open">≈ 35 players</span><span class="tag watch">≈ +10 s</span></span></div>
<ul>
<li>Move the dash lesson (<code>STAGE_OF.dash</code>) from stage 4 to Gap Run’s first charged field. Conductor’s low ceiling then becomes a test, not the lesson.</li>
<li>The first field doesn’t drain Volt until the player has dashed once: it only pushes back, with the dash button pulsing.</li>
<li>The vault switch: the burst ghost (the wave through the wall) as a short lesson, not only a tip.</li>
</ul>
</div>

<div class="card act p3">
<div class="head"><h3>9. Depth for the players who stay (the road from 5:45 to 8:00)</h3><span><span class="tag watch">long tail: everyone who reaches stage 3</span></span></div>
<ul>
<li><b>A boss inside the first 5 minutes.</b> The Gunner is stage 5, and 2 % of players see it. Bring a short boss duel forward (the Storm Flutter fly-by already teases one on Spark). A mini-boss as Generator Yard’s guardian would give the 5–8 minute group a peak instead of a turret.</li>
<li><b>A visible meta-goal:</b> capsules → upgrades or skins on a map screen, so a cleared stage moves a bar that persists. Capsule pick-up is high (Spark: ${g('capsules', 'S01', 'c100')} attempts took every capsule, ${g('capsules', 'S01', 'c90')} took 90 %), so there is currency players already collect.</li>
<li><b>Replay hooks:</b> stars per stage (time, no-hit, all capsules) and the ghost of the best run, already recorded (<code>keepGhost</code>), shown on the stage select.</li>
</ul>
</div>

<h2 id="hook">The attention hook</h2>
<div class="card">
<p>The airship came into view in ${g('hook', 'S01', 'seen')} sessions (${Math.round(100 * g('hook', 'S01', 'seen') / g('reach', 'S01', 'first'))} %), its drone was shot in ${g('hook', 'S01', 'shot')}, and the critter was caught on the chimney top in ${g('hook', 'S01', 'critter')}. It works for the players who walk to it. <b>The players it was built for never see it.</b> It sets off at x 580, and the ${g('reach', 'S01', 'first') - g('prog', 'S01', 'p10')} who leave at the spawn never get past x 284.</p>
<ul>
<li><b>Make the first beat time-based, not place-based:</b> 2–3 s after the lightning entrance lands, whether the ball moved or not, the airship roars over the spawn low and close. It drops the prize drone <em>right in front of the ball</em>, the screen shakes a little, and the shot button pulses. That one beat is the surprise, the first shot (action 1) and the first reward.</li>
<li><b>Something alive in the background all the time:</b> the four-legged walker already crosses the far city. Add a second layer (lightning hitting a far tower every 6–8 s, sparks running along power lines toward the exit) that points the way to the right.</li>
<li><b>A boss glimpse in the first 30 s:</b> Storm Flutter dives past behind the city once and screeches, then the “Boss: Stage 5” node lights on the road strip (action 2). A goal the player can see is the best hook a first stage has.</li>
</ul>
</div>

<h2 id="analytics">Analytics gaps to close before the next fit test</h2>
<div class="card">
<ul>
<li><b>Hand-overs:</b> <code>reach</code> fires when a seamless stage loads by itself, so a player who left during the clear banner still “reaches” the next stage. Add <code>clear / S01 / banner</code> when the banner shows and <code>clear / S01 / next</code> at the first press on the next stage.</li>
<li><b>Towers:</b> progress is x only, so a vertical climb reads as stuck. Add height bands in towers (<code>climb / S04 / h40</code>) and the room number (<code>room / S04 / r3</code>).</li>
<li><b>Guardians:</b> <code>gate / S01 / knock</code> (the ball touched a sealed gate) and <code>gate / S01 / open</code>. Together they show how long a sealed gate holds a player.</li>
<li><b>First jump and first shot:</b> <code>first / jump|shot|dash / S01</code> on the first press of each, with the stage. Today the move/double lessons’ <code>early</code> counts are the only hint.</li>
<li><b>Desktop focus:</b> <code>focus / never / S01</code> sent if the prompt is still up when the tab hides or the page closes.</li>
<li><b>Device per duration:</b> P4D’s fit test gives durations without devices, so per-device playtime has to come from <code>played</code> marks, as above.</li>
</ul>
<p class="note">Method: the counts are P4D’s <code>gameplays</code> per (category, action, label) from <code>dbt_p4d_game_events_v2</code>, version 2eaab87a, date ≥ 4 Dec 2026, so each count is the number of sessions that sent that event at least once. Progress bands are the hero’s x between the spawn and the exit’s centre, rounded to tens. They were mapped to the stage geometry by building each stage in the test harness. A second 0.8.6 fit test started on 5 Dec and had 1 gameplay when this was read, so it adds nothing to these numbers.</p>
</div>

</main>
</body>
</html>
`
writeFileSync(join(root, 'report.html'), html)
console.log('report.html', html.length)
