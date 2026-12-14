// node scripts/build.mjs — writes report.html from data/ (P4D query results for the 0.10.0, 0.10.1 and 0.10.3 Player Fit Tests,
// 12–13 Dec 2026, with 0.9.3's test of 10 Dec as the last build before the first-hour redesign) and the prose below.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const J = (p) => JSON.parse(readFileSync(join(root, p)))
const style = readFileSync(join(here, 'style.css.html'), 'utf8')

const NEW = ['v1003', 'v1001', 'v1000']
const L = Object.fromEntries([...NEW, 'v093'].map((t) => [t, J(`data/labels-${t}.json`).rows]))
const LD = Object.fromEntries([...NEW, 'v093'].map((t) => [t, J(`data/labelsDev-${t}.json`).rows]))
const fit = J('data/fit-tests.json').data
const vname = Object.fromEntries(J('data/versions.json').data.map((x) => [x.id, x.attributes.label.replace('Volt Ball ', '')]))

const s1 = (R, c, a, l) => R.filter((r) => r.category === c && (a == null || r.action === a) && (l == null || r.label === l)).reduce((s, r) => s + r.gameplays, 0)
/** Pooled 0.10.x count (or one version: tags = ['v1003']). */
const P = (c, a, l, tags = NEW) => tags.reduce((s, t) => s + s1(L[t], c, a, l), 0)
const O = (c, a, l) => s1(L.v093, c, a, l)
const PD = (dev, c, a, l, tags = NEW) => tags.reduce((s, t) => s + LD[t].filter((r) => (dev == null || r.device_category === dev) && r.category === c && (a == null || r.action === a) && (l == null || r.label === l)).reduce((x, r) => x + r.gameplays, 0), 0)
const pc = (x, n) => `${Math.round(100 * x / n)} %`
const pc1 = (x, n) => `${(100 * x / n).toFixed(1)} %`
const mmss = (x) => { const s = Math.round(x); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }

// ── fit tests ────────────────────────────────────────────────────────────────
const tests = fit.slice(0, 7).map((t) => {
  const a = t.attributes, d = a.durations.map(Number).sort((x, y) => x - y), n = d.length
  return { id: t.id, v: vname[a.version_id], dev: a.device_category, date: new Date(a.created_at * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }), d, n, mean: d.reduce((s, x) => s + x, 0) / n, cap: d.reduce((s, x) => s + Math.min(x, 1800), 0) / n, med: d[Math.floor(n / 2)], at: (s) => d.filter((x) => x >= s).length / n, band: (lo, hi) => d.filter((x) => x >= lo && x < hi) }
})
const T = (v, dev = 'any') => tests.find((t) => t.v === v && t.dev === dev)
const T3 = T('0.10.3'), T1 = T('0.10.1'), T0 = T('0.10.0'), T93 = T('0.9.3'), T92 = T('0.9.2')
const order = [T3, T1, T0, T93, T92, T('0.9.1')]
const fitRows = order.map((t) => `<tr><td>${t.v}${t.v.startsWith('0.10') ? '' : ' <span class="note">old first hour</span>'}</td><td class="n">${t.date}</td><td class="n"><b>${mmss(t.mean)}</b></td><td class="n">${mmss(t.cap)}</td><td class="n">${mmss(t.med)}</td>${[60, 180, 300, 480, 600, 900].map((s) => `<td class="n">${Math.round(100 * t.at(s))} %</td>`).join('')}</tr>`).join('')
const fiveBins = (t) => { const o = []; for (let s = 240; s < 420; s += 10) o.push(t.d.filter((x) => x >= s && x < s + 10).length); return o }
const binHead = (() => { const o = []; for (let s = 240; s < 420; s += 10) o.push(`<th class="n">${mmss(s)}</th>`); return o.join('') })()
const binRows = [T3, T1, T0].map((t) => `<tr><td>${t.v}</td>${fiveBins(t).map((x) => `<td class="n">${x}</td>`).join('')}</tr>`).join('')
const band510 = (t) => t.band(300, 600).length

// ── sessions, stages ────────────────────────────────────────────────────────
const N = P('reach', 'S01', 'first'), N3 = P('reach', 'S01', 'first', ['v1003']), N93 = O('reach', 'S01', 'first')
const reachP = (s, tags) => P('reach', s, 'first', tags)
const ST = ['S01', 'S02', 'S03', 'S04', 'S05', 'S06']
const NAMES = { S01: 'Spark', S02: 'Gap Run', S03: 'Generator Yard', S04: 'Gunner (boss)', S05: 'Threshold', S06: 'Sky Raid' }
const NAMES93 = { S01: 'Spark', S02: 'Gap Run', S03: 'Generator Yard', S04: 'Conductor', S05: 'Gunner (boss)', S06: 'Threshold' }
const funnelRows = ST.slice(0, 5).map((s, i) => {
  const r = reachP(s), nx = reachP(ST[i + 1]), o = O('reach', s, 'first'), onx = O('reach', ST[i + 1], 'first')
  return `<tr><td>${i + 1} · ${NAMES[s]}</td><td class="n">${r}</td><td class="n">${pc(r, N)}</td><td class="n">${r - nx}</td><td class="n"><b>${pc(nx, r)}</b></td><td class="note">${NAMES93[s]}</td><td class="n">${pc(onx, o)}</td></tr>`
}).join('')

// minute marks: where the sessions are (0.10.x pooled)
const marks = ['s30', 'm1', 'm2', 'm3', 'm5', 'm8', 'm10', 'm15']
const markLbl = { s30: '30 s', m1: '1 min', m2: '2 min', m3: '3 min', m5: '5 min', m8: '8 min', m10: '10 min', m15: '15 min' }
const markRows = marks.map((m) => {
  const tot = P('played', m, null), by = ST.slice(0, 5).map((s) => P('played', m, s)), later = tot - by.reduce((a, b) => a + b, 0)
  const top = Math.max(...by)
  return `<tr><td>${markLbl[m]}</td><td class="n">${tot}</td><td class="n">${pc(tot, N)}</td>${by.map((x) => `<td class="n"${x === top && x > 0 ? ' style="font-weight:700;color:var(--bad)"' : ''}>${x}</td>`).join('')}<td class="n">${later}</td></tr>`
}).join('')
const m8 = P('played', 'm8', null), m8g = P('played', 'm8', 'S04'), m5 = P('played', 'm5', null), m5g = P('played', 'm5', 'S04')

// devices
const DEVS = ['desktop', 'mobile', 'tablet']
const DN = { desktop: 'Desktop', mobile: 'Phone', tablet: 'Tablet' }
const devRow = (d) => {
  const r = ST.map((s) => PD(d, 'reach', s, 'first'))
  return `<tr><td>${DN[d]}</td><td class="n">${r[0]}</td>${[0, 1, 2, 3].map((i) => `<td class="n"${i === 3 ? ' style="font-weight:700;color:var(--bad)"' : ''}>${pc(r[i + 1], r[i])}</td>`).join('')}<td class="n">${pc(r[4], r[0])}</td></tr>`
}
const gD = (d) => ({ reach: PD(d, 'reach', 'S04', 'first'), next: PD(d, 'reach', 'S05', 'first') })

// Gunner
const G = { reach: reachP('S04'), next: reachP('S05'), boss: P('death', 'S04', 'boss'), enemy: P('death', 'S04', 'enemy'), volt: P('death', 'S04', 'volt'), hazard: P('death', 'S04', 'hazard'), auto: P('tank', 'S04', 'auto'), manual: P('tank', 'S04', 'manual'), wj: P('wj', 'S04', 'first'), stuck100: P('stuck', 'S04', 'p100') }
const G93 = { reach: O('reach', 'S05', 'first'), next: O('reach', 'S06', 'first') }
const gTime = ['s0', 's15', 's30', 's60', 's120'].map((l) => ({ l: { s0: 'under 15 s', s15: '15–30 s', s30: '30–60 s', s60: '1–2 min', s120: '2–4 min' }[l], v: P('time', 'S04', l) }))
const wjLesson = P('lesson', 'walljump', 'shown'), wjLesson93 = O('lesson', 'walljump', 'shown')

// Spark tenths
const SPARK_SPOTS = {
  p10: 'off the cliff, on the first cable (the walker on it)',
  p20: 'the landing run: knee-high block, three slabs, second cable',
  p30: 'the first walker on the ground, the step, the low gate',
  p40: 'the shallow pit, up to the crystal plug (the first shot)',
  p50: 'past the plug: tank, walker, airship drop, double-jump sign',
  p60: 'the double-jump ledge, a walker on it',
  p70: 'the two valley cables',
  p80: 'the far plateau',
  p90: 'two pillars, two walkers',
  p100: 'the guardian tank, the gate'
}
const tenths = (s, tags) => [reachP(s, tags), ...[10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((p) => P('prog', s, 'p' + p, tags))]
const sp = tenths('S01'), sp93 = [N93, ...[10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((p) => O('prog', 'S01', 'p' + p))]
const spRows = Object.entries(SPARK_SPOTS).map(([p, what], i) => {
  const lost = sp[i] - sp[i + 1], lost93 = sp93[i] - sp93[i + 1]
  return `<tr><td>${p}</td><td>${what}</td><td class="n">${sp[i + 1]}</td><td class="n"${lost / N >= 0.035 ? ' style="color:var(--bad);font-weight:700"' : ''}>−${lost} (${pc1(lost, N)})</td><td class="n note">−${pc1(lost93, N93)}</td></tr>`
}).join('')
const spMid = sp[2] - sp[6], spMid93 = sp93[2] - sp93[6]
const pre10 = sp[0] - sp[1], pre10_93 = sp93[0] - sp93[1]
const pre = Object.fromEntries(DEVS.map((d) => { const n = PD(d, 'reach', 'S01', 'first'); return [d, { n, p10: PD(d, 'prog', 'S01', 'p10'), blocked: PD(d, 'blocked', 'S01', null), idle0: PD(d, 'idle', 'S01', 'p0'), s2: PD(d, 'reach', 'S02', 'first') }] }))
const blockedAll = P('blocked', 'S01', null)

// Gap Run / Generator Yard
const gr = { start: reachP('S02'), p10: P('prog', 'S02', 'p10'), p90: P('prog', 'S02', 'p90'), enter: P('mini', 'S02', 'enter'), won: P('mini', 'S02', 'won'), next: reachP('S03'), fuse1: P('stuckwall', 'S02', 'p10'), fuse2: P('stuckwall', 'S02', 'p30'), stuck100: P('stuck', 'S02', 'p100') }
const gy = { start: reachP('S03'), p10: P('prog', 'S03', 'p10'), p100: P('prog', 'S03', 'p100'), next: reachP('S04') }
const flD = Object.fromEntries(DEVS.map((d) => [d, { e: PD(d, 'mini', 'S02', 'enter'), w: PD(d, 'mini', 'S02', 'won') }]))

// time per stage attempt: old vs new
const tRow = (s, sOld, name) => {
  const buckets = ['s30', 's60', 's120', 's240']
  const nw = buckets.map((l) => P('time', s, l)), od = buckets.map((l) => O('time', sOld, l))
  const tn = nw.reduce((a, b) => a + b, 0), to = od.reduce((a, b) => a + b, 0)
  return `<tr><td>${name}</td>${nw.map((x) => `<td class="n">${pc(x, tn)}</td>`).join('')}<td class="note"></td>${od.map((x) => `<td class="n note">${pc(x, to)}</td>`).join('')}</tr>`
}

// hooks in the opening
const hk = { seen: P('hook', 'S01', 'seen'), shot: P('hook', 'S01', 'shot'), critter: P('hook', 'S01', 'critter'), drop: P('hook', 'S01', 'drop') }

// ── the model: what each fix is worth ───────────────────────────────────────
// Gunner quitters stop between 5 and 10 minutes (0.10.3 mean of that band); those who beat it play on (mean of 10 min +, capped at 30).
const quitMean = T3.band(300, 600).reduce((a, b) => a + b, 0) / band510(T3)
const passMean = T3.band(600, 1e9).map((x) => Math.min(x, 1800)).reduce((a, b) => a + b, 0) / T3.band(600, 1e9).length
const perPoint = (passMean - quitMean) / 100 // seconds on the mean per 1 % of all players moved from "stopped at the Gunner" to "beat it"
const reachShare = G.reach / N, passNow = G.next / G.reach
const gainAt = (pass) => reachShare * Math.max(0, pass - passNow) * 100 * perPoint
const s2Mean = (T3.mean - (1 - reachP('S02') / N) * 50) / (reachP('S02') / N) // an average Gap Run starter (Spark-only sessions ≈ 50 s)
const sparkGain = (pts) => pts / 100 * (s2Mean - 90)

// ── page ────────────────────────────────────────────────────────────────────
const kpi = (cls, big, small) => `<div class="kpi ${cls}"><b>${big}</b><span>${small}</span></div>`
const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Volt Ball 0.10.3 Event Analysis</title>
${style}
<style>.big{font-size:17px}.hl{background:var(--open);padding:0 4px;border-radius:4px}</style>
</head><body><main>

<h1>Volt Ball 0.10.x: 4:11, and the Gunner is the 5-minute wall</h1>
<p class="sub">Three P4D Player Fit Tests of the redesigned first hour, 500 players each, any device, landscape:
<b>0.10.3</b> (13 Dec, ${mmss(T3.mean)}), <b>0.10.1</b> (13 Dec, ${mmss(T1.mean)}), <b>0.10.0</b> (12 Dec, ${mmss(T0.mean)}), compared with
<b>0.9.3</b> (10 Dec, ${mmss(T93.mean)}), the last build with the old first hour. Game events of each test's own day and version:
${N} sessions started Spark across the three new builds (0.10.3: ${N3}; 0.9.3: ${N93}). The three new builds share the same four stages and
differ only in the opening (0.10.1 added the cliff start, 0.10.2/0.10.3 the keyboard keys and the walker on the first cable). Their events
are pooled wherever a stage is looked at: ${N} sessions give a much tighter read than 500. Read on 13 Dec 2026 from P4D's query API.
Raw results are in <code>data/</code>, and <code>scripts/build.mjs</code> builds this page from them.</p>

<nav><a href="#answer">The answer</a><a href="#playtime">Playtime</a><a href="#cohort">The 5-minute cohort</a><a href="#funnel">Stage funnel</a>
<a href="#gunner">The Gunner</a><a href="#spark">Spark</a><a href="#gaprun">Gap Run</a><a href="#genyard">Generator Yard</a><a href="#hook">The opening hook</a>
<a href="#model">What 8 minutes takes</a><a href="#actions">Actions, ranked</a><a href="#errors">Errors</a><a href="#gaps">Analytics gaps</a></nav>

<div class="kpis">
${kpi('bad', mmss(T3.mean), `average playtime 0.10.3 (0.10.1 ${mmss(T1.mean)}, 0.10.0 ${mmss(T0.mean)}; 0.9.3 ${mmss(T93.mean)}). Goal 8:00`)}
${kpi('warn', `${Math.round(100 * T3.at(180))} / ${Math.round(100 * T3.at(300))} / ${Math.round(100 * T3.at(480))} %`, `played 3 / 5 / 8 min or more (0.9.3: ${Math.round(100 * T93.at(180))} / ${Math.round(100 * T93.at(300))} / ${Math.round(100 * T93.at(480))} %)`)}
${kpi('bad', pc(G.next, G.reach), `of the players who reach the Gunner (stage 4) beat it. On phones ${pc(gD('mobile').next, gD('mobile').reach)}, on desktop ${pc(gD('desktop').next, gD('desktop').reach)}`)}
${kpi('bad', pc(m8g, m8), `of all sessions still playing at 8 minutes are fighting the Gunner (${m8g} of ${m8}). At 5 minutes: ${pc(m5g, m5)}`)}
${kpi('good', `${pc(gy.next, gy.start)}`, `of Generator Yard's players reach the Gunner (0.9.3's Generator Yard kept ${pc(O('reach', 'S04', 'first'), O('reach', 'S03', 'first'))})`)}
${kpi('warn', pc1(spMid, N), `of all sessions are lost in Spark's middle, from the landing run to the foot of the double-jump ledge (0.9.3: ${pc1(spMid93, N93)})`)}
</div>

<h2 id="answer">The answer in eight lines</h2>
<div class="card big"><ol>
<li><b>The redesign moved the wall forward; it did not remove it.</b> The first three stages now keep more players (Gap Run ${pc(reachP('S03'), reachP('S02'))}, Generator Yard ${pc(gy.next, gy.start)}) and take 1–2 minutes each instead of 2–4. So the persistent players reach the first boss after about 4–5 minutes instead of about 10, and there ${pc(G.reach - G.next, G.reach)} of them stop.</li>
<li><b>The "big cohort at exactly 5 minutes" is the Gunner cohort.</b> The raw durations have no spike at 5:00 (10-second bins are flat), but ${band510(T3)} of 500 players (${pc(band510(T3), 500)}) stop between 5 and 10 minutes. At the 5-minute mark ${pc(m5g, m5)} of the sessions still playing are on the Gunner, and at 8 minutes ${pc(m8g, m8)}.</li>
<li><b>The early part of the curve did not move; the long tail shrank.</b> 73 % still play at 1 minute and 42 % at 3 minutes, as in 0.9.x. The share still playing at 10 minutes fell from ${Math.round(100 * T93.at(600))} % (0.9.3) to ${Math.round(100 * T3.at(600))} %. The players who used to spend 8–15 minutes in long stages now meet the boss early, and most of them stop there.</li>
<li><b>The Gunner is a phone wall.</b> ${pc(gD('mobile').next, gD('mobile').reach)} of phone players beat it, against ${pc(gD('desktop').next, gD('desktop').reach)} on desktop. ${G.boss} sessions died to the boss's body (above all its slam, which locks onto the ball's column and falls on it), ${G.enemy} to its shots, and ${G.volt} ran dry. ${pc(G.auto, G.reach)} of its players were already saved by an automatic tank. The first boss asks for wall jumps, perches, full charges and dodging slams. The first hour taught the full charge and the double jump, not the wall jump: only ${pc(wjLesson, N)} of sessions ever see the wall-jump lesson (0.9.3: ${pc(wjLesson93, N93)}).</li>
<li><b>Spark still loses ${pc(N - reachP('S02'), N)}</b>, the same as 0.9.3 (${pc(N93 - O('reach', 'S02', 'first'), N93)}), but in a new place. The redesigned middle, from the landing run to the foot of the double-jump ledge (first walker, low gate, pit, crystal plug, airship drop), loses ${pc1(spMid, N)} of all sessions, twice 0.9.3's ${pc1(spMid93, N93)}. ${pc1(pre.mobile.blocked, pre.mobile.n)} of phone sessions push against the first knee-high block without ever pressing jump.</li>
<li><b>Desktop players bounce off the first screen.</b> ${pc(pre.desktop.n - pre.desktop.p10, pre.desktop.n)} of desktop sessions never get 5 % into Spark (phones ${pc(pre.mobile.n - pre.mobile.p10, pre.mobile.n)}). It is not the focus prompt: only 9 sessions left with it unanswered.</li>
<li><b>Gap Run makes a third of its players wait.</b> ${pc(gr.fuse1, gr.start)} stood in front of the first charged field until it shorted out (8–10 s of nothing), and ${pc(gr.fuse2, gr.start)} did the same at the second. They go on, but it is dead time on minute 2, and the dash lesson did not land for them.</li>
<li><b>8:00 needs two things:</b> a first boss that about 70 % of phone players beat (worth about +${Math.round(gainAt(0.7))} s, to about ${mmss(T3.mean + gainAt(0.7))}), and more content between minute 5 and minute 15 for the players who get through. The rest (Spark's middle, Gap Run's waits, an opening hook) adds up to another 30–60 s. See <a href="#model">the model</a>.</li>
</ol></div>

<h2 id="playtime">Playtime: six fit tests</h2>
<div class="card scroll"><table>
<tr><th>Build</th><th class="n">Test</th><th class="n">Average</th><th class="n">Capped 30 min</th><th class="n">Median</th><th class="n">≥ 1 min</th><th class="n">≥ 3 min</th><th class="n">≥ 5 min</th><th class="n">≥ 8 min</th><th class="n">≥ 10 min</th><th class="n">≥ 15 min</th></tr>
${fitRows}
</table>
<p class="note">500 players each, any device, landscape (0.9.3 also had a desktop-only test on 12 Dec: ${mmss(T('0.9.3', 'desktop').mean)}, not compared here). With 500 players, a share differs by chance by up to about ±4 points.
Up to 3 minutes every build is the same. The 0.10 builds hold slightly more at 5 minutes and clearly fewer at 10 and 15.</p></div>

<h2 id="cohort">The "5-minute cohort"</h2>
<div class="card">
<p>Players who stopped in each 10-second window between 4:00 and 7:00:</p>
<div class="scroll"><table><tr><th>Build</th>${binHead}</tr>${binRows}</table></div>
<p>There is no pile-up at 5:00: the counts per window are flat (3–9). P4D's histogram groups durations into wide bands, which makes 5–10 minutes look like one big block.
That block is real: <b>${band510(T3)} players (${pc(band510(T3), 500)}) in 0.10.3, ${band510(T1)} in 0.10.1, ${band510(T0)} in 0.10.0</b>. They average ${mmss(quitMean)}.</p>
<p>Where the sessions are at each mark of the game's own active-play clock (0.10.x pooled, ${N} sessions):</p>
<div class="scroll"><table>
<tr><th>Mark</th><th class="n">Still playing</th><th class="n">of all</th><th class="n">Spark</th><th class="n">Gap Run</th><th class="n">Gen. Yard</th><th class="n">Gunner</th><th class="n">Threshold</th><th class="n">later</th></tr>
${markRows}</table></div>
<p class="note">The largest stage at each mark is in red. Active-play time runs a little behind the fit test's wall-clock time (menus, the clear banner and pauses do not count).</p>
<div class="callout"><b>Reading:</b> the players who are still there at minute 3 are almost all in Generator Yard. By minute 5 a third of them are on the Gunner, and by minute 8 half. Of the ${G.reach} sessions that reached the Gunner, ${G.next} reached Threshold. The rest are the 5–10-minute cohort.</div>
</div>

<h2 id="funnel">Stage funnel</h2>
<div class="card scroll"><table>
<tr><th>Stage (0.10.x)</th><th class="n">Started</th><th class="n">of all</th><th class="n">Ended here</th><th class="n">Went on</th><th>0.9.3 stage in that slot</th><th class="n">went on</th></tr>
${funnelRows}</table>
<p class="note">0.10.x pooled. 0.9.3 had Conductor as stage 4 and the Gunner as stage 5 (0.9.3's Gunner: ${G93.reach} reached it, ${G93.next} beat it, ${pc(G93.next, G93.reach)}).</p>
<h3 style="margin-top:14px">By device: share that goes on from each stage</h3>
<table><tr><th>Device</th><th class="n">Started Spark</th><th class="n">Spark</th><th class="n">Gap Run</th><th class="n">Gen. Yard</th><th class="n">Gunner</th><th class="n">Reach Threshold</th></tr>
${DEVS.map(devRow).join('')}</table>
<h3 style="margin-top:14px">How long one attempt takes</h3>
<table><tr><th>Stage</th><th class="n">30–60 s</th><th class="n">1–2 min</th><th class="n">2–4 min</th><th class="n">4–8 min</th><th></th><th class="n note">0.9.3: 30–60 s</th><th class="n note">1–2 min</th><th class="n note">2–4 min</th><th class="n note">4–8 min</th></tr>
${tRow('S01', 'S01', 'Spark')}${tRow('S02', 'S02', 'Gap Run')}${tRow('S03', 'S03', 'Generator Yard')}</table>
<p class="note">Share of the attempts that lasted 30 s or more (time / Sxx). Gap Run and Generator Yard went from mostly 2–4 minutes to mostly 1–2 minutes. That is good for keeping players and bad for playtime once a wall comes up: the first three stages hold about 4 minutes of play.</p>
</div>

<h2 id="gunner">The Gunner: the wall at minute 5</h2>
<div class="two">
<div class="card"><h3>Who beats it</h3>
${(() => { const items = DEVS.map((d) => ({ l: `${DN[d]} (${gD(d).reach})`, v: Math.round(100 * gD(d).next / gD(d).reach), cls: d === 'mobile' ? 'bad' : '' })); return `<div class="bars">${items.map((it) => `<div class="lbl">${it.l}</div><div class="track"><div class="fill ${it.cls}" style="width:${it.v}%"></div></div><div class="v">${it.v} %</div>`).join('')}</div>` })()}
<p class="note">Share of the sessions that reached the Gunner and then reached Threshold, 0.10.x pooled. More than half of the Gunner's players (${gD('mobile').reach} of ${G.reach}) are on a phone.</p>
<h3 style="margin-top:12px">What ended a life there (sessions with at least one)</h3>
<div class="bars">
${[['its body: the slam, or touching it', G.boss], ['its shots: fan, bombs, shockwaves', G.enemy], ['empty bar', G.volt], ['hazard', G.hazard]].map(([l, v]) => `<div class="lbl">${l}</div><div class="track"><div class="fill bad" style="width:${100 * v / G.reach}%"></div></div><div class="v">${v}</div>`).join('')}
</div>
<p class="note">Out of ${G.reach} sessions that reached it. ${G.auto} sessions (${pc(G.auto, G.reach)}) were saved at least once by an automatic tank and ${G.manual} drank one themselves.</p>
</div>
<div class="card"><h3>How long a life lasts</h3>
${(() => { const top = Math.max(...gTime.map((x) => x.v)); return `<div class="bars">${gTime.map((it) => `<div class="lbl">${it.l}</div><div class="track"><div class="fill" style="width:${100 * it.v / top}%"></div></div><div class="v">${it.v}</div>`).join('')}</div>` })()}
<p class="note">Sessions with an attempt in each band (time / S04). Most attempts end inside 2 minutes: the fight is short and keeps killing.</p>
<h3 style="margin-top:12px">What the fight asks for (levels.js, enemies.js)</h3>
<ul>
<li>6 health bars. A full charge only reaches it from the high perches. Two of the perches are wall-tops you reach by wall-jumping the arena walls.</li>
<li>A player on the floor draws the slam (one slam, with a shockwave both ways along the floor). The slam hits harder than anything else of its size.</li>
<li>Between slams it fires an aimed fan and rains bombs along the arena. At half health it rages: rings of shots and shorter rests.</li>
<li>The assist (the boss keeps its wounds, a tank at the restart) starts from the <i>second</i> death.</li>
</ul>
<p>Of this, the three stages before it practise the full charge (Spark's guardian, Generator Yard's turret) and the double jump (Spark's ledge), but no wall jump, no perch fighting and no dodging. Only ${pc(wjLesson, N)} of sessions ever see the wall-jump lesson (0.9.3: ${pc(wjLesson93, N93)}), and only ${pc(G.wj, G.reach)} of the Gunner's players wall-jumped there.
In landscape the arena is drawn whole, floor to ceiling, so on a phone the ball and the shots are small.</p>
</div></div>
<div class="callout"><b>Why it matters most:</b> the Gunner is the only spot where a player who is clearly engaged (4–5 minutes in, three stages cleared) is lost in bulk: ${G.reach - G.next} of ${G.reach} sessions, against ${N - reachP('S02')} in Spark who mostly played under a minute. Each player kept here goes on into Threshold, where attempts last 4–8 minutes.</div>

<h2 id="spark">Spark: same loss, new place</h2>
<div class="card scroll"><table>
<tr><th>Tenth</th><th>What stands there (stage map, data/stage-map.txt)</th><th class="n">Reached</th><th class="n">Lost before it</th><th class="n note">0.9.3 lost</th></tr>
<tr><td>start</td><td>the lightning arrival on the cliff</td><td class="n">${N}</td><td></td><td></td></tr>
${spRows}
<tr><td>→ 2</td><td>reached Gap Run</td><td class="n">${reachP('S02')}</td><td class="n">−${sp[10] - reachP('S02')} (${pc1(sp[10] - reachP('S02'), N)})</td><td class="n note">−${pc1(sp93[10] - O('reach', 'S02', 'first'), N93)}</td></tr>
</table>
<p class="note">0.10.x pooled, shares of all sessions. A tenth is ±5 % of the way from the spawn to the gate (pNN rounds). 0.9.3's Spark had a different layout. Its column only shows how much each tenth lost then.</p></div>
<div class="two">
<div class="card"><h3>The middle: five things in 2 000 units</h3>
<p>From the landing run (p20) to the foot of the double-jump ledge (p60), Spark loses <b>${spMid} sessions (${pc1(spMid, N)})</b>. 0.9.3 lost ${pc1(spMid93, N93)} over the same tenths. The heaviest tenth is p40→p50, the walk up to the crystal plug and through it: −${pc1(sp[4] - sp[5], N)}.
Then come the tank, a walker, the airship's drop and the double-jump sign, all inside one screen (p50), and then the ledge (p60).
Each is gentle on its own (nothing fires back, and the plug and the ledge help after 8–14 s), but together they are a minute of stop-and-start in the first two minutes of the game.</p>
<p class="note">A help (a spring pad or the fuse of a field) rose for ${P('stuckwall', 'S01', 'p40') + P('stuckwall', 'S01', 'p60')} sessions in the p40 and p60 tenths, and ${P('stuck', 'S01', 'p40') + P('stuck', 'S01', 'p60')} stood 30 s in them.</p></div>
<div class="card"><h3>The jump nobody pressed</h3>
<p>${blockedAll} sessions (${pc1(blockedAll, N)}) stood pushed against a step one jump clears, never having jumped, which is the knee-high block right after the first cable (p20). On phones that is <b>${pre.mobile.blocked} of ${pre.mobile.n} (${pc1(pre.mobile.blocked, pre.mobile.n)})</b>, on tablets ${pc1(pre.tablet.blocked, pre.tablet.n)}, on desktop ${pc1(pre.desktop.blocked, pre.desktop.n)}.
The cliff start teaches the ride, but on touch the first thing a player has to press is the jump button, and one in ten does not find it.</p>
<h3 style="margin-top:12px">The first screen</h3>
<p>${pre10} sessions (${pc1(pre10, N)}) never get 5 % in (0.9.3: ${pc1(pre10_93, N93)}). By device: desktop <b>${pc(pre.desktop.n - pre.desktop.p10, pre.desktop.n)}</b>, phone ${pc(pre.mobile.n - pre.mobile.p10, pre.mobile.n)}, tablet ${pc(pre.tablet.n - pre.tablet.p10, pre.tablet.n)}.
${pc(pre.desktop.idle0, pre.desktop.n)} of desktop sessions went 10 s without a press at the spawn.</p></div>
</div>

<h2 id="gaprun">Gap Run: kept, but a third of its players wait</h2>
<div class="card">
<p>${gr.start} started it, ${gr.p10} got 5 % in (<b>−${gr.start - gr.p10}, ${pc(gr.start - gr.p10, gr.start)}</b>, before the first field: see <a href="#hook">the stage-start bounce</a>), ${gr.p90} reached the Storm Flutter's yard,
${gr.enter} met the Storm Flutter and ${gr.won} beat it (${pc(gr.won, gr.enter)}; phone ${pc(flD.mobile.w, flD.mobile.e)}, desktop ${pc(flD.desktop.w, flD.desktop.e)}, tablet ${pc(flD.tablet.w, flD.tablet.e)}). ${gr.next} reached Generator Yard: <b>${pc(gr.next, gr.start)}</b> of its starters (0.9.3: ${pc(O('reach', 'S03', 'first'), O('reach', 'S02', 'first'))}).</p>
<p><b>The fields' fuses:</b> ${gr.fuse1} sessions (${pc(gr.fuse1, gr.start)} of Gap Run's players) stood in front of the first, soft field until it shorted out, and ${gr.fuse2} (${pc(gr.fuse2, gr.start)}) in front of the second.
The fuse is 8–10 seconds of standing still. Nobody is lost there, but those players never dashed. They waited, and that wait comes on minute 2, right where Spark's middle already lost people.
${gr.stuck100} sessions stood 30 s in the Storm Flutter's yard, which is the fight, not a hurdle.</p>
</div>

<h2 id="genyard">Generator Yard: the stage that works</h2>
<div class="card">
<p>${gy.start} started it, ${gy.p10} got 5 % in (−${gy.start - gy.p10}), ${gy.p100} reached its gate and ${gy.next} reached the Gunner: <b>${pc(gy.next, gy.start)}</b>, the best stage-to-stage rate this game has had.
After its first screen no tenth loses more than about 3 % of its starters. Deaths are rare (${P('death', 'S03', null)} sessions with one). The nest you burst, the swarm drop, the robot and the armored turret are a good model for the stages after the Gunner.</p>
</div>

<h2 id="hook">The opening hook, and the bounce at every stage start</h2>
<div class="two">
<div class="card"><h3>What the data says about the first seconds</h3>
<ul>
<li>${pc(P('played', 's15', 'S01'), N)} of sessions play 15 s, ${pc(P('played', 's30', 'S01'), N)} play 30 s, ${pc(P('played', 's45', 'S01'), N)} play 45 s.</li>
<li>The airship's drone is seen by ${pc(hk.seen, N)} and shot by ${pc(hk.shot, N)}. The critter is seen by ${pc(hk.critter, N)}, the airship drop by ${pc(hk.drop, N)}. The hooks are seen. What is missing is a reason to <i>do</i> something in the first 5 seconds.</li>
<li>The share never getting 5 % in has been 12–15 % in every build since 0.9.2, whatever the opening. Expect a hook to win a few points, which is worth about 10–20 s on the average. It will not get the game to 8 minutes.</li>
</ul></div>
<div class="card"><h3>Hook ideas, from the data</h3>
<ol>
<li><b>Introduce the villain in the first 5 seconds.</b> The Storm Flutter already mocks the hero in Gap Run. Let it dive past in Spark's first screen, snatch the ball's glow (or a capsule string), cackle and flee right along the cable. That gives a reason to go right and someone to chase, and it pays off at Gap Run's gate.</li>
<li><b>Land the lightning arrival on the cable, already rolling</b>, so the first second is motion, not a choice. The walker on the cable is the first pop at about 2 s.</li>
<li><b>A sky that does something</b>: the hero's airship (now only over the wide gap and Generator Yard) chasing the drop ship across Spark's first screen, guns flashing, with lightning hitting a far tower in time with the music.</li>
<li><b>On phones, flash the jump button</b> the moment the ball pushes against the first block (${pc1(pre.mobile.blocked, pre.mobile.n)} of phone sessions are stuck there).</li>
</ol></div>
</div>
<div class="card"><h3>The bounce at every stage start</h3>
<p>Every stage loses about a tenth of its starters before they get 5 % in: Gap Run −${pc(gr.start - gr.p10, gr.start)}, Generator Yard −${pc(gy.start - gy.p10, gy.start)}.
A clear is a natural place to stop. The hand-over should sell the next stage (its one idea, in a picture: the robot, the dash, the flight) and roll straight into it, rather than leaving a beat to decide in.</p></div>

<h2 id="model">What 8 minutes takes</h2>
<div class="card">
<p>A rough model on 0.10.3's numbers. Players who stop at the Gunner average <b>${mmss(quitMean)}</b> (the 5–10-minute band) and players who beat it average <b>${mmss(passMean)}</b> (10 minutes or more, each capped at 30).
So each 1 % of all players moved from "stopped at the Gunner" to "beat it" adds about <b>${perPoint.toFixed(1)} s</b> to the average. Today ${pc(G.reach, N)} reach the Gunner and ${pc(G.next, G.reach)} of them beat it.</p>
<div class="scroll"><table>
<tr><th>Change</th><th class="n">Adds to the average</th><th class="n">Average</th></tr>
<tr><td>The Gunner beaten by 50 % of its players</td><td class="n">+${Math.round(gainAt(0.5))} s</td><td class="n">${mmss(T3.mean + gainAt(0.5))}</td></tr>
<tr><td>The Gunner beaten by 70 % (desktop today: ${pc(gD('desktop').next, gD('desktop').reach)})</td><td class="n">+${Math.round(gainAt(0.7))} s</td><td class="n">${mmss(T3.mean + gainAt(0.7))}</td></tr>
<tr><td>…plus Spark's middle back to 0.9.3's loss (+${((spMid - spMid93 * N / N93) / N * 100).toFixed(0)} points reach Gap Run)</td><td class="n">+${Math.round(sparkGain((spMid / N - spMid93 / N93) * 100))} s</td><td class="n">${mmss(T3.mean + gainAt(0.7) + sparkGain((spMid / N - spMid93 / N93) * 100))}</td></tr>
<tr><td>…plus the stage starts and an opening hook (−5 points of early leavers)</td><td class="n">+${Math.round(sparkGain(5))} s</td><td class="n">${mmss(T3.mean + gainAt(0.7) + sparkGain((spMid / N - spMid93 / N93) * 100) + sparkGain(5))}</td></tr>
<tr><td><b>8:00</b> needs, on top of that, the players past the boss to stay about twice as long</td><td class="n"></td><td class="n">8:00</td></tr>
</table></div>
<p class="note">Model only: it assumes that a player who gets past a fixed hurdle then behaves like today's players who already get past it.
The early part of the curve is fine (73 % at 1 minute). An 8-minute average needs about half the players still playing at 5 minutes (today ${Math.round(100 * T3.at(300))} %) and a third at 8 minutes (today ${Math.round(100 * T3.at(480))} %).
So the work is in minutes 3–15: the first boss, and what comes after it.</p>
</div>

<h2 id="actions">Actions, ranked</h2>
<div class="card act p1"><div class="head"><h3>A · Make the Gunner a first boss that a phone player beats</h3><span class="tag open">biggest single step: about +${Math.round(gainAt(0.7))} s</span></div>
<p class="ev">${pc(gD('mobile').next, gD('mobile').reach)} of phone players beat it. Half of all 8-minute sessions are on it.</p>
<ul>
<li><b>3 bars, not 6</b>, for unit 01 (each torn bar still tightens the volley). Target: a casual player wins in about 60–90 s, on the second or third life.</li>
<li><b>A slam you can read</b>: the slam's body hit is the top killer (${G.boss} sessions). On unit 01, give the marked column a longer warning, make the slam lock earlier, and let a ball under a perch be safe from it.</li>
<li><b>Hittable from the floor and the low perches</b>: let the boss dip into the floor shot's band after every volley (it already sits exposed after a slam). The wall-top perches become a bonus for players who know the wall jump, not the only way to hurt it.</li>
<li><b>A long grounded beat to hit it in</b> after the slam, and no rampage rings on unit 01 (its slam is already a single one).</li>
<li><b>The assist from the first death</b>, not the second: keep the wounds, start with a tank.</li>
<li>Test it with the existing boss bots (tests/volt/bossBot) on the casual and first-timer profiles: the first-timer should win on its second life, not its fourth or fifth.</li>
</ul></div>
<div class="card act p1"><div class="head"><h3>B · Give the players past minute 5 more of what works</h3><span class="tag open">needed for 8:00</span></div>
<p class="ev">Generator Yard keeps ${pc(gy.next, gy.start)}. Threshold, the first stage after the boss, is a 20 000-unit stage built before the four-beat formula, and its attempts run 4–8 minutes.</p>
<ul>
<li>Rebuild stages 5 and 6 on the same four beats as Generator Yard, each with one new idea (Threshold's Volt-floor bridges are a strong one), with no wall, a signpost and its own set piece.</li>
<li>Sample is small today (${reachP('S05')} sessions reached Threshold). After action A it will be more than twice as big, so measure it in the next test before doing a deep rework.</li>
</ul></div>
<div class="card act p2"><div class="head"><h3>C · Spark's middle: fewer stops between the walker and the ledge</h3><span class="tag open">about +${Math.round(sparkGain((spMid / N - spMid93 / N93) * 100))} s</span></div>
<p class="ev">p20→p60 loses ${pc1(spMid, N)} of all sessions (0.9.3: ${pc1(spMid93, N93)}). The walk to the plug is the heaviest tenth.</p>
<ul>
<li>Spread the plug, the tank, the walker, the airship drop and the double-jump sign so that each gets its own screen, or drop one of them (the tank and the drop teach nothing new in Spark).</li>
<li>Bring the plug's storm bolt in earlier (from 14 s to about 6 s): the first shot is the lesson, the wait is not.</li>
<li>On touch, pulse the jump button while the ball pushes against a step it can jump (${pc1(pre.mobile.blocked, pre.mobile.n)} of phone sessions).</li>
</ul></div>
<div class="card act p2"><div class="head"><h3>D · Gap Run: no standing in front of a field</h3><span class="tag open">dead time on minute 2</span></div>
<p class="ev">${pc(gr.fuse1, gr.start)} and ${pc(gr.fuse2, gr.start)} of Gap Run's players waited out the two fields' fuses.</p>
<ul>
<li>After 3 s in front of a field, flash the dash button or key over the ball (as the coach prompt does for the shot), and only then let the fuse run.</li>
<li>Halve the soft field's fuse (it only pushes back: it is the lesson's safe spot, not a test).</li>
</ul></div>
<div class="card act p3"><div class="head"><h3>E · The opening hook and the hand-overs</h3><span class="tag watch">a few points early, +10–20 s</span></div>
<ul>
<li>The Storm Flutter's dive-and-snatch in Spark's first screen, a sky set piece, and the arrival already rolling (see <a href="#hook">ideas</a>).</li>
<li>The clear banner sells the next stage's idea in one picture and rolls into it: about 10 % of every stage's starters leave before 5 % in.</li>
</ul></div>

<h2 id="errors">Errors</h2>
<div class="card">
<p>Nothing from the game itself matters. 0.10.1 logged 670 "Failed to fetch" errors (mostly phones), but all of them come from Poki's own SDK script (<code>poki-sdk-hoist…js</code>), and 639 of them fall in one hour (06:00 UTC, the end of that test): a Poki-side outage, not the build. 0.10.3: 12.
Six frame failures in 0.10.0 (createLinearGradient / createRadialGradient fed a non-finite value), none in 0.10.1 or 0.10.3, and the usual handful of contextlost rows from Poki's SDK.</p>
</div>

<h2 id="gaps">Analytics gaps to close before the next test</h2>
<div class="card"><ul>
<li><b>The boss stages send no fight events.</b> Add <code>boss / S04 / b6…b0</code> (the bars left when a life ends), <code>boss / S04 / try1…try5+</code> (the attempt it was won on), and split <code>death / S04</code> into slam, shock, fan and bomb. Today every projectile death, the boss's included, is sent as "enemy", and "boss" only means the ball touched its body.</li>
<li><b>Progress on a boss stage is x along the arena</b> (no exit), so prog / stuck / death_at on S04 mean "where in the room", not "how far". Send armor share instead (p100 = bars all gone).</li>
<li><code>ymark / y1 / s30</code> carries no stage. Add it as a letter, e.g. <code>ymark_b / y1 / s30</code> for stage 2: a third run of digits (<code>S02</code>) is refused by the SDK.</li>
<li><code>stuckwall</code> mixes the spring net, the field fuse and other helps. Split it: <code>help / S02 / fuse|net|plug</code>.</li>
</ul></div>

<p class="note" style="margin-top:30px">Data: P4D devs-api <code>dbt_p4d_game_events_v2</code> per version and test day, <code>player_fit_tests</code> raw durations, <code>dbt_p4d_game_errors_per_gameplay</code> since 12 Dec. Stage geometry: <code>data/stage-map.txt</code> (each stage built with makeGame and its tenths listed).</p>
</main></body></html>`
writeFileSync(join(root, 'report.html'), html)
console.log('report.html', html.length)
