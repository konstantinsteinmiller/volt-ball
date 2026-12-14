// rails.js — POWER-LINE GRINDING (Sonic's rails, Ori's escapes). A rail is a storm cable between two points: land on it from above
// and the hero rides it at speed, gravity off, his Volt charging as he goes; jump to leave it (the double jump is back, to hop to
// the next cable), run off its end, or dash. A rail with `zip: true` is a ZIP LINE: a long slope with energy capsules strung
// along it and drones that home in; the camera pulls back another 20 % on every device while you ride it and eases back in after.
//
//   level.rails [{ x0, y0, x1, y1, speed?, zip? }]   (x0 < x1; y is the cable's height at each end)
import { TUNING } from './tuning.js';

export const RAIL = {
  speed: 520,          // units/s along the cable
  fast: 1.2,           // holding forward
  slow: 0.7,           // holding back
  chargePerSec: 14,    // Volt gained per second of grinding (up to a full bar: capsules take it past)
  reattach: 0.25,      // s after leaving a cable before any cable catches you again
  zipZoom: 0.8         // the zip line's pull-back (x scale)
};

export const loadRails = (world, level) => { world.rails = (level.rails || []).map((r) => ({ speed: RAIL.speed, ...r })); };

/** The cable's height at x. */
export const railY = (r, x) => r.y0 + ((r.y1 - r.y0) * (x - r.x0)) / (r.x1 - r.x0);
const approach = (v, t, d) => (v < t ? Math.min(t, v + d) : Math.max(t, v - d));

/** Leave the cable: `how` is 'jump', 'end' or 'dash'. The hero keeps the cable's speed and slope. */
const leave = (g, how) => {
  const p = g.player, gr = p.grind, r = gr.rail, slope = (r.y1 - r.y0) / (r.x1 - r.x0);
  p.grind = null; p.grindCd = RAIL.reattach; p.onGround = false;
  p.vx = gr.spd; p.vy = how === 'end' ? slope * gr.spd : 0;
  if (how === 'jump') { p.vy = -TUNING.jumpVel; p.justJumped = true; p.railJumped = true; p.jumpBuffer = 0; p.airJumps = TUNING.maxAirJumps; p.coyote = 0; }
  if (how === 'end') p.airJumps = TUNING.maxAirJumps;
};

/**
 * One fixed step of riding. Returns true while the hero is on a cable (the caller then skips the normal movement).
 * `input` is the game's input ({ moveDir }); the jump arrives as the player's buffered press.
 */
export const stepGrind = (g, dt) => {
  const p = g.player, w = g.world;
  if (!w.rails || !w.rails.length) { if (p.grind) p.grind = null; return false; }
  p._pfy = p.y + p.h; // where the feet were before this step (the catch test below)
  if (p.grindCd > 0) p.grindCd = Math.max(0, p.grindCd - dt);
  if (!p.grind) return false;
  if (!p.alive || p.ride) { p.grind = null; return false; }
  const gr = p.grind, r = gr.rail, dir = g.input.moveDir | 0;
  gr.spd = approach(gr.spd, r.speed * (dir > 0 ? RAIL.fast : dir < 0 ? RAIL.slow : 1), 900 * dt);
  // the timers the normal movement keeps
  p.invuln = Math.max(0, p.invuln - dt); p.hitFlash = Math.max(0, p.hitFlash - dt * 4);
  p.dashCd = Math.max(0, p.dashCd - dt); p.squash = Math.max(0, p.squash - dt * 7); p.fireT = Math.max(0, (p.fireT || 0) - dt);
  p.justDashed = p.justJumped = p.justWallJumped = false; p.dashing = false; p.sliding = false; p.wallDir = 0; p.facing = 1;
  p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
  if (p.dashQueued) { p.dashQueued = false; leave(g, 'dash'); p.dashQueued = true; return false; } // a dash leaves the cable (and happens)
  if (p.jumpBuffer > 0) { leave(g, 'jump'); return false; }
  p.x += gr.spd * dt;
  p.y = railY(r, p.x + p.w / 2) - p.h;
  p.vx = gr.spd; p.vy = ((r.y1 - r.y0) / (r.x1 - r.x0)) * gr.spd; p.onGround = true;
  p.airJumps = TUNING.maxAirJumps; p.coyote = 0.1;
  // ride: it charges (never past a full bar: capsules take it further), and throws sparks
  if (p.volt < TUNING.voltMax) p.volt = Math.min(TUNING.voltMax, p.volt + RAIL.chargePerSec * dt);
  gr.t = (gr.t || 0) + dt;
  if (gr.t > 0.06) { gr.t = 0; g.juice.wallSpark?.(p.cx - 6, p.y + p.h, 3); }
  if (p.x + p.w / 2 >= r.x1) leave(g, 'end');
  return true;
};

/** After the normal movement: a falling hero whose feet crossed a cable this step is caught by it. */
export const catchRail = (g) => {
  const p = g.player, w = g.world;
  if (!w.rails || !w.rails.length || p.grind || !p.alive || p.ride || p.dashing || p.grindCd > 0 || p.vy < -60) return;
  const feet = p.y + p.h, cx = p.cx;
  for (const r of w.rails) {
    if (cx < r.x0 || cx > r.x1) continue;
    const yr = railY(r, cx);
    if (p._pfy != null && p._pfy <= yr + 10 && feet >= yr - 2) {
      p.grind = { rail: r, spd: Math.max(r.speed, Math.abs(p.vx)), t: 0 };
      p.y = yr - p.h; p.vy = 0; p.onGround = true; p.airJumps = TUNING.maxAirJumps;
      g.juice.kick?.(2); g.juice.wallSpark?.(p.cx, yr, 10); g.audio.dash?.();
      return;
    }
  }
};
