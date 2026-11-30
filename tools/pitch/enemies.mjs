// The enemy pitch report (owner picks 5-7 of 15 for stages 7, 8, 10, 11): cuts each creature out of the two concept
// sheets and writes reports/enemies-2026-11-30/report.html.   node tools/pitch/enemies.mjs
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'

const root = resolve(import.meta.dirname, '..', '..')
const sharp = createRequire(join(root, '..', 'mega-droid', 'package.json'))('sharp')
const out = join(root, 'reports', 'enemies-2026-11-30')
mkdirSync(out, { recursive: true })

// [name, what it does, how you beat it, the new decision it forces, effort, stages]
const PITCH = [
  ['Magnet Mole', 'Pops out of the floor and pulls you toward itself and whatever hazard lies behind it.', 'Dash against the pull, then shoot while it is up.', 'Where do I stand before it surfaces?', 'M', '7, 10'],
  ['Mirror Drone', 'Holds a mirror in front: your beam comes straight back at you.', 'Burst it, or get behind it.', 'The first foe your main shot must not touch.', 'S', '8, 11'],
  ['Volt Leech', 'Latches on and drains steadily while stuck to you.', 'Dash to shake it off, then shoot it.', 'Spend a dash now, or bleed and save it?', 'S', '7, 8'],
  ['Capacitor Jelly', 'Drifts and swells on every weak shot. A full charge overloads it into a shower of capsules.', 'One full charge, never taps.', 'A reward for patience; it punishes spam.', 'S', '8, 10'],
  ['Fuse Runner', 'Sprints at you with a lit fuse and explodes.', 'Shoot it early, ideally beside other foes.', 'A walking bomb you can aim.', 'S', '7, 10, 11'],
  ['Shutter Snail', 'Rolls its steel shutter down while you face it.', 'Turn away and burst, or jump over and hit its back.', 'Facing becomes a weapon.', 'M', '8, 11'],
  ['Cable Spider', 'Fires a plug that tethers you, shortening how far you can move.', 'Dash to snap the cable or shoot the spider.', 'Fight on a leash.', 'M', '10, 11'],
  ['Polarity Twins', 'Two orbs joined by a hurting arc. Kill one and the other overloads and rushes.', 'Hit both with one line shot, or plan the order.', 'Which one first, and from where?', 'M', '10, 11'],
  ['Pump Cloud', 'Wets the floor. A beam fired on wet ground conducts back into you.', 'Shoot from the air or from a dry girder.', 'The ground itself changes the rules.', 'L', '8, 10'],
  ['Thief Magpie', 'Steals a capsule, or a bite of your Volt, and flees.', 'Chase it down: it drops double.', 'Chase the loot or keep moving?', 'S', '7, 8, 11'],
  ['Piston Stomper', 'Stamps in rhythm. While raised you can ride it as a platform.', 'Time your pass, or use it to climb.', 'A foe that is also terrain.', 'M', '7, 10'],
  ['Mimic Capsule', 'Looks like an energy capsule and bites.', 'A tap exposes it; real capsules ignore shots.', 'Trust nothing when low.', 'S', '8, 11'],
  ['Gyro Wheel', 'Rolls floor, walls and ceiling in a fixed loop.', 'Jump its rhythm; burst stops it for a moment.', 'Reading a path, not an aim.', 'S', '7, 8, 10'],
  ['Welder Beaver', 'Builds steel slabs that wall off the way, or give you a step.', 'Stop it early, or let it build what you need.', 'Sometimes the foe is useful.', 'L', '10, 11'],
  ['Blackout Moth', 'Darkens the screen around you while it lives.', 'Your own lightning lights it: shoot what glows.', 'Play by the light you make.', 'M', '11']
]

const cut = async () => {
  for (let i = 0; i < PITCH.length; i++) {
    const sheet = i < 8 ? 'pitch-a' : 'pitch-b', k = i % 8
    const left = (k % 4) * 344, top = k < 4 ? 0 : 384, height = k < 4 ? 340 : 322
    const { data, info } = await sharp(join(root, 'art-sheets', 'painted', `${sheet}.jpg`)).extract({ left, top, width: 344, height }).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    for (let p = 0; p < data.length; p += 4) { // key out the magenta ground
      const m = Math.min(data[p], data[p + 2]) - data[p + 1]
      if (Math.abs(data[p] - data[p + 2]) < 110 && m > 60) data[p + 3] = Math.max(0, 255 - Math.round(((m - 60) / 70) * 255))
    }
    await sharp(data, { raw: info }).webp({ quality: 90 }).toFile(join(out, `e${i + 1}.webp`))
  }
}

const card = ([name, what, beat, why, effort, stages], i) => `<label class="card" data-n="${i + 1}">
<input type="checkbox" value="${i + 1}"><span class="num">${i + 1}</span><img src="e${i + 1}.webp" alt="${name}">
<h2>${name}</h2><p>${what}</p><dl><dt>Beat it</dt><dd>${beat}</dd><dt>Why it is fun</dt><dd>${why}</dd></dl>
<p class="meta">Effort ${effort} · fits stages ${stages}</p></label>`

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Volt Ball enemy pitch</title>
<style>
:root{--bg:#10182a;--card:#1a2540;--edge:#2f4270;--ink:#f4ecd6;--mut:#a9b4d0;--gold:#ffd23a;--ok:#4ade80;--bad:#ff6a4a}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 system-ui,Segoe UI,sans-serif;padding:20px 16px 110px}
main{max-width:1180px;margin:0 auto}h1{margin:0 0 4px;font-size:26px}.lead{color:var(--mut);margin:0 0 18px}
.grid{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(260px,1fr))}
.card{position:relative;display:block;background:var(--card);border:3px solid var(--edge);border-radius:16px;padding:14px;cursor:pointer}
.card.on{border-color:var(--ok);background:#173a36}.card input{position:absolute;right:12px;top:12px;width:24px;height:24px;accent-color:var(--ok)}
.num{position:absolute;left:12px;top:10px;font-weight:800;color:var(--gold);font-size:20px}
img{width:100%;height:190px;object-fit:contain}h2{margin:6px 0;font-size:19px;color:var(--gold)}p{margin:.3em 0}
dl{margin:8px 0}dt{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--mut)}dd{margin:0 0 6px}.meta{color:var(--mut);font-size:13px}
.bar{position:fixed;left:0;right:0;bottom:0;background:#081020;border-top:1px solid var(--edge);padding:12px 16px;display:flex;gap:14px;justify-content:center;align-items:center;flex-wrap:wrap}
button{font:inherit;font-weight:800;background:var(--gold);color:#2b1a00;border:0;border-radius:12px;padding:11px 20px;cursor:pointer;min-height:44px}button:disabled{opacity:.45;cursor:default}
code{background:#26405c;border-radius:6px;padding:4px 10px;user-select:all}
</style></head><body><main>
<h1>15 new enemy ideas: pick 5 to 7</h1>
<p class="lead">For stages 7, 8, 10 and 11. Pick by ticking cards, then press Copy and paste the line to me. Effort and fun are my judgement, not measurements; the art is concept art, not final rigs.</p>
<div class="grid">${PITCH.map(card).join('')}</div></main>
<div class="bar"><span id="count">0 picked</span><code id="line">Enemy picks: none yet</code><button id="copy" disabled>Copy my picks</button></div>
<script>
const NAMES=${JSON.stringify(PITCH.map((p) => p[0]))},KEY='volt_enemy_picks'
const boxes=[...document.querySelectorAll('input')]
let saved=[];try{saved=JSON.parse(localStorage.getItem(KEY)||'[]')}catch(e){}
boxes.forEach(b=>{b.checked=saved.includes(+b.value);b.addEventListener('change',show)})
function show(){const p=boxes.filter(b=>b.checked).map(b=>+b.value)
boxes.forEach(b=>b.closest('.card').classList.toggle('on',b.checked))
document.getElementById('count').textContent=p.length+' picked'+(p.length<5?' (pick '+(5-p.length)+' more)':p.length>7?' (that is more than 7)':'')
document.getElementById('line').textContent='Enemy picks: '+(p.length?p.map(n=>n+' '+NAMES[n-1]).join(', '):'none yet')
document.getElementById('copy').disabled=p.length<5||p.length>7
try{localStorage.setItem(KEY,JSON.stringify(p))}catch(e){}}
document.getElementById('copy').addEventListener('click',()=>{navigator.clipboard.writeText(document.getElementById('line').textContent).then(()=>{document.getElementById('copy').textContent='Copied'},()=>{})})
show()
</script></body></html>`

await cut()
writeFileSync(join(out, 'report.html'), html)
console.log('wrote', join(out, 'report.html'), PITCH.length, 'pitches')
