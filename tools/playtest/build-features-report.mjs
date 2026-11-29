#!/usr/bin/env node
// Writes top-tier-features.md and the illustrated report from ONE list, so the two cannot drift.
//   node tools/playtest/build-features-report.mjs
// The screenshots in reports/features-2026-11-29/ are this game's own; what is drawn over them is a MOCK-UP of the feature.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const DIR = 'reports/features-2026-11-29'
const INK = '#0a0812'

// ── mock-up drawing helpers (SVG, in the screenshot's own pixels) ──
const line = (d, col = '#2fe6c8', w = 6, dash = '') => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 6}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${dash ? `stroke-dasharray="${dash}"` : ''}/>`
const shape = (d, fill, w = 5) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"/>`
const dot = (x, y, r, fill, w = 5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`
const label = (x, y, text, fill = '#ffd23a', size = 30) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Segoe UI,sans-serif" font-weight="900" font-size="${size}" fill="${fill}" stroke="${INK}" stroke-width="7" paint-order="stroke">${text}</text>`
const crystal = (x, y) => shape(`M${x} ${y - 34} L${x + 24} ${y} L${x} ${y + 34} L${x - 24} ${y} Z`, '#2fe6c8') + shape(`M${x} ${y - 18} L${x + 11} ${y} L${x} ${y + 18} L${x - 11} ${y} Z`, '#e9fff9', 2)
const arrow = (x1, y1, x2, y2, col = '#ffd23a') => { const a = Math.atan2(y2 - y1, x2 - x1); return line(`M${x1} ${y1} L${x2} ${y2}`, col, 7) + shape(`M${x2 + Math.cos(a) * 14} ${y2 + Math.sin(a) * 14} L${x2 - Math.cos(a - 0.7) * 26} ${y2 - Math.sin(a - 0.7) * 26} L${x2 - Math.cos(a + 0.7) * 26} ${y2 - Math.sin(a + 0.7) * 26} Z`, col) }
const card = (x, title, a, b, col) => shape(`M${x} 190 h230 v330 h-230 Z`, '#1d2438', 8) + shape(`M${x + 8} 198 h214 v70 h-214 Z`, col) + label(x + 115, 244, title, '#fff', 28) + label(x + 115, 360, a, '#e8dcc0', 24) + label(x + 115, 400, b, '#e8dcc0', 24) + dot(x + 115, 465, 26, col)

export const FEATURES = [
  {
    name: 'Bolt, the robot companion', from: 'Mega Man (Rush Coil and Rush Jet), Mega Man X ride-ins', effort: 'M', impact: 'Very high',
    what: 'A small storm-dog robot drops from the sky when called: as a spring pad (extra height), later as a short hover board, and it barks at hidden secrets. Calling it costs Volt.',
    fun: 'A character to love, a new way to read every room (where could Bolt get me?), and a rescue that feels earned because it costs the one bar.',
    time: 'Old stages become new again: places that were out of reach now hide secrets, so players go back. This is also your top wish-list item (roadmap #1).',
    shot: 'vis-sign.png', size: [1280, 720],
    svg: shape('M640 150 l-18 70 h22 l-14 74 l60 -96 h-28 l22 -48 Z', '#ffd23a') + line('M600 560 q-25 -20 0 -40 q25 -20 0 -40 q-25 -20 0 -40', '#e8dcc0', 8) + shape('M560 470 h110 q18 0 18 -20 v-26 h-34 v-22 l-18 22 h-60 q-30 0 -30 28 q0 18 14 18 Z', '#2fe6c8') + dot(640, 442, 7, '#fff', 3) + shape('M540 452 q-26 -8 -22 -34', 'none') + label(610, 600, 'Bolt: spring pad') + arrow(610, 415, 640, 300)
  },
  {
    name: 'Overcharge cards between stages', from: 'Hades boons', effort: 'M', impact: 'Very high',
    what: 'After each stage, pick one of three cards that change a rule for the rest of the run: chain lightning on kills, a second dash, the burst leaves a damaging field, shots curve to foes.',
    fun: 'Every run builds a different hero, and choosing is a small thrill in itself.',
    time: 'The strongest replay engine on this list: "one more run to try the other build". Works with boss rush immediately.',
    shot: 'u-win.png', size: [1280, 720],
    svg: `<rect width="1280" height="720" fill="rgba(10,8,18,0.72)"/>` + label(640, 140, 'Choose one', '#fff', 40) + card(260, 'ARC WEB', 'kills chain to', 'two foes', '#2fe6c8') + card(525, 'TWIN DASH', 'dash twice', 'in the air', '#ff9d1e') + card(790, 'STATIC FIELD', 'burst lingers', 'for 2 s', '#b08bff')
  },
  {
    name: 'Boss weaknesses and weapons that solve rooms', from: 'Mega Man 2 weakness circle', effort: 'M', impact: 'High',
    what: 'Each boss takes double damage from one boss weapon, and each weapon also opens something in stages: the mortar breaks cracked floors, feathers cut cables, the coil pulls distant switches.',
    fun: 'Winning a weapon becomes a discovery, and the order you fight bosses becomes a decision.',
    time: 'Players try weapons everywhere and revisit stages with new keys. Classic Mega Man replay: "which order is easiest?"',
    shot: 'sw-d-3-a.png', size: [1280, 720], extra: ['wpn-mortar.webp', 'wpn-feather.webp', 'wpn-coil.webp'],
    svg: dot(780, 90, 46, '#1d2438') + shape('M780 55 l-16 40 h14 l-10 32 l36 -48 h-18 l12 -24 Z', '#2fe6c8') + label(780, 175, 'WEAK ×2', '#2fe6c8') + arrow(250, 610, 540, 260) + label(300, 540, 'Storm Feather')
  },
  {
    name: 'Spark crystals: refresh the dash in mid-air', from: 'Celeste dash crystals', effort: 'S', impact: 'Very high',
    what: 'Floating crystals give back the air jump and dash on touch, then regrow after a moment. Towers get chains of them over spikes and wind.',
    fun: 'Pure movement joy: long airborne chains that feel impossible until they click.',
    time: 'Adds a skill ceiling without new controls. Short, instant retries on a crystal chain are the "just one more try" loop.',
    shot: 'tw-d-wind.png', size: [1280, 720],
    svg: crystal(760, 330) + crystal(930, 235) + crystal(780, 120) + line('M640 400 Q700 300 760 330 Q850 360 930 235 Q900 150 780 120', '#ffd23a', 6, '18 16') + arrow(780, 120, 690, 90)
  },
  {
    name: 'Static parry: dash through a shot to drink it', from: 'Cuphead parry, Hades deflect', effort: 'S', impact: 'High',
    what: 'A dash timed into an enemy shot absorbs it: a flash, a beat of freeze, and the shot becomes Volt.',
    fun: 'Turns danger into food. Every bullet is a choice between dodging and showing off, which matches the one-bar premise exactly.',
    time: 'Gives bosses and turrets a mastery layer, so replays on harder settings stay interesting.',
    shot: 'sw-d-6-a.png', size: [1280, 720],
    svg: line('M250 560 a90 90 0 0 1 0 112', '#2fe6c8', 10) + dot(330, 612, 16, '#ff7a4c') + arrow(480, 540, 345, 605, '#ff7a4c') + label(250, 520, 'PARRY! +8%', '#2fe6c8', 34) + line('M130 616 h60', '#ffd23a', 6, '14 12')
  },
  {
    name: 'Pogo discharge: bounce off foes and spikes', from: 'Hollow Knight nail pogo', effort: 'S', impact: 'High',
    what: 'Tapping the burst while airborne fires downward and bounces the ball up off enemies, spikes and special pylons.',
    fun: 'Hazards become springboards; combat and platforming turn into the same move.',
    time: 'Opens optional high routes and secrets that only a pogo chain reaches.',
    shot: 'tw-d-gauntlet.png', size: [1280, 720],
    svg: line('M640 395 v70', '#ffd23a', 14) + shape('M600 480 l40 -22 l40 22 l-18 -2 l-22 34 l-22 -34 Z', '#fff2a8') + dot(640, 530, 26, '#ff7a4c') + line('M640 300 Q700 120 800 170', '#2fe6c8', 6, '18 16') + arrow(770, 145, 810, 178, '#2fe6c8') + label(640, 600, 'bounce!')
  },
  {
    name: 'Ghost time trials', from: 'Trackmania ghosts, Super Meat Boy replays', effort: 'S', impact: 'High',
    what: 'After a clear, race a see-through ghost of your best run, with a split time at every beacon. Later: friends or leaderboard ghosts.',
    fun: 'Beating yourself by half a second is addictive and needs no new content.',
    time: 'Multiplies the value of every existing stage. The ghost renderer already exists for the tutorial.',
    shot: 'ghost.png', size: [920, 520],
    svg: label(460, 60, '0:41.2   −1.3 s', '#2fe6c8', 42) + label(600, 455, 'your best run', '#e8dcc0', 28) + arrow(590, 420, 640, 330, '#e8dcc0')
  },
  {
    name: 'B-side rooms with golden cores', from: 'Celeste B-sides and golden strawberries', effort: 'M', impact: 'High',
    what: 'Each climb hides a door to a short, brutal remix room. Clear it without a hit for a golden core that unlocks a hero skin.',
    fun: 'Casual players never need it; skilled players get the challenge they are asking for.',
    time: 'Dense difficulty means many attempts in little space: the most playtime per authored screen.',
    shot: 'tw-d-hatch.png', size: [1280, 720],
    svg: shape('M1010 400 v-100 q50 -60 100 0 v100 Z', '#120e1a', 7) + line('M1022 396 v-92 q38 -44 76 0 v92', '#ffd23a', 5) + label(1060, 340, 'B', '#ffd23a', 56) + shape('M620 120 l16 34 l38 4 l-28 26 l8 38 l-34 -20 l-34 20 l8 -38 l-28 -26 l38 -4 Z', '#ffd23a') + label(620, 250, 'golden core')
  },
  {
    name: 'Power-line grinding', from: 'Sonic rail grinding, Ori escape sequences', effort: 'M', impact: 'High',
    what: 'Land on the storm cables and ride them at speed, hopping between lines, charging Volt while you grind. The blackout chase happens on rails.',
    fun: 'The most "trailer moment" idea here: speed, sparks and a theme the art already shows.',
    time: 'Set pieces that players replay for the thrill and show to others; strong for preview videos and click-through.',
    shot: 'sw-d-4-a.png', size: [1280, 720],
    svg: line('M0 300 Q300 460 640 330 T1280 230', '#2fe6c8', 7) + line('M0 150 Q420 300 800 140 T1280 90', '#e8dcc0', 5) + dot(360, 378, 24, '#ffd23a') + line('M335 388 l-70 -10 M340 398 l-60 14 M330 372 l-55 -34', '#fff2a8', 5) + arrow(390, 355, 520, 300)
  },
  {
    name: 'Storm map: pick your stage, open shortcuts', from: 'Mega Man 2 stage select, Hollow Knight map', effort: 'L', impact: 'High',
    what: 'Replace the grid of cards with a painted grid-city map: branching routes, boss portraits, secrets and medals shown on each district, shortcuts opened by abilities.',
    fun: 'Progress becomes a place you can see, with obvious next goals.',
    time: 'Unfinished districts and visible missing secrets are the best reason to come back tomorrow.',
    shot: 'fl-levels.png', size: [1280, 720],
    svg: `<rect width="1280" height="720" fill="rgba(10,8,18,0.82)"/>` + line('M180 560 L400 470 L640 520 L860 380 L1100 430', '#e8dcc0', 6, '16 14') + line('M400 470 L520 250 L860 380', '#2fe6c8', 6, '16 14') + [[180, 560, '1'], [400, 470, '2'], [640, 520, '3'], [520, 250, '4'], [860, 380, '5'], [1100, 430, '6']].map(([x, y, n]) => dot(x, y, 44, n === '3' || n === '6' ? '#e8562a' : '#2a3350', 7) + label(x, y + 12, n, '#fff', 34)).join('') + label(520, 180, 'needs Bolt', '#2fe6c8', 28) + label(640, 110, 'STORM MAP', '#ffd23a', 48)
  }
]

const PLAN = 'Suggested order (my judgement): spark crystals, static parry, pogo and ghost trials first (small, big effect), then Bolt and the overcharge cards (the two that change retention), then weaknesses, B-sides and rails, and the storm map last.'
const CAVEAT = 'Fun and playtime effects are design judgement from how these mechanics work in their games, not measurements. This game has no player data yet.'

const md = `# Volt Ball: top-tier features

Ten features that could take the fun toward 10/10. Illustrated version: \`${DIR}/report.html\`.

${CAVEAT}

${PLAN}

${FEATURES.map((f, i) => `## ${i + 1}. [ ] ${f.name}

- **From:** ${f.from}
- **What:** ${f.what}
- **Why more fun:** ${f.fun}
- **Why longer playtime:** ${f.time}
- **Effort:** ${f.effort} (S days, M a week or two, L longer) · **Expected impact:** ${f.impact}
`).join('\n')}`
writeFileSync('top-tier-features.md', md)

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Volt Ball top-tier features</title>
<style>
:root{--bg:#f6f4ef;--card:#fff;--ink:#1d1b16;--mut:#6b675c;--line:#d9d4c6;--acc:#0f8f7d}
@media (prefers-color-scheme:dark){:root{--bg:#14161b;--card:#1d2027;--ink:#ecebe6;--mut:#9a9a92;--line:#33363f;--acc:#4fd8c4}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,Segoe UI,sans-serif;padding:16px}main{max-width:1000px;margin:0 auto}
h1{font-size:28px;margin:8px 0}h2{font-size:21px;margin:0 0 6px}.n{color:var(--mut);font-size:14px}
article{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px;margin:18px 0}
.shot{position:relative;margin:10px 0;border-radius:10px;overflow:hidden;border:1px solid var(--line)}.shot img{display:block;width:100%}.shot svg{position:absolute;inset:0;width:100%;height:100%}
.tag{position:absolute;right:8px;bottom:8px;background:#0a0812cc;color:#fff;font-size:12px;border-radius:99px;padding:2px 10px}
.pill{display:inline-block;border:1px solid var(--acc);color:var(--acc);border-radius:99px;padding:0 10px;font-size:13px;margin-right:6px}
dt{font-weight:700;color:var(--acc);margin-top:8px}dd{margin:0}.icons{display:flex;gap:12px}.icons img{width:84px;height:84px;object-fit:contain}
nav ol{columns:2;padding-left:20px}@media(max-width:640px){nav ol{columns:1}}a{color:var(--acc)}
</style></head><body><main>
<h1>Volt Ball: 10 features toward a 10/10</h1>
<p>${esc(PLAN)}</p><p class="n">${esc(CAVEAT)} Pictures are this game's own screenshots with the idea drawn over them: mock-ups, not built features.</p>
<nav><ol>${FEATURES.map((f, i) => `<li><a href="#f${i + 1}">${esc(f.name)}</a></li>`).join('')}</ol></nav>
${FEATURES.map((f, i) => `<article id="f${i + 1}"><h2>${i + 1}. ${esc(f.name)}</h2>
<p><span class="pill">impact: ${f.impact}</span><span class="pill">effort: ${f.effort}</span><span class="n">from ${esc(f.from)}</span></p>
<p>${esc(f.what)}</p>
<div class="shot"><img src="${f.shot}" alt="Mock-up of ${esc(f.name)} over a game screenshot" loading="lazy"><svg viewBox="0 0 ${f.size[0]} ${f.size[1]}" aria-hidden="true">${f.svg}</svg><span class="tag">mock-up</span></div>
${f.extra ? `<div class="icons">${f.extra.map((e) => `<img src="${e}" alt="${e.replace('.webp', '')} art already in the game">`).join('')}</div>` : ''}
<dl><dt>Why it is more fun</dt><dd>${esc(f.fun)}</dd><dt>Why players stay longer</dt><dd>${esc(f.time)}</dd></dl></article>`).join('\n')}
</main></body></html>`
writeFileSync(join(DIR, 'report.html'), html)
console.log('wrote top-tier-features.md and', join(DIR, 'report.html'), FEATURES.length, 'features')
