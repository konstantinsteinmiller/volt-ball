#!/usr/bin/env node
// Build the listening page: six loops (3 run, 3 boss), each played through a gapless Web Audio loop, with a
// "last 6 s" button to hear the seam, pick buttons and a line to paste back. Output: out/report/ (+ the OGGs).
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { SONGS } from './compose.mjs'

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out')
const REP = join(OUT, 'report')
mkdirSync(REP, { recursive: true })
const an = JSON.parse(readFileSync(join(OUT, 'analysis.json'), 'utf8'))
for (const s of SONGS) copyFileSync(join(OUT, `${s.id}.ogg`), join(REP, `${s.id}.ogg`))
const KEY = (s) => ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'][s.tonic % 12] + ' ' + (s.scale === undefined ? '' : s.scale[1] === 1 ? 'phrygian' : s.scale[5] === 9 ? 'dorian' : s.scale[6] === 11 ? 'harmonic minor' : 'minor')
const INST = { 29: 'overdriven guitar', 30: 'distortion guitar', 56: 'trumpet', 61: 'brass section', 66: 'tenor sax', 62: 'synth brass', 27: 'clean guitar', 28: 'muted guitar' }
const card = (s) => {
  const a = an.find((x) => x.id === s.id)
  return `<section class="card" data-id="${s.id}"><div class="head"><h2>${s.kind === 'run' ? 'Run' : 'Boss'} ${s.id.slice(-1)} · ${s.name}</h2><span class="meta">${KEY(s)} · ${s.bpm} BPM · ${(s.form.reduce((x, [, n]) => x + n, 0) * 240 / s.bpm).toFixed(0)} s loop</span></div>
<p>${s.note}. Lead: ${INST[s.lead] || 'guitar'}, answered by ${INST[s.lead2] || 'a second voice'}.</p>
<div class="row"><button class="play">▶ Play loop</button><button class="seam">⏭ Last 6 s (hear the seam)</button><button class="pick">Pick this</button><span class="state"></span></div>
<canvas width="900" height="46"></canvas><small>loop seam jump ${a ? a.seamJumpVsTypical : '?'}× a normal sample step (≤ 1.3 = no click) · peak ${a ? a.peakDbFS : '?'} dBFS</small></section>`
}
const html = `<!doctype html><meta charset=utf-8><title>Volt Ball music: pick your tracks</title>
<style>body{margin:0;background:#0e101c;color:#f4ecd6;font-family:system-ui,sans-serif;padding:22px 26px 80px;max-width:1000px}h1{margin:0 0 4px}p.s{color:#9aa3c0;margin:0 0 20px}
h3{margin:26px 0 10px;color:#ffd23a;letter-spacing:.06em;text-transform:uppercase;font-size:14px}
.card{background:#1d2438;border:3px solid #120e1a;border-radius:10px;box-shadow:inset 0 0 0 2px rgba(232,220,192,.3);padding:12px 16px;margin-bottom:14px}.card.sel{box-shadow:inset 0 0 0 3px #ffd23a}
.head{display:flex;gap:14px;align-items:baseline;flex-wrap:wrap}h2{margin:0;font-size:18px}.meta{color:#8fe0c8;font-size:13px}p{margin:6px 0 10px;color:#cfd5e6}
.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}button{background:#2d3752;color:#f4ecd6;border:2px solid #120e1a;border-radius:6px;padding:8px 14px;font:inherit;cursor:pointer}button:hover{background:#3a4566}.pick{background:#c98f00;color:#1b1203;font-weight:700}
canvas{display:block;width:100%;height:46px;margin-top:10px;background:#12151f;border-radius:6px}small{color:#9aa3c0}.state{color:#8fe0c8;font-size:13px}
#out{margin-top:18px;background:#12151f;border-radius:8px;padding:12px;font-family:monospace;color:#ffd23a;white-space:pre-wrap}</style>
<h1>Volt Ball: pick the music</h1><p class=s>Three loops for the run stages and three for the boss fights, ~60 s each. Play one at a time (starting another stops the first). "Last 6 s" jumps near the end so you can hear the loop come around. Press <b>Pick this</b> on your favourite run track and boss track, then paste the line at the bottom back to me.</p>
<h3>Run stages</h3>${SONGS.filter((s) => s.kind === 'run').map(card).join('')}<h3>Boss fights</h3>${SONGS.filter((s) => s.kind === 'boss').map(card).join('')}
<div id=out>No picks yet.</div>
<script>
const ctx=new (window.AudioContext||window.webkitAudioContext)();const bufs={};let cur=null;const picks={run:null,boss:null};
const load=async id=>bufs[id]??=await ctx.decodeAudioData(await (await fetch(id+'.ogg')).arrayBuffer());
function wave(card,buf){const c=card.querySelector('canvas'),g=c.getContext('2d'),d=buf.getChannelData(0),n=c.width,step=Math.floor(d.length/n);g.fillStyle='#12151f';g.fillRect(0,0,n,c.height);g.fillStyle='#ffd23a';for(let x=0;x<n;x++){let m=0;for(let i=x*step;i<(x+1)*step;i+=64)m=Math.max(m,Math.abs(d[i]));const h=m*c.height*.95;g.fillRect(x,(c.height-h)/2,1,h)}}
function stop(){if(cur){try{cur.src.stop()}catch{};cur.card.querySelector('.state').textContent='';cur.card.querySelector('.play').textContent='▶ Play loop';cur=null}}
async function play(card,from=0){await ctx.resume();const id=card.dataset.id;stop();const buf=await load(id);wave(card,buf);const src=ctx.createBufferSource();src.buffer=buf;src.loop=true;const g=ctx.createGain();g.gain.value=.8;src.connect(g).connect(ctx.destination);src.start(0,from);cur={src,card,t0:ctx.currentTime-from,len:buf.duration};card.querySelector('.play').textContent='■ Stop';card.querySelector('.state').textContent='playing (gapless loop)'}
for(const card of document.querySelectorAll('.card')){card.querySelector('.play').onclick=()=>cur&&cur.card===card?stop():play(card);card.querySelector('.seam').onclick=async()=>{const b=await load(card.dataset.id);play(card,Math.max(0,b.duration-6))};
card.querySelector('.pick').onclick=()=>{const id=card.dataset.id,k=id.split('-')[0];picks[k]=id;document.querySelectorAll('.card').forEach(c=>{if(c.dataset.id.startsWith(k))c.classList.toggle('sel',c.dataset.id===id)});document.getElementById('out').textContent='My picks: run = '+(picks.run||'?')+', boss = '+(picks.boss||'?')}}
setInterval(()=>{if(cur){const s=(ctx.currentTime-cur.t0)%cur.len;cur.card.querySelector('.state').textContent='playing '+s.toFixed(0)+' / '+cur.len.toFixed(0)+' s (gapless loop)'}},500);
</script>`
writeFileSync(join(REP, 'index.html'), html)
console.log('report →', join(REP, 'index.html'))
