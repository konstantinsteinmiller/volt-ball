// ui.js — DOM overlay over the canvas, in the TECH-PLATE material ported from
// mega-droid (`src/assets/css/_tech.sass` + `tokens.sass`, smash-hit plan C):
// cut-corner plates whose neon edge runs DOWN the cuts, corner brackets,
// machining lines, hexagon sockets with all six sides stroked, a ruler-ticked
// Volt track. Russo One is inlined (fontdata.js) — portals forbid font CDNs.
//
// HUD: level plate · Volt track (+ cost ghost while charging) · hex buttons ·
// boss bar + boss intro · result card with stats · per-level key legend ·
// touch controls · stage-select modal. All vmin/clamp + safe-area.

import { VF_RUSSO_WOFF2 } from './fontdata.js';

// ── tech-plate CSS generators (the sass mixins, as strings) ──────────────────
// The edge along the two cut corners, as two background layers: a clip-path
// cuts a border off square at a cut corner, so the diagonal is painted.
const techCutStrokes = (edge, c, bw) =>
  `linear-gradient(135deg,transparent calc(50% - 1px),${edge} calc(50% - 1px),${edge} calc(50% + ${bw}),transparent calc(50% + ${bw})) left top/${c} ${c} no-repeat border-box,` +
  `linear-gradient(135deg,transparent calc(50% - ${bw}),${edge} calc(50% - ${bw}),${edge} calc(50% + 1px),transparent calc(50% + 1px)) right bottom/${c} ${c} no-repeat border-box`;
const techCut = (c) => `clip-path:polygon(${c} 0,100% 0,100% calc(100% - ${c}),calc(100% - ${c}) 100%,0 100%,0 ${c});`;
const techFill = (tone, amt = 18) =>
  `linear-gradient(180deg,color-mix(in srgb,${tone} ${amt}%,var(--ui-deep-1)) 0%,color-mix(in srgb,${tone} ${amt * 0.6}%,var(--ui-deep-2)) 62%,color-mix(in srgb,${tone} ${amt * 0.4}%,var(--ui-deep-3)) 100%)`;
// A full plate: edge color via --plate-edge, fill via --plate-fill (states recolour those, never border/background).
const techPlate = (c = '0.5rem', deco = true) => `${techCut(c)}border:var(--ui-rim-w) solid var(--plate-edge);border-radius:0;
  background:${techCutStrokes('var(--plate-edge)', c, 'var(--ui-rim-w)')},${deco ? `linear-gradient(var(--plate-edge),var(--plate-edge)) right .22em top .22em/.55em 2px no-repeat padding-box,linear-gradient(var(--plate-edge),var(--plate-edge)) right .22em top .22em/2px .55em no-repeat padding-box,linear-gradient(var(--plate-edge),var(--plate-edge)) left .22em bottom .22em/.55em 2px no-repeat padding-box,linear-gradient(var(--plate-edge),var(--plate-edge)) left .22em bottom .22em/2px .55em no-repeat padding-box,repeating-linear-gradient(115deg,rgba(255,255,255,.035) 0 .08em,rgba(255,255,255,0) .08em .3em) padding-box,` : ''}var(--plate-fill) padding-box;
  box-shadow:inset 0 0 .9em color-mix(in srgb,var(--plate-edge) 22%,transparent),inset 0 .12em 0 rgba(255,255,255,.12);`;
// Hexagon (flat top/bottom) with all six sides stroked.
const techHexBg = (edge, bw, body) => ['to bottom right', 'to bottom left', 'to top right', 'to top left'].map((d, i) =>
  `linear-gradient(${d},transparent calc(50% - 1px),${edge} calc(50% - 1px),${edge} calc(50% + ${bw}),transparent calc(50% + ${bw})) ${i % 2 ? 'right' : 'left'} ${i < 2 ? 'top' : 'bottom'}/25.5% 50.5% no-repeat`).join(',') +
  `,linear-gradient(${edge},${edge}) center top/calc(50% + 2px) ${bw} no-repeat,linear-gradient(${edge},${edge}) center bottom/calc(50% + 2px) ${bw} no-repeat,${body}`;
const techHex = (edge, body, bw = 'var(--ui-edge)') => `clip-path:polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%);border:0;border-radius:0;background:${techHexBg(edge, bw, body)};`;

const CSS = `
@font-face{font-family:'Russo One';font-style:normal;font-weight:400;font-display:swap;src:url(${VF_RUSSO_WOFF2}) format('woff2')}
.vf-ui{
  --ui-ink:#070d1c;--ui-deep-1:#243a63;--ui-deep-2:#142243;--ui-deep-3:#0a1224;
  --ui-cyan:#4de8ff;--ui-cyan-hi:#a8f5ff;--ui-gold:#ffcd00;--ui-gold-hi:#ffe98f;--ui-ok:#4dffb0;
  --ui-danger:#ff5576;--ui-danger-hi:#ff96ab;--ui-violet:#9a78ff;--ui-slate:#8fa3c7;
  --ui-text:#f1f6ff;--ui-dim:#9fb0d0;
  --ui-edge:clamp(1.5px,.35vmin,3px);--ui-rim-w:clamp(2px,.55vmin,4px);
  --ui-text-outline:.06em .08em 0 var(--ui-ink),-.04em -.04em 0 var(--ui-ink),.04em -.04em 0 var(--ui-ink),-.04em .04em 0 var(--ui-ink);
  --font-ui:'Russo One','Segoe UI','Noto Sans',system-ui,sans-serif;
  position:fixed;inset:0;pointer-events:none;z-index:2147483600;color:var(--ui-text);font-family:var(--font-ui)}
.vf-ui *{box-sizing:border-box;font-family:inherit;-webkit-tap-highlight-color:transparent;user-select:none}
.vf-ui button{pointer-events:auto;cursor:pointer;color:inherit;font:inherit;padding:0}
.vf-top{position:absolute;top:0;left:0;right:0;display:flex;align-items:center;gap:1.4vmin;
  padding:calc(1.4vmin + env(safe-area-inset-top)) calc(2vmin + env(safe-area-inset-right)) 1vmin calc(2vmin + env(safe-area-inset-left))}
/* hex icon sockets */
.vf-icn{width:clamp(40px,7vmin,56px);aspect-ratio:1.1547;display:flex;align-items:center;justify-content:center;
  font-size:clamp(15px,3vmin,22px);color:var(--ui-cyan-hi);text-shadow:0 0 8px var(--ui-cyan);
  ${techHex('var(--ui-cyan)', 'radial-gradient(circle at 50% 35%,#1d3a6a,#0a1224)')};transition:transform .08s,filter .12s}
.vf-icn:hover{filter:brightness(1.25)}.vf-icn:active{transform:scale(.9)}
.vf-icn.off{color:var(--ui-slate);text-shadow:none}
/* level plate: hex number socket + name */
.vf-lvlplate{--plate-edge:var(--ui-cyan);--plate-fill:${techFill('#4de8ff')};${techPlate('.55rem')}
  display:flex;align-items:center;gap:1vmin;padding:.5vmin 1.6vmin .5vmin .6vmin;min-width:0;flex:0 1 auto}
.vf-lvlnum{width:clamp(30px,5.4vmin,42px);aspect-ratio:1.1547;display:flex;align-items:center;justify-content:center;flex:0 0 auto;
  font-size:clamp(13px,2.6vmin,20px);color:var(--ui-ink);${techHex('var(--ui-gold-hi)', 'linear-gradient(180deg,#ffe98f,#ffcd00)')}}
.vf-name{font-size:clamp(11px,2.2vmin,17px);letter-spacing:.08em;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:var(--ui-text-outline)}
.vf-center{flex:1;display:flex;align-items:center;gap:1.2vmin;min-width:0}
/* Volt track: cut corners, ruler ticks every 10 %, cut fill + cost ghost */
.vf-bar{position:relative;flex:1;min-width:60px;height:clamp(16px,3vmin,24px);${techCut('.4rem')}border:var(--ui-edge) solid var(--ui-cyan);
  background:${techCutStrokes('var(--ui-cyan)', '.4rem', 'var(--ui-edge)')},repeating-linear-gradient(90deg,rgba(255,255,255,.22) 0 1px,transparent 1px 10%) padding-box,linear-gradient(180deg,var(--ui-deep-3),var(--ui-deep-2)) padding-box}
.vf-fillwrap{position:absolute;inset:0;${techCut('calc(.4rem - .58 * var(--ui-edge))')}}
.vf-fill{position:absolute;left:0;top:0;bottom:0;width:100%;transition:width .1s linear}
.vf-fill::after{content:'';position:absolute;inset:0 0 55% 0;background:linear-gradient(180deg,rgba(255,255,255,.45),rgba(255,255,255,0))}
.vf-ghost{position:absolute;top:0;bottom:0;width:0;background:repeating-linear-gradient(135deg,rgba(255,255,255,.85) 0 4px,rgba(255,255,255,.35) 4px 8px);opacity:0;transition:opacity .1s}
.vf-ghost.on{opacity:1}.vf-ghost.debt{background:repeating-linear-gradient(135deg,#ff5576 0 4px,#7a1028 4px 8px)}
.vf-bar.debt{border-color:var(--ui-danger);animation:vfPulse .5s ease-in-out infinite}
.vf-bar.over{border-color:var(--ui-gold);animation:vfPulse .3s ease-in-out infinite}
.vf-bar.hurt{animation:vfShake .25s linear}
@keyframes vfPulse{0%,100%{filter:brightness(.8)}50%{filter:brightness(1.5)}}
@keyframes vfShake{0%,100%{transform:translateX(0)}25%{transform:translateX(-4px)}50%{transform:translateX(4px)}75%{transform:translateX(-2px)}}
.vf-volt{font-size:clamp(13px,2.8vmin,21px);color:var(--ui-gold-hi);text-shadow:var(--ui-text-outline),0 0 10px rgba(255,205,0,.6);min-width:3.6em;text-align:right;white-space:nowrap}
.vf-btns{display:flex;gap:.6vmin}
/* narrow portrait: the Volt track gets its own full-width row under the plates */
@media (max-aspect-ratio:4/5){.vf-top{flex-wrap:wrap;row-gap:1.2vmin}.vf-lvlplate{flex:1 1 auto}.vf-center{order:10;flex:1 1 100%}.vf-bar{height:clamp(16px,2.6vmin,22px)}[data-act="editor"]{display:none}}
/* boss bar */
.vf-bossbar{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(2.4vmin + env(safe-area-inset-bottom));display:none;align-items:center;gap:1.2vmin;
  --plate-edge:var(--ui-danger);--plate-fill:${techFill('#ff5576', 22)};${techPlate('.5rem')}padding:.8vmin 1.8vmin}
.vf-bossbar.on{display:flex}
.vf-bossname{font-size:clamp(11px,2.2vmin,16px);letter-spacing:.1em;text-transform:uppercase;color:var(--ui-danger-hi);text-shadow:var(--ui-text-outline);white-space:nowrap}
.vf-pips{display:flex;gap:.6vmin}
.vf-pip{width:clamp(16px,3.4vmin,26px);height:clamp(10px,1.8vmin,14px);${techCut('.25rem')}background:var(--ui-danger);box-shadow:inset 0 2px 0 rgba(255,255,255,.4)}
.vf-pip.gone{background:rgba(143,163,199,.25);box-shadow:none}
.vf-bossbar.shield .vf-pip{background:var(--ui-cyan)}
/* boss intro banner */
.vf-intro{position:absolute;left:0;right:0;top:34%;display:none;flex-direction:column;align-items:center;gap:1vmin}
.vf-intro.on{display:flex}
.vf-intro .warn{font-size:clamp(12px,2.6vmin,18px);letter-spacing:.5em;color:var(--ui-danger);animation:vfBlink .25s steps(2) infinite;text-shadow:var(--ui-text-outline)}
.vf-intro .plate{--plate-edge:var(--ui-danger);--plate-fill:${techFill('#ff5576', 26)};${techPlate('.9rem')}padding:1.6vmin 6vmin;animation:vfSlide .45s cubic-bezier(.2,1.4,.4,1) both}
.vf-intro .nm{font-size:clamp(26px,7vmin,60px);letter-spacing:.06em;text-transform:uppercase;text-shadow:var(--ui-text-outline),0 0 18px rgba(255,85,118,.7)}
.vf-intro .tt{font-size:clamp(11px,2.2vmin,16px);letter-spacing:.2em;color:var(--ui-danger-hi);text-align:center;text-transform:uppercase}
@keyframes vfSlide{from{transform:translateX(-60vw) skewX(-12deg);opacity:0}to{transform:none;opacity:1}}
@keyframes vfBlink{50%{opacity:.25}}
/* result card */
.vf-msg{position:absolute;inset:0;display:none;align-items:center;justify-content:center;padding:0 4vw;background:radial-gradient(ellipse at center,rgba(7,13,28,.55),rgba(7,13,28,.85))}
.vf-card{pointer-events:auto;--plate-edge:var(--ui-cyan);--plate-fill:${techFill('#4de8ff', 20)};${techPlate('1rem')}
  width:min(92vw,520px);padding:2.6vmin 3vmin 3vmin;display:flex;flex-direction:column;align-items:center;gap:1.8vmin;animation:vfPop .35s cubic-bezier(.2,1.5,.4,1) both}
.vf-card.lose{--plate-edge:var(--ui-danger);--plate-fill:${techFill('#ff5576', 22)}}
@keyframes vfPop{from{transform:scale(.7);opacity:0}to{transform:none;opacity:1}}
.vf-card .big{font-size:clamp(28px,7.5vmin,58px);letter-spacing:.06em;text-transform:uppercase;color:var(--ui-cyan-hi);text-shadow:var(--ui-text-outline),0 0 20px rgba(77,232,255,.7)}
.vf-card .sub{font-size:clamp(11px,2.4vmin,17px);letter-spacing:.3em;text-transform:uppercase;color:var(--ui-dim)}
.vf-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1vmin;width:100%}
.vf-stat{--plate-edge:var(--ui-slate);--plate-fill:${techFill('#8fa3c7', 10)};${techPlate('.35rem', false)}padding:1vmin .6vmin;text-align:center}
.vf-stat .v{font-size:clamp(16px,3.6vmin,26px);color:var(--ui-gold-hi);text-shadow:var(--ui-text-outline)}
.vf-stat .l{font-size:clamp(9px,1.6vmin,12px);letter-spacing:.12em;text-transform:uppercase;color:var(--ui-dim)}
.vf-acts{display:flex;gap:1.4vmin;flex-wrap:wrap;justify-content:center;width:100%}
.vf-btn{--plate-edge:var(--ui-cyan);--plate-fill:${techFill('#4de8ff', 26)};${techPlate('.45rem', false)}
  min-height:44px;padding:1.2vmin 3.4vmin;font-size:clamp(13px,2.6vmin,19px);letter-spacing:.1em;text-transform:uppercase;text-shadow:var(--ui-text-outline);transition:transform .08s,filter .12s}
.vf-btn.primary{--plate-edge:var(--ui-gold);--plate-fill:linear-gradient(180deg,#ffe98f,#ffcd00 60%,#d9a400);color:var(--ui-ink);text-shadow:none}
.vf-btn:hover{filter:brightness(1.18)}.vf-btn:active{transform:scale(.94)}
.vf-btn:focus-visible,.vf-icn:focus-visible,.vf-lvl:focus-visible{outline:2px solid var(--ui-gold-hi);outline-offset:3px}
/* key legend */
.vf-keymap{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(2vmin + env(safe-area-inset-bottom));
  display:flex;gap:1.6vmin;align-items:flex-end;justify-content:center;flex-wrap:wrap;max-width:96vw;transition:opacity .6s,transform .6s;
  --plate-edge:color-mix(in srgb,var(--ui-cyan) 55%,transparent);--plate-fill:linear-gradient(180deg,rgba(20,34,67,.78),rgba(10,18,36,.82));${techPlate('.5rem', false)}padding:1vmin 1.8vmin}
.vf-keymap.hide{opacity:0;transform:translateX(-50%) translateY(20px)}
.vf-km{display:flex;flex-direction:column;align-items:center;gap:.5vmin}
.vf-km.used .lbl{color:var(--ui-ok)}
.vf-km .lbl{font-size:clamp(8px,1.5vmin,11px);letter-spacing:.1em;text-transform:uppercase;color:var(--ui-dim);white-space:nowrap}
.vf-km .keys{display:flex;gap:.4vmin;align-items:center}
.vf-km .or{color:var(--ui-slate);font-size:clamp(8px,1.4vmin,10px)}
.vf-cap{--plate-edge:var(--ui-slate);--plate-fill:linear-gradient(180deg,#1c2c52,#0e1730);${techPlate('.25rem', false)}
  min-width:clamp(22px,4.4vmin,36px);height:clamp(22px,4.4vmin,36px);padding:0 .7vmin;display:flex;align-items:center;justify-content:center;
  font-size:clamp(9px,1.7vmin,13px);color:var(--ui-text);transition:filter .07s}
.vf-cap.on{--plate-edge:var(--ui-ok);--plate-fill:linear-gradient(180deg,#4dffb0,#1fae73);color:var(--ui-ink)}
/* touch controls */
.vf-ui.vf-no-touch .vf-controls{display:none}
.vf-controls{position:absolute;left:0;right:0;bottom:0;display:flex;justify-content:space-between;align-items:flex-end;
  padding:calc(2vmin) calc(2vmin + env(safe-area-inset-right)) calc(2.2vmin + env(safe-area-inset-bottom)) calc(2vmin + env(safe-area-inset-left))}
.vf-pad{display:flex;gap:1.4vmin}
.vf-key{width:clamp(56px,12vmin,84px);height:clamp(56px,12vmin,84px);display:flex;align-items:center;justify-content:center;font-size:clamp(18px,4vmin,28px);
  --plate-edge:color-mix(in srgb,var(--ui-cyan) 70%,transparent);--plate-fill:linear-gradient(180deg,rgba(29,58,106,.6),rgba(10,18,36,.6));${techPlate('.6rem', false)}color:var(--ui-cyan-hi)}
.vf-key.on{--plate-edge:var(--ui-cyan-hi);--plate-fill:linear-gradient(180deg,rgba(77,232,255,.45),rgba(20,60,110,.6));transform:scale(.94)}
.vf-right{display:grid;grid-template-columns:repeat(2,auto);gap:1.2vmin}
.vf-act{width:clamp(60px,13vmin,92px);aspect-ratio:1.1547;display:flex;align-items:center;justify-content:center;font-size:clamp(10px,2vmin,14px);letter-spacing:.04em;color:var(--ui-ink)}
.vf-act.on,.vf-act:active{transform:scale(.92);filter:brightness(1.3)}
.vf-jump{${techHex('#e8fbff', 'radial-gradient(circle at 50% 35%,#a8f5ff,#2a9fd0)', 'var(--ui-rim-w)')}}
.vf-dash{${techHex('#efe6ff', 'radial-gradient(circle at 50% 35%,#c9b4ff,#6a3fd0)', 'var(--ui-rim-w)')}}
.vf-beam{${techHex('#fff6c8', 'radial-gradient(circle at 50% 35%,#ffe98f,#d9a400)', 'var(--ui-rim-w)')}}
.vf-burst{${techHex('#efe6ff', 'radial-gradient(circle at 50% 35%,#b08bff,#7a3fd0)', 'var(--ui-rim-w)')}}
/* stage select */
.vf-modal{position:absolute;inset:0;background:rgba(4,8,18,.84);backdrop-filter:blur(6px);pointer-events:auto;display:none;overflow-y:auto;
  flex-direction:column;align-items:center;justify-content:safe center;gap:2.4vmin;padding:calc(3vmin + env(safe-area-inset-top)) 4vw calc(3vmin + env(safe-area-inset-bottom))}
.vf-modal.open{display:flex}
.vf-modal h2{margin:0;font-weight:400;letter-spacing:.14em;text-transform:uppercase;font-size:clamp(22px,5.5vmin,42px);color:var(--ui-cyan-hi);text-shadow:var(--ui-text-outline),0 0 18px rgba(77,232,255,.7)}
.vf-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1.6vmin;width:min(92vw,620px,calc((100vh - 170px) * 1.25))}
.vf-lvl{--plate-edge:var(--ui-cyan);--plate-fill:${techFill('#4de8ff', 16)};${techPlate('.6rem')}
  aspect-ratio:1.75;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.4vmin;transition:transform .08s,filter .12s}
.vf-lvl:hover{filter:brightness(1.2)}.vf-lvl:active{transform:scale(.95)}
.vf-lvl.boss{--plate-edge:var(--ui-danger);--plate-fill:${techFill('#ff5576', 18)}}
.vf-lvl.cur{--plate-edge:var(--ui-gold)}
.vf-lvl .n{font-size:clamp(20px,5vmin,36px);text-shadow:var(--ui-text-outline)}
.vf-lvl .nm{font-size:clamp(8px,1.6vmin,11px);letter-spacing:.06em;text-transform:uppercase;color:var(--ui-dim);text-align:center;padding:0 1vmin}
.vf-lvl .tag{font-size:clamp(8px,1.4vmin,10px);letter-spacing:.2em;color:var(--ui-danger-hi)}
.vf-lvl.locked{--plate-edge:var(--ui-slate);opacity:.4;filter:grayscale(.8);cursor:default}
`;

// Every action the legend can teach. A level lists the ones it needs
// (`legend: ['move','jump','beam']`); a level without one shows no legend.
const LEGEND = {
  move: { label: 'Move', keys: [['A', 'left'], ['D', 'right']] },
  jump: { label: 'Jump', keys: [['Space', 'jump']] },
  dash: { label: 'Dash', keys: [['E', 'dash']], alt: [['Shift', 'dash']] },
  beam: { label: 'Charge shot', keys: [['J', 'beam']], alt: [['LMB', 'beam']], hold: true },
  radial: { label: 'Discharge', keys: [['K', 'radial']], alt: [['RMB', 'radial']], hold: true }
};

export class UI {
  constructor() { this.cb = {}; this.held = { left: false, right: false }; this.legend = null; this.used = {}; }

  mount(root, cb) {
    this.cb = cb || {};
    const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
    const isTouch = (navigator.maxTouchPoints > 0) || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || ('ontouchstart' in window);
    const el = document.createElement('div'); el.className = 'vf-ui' + (isTouch ? '' : ' vf-no-touch'); el.innerHTML = `
      <div class="vf-top">
        <button class="vf-icn" data-act="levels" title="Stages (Esc)" aria-label="Stages">▦</button>
        <div class="vf-lvlplate"><div class="vf-lvlnum" data-id="num">1</div><div class="vf-name" data-id="name">Stage</div></div>
        <div class="vf-center">
          <div class="vf-bar"><div class="vf-fillwrap"><div class="vf-fill" data-id="fill"></div><div class="vf-ghost" data-id="ghost"></div></div></div>
          <div class="vf-volt" data-id="volt">100%</div>
        </div>
        <div class="vf-btns">
          <button class="vf-icn" data-act="editor" title="Level editor (F2)" aria-label="Level editor">✎</button>
          <button class="vf-icn" data-act="mute" title="Sound (M)" aria-label="Sound">♪</button>
          <button class="vf-icn" data-act="pause" title="Pause (Esc)" aria-label="Pause">❚❚</button>
        </div>
      </div>
      <div class="vf-bossbar" data-id="bossbar"><div class="vf-bossname" data-id="bossname"></div><div class="vf-pips" data-id="pips"></div></div>
      <div class="vf-intro" data-id="intro"><div class="warn">⚠ WARNING ⚠</div><div class="plate"><div class="nm" data-id="introname"></div><div class="tt" data-id="introtitle"></div></div></div>
      <div class="vf-msg" data-id="msg">
        <div class="vf-card" data-id="card">
          <div class="big" data-id="msgbig"></div><div class="sub" data-id="msgsub"></div>
          <div class="vf-stats" data-id="stats"></div>
          <div class="vf-acts" data-id="acts"></div>
        </div>
      </div>
      <div class="vf-controls">
        <div class="vf-pad">
          <button class="vf-key" data-pad="left" aria-label="Left">◀</button>
          <button class="vf-key" data-pad="right" aria-label="Right">▶</button>
        </div>
        <div class="vf-right">
          <button class="vf-act vf-beam" data-hold="beam">BEAM</button>
          <button class="vf-act vf-burst" data-hold="burst">BURST</button>
          <button class="vf-act vf-dash" data-tap="dash">DASH</button>
          <button class="vf-act vf-jump" data-tap="jump">JUMP</button>
        </div>
      </div>
      <div class="vf-keymap hide" data-id="keymap"></div>
      <div class="vf-modal" data-id="modal">
        <h2>Select stage</h2><div class="vf-grid" data-id="grid"></div>
        <button class="vf-btn" data-act="closeModal">Close</button>
      </div>`;
    root.appendChild(el);
    this.el = el; this.$ = (id) => el.querySelector(`[data-id="${id}"]`);
    this._bar = el.querySelector('.vf-bar');

    el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); this._act(b.getAttribute('data-act')); }));
    el.querySelectorAll('[data-pad]').forEach((b) => {
      const dir = b.getAttribute('data-pad');
      const dn = (e) => { e.preventDefault(); e.stopPropagation(); this.held[dir] = true; b.classList.add('on'); this._move(); };
      const up = (e) => { e.stopPropagation(); this.held[dir] = false; b.classList.remove('on'); this._move(); };
      b.addEventListener('pointerdown', dn); b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up);
    });
    el.querySelectorAll('[data-tap]').forEach((b) => {
      const act = b.getAttribute('data-tap');
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (act === 'jump') this.cb.jump && this.cb.jump(); else this.cb.dash && this.cb.dash(); });
    });
    el.querySelectorAll('[data-hold]').forEach((b) => {
      const which = b.getAttribute('data-hold');
      const dn = (e) => { e.preventDefault(); e.stopPropagation(); this.cb.hold && this.cb.hold(which, true); b.classList.add('on'); };
      const up = (e) => { e.stopPropagation(); this.cb.hold && this.cb.hold(which, false); b.classList.remove('on'); };
      b.addEventListener('pointerdown', dn); b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up);
    });
  }

  _act(a) {
    if (a === 'levels' || a === 'pause') this.cb.openLevels && this.cb.openLevels();
    else if (a === 'closeModal') this.closeModal();
    else if (a === 'editor') this.cb.openEditor && this.cb.openEditor();
    else if (a === 'mute') this.cb.toggleMute && this.cb.toggleMute();
  }
  _move() { const d = (this.held.right ? 1 : 0) - (this.held.left ? 1 : 0); this.cb.move && this.cb.move(d); }

  update(m) {
    const num = this.$('num'), name = this.$('name');
    if (num.textContent !== String(m.levelNum)) num.textContent = m.levelNum;
    if (name.textContent !== m.levelName) name.textContent = m.levelName;
    const v = m.volt, f = this.$('fill'), vt = this.$('volt'), bar = this._bar;
    f.style.width = `${Math.max(0, Math.min(100, v))}%`;
    bar.classList.toggle('debt', v < 0); bar.classList.toggle('over', v > 100);
    if (v < 0) { f.style.background = 'var(--ui-danger)'; vt.textContent = `DEBT ${Math.ceil(v)}%`; vt.style.color = 'var(--ui-danger-hi)'; }
    else if (v > 100) { f.style.background = 'linear-gradient(90deg,#ffcd00,#fff7c0,#ffe98f)'; vt.textContent = `${Math.ceil(v)}%${m.over ? ' ⚡' : ''}`; vt.style.color = '#fff2a0'; }
    else {
      f.style.background = v <= 25 ? 'linear-gradient(90deg,#ff5576,#ff9a3c)' : v <= 55 ? 'linear-gradient(90deg,#4de8ff,#ffcd00)' : 'linear-gradient(90deg,#4de8ff,#a8f5ff 55%,#ffcd00)';
      vt.textContent = `${Math.ceil(v)}%`; vt.style.color = v <= 25 ? 'var(--ui-danger-hi)' : '';
    }
    // cost ghost: the slice of the bar the charging shot will burn
    const g = this.$('ghost');
    if (m.cost && v > 0) {
      const hi = Math.min(100, v), lo = Math.max(0, v - m.cost.amount);
      g.style.left = `${lo}%`; g.style.width = `${Math.max(0.6, hi - lo)}%`;
      g.classList.add('on'); g.classList.toggle('debt', m.cost.debt);
    } else g.classList.remove('on');
    const mb = this.el.querySelector('[data-act="mute"]'); if (mb) mb.classList.toggle('off', !!m.muted);
    // boss bar
    const bb = this.$('bossbar');
    if (m.boss && m.boss.alive && this._bossOn) {
      bb.classList.add('on'); bb.classList.toggle('shield', !!m.boss.shielded);
      const key = `${m.boss.armor}/${m.boss.maxArmor}`;
      if (this._pipKey !== key) {
        this._pipKey = key;
        this.$('pips').innerHTML = Array.from({ length: m.boss.maxArmor }, (_, i) => `<div class="vf-pip${i < m.boss.armor ? '' : ' gone'}"></div>`).join('');
      }
    } else bb.classList.remove('on');
  }

  hurt() { const b = this._bar; b.classList.remove('hurt'); void b.offsetWidth; b.classList.add('hurt'); }

  showBossIntro(name, title) {
    this.$('introname').textContent = name; this.$('introtitle').textContent = title;
    this.$('intro').classList.add('on');
    this._bossOn = true; this._pipKey = null; this.$('bossname').textContent = name;
  }
  hideBossIntro() { this.$('intro').classList.remove('on'); }
  hideBoss() { this.hideBossIntro(); this._bossOn = false; this.$('bossbar').classList.remove('on'); }

  // legend: array of LEGEND keys, or null to hide. Each action turns green once
  // used; when every action has been used the legend slides away.
  showKeymap(legend) {
    const km = this.$('keymap');
    this.legend = legend && legend.length ? legend : null; this.used = {}; clearTimeout(this._kmT);
    if (!this.legend) { km.classList.add('hide'); km.innerHTML = ''; this._caps = null; return; }
    const cap = (k) => `<span class="vf-cap" data-k="${k[1]}">${k[0]}</span>`;
    km.innerHTML = this.legend.map((id) => {
      const L = LEGEND[id];
      return `<div class="vf-km" data-legend="${id}"><div class="keys">${L.keys.map(cap).join('')}${L.alt ? `<span class="or">/</span>${L.alt.map(cap).join('')}` : ''}</div><div class="lbl">${L.label}${L.hold ? ' (hold)' : ''}</div></div>`;
    }).join('');
    this._caps = [...km.querySelectorAll('.vf-cap[data-k]')];
    km.classList.remove('hide');
  }
  // map: { left, right, jump, dash, beam, radial } booleans → lit key-caps
  setActive(map) {
    if (!this._caps) return;
    for (const c of this._caps) {
      const on = !!map[c.getAttribute('data-k')];
      if (c.classList.contains('on') !== on) c.classList.toggle('on', on);
    }
    if (!this.legend) return;
    const act = { move: map.left || map.right, jump: map.jump, dash: map.dash, beam: map.beam, radial: map.radial };
    let all = true;
    for (const id of this.legend) {
      if (act[id] && !this.used[id]) { this.used[id] = true; const n = this.el.querySelector(`[data-legend="${id}"]`); if (n) n.classList.add('used'); }
      if (!this.used[id]) all = false;
    }
    if (all && !this._kmT) this._kmT = setTimeout(() => { this.$('keymap').classList.add('hide'); }, 1800);
  }

  showMessage(big, sub, cls, actions, stats) {
    const msg = this.$('msg');
    this.$('card').className = 'vf-card ' + (cls || '');
    this.$('msgbig').textContent = big;
    this.$('msgsub').textContent = sub || '';
    const st = this.$('stats');
    st.innerHTML = '';
    (stats || []).forEach((s) => { const d = document.createElement('div'); d.className = 'vf-stat'; const v = document.createElement('div'); v.className = 'v'; v.textContent = s.value; const l = document.createElement('div'); l.className = 'l'; l.textContent = s.label; d.append(v, l); st.appendChild(d); });
    st.style.display = stats && stats.length ? '' : 'none';
    const ac = this.$('acts'); ac.innerHTML = '';
    (actions || []).forEach((a, i) => { const b = document.createElement('button'); b.className = 'vf-btn' + (i === 0 && !a.alt ? ' primary' : ''); b.textContent = a.label; b.addEventListener('click', (e) => { e.stopPropagation(); a.onClick(); }); ac.appendChild(b); });
    msg.style.display = 'flex';
    this.$('keymap').classList.add('hide'); // the legend never shows through a card
    const first = ac.querySelector('button'); if (first) setTimeout(() => first.focus({ preventScroll: true }), 50);
  }
  hideMessage() { this.$('msg').style.display = 'none'; }

  openModal(levels, unlocked, current) {
    const grid = this.$('grid'); grid.innerHTML = '';
    levels.forEach((lv, i) => {
      const locked = i >= unlocked; const b = document.createElement('button');
      const boss = !!lv.boss;
      b.className = 'vf-lvl' + (locked ? ' locked' : '') + (boss ? ' boss' : '') + (i === current ? ' cur' : '');
      const n = document.createElement('div'); n.className = 'n'; n.textContent = String(i + 1);
      const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = lv.name;
      b.append(n, nm);
      if (boss) { const t = document.createElement('div'); t.className = 'tag'; t.textContent = 'BOSS'; b.appendChild(t); }
      if (locked) b.disabled = true;
      else b.addEventListener('click', (e) => { e.stopPropagation(); this.closeModal(); this.cb.selectLevel && this.cb.selectLevel(i); });
      grid.appendChild(b);
    });
    this.$('modal').classList.add('open');
  }
  closeModal() { this.$('modal').classList.remove('open'); }
  isModalOpen() { return this.$('modal').classList.contains('open'); }
}
