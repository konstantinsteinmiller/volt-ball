// foeRender.js — the eight picked foes on screen. Each is one painted strip of eight frames (art 'anim/<type>', cut by
// scripts/art/volt/animCut.py): 0-3 the walk cycle, 4-7 the attack. What is alive about them beyond the frames (the
// spider's cable, the leash, the magnet's field, a swelling jelly, a rolling tyre) is drawn here, so nothing looks static.
// Until a strip is in, a plain inked blob stands in.

import { sprite } from './art.js';

const TAU = Math.PI * 2;
const INK = '#120e1a';

/** How a foe's strip sits on its box: frame height as a share of the box height, and what is pinned: feet or middle. */
const LOOK = {
  mole: { k: 2.05, anchor: 'feet' }, mirror: { k: 1.75, anchor: 'centre' }, jelly: { k: 1.9, anchor: 'centre' },
  runner: { k: 1.9, anchor: 'feet' }, snail: { k: 1.8, anchor: 'feet' }, spider: { k: 2.25, anchor: 'centre' },
  mimic: { k: 2.1, anchor: 'feet' }, wheel: { k: 1.5, anchor: 'centre' }
};

/** Which of the eight frames shows now: the attack row by how far through it is, else the walk cycle by time. */
export const frameOf = (e) => {
  // the mole's walk row is its way up and down: it rises out of the mound as its wind-up starts and sinks as it tires
  if (e.type === 'mole') {
    if (e.state === 'wind' && e.stateT > 0.4) return 1;
    if (e.state === 'tired' && e.stateT < 0.22) return 3;
  }
  if (e.act > 0) return 4 + Math.min(3, Math.floor(e.act * 4));
  if (e.type === 'mole') return e.state === 'hidden' ? 0 : 2;
  const rate = e.type === 'runner' ? 10 : e.type === 'wheel' ? 14 : e.type === 'snail' ? 4 : e.type === 'mimic' ? 9 : 6;
  if (e.type === 'wheel') return Math.floor(e.rot * 1.6) & 3;
  return Math.floor(e.phase * rate) & 3;
};

const blob = (ctx, e) => {
  ctx.fillStyle = e.type === 'mirror' || e.type === 'jelly' || e.type === 'spider' ? '#2aa39a' : '#c8622e';
  ctx.strokeStyle = INK; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(e.x + e.w / 2, e.y + e.h / 2, e.w / 2, e.h / 2, 0, 0, TAU); ctx.fill(); ctx.stroke();
};

/** The mimic at rest is simply a capsule: the real painting, bobbing like one. */
const asCapsule = (ctx, e) => {
  const c = sprite('pickup/capsule');
  if (!c) return false;
  const h = e.h * 1.25, w = (h * c.meta.w) / c.meta.h;
  ctx.drawImage(c.img, e.x + e.w / 2 - w / 2, e.y + e.h / 2 - h / 2 + Math.sin(e.phase * 4) * 3, w, h);
  return true;
};

export const drawNewFoe = (ctx, e, time) => {
  if (e.type === 'mimic' && e.state === 'disguised' && e.act === 0 && asCapsule(ctx, e)) return;
  if (e.type === 'mole' && e.state === 'hidden') { // only a twitching mound
    ctx.save(); ctx.fillStyle = '#4a3428'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(e.x + e.w / 2, e.y + e.h, e.w * 0.52, 10 + Math.sin(time * 9 + e.phase) * 2, 0, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    return;
  }
  const s = sprite(`anim/${e.type}`), look = LOOK[e.type];
  const cx = e.x + e.w / 2 + (e.nudge || 0);
  if (!s) { blob(ctx, e); return; }
  const n = s.meta.frames || 8, fw = s.img.width / n, fh = s.img.height;
  const frame = e.type === 'mimic' && e.state === 'disguised' ? 4 + (e.act > 0.2 ? 1 : 0) : frameOf(e);
  let h = e.h * look.k;
  if (e.type === 'jelly') h *= 1 + e.swell * 0.16 + (e.swell === 2 ? Math.sin(time * 18) * 0.03 : 0);
  // disguised, even its blink is exactly a capsule's size and stands where the capsule does: a bigger picture gave it away
  const hiding = e.type === 'mimic' && e.state === 'disguised';
  if (hiding) h = e.h * 1.32;
  const w = (h * fw) / fh;
  const squash = Math.min(1, e.hitFlash * 6);
  ctx.save();
  ctx.translate(cx, look.anchor === 'feet' && !hiding ? e.y + e.h : e.y + e.h / 2 + (hiding ? Math.sin(e.phase * 4) * 3 : 0));
  ctx.scale((e.dir < 0 ? -1 : 1) * (1 + squash * 0.08), 1 - squash * 0.1);
  if (e.type === 'runner' && e.act > 0) ctx.translate(Math.sin(time * 60) * 1.6, 0); // the fuse rattles it
  const y = look.anchor === 'feet' && !hiding ? -h : -h / 2;
  ctx.drawImage(s.img, frame * fw, 0, fw, fh, -w / 2, y, w, h);
  if (e.hitFlash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, e.hitFlash * 3); ctx.drawImage(s.img, frame * fw, 0, fw, fh, -w / 2, y, w, h); }
  ctx.restore();
};

/** A sagging cable from a to b, inked, with a bead of current running along it. */
const cable = (ctx, ax, ay, bx, by, sag, time, col) => {
  const mx = (ax + bx) / 2, my = (ay + by) / 2 + sag;
  for (const [w, c] of [[7, INK], [3, col]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(mx, my, bx, by); ctx.stroke(); }
  const u = (time * 1.8) % 1;
  const x = (1 - u) * (1 - u) * ax + 2 * (1 - u) * u * mx + u * u * bx, y = (1 - u) * (1 - u) * ay + 2 * (1 - u) * u * my + u * u * by;
  ctx.fillStyle = '#fff6c0'; ctx.beginPath(); ctx.arc(x, y, 3, 0, TAU); ctx.fill();
};

/** What reaches between a foe and the world: the spider's own thread and its leash on the ball, the magnet's pull. */
export const drawFoeLinks = (ctx, world, player, time) => {
  ctx.save(); ctx.lineCap = 'round';
  for (const e of world.enemies) {
    if (!e.alive) continue;
    const cx = e.x + e.w / 2;
    if (e.type === 'spider') cable(ctx, cx, e.anchorY, cx, e.y + 8, 0, time * 0.4, '#8a93b8');
    if (e.type === 'mole' && e.state === 'pull') { // rings closing in on the magnet
      const cy = e.y + 8;
      for (let i = 0; i < 3; i++) {
        const k = 1 - ((time * 1.6 + i / 3) % 1);
        ctx.strokeStyle = i % 2 ? 'rgba(232,86,42,' + (0.75 * (1 - k)) + ')' : 'rgba(255,244,214,' + (0.75 * (1 - k)) + ')';
        ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(cx, cy, 24 + k * 170, 16 + k * 62, 0, -Math.PI * 0.92, -Math.PI * 0.08); ctx.stroke();
      }
    }
  }
  const t = world.tether;
  if (t && player.alive) cable(ctx, t.foe.x + t.foe.w / 2, t.foe.y + t.foe.h * 0.6, player.cx, player.cy, Math.max(0, t.len - Math.hypot(t.foe.x - player.x, t.foe.y - player.y)) * 0.5, time, '#2ad8c8');
  ctx.restore();
};
