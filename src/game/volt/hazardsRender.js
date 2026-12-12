// hazardsRender.js — Storm Ink drawing for the set pieces of hazards.js.
//   back layer  (under the hero): updraft columns, sky-strike warnings
//   front layer (over everything): the strike bolts, the blackout storm wall
import { strokeBolt, zapArc, frameSeed, INK_LINE, RC_REF } from './render.js';
import { strikePhase } from './hazards.js';
import { TUNING } from './tuning.js';
import { sprite, drawSprite, seamlessV } from './art.js';

const TAU = Math.PI * 2;

// a grid tap: an inked lattice pylon with a cream insulator and a crossarm; a live
// cable droops to a socket lamp — slate while dormant, a pulsing sulfur-teal heart once
// tapped — and while it charges you, lightning runs from the lamp to the hero
// the painted beacon (prop/grid-*): `ax` is the base centre in sprite pixels, so
// the three states stand on the same spot although their flags and sparks differ; `base` is the painted base's width in sprite
// pixels. The three paintings share one height, but the charging one's sparks reach higher, so its pylon is painted smaller inside
// that height (base 138 against 150): each state is scaled by its base, so the pylon never shrinks as it starts to charge.
const GRID_ART = { off: ['prop/grid-off', 87, 150], on: ['prop/grid-on', 99, 149], charge: ['prop/grid-charge', 91, 138] };
const GRID_BASE = 150;

const drawGridPainted = (ctx, t, time, player) => {
  const [key, ax, base] = GRID_ART[t.charging ? 'charge' : t.on ? 'on' : 'off'];
  const e = sprite(key);
  // ask for all three, so the first touch never flashes the code pylon
  for (const [k] of Object.values(GRID_ART)) sprite(k);
  if (!e) return false;
  // the painted base is seen slightly from above (its corners sit higher than its front lip): set it down onto the floor plate's lip
  const H = 150, SINK = 7, s = (H / e.meta.h) * (GRID_BASE / base), lx = t.x, ly = t.y + SINK - H * 0.8;
  if (t.on) {
    const pulse = 0.7 + 0.3 * Math.sin(time * (t.charging ? 18 : 5));
    const gr = ctx.createRadialGradient(lx, ly, 4, lx, ly, 78);
    gr.addColorStop(0, `rgba(255,210,58,${0.5 * pulse})`); gr.addColorStop(1, 'rgba(31,179,166,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(lx, ly, 78, 0, TAU); ctx.fill();
  }
  drawSprite(ctx, e, t.x + (e.meta.w / 2 - ax) * s, t.y + SINK, s, 1, 'feet');
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  if (!t.on && ((time * 1.3) % 1) < 0.12) zapArc(ctx, lx + 12, ly, lx + 30, ly + 18, time, ((t.x | 0) % 97) + 3, { amp: 5, w: 1.2, col: '#ffd23a', core: '#fff8dc', alpha: 0.9, seg: 5, thin: true });
  if (t.charging && player) { // the tap feeding the hero
    for (let k = 0; k < 2; k++) zapArc(ctx, lx, ly, player.cx, player.cy, time, ((t.x | 0) % 97) + 40 + k, { amp: 14, w: 1.8, col: '#ffd23a', core: '#ffffff', alpha: 0.9, branches: 1, seg: 9, thin: true });
  }
  ctx.restore();
  return true;
};

const drawGrid = (ctx, t, time, player) => {
  if (drawGridPainted(ctx, t, time, player)) return;
  const x = t.x, y = t.y, H = 150, on = t.on;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // the mast
  ctx.strokeStyle = INK_LINE; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(x - 22, y); ctx.lineTo(x - 6, y - H); ctx.moveTo(x + 22, y); ctx.lineTo(x + 6, y - H); ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath(); for (let k = 0; k < 5; k++) { const a = y - (k / 5) * H, b = y - ((k + 1) / 5) * H, wa = 22 - (k / 5) * 16, wb = 22 - ((k + 1) / 5) * 16; ctx.moveTo(x - wa, a); ctx.lineTo(x + wb, b); ctx.moveTo(x + wa, a); ctx.lineTo(x - wb, b); } ctx.stroke();
  ctx.strokeStyle = '#3a4566'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x - 22, y); ctx.lineTo(x - 6, y - H); ctx.moveTo(x + 22, y); ctx.lineTo(x + 6, y - H); ctx.stroke();
  // crossarm + insulator
  ctx.fillStyle = INK_LINE; ctx.fillRect(x - 34, y - H - 4, 68, 10);
  ctx.fillStyle = '#e8dcc0'; ctx.fillRect(x - 31, y - H - 2, 62, 5);
  ctx.fillStyle = INK_LINE; ctx.beginPath(); ctx.ellipse(x, y - H - 14, 9, 12, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e8dcc0'; ctx.beginPath(); ctx.ellipse(x, y - H - 14, 6, 9, 0, 0, TAU); ctx.fill();
  // the drooping cable to the socket lamp
  const lx = x + 30, ly = y - 78;
  ctx.strokeStyle = INK_LINE; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x + 30, y - H); ctx.quadraticCurveTo(x + 44, y - 110, lx, ly - 12); ctx.stroke();
  const pulse = on ? 0.7 + 0.3 * Math.sin(time * (t.charging ? 18 : 5)) : 0;
  if (on) { // the glow
    const gr = ctx.createRadialGradient(lx, ly, 2, lx, ly, 46);
    gr.addColorStop(0, `rgba(255,210,58,${0.55 * pulse})`); gr.addColorStop(1, 'rgba(31,179,166,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(lx, ly, 46, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = INK_LINE; ctx.beginPath(); ctx.arc(lx, ly, 13, 0, TAU); ctx.fill();
  ctx.fillStyle = on ? (t.charging ? '#fffdf2' : '#ffd23a') : '#4a5470'; ctx.beginPath(); ctx.arc(lx, ly, 9, 0, TAU); ctx.fill();
  if (on) { ctx.fillStyle = '#5ff0e0'; ctx.beginPath(); ctx.arc(lx - 3, ly - 3, 3, 0, TAU); ctx.fill(); }
  else if (((time * 1.3) % 1) < 0.12) { // dormant: an idle spark now and then says "live"
    ctx.globalCompositeOperation = 'lighter';
    zapArc(ctx, lx, ly, lx + 14, ly + 16, time, ((x | 0) % 97) + 3, { amp: 5, w: 1.2, col: '#ffd23a', core: '#fff8dc', alpha: 0.9, seg: 5, thin: true });
  }
  ctx.restore();
  if (t.charging && player) { // the tap feeding the hero
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 2; k++) zapArc(ctx, lx, ly, player.cx, player.cy, time, ((x | 0) % 97) + 40 + k, { amp: 14, w: 1.8, col: '#ffd23a', core: '#ffffff', alpha: 0.9, branches: 1, seg: 9, thin: true });
    ctx.restore();
  }
};

/** The beacons stand ON the floor plate, so they are drawn after the platforms (behind them, their foot was sliced off or hung). */
export const drawBeacons = (ctx, world, time, player) => { for (const t of world.grids || []) drawGrid(ctx, t, time, player); };

// a spark crystal: a floating teal shard; spent, only its outline stays, filling as it regrows
const CRYSTAL_H = 46;
const drawCrystal = (ctx, c, time) => {
  const ready = !(c.t > 0), bob = ready ? Math.sin(time * 3 + c.x * 0.05) * 3 : 0, y = c.y + bob;
  const e = sprite(ready ? 'prop/dashcrystal' : 'prop/dashcrystal-spent');
  ctx.save();
  if (ready) {
    const gr = ctx.createRadialGradient(c.x, y, 3, c.x, y, 44);
    gr.addColorStop(0, `rgba(143,224,200,${0.45 + 0.15 * Math.sin(time * 5 + c.x)})`); gr.addColorStop(1, 'rgba(143,224,200,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(c.x, y, 44, 0, TAU); ctx.fill();
  } else ctx.globalAlpha = 0.55;
  if (e) drawSprite(ctx, e, c.x, y, CRYSTAL_H / e.meta.h, 1, 'center');
  else {
    ctx.beginPath(); ctx.moveTo(c.x, y - 23); ctx.lineTo(c.x + 15, y); ctx.lineTo(c.x, y + 23); ctx.lineTo(c.x - 15, y); ctx.closePath();
    ctx.lineJoin = 'round'; ctx.strokeStyle = INK_LINE; ctx.lineWidth = 7; ctx.stroke();
    if (ready) { ctx.fillStyle = '#8fe0c8'; ctx.fill(); ctx.fillStyle = '#e9fff8'; ctx.beginPath(); ctx.moveTo(c.x, y - 15); ctx.lineTo(c.x + 5, y - 2); ctx.lineTo(c.x - 6, y); ctx.closePath(); ctx.fill(); } else { ctx.strokeStyle = '#8fe0c8'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]); }
  }
  if (!ready) { // the refill: an arc round it, closing as it comes back
    ctx.globalAlpha = 0.9; ctx.strokeStyle = '#8fe0c8'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(c.x, y, 26, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - c.t / TUNING.crystalRegrow)); ctx.stroke();
  }
  ctx.restore();
};

export const drawHazardsBack = (ctx, world, time, player) => {
  for (const c of world.crystals || []) drawCrystal(ctx, c, time);
  // updrafts: teal wind ribbons rising in a soft column, chevrons climbing
  for (const u of world.updrafts || []) {
    ctx.save();
    const g = ctx.createLinearGradient(0, u.y + u.h, 0, u.y);
    g.addColorStop(0, 'rgba(31,179,166,0.22)'); g.addColorStop(1, 'rgba(31,179,166,0)');
    ctx.fillStyle = g; ctx.fillRect(u.x, u.y, u.w, u.h);
    // a column that rises from a floor stands on a painted fan vent
    const vent = sprite('prop/vent');
    if (vent) {
      const base = world.platforms.find((q) => !q.wall && q.x < u.x + u.w && q.x + q.w > u.x && q.y > u.y && q.y <= u.y + u.h);
      if (base) drawSprite(ctx, vent, u.x + u.w / 2, base.y + 5, Math.min(u.w, 120) / vent.meta.w, 1, 'feet');
    }
    // the painted wind (world-pieces): ribbons tiled up the column and rising through it; the inked chevrons until it is in
    const wind = sprite('prop/wind');
    if (wind) {
      const seam = seamlessV(wind), img = seam ? seam.img : wind.img; // (the seamless copy: stacked, the raw painting showed a cut at every join)
      const tw = Math.min(u.w, 160), th = tw * (wind.meta.h / wind.meta.w) * (seam ? seam.ratio : 1), cols = Math.max(1, Math.round(u.w / tw)), cw = u.w / cols;
      const rise = (time * 170) % th;
      ctx.beginPath(); ctx.rect(u.x, u.y, u.w, u.h); ctx.clip();
      ctx.globalAlpha = 0.78;
      for (let c = 0; c < cols; c++) {
        const x = u.x + c * cw + (cw - tw) / 2, lag = (c * th * 0.37) % th; // neighbouring ribbons out of step
        for (let y = u.y + u.h - ((rise + lag) % th); y > u.y - th; y -= th) ctx.drawImage(img, x, y, tw, th + 0.5); // (tiles move UP as time runs)
      }
      ctx.restore();
      continue;
    }
    ctx.lineCap = 'round';
    const n = Math.max(2, Math.round(u.w / 34));
    for (let i = 0; i < n; i++) {
      const x = u.x + (i + 0.5) * (u.w / n);
      for (let k = 0; k < 3; k++) {
        const ph = ((time * 0.9 + i * 0.37 + k / 3) % 1);
        const y = u.y + u.h - ph * u.h;
        ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.9;
        ctx.strokeStyle = INK_LINE; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(x - 9, y + 8); ctx.lineTo(x, y); ctx.lineTo(x + 9, y + 8); ctx.stroke();
        ctx.strokeStyle = '#8fe0c8'; ctx.lineWidth = 3; ctx.stroke();
      }
    }
    ctx.restore();
  }
  // strike warnings: the painted ground-seal blinks faster as it nears, a faint curtain marks the column, and its two edges
  // tighten (the hit area is exactly the column). The cloud and the bolt are drawn in the front layer.
  const rune = world.strikes?.length ? sprite('fx/strike-rune') : null; // asking is loading: only where one can fall
  for (const s of world.strikes || []) {
    const ph = strikePhase(s);
    if (ph.state !== 'warn') continue;
    const gy = s.groundY ?? world.h, cx = s.x + s.w / 2, k = ph.k;
    ctx.save();
    // the curtain: a soft column that fades toward the sky (nothing hard-edged at the top)
    const gr = ctx.createLinearGradient(0, gy - 520, 0, gy);
    gr.addColorStop(0, 'rgba(255,210,58,0)'); gr.addColorStop(1, `rgba(255,210,58,${0.07 + 0.16 * k})`);
    ctx.fillStyle = gr; ctx.fillRect(s.x, gy - 520, s.w, 520);
    ctx.globalAlpha = 0.35 + 0.5 * k; ctx.setLineDash([14, 10]); ctx.lineDashOffset = -time * 200;
    ctx.strokeStyle = '#ffd23a'; ctx.lineWidth = 2 + k * 2;
    const half = (s.w / 2) * (1 - 0.5 * k);
    ctx.beginPath(); ctx.moveTo(cx - half, gy - 520); ctx.lineTo(cx - half, gy); ctx.moveTo(cx + half, gy - 520); ctx.lineTo(cx + half, gy); ctx.stroke();
    ctx.setLineDash([]);
    // the ground-seal: the painted rune laid flat, blinking faster as the bolt nears
    const blink = k < 0.55 ? 1 : 0.55 + 0.45 * Math.abs(Math.sin(time * (14 + k * 26)));
    ctx.globalAlpha = (0.55 + 0.45 * k) * blink;
    if (rune) {
      const w = Math.max(s.w * 1.7, 110), h = w * 0.3;
      ctx.translate(cx, gy - h * 0.18); ctx.scale(1, 0.3); ctx.rotate(time * (0.6 + k * 3));
      ctx.drawImage(rune.img, -w / 2, -w / 2, w, w);
    } else {
      ctx.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(time * 20));
      ctx.fillStyle = INK_LINE; ctx.beginPath(); ctx.ellipse(cx, gy, half + 4, 8, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.ellipse(cx, gy, half, 5, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
};

export const drawHazardsFront = (ctx, world, time, view) => {
  const cloud = sprite('fx/strike-cloud'), bolt = sprite('fx/strike-bolt'), burst = sprite('fx/strike-burst');
  for (const s of world.strikes || []) {
    const ph = strikePhase(s);
    if (ph.state === 'idle') continue;
    const gy = s.groundY ?? world.h, cx = s.x + s.w / 2;
    const top = Math.max(-40, (view?.camY ?? 0) + 58 / (view?.scale || 1)); // the storm cloud rides the top of the screen (under the HUD): the bolt always comes FROM it
    if (gy < top + 20) continue;
    const warn = ph.state === 'warn', k = ph.k;
    // the cloud cap: swells in over the warning, flashes when it strikes
    if (cloud) {
      const cw = Math.max(s.w * 3.6, 300) * (warn ? 0.55 + 0.45 * k : 1.05), ch = cw * (cloud.meta.h / cloud.meta.w);
      ctx.save(); ctx.globalAlpha = warn ? Math.min(1, 0.2 + k * 1.2) : 1;
      ctx.drawImage(cloud.img, cx - cw / 2, top - ch * 0.62, cw, ch);
      if (!warn) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 * (1 - ph.k); ctx.drawImage(cloud.img, cx - cw / 2, top - ch * 0.62, cw, ch); }
      ctx.restore();
    }
    if (warn) continue;
    const a = 1 - ph.k * 0.6, flick = Math.floor(time * 24) % 2 ? 1 : -1;
    ctx.save();
    ctx.fillStyle = `rgba(255,248,220,${0.22 * a})`; ctx.fillRect(s.x, top, s.w, gy - top);
    if (bolt) {
      // the painted bolt, stretched from the cloud to the ground (two crackling alternations), at the column's width
      const bw = Math.max(s.w * 0.9, 70), len = gy - top + 6;
      ctx.globalAlpha = a; ctx.translate(cx, top); ctx.scale(flick, 1);
      ctx.drawImage(bolt.img, -bw / 2, 0, bw, len);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * 0.6; ctx.drawImage(bolt.img, -bw / 2, 0, bw, len);
    } else {
      ctx.globalCompositeOperation = 'lighter';
      strokeBolt(ctx, cx, top, cx, gy, frameSeed(time, (s.x | 0) + 31), { amp: s.w * 0.35, w: 9, col: '#ffd23a', core: '#ffffff', alpha: a, branches: 4, seg: 22 });
    }
    ctx.restore();
    if (burst) {
      const bw = Math.max(s.w * 2.4, 170) * (0.8 + 0.3 * ph.k), bh = bw * (burst.meta.h / burst.meta.w);
      ctx.save(); ctx.globalAlpha = a; ctx.drawImage(burst.img, cx - bw / 2, gy - bh * 0.88, bw, bh); ctx.restore();
    }
  }
  // the blackout: an inked storm wall boiling at the left, lightning crawling in it
  const c = world.chase;
  if (c && c.on && !c.done && view) {
    const x = c.x, top = view.camY - 20, bot = view.camY + view.h + 20;
    if (x > view.camX - 40) {
      ctx.save();
      ctx.fillStyle = '#0a0812';
      ctx.beginPath(); ctx.moveTo(view.camX - 40, top);
      for (let y = top; y <= bot; y += 24) ctx.lineTo(x + Math.sin(y * 0.03 + time * 6) * 18 + Math.sin(y * 0.11 - time * 9) * 8, y);
      ctx.lineTo(view.camX - 40, bot); ctx.closePath(); ctx.fill();
      // the ink edge + halftone fringe
      ctx.strokeStyle = '#2b2440'; ctx.lineWidth = 10; ctx.stroke();
      const g = ctx.createLinearGradient(x, 0, x + 140, 0);
      g.addColorStop(0, 'rgba(10,8,18,0.55)'); g.addColorStop(1, 'rgba(10,8,18,0)');
      ctx.fillStyle = g; ctx.fillRect(x, top, 140, bot - top);
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 4; k++) {
        const y0 = top + ((k * 0.27 + time * 0.4) % 1) * (bot - top);
        strokeBolt(ctx, x - 160, y0, x + 10, y0 + 60 - k * 30, frameSeed(time, 300 + k), { amp: 22, w: 2, col: RC_REF.trap, core: '#ffd0c0', alpha: 0.85, seg: 12, thin: true });
      }
      ctx.restore();
    }
  }
};
