// node scripts/build.mjs  (from reports/p4d-events-0.11.0) → report.html
// The 0.11.0 event analysis: two fit tests on 14 Dec 2026, compared with 0.10.3 / 0.10.1 / 0.10.0, and the stages 1–4 rebuild it led to.
import { readFileSync, writeFileSync } from 'node:fs'

const J = (f) => JSON.parse(readFileSync(`data/${f}.json`, 'utf8'))
const V = { v0110: '0.11.0', v1003: '0.10.3', v1001: '0.10.1', v1000: '0.10.0' }
const R = Object.fromEntries(Object.keys(V).map((t) => [t, J(`labels-${t}`).rows]))
const g = (t, c, a, l) => R[t].filter((r) => r.category === c && (a == null || r.action === a) && (l == null || r.label === l)).reduce((s, r) => s + r.gameplays, 0)
const N = Object.fromEntries(Object.keys(V).map((t) => [t, g(t, 'reach', 'S01', 'first')]))
const pct = (t, c, a, l) => (100 * g(t, c, a, l)) / N[t]
const f1 = (x) => x.toFixed(1)

// ── fit tests ──
const vers = Object.fromEntries(J('versions').data.map((x) => [x.id, x.attributes.label.replace('Volt Ball ', '')]))
const tests = J('fit-tests').data.slice(0, 8).map((t) => {
  const a = t.attributes, d = a.durations.map(Number).sort((x, y) => x - y), n = d.length
  const at = (s) => (100 * d.filter((x) => x >= s).length) / n
  return {
    v: vers[a.version_id], dev: a.device_category, day: new Date(a.created_at * 1000).toISOString().slice(0, 10), n,
    mean: a.engagement, cap: d.reduce((s, x) => s + Math.min(x, 1800), 0) / n, med: d[Math.floor(0.5 * (n - 1))],
    m1: at(60), m3: at(180), m5: at(300), m8: at(480), m10: at(600)
  }
}).filter((t) => t.dev === 'any')
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`

// ── device split (0.11.0) ──
const D = J('labelsDev-v0110').rows
const gd = (d, c, a, l) => D.filter((x) => x.device_category === d && x.category === c && x.action === a && x.label === l).reduce((s, x) => s + x.gameplays, 0)
const devs = ['desktop', 'mobile', 'tablet'].map((d) => {
  const n = gd(d, 'reach', 'S01', 'first'), p = (c, a, l) => (100 * gd(d, c, a, l)) / n
  return { d, n, p20: p('prog', 'S01', 'p20'), p50: p('prog', 'S01', 'p50'), p100: p('prog', 'S01', 'p100'), s02: p('reach', 'S02', 'first'), s05: p('reach', 'S05', 'first') }
})

// ── charts (plain HTML bars: a hover title on each, the value printed at its end, the table under it is the data) ──
const bars = (rows, max = 100, unit = '%') => `<div class="bars">${rows.map(([label, a, b]) => `
  <div class="row"><div class="lab">${label}</div><div class="track">
    <div class="ser"><div class="bar s1" style="width:${(100 * a) / max}%" title="${label} · 0.11.0: ${f1(a)}${unit}"></div><span class="val">${f1(a)}${unit}</span></div>
    ${b == null ? '' : `<div class="ser"><div class="bar s0" style="width:${(100 * b) / max}%" title="${label} · 0.10.3: ${f1(b)}${unit}"></div><span class="val dim">${f1(b)}${unit}</span></div>`}
  </div></div>`).join('')}</div>`
const legend = `<div class="legend"><span><i class="sw s1"></i>0.11.0 (two tests, 14 Dec, ${N.v0110} sessions)</span><span><i class="sw s0"></i>0.10.3 (13 Dec, ${N.v1003})</span></div>`

const stages = ['S01', 'S02', 'S03', 'S04', 'S05', 'S06', 'S07']
const names = { S01: '1 Spark', S02: '2 Gap Run', S03: '3 Generator Yard', S04: '4 Gunner', S05: '5 Threshold', S06: '6 Sky Raid', S07: '7 Sealed Vault' }
const reach = stages.map((s) => [names[s], pct('v0110', 'reach', s, 'first'), pct('v1003', 'reach', s, 'first')])
const sparkBands = ['p10', 'p20', 'p30', 'p40', 'p50', 'p60', 'p70', 'p80', 'p90', 'p100'].map((b) => [`Spark ${b.replace('p', '')} %`, pct('v0110', 'prog', 'S01', b), pct('v1003', 'prog', 'S01', b)])
const deaths = ['S01', 'S02', 'S03', 'S04', 'S05'].map((s) => {
  const sum = (t) => R[t].filter((r) => r.category === 'death' && r.action === s).reduce((q, r) => q + r.gameplays, 0)
  return [names[s], (100 * sum('v0110')) / N.v0110, (100 * sum('v1003')) / N.v1003]
})
const inSpark = [['still in Spark at 15 s', pct('v0110', 'played', 's15', 'S01')], ['…at 30 s', pct('v0110', 'played', 's30', 'S01')], ['…at 45 s', pct('v0110', 'played', 's45', 'S01')], ['…at 1 min', pct('v0110', 'played', 'm1', 'S01')]]

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Volt Ball 0.11.0 — event analysis and the platforming rebuild</title>
<style>
.viz-root{color-scheme:light;--surface-0:#f6f6f4;--surface-1:#ffffff;--text-primary:#191919;--text-secondary:#666666;--grid:#e4e4e0;--series-1:#257de0;--series-0:#b9b9b4;--accent:#f47230}
@media (prefers-color-scheme:dark){:root:where(:not([data-theme="light"])) .viz-root{color-scheme:dark;--surface-0:#111111;--surface-1:#191919;--text-primary:#efefef;--text-secondary:#9c9c9c;--grid:#2c2c2c;--series-1:#338ced;--series-0:#5a5a5a;--accent:#e76624}}
*{box-sizing:border-box}body{margin:0}
.viz-root{background:var(--surface-0);color:var(--text-primary);font:15px/1.55 system-ui,'Segoe UI',Roboto,sans-serif;min-height:100vh}
main{max-width:1040px;margin:0 auto;padding:32px 24px 80px}
h1{font-size:28px;margin:0 0 4px}h2{font-size:20px;margin:40px 0 8px}h3{font-size:16px;margin:20px 0 6px}
.sub{color:var(--text-secondary);margin:0 0 24px}
.card{background:var(--surface-1);border-radius:12px;padding:18px 20px;margin:14px 0;box-shadow:0 1px 2px rgba(0,0,0,.06)}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px}
.tile{background:var(--surface-1);border-radius:12px;padding:14px 16px}.tile b{display:block;font-size:30px;line-height:1.1}.tile span{color:var(--text-secondary);font-size:13px}
.bars .row{display:grid;grid-template-columns:170px 1fr;align-items:center;gap:10px;margin:5px 0}
.lab{color:var(--text-secondary);font-size:13px;text-align:right}
.track{display:flex;flex-direction:column;gap:2px}
.bar{height:12px;border-radius:0 4px 4px 0;min-width:2px;cursor:default}.bar:hover{filter:brightness(1.15)}
.s1{background:var(--series-1)}.s0{background:var(--series-0)}
.ser{display:flex;align-items:center;gap:6px}.val{font-size:12px;color:var(--text-primary);white-space:nowrap}.val.dim{color:var(--text-secondary)}
.legend{display:flex;gap:18px;font-size:13px;color:var(--text-secondary);margin:0 0 8px}.sw{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px;vertical-align:middle}
table{border-collapse:collapse;width:100%;font-size:13.5px}th,td{padding:6px 8px;border-bottom:1px solid var(--grid);text-align:right}th:first-child,td:first-child{text-align:left}th{color:var(--text-secondary);font-weight:600}
td.hl{font-weight:700}table.txt th,table.txt td{text-align:left;vertical-align:top}
.note{color:var(--text-secondary);font-size:13px}
.key{border-left:4px solid var(--accent);padding-left:14px}
ul{padding-left:20px}li{margin:4px 0}
details summary{cursor:pointer;color:var(--text-secondary);font-size:13px;margin-top:8px}
</style></head><body class="viz-root"><main>
<h1>Volt Ball 0.11.0 — why playtime did not move, and the platforming rebuild</h1>
<p class="sub">P4D Player Fit Tests on 14 Dec 2026 (version 21f07ba3, uploaded as 0.10.4, labelled 0.11.0 in P4D), compared with 0.10.3, 0.10.1 and 0.10.0. Game events from <code>dbt_p4d_game_events_v2</code>, day 2026-12-14.</p>

<div class="tiles">
  <div class="tile"><b>${mmss(tests[0].mean)} / ${mmss(tests[1].mean)}</b><span>average playtime, the two 0.11.0 tests (goal 8:00)</span></div>
  <div class="tile"><b>${f1(tests[0].m3)} %</b><span>of sessions past 3 minutes (latest test)</span></div>
  <div class="tile"><b>${f1(100 - pct('v0110', 'reach', 'S02', 'first'))} %</b><span>of all sessions never leave stage 1, Spark</span></div>
  <div class="tile"><b>0</b><span>deaths in Spark, across ${N.v0110} sessions</span></div>
</div>

<div class="card key"><h3 style="margin-top:0">The answer in four lines</h3><ul>
<li><b>Nothing we changed reached the players who leave.</b> Six builds since 0.9.2 have the same playtime curve (table below): about 27 % gone before 1 minute, about 57 % before 3 minutes, every time.</li>
<li><b>They leave in Spark: half in its first 30 seconds, the rest evenly.</b> 44 % of all sessions never reach stage 2. 21 points go before a fifth of Spark; after that it loses about 2 points per tenth with no spike anywhere, and 5 more at the guardian's gate. No death, no spike: that shape is boredom, not frustration.</li>
<li><b>Nothing in the first three stages is dangerous.</b> Not one death in Spark; under 2 % of sessions die in Gap Run or Generator Yard. There was no gap to clear and nothing to fall into: the owner's reading was right.</li>
<li><b>Where we did add variety, it worked.</b> The rebuilt Threshold tripled the share that reaches stage 6 (1.8 % → 6.5 %), and the Gunner now lets through 53 % of the players who reach it (31 % before). Too few players get that far for the average to feel it.</li>
</ul></div>

<h2>1. The playtime curve has not moved in six builds</h2>
<div class="card"><table><thead><tr><th>Build · test day</th><th>average</th><th>30-min capped</th><th>median</th><th>≥ 1 min</th><th>≥ 3 min</th><th>≥ 5 min</th><th>≥ 8 min</th><th>≥ 10 min</th></tr></thead><tbody>
${tests.map((t, i) => `<tr><td class="${i < 2 ? 'hl' : ''}">${t.v} · ${t.day}</td><td>${mmss(t.mean)}</td><td>${mmss(t.cap)}</td><td>${mmss(t.med)}</td><td>${f1(t.m1)} %</td><td>${f1(t.m3)} %</td><td>${f1(t.m5)} %</td><td>${f1(t.m8)} %</td><td>${f1(t.m10)} %</td></tr>`).join('')}
</tbody></table><p class="note">500 sessions per test, all devices, landscape. The share past 3 minutes ("engagement ~42 %") has sat between 41 % and 46 % since 0.9.2; the 30-minute cap barely moves the mean, so it is not a few marathon sessions hiding a bad median. Only the long tail differs: 0.9.3 kept 15 % past 10 minutes, the 0.10 builds about 10 %.</p></div>

<h2>2. Where the sessions end: stage by stage</h2>
<div class="card">${legend}${bars(reach)}
<p class="note">Share of all sessions that reached each stage. Spark → Gap Run loses 44 points, Gap Run → Generator Yard 24 more (of them about 9 at the Storm Flutter: 41 % enter its yard, 32 % win it), the Gunner 11. Threshold and Sky Raid gained strongly, from a small base.</p>
<details><summary>Table view</summary><table><thead><tr><th>stage</th><th>0.11.0</th><th>0.10.3</th></tr></thead><tbody>${reach.map(([l, a, b]) => `<tr><td>${l}</td><td>${f1(a)} %</td><td>${f1(b)} %</td></tr>`).join('')}</tbody></table></details></div>

<h2>3. Inside Spark: an even bleed, not a wall</h2>
<div class="card">${legend}${bars(sparkBands)}
<p class="note">Share of all sessions that got that far along Spark (progress bands round to the nearest tenth). From 0.11.0 on the arrival rides the first cable, so its 10 % band is not comparable with 0.10.3; compare from 20 %. The first fifth costs 21 points (the ride and the flat run-in, the first 30 seconds); from there every band loses about 2 points, with no spot that stands out.</p>
<div class="tiles" style="margin-top:12px">${inSpark.map(([l, v]) => `<div class="tile"><b>${f1(v)} %</b><span>${l}</span></div>`).join('')}
<div class="tile"><b>${f1(pct('v0110', 'idle', 'S01', 'p10'))} %</b><span>stood still 10 s right after the ride lands (idle / S01 / p10)</span></div>
<div class="tile"><b>${f1(pct('v0110', 'blocked', 'S01', 'p10'))} %</b><span>pushed against the knee-high block without jumping</span></div></div></div>

<h2>4. Nothing in the first three stages can hurt you</h2>
<div class="card">${legend}${bars(deaths, 15)}
<p class="note">Deaths per stage as a share of all sessions (a session can die more than once). Spark: none at all. Gap Run and Generator Yard: under 2 %. The first stage where anything is at stake is the Gunner, four minutes in.</p></div>

<h2>5. Desktop players leave first</h2>
<div class="card"><table><thead><tr><th>device</th><th>sessions</th><th>Spark 20 %</th><th>Spark 50 %</th><th>Spark end</th><th>reach stage 2</th><th>reach stage 5</th></tr></thead><tbody>
${devs.map((d) => `<tr><td>${d.d}</td><td>${d.n}</td><td>${f1(d.p20)} %</td><td>${f1(d.p50)} %</td><td>${f1(d.p100)} %</td><td>${f1(d.s02)} %</td><td>${f1(d.s05)} %</td></tr>`).join('')}
</tbody></table><p class="note">31 % of desktop sessions are gone before a fifth of Spark (17 % on phones).</p></div>

<h2>6. What was changed: stages 1–4 rebuilt on platforming</h2>
<div class="card">
<p>Every stage keeps its one idea and Nintendo's four beats (introduce, develop, twist, conclude), now carried by terrain: real pits, height changes, crumbling stones and moving lifts. The rules are written down in <code>level-design-philosophy.md</code> for future rebuilds. A fall on stages 1–3 puts the ball back on the last ground it touched, so a pit costs about two seconds, never the stage.</p>
<table class="txt"><thead><tr><th>Stage</th><th>Introduce</th><th>Develop</th><th>Twist</th><th>Conclude</th></tr></thead><tbody>
<tr><td>1 Spark<br><span class="note">the jump</span></td><td>the cable ride; a block under a capsule arc; two steps up to a lookout; a dip with a floor (a miss is one hop out)</td><td>the first foe; the first <b>real pit</b>; the crystal (first shot); a pit, a stepping stone and a pit under the airship's drone; the double-jump ledge</td><td>the ledge ends over an <b>abyss</b>; the only stones across it <b>crumble</b> under the ball: keep jumping</td><td>a plateau, two pillars over pits at different heights, a walker, the guardian tank</td></tr>
<tr><td>2 Gap Run<br><span class="note">the dash</span></td><td>the soft field (unchanged)</td><td>the low-roof pit; the biting field, then a <b>real pit</b> under the drone; the charger; the wide gap</td><td>the crystal chain over the canyon; its low road now has a <b>chasm</b> of its own</td><td>two fields, then a <b>real pit</b> right after them (dash, then jump), the Storm Flutter</td></tr>
<tr><td>3 Generator Yard<br><span class="note">the burst, the robot</span></td><td>ledges and the sleeping nest (unchanged)</td><td>the dropped bugs chase the ball over a <b>real pit</b>; the shed; the yard door</td><td>the robot (unchanged)</td><td>the wall-jump shaft, a <b>real pit</b> under its ledge, a field, the crystal, the turret</td></tr>
<tr><td>4 Gunner<br><span class="note">height is damage</span></td><td>4 bars: the side perches are <b>lifts</b> that ride up beside the high perches</td><td>3 bars: the centre perch <b>sways</b></td><td>2 bars: the high perches turn to <b>crumbling slabs</b></td><td>1 bar: all of it, under its tightest volley</td></tr>
</tbody></table>
<p class="note">Tried and dropped: spike strips on the Gunner's floor for its twist. The bots that fight from the floor and only tap lost too many lives to them (the Gunner already loses half its players), so the twist moved up to the perches.</p></div>

<h2>7. How it was checked</h2>
<div class="card"><ul>
<li>Every stage before the Gunner is cleared by two bots on the real engine: one with every control, and a novice with only the stick, one jump and the shot. Both clear all three stages with no deaths (Spark: 22 s and 26 s). Route tests check every pit (one running jump, ≤ 180 wide outside the abyss), the crumbling stones (each catches a held-right jump), and that a fall puts the ball back on the ledge with the stones whole.</li>
<li>The Gunner's fight bots (floor charger, tap-only, perch climber) pass at the same rates as before.</li>
<li>Full suite: 133 files, 1,420 tests pass; type check clean.</li>
<li>Browser (desktop 1280×720 and phone 844×390 @3×): every new section screenshotted, no page errors. Sharpness: desktop SHARP; every canvas draws at full resolution (ratio 1.00); the phone frames read SOFT because the painted backdrops are 768 px tall (as before this change).</li>
</ul></div>

<h2>8. What to read in the next fit test</h2>
<div class="card"><ul>
<li><b>Spark's bands from 20 % on</b> (<code>prog / S01</code>): the bleed should flatten in the develop beat. The beat marks moved: y1 is the run-in after the lookout, y2 the abyss, y3 the far plateau (<code>room / S01</code>).</li>
<li><b>Deaths now exist on stages 1–3</b> (<code>death / S01 / fall</code>, <code>death_at</code>). Healthy: a few per session, spread out. A pile-up at one band means a pit is too wide or a stone too short.</li>
<li><b>The first 30 seconds</b>: <code>played / s30 / S01</code> was 67 %; <code>idle / S01 / p10</code> 8 %.</li>
<li><b>The curve itself</b>: share past 3 and 5 minutes, and a 30-minute-capped mean, not only the average.</li>
</ul>
<p class="note">Not deployed: this rebuild is in the working tree only. Setting a version live in P4D stays a manual click.</p></div>
</main></body></html>`
writeFileSync('report.html', html)
console.log('report.html', html.length)
