// Build the voice audition page from the raw takes: every take dry and pitched up, cut points per word.
//   node tools/voice/audition-report.mjs
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const FF = createRequire(join(root, '..', 'mega-droid', 'package.json'))('ffmpeg-static')
const dir = join(root, 'reports', 'voices-2026-11-29')
const raw = join(dir, 'raw'), out = join(dir, 'audio')
mkdirSync(out, { recursive: true })
const meta = JSON.parse(readFileSync(join(raw, 'meta.json'), 'utf8'))
const WORDS = ['Cranked!', 'Boom!', 'See ya!', 'Oof!', 'Ouch!', 'Low juice…', 'Shiny!', 'Go go!', 'Saved!', 'Kapow!', 'Yum!', 'Whee!', 'Hee hee!']

// semitones up, with the formants moving along: a smaller creature, not only a higher note
const VARIANTS = { dry: 0, cute: 3, extra: 5.5 }
const chain = (st) => [
  st ? `rubberband=pitch=${(2 ** (st / 12)).toFixed(4)}:formant=shifted:pitchq=quality` : null,
  'highpass=f=120',
  st ? 'equalizer=f=3200:t=q:w=1.2:g=2' : null,
  'loudnorm=I=-16:TP=-1.5:LRA=11'
].filter(Boolean).join(',')

/** Where each word starts and ends: the gaps between them are the silences. */
const cuts = (file) => {
  const r = spawnSync(FF, ['-hide_banner', '-i', file, '-af', 'silencedetect=noise=-38dB:d=0.12', '-f', 'null', '-'], { encoding: 'utf8' })
  const [h, m, s] = /Duration: (\d+):(\d+):([\d.]+)/.exec(r.stderr).slice(1).map(Number)
  const total = h * 3600 + m * 60 + s
  const starts = [...r.stderr.matchAll(/silence_start: ([\d.-]+)/g)].map((x) => +x[1])
  const ends = [...r.stderr.matchAll(/silence_end: ([\d.-]+)/g)].map((x) => +x[1])
  const segs = []
  let from = 0
  starts.forEach((q, i) => { if (q - from > 0.1) segs.push([from, q]); from = ends[i] ?? total })
  if (total - from > 0.1) segs.push([from, total])
  // a pause inside a word ("Go ... go") makes one cut too many: join across the shortest gap
  while (segs.length > WORDS.length) {
    let i = 0
    for (let j = 1; j < segs.length - 1; j++) if (segs[j + 1][0] - segs[j][1] < segs[i + 1][0] - segs[i][1]) i = j
    segs.splice(i, 2, [segs[i][0], segs[i + 1][1]])
  }
  return { total, segs }
}

const VOICES = [
  ['sprout', 'Sprout', 'designed for the game', 'Squeaky, bubbly little spark.'],
  ['pip', 'Pip', 'designed for the game', 'Anime mascot sidekick: chirpy and smiling.'],
  ['mochi', 'Mochi', 'designed for the game', 'Soft and cuddly, meant to be the gentlest.'],
  ['zippy', 'Zippy', 'designed for the game', 'Cheeky robot pet: fast, crisp, mischievous.'],
  ['freddie', 'Freddie', 'ElevenLabs library, "Excited Frog"', 'Cartoon frog character.'],
  ['jessica', 'Jessica', 'ElevenLabs preset, "Playful, Bright, Warm"', 'A ready-made adult voice, for comparison.']
]
const data = VOICES.filter(([id]) => meta[id]).map(([id, name, source, note]) => {
  const takes = [1, 2, 3].filter((n) => existsSync(join(raw, `${id}-${n}.mp3`))).map((n) => {
    const v = {}
    for (const [k, st] of Object.entries(VARIANTS)) {
      const f = join(out, `${id}-${n}-${k}.mp3`)
      execFileSync(FF, ['-hide_banner', '-loglevel', 'error', '-y', '-i', join(raw, `${id}-${n}.mp3`), '-af', chain(st), '-ar', '44100', '-b:a', '128k', f])
      const c = cuts(f)
      v[k] = { src: `audio/${id}-${n}-${k}.mp3`, secs: +c.total.toFixed(1), segs: c.segs.map((s) => s.map((x) => +x.toFixed(2))) }
    }
    return v
  })
  console.log(id, takes.map((t) => `${t.dry.segs.length}seg/${t.dry.secs}s`).join(' '))
  return { id, name, source, note, takes }
})

const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Volt voices</title>
<link href="https://fonts.googleapis.com/css2?family=Bangers&display=swap" rel="stylesheet">
<style>
:root{--bg:#161b2e;--card:#222a45;--ink:#fffdf2;--dim:#aab3cc;--sun:#ffd23a;--teal:#2fe6c8}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,sans-serif;padding:24px 16px 90px}
main{max-width:900px;margin:0 auto}h1,h2{font-family:Bangers,system-ui;letter-spacing:.04em;margin:0}h1{font-size:44px;color:var(--sun)}h2{font-size:30px}
p{color:var(--dim)}section{background:var(--card);border:3px solid #0a0812;border-radius:14px;padding:16px;margin:16px 0}
section.picked{border-color:var(--sun)}.row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}
button{font:inherit;background:#303a5e;color:var(--ink);border:2px solid #0a0812;border-radius:10px;padding:6px 12px;cursor:pointer;min-height:40px}
button[aria-pressed=true]{background:var(--teal);color:#07211c}button.play{background:var(--sun);color:#221a00;font-weight:700}
.word{font-family:Bangers,system-ui;font-size:19px;letter-spacing:.05em}.lbl{color:var(--dim);min-width:64px}
#choice{position:fixed;left:0;right:0;bottom:0;background:#0a0812;padding:14px 16px;text-align:center}
</style></head><body><main>
<h1>Volt's voice: pick one</h1>
<p>Six voices, each saying every comic callout. <b>Dry</b> is the voice as ElevenLabs made it. <b>Cute</b> raises it 3 semitones and <b>Extra cute</b> 5.5, shrinking the voice too, so it sounds like a smaller creature. Pick a voice, a take and a setting; the bar at the bottom writes your choice out.</p>
<p>Before release: the account the chosen audio came from must be on a paid plan, because free-plan audio may not be used commercially. The four designed voices came from an account on the Starter plan. The plan of the account used for Freddie and Jessica could not be read with its key.</p>
<div id="list"></div></main><div id="choice">Nothing picked yet</div>
<script>
const WORDS=__WORDS__, DATA=__DATA__;
const LABEL={dry:'Dry',cute:'Cute',extra:'Extra cute'};
const audio=new Audio(); let stopAt=null;
(function tick(){if(stopAt!=null&&audio.currentTime>=stopAt){audio.pause();stopAt=null}requestAnimationFrame(tick)})();
const play=(src,seg)=>{audio.pause();stopAt=null;audio.src=src;audio.onloadedmetadata=()=>{audio.currentTime=seg?Math.max(0,seg[0]-.04):0;stopAt=seg?seg[1]+.08:null;audio.play()}};
const el=(t,props={},...kids)=>{const e=Object.assign(document.createElement(t),props);e.append(...kids);return e};
const list=document.getElementById('list');
for(const v of DATA){
  const st={take:0,fx:'cute'}; const s=el('section');
  const now=()=>v.takes[st.take][st.fx];
  const draw=()=>{
    const cur=now();
    const toggle=(label,on,fn)=>{const b=el('button',{textContent:label,onclick:()=>{fn();draw();play(now().src)}});b.setAttribute('aria-pressed',on);return b};
    const words=cur.segs.length===WORDS.length
      ? WORDS.map((w,i)=>el('button',{className:'word',textContent:w,onclick:()=>play(cur.src,cur.segs[i])}))
      : [el('span',{className:'lbl',textContent:'Single words could not be cut apart in this take; use Play all.'})];
    s.replaceChildren(
      el('h2',{textContent:v.name}), el('p',{textContent:v.note+' ('+v.source+')'}),
      el('div',{className:'row'},el('button',{className:'play',textContent:'▶ Play all',onclick:()=>play(cur.src)}),
        el('button',{textContent:'★ Pick this one',onclick:()=>{document.querySelectorAll('section').forEach(x=>x.classList.remove('picked'));s.classList.add('picked');document.getElementById('choice').textContent='My pick: '+v.name+', take '+(st.take+1)+', '+LABEL[st.fx]}})),
      el('div',{className:'row'},el('span',{className:'lbl',textContent:'Setting'}),...Object.keys(LABEL).map(k=>toggle(LABEL[k],st.fx===k,()=>st.fx=k))),
      ...(v.takes.length>1?[el('div',{className:'row'},el('span',{className:'lbl',textContent:'Take'}),...v.takes.map((_,i)=>toggle(String(i+1),st.take===i,()=>st.take=i)))]:[]),
      el('div',{className:'row'},...words));
  };
  draw(); list.append(s);
}
</script></body></html>`
writeFileSync(join(dir, 'report.html'), page.replace('__WORDS__', () => JSON.stringify(WORDS)).replace('__DATA__', () => JSON.stringify(data)))
console.log('report', join(dir, 'report.html'))
