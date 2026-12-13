// extractRender.js — the Storm Dynamo and the charge-up on it. Built for weak devices: ONE glow baked into a small bitmap
// once, a handful of the painted bolts, a capped ring of rising rocks and one painted aura. No blur, no filters, no
// full-screen passes, no gradients made per frame. Every piece has a code-drawn stand-in until its painting is in.

import { sprite, drawSprite } from './art.js';
import { onCanvasReset } from './canvasReset.js';
import { EXTRACT, dynamoAt, formOf } from './extract.js';

const INK = '#0a0812';
/** The three power forms: body colours (rim, mid, tuft tips), glow, the aura's flames outside-in, the lightning tint. */
export const FORMS = [null,
  { rim: '#ffb300', mid: '#ffe66a', tip: '#ff6a00', glow: '255,176,30', aura: ['#ff7a00', '#ffd23a', '#fff6c0'], bolt: null }, // gold
  { rim: '#18a8ff', mid: '#7fdcff', tip: '#0b49d8', glow: '56,190,255', aura: ['#1464ff', '#38d9ff', '#e8fdff'], bolt: '#2fb4ff' }, // storm blue
  { rim: '#9b45ff', mid: '#cf9dff', tip: '#5b0fc4', glow: '186,110,255', aura: ['#6d1fd1', '#c07bff', '#ffffff'], bolt: '#a855ff' } // violet-white
];
const TAU = Math.PI * 2;
const H = 260; // the dynamo's height in world units
// The painting's dais ends 18 px (of 420) above its bottom edge: below it only a narrow pipe stub reaches down. Standing on the
// stub's tip left the dais floating over the floor (owner, 2026-12-02), so the painted unit is set down by the stub and a little
// more, into the floor plate's lip, as the painted checkpoint is. The code drawing stands on its own base.
const SINK = (18 / 420) * H + 6;
const sinkOf = () => (sprite('prop/extractor-on') ? SINK : 0);
// where the lightning leaves the pylons: the painting's insulator balls, or the code drawing's (heights above the unit's foot)
const tips = () => (sprite('prop/extractor-on') ? { x: 31, y: 236 - SINK, low: 52, lowY: 120 - SINK } : { x: 66, y: 180, low: 92, lowY: 40 });
const hash = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

const _glows = new Map();
onCanvasReset(() => _glows.clear());
const glow = (form) => {
  const rgb = FORMS[form].glow, hit = _glows.get(form);
  if (hit) return hit;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,240,0.95)'); g.addColorStop(0.35, `rgba(${rgb},0.6)`); g.addColorStop(0.7, `rgba(${rgb},0.18)`); g.addColorStop(1, `rgba(${rgb},0)`);
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  _glows.set(form, c);
  return c;
};
const drawGlow = (ctx, x, y, rx, ry, a, form = 1) => { ctx.globalAlpha = a; ctx.drawImage(glow(form), x - rx, y - ry, rx * 2, ry * 2); ctx.globalAlpha = 1; };

// A painted bolt in another colour, keeping its light and ink: tinted once, then reused.
const _tints = new Map();
onCanvasReset(() => _tints.clear());
export const tinted = (key, img, col) => {
  if (!col) return img;
  const id = key + col, hit = _tints.get(id);
  if (hit) return hit;
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0);
  x.globalCompositeOperation = 'color'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'destination-in'; x.drawImage(img, 0, 0);
  _tints.set(id, c);
  return c;
};

/** The painted unit, or until it is painted: a riveted dais with two coil pylons curving into a cradle. */
const drawUnit = (ctx, x, y, state, time) => {
  const s = sprite(`prop/extractor-${state}`);
  if (s) { drawSprite(ctx, s, x, y + sinkOf(), H / s.meta.h, 1, 'feet'); return; }
  const lit = state !== 'off', full = state === 'full';
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (const side of [-1, 1]) { // the pylons
    const path = () => { ctx.beginPath(); ctx.moveTo(side * 92, -20); ctx.quadraticCurveTo(side * 128, -110, side * 70, -176); };
    path(); ctx.strokeStyle = INK; ctx.lineWidth = 24; ctx.stroke();
    path(); ctx.strokeStyle = '#5a6384'; ctx.lineWidth = 15; ctx.stroke();
    for (let i = 1; i <= 4; i++) { // coil rings
      const k = i / 5, px = side * ((1 - k) * (1 - k) * 92 + 2 * (1 - k) * k * 128 + k * k * 70), py = (1 - k) * (1 - k) * -20 + 2 * (1 - k) * k * -110 + k * k * -176;
      ctx.beginPath(); ctx.ellipse(px, py, 17, 7, side * 0.25, 0, TAU); ctx.fillStyle = full ? '#ff9a2e' : '#a86a3a'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(side * 66, -180, 15, 0, TAU); ctx.fillStyle = full ? '#fff6c0' : lit ? '#ffe27a' : '#6a7090'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(-118, 0); ctx.lineTo(-100, -24); ctx.lineTo(100, -24); ctx.lineTo(118, 0); ctx.closePath();
  ctx.fillStyle = '#434d70'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, -24, 66, 9, 0, 0, TAU); ctx.fillStyle = full ? '#fff6c0' : lit ? '#5ff0e0' : '#2a5a66'; ctx.fill(); ctx.stroke();
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(i * 40, -9, 4.5, 0, TAU); ctx.fillStyle = lit && ((time * 5 + i) | 0) % 2 === 0 ? '#ffd23a' : '#e8dcc0'; ctx.fill(); }
  ctx.restore();
};

/** A painted bolt from (x0,y0) to (x1,y1); a plain zig-zag until the sheet is in. */
const bolt = (ctx, x0, y0, x1, y1, seed, thick, col = null) => {
  const len = Math.hypot(x1 - x0, y1 - y0);
  if (len < 8) return;
  const key = hash(seed) < 0.5 ? 'fx/hero-bolt-1' : 'fx/hero-bolt-5', spr = sprite(key);
  ctx.save(); ctx.translate(x0, y0); ctx.rotate(Math.atan2(y1 - y0, x1 - x0));
  if (spr) ctx.drawImage(tinted(key, spr.img, col), 0, -thick / 2, len, thick);
  else {
    ctx.beginPath(); ctx.moveTo(0, 0);
    for (let i = 1; i < 6; i++) ctx.lineTo((len * i) / 6, (hash(seed + i) - 0.5) * thick * 1.4);
    ctx.lineTo(len, 0);
    ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = col || '#fff2a8'; ctx.lineWidth = 2.5; ctx.stroke();
  }
  ctx.restore();
};

/** The unit in the stage (behind the hero): asleep while sealed, awake once the guard is down, blazing late in the charge. */
export const drawDynamo = (ctx, world, x, time) => {
  if (!world.exit) return;
  const d = dynamoAt(world);
  const state = x ? (x.phase === 'roll' || x.p < 0.55 ? 'on' : 'full') : world.exitLocked ? 'off' : 'on';
  if (!world.exitLocked) drawGlow(ctx, d.x, d.y - 40, 150, 70, x ? 0.5 + x.p * 0.4 : 0.22 + 0.08 * Math.sin(time * 4));
  drawUnit(ctx, d.x, d.y, state, time);
  if (!x && !world.exitLocked) { // "get in": three chevrons dropping into the cradle
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const y = d.y - H - 40 + i * 26, on = ((time * 4) | 0) % 3 === i;
      for (const [c, w] of [[INK, 11], [on ? '#ffd23a' : '#e8dcc0', 5]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(d.x - 18, y); ctx.lineTo(d.x, y + 14); ctx.lineTo(d.x + 18, y); ctx.stroke(); }
    }
    ctx.restore();
  }
};

/** One jagged flame outline around (cx, cy): spikes licking upwards, re-rolled a dozen times a second. */
const flame = (ctx, cx, cy, rx, ry, time, seed, fill, line = 0) => {
  const n = 22, tick = Math.floor(time * 14);
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU - Math.PI / 2, up = Math.max(0, -Math.sin(a));
    const spike = i % 2 ? 1 + hash(seed + tick * 7 + (i % n)) * (0.35 + up * 0.9) : 0.8;
    const px = cx + Math.cos(a) * rx * spike, py = cy + Math.sin(a) * ry * spike * (1 + up * 0.35);
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath();
  if (line) { ctx.strokeStyle = INK; ctx.lineWidth = line * 2.2; ctx.stroke(); ctx.strokeStyle = fill; ctx.lineWidth = line; ctx.stroke(); }
  else { ctx.fillStyle = fill; ctx.fill(); }
};

/** The painted aura's heart sits this far up from its bottom edge: that point goes on the ball. */
const AURA_HEART = 0.18;

/** Behind the hero: the aura. */
export const drawAura = (ctx, player, x, time) => {
  if (!x || x.phase === 'roll') return;
  const p = x.phase === 'launch' ? 1 : x.p, beat = 1 + x.pulse * 0.28 + Math.sin(time * 26) * 0.05 * p;
  const cx = player.cx, cy = player.cy, form = formOf(x), [outer, middle, core] = FORMS[form].aura;
  // the electricity level: the aura steps up with each form and swells a little inside it
  const rx = (22 + 18 * form + 14 * p) * beat, ry = (26 + 26 * form + 22 * p) * beat;
  drawGlow(ctx, cx, cy, rx * 2.3, ry * 1.9, 0.55 + 0.35 * p, form);
  // both flicker frames are asked for at once, so the second never pops in half way
  const a = sprite(`fx/aura-${form}a`), b = sprite(`fx/aura-${form}b`);
  if (a && b) {
    const s = Math.floor(time * 9) % 2 ? b : a;
    const h = ry * 2.9, w = (h * s.meta.w) / s.meta.h;
    ctx.save(); ctx.globalAlpha = 0.92; ctx.drawImage(s.img, cx - w / 2, cy - h * (1 - AURA_HEART), w, h); ctx.restore();
    return;
  }
  ctx.save(); ctx.globalAlpha = 0.85;
  flame(ctx, cx, cy, rx * 1.12, ry * 1.1, time, 3, outer);
  flame(ctx, cx, cy, rx * 0.86, ry * 0.82, time, 19, middle);
  ctx.globalAlpha = 0.9;
  flame(ctx, cx, cy, rx * 0.56, ry * 0.5, time, 41, core);
  ctx.restore();
};

/** In front of the hero: lightning from the pylons, pebbles torn off the floor, shock rings, the charge dial, the lift-off. */
export const drawExtractFront = (ctx, player, x, time, reduced) => {
  if (!x || x.phase === 'roll') return;
  const d = x.dynamo, p = x.phase === 'launch' ? 1 : x.p, cx = player.cx, cy = player.cy;
  const form = formOf(x), F = FORMS[form];
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // pebbles and flecks rising, more the fuller it gets
  const n = reduced ? 6 : 8 + Math.round(p * 12);
  const rocks = [sprite('fx/rock-1'), sprite('fx/rock-2'), sprite('fx/rock-3')];
  for (let i = 0; i < n; i++) {
    const k = (time * (0.5 + hash(i) * 0.9) + hash(i * 7)) % 1;
    const px = d.x + (hash(i * 3) - 0.5) * 260, py = d.y - k * (120 + 170 * p), s = (3 + hash(i * 5) * 7) * (1 - k);
    const rock = rocks[i % 3];
    if (rock) {
      if (s < 0.6) continue;
      const h = s * 2.4, w = (h * rock.meta.w) / rock.meta.h;
      ctx.save(); ctx.translate(px, py); ctx.rotate(hash(i * 11) * TAU + time * (hash(i * 13) - 0.5) * 3); ctx.drawImage(rock.img, -w / 2, -h / 2, w, h); ctx.restore();
      continue;
    }
    ctx.fillStyle = INK; ctx.fillRect(px - s / 2 - 1.5, py - s / 2 - 1.5, s + 3, s + 3);
    ctx.fillStyle = i % 3 ? F.aura[1] : '#e8dcc0'; ctx.fillRect(px - s / 2, py - s / 2, s, s);
  }
  // the pylons feed it
  const tick = Math.floor(time * 16), tip = tips();
  for (const side of [-1, 1]) {
    bolt(ctx, d.x + side * tip.x, d.y - tip.y, cx + side * 10, cy - 6, tick * 3 + side, 12 + 6 * form + 6 * p, F.bolt);
    if (form > 1) bolt(ctx, d.x + side * tip.low, d.y - tip.lowY, cx + side * 8, cy + 10, tick * 5 + side * 9, 8 + 5 * form + 5 * p, F.bolt);
  }
  // crackle thrown off the ball
  const arcs = reduced ? 2 : 1 + form * 2;
  for (let i = 0; i < arcs; i++) {
    const a = hash(tick + i * 13) * TAU, r = 44 + 22 * form + 14 * p + hash(tick * 2 + i) * 30;
    bolt(ctx, cx + Math.cos(a) * 30, cy + Math.sin(a) * 30, cx + Math.cos(a) * r, cy + Math.sin(a) * r, tick + i, 6 + 3 * form + 2 * p, F.bolt);
  }
  // shock rings pushed out along the floor, one per half second (and one per press)
  const rings = [(time * 2) % 1, (time * 2 + 0.5) % 1];
  if (x.pulse > 0) rings.push(1 - x.pulse);
  const ring = sprite('fx/lift-ring');
  for (const k of rings) {
    ctx.globalAlpha = (1 - k) * (0.35 + 0.5 * p);
    if (ring) {
      const rw = 60 + k * (130 + 90 * p), rh = 10 + k * 26;
      ctx.drawImage(tinted('fx/lift-ring', ring.img, F.bolt), d.x - rw * 1.06, d.y - 6 - rh * 1.4, rw * 2.12, rh * 2.8);
      continue;
    }
    ctx.beginPath(); ctx.ellipse(d.x, d.y - 6, 60 + k * (130 + 90 * p), 10 + k * 26, 0, 0, TAU);
    ctx.strokeStyle = F.aura[1]; ctx.lineWidth = 2 + 6 * (1 - k); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (x.burst > 0) { // a new form breaks out: a jagged shock ring bursting off the ball
    const k = 1 - x.burst;
    ctx.globalAlpha = x.burst;
    const burst = sprite('fx/lift-burst');
    if (burst) { const r = (40 + k * 210) * 1.15; ctx.drawImage(tinted('fx/lift-burst', burst.img, F.bolt), cx - r, cy - r, r * 2, r * 2); }
    else flame(ctx, cx, cy, 40 + k * 210, 40 + k * 190, time, 7, F.aura[1], 4 + 9 * x.burst);
    ctx.globalAlpha = 1;
  }
  if (x.phase === 'launch') { // the column that takes it up
    const k = Math.min(1, x.t / (x.launch || EXTRACT.launch)), w = 36 + 90 * Math.sin(Math.min(1, k * 1.4) * Math.PI);
    const column = sprite('fx/lift-column');
    if (column) {
      // tiled upwards, so the ripples keep their shape however tall the lift gets
      const cw = w * 1.35, ch = (cw * column.meta.h) / column.meta.w, art = tinted('fx/lift-column', column.img, F.bolt);
      ctx.globalAlpha = 0.95 * (1 - k * 0.35);
      for (let y = d.y - ((time * 900) % ch); y > cy - 1200 - ch; y -= ch) {
        const top = y - ch, h = Math.min(ch, d.y - top);
        ctx.drawImage(art, 0, 0, art.width, (art.height * h) / ch, d.x - cw / 2, top, cw, h + 1);
      }
      // the piece just above the floor, so no gap opens as the tiles scroll up
      const foot = (time * 900) % ch;
      if (foot > 0) ctx.drawImage(art, 0, 0, art.width, (art.height * foot) / ch, d.x - cw / 2, d.y - foot, cw, foot);
    } else for (const [col, f] of [[F.aura[0], 1], [F.aura[1], 0.68], [F.aura[2], 0.34]]) { ctx.fillStyle = col; ctx.globalAlpha = 0.9 * (1 - k * 0.35); ctx.fillRect(d.x - (w * f) / 2, cy - 1200, w * f, d.y - cy + 1200); }
    ctx.globalAlpha = 1;
    drawGlow(ctx, d.x, d.y - 10, 220, 80, 1 - k, form);
  }
  ctx.restore();
};
