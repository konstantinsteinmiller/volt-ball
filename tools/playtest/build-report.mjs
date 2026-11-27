#!/usr/bin/env node
// Builds playtests/report.html (self-contained, no network) from playtests/findings.json.
//   node tools/playtest/build-report.mjs
import { readFileSync, writeFileSync } from 'node:fs'
const d = JSON.parse(readFileSync('playtests/findings.json', 'utf8'))
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const SEV = ['blocker', 'major', 'minor', 'polish']
const ST = ['fixed', 'open', 'by-design']
const count = (f) => f.reduce((m, x) => ((m[x.status] = (m[x.status] || 0) + 1), m), {})
const iters = d.iterations
const avg = (it, k) => { const v = it.testers.map((t) => t.scores?.[k] ?? (k === 'overall' ? null : null)).filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null }
const est = iters.map((it) => it.testers.reduce((a, t) => a + (t.estMinutes || 0), 0) / it.testers.length)
const overall = iters.map((it) => avg(it, 'overall'))
const d1 = iters.map((it) => avg(it, 'd1'))

const W = 460, H = 180, P = 34
const line = (series, max, color) => {
  const pts = series.map((v, i) => (v == null ? null : [P + (i * (W - 2 * P)) / Math.max(1, series.length - 1), H - P - (v / max) * (H - 2 * P)]))
  const ok = pts.filter(Boolean)
  return `<polyline fill="none" stroke="${color}" stroke-width="3" points="${ok.map((p) => p.join(',')).join(' ')}"/>` + ok.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="${color}"/>`).join('')
}
const chart = (title, max, sets) => `<figure><figcaption>${esc(title)}</figcaption><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">
<line x1="${P}" y1="${H - P}" x2="${W - P}" y2="${H - P}" stroke="var(--line)"/><line x1="${P}" y1="${P}" x2="${P}" y2="${H - P}" stroke="var(--line)"/>
${iters.map((it, i) => `<text x="${P + (i * (W - 2 * P)) / Math.max(1, iters.length - 1)}" y="${H - 12}" text-anchor="middle" fill="var(--mut)" font-size="11">iter ${it.n}</text>`).join('')}
<text x="6" y="${P + 4}" fill="var(--mut)" font-size="11">${max}</text><text x="6" y="${H - P}" fill="var(--mut)" font-size="11">0</text>
${sets.map(([s, c]) => line(s, max, c)).join('')}</svg><div class="leg">${sets.map(([s, c, n]) => `<span><i style="background:${c}"></i>${esc(n)}</span>`).join('')}</div></figure>`

const perIter = iters.map((it) => {
  const f = d.findings.filter((x) => x.iter === it.n)
  const c = count(f)
  return `<tr><td>iter ${it.n}</td><td>${it.testers.length}</td><td>${f.length}</td><td>${c.fixed || 0}</td><td>${c.open || 0}</td><td>${c['by-design'] || 0}</td></tr>`
}).join('')

const total = count(d.findings)
const rows = d.findings.map((f) => `<tr data-sev="${esc(f.sev)}" data-st="${esc(f.status)}" data-cat="${esc(f.cat)}" data-it="${f.iter}"><td>${esc(f.id)}</td><td>${f.iter}</td><td><span class="b s-${esc(f.sev)}">${esc(f.sev)}</span></td><td>${esc(f.cat)}</td><td>${esc(f.title)}</td><td><span class="b t-${esc(f.status)}">${esc(f.status)}</span></td><td>${esc(f.note)}</td><td class="src">${esc(f.src)}${f.ev ? `<br><i>${esc(f.ev)}</i>` : ''}</td></tr>`).join('')
const testers = iters.flatMap((it) => it.testers.map((t) => `<tr><td>${esc(t.id)}</td><td>${esc(t.persona)}${t.quit ? `<br><span class="src">would quit: ${esc(t.quit)}</span>` : ''}</td><td>${t.minutes ?? ''}</td><td>${t.areaReached ?? ''}</td><td>${t.scores?.overall ?? ''}</td><td>${t.scores?.d1 ?? ''}</td><td>${t.estMinutes ?? ''}</td></tr>`)).join('')
const cats = Object.entries(d.findings.reduce((m, f) => ((m[f.cat] = (m[f.cat] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1])
const maxCat = Math.max(...cats.map((c) => c[1]))


// ── round 6 (optional block): real Poki recordings, answers, sound mix, sim, ladder ───────────────────────────────────────────────────
const r6 = d.round6
const mmss = (x) => Math.floor(x / 60) + ':' + String(Math.round(x % 60)).padStart(2, '0')
const medianOf = (a) => { const v = [...a].sort((x, y) => x - y), m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2 }
const r6it = iters.find((i) => i.n === 6)
const pokiChart = () => {
  const sec = [...r6.poki.seconds].sort((a, b) => a - b), n = sec.length, w = 760, h = 250, l = 40, b = 34, t = 16, max = 240
  const bw = (w - l - 10) / n, y = (v) => h - b - (v / max) * (h - b - t)
  const col = (v) => (v < 40 ? 'var(--bad)' : v < 120 ? 'var(--warn)' : v < 180 ? 'var(--acc)' : 'var(--ok)')
  const med = medianOf(sec)
  return '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Poki playtest recording durations">'
    + [0, 60, 120, 180, 240].map((v) => '<line x1="' + l + '" x2="' + (w - 6) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="var(--line)"/><text x="4" y="' + (y(v) + 4) + '" fill="var(--mut)" font-size="11">' + mmss(v) + '</text>').join('')
    + '<line x1="' + l + '" x2="' + (w - 6) + '" y1="' + y(180) + '" y2="' + y(180) + '" stroke="var(--ok)" stroke-dasharray="5 4" stroke-width="2"/><text x="' + (l + 6) + '" y="' + (y(180) - 5) + '" text-anchor="start" fill="var(--ok)" font-size="11">3 min: the fit-test line</text>'
    + sec.map((v, i) => '<rect x="' + (l + i * bw + 2) + '" y="' + y(v) + '" width="' + (bw - 4) + '" height="' + (h - b - y(v)) + '" rx="3" fill="' + col(v) + '"/><text x="' + (l + i * bw + bw / 2) + '" y="' + (y(v) - 4) + '" text-anchor="middle" fill="var(--mut)" font-size="10">' + mmss(v) + '</text>').join('')
    + '<line x1="' + l + '" x2="' + (w - 6) + '" y1="' + y(med) + '" y2="' + y(med) + '" stroke="var(--ink)" stroke-dasharray="2 3"/><text x="' + (l + 6) + '" y="' + (y(med) - 5) + '" fill="var(--ink)" font-size="11">median ' + mmss(med) + '</text>'
    + '<text x="' + (w / 2) + '" y="' + (h - 8) + '" text-anchor="middle" fill="var(--mut)" font-size="11">18 finished sessions, shortest to longest</text></svg>'
}
const heat = (c) => (c == null ? '<td class="hn">-</td>' : '<td class="h' + (c[1] <= 0.5 ? 0 : c[1] <= 1.5 ? 1 : 2) + '"><b>' + c[0] + '%</b><br><span>' + c[1].toFixed(1) + ' tries</span></td>')
const SC = [['first60s', 'first 60 s'], ['controls', 'controls'], ['scene', 'scene'], ['sound', 'sound'], ['levels', 'levels'], ['pull', 'pull to continue']]
const r6html = r6 ? ('<h2>Round 6 at a glance: why do players leave in the first 1 - 2 minutes?</h2>'
  + '<div class="card hero"><div class="grid2"><div><p class="big"><b>' + mmss(medianOf(r6.poki.seconds)) + '</b> median stay of real Poki players</p><p class="n">' + esc(r6.poki.source) + '. ' + esc(r6.poki.fit) + '. 5 of 18 were gone inside 40 s; 1 of 18 stayed past 3 min.</p>'
  + '<p class="big"><b>' + (r6it.testers.reduce((a, x) => a + x.estMinutes, 0) / r6it.testers.length).toFixed(1) + ' min</b> the five AI testers estimated they would play</p><p class="n">The testers are about ten times more patient than the people the game has to hold. They show what is thin; they cannot show why someone leaves at 0:16. The recordings can.</p></div><figure>' + pokiChart() + '<div class="leg"><span><i style="background:var(--bad)"></i>under 40 s</span><span><i style="background:var(--warn)"></i>40 s - 2 min</span><span><i style="background:var(--acc)"></i>2 - 3 min</span><span><i style="background:var(--ok)"></i>over 3 min</span></div></figure></div></div>'
  + '<h3 class="sub">The five questions</h3><div class="grid">' + r6.questions.map((q) => '<div class="card"><b>' + esc(q[0]) + '</b><p class="n" style="color:var(--ink)">' + esc(q[1]) + '</p></div>').join('') + '</div>'
  + '<h3 class="sub">Round 6 testers (3 blind, 2 who knew the controls)</h3><div class="scroll"><table><tr><th>tester</th><th>knew controls</th><th>device</th><th>area</th>' + SC.map((x) => '<th>' + x[1] + '</th>').join('') + '<th>overall</th><th>own estimate</th></tr>'
  + r6it.testers.map((x) => '<tr><td>' + esc(x.persona) + '<br><span class="src">would quit: ' + esc(x.quit) + '</span></td><td>' + (x.knows ? '<span class="b t-fixed">yes</span>' : '<span class="b">blind</span>') + '</td><td>' + esc(x.device) + '</td><td>' + x.areaReached + '</td>' + SC.map((k) => '<td>' + x.scores6[k[0]] + '</td>').join('') + '<td><b>' + x.scores.overall + '</b></td><td>' + x.estMinutes + ' min</td></tr>').join('') + '</table></div>'
  + '<h3 class="sub">Sound mix: what the player hears relative to the merge pop</h3><div class="card"><p class="n">Output amplitude = sample peak x the game\'s volume ratio (<code>playSound</code>); the user volume is common to all. The testers could not hear, so this is measured from the audio log and the code, not by ear. Peak, not loudness: a short pop reads quieter than the number suggests, but the order is the finding.</p>'
  + r6.sound.map((x) => '<div class="snd"><span>' + esc(x.name) + '</span><div class="bar" style="width:' + Math.max(1.5, (x.db / 22) * 100) + '%"></div><b>+' + x.db.toFixed(1) + ' dB</b></div>').join('') + '</div>'
  + '<h3 class="sub">Difficulty at a person\'s tempo against a tester\'s</h3><div class="card"><p class="n">' + esc(r6.sim.note) + ' A tester shoots every 10 - 25 s while the enemy line runs in real time, so the loss wall the testers hit at levels 4 - 5 is mostly tempo; levels 6, 8 and 12 are hard for a person too.</p><div class="scroll"><table class="heat"><tr><th>bot</th>' + r6.sim.areas.map((a) => '<th>L' + a + '</th>').join('') + '</tr>' + r6.sim.rows.map((rw) => '<tr><td>' + esc(rw[0]) + '</td>' + rw[1].map(heat).join('') + '</tr>').join('') + '</table></div><div class="leg"><span><i style="background:var(--ok)"></i>0.5 retries or fewer</span><span><i style="background:var(--warn)"></i>up to 1.5</span><span><i style="background:var(--bad)"></i>more</span></div></div>'
  + '<h3 class="sub">The fix: six rules and a fixed hook ladder (data, not randomness)</h3><div class="grid2"><div class="card"><b>Six rules</b><ol>' + r6.rules.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ol></div><div class="card"><b>Order of work</b><ol>' + r6.order.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ol></div></div>'
  + '<div class="scroll"><table><tr><th>level</th><th>new thing, visible within 5 s</th><th>reward on clear</th><th>unlock / teaser</th></tr>' + r6.ladder.map((x) => '<tr><td><b>' + esc(x[0]) + '</b></td><td>' + esc(x[1]) + '</td><td>' + esc(x[2]) + '</td><td>' + esc(x[3]) + '</td></tr>').join('') + '</table></div>'
  + '<p class="n">The ' + d.findings.filter((f) => f.iter === 6).length + ' distinct round-6 findings (62 rows in the five tester reports, merged where several testers saw the same thing) are in the table at the bottom: press <b>iter6</b> to filter. Each carries how it was established (tester-observed, measured or suspected).</p>') : ''

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Volt Ball playtest report</title>
<style>
:root{--bg:#f6f4ef;--card:#fff;--ink:#1d1b16;--mut:#6b675c;--line:#d9d4c6;--acc:#2f6fed;--ok:#1b8a4b;--warn:#c47a00;--bad:#c23b2e}
@media (prefers-color-scheme:dark){:root{--bg:#14161b;--card:#1d2027;--ink:#ecebe6;--mut:#9a9a92;--line:#33363f;--acc:#7aa2ff;--ok:#4cc380;--warn:#e0a63a;--bad:#ef6f62}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 system-ui,Segoe UI,sans-serif;padding:16px}
main{max-width:1180px;margin:0 auto}h1{font-size:26px;margin:8px 0}h2{font-size:18px;margin:28px 0 10px}
.grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(210px,1fr))}.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px}
.kpi b{font-size:30px;display:block}.kpi span{color:var(--mut)}figure{margin:0;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px}figcaption{font-weight:600;margin-bottom:6px}
svg{width:100%;height:auto}.leg{display:flex;gap:14px;font-size:12px;color:var(--mut)}.leg i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px}
table{width:100%;border-collapse:collapse;background:var(--card);border:1px solid var(--line);border-radius:12px;overflow:hidden;font-size:13px}th,td{padding:7px 9px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}th{background:color-mix(in srgb,var(--line) 40%,var(--card))}
.b{padding:1px 8px;border-radius:99px;font-size:12px;border:1px solid var(--line);white-space:nowrap}.s-blocker{color:var(--bad);border-color:var(--bad)}.s-major{color:var(--warn);border-color:var(--warn)}.t-fixed{color:var(--ok);border-color:var(--ok)}.t-open{color:var(--bad);border-color:var(--bad)}
.src{color:var(--mut);font-size:12px}.bar{height:10px;background:var(--acc);border-radius:5px}.cat{display:grid;grid-template-columns:110px 1fr 28px;gap:8px;align-items:center;margin:4px 0}
.filters{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}.filters button{border:1px solid var(--line);background:var(--card);color:var(--ink);padding:6px 12px;border-radius:99px;cursor:pointer;min-height:36px}.filters button.on{background:var(--acc);color:#fff}
.scroll{overflow-x:auto}.chg{margin-bottom:10px}.chg h3{margin:0 0 6px;font-size:15px}.chg ul{margin:0;padding-left:18px}.chg li{margin:5px 0}p.n{color:var(--mut);font-size:13px}
.hero{padding:18px}.grid2{display:grid;gap:16px;grid-template-columns:minmax(220px,1fr) minmax(300px,1.6fr);align-items:start}@media (max-width:820px){.grid2{grid-template-columns:1fr}}
.big{font-size:15px;margin:0 0 2px}.big b{font-size:34px;line-height:1.1;margin-right:6px}h3.sub{font-size:15px;margin:22px 0 8px;color:var(--mut);text-transform:uppercase;letter-spacing:.04em}
.snd{display:grid;grid-template-columns:minmax(150px,230px) 1fr 74px;gap:8px;align-items:center;margin:5px 0;font-size:13px}.snd b{text-align:right}
table.heat td{text-align:center;line-height:1.25}table.heat td span{font-size:11px;color:var(--mut)}table.heat td.h0{background:color-mix(in srgb,var(--ok) 26%,transparent)}table.heat td.h1{background:color-mix(in srgb,var(--warn) 30%,transparent)}table.heat td.h2{background:color-mix(in srgb,var(--bad) 30%,transparent)}table.heat td.hn{color:var(--mut)}
code{font-size:12px;background:var(--bg);padding:1px 5px;border-radius:4px}
</style></head><body><main>
<h1>Volt Ball: playtest report</h1>
<p class="n">${iters.length} rounds, ${iters.reduce((a, it) => a + it.testers.length, 0)} Sonnet tester sessions (rounds 1-5 blind; round 6: three blind and two who knew the controls), driven through a private headless Chrome. Scores and minute estimates are the testers' own judgements (AI measurement); they are recorded here, not "fixed". Concrete defects were fixed between iterations and are marked <b>fixed</b>. Generated ${new Date().toISOString().slice(0, 10)} from playtests/findings.json.</p>
<div class="grid">
<div class="card kpi"><b>${d.findings.length}</b><span>distinct findings</span></div>
<div class="card kpi"><b style="color:var(--ok)">${total.fixed || 0}</b><span>fixed between iterations</span></div>
<div class="card kpi"><b style="color:var(--bad)">${total.open || 0}</b><span>open (see retention-roadmap.md)</span></div>
<div class="card kpi"><b>${(est.at(-1) ?? 0).toFixed(1)} min</b><span>testers' estimated real play time, last iteration (first: ${est[0].toFixed(1)})</span></div>
${r6 ? `<div class="card kpi"><b style="color:var(--bad)">${mmss(medianOf(r6.poki.seconds))}</b><span>median stay of real Poki players on 0.3.5 (n=18); the testers guessed ${(est.at(-1) ?? 0).toFixed(1)} min</span></div>` : ''}
</div>
${r6html}<h2>What changed between the iterations</h2>
${(d.changes || []).map((c) => `<div class="card chg"><h3>After iteration ${c.after} <span class="n">(before iteration ${c.after + 1})</span></h3><ul>${c.items.map((i) => `<li><b>${esc(i[0])}</b> <span class="b t-fixed">${esc(i[2])}</span><br><span class="n">${esc(i[1])}</span></li>`).join('')}</ul></div>`).join('')}
<h2>Trend (tester-estimated)</h2>
<div class="grid">${chart('Overall score (1-10)', 10, [[overall, 'var(--acc)', 'overall'], [d1, 'var(--warn)', 'D1 intent']])}${chart('Estimated minutes a real player would stay', Math.ceil(Math.max(...est, 10) / 5) * 5, [[est, 'var(--ok)', 'minutes']])}</div>
<h2>Method</h2><div class="card"><p>Rounds 1-5: 3 blind Sonnet testers each (15 sessions); round 6: 5 testers at medium effort (3 blind, 2 who knew the controls), with an audio probe that logs every sound the game starts. 25 wall-clock minutes each from round 2. Testers could not read the source and played through screenshots, taps and drags. Personas and devices changed each round (phone, tablet, 1366x768 laptop, 1920x1080 desktop; EN DE ES FR JA PT-BR IT AR; CPU throttle 2-4x). Concrete, reproducible defects were fixed between rounds; tester scores, minute estimates and D1 intent are AI judgements and are recorded, not fixed. Where two reports disagreed it was measured (modal pause: pixel comparison).</p></div>
<h2>Quit reasons that survived five rounds</h2><div class="card"><ol><li><b>First loss in areas 3-6</b>: whole table resets, same board and wave, the card does not say what to change ("Enemies left: 73").</li><li><b>Rewards too far apart</b>: boss, wheel, spoils, tier 7+ not reached by most testers in 25 min.</li><li><b>Unpredictable shots</b>: no landing marker, units stop short of holes, short pulls get no answer.</li><li><b>No visible reason to return</b>: egg, streak, rank unexplained; welcome-back fires on plain reloads.</li><li><b>Desktop and low-end</b>: 600 px strip in a 1920 px window; 5-17 fps under 4x CPU throttle.</li></ol></div>
<h2>Findings per iteration</h2>
<div class="scroll"><table><tr><th>iteration</th><th>testers</th><th>new findings</th><th>fixed</th><th>open</th><th>by design</th></tr>${perIter}</table></div>
<h2>By category</h2><div class="card">${cats.map(([c, n]) => `<div class="cat"><span>${esc(c)}</span><div class="bar" style="width:${(n / maxCat) * 100}%"></div><b>${n}</b></div>`).join('')}</div>
<h2>Testers</h2><div class="scroll"><table><tr><th>id</th><th>persona</th><th>min</th><th>area</th><th>overall</th><th>D1 intent</th><th>est. real min</th></tr>${testers}</table></div>
<h2>All findings</h2>
<div class="filters" id="f">${['all', 'iter6', ...ST, ...SEV, ...cats.map((c) => c[0])].map((x) => `<button data-f="${x}" class="${x === 'all' ? 'on' : ''}">${x}</button>`).join('')}</div>
<div class="scroll"><table id="t"><tr><th>ID</th><th>iter</th><th>severity</th><th>category</th><th>finding</th><th>status</th><th>note / fix</th><th>evidence</th></tr>${rows}</table></div>
<h2>Limits of this evidence</h2><div class="card"><ul><li>Tool-call latency of seconds per action: testers play slower and worse than people, loss counts are inflated.</li><li>No ears and no real touch: round 6 judged sound from the audio log and the game's gains, not by listening. No real-device frame pacing; sharpness probe run on a few shots only.</li><li>Round 6: the testers are about ten times more patient than real Poki players (estimates 3 - 18 min against a recorded median of about 1 min). Treat their findings as "what is thin", not "why people leave".</li><li>Round 6: tester tempo (a shot every 10 - 25 s) inflates losses at levels 4 - 5; the balance sim at a person's tempo does not show that wall.</li><li>Persona mix differs per round, so score and minute averages are not a before/after trend.</li><li>One reported reload regression (F62) did not reproduce in direct tests.</li></ul></div>
<p class="n">Evidence ids refer to screenshots and reports under playtests/iter-N/.</p>
<script>
document.getElementById('f').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;var v=b.dataset.f;document.querySelectorAll('#f button').forEach(function(x){x.classList.toggle('on',x===b)});document.querySelectorAll('#t tr[data-sev]').forEach(function(r){r.style.display=(v==='all'||r.dataset.sev===v||r.dataset.st===v||r.dataset.cat===v||('iter'+r.dataset.it)===v)?'':'none'})})
</script></main></body></html>`
writeFileSync('playtests/report.html', html)
console.log('wrote playtests/report.html', d.findings.length, 'findings')
