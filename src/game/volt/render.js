// render.js — Canvas2D. Camera follows the player; the world is drawn in world
// space (scaled to a VIEW_H-tall window → resolution independent).
//
// Smash-hit plan B: LIGHTNING is the art direction. One allocation-free bolt
// primitive (`strokeBolt`) draws every electric thing: the player's arcs that
// snap to nearby walls and enemies, the forked charged beam, the radial ring,
// chain-lightning kills, conductor wires, trap emitters and the extraction gate.
// A storm-city parallax backdrop sits behind it all; bloom adds the glow.

import { CRITTER_PATH, HOOK, SNATCH, snatchAt } from './hooks.js';
import { onCanvasReset } from './canvasReset.js';
import { TUNING } from './tuning.js';
import { clamp, lerp, TAU, rng, rayRect } from './core.js';
import { ART, sprite, drawSprite, flashSprite, drawBand } from './art.js';
import { SUMMIT_DOOR } from './towers.js';
import { drawHazardsBack, drawHazardsFront, drawBeacons } from './hazardsRender.js';
import { radialReach, radialTargets } from './skills.js';
import { drawDynamo, drawAura, drawExtractFront, FORMS, tinted } from './extractRender.js';
import { formOf } from './extract.js';
import { drawCallout, bake as bakeCallout, TAUNT } from './callouts.js';
import { isNewFoe } from './newFoes.js';
import { drawNewFoe, drawFoeLinks } from './foeRender.js';
import { divePoint, flutterSky } from './flutter.js';
import { AIR, flying } from './flight.js';
import { drawSkyRush, drawShip, drawAirFoe, drawFlightFx, drawRocket, cockpit } from './flightRender.js';

// ── STORM INK: the procedural world joins the painted one ────────────────────
// With the art layer on, everything the code still draws (lightning, platforms,
// backdrop, beams, rings) moves to the Storm Ink palette — sooty slate masses,
// sulfur-and-cream lightning, squall teal for secondary energy, rust for hostile
// machines — and every bolt gets a black ink contour under its core. The palette
// is chosen once at load (`?art=off` and a reload restore the neon look).
const INK = ART.on;
export const INK_LINE = '#120e1a';
if (INK) Object.assign(TUNING.col, {
  bg0: '#141827', bg1: '#222d45', shardDark: '#10141f', shardEdge: 'rgba(232,220,192,0.08)',
  ground: '#1d2539', groundEdge: '#e8dcc0', platform: '#262f47', platformEdge: '#e8dcc0',
  door: '#3b2a6b', doorEdge: '#ffd23a',
  voltHi: '#ffd23a', voltMid: '#fff3b0', voltLo: '#6a6f80',
  arc: '#ffd23a', beam: '#ffd23a', beamHot: '#fff8dc', beamMax: '#ffe680', radial: '#1fb3a6',
  enemy: '#e8562a', enemyEdge: '#ffb08a', enemy2: '#e8562a', trap: '#e8562a', trapArmed: '#ffb03a',
  switchOff: '#6a6f80', switchOn: '#1fb3a6', capsuleS: '#fff3b0', capsuleB: '#ffd23a',
  boss: '#2b3a55', bossEdge: '#e8dcc0', bossCore: '#e8562a'
});

// ── Storm Ink sprite sizes, in world units (the art layer, art.js) ───────────
// enemy type -> [sprite, height in box-heights, anchor]
const ENEMY_ART = {
  patrol: ['enemy/patrol', 1.35, 'feet'], float: ['enemy/float', 1.7, 'centre'], charger: ['enemy/charger', 1.35, 'feet'],
  shielded: ['enemy/shielded', 1.45, 'centre'], shooter: ['enemy/shooter', 1.25, 'centre'], tank: ['enemy/tank', 1.1, 'feet'],
  relay: ['enemy/relay', 1.7, 'centre']
};

const RC = TUNING.col;
export const RC_REF = RC; // the live palette, for hazardsRender.js
// tutorial captions painted on the canvas; the host sets them from i18n
export const TUT_TEXT = { hold: 'HOLD', tap: 'TAP', walljump: 'WALL JUMP' };
/** The device the world's own hints are drawn for (TutorialLayer sets it): a touch pad on screen shows its button, not a mouse. */
// (locked: a touch charge waiting for its tap — touchCharge.js: the world's HOLD hint for that skill says TAP then)
export const HINT_MODE = { touch: false, keys: { beam: 'E', radial: 'Shift', dash: 'R', right: 'D', jump: '' }, locked: { beam: false, radial: false } };
// the canvas labels' font stack: the host sets it per language (i18n/localeDirection.fontStackFor), so a
// language Russo One does not fully cover never mixes two fonts inside one word
export const CANVAS_FONT = { stack: "'Russo One','Segoe UI',system-ui,sans-serif" };
let _bloomC = null, _bloomCtx = null;
onCanvasReset(() => { _bloomC = _bloomCtx = null; });

// Bloom (roadmap #8): downsample the frame, blur it, add it back so bright /
// additive areas (arcs, beams, capsules) glow.
const applyBloom = (ctx) => {
  if (!TUNING.bloom || TUNING.lite) return;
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
    ctx.globalAlpha = TUNING.bloomAlpha * (INK ? 0.65 : 1); // gentler over painted art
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
export const strokeBolt = (ctx, x0, y0, x1, y1, seed, o) => {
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
  if (INK) { // Storm Ink: a black brush contour under the bolt, drawn opaque whatever the blend mode
    const op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'source-over';
    ctx.lineJoin = o.thin ? 'miter' : 'round'; ctx.miterLimit = 3; // thin bolts keep sharp elbows
    ctx.globalAlpha = a * 0.9; ctx.strokeStyle = INK_LINE; ctx.lineWidth = o.thin ? o.w + 1.4 : o.w * 1.6 + 3; ctx.stroke();
    ctx.globalCompositeOperation = op;
    ctx.globalAlpha = a * 0.16; ctx.strokeStyle = o.col; ctx.lineWidth = o.w * (o.w > 5 ? 2.0 : 2.6); ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = a; ctx.strokeStyle = o.col; ctx.lineWidth = o.thin ? o.w * 0.9 : o.w * 1.15 + 0.8; ctx.stroke(); // the sulfur edge
    ctx.strokeStyle = o.core || '#fff8dc'; ctx.lineWidth = Math.max(0.8, o.w * 0.55); ctx.stroke(); // the white-hot core
    ctx.globalCompositeOperation = op;
  } else {
    ctx.globalAlpha = a * 0.33; ctx.strokeStyle = o.col; ctx.lineWidth = o.w * (o.w > 5 ? 2.2 : 3.2); ctx.stroke();
    ctx.globalAlpha = a; ctx.strokeStyle = o.core || '#ffffff'; ctx.lineWidth = o.w; ctx.stroke();
  }
  for (let b = 0; b < nb; b++) {
    const bl = len * (0.12 + brnd() * 0.22);
    strokeBolt(ctx, BX[b], BY[b], BX[b] + Math.cos(BA[b]) * bl, BY[b] + Math.sin(BA[b]) * bl, seed * 31 + b * 7 + 3,
      { amp: bl * 0.25, w: Math.max(1, o.w * 0.5), col: o.col, core: o.core, alpha: a * 0.8, branches: 0, seg: 10, thin: o.thin });
  }
};

export const frameSeed = (time, k) => ((time * 24) | 0) * 7919 + k * 104729;

// view: { scale, camX, camY, w, h } computed by game.js
// a boss beyond the edge of the screen (a narrow phone in a wide room) is pointed at,
// at its height, so a charge is never aimed blind
const drawBossPointer = (ctx, world, view, time) => {
  const b = world.boss; if (!b || !b.alive) return;
  const cx = b.x + b.w / 2;
  const side = cx < view.camX - 20 ? -1 : cx > view.camX + view.w + 20 ? 1 : 0;
  if (!side) return;
  const x = side < 0 ? view.camX + 34 : view.camX + view.w - 34;
  const y = clamp(b.y + b.h / 2, view.camY + 60, view.camY + view.h - 60);
  const k = 1 + 0.12 * Math.sin(time * 8);
  const arrow = INK && sprite('fx/boss-pointer');
  if (arrow) { drawSprite(ctx, arrow, x, y, (52 * k) / arrow.meta.h, side); return; } // the painted arrow (hero-fx), pointing the boss's way
  ctx.save(); ctx.translate(x, y); ctx.scale(side * k, k);
  ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(-12, -22); ctx.lineTo(-4, 0); ctx.lineTo(-12, 22); ctx.closePath();
  ctx.lineJoin = 'round'; ctx.strokeStyle = INK_LINE; ctx.lineWidth = 8; ctx.stroke();
  ctx.fillStyle = '#e8562a'; ctx.fill();
  ctx.restore();
};

// Preview videos are "pure gameplay": with ?clean=1 (dev server only) the canvas draws none of its own interface.
export const CLEAN_FEED = !!import.meta.env?.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).get('clean') === '1';

// #perf-2: per-section time of a frame, collected only while `PERF.on` (the ?perf=1 probe, tools/perf/volt-probe.mjs)
export const PERF = { on: false, t: 0, acc: {}, frames: 0, skip: {} };
const mk = (n) => { if (!PERF.on) return; const t = performance.now(); PERF.acc[n] = (PERF.acc[n] || 0) + t - PERF.t; PERF.t = t; PERF.onMark?.(n); }; // (onMark: the probe's per-section pixel count)

export const drawScene = (ctx, cssW, cssH, st) => {
  const { world, player, skills, juice, view, time, dpr } = st;
  HERO.gold = !!st.golden; HERO.px = view.scale * dpr;
  const off = juice.offset();

  if (PERF.on) { PERF.t = performance.now(); PERF.frames++; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (PERF.skip.backdrop) { ctx.fillStyle = '#10162a'; ctx.fillRect(0, 0, cssW, cssH); } else drawBackdrop(ctx, cssW, cssH, world, view, time);
  if (st.flyby) drawFlyby(ctx, cssW, cssH, st.flyby, time); // the sky hook: behind the playfield, in front of the skyline
  mk('drawBackdrop');

  ctx.save();
  ctx.translate(off.x, off.y);
  ctx.scale(view.scale, view.scale);
  ctx.translate(-view.camX, -view.camY);

  if (world.hook?.ship) drawHookShip(ctx, world.hook.ship, time); // Spark's airship: behind everything of the playfield
  if (world.drops?.length) for (const d of world.drops) if (d.ship) drawHookShip(ctx, d.ship, time); // ...and every stage's drops (hooks.js)
  if (world.escorts?.length) for (const s of world.escorts) if (s.ship) drawEscort(ctx, s.ship, time); // the hero's own airship crosses (hooks.js ESCORT)
  drawRails(ctx, world, time, view, player);
  mk('drawRails');
  drawWires(ctx, world, time, view);
  mk('drawWires');
  drawSkyRush(ctx, world.flight, view, time); // the airship stage: clouds and wind rushing past
  mk('drawSkyRush');
  drawHazardsBack(ctx, world, time, player); // grid taps, updrafts, strike warnings (hazards.js)
  mk('drawHazardsBack');
  drawPlatforms(ctx, world, view, time);
  mk('drawPlatforms');
  drawBeacons(ctx, world, time, player);
  mk('drawBeacons');
  drawBreakables(ctx, world, time, view);
  mk('drawBreakables');
  drawBoltPad(ctx, world, time, view);
  mk('drawBoltPad');
  drawDoors(ctx, world, time);
  drawSummitDoors(ctx, world, time, view);
  mk('drawDoors');
  drawWarps(ctx, world, time, view);
  mk('drawWarps');
  drawTraps(ctx, world, time, view);
  if (world.zaps?.length) drawZaps(ctx, world, time, view);
  mk('drawTraps');
  drawSwitches(ctx, world, time, view);
  drawVaults(ctx, world, time, view);
  drawSwitchHelp(ctx, world, time);
  mk('drawSwitches');
  drawCapsules(ctx, world, time, view);
  mk('drawCapsules');
  drawTanks(ctx, world, time);
  mk('drawTanks');
  drawSigns(ctx, world, time);
  mk('drawSigns');
  drawDynamo(ctx, world, st.extraction, time);
  mk('drawDynamo');
  if (world.exit && world.exitLocked) drawGateLock(ctx, world, world.exit, time);
  mk('drawGateLock');
  if (!TUNING.minimal) drawScorches(ctx, juice); // (the minimum tier, quality.js #perf-3: decoration only)
  mk('drawScorches');
  drawEnemies(ctx, world, time, player, view);
  if (world.hook?.drone || world.critter || world.drops?.length) drawHooks(ctx, world, time, view);
  if (world.snatch) drawSnatch(ctx, world.snatch, time);
  drawGuardianTethers(ctx, world, time);
  drawCurtains(ctx, world, time, view);
  mk('drawEnemies');
  drawFoeLinks(ctx, world, player, time);
  mk('drawFoeLinks');
  drawFlightFx(ctx, world.flight, time);
  mk('drawFlightFx');
  drawBossExtras(ctx, world, time, view);
  mk('drawBossExtras');
  drawBoss(ctx, world, time, player);
  mk('drawBoss');
  if (!CLEAN_FEED) drawBossPointer(ctx, world, view, time);
  mk('drawBossPointer');
  if (!TUNING.minimal) drawDebris(ctx, juice);
  mk('drawDebris');
  drawProjectiles(ctx, world);
  mk('drawProjectiles');
  drawRadial(ctx, world, time, view);
  mk('drawRadial');
  drawBurstAim(ctx, world, skills, player, time);
  mk('drawBurstAim');
  drawBeam(ctx, world, time);
  mk('drawBeam');
  HERO.riding = !!player?.ride; // (read by drawChargeGauge: no charge ring anywhere while the robot is driven)
  if (!CLEAN_FEED) { drawTutorial(ctx, world, time, view); drawChargeHints(ctx, world, time); }
  mk('drawTutorial');
  if (!st.heroHidden) drawAura(ctx, player, st.extraction, time);
  mk('drawAura');
  HERO.form = formOf(st.extraction); HERO.power = st.extraction?.p || 0; // the hero shows how full the dynamo is
  if (st.ghost && !CLEAN_FEED && !world.flight) drawBestGhost(ctx, st.ghost, time, view, dpr, player.h);
  if (st.attract && !CLEAN_FEED) drawAttract(ctx, st.attract, player, time, view, dpr);
  mk('drawBestGhost');
  drawMechs(ctx, world, player, time, view, view.scale * dpr);
  mk('drawMechs');
  drawShip(ctx, world.flight, player, time);
  mk('drawShip');
  if (st.heroHidden) { /* not yet: the lightning has not landed */ } else if (flying(world.flight)) { // the ball sits in the cockpit: drawn at its own size there
    const box = { x: player.x, y: player.y, w: player.w, h: player.h };
    Object.assign(player, cockpit(player));
    drawPlayer(ctx, player, skills, world, time);
    Object.assign(player, box);
  } else drawPlayer(ctx, player, skills, world, time);
  mk('drawPlayer');
  drawExtractFront(ctx, player, st.extraction, time, juice.reduced);
  mk('drawExtractFront');
  drawBolts(ctx, juice);
  mk('drawBolts');
  drawRings(ctx, juice);
  mk('drawRings');
  if (!TUNING.minimal) drawPuffs(ctx, juice);
  mk('drawPuffs');
  drawParticles(ctx, juice);
  mk('drawParticles');
  drawHazardsFront(ctx, world, time, view); // strike bolts, the blackout wall
  mk('drawHazardsFront');
  if (!CLEAN_FEED) drawLabels(ctx, juice, view);
  mk('drawLabels');
  if (!CLEAN_FEED) drawCallout(ctx, juice.callouts, player, view, (k) => (juice.tr ? juice.tr(`volt.say.${k}`) : k), juice.reduced);
  mk('drawCallout');

  ctx.restore();

  applyBloom(ctx); // roadmap #8
  mk('applyBloom');
  if (st.flyby && !CLEAN_FEED) drawTaunt(ctx, cssW, cssH, st.flyby, (k) => (juice.tr ? juice.tr(k) : k)); // its words: over the world
  if (world.snatch && !CLEAN_FEED) drawSnatchTaunt(ctx, cssW, cssH, world.snatch, view, off, (k) => (juice.tr ? juice.tr(k) : k));

  // flash overlay (screen space)
  if (juice.flash > 0) {
    ctx.globalAlpha = clamp(juice.flash, 0, 1) * 0.8;
    ctx.fillStyle = juice.flashCol; ctx.fillRect(0, 0, cssW, cssH);
    ctx.globalAlpha = 1;
  }
  // inside a B-side room the screen's edges glow gold: the run is on, no hits (not in the minimum tier: a screen-wide gradient)
  if (st.bside && !TUNING.minimal) {
    const g = ctx.createRadialGradient(cssW / 2, cssH / 2, Math.min(cssW, cssH) * 0.4, cssW / 2, cssH / 2, Math.max(cssW, cssH) * 0.78);
    g.addColorStop(0, 'rgba(255,200,40,0)'); g.addColorStop(1, `rgba(255,200,40,${0.22 + 0.06 * Math.sin(time * 3)})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, cssW, cssH);
  }
  // low-Volt / debt vignette: the screen closes in as power runs out
  const vf = player.volt / TUNING.voltMax;
  if (player.alive && vf < 0.25 && !TUNING.minimal) { // (the minimum tier keeps the bar, the heartbeat and the red HUD instead)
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
// Storm Ink halftone: a dot pattern built once (comic-print shading on slabs)
let _halftone = null;
onCanvasReset(() => { _halftone = null; });
const halftone = (ctx) => {
  if (_halftone !== null) return _halftone;
  try {
    const c = document.createElement('canvas'); c.width = c.height = 7;
    const x = c.getContext('2d');
    x.fillStyle = 'rgba(10,8,18,0.55)'; x.beginPath(); x.arc(3.5, 3.5, 1.4, 0, TAU); x.fill();
    _halftone = ctx.createPattern(c, 'repeat');
  } catch { _halftone = false; }
  return _halftone;
};

// The painted plate, pushed back ONCE into an offscreen canvas — darker, a little
// desaturated and softened, so its own lightning reads as distant weather behind
// the gameplay instead of competing with it (a per-frame canvas filter would cost
// every frame; this costs one draw at load).
const _plates = new Map();
onCanvasReset(() => _plates.clear());
const bakedPlate = (bgs) => {
  const hit = _plates.get(bgs.img); if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = bgs.meta.w; c.height = bgs.meta.h;
  const x = c.getContext('2d');
  try { x.filter = 'saturate(0.8) brightness(0.62)'; } catch { /* no canvas filter: the wash below still applies */ }
  x.drawImage(bgs.img, 0, 0, c.width, c.height);
  x.filter = 'none';
  x.fillStyle = 'rgba(16,20,36,0.28)'; x.fillRect(0, 0, c.width, c.height);
  _plates.set(bgs.img, c);
  return c;
};

// The mid layer: a painted band of silhouettes that scrolls faster than the sky and slower than the
// play field. Mirrored copies tile it sideways without a seam, so any level length works.
const _mids = new Map();
onCanvasReset(() => _mids.clear());
/** The runs of columns [from, to) that are painted right up to the top edge, from the alpha of one row near it. */
export const cutRuns = (alpha, min = 6) => {
  const out = [];
  let from = -1;
  for (let i = 0; i <= alpha.length; i++) {
    const on = i < alpha.length && alpha[i] > 128;
    if (on && from < 0) from = i;
    else if (!on && from >= 0) { if (i - from >= min) out.push([from, i]); from = -1; } // a pointed tip is not a cut
  }
  return out;
};
/** Per column, how strongly to fade: 1 inside a cut run, easing to 0 over `soft` columns to either side. */
export const featherRuns = (runs, w, soft) => {
  const k = new Float32Array(w);
  for (const [a, b] of runs) for (let i = Math.max(0, Math.floor(a - soft)); i < Math.min(w, b + soft); i++) {
    const out = i < a ? a - i : i >= b ? i - b + 1 : 0, t = Math.max(0, 1 - out / soft);
    k[i] = Math.max(k[i], t * t * (3 - 2 * t));
  }
  return k;
};
const fadeCutColumns = (x, w, h) => {
  const row = x.getImageData(0, 2, w, 1).data, alpha = new Uint8Array(w);
  for (let i = 0; i < w; i++) alpha[i] = row[i * 4 + 3];
  const runs = cutRuns(alpha, Math.max(6, w * 0.012));
  if (!runs.length) return;
  // feathered sideways: a hard-edged strip cut a rectangle into whatever leans out of the column (a slanting bolt)
  const fh = h * 0.24, k = featherRuns(runs, w, w * 0.09);
  x.save(); x.globalCompositeOperation = 'destination-out';
  const g = x.createLinearGradient(0, 0, 0, fh);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.35, 'rgba(0,0,0,0.75)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  for (let i = 0; i < w; i++) if (k[i] > 0.01) { x.globalAlpha = k[i]; x.fillRect(i, 0, 1, fh); }
  x.restore();
};
const midPlate = (e) => {
  const hit = _mids.get(e.img); if (hit) return hit;
  const c = document.createElement('canvas'); c.width = e.meta.w; c.height = e.meta.h;
  const x = c.getContext('2d');
  try { x.filter = 'brightness(0.78) saturate(0.9)'; } catch { /* the wash below still applies */ }
  x.drawImage(e.img, 0, 0);
  // The skyline is SOLID: a fade over its top third let the far plate show through the buildings. Only where the painting
  // itself is cut off by the top edge (a tower, a bolt) is that column dissolved, so nothing is sliced flat.
  try { x.filter = 'none'; fadeCutColumns(x, e.meta.w, e.meta.h); } catch { /* an old canvas: the hard edge stays */ }
  _mids.set(e.img, c);
  return c;
};
const drawMidLayer = (ctx, W, H, world, view) => {
  const e = sprite(`bg/par-${world.level?.backdrop || 'storm'}`);
  if (!e) return; // not in yet (or not painted): the far plate alone
  const m = midPlate(e);
  const layerH = H * 0.74, s = layerH / e.meta.h, tw = e.meta.w * s;
  const sc = view.scale;
  const scroll = view.camX * 0.32 * sc;
  // the layer rises a little as the camera climbs, never leaving a gap under it
  const rise = clamp(view.camY * 0.12 * sc, 0, H * 0.14);
  const bottom = H * 1.14 - rise;
  const i0 = Math.floor(scroll / tw);
  for (let i = i0; -scroll + i * tw < W; i++) {
    const x = -scroll + i * tw;
    if (i & 1) { ctx.save(); ctx.translate(x + tw, 0); ctx.scale(-1, 1); ctx.drawImage(m, 0, bottom - layerH, tw, layerH); ctx.restore(); }
    else ctx.drawImage(m, x, bottom - layerH, tw, layerH);
  }
};

// Reduced effects: the sky, the middle skyline and the tint are painted once into a picture the size of the screen and
// copied 1:1 every frame. No parallax drift, but three stretched full-screen fills become one plain copy.
let _still = null, _stillCtx = null, _stillKey = '';
onCanvasReset(() => { _stillKey = ''; _still = _stillCtx = null; }); // (a FRESH canvas: the old one's context may never come back)
const stillBackdrop = (ctx, W, H, world, view, plate, meta) => {
  const cw = ctx.canvas.width, ch = ctx.canvas.height;
  const key = `${world.level?.id}|${cw}x${ch}|${sprite(`bg/par-${world.level?.backdrop || 'storm'}`) ? 1 : 0}`;
  if (key !== _stillKey) {
    if (!_still) { _still = document.createElement('canvas'); _stillCtx = _still.getContext('2d'); }
    _still.width = cw; _still.height = ch; _stillKey = key;
    const x = _stillCtx;
    x.setTransform(cw / W, 0, 0, ch / H, 0, 0);
    const s0 = Math.max(W / meta.w, H / meta.h), dw = meta.w * s0, dh = meta.h * s0;
    x.drawImage(plate, -(dw - W) / 2, -(dh - H) / 2, dw, dh);
    drawMidLayer(x, W, H, world, { camX: 0, camY: 0, scale: view.scale });
    if (world.level?.tint) { x.fillStyle = world.level.tint; x.fillRect(0, 0, W, H); }
  }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(_still, 0, 0); ctx.restore();
};

// BACKGROUND LIFE (0.7.5 report, "the attention hook"; owner 4 Dec 2026: medium devices and up only): between the far plate and
// the skyline, searchlights sweep the clouds, storm drones blink across, and a robot walker strides far off behind the
// buildings. Screen-space, a handful of fills a frame; never drawn with reduced effects (weak phones and slow devices start or
// end there: quality.js), so it costs the devices that can pay for it.
/** The far walker's gait: a slow four-beat walk (hind left, fore left, hind right, fore right), each foot on the ground three
 *  quarters of its cycle and fixed there while the body moves over it, then lifted high and swung forward. Units are the
 *  walker's own (x 1 = s screen px); `x` is how far it has walked, `feet[i]` each foot relative to that and its lift. */
export const WALKER = { speed: 9, cycle: 4.4, stance: 0.75, lift: 26, hips: [-46, 40, -46, 40], offs: [0, 0.25, 0.5, 0.75], far: [false, false, true, true] };
export const walkerPose = (time) => {
  const W = WALKER, x = time * W.speed, S = W.speed * W.cycle, cyc = time / W.cycle;
  const feet = W.hips.map((hx, i) => {
    const ph = ((cyc + W.offs[i]) % 1 + 1) % 1;
    // the foot's place on the ground: where the last swing put it, fixed until the next swing (absolute, then relative to x)
    if (ph < W.stance) return { x: hx + W.stance * S / 2 - ph * S, lift: 0, ph };
    const u = (ph - W.stance) / (1 - W.stance), e = u * u * (3 - 2 * u);
    return { x: hx - W.stance * S / 2 + S * e, lift: Math.sin(u * Math.PI) * W.lift, ph };
  });
  // the hull sinks a little while a foot is up (three feet carry it), and rocks toward the swinging side
  const up = feet.reduce((m, f) => Math.max(m, f.lift), 0) / W.lift;
  return { x, feet, sink: up * 3, rock: (feet[1].lift - feet[0].lift + feet[3].lift - feet[2].lift) / W.lift * 0.012 };
};
export const drawWalker = (ctx, wx, ground, s, pose, time) => {
  const hipY = ground - 104 * s + pose.sink * s, A = 62 * s, B = 64 * s;
  const leg = (i, col) => {
    const f = pose.feet[i], hx = wx + WALKER.hips[i] * s + (WALKER.far[i] ? 7 * s : 0), fx = wx + f.x * s + (WALKER.far[i] ? 7 * s : 0), fy = ground - f.lift * s;
    const dx = fx - hx, dy = fy - hipY, d = Math.min(Math.hypot(dx, dy), A + B - 1), th = Math.atan2(dy, dx);
    const al = Math.acos(clamp((A * A + d * d - B * B) / (2 * A * d), -1, 1)), k = WALKER.hips[i] > 0 ? -1 : 1; // fore knees forward, hind knees back
    const kx = hx + A * Math.cos(th + k * al), ky = hipY + A * Math.sin(th + k * al);
    ctx.strokeStyle = col; ctx.lineWidth = 12 * s; ctx.beginPath(); ctx.moveTo(hx, hipY); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
    ctx.fillStyle = col; ctx.fillRect(fx - 11 * s, fy - 5 * s, 22 * s, 7 * s); // the foot pad
  };
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const i of [2, 3]) leg(i, 'rgba(10,12,28,0.5)'); // the far pair, a shade further back
  ctx.translate(wx, hipY - 14 * s); ctx.rotate(pose.rock);
  ctx.fillStyle = 'rgba(14,16,34,0.62)';
  ctx.beginPath(); // the hull: a long armoured box, its front sloped
  ctx.moveTo(-70 * s, -24 * s); ctx.lineTo(42 * s, -30 * s); ctx.lineTo(62 * s, -8 * s); ctx.lineTo(52 * s, 20 * s); ctx.lineTo(-66 * s, 22 * s); ctx.closePath(); ctx.fill();
  ctx.fillRect(56 * s, -6 * s, 14 * s, 10 * s); // the neck
  ctx.beginPath(); // the head, hung low and forward, with its twin guns
  ctx.moveTo(68 * s, -16 * s); ctx.lineTo(96 * s, -12 * s); ctx.lineTo(104 * s, 4 * s); ctx.lineTo(90 * s, 16 * s); ctx.lineTo(68 * s, 14 * s); ctx.closePath(); ctx.fill();
  ctx.fillRect(100 * s, 8 * s, 22 * s, 4 * s);
  const eye = 0.55 + 0.45 * Math.sin(time * 3);
  ctx.fillStyle = `rgba(255,80,60,${0.75 * eye})`; ctx.beginPath(); ctx.arc(92 * s, -2 * s, 4 * s, 0, TAU); ctx.fill();
  ctx.restore(); ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; // (the near pair, over the hull)
  for (const i of [0, 1]) leg(i, 'rgba(14,16,34,0.62)');
  ctx.restore();
};

const drawSkyLife = (ctx, W, H, view, time) => {
  const sc = view.scale, horizon = H * 0.8;
  ctx.save();
  // the walker (roadmap #13: the two-legged one slid its feet): a heavy four-legged machine plodding along behind the skyline,
  // every foot PLANTED while it carries the weight (walkerPose), drifting with the far skyline
  const s = H * 0.0028, span = W * 2.4, pose = walkerPose(time), wx = ((pose.x * s - view.camX * 0.2 * sc) % span + span) % span - W * 0.4;
  if (wx > -260 * s && wx < W + 260 * s) drawWalker(ctx, wx, horizon, s, pose, time);
  // two searchlights from behind the skyline, sweeping slowly
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 2; i++) {
    const per = W * 1.3, bx = ((W * (0.25 + i * 0.55) - view.camX * 0.3 * sc) % per + per) % per - W * 0.15;
    const ang = -Math.PI / 2 + Math.sin(time * (0.23 + i * 0.07) + i * 2.1) * 0.55, len = H * 0.95, half = 0.06;
    const tx = bx + Math.cos(ang) * len, ty = horizon + Math.sin(ang) * len;
    const g = ctx.createLinearGradient(bx, horizon, tx, ty);
    g.addColorStop(0, 'rgba(200,225,255,0.16)'); g.addColorStop(0.6, 'rgba(200,225,255,0.05)'); g.addColorStop(1, 'rgba(200,225,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(bx, horizon);
    ctx.lineTo(bx + Math.cos(ang - half) * len, horizon + Math.sin(ang - half) * len);
    ctx.lineTo(bx + Math.cos(ang + half) * len, horizon + Math.sin(ang + half) * len); ctx.closePath(); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  // storm drones: small dark shapes with a blinking light, crossing at their own heights and speeds
  for (let i = 0; i < 3; i++) {
    const sp = 22 + i * 9, per = W + 160, dx = ((time * sp * (i === 1 ? -1 : 1) + i * 390 - view.camX * (0.12 + i * 0.04) * sc) % per + per) % per - 80;
    const dy = H * (0.17 + i * 0.07) + Math.sin(time * 1.3 + i) * 5, r = H * (0.009 + i * 0.002);
    ctx.fillStyle = 'rgba(16,18,36,0.7)'; ctx.beginPath(); ctx.ellipse(dx, dy, r * 2, r, 0, 0, TAU); ctx.fill();
    ctx.fillRect(dx - r * 2.6, dy - r * 1.4, r * 5.2, r * 0.35); // the rotor
    if ((time * 1.7 + i * 0.37) % 1 < 0.18) { ctx.fillStyle = 'rgba(255,70,60,0.9)'; ctx.beginPath(); ctx.arc(dx, dy + r * 0.2, r * 0.45, 0, TAU); ctx.fill(); }
  }
  ctx.restore();
};

const drawBackdrop = (ctx, W, H, world, view, time) => {
  // the painted Storm Ink plate: it covers the view with a little overscan and
  // drifts with the camera (far parallax), pushed back under a storm-slate wash
  // so the gameplay layer in front of it always reads first
  const bgs = sprite(`bg/${world.level?.backdrop || 'storm'}`); // not in yet: the drawn sky, never another stage's plate
  if (bgs) {
    const plate = bakedPlate(bgs);
    const iw = bgs.meta.w, ih = bgs.meta.h;
    if (TUNING.lite) { stillBackdrop(ctx, W, H, world, view, plate, bgs.meta); return; }
    // far layer: the whole level's travel is spread over 28 % overscan, so it visibly drifts
    const s0 = Math.max(W / iw, H / ih) * 1.28;
    const dw = iw * s0, dh = ih * s0;
    const top = world.top || 0;
    const fx = clamp(view.camX / Math.max(1, world.w - view.w), 0, 1), fy = clamp((view.camY - top) / Math.max(1, world.h - top - view.h), 0, 1);
    ctx.drawImage(plate, -(dw - W) * fx, -(dh - H) * fy, dw, dh);
    if (!world.flight && !world.boss) drawSkyLife(ctx, W, H, view, time); // (the full look only: reduced effects returned above)
    drawMidLayer(ctx, W, H, world, view);
    if (world.level?.tint) { ctx.fillStyle = world.level.tint; ctx.fillRect(0, 0, W, H); }
    return;
  }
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
// Storm Ink terrain: a masonry tile (inked courses, staggered seams, bolts,
// halftone grit) baked ONCE into a pattern; slabs and walls are filled with it
let _stone = null;
onCanvasReset(() => { _stone = null; });
const stonePattern = (ctx) => {
  if (_stone !== null) return _stone;
  try {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64;
    const x = c.getContext('2d');
    x.fillStyle = '#28324c'; x.fillRect(0, 0, 128, 64);
    x.fillStyle = '#2f3a57'; x.fillRect(2, 3, 60, 26); x.fillRect(66, 3, 60, 26); x.fillRect(-30, 35, 60, 26); x.fillRect(34, 35, 60, 26); x.fillRect(98, 35, 60, 26);
    x.fillStyle = 'rgba(10,8,18,0.5)';
    for (let yy = 0; yy < 64; yy += 4) for (let xx = (yy / 4) % 2 ? 2 : 0; xx < 128; xx += 4) if ((yy % 32) > 18) { x.beginPath(); x.arc(xx, yy, 0.9, 0, TAU); x.fill(); }
    x.strokeStyle = '#120e1a'; x.lineWidth = 2.5; x.beginPath();
    x.moveTo(0, 1); x.lineTo(128, 1); x.moveTo(0, 33); x.lineTo(128, 33);
    x.moveTo(64, 1); x.lineTo(64, 33); x.moveTo(0, 1); x.lineTo(0, 33); x.moveTo(32, 33); x.lineTo(32, 64); x.moveTo(96, 33); x.lineTo(96, 64);
    x.stroke();
    x.strokeStyle = 'rgba(232,220,192,0.16)'; x.lineWidth = 1.5; x.beginPath();
    x.moveTo(3, 5); x.lineTo(61, 5); x.moveTo(67, 5); x.lineTo(125, 5); x.moveTo(35, 37); x.lineTo(93, 37); x.stroke();
    x.fillStyle = '#8a8fa0'; for (const [bx, by] of [[10, 10], [118, 22], [44, 54], [86, 42]]) { x.beginPath(); x.arc(bx, by, 2, 0, TAU); x.fill(); }
    _stone = ctx.createPattern(c, 'repeat');
  } catch { _stone = false; }
  return _stone;
};
// The painted masonry (tile/stone): ONE course height for every stone surface in every stage, ground and climbing
// wall alike. Baked once at 3 px per world unit into a pattern.
const COURSE = 20, STONE_PX = 3;
let _paintedStone = null;
onCanvasReset(() => { _paintedStone = null; });
const paintedStone = (ctx) => {
  if (_paintedStone) return _paintedStone;
  const s = sprite('tile/stone');
  if (!s) return null;
  try {
    const c = document.createElement('canvas');
    c.height = COURSE * 4 * STONE_PX; c.width = Math.round(c.height * (s.meta.w / s.meta.h));
    const x = c.getContext('2d');
    x.drawImage(s.img, 0, 0, c.width, c.height);
    x.fillStyle = 'rgba(14,16,34,0.22)'; x.fillRect(0, 0, c.width, c.height); // pushed back so the hero reads in front
    const pat = ctx.createPattern(c, 'repeat');
    pat.setTransform(new DOMMatrix([1 / STONE_PX, 0, 0, 1 / STONE_PX, 0, 0]));
    return (_paintedStone = pat);
  } catch { return null; }
};
// The painted climbing column: one block per course across the wall, its grip studs jutting a little past it.
const WALL_BODY = 0.85, WALL_COURSES = 5; // the share of the sprite's width that is the column itself
const climbColumn = (ctx, p, view) => {
  const s = sprite('prop/wall-climb');
  if (!s) return false;
  const dw = p.w / WALL_BODY, dx = p.x - (dw - p.w) / 2, th = COURSE * WALL_COURSES;
  ctx.save(); ctx.beginPath(); ctx.rect(dx - 1, p.y - 1, dw + 2, p.h + 2); ctx.clip();
  const from = view ? Math.max(0, Math.floor((view.camY - 40 - p.y) / th)) : 0;
  for (let y = p.y + from * th; y < p.y + p.h && (!view || y < view.camY + view.h + 40); y += th) ctx.drawImage(s.img, dx, y, dw, th + 0.5);
  ctx.restore();
  return true;
};
// the walking surface: the painted girder's cream lip laid along the top of a slab
const paintedLip = (ctx, p, h) => {
  const s = sprite('prop/girder');
  if (!s) return false;
  const sw = s.img.width, sh = s.img.height, cap = Math.round(sw * 0.085), src = sh * 0.14, mid = sw - cap * 2, step = mid * (h / src);
  ctx.save(); ctx.beginPath(); ctx.rect(p.x, p.y, p.w, h); ctx.clip();
  for (let x = p.x; x < p.x + p.w; x += step) ctx.drawImage(s.img, cap, 0, mid, src, x, p.y, step + 0.5, h);
  ctx.restore();
  return true;
};

// A painted segment repeated along a long piece (walls downwards, beams sideways), clipped to the piece and to the view.
// false until the sheet is in: the code drawing stands in.
const tilePainted = (ctx, key, p, view) => {
  const s = sprite(key);
  if (!s) return false;
  const tall = p.h > p.w, tw = tall ? p.w : p.h * 1.15 * (s.meta.w / s.meta.h), th = tall ? p.w * (s.meta.h / s.meta.w) : p.h * 1.15;
  ctx.save(); ctx.beginPath(); ctx.rect(p.x - 1, p.y - 1, p.w + 2, p.h + (tall ? 2 : p.h * 0.2)); ctx.clip();
  if (tall) {
    const from = view ? Math.max(0, Math.floor((view.camY - 40 - p.y) / th)) : 0;
    for (let y = p.y + from * th; y < p.y + p.h && (!view || y < view.camY + view.h + 40); y += th) ctx.drawImage(s.img, p.x, y, tw, th + 0.5);
  } else {
    // three slices: the painting's end posts stand only at the two ends, its middle repeats between them
    const sw = s.img.width, sh = s.img.height, cap = Math.round(sw * 0.085), k = th / sh, cw = Math.min(cap * k, p.w / 2), mw = (sw - cap * 2) * k;
    ctx.save(); ctx.beginPath(); ctx.rect(p.x + cw, p.y - 1, p.w - cw * 2, th + 2); ctx.clip();
    for (let x = p.x + cw; x < p.x + p.w - cw; x += mw) ctx.drawImage(s.img, cap, 0, sw - cap * 2, sh, x, p.y, mw + 0.5, th);
    ctx.restore();
    ctx.drawImage(s.img, 0, 0, cap, sh, p.x, p.y, cw, th);
    ctx.drawImage(s.img, sw - cap, 0, cap, sh, p.x + p.w - cw, p.y, cw, th);
  }
  ctx.restore();
  return true;
};

// A smooth steel casing: no ledge, no rivets, long glints. It says "you cannot cling here" next to the studded stone that can.
const drawSlickWall = (ctx, p, h, view) => {
  const y0 = Math.max(p.y, view.camY - 40), y1 = Math.min(p.y + h, view.camY + view.h + 40);
  if (y1 <= y0) return;
  ctx.fillStyle = '#434d70'; ctx.fillRect(p.x, y0, p.w, y1 - y0);
  ctx.fillStyle = '#626d93'; ctx.fillRect(p.x + p.w * 0.18, y0, p.w * 0.14, y1 - y0);
  ctx.fillStyle = 'rgba(10,8,18,0.28)'; ctx.fillRect(p.x + p.w * 0.62, y0, p.w * 0.38, y1 - y0);
  ctx.strokeStyle = 'rgba(255,253,242,0.3)'; ctx.lineWidth = 3;
  for (let y = p.y + 60; y < y1; y += 190) { if (y + 50 < y0) continue; ctx.beginPath(); ctx.moveTo(p.x + 6, y + 44); ctx.lineTo(p.x + p.w - 8, y); ctx.stroke(); }
  ctx.strokeStyle = INK_LINE; ctx.lineWidth = 3.5; ctx.strokeRect(p.x + 1, p.y + 1, p.w - 2, h - 2);
  ctx.fillStyle = '#ffd23a'; ctx.fillRect(p.x, p.y, p.w, 7);
};
/** How wide the steel casing is on each face of a wide slick block. */
export const slickBand = (p) => Math.floor(Math.min(26, p.w / 4));
const drawInkSlab = (ctx, p, world, view, time) => {
  const thin = p.h <= 26;
  // the ground runs on below the screen: never a strip of sky under the floor
  const bottom = !thin && p.y + p.h >= world.h - 4 ? Math.max(p.y + p.h, view.camY + view.h + 40) : p.y + p.h;
  const h = bottom - p.y;
  if (p.slick && p.w <= 48) { if (!tilePainted(ctx, 'prop/wall-smooth', p, view)) drawSlickWall(ctx, p, h, view); return; }
  if (p.wall && p.w <= 40 && p.h >= 100 && climbColumn(ctx, p, view)) return;
  const girder = thin && !p.crumble && p.w >= 40 && tilePainted(ctx, 'prop/girder', p, view);
  if (girder && !p.move) return;
  if (girder) { /* a moving girder: only its power cues are added below */ } else if (thin) { // a girder: slate beam with an inked truss and a cream cap
    ctx.fillStyle = '#2a3350'; ctx.fillRect(p.x, p.y, p.w, h);
    ctx.strokeStyle = INK_LINE; ctx.lineWidth = 2; ctx.beginPath();
    for (let x = p.x + 6; x < p.x + p.w - 6; x += 22) { ctx.moveTo(x, p.y + 6); ctx.lineTo(x + 11, p.y + h - 2); ctx.lineTo(x + 22, p.y + 6); }
    ctx.stroke();
  } else {
    // reduced effects: under the level (a tall screen looks a little below it) the masonry is a flat shade, not a pattern
    const built = TUNING.lite && p.y + p.h >= world.h - 4 ? Math.min(h, Math.max(p.h, world.h - p.y)) : h;
    const painted = paintedStone(ctx);
    if (painted) { // the courses start at the slab's own top-left corner (and ride along on a moving one)
      ctx.save(); ctx.translate(p.x, p.y); ctx.fillStyle = painted; ctx.fillRect(0, 0, p.w, built); ctx.restore();
    } else { ctx.fillStyle = stonePattern(ctx) || '#28324c'; ctx.fillRect(p.x, p.y, p.w, built); }
    const g = ctx.createLinearGradient(0, p.y, 0, p.y + Math.min(built, 420));
    g.addColorStop(0, 'rgba(10,8,18,0)'); g.addColorStop(1, 'rgba(10,8,18,0.6)');
    ctx.fillStyle = g; ctx.fillRect(p.x, p.y, p.w, built);
    if (built < h) { ctx.fillStyle = '#1d212f'; ctx.fillRect(p.x, p.y + built, p.w, h - built); }
  }
  // the cap: a cream lip with an ink underline and rivets (the readable walking surface)
  const edge = p.move ? (p.power && !world.powered[p.power] ? '#6a6f80' : '#ffd23a') : '#e8dcc0';
  const capH = thin ? 5 : 8;
  if (p.move || !paintedLip(ctx, p, thin ? 7 : 10)) {
    ctx.fillStyle = edge; ctx.fillRect(p.x, p.y, p.w, capH);
    ctx.fillStyle = 'rgba(10,8,18,0.55)';
    for (let x = p.x + 14; x < p.x + p.w - 8; x += 40) { ctx.beginPath(); ctx.arc(x, p.y + capH / 2, 1.6, 0, TAU); ctx.fill(); }
  }
  ctx.fillStyle = INK_LINE; ctx.fillRect(p.x, p.y + capH + 1, p.w, 2.5);
  if (!girder) { ctx.strokeStyle = INK_LINE; ctx.lineWidth = 3.5; ctx.strokeRect(p.x + 1, p.y + 1, p.w - 2, h - 2); }
  // a WIDE slick block (the robot's crags, the barricade walls, Spark's double-jump gate) keeps its stone top, but both its faces
  // wear the smooth steel casing: stone takes a cling, steel never does (owner, 3 Dec 2026: these read as climbable stone)
  // (the painted smooth-wall tile when it is in, as the narrow slick walls wear; the code drawing stands in until then)
  if (p.slick) {
    const band = slickBand(p);
    for (const x of [p.x, p.x + p.w - band]) { const face = { x, y: p.y, w: band, h }; if (!tilePainted(ctx, 'prop/wall-smooth', face, view)) drawSlickWall(ctx, face, h, view); }
  }
  if (p.move) {
    const off = !!(p.power && !world.powered[p.power]);
    const pod = sprite(off ? 'prop/hover-pod-off' : 'prop/hover-pod');
    if (pod) { // two painted thrusters hold it up (the right one mirrored); a powered one flickers
      const ph = 40, pw = (pod.meta.w * ph) / pod.meta.h; // (still: a thruster that grows and shrinks 4 times a second made some players dizzy; only a slow glow breathes)
      for (const [x, d] of [[p.x + 6 + pw / 2, 1], [p.x + p.w - 6 - pw / 2, -1]]) {
        ctx.save(); ctx.translate(x, p.y + p.h - 4); ctx.scale(d, 1);
        ctx.drawImage(pod.img, -pw / 2, 0, pw, ph);
        if (!off) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.12 + 0.08 * Math.sin(time * 2.2 + p.x * 0.01); ctx.drawImage(pod.img, -pw / 2, 0, pw, ph); }
        ctx.restore();
      }
    } else {
      ctx.fillStyle = off ? 'rgba(91,107,134,0.8)' : `rgba(255,210,58,${0.55 + 0.35 * Math.sin(time * 9)})`;
      ctx.fillRect(p.x + 8, p.y + p.h, 14, 5); ctx.fillRect(p.x + p.w - 22, p.y + p.h, 14, 5);
    }
  }
};

// a crumbling slab wears its fate: inked cracks and a rust edge
const drawCrumbleMarks = (ctx, p) => {
  ctx.save(); ctx.strokeStyle = INK_LINE; ctx.lineWidth = 2.5; ctx.lineJoin = 'miter';
  for (let x = p.x + 18; x < p.x + p.w - 10; x += 46) {
    ctx.beginPath(); ctx.moveTo(x, p.y + 3); ctx.lineTo(x + 7, p.y + p.h * 0.45); ctx.lineTo(x - 2, p.y + p.h * 0.7); ctx.lineTo(x + 6, p.y + p.h); ctx.stroke();
  }
  ctx.fillStyle = '#e8562a'; ctx.fillRect(p.x, p.y + p.h - 3, p.w, 3);
  ctx.restore();
};
// a spring coil: an inked zig-zag spring under a sulfur cap, squashing when it fires
const drawSpringCoil = (ctx, p, time) => {
  const k = p.bounceT || 0, cx = p.x + p.w / 2, w = Math.min(p.w * 0.7, 70);
  // the painted pad, squashed for the beat after it fires (both asked for up front,
  // so the first bounce never flashes the code coil)
  const ready = sprite('prop/spring'), flat = sprite('prop/spring-squash');
  if (ready && flat) {
    const e = k > 0.45 ? flat : ready;
    drawSprite(ctx, e, cx, p.y + 4, Math.min(w, 56) / e.meta.w, 1, 'feet');
    if (k > 0.2) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; strokeBolt(ctx, cx - w / 2, p.y - 24, cx + w / 2, p.y - 24, frameSeed(time, (p.x | 0) + 9), { amp: 6, w: 1.5, col: RC.arc, core: '#fff', alpha: k, seg: 6, thin: true }); ctx.restore(); }
    return;
  }
  const h = 22 * (1 - 0.5 * k) + (k > 0.6 ? 0 : 6 * k), top = p.y - h;
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath(); for (let i = 0; i <= 6; i++) { const x = cx + (i % 2 ? w / 2 : -w / 2) * 0.8, y = p.y - (i / 6) * h; i ? ctx.lineTo(x, y) : ctx.moveTo(cx, p.y); }
  ctx.strokeStyle = INK_LINE; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = INK_LINE; ctx.fillRect(cx - w / 2 - 3, top - 9, w + 6, 12);
  ctx.fillStyle = '#ffd23a'; ctx.fillRect(cx - w / 2, top - 7, w, 8);
  ctx.fillStyle = 'rgba(255,253,242,0.7)'; ctx.fillRect(cx - w / 2 + 4, top - 6, w - 8, 2);
  if (k > 0.2) { ctx.globalCompositeOperation = 'lighter'; strokeBolt(ctx, cx - w / 2, top - 4, cx + w / 2, top - 4, frameSeed(time, (p.x | 0) + 9), { amp: 6, w: 1.5, col: RC.arc, core: '#fff', alpha: k, seg: 6, thin: true }); }
  ctx.restore();
};

// ── #perf-6: THE STATIC LEVEL IN TILES (perf-30fps-guide.md step 1) ────────────────────────────────────────────────────────
// On reduced effects (the weak phones, quality.js) the slabs that never change are painted once into tiles of TILE_PX device
// pixels at the canvas's own scale, and each frame copies only the cells of those tiles that hold stone, whole device pixels
// to whole device pixels (no resampling: as sharp as drawn live). A moving, crumbling, Volt-gated, spring or net slab, and
// anything pushed in during play, is still drawn live on top. Measured: perf-30fps-guide.md.
/** The perf switches the weak-phone probe turns off one at a time (on by default). */
export const OPT = { tiles: true };
PERF.opt = OPT;
const TILE_PX = 1024, CELL_PX = 32;
const staticSlab = (p) => p._x0 !== undefined && !p.move && !p.crumble && !p.crumbleOn && !p.minVolt && !p.spring && !p.net && !p.off;
const groundSlab = (p, world) => p.h > 26 && p.y + p.h >= world.h - 4; // runs on below the screen (drawInkSlab)
let _tc = null; // { key, k, T, statics, map: Map<'i,j', {c, rects}>, stable }
onCanvasReset(() => { _tc = null; });
const tileKey = (world) => `${world.level?.id}|${world.platforms.length}|${world.h}|${TUNING.lite ? 1 : 0}|${['tile/stone', 'prop/girder', 'prop/wall-smooth', 'prop/wall-climb'].map((k) => (sprite(k) ? 1 : 0)).join('')}`;
const buildTile = (tc, world, view, i, j) => {
  const T = tc.T, x0 = i * T, y0 = j * T, k = tc.k;
  const c = document.createElement('canvas'); c.width = TILE_PX; c.height = TILE_PX;
  const x = c.getContext('2d');
  x.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
  const tv = { camX: x0, camY: y0, w: T, h: T, scale: view.scale };
  const n = TILE_PX / CELL_PX, occ = new Uint8Array(n * n);
  const mark = (rx, ry, rw, rh) => { // the cells a slab's paint can reach (its box, a lip above it, a girder's overhang below)
    const c0 = Math.max(0, Math.floor(((rx - 6 - x0) * k) / CELL_PX)), c1 = Math.min(n - 1, Math.floor(((rx + rw + 6 - x0) * k) / CELL_PX));
    const r0 = Math.max(0, Math.floor(((ry - 8 - y0) * k) / CELL_PX)), r1 = Math.min(n - 1, Math.floor(((ry + rh + 8 - y0) * k) / CELL_PX));
    for (let r = r0; r <= r1; r++) for (let q = c0; q <= c1; q++) occ[r * n + q] = 1;
  };
  for (const p of tc.statics) {
    const bottom = groundSlab(p, world) ? y0 + T + 80 : p.y + p.h + (p.h <= 26 ? p.h * 0.2 : 0);
    if (p.x > x0 + T + 8 || p.x + p.w < x0 - 8 || p.y > y0 + T + 12 || bottom < y0 - 12) continue;
    drawInkSlab(x, p, world, tv, 0);
    mark(p.x, p.y, p.w, bottom - p.y);
  }
  if (x0 < 0) for (const p of tc.statics) if (p.bound && !p.wall && p.x <= 0 && p.y < y0 + T && p.y + p.h > y0) { // the first floor runs on out past the stage's left edge
    const q = { ...p, x: x0 - 40, w: -x0 + 40 }; drawInkSlab(x, q, world, tv, 0); mark(q.x, q.y, q.w, (groundSlab(p, world) ? y0 + T + 80 : p.y + p.h) - p.y);
  }
  // the marked cells as rectangles: runs along each row, then equal runs stacked down
  const rects = [];
  let open = new Map();
  for (let r = 0; r <= n; r++) {
    const runs = new Map();
    if (r < n) for (let q = 0; q < n;) { if (!occ[r * n + q]) { q++; continue; } const s0 = q; while (q < n && occ[r * n + q]) q++; runs.set(`${s0},${q}`, [s0, q]); }
    for (const [key, o] of open) if (!runs.has(key)) { rects.push(o); open.delete(key); }
    for (const [key, [a, b]] of runs) if (open.has(key)) open.get(key).h += CELL_PX; else open.set(key, { x: a * CELL_PX, y: r * CELL_PX, w: (b - a) * CELL_PX, h: CELL_PX });
  }
  return { c, rects };
};
/** Draws the static slabs from the tiles; false when it cannot (not reduced effects, a zoom still settling): draw them live. */
const drawTiles = (ctx, world, view) => {
  if (!OPT.tiles || !TUNING.lite || !INK || typeof document === 'undefined') return false;
  const k = ctx.getTransform().a, key = tileKey(world); // (drawPlatforms runs inside dpr x scale: k device px per world unit)
  if (!_tc || _tc.key !== key || Math.abs(_tc.k - k) > k * 1e-4) {
    const was = _tc && _tc.key === key ? _tc : null; // the same stage at another scale
    // a zoom (a new scale) settles for a few frames before its tiles are worth painting; the art loading in only repaints
    _tc = { key, k, T: TILE_PX / k, statics: world.platforms.filter(staticSlab), map: new Map(), settle: was ? 6 : 0 };
  }
  if (_tc.settle > 0) { _tc.settle--; return false; }
  const m = ctx.getTransform(), T = _tc.T;
  const i0 = Math.floor((view.camX - 8) / T), i1 = Math.floor((view.camX + view.w + 8) / T), j0 = Math.floor((view.camY - 8) / T), j1 = Math.floor((view.camY + view.h + 8) / T);
  const W = ctx.canvas.width, H = ctx.canvas.height;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const id = `${i},${j}`;
    let t = _tc.map.get(id);
    if (!t) { t = buildTile(_tc, world, view, i, j); _tc.map.set(id, t); }
    const ox = Math.round(m.e + i * TILE_PX), oy = Math.round(m.f + j * TILE_PX); // the tile's corner in device pixels (T world units = TILE_PX)
    for (const r of t.rects) {
      const sx = Math.max(r.x, -ox), sy = Math.max(r.y, -oy), ex = Math.min(r.x + r.w, W - ox), ey = Math.min(r.y + r.h, H - oy);
      if (ex > sx && ey > sy) ctx.drawImage(t.c, sx, sy, ex - sx, ey - sy, ox + sx, oy + sy, ex - sx, ey - sy);
    }
  }
  ctx.restore();
  // keep the tiles near the view, drop the rest (a long stage would otherwise keep every tile it passed)
  if (_tc.map.size > 12) for (const id of [..._tc.map.keys()]) { const [i, j] = id.split(',').map(Number); if (i < i0 - 1 || i > i1 + 1 || j < j0 - 1 || j > j1 + 1) _tc.map.delete(id); }
  return true;
};

// ── #perf-6: NO SKY UNDER THE FLOOR (perf-30fps-guide.md step 2) ──────────────────────────────────────────────────────────
// The still backdrop (reduced effects) was copied over the whole canvas and the floor painted over most of its lower part.
const drawPlatforms = (ctx, world, view, time) => {
  const vx0 = view.camX - 40, vx1 = view.camX + view.w + 40, vy0 = view.camY - 40, vy1 = view.camY + view.h + 40;
  // a touch screen's camera may look a little left of the stage (game.js TOUCH_LEFT_ROOM: the hero must not start under the
  // stick): the stage's first floor runs on out there, behind its boundary wall
  const tiled = drawTiles(ctx, world, view);
  if (!tiled && view.camX < 0) for (const p of world.platforms) if (p.bound && !p.wall && p.x <= 0 && p.y < vy1 && p.y + p.h > vy0) drawInkSlab(ctx, { ...p, x: view.camX - 40, w: -view.camX + 40 }, world, view, time);
  for (const p of world.platforms) {
    if (p.x > vx1 || p.x + p.w < vx0 || p.y > vy1 || p.y + p.h < vy0) continue;
    if (tiled && staticSlab(p)) continue; // (in the tiles)
    if (p.minVolt) { drawThreshold(ctx, p, world, time); continue; }
    if (p.crumble && p.off) { // gone: a dashed ghost where it will come back, filling as it returns
      ctx.save(); ctx.setLineDash([8, 8]); ctx.strokeStyle = 'rgba(232,220,192,0.35)'; ctx.lineWidth = 2; ctx.strokeRect(p.x + 2, p.y + 2, p.w - 4, p.h - 4);
      ctx.fillStyle = 'rgba(232,220,192,0.12)'; ctx.fillRect(p.x, p.y, p.w * clamp(1 - p.backT / TUNING.crumbleBack, 0, 1), p.h); ctx.restore();
      continue;
    }
    const shake = p.crumble && p.shakeT > 0 ? (Math.random() - 0.5) * 6 * (p.shakeT / TUNING.crumbleDelay) : 0;
    if (shake) { ctx.save(); ctx.translate(shake, Math.abs(shake) * 0.4); }
    // a crumbling slab is its own painting (cracked all through, so it reads before it is touched)
    const slab = p.crumble ? sprite('prop/slab') : null;
    if (slab) ctx.drawImage(slab.img, p.x - 2, p.y - 5, p.w + 4, p.h + 14);
    else if (INK) drawInkSlab(ctx, p, world, view, time);
    if (p.crumble && !slab) drawCrumbleMarks(ctx, p);
    if (p.spring) drawSpringCoil(ctx, p, time);
    if (p.net) { // the wall-jump safety net's pad: the lessons' painted arrow bobbing over it, pointing up the climb
      const ar = sprite('ui/arrow-straight'), bob = Math.abs(Math.sin(time * 3.2)) * 10, ay = p.y - 46 - bob, cx = p.x + p.w / 2;
      if (ar) { ctx.save(); ctx.translate(cx, ay); ctx.rotate(-Math.PI / 2); drawSprite(ctx, ar, 0, 0, 34 / ar.meta.h, 1, 'center'); ctx.restore(); }
    }
    if (shake) ctx.restore();
    if (INK || slab) continue;
    const thin = p.h <= 26;
    ctx.fillStyle = thin ? RC.platform : RC.ground;
    ctx.fillRect(p.x, p.y, p.w, p.h);
    if (!thin) { ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(p.x, p.y + Math.min(p.h * 0.45, 60), p.w, p.h - Math.min(p.h * 0.45, 60)); }
    // circuit traces
    const tr = tracesFor(p);
    if (tr.length) {
      ctx.strokeStyle = INK ? 'rgba(232,220,192,0.10)' : 'rgba(90,150,255,0.22)'; ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 0; i < tr.length; i += 6) { ctx.moveTo(p.x + tr[i], p.y + tr[i + 1]); ctx.lineTo(p.x + tr[i + 2], p.y + tr[i + 3]); ctx.lineTo(p.x + tr[i + 4], p.y + tr[i + 5]); }
      ctx.stroke();
      ctx.fillStyle = INK ? 'rgba(255,210,58,0.4)' : 'rgba(127,216,255,0.45)';
      for (let i = 0; i < tr.length; i += 6) { const pulse = 0.5 + 0.5 * Math.sin(time * 2 + i); ctx.globalAlpha = 0.3 + pulse * 0.6; ctx.fillRect(p.x + tr[i + 4] - 2, p.y + tr[i + 5] - 2, 4, 4); }
      ctx.globalAlpha = 1;
    }
    if (INK) { // Storm Ink: halftone shading in the slab's lower body, a heavy brush contour round it
      const ht = halftone(ctx);
      if (ht) { ctx.fillStyle = ht; ctx.globalAlpha = 0.5; ctx.fillRect(p.x, p.y + Math.min(p.h * 0.35, 30), p.w, p.h - Math.min(p.h * 0.35, 30)); ctx.globalAlpha = 1; }
      ctx.strokeStyle = INK_LINE; ctx.lineWidth = 3.5; ctx.strokeRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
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
  // PHASE WALLS (thin blockers): an opaque inked slab with chevrons marching through it. Any dash passes it.
  for (const b of world.blockers) {
    ctx.save();
    ctx.fillStyle = INK_LINE; roundRect(ctx, b.x - 4, b.y - 4, b.w + 8, b.h + 8, 6); ctx.fill();
    const g = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
    g.addColorStop(0, '#2f7f92'); g.addColorStop(1, '#173b52');
    ctx.fillStyle = g; roundRect(ctx, b.x, b.y, b.w, b.h, 4); ctx.fill();
    ctx.save(); roundRect(ctx, b.x, b.y, b.w, b.h, 4); ctx.clip();
    // halftone shading and a scan line that sweeps up the slab
    ctx.fillStyle = 'rgba(18,14,26,0.35)';
    for (let yy = b.y + 6; yy < b.y + b.h; yy += 10) for (let xx = b.x + 4 + ((yy / 10) % 2) * 5; xx < b.x + b.w; xx += 10) ctx.fillRect(xx, yy, 2.4, 2.4);
    const sy = b.y + b.h - ((time * 60) % (b.h + 20));
    ctx.fillStyle = 'rgba(200,255,245,0.5)'; ctx.fillRect(b.x, sy, b.w, 3);
    // chevrons: the way through
    const n = Math.max(2, Math.round(b.h / 34));
    for (let i = 0; i < n; i++) {
      const cy = b.y + (b.h * (i + 0.5)) / n, cx = b.x + b.w / 2 + Math.sin(time * 5 + i) * 2;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (const [w, col] of [[7, INK_LINE], [3.4, '#c8fff0']]) { ctx.lineWidth = w; ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(cx - 7, cy - 9); ctx.lineTo(cx + 3, cy); ctx.lineTo(cx - 7, cy + 9); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx - 1 + 8, cy - 9); ctx.lineTo(cx + 3 + 8, cy); ctx.lineTo(cx - 1 + 8, cy + 9); ctx.stroke(); }
    }
    ctx.restore();
    ctx.strokeStyle = '#8ff4e0'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.lineDashOffset = -time * 20; roundRect(ctx, b.x + 1, b.y + 1, b.w - 2, b.h - 2, 4); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }
};

// ── Energy tanks: a glass canister of charge with an E, bobbing in a halo ───
const drawTanks = (ctx, world, time) => {
  for (const t of world.tanks) {
    if (t.taken) continue;
    const y = t.y + Math.sin(t.bob * 2.4) * 4, w = t.w, h = t.h;
    const ts = sprite('pickup/tank');
    if (ts) { drawSprite(ctx, ts, t.x, y, (h * 1.45) / ts.meta.h); continue; }
    ctx.save(); ctx.translate(t.x, y);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(127,233,255,0.16)'; ctx.beginPath(); ctx.arc(0, 0, h * 0.95 + 3 * Math.sin(time * 4), 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#123247'; ctx.strokeStyle = '#7fe9ff'; ctx.lineWidth = 2.5;
    roundRect(ctx, -w / 2, -h / 2, w, h, 6); ctx.fill(); ctx.stroke();
    // the charge inside, sloshing
    const lvl = 0.62 + 0.06 * Math.sin(time * 3 + t.bob);
    ctx.save(); roundRect(ctx, -w / 2 + 3, -h / 2 + 3, w - 6, h - 6, 4); ctx.clip();
    ctx.fillStyle = '#2ef2ff'; ctx.fillRect(-w / 2, h / 2 - h * lvl, w, h * lvl);
    ctx.restore();
    ctx.fillStyle = '#7fe9ff'; ctx.fillRect(-w / 4, -h / 2 - 5, w / 2, 5); // cap
    ctx.fillStyle = '#ffffff'; ctx.font = `bold 15px ${CANVAS_FONT.stack}`; ctx.textAlign = 'center';
    ctx.fillText('E', 0, 6); ctx.textAlign = 'left';
    ctx.restore();
  }
};

// ── Threshold platforms: solid only at or above their Volt line ─────────────
// Solid: a gold-rimmed energy slab with its line printed on it ("50"), that
// flickers once Volt is within 8 % of the line (the warning before the floor
// goes). Gone: a dashed ghost outline, so the route stays readable.
const drawThreshold = (ctx, p, world, time) => {
  const near = !p.off && world.voltLevel < p.minVolt + 8;
  const a = p.off ? 0.32 : near ? 0.55 + 0.45 * Math.abs(Math.sin(time * 18)) : 1;
  ctx.save();
  let painted = false;
  if (!p.off && p.h < 60) { ctx.globalAlpha = a; painted = tilePainted(ctx, 'prop/power-floor', p, null); }
  // switched off (below its line): the painted dead slab (world-pieces), a ghost of the bar you could stand on
  else if (p.off && p.h < 60) { ctx.globalAlpha = 0.7; painted = tilePainted(ctx, 'prop/power-floor-off', p, null); }
  if (painted) { /* the painted bar says it; the number below still names the line */ } else if (p.off) {
    ctx.globalAlpha = a; ctx.strokeStyle = RC.voltHi; ctx.lineWidth = 2; ctx.setLineDash([10, 8]);
    ctx.strokeRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2); ctx.setLineDash([]);
  } else {
    ctx.globalAlpha = a;
    if (!p._g) { p._g = ctx.createLinearGradient(0, p.y, 0, p.y + p.h); p._g.addColorStop(0, 'rgba(255,226,58,0.55)'); p._g.addColorStop(1, 'rgba(120,90,20,0.35)'); }
    ctx.fillStyle = p._g; ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = RC.voltHi; ctx.fillRect(p.x, p.y, p.w, 3);
    // hazard ticks along the slab: "this floor is powered"
    ctx.fillStyle = 'rgba(255,240,170,0.55)';
    const step = 22;
    for (let x = p.x + 6; x < p.x + p.w - 8; x += step) ctx.fillRect(x, p.y + Math.min(p.h - 4, 6), 10, 3);
  }
  // the line it needs, printed on it
  if ((p.w >= 60 || p.h >= 60) && !p.blown) { // (blown: its fuse gave way, game.js _voltFuses — a dead ghost, no line left)
    ctx.globalAlpha = p.off ? 0.55 : a;
    ctx.fillStyle = p.off ? RC.voltHi : '#2a1d00';
    ctx.font = `14px ${CANVAS_FONT.stack}`; ctx.textAlign = 'center';
    const ty = p.h >= 60 ? p.y + p.h / 2 + 5 : p.y + p.h + 16;
    if (p.h < 60) ctx.fillStyle = RC.voltHi;
    ctx.fillText(`${p.minVolt}`, p.x + p.w / 2, ty);
    ctx.textAlign = 'left';
  }
  ctx.restore();
};

// ── Doors: violet forcefields that dissolve upward when opened ───────────────
// A floor hatch (a tower's ceiling): a hazard-striped steel leaf with a lock lamp, sliding away sideways once opened.
const drawHatch = (ctx, d, k, time) => {
  const w = d.w * k;
  const art = sprite('prop/hatch');
  if (art) { ctx.drawImage(art.img, 0, 0, art.img.width * k, art.img.height, d.x, d.y - 3, w, d.h + 6); return; }
  ctx.save();
  ctx.fillStyle = INK_LINE; ctx.fillRect(d.x - 2, d.y - 2, w + 4, d.h + 4);
  ctx.fillStyle = '#ffd23a'; ctx.fillRect(d.x, d.y, w, d.h);
  ctx.beginPath(); ctx.rect(d.x, d.y, w, d.h); ctx.clip();
  ctx.fillStyle = INK_LINE;
  for (let x = d.x - d.h; x < d.x + w; x += 22) { ctx.beginPath(); ctx.moveTo(x, d.y + d.h); ctx.lineTo(x + 10, d.y + d.h); ctx.lineTo(x + 10 + d.h, d.y); ctx.lineTo(x + d.h, d.y); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = INK_LINE; ctx.beginPath(); ctx.arc(d.x + w / 2, d.y + d.h / 2, 9, 0, TAU); ctx.fill();
  ctx.fillStyle = d.open ? '#5ff0e0' : Math.sin(time * 6) > 0 ? '#ff7a4c' : '#e8562a'; ctx.beginPath(); ctx.arc(d.x + w / 2, d.y + d.h / 2, 5.5, 0, TAU); ctx.fill();
  ctx.restore();
};
// The painted door is nearly square; the game's doors are tall slabs (28-40 wide). Cut in three: the lintel and the sill keep their
// shape (scaled by width), the plain stretch of the two leaves between them takes the height.
const DOOR_CUT = { top: 52, mid0: 100, mid1: 150, bot: 22 };
const paintedDoor = (ctx, art, d, h, alpha) => {
  const iw = art.img.width, ih = art.img.height, k = ih / 200; // (sizes are on the 200-high sheet)
  const x = d.x - 8, w = d.w + 16, s = w / iw;
  const topH = Math.min(DOOR_CUT.top * k * s, h * 0.45), botH = Math.min(DOOR_CUT.bot * k * s, h * 0.2);
  ctx.save(); ctx.globalAlpha *= alpha;
  ctx.drawImage(art.img, 0, 0, iw, DOOR_CUT.top * k, x, d.y - 6, w, topH);
  ctx.drawImage(art.img, 0, DOOR_CUT.mid0 * k, iw, (DOOR_CUT.mid1 - DOOR_CUT.mid0) * k, x, d.y - 6 + topH, w, Math.max(1, h + 6 - topH - botH));
  ctx.drawImage(art.img, 0, ih - DOOR_CUT.bot * k, iw, DOOR_CUT.bot * k, x, d.y + h - botH, w, botH);
  // a tall slab is built of door-high sections: a lintel band every so often, so it reads as a door and not a pole
  const sect = Math.max(220, w * 4.5), band = Math.min(topH * 0.7, 22);
  for (let y = d.y + sect; y < d.y + h - botH - sect * 0.4; y += sect) ctx.drawImage(art.img, 0, 10 * k, iw, 30 * k, x, y - band / 2, w, band);
  ctx.restore();
};
const drawDoors = (ctx, world, time) => {
  for (const d of world.doors) {
    if (d.shutter) { // a summit's shutter (game.js _summits): nothing while open; shut, it slides across the hatch in a quarter second
      if (d.open) { d._shutAt = undefined; continue; }
      d._shutAt ??= time;
      drawHatch(ctx, d, clamp((time - d._shutAt) / 0.25, 0.05, 1), time);
      continue;
    }
    if (d.open) { d._openAt ??= time; }
    const k = d.open ? clamp(1 - (time - d._openAt) / 0.45, 0, 1) : 1;
    if (k <= 0) continue;
    if (d.w > d.h) { drawHatch(ctx, d, k, time); continue; }
    const h = d.h * k;
    const closedArt = sprite('prop/door'), openArt = sprite('prop/door-open');
    if (closedArt) {
      // closed: the painting; opening: it rolls up while the open one (the light behind the split leaves) shows through
      if (d.open && openArt) paintedDoor(ctx, openArt, d, d.h, 1 - k);
      paintedDoor(ctx, closedArt, d, h, 1);
      if (d.boss) { ctx.fillStyle = `rgba(95,240,224,${0.18 + 0.12 * Math.sin(time * 4)})`; ctx.fillRect(d.x + 2, d.y + 4, d.w - 4, h - 8); } // a boss door glows
      continue;
    }
    ctx.save();
    // an inked storm shutter: slate slats with a hazard bottom bar and a sulfur lock
    // lamp; opened, it rolls up into its lintel
    ctx.fillStyle = INK_LINE; ctx.fillRect(d.x - 2, d.y, d.w + 4, h);
    ctx.fillStyle = d.boss ? '#37507f' : '#4a5470'; ctx.fillRect(d.x + 1, d.y, d.w - 2, h - 2);
    if (d.boss) { ctx.fillStyle = `rgba(95,240,224,${0.18 + 0.12 * Math.sin(time * 4)})`; ctx.fillRect(d.x + 4, d.y + 2, d.w - 8, h - 6); } // a boss door glows
    for (let y = h - 14; y > 0; y -= 12) {
      ctx.fillStyle = INK_LINE; ctx.fillRect(d.x, d.y + y, d.w, 3);
      ctx.fillStyle = 'rgba(232,220,192,0.28)'; ctx.fillRect(d.x + 2, d.y + y + 3, d.w - 4, 2);
    }
    if (h > 18) { // the hazard bar rides the shutter's lower edge
      const top = d.y + h - 12;
      ctx.save(); ctx.beginPath(); ctx.rect(d.x + 1, top, d.w - 2, 10); ctx.clip();
      ctx.fillStyle = '#ffd23a'; ctx.fillRect(d.x, top, d.w, 10);
      ctx.fillStyle = INK_LINE;
      for (let x = d.x - 10; x < d.x + d.w; x += 12) { ctx.beginPath(); ctx.moveTo(x, top + 10); ctx.lineTo(x + 6, top + 10); ctx.lineTo(x + 16, top); ctx.lineTo(x + 10, top); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
    if (h > 50) {
      const ly = d.y + h / 2;
      ctx.fillStyle = INK_LINE; ctx.beginPath(); ctx.arc(d.x + d.w / 2, ly, 9, 0, TAU); ctx.fill();
      ctx.fillStyle = d.open ? '#5ff0e0' : '#e8562a'; ctx.beginPath(); ctx.arc(d.x + d.w / 2, ly, 5.5, 0, TAU); ctx.fill();
    }
    // the lintel and sill
    for (const y of [d.y - 6, d.y + d.h - 3]) {
      ctx.fillStyle = INK_LINE; ctx.fillRect(d.x - 7, y, d.w + 14, 9);
      ctx.fillStyle = '#e8dcc0'; ctx.fillRect(d.x - 5, y + 2, d.w + 10, 3);
    }
    ctx.restore();
  }
};

// ── The ride-in robot (mech.js): the same cut-out method. Torso, two legs, two arms with big fists; the ball rides in
// the round cockpit, painted by the hero's own code. Facing right in the local frame, origin at the feet centre.
let COCKPIT_CV = null, _cockKey = '';
onCanvasReset(() => { _cockKey = ''; COCKPIT_CV = null; });
const cockpitBall = (R, face, time, k) => {
  const px = Math.round(R * k), key = `${px}|${face}|${Math.floor(time * 8)}`;
  if (key !== _cockKey) {
    if (!COCKPIT_CV) COCKPIT_CV = document.createElement('canvas');
    heroGhostCanvas(px, face, time, false, COCKPIT_CV, false); _cockKey = key;
  }
  return { cv: COCKPIT_CV, w: COCKPIT_CV.width / k };
};
const MECH_BODY_H = 74, MECH_LEG_H = 52, MECH_ARM_H = 33;
/** The shoulder sockets of the torso painting, as fractions of it: the round hole of the near shoulder, the far shoulder's. */
const MECH_SOCKET = { near: [0.112, 0.285], far: [0.875, 0.27] };
const drawMechRig = (ctx, m, p, time, k) => {
  const ridden = !!p, spent = m.state === 'spent';
  const moving = ridden && p.onGround && Math.abs(p.vx) > 20;
  const air = ridden && !p.onGround;
  const s = m.stride || 0, swing = moving ? Math.sin(s) * 0.5 : 0;
  const sink = ridden ? 0 : 6; // an empty suit rests on bent legs
  const hipY = -MECH_LEG_H * 0.85 * Math.cos(swing) + sink;
  const bob = moving ? Math.abs(Math.cos(s)) * 2 : ridden && !air ? Math.sin(time * 3) * 0.8 : 0;
  const top = hipY - MECH_BODY_H * 0.89 + 4 - bob;
  const bodyW = partW('mech-body', MECH_BODY_H);
  // a swing: the arm that is punching snaps straight out and forward, then comes back
  const t = m.punch > 0 ? 1 - m.punch / 0.3 : 1;
  const jab = t < 0.2 ? t / 0.2 : t < 0.55 ? 1 : Math.max(0, 1 - (t - 0.55) / 0.45);
  // each arm turns about its shoulder socket and NEVER leaves it: a punch swings it level and stretches it forward
  const lean = ridden && p.dashing ? 0.12 : 0;
  const socket = (fx, fy) => { // a point of the torso painting (fractions), where the body (and its dash lean) puts it
    const dx = (fx - 0.5) * bodyW, dy = (fy - 0.5) * MECH_BODY_H, c = Math.cos(lean), n = Math.sin(lean);
    return [dx * c - dy * n, top + MECH_BODY_H / 2 + dx * n + dy * c];
  };
  const arm = (far) => {
    const hits = (m.arm === 1) === far ? jab : 0;
    const rest = (far ? 1.35 : 1.2) + (moving ? Math.sin(s + (far ? Math.PI : 0)) * 0.25 : air ? (far ? -0.6 : 0.15) : 0); // (the near arm stays clear of the cockpit)
    const [x, y] = socket(...(far ? MECH_SOCKET.far : MECH_SOCKET.near));
    const angle = rest * (1 - hits) + (far ? 0 : 0.2 * hits), stretch = 1 + hits * (far ? 0.4 : 0.6);
    part(ctx, 'mech-arm', x, y, MECH_ARM_H, angle, stretch, 1, far || spent);
    if (hits >= 1 && m.punchHit && t < 0.45) { const L = partW('mech-arm', MECH_ARM_H) * stretch * 0.92; muzzleStar(ctx, x + Math.cos(angle) * L, y + Math.sin(angle) * L, 18, time * 20); }
  };
  const tuck = air ? 0.45 : 0;
  part(ctx, 'mech-leg', -12, hipY, MECH_LEG_H, -swing + tuck, 1, 1, true);
  arm(true);
  part(ctx, 'mech-leg', 8, hipY, MECH_LEG_H, swing - tuck * 0.4, 1, 1, spent);
  part(ctx, 'mech-body', 0, top + MECH_BODY_H / 2, MECH_BODY_H, lean, 1, 1, spent);
  // the cockpit: its round window sits at (0.62, 0.43) of the torso painting
  const cx = (0.62 - 0.5) * bodyW, cy = top + MECH_BODY_H * 0.43, r = MECH_BODY_H * 0.15;
  if (ridden) {
    const b = cockpitBall(r * 0.98, 1, time, k);
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.clip();
    ctx.drawImage(b.cv, cx - b.w / 2, cy - b.w / 2 + 1, b.w, b.w);
    ctx.restore();
    ctx.strokeStyle = 'rgba(190,240,255,0.5)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(cx, cy, r * 0.82, -2.6, -1.7); ctx.stroke(); // a glint on the glass
  }
  arm(false);
};
/** Fallback while the painting is still on its way: an inked block robot in the same box. */
const drawMechBlock = (ctx, m, p) => {
  ctx.fillStyle = INK_LINE; roundRect(ctx, -38, -104, 76, 104, 16); ctx.fill();
  ctx.fillStyle = m.state === 'spent' ? '#8a7a3a' : '#ffd23a'; roundRect(ctx, -34, -100, 68, 66, 14); ctx.fill();
  ctx.fillStyle = '#1fb3a6'; roundRect(ctx, -28, -32, 20, 30, 5); ctx.fill(); roundRect(ctx, 8, -32, 20, 30, 5); ctx.fill();
  ctx.fillStyle = '#14183a'; ctx.beginPath(); ctx.arc(8, -72, 15, 0, TAU); ctx.fill();
  if (p) { ctx.fillStyle = '#fff2a0'; ctx.beginPath(); ctx.arc(8, -72, 10, 0, TAU); ctx.fill(); }
  const out = m.punch > 0 ? 40 : 0;
  ctx.fillStyle = INK_LINE; ctx.beginPath(); ctx.arc(24 + out, -48, 17, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.arc(24 + out, -48, 13, 0, TAU); ctx.fill();
};
/** A suit wrecked for good: slumped, dark in the cockpit, still smoking. */
const drawWreck = (ctx, m, time, view) => {
  if (!inView(view, m.x, m.y, m.w, m.h)) return;
  const cx = m.x + m.w / 2, floor = m.y + m.h, e = sprite('prop/mech-wrecked');
  const fall = m.brokeAt != null ? clamp((time - m.brokeAt - 0.5) / 0.35, 0, 1) : 1; // the shell drops in once its parts have fallen
  if (fall <= 0) return;
  ctx.save(); ctx.translate(cx, floor - (1 - fall) * 60); ctx.scale(m.face || 1, 0.55 + 0.45 * fall); ctx.globalAlpha = fall;
  if (e) { const h = 96, w = e.meta.w * (h / e.meta.h); ctx.drawImage(e.img, -w / 2, -h, w, h); }
  else { ctx.fillStyle = INK_LINE; roundRect(ctx, -40, -64, 80, 64, 18); ctx.fill(); ctx.fillStyle = '#8a7a3a'; roundRect(ctx, -34, -58, 68, 54, 14); ctx.fill(); }
  ctx.restore();
  for (let i = 0; i < 3; i++) { // smoke rising
    const t = (time * 0.55 + i / 3) % 1;
    ctx.fillStyle = `rgba(150,156,170,${0.45 * (1 - t)})`;
    ctx.beginPath(); ctx.arc(cx + Math.sin(time * 2 + i * 2) * 6 + i * 5 - 6, m.y + 14 - t * 56, 5 + t * 11, 0, TAU); ctx.fill();
  }
};
// the Gunner's mines (lobbed, then blinking where they lie) and the Diver's gust
const drawBossExtras = (ctx, world, time, view) => {
  const bomb = sprite('rig/bomb');
  for (const mn of world.mines || []) {
    const armed = mn.t > mn.fly, left = Math.max(0, mn.fly + mn.fuse - mn.t);
    const blink = armed && Math.floor(time * (left < 0.5 ? 16 : 7)) % 2 === 0;
    if (bomb) { const h = 30, w = bomb.meta.w * (h / bomb.meta.h); ctx.drawImage(bomb.img, mn.x - w / 2, mn.y - h + 10, w, h); }
    else { ctx.fillStyle = INK_LINE; ctx.beginPath(); ctx.arc(mn.x, mn.y - 6, 12, 0, TAU); ctx.fill(); }
    if (armed) { ctx.strokeStyle = blink ? '#ff5a4a' : 'rgba(255,90,74,0.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(mn.x, mn.y - 5, 18, 0, TAU); ctx.stroke(); }
  }
  if (world.wind) {
    const dir = Math.sign(world.wind.vx);
    ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(214,240,255,0.45)'; ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const x = view.camX + (((time * 900 * dir + i * 211) % view.w) + view.w) % view.w, y = view.camY + view.h * 0.42 + ((i * 97) % (view.h * 0.5));
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - dir * (40 + (i % 4) * 16), y); ctx.stroke();
    }
    ctx.restore();
  }
  const b = world.boss;
  if (b && b.alive && b.rampage > 0) { // raging: a red pulse round it for as long as it lasts
    const k = 0.5 + 0.5 * Math.sin(time * 18);
    ctx.save(); ctx.strokeStyle = `rgba(255,76,60,${0.45 + 0.35 * k})`; ctx.lineWidth = 5 + k * 4;
    ctx.beginPath(); ctx.ellipse(b.x + b.w / 2, b.y + b.h / 2, b.w * (0.6 + 0.04 * k), b.h * (0.7 + 0.05 * k), 0, 0, TAU); ctx.stroke(); ctx.restore();
  }
};
const drawMechs = (ctx, world, player, time, view, k) => {
  for (const m of world.mechs || []) {
    if (m.state === 'broken') continue;
    if (m.state === 'wrecked') { drawWreck(ctx, m, time, view); continue; }
    const p = player.ride === m ? player : null;
    const x = p ? p.x : m.x, y = p ? p.y : m.y;
    if (!p && !inView(view, x, y, m.w, m.h)) continue;
    const face = p ? p.facing : m.face, cx = x + m.w / 2;
    ctx.save(); ctx.translate(cx, y + m.h); ctx.scale(face || 1, 1);
    RIG_FLASH = (m.hitFlash || 0) * 0.9;
    if (has('mech-body', 'mech-arm', 'mech-leg')) drawMechRig(ctx, m, p, time, k); else drawMechBlock(ctx, m, p);
    RIG_FLASH = 0;
    ctx.restore();
    if (m.state === 'parked' && player.alive && !player.ride) { // "in here": chevrons bouncing over the open cockpit
      const hop = Math.abs(Math.sin(time * 4)) * 9;
      ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (const [col, w] of [[INK_LINE, 10], ['#ffd23a', 5]]) {
        ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath();
        for (const dy of [0, 13]) { const yy = y - 34 - hop + dy; ctx.moveTo(cx - 13, yy); ctx.lineTo(cx, yy + 11); ctx.lineTo(cx + 13, yy); }
        ctx.stroke();
      }
      ctx.restore();
    }
    if (p && m.armor < 8) { // armor left, once it has been hit
      const w = 7, gap = 2, total = 8 * (w + gap) - gap;
      ctx.fillStyle = INK_LINE; ctx.fillRect(cx - total / 2 - 3, y - 18, total + 6, 11);
      for (let i = 0; i < 8; i++) { ctx.fillStyle = i < m.armor ? (m.armor > 3 ? '#1fb3a6' : '#e8562a') : '#2a3350'; ctx.fillRect(cx - total / 2 + i * (w + gap), y - 15, w, 5); }
    }
  }
};

// a steel barricade: only the robot's fists bring it down
const drawSteelGate = (ctx, b) => {
  const art = sprite(b.hp < b.maxHp ? 'prop/mech-gate-dented' : 'prop/mech-gate');
  const shake = b.hitFlash > 0 ? Math.sin(b.hitFlash * 90) * 3 : 0;
  if (art) { ctx.drawImage(art.img, b.x - 2 + shake, b.y - 2, b.w + 4, b.h + 2); return; }
  ctx.save(); ctx.translate(shake, 0);
  ctx.fillStyle = INK_LINE; ctx.fillRect(b.x - 3, b.y, b.w + 6, b.h);
  ctx.fillStyle = '#4a5578'; ctx.fillRect(b.x, b.y + 3, b.w, b.h - 6);
  ctx.beginPath(); ctx.rect(b.x, b.y + 3, b.w, b.h - 6); ctx.clip();
  ctx.strokeStyle = '#ffd23a'; ctx.lineWidth = 7;
  for (const y0 of [b.y + 22, b.y + b.h - 34]) for (let i = -1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(b.x + i * 18, y0 + 22); ctx.lineTo(b.x + i * 18 + 22, y0); ctx.stroke(); }
  ctx.fillStyle = '#e8dcc0'; ctx.beginPath(); ctx.arc(b.x + b.w / 2, b.y + b.h / 2, 12, 0, TAU); ctx.fill();
  if (b.hp < b.maxHp) { ctx.strokeStyle = INK_LINE; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(b.x, b.y + b.h * 0.35); ctx.lineTo(b.x + b.w * 0.6, b.y + b.h * 0.5); ctx.lineTo(b.x + b.w, b.y + b.h * 0.7); ctx.stroke(); }
  ctx.restore();
};

// ── Breakables: energy crystals that crack, then shatter (plan B6) ───────────
// A generator (b.machine): fists smash it, and the lifts on its power id start. The wreck stays where it stood.
const drawMachine = (ctx, b, time) => {
  const art = sprite(b.alive ? 'prop/machine' : 'prop/machine-smashed');
  const shake = b.hitFlash > 0 ? Math.sin(b.hitFlash * 90) * 3 : 0;
  if (art) { // painted: as tall as its box, as wide as the painting makes it, standing on the box's foot
    const k = (b.h + 4) / art.meta.h;
    drawSprite(ctx, art, b.x + b.w / 2 + shake, b.y + b.h + 2 - art.meta.h * k / 2, k, 1, 'center');
    if (b.hitFlash > 0 && b.alive) flashSprite(ctx, art, b.x + b.w / 2 + shake, b.y + b.h + 2 - art.meta.h * k / 2, k, 1, 'centre', b.hitFlash * 4);
    return;
  }
  ctx.save(); ctx.translate(shake, 0);
  const x = b.x, y = b.y, w = b.w, h = b.h;
  ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = INK_LINE;
  if (b.alive) {
    ctx.fillStyle = '#4a5578'; ctx.beginPath(); ctx.roundRect(x, y + h * 0.28, w, h * 0.72, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e8562a'; for (let i = 0; i < 3; i++) ctx.fillRect(x + 8 + i * 28, y + h * 0.7, 14, h * 0.14); // hazard stripe
    const glow = 0.55 + 0.35 * Math.sin(time * 6);
    ctx.fillStyle = `rgba(95,240,224,${glow})`; ctx.beginPath(); ctx.arc(x + w / 2, y + h * 0.18, w * 0.3, Math.PI, 0); ctx.lineTo(x + w * 0.8, y + h * 0.3); ctx.lineTo(x + w * 0.2, y + h * 0.3); ctx.closePath(); ctx.fill(); ctx.stroke(); // the dome
    ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.arc(x + w / 2, y + h * 0.52, 9, 0, TAU); ctx.fill(); ctx.stroke(); // the target lamp
  } else {
    ctx.fillStyle = '#2d3550'; ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + 6, y + h * 0.62); ctx.lineTo(x + w * 0.5, y + h * 0.74); ctx.lineTo(x + w - 8, y + h * 0.58); ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#8a93ad'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + w * 0.3, y + h * 0.7); ctx.lineTo(x + w * 0.2, y + h * 0.5); ctx.moveTo(x + w * 0.7, y + h * 0.66); ctx.lineTo(x + w * 0.8, y + h * 0.46); ctx.stroke();
  }
  ctx.restore();
};

// ── BOLT, the storm-dog robot (bolt.js) ─────────────────────────────────────────────────────────────────────────────────
// Painted when the Art Desk sheet is in (prop/bolt-stand, bolt-spring, bolt-cage); until then a plain ink robot dog is drawn.
const boltDog = (ctx, x, y, s, curled = 0) => { // feet at (x, y); s = body height
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round'; ctx.lineWidth = 3.5; ctx.strokeStyle = INK_LINE;
  const h = s * (1 - 0.35 * curled);
  ctx.fillStyle = '#6b7a9e'; ctx.beginPath(); ctx.roundRect(-s * 0.5, -h * 0.72, s * 0.8, h * 0.52, 8); ctx.fill(); ctx.stroke();       // body
  ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.moveTo(-s * 0.5, -h * 0.55); ctx.lineTo(-s * 0.72, -h * 0.9); ctx.lineTo(-s * 0.38, -h * 0.66); ctx.closePath(); ctx.fill(); ctx.stroke(); // tail bolt
  ctx.fillStyle = '#8fa1c8'; ctx.beginPath(); ctx.roundRect(s * 0.1, -h * 1.0, s * 0.5, h * 0.46, 9); ctx.fill(); ctx.stroke();           // head
  ctx.fillStyle = '#5ff0e0'; ctx.fillRect(s * 0.3, -h * 0.86, s * 0.26, h * 0.12);                                                      // visor
  ctx.fillStyle = '#6b7a9e'; ctx.beginPath(); ctx.moveTo(s * 0.16, -h * 1.0); ctx.lineTo(s * 0.12, -h * 1.22); ctx.lineTo(s * 0.3, -h * 1.0); ctx.closePath(); ctx.fill(); ctx.stroke(); // ear
  ctx.restore();
};
const drawCage = (ctx, b, time) => {
  const art = sprite('prop/bolt-cage');
  const sh = b.hitFlash > 0 ? Math.sin(b.hitFlash * 90) * 3 : 0;
  if (art) { const k = (b.h + 8) / art.meta.h; drawSprite(ctx, art, b.x + b.w / 2 + sh, b.y + b.h + 4, k, 1, 'bottom'); return; }
  ctx.save(); ctx.translate(sh, 0);
  boltDog(ctx, b.x + b.w / 2, b.y + b.h - 6, 46, 0.2 * (0.5 + 0.5 * Math.sin(time * 3)));
  ctx.strokeStyle = INK_LINE; ctx.lineWidth = 5; ctx.fillStyle = 'rgba(160,172,200,0.18)'; ctx.fillRect(b.x, b.y, b.w, b.h); ctx.strokeRect(b.x, b.y, b.w, b.h);
  for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(b.x + (b.w * i) / 5, b.y); ctx.lineTo(b.x + (b.w * i) / 5, b.y + b.h); ctx.stroke(); }
  ctx.restore();
};
const drawBoltPad = (ctx, world, time, view) => {
  const pad = world.boltPad;
  if (pad && inView(view, pad.x, pad.y - 80, pad.w, 120)) {
    const cx = pad.x + pad.w / 2;
    if (pad.state === 'drop') { // falls in from the sky onto his shadow
      const k = clamp(pad.t / 0.38, 0, 1), y = pad.y - 520 * (1 - k * k);
      ctx.fillStyle = `rgba(10,8,18,${0.15 + 0.3 * k})`; ctx.beginPath(); ctx.ellipse(cx, pad.y + 2, 10 + 28 * k, 4 + 3 * k, 0, 0, TAU); ctx.fill();
      const e = sprite('prop/bolt-stand'); if (e) drawSprite(ctx, e, cx, y, 74 / e.meta.h, 1, 'bottom'); else boltDog(ctx, cx, y, 46);
    } else {
      const e = sprite('prop/bolt-spring'), leave = pad.state === 'leave' ? clamp(pad.t / 0.45, 0, 1) : 0, fired = pad.fired ? 1 : 0;
      const wob = pad.state === 'ready' ? Math.sin(time * 10) * 0.03 : 0;
      ctx.save(); ctx.globalAlpha = 1 - leave; ctx.translate(cx, pad.y - leave * 30); ctx.scale(1 + wob, (fired ? 1.25 : 1) - wob - leave * 0.2);
      if (e) drawSprite(ctx, e, 0, 0, 84 / e.meta.h, 1, 'bottom');
      else { const sp = sprite('prop/spring'); if (sp) drawSprite(ctx, sp, 0, 0, 40 / sp.meta.h, 1, 'bottom'); boltDog(ctx, 0, -34, 40, 0.3); }
      ctx.restore();
    }
  }
  const bk = world.boltBark; // a bark at a hidden stash: a ring and a mark where it is
  if (bk) {
    const k = clamp(bk.t / 1.6, 0, 1);
    ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#7fe9ff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(bk.x, bk.y, 20 + k * 90, 0, TAU); ctx.stroke();
    ctx.font = "34px 'Bangers','Russo One',sans-serif"; ctx.textAlign = 'center'; ctx.lineWidth = 6; ctx.strokeStyle = INK_LINE; ctx.strokeText('!', bk.x, bk.y - 44 - k * 10); ctx.fillStyle = '#7fe9ff'; ctx.fillText('!', bk.x, bk.y - 44 - k * 10);
    ctx.restore();
  }
};

// An explosive barrel: a red drum with a sulfur hazard band and a flame mark; it wobbles when hit and shows a fuse spark.
const drawBarrel = (ctx, b, time) => {
  const art = sprite('prop/barrel');
  const sh = b.hitFlash > 0 ? Math.sin(b.hitFlash * 90) * 2.5 : 0;
  if (art) { drawSprite(ctx, art, b.x + b.w / 2 + sh, b.y + b.h + 2 - art.meta.h * ((b.h + 4) / art.meta.h) / 2, (b.h + 4) / art.meta.h, 1, 'center'); return; }
  ctx.save(); ctx.translate(sh, 0);
  const x = b.x, y = b.y, w = b.w, h = b.h;
  ctx.lineJoin = 'round'; ctx.lineWidth = 3.5; ctx.strokeStyle = INK_LINE;
  ctx.fillStyle = '#c4381f'; ctx.beginPath(); ctx.moveTo(x + 5, y); ctx.lineTo(x + w - 5, y); ctx.quadraticCurveTo(x + w + 5, y + h / 2, x + w - 5, y + h); ctx.lineTo(x + 5, y + h); ctx.quadraticCurveTo(x - 5, y + h / 2, x + 5, y); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffd23a'; ctx.fillRect(x + 1, y + h * 0.18, w - 2, h * 0.12); ctx.fillRect(x + 1, y + h * 0.7, w - 2, h * 0.12);
  ctx.fillStyle = INK_LINE; ctx.beginPath(); ctx.moveTo(x + w / 2, y + h * 0.36); ctx.quadraticCurveTo(x + w * 0.8, y + h * 0.52, x + w / 2, y + h * 0.66); ctx.quadraticCurveTo(x + w * 0.22, y + h * 0.52, x + w / 2, y + h * 0.36); ctx.fill();
  if (Math.sin(time * 14 + x) > 0.2) { ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(x + w / 2, y - 3, 3.2, 0, TAU); ctx.fill(); }
  ctx.restore();
};

const drawBreakables = (ctx, world, time, view) => {
  for (const b of world.breakables) {
    if (!inView(view, b.x, b.y, b.w, b.h)) continue;
    if (b.machine) { drawMachine(ctx, b, time); continue; }
    if (b.barrel) { if (b.alive) drawBarrel(ctx, b, time); continue; }
    if (b.cage) { if (b.alive) drawCage(ctx, b, time); continue; }
    if (!b.alive) continue;
    if (b.steel) { drawSteelGate(ctx, b); continue; }
    const frac = 1 - b.hp / b.maxHp;
    const cx = b.x + b.w / 2, top = b.y, bot = b.y + b.h;
    const ks = sprite(frac > 0.4 ? 'prop/crystal-cracked' : 'prop/crystal');
    if (ks) { // painted crystal cubes stacked up the plug, a touch wider than it
      const side = b.w * 1.5, n = Math.max(1, Math.round(b.h / side)), step = b.h / n;
      for (let i = 0; i < n; i++) {
        const y = top + step * (i + 0.5);
        drawSprite(ctx, ks, cx, y, step * 1.15 / ks.meta.h);
        if (b.hitFlash > 0) flashSprite(ctx, ks, cx, y, step * 1.15 / ks.meta.h, 1, 'centre', b.hitFlash * 4);
      }
      continue;
    }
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
// A CHARGED FIELD (the dash lesson): an emitter rail on the floor and one under the ceiling, arcs crackling between them, brighter
// when it bites or a dash crosses it (z.flash). Drawn in code until the field is painted (art-todo).
const drawZaps = (ctx, world, time, view) => {
  for (const z of world.zaps) {
    if (!inView(view, z.x, z.y, z.w, z.h)) continue;
    const top = z.y, bot = z.y + z.h, f = z.flash || 0;
    ctx.save();
    // the glow of the field itself
    const gr = ctx.createLinearGradient(0, top, 0, bot);
    gr.addColorStop(0, 'rgba(120,230,255,0.32)'); gr.addColorStop(0.5, `rgba(120,230,255,${0.08 + f * 0.25})`); gr.addColorStop(1, 'rgba(120,230,255,0.32)');
    ctx.fillStyle = gr; ctx.fillRect(z.x, top, z.w, z.h);
    // the two emitter rails (painted: lesson-ui sheet's rail; the ceiling one hangs upside down)
    const rail = sprite('fx/zap-rail') || sprite('ui/zap-rail');
    if (rail) {
      const rh = Math.max(14, (z.w + 12) * rail.meta.h / rail.meta.w);
      ctx.drawImage(rail.img, z.x - 6, bot - rh + 2, z.w + 12, rh);
      ctx.save(); ctx.translate(0, top * 2 + rh - 2); ctx.scale(1, -1); ctx.drawImage(rail.img, z.x - 6, top, z.w + 12, rh); ctx.restore();
    }
    for (const y of rail ? [] : [top, bot - 10]) {
      ctx.fillStyle = '#1a1730'; ctx.fillRect(z.x - 6, y, z.w + 12, 10);
      ctx.fillStyle = f > 0.3 ? '#ffffff' : '#7fe9ff';
      for (let x = z.x + 6; x < z.x + z.w; x += 18) ctx.fillRect(x, y + 3, 8, 4);
      ctx.strokeStyle = INK_LINE; ctx.lineWidth = 3; ctx.strokeRect(z.x - 6, y, z.w + 12, 10);
    }
    // the arcs: a few bolts floor to ceiling, re-seeded every few frames
    const n = 3 + Math.round(f * 3), seed = (time * 14) | 0;
    for (let i = 0; i < n; i++) {
      const u = ((seed * 7 + i * 37) % 97) / 97, x = z.x + 10 + u * (z.w - 20);
      strokeBolt(ctx, x, top + 10, x + (((seed + i) % 5) - 2) * 6, bot - 10, seed + i * 11, { w: 2.4 + f * 2, col: '#7fe9ff', core: '#ffffff', alpha: 0.7 + f * 0.3, branches: 1, seg: 7 });
    }
    ctx.restore();
  }
};

const drawTraps = (ctx, world, time, view) => {
  for (const t of world.traps) {
    if (!inView(view, t.x, t.y, t.w, t.h)) continue;
    const idleArt = sprite('prop/trap'), armedArt = sprite('prop/trap-armed');
    if (idleArt && armedArt) { // painted: tiles of the idle strip; armed it shows the flaring spikes, and it flickers before it arms
      let warn = false;
      if (t.period > 0 && !(t.power && !world.powered?.[t.power])) { const ph = ((world.time + t.phase) % t.period) / t.period; warn = !t.armed && ph > 0.82; }
      const tileH = Math.max(t.h * 1.5, 26), bottom = t.y + t.h + 3;
      const lay = (art, a) => {
        const ah = tileH * (art.img.height / idleArt.img.height), aw = tileH * (art.img.width / idleArt.img.height);
        ctx.save(); ctx.globalAlpha *= a; ctx.beginPath(); ctx.rect(t.x - 2, bottom - ah - 4, t.w + 4, ah + 8); ctx.clip();
        for (let x = t.x; x < t.x + t.w; x += aw * 0.92) ctx.drawImage(art.img, x, bottom - ah, aw, ah);
        ctx.restore();
      };
      lay(t.armed ? armedArt : idleArt, 1);
      if (warn && Math.sin(time * 40) > 0) lay(armedArt, 0.5);
      continue;
    }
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
// Only the part of a wire that is on screen is drawn: a long dashed line (a tower's switch and its hatch, a lever far from
// its lift) cost a slow phone more than everything else about the switch, even when none of it was visible.
export const clipToView = (x0, y0, x1, y1, view, pad = 40) => {
  let a = 0, b = 1;
  const dx = x1 - x0, dy = y1 - y0;
  for (const [p, q] of [[-dx, x0 - (view.camX - pad)], [dx, view.camX + view.w + pad - x0], [-dy, y0 - (view.camY - pad)], [dy, view.camY + view.h + pad - y0]]) {
    if (p === 0) { if (q < 0) return null; continue; }
    const r = q / p;
    if (p < 0) a = Math.max(a, r); else b = Math.min(b, r);
    if (a > b) return null;
  }
  return [x0 + dx * a, y0 + dy * a, x0 + dx * b, y0 + dy * b];
};
const drawWires = (ctx, world, time, view) => {
  ctx.save();
  // a generator's cable to the lift it will start: dashed while it stands, gone once it is smashed
  for (const b of world.breakables) {
    if (!b.machine || !b.alive || !b.power) continue;
    const p = world.platforms.find((q) => q.power === b.power); if (!p) continue;
    const x0 = b.x + b.w / 2, y0 = b.y + b.h * 0.2, x1 = p.x + p.w / 2, y1 = p.y;
    if (view && !clipToView(x0, y0, x1, y1, view)) continue;
    ctx.strokeStyle = 'rgba(95,240,224,0.4)'; ctx.lineWidth = 2; ctx.setLineDash([6, 8]);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.setLineDash([]);
  }
  for (const s of world.switches) {
    const t = switchTarget(world, s); if (!t) continue;
    const dr = s.door ? world.doors.find((q) => q.id === s.door) : null;
    if (dr && dr.open && dr._openAt != null && time - dr._openAt > 0.45) continue; // its door is gone: the wire goes with it
    const seg = view ? clipToView(s.x, s.y, t.x, t.y, view) : [s.x, s.y, t.x, t.y];
    if (!seg) continue;
    const [x0, y0, x1, y1] = seg;
    if (!s.on) { // dormant conduit: shows cause → effect. The painted power-line cable, thin and dim; else a faint dashed line
      const cable = INK && sprite('prop/cable');
      if (cable) {
        const len = Math.hypot(x1 - x0, y1 - y0), thick = 9, sl = cable.meta.w * (thick / cable.meta.h);
        ctx.save(); ctx.globalAlpha = 0.5; ctx.translate(x0, y0); ctx.rotate(Math.atan2(y1 - y0, x1 - x0));
        ctx.beginPath(); ctx.rect(0, -thick, len, thick * 2); ctx.clip();
        for (let i = 0; i * sl < len; i++) ctx.drawImage(cable.img, i * sl, -thick / 2, sl + 1, thick);
        ctx.restore();
      } else {
        ctx.strokeStyle = 'rgba(91,107,134,0.35)'; ctx.lineWidth = 2; ctx.setLineDash([6, 8]);
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.setLineDash([]);
      }
    } else {
      const fresh = clamp(1 - (time - (s._seenAt ??= time)) / 0.6, 0, 1);
      // a chain of painted bolts laid along the wire (a stroked one if the painting is not in)
      const wl = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(wl / 110));
      let painted = true;
      for (let i = 0; i < n && painted; i++) painted = paintedArc(ctx, x0 + (x1 - x0) * (i / n), y0 + (y1 - y0) * (i / n), x0 + (x1 - x0) * ((i + 1) / n), y0 + (y1 - y0) * ((i + 1) / n), time, i * 3 + (s.x | 0) * 0.11, 0.65 + fresh * 0.35, 1.2 + fresh * 0.8);
      if (!painted) { ctx.globalCompositeOperation = 'lighter'; strokeBolt(ctx, x0, y0, x1, y1, frameSeed(time, s.x | 0), { amp: 10 + fresh * 22, w: 1.5 + fresh * 2.5, col: RC.switchOn, core: '#d8fff0', alpha: 0.35 + fresh * 0.6, seg: 18 }); ctx.globalCompositeOperation = 'source-over'; }
    }
  }
  ctx.restore();
};
// The burst vaults (bsides.js vault): a painted riveted cell over the walled cavity, a teal slit glowing "something is in
// there"; once a discharge has flipped the switch inside, the cell is blown open. The plain slabs show until it is painted.
const drawVaults = (ctx, world, time, view) => {
  const closed = INK && sprite('prop/vault'), open = closed && sprite('prop/vault-open');
  if (!open) return;
  for (const v of world.level?.vaults || []) {
    if (!inView(view, v.x, v.y, v.w, v.h)) continue;
    const sw = world.switches.find((s) => s.door === v.door && s.burst), spr = sw && sw.on ? open : closed;
    ctx.drawImage(spr.img, v.x - 6, v.y - 6, v.w + 12, v.h + 12);
    if (!(sw && sw.on)) { // the slit breathes
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.18 + 0.14 * Math.sin(time * 3 + v.x * 0.01);
      const g = ctx.createRadialGradient(v.x + v.w / 2, v.y + v.h / 2, 2, v.x + v.w / 2, v.y + v.h / 2, v.w * 0.5);
      g.addColorStop(0, 'rgba(95,240,224,0.9)'); g.addColorStop(1, 'rgba(95,240,224,0)');
      ctx.fillStyle = g; ctx.fillRect(v.x, v.y, v.w, v.h); ctx.restore();
    }
  }
};
// A switch never hangs in the air: where a floor lies just under it, it stands on a post.
const drawSwitchStand = (ctx, world, s) => {
  if (s._floor === undefined) {
    let top = null;
    for (const p of world.platforms) if (!p.move && p.x <= s.x && p.x + p.w >= s.x && p.y >= s.y + 8 && p.y - s.y <= 100 && (top == null || p.y < top)) top = p.y;
    s._floor = top;
  }
  if (s._floor == null) return;
  const h = s._floor - s.y, art = sprite('prop/switch-post');
  if (art) { const w = (h + 14) * (art.meta.w / art.meta.h); ctx.drawImage(art.img, s.x - w / 2, s.y - 14, w, h + 14); return; }
  ctx.save(); ctx.lineJoin = 'round';
  ctx.fillStyle = INK_LINE; ctx.fillRect(s.x - 10, s.y, 20, h); ctx.fillRect(s.x - 25, s._floor - 13, 50, 13); ctx.fillRect(s.x - 24, s.y - 22, 48, 44);
  ctx.fillStyle = '#5a6384'; ctx.fillRect(s.x - 6, s.y, 12, h - 12); ctx.fillStyle = '#434d70'; ctx.fillRect(s.x - 21, s._floor - 10, 42, 9); ctx.fillRect(s.x - 20, s.y - 18, 40, 36);
  ctx.strokeStyle = '#2fe6c8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s.x - 6, s.y + 24); ctx.quadraticCurveTo(s.x + 15, s.y + h * 0.55, s.x - 4, s._floor - 12); ctx.stroke();
  ctx.fillStyle = '#e8dcc0'; for (const dx of [-17, 17]) { ctx.beginPath(); ctx.arc(s.x + dx, s._floor - 5, 2.2, 0, TAU); ctx.fill(); }
  ctx.restore();
};
// A switched-on switch crackles: a pulsing teal glow and a few short arcs that re-roll their shape and angle ~12 times a second.
const ss0 = (s) => s.on && !!sprite(s.power ? 'prop/node' : 'prop/switch');
const drawLiveSwitch = (ctx, s, time, ss) => {
  const pulse = 0.5 + 0.5 * Math.sin(time * 9 + s.x * 0.01);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(s.x, s.y, 4, s.x, s.y, 54);
  g.addColorStop(0, `rgba(95,240,224,${0.4 + 0.25 * pulse})`); g.addColorStop(1, 'rgba(95,240,224,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, 54, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'source-over'; // (the painted bolts are inked: they are laid on, not added)
  const tick = (time * 12) | 0;
  for (let k = 0; k < 4; k++) {
    const seed = tick * 7919 + k * 104729 + (s.x | 0), r1 = ((seed * 9301 + 49297) % 233280) / 233280, r2 = ((seed * 4129 + 8191) % 65521) / 65521;
    const a = r1 * TAU, r0 = 9 + r2 * 6, r = 30 + r2 * 26;
    // the painted bolts of the hero (Art Desk, hero-bolts sheet), re-rolled by paintedArc; the stroked arc is the fallback
    if (!paintedArc(ctx, s.x + Math.cos(a) * r0, s.y + Math.sin(a) * r0, s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, time, k + (s.x | 0) * 0.37, 0.9, 1.25)) strokeBolt(ctx, s.x + Math.cos(a) * r0, s.y + Math.sin(a) * r0, s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, seed, { amp: 7 + r2 * 6, w: 1.6, col: RC.switchOn, core: '#eafff8', alpha: 0.55 + 0.4 * r1, seg: 7 });
  }
  ctx.restore();
  flashSprite(ctx, ss, s.x, s.y, (s.power ? 64 : 54) / ss.meta.h, 1, 'centre', 0.12 + 0.18 * pulse);
};

const drawSwitches = (ctx, world, time, view) => {
  for (const s of world.switches) {
    if (!inView(view, s.x, s.y)) continue;
    drawSwitchStand(ctx, world, s);
    if (s.shotOnly && !s.on) { // a rust target ring: aim here, the burst will not do it
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(time * 0.8);
      for (const [col, lw] of [[INK_LINE, 7], ['#ff7a4c', 3]]) {
        ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(0, 0, 36, 0, TAU); ctx.stroke();
        for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 27, Math.sin(a) * 27); ctx.lineTo(Math.cos(a) * 49, Math.sin(a) * 49); ctx.stroke(); }
      }
      ctx.restore();
    }
    // painted: a conductor node for what it powers, a lever for a door
    // (once on, the unlit painting is drawn and the lightning around it is LIVE: the painted "on" ones carry their bolts frozen
    // in the picture, which read as a still photo of a spark)
    const live = !!ss0(s);
    const ss = sprite(s.power ? (s.on && !live ? 'prop/node-on' : 'prop/node') : (s.on && !live ? 'prop/switch-on' : 'prop/switch'));
    if (ss) {
      if (!s.on) { // a sulfur halo: the thing to shoot must stand out from the dark backdrop
        const g = ctx.createRadialGradient(s.x, s.y, 4, s.x, s.y, 46);
        g.addColorStop(0, 'rgba(255,210,58,0.45)'); g.addColorStop(1, 'rgba(255,210,58,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, 46, 0, TAU); ctx.fill();
      }
      drawSprite(ctx, ss, s.x, s.y, (s.power ? 64 : 54) / ss.meta.h);
      if (s.on && live) drawLiveSwitch(ctx, s, time, ss);
      if (!s.on) { const pr = (time * 0.9) % 1; ctx.save(); ctx.strokeStyle = `rgba(255,226,58,${0.55 * (1 - pr)})`; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(s.x, s.y, 18 + pr * 24, 0, TAU); ctx.stroke(); ctx.restore(); }
      continue;
    }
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

/**
 * A sealed switch's help (game.js _switchHelp, 0.9.1 report action E): over the vault's walls, rings beat out from the switch and the
 * discharge's own button bobs above it — the discharge goes through the wall, here.
 */
const drawSwitchHelp = (ctx, world, time) => {
  let ic = null;
  for (const s of world.switches) {
    if (!s.help || s.on) continue;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 2; k++) {
      const pr = (time * 0.9 + k * 0.5) % 1;
      ctx.strokeStyle = `rgba(127,236,255,${0.75 * (1 - pr)})`; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(s.x, s.y, 30 + pr * 110, 0, TAU); ctx.stroke();
    }
    ctx.restore();
    ic ||= sprite('ui/ctl-burst');
    const y = s.y - 140 + Math.sin(time * 3) * 6;
    ctx.save();
    ctx.fillStyle = 'rgba(14,12,26,0.78)'; ctx.beginPath(); ctx.arc(s.x, y, 30, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(127,236,255,0.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(s.x, y, 30, 0, TAU); ctx.stroke();
    if (ic) { const hh = 40, ww = hh * ic.meta.w / ic.meta.h; ctx.drawImage(ic.img, s.x - ww / 2, y - hh / 2, ww, hh); }
    ctx.restore();
  }
};

const drawCapsules = (ctx, world, time, view) => {
  for (const c of world.capsules) {
    if (c.taken || !inView(view, c.x, c.y)) continue;
    const cx = c.x, cy = c.y + (c.pulled ? 0 : Math.sin(c.bob * 2.5) * 5);
    const cs = sprite(c.big ? 'pickup/capsule-big' : 'pickup/capsule');
    if (cs) { drawSprite(ctx, cs, cx, cy, ((c.big ? 44 : 32) * (1 + 0.04 * Math.sin(time * 5 + c.bob))) / cs.meta.h); continue; }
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
// the sealed gate: an inked padlock on the doorway, and a dashed tether to the guardian that holds it
const drawGateLock = (ctx, world, e, time) => {
  const cx = e.x + e.w / 2, cy = e.y + e.h * 0.52, pulse = 0.5 + 0.5 * Math.sin(time * 4);
  ctx.save();
  // a barred curtain over the door
  ctx.fillStyle = 'rgba(40,10,20,0.45)'; ctx.fillRect(e.x - 6, e.y, e.w + 12, e.h);
  ctx.strokeStyle = INK_LINE; ctx.lineWidth = 6; ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) { const x = e.x + 6 + i * ((e.w - 12) / 2); ctx.beginPath(); ctx.moveTo(x, e.y + 6); ctx.lineTo(x, e.y + e.h - 4); ctx.stroke(); }
  ctx.strokeStyle = '#6a7390'; ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) { const x = e.x + 6 + i * ((e.w - 12) / 2); ctx.beginPath(); ctx.moveTo(x, e.y + 6); ctx.lineTo(x, e.y + e.h - 4); ctx.stroke(); }
  // the padlock (painted, hero-fx; it throbs a little while the guardian stands), else the inked one
  const w = 34, h = 28, top = cy - h * 0.3;
  const lock = INK && sprite('fx/padlock');
  if (lock) drawSprite(ctx, lock, cx, top + h * 0.35, (50 * (1 + 0.05 * pulse)) / lock.meta.h, 1);
  else {
  ctx.lineWidth = 8; ctx.strokeStyle = INK_LINE; ctx.beginPath(); ctx.arc(cx, top, w * 0.3, Math.PI, 0); ctx.stroke();
  ctx.lineWidth = 4; ctx.strokeStyle = '#cdd3e6'; ctx.beginPath(); ctx.arc(cx, top, w * 0.3, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = INK_LINE; roundRect(ctx, cx - w / 2 - 3, top - 2, w + 6, h + 6, 8); ctx.fill();
  ctx.fillStyle = pulse > 0.5 ? '#ff7a4c' : '#e8562a'; roundRect(ctx, cx - w / 2, top + 1, w, h, 6); ctx.fill();
  ctx.fillStyle = INK_LINE; ctx.beginPath(); ctx.arc(cx, top + h * 0.45, 4, 0, TAU); ctx.fill(); ctx.fillRect(cx - 1.5, top + h * 0.45, 3, 9);
  }
  // THE TETHER (0.8.6 fit test: 279 of 300 players reached Spark's gate with its guardian still standing — a faint dashed line did
  // not say "this one holds the door"; owner, 5 Dec 2026: "a strong connection to the exit gate"). A live bolt crackles from the
  // guardian into the padlock, re-struck several times a second, with a glow at both ends: the lock is powered BY the guardian.
  // (drawn after the foes, drawGuardianTethers: a guardian standing in front of the gate would cover it)
  ctx.restore();
};

/**
 * LIGHTNING WALLS (world.ballSolids, 0.9.0 report action 1): a guardian's curtain, floor to sky in front of it, and the sealed gate
 * above the dynamo while a guardian holds it. Each a sheet of vertical bolts re-struck several times a second, a cool glow behind
 * them: the ball sees the wall it meets. Drawn only over the part of the column the camera shows.
 */
const drawCurtains = (ctx, world, time, view) => {
  const top = view ? view.camY - 30 : null, bottom = view ? view.camY + view.h + 30 : null;
  const sheet = (c, hot, a) => {
    const y0 = top == null ? c.y : Math.max(c.y, top), y1 = bottom == null ? c.y + c.h : Math.min(c.y + c.h, bottom);
    if (y1 <= y0 || (view && (c.x + c.w < view.camX - 40 || c.x > view.camX + view.w + 40))) return;
    const cx = c.x + c.w / 2, seed = 700 + ((time / TETHER_STRIKE) | 0) + (c.x | 0), flick = 0.75 + 0.25 * Math.sin(time * 19 + c.x);
    ctx.save();
    if (!TUNING.minimal) {
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(c.x - 26, 0, c.x + c.w + 26, 0);
      g.addColorStop(0, 'rgba(120,200,255,0)'); g.addColorStop(0.5, `rgba(${hot ? '255,190,120' : '120,200,255'},${0.32 * a * flick})`); g.addColorStop(1, 'rgba(120,200,255,0)');
      ctx.fillStyle = g; ctx.fillRect(c.x - 26, y0, c.w + 52, y1 - y0);
      ctx.globalCompositeOperation = 'source-over';
    }
    for (let k = 0; k < (TUNING.minimal ? 1 : 3); k++) {
      const x = cx + (k - 1) * c.w * 0.32;
      strokeBolt(ctx, x, y0, x, y1, seed + k * 31, { amp: 7, w: k === 1 ? 3.2 : 1.8, col: hot ? '#ff9a4c' : '#7fd8ff', core: '#ffffff', alpha: a * (k === 1 ? 0.95 : 0.6) * flick, branches: 0, seg: Math.max(6, ((y1 - y0) / 26) | 0), thin: k !== 1 });
    }
    ctx.restore();
  };
  for (const c of world.curtains()) sheet(c, false, 1);
  const gate = world.sealedGate?.();
  if (gate) sheet({ ...gate, h: gate.h - (world.exit?.h || 0) }, true, 0.55); // (over the dynamo: the padlock and tether say the rest)
};

/** Every live guardian's tether into the locked gate's padlock, over the foes. */
const drawGuardianTethers = (ctx, world, time) => {
  const e = world.exit;
  if (!e || !world.exitLocked) return;
  const cx = e.x + e.w / 2, ly = e.y + e.h * 0.52 + 1.4; // the padlock (drawGateLock)
  for (const g of world.enemies) if (g.guardian && g.alive && Math.hypot(g.x + g.w / 2 - cx, g.y + g.h / 2 - ly) < 700) drawGuardianTether(ctx, g, cx, ly, time);
};

/** Seconds between two strikes of the guardian's tether (the bolt is re-drawn with a new seed each time: it crackles). */
export const TETHER_STRIKE = 0.09;
const drawGuardianTether = (ctx, g, x1, y1, time) => {
  const x0 = g.x + g.w / 2, y0 = g.y + g.h * 0.2, seed = 900 + ((time / TETHER_STRIKE) | 0);
  const flick = 0.75 + 0.25 * Math.sin(time * 23);
  ctx.save();
  if (!TUNING.minimal) {
    ctx.globalCompositeOperation = 'lighter';
    for (const [x, y] of [[x0, y0], [x1, y1]]) {
      const gl = ctx.createRadialGradient(x, y, 0, x, y, 58);
      gl.addColorStop(0, `rgba(255,150,90,${0.75 * flick})`); gl.addColorStop(1, 'rgba(255,150,90,0)');
      ctx.fillStyle = gl; ctx.fillRect(x - 58, y - 58, 116, 116);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  strokeBolt(ctx, x0, y0, x1, y1, seed, { amp: 18, w: 6, col: '#ff7a3c', core: '#fff3d6', alpha: Math.min(1, 1.1 * flick), branches: TUNING.minimal ? 0 : 3, seg: 12 });
  strokeBolt(ctx, x0, y0, x1, y1, seed + 37, { amp: 26, w: 2.4, col: '#ffd23a', core: '#ffffff', alpha: 0.8 * flick, branches: 0, seg: 16, thin: true });
  ctx.restore();
};

// A tower's doorway: three chevrons climbing, one after another. Up there.
const drawClimbSign = (ctx, x, y, time) => {
  const art = sprite('prop/sign-climb');
  if (art) { drawSprite(ctx, art, x, y, 128 / art.meta.h, 1, 'feet'); return; }
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.fillStyle = INK_LINE; ctx.fillRect(x - 7, y - 40, 14, 40);
  ctx.fillStyle = '#5a6384'; ctx.fillRect(x - 4, y - 38, 8, 36);
  ctx.fillStyle = INK_LINE; roundRect(ctx, x - 30, y - 122, 60, 86, 11); ctx.fill();
  ctx.fillStyle = '#e8dcc0'; roundRect(ctx, x - 26, y - 118, 52, 78, 8); ctx.fill();
  ctx.fillStyle = '#26304a'; roundRect(ctx, x - 22, y - 114, 44, 70, 6); ctx.fill();
  const on = ((time * 3) | 0) % 3;
  for (let i = 0; i < 3; i++) {
    const cy = y - 58 - i * 20;
    for (const [c, w] of [[INK_LINE, 10], [on === i ? '#ffd23a' : '#e8dcc0', 5]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x - 13, cy + 6); ctx.lineTo(x, cy - 7); ctx.lineTo(x + 13, cy + 6); ctx.stroke(); }
  }
  ctx.restore();
};

// Wordless instruction signs that stand in the stage for good (a lesson's pause is gone, the sign stays).
const drawSigns = (ctx, world, time) => {
  for (const sg of world.signs || []) {
    const x = sg.x, y = sg.y, bob = Math.sin(time * 2.4) * 1.5;
    const painted = sprite('ui/sign-' + sg.kind);
    if (painted) {
      drawSprite(ctx, painted, x, y, 128 / painted.meta.h, 1, 'feet');
      // the player's own key on its corner: the dash's, and (13 Dec 2026, for a laptop without a mouse) the burst's and the shot's
      if (!HINT_MODE.touch && SIGN_KEY[sg.kind]) drawSignKey(ctx, x + 34, y - 74, time, SIGN_KEY[sg.kind]);
      if (sg.kind === 'charge') drawChargeTag(ctx, x - 46, y - 36, time); // the HOLD: the hero's own charge ring filling, hung on its corner
      continue;
    }
    if (sg.kind === 'climb') { drawClimbSign(ctx, x, y, time); continue; }
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // post
    ctx.fillStyle = INK_LINE; ctx.fillRect(x - 7, y - 58, 14, 58);
    ctx.fillStyle = '#5a6384'; ctx.fillRect(x - 4, y - 56, 8, 54);
    // board
    const bw = 84, bh = 66, bx = x - bw / 2, by = y - 62 - bh;
    ctx.fillStyle = INK_LINE; roundRect(ctx, bx - 4, by - 4 + bob, bw + 8, bh + 8, 11); ctx.fill();
    ctx.fillStyle = '#e8dcc0'; roundRect(ctx, bx, by + bob, bw, bh, 8); ctx.fill();
    ctx.fillStyle = '#26304a'; roundRect(ctx, bx + 4, by + 4 + bob, bw - 8, bh - 8, 6); ctx.fill();
    if (sg.kind === 'double') {
      // a little ball hops, and hops AGAIN in the air: two arcs, two taps (dots), a landing tick
      const cx = x, cy = by + bob;
      ctx.strokeStyle = INK_LINE; ctx.lineWidth = 7;
      const path = () => { ctx.beginPath(); ctx.moveTo(cx - 24, cy + 52); ctx.quadraticCurveTo(cx - 20, cy + 26, cx - 4, cy + 30); ctx.quadraticCurveTo(cx + 6, cy + 8, cx + 22, cy + 14); };
      path(); ctx.stroke();
      ctx.strokeStyle = '#ffd23a'; ctx.lineWidth = 3.4; path(); ctx.stroke();
      // arrow head
      ctx.fillStyle = INK_LINE; ctx.beginPath(); ctx.moveTo(cx + 30, cy + 13); ctx.lineTo(cx + 18, cy + 5); ctx.lineTo(cx + 18, cy + 23); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.moveTo(cx + 26, cy + 13); ctx.lineTo(cx + 19, cy + 8); ctx.lineTo(cx + 19, cy + 18); ctx.closePath(); ctx.fill();
      // the two press dots
      for (const [dx, dy] of [[-24, 52], [-4, 30]]) { ctx.fillStyle = INK_LINE; ctx.beginPath(); ctx.arc(cx + dx, cy + dy, 8, 0, TAU); ctx.fill(); ctx.fillStyle = '#fffdf2'; ctx.beginPath(); ctx.arc(cx + dx, cy + dy, 5, 0, TAU); ctx.fill(); }
    }
    if (sg.kind === 'dash') drawDashSignFace(ctx, x, by + bob, bw, bh, time);
    if (sg.kind === 'burst') drawBurstSignFace(ctx, x, by + bob, bw, bh, time);
    if (sg.kind === 'charge') drawChargeSignFace(ctx, x, by + bob, bw, bh, time);
    if (sg.kind === 'volt') drawVoltSignFace(ctx, x, by + bob, bw, bh, time);
    if (!HINT_MODE.touch && SIGN_KEY[sg.kind] && sg.kind !== 'dash') drawSignKey(ctx, x + bw / 2 - 5, by + bob + bh - 3, time, SIGN_KEY[sg.kind]); // (the dash's face draws its own)
    ctx.restore();
  }
};

/** THE VOLT FLOOR'S SIGN (secondAct.js, Threshold): the hero's bar with its half-way line, filled past it, over a gold slab with
 *  the ball standing on it — "charged, the gold floor holds you". The fill sinks under the line now and then and the slab goes to a
 *  dashed ghost with the ball dropping through it. Wordless. */
const drawVoltSignFace = (ctx, x, by, bw, bh, time) => {
  const u = (time % 4) / 4, low = u > 0.62 && u < 0.92, fill = low ? 0.32 : 0.82;
  const bx0 = x - bw / 2 + 12, bw0 = bw - 24, barY = by + 12;
  ctx.fillStyle = INK_LINE; roundRect(ctx, bx0 - 3, barY - 3, bw0 + 6, 16, 6); ctx.fill();
  ctx.fillStyle = '#1a1830'; roundRect(ctx, bx0, barY, bw0, 10, 4); ctx.fill();
  ctx.fillStyle = low ? '#ff7a4c' : '#ffd23a'; roundRect(ctx, bx0, barY, Math.max(6, bw0 * fill), 10, 4); ctx.fill();
  ctx.fillStyle = '#fffdf2'; ctx.fillRect(x - 1.5, barY - 6, 3, 22); // the half-way line
  const sy = by + bh - 20, sw = bw - 34;
  if (!low) {
    ctx.fillStyle = INK_LINE; ctx.fillRect(x - sw / 2 - 2, sy - 2, sw + 4, 10);
    ctx.fillStyle = '#ffd23a'; ctx.fillRect(x - sw / 2, sy, sw, 6);
    ctx.fillStyle = 'rgba(255,240,170,0.8)'; for (let i = 0; i < 4; i++) ctx.fillRect(x - sw / 2 + 4 + i * (sw / 4), sy + 2, sw / 8, 2);
  } else {
    ctx.strokeStyle = '#ffd23a'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.strokeRect(x - sw / 2, sy, sw, 6); ctx.setLineDash([]);
  }
  const ballY = low ? sy - 8 + Math.min(1, (u - 0.62) / 0.3) * 22 : sy - 9;
  ctx.fillStyle = INK_LINE; ctx.beginPath(); ctx.arc(x, ballY, 9, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.arc(x, ballY, 6.5, 0, TAU); ctx.fill();
};

/** The painted charge sign says WHAT (a charged ball, the thick beam, armor breaking); this tag on its corner says HOW: the shot
 *  button's icon in a dark socket with the hero's own six-cell charge ring filling round it, full, and again (CHARGE_HINT's clock —
 *  the same picture as the hint at a guardian, at half its size). Wordless. */
const drawChargeTag = (ctx, x, y, time) => {
  const ic = sprite('ui/ctl-beam'), k = chargeLoop(time), r = 22;
  ctx.save();
  ctx.fillStyle = INK_LINE; ctx.beginPath(); ctx.arc(x, y, r * 0.82 + 3, 0, TAU); ctx.fill();
  ctx.fillStyle = '#1a1830'; ctx.beginPath(); ctx.arc(x, y, r * 0.82, 0, TAU); ctx.fill();
  drawChargeGauge(ctx, x, y, r, k, time);
  if (ic) { const hh = 24 * (k >= 1 ? 1.08 : 0.92 + 0.08 * k), ww = hh * ic.meta.w / ic.meta.h; ctx.drawImage(ic.img, x - ww / 2, y - hh / 2, ww, hh); }
  ctx.restore();
};

/** The charge sign's face while its painting is not loaded (firstHour.js: before Generator Yard's armored turret): the shot's own
 *  button, a ring that fills round it while it is HELD, and the thick beam that leaves it when the ring is full. Hold, then let go. */
const drawChargeSignFace = (ctx, x, by, bw, bh, time) => {
  const ic = sprite('ui/ctl-beam'), ph = (time * 0.55) % 1, cy = by + bh / 2, cx = x - 18, fill = Math.min(1, ph / 0.62), fire = ph > 0.66;
  if (ic) { const h = 34, w = h * ic.meta.w / ic.meta.h; ctx.drawImage(ic.img, cx - w / 2, cy - h / 2, w, h); }
  else { ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.arc(cx, cy, 10, 0, TAU); ctx.fill(); }
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(232,220,192,0.28)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, cy, 22, 0, TAU); ctx.stroke();
  ctx.strokeStyle = fire ? '#fffdf2' : '#ffd23a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, cy, 22, -Math.PI / 2, -Math.PI / 2 + TAU * fill); ctx.stroke();
  if (fire) { // the charged beam, out to the board's edge
    const a = 1 - (ph - 0.66) / 0.34;
    ctx.strokeStyle = `rgba(95,240,224,${a})`; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(cx + 26, cy); ctx.lineTo(x + bw / 2 - 10, cy); ctx.stroke();
    ctx.strokeStyle = `rgba(255,253,242,${a})`; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(cx + 26, cy); ctx.lineTo(x + bw / 2 - 10, cy); ctx.stroke();
  }
};

/** The burst sign's face (owner, 5 Dec 2026: at a switch only a burst reaches): the burst button's painted icon on the left, and a
 *  switch behind a wall on the right, lit by a ring that passes through the wall in time with the icon's pulse. */
const drawBurstSignFace = (ctx, x, by, bw, bh, time) => {
  const ic = sprite('ui/ctl-burst'), ph = (time * 0.8) % 1, cy = by + bh / 2;
  if (ic) { const h = 40, w = h * ic.meta.w / ic.meta.h; ctx.drawImage(ic.img, x - 36 - w / 2 + 10, cy - h / 2, w, h); }
  else { ctx.fillStyle = '#5ff0e0'; ctx.beginPath(); ctx.arc(x - 18, cy, 10, 0, TAU); ctx.fill(); }
  // the wall
  ctx.fillStyle = '#8a7a64'; ctx.fillRect(x + 4, cy - 20, 7, 40);
  // the ring, through the wall
  ctx.strokeStyle = `rgba(95,240,224,${1 - ph})`; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x - 18, cy, 8 + ph * 40, -0.9, 0.9); ctx.stroke();
  // the switch: lit once the ring has passed it
  const lit = ph > 0.55;
  ctx.fillStyle = INK_LINE; roundRect(ctx, x + 16, cy - 11, 18, 22, 4); ctx.fill();
  ctx.fillStyle = lit ? '#7dff8a' : '#e8562a'; roundRect(ctx, x + 19, cy - 8, 12, 16, 3); ctx.fill();
};

/** The dash sign's face (roadmap #13: before the charged field, a reminder that outlasts the lesson): the dash button's own
 *  painted icon, and on a keyboard the player's dash key as a keycap on the board's corner. */
const drawDashSignFace = (ctx, x, by, bw, bh, time) => {
  const ic = sprite('ui/ctl-dash'), pulse = 0.5 + 0.5 * Math.sin(time * 4);
  if (ic) { const h = 52 * (0.94 + 0.08 * pulse), w = h * ic.meta.w / ic.meta.h; ctx.drawImage(ic.img, x - w / 2, by + bh / 2 - h / 2, w, h); }
  else { // the line drawing while the icon is not loaded: a ball and its streak
    ctx.fillStyle = '#ffd23a'; ctx.fillRect(x - 28, by + bh / 2 - 4, 30, 8);
    ctx.beginPath(); ctx.arc(x + 12, by + bh / 2, 11, 0, TAU); ctx.fill();
  }
  if (!HINT_MODE.touch) drawSignKey(ctx, x + bw / 2 - 5, by + bh - 3, time, 'dash');
};
/** The skill a post sign teaches, for the key on its corner. */
const SIGN_KEY = { dash: 'dash', burst: 'radial', charge: 'beam' };
/** A skill's key as a keycap (the player's own: rebinding and keyboard layout included), centred on (cx, cy). */
const drawSignKey = (ctx, cx, cy, time, skill) => {
  const key = String(HINT_MODE.keys[skill] || { dash: 'R', radial: 'Shift', beam: 'E' }[skill]), pulse = 0.5 + 0.5 * Math.sin(time * 4);
  ctx.save(); ctx.font = `bold 20px ${CANVAS_FONT.stack}`;
  // (a word — "Shift" — grows to the right, off the sign's face: its left edge stays where a letter's cap begins)
  const kw = Math.max(34, ctx.measureText(key).width + 18), kx = cx - 17, ky = cy - 17;
  roundRect(ctx, kx, ky + 4, kw, 34, 7); ctx.fillStyle = INK_LINE; ctx.fill();
  roundRect(ctx, kx, ky, kw, 34, 7); ctx.fillStyle = pulse > 0.6 ? '#ffd23a' : '#fffdf2'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK_LINE; ctx.stroke();
  ctx.fillStyle = INK_LINE; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(key, kx + kw / 2, ky + 18);
  ctx.restore();
};

/** The first boss's hint (roadmap #13: players did not see that a FULL charge is the way to beat it): the shot button's icon
 *  hangs in the air in a dark socket while a charge ring fills round it, flashes full, and starts again. Wordless. */
export const CHARGE_HINT = { fill: 1.3, hold: 0.8 };
/** The bouncing hint's hop: a 0.9 s beat, up 26 for the first 60 % of it (a parabola), then a squash on landing. */
export const chargeHop = (t) => {
  const u = (t % 0.9) / 0.9;
  if (u < 0.6) { const k = u / 0.6; return { lift: 26 * 4 * k * (1 - k), sx: 0.96, sy: 1.05 }; }
  const k = (u - 0.6) / 0.4, sq = Math.sin(k * Math.PI) * (1 - k);
  return { lift: 0, sx: 1 + 0.16 * sq, sy: 1 - 0.14 * sq };
};
const drawChargeHints = (ctx, world, time) => {
  if (!world.chargeHints?.length) return;
  const ic = sprite('ui/ctl-beam'), per = CHARGE_HINT.fill + CHARGE_HINT.hold;
  for (const h of world.chargeHints) {
    // a hint tied to a gate (Spark's guardian) is gone once the gate is open; the Storm Flutter's shows only while it rests
    if (h.hidden || (h.bounce && !h.always && !world.exitLocked)) continue; // (always: the venting Gunner's, in an arena with no gate)
    const t = (time + h.x * 0.001) % per, k = Math.min(1, t / CHARGE_HINT.fill), full = t >= CHARGE_HINT.fill;
    // THE ATTENTION BOUNCE (owner, 5 Dec 2026, Spark's guardian): a hop every beat, squashed as it lands — the eye catches a jump
    const hop = h.bounce ? chargeHop(time + h.x * 0.001) : null;
    // (flared: Spark's guardian stepped up to the ball, game.js _rollGuardian — bigger, haloed, for a few seconds)
    const fl = h.flareT > 0 ? Math.min(1, h.flareT / 0.6) : 0;
    const bob = hop ? -hop.lift : Math.sin(time * 1.8 + h.x) * 5, x = h.x, y = h.y + bob, r = 34 * (1 + 0.4 * fl);
    ctx.save();
    if (fl > 0) {
      const g = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 2.2);
      g.addColorStop(0, `rgba(160,240,255,${0.55 * fl})`); g.addColorStop(1, 'rgba(160,240,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 2.2, 0, TAU); ctx.fill();
    }
    if (hop) { ctx.translate(x, y + r); ctx.scale(hop.sx, hop.sy); ctx.translate(-x, -y - r); }
    ctx.globalAlpha = 0.9; ctx.fillStyle = 'rgba(14,12,26,0.78)'; ctx.beginPath(); ctx.arc(x, y, r * 0.82, 0, TAU); ctx.fill();
    // THE HERO'S OWN CHARGE RING (owner, 5 Dec 2026: "replicate the player character's 6-pocket charge indicator, light-blue on full,
    // for the helper icons too"): the six cells fill one by one, sparks spiral in, and at full the cells go hot teal under the crown
    // — exactly what the player sees round the ball while holding the shot
    ctx.globalAlpha = 1;
    drawChargeGauge(ctx, x, y, r, full ? 1 : k, time);
    if (ic) { const s = (full ? 1.08 : 0.92 + 0.08 * k) * (1 + 0.4 * fl), hh = 40 * s, ww = hh * ic.meta.w / ic.meta.h; ctx.globalAlpha = 1; ctx.drawImage(ic.img, x - ww / 2, y - hh / 2, ww, hh); }
    ctx.restore();
  }
};

const drawScorches = (ctx, juice) => {
  if (!juice.scorches.length) return;
  ctx.save();
  const mark = INK && sprite('fx/scorch');
  for (const s of juice.scorches) {
    const a = clamp(s.life / s.maxLife, 0, 1);
    if (mark) { // the painted burn on the wall (hero-fx), each turned its own way; the hot glow below fades off it first
      ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.translate(s.x, s.y); ctx.rotate(hash1((s.x | 0) * 7 + (s.y | 0)) * TAU);
      const d = s.r * 1.5; ctx.drawImage(mark.img, -d / 2, -d / 2, d, d); ctx.restore();
    }
    const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r);
    g.addColorStop(0, `rgba(255,240,200,${0.7 * a * a})`); g.addColorStop(0.4, `rgba(255,140,60,${0.35 * a})`); g.addColorStop(1, 'rgba(40,20,10,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill();
  }
  ctx.restore();
};

// ── Cut-out rigs: enemies as painted PARTS that the code animates ────────────
// A painted pose per frame repaints the robot every frame (ANIMATE.md). A rig
// paints every part ONCE (rig-a / rig-b sheets) and moves the parts: legs swing
// from their hip bolt, a gun turns on its pivot and kicks back when it fires, a
// rotor spins, a drill revs. Every frame is the same robot, and every state
// (idle, walk, wind-up, attack, recoil, hit) is motion, not a new drawing.
// Each rig draws in a local frame: origin at the enemy's feet centre, facing
// right, in world units; the caller mirrors it to the enemy's facing.
// pivot: where the part turns, as fractions of its drawing (0..1).
const PART_PIVOT = {
  'walker-leg': [0.5, 0.1], 'charger-leg': [0.5, 0.12], 'guard-leg': [0.5, 0.08], 'guard-arm': [0.5, 0.1],
  'turret-gun': [0.22, 0.58], 'tank-turret': [0.3, 0.62], 'drone-rotor': [0.5, 0.5], 'charger-drill': [0.08, 0.5],
  'gunner-cannon': [0.12, 0.5], 'diver-wing': [0.87, 0.81], 'warden-pincer': [0.12, 0.8], 'overlord-arm': [0.5, 0.1], 'beetle-wing': [0.1, 0.93], 'booster-flame': [0.5, 0.06], 'mech-arm': [0.08, 0.47], 'mech-leg': [0.28, 0.15],
  'bomber-prop': [0.5, 0.55], 'swarm-wing': [0.72, 0.86], 'chick-wing': [0.86, 0.8], 'brute-arm': [0.45, 0.1], 'brute-leg': [0.4, 0.14]
};
let RIG_FLASH = 0;
/** Draw part `key` with its pivot at (x, y), `h` world units tall, turned by `rot`; false if not painted. */
// the far limb is the same drawing in shade: baked once per part (no per-frame canvas filter)
const SHADED = new Map();
onCanvasReset(() => SHADED.clear());
const shaded = (e) => {
  let c = SHADED.get(e);
  if (c === undefined) {
    try {
      c = document.createElement('canvas'); c.width = e.img.naturalWidth; c.height = e.img.naturalHeight;
      const x = c.getContext('2d'); x.drawImage(e.img, 0, 0);
      x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(14,16,30,0.42)'; x.fillRect(0, 0, c.width, c.height);
    } catch { c = null; }
    SHADED.set(e, c);
  }
  return c || e.img;
};
/** How far the tank's painted hull sinks below its box's floor, as a share of the hull's height (see RIGS.tank). */
export const TANK_SINK = 0.1;
const part = (ctx, key, x, y, h, rot = 0, sx = 1, sy = 1, dark = false) => {
  const e = sprite('rig/' + key); if (!e) return false;
  const [px, py] = PART_PIVOT[key] || [0.5, 0.5];
  const w = e.meta.w * (h / e.meta.h);
  ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
  ctx.drawImage(dark ? shaded(e) : e.img, -px * w, -py * h, w, h);
  if (RIG_FLASH > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, RIG_FLASH); ctx.drawImage(e.img, -px * w, -py * h, w, h); }
  ctx.restore();
  return true;
};
const has = (...keys) => keys.every((k) => sprite('rig/' + k));
/** The width of part `key` drawn `h` tall (for placing things at its far end). */
const partW = (key, h) => { const e = sprite('rig/' + key); return e ? e.meta.w * (h / e.meta.h) : h; };
// an ink muzzle flash: a jagged sulfur star with a black contour, for a few frames after a shot
const muzzleStar = (ctx, x, y, r, rot) => {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  for (const [col, k] of [[INK_LINE, 1.25], ['#ffd23a', 1], ['#fffdf2', 0.5]]) {
    ctx.fillStyle = col; ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, rr = (i % 2 ? 0.42 : i === 0 ? 1.5 : 1) * r * k; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
};
// an ink hover jet: a little flame tongue under a hovering foot
const jetFlame = (ctx, x, y, len, time, k) => {
  const f = len * (0.8 + 0.25 * Math.sin(time * 40 + k));
  ctx.fillStyle = INK_LINE; ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x, y + f + 3); ctx.lineTo(x + 6, y); ctx.fill();
  ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.lineTo(x, y + f); ctx.lineTo(x + 4, y); ctx.fill();
  ctx.fillStyle = '#fffdf2'; ctx.beginPath(); ctx.moveTo(x - 2, y); ctx.lineTo(x, y + f * 0.5); ctx.lineTo(x + 2, y); ctx.fill();
};

const RIGS = {
  // the bomber: a bobbing blimp under a spinning propeller; it dips its nose as a bomb leaves the hatch
  bomber: {
    parts: ['bomber-body', 'bomber-prop'],
    draw(ctx, e, time) {
      const H = e.h, bodyH = H * 1.45, kick = (e.recoil || 0) * 0.12;
      ctx.save(); ctx.translate(0, -H / 2 + Math.sin(time * 3 + e.phase) * 2); ctx.rotate(kick);
      part(ctx, 'bomber-prop', 0, -bodyH * 0.52, H * 0.34, 0, Math.cos(time * 34 + e.phase), 1);
      part(ctx, 'bomber-body', 0, 0, bodyH);
      ctx.restore();
    }
  },
  // the swarm: six robot gnats milling inside its box, wings a blur; a tighter, angrier knot while it bites
  swarm: {
    parts: ['swarm-bug', 'swarm-wing'],
    draw(ctx, e, time) {
      const H = e.h, size = H * 0.46, wild = e.awake ? 1 : 0.4;
      for (let i = 0; i < 6; i++) {
        const a = time * (2.2 + i * 0.31) * wild + i * 1.9, r = H * (0.35 + 0.28 * Math.sin(time * 1.7 + i * 2.3));
        const x = Math.cos(a) * r * 1.25, y = -H / 2 + Math.sin(a * 1.4) * r * 0.8;
        const flap = Math.sin(time * 55 + i * 2) * 0.7;
        part(ctx, 'swarm-wing', x - size * 0.05, y - size * 0.25, size * 0.8, -0.5 + flap, 1, 1, true);
        part(ctx, 'swarm-bug', x, y, size);
        part(ctx, 'swarm-wing', x + size * 0.12, y - size * 0.25, size * 0.8, -0.15 - flap);
      }
    }
  },
  // the Diver's chick: a plump ball of a bird, flapping hard to keep up
  chick: {
    parts: ['chick-body', 'chick-wing'],
    draw(ctx, e, time) {
      const H = e.h, flap = Math.sin(time * 28 + e.phase) * 0.8;
      ctx.save(); ctx.translate(0, -H / 2 + Math.sin(time * 9 + e.phase) * 2);
      part(ctx, 'chick-wing', -H * 0.02, -H * 0.1, H * 0.75, flap - 0.2, 1, 1, true);
      part(ctx, 'chick-body', 0, 0, H * 1.25);
      part(ctx, 'chick-wing', -H * 0.12, 0, H * 0.8, flap);
      ctx.restore();
    }
  },
  // the foreman: stomps on two thick legs, raises both claws overhead before a pound, leaves one in the floor after it
  brute: {
    parts: ['brute-body', 'brute-arm', 'brute-leg'],
    draw(ctx, e, time) {
      const H = e.h, legH = H * 0.36, bodyH = H * 0.82, armH = H * 0.72;
      const walking = e.state === 'walk' && Math.abs(e.vx || 0) > 8;
      e.stride = (e.stride || 0) + Math.abs(e.x - (e._sx ?? e.x)) / (H * 0.22); e._sx = e.x;
      const swing = walking ? Math.sin(e.stride) * 0.4 : 0;
      const hipY = -legH * 0.86 * Math.cos(swing);
      const shake = e.state === 'raise' || e.state === 'aim' ? (Math.random() - 0.5) * 3 : 0;
      const top = hipY - bodyH * 0.86;
      const lean = e.state === 'rush' ? 0.22 : e.state === 'aim' ? -0.1 : 0;
      // arm angle: hanging, thrown up and forward, driven into the floor
      const up = e.state === 'raise' ? Math.min(1, 1 - (e.windup || 0) / 0.7 + 0.35) : 0;
      const arm = e.state === 'raise' ? -2.5 * up : e.state === 'stuck' ? -0.55 : e.state === 'rush' ? -1.3 : walking ? -swing * 0.6 : Math.sin(time * 2) * 0.08;
      part(ctx, 'brute-leg', -H * 0.12, hipY, legH, -swing, 1, 1, true);
      part(ctx, 'brute-arm', H * 0.34 + shake, top + bodyH * 0.34, armH, arm * 0.9, 1, 1, true);
      part(ctx, 'brute-leg', H * 0.12, hipY, legH, swing);
      ctx.save(); ctx.translate(shake, top + bodyH / 2); ctx.rotate(lean);
      part(ctx, 'brute-body', 0, 0, bodyH);
      ctx.restore();
      part(ctx, 'brute-arm', -H * 0.3 + shake, top + bodyH * 0.46, armH, arm + 0.12);
    }
  },
  // the walker: two legs swing from the hip on a stride clock driven by DISTANCE
  // (feet never skate), the body bobs on each step; standing still it breathes
  patrol: {
    parts: ['walker-body', 'walker-leg'],
    draw(ctx, e, time) {
      const H = e.h, legH = H * 0.62, bodyH = H * 1.0;
      const moving = Math.abs(e.vx || 0) > 8;
      e.stride = (e.stride || 0) + Math.abs(e.x - (e._sx ?? e.x)) / (H * 0.42); e._sx = e.x; // the stride clock runs on distance
      const s = e.stride, swing = moving ? Math.sin(s) * 0.55 : 0;
      // the hip rides exactly as high as the swung legs reach down: the feet are ON the floor in every frame of the
      // stride (a fixed hip lifted them off it); the body bobs for free (highest when the legs are straight)
      const hipY = -legH * 0.9 * Math.cos(swing);
      const breath = moving ? 0 : Math.sin(time * 3 + e.phase) * H * 0.02; // breathing moves the body, never the feet
      part(ctx, 'walker-leg', -H * 0.08, hipY, legH, -swing, 1, 1, true); // the far leg, in shade
      part(ctx, 'walker-body', 0, hipY - bodyH * 0.42 + breath, bodyH, moving ? 0.04 * Math.sin(s * 2) : 0);
      part(ctx, 'walker-leg', H * 0.08, hipY, legH, swing);
    }
  },
  // the turret: the gun tracks the player on its pivot, glows and trembles in the
  // last 0.4 s before a shot, kicks back along the barrel when it fires
  shooter: {
    parts: ['turret-base', 'turret-gun'],
    draw(ctx, e, time, player, face) {
      const H = e.h, baseH = H * 0.55, gunH = H * 0.42;
      const pivY = -baseH * 0.92;
      part(ctx, 'turret-base', 0, -baseH / 2, baseH);
      const a = e.aim ?? 0;
      // aim in the mirrored local frame, kept to a believable arc
      let la = face > 0 ? a : Math.PI - a; la = Math.atan2(Math.sin(la), Math.cos(la)); la = clamp(la, -1.35, 0.55);
      const tele = (e.shootT || 9) < 0.4 ? 1 - e.shootT / 0.4 : (e.burst > 0 ? 1 : 0);
      const kick = (e.recoil || 0) * H * 0.18;
      const shake = tele > 0 ? (Math.random() - 0.5) * tele * 2.5 : 0;
      const gx = -Math.cos(la) * kick, gy = -Math.sin(la) * kick + pivY + shake;
      part(ctx, 'turret-gun', gx, gy, gunH, la);
      const L = partW('turret-gun', gunH) * 0.82;
      const mx = gx + Math.cos(la) * L, my = gy + Math.sin(la) * L;
      if (tele > 0) { // the muzzle heats up: the telegraph, read in the gun itself
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(255,140,60,${0.25 + 0.6 * tele})`; ctx.beginPath(); ctx.arc(mx, my, 4 + tele * 7, 0, TAU); ctx.fill();
        ctx.restore();
      }
      if ((e.recoil || 0) > 0.6) muzzleStar(ctx, mx + Math.cos(la) * 8, my + Math.sin(la) * 8, 11 * e.recoil, la);
    }
  },
  // the drone: two blades spin (a foreshortened sweep), the body leans into its drift
  float: {
    parts: ['drone-body', 'drone-rotor'],
    draw(ctx, e, time) {
      const H = e.h, bodyH = H * 1.15, rotH = H * 0.2;
      const lean = clamp((e.vx || 0) / 260, -1, 1) * 0.22;
      ctx.save(); ctx.translate(0, -H / 2); ctx.rotate(lean);
      part(ctx, 'drone-body', 0, 0, bodyH);
      const ry = -bodyH * 0.52;
      part(ctx, 'drone-rotor', 0, ry, rotH, 0, Math.cos(time * 38 + e.phase), 1);
      part(ctx, 'drone-rotor', 0, ry, rotH, 0, Math.sin(time * 38 + e.phase), 1);
      ctx.restore();
    }
  },
  // the tank: the engine rumbles, the turret tracks the player, fires and rocks the hull
  tank: {
    parts: ['tank-hull', 'tank-turret'],
    draw(ctx, e, time, player, face) {
      const H = e.h, hullH = H * 0.82, turH = H * 0.5;
      const rumble = Math.sin(time * 50 + e.phase) * 0.6;
      const rock = -(e.recoil || 0) * 0.06;
      // the painting is a 3/4 view: its treads end 5–18 % above the picture's bottom (only the middle road wheel reaches it), so
      // a hull stood on its box's floor hovered (owner, 3 Dec 2026). It sinks by TANK_SINK: the treads bear on the ground.
      ctx.save(); ctx.translate(0, rumble + hullH * TANK_SINK); ctx.rotate(rock);
      part(ctx, 'tank-hull', 0, -hullH / 2, hullH);
      let la = 0;
      if (player) { const dx = (player.cx - (e.x + e.w / 2)) * face, dy = player.cy - (e.y + e.h * 0.25); la = clamp(Math.atan2(dy, Math.abs(dx)) - 0.5, -0.9, 0.1); } // it lobs: the barrel rides high
      const kick = (e.recoil || 0) * H * 0.12;
      part(ctx, 'tank-turret', -kick, -hullH * 0.88, turH, la);
      if ((e.recoil || 0) > 0.6) { const L = partW('tank-turret', turH) * 0.72; muzzleStar(ctx, Math.cos(la) * L - kick, -hullH * 0.88 + Math.sin(la) * L, 16 * e.recoil, la); }
      ctx.restore();
    }
  },
  // the charger: scuttles on two legs, crouches and revs its drill in the wind-up, then rushes
  charger: {
    parts: ['charger-body', 'charger-leg', 'charger-drill'],
    draw(ctx, e, time) {
      const H = e.h, bodyH = H * 1.05, legH = H * 0.5;
      const winding = (e.windup || 0) > 0, rushing = !!e.rushing;
      const moving = Math.abs(e.vx || 0) > 8;
      e.stride = (e.stride || 0) + Math.abs(e.x - (e._sx ?? e.x)) / (H * 0.3); e._sx = e.x;
      const s = e.stride, swing = moving ? Math.sin(s) * 0.7 : 0;
      const crouch = winding ? H * 0.14 : 0;
      const shake = winding ? (Math.random() - 0.5) * 2.5 : 0;
      const hipY = -legH * 0.88 * Math.cos(swing) + crouch * 0.4; // feet stay on the floor through the stride
      part(ctx, 'charger-leg', -H * 0.1, hipY, legH, -swing, 1, 1, true);
      const by = hipY - bodyH * 0.38 - (moving ? Math.abs(Math.cos(s)) * H * 0.05 : 0);
      const tilt = rushing ? 0.12 : winding ? -0.08 : 0;
      ctx.save(); ctx.translate(shake, by); ctx.rotate(tilt);
      // the drill: a fast flicker of scale reads as spin; it revs in the wind-up and the rush
      const rev = winding || rushing ? 1 : 0.25;
      part(ctx, 'charger-drill', bodyH * 0.42, bodyH * 0.06, bodyH * 0.42, 0, 1, 1 - rev * 0.12 * Math.abs(Math.sin(time * 70)));
      part(ctx, 'charger-body', 0, 0, bodyH);
      if (winding || rushing) { // sparks off the drill tip: found from the drill's own picture (its pivot is at 8 % of its width), in the tilted frame it is drawn in
        const dh = bodyH * 0.42, tipX = bodyH * 0.42 + 0.92 * partW('charger-drill', dh), tipY = bodyH * 0.06;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        zapArc(ctx, tipX - 4, tipY, tipX + 36, tipY + Math.sin(time * 31 + e.phase) * 16, time, (e.x | 0) % 97 + 5, { amp: 7, w: 1.3, col: RC.arc, core: '#fff8dc', alpha: 0.95, seg: 5, thin: true });
        ctx.restore();
      }
      ctx.restore();
      part(ctx, 'charger-leg', H * 0.12, hipY, legH, swing);
    }
  },
  // the guard: a hovering heavy on jets, legs dangling, the arm swaying, its shield in front
  shielded: {
    parts: ['guard-body', 'guard-arm', 'guard-leg'],
    draw(ctx, e, time) {
      const H = e.h, bodyH = H * 1.0, limbH = H * 0.6;
      const sway = Math.sin(time * 2.2 + e.phase) * 0.18;
      if (e.grounded) { // set down on a floor: it WALKS — both feet on the ground, a stride from how far it moved, no jets
        e.stride = (e.stride || 0) + Math.abs(e.x - (e._sx ?? e.x)) / (H * 0.28); e._sx = e.x;
        const swing = Math.abs(e.vx || 0) > 6 ? Math.sin(e.stride) * 0.45 : 0;
        const hipY = -limbH * 0.92 * Math.cos(swing);
        const by = hipY - Math.abs(Math.cos(e.stride)) * H * 0.03 * (swing ? 1 : 0);
        part(ctx, 'guard-leg', -H * 0.1, hipY, limbH, -swing, 1, 1, true); part(ctx, 'guard-arm', -H * 0.12, by - bodyH * 0.62, limbH, 0.15 - sway * 0.5, 1, 1, true);
        part(ctx, 'guard-leg', H * 0.12, hipY, limbH, swing);
        part(ctx, 'guard-body', 0, by - bodyH * 0.42, bodyH);
        part(ctx, 'guard-arm', H * 0.16, by - bodyH * 0.62, limbH, -0.35 + sway * 0.5);
        guardTop(ctx, e, H, by, bodyH, time);
        return;
      }
      const hipY = -limbH * 0.95;
      jetFlame(ctx, -H * 0.1, -limbH * 0.06, H * 0.35, time, 1);
      jetFlame(ctx, H * 0.14, -limbH * 0.06, H * 0.35, time, 2);
      part(ctx, 'guard-leg', -H * 0.1, hipY, limbH, 0.1 + sway * 0.4, 1, 1, true); part(ctx, 'guard-arm', -H * 0.12, hipY - bodyH * 0.62, limbH, 0.15 - sway, 1, 1, true);
      part(ctx, 'guard-leg', H * 0.12, hipY, limbH, -0.05 - sway * 0.4);
      part(ctx, 'guard-body', 0, hipY - bodyH * 0.42, bodyH);
      part(ctx, 'guard-arm', H * 0.16, hipY - bodyH * 0.62, limbH, -0.35 + sway);
      guardTop(ctx, e, H, hipY, bodyH, time);
    }
  }
};

/** Over the guard: its bubble while it holds, else its eyes blink yellow and red (the painting's pupils, rig/guard-body 225 x 256). */
const guardTop = (ctx, e, H, hipY, bodyH, time) => {
  if (e.shield) { const bs = sprite('enemy/bubble'); if (bs) { ctx.globalAlpha = 0.8; drawSprite(ctx, bs, H * 0.25, hipY - bodyH * 0.25, (H * 1.5) / bs.meta.h); ctx.globalAlpha = 1; } return; }
  const by = hipY - bodyH * 0.42, bw = partW('guard-body', bodyH);
  for (const [fx, fy] of GUARD_EYES) guardBlink(ctx, (fx - 0.5) * bw, by + (fy - 0.5) * bodyH, bodyH * 0.05, time, e.phase);
};

/** Where the painted guard's pupils sit, as fractions of its body painting (it faces right). */
const GUARD_EYES = [[0.615, 0.385], [0.745, 0.41]];
/**
 * A guard whose bubble is popped blinks: yellow, then red, a few times a second, with a soft glow (owner, 3 Dec 2026: the little
 * pilot left behind must read as a foe). Exported for the test that pins its colours.
 */
export const GUARD_BLINK = ['#ffd23a', '#ff3b2a'];
export const guardBlinkColour = (time, phase = 0) => GUARD_BLINK[Math.floor((time + phase) * 6) & 1];
const guardBlink = (ctx, x, y, r, time, phase) => {
  const col = guardBlinkColour(time, phase), pulse = 0.75 + 0.25 * Math.sin((time + phase) * 37.7);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.45 * pulse; ctx.fillStyle = col;
  ctx.beginPath(); ctx.arc(x, y, r * 1.7, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff8dc'; ctx.beginPath(); ctx.arc(x, y, r * 0.4, 0, TAU); ctx.fill();
  ctx.restore();
};

// an inked health bar over a foe, shown for 2.5 s after it is hit (always on a tough one)
const drawEnemyHp = (ctx, e, time) => {
  if (CLEAN_FEED) return;
  if (e.hp >= e.maxHp) return;
  if (e.maxHp <= 40 && time - (e._hpShownAt ?? -9) > 2.5) return;
  const w = Math.max(36, e.w), x = e.x + e.w / 2 - w / 2, y = e.y - 18, f = clamp(e.hp / e.maxHp, 0, 1);
  ctx.fillStyle = INK_LINE; roundRect(ctx, x - 3, y - 3, w + 6, 11, 4); ctx.fill();
  // the painted bar frame (fx-strips), rounded off by the ink plate under it; the fill sits in its groove
  const fr = INK && sprite('fx/hp-frame');
  if (fr) { // three slices: the painted frame's two ends kept, its riveted middle stretched to the foe's width
    const sw = fr.img.width, sh = fr.img.height, cap = Math.round(sw * 0.03), H = 12, cw = cap * (H / sh), X0 = x - 3, W = w + 6;
    ctx.drawImage(fr.img, 0, 0, cap, sh, X0, y - 3.5, cw, H);
    ctx.drawImage(fr.img, cap, 0, sw - cap * 2, sh, X0 + cw, y - 3.5, W - cw * 2, H);
    ctx.drawImage(fr.img, sw - cap, 0, cap, sh, X0 + W - cw, y - 3.5, cw, H);
    ctx.fillStyle = f > 0.5 ? '#1fb3a6' : f > 0.25 ? '#ffd23a' : '#e8562a'; ctx.fillRect(x + 1, y + 1, (w - 2) * f, 3);
    ctx.fillStyle = 'rgba(255,253,242,0.55)'; ctx.fillRect(x + 1, y + 1, (w - 2) * f, 1);
    return;
  }
  ctx.fillStyle = '#2a3350'; ctx.fillRect(x, y, w, 5);
  ctx.fillStyle = f > 0.5 ? '#1fb3a6' : f > 0.25 ? '#ffd23a' : '#e8562a'; ctx.fillRect(x, y, w * f, 5);
  ctx.fillStyle = 'rgba(255,253,242,0.55)'; ctx.fillRect(x, y, w * f, 1.5);
};

/** Draw enemy `e` as its rig when every part is painted; false = use the fallback. */
const drawRig = (ctx, e, time, player) => {
  const rig = RIGS[e.type === 'skydrone' || (e.type === 'shooter' && e.child) ? 'float' : e.type]; // a boss's flying gun is a drone
  if (!rig || !has(...rig.parts)) return false;
  const cx = e.x + e.w / 2 + (e.nudge || 0);
  const face = e.type === 'shooter' && player ? (player.cx < cx ? -1 : 1) : (e.dir || -1);
  // a hit squashes the whole robot for a beat (and flashes it white)
  const hit = clamp(e.hitFlash * 6, 0, 1);
  ctx.save(); ctx.translate(cx, e.y + e.h); ctx.scale(face * (1 + hit * 0.08), 1 - hit * 0.1);
  RIG_FLASH = e.hitFlash * 3;
  rig.draw(ctx, e, time, player, face);
  RIG_FLASH = 0;
  ctx.restore();
  return true;
};

/** Foes further than this many screen pixels outside the view are not drawn (neither painted nor code-drawn). */
const FOE_MARGIN_PX = 100;
const foeMargin = (view) => FOE_MARGIN_PX / (view?.scale || 1);

/** Is a thing within reach of the view? A generous margin: glows, rigs and health bars hang over their boxes. */
export const inView = (view, x, y, w = 0, h = 0, m = 200) => !view || (x + w > view.camX - m && x < view.camX + view.w + m && y + h > view.camY - m && y < view.camY + view.h + m);

/** Asleep: three Zs drift up off the sleeper, small to big, and fade. Drawn, not written (a Z is the same picture in every
 *  language): the bot playtest's eyes read the nest's bugs as foes, but not as sleeping. */
export const SNOOZE = { n: 3, rate: 0.42, rise: 44, drift: 24, from: 4, grow: 8 };
/** Where sleep mark `i` is in its rise: u (0 just born … 1 gone), its half size, its offset from the sleeper's head, its alpha. */
export const snoozeMark = (time, i) => {
  const u = (((time * SNOOZE.rate + i / SNOOZE.n) % 1) + 1) % 1;
  return { u, s: SNOOZE.from + u * SNOOZE.grow, dx: 8 + u * SNOOZE.drift + Math.sin(u * 6 + i) * 3, dy: -4 - u * SNOOZE.rise, a: clamp(Math.min(1, u * 5) * (1 - u) * 1.8, 0, 1) };
};
const drawSnooze = (ctx, x, y, time) => {
  const art = sprite('fx/snooze-z'); // (painted: the Art Desk's fx-snooze sheet; the inked strokes below only while it loads)
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (let i = 0; i < SNOOZE.n; i++) {
    const { s, dx, dy, a } = snoozeMark(time, i), zx = x + dx, zy = y + dy;
    ctx.globalAlpha = a;
    if (art) { const h = s * 2.6, w = h * art.meta.w / art.meta.h; ctx.drawImage(art.img, zx - w / 2, zy - h / 2, w, h); continue; }
    for (const [c, w] of [[INK_LINE, 5.5], ['#fff3b0', 2.4]]) {
      ctx.strokeStyle = c; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(zx - s, zy - s); ctx.lineTo(zx + s, zy - s); ctx.lineTo(zx - s, zy + s); ctx.lineTo(zx + s, zy + s); ctx.stroke();
    }
  }
  ctx.restore();
};
export const drawEnemies = (ctx, world, time, player, view) => {
  for (const e of world.enemies) {
    if (!e.alive) continue;
    const seen = inView(view, e.x, e.y, e.w, e.h, foeMargin(view));
    const cx = e.x + e.w / 2 + (e.nudge || 0), cy = e.y + e.h / 2;
    // turret aim line: the last 0.4 s before a shot it draws where it will fire (plan B8)
    if (e.type === 'shooter' && player && player.alive && (e.shootT || 9) < 0.4) {
      const k = 1 - e.shootT / 0.4;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255,92,122,${0.15 + 0.55 * k})`; ctx.lineWidth = 1 + k * 1.5; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -time * 120;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(player.cx, player.cy); ctx.stroke();
      ctx.restore();
    }
    if (e.type === 'flutter') { drawFlutter(ctx, e, time, player, seen); continue; } // (its lane and its floor marks reach past its body)
    if (!seen) continue; // its aim line above may still reach into the view
    if (e.dozy) drawSnooze(ctx, cx, e.y, time + e.x * 0.013); // asleep (Generator Yard's nest): it says so
    if (isNewFoe(e.type)) { drawNewFoe(ctx, e, time); drawEnemyHp(ctx, e, time); continue; }
    if (e.type !== 'skydrone' && AIR[e.type]) { drawAirFoe(ctx, e, time); if (e.type !== 'fortress') drawEnemyHp(ctx, e, time); continue; } // the fortress has the boss bar
    if (drawRig(ctx, e, time, player)) { // the animated cut-out rig, when its parts are painted
      drawEnemyHp(ctx, e, time);
      continue;
    }
    // the painted enemy (Storm Ink): a shielded drifter whose shield has popped
    // is drawn without it (the patrol body), so the picture never lies about the shield
    const art = ENEMY_ART[e.type === 'shielded' && !e.shield ? 'patrol' : e.type];
    const es = art && sprite(art[0]);
    if (es) {
      const k = (e.h * art[1]) / es.meta.h;
      const face = e.type === 'shooter' && player ? (player.cx < cx ? -1 : 1) : (e.dir || -1);
      const ax = art[2] === 'feet' ? e.y + e.h : cy;
      drawSprite(ctx, es, cx, ax, k, face, art[2]);
      if (e.hitFlash > 0) flashSprite(ctx, es, cx, ax, k, face, art[2], e.hitFlash * 3);
      if (e.type === 'shielded' && !e.shield) guardBlink(ctx, cx + face * e.w * 0.12, cy - e.h * 0.15, e.h * 0.06, time, e.phase);
      if (e.shield && e.type !== 'shielded') { const bs = sprite('enemy/bubble'); if (bs) { ctx.globalAlpha = 0.85; drawSprite(ctx, bs, cx, cy, (e.w * 1.9) / bs.meta.w); ctx.globalAlpha = 1; } }
      if (e.maxHp > 40 && e.hp < e.maxHp) {
        const w = e.w, frac = e.hp / e.maxHp;
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(e.x, e.y - 14, w, 5);
        ctx.fillStyle = RC.trap; ctx.fillRect(e.x, e.y - 14, w * frac, 5);
      }
      continue;
    }
    ctx.save(); ctx.translate(cx, cy);
    const flash = e.hitFlash > 0;
    ctx.fillStyle = flash ? '#ffffff' : (e.type === 'tank' ? RC.boss : (e.type === 'shooter' ? RC.enemy2 : (e.type === 'shielded' ? '#6a86c8' : RC.enemy)));
    ctx.strokeStyle = RC.enemyEdge; ctx.lineWidth = 2;
    if (e.type === 'float' || e.type === 'shielded') {
      ctx.beginPath(); ctx.moveTo(0, -e.h / 2); ctx.lineTo(e.w / 2, e.h / 2); ctx.lineTo(-e.w / 2, e.h / 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffe0e8'; ctx.fillRect(-5, e.h * 0.05, 10, 4); // visor slit
      if (e.type === 'shielded' && !e.shield) guardBlink(ctx, 0, e.h * 0.07, e.h * 0.07, time, e.phase);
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
  // a shot that bounces off a shield (only a burst pops it): the painted ✗ pops over the foe, so "not with this" reads at a glance
  for (const e of world.enemies) if (e.alive && e.xMark > 0) drawRefusal(ctx, e);
};

const drawRefusal = (ctx, e) => {
  const s = Math.max(56, Math.min(90, Math.max(e.w, e.h) * 1.4));
  const k = Math.min(1, 0.3 + e.xAge * 5), pop = 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2; // ease-out-back
  const a = e.xMark < 0.3 ? e.xMark / 0.3 : 1;
  const cx = e.x + e.w / 2 + (e.nudge || 0), cy = e.y + e.h / 2;
  const spr = sprite('fx/cross');
  ctx.save(); ctx.globalAlpha = a; ctx.translate(cx, cy);
  if (spr) { const w = s * pop, h = (w * spr.meta.h) / spr.meta.w; ctx.drawImage(spr.img, -w / 2, -h / 2, w, h); }
  else { // not painted in yet: the inked cross
    const r = s * 0.3 * pop; ctx.lineCap = 'round';
    for (const [w, col] of [[r * 0.62, INK_LINE], [r * 0.34, '#e8562a']]) { ctx.lineWidth = w; ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(-r, -r); ctx.lineTo(r, r); ctx.moveTo(r, -r); ctx.lineTo(-r, r); ctx.stroke(); }
  }
  ctx.restore();
};


// ── Boss rigs: the same cut-out method at boss scale ─────────────────────────
// Each boss is a painted body plus the part that ATTACKS (the gunner's cannon,
// the diver's wings, the warden's pincer, the overlord's fist), so every attack
// is a visible motion: wind-up, strike, recoil. Damage is drawn ON the body as
// ink cracks (one more per plate lost), never a second painting.
const BOSS_CRACKS = [[[-0.2, -0.3], [-0.05, -0.12], [-0.14, 0.02], [0.02, 0.2]], [[0.22, -0.25], [0.1, -0.08], [0.2, 0.06]], [[-0.3, 0.1], [-0.16, 0.18], [-0.24, 0.3]], [[0.05, -0.35], [0.12, -0.2], [0.02, -0.1]], [[0.28, 0.12], [0.16, 0.22], [0.26, 0.32]], [[-0.08, 0.28], [0.04, 0.36]]];
const drawBossCracks = (ctx, H, lost, time) => {
  ctx.lineJoin = 'miter'; ctx.lineCap = 'round';
  const glow = 0.75 + 0.25 * Math.sin(time * 9);
  for (let i = 0; i < Math.min(lost, BOSS_CRACKS.length); i++) {
    const c = BOSS_CRACKS[i];
    ctx.beginPath(); c.forEach(([x, y], k) => (k ? ctx.lineTo(x * H, y * H) : ctx.moveTo(x * H, y * H)));
    ctx.strokeStyle = INK_LINE; ctx.lineWidth = H * 0.05; ctx.stroke();               // the gouge
    ctx.globalAlpha = glow; ctx.strokeStyle = '#ffb000'; ctx.lineWidth = H * 0.026; ctx.stroke(); // the hot seam
    ctx.strokeStyle = '#fffdf2'; ctx.lineWidth = H * 0.009; ctx.stroke(); ctx.globalAlpha = 1;
    // a chipped hole where the plate broke
    const [mx, my] = c[1];
    ctx.fillStyle = INK_LINE; ctx.beginPath(); ctx.moveTo(mx * H - H * 0.04, my * H); ctx.lineTo(mx * H, my * H - H * 0.035); ctx.lineTo(mx * H + H * 0.045, my * H + H * 0.01); ctx.lineTo(mx * H + H * 0.005, my * H + H * 0.04); ctx.closePath(); ctx.fill();
    // the crack spits sparks
    if (((time * 6 + i * 1.7) % 1) < 0.35) {
      const [ex, ey] = c[c.length - 1];
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      zapArc(ctx, ex * H, ey * H, ex * H + (i % 2 ? 1 : -1) * H * 0.12, ey * H + H * 0.06, time, 950 + i, { amp: 6, w: 1.4, col: RC.arc, core: '#fff8dc', alpha: 0.9, seg: 5, thin: true });
      ctx.restore();
    }
  }
};
// The boss's armor gauge, riding above it: one inked plate per armor point —
// intact plates glow, broken ones are shattered slate; the last one broken flashes
const drawBossGauge = (ctx, b, cx, top, time) => {
  if (CLEAN_FEED) return;
  const n = b.maxArmor, pw = 26, ph = 16, gap = 5, w = n * pw + (n - 1) * gap;
  let x = cx - w / 2;
  const y = top - ph - 10;
  ctx.save();
  ctx.fillStyle = INK_LINE; ctx.globalAlpha = 0.8; roundRect(ctx, x - 8, y - 6, w + 16, ph + 12, 7); ctx.fill(); ctx.globalAlpha = 1;
  for (let i = 0; i < n; i++, x += pw + gap) {
    const intact = i < b.armor;
    const fresh = !intact && i === b.armor && b.hitFlash > 0;
    const wearing = intact && i === b.armor - 1 && (b.bar ?? 1) < 1; // the bar being worn down shows what is left of it
    // the painted pips (world-pieces): an empty slot, the full plate over it (cut to what is left), white for a fresh crack
    const pipE = INK && sprite('prop/pip-empty'), pipF = pipE && sprite('prop/pip-full');
    if (pipF) {
      ctx.drawImage(pipE.img, x - 2, y - 2, pw + 4, ph + 4);
      if (intact) {
        if (wearing) { ctx.save(); ctx.beginPath(); ctx.rect(x - 2, y - 3, (pw + 4) * clamp(b.bar, 0, 1), ph + 6); ctx.clip(); }
        ctx.drawImage(pipF.img, x - 2, y - 2, pw + 4, ph + 4);
        if (wearing) ctx.restore();
      } else if (fresh) flashSprite(ctx, pipF, x + pw / 2, y + ph / 2, (ph + 4) / pipF.meta.h, 1, 'centre', 1);
      continue;
    }
    ctx.beginPath(); ctx.moveTo(x + 4, y); ctx.lineTo(x + pw, y); ctx.lineTo(x + pw - 4, y + ph); ctx.lineTo(x, y + ph); ctx.closePath();
    ctx.fillStyle = fresh ? '#ffffff' : '#2a3350'; ctx.fill();
    if (intact) {
      ctx.save(); ctx.clip();
      ctx.fillStyle = b.shielded ? '#5ff0e0' : '#ffd23a';
      ctx.fillRect(x, y, wearing ? pw * clamp(b.bar, 0, 1) : pw, ph);
      ctx.fillStyle = 'rgba(255,253,242,0.7)'; ctx.fillRect(x + 6, y + 3, (pw - 12) * (wearing ? clamp(b.bar, 0, 1) : 1), 3);
      ctx.restore();
    }
    ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + 4, y); ctx.lineTo(x + pw, y); ctx.lineTo(x + pw - 4, y + ph); ctx.lineTo(x, y + ph); ctx.closePath(); ctx.stroke();
  }
  ctx.restore();
};
const BOSS_RIGS = {
  gunner: ['gunner-ufo', 'gunner-cannon', 'ufo-flame'], diver: ['diver-body', 'diver-wing'],
  warden: ['warden-body', 'warden-pincer', 'beetle-wing'], overlord: ['overlord-body', 'jetpack', 'booster-flame']
};
const drawBossRig = (ctx, b, time, player, cx, cy, anger, arenaH) => {
  b._arenaH = arenaH;
  const parts = BOSS_RIGS[b.archetype];
  if (!parts || !has(...parts)) return false;
  const H = b.h * (b.archetype === 'gunner' ? 1.05 : 1.45); // the gunner's saucer is wide: its height stays clear of the HUD // the gunner hangs from the ceiling: kept clear of the HUD
  const charging = (b.archetype === 'diver' && b.state === 'dive') || (b.archetype === 'overlord' && b.state === 'dash');
  const face = charging ? (b.diveDir || 1) : (player && player.cx < cx ? -1 : 1);
  // the shot leaves as the telegraph ends: kick the attacking part back
  if ((b._tel || 0) > 0 && !(b.telegraph > 0)) b._kick = 1;
  b._tel = b.telegraph || 0; b._kick = Math.max(0, (b._kick || 0) - 1 / 30);
  const tw = b.telegraph > 0 ? clamp(1 - b.telegraph / TUNING.bossTelegraph, 0, 1) : 0;
  const breathe = 1 + Math.sin(time * 3) * 0.025;
  const hit = clamp(b.hitFlash * 4, 0, 1);
  ctx.save(); ctx.translate(cx, cy); ctx.scale(face * (1 + hit * 0.05), breathe * (1 - hit * 0.06));
  RIG_FLASH = b.hitFlash;
  const [bodyK, partK] = parts;
  const lost = b.maxArmor - b.armor;
  if (b.archetype === 'gunner') {
    // a SAUCER: three thruster flames hold it up, it tilts into its drift and bobs;
    // the cannon hangs under its belly and swings down at the player
    const vx = b.x - (b._px ?? b.x); b._px = b.x;
    const tilt = clamp(vx * 0.03, -0.18, 0.18) * face, bob = Math.sin(time * 2.6) * H * 0.03;
    ctx.translate(0, bob + H * 0.3); ctx.rotate(tilt); // hangs a little lower than its box: the dome stays on screen
    for (const nx of [-0.4, 0, 0.4]) {
      const fl = 0.8 + 0.3 * Math.abs(Math.sin(time * 31 + nx * 7)) + tw * 0.3;
      part(ctx, 'ufo-flame', nx * H * (nx ? 1 : 0.55), H * (nx ? 0.36 : 0.4), H * 0.3 * fl, 0, 1, 1);
    }
    let ca = 1.0;
    if (player) { const dx = (player.cx - cx) * face, dy = player.cy - cy; ca = clamp(Math.atan2(dy, Math.abs(dx) + 1), 0.15, 1.45); }
    const ck = b._kick * H * 0.08, csh = tw ? (Math.random() - 0.5) * tw * 4 : 0;
    const sx0 = 0, sy0 = H * 0.36; // the belly socket
    part(ctx, 'gunner-cannon', sx0 - Math.cos(ca) * ck, sy0 - Math.sin(ca) * ck + csh, H * 0.24, ca);
    part(ctx, bodyK, 0, 0, H);
    const CL = partW('gunner-cannon', H * 0.24) * 0.85;
    if (tw) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,210,80,${0.3 + 0.6 * tw})`; ctx.beginPath(); ctx.arc(sx0 + Math.cos(ca) * CL, sy0 + Math.sin(ca) * CL, 6 + tw * 14, 0, TAU); ctx.fill(); ctx.restore(); }
    if (b._kick > 0.6) muzzleStar(ctx, sx0 + Math.cos(ca) * CL, sy0 + Math.sin(ca) * CL, 22 * b._kick, ca);
  } else if (b.archetype === 'diver') {
    // wings: the body is painted wingless with a round socket on its back; the metal wings turn on that socket.
    // A hover flap, raised in the wind-up, swept back along the spine in the dive.
    const flap = b.state === 'dive' || b.state === 'plunge' ? -1.15 : b.state === 'wind' || b.state === 'rise' ? 0.45 : -0.35 + Math.sin(time * 11) * 0.55;
    const sx = -H * 0.05, sy = -H * 0.21; // the socket, from the body's centre
    // the nose-down tilt turns the WHOLE bird (the wings ride its shoulder), never the body alone
    ctx.save(); if (b.vertical) ctx.rotate(1.15); else if (b.state === 'dive') ctx.rotate(b.curve ? 0.2 : 0.35);
    part(ctx, partK, sx - H * 0.03, sy + H * 0.01, H * 0.66, flap - 0.18, 1, 1, true); // the far wing, in shade
    part(ctx, bodyK, 0, 0, H);
    part(ctx, partK, sx, sy, H * 0.72, flap);
    ctx.restore();
  } else if (b.archetype === 'warden') {
    // what holds a beetle up: two buzzing wings behind the shell, blurred by their own beat
    const beat = Math.sin(time * 42);
    // the repainted beetle (warden-parts) has its shell halves lifted apart at the rear: the wings come up out of that gap
    ctx.save(); ctx.globalAlpha *= 0.8;
    part(ctx, 'beetle-wing', H * 0.1, -H * 0.2, H * 0.78, -0.95 - beat * 0.08, -1, 1);
    part(ctx, 'beetle-wing', H * 0.14, -H * 0.2, H * 0.7, -0.6 + beat * 0.1, -1, 1);
    ctx.restore();
    part(ctx, bodyK, 0, 0, H);
  } else {
    // the overlord flies on a rocket pack: the boosters burn downward while it holds a wall,
    // swell in the wind-up, and swing back to throw it across the room in the dash. Its arms
    // are part of its body, so the whole gorilla rears back, then LUNGES.
    const dashing = b.state === 'dash';
    const rear = tw * 0.22, lunge = b._kick * 0.18 + (dashing ? 0.22 : 0);
    const bob = Math.sin(time * (3 + anger * 4)) * H * 0.03;
    // always visibly airborne: even at floor height there is a gap with fire in it (drawing only)
    const foot = Math.min(b.h * 0.5 - H * 0.08, (arenaH - 80 - H * 0.3) - cy);
    ctx.save(); ctx.translate(lunge * H * 0.3, foot - bob - tw * H * 0.06); ctx.rotate(-rear + lunge);
    const px = -H * 0.38, py = -H * 0.68, ph = H * 0.82;
    const len = H * (dashing ? 0.66 : 0.46 + tw * 0.2);
    for (const k of [-1, 1]) {
      const fl = 0.85 + 0.25 * Math.abs(Math.sin(time * 33 + k * 2));
      part(ctx, 'booster-flame', px + k * ph * 0.2, py + ph * 0.46, len * fl, dashing ? 1.15 : k * 0.08);
    }
    part(ctx, 'jetpack', px, py, ph);
    part(ctx, bodyK, 0, -H * 0.5, H);
    // small thrusters in the feet: the fire a player sees under it, whatever hides the pack
    for (const fx of [-H * 0.2, H * 0.14]) part(ctx, 'booster-flame', fx, -H * 0.03, H * (dashing ? 0.2 : 0.3) * (0.85 + 0.25 * Math.abs(Math.sin(time * 37 + fx))), dashing ? 1.15 : 0);
    ctx.restore();
  }
  RIG_FLASH = 0;
  if (anger > 0) { // rage: a pulsing hot rim over the whole body
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = anger * 0.16 * (0.6 + 0.4 * Math.sin(time * (4 + anger * 8)));
    part(ctx, bodyK, 0, 0, H);
  }
  ctx.restore();
  // the gauge rides under a boss in the upper half of the arena, over one in the lower half (always on screen)
  let gaugeAt = cy < b._arenaH * 0.45 ? cy + H * (b.archetype === 'gunner' ? 0.98 : 0.72) : cy - H * 0.55;
  // the overlord is drawn lifted off the floor: its gauge rides above the crown as drawn
  if (b.archetype === 'overlord' && cy >= b._arenaH * 0.45) gaugeAt = cy + Math.min(b.h * 0.5 - H * 0.08, (b._arenaH - 80 - H * 0.3) - cy) - H * 1.04;
  if (!b.flyby) drawBossGauge(ctx, b, cx, gaugeAt, time);
  return true;
};

// THE SKY HOOK (fit test 0.5.1: a fifth of the players left in the first minute). Early in stage 1 the Storm Flutter — the
// diver, a boss of the run — sweeps across the storm sky behind the playfield, swoops low, throws a bolt into the skyline and
// is gone ahead, the way the hero is going; on the stage after each boss, the NEXT boss does the same (roadmap #11). It is
// background: it touches nothing. Each boss flies in its own painted rig (no new art); until those pieces are in, its single
// picture stands in; with neither, the sky stays as it is.
const FLY_BOSS = { archetype: 'diver', flyby: true, x: 0, h: 100, armor: 1, maxArmor: 1, hitFlash: 0, telegraph: 0, state: 'hover', diveDir: 1 };
/** The art a boss's fly-by draws with: its rig pieces and, as the stand-in, its single picture. */
export const flybyArt = (archetype) => [...(BOSS_RIGS[archetype] || []).map((k) => `rig/${k}`), `boss/${archetype}`];
/** Its pose at the bottom of the swoop: the diver dives, the overlord lunges on its rocket pack, the others keep flying. */
const SWOOP_STATE = { diver: 'dive', overlord: 'dash' };
/** The share of the crossing the taunt is up for. */
export const TAUNT_FROM = 0.2, TAUNT_TO = 0.82;
export const flybyPath = (u, W, H) => {
  const swoop = Math.sin(u * Math.PI);
  return { x: lerp(-0.2, 1.2, u) * W, y: H * (0.09 + 0.24 * swoop * swoop), swoop };
};
// THE TAUNT (roadmap #11, the stage after the first boss): a speech bubble rides above the bird for most of its crossing, its
// tail down at the beak. The bird flies BEHIND the playfield; its words do not — they are drawn on top of the world (screen
// space, after the scene), kept clear of the HUD band and the screen's edges. Painted once; it pops in and fades out like the
// hero's callouts.
const drawTaunt = (ctx, W, H, f, tr) => {
  if (!f || !f.taunt || f.t < 0) return;
  const u = f.t / f.dur;
  if (u <= TAUNT_FROM || u >= TAUNT_TO) return;
  const { x, y } = flybyPath(u, W, H), size = Math.min(W, H) * 0.24;
  f.tauntImg ||= bakeCallout(TAUNT, tr('volt.say.taunt'));
  const { canvas, w, h } = f.tauntImg, a = u - TAUNT_FROM;
  const pop = a < 0.03 ? 0.3 + (a / 0.03) * 0.95 : a < 0.05 ? 1.25 - ((a - 0.03) / 0.02) * 0.25 : 1;
  const out = Math.min(1, (TAUNT_TO - u) / 0.06);
  const k = Math.min(1, (W * 0.46) / w) * pop * (0.6 + 0.4 * out); // never wider than about half the screen
  const hw = (w * k) / 2, hh = (h * k) / 2;
  const bx = clamp(x + w * k * 0.32, hw + 8, W - hw - 8);
  const by = clamp(y - size * 0.62 - hh, hh + Math.min(110, H * 0.16), H - hh - 8); // (below the HUD's top band)
  ctx.save(); ctx.globalAlpha = out; ctx.translate(bx, by); ctx.rotate(-0.06); ctx.scale(k, k);
  ctx.drawImage(canvas, -w / 2, -h / 2, w, h);
  ctx.restore();
};

const drawFlyby = (ctx, W, H, f, time) => {
  if (!f || f.t < 0 || f.t >= f.dur) return;
  const u = f.t / f.dur, { x, y } = flybyPath(u, W, H);
  const size = Math.min(W, H) * 0.24; // the painted bird's height on screen
  // the bolt it throws at the skyline at the bottom of its swoop (drawn first: it leaves from under the body)
  if (f.bolt > 0) {
    const k = clamp(f.bolt / 0.35, 0, 1);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (!TUNING.minimal) { // (a screen-wide glow: not in the minimum tier)
      const fg = ctx.createRadialGradient(f.boltX, H * 0.72, 0, f.boltX, H * 0.72, W * 0.4);
      fg.addColorStop(0, `rgba(150,200,255,${0.28 * k})`); fg.addColorStop(1, 'rgba(150,200,255,0)');
      ctx.fillStyle = fg; ctx.fillRect(0, 0, W, H);
    }
    strokeBolt(ctx, f.boltX0, f.boltY0, f.boltX, H * 0.74, f.seed, { amp: 40, w: 2.4, col: '#7fb8ff', core: '#ffffff', alpha: 0.9 * k, branches: 4, seg: 18 });
    ctx.restore();
  }
  const b = FLY_BOSS;
  b.archetype = f.archetype || 'diver';
  b.state = u > 0.3 && u < 0.56 ? (SWOOP_STATE[b.archetype] || 'hover') : 'hover';
  b.x = x; // (the saucer tilts into its own drift)
  ctx.save();
  ctx.translate(x, y);
  const s = size / (b.h * 1.45);
  ctx.scale(s, s);
  ctx.globalAlpha = 0.95;
  if (!drawBossRig(ctx, b, time, null, 0, 0, 0, 1e6)) {
    const e = sprite(`boss/${b.archetype}`);
    if (e) drawSprite(ctx, e, 0, 0, (b.h * 1.45) / e.meta.h, 1);
  }
  ctx.restore();
};

// THE STORM FLUTTER AT GAP RUN'S GATE (flutter.js): the diver's own rig at a foe's size, its telegraphs in the world — the dive's
// lane drawn a beat ahead, a ring closing on the floor where its lightning will strike — and its three points as pips over it.
const FLUT = { archetype: 'diver', flyby: true, x: 0, w: 0, h: 0, armor: 3, maxArmor: 3, hitFlash: 0, telegraph: 0, state: 'hover', diveDir: 1 };
const FLUT_POSE = { dive: 'dive', diveTel: 'wind', feathers: 'wind', cast: 'wind', rest: 'plunge', beaten: 'plunge' };
const drawFlutter = (ctx, e, time, player, seen) => {
  const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
  if (e.strike) { // the mark, then the bolt
    const s = e.strike, fy = e.floor;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (!s.hit) {
      const k = clamp(1 - s.t / s.T, 0, 1), r = 70 - 40 * k;
      // a column of storm light over the spot, flickering faster as the strike comes: look up, step out
      const fl = 0.5 + 0.5 * Math.sin(time * (10 + 30 * k));
      const cg = ctx.createLinearGradient(0, fy - 640, 0, fy);
      cg.addColorStop(0, 'rgba(255,220,90,0)'); cg.addColorStop(1, `rgba(255,220,90,${(0.1 + 0.22 * k) * (0.6 + 0.4 * fl)})`);
      ctx.fillStyle = cg; ctx.fillRect(s.x - 46, fy - 640, 92, 640);
      ctx.strokeStyle = `rgba(255,220,90,${0.35 + 0.6 * k})`; ctx.lineWidth = 3 + 3 * k;
      ctx.beginPath(); ctx.ellipse(s.x, fy - 3, r, r * 0.28, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = `rgba(255,200,80,${0.12 + 0.25 * k})`; ctx.beginPath(); ctx.ellipse(s.x, fy - 3, 48, 13, 0, 0, TAU); ctx.fill();
    } else {
      const a = clamp(1 + s.t / 0.3, 0, 1);
      strokeBolt(ctx, s.x + 10, fy - 620, s.x, fy - 2, 400 + ((time / 0.05) | 0), { amp: 26, w: 5, col: '#ffd23a', core: '#ffffff', alpha: a, branches: TUNING.minimal ? 0 : 3, seg: 16 });
    }
    ctx.restore();
  }
  if (e.lane && e.state === 'diveTel') { // the lane it will dive along (its real path), through where the ball stood
    const L = e.lane, k = clamp(1 - e.stateT / 0.8, 0, 1), sky = flutterSky(e);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(255,92,122,${0.25 + 0.6 * k})`; ctx.lineWidth = 4 + 6 * k; ctx.setLineDash([16, 12]); ctx.lineDashOffset = -time * 200;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) { const q = divePoint(cx, cy, L, sky, i / 24); if (i) ctx.lineTo(q.x, q.y + e.h * 0.35); else ctx.moveTo(q.x, q.y + e.h * 0.35); }
    ctx.stroke();
    ctx.restore();
  }
  if (e.state === 'feathers' && seen) { // the wind-up of a volley: a glow swelling under its wings
    const k = clamp(1 - e.stateT / 0.6, 0, 1);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, e.w * (0.6 + 0.5 * k));
    g.addColorStop(0, `rgba(160,240,255,${0.25 + 0.5 * k})`); g.addColorStop(1, 'rgba(160,240,255,0)');
    ctx.fillStyle = g; ctx.fillRect(cx - e.w * 1.2, cy - e.w * 1.2, e.w * 2.4, e.w * 2.4);
    ctx.restore();
  }
  if (!seen) return;
  const b = FLUT;
  b.w = e.w; b.h = e.h; b.hitFlash = e.hitFlash; b.armor = e.points; b.state = FLUT_POSE[e.state] || 'hover'; b.diveDir = e.dir; b.x = e.x;
  ctx.save();
  if (e.iframe > 0 && ((time * 18) | 0) % 2) ctx.globalAlpha = 0.45;
  let y = cy;
  if (e.state === 'rest') y += Math.sin(time * 7) * 2.5; // panting
  if (e.state === 'beaten') { ctx.translate(cx, cy); ctx.rotate(Math.sin(time * 14) * 0.3); ctx.translate(-cx, -cy); }
  if (!drawBossRig(ctx, b, time, player, cx, y, 1 - e.points / 3, 1e6)) {
    const sp = sprite('boss/diver');
    if (sp) drawSprite(ctx, sp, cx, y, (e.h * 1.45) / sp.meta.h, e.dir < 0 ? -1 : 1);
    else { ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : '#3a6fd0'; ctx.beginPath(); ctx.ellipse(cx, y, e.w / 2, e.h / 2, 0, 0, TAU); ctx.fill(); }
  }
  ctx.restore();
  if (e.state === 'beaten' || e.state === 'flee') return;
  // its points: three pips over its head, the lost ones dark
  const py = e.y - 26;
  for (let i = 0; i < 3; i++) {
    const x = cx + (i - 1) * 22, on = i < e.points;
    ctx.save(); ctx.translate(x, py); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = INK_LINE; ctx.fillRect(-8, -8, 16, 16);
    ctx.fillStyle = on ? '#ffd23a' : '#3a3450'; ctx.fillRect(-5.5, -5.5, 11, 11);
    ctx.restore();
  }
};

// ── Power lines (rails.js): the cable the hero grinds along, with a pylon at each end ─────────────────────────────────────
// Painted (Art Desk, rails sheet): the pylon, and a cable segment laid end to end along the line; an ink line stands in until they
// are in. The cable under the hero lights up while he rides it.
const groundBelow = (world, x, y) => {
  let gy = y + 420;
  for (const p of world.platforms) if (!p.wall && p.x <= x && p.x + p.w >= x && p.y > y + 30 && p.y < gy) gy = p.y;
  return gy;
};
const drawRails = (ctx, world, time, view, player) => {
  for (const r of world.rails || []) {
    if (!inView(view, Math.min(r.x0, r.x1), Math.min(r.y0, r.y1) - 200, Math.abs(r.x1 - r.x0), Math.abs(r.y1 - r.y0) + 500, 100)) continue;
    const ang = Math.atan2(r.y1 - r.y0, r.x1 - r.x0), len = Math.hypot(r.x1 - r.x0, r.y1 - r.y0);
    const riding = player && player.grind && player.grind.rail === r;
    const pyl = sprite('prop/pylon');
    for (const [x, y, end] of [[r.x0, r.y0, 0], [r.x1, r.y1, 1]]) {
      const gy = groundBelow(world, x, y), h = clamp(gy - y + 100, 170, 560);
      // a summit's cable hangs from the tower wall at its sill, and where it ends high over the ground it ends in a cap, not a
      // pylon standing on nothing (towers.js addSummitRides)
      if (r.summit && (!end || gy - y + 100 > 560)) { ctx.fillStyle = INK_LINE; ctx.beginPath(); ctx.arc(x, y, 11, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.fill(); continue; }
      if (pyl) { const w = pyl.meta.w * (h / pyl.meta.h); ctx.drawImage(pyl.img, x - w / 2, y - 100, w, h); }
      else { ctx.strokeStyle = INK_LINE; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(x, y - 60); ctx.lineTo(x, gy); ctx.stroke(); ctx.strokeStyle = '#5a6584'; ctx.lineWidth = 5; ctx.stroke(); }
    }
    const seg = sprite('prop/cable'), thick = 26;
    ctx.save(); ctx.translate(r.x0, r.y0); ctx.rotate(ang);
    if (seg) {
      const sl = seg.meta.w * (thick / seg.meta.h), n = Math.ceil(len / sl);
      for (let i = 0; i < n; i++) ctx.drawImage(seg.img, i * sl, -thick / 2, sl + 1, thick);
    } else { ctx.lineCap = 'round'; ctx.strokeStyle = INK_LINE; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, 0); ctx.stroke(); ctx.strokeStyle = '#4a5578'; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = '#ffd23a'; ctx.lineWidth = 2; ctx.stroke(); }
    if (riding) { // lit under the hero: a travelling glow
      const px = clamp((player.cx - r.x0) / Math.cos(ang), 0, len);
      const g = ctx.createRadialGradient(px, 0, 4, px, 0, 90); g.addColorStop(0, 'rgba(255,214,70,0.75)'); g.addColorStop(1, 'rgba(255,214,70,0)');
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, 0, 90, 0, TAU); ctx.fill();
    } else { // SPARKS RUN ALONG IT the way it carries you (0.9.2 report, action C: the cable's promise, readable before it is ridden)
      ctx.globalCompositeOperation = 'lighter';
      const gap = 340, off = (time * 300) % gap;
      for (let d = off; d < len; d += gap) {
        const a = Math.min(1, d / 60, (len - d) / 60);
        ctx.fillStyle = `rgba(255,214,70,${0.28 * a})`; ctx.beginPath(); ctx.arc(d, 0, 15, 0, TAU); ctx.fill();
        ctx.fillStyle = `rgba(255,246,200,${0.9 * a})`; ctx.beginPath(); ctx.arc(d, 0, 4.5, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  }
};

// ── Spark's attention hooks (hooks.js): the Overlord's airship, the capsule its drone carries, the spark critter ──────────
const drawHookShip = (ctx, s, time) => {
  const e = sprite('air/fort'), bob = Math.sin(time * 1.6) * 6;
  ctx.save();
  if (e) drawSprite(ctx, e, s.x, s.y + bob, 190 / e.meta.w, 1, 'center');
  else { // the drawn hull: a dark cigar with a lit bridge
    ctx.fillStyle = INK_LINE; ctx.beginPath(); ctx.ellipse(s.x, s.y + bob, 100, 30, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3a3550'; ctx.beginPath(); ctx.ellipse(s.x, s.y + bob, 94, 25, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ff5a4a'; ctx.fillRect(s.x + 40, s.y + bob - 6, 18, 8);
  }
  // its engines' glow behind it
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(s.x - 100, s.y + bob, 2, s.x - 100, s.y + bob, 46);
  g.addColorStop(0, 'rgba(255,170,80,0.55)'); g.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x - 100, s.y + bob, 46, 0, TAU); ctx.fill();
  ctx.restore();
};
/** The hero's skimmer in the sky behind the stage (hooks.js ESCORT): the painting of the airship stage, its two engine jets, and
 *  with `guns` three cannon bolts ahead of its nose. The jets and the bolts are painted (the air-escort sheet: a jet in three flicker
 *  frames, one bolt); until they are loaded the code draws them as light. ESCORT_ART.jets: where each jet leaves the hull (from the
 *  ship's centre, in its own turned frame) and how THICK it is at its root — a frame is sized by its height, so the frame whose
 *  ember tore off is the longer one, not the thinner one. */
export const ESCORT_ART = { w: 150, jets: [[-2, 32], [12, 24]], bolt: 44, range: 250, fps: 14 };
/** Which of the three painted jet frames engine `i` shows at `time`: they take turns, the engines one frame apart. */
export const escortJetFrame = (time, i) => (Math.floor(time * ESCORT_ART.fps) + i) % 3;
const drawEscort = (ctx, s, time) => {
  const e = sprite('air/ship-fly'), W = ESCORT_ART.w, nx = -W * 0.42;
  const jets = [sprite('air/jet-a'), sprite('air/jet-b'), sprite('air/jet-c')], bolt = sprite('air/bolt');
  ctx.save();
  ctx.translate(s.x, s.y); ctx.rotate(s.tilt || 0);
  if (jets[0] && jets[1] && jets[2]) { // the painted jets, breathing a little
    ESCORT_ART.jets.forEach(([dy, thick], i) => {
      const j = jets[escortJetFrame(time, i)], h = thick * (0.9 + 0.1 * Math.sin(time * 31 + dy)), l = h * j.meta.w / j.meta.h;
      ctx.drawImage(j.img, nx - l + 8, dy - h / 2, l, h); // (its root tucks 8 under the hull)
    });
  } else {
    ctx.globalCompositeOperation = 'lighter';
    for (const [dy, thick] of ESCORT_ART.jets) {
      const l = thick * 2.1 * (0.8 + 0.2 * Math.sin(time * 31 + dy)), g = ctx.createLinearGradient(nx - l, 0, nx, 0);
      g.addColorStop(0, 'rgba(95,240,224,0)'); g.addColorStop(1, 'rgba(190,255,246,0.85)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(nx, dy - 6); ctx.lineTo(nx - l, dy); ctx.lineTo(nx, dy + 6); ctx.closePath(); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  if (s.guns) {
    for (let i = 0; i < 3; i++) {
      const u = ((time * 2.6 + i / 3) % 1) * ESCORT_ART.range;
      if (bolt) { const bw = ESCORT_ART.bolt, bh = bw * bolt.meta.h / bolt.meta.w; ctx.drawImage(bolt.img, W * 0.5 + u, 6 - bh / 2, bw, bh); }
      else { ctx.strokeStyle = 'rgba(255,225,120,0.9)'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(W * 0.5 + u, 6); ctx.lineTo(W * 0.5 + u + 26, 6); ctx.stroke(); }
    }
  }
  if (e) ctx.drawImage(e.img, -W / 2, -(W * e.meta.h / e.meta.w) / 2, W, W * e.meta.h / e.meta.w);
  else { // the drawn hull: a teal dart with a cream canopy
    ctx.fillStyle = INK_LINE; ctx.beginPath(); ctx.ellipse(0, 0, W / 2, 22, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2aa39a'; ctx.beginPath(); ctx.ellipse(0, 0, W / 2 - 5, 17, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e8dcc0'; ctx.beginPath(); ctx.ellipse(18, -8, 20, 9, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
};
const drawHooks = (ctx, world, time, view) => {
  for (const q of world.drops || []) if (q.foe?.carrier && q.foe.alive) drawCarried(ctx, q.foe);
  const d = world.hook?.drone;
  if (d && d.alive) drawCarried(ctx, d);
  drawCritter(ctx, world, time, view);
};
// THE SNATCH (hooks.js SNATCH): the Storm Flutter in its own rig at the size of its Gap Run fight, diving along the first cable onto
// the big capsule, then making off with it in its claws
const SNATCHER = { archetype: 'diver', flyby: true, x: 0, w: SNATCH.w, h: SNATCH.h, armor: 3, maxArmor: 3, hitFlash: 0, telegraph: 0, state: 'hover', diveDir: 1 };
const drawSnatch = (ctx, s, time) => {
  const { x, y, dive } = snatchAt(s, s.t), b = SNATCHER;
  b.state = dive ? 'dive' : 'hover'; b.x = x;
  if (s.got) { // the stolen capsule, hanging from its claws
    const cs = sprite('pickup/capsule-big'), cy = y + SNATCH.h * 0.5 + 8;
    if (cs) drawSprite(ctx, cs, x, cy, 34 / cs.meta.h, 1, 'center');
    else { ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.arc(x, cy, 12, 0, TAU); ctx.fill(); }
  }
  ctx.save();
  if (!drawBossRig(ctx, b, time, null, x, y, 0, 1e6)) {
    const sp = sprite('boss/diver');
    if (sp) drawSprite(ctx, sp, x, y, (SNATCH.h * 1.45) / sp.meta.h, 1);
  }
  ctx.restore();
};
// ...and its taunt (the fly-by's bubble), in screen space over the world, above the bird while it makes off
const drawSnatchTaunt = (ctx, W, H, s, view, off, tr) => {
  const t = s.t - SNATCH.grab, span = SNATCH.talk - SNATCH.grab;
  if (t <= 0 || t >= span || !view) return;
  const q = snatchAt(s, s.t), sc = view.scale || 1;
  const x = off.x + (q.x - view.camX) * sc, y = off.y + (q.y - view.camY) * sc;
  s.tauntImg ||= bakeCallout(TAUNT, tr('volt.say.taunt'));
  const { canvas, w, h } = s.tauntImg;
  const pop = t < 0.12 ? 0.3 + (t / 0.12) * 0.95 : t < 0.2 ? 1.25 - ((t - 0.12) / 0.08) * 0.25 : 1;
  const out = Math.min(1, (span - t) / 0.25);
  const k = Math.min(1, (W * 0.46) / w) * pop * (0.6 + 0.4 * out);
  const hw = (w * k) / 2, hh = (h * k) / 2;
  const bx = clamp(x + w * k * 0.2, hw + 8, W - hw - 8);
  const by = clamp(y - SNATCH.h * sc * 0.8 - hh, hh + Math.min(110, H * 0.16), H - hh - 8); // (below the HUD's top band)
  ctx.save(); ctx.globalAlpha = out; ctx.translate(bx, by); ctx.rotate(-0.06); ctx.scale(k, k);
  ctx.drawImage(canvas, -w / 2, -h / 2, w, h);
  ctx.restore();
};
const drawCarried = (ctx, d) => {
  { // the big capsule it carries, hanging under it on a short line
    const cx = d.x + d.w / 2, top = d.y + d.h, cs = sprite('pickup/capsule-big');
    ctx.save(); ctx.strokeStyle = INK_LINE; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, top - 4); ctx.lineTo(cx, top + 6); ctx.stroke();
    if (cs) drawSprite(ctx, cs, cx, top + 20, 30 / cs.meta.h, 1, 'center');
    else { ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.arc(cx, top + 18, 11, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
};
const drawCritter = (ctx, world, time, view) => {
  const c = world.critter;
  if (c && c.gone < 1 && inView(view, c.x - 40, c.y - 70, 80, 80)) {
    const k = 1 - c.gone, cy = c.y - 22 - Math.abs(Math.sin(time * 7)) * (c.from ? 0 : 5), r = 15 * (1 + c.gone * 0.8);
    ctx.save(); ctx.globalAlpha = k;
    const g = ctx.createRadialGradient(c.x, cy, 2, c.x, cy, r * 2.6);
    g.addColorStop(0, 'rgba(255,240,150,0.85)'); g.addColorStop(1, 'rgba(255,210,60,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, cy, r * 2.6, 0, TAU); ctx.fill();
    const strip = sprite('anim/critter');
    if (strip) { // the painted critter (foe-critter sheet): the idle row while it waits, the hop row through a hop; it faces the ball
      const n = strip.meta.frames || 8, fw = strip.img.width / n, fh = strip.img.height;
      const f = c.from ? 4 + Math.min(3, Math.floor(Math.min(1, c.t / HOOK.critterHop) * 4)) : Math.floor(time * 5) % 4;
      const h = 40 * (1 + c.gone * 0.8), w = (h * fw) / fh;
      const dir = c.from ? Math.sign(CRITTER_PATH[c.i].x - c.from.x) || 1 : c.face; // a hop looks where it goes; waiting, it looks back at the ball
      ctx.translate(c.x, c.y); ctx.scale(dir < 0 ? -1 : 1, 1);
      ctx.drawImage(strip.img, f * fw, 0, fw, fh, -w / 2, -h, w, h);
      ctx.restore();
      return;
    }
    const sp = sprite('fx/spark');
    if (sp) { ctx.save(); ctx.translate(c.x, cy); ctx.rotate(Math.sin(time * 5) * 0.25); ctx.drawImage(sp.img, -r * 1.3, -r * 1.3, r * 2.6, r * 2.6); ctx.restore(); }
    ctx.restore(); ctx.save(); ctx.globalAlpha = k;
    // the body and its eyes (it looks back at the ball)
    ctx.fillStyle = INK_LINE; ctx.beginPath(); ctx.arc(c.x, cy, r * 0.82, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffe36a'; ctx.beginPath(); ctx.arc(c.x, cy, r * 0.68, 0, TAU); ctx.fill();
    const blink = (time % 3.1) < 0.12 ? 0.2 : 1;
    for (const s of [-1, 1]) {
      const ex = c.x + c.face * 3 + s * r * 0.3;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(ex, cy - 2, r * 0.2, r * 0.24 * blink, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = INK_LINE; ctx.beginPath(); ctx.arc(ex + c.face * 1.5, cy - 2, r * 0.1 * blink + 0.5, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
};

// ── The B-side rooms (bsides.js): the summit door, and the golden core at the far end of its room ─────────────────────────
// The door glints (a sulfur ring that widens and fades) so a player who looks up will find it; the core bobs, spins its sparks
// and breathes a golden glow. Both are painted (Art Desk: bside sheet); a plain gold shape stands in until they are in.
// THE SUMMIT'S DOORWAY (towers.js SUMMIT_DOOR; 0.9.2 report, action A): the opening through the far wall at the summit's floor,
// lit from outside — a warm light pouring in through it, a sulfur lintel, and arrows on the floor before it running out. The
// far wall is always on the right: the way out is always "on, to the right".
const drawSummitDoors = (ctx, world, time, view) => {
  for (const t of world.level?.towers || []) {
    if (t.summitY == null) continue;
    const x = t.x + 160 + 600, h = SUMMIT_DOOR, y = t.summitY - h;
    if (!inView(view, x - 260, y - 80, 560, h + 120)) continue;
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.6);
    ctx.save();
    // the light outside, through the opening and spilling into the summit
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x + 40, y + h * 0.55, 8, x + 40, y + h * 0.55, 230);
    g.addColorStop(0, `rgba(255,226,140,${0.5 + 0.15 * pulse})`); g.addColorStop(0.45, 'rgba(255,190,80,0.16)'); g.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 200, y - 90, 480, h + 110);
    const s = ctx.createLinearGradient(x, 0, x + 40, 0);
    s.addColorStop(0, 'rgba(255,236,170,0.55)'); s.addColorStop(1, 'rgba(255,250,220,0.9)');
    ctx.fillStyle = s; ctx.fillRect(x, y, 40, h);
    ctx.globalCompositeOperation = 'source-over';
    // the frame: a sulfur lintel with ink edges, and the jambs
    ctx.fillStyle = INK_LINE; ctx.fillRect(x - 6, y - 16, 52, 16); ctx.fillRect(x - 6, y - 2, 6, h + 2); ctx.fillRect(x + 40, y - 2, 6, h + 2);
    ctx.fillStyle = '#ffd23a'; ctx.fillRect(x - 3, y - 13, 46, 9);
    // arrows on the floor before it, running out
    const ar = sprite('ui/arrow-straight');
    for (let i = 0; i < 3; i++) {
      const ph = (time * 0.9 + i / 3) % 1, ax = x - 150 + ph * 130, ay = t.summitY - 26, a = Math.sin(ph * Math.PI);
      ctx.globalAlpha = 0.9 * a;
      if (ar) drawSprite(ctx, ar, ax, ay, 26 / ar.meta.h, 1, 'center');
      else { ctx.fillStyle = INK_LINE; ctx.beginPath(); ctx.moveTo(ax + 14, ay); ctx.lineTo(ax - 8, ay - 13); ctx.lineTo(ax - 8, ay + 13); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.moveTo(ax + 9, ay); ctx.lineTo(ax - 5, ay - 8); ctx.lineTo(ax - 5, ay + 8); ctx.closePath(); ctx.fill(); }
    }
    ctx.restore();
  }
};

const drawWarps = (ctx, world, time, view) => {
  for (const d of world.warps || []) {
    if (!inView(view, d.x, d.y - d.h, d.w, d.h)) continue;
    const cx = d.x + d.w / 2, pulse = 0.5 + 0.5 * Math.sin(time * 3);
    if (d.secret && !d.lit && !d.locked && !d.sealed) { // a summit's B-side door before the ball came near it: dark, no glow (game.js _summits)
      const e = sprite('prop/bdoor');
      ctx.save(); ctx.filter = 'saturate(0.3) brightness(0.45)';
      if (e) drawSprite(ctx, e, cx, d.y + 2, 92 / e.meta.h, 1, 'bottom');
      else { ctx.fillStyle = INK_LINE; ctx.fillRect(d.x - 3, d.y - d.h - 3, d.w + 6, d.h + 6); ctx.fillStyle = '#4a4434'; ctx.fillRect(d.x, d.y - d.h, d.w, d.h); }
      ctx.restore();
      continue;
    }
    if (d.locked) { // a stage not yet cleared: the door is there, dimmed, with a padlock on it ("clear this stage to open": game.js)
      const e = sprite('prop/bdoor');
      ctx.save();
      if (e) { ctx.filter = 'saturate(0.35) brightness(0.7)'; drawSprite(ctx, e, cx, d.y + 2, 92 / e.meta.h, 1, 'bottom'); ctx.filter = 'none'; }
      else { ctx.fillStyle = INK_LINE; ctx.fillRect(d.x - 3, d.y - d.h - 3, d.w + 6, d.h + 6); ctx.fillStyle = '#5a5444'; ctx.fillRect(d.x, d.y - d.h, d.w, d.h); }
      const lock = sprite('fx/padlock'), ly = d.y - d.h * 0.45;
      if (lock) drawSprite(ctx, lock, cx, ly, 44 / lock.meta.h, 1, 'center');
      else {
        ctx.lineWidth = 7; ctx.strokeStyle = INK_LINE; ctx.beginPath(); ctx.arc(cx, ly - 8, 9, Math.PI, 0); ctx.stroke();
        ctx.lineWidth = 3.5; ctx.strokeStyle = '#cdd3e6'; ctx.stroke();
        ctx.fillStyle = INK_LINE; roundRect(ctx, cx - 15, ly - 10, 30, 26, 6); ctx.fill();
        ctx.fillStyle = '#e8562a'; roundRect(ctx, cx - 12, ly - 7, 24, 20, 5); ctx.fill();
      }
      ctx.restore();
      continue;
    }
    if (d.sealed) { // its core is won: the door is shut for good — dark, no glow, the painted tick over it
      const e = sprite('prop/bdoor');
      ctx.save();
      const dh = 92, dw = e ? e.meta.w * dh / e.meta.h : d.w + 6, top = d.y + 2 - dh;
      if (e) drawSprite(ctx, e, cx, d.y + 2, dh / e.meta.h, 1, 'bottom');
      else { ctx.fillStyle = INK_LINE; ctx.fillRect(d.x - 3, d.y - d.h - 3, d.w + 6, d.h + 6); ctx.fillStyle = '#6a6040'; ctx.fillRect(d.x, d.y - d.h, d.w, d.h); }
      // the opening, shut: dark, barred across
      const ix = cx - dw * 0.3, iw = dw * 0.6, iy = top + dh * 0.22, ih = dh * 0.74;
      ctx.globalAlpha = 0.85; ctx.fillStyle = '#141220'; roundRect(ctx, ix, iy, iw, ih, iw * 0.4); ctx.fill();
      ctx.globalAlpha = 1; ctx.lineCap = 'round';
      for (let k = 0; k < 3; k++) {
        const by = iy + ih * (0.28 + k * 0.24);
        ctx.strokeStyle = INK_LINE; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(ix - 3, by); ctx.lineTo(ix + iw + 3, by); ctx.stroke();
        ctx.strokeStyle = '#9aa3b8'; ctx.lineWidth = 3.5; ctx.stroke();
      }
      ctx.restore();
      const ck = sprite('fx/check');
      if (ck) drawSprite(ctx, ck, cx, d.y - d.h - 26, 36 / ck.meta.h, 1, 'center');
      continue;
    }
    const g = ctx.createRadialGradient(cx, d.y - d.h / 2, 6, cx, d.y - d.h / 2, 78);
    g.addColorStop(0, `rgba(255,214,70,${0.32 + 0.2 * pulse})`); g.addColorStop(1, 'rgba(255,214,70,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, d.y - d.h / 2, 78, 0, TAU); ctx.fill();
    const e = sprite('prop/bdoor');
    if (e) drawSprite(ctx, e, cx, d.y + 2, 92 / e.meta.h, 1, 'bottom');
    else { ctx.fillStyle = INK_LINE; ctx.fillRect(d.x - 3, d.y - d.h - 3, d.w + 6, d.h + 6); ctx.fillStyle = '#ffd23a'; ctx.fillRect(d.x, d.y - d.h, d.w, d.h); ctx.fillStyle = '#5ff0e0'; ctx.fillRect(d.x + 8, d.y - d.h + 10, d.w - 16, d.h - 10); }
    const pr = (time * 0.7) % 1; // the glint
    ctx.save(); ctx.strokeStyle = `rgba(255,226,120,${0.7 * (1 - pr)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(cx, d.y - d.h / 2, 24 + pr * 40, 40 + pr * 50, 0, 0, TAU); ctx.stroke(); ctx.restore();
  }
  // inside a room: THE WAY BACK, a door at its entry with an arrow pointing out (game.js _bsides walks you through it)
  const room = world.bsideOn && (world.bsides || []).find((r) => r.id === world.bsideOn), back = room && room.back;
  if (back && inView(view, back.x - 20, back.y - back.h - 70, back.w + 40, back.h + 70)) {
    const cx = back.x + back.w / 2, e = sprite('prop/bdoor');
    ctx.save();
    if (e) { ctx.filter = 'hue-rotate(150deg) saturate(0.8)'; drawSprite(ctx, e, cx, back.y + 2, 84 / e.meta.h, 1, 'bottom'); ctx.filter = 'none'; }
    else { ctx.fillStyle = INK_LINE; ctx.fillRect(back.x - 3, back.y - back.h - 3, back.w + 6, back.h + 6); ctx.fillStyle = '#3f8fb0'; ctx.fillRect(back.x, back.y - back.h, back.w, back.h); }
    const ar = sprite('ui/arrow-straight'), bob = Math.sin(time * 4) * 4, ay = back.y - back.h - 30;
    if (ar) { ctx.translate(cx - 4 + bob, ay); ctx.scale(-1, 1); drawSprite(ctx, ar, 0, 0, 30 / ar.meta.h, 1, 'center'); }
    else { ctx.fillStyle = '#7fe9ff'; ctx.beginPath(); ctx.moveTo(cx - 22 + bob, ay); ctx.lineTo(cx + bob, ay - 14); ctx.lineTo(cx + bob, ay + 14); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  for (const c of world.cores || []) {
    if (c.taken || !inView(view, c.x - 40, c.y - 40, 80, 80)) continue;
    const bob = Math.sin(time * 2.4 + c.x) * 5, y = c.y + bob, pulse = 0.5 + 0.5 * Math.sin(time * 4);
    const g = ctx.createRadialGradient(c.x, y, 4, c.x, y, 70);
    g.addColorStop(0, `rgba(255,205,60,${0.5 + 0.25 * pulse})`); g.addColorStop(1, 'rgba(255,205,60,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, y, 70, 0, TAU); ctx.fill();
    const e = sprite('prop/bcore');
    if (e) drawSprite(ctx, e, c.x, y, 62 / e.meta.h * (1 + 0.04 * pulse), 1, 'center');
    else { ctx.fillStyle = INK_LINE; ctx.beginPath(); ctx.arc(c.x, y, 22, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffc21a'; ctx.beginPath(); ctx.arc(c.x, y, 18, 0, TAU); ctx.fill(); }
    const sp = sprite('fx/spark');
    if (sp) for (let i = 0; i < 3; i++) { const a = time * 1.6 + i * 2.09, r = 38 + 6 * Math.sin(time * 3 + i), sz = 16; ctx.globalAlpha = 0.85; ctx.drawImage(sp.img, c.x + Math.cos(a) * r - sz / 2, y + Math.sin(a) * r - sz / 2, sz, sz); ctx.globalAlpha = 1; }
  }
};

// The Warden's WARP GATE, drawn to read at a glance: an inked cyan portal on the floor line (a flat ellipse, not a ring round the
// body), a bright core that swells as the warp nears, rune ticks turning against each other, and light streaks that are pulled
// INTO the gate (leaving) or thrown OUT of it (arriving). `k` 0..1 is how open it is; `into` is true while it pulls.
const warpRune = (ctx, x, y, r, time, alpha, into = true) => {
  alpha = clamp(alpha, 0, 1); if (alpha <= 0.01) return;
  const rx = r * 0.9, ry = r * 0.34, base = y; // y is the floor line under the boss
  ctx.save(); ctx.translate(x, base); ctx.lineCap = 'round';
  const gate = sprite('fx/warp-gate'), beam = sprite('fx/warp-column');
  if (gate) {
    // the painted gate and its column of light (the code drawing below stands in until they are loaded)
    ctx.globalAlpha = alpha;
    if (beam) { const bh = r * 2.1, bw = bh * beam.meta.w / beam.meta.h; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = alpha * 0.8; ctx.drawImage(beam.img, -bw / 2, -bh + ry * 0.2, bw, bh); ctx.globalCompositeOperation = 'source-over'; }
    ctx.globalAlpha = alpha;
    const gw = rx * 2.15, gh = gw * gate.meta.h / gate.meta.w;
    ctx.drawImage(gate.img, -gw / 2, -gh / 2, gw, gh);
  } else {
  // a column of light standing in the gate
  const col = ctx.createLinearGradient(0, 0, 0, -r * 1.7);
  col.addColorStop(0, `rgba(127,216,255,${0.5 * alpha})`); col.addColorStop(1, 'rgba(127,216,255,0)');
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(-rx * 0.8, 0); ctx.lineTo(-rx * 0.45, -r * 1.7); ctx.lineTo(rx * 0.45, -r * 1.7); ctx.lineTo(rx * 0.8, 0); ctx.closePath(); ctx.fill();
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = alpha;
  // the dark disc, so the gate reads on any backdrop, then the inked rims
  ctx.fillStyle = 'rgba(8,24,44,0.78)'; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.fill();
  for (const [c, w, k] of [[INK_LINE, 11, 1], ['#7fd8ff', 5, 1], [INK_LINE, 8, 0.62], ['#e9fbff', 3, 0.62]]) {
    ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(0, 0, rx * k, ry * k, 0, 0, TAU); ctx.stroke();
  }
  }
  // rune ticks, turning around the rim
  ctx.strokeStyle = '#e9fbff'; ctx.lineWidth = 3;
  for (let i = 0; !gate && i < 12; i++) {
    const a = (i / 12) * TAU + time * 1.8, c = Math.cos(a), sn = Math.sin(a);
    ctx.beginPath(); ctx.moveTo(c * rx * 0.74, sn * ry * 0.74); ctx.lineTo(c * rx * 0.9, sn * ry * 0.9); ctx.stroke();
  }
  // streaks pulled in or thrown out
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#bfeaff'; ctx.lineWidth = 3;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + i * 0.7, f = (time * 1.6 + i * 0.37) % 1, t = into ? 1 - f : f;
    const x0 = Math.cos(a) * rx * (0.2 + 0.8 * t), y0 = Math.sin(a) * ry * (0.2 + 0.8 * t) - t * r * 0.5;
    ctx.globalAlpha = alpha * (1 - f);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 * 0.82, y0 * 0.82 - r * 0.18); ctx.stroke();
  }
  // the core
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, rx * 0.6); g.addColorStop(0, `rgba(255,255,255,${0.9 * alpha})`); g.addColorStop(1, 'rgba(127,216,255,0)');
  ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.6, ry * 0.6, 0, 0, TAU); ctx.fill();
  ctx.restore();
};

const drawBoss = (ctx, world, time, player) => {
  const b = world.boss; if (!b || !b.alive) return;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  if ((b.state === 'wind' || b.state === 'rushw') && b.diveY != null) {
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
      zapArc(ctx, cx, cy, e.x + e.w / 2, e.y + e.h / 2, time, (e.x | 0) % 97, { amp: 18, w: 2, col: '#7fd8ff', core: '#e0f6ff', alpha: 0.6, seg: 20 });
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
  // the painted boss (Storm Ink): its cracked drawing once half its armor is gone;
  // the wind-up read-outs (muzzle glow, tracer fan) stay drawn over it
  const bs = (anger >= 0.5 && sprite(`boss/${b.archetype}-cracked`)) || sprite(`boss/${b.archetype}`); // (the cracked drawing once half the armour is gone; a rigged boss wears its cracks as strokes)
  // THE WARDEN'S WARP: it blinks by a painted rune (the strike-fx rune sheet). In the last beat of a blink the rune closes
  // round it and it dissolves; the rune that opens where it will land is drawn well ahead, and it re-forms through it.
  let warpA = 1;
  if (b.archetype === 'warden') {
    const D = 0.45, left = b.state === 'blink' && b.warp ? b.stateT : 99;
    const vanish = left < D ? 1 - left / D : 0, show = left < 0.95 ? 1 - left / 0.95 : 0, appear = b.appearT > 0 ? 1 - b.appearT / 0.35 : 1;
    warpA = clamp((1 - vanish * 0.92) * (0.12 + 0.88 * appear), 0.06, 1);
    if (show > 0 && b.warp) warpRune(ctx, b.warp.x + b.w / 2, b.warp.y + b.h, b.w * (0.55 + 0.35 * show), time, 0.25 + 0.7 * show);
    if (vanish > 0) warpRune(ctx, cx, cy + b.h / 2, b.w * (0.6 + 0.3 * vanish), time, 0.9 * vanish);
    if (b.appearT > 0) warpRune(ctx, cx, cy + b.h / 2, b.w * (0.95 - 0.25 * appear), time, 0.9 * (1 - appear), false);
  }
  // the painting is wider than the box (a fifth of the box each side): a boss clinging to a side wall is drawn that much inward, so
  // its jetpack and its armour pips stay inside the room the camera shows (playtest-2: the finale ran off the right at 1280x720)
  const over = b.w * 0.2, inX = Math.max(0, over - b.x) - Math.max(0, b.x + b.w + over - world.w);
  ctx.save(); ctx.globalAlpha *= warpA; if (inX) ctx.translate(inX, 0);
  const rigged = drawBossRig(ctx, b, time, player, cx, cy, anger, world.h);
  ctx.restore();
  if (rigged || bs) {
    if (!rigged) {
      const k = (b.h * 1.45) / bs.meta.h;
      const face = b.archetype === 'diver' ? (b.state === 'dive' ? (b.diveDir || 1) : (player && player.cx < cx ? -1 : 1)) : 1;
      drawSprite(ctx, bs, cx, cy, k, face);
      if (anger > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = anger * 0.18 * (0.6 + 0.4 * Math.sin(time * (4 + anger * 8))); drawSprite(ctx, bs, cx, cy, k, face); ctx.restore(); }
      if (b.hitFlash > 0) flashSprite(ctx, bs, cx, cy, k, face, 'centre', b.hitFlash);
    }
    if (b.telegraph > 0 && player && player.alive) {
      const tw = 1 - b.telegraph / TUNING.bossTelegraph;
      const n = 3 + (b.maxArmor - b.armor), base = Math.atan2(player.cy - (cy + b.h / 2), player.cx - cx);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = '#fff0a0'; ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(time * 30));
      ctx.beginPath(); ctx.arc(cx, cy + b.h * 0.42, b.w * (0.03 + tw * 0.06), 0, TAU); ctx.fill();
      ctx.strokeStyle = `rgba(255,210,60,${0.12 + 0.4 * tw})`; ctx.lineWidth = 1.5; ctx.setLineDash([12, 10]); ctx.lineDashOffset = -time * 160; ctx.globalAlpha = 1;
      ctx.beginPath();
      for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * 0.18; ctx.moveTo(cx, cy + b.h / 2); ctx.lineTo(cx + Math.cos(a) * 520, cy + b.h / 2 + Math.sin(a) * 520); }
      ctx.stroke(); ctx.restore();
    }
    return;
  }
  ctx.save(); ctx.translate(cx, cy);
  ctx.fillStyle = b.hitFlash > 0.5 ? '#ffffff' : mixc(RC.boss, '#5a1830', anger);
  ctx.strokeStyle = mixc(RC.bossEdge, '#ff5c7a', anger); ctx.lineWidth = 3;
  // wind-up SHAPE, not only colour (plan B8): during the telegraph the lower
  // jaw splits and the two halves part, baring the core the volley comes from
  const jaw = b.telegraph > 0 ? Math.sin(clamp(1 - b.telegraph / TUNING.bossTelegraph, 0, 1) * Math.PI * 0.5) : 0;
  const gap = jaw * b.w * 0.14;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, -b.h / 2); ctx.lineTo(s * b.w / 2, -b.h * 0.1); ctx.lineTo(s * (b.w * 0.35 + gap), b.h / 2 + jaw * 6);
    ctx.lineTo(s * gap, b.h / 2 + jaw * 6); ctx.lineTo(s * gap * 0.4, b.h * 0.1); ctx.lineTo(0, b.h * 0.1); ctx.closePath();
    ctx.fill(); ctx.stroke();
  }
  // armor plates (one per remaining armor point) bolted along the hull
  ctx.fillStyle = mixc('#3f5aa8', '#a83a5a', anger);
  for (let i = 0; i < b.armor; i++) { const ax = -b.w * 0.3 + (i + 0.5) * (b.w * 0.6 / b.maxArmor); ctx.fillRect(ax - 9, -b.h * 0.32, 18, 10); }
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = RC.bossCore; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(time * (5 + anger * 10));
  ctx.beginPath(); ctx.arc(0, 0, b.w * 0.12, 0, TAU); ctx.fill();
  if (anger > 0) for (let i = 0; i < 1 + anger * 4; i++) {
    const a = rng() * TAU;
    zapArc(ctx, 0, 0, Math.cos(a) * b.w * 0.5, Math.sin(a) * b.h * 0.5, time, i + 900, { amp: 10, w: 1.5, col: '#ff5c7a', core: '#ffd0da', alpha: 0.6, seg: 10 });
  }
  if (b.telegraph > 0) {
    const tw = 1 - b.telegraph / TUNING.bossTelegraph;
    // tracer fan: the lanes the spread will take, aimed where the player stands now
    if (player && player.alive) {
      const n = 3 + (b.maxArmor - b.armor), base = Math.atan2(player.cy - (cy + b.h / 2), player.cx - cx);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255,210,60,${0.12 + 0.4 * tw})`; ctx.lineWidth = 1.5; ctx.setLineDash([12, 10]); ctx.lineDashOffset = -time * 160;
      ctx.beginPath();
      for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * 0.18; ctx.moveTo(0, b.h / 2); ctx.lineTo(Math.cos(a) * 520, b.h / 2 + Math.sin(a) * 520); }
      ctx.stroke(); ctx.restore();
    }
    // the muzzle glows INSIDE the parted jaw (small, so the split shape stays readable)
    ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(time * 30));
    ctx.fillStyle = '#fff0a0';
    ctx.beginPath(); ctx.arc(0, b.h * 0.42, b.w * (0.03 + tw * 0.06), 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.5; ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, b.w * 0.5 * (1 - tw) + 6, 0, TAU); ctx.stroke();
  }
  ctx.restore();
};

const drawProjectiles = (ctx, world) => {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const p of world.projectiles) {
    if (p.kind === 'mortar') { // Arc Mortar shell: a hot amber core with a fading arc trail
      ctx.fillStyle = p.color; ctx.globalAlpha = 0.22;
      for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.arc(p.x - p.vx * 0.022 * k, p.y - p.vy * 0.022 * k, p.r * (1.3 - k * 0.2), 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 1.7, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = '#fff3d0'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.7, 0, TAU); ctx.fill();
      continue;
    }
    if (p.kind === 'coil') { // Boomer Coil: a spinning violet ring
      const spin = (p.life * 14) % TAU;
      ctx.strokeStyle = p.color; ctx.lineWidth = 6; ctx.globalAlpha = 0.35;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 1.3, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#f3e8ff'; ctx.lineWidth = 3; ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, spin, spin + TAU * 0.7); ctx.stroke();
      continue;
    }
    if (p.kind === 'feather' && sprite('pickup/feather')) { // the painted feather, nose-first
      const fs = sprite('pickup/feather');
      ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.vy, p.vx) + Math.PI / 4); // the drawing points up-right
      const h = 30, w = h * (fs.meta.w / fs.meta.h);
      ctx.drawImage(fs.img, -w / 2, -h / 2, w, h);
      ctx.restore(); ctx.globalCompositeOperation = 'lighter';
      continue;
    }
    if (p.skin === 'shock') { // a floor shockwave: an inked half-moon of sulfur that you jump
      const d = Math.sign(p.vx) || 1;
      ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.translate(p.x, p.y + p.r); ctx.scale(d, 1);
      for (const [rad, col] of [[1.45, INK_LINE], [1.15, '#ffd23a'], [0.62, '#fff6c8']]) {
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-p.r * 1.1 * rad, 0); ctx.quadraticCurveTo(-p.r * 0.2 * rad, -p.r * 2.5 * rad, p.r * 1.7 * rad, -p.r * 0.1); ctx.lineTo(p.r * 1.7 * rad, 0); ctx.closePath(); ctx.fill();
      }
      ctx.restore(); ctx.globalCompositeOperation = 'lighter';
      continue;
    }
    if (p.kind === 'feather') { // Storm Feather dart: a bright streak along its flight
      const len = 0.03;
      ctx.strokeStyle = p.color; ctx.lineWidth = 6; ctx.globalAlpha = 0.35; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x - p.vx * len, p.y - p.vy * len); ctx.lineTo(p.x, p.y); ctx.stroke();
      ctx.strokeStyle = '#eafcff'; ctx.lineWidth = 2.5; ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.moveTo(p.x - p.vx * len * 0.6, p.y - p.vy * len * 0.6); ctx.lineTo(p.x, p.y); ctx.stroke();
      ctx.lineCap = 'butt';
      continue;
    }
    if (p.skin === 'rocket') { drawRocket(ctx, p, world.time); continue; }
    if (p.skin === 'bomb') { const bm = sprite('rig/bomb'); if (bm) { const h = p.r * 2.9, w = bm.meta.w * (h / bm.meta.h); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.sin(p.life * 9) * 0.35); ctx.drawImage(bm.img, -w / 2, -h * 0.6, w, h); ctx.restore(); continue; } }
    const ps = p.from === 'player' ? null : ((p.skin === 'shell' || p.skin === 'tank-shell') && sprite('rig/' + p.skin)) || sprite(p.turn ? 'pickup/boomerang' : p.skin === 'feather' ? 'pickup/feather' : p.from === 'boss' ? 'pickup/boss-bullet' : 'pickup/bullet');
    if (ps) { // painted shots fly nose-first (the drawings face right)
      ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.translate(p.x, p.y); ctx.rotate(p.turn ? p.life * 12 : Math.atan2(p.vy, p.vx) + (p.skin === 'feather' ? Math.PI / 4 : 0)); // the feather drawing points up-right
      const sz = p.r * (p.turn ? 4.2 : p.skin === 'feather' ? 3.8 : p.skin === 'shell' ? 2.2 : p.skin === 'tank-shell' ? 2.6 : 3.4);
      ctx.drawImage(ps.img, -sz * (ps.meta.w / ps.meta.h) / 2, -sz / 2, sz * (ps.meta.w / ps.meta.h), sz);
      ctx.restore(); ctx.globalCompositeOperation = 'lighter';
      continue;
    }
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
  // every slice ends at its own wall: the whole beam is clipped to that skyline
  if (b.rows) { // (plus the rounded muzzle cap the beam always started with)
    ctx.beginPath(); for (const r of b.rows) ctx.rect(b.dir > 0 ? b.x0 : b.x0 - r.len, r.y, r.len, r.h);
    const cr = b.h * (b.max ? 0.62 : 0.55) * 0.5 + 4; ctx.moveTo(b.x0 + cr, b.yC); ctx.arc(b.x0, b.yC, cr, 0, TAU); ctx.clip();
  }
  const sg = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
  const sa = a * (b.max ? 0.2 : 0.12);
  sg.addColorStop(0, 'rgba(159,232,255,0)'); sg.addColorStop(0.5, `rgba(159,232,255,${sa})`); sg.addColorStop(1, 'rgba(159,232,255,0)');
  ctx.fillStyle = sg; ctx.fillRect(b.x, b.y, b.w, b.h);
  // max shot: a brief white flash along the core, then decay
  if (b.max && b.life > b.maxLife - 0.06 && !INK) {
    const fg = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
    fg.addColorStop(0, 'rgba(255,255,255,0)'); fg.addColorStop(0.5, 'rgba(255,255,255,0.5)'); fg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = fg; ctx.fillRect(b.x, b.y, b.w, b.h);
  }
  const f = b.frac ?? 1, seed = frameSeed(time, 77);
  if (INK) { // Storm Ink: a FAT inked beam body that shows the whole hit area
    const bh = b.h * (b.max ? 0.62 : 0.55) * (0.55 + 0.45 * a), top = yC - bh / 2;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = Math.min(1, a * 1.4);
    // the painted beam body (fx-strips: two frames that flicker, the energy running along the shot), else the inked gradient band
    const frame = Math.floor(time * 18) & 1 ? 'fx/beam-2' : 'fx/beam-1';
    if (drawBand(ctx, frame, b.x0, b.x0 + b.dir * Math.max(...(b.rows || [{ len: b.len }]).map((r) => r.len)), yC, bh * 1.25, b.dir * time * 900)) {
      const mz = sprite('fx/beam-muzzle');
      // the flare at the gun: a small burst just in front of the ball (at Max Power the band is huge; the flare is not)
      if (mz) { const fs = Math.min(bh * 1.4, 96); drawSprite(ctx, mz, b.x0 + b.dir * fs * 0.45, yC, fs / mz.meta.h, b.dir); }
    } else {
      ctx.fillStyle = INK_LINE; ctx.fillRect(b.x, top - 3, b.w, bh + 6);
      ctx.beginPath(); ctx.arc(b.x0, yC, bh / 2 + 3, 0, TAU); ctx.fill(); // the muzzle cap
      const bg = ctx.createLinearGradient(0, top, 0, top + bh);
      bg.addColorStop(0, '#ffb000'); bg.addColorStop(0.22, '#ffd23a'); bg.addColorStop(0.5, '#fffdf2'); bg.addColorStop(0.78, '#ffd23a'); bg.addColorStop(1, '#ffb000');
      ctx.fillStyle = bg; ctx.fillRect(b.x, top, b.w, bh);
      ctx.beginPath(); ctx.arc(b.x0, yC, bh / 2, 0, TAU); ctx.fill();
      const ht = halftone(ctx);
      if (ht) { ctx.globalAlpha = a * 0.35; ctx.fillStyle = ht; ctx.fillRect(b.x, top, b.w, bh * 0.22); ctx.fillRect(b.x, top + bh * 0.78, b.w, bh * 0.22); }
    }
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1;
    // lightning crawling along the body edges, and arcs to every foe it struck
    for (let k = 0; k < 4; k++) {
      const ey = k & 1 ? top : top + bh;
      const xa = b.x0 + b.dir * b.len * (0.1 + 0.22 * k), xb = xa + b.dir * b.len * 0.25;
      strokeBolt(ctx, xa, ey, xb, ey, seed + k * 13, { amp: 10, w: 1.6, col: RC.beam, core: '#ffffff', alpha: a, seg: 14, thin: true });
    }
    let n = 0;
    for (const h of b.hits || []) {
      if (n++ > 8) break;
      const hx = h.x;
      strokeBolt(ctx, hx - b.dir * 30, clamp(h.y, b.y + 6, b.y + b.h - 6), h.x, h.y, seed + 90 + n, { amp: 16, w: 2.6, col: RC.beam, core: '#ffffff', alpha: a, branches: 2, seg: 10 });
    }
  }
  const w = INK ? (b.max ? 4 : 2 + f * 2) : (b.max ? 9 : 2.5 + f * 5);
  strokeBolt(ctx, b.x0, yC, x1, yC, seed, { amp: 8 + f * 14, w, col: b.max ? RC.beamMax : RC.beam, core: '#ffffff', alpha: a, branches: b.max ? 7 : 2 + ((f * 4) | 0), seg: 26 });
  // max: a fan of thinner bolts filling the band, converging on the muzzle
  if (b.max) for (const k of [-0.3, 0.3, -0.15, 0.15]) {
    strokeBolt(ctx, b.x0, yC, x1, yC + b.h * k, seed + ((k * 100) | 0), { amp: 10, w: 2.2, col: RC.beam, core: '#e8fbff', alpha: a * 0.7, branches: 1, seg: 30 });
  }
  // muzzle + impact glows
  for (const [x, r0] of [[b.x0, 18 + f * 22], [x1, 14 + f * 30]]) {
    const r = INK ? r0 * 0.55 : r0; // Storm Ink keeps the ink readable: small hot spots, not a white-out
    const g = ctx.createRadialGradient(x, yC, 0, x, yC, r * (b.max ? 2.2 : 1));
    g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(159,232,255,0)');
    ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, yC, r * (b.max ? 2.2 : 1), 0, TAU); ctx.fill();
  }
  ctx.restore();
  // where the beam's middle stops on a wall: the painted splash against it (beams that run out of reach just fade). Measured
  // against the beam's REACH: against its longest row, a wall that blocked the whole band showed no impact at all
  const imp = INK && beamStopped(b) && sprite('fx/beam-impact');
  if (imp) {
    const at = impactPlacement(x1, b.dir, b.h * (b.max ? 0.62 : 0.55), imp.meta);
    ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.4);
    drawSprite(ctx, imp, at.cx, yC, at.scale, b.dir);
    ctx.restore();
  }
};

/** Did the beam's centre line stop on something before its reach (a wall, a crystal, a breakable)? */
export const beamStopped = (b) => b.len < (b.reach ?? b.w) - 2;
/** fx/beam-impact's flat cut edge: this many source pixels in from the painting's leading side (measured on its alpha). */
export const IMPACT_EDGE_PX = 3;
/**
 * Where the beam's impact splash goes (owner, 5 Dec 2026): its flat cut edge ON the face that stopped the beam (`x1`), the
 * burst spraying back toward the shooter, never over the wall or the target; and 45 % smaller than it was (1.9 beam
 * heights tall, now 1.045). Returns the sprite's centre x and its scale.
 */
export const impactPlacement = (x1, dir, bandH, meta) => {
  const scale = (bandH * 1.9 * 0.55) / meta.h;
  return { cx: x1 - dir * ((meta.w / 2 - IMPACT_EDGE_PX) * scale), scale };
};

// ── The burst, aimed: where it will reach and what it will hit ───────────────────────────────────────────
// While the discharge is held, the world shows the answer before the release: a ring at the exact reach (it jumps out
// the moment a tap becomes a wave, and snaps white and pulsing when full), and a lock-on bracket on every foe, switch,
// trap, crystal or boss inside it, tied to the hero by a live dashed line.
const _lockAt = new WeakMap(); // target -> when its bracket snapped on
let _reachShown = 0;
const drawBurstAim = (ctx, world, skills, player, time) => {
  if (!skills || !skills.radialActive || !player.alive) { _reachShown = 0; return; }
  const charge = skills.radialCharge, rf = clamp(charge / TUNING.radialMaxHold, 0, 1);
  const big = rf > 0.25, full = rf >= 0.99;
  const reach = radialReach(charge);
  _reachShown = _reachShown ? _reachShown + (reach - _reachShown) * 0.3 : reach * 0.6; // it springs out, never snaps
  const R = _reachShown * (full ? 1 + 0.012 * Math.sin(time * 22) : 1);
  const x = player.cx, y = player.cy;
  const col = full ? '#e9fff9' : big ? '#2fe6c8' : '#ffd23a';
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // the ground it covers
  const g = ctx.createRadialGradient(x, y, R * 0.55, x, y, R);
  g.addColorStop(0, 'rgba(47,230,200,0)'); g.addColorStop(1, big ? `rgba(47,230,200,${full ? 0.2 : 0.13})` : 'rgba(255,210,58,0.14)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
  // the edge: marching ink dashes
  const dash = full ? [34, 12] : [22, 16];
  ctx.setLineDash(dash); ctx.lineDashOffset = -time * (full ? 190 : 80);
  for (const [c, w] of [[INK_LINE, full ? 13 : 10], [col, full ? 7 : 4.5]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke(); }
  ctx.setLineDash([]);
  // arrowheads pushing outward: this is a wave that LEAVES you
  const n = full ? 12 : 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + time * (full ? 0.9 : 0.4), push = ((time * 2.2 + i / n) % 1) * 14;
    ctx.save(); ctx.translate(x + Math.cos(a) * (R + 10 + push), y + Math.sin(a) * (R + 10 + push)); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-4, -10); ctx.lineTo(1, 0); ctx.lineTo(-4, 10); ctx.closePath();
    ctx.strokeStyle = INK_LINE; ctx.lineWidth = 5; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
    ctx.restore();
  }
  // lock-ons
  for (const t of radialTargets(world, x, y, charge)) {
    if (!_lockAt.has(t.o) || time - _lockAt.get(t.o).seen > 0.1) _lockAt.set(t.o, { at: time, seen: time });
    const k = _lockAt.get(t.o); k.seen = time;
    const snap = clamp((time - k.at) / 0.16, 0, 1), s = (t.r + 12) * (1.9 - 0.9 * snap), arm = s * 0.55;
    ctx.setLineDash([6, 10]); ctx.lineDashOffset = -time * 120; ctx.strokeStyle = 'rgba(47,230,200,0.6)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(t.x, t.y); ctx.stroke(); ctx.setLineDash([]);
    ctx.save(); ctx.translate(t.x, t.y); ctx.rotate((1 - snap) * 0.8 + Math.sin(time * 6) * 0.04);
    const ret = INK && sprite('prop/lock-on'); // the painted reticle (world-pieces), snapping in like the inked brackets did
    if (ret) { ctx.drawImage(ret.img, -s, -s, s * 2, s * 2); if (full) flashSprite(ctx, ret, 0, 0, (s * 2) / ret.meta.h, 1, 'centre', 0.35); ctx.restore(); continue; }
    for (const [c, w] of [[INK_LINE, 8], [full ? '#ffffff' : '#2fe6c8', 3.5]]) {
      ctx.strokeStyle = c; ctx.lineWidth = w;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.beginPath(); ctx.moveTo(sx * s, sy * (s - arm)); ctx.lineTo(sx * s, sy * s); ctx.lineTo(sx * (s - arm), sy * s); ctx.stroke(); }
    }
    ctx.restore();
  }
  ctx.restore();
};

// ── Radial: the discharge shockwave ───────────────────────────────────────────────────────────────────────
// A thick inked ring of teal light running outward: a dark outer contour, a bright teal band with a white
// lip on its leading edge, a soft wake that trails inside it, two echo rings behind, and crackling forks that
// ride the band. Everything it touches gets a spoke. A tap is the same wave, small and quick, in sulfur.
const drawRadial = (ctx, world, time, view) => {
  const r = world.radial; if (!r || r.r < 2) return;
  const life01 = clamp(r.life / r.maxLife, 0, 1), a = Math.pow(life01, 0.55), grow = clamp(1 - life01, 0, 1); // it stays bold most of its life, then goes
  const big = r.big;
  const band = Math.max(9, Math.min(40, r.r * (big ? 0.1 : 0.16))) * (0.65 + life01 * 0.6); // thins as it spreads, never to a hairline // thins as it spreads
  const main = big ? '#1fd3b6' : '#ffd23a', pale = big ? '#c8fff0' : '#fff2a8', dark = big ? '#0b6f78' : '#a86a00';
  ctx.save();
  // the painted ring (hero-fx: gold for a tap, teal for a big wave), scaled to the front; else the inked band below
  const ringArt = INK && sprite(big ? 'fx/ring-big' : 'fx/ring-tap');
  if (!ringArt) {
    // the dark ink contour first, so the light sits on top of a line
    ctx.globalAlpha = a * 0.95; ctx.lineJoin = 'round';
    ctx.strokeStyle = INK_LINE; ctx.lineWidth = band + 7; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, TAU); ctx.stroke();
    ctx.strokeStyle = dark; ctx.lineWidth = band + 2; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, TAU); ctx.stroke();
  }
  ctx.globalCompositeOperation = 'lighter';
  // the wake: a gradient that trails inside the front
  const w0 = Math.max(0, r.r - Math.max(60, r.r * 0.45));
  const wg = ctx.createRadialGradient(r.x, r.y, w0, r.x, r.y, r.r);
  wg.addColorStop(0, big ? 'rgba(31,211,182,0)' : 'rgba(255,210,58,0)'); wg.addColorStop(1, big ? 'rgba(31,211,182,0.42)' : 'rgba(255,210,58,0.4)');
  ctx.globalAlpha = a * 0.85; ctx.fillStyle = wg; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, TAU); ctx.fill();
  // the band, then the white lip on its leading edge (or the painted ring, laid on with its own ink)
  if (ringArt) {
    ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a;
    ctx.translate(r.x, r.y); ctx.rotate(time * 0.6); // it turns slowly: the painted crackle never sits still
    const d = (r.r + band * 0.5) * 2;
    ctx.drawImage(ringArt.img, -d / 2, -d / 2, d, d);
    ctx.restore();
  } else {
    ctx.globalAlpha = a; ctx.strokeStyle = main; ctx.lineWidth = band; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, TAU); ctx.stroke();
    ctx.globalAlpha = a * 0.9; ctx.strokeStyle = pale; ctx.lineWidth = Math.max(2, band * 0.38);
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r + band * 0.16, 0, TAU); ctx.stroke();
  }
  // echo rings that follow the front
  for (let k = 1; k <= (big ? 2 : 1); k++) {
    const er = r.r - k * (big ? 46 : 30) * (0.6 + grow * 0.6); if (er < 6) continue;
    ctx.globalAlpha = a * (0.45 / k); ctx.strokeStyle = main; ctx.lineWidth = Math.max(1.5, band * (0.45 / k));
    ctx.beginPath(); ctx.arc(r.x, r.y, er, 0, TAU); ctx.stroke();
  }
  // forks that ride the band
  // (short hops along the ring, only where the camera can see them: a chord across a huge ring would cut the screen)
  const hop = big ? 80 : 60, n = Math.max(8, Math.ceil((TAU * r.r) / hop)), seed = frameSeed(time, 333), da = TAU / n;
  for (let i = 0; i < n; i++) {
    const a0 = i * da + time * 0.8, a1 = a0 + da * 0.9;
    if (view) {
      const mx = r.x + Math.cos(a0 + da / 2) * r.r, my = r.y + Math.sin(a0 + da / 2) * r.r;
      if (mx < view.camX - hop || mx > view.camX + view.w + hop || my < view.camY - hop || my > view.camY + view.h + hop) continue;
    }
    strokeBolt(ctx, r.x + Math.cos(a0) * r.r, r.y + Math.sin(a0) * r.r, r.x + Math.cos(a1) * r.r, r.y + Math.sin(a1) * r.r, seed + i, { amp: 5 + band * 0.5, w: big ? 2.4 : 1.8, col: main, core: '#ffffff', alpha: a, seg: 8 });
  }
  // spokes to everything it touched
  let k = 0;
  for (const o of r.hit) {
    if (k++ > 8) break;
    strokeBolt(ctx, r.x, r.y, o.x + (o.w || 0) / 2, o.y + (o.h || 0) / 2, seed + 50 + k, { amp: 14, w: 2, col: main, core: '#ffffff', alpha: a * 0.9, branches: 1, seg: 16 });
  }
  // the bang at the start: a white flash that dies in a tenth of a second
  if (grow < 0.18) { const f = 1 - grow / 0.18; ctx.globalAlpha = f * 0.7; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(r.x, r.y, Math.max(r.r * 0.6, 24), 0, TAU); ctx.fill(); }
  ctx.restore();
};

// ── The discharge, charging: a pressure dial that is nothing like the shot's ring ─────────────────────────
// The shot (left click) fills a ring of six cells. The discharge (right click) is a SHOCKWAVE, so its read-out is
// pressure: a teal ink ring that swells outward with the hold, eight stubby spikes that stand up around it, rings
// imploding into the ball (the harder you hold, the faster and denser they come), and a tick on the dial at the
// point where a tap becomes a big wave. At full, the dial flashes white and pulses: let go.
const drawDischargeDial = (ctx, R, rf, time) => {
  const big = rf > 0.25, full = rf >= 0.99;
  const appear = clamp(rf * 10, 0, 1);
  const Rr = R * (1.55 + rf * 1.25) * (full ? 1 + 0.04 * Math.sin(time * 34) : 1);
  const col = full ? '#d9fff5' : '#1fd3b6', deep = '#0b6f78';
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // imploding rings: they fall INTO the ball, the opposite of the shot's outward sparks
  const rings = 2 + Math.round(rf * 3), speed = 0.9 + rf * 1.8;
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < rings; i++) {
    const ph = (time * speed + i / rings) % 1, r = Rr * (1.9 - ph * 1.35);
    ctx.globalAlpha = appear * Math.sin(ph * Math.PI) * (0.35 + rf * 0.45);
    ctx.strokeStyle = '#7bf5d8'; ctx.lineWidth = 1.5 + (1 - ph) * 3;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
  }
  // the soft pressure glow inside the dial
  const g = ctx.createRadialGradient(0, 0, R * 0.8, 0, 0, Rr * 1.15);
  g.addColorStop(0, 'rgba(31,211,182,0)'); g.addColorStop(0.7, `rgba(31,211,182,${0.14 + rf * 0.2})`); g.addColorStop(1, 'rgba(31,211,182,0)');
  ctx.globalAlpha = appear; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, Rr * 1.15, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  // the ink dial: a dark track, a teal arc that fills clockwise with the hold, an ink contour. The painted dial face (hero-fx)
  // is the track and its eight dark spikes; the fill, the notch and the spikes that stand up as it fills are drawn on top.
  ctx.globalAlpha = appear;
  const face = INK && sprite('fx/dial-face');
  if (face) { const d = (Rr + R * 0.42) * 2; ctx.drawImage(face.img, -d / 2, -d / 2, d, d); }
  else {
    ctx.strokeStyle = INK_LINE; ctx.lineWidth = Math.max(7, R * 0.3); ctx.beginPath(); ctx.arc(0, 0, Rr, 0, TAU); ctx.stroke();
    ctx.strokeStyle = deep; ctx.lineWidth = Math.max(4, R * 0.17); ctx.beginPath(); ctx.arc(0, 0, Rr, 0, TAU); ctx.stroke();
  }
  ctx.strokeStyle = col; ctx.lineWidth = Math.max(4, R * 0.17);
  ctx.beginPath(); ctx.arc(0, 0, Rr, -Math.PI / 2, -Math.PI / 2 + rf * TAU); ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = appear * 0.7; ctx.lineWidth = Math.max(1.5, R * 0.05);
  ctx.beginPath(); ctx.arc(0, 0, Rr, -Math.PI / 2, -Math.PI / 2 + rf * TAU); ctx.stroke();
  // the tap threshold: a notch where the wave turns big
  const ta = -Math.PI / 2 + 0.25 * TAU;
  ctx.globalAlpha = appear; ctx.strokeStyle = big ? '#ffffff' : '#ffd23a'; ctx.lineWidth = Math.max(3, R * 0.11);
  ctx.beginPath(); ctx.moveTo(Math.cos(ta) * (Rr - R * 0.2), Math.sin(ta) * (Rr - R * 0.2)); ctx.lineTo(Math.cos(ta) * (Rr + R * 0.24), Math.sin(ta) * (Rr + R * 0.24)); ctx.stroke();
  // eight spikes that stand up as it fills, then flare at full
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + (i / 8) * TAU, lit = rf * 8 > i;
    if (face && !lit) continue; // the painted face carries the resting spikes
    const h = R * (lit ? 0.3 + 0.3 * rf + (full ? 0.18 * Math.abs(Math.sin(time * 30 + i)) : 0) : 0.12);
    const x0 = Math.cos(a) * (Rr + R * 0.12), y0 = Math.sin(a) * (Rr + R * 0.12), x1 = Math.cos(a) * (Rr + R * 0.12 + h), y1 = Math.sin(a) * (Rr + R * 0.12 + h);
    const nx = -Math.sin(a) * R * 0.1, ny = Math.cos(a) * R * 0.1;
    ctx.beginPath(); ctx.moveTo(x0 + nx, y0 + ny); ctx.lineTo(x1, y1); ctx.lineTo(x0 - nx, y0 - ny); ctx.closePath();
    ctx.fillStyle = lit ? col : deep; ctx.globalAlpha = appear; ctx.fill();
    ctx.strokeStyle = INK_LINE; ctx.lineWidth = Math.max(2, R * 0.06); ctx.stroke();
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

// ── The hero, Storm Ink: a ball of lightning with a face ─────────────────────
// No limbs, no painted shadow: a limbed body needs painted cycles that never
// match frame to frame, and a ball reads in one glance at any size. It is DRAWN,
// not painted, so every frame is the same character (ANIMATE.md). The motion:
//  - it ROLLS: the ink lightning inside it turns with the distance travelled,
//  - it squashes from its contact point (landing, wall slide) and stretches in flight,
//  - its lightning GRIPS the surface it touches (floor, wall) with short live bolts,
//  - the face stays upright and looks where it is going; it blinks, squints when
//    hit, frowns while charging and droops when the Volt runs low.
const HERO = { roll: 0, x: NaN, t: -1, gold: false, px: 1, riding: false }; // px: canvas pixels per world unit (the baked ball is drawn at that resolution)
const HERO_R = 0.64;         // ball radius in box-heights (the box is 34×42)
const BALL_SEEDS = [11, 37, 73]; // the inner lightning keeps its shape so the roll reads

// A PAINTED bolt (the hero-bolts sheet) laid from (x0,y0) to (x1,y1): the drawing's base at the start, its tip at the end.
// Which drawing, and a little length jitter, re-roll a few times a second so the arcs crackle instead of sliding.
const PAINTED_ARC = ['fx/hero-bolt-1', 'fx/hero-bolt-5', 'fx/hero-crackle', 'fx/hero-bolt-5'];
const paintedArc = (ctx, x0, y0, x1, y1, time, k, alpha = 1, thick = 1) => {
  const len = Math.hypot(x1 - x0, y1 - y0);
  if (len < 6) return true;
  const tick = Math.floor(time * 9 + k * 2.3);
  const spr = sprite(PAINTED_ARC[Math.floor(hash1(tick * 5 + k * 7) * PAINTED_ARC.length) % PAINTED_ARC.length]);
  if (!spr) return false;
  const L = len * (0.92 + hash1(tick + k) * 0.2), h = clamp(spr.meta.h * (L / spr.meta.w) * thick, 7, 16); // a thread to the surface, never a fat wedge across the hero
  const pop = 0.75 + 0.25 * Math.min(1, (time * 9 + k * 2.3 - tick) * 4);
  ctx.save(); ctx.translate(x0, y0); ctx.rotate(Math.atan2(y1 - y0, x1 - x0)); ctx.globalAlpha *= alpha;
  ctx.drawImage(spr.img, 0, -h / 2 * pop, L * pop, h * pop);
  ctx.restore();
  return true;
};
// An ENEMY's (or a machine's) arc: the hero's own painted bolts, so every lightning in the game is one drawing; the stroked bolt only until they are in.
export const zapArc = (ctx, x0, y0, x1, y1, time, k, o, thick = 1.2) => {
  if (INK) {
    const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'source-over';
    const ok = paintedArc(ctx, x0, y0, x1, y1, time, k, o.alpha ?? 1, thick);
    ctx.globalCompositeOperation = op;
    if (ok) return;
  }
  strokeBolt(ctx, x0, y0, x1, y1, frameSeed(time, k), o);
};
const gripBolt = (ctx, x0, y0, x1, y1, time, k, vf) => {
  if (paintedArc(ctx, x0, y0, x1, y1, time, k + 40, 0.9 + vf * 0.1, 0.8)) { ctx.fillStyle = '#fff8dc'; ctx.globalAlpha = 0.9; ctx.fillRect(x1 - 1.5, y1 - 1.5, 3, 3); return; }
  strokeBolt(ctx, x0, y0, x1, y1, frameSeed(time, k), { amp: 8, w: 0.8 + vf * 0.6, col: RC.arc, core: '#fff8dc', alpha: 0.55 + vf * 0.4, seg: 4, thin: true });
  ctx.fillStyle = '#fff8dc'; ctx.globalAlpha = 0.9; ctx.fillRect(x1 - 1.5, y1 - 1.5, 3, 3); // the spark where it bites
};

// ── The charge, painted: a capacitor ring that fills cell by cell ────────────
// The ring fades in around the ball, its six cells light one after another with
// lightning, sparks spiral INTO the ball (more as it fills), orbs orbit from half
// charge, and at full the cells go white-hot teal under a pulsing lightning crown.
const CHARGE_CELLS = 6;
/**
 * THE HERO'S CHARGE RING AS A HELPER (owner, 5 Dec 2026: "add the indicator the player uses, the 6 yellowish pockets and the
 * light-blue tint at full charge, everywhere the charged shot is taught, so the player can relate to his character"): the very
 * ring drawn round the ball while the shot is held, centred at (x, y) with its cells on a circle of radius r. `prog` 0..1 fills it;
 * at 1 the cells go light blue under the crown. Its frame shows even at 0 (the six empty pockets). Every lesson, tip, hint and
 * demo that teaches the charged shot draws this — never a plain arc.
 */
export const drawChargeGauge = (ctx, x, y, r, prog, time) => {
  // ABOARD THE ROBOT NOTHING CHARGES (owner, 14 Dec 2026): its plain punch already hits hard, so the ring — drawn round the
  // robot's fist icon by the coach and the tips — taught a hold that does nothing there. Every helper ring goes while it is driven.
  if (HERO.riding) return;
  ctx.save(); ctx.translate(x, y);
  drawChargeRing(ctx, r / 1.7, clamp(prog, 0, 1), prog >= 1, time, null, true);
  ctx.restore();
};
/** Whether the helper rings are hidden (the robot is being driven). */
export const chargeRingsHidden = () => HERO.riding;
/** For tests and for a renderer that has not drawn a frame yet: say whether the robot is being driven. */
export const setRidingForRings = (on) => { HERO.riding = !!on; };
/** A helper that is not tied to a held input loops the charge: it fills over CHARGE_HINT.fill, then holds full. 0..1. */
export const chargeLoop = (t) => { const u = ((t % (CHARGE_HINT.fill + CHARGE_HINT.hold)) + CHARGE_HINT.fill + CHARGE_HINT.hold) % (CHARGE_HINT.fill + CHARGE_HINT.hold); return u >= CHARGE_HINT.fill ? 1 : u / CHARGE_HINT.fill; };
const drawChargeRing = (ctx, R, cf, full, time, skills, always = false) => {
  const frame = sprite('fx/charge-ring'), cell = sprite('fx/charge-cell');
  const Rr = R * 1.7;
  if (!frame || !cell) { // fallback: the plain arc
    ctx.globalAlpha = 0.9; ctx.strokeStyle = full ? (Math.sin(time * 40) > 0 ? '#ffffff' : RC.voltHi) : RC.beam; ctx.lineWidth = 3 + cf * 4;
    ctx.beginPath(); ctx.arc(0, 0, Rr, -Math.PI / 2, -Math.PI / 2 + cf * TAU); ctx.stroke(); ctx.globalAlpha = 1;
    return;
  }
  ctx.save();
  const appear = always ? 1 : clamp(cf * 8, 0, 1); // pops in over the first moment of a charge (a helper's is always up)
  const pop = 0.7 + 0.3 * appear + (full ? 0.05 * Math.sin(time * 30) : 0);
  ctx.scale(pop, pop);
  // the full-charge crown, behind everything
  const crown = full && sprite('fx/charge-crown');
  if (crown) { ctx.save(); ctx.rotate(time * 1.5); ctx.globalAlpha = 0.85 + 0.15 * Math.sin(time * 25); const d = Rr * 2.9; ctx.drawImage(crown.img, -d / 2, -d / 2, d, d); ctx.restore(); }
  ctx.globalAlpha = appear;
  const fd = Rr * 2.35;
  ctx.save(); ctx.rotate(-time * 0.6); ctx.drawImage(frame.img, -fd / 2, -fd / 2, fd, fd); ctx.restore();
  const hot = full && sprite('fx/charge-cell-hot');
  const lit = cf * CHARGE_CELLS;
  for (let i = 0; i < CHARGE_CELLS; i++) {
    const k = clamp(lit - i, 0, 1); if (k <= 0) break;
    const a = -Math.PI / 2 + (i + 0.5) * (TAU / CHARGE_CELLS);
    const c = hot || cell, cw = Rr * 1.12, ch = cw * (c.meta.h / c.meta.w);
    ctx.save(); ctx.rotate(a + Math.PI / 2); ctx.translate(0, -Rr * 1.0);
    ctx.globalAlpha = appear * (k < 1 ? 0.35 + 0.5 * Math.abs(Math.sin(time * 24)) : 1); // the filling cell flickers
    const sc = k < 1 ? 0.85 + 0.15 * k : 1;
    ctx.drawImage(c.img, -cw * sc / 2, -ch * sc / 2, cw * sc, ch * sc);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  // sparks spiral in; orbs orbit once past half
  const spark = sprite('fx/spark'), orb = sprite('fx/charge-orb');
  if (spark) {
    const n = 3 + Math.round(cf * 6);
    for (let k = 0; k < n; k++) {
      const ph = (time * (1.6 + cf * 1.4) + k / n) % 1;
      const r = Rr * (1.9 - ph * 1.35), ang = k * 2.39996 + ph * 2.2;
      const sz = R * (0.55 - ph * 0.3);
      ctx.globalAlpha = Math.min(1, ph * 4) * (1 - ph * 0.4);
      ctx.drawImage(spark.img, Math.cos(ang) * r - sz / 2, Math.sin(ang) * r - sz / 2, sz, sz);
    }
  }
  if (orb && cf > 0.5) {
    const m = full ? 4 : cf > 0.75 ? 3 : 2;
    for (let k = 0; k < m; k++) {
      const ang = time * (full ? 6 : 3.5) + (k / m) * TAU, sz = R * 0.42;
      ctx.globalAlpha = 0.95;
      ctx.drawImage(orb.img, Math.cos(ang) * Rr * 1.3 - sz / 2, Math.sin(ang) * Rr * 1.3 - sz / 2, sz, sz);
    }
  }
  ctx.restore();
};

// The hero's own lightning: arcs that jump off the fluff. Slot k re-rolls its angle and length ~14 times a
// second, so the crackle never repeats and never turns with the roll. More Volt, more arcs; drained, a few
// weak grey ones; hit, they all flare white.
const hash1 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// The living lightning: PAINTED bolts (Art Desk, hero-bolts sheet) that crackle around the fluff. Each slot re-rolls
// every ~0.1-0.2 s (a different bolt, angle and length, sometimes none), pops in with a little overshoot and
// shivers while it stands. They never turn with the roll. More Volt = more and longer bolts; drained = a few small
// dull ones; overcharged = the hot white-gold bolts and sparks.
const BOLT_NORMAL = ['fx/hero-bolt-1', 'fx/hero-bolt-5', 'fx/hero-bolt-1', 'fx/hero-crackle', 'fx/hero-bolt-5'];
const BOLT_HOT = ['fx/hero-bolt-6', 'fx/hero-bolt-1', 'fx/hero-bolt-6', 'fx/hero-spark', 'fx/hero-bolt-5'];
const drawBallArcs = (ctx, R, time, vf, p, lowV, flash) => {
  const over = !!p.over, form = HERO.form || 0, tint = form ? FORMS[form].bolt : null;
  const n = lowV || (TUNING.lite && !form) ? 3 : form ? 3 + form * 2 : 4 + Math.round(clamp(vf, 0, 1.5) * 1.5) + (over ? 2 : 0) + (flash ? 2 : 0);
  const pool = (over || flash ? BOLT_HOT : BOLT_NORMAL).map((k) => ({ k, s: sprite(k) })).filter((e) => e.s);
  if (!pool.length) return drawBallArcsInk(ctx, R, time, vf, p, lowV, flash);
  const rate = lowV ? 5 : 8;
  ctx.save();
  for (let k = 0; k < n; k++) {
    const per = 1 / (rate * (0.8 + hash1(k * 17) * 0.5)); // each slot has its own clock
    const t0 = time + hash1(k * 29) * 3, tick = Math.floor(t0 / per), ph = (t0 / per) - tick; // ph 0..1 within the roll
    if (hash1(tick * 7 + k) < (lowV ? 0.45 : 0.14)) continue; // gaps: it crackles, it does not glow evenly
    const pick = pool[Math.floor(hash1(tick * 5 + k * 3) * pool.length) % pool.length], spr = pick.s;
    const a = (k / n) * TAU + (hash1(tick + k * 13) - 0.5) * (TAU / n) * 0.9;
    const grow = 0.8 + hash1(tick * 3 + k) * (over ? 0.4 : 0.25);
    const pop = ph < 0.3 ? 0.6 + 0.48 * (ph / 0.3) : ph < 0.45 ? 1.08 - 0.08 * ((ph - 0.3) / 0.15) : 1; // overshoot, settle
    const fade = ph > 0.82 ? 1 - (ph - 0.82) / 0.18 * 0.6 : 1;
    const shiver = Math.sin(time * 61 + k * 4) * 0.05;
    // the bolts frame the face, they never outgrow it: at most about one radius long, and never a fat wedge
    const L = R * (lowV ? 0.9 : 1.15) * (1 + form * 0.1) * grow * pop * (pick.k === 'fx/hero-spark' ? 0.65 : 1);
    const img = tinted(pick.k, spr.img, tint);
    const w = L, h = Math.min(R * 0.5, spr.meta.h * (L / spr.meta.w));
    ctx.save();
    ctx.rotate(a + shiver); ctx.translate(R * 0.72, 0); // the base sits just inside the fluff, the tip points away
    ctx.globalAlpha = (lowV ? 0.7 : 1) * fade;
    ctx.drawImage(img, 0, -h / 2, w, h);
    if (flash) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6; ctx.drawImage(img, 0, -h / 2, w, h); }
    ctx.restore();
  }
  ctx.restore();
};

const drawBallArcsInk = (ctx, R, time, vf, p, lowV, flash) => {
  const n = lowV ? 3 : 5 + Math.round(clamp(vf, 0, 1.5) * 3) + (p.over ? 3 : 0) + (flash ? 3 : 0);
  const core = flash ? '#ffd2c8' : lowV ? '#b8bccb' : p.over ? '#fffdf2' : '#ffe680';
  const rim = flash ? '#e8302a' : lowV ? '#7a7f90' : '#ffb000';
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (let k = 0; k < n; k++) {
    const tick = Math.floor(time * (lowV ? 6 : 14) + k * 3.7);
    if (hash1(tick * 7 + k) < (lowV ? 0.5 : 0.18)) continue; // gaps: it crackles, it does not glow evenly
    const a = (k / n) * TAU + (hash1(tick + k * 13) - 0.5) * (TAU / n) * 1.3;
    const len = R * (0.35 + hash1(tick * 3 + k) * (p.over ? 0.8 : 0.55));
    const segs = 3;
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, r = R * 0.9 + len * t, j = i === 0 ? 0 : (hash1(tick + k * 31 + i * 5) - 0.5) * R * 0.6;
      const px = Math.cos(a) * r - Math.sin(a) * j, py = Math.sin(a) * r + Math.cos(a) * j;
      pts.push(px, py);
    }
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.strokeStyle = INK_LINE; ctx.lineWidth = Math.max(4, R * 0.15); ctx.stroke();
    ctx.strokeStyle = rim; ctx.lineWidth = Math.max(2.4, R * 0.085); ctx.stroke();
    ctx.strokeStyle = core; ctx.lineWidth = Math.max(1.2, R * 0.035); ctx.stroke();
  }
  ctx.restore();
};

// The hero's body: a ball of static-electric FLUFF, drawn in code so it can breathe. Two rings of soft inked tufts
// around a cream core; the tufts sway and puff on their own clocks, stand up when overcharged, go limp and grey
// when drained, and flatten on a hit. The ring turns with the roll; the lightning arcs and the face do not.
const fluffLive = (ctx, R, roll, time, vf, p, lowV, flash, cf = 0, rf = 0, loop = false) => {
  // loop: the sway runs at whole multiples of the loop's base frequency, so time T lands back on time 0 (the baked ball, below)
  const W = TAU / FLUFF_T, fq = (f) => (loop ? Math.max(1, Math.round(f / W)) * W : f);
  const over = !!p.over;
  const form = HERO.form || 0;
  const puff = form ? 1.2 + form * 0.14 + HERO.power * 0.2 : (lowV ? 0.55 : over ? 1.35 : 0.9 + clamp(vf, 0, 1) * 0.2) * (1 + cf * 0.28 + rf * 0.18);
  let rimC = flash ? '#ff4a36' : lowV ? '#8a8fa0' : over ? '#ffe680' : '#ffcb2e';
  let midC = flash ? '#ff9a88' : lowV ? '#c9ccd6' : over ? '#fff3b0' : '#ffe27a';
  let tipC = flash ? '#d81e1e' : lowV ? '#6f7486' : over ? '#ffffff' : '#ffb000';
  if (HERO.gold && !flash && !lowV) { rimC = '#ffb400'; midC = '#fff2b4'; tipC = '#d97a00'; } // the golden hero (a golden core unlocks it)
  // the charge repaints the ball: the shot heats it from sulfur to electric ice-blue (white-hot, shuddering at
  // full); the discharge floods it teal. Both ease in, so a tap shows nothing and a long hold shows everything.
  if (form) { rimC = FORMS[form].rim; midC = FORMS[form].mid; tipC = FORMS[form].tip; }
  else if (!flash) {
    const k = clamp(cf, 0, 1), kb = k * k * (3 - 2 * k) * (k >= 0.99 ? 0.85 + 0.15 * Math.sin(time * 38) : 1);
    if (kb > 0) { rimC = mix(rimC, '#8fdcff', kb); midC = mix(midC, '#e2f8ff', kb); tipC = mix(tipC, '#2f9bff', kb); }
    const q = clamp(rf, 0, 1), kr = q * q * (3 - 2 * q);
    if (kr > 0) { rimC = mix(rimC, '#5fe9cf', kr); midC = mix(midC, '#d2fff1', kr); tipC = mix(tipC, '#12b79c', kr); }
  }
  const lite = TUNING.lite && !form;
  const rings = lite ? [{ n: 15, base: 0.82, len: 0.26, off: 0, ph: 2.1 }]
    : [{ n: 17, base: 0.84, len: 0.2, off: 0.5, ph: 0 }, { n: 15, base: 0.8, len: 0.26, off: 0, ph: 2.1 }];
  const shapes = [];
  for (const g of rings) for (let i = 0; i < g.n; i++) {
    const h = hash1(i * 9.7 + g.ph), a = ((i + g.off) / g.n) * TAU + roll;
    const sway = Math.sin(time * fq(2.2 + h * 1.6) + i * 1.7 + g.ph) * 0.14;
    // powering up, the tufts on top stand tall like a fighter's hair
    const hair = form ? 1 + Math.max(0, -Math.sin(a)) ** 2 * (0.7 + form * 0.7) * (0.7 + h * 0.6) : 1;
    const len = R * g.len * (0.7 + h * 0.6) * puff * (1 + 0.12 * Math.sin(time * fq(3.1) + i)) * hair;
    shapes.push({ a: a + sway * 0.4, bw: (TAU / g.n) * 0.62, r0: R * g.base, r1: R * g.base + len, bend: sway });
  }
  const path = (s) => {
    const ax = Math.cos(s.a - s.bw / 2) * s.r0, ay = Math.sin(s.a - s.bw / 2) * s.r0;
    const bx = Math.cos(s.a + s.bw / 2) * s.r0, by = Math.sin(s.a + s.bw / 2) * s.r0;
    const tx = Math.cos(s.a + s.bend) * s.r1, ty = Math.sin(s.a + s.bend) * s.r1;
    const mx = Math.cos(s.a) * (s.r0 + (s.r1 - s.r0) * 0.55), my = Math.sin(s.a) * (s.r0 + (s.r1 - s.r0) * 0.55);
    const nx = -Math.sin(s.a), ny = Math.cos(s.a), w = (s.r1 - s.r0) * 0.36;
    ctx.beginPath(); ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(mx + nx * (-w), my + ny * (-w), tx, ty);
    ctx.quadraticCurveTo(mx + nx * w, my + ny * w, bx, by); ctx.closePath();
  };
  ctx.lineJoin = 'round';
  // pass 1: the ink silhouette (every tuft and the core, stroked heavy)
  ctx.strokeStyle = INK_LINE; ctx.lineWidth = Math.max(4, R * 0.13);
  for (const s of shapes) { path(s); ctx.stroke(); }
  ctx.beginPath(); ctx.arc(0, 0, R * 0.9, 0, TAU); ctx.stroke();
  // pass 2: the fills, back to front, so the inner strokes disappear and only the contour stays
  // one shading per ring of tufts (the tufts of a ring differ by a fifth in length: not visible, and 30 gradients a frame is)
  let shared = null, sharedBase = -1;
  for (const s of shapes) {
    if (!shared || (!lite && s.r0 !== sharedBase)) {
      sharedBase = s.r0;
      shared = ctx.createRadialGradient(0, 0, s.r0 * 0.9, 0, 0, s.r1);
      shared.addColorStop(0, midC); shared.addColorStop(1, tipC);
    }
    ctx.fillStyle = shared; path(s); ctx.fill();
  }
  const cg = ctx.createRadialGradient(0, 0, R * 0.05, 0, 0, R * 0.92);
  cg.addColorStop(0, flash ? '#ffe1da' : lowV ? '#eceae2' : '#fffdf2'); cg.addColorStop(0.62, midC); cg.addColorStop(1, rimC);
  ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, R * 0.9, 0, TAU); ctx.fill();
  // a few ink fur-flicks on the core, turning with the roll
  ctx.strokeStyle = 'rgba(120,80,10,0.35)'; ctx.lineWidth = Math.max(1.5, R * 0.04); ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + roll * 1.0 + 0.4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.62, Math.sin(a) * R * 0.62); ctx.lineTo(Math.cos(a + 0.12) * R * 0.8, Math.sin(a + 0.12) * R * 0.8); ctx.stroke(); }
};

// The BAKED ball (#perf-2): the live fluff is ~100 path calls and 30 gradients a frame. In its everyday states (normal, drained, overcharged,
// golden: no charge, no flash, no suit) the sway is a loop, so it is drawn once per loop step into small canvases and replayed as two
// cross-faded images, turned by the roll. Charging, a hit flash and the suit forms draw live; so does a device that cannot make the canvases.
const FLUFF_N = 16, FLUFF_T = 4.8, FLUFF_HALF = 1.75, FLUFF_SETS = 8;
const _fluffSets = new Map();
onCanvasReset(() => _fluffSets.clear());
let _fluffPx = 0, _fluffBakes = 0;
const fluffSet = (R, p, lowV, vfq, px) => {
  if (px !== _fluffPx) { _fluffSets.clear(); _fluffPx = px; }
  const key = `${Math.round(R * 10)}|${lowV ? 'low' : p.over ? 'over' : HERO.gold ? 'gold' : 'n'}|${vfq}|${TUNING.lite ? 1 : 0}`;
  let set = _fluffSets.get(key);
  if (set) { _fluffSets.delete(key); _fluffSets.set(key, set); return set; } // most recent last
  if (_fluffSets.size >= FLUFF_SETS) _fluffSets.delete(_fluffSets.keys().next().value);
  set = { frames: new Array(FLUFF_N).fill(null), S: Math.ceil(2 * FLUFF_HALF * R * px), vf: vfq / 2, px, lowV, over: !!p.over, gold: HERO.gold };
  _fluffSets.set(key, set);
  return set;
};
const bakeFluffFrame = (set, k, R, p) => {
  const c = document.createElement('canvas'); c.width = c.height = set.S;
  const x = c.getContext('2d'); if (!x) return null;
  x.translate(set.S / 2, set.S / 2); x.scale(set.px, set.px);
  const wasGold = HERO.gold; HERO.gold = set.gold;
  fluffLive(x, R, 0, (k / FLUFF_N) * FLUFF_T, set.vf, p, set.lowV, false, 0, 0, true);
  HERO.gold = wasGold;
  _fluffBakes++;
  return c;
};
const fluffBody = (ctx, R, roll, time, vf, p, lowV, flash, cf = 0, rf = 0) => {
  if (flash || cf > 0 || rf > 0 || HERO.form || PERF.skip.bake) return fluffLive(ctx, R, roll, time, vf, p, lowV, flash, cf, rf);
  const px = Math.min(3, Math.max(1, Math.round(HERO.px * 4) / 4));
  const set = fluffSet(R, p, lowV, lowV || p.over ? 0 : Math.round(clamp(vf, 0, 1) * 2), px);
  const ph = ((time % FLUFF_T) + FLUFF_T) % FLUFF_T / FLUFF_T * FLUFF_N, k0 = Math.floor(ph) % FLUFF_N, f = ph - Math.floor(ph), k1 = (k0 + 1) % FLUFF_N;
  if (!set.frames[k0]) set.frames[k0] = bakeFluffFrame(set, k0, R, p); // at most one new frame a draw
  else if (!set.frames[k1]) set.frames[k1] = bakeFluffFrame(set, k1, R, p);
  const a = set.frames[k0], b = set.frames[k1];
  if (!a) return fluffLive(ctx, R, roll, time, vf, p, lowV, flash, cf, rf);
  const half = set.S / 2 / px;
  ctx.save(); ctx.rotate(roll);
  ctx.drawImage(a, -half, -half, half * 2, half * 2);
  if (b && f > 0.02) { ctx.globalAlpha = f; ctx.drawImage(b, -half, -half, half * 2, half * 2); }
  ctx.restore();
};
export const fluffStats = () => ({ sets: _fluffSets.size, bakes: _fluffBakes });

const drawInkBall = (ctx, p, skills, time, cx, vf, cf, full) => {
  const R = p.h * HERO_R;
  const floorY = p.y + p.h;
  // roll by the distance travelled (a respawn or teleport resets it)
  const dx = p.cx - HERO.x;
  if (time > HERO.t && Math.abs(dx) < R * 3) HERO.roll += dx / R;
  else if (!(time > HERO.t)) HERO.roll = 0;
  if (!p.onGround && Math.abs(dx) < 0.01) HERO.roll += (p.facing || 1) * 0.02; // drift spin in the air
  HERO.x = p.cx; HERO.t = time;
  const lowV = vf < 0.2 && !p.over && !HERO.form;
  const cy = floorY - R;

  // the lightning that grips the surface it touches
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  if (p.onGround) {
    for (let k = 0; k < 2; k++) {
      const s = k ? 1 : -1;
      if (rng() > 0.3 + vf * 0.4) continue;
      const a = Math.PI * (0.5 - s * (0.18 + rng() * 0.22));
      gripBolt(ctx, cx + Math.cos(a) * R * 0.95, floorY - R + Math.sin(a) * R * 0.95, cx + s * R * (0.9 + rng() * 0.9), floorY, time, 700 + k, vf);
    }
  } else if (p.sliding && p.wallDir) {
    const wx = p.wallDir > 0 ? p.x + p.w + 2 : p.x - 2;
    for (let k = 0; k < 2; k++) gripBolt(ctx, cx + p.wallDir * R * 0.5, cy + (k - 0.5) * R * 0.7, wx, cy + (k - 0.5) * R * 1.5 - R * 0.4, time, 720 + k, vf);
  }
  ctx.restore();

  ctx.save();
  // squash from the contact point (feet on a landing, the wall in a slide), stretch in flight
  const st = clamp(Math.abs(p.vy) / 2000, 0, 0.18) * (p.onGround ? 0 : 1);
  const sq = p.squash || 0;
  const sx = 1 + sq * 0.32 - st * 0.45, sy = 1 - sq * 0.28 + st;
  ctx.translate(cx, floorY); ctx.scale(sx, sy); ctx.translate(0, -R);

  // read-outs: the charge ring (left click) and the discharge dial (right click)
  const rfHero = skills && skills.radialActive ? clamp(skills.radialCharge / TUNING.radialMaxHold, 0, 1) : 0;
  if (cf > 0) drawChargeRing(ctx, R, cf, full, time, skills);
  if (rfHero > 0) drawDischargeDial(ctx, R, rfHero, time);

  // halo (light, not a shadow): grows with the Volt
  ctx.globalCompositeOperation = 'lighter';
  const hr = R * (1.7 + vf * 0.9 + cf * 0.4);
  const g = ctx.createRadialGradient(0, 0, R * 0.6, 0, 0, hr);
  const halo = HERO.form ? FORMS[HERO.form].glow : '255,214,70';
  g.addColorStop(0, lowV ? 'rgba(160,170,200,0.25)' : `rgba(${halo},0.42)`); g.addColorStop(1, `rgba(${halo},0)`);
  ctx.globalAlpha = (0.45 + 0.55 * clamp(vf, 0, 1)) * (lowV ? 0.65 + 0.35 * Math.abs(Math.sin(time * 18)) : 1);
  if (!TUNING.lite || HERO.form) { ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, hr, 0, TAU); ctx.fill(); }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;

  // the body: a cream-white core shading to sulfur at the rim (slate when drained)
  const flash = p.hitFlash > 0;
  const bg = ctx.createRadialGradient(-R * 0.3, -R * 0.35, R * 0.1, 0, 0, R);
  if (flash) { bg.addColorStop(0, '#ffd2c8'); bg.addColorStop(1, '#e8302a'); }
  else if (lowV) { bg.addColorStop(0, '#e6e2d6'); bg.addColorStop(1, '#7a7f90'); }
  else { bg.addColorStop(0, '#fffdf2'); bg.addColorStop(0.55, '#fff3b0'); bg.addColorStop(1, p.over ? '#ffe680' : '#ffcb2e'); }
  // the PAINTED body (Art Desk, hero-ball sheet): one drawing per power state, turned by the roll
  const painted = null; // (the painted discs are retired: the fluff below is drawn live so it can breathe)
  fluffBody(ctx, R, HERO.roll, time, vf, p, lowV, flash, cf, rfHero);
  if (HERO.gold) { // a golden halo and a couple of glints orbiting the fluff
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const gh = ctx.createRadialGradient(0, 0, R * 0.6, 0, 0, R * 1.9); gh.addColorStop(0, 'rgba(255,205,60,0.35)'); gh.addColorStop(1, 'rgba(255,205,60,0)');
    ctx.fillStyle = gh; ctx.beginPath(); ctx.arc(0, 0, R * 1.9, 0, TAU); ctx.fill(); ctx.restore();
    const spk = sprite('fx/spark');
    if (spk) for (let i = 0; i < 2; i++) { const a = time * 2.2 + i * Math.PI, r = R * 1.35, sz = R * 0.5; ctx.drawImage(spk.img, Math.cos(a) * r - sz / 2, Math.sin(a) * r - sz / 2, sz, sz); }
  }
  if (painted) {
    const d = R * 2.08 / painted.meta.h; // every state at the same ball size (sparks may spill past it)
    ctx.save(); ctx.rotate(HERO.roll); ctx.drawImage(painted.img, -painted.meta.w * d / 2, -painted.meta.h * d / 2, painted.meta.w * d, painted.meta.h * d); ctx.restore();
  }

  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.clip();
  // the ink lightning inside, turning with the roll (drawn only without the painting)
  ctx.save(); ctx.rotate(HERO.roll);
  if (false)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    strokeBolt(ctx, Math.cos(a) * R * 0.12, Math.sin(a) * R * 0.12, Math.cos(a) * R * 1.05, Math.sin(a) * R * 1.05, BALL_SEEDS[i],
      { amp: R * 0.22, w: 1.4, col: lowV ? '#8a8fa0' : '#ffb000', core: '#fffdf2', alpha: 0.8, seg: R * 0.22 });
  }
  ctx.restore();
  // comic-print shading on the far side (fixed to the light, it does not roll)
  const ht = TUNING.lite ? null : halftone(ctx);
  if (ht) { ctx.globalAlpha = 0.55; ctx.fillStyle = ht; ctx.beginPath(); ctx.arc(R * 0.55, R * 0.6, R * 0.95, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  ctx.restore();

  // rim light (fixed to the light: it never rolls) and the brush contour
  ctx.strokeStyle = '#fffdf2'; ctx.globalAlpha = 0.85; ctx.lineWidth = R * 0.1;
  ctx.beginPath(); ctx.arc(0, 0, R * 0.8, Math.PI * 1.08, Math.PI * 1.45); ctx.stroke();
  if (false) {
    ctx.globalAlpha = 1; ctx.strokeStyle = INK_LINE; ctx.lineWidth = Math.max(2.5, R * 0.12);
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // the living lightning: short inked arcs that crackle off the fluff, re-rolled many times a second and
  // never turned by the roll, so the ball reads as a creature that is itself electric
  drawBallArcs(ctx, R, time, vf, p, lowV, flash);

  // the face: upright, looking where it goes
  const f = p.facing || 1;
  const lx = clamp(p.vx / 900, -1, 1) * R * 0.12 + f * R * 0.1, ly = clamp(p.vy / 1600, -1, 1) * R * 0.1;
  const blinking = (time % 3.7) < 0.12 || ((time + 1.3) % 9.1) < 0.1; // two blink rhythms, never in step
  ctx.lineCap = 'round'; ctx.strokeStyle = INK_LINE; ctx.lineWidth = Math.max(2, R * 0.08);
  // big wet toy eyes set low and wide: a teal iris, two highlights, a lid, soft cheeks
  const cheek = flash || lowV ? null : p.over ? 'rgba(255,200,90,0.55)' : 'rgba(255,128,96,0.42)';
  if (cheek) for (const s of [-1, 1]) { ctx.fillStyle = cheek; ctx.beginPath(); ctx.ellipse(s * R * 0.5 + lx * 0.6, R * 0.26 + ly * 0.5, R * 0.13, R * 0.075, 0, 0, TAU); ctx.fill(); }
  for (const s of [-1, 1]) {
    const ex = s * R * 0.3 + lx, ey = R * 0.0 + ly;
    if (flash) { // squeezed shut: > <
      ctx.lineWidth = Math.max(2.5, R * 0.11); ctx.beginPath(); ctx.moveTo(ex - s * R * 0.12, ey - R * 0.12); ctx.lineTo(ex + s * R * 0.08, ey); ctx.lineTo(ex - s * R * 0.12, ey + R * 0.12); ctx.stroke();
      continue;
    }
    if (blinking) { ctx.beginPath(); ctx.arc(ex, ey + R * 0.02, R * 0.13, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); continue; }
    const eh = R * (lowV ? 0.2 : 0.33), ew = R * (lowV ? 0.2 : 0.24);
    ctx.fillStyle = INK_LINE; ctx.beginPath(); ctx.ellipse(ex, ey, ew + 2, eh + 2, 0, 0, TAU); ctx.fill();
    const ig = ctx.createLinearGradient(0, ey - eh, 0, ey + eh);
    if (p.over) { ig.addColorStop(0, '#9ffff0'); ig.addColorStop(1, '#27d6c2'); } else { ig.addColorStop(0, '#2fc8b8'); ig.addColorStop(1, '#0f7f86'); }
    ctx.fillStyle = ig; ctx.beginPath(); ctx.ellipse(ex, ey, ew, eh, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = INK_LINE; ctx.beginPath(); ctx.ellipse(ex + f * ew * 0.1, ey + eh * 0.05, ew * 0.52, eh * 0.52, 0, 0, TAU); ctx.fill(); // the pupil
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(ex - ew * 0.32 + f * ew * 0.12, ey - eh * 0.38, ew * 0.36, eh * 0.28, -0.3, 0, TAU); ctx.fill();      // the big catch-light
    ctx.beginPath(); ctx.arc(ex + ew * 0.38 + f * ew * 0.08, ey + eh * 0.42, ew * 0.15, 0, TAU); ctx.fill();                          // the small one
    if (cf > 0.2 || lowV || HERO.form) { // brows: a determined frown while charging, a heavy lid when drained
      ctx.lineWidth = Math.max(2, R * 0.08); ctx.beginPath();
      if (lowV) { ctx.moveTo(ex - ew * 1.2, ey - eh * 0.55); ctx.lineTo(ex + ew * 1.2, ey - eh * 0.55); }
      else { ctx.moveTo(ex - s * ew * 1.3, ey - eh * 1.45); ctx.lineTo(ex + s * ew * 0.9, ey - eh * 1.05); }
      ctx.stroke();
    }
  }
  // mouth: a tiny cat smile, an O in a big jump, a gritted line while charging
  ctx.lineWidth = Math.max(2, R * 0.07);
  const mx = lx * 1.1, my = R * 0.36 + ly;
  ctx.beginPath();
  if (flash || cf > 0.2) { ctx.moveTo(mx - R * 0.1, my); ctx.lineTo(mx + R * 0.1, my); ctx.stroke(); }
  else if (!p.onGround && p.vy < -500) { ctx.fillStyle = INK_LINE; ctx.ellipse(mx, my, R * 0.07, R * 0.1, 0, 0, TAU); ctx.fill(); }
  else { const w = R * 0.085; ctx.moveTo(mx - w * 2, my - R * 0.02); ctx.arc(mx - w, my - R * 0.02, w, Math.PI, Math.PI * 0.1, true); ctx.moveTo(mx, my - R * 0.02 + w * 0.4); ctx.arc(mx + w, my - R * 0.02, w, Math.PI * 0.9, 0, true); ctx.stroke(); }

  ctx.restore();
};

// The tutorial's GHOST is the hero itself, drawn by the very same code (fluff, face, painted bolts), just paler and
// see-through: it is rendered into a small canvas that the coach overlay then stamps along the demo's path.
let GHOST_CV = null;
onCanvasReset(() => { GHOST_CV = null; });
export const heroGhostCanvas = (R, face, time, sliding = false, into = null, wash = true) => {
  const size = Math.ceil(R * 6);
  const c = into || (GHOST_CV ||= document.createElement('canvas'));
  if (c.width !== size) { c.width = size; c.height = size; }
  const x = c.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, size, size);
  const saved = { roll: HERO.roll, x: HERO.x, t: HERO.t, form: HERO.form };
  HERO.form = 0;
  const Rw = 42 * HERO_R, k = R / Rw; // the hero is drawn at world scale, then scaled to the overlay's size
  x.save(); x.translate(size / 2, size / 2 + R); x.scale(k, k);
  const p = { x: -17, y: -42, w: 34, h: 42, cx: 0, cy: -21, vx: 0, vy: 0, facing: face || 1, onGround: !sliding, sliding, wallDir: sliding ? -(face || 1) : 0, squash: 0, hitFlash: 0, over: false, volt: 100, voltFrac: 1, alive: true, trail: [] };
  try { drawInkBall(x, p, null, time, 0, 1, 0, false); } catch { /* a missing painting: the canvas stays what was drawn */ }
  x.restore();
  // paler and see-through: a white wash over exactly the hero's pixels
  if (wash) { x.save(); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(255,255,255,0.38)'; x.fillRect(0, 0, size, size); x.restore(); }
  HERO.roll = saved.roll; HERO.x = saved.x; HERO.t = saved.t; HERO.form = saved.form;
  return c;
};

// The best run's ghost: the pale hero of the tutorial, repainted eight times a second (it costs a whole hero) and
// stamped where the kept run was at this moment. Painted at device pixels, so it is as sharp as the rest.
let _gh = null, _ghKey = '';
onCanvasReset(() => { _ghKey = ''; _gh = null; });
const drawBestGhost = (ctx, g, time, view, dpr, h) => {
  const k = view.scale * dpr, R = Math.round(h * HERO_R * k);
  const key = `${R}|${g.face}|${Math.floor(time * 8)}`;
  if (key !== _ghKey) {
    const src = heroGhostCanvas(R, g.face, time);
    if (!_gh) _gh = document.createElement('canvas');
    if (_gh.width !== src.width) { _gh.width = src.width; _gh.height = src.height; } else _gh.getContext('2d').clearRect(0, 0, _gh.width, _gh.height);
    _gh.getContext('2d').drawImage(src, 0, 0); _ghKey = key;
  }
  const w = _gh.width / k;
  ctx.save(); ctx.globalAlpha = 0.45; ctx.drawImage(_gh, g.x - w / 2, g.y - h * HERO_R - w / 2, w, w); ctx.restore();
};

/**
 * THE ATTRACT LOOP (game.js ATTRACT, desktop, Spark, no press yet): the ball's ghost rolling ahead and back, and over the real ball
 * the two keys that start the game — move right (the arrow and the player's own key) and jump (the space bar, or the bound key) —
 * pressing down in turn.
 */
const drawAttract = (ctx, a, p, time, view, dpr) => {
  ctx.save(); ctx.globalAlpha = a.a;
  drawBestGhost(ctx, a, time, view, dpr, p.h);
  if (a.keys === false) { ctx.restore(); return; } // (the coach's own keys are over the ball: game.js _attractState)
  const keys = [{ label: '▶', w: 40 }, { label: String(HINT_MODE.keys.right || 'D'), w: 40 }, { label: String(HINT_MODE.keys.jump || ''), w: HINT_MODE.keys.jump ? 40 : 96 }];
  const gap = 8, total = keys.reduce((s, k) => s + k.w, 0) + gap * (keys.length - 1) + 14;
  let x = p.cx - total / 2;
  if (view) x = clamp(x, view.camX + 12, view.camX + view.w - total - 12); // (kept on screen: the spawn hugs the stage's left wall)
  const y = p.y - 78, beat = (time * 1.6) % 2; // the move keys press on the first beat, the jump key on the second
  ctx.font = `bold 20px ${CANVAS_FONT.stack}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  keys.forEach((k, i) => {
    if (i === 2) x += 14; // (a gap between move and jump)
    const down = (i < 2 ? beat < 1 : beat >= 1) && (beat % 1) < 0.55, dy = down ? 4 : 0;
    roundRect(ctx, x, y + 4, k.w, 34, 7); ctx.fillStyle = INK_LINE; ctx.fill();
    roundRect(ctx, x, y + dy, k.w, 34, 7); ctx.fillStyle = down ? '#ffd23a' : '#fffdf2'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK_LINE; ctx.stroke();
    ctx.fillStyle = INK_LINE; ctx.fillText(k.label, x + k.w / 2, y + 18 + dy);
    x += k.w + gap;
  });
  ctx.restore();
};

const drawPlayer = (ctx, p, skills, world, time) => {
  if (!p.alive || p.ride) return; // in the robot the ball is drawn by drawMechs
  const vf = p.voltFrac;
  const cf = skills && skills.beamActive ? clamp(skills.beamCharge / TUNING.beamMaxHold, 0, 1) : 0;
  const full = cf >= 0.99;
  let cx = p.cx, cy = INK ? p.y + p.h * (1 - HERO_R) : p.cy; // the ink ball sits on its contact point
  if (full) { cx += (rng() - 0.5) * 3; cy += (rng() - 0.5) * 3; } // full-charge tremble (player only)
  const baseR = p.w * 0.46 * (0.6 + 0.4 * vf) * (1 - cf * 0.15);
  const col = p.over ? '#fff6c0' : (vf > 0.5 ? mix(RC.voltMid, RC.voltHi, (vf - 0.5) * 2) : mix(RC.voltLo, RC.voltMid, vf * 2));
  // a hit: 0.2 s of RED, then the ball blinks for the rest of its untouchable time (owner, 3 Dec 2026)
  const blink = p.invuln > 0 && p.invuln < 5 && !(p.hitFlash > 0) && Math.floor(time * 20) % 2 === 0;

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
      const r0 = INK ? p.h * HERO_R : 0; // Storm Ink: rays leave the rim, thin and sharp
      strokeBolt(ctx, Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * len, Math.sin(a) * len, frameSeed(time, i + 600), { amp: INK ? 12 : 9, w: INK ? 1.2 : 1.5, col: '#ffe23a', core: '#ffffff', alpha: 0.75, seg: INK ? 5 : 8, thin: INK });
    }
    ctx.restore();
  }

  // dash trail: afterimages + a lightning streak through them
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const ghost = INK && sprite('hero/ball');
  for (const t of p.trail) {
    ctx.globalAlpha = clamp(t.a, 0, 1) * 0.45;
    if (ghost) { // Storm Ink: the painted ball, smeared behind the dash
      const gr = p.h * HERO_R * 2.0, gw = ghost.meta.w * (gr / ghost.meta.h);
      ctx.drawImage(ghost.img, t.x - gw / 2, t.y - (p.cy - cy) - gr / 2, gw, gr);
    } else { ctx.fillStyle = RC.arc; ctx.beginPath(); ctx.arc(t.x, t.y, baseR * 0.8, 0, TAU); ctx.fill(); }
  }
  if (p.trail.length > 2) { const t0 = p.trail[0]; strokeBolt(ctx, t0.x, t0.y, cx, cy, frameSeed(time, 5), { amp: 10, w: 2.5, col: RC.arc, core: '#ffffff', alpha: clamp(t0.a, 0, 1), seg: 12 }); }
  ctx.globalAlpha = 1; ctx.restore();

  if (blink) return;

  // lightning that spans out to nearby walls / enemies
  if (time - ARC.t > TUNING.arcRefresh || time < ARC.t) refreshArcs(p, world, time);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < ARC.n; i++) {
    const enemy = ARC.kind[i] === 1;
    if (!enemy && rng() > 0.55 + vf * 0.4) continue; // flicker: arcs come and go
    // Storm Ink: the bolt leaves the ball's rim and zigzags hard (a smooth bolt from the
    // centre reads as a limb on a ball)
    let ox = cx, oy = cy, amp = 14, seg = 12;
    if (INK) {
      const dx = ARC.x[i] - cx, dy = ARC.y[i] - cy, d = Math.hypot(dx, dy) || 1, r = p.h * HERO_R * 0.9;
      ox = cx + (dx / d) * r; oy = cy + (dy / d) * r; amp = clamp(d * 0.28, 6, 26); seg = 5;
    }
    ctx.globalCompositeOperation = 'source-over'; // a painted drawing, not a glow
    if (INK && paintedArc(ctx, ox, oy, ARC.x[i], ARC.y[i], time, i + 10, (enemy ? 0.95 : 0.7 + vf * 0.3) * (1 - cf * 0.6), enemy ? 1.15 : 1)) { /* painted */ } else ctx.globalCompositeOperation = 'lighter';
    if (!(INK && sprite('fx/hero-bolt-1'))) strokeBolt(ctx, ox, oy, ARC.x[i], ARC.y[i], frameSeed(time, i + 10), {
      amp, w: enemy ? 1.6 : (INK ? 0.9 + vf * 0.6 : 1.2 + vf), col: enemy ? '#ff8aa2' : RC.arc, core: enemy ? '#ffe0e8' : '#ffffff', alpha: (enemy ? 0.7 : 0.45 + vf * 0.45) * (1 - cf * 0.7), branches: enemy ? 0 : 1, seg, thin: INK
    });
    if (!enemy) { ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.7; ctx.fillRect(ARC.x[i] - 2, ARC.y[i] - 2, 4, 4); }
  }
  ctx.restore();

  if (INK) { drawInkBall(ctx, p, skills, time, cx, vf, cf, full); return; }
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

// painted bursts: pop in, swell, then shrink away (runtime scale + a late fade)
const drawPuffs = (ctx, juice) => {
  if (!juice.puffs.length) return;
  for (const f of juice.puffs) {
    const t = 1 - f.life / f.maxLife;
    const book = sprite(f.frames[0]) ? f.frames : null; // the flipbook, when it is painted
    const ps = book ? sprite(book[Math.min(book.length - 1, (t * book.length) | 0)]) : (f.fallback ? sprite(f.fallback) : null);
    if (!ps) continue;
    // a flipbook carries its own growth and break-up; a single sprite is animated by scale + a late fade
    const grow = book ? 1 : (t < 0.25 ? 0.55 + t * 2.2 : 1.1 - (t - 0.25) * 0.5);
    ctx.save(); ctx.globalAlpha = book ? 1 : (t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4);
    ctx.translate(f.x, f.y); ctx.rotate(f.a);
    const h = f.size * grow, w = h * (ps.meta.w / ps.meta.h);
    ctx.drawImage(ps.img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
};

const drawRings = (ctx, juice) => {
  if (!juice.rings.length) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const r of juice.rings) {
    const t = 1 - clamp(r.life / r.maxLife, 0, 1);
    ctx.globalAlpha = 1 - t; ctx.strokeStyle = r.col; ctx.lineWidth = r.w * (1 - t * 0.6);
    ctx.beginPath(); ctx.arc(r.x, r.y, lerp(r.r0, r.r1, Math.sqrt(t)), 0, TAU); ctx.stroke();
  }
  ctx.restore();
};

const drawDebris = (ctx, juice) => {
  if (!juice.debris.length) return;
  ctx.save();
  for (const d of juice.debris) {
    ctx.globalAlpha = clamp(d.life / 0.4, 0, 1);
    ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.a);
    if (d.key) { // a painted rig part tumbling away
      const ps = sprite('rig/' + d.key);
      if (ps) { const w = ps.meta.w * (d.sz / ps.meta.h); ctx.drawImage(ps.img, -w / 2, -d.sz / 2, w, d.sz); }
      ctx.restore(); continue;
    }
    ctx.fillStyle = d.col; ctx.fillRect(-d.w / 2, -d.h / 2, d.w, d.h);
    ctx.strokeStyle = '#ffd0da'; ctx.lineWidth = 1.5; ctx.strokeRect(-d.w / 2, -d.h / 2, d.w, d.h);
    ctx.restore();
  }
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

// One wall kick, as the world's standing hint: the painted arrow (hint-arrows sheet) laid along the hop, or until that is
// painted a brush stroke in the same ink: an arc that swells into a barbed head, outlined, with a cream glint.
const kickArrow = (ctx, x0, y0, x1, y1, lit) => {
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
  const spr = sprite(lit ? 'ui/hint-arrow-lit' : 'ui/hint-arrow');
  if (spr) {
    const h = spr.meta.h * (len / spr.meta.w), flip = dx < 0 ? -1 : 1; // the drawing bulges upwards, left to right
    ctx.save(); ctx.translate(x0, y0); ctx.rotate(Math.atan2(dy, dx)); ctx.scale(1, flip); ctx.drawImage(spr.img, 0, -h / 2, len, h); ctx.restore();
    return;
  }
  // the control point sits above the chord, so every kick reads as a jump
  const up = dx > 0 ? -1 : 1, nx = (-dy / len) * -up, ny = (dx / len) * -up;
  const cx = (x0 + x1) / 2 + nx * len * 0.16, cy = (y0 + y1) / 2 + ny * len * 0.16;
  const at = (t) => [(1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1, (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1];
  const side = (t, half) => {
    const [px, py] = at(t), tx = 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx), ty = 2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy), d = Math.hypot(tx, ty) || 1;
    return [px - (ty / d) * half, py + (tx / d) * half];
  };
  const neck = 0.72, N = 10, left = [], right = [];
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * neck, half = 1.2 + 5.4 * Math.pow(i / N, 0.8);
    left.push(side(t, half)); right.push(side(t, -half));
  }
  const shape = () => {
    ctx.beginPath(); ctx.moveTo(left[0][0], left[0][1]);
    for (const q of left) ctx.lineTo(q[0], q[1]);
    const barbL = side(neck - 0.07, 15), barbR = side(neck - 0.07, -15), tip = at(1);
    ctx.lineTo(barbL[0], barbL[1]); ctx.quadraticCurveTo(...side(0.9, 6), tip[0], tip[1]); ctx.quadraticCurveTo(...side(0.9, -6), barbR[0], barbR[1]);
    for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
    ctx.closePath();
  };
  ctx.lineJoin = 'round';
  shape(); ctx.strokeStyle = INK_LINE; ctx.lineWidth = 7; ctx.stroke();
  ctx.fillStyle = lit ? '#ffd23a' : '#e8dcc0'; ctx.fill();
  ctx.strokeStyle = lit ? '#fff7d0' : '#fffdf2'; ctx.lineWidth = 2; ctx.beginPath();
  for (let i = 3; i <= N; i++) { const q = side((i / N) * neck, 2); if (i === 3) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]); }
  ctx.stroke();
};

/** How visible a hint painted in the world is when its top is `y` screen px down: gone inside the HUD's band. */
export const hintFade = (y, portrait) => clamp((y - (portrait ? 140 : 84)) / 40, 0, 1);
const drawTutorial = (ctx, world, time, view) => {
  const pulse = 0.5 + 0.5 * Math.sin(time * 3);
  for (const tut of world.tutorial) {
    if (tut.skill === 'walljump') { // a zigzag of inked chevrons climbing between the walls
      ctx.save(); ctx.translate(tut.x, tut.y);
      const w = tut.w || 90, steps = 4, sh = (tut.h || 260) / steps;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (let i = 0; i < steps; i++) {
        const on = ((time * 2.2) | 0) % steps === i;
        const x0 = i % 2 ? w / 2 : -w / 2, y0 = -i * sh;
        ctx.globalAlpha = on ? 1 : 0.55;
        kickArrow(ctx, x0 * 0.82, y0 - 6, -x0 * 0.82, y0 - sh + 4, on);
      }
      // (its name over it — but not on the stages before the Gunner, which point and do not write: the chevrons say it)
      if (!world.level?.liveTips) {
        ctx.globalAlpha = 0.7 + pulse * 0.3; ctx.fillStyle = '#f4ecd6'; ctx.strokeStyle = INK_LINE; ctx.lineWidth = 4;
        ctx.font = `20px ${CANVAS_FONT.stack}`; ctx.textAlign = 'center';
        const ly = -(tut.h || 260) - 20; ctx.strokeText(TUT_TEXT.walljump, 0, ly); ctx.fillText(TUT_TEXT.walljump, 0, ly);
      }
      ctx.restore();
      continue;
    }
    const clear = view ? hintFade((tut.y - 34 - view.camY) * view.scale, view.h > view.w * 1.1) : 1;
    if (clear <= 0) continue;
    const left = tut.skill === 'beam';
    // THE PAINTED INPUT (owner, 3 Dec 2026: the hint still drew its own line mouse): the painted mouse with the held button
    // lit on a keyboard, the painted touch button's icon on a touch pad; the line drawing only while neither is loaded
    // ...and beside it, painted too, WHAT it fires (the touch button's own icon: the beam, the discharge), and on a keyboard
    // the key itself as a keycap (owner, 3 Dec 2026: "read it from images, not just the mouse key"). Since 13 Dec 2026 those keys
    // are E and Shift: a laptop without a mouse plays from the keycap alone
    const art = HINT_MODE.touch ? sprite(left ? 'ui/ctl-beam' : 'ui/ctl-burst') : sprite(left ? 'ui/mouse-left' : 'ui/mouse-right');
    if (art) {
      ctx.save(); ctx.translate(tut.x, tut.y);
      const shot = sprite(left ? 'ui/ctl-beam' : 'ui/ctl-burst');
      const hh = HINT_MODE.touch ? 62 : 78, ww = hh * art.meta.w / art.meta.h;
      if (HINT_MODE.touch) { // the icon sits in a dark socket, as on the pad — the shot's in the hero's own charge ring
        ctx.globalAlpha = 0.75 * clear; ctx.fillStyle = 'rgba(14,12,26,0.78)'; ctx.beginPath(); ctx.arc(0, -4, 40, 0, TAU); ctx.fill();
        if (left && !tut.tap) { ctx.globalAlpha = clear; drawChargeGauge(ctx, 0, -4, 44, chargeLoop(time), time); }
        else if (!left) { ctx.strokeStyle = RC.radial; ctx.lineWidth = 3; ctx.stroke(); }
      } else {
        // the keycap, left of the mouse: the player's own key (rebinding and keyboard layout included: TutorialLayer sets it)
        const key = String((left ? HINT_MODE.keys.beam : HINT_MODE.keys.radial) || (left ? 'E' : 'Shift'));
        ctx.font = `bold 22px ${CANVAS_FONT.stack}`;
        const kw = Math.max(40, ctx.measureText(key).width + 22), kx = -ww / 2 - 18 - kw, ky = -24;
        ctx.globalAlpha = 0.95 * clear;
        roundRect(ctx, kx, ky + 4, kw, 40, 8); ctx.fillStyle = INK_LINE; ctx.fill();
        roundRect(ctx, kx, ky, kw, 40, 8); ctx.fillStyle = pulse > 0.6 ? '#ffd23a' : '#fffdf2'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK_LINE; ctx.stroke();
        ctx.fillStyle = INK_LINE; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(key, kx + kw / 2, ky + 21); ctx.textBaseline = 'alphabetic';
        ctx.font = `bold 18px ${CANVAS_FONT.stack}`; ctx.fillStyle = '#f4ecd6'; ctx.strokeStyle = INK_LINE; ctx.lineWidth = 4;
        ctx.strokeText('/', -ww / 2 - 9, 2); ctx.fillText('/', -ww / 2 - 9, 2);
      }
      ctx.globalAlpha = (0.75 + pulse * 0.25) * clear;
      ctx.drawImage(art.img, -ww / 2, -4 - hh / 2, ww, hh);
      if (pulse > 0.6) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (pulse - 0.6) * 0.8 * clear; ctx.drawImage(art.img, -ww / 2, -4 - hh / 2, ww, hh); ctx.globalCompositeOperation = 'source-over'; }
      ctx.globalAlpha = (0.7 + pulse * 0.3) * clear; ctx.fillStyle = '#f4ecd6'; ctx.strokeStyle = INK_LINE; ctx.lineWidth = 4;
      ctx.font = `18px ${CANVAS_FONT.stack}`; ctx.textAlign = 'center';
      const verb = HINT_MODE.touch && HINT_MODE.locked[left ? 'beam' : 'radial'] ? TUT_TEXT.tap : TUT_TEXT.hold; // a locked charge: tap it
      // (a hint at something ONE tap answers — Spark's crystal plug — shows the input pulsing and nothing else: "hold" was a lie there)
      if (!tut.tap) { ctx.strokeText(verb, 0, 60); ctx.fillText(verb, 0, 60); }
      // the shot it fires: the painted icon, swelling as if charging (the inked ring only while that is not loaded)
      if (shot && !HINT_MODE.touch) {
        const sh = 64 * (0.9 + 0.18 * pulse), sw = sh * shot.meta.w / shot.meta.h, sx = ww / 2 + 22;
        ctx.globalAlpha = (0.8 + pulse * 0.2) * clear;
        ctx.fillStyle = 'rgba(14,12,26,0.7)'; ctx.beginPath(); ctx.arc(sx + sw / 2, -4, sh * 0.62, 0, TAU); ctx.fill();
        if (left && !tut.tap) { ctx.save(); ctx.globalAlpha = clear; drawChargeGauge(ctx, sx + sw / 2, -4, 40, chargeLoop(time), time); ctx.restore(); }
        else if (!left) { ctx.strokeStyle = RC.radial; ctx.lineWidth = 3; ctx.stroke(); }
        ctx.drawImage(shot.img, sx, -4 - sh / 2, sw, sh);
      } else if (!HINT_MODE.touch) {
        ctx.strokeStyle = left ? RC.voltHi : RC.radial; ctx.lineWidth = 3; ctx.globalAlpha = (0.4 + pulse * 0.5) * clear;
        ctx.beginPath(); ctx.arc(70, 0, 16 + pulse * 8, 0, TAU); ctx.stroke();
      }
      ctx.restore();
      continue;
    }
    ctx.save(); ctx.translate(tut.x, tut.y);
    ctx.globalAlpha = (0.5 + pulse * 0.4) * clear;
    ctx.strokeStyle = RC.text; ctx.lineWidth = 3; ctx.fillStyle = 'rgba(20,30,60,0.6)';
    roundRect(ctx, -22, -34, 44, 64, 20); ctx.fill();
    ctx.save();
    roundRect(ctx, -22, -34, 44, 64, 20); ctx.clip();
    ctx.fillStyle = pulse > 0.5 ? RC.voltHi : RC.beam; ctx.globalAlpha = (0.45 + pulse * 0.45) * clear;
    ctx.fillRect(left ? -22 : 0, -34, 22, 32);
    ctx.restore();
    ctx.globalAlpha = (0.5 + pulse * 0.4) * clear;
    roundRect(ctx, -22, -34, 44, 64, 20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(0, -2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-22, -2); ctx.lineTo(22, -2); ctx.stroke();
    ctx.globalAlpha = (0.6 + pulse * 0.3) * clear; ctx.fillStyle = RC.text;
    ctx.font = `18px ${CANVAS_FONT.stack}`; ctx.textAlign = 'center';
    ctx.fillText(TUT_TEXT.hold, 0, 56); // both skills charge while held: one verb, as the key legend says
    ctx.strokeStyle = left ? RC.voltHi : RC.radial; ctx.lineWidth = 3; ctx.globalAlpha = (0.4 + pulse * 0.5) * clear;
    ctx.beginPath(); ctx.arc(70, 0, 16 + pulse * 8, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1; ctx.textAlign = 'left';
};

const drawLabels = (ctx, juice, view) => {
  if (!juice.labels || !juice.labels.length) return;
  ctx.save(); ctx.textAlign = 'center';
  for (const l of juice.labels) {
    const a = clamp(l.life / l.maxLife, 0, 1);
    const dx = Math.sin(l.wob) * 6;
    ctx.globalAlpha = a;
    ctx.font = `${l.size}px ${CANVAS_FONT.stack}`;
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(4,8,20,0.92)'; ctx.lineJoin = 'round';
    // a label never runs off the edge of the screen (the hero stands by a wall in a boss room)
    let lx = l.x + dx;
    if (view) { const hw = ctx.measureText(l.text).width / 2 + 10; lx = clamp(lx, view.camX + hw, view.camX + view.w - hw); }
    ctx.strokeText(l.text, lx, l.y);
    ctx.fillStyle = l.color; ctx.fillText(l.text, lx, l.y);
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
