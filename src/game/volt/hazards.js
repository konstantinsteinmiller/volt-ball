// hazards.js — the stage set pieces (levels 2, 4, 5, 6): five concepts that a casual
// player reads at a glance and a Mega Man player can master to the frame.
//
//   spring coils   platform { spring: vy }     landing on it launches you (a double jump still follows)
//   crumbling slab platform { crumble: true }  shakes when stood on, drops away, comes back
//   storm updraft  level.updrafts [{x,y,w,h,lift?,max?}]   a column of wind that lifts you
//   spark crystal  level.crystals [{x,y}]   floats; touching it gives back the air jump and the dash, then it regrows (only
//                  taken if you have spent one of them)
//   sky strike     level.strikes [{x,w,period,phase?}]     a telegraphed lightning column: the
//                  first surface from the sky takes it, so a ledge ABOVE you is shelter; it
//                  also fries enemies standing in it (lure them in)
//   grid tap       level.grids [{x, y}]   a live power pylon on the floor (y = floor top): touching
//                  it makes it your checkpoint (and re-arms a respawn); standing in its glow
//                  charges you up to 75 %, every time, never beyond
//   blackout chase level.chase {x0,trigger,speed,end,drain?}  past `trigger` a storm wall sweeps
//                  in from the left at `speed`; inside it the Volt drains fast. Keep moving.
//
// Gameplay state only (seeded where it matters); the drawing lives in hazardsRender.js.

import { TUNING } from './tuning.js';
import { aabbOverlap } from './core.js';

const HT = TUNING;

export const loadHazards = (world, level) => {
  world.updrafts = (level.updrafts || []).map((u) => ({ lift: HT.updraftLift, max: HT.updraftMax, ...u }));
  world.strikes = (level.strikes || []).map((s) => ({ phase: 0, ...s, t: s.phase || 0, hitDone: false, groundY: null }));
  world.crystals = (level.crystals || []).map((c) => ({ ...c, t: 0 })); // t: seconds until it is back
  world.grids = (level.grids || []).map((t) => ({ ...t, on: false, charging: false }));
  world.chase = level.chase ? { drain: HT.chaseDrain, ...level.chase, x: level.chase.x0, on: false, done: false } : null;
};

/** What of a spark crystal catches the ball (a little larger than it looks). */
export const crystalBox = (c) => ({ x: c.x - 20, y: c.y - 24, w: 40, h: 48 });

/** The top of the first surface a sky strike meets in column [x, x+w). */
const strikeGround = (world, x, w) => {
  let y = world.h;
  for (const s of world.solids()) if (s.x < x + w && s.x + s.w > x && s.y < y) y = s.y;
  return y;
};

/** Where a strike stands in its cycle: 'idle' | 'warn' (0..1) | 'hit'. */
export const strikePhase = (s) => {
  const ph = s.t % s.period;
  const hitAt = s.period - HT.strikeHit, warnAt = hitAt - HT.strikeWarn;
  if (ph >= hitAt) return { state: 'hit', k: (ph - hitAt) / HT.strikeHit };
  if (ph >= warnAt) return { state: 'warn', k: (ph - warnAt) / HT.strikeWarn };
  return { state: 'idle', k: 0 };
};

/**
 * One step of every set piece. `g` is the Game (player, world, juice, audio, stats, ui).
 * Called after the player moved, before contact damage.
 */
export const updateHazards = (g, dt) => {
  const w = g.world, p = g.player, J = g.juice, A = g.audio;
  if (!w || !p) return;

  // crumbling slabs: stood on → shake → gone → back (never back INTO the player)
  for (const s of w.platforms) {
    if (!s.crumble) continue;
    if (s.off) {
      s.backT -= dt;
      if (s.backT <= 0 && !aabbOverlap(p.box, s)) { s.off = false; s.shakeT = 0; J?.crumbleBack?.(s); }
      continue;
    }
    if (p.alive && p._ground === s && !(s.shakeT > 0)) s.shakeT = 1e-4;
    // a head-bump from below knocks it loose too (Mario's bricks): nobody is ever trapped under one
    if (p.alive && !(s.shakeT > 0) && p.y >= s.y + s.h - 3 && p.y <= s.y + s.h + 3 && p.x + p.w > s.x && p.x < s.x + s.w) s.shakeT = 1e-4;
    if (s.shakeT > 0) {
      s.shakeT += dt;
      if (s.shakeT >= HT.crumbleDelay) { s.off = true; s.backT = HT.crumbleBack; J?.crumble?.(s); A?.crumble?.(); }
    }
  }

  // spring coils: landing on one launches you
  for (const s of w.platforms) if (s.bounceT > 0) s.bounceT = Math.max(0, s.bounceT - dt * 4);
  // (a pad laid FLUSH with the floor — every summit's: towers.js — shares its top with it, and the collision settles the ball on
  // whichever solid comes first, the floor: the pad never became the ground and never fired. Owner, 14 Dec 2026: "that spring on
  // threshold tower does not work". So a flush pad the ball stands WHOLLY on counts too — not one it only overhangs: the boss
  // arenas' corner pads are inlaid in a split floor the same way, and firing those from their edge changed the fights)
  const pad = p.alive && p.onGround ? (p._ground?.spring && !p._ground.off ? p._ground
    : p._ground && w.platforms.find((q) => q.spring && !q.off && Math.abs(q.y - p._ground.y) < 1 && Math.abs(q.y - (p.y + p.h)) < 3 && p.x >= q.x - 1 && p.x + p.w <= q.x + q.w + 1)) : null;
  if (pad) {
    const s = pad;
    p.vy = -s.spring; p.onGround = false; p.squash = 1; p.airJumps = HT.maxAirJumps;
    s.bounceT = 1;
    if (s.boltPad) s.fired = true; // Bolt's pad is used up by the jump (bolt.js)
    J?.spring?.(p.cx, s.y); A?.spring?.();
  }

  // storm updrafts: lift while inside, up to a ceiling speed
  p.inUpdraft = false;
  if (p.alive) for (const u of w.updrafts) {
    if (!aabbOverlap(p.box, u)) continue;
    p.inUpdraft = true;
    p.vy = Math.max(p.vy - u.lift * dt, -u.max);
    if (p.vy < 0) p.airJumps = HT.maxAirJumps; // riding the wind restores the double jump
  }

  // spark crystals: a refill in mid-air
  for (const c of w.crystals || []) {
    if (c.t > 0) { c.t = Math.max(0, c.t - dt); if (!c.t) J?.crystalBack?.(c.x, c.y); continue; }
    if (!p.alive || p.ride || !aabbOverlap(p.box, crystalBox(c))) continue;
    if (p.airJumps >= HT.maxAirJumps && !p.dashing && !(p.dashCd > 0)) continue; // nothing to give back: it stays
    p.airJumps = HT.maxAirJumps; p.dashCd = 0; p.dashRefreshed = p.dashing;
    c.t = HT.crystalRegrow;
    J?.crystal?.(c.x, c.y); A?.crystal?.();
  }

  // sky strikes
  for (const s of w.strikes) {
    s.t += dt;
    const ph = strikePhase(s);
    if (ph.state === 'warn' && s.groundY == null) s.groundY = strikeGround(w, s.x, s.w);
    if (ph.state === 'idle') { s.hitDone = false; s.groundY = null; }
    if (ph.state === 'hit' && !s.hitDone) {
      s.hitDone = true;
      const gy = s.groundY ?? strikeGround(w, s.x, s.w);
      s.groundY = gy;
      J?.strike?.(s.x + s.w / 2, gy); A?.strike?.();
      const col = { x: s.x, y: w.top || 0, w: s.w, h: gy - (w.top || 0) };
      if (p.alive && aabbOverlap(p.box, col) && !p.over && p.hit(s.drain ?? HT.strikeDrain, 'hazard')) {
        J?.hit?.(p.cx, p.cy); A?.hit?.(); if (g.stats) g.stats.hits++; g.ui?.hurt?.();
      }
      // (a boss's own marked strike spares its helpers; the stage's storm rods fry whatever stands in them)
      for (const e of w.enemies) if (e.alive && !(s.once && e.child) && aabbOverlap(e, col)) w.damageEnemy(e, HT.strikeEnemyDmg, 'strike');
    }
  }

  w.strikes = w.strikes.filter((s) => !(s.once && s.t >= s.period)); // a boss's marked strike fires once

  // grid taps: checkpoint + recharge to 75 %
  for (const t of w.grids) {
    t.charging = false;
    if (!p.alive) continue;
    const zone = { x: t.x - HT.gridReach, y: t.y - 150, w: HT.gridReach * 2, h: 150 };
    if (!aabbOverlap(p.box, zone)) continue;
    if (!t.on) {
      for (const o of w.grids) if (o !== t) o.last = false;
      t.on = true; t.last = true;
      if (g.cp !== undefined) g.cp = { x: t.x - p.w / 2, y: t.y - p.h }; // respawn here
      g.cpUsed = false;                                                  // ...and a fresh respawn
      J?.gridOn?.(t.x, t.y - 80); A?.switchOn?.();
    }
    if (p.volt < HT.gridMin) {
      p.volt = Math.min(HT.gridMin, p.volt + HT.gridRate * dt); t.charging = true;
      t.hum = (t.hum || 0) - dt; if (t.hum <= 0) { t.hum = 0.22; A?.gridHum?.(p.volt / HT.gridMin); }
    }
  }

  // the blackout chase
  const c = w.chase;
  if (c && !c.done) {
    if (!c.on && p.alive && p.cx > c.trigger) { c.on = true; J?.kick?.(6); A?.chase?.(); }
    if (c.on) {
      c.x += c.speed * dt;
      if (c.x >= c.end) c.done = true;
      if (p.alive && p.x < c.x) { p.volt -= c.drain * dt; p.hitFlash = Math.max(p.hitFlash, 0.4); J?.kick?.(1.5); }
    }
  }
};

/** After a respawn: a chase restarts a screen behind the player, armed again. */
export const resetChase = (world, px) => {
  const c = world.chase; if (!c || c.done) return;
  c.on = false; c.x = Math.max(c.x0, px - HT.chaseRespawnGap);
};
