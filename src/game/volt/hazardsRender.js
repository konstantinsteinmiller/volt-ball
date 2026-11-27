// hazardsRender.js — Storm Ink drawing for the set pieces of hazards.js.
//   back layer  (under the hero): updraft columns, sky-strike warnings
//   front layer (over everything): the strike bolts, the blackout storm wall
import { strokeBolt, frameSeed, INK_LINE, RC_REF } from './render.js';
import { strikePhase } from './hazards.js';

const TAU = Math.PI * 2;

export const drawHazardsBack = (ctx, world, time) => {
  // updrafts: teal wind ribbons rising in a soft column, chevrons climbing
  for (const u of world.updrafts || []) {
    ctx.save();
    const g = ctx.createLinearGradient(0, u.y + u.h, 0, u.y);
    g.addColorStop(0, 'rgba(31,179,166,0.22)'); g.addColorStop(1, 'rgba(31,179,166,0)');
    ctx.fillStyle = g; ctx.fillRect(u.x, u.y, u.w, u.h);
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
  // strike warnings: a dashed sulfur column that tightens, and a glowing target on the ground
  for (const s of world.strikes || []) {
    const ph = strikePhase(s);
    if (ph.state !== 'warn') continue;
    const gy = s.groundY ?? world.h, cx = s.x + s.w / 2, k = ph.k;
    ctx.save();
    ctx.globalAlpha = 0.25 + 0.5 * k;
    ctx.fillStyle = `rgba(255,210,58,${0.06 + 0.14 * k})`; ctx.fillRect(s.x, 0, s.w, gy);
    ctx.setLineDash([14, 10]); ctx.lineDashOffset = -time * 200;
    ctx.strokeStyle = '#ffd23a'; ctx.lineWidth = 2 + k * 2;
    const half = (s.w / 2) * (1 - 0.5 * k);
    ctx.beginPath(); ctx.moveTo(cx - half, 0); ctx.lineTo(cx - half, gy); ctx.moveTo(cx + half, 0); ctx.lineTo(cx + half, gy); ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(time * 20));
    ctx.fillStyle = INK_LINE; ctx.beginPath(); ctx.ellipse(cx, gy, half + 4, 8, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.ellipse(cx, gy, half, 5, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
};

export const drawHazardsFront = (ctx, world, time, view) => {
  for (const s of world.strikes || []) {
    const ph = strikePhase(s);
    if (ph.state !== 'hit') continue;
    const gy = s.groundY ?? world.h, cx = s.x + s.w / 2, a = 1 - ph.k * 0.6;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255,248,220,${0.25 * a})`; ctx.fillRect(s.x, 0, s.w, gy);
    strokeBolt(ctx, cx, Math.max(0, (view?.camY ?? 0) - 40), cx, gy, frameSeed(time, (s.x | 0) + 31), { amp: s.w * 0.35, w: 9, col: '#ffd23a', core: '#ffffff', alpha: a, branches: 4, seg: 22 });
    strokeBolt(ctx, cx + s.w * 0.2, Math.max(0, (view?.camY ?? 0) - 40), cx - s.w * 0.1, gy, frameSeed(time, (s.x | 0) + 77), { amp: s.w * 0.3, w: 3, col: '#ffd23a', core: '#fff8dc', alpha: a * 0.8, seg: 18 });
    ctx.restore();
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
