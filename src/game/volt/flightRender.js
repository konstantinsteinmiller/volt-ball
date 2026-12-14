// flightRender.js — the airship stage on screen: the skimmer with the ball in its cockpit, the flying foes (painted strips,
// air/* art), lasers, rockets, the fortress and the crash. Clouds rush past so the flight is felt. Every piece has an inked
// stand-in until its painting is in.

import { sprite, drawBand } from './art.js';
import { flying, SHIP, GATE } from './flight.js';
import { strokeBolt, frameSeed } from './render.js';

const TAU = Math.PI * 2;
const INK = '#120e1a';

const blob = (ctx, x, y, w, h, col) => { ctx.fillStyle = col; ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(x, y, w / 2, h / 2, 0, 0, TAU); ctx.fill(); ctx.stroke(); };
const art = (ctx, key, x, y, w, rot = 0, flip = false) => {
  const s = sprite(key);
  if (!s) return false;
  const h = (w * s.meta.h) / s.meta.w;
  ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); if (flip) ctx.scale(-1, 1);
  ctx.drawImage(s.img, -w / 2, -h / 2, w, h);
  ctx.restore();
  return true;
};
/** A painted exhaust flame pointing left, flickering. */
const flame = (ctx, x, y, len, time, seed) => {
  const s = sprite('rig/booster-flame');
  const k = 1 + Math.sin(time * 37 + seed) * 0.16 + Math.sin(time * 61 + seed * 3) * 0.08;
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 2);
  if (s) { const h = len * k, w = (h * s.meta.w) / s.meta.h; ctx.drawImage(s.img, -w / 2, 0, w, h); }
  else { ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(0, len * k); ctx.lineTo(6, 0); ctx.closePath(); ctx.fill(); }
  ctx.restore();
};

/** Clouds and wind streaks rushing past while the ship is under way. */
export const drawSkyRush = (ctx, f, view, time) => {
  if (!f || !flying(f) || f.stage === 'takeoff') return;
  const moving = f.stage === 'cruise' ? 1 : 0.55;
  ctx.save();
  const cloud = sprite('fx/strike-cloud');
  for (let i = 0; i < 4; i++) {
    const w = 190 + (i % 3) * 70, span = view.w + w * 2;
    const x = view.camX + view.w + w - ((time * (240 + i * 90) * moving + i * 530) % span);
    const y = f.cfg.top - 60 + ((i * 211) % (f.cfg.bottom - f.cfg.top + 100));
    if (cloud) { ctx.globalAlpha = 0.2 + (i % 2) * 0.1; ctx.drawImage(cloud.img, x, y, w, (w * cloud.meta.h) / cloud.meta.w); }
  }
  ctx.globalAlpha = 0.35; ctx.strokeStyle = '#e8f4ff'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const x = view.camX + view.w - ((time * 900 * moving + i * 317) % (view.w + 200)) + 100;
    const y = f.cfg.top + ((i * 149) % (f.cfg.bottom - f.cfg.top));
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 46 + (i % 3) * 26, y); ctx.stroke();
  }
  ctx.restore();
};

/** The parked ship (waiting), the flown one (under the ball), or its wreck. */
export const drawShip = (ctx, f, player, time) => {
  if (!f) return;
  const W = SHIP.w * 1.55;
  if (f.stage === 'parked') {
    const x = f.ship.x + SHIP.w / 2, y = f.ship.y + SHIP.h / 2;
    // the painting stands ON the ground: its skids touch the floor line (the box is only 46 tall, the painting about 90)
    const ps = sprite('air/ship-park'), ph = ps ? (W * ps.meta.h) / ps.meta.w : 0;
    if (!art(ctx, 'air/ship-park', x, f.ship.y + SHIP.h + 2 - ph / 2, W)) blob(ctx, x, y, SHIP.w, SHIP.h, '#2aa39a');
    // "get in": three chevrons dropping onto the cockpit
    ctx.save(); ctx.lineCap = ctx.lineJoin = 'round';
    for (let i = 0; i < 3; i++) {
      const cy = y - 120 + i * 22, on = ((time * 4) | 0) % 3 === i;
      for (const [col, lw] of [[INK, 10], [on ? '#ffd23a' : '#e8dcc0', 5]]) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x - 16, cy); ctx.lineTo(x, cy + 12); ctx.lineTo(x + 16, cy); ctx.stroke(); }
    }
    ctx.restore();
    return;
  }
  if (flying(f)) {
    const bob = Math.sin(time * 5) * 1.5, x = player.cx, y = player.cy + bob, tilt = Math.max(-0.16, Math.min(0.16, player.vy / 2200));
    flame(ctx, x - W * 0.42, y - 2, 34 + (player.dashing ? 30 : 0), time, 1);
    flame(ctx, x - W * 0.38, y + 12, 26 + (player.dashing ? 24 : 0), time, 4);
    const hurt = player.volt < 35 ? 'air/ship-hurt' : 'air/ship-fly';
    if (!art(ctx, hurt, x, y + 6, W, tilt)) blob(ctx, x, y, SHIP.w, SHIP.h, player.volt < 35 ? '#c8622e' : '#2aa39a');
    return;
  }
  const w = f.wreck;
  if (!w) return;
  if (!art(ctx, w.down ? 'air/ship-wreck' : 'air/ship-hurt', w.x + 46, w.y + 18, W, w.down ? 0 : w.rot)) blob(ctx, w.x + 46, w.y + 20, SHIP.w, SHIP.h * 0.7, '#5a6384');
  smoke(ctx, w.x + 46, w.y, time, w.down ? 5 : 3);
};

const smoke = (ctx, x, y, time, n) => {
  for (let i = 0; i < n; i++) {
    const k = (time * 0.6 + i / n) % 1;
    const px = x + Math.sin(time * 2 + i * 2) * 8 + i * 6 - 12, py = y - k * 90, r = 8 + k * 18;
    const puff = sprite('prop/smoke'); // the painted puff (world-pieces), else a soft grey disc
    if (puff) { ctx.save(); ctx.globalAlpha = 0.85 * (1 - k); ctx.drawImage(puff.img, px - r, py - r, r * 2, r * 2); ctx.restore(); continue; }
    ctx.fillStyle = `rgba(120,126,142,${0.5 * (1 - k)})`;
    ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.fill();
  }
};

/** Where the ball sits while it flies: a box in the cockpit, for the ordinary hero drawing. */
export const cockpit = (player) => ({ x: player.cx - 15, y: player.cy - 40 + Math.sin(performance.now() / 200) * 1.5, w: 30, h: 36 });

const STRIP = { gunship: 1.85, bombard: 1.65, rocketeer: 1.8 };
export const drawAirFoe = (ctx, e, time) => {
  if (e.type === 'fortress') {
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2, hurt = e.hp < e.maxHp * 0.5;
    ctx.save();
    if (e.hitFlash > 0) ctx.filter = 'brightness(1.5)';
    if (e.windup > 0) ctx.translate(Math.sin(time * 50) * 2.5, 0);
    if (!art(ctx, hurt ? 'air/fort-hurt' : 'air/fort', cx, cy, e.w * 1.12)) blob(ctx, cx, cy, e.w, e.h, '#4a5272');
    ctx.restore();
    if (hurt) smoke(ctx, cx + 60, e.y + 40, time, 4);
    return;
  }
  const s = sprite(`anim/${e.type}`);
  if (!s) { blob(ctx, e.x + e.w / 2, e.y + e.h / 2, e.w, e.h, e.type === 'gunship' ? '#2aa39a' : '#c8622e'); return; }
  const n = s.meta.frames || 8, fw = s.img.width / n, fh = s.img.height;
  const frame = e.act > 0 ? 4 + Math.min(3, Math.floor(e.act * 4)) : Math.floor(e.phase * 7) & 3;
  const h = e.h * STRIP[e.type], w = (h * fw) / fh;
  ctx.save(); ctx.translate(e.x + e.w / 2 + (e.nudge || 0), e.y + e.h / 2); ctx.scale(-1, 1);
  ctx.drawImage(s.img, frame * fw, 0, fw, fh, -w / 2, -h / 2, w, h);
  if (e.hitFlash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, e.hitFlash * 3); ctx.drawImage(s.img, frame * fw, 0, fw, fh, -w / 2, -h / 2, w, h); }
  ctx.restore();
};

/**
 * The storm gates (flight.js): a lightning column down from above the band and one up from below it, each ending in an inked
 * emitter head, the gap between the heads clear. A gate that has bitten the ship goes dim (it bites once). Inked stand-in: the
 * heads go to the Art Desk with the next sheet.
 */
const drawGates = (ctx, f, time) => {
  const c = f.cfg;
  for (const g of f.gates || []) {
    const cx = g.x + g.w / 2, a = g.hit ? 0.35 : 1, top = c.top - 260, bot = c.bottom + 260;
    // the painted emitter cap (air-gate sheet: lit in two flicker frames, overloaded for a moment after a hit, spent after it);
    // its glowing face strip is its bottom edge, so the top cap hangs from the gap's edge and the bottom one is the same cap mirrored
    const cap = sprite(g.flash > 0 ? 'air/gate-flash' : g.hit ? 'air/gate-off' : (time * 9 + g.x) % 2 < 1 ? 'air/gate-a' : 'air/gate-b');
    const capW = g.w + 38, capH = cap ? capW * cap.meta.h / cap.meta.w : GATE.head, reach = cap ? capH * 0.8 : GATE.head;
    strokeBolt(ctx, cx, top, cx, g.y0 - reach, frameSeed(time, (g.x | 0) + 7), { amp: g.w * 0.45, w: 10, col: '#7fe9ff', core: '#ffffff', alpha: a, branches: 3, seg: 26 });
    strokeBolt(ctx, cx, g.y1 + reach, cx, bot, frameSeed(time, (g.x | 0) + 13), { amp: g.w * 0.45, w: 10, col: '#7fe9ff', core: '#ffffff', alpha: a, branches: 3, seg: 26 });
    if (cap) {
      ctx.globalAlpha = 1; // (strokeBolt leaves its own alpha set: a spent gate's faint columns must not fade its caps)
      ctx.drawImage(cap.img, cx - capW / 2, g.y0 - capH, capW, capH);
      ctx.save(); ctx.translate(0, g.y1); ctx.scale(1, -1); ctx.drawImage(cap.img, cx - capW / 2, -capH, capW, capH); ctx.restore();
      continue;
    }
    for (const [y, dir] of [[g.y0, -1], [g.y1, 1]]) { // (unpainted) the emitter heads, their glowing faces to the gap
      const hy = dir < 0 ? y - GATE.head : y;
      ctx.globalAlpha = a; ctx.fillStyle = INK; ctx.beginPath(); ctx.roundRect(g.x - 8, hy, g.w + 16, GATE.head, 6); ctx.fill();
      ctx.fillStyle = g.hit ? '#3b6a78' : '#ffd23a'; ctx.fillRect(g.x - 2, dir < 0 ? y - 6 : y + 2, g.w + 4, 4);
      ctx.globalAlpha = 1;
    }
  }
};

/** Lasers (a thin flickering line as the warning, then a thick inked beam) and the falling fortress. */
export const drawFlightFx = (ctx, f, time) => {
  if (!f) return;
  drawGates(ctx, f, time);
  ctx.save(); ctx.lineCap = 'round';
  for (const l of f.lasers) {
    const x0 = f.camX - 40, x1 = l.x1 ?? l.from.x;
    if (l.t < l.warn) {
      ctx.setLineDash([14, 10]); ctx.lineDashOffset = -time * 220;
      ctx.strokeStyle = `rgba(255,92,92,${0.35 + 0.55 * (l.t / l.warn)})`; ctx.lineWidth = 2 + 2 * (l.t / l.warn);
      ctx.beginPath(); ctx.moveTo(x1, l.y); ctx.lineTo(x0, l.y); ctx.stroke(); ctx.setLineDash([]);
    } else {
      const k = 1 + Math.sin(time * 60) * 0.15;
      // the painted laser body (fx-strips), its energy running away from the gun; else three stroked bands
      if (!drawBand(ctx, 'fx/laser', x1, x0, l.y, 26 * k, -time * 1400)) for (const [col, w] of [[INK, 24], ['#ff5a4a', 18], ['#ffd2a8', 8]]) { ctx.strokeStyle = col; ctx.lineWidth = w * k; ctx.beginPath(); ctx.moveTo(x1, l.y); ctx.lineTo(x0, l.y); ctx.stroke(); }
    }
  }
  ctx.restore();
  const b = f.fall;
  if (b) {
    const cx = b.x + 160, cy = b.y + 105;
    if (!art(ctx, 'air/fort-wreck', cx, cy, 358, b.rot)) blob(ctx, cx, cy, 300, 180, '#3a4058');
    smoke(ctx, cx, b.y + 40, time, 7);
  }
};

/** A rocket in flight: the painting turned to its heading, with its flame. */
export const drawRocket = (ctx, p, time) => {
  const a = Math.atan2(p.vy, p.vx);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a);
  ctx.save(); ctx.translate(-14, 0); flame(ctx, 0, 0, 20, time, p.x); ctx.restore();
  if (!art(ctx, 'air/rocket', 0, 0, 54)) blob(ctx, 0, 0, 40, 18, '#e8dcc0');
  ctx.restore();
};
