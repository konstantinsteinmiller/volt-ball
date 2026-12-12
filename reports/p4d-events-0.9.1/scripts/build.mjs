// node build.mjs — writes ../report.html from ../data (P4D query results, fit test 8–9 Dec 2026) and the prose below.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const J = (p) => JSON.parse(readFileSync(join(root, p)))
const A = J('data/labels.json').rows, AD = J('data/labelsDev.json').rows
const B = J('../p4d-events-0.9.0/data/labels.json').rows, BD = J('../p4d-events-0.9.0/data/labelsDev.json').rows
const fit = J('data/fit-tests.json').data
const style = readFileSync(join(here, 'style.css.html'), 'utf8')

const sum = (R, c, a, l) => R.filter((r) => r.category === c && (a == null || r.action === a) && (l == null || r.label === l)).reduce((s, r) => s + r.gameplays, 0)
const sumD = (R, v, c, a, l) => R.filter((r) => r.device_category === v && r.category === c && (a == null || r.action === a) && (l == null || r.label === l)).reduce((s, r) => s + r.gameplays, 0)
const g = (c, a, l) => sum(A, c, a, l), b = (c, a, l) => sum(B, c, a, l)
const pc = (x, n) => `${Math.round(100 * x / n)} %`
const pc1 = (x, n) => `${(100 * x / n).toFixed(1)} %`
const mmss = (x) => { const s = Math.round(x); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }

// ── the fit tests ───────────────────────────────────────────────────────────
const test = (id) => { const a = fit.find((x) => x.id.startsWith(id)).attributes; const d = a.durations.map(Number).sort((x, y) => x - y); return { a, d, N: d.length, mean: d.reduce((x, y) => x + y, 0) / d.length } }
const T = test('ef8fa512'), T90 = test('69024117'), T86 = test('b48fbeaa')
const durs = T.d, N = T.N, mean = T.mean
const q = (d, p) => d[Math.min(d.length - 1, Math.floor(p * d.length))]
const over = (d, s) => d.filter((x) => x >= s).length / d.length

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
const edges = [[0, 30, '0–30 s'], [30, 60, '30–60 s'], [60, 120, '1–2 min'], [120, 180, '2–3 min'], [180, 240, '3–4 min'], [240, 300, '4–5 min'], [300, 360, '5–6 min'], [360, 480, '6–8 min'], [480, 600, '8–10 min'], [600, 900, '10–15 min'], [900, 1e9, '15 min +']]
const histRow = (d) => edges.map(([a, c]) => d.filter((x) => x >= a && x < c).length)
const H = histRow(durs), H90 = histRow(T90.d)
const histTable = edges.map(([, , l], k) => `<tr><td>${l}</td><td class="n">${H[k]}</td><td class="n">${H90[k]}</td><td class="n" style="color:var(--${H[k] - H90[k] >= 5 ? 'good' : H[k] - H90[k] <= -5 ? 'bad' : 'mute'})">${H[k] - H90[k] > 0 ? '+' : ''}${H[k] - H90[k]}</td></tr>`).join('')
const tot = durs.reduce((x, y) => x + y, 0)
const capMean = (c) => durs.reduce((s, x) => s + Math.max(x, c), 0) / N

// ── stages ──────────────────────────────────────────────────────────────────
const S1 = g('reach', 'S01', 'first'), S1b = b('reach', 'S01', 'first')
const reach = (R, s) => sum(R, 'reach', s, 'first')
const inputs = (R, s) => R.filter((r) => r.category === 'first_input' && r.action === s && r.label !== 'never').reduce((x, r) => x + r.gameplays, 0)
const noInput = (R, s) => reach(R, s) - inputs(R, s)
const prog = (s, labels) => [{ l: 'started', v: g('reach', s, 'first') }, ...labels.map(([p, l]) => ({ l: `${p} ${l}`, v: g('prog', s, p) }))]
const P = {
  S01: prog('S01', [['p10', 'past the run-in capsules'], ['p20', 'low block + slabs'], ['p30', 'the slabs'], ['p40', 'first walker (p33)'], ['p50', 'the 110 gate (p43)'], ['p60', 'second walker, mid drop (p55–57)'], ['p70', 'chimney (p65–75)'], ['p80', 'chimney top'], ['p90', 'the gate floor, the curtain'], ['p100', 'at the tank / gate open']]),
  S02: prog('S02', [['p10', 'charged field (p9), carrier drop'], ['p20', 'dash gap 1 (p16)'], ['p30', 'dash gap 2 (p27), mid drop (p31)'], ['p40', 'burst sign (p41), vault switch (p44)'], ['p50', 'vault door (p48)'], ['p60', 'carrier drop (p58)'], ['p70', 'armored turret (p65), shielded walker (p70)'], ['p80', 'walker’s door (p75), the bird’s yard opens (p83)'], ['p90', 'the Storm Flutter’s yard'], ['p100', 'at the gate']]),
  S03: prog('S03', [['p10', 'walker + drone'], ['p20', 'pillar turret (p23)'], ['p30', 'charger (p28), tower door (p30)'], ['p40', 'the tower: chimney room'], ['p50', 'out of the tower, crate wall, mech (p45–53)'], ['p60', 'robot yard (p58–63)'], ['p70', 'turret + charger (p72–74)'], ['p80', 'roof turret (p78)'], ['p90', 'turret (p89), tank (p93)'], ['p100', 'guardian turret (p98)']]),
  S04: prog('S04', [['p10', 'first walker (p13)'], ['p20', 'burst switch (p17), mech (p22)'], ['p30', 'crates (p33)'], ['p40', 'siege tank (p35), door (p41)'], ['p50', 'carrier drop, shielded walker (p51)'], ['p60', 'switch, drifter, pit bridge'], ['p70', 'turret (p65), the tower’s conduit + ferry (p69–75)'], ['p80', 'the ferry’s far side and the summit (p75–79)'], ['p90', 'out of the tower: trench, spring, pit (p80–95)'], ['p100', 'guardian, exit']])
}
const cross = { in: g('prog', 'S04', 'p80'), out: g('prog', 'S04', 'p90'), inB: b('prog', 'S04', 'p80'), outB: b('prog', 'S04', 'p90') }
P.S04[9].note = `−${cross.in - cross.out} (${pc(cross.in - cross.out, cross.in)}): the summit’s way out. ${g('stuck', 'S04', 'p80')} spent 30 s up there without getting further. Everyone who gets out also crosses the pit after it (p90 → p100: ${g('prog', 'S04', 'p90')} → ${g('prog', 'S04', 'p100')})`
const mini = { enter: g('mini', 'S02', 'enter'), p2: g('mini', 'S02', 'p2'), p1: g('mini', 'S02', 'p1'), won: g('mini', 'S02', 'won') }
P.S02[10].note = `${mini.enter} met the Storm Flutter, ${mini.won} beat it (${pc(mini.won, mini.enter)}). ${mini.enter - mini.won} ended their session in its yard`
const chim = { r1: g('room', 'S03', 'r1'), r2: g('room', 'S03', 'r2') }
P.S03[5].note = `−${P.S03[4].v - P.S03[5].v}: the chimney room. ${chim.r1} entered it, ${chim.r2} reached the room above (${chim.r1 - chim.r2} lost, ${pc(chim.r1 - chim.r2, chim.r1)}); ${g('stuck', 'S03', 'p40')} stood 30 s in it`
const gate = { in: g('prog', 'S01', 'p90'), out: reach(A, 'S02'), inB: b('prog', 'S01', 'p90'), outB: reach(B, 'S02') }
P.S01[10].note = `${gate.in} reached the gate floor, ${gate.out} went on to Gap Run (${pc(gate.out, gate.in)}; 0.9.0: ${pc(gate.outB, gate.inB)}). p100 is lower than in 0.9.0 only because the sealed gate now stops the ball before the exit’s centre`

const stages = ['S01', 'S02', 'S03', 'S04', 'S05', 'S06']
const stName = { S01: 'Spark', S02: 'Gap Run', S03: 'Generator Yard', S04: 'Conductor', S05: 'Gunner (boss)', S06: 'Threshold' }
const keep = (R, k) => reach(R, stages[k + 1]) / reach(R, stages[k])
const funnelRows = stages.slice(0, 5).map((s, k) => `<tr><td>${stName[s]}</td><td class="n">${reach(A, s)}</td><td class="n">${pc(reach(A, s), S1)}</td><td class="n">${reach(A, s) - reach(A, stages[k + 1])}</td><td class="n"><b>${pc(reach(A, stages[k + 1]), reach(A, s))}</b></td><td class="n">${pc(reach(B, stages[k + 1]), reach(B, s))}</td></tr>`).join('')

// where the players are at each session mark
const marks = ['s15', 's30', 's45', 'm1', 'm2', 'm3', 'm5', 'm8', 'm10', 'm15']
const markLbl = { s15: '15 s', s30: '30 s', s45: '45 s', m1: '1 min', m2: '2 min', m3: '3 min', m5: '5 min', m8: '8 min', m10: '10 min', m15: '15 min' }
const whereRows = marks.map((m) => { const t = g('played', m); return `<tr><td>${markLbl[m]}</td><td class="n">${pc(t, S1)}<span class="note"> / ${pc(b('played', m), S1b)}</span></td>${stages.slice(0, 4).map((s) => `<td class="n">${g('played', m, s) || ''}</td>`).join('')}<td class="n">${t - stages.slice(0, 4).reduce((x, s) => x + g('played', m, s), 0) || ''}</td></tr>` }).join('')

// ── the rank model: who ends where, and what 8 minutes takes ────────────────
const shares = [1, ...['S02', 'S03', 'S04', 'S05'].map((s) => reach(A, s) / S1)]
const cuts = [...shares.slice(1).map((s) => Math.round((1 - s) * N)), N]
let lo = 0
const groups = cuts.map((c) => { const a = durs.slice(lo, c); lo = c; return { n: a.length, mean: a.reduce((x, y) => x + y, 0) / a.length, lo: a[0], hi: a[a.length - 1] } })
const groupNames = ['ended in Spark', 'ended in Gap Run', 'ended in Generator Yard', 'ended in Conductor', 'reached the Gunner (stage 5) or further']
const gm = groups.map((x) => x.mean)
const model = (c) => { const r = [1]; for (const x of c) r.push(r[r.length - 1] * x); let s = 0; for (let k = 0; k < 5; k++) s += (r[k] - (r[k + 1] ?? 0)) * gm[k]; return s }
const base = [0, 1, 2, 3].map((k) => keep(A, k))
const summitKeep = cross.out / g('room', 'S04', 'r3')
const scen = [
  ['Today (0.9.1)', base],
  ['A · Generator Yard keeps 60 % (today ' + pc(reach(A, 'S04'), reach(A, 'S03')) + ')', [base[0], base[1], 0.6, base[3]]],
  ['B · Conductor’s summit lets 85 % out (today ' + pc(cross.out, g('room', 'S04', 'r3')) + ')', [base[0], base[1], base[2], base[3] * 0.85 / summitKeep]],
  ['C · Spark keeps 64 % (today ' + pc(reach(A, 'S02'), S1) + ')', [0.64, base[1], base[2], base[3]]],
  ['D · the Storm Flutter keeps 92 % (today ' + pc(mini.won, mini.enter) + ')', [base[0], base[1] * (1 + (0.92 * mini.enter - mini.won) / reach(A, 'S03')), base[2], base[3]]],
  ['A–D together', [0.64, base[1] * (1 + (0.92 * mini.enter - mini.won) / reach(A, 'S03')), 0.6, base[3] * 0.85 / summitKeep]],
  ['Every stage keeps 70 % of its players', [0.7, 0.7, 0.7, 0.7]]
]
const scenRows = scen.map(([l, c], k) => `<tr${k === 5 ? ' style="font-weight:600"' : ''}><td>${l}</td>${c.map((x) => `<td class="n">${Math.round(100 * x)} %</td>`).join('')}<td class="n">${mmss(model(c))}</td></tr>`).join('')

// ── 0.9.1 vs 0.9.0 ──────────────────────────────────────────────────────────
const cmp = (label, x, y, nX, nY, verdict, cls) => `<tr><td>${label}</td><td class="n">${pc1(x, nX)}</td><td class="n">${pc1(y, nY)}</td><td><span class="tag ${cls}">${verdict}</span></td></tr>`
const armor = { in: g('prog', 'S02', 'p70'), out: g('prog', 'S02', 'p90'), inB: b('prog', 'S02', 'p80'), outB: b('prog', 'S02', 'p90') }
const vault = { stuck: g('stuck', 'S02', 'p40') + g('stuck', 'S02', 'p50'), at: g('prog', 'S02', 'p30'), stuckB: b('stuck', 'S02', 'p50') + b('stuck', 'S02', 'p60'), atB: b('prog', 'S02', 'p40') }
const leaveAs = (R, k) => R.filter((r) => r.category === 'leave_as' && r.action === k).reduce((x, r) => x + r.gameplays, 0)
const deathsArena = g('death_at', 'S02', 'p90') + g('death_at', 'S02', 'p100')

// ── per-device ──────────────────────────────────────────────────────────────
const devRow = (v, label) => {
  const r = (R, c, a, l) => sumD(R, v, c, a, l)
  const cells = (R) => { const st = r(R, 'reach', 'S01', 'first'); return [st, r(R, 'reach', 'S02', 'first') / st, r(R, 'reach', 'S03', 'first') / st, r(R, 'reach', 'S04', 'first') / st, r(R, 'played', 'm3') / st, r(R, 'played', 'm5') / st, r(R, 'played', 'm8') / st] }
  const a = cells(AD), o = cells(BD)
  const f = (k) => `<td class="n">${Math.round(100 * a[k])} %<span class="note"> / ${Math.round(100 * o[k])}</span></td>`
  return `<tr><td>${label}</td><td class="n">${a[0]}<span class="note"> / ${o[0]}</span></td>${[1, 2, 3, 4, 5, 6].map(f).join('')}</tr>`
}

const act = (pri, title, tag, body) => `<div class="card act p${pri}"><div class="head"><h3>${title}</h3><span>${tag}</span></div>${body}</div>`

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Volt Ball 0.9.1 Event Analysis</title>
${style}
</head>
<body>
<main>

<h1>Volt Ball 0.9.1: 4:37, and where the next minutes are</h1>
<p class="sub">P4D Player Fit Test on “Volt Ball 0.9.1” (version <code>39cbd5a9</code>): any device, landscape, ${N} players, 8–9 Dec 2026, average ${mmss(mean)}. Game events of 8 and 9 Dec for this version: ${g('game', 'loading')} game loads (${sumD(AD, 'desktop', 'game', 'loading')} desktop, ${sumD(AD, 'mobile', 'game', 'loading')} phone, ${sumD(AD, 'tablet', 'game', 'loading')} tablet). ${S1} sessions started Spark. Compared with the 0.9.0 test (7 Dec, ${S1b} sessions). Read on 9 Dec 2026 from P4D’s query API. Raw results are in <code>data/</code>, and <code>scripts/build.mjs</code> builds this page from them. With about 550 sessions a difference under ~4 points is within chance.</p>

<nav>
<a href="#headline">Headline</a><a href="#changed">What 0.9.1 changed</a><a href="#playtime">Playtime</a><a href="#funnel">Stage funnel</a><a href="#five">The 5–10 minute players</a>
<a href="#spark">Spark</a><a href="#gaprun">Gap Run + the Storm Flutter</a><a href="#genyard">Generator Yard</a><a href="#conductor">Conductor</a>
<a href="#bored">Bored or stuck?</a><a href="#devices">Devices</a><a href="#eight">What 8 minutes takes</a><a href="#actions">Actions, ranked</a><a href="#hook">The attention hook</a><a href="#analytics">Analytics gaps</a>
</nav>

<div class="kpis" id="headline">
<div class="kpi good"><b>${mmss(mean)}</b><span>average playtime, up ${Math.round(mean - T90.mean)} s from 0.9.0 (${mmss(T90.mean)}) and 0.8.6 (${mmss(T86.mean)}). The first real move in four tests. Goal 8:00</span></div>
<div class="kpi good"><b>${pc(over(durs, 180), 1)}</b><span>played 3 minutes or more (0.9.0: ${pc(over(T90.d, 180), 1)}). ${pc(over(durs, 480), 1)} played 8 or more (0.9.0: ${pc(over(T90.d, 480), 1)}). Median ${q(durs, 0.5)} s (was ${q(T90.d, 0.5)})</span></div>
<div class="kpi warn"><b>${pc(reach(A, 'S02'), S1)} / ${pc(reach(A, 'S03'), S1)} / ${pc(reach(A, 'S04'), S1)} / ${pc(reach(A, 'S05'), S1)}</b><span>reached stage 2 / 3 / 4 / 5 (0.9.0: ${pc(reach(B, 'S02'), S1b)} / ${pc(reach(B, 'S03'), S1b)} / ${pc(reach(B, 'S04'), S1b)} / ${pc(reach(B, 'S05'), S1b)})</span></div>
<div class="kpi bad"><b>${pc(reach(A, 'S04'), reach(A, 'S03'))}</b><span>of the players who start Generator Yard finish it. It is now the worst stage end, and the place where the 5–10 minute players stop</span></div>
<div class="kpi bad"><b>${g('room', 'S04', 'r3')} → ${cross.out}</b><span>players reach Conductor’s summit and get out of it. The way out is a spring, a late double jump and a turn over a slick wall into a drop the camera does not show: in a simulation, 9 of 90 simple timings make it. Same wall in 0.9.0</span></div>
<div class="kpi warn"><b>${pc(mini.won, mini.enter)}</b><span>of the ${mini.enter} players who meet the Storm Flutter beat it. It made Gap Run longer and more players finished Gap Run anyway</span></div>
</div>

<div class="card">
<h3>The answer in seven lines</h3>
<ol>
<li><b>0.9.1 worked.</b> Average ${mmss(T90.mean)} → ${mmss(mean)}; Spark’s and Gap Run’s ends both let more players through than in 0.9.0. Desktop gained the most: ${pc(sumD(AD, 'desktop', 'played', 'm3'), sumD(AD, 'desktop', 'reach', 'S01', 'first'))} of desktop players reached 3 minutes (0.9.0: ${pc(sumD(BD, 'desktop', 'played', 'm3'), sumD(BD, 'desktop', 'reach', 'S01', 'first'))}).</li>
<li><b>Spark’s curtain does its job:</b> ${pc(gate.out, gate.in)} of the players on the gate floor now go on to Gap Run (was ${pc(gate.outB, gate.inB)}); ${g('gate', 'S01', 'curtain')} sessions bumped the curtain. Spark is still where ${pc(S1 - reach(A, 'S02'), S1)} of all sessions end, most of them before the gate.</li>
<li><b>Gap Run kept more players even with a boss bolted on:</b> the lighter armor yard keeps ${pc(armor.out, armor.in)} (was ${pc(armor.outB, armor.inB)}), the Storm Flutter is beaten by ${pc(mini.won, mini.enter)} of the players who meet it, and ${pc(reach(A, 'S03'), reach(A, 'S02'))} clear the stage (was ${pc(reach(B, 'S03'), reach(B, 'S02'))}). The fight costs ${mini.enter - mini.won} players; most of them die there with an empty Volt bar (empty-bar deaths on Gap Run: ${g('death', 'S02', 'volt')}, was ${b('death', 'S02', 'volt')}).</li>
<li><b>Generator Yard is now the wall that sets the average:</b> ${reach(A, 'S03')} start it, ${reach(A, 'S04')} finish (${pc(reach(A, 'S04'), reach(A, 'S03'))}). It is the longest stage so far (6 800 units to the exit, 14 foes, five armored turrets) and its tower opens with the same wall-jump chimney Spark taught in minute one. ${chim.r1 - chim.r2} of the ${chim.r1} who enter that chimney never reach the room above.</li>
<li><b>The “5-minute players” are Generator Yard players.</b> At the 5-minute mark ${g('played', 'm5', 'S03')} sessions are on Generator Yard, at 8 minutes still ${g('played', 'm8', 'S03')}, at 10 minutes ${g('played', 'm10', 'S03')}. They are not stuck on one spot: they grind through a long stage they have mostly seen before, and stop.</li>
<li><b>Conductor loses its players at the top of its tower.</b> The new rooms work: ${g('room', 'S04', 'r3')} of ${g('room', 'S04', 'r1')} reach the summit. Then only ${cross.out} get out. The summit’s exit is a spring plus a late double jump over the tower’s slick right wall, into a drop the camera does not show. It was the same summit, and the same loss, in 0.9.0 (${cross.inB} → ${cross.outB}); the 0.9.0 report put it on the rooms below.</li>
<li><b>8:00 needs every one of the first four stage ends to keep about 70 %;</b> today it is ${base.map((x) => pc(x, 1)).join(' / ')}. The four actions below reach about ${mmss(model(scen[5][1]))} by the rank model; the rest has to come from stages that feel new each time (owner, 8 Dec: players leave because the architecture repeats).</li>
</ol>
</div>

<h2 id="changed">What 0.9.1 changed, measured</h2>
<div class="card scroll">
<table>
<tr><th>Change (0.9.0 report action)</th><th class="n">0.9.1</th><th class="n">0.9.0</th><th>Verdict</th></tr>
${cmp('① Spark’s curtain: of those on the gate floor (p90), reached Gap Run', gate.out, gate.outB, gate.in, gate.inB, 'worked: +7 pts', 'fixed')}
${cmp('① …sessions that bumped the curtain', g('gate', 'S01', 'curtain'), 0, S1, S1b, 'it is met', 'fixed')}
${cmp('① …stood 30 s at the gate (stuck S01 p90 + p100)', g('stuck', 'S01', 'p90') + g('stuck', 'S01', 'p100'), b('stuck', 'S01', 'p90') + b('stuck', 'S01', 'p100'), S1, S1b, 'same: the fight itself takes time', 'watch')}
${cmp('② Clear as a launch: Gap Run loaded, never a key pressed on it', noInput(A, 'S02'), noInput(B, 'S02'), reach(A, 'S02'), reach(B, 'S02'), noInput(A, 'S02') < noInput(B, 'S02') ? 'better' : 'no change', 'watch')}
${cmp('② …Generator Yard loaded, never a key pressed', noInput(A, 'S03'), noInput(B, 'S03'), reach(A, 'S03'), reach(B, 'S03'), noInput(A, 'S03') < noInput(B, 'S03') ? 'better' : 'no change', 'watch')}
${cmp('③ Armor yard 100 hp + door opens on either foe: of those at it, through', armor.out, armor.outB, armor.in, armor.inB, 'worked', 'fixed')}
${cmp('③ Mid drop moved to p31: stood 30 s at the vault (of those reaching it)', vault.stuck, vault.stuckB, vault.at, vault.atB, 'not better: the vault itself is the hurdle', 'open')}
${cmp('④ Conductor’s new rooms: entered the conduit → reached the summit', g('room', 'S04', 'r3'), 0, g('room', 'S04', 'r1'), 1, 'keeps 80 %', 'fixed')}
${cmp('④ Conductor: of those who start it, cleared', reach(A, 'S05'), reach(B, 'S05'), reach(A, 'S04'), reach(B, 'S04'), 'no change: the leak is the summit’s exit', 'open')}
${cmp('⑤ Storm Flutter: of those who met it, beat it', mini.won, 0, mini.enter, 1, 'a fight that keeps 79 %', 'watch')}
${cmp('⑤ Gap Run: of those who start it, cleared', reach(A, 'S03'), reach(B, 'S03'), reach(A, 'S02'), reach(B, 'S02'), 'worked: +5 pts', 'fixed')}
${cmp('⑦ Desktop: never moved off Spark’s spawn for 30 s (idle S01 p0)', sumD(AD, 'desktop', 'idle', 'S01', 'p0'), sumD(BD, 'desktop', 'idle', 'S01', 'p0'), sumD(AD, 'desktop', 'reach', 'S01', 'first'), sumD(BD, 'desktop', 'reach', 'S01', 'first'), 'within chance', 'watch')}
${cmp('⑦ Desktop: reached Gap Run', sumD(AD, 'desktop', 'reach', 'S02', 'first'), sumD(BD, 'desktop', 'reach', 'S02', 'first'), sumD(AD, 'desktop', 'reach', 'S01', 'first'), sumD(BD, 'desktop', 'reach', 'S01', 'first'), 'worked: +9 pts', 'fixed')}
</table>
<p class="note">The first share in a row is of all sessions that started Spark unless the row says “of those”. The two room rows compare with nothing: 0.9.0 had other rooms and no room events.</p>
</div>

<h2 id="playtime">Playtime</h2>
<div class="two">
<div class="card scroll"><h3>Fit-test durations, 500 players each</h3>
<table><tr><th>played</th><th class="n">0.9.1</th><th class="n">0.9.0</th><th class="n">Δ</th></tr>${histTable}</table>
<p class="note">Median ${q(durs, 0.5)} s (0.9.0: ${q(T90.d, 0.5)}), 75th percentile ${q(durs, 0.75)} s (was ${q(T90.d, 0.75)}), 90th ${q(durs, 0.9)} s (was ${q(T90.d, 0.9)}). The whole curve moved: fewer players under 2 minutes, more in every band past 5.</p></div>
<div class="card"><h3>Where the playtime comes from</h3>
<p>${pc(durs.filter((x) => x >= 480).reduce((x, y) => x + y, 0), tot)} of all playtime comes from the ${durs.filter((x) => x >= 480).length} players who stay 8 minutes or more. The ${durs.filter((x) => x < 120).length} players who leave inside 2 minutes are ${pc(durs.filter((x) => x < 120).length, N)} of the test and ${pc(durs.filter((x) => x < 120).reduce((x, y) => x + y, 0), tot)} of its playtime.</p>
<p>If nobody had left before 3 minutes, the average would be ${mmss(capMean(180))}; before 5 minutes, ${mmss(capMean(300))}. Holding the early players helps, but 8:00 is made by the players who reach stage 3 and stay on.</p>
</div>
</div>

<h2 id="funnel">Stage funnel</h2>
<div class="card scroll">
<table><tr><th>Stage</th><th class="n">started</th><th class="n">of all</th><th class="n">ended here</th><th class="n">went on</th><th class="n">0.9.0 went on</th></tr>${funnelRows}</table>
<p class="note">“Went on” = reached the next stage. Every stage a player gets past roughly doubles their session: by rank, players who end in Spark average ${Math.round(gm[0])} s, Gap Run ${mmss(gm[1])}, Generator Yard ${mmss(gm[2])}, Conductor ${mmss(gm[3])}, the Gunner or later ${mmss(gm[4])}.</p>
</div>

<h2 id="five">The 5–10 minute players</h2>
<div class="card scroll">
<p>Where the sessions still playing at each mark are (the game’s own active-play clock, so a little behind P4D’s wall clock):</p>
<table><tr><th>still playing at</th><th class="n">share (0.9.0)</th><th class="n">Spark</th><th class="n">Gap Run</th><th class="n">Generator Yard</th><th class="n">Conductor</th><th class="n">later</th></tr>${whereRows}</table>
<div class="callout"><b>No spike at exactly 5:00 in the durations</b> (${durs.filter((x) => x >= 290 && x < 310).length} of ${N} between 4:50 and 5:10), but a real block of ${durs.filter((x) => x >= 300 && x < 600).length} players between 5 and 10 minutes (0.9.0: ${T90.d.filter((x) => x >= 300 && x < 600).length}). P4D’s chart bins them together. At 5 minutes most of them are on Generator Yard, at 8 minutes ${g('played', 'm8', 'S03')} of ${g('played', 'm8')} still are, and they end there: ${reach(A, 'S03') - reach(A, 'S04')} sessions end in Generator Yard, ${g('time', 'S03', 's240')} of the ${reach(A, 'S04')} who cleared it needed 4 minutes or more. Generator Yard is where a 5-minute session turns into a 10-minute one, or stops.</div>
</div>

<h2 id="spark">Spark: ${pc(S1 - reach(A, 'S02'), S1)} of all sessions end here</h2>
<div class="card">${bars(P.S01)}
<p class="ev">The losses are spread: ${S1 - P.S01[1].v} before p10 (the spawn, ${g('idle', 'S01', 'p0')} never moved for 30 s), ${P.S01[1].v - P.S01[3].v} in the run-in to the first walker, ${P.S01[3].v - P.S01[6].v} from the first walker to the mid drop, ${gate.in - gate.out} at the gate. The run-in from p0 to p30 has nothing in it but capsules, a low block and two slabs: the first foe stands at p33, the first new idea (the chimney) at p65. Blocked against the low block (never jumped, 1.2 s pushing): ${g('blocked', 'S01', 'p10')} sessions, ${pc(sumD(AD, 'mobile', 'blocked', 'S01', 'p10'), sumD(AD, 'mobile', 'reach', 'S01', 'first'))} of phone players.</p>
<p class="ev"><span class="tag watch">watch</span> 30-second stalls at p10 rose from ${b('stuck', 'S01', 'p10')} to ${g('stuck', 'S01', 'p10')} on every device, with no change in that part of the stage between the two builds. Loss from p10 to p20 did not change much (${pc(P.S01[1].v - P.S01[2].v, P.S01[1].v)}, was ${pc(b('prog', 'S01', 'p10') - b('prog', 'S01', 'p20'), b('prog', 'S01', 'p10'))}). Check again in the next test before acting on it.</p>
</div>

<h2 id="gaprun">Gap Run and the Storm Flutter</h2>
<div class="card">${bars(P.S02)}
<div class="two">
<div><h3>The fight</h3>
${bars([{ l: 'met the bird', v: mini.enter }, { l: 'took point 1', v: mini.p2 }, { l: 'took point 2', v: mini.p1 }, { l: 'beat it', v: mini.won }], { drops: false })}
<p class="ev">${deathsArena} sessions died in the yard (death_at p90 + p100; 0.9.0 had ${b('death_at', 'S02', 'p90') + b('death_at', 'S02', 'p100')} there). Gap Run’s deaths by cause: hit by a foe ${g('death', 'S02', 'enemy')} (was ${b('death', 'S02', 'enemy')}), empty Volt bar ${g('death', 'S02', 'volt')} (was ${b('death', 'S02', 'volt')}). Charging full shots drains the bar, the bird’s hits drain it more, and the yard has two capsules on its ledges. ${g('stuck', 'S02', 'p100')} sessions spent 30 s at the end without passing it: a fight takes time, that is fine as long as they win.</p></div>
<div><h3>The vault</h3>
<p class="ev">The sealed switch (burst through the wall) is the other slow spot: ${vault.stuck} sessions stood 30 s at p40–p50, ${pc(vault.stuck, vault.at)} of those who reached it (0.9.0, same place at p50–p60: ${pc(vault.stuckB, vault.atB)}). Moving the mid drop out of it did not change that: the lesson itself is the hurdle. It loses ${P.S02[3].v - P.S02[6].v} players from p30 to p60.</p><figure style="margin:12px 0"><img src="img/gaprun-vault.png" alt="Gap Run’s vault (p44–48): the switch sealed in the vault, reached only by the discharge through the wall." style="width:100%;border-radius:8px;border:1px solid var(--line)"><figcaption class="note">Gap Run’s vault (p44–48): the switch sealed in the vault, reached only by the discharge through the wall.</figcaption></figure>
<p class="ev">Gap Run’s start: ${P.S02[0].v - P.S02[1].v} sessions (${pc(P.S02[0].v - P.S02[1].v, P.S02[0].v)}) end before p10, at the charged field and the first airship drop (${g('death_at', 'S02', 'p10')} deaths there, was ${b('death_at', 'S02', 'p10')}).</p></div>
</div></div>

<h2 id="genyard">Generator Yard: the new wall</h2>
<div class="card">${bars(P.S03)}
<p class="ev">${reach(A, 'S03') - reach(A, 'S04')} of ${reach(A, 'S03')} sessions end here (${pc(reach(A, 'S03') - reach(A, 'S04'), reach(A, 'S03'))}). The single worst spot is the tower’s chimney room, the same narrow wall-jump shaft as Spark’s chimney at minute one. After the tower the stage keeps going: a robot yard with a mech, three more armored turrets (558 hp, a full charge or two each), chargers, a tank and an armored guardian turret, about 6 800 units to the exit (Gap Run: 7 500 with three lesson yards and a boss; Spark: 3 500). Empty-bar deaths ${g('death', 'S03', 'volt')}, hit by a foe ${g('death', 'S03', 'enemy')}.</p><figure style="margin:12px 0"><img src="img/genyard-tower-door.png" alt="Generator Yard at its tower door (p30): the climb sign, a beacon, and the chimney shaft behind it, the same kind of wall-jump shaft as Spark’s at p65." style="width:100%;border-radius:8px;border:1px solid var(--line)"><figcaption class="note">Generator Yard at its tower door (p30): the climb sign, a beacon, and the chimney shaft behind it, the same kind of wall-jump shaft as Spark’s at p65.</figcaption></figure>
<p class="ev">Few die and few stand still for long (stuck p70: ${g('stuck', 'S03', 'p70')}, p90: ${g('stuck', 'S03', 'p90')}), but at every tenth a few more leave. That shape is boredom, not a wall: a long stage of things the player has already done.</p>
</div>

<h2 id="conductor">Conductor: the way out of the summit</h2>
<div class="card">${bars(P.S04)}
<p class="ev">The tower’s new rooms work: ${g('room', 'S04', 'r1')} entered the conduit, ${g('room', 'S04', 'r2')} the ferry, ${g('room', 'S04', 'r3')} the summit. Then ${cross.out} get out of the tower, and every one of them also crosses the pit behind it. ${g('stuck', 'S04', 'p80')} sessions spent 30 s around the summit without getting further.</p><figure style="margin:12px 0"><img src="img/conductor-summit.png" alt="Conductor’s summit, the ball over the spring. The way on is over the slick wall on the right, whose top is off the top of this frame; the drop behind it is not in view. The glowing B-side door is top left." style="width:100%;border-radius:8px;border:1px solid var(--line)"><figcaption class="note">Conductor’s summit, the ball over the spring. The way on is over the slick wall on the right, whose top is off the top of this frame; the drop behind it is not in view. The glowing B-side door is top left.</figcaption></figure>
<p class="ev">The summit (towers.js, shared by every tower) has a beacon, a spring, a ledge with a secret tank, and the B-side warp up on the left. That glowing door is the most visible thing in the room. The way on is over the tower’s slick right wall, whose top is 360 units above the summit floor: spring, then a double jump near the top of the spring’s arc, then right. A simulation of 90 simple ways to try it (start spot × jump timing × when to hold right) got over 9 times. Hold right from the start and the ball slides up the wall face and falls back. On the other side is a 1 200-unit drop that stays off screen until the ball is over the wall.</p>
<p class="ev">The same summit is in the 0.9.0 build (${cross.inB} → ${cross.outB} at the same tenths); the 0.9.0 report put that loss on the rooms below. Generator Yard’s tower ends in a summit too, but its first room has a way round (BYPASS), and it loses its players in the chimney instead.</p>
<p class="ev">Before the tower: ${g('death_at', 'S04', 'p60')} deaths at p60 (the lethal-pit bridge; deaths by falling: ${g('death', 'S04', 'fall')}), but almost nobody quits there (p60 → p70: ${P.S04[6].v} → ${P.S04[7].v}).</p>
</div>

<h2 id="bored">Bored or stuck?</h2>
<div class="card">
<p>When a session goes to the background the game sends the player’s state at that moment. Across all stages: <b>moving ${leaveAs(A, 'moving')}</b>, stuck ${leaveAs(A, 'stuck')}, idle ${leaveAs(A, 'idle')}, dying ${leaveAs(A, 'dying')} (0.9.0: moving ${leaveAs(B, 'moving')}, stuck ${leaveAs(B, 'stuck')}, idle ${leaveAs(B, 'idle')}, dying ${leaveAs(B, 'dying')}).</p>
<p>Most players who leave do it while making progress. Outside the three hurdles above (the Storm Flutter, Generator Yard’s chimney, Conductor’s crossing) the game does not stop them; it fails to pull them on. That matches the owner’s read: the stages repeat the same architecture, and a new simple platforming idea is what makes the next screen worth seeing.</p>
</div>

<h2 id="devices">Devices</h2>
<div class="card scroll">
<table><tr><th>device</th><th class="n">started</th><th class="n">reach 2</th><th class="n">reach 3</th><th class="n">reach 4</th><th class="n">3 min</th><th class="n">5 min</th><th class="n">8 min</th></tr>
${devRow('desktop', 'Desktop')}${devRow('mobile', 'Phone')}${devRow('tablet', 'Tablet')}</table>
<p class="note">0.9.0 after the slash. Desktop and phone gained 12–14 points at 3 minutes. Tablet looks worse, but on ${sumD(AD, 'tablet', 'reach', 'S01', 'first')} sessions that is within chance.</p>
</div>

<h2 id="eight">What 8 minutes takes</h2>
<div class="card scroll">
<p>The rank model: sort the 500 durations, give the shortest to the sessions that ended in Spark, the next to Gap Run and so on (the share that ended in each stage comes from the events). A stage end that keeps more players moves them into a longer group.</p>
<table><tr><th>scenario</th><th class="n">Spark</th><th class="n">Gap Run</th><th class="n">Gen. Yard</th><th class="n">Conductor</th><th class="n">average</th></tr>${scenRows}</table>
<p class="note">Model check: “today” gives ${mmss(model(base))} against the measured ${mmss(mean)}. Groups: ${groups.map((x, k) => `${groupNames[k]} ${x.n} (${mmss(x.mean)})`).join(', ')}.</p>
<div class="callout"><b>The four fixes get to about ${mmss(model(scen[5][1]))}.</b> The rest is the players who go deeper playing longer, and that only comes from stages worth going on to: each one with a new, simple idea of its own.</div>
</div>

<h2 id="actions">Actions, ranked</h2>
${act(1, 'A · Generator Yard: shorter, and its own idea instead of Spark’s chimney', '<span class="tag open">biggest lever</span>', `
<p class="ev">${reach(A, 'S03') - reach(A, 'S04')} of ${reach(A, 'S03')} end here; the 5–10 minute players stop here; ${chim.r1 - chim.r2} of ${chim.r1} lost in the chimney room.</p>
<ul>
<li><b>Replace the chimney room</b> with a room Spark has not shown. One idea: a fan shaft. Fans the discharge (Gap Run’s skill) switches on lift the ball up the shaft, three fans, each one a step. That gives the skill a second use and makes the climb a new move, not a repeated one.</li>
<li><b>Cut the stage by about a third</b>, from 14 foes and five armored turrets to about 8 foes and two turrets, so it plays in 2–3 minutes instead of 4–8.</li>
<li><b>Give the robot yard one set piece</b> instead of more turrets. For example, the mech crashes through a wall and the ball rides on its back across a stretch, or a generator overloads and its lightning floor chases the ball to the exit.</li>
<li>Target: 60 % finish it (today ${pc(reach(A, 'S04'), reach(A, 'S03'))}).</li>
</ul>`)}
${act(1, 'B · Conductor’s summit: a way out that can be seen and made', '<span class="tag open">cheap, clear</span>', `
<p class="ev">${g('room', 'S04', 'r3')} reach the summit, ${cross.out} get out. ${g('stuck', 'S04', 'p80')} stand 30 s up there. The same in 0.9.0.</p>
<ul>
<li><b>A door in the right wall at the summit’s floor</b> that opens when the summit’s beacon is lit, with the next ledge outside in view. Or lower that wall so one spring jump clears it.</li>
<li><b>Show the way:</b> an arrow over the wall’s lip, and the camera leading right while the ball stands on the spring.</li>
<li><b>The ROOM_HELP rule for the summit too:</b> after 10 s there, a lift rises by the wall.</li>
<li>One change to the summit room fixes every tower that ends in it, later stages included.</li>
<li>Target: 85 % of the summit’s players get out (today ${pc(cross.out, g('room', 'S04', 'r3'))}).</li>
</ul>`)}
${act(2, 'C · Spark’s first 30 seconds: a new move and something to chase', '<span class="tag open">the early hook</span>', `
<p class="ev">${S1 - P.S01[3].v} of ${S1} sessions (${pc(S1 - P.S01[3].v, S1)}) end before p30, where the stage has nothing yet. See <a href="#hook">the attention hook</a> for the ideas. The first one, a power-line ride across p10–p30, puts a new platforming idea into the empty stretch.</p>`)}
${act(2, 'D · The Storm Flutter: feed the bar during the fight', '<span class="tag watch">tuning</span>', `
<p class="ev">${mini.enter - mini.won} of ${mini.enter} end their session in its yard; empty-bar deaths on Gap Run went from ${b('death', 'S02', 'volt')} to ${g('death', 'S02', 'volt')}.</p>
<ul>
<li><b>Capsules come back:</b> each rest spot drops one capsule where the bird lands, and each point the ball takes knocks two out of it. This is ammunition for the fight, not a reward.</li>
<li><b>The first round is gentler:</b> no lightning strike until the bird has lost its first point. Its damage stays at chip level (dive 14 → 10).</li>
<li>Target: 92 % beat it (today ${pc(mini.won, mini.enter)}).</li>
</ul>`)}
${act(3, 'E · Gap Run’s vault: help after 10 seconds', '<span class="tag watch">small</span>', `
<p class="ev">${pc(vault.stuck, vault.at)} of the players who reach the vault stand 30 s there. Same rule as the tower rooms: after 10 s inside, the switch behind the wall pulses and the discharge key glows on the ball, so the burst-through-the-wall idea is shown rather than guessed.</p>`)}
${act(3, 'F · Spark’s gate: help a player who has bumped the curtain twice', '<span class="tag watch">small</span>', `
<p class="ev">${gate.in - gate.out} still end on the gate floor (${pc(gate.in - gate.out, gate.in)} of those who reach it). After the second curtain bump, the tank rolls one step toward the ball and the charged-shot icon over it flashes, so the shot has nowhere to miss.</p>`)}

<h2 id="hook">The attention hook: the first 30 seconds</h2>
<div class="card">
<p>Today the first seconds bring the lightning-strike entrance, the Storm Flutter’s taunt and the airship’s first drop, and ${pc(g('played', 's15'), S1)} are still playing at 15 s. Then the stage goes quiet until the first walker at p33: ${pc(S1 - P.S01[3].v, S1)} of the sessions are gone by then. Something should happen in that quiet stretch that the player did not expect and wants to see again. Ranked:</p>
<ol>
<li><b>The power-line ride</b> (a new move, in the empty stretch p10–p30). A sagging cable runs from a pylon down across the run-in. The ball snaps onto it, zips along it trailing sparks, gets faster on the downslope, and is flung off the end through an arc of capsules. It needs no input to start, gives a burst of speed in the first 10 seconds, and is a platforming idea the stage can reuse later (two cables, a jump between them).</li>
<li><b>Something to chase.</b> The Storm Flutter does not just taunt and leave. It grabs the run-in’s spark chain and flies ahead, settling on a pylon each time the ball gets close, and takes off again. It ends on the gate it fights for in Gap Run. The player has a visible goal from second 2, and the Gap Run fight becomes the payoff of a chase that started on Spark.</li>
<li><b>A background event that lands in the foreground.</b> At about 8 s, a bolt hits a pylon in the background. It topples toward the camera with a crash and lands across the path as the slab ramp the stage already needs at p20. It is a surprise, it shows the world reacting, and it costs nothing in level length.</li>
<li><b>Background life.</b> Drones carrying crates across the sky, sparks running along the background wires toward where the ball is going, a far-off airship. It is cheap, it says “this world is busy”, and it never blocks the player.</li>
</ol>
<p class="note">All four are moments, not rewards: nothing to collect, no currency, no unlocks (owner, 8 Dec 2026).</p>
</div>

<h2 id="analytics">Analytics gaps to close before the next test</h2>
<div class="card">
<ul>
<li><b>The Storm Flutter’s deaths:</b> <code>mini / S02 / death_p3|p2|p1</code> (which round killed the ball) and <code>mini / S02 / volt</code> (the bar ran dry in the fight), so action D can be measured directly.</li>
<li><b>Leaving a tower:</b> <code>room / S04 / out</code> when the ball leaves the tower, and <code>room / S04 / bside</code> when the summit’s warp is taken, so the summit’s exit is measured directly rather than read off tenths that straddle the tower’s edge.</li>
<li><b>Generator Yard has room events only in its tower.</b> Add three yard markers (robot yard, roof, guardian) as <code>room / S03 / y1–y3</code> so the long middle is not one blur of p60–p90.</li>
<li><b>The p10 stall on Spark:</b> <code>stuck</code> sends only the band. Add whether the ball was on the low block’s face (<code>blocked</code>) or in the open, to tell the stall rise apart from chance.</li>
</ul>
</div>

<p class="note">Method: counts are P4D <code>gameplays</code> per (category, action, label) from <code>dbt_p4d_game_events_v2</code>, version 39cbd5a9, dates 8–9 Dec 2026 (the test ran 8 Dec 22:34 to 9 Dec 03:39 UTC; the version’s other loads on 8 Dec were the deploy’s own QA pass, a handful of sessions), so each count is the number of sessions that sent that event at least once. 0.9.0 numbers come from its report’s data (version f8faa964, 7 Dec). Progress bands are the hero’s x between the spawn and the exit centre, rounded to the nearest tenth (analytics.js <code>tens</code>), so p80 means 75–85 % and a band can straddle a tower’s edge. Stage positions (p33 etc.) were read from the 0.9.1 levels built the way the game builds them. Fit-test durations come from <code>/player_fit_tests</code>.</p>
</main>
</body>
</html>`

writeFileSync(join(root, 'report.html'), html)
console.log('report.html', html.length, 'model today', mmss(model(base)), 'measured', mmss(mean), 'A–D', mmss(model(scen[5][1])))
