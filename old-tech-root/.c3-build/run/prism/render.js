// render.js — Canvas2D. Camera follows the player; the world is drawn in world
// space (scaled to a VIEW_H-tall window → resolution independent).
//
// Smash-hit plan B: LIGHTNING is the art direction. One allocation-free bolt
// primitive (`strokeBolt`) draws every electric thing: the player's arcs that
// snap to nearby walls and enemies, the forked charged beam, the radial ring,
// chain-lightning kills, conductor wires, trap emitters and the extraction gate.
// A storm-city parallax backdrop sits behind it all; bloom adds the glow.

import { TUNING } from './tuning.js';
import { clamp, lerp, TAU, rng, rayRect } from './core.js';

const RC = TUNING.col;
const FONT = "'Russo One','Segoe UI',system-ui,sans-serif";
let _bloomC = null, _bloomCtx = null;

// Bloom (roadmap #8): downsample the frame, blur it, add it back so bright /
// additive areas (arcs, beams, capsules) glow.
const applyBloom = (ctx) => {
  if (!TUNING.bloom) return;
  const cw = ctx.canvas.width, ch = ctx.canvas.height;
  const ow = Math.max(1, Math.round(cw * TUNING.bloomScale)), oh = Math.max(1, Math.round(ch * TUNING.bloomScale));
  try {
    if (!_bloomC) { _bloomC = document.createElement('canvas'); _bloomCtx = _bloomC.getContext('2d'); }
    if (_bloomC.width !== ow || _bloomC.height !== oh) { _bloomC.width = ow; _bloomC.height = oh; }
    _bloomCtx.clearRect(0, 0, ow, oh);
    _bloomCtx.filter = `blur(${TUNING.bloomBlur}px)`;
    _bloomCtx.drawImage(ctx.canvas, 0, 0, ow, oh);
    _bloomCtx.filter = 'none';
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = TUNING.bloomAlpha;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(_bloomC, 0, 0, cw, ch);
    ctx.restore();
  } catch { /* filter/drawImage unsupported → skip bloom */ }
};

// ── The bolt primitive (plan B1) ─────────────────────────────────────────
// A jagged random-walk polyline between two points, enveloped so both ends are
// pinned, stroked twice (wide coloured glow, thin hot core) additively. Seeded,
// so a bolt holds its shape for a frame and re-rolls when the seed changes.
// Scratch buffers → zero allocation per bolt.
const SX = new Float32Array(72), SY = new Float32Array(72);
const BX = new Float32Array(10), BY = new Float32Array(10), BA = new Float32Array(10);
let _bs = 1;
const brnd = () => { _bs = (_bs * 16807) % 2147483647; return _bs / 2147483647; };

const tracePath = (ctx, n) => { ctx.beginPath(); ctx.moveTo(SX[0], SY[0]); for (let i = 1; i <= n; i++) ctx.lineTo(SX[i], SY[i]); };

// o: { amp, w, col, core, alpha, branches, seg }
const strokeBolt = (ctx, x0, y0, x1, y1, seed, o) => {
  _bs = (Math.abs(seed | 0) % 2147483646) + 1;
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const n = clamp((len / (o.seg || 16)) | 0, 3, 70);
  const amp = o.amp ?? len * 0.12;
  let off = 0;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    off = clamp(off + (brnd() - 0.5) * amp * 0.9, -amp, amp);
    const env = Math.sqrt(Math.sin(Math.PI * t));
    SX[i] = x0 + dx * t + nx * off * env; SY[i] = y0 + dy * t + ny * off * env;
  }
  // pick branch roots BEFORE stroking (a branch reuses the scratch buffers)
  const nb = Math.min(o.branches || 0, 10);
  for (let b = 0; b < nb; b++) {
    const i = 1 + ((brnd() * (n - 1)) | 0);
    BX[b] = SX[i]; BY[b] = SY[i];
    BA[b] = Math.atan2(dy, dx) + (brnd() < 0.5 ? -1 : 1) * (0.35 + brnd() * 0.6);
  }
  const a = o.alpha ?? 1;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  tracePath(ctx, n);
  ctx.globalAlpha = a * 0.33; ctx.strokeStyle = o.col; ctx.lineWidth = o.w * (o.w > 5 ? 2.2 : 3.2); ctx.stroke();
  ctx.globalAlpha = a; ctx.strokeStyle = o.core || '#ffffff'; ctx.lineWidth = o.w; ctx.stroke();
  for (let b = 0; b < nb; b++) {
    const bl = len * (0.12 + brnd() * 0.22);
    strokeBolt(ctx, BX[b], BY[b], BX[b] + Math.cos(BA[b]) * bl, BY[b] + Math.sin(BA[b]) * bl, seed * 31 + b * 7 + 3,
      { amp: bl * 0.25, w: Math.max(1, o.w * 0.5), col: o.col, core: o.core, alpha: a * 0.8, branches: 0, seg: 10 });
  }
};

const frameSeed = (time, k) => ((time * 24) | 0) * 7919 + k * 104729;

// view: { scale, camX, camY, w, h } computed by game.js
export const drawScene = (ctx, cssW, cssH, st) => {
  const { world, player, skills, juice, view, time, dpr } = st;
  const off = juice.offset();

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawBackdrop(ctx, cssW, cssH, world, view, time);

  ctx.save();
  ctx.translate(off.x, off.y);
  ctx.scale(view.scale, view.scale);
  ctx.translate(-view.camX, -view.camY);

  drawWires(ctx, world, time);
  drawPlatforms(ctx, world, view, time);
  drawBreakables(ctx, world, time);
  drawDoors(ctx, world, time);
  drawTraps(ctx, world, time);
  drawSwitches(ctx, world, time);
  drawCapsules(ctx, world, time);
  drawExit(ctx, world, player, time);
  drawScorches(ctx, juice);
  drawEnemies(ctx, world, time);
  drawBoss(ctx, world, time);
  drawProjectiles(ctx, world);
  drawRadial(ctx, world, time);
  drawBeam(ctx, world, time);
  drawTutorial(ctx, world, time);
  drawPlayer(ctx, player, skills, world, time);
  drawBolts(ctx, juice);
  drawParticles(ctx, juice);
  drawLabels(ctx, juice);

  ctx.restore();

  applyBloom(ctx); // roadmap #8

  // flash overlay (screen space)
  if (juice.flash > 0) {
    ctx.globalAlpha = clamp(juice.flash, 0, 1) * 0.8;
    ctx.fillStyle = juice.flashCol; ctx.fillRect(0, 0, cssW, cssH);
    ctx.globalAlpha = 1;
  }
  // low-Volt / debt vignette: the screen closes in as power runs out
  const vf = player.volt / TUNING.voltMax;
  if (player.alive && vf < 0.25) {
    const k = clamp((0.25 - vf) / 0.25, 0, 1) * (0.55 + 0.25 * Math.sin(time * (vf < 0 ? 14 : 6)));
    const g = ctx.createRadialGradient(cssW / 2, cssH / 2, Math.min(cssW, cssH) * 0.35, cssW / 2, cssH / 2, Math.max(cssW, cssH) * 0.75);
    g.addColorStop(0, 'rgba(255,40,70,0)'); g.addColorStop(1, `rgba(255,40,70,${0.45 * k})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, cssW, cssH);
  }
};

// ── Backdrop: a storm city in three parallax layers (plan B6) ────────────────
let _bd = null, _bdLevel = -1;
const buildBackdrop = (world) => {
  let s = 4242 + (world.level?.id || 0) * 97;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const towers = [], cables = [];
  for (let x = -200; x < world.w * 0.3 + 1600; x += 60 + r() * 90) towers.push({ x, w: 40 + r() * 70, h: 0.25 + r() * 0.5, lit: r(), ant: r() < 0.35 });
  for (let x = -400; x < world.w * 0.6 + 1600; x += 380 + r() * 260) cables.push({ x, span: 300 + r() * 220, sag: 40 + r() * 50, y: 0.18 + r() * 0.22 });
  return { towers, cables };
};
const drawBackdrop = (ctx, W, H, world, view, time) => {
  if (_bdLevel !== world.level?.id) { _bdLevel = world.level?.id; _bd = buildBackdrop(world); }
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0b1230'); g.addColorStop(0.55, RC.bg1); g.addColorStop(1, RC.bg0);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const sc = view.scale;
  // far: sheet lightning inside the cloud deck every few seconds
  const ph = time % 5.3;
  if (ph < 0.22) {
    const k = ph < 0.06 ? 1 : 1 - (ph - 0.06) / 0.16;
    const lx = ((Math.floor(time / 5.3) * 0.618) % 1) * W;
    const fg = ctx.createRadialGradient(lx, H * 0.12, 0, lx, H * 0.12, W * 0.55);
    fg.addColorStop(0, `rgba(150,200,255,${0.22 * k})`); fg.addColorStop(1, 'rgba(150,200,255,0)');
    ctx.fillStyle = fg; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    strokeBolt(ctx, lx, -10, lx + W * 0.08, H * 0.42, Math.floor(time / 5.3) * 13 + 1, { amp: 60, w: 1.6, col: '#7fb8ff', core: '#e8f4ff', alpha: 0.55 * k, branches: 3, seg: 22 });
    ctx.restore();
  }
  // mid: circuit towers (parallax 0.25)
  const px = view.camX * 0.25 * sc;
  ctx.fillStyle = '#0c1634';
  for (const t of _bd.towers) {
    const x = t.x * sc - px; if (x > W || x + t.w * sc < 0) continue;
    const h = H * t.h, y = H - h;
    ctx.fillRect(x, y, t.w * sc, h);
    if (t.ant) ctx.fillRect(x + t.w * sc * 0.45, y - 30 * sc, 3, 30 * sc);
  }
  ctx.fillStyle = 'rgba(127,216,255,0.18)';
  for (const t of _bd.towers) {
    const x = t.x * sc - px; if (x > W || x + t.w * sc < 0) continue;
    const y = H - H * t.h;
    for (let wy = y + 12; wy < H - 10; wy += 22) if (((wy * 13 + t.lit * 97) | 0) % 5 === 0) ctx.fillRect(x + 6, wy, t.w * sc - 12, 2);
    if (t.ant && Math.sin(time * 3 + t.lit * 9) > 0.6) { ctx.fillStyle = 'rgba(255,90,110,0.8)'; ctx.fillRect(x + t.w * sc * 0.45 - 1, y - 32 * sc, 5, 5); ctx.fillStyle = 'rgba(127,216,255,0.18)'; }
  }
  // near: sagging power cables with a spark running along them (parallax 0.6)
  const nx = view.camX * 0.6 * sc;
  ctx.strokeStyle = 'rgba(40,64,120,0.9)'; ctx.lineWidth = Math.max(1.5, 2.5 * sc);
  for (const c of _bd.cables) {
    const x0 = c.x * sc - nx, x1 = x0 + c.span * sc, y = H * c.y;
    if (x0 > W || x1 < 0) continue;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.quadraticCurveTo((x0 + x1) / 2, y + c.sag * sc * 2, x1, y); ctx.stroke();
    const u = ((time * 0.35 + c.y * 7) % 1);
    const sx = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * ((x0 + x1) / 2) + u * u * x1;
    const sy = (1 - u) * (1 - u) * y + 2 * (1 - u) * u * (y + c.sag * sc * 2) + u * u * y;
    ctx.fillStyle = 'rgba(255,226,58,0.85)'; ctx.fillRect(sx - 2, sy - 2, 4, 4);
  }
};

// ── Platforms: dark silicon with a neon rim and etched circuit traces ────────
const _traces = new WeakMap();
const tracesFor = (p) => {
  let t = _traces.get(p);
  if (t) return t;
  t = [];
  let s = ((p._x0 ?? p.x) * 73856093 ^ (p._y0 ?? p.y) * 19349663) >>> 0 || 7;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  if (p.w >= 60 && p.h >= 40) {
    const n = Math.min(10, ((p.w * p.h) / 14000) | 0) + 1;
    for (let i = 0; i < n; i++) {
      const x = 10 + r() * (p.w - 20), y = 14 + r() * Math.max(1, p.h - 24);
      const run = 30 + r() * 120, down = r() < 0.5 ? 1 : -1;
      t.push(x, y, Math.min(p.w - 8, x + run), y, Math.min(p.w - 8, x + run + 14), clamp(y + down * 14, 8, p.h - 6));
    }
  }
  _traces.set(p, t);
  return t;
};
const drawPlatforms = (ctx, world, view, time) => {
  const vx0 = view.camX - 40, vx1 = view.camX + view.w + 40, vy0 = view.camY - 40, vy1 = view.camY + view.h + 40;
  for (const p of world.platforms) {
    if (p.x > vx1 || p.x + p.w < vx0 || p.y > vy1 || p.y + p.h < vy0) continue;
    const thin = p.h <= 26;
    ctx.fillStyle = thin ? RC.platform : RC.ground;
    ctx.fillRect(p.x, p.y, p.w, p.h);
    if (!thin) { ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(p.x, p.y + Math.min(p.h * 0.45, 60), p.w, p.h - Math.min(p.h * 0.45, 60)); }
    // circuit traces
    const tr = tracesFor(p);
    if (tr.length) {
      ctx.strokeStyle = 'rgba(90,150,255,0.22)'; ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 0; i < tr.length; i += 6) { ctx.moveTo(p.x + tr[i], p.y + tr[i + 1]); ctx.lineTo(p.x + tr[i + 2], p.y + tr[i + 3]); ctx.lineTo(p.x + tr[i + 4], p.y + tr[i + 5]); }
      ctx.stroke();
      ctx.fillStyle = 'rgba(127,216,255,0.45)';
      for (let i = 0; i < tr.length; i += 6) { const pulse = 0.5 + 0.5 * Math.sin(time * 2 + i); ctx.globalAlpha = 0.3 + pulse * 0.6; ctx.fillRect(p.x + tr[i + 4] - 2, p.y + tr[i + 5] - 2, 4, 4); }
      ctx.globalAlpha = 1;
    }
    // neon rim: bright top edge + soft walls
    const edge = p.move ? (p.power && !world.powered[p.power] ? RC.switchOff : RC.voltHi) : (thin ? RC.platformEdge : RC.groundEdge);
    ctx.fillStyle = edge; ctx.fillRect(p.x, p.y, p.w, 3);
    ctx.globalAlpha = 0.35; ctx.fillRect(p.x, p.y + 3, p.w, 3); ctx.globalAlpha = 1;
    if (p.wall || !thin) { ctx.fillStyle = edge; ctx.globalAlpha = p.wall ? 0.55 : 0.25; ctx.fillRect(p.x, p.y, 2, p.h); ctx.fillRect(p.x + p.w - 2, p.y, 2, p.h); ctx.globalAlpha = 1; }
    if (p.move) { // mover: emitter pods under the slab
      ctx.fillStyle = p.power && !world.powered[p.power] ? 'rgba(91,107,134,0.6)' : `rgba(255,226,58,${0.45 + 0.35 * Math.sin(time * 9)})`;
      ctx.fillRect(p.x + 8, p.y + p.h, 14, 4); ctx.fillRect(p.x + p.w - 22, p.y + p.h, 14, 4);
    }
  }
  // OP-gate blockers: translucent, dashed — hints "an overpowered dash phases through"
  for (const b of world.blockers) {
    ctx.fillStyle = 'rgba(120,150,220,0.18)'; ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = 'rgba(150,180,255,0.5)'; ctx.lineWidth = 2; ctx.setLineDash([8, 8]);
    ctx.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2); ctx.setLineDash([]);
  }
};

// ── Doors: violet forcefields that dissolve upward when opened ───────────────
const drawDoors = (ctx, world, time) => {
  for (const d of world.doors) {
    if (d.open) { d._openAt ??= time; }
    const k = d.open ? clamp(1 - (time - d._openAt) / 0.45, 0, 1) : 1;
    if (k <= 0) continue;
    const h = d.h * k;
    ctx.save();
    ctx.fillStyle = 'rgba(154,107,255,0.22)'; ctx.fillRect(d.x, d.y, d.w, h);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(190,150,255,0.55)';
    for (let y = (time * 60) % 10; y < h; y += 10) ctx.fillRect(d.x + 2, d.y + y, d.w - 4, 2);
    ctx.fillStyle = RC.doorEdge; ctx.fillRect(d.x - 2, d.y - 4, d.w + 4, 5); ctx.fillRect(d.x - 2, d.y + d.h - 1, d.w + 4, 5);
    ctx.restore();
  }
};

// ── Breakables: energy crystals that crack, then shatter (plan B6) ───────────
const drawBreakables = (ctx, world, time) => {
  for (const b of world.breakables) {
    if (!b.alive) continue;
    const frac = 1 - b.hp / b.maxHp;
    const cx = b.x + b.w / 2, top = b.y, bot = b.y + b.h;
    ctx.save();
    // faceted prism silhouette
    ctx.beginPath();
    ctx.moveTo(cx, top - 6); ctx.lineTo(b.x + b.w + 3, top + b.h * 0.18); ctx.lineTo(b.x + b.w, bot); ctx.lineTo(b.x, bot); ctx.lineTo(b.x - 3, top + b.h * 0.18); ctx.closePath();
    const g = ctx.createLinearGradient(b.x, top, b.x + b.w, bot);
    g.addColorStop(0, b.hitFlash > 0 ? '#ffffff' : '#1d6f9a'); g.addColorStop(0.5, b.hitFlash > 0 ? '#e9fdff' : '#0f3f66'); g.addColorStop(1, '#0a2444');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = '#8af3ff'; ctx.lineWidth = 2; ctx.stroke();
    // facet lines + inner glow that pulses faster as it nears breaking
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(138,243,255,0.35)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(cx, top - 6); ctx.lineTo(cx - b.w * 0.15, bot); ctx.moveTo(b.x - 3, top + b.h * 0.18); ctx.lineTo(cx + b.w * 0.2, top + b.h * 0.55); ctx.stroke();
    ctx.fillStyle = `rgba(138,243,255,${0.15 + 0.2 * (0.5 + 0.5 * Math.sin(time * (3 + frac * 14)))})`;
    ctx.fillRect(b.x + 3, top + b.h * 0.25, b.w - 6, b.h * 0.6);
    // cracks grow with damage
    if (frac > 0.02) {
      ctx.strokeStyle = `rgba(255,255,255,${0.4 + frac * 0.6})`; ctx.lineWidth = 1 + frac * 2;
      ctx.beginPath();
      ctx.moveTo(cx, top + b.h * 0.15); ctx.lineTo(cx - b.w * 0.3, top + b.h * (0.3 + frac * 0.4));
      ctx.moveTo(cx, top + b.h * 0.15); ctx.lineTo(cx + b.w * 0.35, top + b.h * (0.35 + frac * 0.5));
      if (frac > 0.5) { ctx.moveTo(b.x, bot - b.h * 0.2); ctx.lineTo(cx, bot - b.h * 0.45); }
      ctx.stroke();
    }
    ctx.restore();
  }
};

// ── Traps: arc-emitter strips with a visible charge-up before arming ─────────
const drawTraps = (ctx, world, time) => {
  for (const t of world.traps) {
    ctx.fillStyle = '#1a1020'; ctx.fillRect(t.x, t.y + t.h * 0.35, t.w, t.h * 0.65);
    const pods = Math.max(2, Math.round(t.w / 40));
    let warn = false;
    if (t.period > 0) { const ph = ((world.time + t.phase) % t.period) / t.period; warn = !t.armed && ph > 0.82; }
    for (let i = 0; i <= pods; i++) {
      const x = t.x + (t.w * i) / pods;
      ctx.fillStyle = t.armed ? RC.trapArmed : (warn && Math.sin(time * 40) > 0 ? RC.trap : '#4a3040');
      ctx.fillRect(x - 3, t.y, 6, t.h * 0.5);
    }
    if (t.armed || warn) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < pods; i++) {
        const xa = t.x + (t.w * i) / pods, xb = t.x + (t.w * (i + 1)) / pods;
        strokeBolt(ctx, xa, t.y + 2, xb, t.y + 2, frameSeed(time, i + t.x), { amp: t.armed ? 9 : 3, w: t.armed ? 2 : 1, col: RC.trap, core: t.armed ? '#ffd0c0' : '#ff8a7a', alpha: t.armed ? 0.95 : 0.45, seg: 8 });
      }
      ctx.restore();
    }
  }
};

// ── Switches = conductor nodes, wired to what they power (plan D2) ───────────
const switchTarget = (world, s) => {
  if (s.door) { const d = world.doors.find((q) => q.id === s.door); if (d) return { x: d.x + d.w / 2, y: d.y + d.h / 2 }; }
  if (s.power) { const p = world.platforms.find((q) => q.power === s.power); if (p) return { x: p.x + p.w / 2, y: p.y + p.h / 2 }; }
  return null;
};
const drawWires = (ctx, world, time) => {
  ctx.save();
  for (const s of world.switches) {
    const t = switchTarget(world, s); if (!t) continue;
    if (!s.on) { // dormant conduit: a faint dashed line shows cause → effect
      ctx.strokeStyle = 'rgba(91,107,134,0.35)'; ctx.lineWidth = 2; ctx.setLineDash([6, 8]);
      ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(t.x, t.y); ctx.stroke(); ctx.setLineDash([]);
    } else {
      ctx.globalCompositeOperation = 'lighter';
      const fresh = clamp(1 - (time - (s._seenAt ??= time)) / 0.6, 0, 1);
      strokeBolt(ctx, s.x, s.y, t.x, t.y, frameSeed(time, s.x | 0), { amp: 10 + fresh * 22, w: 1.5 + fresh * 2.5, col: RC.switchOn, core: '#d8fff0', alpha: 0.35 + fresh * 0.6, seg: 18 });
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  ctx.restore();
};
const drawSwitches = (ctx, world, time) => {
  for (const s of world.switches) {
    ctx.save(); ctx.translate(s.x, s.y);
    // hex socket
    ctx.fillStyle = '#0d1530'; ctx.strokeStyle = s.on ? RC.switchOn : RC.switchOff; ctx.lineWidth = 2.5;
    ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; const px = Math.cos(a) * 17, py = Math.sin(a) * 17; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    if (s.on) {
      ctx.fillStyle = 'rgba(86,224,160,0.35)'; ctx.beginPath(); ctx.arc(0, 0, 24 + Math.sin(time * 6) * 3, 0, TAU); ctx.fill();
      ctx.fillStyle = RC.switchOn;
      for (let k = 0; k < 3; k++) { const a = time * 4 + (k * TAU) / 3; ctx.fillRect(Math.cos(a) * 22 - 2, Math.sin(a) * 22 - 2, 4, 4); }
    } else { // "hit me" pulse
      const pr = (time * 0.9) % 1;
      ctx.strokeStyle = `rgba(127,216,255,${0.5 * (1 - pr)})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 14 + pr * 22, 0, TAU); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = s.on ? RC.switchOn : '#7d8ca8';
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.fill();
    ctx.restore();
  }
};

const drawCapsules = (ctx, world, time) => {
  for (const c of world.capsules) {
    if (c.taken) continue;
    const cx = c.x, cy = c.y + (c.pulled ? 0 : Math.sin(c.bob * 2.5) * 5);
    const col = c.big ? RC.capsuleB : RC.capsuleS;
    ctx.save(); ctx.translate(cx, cy);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = col; ctx.globalAlpha = 0.3 + 0.1 * Math.sin(time * 5 + c.bob);
    ctx.beginPath(); ctx.arc(0, 0, c.w, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    // spinning crystal cell
    const r = c.w * 0.55, sq = Math.cos(time * 3 + c.bob);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * sq, 0); ctx.lineTo(0, r); ctx.lineTo(-r * sq, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = 0.8; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.85;
    ctx.fillRect(-1.5, -r * 0.45, 3, r * 0.9); ctx.fillRect(-r * 0.45 * Math.abs(sq), -1.5, r * 0.9 * Math.abs(sq), 3);
    ctx.globalAlpha = 1; ctx.restore();
  }
};

// ── Extraction gate: twin pylons with a bolt that intensifies as you near ────
const drawExit = (ctx, world, player, time) => {
  const e = world.exit; if (!e) return;
  const d = Math.hypot(player.cx - (e.x + e.w / 2), player.cy - (e.y + e.h / 2));
  const near = clamp(1 - d / 600, 0, 1);
  const lx = e.x - 4, rx = e.x + e.w + 4;
  ctx.save();
  ctx.fillStyle = '#16244c'; ctx.strokeStyle = RC.arc; ctx.lineWidth = 2;
  for (const x of [lx - 8, rx]) { ctx.fillRect(x, e.y, 8, e.h); ctx.strokeRect(x, e.y, 8, e.h); }
  ctx.fillStyle = RC.voltHi; ctx.fillRect(lx - 12, e.y - 6, 16, 6); ctx.fillRect(rx - 4, e.y - 6, 16, 6);
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(lx, 0, rx, 0);
  g.addColorStop(0, 'rgba(127,216,255,0)'); g.addColorStop(0.5, `rgba(127,216,255,${0.12 + near * 0.25})`); g.addColorStop(1, 'rgba(127,216,255,0)');
  ctx.fillStyle = g; ctx.fillRect(lx, e.y, rx - lx, e.h);
  const n = 2 + Math.round(near * 3);
  for (let i = 0; i < n; i++) {
    const y = e.y + 12 + ((e.h - 24) * (i + 0.5)) / n + Math.sin(time * 3 + i) * 6;
    strokeBolt(ctx, lx, y, rx, y, frameSeed(time, i + 50), { amp: 8 + near * 8, w: 1.5 + near * 1.5, col: RC.arc, core: '#ffffff', alpha: 0.5 + near * 0.5, seg: 8 });
  }
  // chevrons pointing in
  ctx.fillStyle = `rgba(255,226,58,${0.4 + 0.4 * Math.sin(time * 6)})`;
  ctx.font = `20px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('▲', e.x + e.w / 2, e.y - 14);
  ctx.restore();
};

const drawScorches = (ctx, juice) => {
  if (!juice.scorches.length) return;
  ctx.save();
  for (const s of juice.scorches) {
    const a = clamp(s.life / s.maxLife, 0, 1);
    const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r);
    g.addColorStop(0, `rgba(255,240,200,${0.7 * a * a})`); g.addColorStop(0.4, `rgba(255,140,60,${0.35 * a})`); g.addColorStop(1, 'rgba(40,20,10,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill();
  }
  ctx.restore();
};

const drawEnemies = (ctx, world, time) => {
  for (const e of world.enemies) {
    if (!e.alive) continue;
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
    ctx.save(); ctx.translate(cx, cy);
    const flash = e.hitFlash > 0;
    ctx.fillStyle = flash ? '#ffffff' : (e.type === 'tank' ? RC.boss : (e.type === 'shooter' ? RC.enemy2 : (e.type === 'shielded' ? '#6a86c8' : RC.enemy)));
    ctx.strokeStyle = RC.enemyEdge; ctx.lineWidth = 2;
    if (e.type === 'float' || e.type === 'shielded') {
      ctx.beginPath(); ctx.moveTo(0, -e.h / 2); ctx.lineTo(e.w / 2, e.h / 2); ctx.lineTo(-e.w / 2, e.h / 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffe0e8'; ctx.fillRect(-5, e.h * 0.05, 10, 4); // visor slit
    } else if (e.type === 'shooter') {
      const r = e.w / 2;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + Math.PI / 8; const px = Math.cos(a) * r, py = Math.sin(a) * r; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // charging core: brightens before each shot (telegraph, plan B8)
      const charge = clamp(1 - (e.shootT || 0) / TUNING.shooterFireInterval, 0, 1);
      ctx.fillStyle = flash ? '#ffffff' : RC.bossCore;
      ctx.beginPath(); ctx.arc(0, 0, e.w * (0.14 + charge * 0.1), 0, TAU); ctx.fill();
      if (charge > 0.75) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,120,140,${(charge - 0.75) * 3})`; ctx.beginPath(); ctx.arc(0, 0, e.w * 0.45, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
    } else if (e.type === 'relay') {
      const r = e.w / 2;
      ctx.fillStyle = flash ? '#ffffff' : '#27406e';
      ctx.beginPath();
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + Math.PI / 6; const px = Math.cos(a) * r, py = Math.sin(a) * r; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#7fd8ff'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = '#7fd8ff'; ctx.globalAlpha = 0.4 + 0.4 * Math.sin(time * 6 + e.phase);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.45, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    } else if (e.type === 'charger') {
      const d = e.dir || 1, r = e.w / 2;
      ctx.fillStyle = flash ? '#ffffff' : RC.enemy2;
      ctx.beginPath(); ctx.moveTo(d * r, 0); ctx.lineTo(-d * r, -e.h / 2); ctx.lineTo(-d * r * 0.4, 0); ctx.lineTo(-d * r, e.h / 2); ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else {
      ctx.fillRect(-e.w / 2, -e.h / 2, e.w, e.h); ctx.strokeRect(-e.w / 2, -e.h / 2, e.w, e.h);
      ctx.fillStyle = '#ffe0e8'; ctx.fillRect((e.dir || 1) * e.w * 0.12 - 6, -e.h * 0.2, 12, 5); // visor
      if (e.type === 'tank') { ctx.fillStyle = RC.bossCore; ctx.beginPath(); ctx.arc(0, 0, e.w * 0.18, 0, TAU); ctx.fill(); }
    }
    if (e.shield) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(120,200,255,0.9)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, e.w * 0.85, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 0.18; ctx.fillStyle = '#7fd8ff';
      ctx.beginPath(); ctx.arc(0, 0, e.w * 0.85, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
    if (e.maxHp > 40 && e.hp < e.maxHp) {
      const w = e.w, frac = e.hp / e.maxHp;
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(e.x, e.y - 10, w, 5);
      ctx.fillStyle = RC.trap; ctx.fillRect(e.x, e.y - 10, w * frac, 5);
    }
  }
};

const drawBoss = (ctx, world, time) => {
  const b = world.boss; if (!b || !b.alive) return;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  if (b.state === 'wind' && b.diveY != null) {
    ctx.save();
    ctx.globalAlpha = 0.18 + 0.22 * Math.abs(Math.sin(time * 22));
    ctx.fillStyle = RC.trap;
    ctx.fillRect(0, b.diveY, world.w, b.h);
    ctx.globalAlpha = 0.9; ctx.strokeStyle = '#ff5c7a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, b.diveY); ctx.lineTo(world.w, b.diveY);
    ctx.moveTo(0, b.diveY + b.h); ctx.lineTo(world.w, b.diveY + b.h); ctx.stroke();
    ctx.restore();
  }
  if (b.shielded) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const e of world.enemies) {
      if (e.type !== 'relay' || !e.alive) continue;
      strokeBolt(ctx, cx, cy, e.x + e.w / 2, e.y + e.h / 2, frameSeed(time, e.x | 0), { amp: 18, w: 2, col: '#7fd8ff', core: '#e0f6ff', alpha: 0.6, seg: 20 });
    }
    const pr = 0.5 + 0.5 * Math.sin(time * 5);
    ctx.strokeStyle = '#7fd8ff'; ctx.lineWidth = 4; ctx.globalAlpha = 0.7;
    ctx.beginPath(); ctx.arc(cx, cy, b.w * 0.85 + pr * 6, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 0.12; ctx.fillStyle = '#7fd8ff';
    ctx.beginPath(); ctx.arc(cx, cy, b.w * 0.85, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // anger: each armor crack shifts the hull toward red (plan D3)
  const anger = 1 - b.armor / b.maxArmor;
  ctx.save(); ctx.translate(cx, cy);
  ctx.fillStyle = b.hitFlash > 0.5 ? '#ffffff' : mixc(RC.boss, '#5a1830', anger);
  ctx.strokeStyle = mixc(RC.bossEdge, '#ff5c7a', anger); ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -b.h / 2); ctx.lineTo(b.w / 2, -b.h * 0.1); ctx.lineTo(b.w * 0.35, b.h / 2);
  ctx.lineTo(-b.w * 0.35, b.h / 2); ctx.lineTo(-b.w / 2, -b.h * 0.1); ctx.closePath();
  ctx.fill(); ctx.stroke();
  // armor plates (one per remaining armor point) bolted along the hull
  ctx.fillStyle = mixc('#3f5aa8', '#a83a5a', anger);
  for (let i = 0; i < b.armor; i++) { const ax = -b.w * 0.3 + (i + 0.5) * (b.w * 0.6 / b.maxArmor); ctx.fillRect(ax - 9, -b.h * 0.32, 18, 10); }
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = RC.bossCore; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(time * (5 + anger * 10));
  ctx.beginPath(); ctx.arc(0, 0, b.w * 0.12, 0, TAU); ctx.fill();
  if (anger > 0) for (let i = 0; i < 1 + anger * 4; i++) {
    const a = rng() * TAU;
    strokeBolt(ctx, 0, 0, Math.cos(a) * b.w * 0.5, Math.sin(a) * b.h * 0.5, frameSeed(time, i + 900), { amp: 10, w: 1.5, col: '#ff5c7a', core: '#ffd0da', alpha: 0.6, seg: 10 });
  }
  if (b.telegraph > 0) {
    const tw = 1 - b.telegraph / TUNING.bossTelegraph;
    ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(time * 30));
    ctx.fillStyle = '#fff0a0';
    ctx.beginPath(); ctx.arc(0, b.h * 0.4, b.w * (0.14 + tw * 0.22), 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.5; ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, b.w * 0.5 * (1 - tw) + 6, 0, TAU); ctx.stroke();
  }
  ctx.restore();
};

const drawProjectiles = (ctx, world) => {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const p of world.projectiles) {
    const col = p.from === 'player' ? RC.beam : RC.trap;
    ctx.fillStyle = col; ctx.globalAlpha = 0.18;
    ctx.beginPath(); ctx.arc(p.x - p.vx * 0.03, p.y - p.vy * 0.03, p.r * 1.4, 0, TAU); ctx.fill(); // motion trail
    ctx.globalAlpha = 0.45;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 1.8, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = p.from === 'player' ? '#ffffff' : '#ffd0d0';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.7, 0, TAU); ctx.fill();
  }
  ctx.restore();
};

// ── Beam: a forked bolt, not a slab (plan B3) ───────────────────────────────
const drawBeam = (ctx, world, time) => {
  const b = world.beamBlast; if (!b) return;
  const a = clamp(b.life / b.maxLife, 0, 1);
  const x1 = b.x0 + b.dir * b.len, yC = b.yC;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  // the damage band as a faint ionised sheath that fades to its edges (keeps
  // the hit area readable without drawing a hard box)
  const sg = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
  const sa = a * (b.max ? 0.2 : 0.12);
  sg.addColorStop(0, 'rgba(159,232,255,0)'); sg.addColorStop(0.5, `rgba(159,232,255,${sa})`); sg.addColorStop(1, 'rgba(159,232,255,0)');
  ctx.fillStyle = sg; ctx.fillRect(b.x, b.y, b.w, b.h);
  // max shot: a brief white flash along the core, then decay
  if (b.max && b.life > b.maxLife - 0.06) {
    const fg = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
    fg.addColorStop(0, 'rgba(255,255,255,0)'); fg.addColorStop(0.5, 'rgba(255,255,255,0.5)'); fg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = fg; ctx.fillRect(b.x, b.y, b.w, b.h);
  }
  const f = b.frac ?? 1, seed = frameSeed(time, 77);
  const w = b.max ? 9 : 2.5 + f * 5;
  strokeBolt(ctx, b.x0, yC, x1, yC, seed, { amp: 8 + f * 14, w, col: b.max ? RC.beamMax : RC.beam, core: '#ffffff', alpha: a, branches: b.max ? 7 : 2 + ((f * 4) | 0), seg: 26 });
  // max: a fan of thinner bolts filling the band, converging on the muzzle
  if (b.max) for (const k of [-0.3, 0.3, -0.15, 0.15]) {
    strokeBolt(ctx, b.x0, yC, x1, yC + b.h * k, seed + ((k * 100) | 0), { amp: 10, w: 2.2, col: RC.beam, core: '#e8fbff', alpha: a * 0.7, branches: 1, seg: 30 });
  }
  // muzzle + impact glows
  for (const [x, r] of [[b.x0, 18 + f * 22], [x1, 14 + f * 30]]) {
    const g = ctx.createRadialGradient(x, yC, 0, x, yC, r * (b.max ? 2.2 : 1));
    g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(159,232,255,0)');
    ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, yC, r * (b.max ? 2.2 : 1), 0, TAU); ctx.fill();
  }
  ctx.restore();
};

// ── Radial: a jagged ring with spokes to everything it touched (plan B4) ─────
const drawRadial = (ctx, world, time) => {
  const r = world.radial; if (!r || r.r < 2) return;
  const a = clamp(r.life / r.maxLife, 0, 1);
  const col = r.big ? RC.radial : RC.beam;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = a * 0.12; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, TAU); ctx.fill();
  const n = r.big ? 22 : 14, seed = frameSeed(time, 333);
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU;
    strokeBolt(ctx, r.x + Math.cos(a0) * r.r, r.y + Math.sin(a0) * r.r, r.x + Math.cos(a1) * r.r, r.y + Math.sin(a1) * r.r, seed + i, { amp: 6 + r.r * 0.02, w: r.big ? 3 : 2, col, core: '#f3ecff', alpha: a, seg: 10 });
  }
  let k = 0;
  for (const o of r.hit) {
    if (k++ > 8) break;
    strokeBolt(ctx, r.x, r.y, o.x + (o.w || 0) / 2, o.y + (o.h || 0) / 2, seed + 50 + k, { amp: 14, w: 2, col, core: '#ffffff', alpha: a * 0.9, branches: 1, seg: 16 });
  }
  ctx.restore();
};

// ── Player: the Volt core whose lightning reaches for the world (plan B2) ────
const ARC = { t: -1, n: 0, x: new Float32Array(6), y: new Float32Array(6), kind: new Uint8Array(6) };
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.707, 0.707], [-0.707, 0.707], [0.707, -0.707], [-0.707, -0.707]];
const refreshArcs = (p, world, time) => {
  ARC.n = 0; ARC.t = time;
  const reach = TUNING.arcSurfaceBase + TUNING.arcSurfaceVolt * clamp(p.voltFrac, 0, 1.5);
  const solids = world.solids();
  // nearest surface hit per probe direction; keep the 3 closest (rotating start for variety)
  const start = (rng() * 8) | 0;
  for (let j = 0; j < 8 && ARC.n < 3; j++) {
    const [dx, dy] = DIRS[(start + j) % 8];
    let best = reach;
    for (const s of solids) { const t = rayRect(p.cx, p.cy, dx, dy, s, reach); if (t < best) best = t; }
    if (best < reach && best > p.w * 0.45) { ARC.x[ARC.n] = p.cx + dx * best; ARC.y[ARC.n] = p.cy + dy * best; ARC.kind[ARC.n++] = 0; }
  }
  for (const e of world.enemies) {
    if (!e.alive || ARC.n >= 6) continue;
    const ex = e.x + e.w / 2, ey = e.y + e.h / 2;
    if (Math.hypot(ex - p.cx, ey - p.cy) < TUNING.arcEnemyR) { ARC.x[ARC.n] = ex; ARC.y[ARC.n] = ey; ARC.kind[ARC.n++] = 1; }
  }
};

const drawPlayer = (ctx, p, skills, world, time) => {
  if (!p.alive) return;
  const vf = p.voltFrac;
  const cf = skills && skills.beamActive ? clamp(skills.beamCharge / TUNING.beamMaxHold, 0, 1) : 0;
  const full = cf >= 0.99;
  let cx = p.cx, cy = p.cy;
  if (full) { cx += (rng() - 0.5) * 3; cy += (rng() - 0.5) * 3; } // full-charge tremble (player only)
  const baseR = p.w * 0.46 * (0.6 + 0.4 * vf) * (1 - cf * 0.15);
  const col = p.over ? '#fff6c0' : (vf > 0.5 ? mix(RC.voltMid, RC.voltHi, (vf - 0.5) * 2) : mix(RC.voltLo, RC.voltMid, vf * 2));
  const blink = p.invuln > 0 && p.invuln < 5 && Math.floor(time * 20) % 2 === 0;

  if (p.over) {
    const hb = 0.5 + 0.5 * Math.sin(time * 42);
    ctx.save(); ctx.translate(cx, cy); ctx.globalCompositeOperation = 'lighter';
    // a tight aura (the old screen-wide glow softened the whole frame through bloom)
    ctx.fillStyle = '#fff2a0'; ctx.globalAlpha = 0.16 + 0.2 * hb;
    ctx.beginPath(); ctx.arc(0, 0, baseR * (2.6 + hb * 0.6), 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffe23a'; ctx.lineWidth = 2 + hb * 3; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.arc(0, 0, baseR * 2.3, 0, TAU); ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + time * 3, len = baseR * (3 + ((i * 37) % 5) * 0.5);
      strokeBolt(ctx, 0, 0, Math.cos(a) * len, Math.sin(a) * len, frameSeed(time, i + 600), { amp: 9, w: 1.5, col: '#ffe23a', core: '#ffffff', alpha: 0.75, seg: 8 });
    }
    ctx.restore();
  }

  // dash trail: afterimages + a lightning streak through them
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const t of p.trail) { ctx.globalAlpha = clamp(t.a, 0, 1) * 0.45; ctx.fillStyle = RC.arc; ctx.beginPath(); ctx.arc(t.x, t.y, baseR * 0.8, 0, TAU); ctx.fill(); }
  if (p.trail.length > 2) { const t0 = p.trail[0]; strokeBolt(ctx, t0.x, t0.y, cx, cy, frameSeed(time, 5), { amp: 10, w: 2.5, col: RC.arc, core: '#ffffff', alpha: clamp(t0.a, 0, 1), seg: 12 }); }
  ctx.globalAlpha = 1; ctx.restore();

  if (blink) return;

  // lightning that spans out to nearby walls / enemies
  if (time - ARC.t > TUNING.arcRefresh || time < ARC.t) refreshArcs(p, world, time);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < ARC.n; i++) {
    const enemy = ARC.kind[i] === 1;
    if (!enemy && rng() > 0.55 + vf * 0.4) continue; // flicker: arcs come and go
    strokeBolt(ctx, cx, cy, ARC.x[i], ARC.y[i], frameSeed(time, i + 10), {
      amp: 14, w: enemy ? 1.8 : 1.2 + vf, col: enemy ? '#ff8aa2' : RC.arc, core: enemy ? '#ffe0e8' : '#ffffff', alpha: (enemy ? 0.7 : 0.45 + vf * 0.45) * (1 - cf * 0.7), branches: enemy ? 0 : 1, seg: 12
    });
    if (!enemy) { ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.7; ctx.fillRect(ARC.x[i] - 2, ARC.y[i] - 2, 4, 4); }
  }
  ctx.restore();

  ctx.save(); ctx.translate(cx, cy);
  // squash on landing, stretch with vertical speed
  const st = clamp(Math.abs(p.vy) / 2000, 0, 0.18) * (p.onGround ? 0 : 1);
  const sq = p.squash || 0;
  ctx.scale(1 + sq * 0.35 - st * 0.5, 1 - sq * 0.3 + st);
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = col; ctx.globalAlpha = 0.22 + 0.22 * vf + cf * 0.2;
  ctx.beginPath(); ctx.arc(0, 0, baseR * (2.0 + vf), 0, TAU); ctx.fill();
  // core arcs — pulled inward while charging
  const arcs = 4 + Math.round(vf * 6) + Math.round(cf * 6);
  for (let i = 0; i < arcs; i++) {
    const a = (i / arcs) * TAU + time * 2;
    const len = baseR * (1.6 + vf * 2.0) * (1 - cf * 0.55) * (0.7 + ((i * 53) % 7) / 10);
    strokeBolt(ctx, 0, 0, Math.cos(a) * len, Math.sin(a) * len, frameSeed(time, i + 200), { amp: 6, w: 1 + cf, col: full ? '#ffffff' : RC.arc, core: '#ffffff', alpha: 0.45 + 0.4 * vf, seg: 6 });
  }
  if (cf > 0) {
    ctx.globalAlpha = 0.9; ctx.strokeStyle = full ? (Math.sin(time * 40) > 0 ? '#ffffff' : RC.voltHi) : RC.beam; ctx.lineWidth = 3 + cf * 4;
    ctx.beginPath(); ctx.arc(0, 0, baseR * 1.7, -Math.PI / 2, -Math.PI / 2 + cf * TAU); ctx.stroke();
  }
  if (skills && skills.radialActive) {
    const rf = clamp(skills.radialCharge / TUNING.radialMaxHold, 0, 1);
    ctx.globalAlpha = 0.5; ctx.strokeStyle = RC.radial; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, baseR + rf * 120, 0, TAU); ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1; ctx.fillStyle = p.hitFlash > 0 ? '#ffffff' : col;
  ctx.beginPath(); ctx.arc(0, 0, baseR, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.7 * (0.4 + vf * 0.6);
  ctx.beginPath(); ctx.arc(-baseR * 0.25, -baseR * 0.25, baseR * 0.4, 0, TAU); ctx.fill();
  ctx.restore();
};

const drawBolts = (ctx, juice) => {
  if (!juice.bolts.length) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const b of juice.bolts) {
    const a = clamp(b.life / b.maxLife, 0, 1);
    strokeBolt(ctx, b.x0, b.y0, b.x1, b.y1, b.seed + ((a * 6) | 0), { w: b.w * (0.5 + a * 0.5), col: b.col, core: '#ffffff', alpha: a, branches: 2, seg: 14 });
  }
  ctx.restore();
};

const drawTutorial = (ctx, world, time) => {
  const pulse = 0.5 + 0.5 * Math.sin(time * 3);
  for (const tut of world.tutorial) {
    ctx.save(); ctx.translate(tut.x, tut.y);
    ctx.globalAlpha = 0.5 + pulse * 0.4;
    ctx.strokeStyle = RC.text; ctx.lineWidth = 3; ctx.fillStyle = 'rgba(20,30,60,0.6)';
    roundRect(ctx, -22, -34, 44, 64, 20); ctx.fill();
    const left = tut.skill === 'beam';
    ctx.save();
    roundRect(ctx, -22, -34, 44, 64, 20); ctx.clip();
    ctx.fillStyle = pulse > 0.5 ? RC.voltHi : RC.beam; ctx.globalAlpha = 0.45 + pulse * 0.45;
    ctx.fillRect(left ? -22 : 0, -34, 22, 32);
    ctx.restore();
    ctx.globalAlpha = 0.5 + pulse * 0.4;
    roundRect(ctx, -22, -34, 44, 64, 20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(0, -2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-22, -2); ctx.lineTo(22, -2); ctx.stroke();
    ctx.globalAlpha = 0.6 + pulse * 0.3; ctx.fillStyle = RC.text;
    ctx.font = `18px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(left ? 'HOLD' : 'TAP', 0, 56);
    ctx.strokeStyle = left ? RC.voltHi : RC.radial; ctx.lineWidth = 3; ctx.globalAlpha = 0.4 + pulse * 0.5;
    ctx.beginPath(); ctx.arc(70, 0, 16 + pulse * 8, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1; ctx.textAlign = 'left';
};

const drawLabels = (ctx, juice) => {
  if (!juice.labels || !juice.labels.length) return;
  ctx.save(); ctx.textAlign = 'center';
  for (const l of juice.labels) {
    const a = clamp(l.life / l.maxLife, 0, 1);
    const dx = Math.sin(l.wob) * 6;
    ctx.globalAlpha = a;
    ctx.font = `${l.size}px ${FONT}`;
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(4,8,20,0.8)';
    ctx.strokeText(l.text, l.x + dx, l.y);
    ctx.fillStyle = l.color; ctx.fillText(l.text, l.x + dx, l.y);
  }
  ctx.globalAlpha = 1; ctx.textAlign = 'left'; ctx.restore();
};

const drawParticles = (ctx, juice) => {
  ctx.save();
  juice.particles.forEach((q) => {
    const a = clamp(q.life / q.maxLife, 0, 1);
    ctx.globalCompositeOperation = q.additive ? 'lighter' : 'source-over';
    ctx.globalAlpha = a; ctx.fillStyle = q.color;
    const s = q.size * (0.5 + a * 0.5);
    ctx.fillRect(q.x - s / 2, q.y - s / 2, s, s);
  });
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
};

// ── helpers ──
const roundRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
};
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const mix = (a, b, t) => { t = clamp(t, 0, 1); const A = hex(a), B = hex(b); return `rgb(${Math.round(lerp(A[0], B[0], t))},${Math.round(lerp(A[1], B[1], t))},${Math.round(lerp(A[2], B[2], t))})`; };
const mixc = mix;
