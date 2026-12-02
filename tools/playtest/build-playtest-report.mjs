#!/usr/bin/env node
// Builds a self-contained, structured HTML report from one tester's playtest.json (schema: see the tester brief in the session notes).
//   node tools/playtest/build-playtest-report.mjs <folder>        e.g. reports/pt-2026-11-19
// Reads  <folder>/playtest.json
// Writes <folder>/report.html (screenshots are linked by file name from the same folder, so keep them together)
//        <folder>/ranked.json  (the findings with their stable P-ids, most severe first: roadmap.md uses the same ids)
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'

const dir = resolve(process.argv[2] ?? 'reports/pt-2026-11-19')
const d = JSON.parse(readFileSync(join(dir, 'playtest.json'), 'utf8'))
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const SEV = ['blocker', 'major', 'minor', 'polish']
const rank = (s) => (SEV.indexOf(s) < 0 ? 9 : SEV.indexOf(s))

// stable ids: severity first, then the tester's own order
const findings = [...(d.findings ?? [])]
  .map((f, i) => ({ f, i }))
  .sort((a, b) => rank(a.f.severity) - rank(b.f.severity) || a.i - b.i)
  .map(({ f }, n) => ({ ...f, pid: `P-${n + 1}` }))
writeFileSync(join(dir, 'ranked.json'), JSON.stringify(findings, null, 1) + '\n')

const shotHref = (name) => {
  const m = String(name ?? '').match(/[\w.-]+\.png/)
  return m && existsSync(join(dir, m[0])) ? m[0] : null
}
const scoreCol = (v) => (v >= 8 ? 'var(--ok)' : v >= 6 ? 'var(--acc)' : v >= 4 ? 'var(--warn)' : 'var(--bad)')
const meter = (v) => `<div class="meter" role="img" aria-label="${v} of 10"><i style="width:${Math.max(0, Math.min(10, v)) * 10}%;background:${scoreCol(v)}"></i></div>`

const SC = [['funFactor', 'Fun factor'], ['guidance', 'Guidance'], ['controls', 'Controls'], ['visualsAndJuice', 'Visuals and juice'], ['firstMinute', 'First minute'], ['overallSmashHitReadiness', 'Smash-hit readiness']]
const scores = SC.filter(([k]) => d.scores?.[k]).map(([k, label]) => {
  const s = d.scores[k]
  return `<div class="card score"><div class="lab">${label}</div><b style="color:${scoreCol(s.score)}">${s.score}<small>/10</small></b>${meter(s.score)}<p>${esc(s.why)}</p></div>`
}).join('')

// optional: how the game progressed since the last report (the key first-minute times, and the ten score lines with their previous values)
const keyTimes = (d.keyTimes ?? []).map((k) => `<tr><td><b>${esc(k.metric)}</b></td><td>${esc(k.before)}</td><td><b>${esc(k.now)}</b></td><td class="n">${esc(k.note ?? '')}</td></tr>`).join('')
const extra = (d.scoresExtra ?? []).map((x) => {
  const dlt = typeof x.before === 'number' ? Math.round((x.score - x.before) * 10) / 10 : null
  const dc = dlt === null ? 'var(--mut)' : dlt > 0 ? 'var(--ok)' : dlt < 0 ? 'var(--bad)' : 'var(--mut)'
  return `<div class="card score"><div class="lab">${esc(x.label)}</div><b style="color:${scoreCol(x.score)}">${x.score}<small>/10</small> ${dlt === null ? '' : `<small style="color:${dc}">${dlt > 0 ? '+' : ''}${dlt} vs ${x.before}</small>`}</b>${meter(x.score)}<p>${esc(x.why)}</p></div>`
}).join('')

// optional: "what changed since the last pass" (changedSince: { title, intro, items: [{ label, text }] })
const cs = d.changedSince
const changed = cs ? `<h2>${esc(cs.title ?? 'What changed since the last pass')}</h2>${cs.intro ? `<p class="n">${esc(cs.intro)}</p>` : ''}<div class="grid">${(cs.items ?? []).map((x) => `<div class="card"><div class="lab">${esc(x.label)}</div><p>${esc(x.text)}</p></div>`).join('')}</div>` : ''

const PL = [['poki', 'Poki'], ['crazygames', 'CrazyGames'], ['youtubePlayables', 'YouTube Playables']]
const platforms = PL.filter(([k]) => d.platforms?.[k]).map(([k, label]) => {
  const p = d.platforms[k]
  return `<div class="card plat"><div class="lab">${label}</div><b style="color:${scoreCol(p.readiness)}">${p.readiness}<small>/10 ready</small></b>${meter(p.readiness)}<p>${esc(p.verdict)}</p>${(p.blockers ?? []).length ? `<ul class="bl">${p.blockers.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}</div>`
}).join('')

const nf = d.newFeatures ?? {}
const NF = [['round1Faith', 'Round 1: both sides get +1 faith'], ['castSkipBanner', '"Not enough faith to cast" banner'], ['wondersCard', '"Your wonders" card (phone ? sheet, desktop side panel)']]
const features = Array.isArray(nf) ? nf.map((x) => `<div class="card"><div class="lab">${esc(x.label)}</div><p>${esc(x.text)}</p></div>`).join('') : NF.filter(([k]) => nf[k]).map(([k, label]) => `<div class="card"><div class="lab">${label}</div><p>${esc(nf[k])}</p></div>`).join('')

const FEEL = { fun: 'var(--ok)', neutral: 'var(--mut)', confused: 'var(--warn)', bored: 'var(--warn)', frustrated: 'var(--bad)' }
const timeline = (d.timeline ?? []).map((t) => {
  const h = shotHref(t.shot)
  return `<li><span class="dot" style="background:${FEEL[t.feeling] ?? 'var(--mut)'}"></span><b>${esc(t.t)}</b> <span class="b">${esc(t.feeling)}</span> ${esc(t.what)}${h ? ` <a href="${h}" target="_blank" rel="noopener">shot</a>` : ''}</li>`
}).join('')

const cats = [...new Set(findings.map((f) => f.category))]
const count = (s) => findings.filter((f) => f.severity === s).length
const rows = findings.map((f) => {
  const h = shotHref(f.evidence)
  return `<tr data-sev="${esc(f.severity)}" data-cat="${esc(f.category)}" data-pl="${esc((f.platforms ?? []).join(' '))}">
<td><b>${f.pid}</b></td><td><span class="b s-${esc(f.severity)}">${esc(f.severity)}</span></td><td>${esc(f.category)}</td>
<td><b>${esc(f.title)}</b><div class="n">${esc(f.what)}</div>${f.check ? `<div class="chk"><b>Checked:</b> ${esc(f.check)}</div>` : ''}</td><td>${esc(f.why)}</td><td>${esc(f.suggestion)}</td>
<td class="n">${(f.platforms ?? []).map(esc).join(', ')}</td><td class="n">${h ? `<a href="${h}" target="_blank" rel="noopener"><img src="${h}" alt="${esc(f.title)}" loading="lazy"></a>` : esc(f.evidence ?? '')}</td></tr>`
}).join('')

const shots = [...new Set([...(d.timeline ?? []).map((t) => shotHref(t.shot)), ...findings.map((f) => shotHref(f.evidence))].filter(Boolean))]
const gallery = shots.map((s) => `<a href="${s}" target="_blank" rel="noopener"><img src="${s}" alt="${esc(s)}" loading="lazy"><span>${esc(s)}</span></a>`).join('')
const t = d.tester ?? {}

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Volt Ball playtest</title>
<style>
:root{--bg:#f6f4ef;--card:#fff;--ink:#1d1b16;--mut:#6b675c;--line:#d9d4c6;--acc:#2f6fed;--ok:#1b8a4b;--warn:#b86e00;--bad:#c23b2e}
@media (prefers-color-scheme:dark){:root{--bg:#14161b;--card:#1d2027;--ink:#ecebe6;--mut:#9a9a92;--line:#33363f;--acc:#7aa2ff;--ok:#4cc380;--warn:#e0a63a;--bad:#ef6f62}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 system-ui,Segoe UI,sans-serif;padding:16px}
main{max-width:1240px;margin:0 auto}h1{font-size:26px;margin:8px 0 4px}h2{font-size:18px;margin:30px 0 10px}p{margin:.3em 0}
.n{color:var(--mut);font-size:13px}.grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(250px,1fr))}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px}.lab{font-size:12px;letter-spacing:.05em;text-transform:uppercase;color:var(--mut);font-weight:600}
.score b,.plat b{font-size:34px;line-height:1.15;display:block}.score small,.plat small{font-size:14px;color:var(--mut);font-weight:500}
.meter{height:8px;background:var(--line);border-radius:4px;overflow:hidden;margin:6px 0 8px}.meter i{display:block;height:100%}
.bl{margin:6px 0 0;padding-left:18px;color:var(--bad);font-size:13px}
.b{padding:1px 8px;border-radius:99px;font-size:12px;border:1px solid var(--line);white-space:nowrap}.s-blocker{color:var(--bad);border-color:var(--bad)}.s-major{color:var(--warn);border-color:var(--warn)}.s-minor{color:var(--acc);border-color:var(--acc)}
.kpis{display:flex;gap:10px;flex-wrap:wrap;margin:10px 0}.kpis .card{padding:10px 14px}.kpis b{font-size:24px;display:block}
ul.tl{list-style:none;margin:0;padding:0;border-left:2px solid var(--line)}ul.tl li{position:relative;padding:5px 0 5px 18px}.dot{position:absolute;left:-6px;top:11px;width:10px;height:10px;border-radius:50%}
.filters{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}.filters button{border:1px solid var(--line);background:var(--card);color:var(--ink);padding:6px 12px;border-radius:99px;cursor:pointer;min-height:36px;font:inherit;font-size:13px}.filters button.on{background:var(--acc);color:#fff;border-color:var(--acc)}
.scroll{overflow-x:auto}table{width:100%;border-collapse:collapse;background:var(--card);border:1px solid var(--line);font-size:13px}th,td{padding:8px 9px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}th{background:var(--bg);position:sticky;top:0}
td img{width:96px;border-radius:6px;border:1px solid var(--line);display:block}
.gal{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}.gal a{color:var(--mut);font-size:11px;text-decoration:none;word-break:break-all}.gal img{width:100%;border-radius:8px;border:1px solid var(--line);display:block;margin-bottom:3px}
td .chk{margin-top:6px;padding:6px 8px;border-left:3px solid var(--ok);background:var(--bg);font-size:12px}ul.pr{margin:0;padding-left:18px}ul.pr li{margin:4px 0}a{color:var(--acc)}
</style></head><body><main>
<h1>Volt Ball: playtest report</h1>
<p class="n">${esc(t.model)} at ${esc(t.effort)} effort, ${t.blind ? 'blind' : 'not blind (read the docs first)'}. ${esc(t.minutesPlayed)} min, ${esc(t.duelsPlayed)}, reached: ${esc(t.reached)}. Devices: ${(t.devices ?? []).map(esc).join(', ')}.</p>
<div class="kpis"><div class="card"><b>${findings.length}</b><span class="n">findings</span></div><div class="card"><b style="color:var(--bad)">${count('blocker')}</b><span class="n">blockers</span></div><div class="card"><b style="color:var(--warn)">${count('major')}</b><span class="n">major</span></div><div class="card"><b>${esc(d.estimatedRealMinutes)}</b><span class="n">min a real player would stay (tester's estimate)</span></div></div>
${changed}
<h2>Scores</h2><div class="grid">${scores}</div>
${keyTimes ? `<h2>How the first minute progressed</h2><div class="scroll"><table><tr><th>metric</th><th>last report</th><th>now</th><th>note</th></tr>${keyTimes}</table></div>` : ''}
${extra ? `<h2>Score lines against the last report</h2><div class="grid">${extra}</div>` : ''}
<h2>Portal readiness</h2><div class="grid">${platforms}</div>
<h2>${esc(d.newFeaturesTitle ?? 'The three new things')}</h2><div class="grid">${features}</div>
<h2>Would quit at</h2><div class="card"><p>${esc(d.wouldQuitAt)}</p></div>
<h2>Session timeline</h2><div class="card"><ul class="tl">${timeline}</ul></div>
<h2>Findings</h2><p class="n">Ranked by severity, then in the tester's order.</p>
<div class="filters" id="f">${['all', ...SEV, ...cats].map((x) => `<button data-f="${esc(x)}" class="${x === 'all' ? 'on' : ''}">${esc(x)}</button>`).join('')}</div>
<div class="scroll"><table id="t"><tr><th>ID</th><th>severity</th><th>category</th><th>finding</th><th>why it matters</th><th>suggested fix</th><th>portals</th><th>evidence</th></tr>${rows}</table></div>
<h2>What already feels great</h2><div class="card"><ul class="pr">${(d.praise ?? []).map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>
<h2>Limits of this evidence</h2><div class="card"><ul class="pr">${(d.harnessLimits ?? []).map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>
<h2>Screenshots</h2><div class="gal">${gallery}</div>
<script>
document.getElementById('f').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;var v=b.dataset.f;document.querySelectorAll('#f button').forEach(function(x){x.classList.toggle('on',x===b)});document.querySelectorAll('#t tr[data-sev]').forEach(function(r){r.style.display=(v==='all'||r.dataset.sev===v||r.dataset.cat===v)?'':'none'})})
</script></main></body></html>`
writeFileSync(join(dir, 'report.html'), html)
console.log('wrote', join(dir, 'report.html'), findings.length, 'findings')
