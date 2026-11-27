/**
 * Builds art-styles/report/index.html (the Artifact page) from the painted sheets.
 *   node art-styles/tools/build-report.mjs
 * Reads art-styles/web/*.webp (compress.mjs), art-styles/report/data.json (verdicts, gaps, notes).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { SHEETS, STYLES } from './styles.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const art = resolve(here, '..')
const web = join(art, 'web')
mkdirSync(join(art, 'report'), { recursive: true })
const data = existsSync(join(art, 'report', 'data.json')) ? JSON.parse(readFileSync(join(art, 'report', 'data.json'), 'utf8')) : {}
const have = (key) => existsSync(join(web, `${key}.webp`))
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')

const SHEET_ORDER = ['player', 'enemies', 'bosses-a', 'bosses-b', 'tiles', 'fx', 'ui', 'bg', 'cover']
const sheet = (id) => SHEETS.find((s) => s.id === id)

const COVERS = ['A', 'B', 'C']
const figure = (key, title, note = '') => have(key)
  ? `<figure class="sheet${/-(bg|cover)$/.test(key) ? ' scene' : ''}"><button class="zoom" data-src="img/${key}.webp" aria-label="Enlarge ${esc(title)}"><img loading="lazy" src="img/${key}.webp" alt="${esc(title)}"></button><figcaption><b>${esc(title)}</b>${note ? ` <span>${esc(note)}</span>` : ''}</figcaption></figure>`
  : `<figure class="sheet missing"><div class="gap">Not painted: ${esc(title)}</div></figure>`

const swatches = (p) => p.map(([hex, name]) => `<li><i style="background:${hex}"></i><b>${hex}</b><span>${esc(name)}</span></li>`).join('')

const styleSection = (k) => {
  const st = STYLES[k]
  const d = data.styles?.[k] ?? {}
  return `
<section class="style" id="style-${k.toLowerCase()}">
  <header class="style-head">
    <span class="badge">Style ${k}</span>
    <h2>${esc(st.name)}</h2>
    <p class="tag">${esc(st.tag)}</p>
  </header>
  <div class="pitch">
    <p>${d.pitch ?? ''}</p>
    <ul class="traits">${(d.traits ?? []).map(([a, b]) => `<li><b>${esc(a)}</b>${esc(b)}</li>`).join('')}</ul>
  </div>
  <ul class="swatches">${swatches(st.palette)}</ul>
  ${SHEET_ORDER.filter((id) => id !== 'cover').map((id) => figure(`${k}-${id}`, `${st.name}: ${sheet(id).title}`)).join('\n')}
  ${figure(`${k}-cover`, `${st.name}: Cover 16:9`, d.coverNote ?? '')}
</section>`
}

const cmpRows = [
  ['Player: Volt states', 'cmp-player'],
  ['Enemy: tank and walker', 'cmp-enemy'],
  ['Boss: Gunner, intact and cracked', 'cmp-boss'],
  ['Tiles: ground, platform, wall, moving platform, door', 'cmp-tiles'],
  ['Cover 16:9', 'cmp-cover']
]
const cmpGrid = `
<div class="cmp" role="table" aria-label="Same element across the three styles">
  <div class="cmp-h" role="row"><span></span>${['A', 'B', 'C'].map((k) => `<span role="columnheader">${esc(STYLES[k].name)}</span>`).join('')}</div>
  ${cmpRows.map(([label, pre]) => `
  <div class="cmp-r" role="row"><span class="cmp-l" role="rowheader">${esc(label)}</span>${['A', 'B', 'C'].map((k) => {
    const key = `${pre}-${k}`
    return have(key) ? `<button class="zoom" data-src="img/${key}.webp" aria-label="${esc(label)}, ${esc(STYLES[k].name)}"><img loading="lazy" src="img/${key}.webp" alt="${esc(label)} in ${esc(STYLES[k].name)}"></button>` : `<span class="gap">n/a</span>`
  }).join('')}</div>`).join('')}
</div>`

const COVERAGE = [
  ['Player: idle, run, jump, wall-slide, dash, charging, firing, hurt, Overpowered, lightning arc texture', 'player', '10 panels'],
  ['Enemies: patrol, float, charger, shielded (+ bubble), shooter, tank, relay', 'enemies', '7 enemies + shield bubble'],
  ['Bosses: Gunner, Diver, Warden, Overlord, each intact and armor-cracked', 'bosses-a', '4 bosses x 2 states'],
  ['Bosses: Blackout, Tide, Rail, Threshold, Magnet, each intact and armor-cracked', 'bosses-b', '5 bosses x 2 states'],
  ['Tiles: ground, thin platform, wall, moving platform, door (closed, open), crystal (intact, cracked), trap strip (idle, armed), switch (off, on), conductor node (off, powered), OP-gate blocker', 'tiles', '15 panels'],
  ['Pickups: small capsule, big capsule, energy tank. Exit: extraction gate', 'fx', '4 panels'],
  ['VFX: beam low/mid/max, radial ring, tap bolt, enemy bullet, boss bullet, boomerang, feather, spark, hit burst, death burst, capsule pickup, Overpowered aura', 'fx', '14 panels'],
  ['Background: parallax, 3 depth layers (circuit city theme)', 'bg', '1 of 8 themes'],
  ['UI: Volt bar frame, hex buttons (levels, mute, pause, editor), boss portrait frames, win and lose cards, touch buttons (jump, dash, beam, burst)', 'ui', '15 pieces'],
  ['Promotion: cover 16:9', 'cover', '1 of 4 formats']
]
const coverage = `
<div class="table-wrap"><table>
  <thead><tr><th>Roadmap section 4 element</th><th>Sheet</th>${['A', 'B', 'C'].map((k) => `<th class="c">${k}</th>`).join('')}</tr></thead>
  <tbody>${COVERAGE.map(([el, id, n]) => `<tr><td>${esc(el)}<small>${esc(n)}</small></td><td><code>${id}</code></td>${['A', 'B', 'C'].map((k) => `<td class="c ${have(`${k}-${id}`) ? 'ok' : 'no'}">${have(`${k}-${id}`) ? 'painted' : 'missing'}</td>`).join('')}</tr>`).join('')}</tbody>
</table></div>`

const verdicts = data.verdicts ?? []
const verdictTable = verdicts.length ? `
<div class="table-wrap"><table>
  <thead><tr><th>Image</th><th class="c">Verdict</th><th>Measured</th></tr></thead>
  <tbody>${verdicts.map((v) => `<tr><td><code>${esc(v.file)}</code></td><td class="c v-${esc(String(v.verdict).toLowerCase())}">${esc(v.verdict)}</td><td>${esc(v.detail)}</td></tr>`).join('')}</tbody>
</table></div>` : '<p>No blur-probe verdicts recorded.</p>'

const rec = data.recommendation ?? {}
const recTable = `
<div class="table-wrap"><table class="rec">
  <thead><tr><th>Criterion</th>${['A', 'B', 'C'].map((k) => `<th>${esc(STYLES[k].name)}</th>`).join('')}<th>Winner</th></tr></thead>
  <tbody>${(rec.rows ?? []).map((r) => `<tr><td><b>${esc(r.criterion)}</b></td>${['A', 'B', 'C'].map((k) => `<td><span class="score s${r.scores[k]}">${'&#9632;'.repeat(r.scores[k])}${'&#9633;'.repeat(5 - r.scores[k])}</span><small>${esc(r.notes[k])}</small></td>`).join('')}<td class="win">${esc(r.winner)}</td></tr>`).join('')}</tbody>
</table></div>`

const html = `<title>Volt Flicker Art Styles</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&family=Space+Grotesk:wght@500;700&display=swap">
<style>
:root{
  /* Layout: one long contact-sheet page. Dark studio wall, sheets shown large on their own magenta ground. */
  --bg:#0a0d18; --panel:#121729; --panel2:#181f36; --line:#27304f; --fg:#e8edff; --mute:#9aa6cf;
  --volt:#ffe23a; --cyan:#2ef2ff; --warn:#ff7a5c; --ok:#4bd36a;
  --display:'Space Grotesk','Segoe UI',system-ui,sans-serif; --body:'Inter','Segoe UI',system-ui,sans-serif;
  color-scheme:dark;
}
*{box-sizing:border-box}
html,body{margin:0}
body{background:var(--bg);color:var(--fg);font:15px/1.55 var(--body);padding-block:0 64px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
.wrap{max-width:1240px;margin:0 auto}
h1,h2,h3{font-family:var(--display);line-height:1.1;margin:0;text-wrap:balance}
h1{font-size:clamp(34px,6vw,64px);letter-spacing:-.02em}
h2{font-size:clamp(26px,4vw,40px)}
h3{font-size:20px;margin:48px 0 14px}
p{margin:0 0 12px;max-width:72ch}
a{color:var(--cyan)}
code{font-family:ui-monospace,Consolas,monospace;font-size:.88em;background:var(--panel2);padding:1px 6px;border-radius:4px}
.hero{padding:56px 0 28px}
.eyebrow{font:600 12px/1 var(--display);letter-spacing:.16em;text-transform:uppercase;color:var(--volt);margin-bottom:14px}
.lede{font-size:18px;color:var(--mute);margin-top:16px;max-width:64ch}
.glance{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin:28px 0 8px}
.glance a{display:block;text-decoration:none;color:inherit;background:var(--panel);border:1px solid var(--line);border-radius:10px;overflow:hidden}
.glance img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover}
.glance div{padding:10px 14px 14px}
.glance b{font:700 18px var(--display);display:block}
.glance span{color:var(--mute);font-size:13px}
nav.toc{display:flex;flex-wrap:wrap;gap:8px 18px;margin:22px 0 0;padding:14px 0;border-block:1px solid var(--line);font-size:14px}
nav.toc a{text-decoration:none;color:var(--mute)}
nav.toc a:hover{color:var(--fg)}
section{margin-top:72px}
.style-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 16px;margin-bottom:18px}
.badge{font:700 12px/1 var(--display);letter-spacing:.12em;text-transform:uppercase;background:var(--volt);color:#15120a;padding:6px 10px;border-radius:4px}
.tag{margin:0;color:var(--mute);font-size:17px}
.pitch{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:28px;align-items:start}
.pitch p{font-size:16px}
.traits{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.traits li{background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:9px 12px;font-size:13.5px;color:var(--mute)}
.traits b{display:block;color:var(--fg);font:600 12px var(--display);letter-spacing:.08em;text-transform:uppercase;margin-bottom:2px}
.swatches{list-style:none;padding:0;margin:20px 0 26px;display:grid;grid-template-columns:repeat(auto-fit,minmax(128px,1fr));gap:10px}
.swatches li{background:var(--panel);border:1px solid var(--line);border-radius:8px;overflow:hidden;display:grid}
.swatches i{height:44px;display:block;border-bottom:1px solid var(--line)}
.swatches b{font:600 12px ui-monospace,Consolas,monospace;padding:6px 10px 0}
.swatches span{font-size:12px;color:var(--mute);padding:0 10px 8px}
figure.sheet{margin:0 0 26px;background:var(--panel);border:1px solid var(--line);border-radius:10px;overflow:hidden}
figure.sheet .zoom{display:block;width:100%;padding:0;border:0;background:none;cursor:zoom-in}
figure.sheet img{display:block;width:100%;height:auto}
figcaption{padding:10px 14px;font-size:13.5px;color:var(--mute);display:flex;flex-wrap:wrap;gap:4px 12px}
figcaption b{color:var(--fg);font-family:var(--display);font-size:14px}
.gap{padding:40px 16px;text-align:center;color:var(--warn)}
.cmp{display:grid;gap:10px;margin-top:8px}
.cmp-h,.cmp-r{display:grid;grid-template-columns:150px repeat(3,minmax(0,1fr));gap:10px;align-items:stretch}
.cmp-h span{font:700 13px var(--display);letter-spacing:.1em;text-transform:uppercase;color:var(--volt)}
.cmp-l{font:600 13.5px/1.35 var(--display);color:var(--mute);align-self:center}
.cmp .zoom{padding:0;border:1px solid var(--line);border-radius:8px;overflow:hidden;background:var(--panel);cursor:zoom-in;display:block}
.cmp img{display:block;width:100%;height:100%;object-fit:cover}
.table-wrap{overflow-x:auto;border:1px solid var(--line);border-radius:10px;background:var(--panel)}
table{border-collapse:collapse;width:100%;font-size:14px}
th,td{padding:10px 14px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
th{font:600 12px var(--display);letter-spacing:.08em;text-transform:uppercase;color:var(--mute);background:var(--panel2)}
tr:last-child td{border-bottom:0}
td small{display:block;color:var(--mute);font-size:12.5px;margin-top:2px}
.c{text-align:center}
td.ok{color:var(--ok);font-weight:600}
td.no{color:var(--warn);font-weight:600}
.v-sharp{color:var(--ok);font-weight:700}
.v-soft{color:var(--volt);font-weight:700}
.v-blurry{color:var(--warn);font-weight:700}
.rec td{min-width:170px}
.score{display:block;letter-spacing:2px;color:var(--volt);font-size:13px}
.win{font:700 14px var(--display);color:var(--cyan)}
.verdict{background:var(--panel2);border:1px solid var(--line);border-left:4px solid var(--volt);border-radius:8px;padding:18px 22px;margin-top:22px}
.verdict p:last-child{margin-bottom:0}
ul.plain{padding-left:20px;max-width:76ch}
ul.plain li{margin-bottom:6px}
#lightbox{position:fixed;inset:0;background:rgba(5,7,14,.94);display:none;align-items:center;justify-content:center;z-index:50;padding:16px;cursor:zoom-out}
#lightbox.on{display:flex}
#lightbox img{max-width:100%;max-height:100%;object-fit:contain;border-radius:6px}
:focus-visible{outline:2px solid var(--cyan);outline-offset:2px}
@media (max-width:820px){
  .pitch{grid-template-columns:1fr}
  .glance{grid-template-columns:1fr}
  .cmp-h{display:none}
  .cmp-r{grid-template-columns:1fr}
}
</style>

<div class="wrap">
<header class="hero">
  <div class="eyebrow">Volt Flicker / Phase 2 art direction</div>
  <h1>Three ways Volt could look</h1>
  <p class="lede">${data.lede ?? ''}</p>
  <div class="glance">
    ${['A', 'B', 'C'].map((k) => `<a href="#style-${k.toLowerCase()}">${have(`${k}-cover`) ? `<img src="img/${k}-cover.webp" alt="${esc(STYLES[k].name)} cover">` : ''}<div><b>${k}. ${esc(STYLES[k].name)}</b><span>${esc(STYLES[k].tag)}</span></div></a>`).join('')}
  </div>
  <nav class="toc" aria-label="Sections"><a href="#style-a">A. Glow-fi</a><a href="#style-b">B. Storm ink</a><a href="#style-c">C. Pixel forge</a><a href="#compare">Side by side</a><a href="#recommend">Recommendation</a><a href="#coverage">Coverage</a><a href="#sharp">Sharpness</a><a href="#method">Method and gaps</a></nav>
</header>

${['A', 'B', 'C'].map(styleSection).join('\n')}

<section id="compare">
  <h2>Same element, three styles</h2>
  <p>Every crop is the same subject from the same sheet position. Click any image to enlarge.</p>
  ${cmpGrid}
</section>

<section id="recommend">
  <h2>Recommendation</h2>
  ${recTable}
  <div class="verdict">${rec.verdict ?? ''}</div>
</section>

<section id="coverage">
  <h2>Roadmap coverage</h2>
  <p>Every element of the roadmap's asset list (section 4), mapped to the sheet that paints it, for each style.</p>
  ${coverage}
</section>

<section id="sharp">
  <h2>Sharpness check</h2>
  <p>Every cover and sheet was run through the render-sharpness-guard image probe (<code>blur-probe.mjs image</code>). The rule: a blurry render or soft detail is a bug, not a style.</p>
  ${verdictTable}
  ${data.sharpNote ? `<p style="margin-top:12px">${data.sharpNote}</p>` : ''}
</section>

<section id="method">
  <h2>Method and gaps</h2>
  <ul class="plain">${(data.method ?? []).map((m) => `<li>${m}</li>`).join('')}</ul>
  <h3>Gaps</h3>
  <ul class="plain">${(data.gaps ?? []).map((m) => `<li>${m}</li>`).join('')}</ul>
</section>
</div>

<div id="lightbox" role="dialog" aria-label="Enlarged image"><img alt=""></div>
<script>
(function(){
  var lb=document.getElementById('lightbox'), im=lb.querySelector('img');
  document.addEventListener('click',function(e){
    var b=e.target.closest&&e.target.closest('.zoom');
    if(b){im.src=b.getAttribute('data-src');lb.classList.add('on');return}
    if(lb.classList.contains('on')){lb.classList.remove('on');im.removeAttribute('src')}
  });
  document.addEventListener('keydown',function(e){if(e.key==='Escape'){lb.classList.remove('on')}});
})();
</script>
`
writeFileSync(join(art, 'report', 'index.html'), html)
console.log('wrote report/index.html', (html.length / 1024).toFixed(0), 'kB')
