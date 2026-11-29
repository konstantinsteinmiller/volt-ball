// enemies.js — enemy brains (patrol / float / tank) and the boss bullet-hell AI
// + the 3-Max-Power-shot armor loop that refuels the player with Big capsules.
// All functions operate on the World passed in (no engine state of their own).

import { TUNING } from './tuning.js';
import { TAU, rrange, clamp, rng, approach, aabbOverlap } from './core.js';

const ET = TUNING;

// True if the enemy's body at candidate x would overlap a solid WALL/platform
// (the 2px vertical inset ignores the surface it stands on / a flush ceiling).
// Keeps ground & drifting foes from sliding through walls and obstacles.
const enemyHitsWall = (walls, e, x) => {
  for (const s of walls) {
    if (s.x < x + e.w && s.x + s.w > x && s.y < e.y + e.h - 2 && s.y + s.h > e.y + 2) return true;
  }
  return false;
};

/**
 * The charger: spots the ball, WINDS UP (crouch + drill rev, a fair telegraph), then rushes with weight — it speeds up and
 * turns with a delay. While the ball is in the air it follows off to one side (parked under it, it looked like clipping);
 * the moment the ball lands, a short rev and it RAMS straight through. A hit bounces it away. Returns where it wants to be.
 */
const chargerStep = (e, dt, player) => {
  const cx = e.x + e.w / 2;
  const inRange = player && player.alive && Math.abs(player.cx - cx) < ET.chargerAggro;
  if (inRange && !(e.windup > 0) && !e.rushing) { e.windup = ET.chargerWindup; e.dir = player.cx > cx ? 1 : -1; }
  if (!inRange) { e.rushing = false; e.ramT = 0; e.wasUp = false; }
  if (e.windup > 0) {
    e.windup -= dt; if (e.windup <= 0) { e.windup = 0; e.rushing = true; }
    e.cvx = approach(e.cvx || 0, 0, ET.chargerAccel * 3 * dt);
    return e.x + e.cvx * dt;
  }
  if (!e.rushing) { e.cvx = 0; return e.baseX + Math.sin(e.phase * 1.2) * Math.max(1, (e.x2 - e.x1) / 2); }

  const toward = player.cx > cx ? 1 : -1;
  const up = player.y + player.h < e.y + 8; // clear over its head, or standing higher
  e.bounceT = Math.max(0, (e.bounceT || 0) - dt);
  e.ramT = Math.max(0, (e.ramT || 0) - dt);
  if (up) { e.wasUp = true; e.ramT = 0; }
  else if (e.wasUp && player.onGround) { // it has landed: rev, then ram
    e.wasUp = false; e.ramDir = toward; e.ramT = ET.chargerRamTime; e.windup = ET.chargerRamWindup; e.rushing = false;
    e.dir = toward;
    return e.x;
  }
  let want = toward * ET.chargerSpeed, accel = ET.chargerAccel;
  // having struck (or been landed on), it springs back instead of grinding underneath
  if (player.invuln > 0 && e.bounceT <= 0 && player.box && aabbOverlap(e, player.box)) { e.cvx = -toward * 280; e.bounceT = 0.45; e.ramT = 0; }
  if (e.bounceT > 0) want = 0;
  else if (e.ramT > 0) {
    want = e.ramDir * ET.chargerSpeed * ET.chargerRam; accel *= 2.4;
    if ((cx - player.cx) * e.ramDir > 120) e.ramT = 0; // well past: it comes round again
  } else if (up) {
    const stand = player.cx - toward * ET.chargerStandOff; // on its own side of the ball
    want = clamp((stand - cx) * 3, -ET.chargerSpeed * 0.7, ET.chargerSpeed * 0.7);
  }
  e.cvx = approach(e.cvx || 0, want, accel * dt);
  if (Math.abs(e.cvx) > 40 && !up) e.dir = e.cvx > 0 ? 1 : -1; else if (up) e.dir = toward;
  return e.x + e.cvx * dt;
};

export const updateEnemies = (world, dt, player) => {
  // one list for the whole step: it was rebuilt for every foe, a fifth of the simulation on a slow phone
  const walls = world.solids();
  for (const e of world.enemies) {
    if (!e.alive) continue;
    e.hitFlash = Math.max(0, e.hitFlash - dt * 6);
    if (e.nudge) { e.nudge *= Math.exp(-dt * 14); if (Math.abs(e.nudge) < 0.2) e.nudge = 0; } // knockback nudge (render offset)
    e.phase += dt;
    const ox = e.x; // the renderer animates from the real velocity (e.vx below)
    if (e.recoil) e.recoil = Math.max(0, e.recoil - dt * 5);
    if (e.type === 'patrol') {
      const span = Math.max(1, e.x2 - e.x1);
      const t = (Math.sin(e.phase * 1.4) * 0.5 + 0.5);
      const nx = e.x1 + t * span;
      if (!enemyHitsWall(walls, e, nx)) { e.dir = nx > e.x ? 1 : -1; e.x = nx; }
    } else if (e.type === 'float') {
      const span = Math.max(1, e.x2 - e.x1);
      const nx = e.x1 + (Math.sin(e.phase * 1.1) * 0.5 + 0.5) * span;
      if (!enemyHitsWall(walls, e, nx)) e.x = nx;
      e.y = e.baseY + Math.sin(e.phase * 2.2) * 26;
    } else if (e.type === 'shooter') {
      // armored turret on a pedestal: its gun tracks the player and fires a cannon
      // slug from the MUZZLE (the gun the player sees is the gun that shoots)
      if (e.child) e.y = e.baseY + Math.sin(e.phase * 1.6) * 8; // a boss's flying gun drone bobs
      e.shootT = (e.shootT || ET.shooterFireInterval) - dt;
      const gx = e.x + e.w / 2, gy = e.y + e.h * 0.32; // the gun's pivot
      if (player && player.alive) {
        const want = Math.atan2(player.cy - gy, player.cx - gx);
        e.aim = e.aim == null ? want : e.aim + Math.atan2(Math.sin(want - e.aim), Math.cos(want - e.aim)) * Math.min(1, dt * 5);
      }
      // a pedestal turret is a little gatling: it fires a BURST of cannonballs (a boss's drone fires one)
      // asleep while the player is a screen away (its clock holds just short of the telegraph)
      const near = e.child || (player && Math.abs(player.cx - gx) < ET.turretRange);
      if (!near) e.shootT = Math.max(e.shootT, 0.6);
      if (e.shootT <= 0 && player && player.alive) {
        e.shootT = e.child ? ET.shooterFireInterval : ET.turretBurstInterval;
        e.burst = e.child ? 1 : ET.turretBurst; e.burstT = 0;
      }
      if (e.burst > 0) {
        e.burstT -= dt;
        if (e.burstT <= 0) {
          e.burst--; e.burstT = ET.turretBurstGap;
          const a = (e.aim ?? 0) + (e.child ? 0 : (rng() - 0.5) * 0.12), L = e.child ? 0 : e.w * 0.95;
          world.projectiles.push({ x: gx + Math.cos(a) * L, y: gy + Math.sin(a) * L, vx: Math.cos(a) * ET.enemyBulletSpeed, vy: Math.sin(a) * ET.enemyBulletSpeed, r: e.child ? 8 : 7, dmg: e.child ? ET.enemyBulletDrain : ET.turretBallDrain, from: 'enemy', skin: e.child ? undefined : 'shell', life: 6, alive: true });
          e.recoil = 1;
        }
      }
    } else if (e.type === 'charger') {
      const nx = chargerStep(e, dt, player);
      const to = e.x1 !== e.x2 ? Math.max(Math.min(nx, e.x2), e.x1) : nx;
      if (!enemyHitsWall(walls, e, to)) e.x = to; else e.cvx = 0; // never barrel through a wall
      if (to !== nx) e.cvx = 0; // the end of its beat stops it dead
    } else if (e.type === 'shielded') {
      // drifts like a float foe; beam-proof until a Radial pops its shield
      const span = Math.max(1, e.x2 - e.x1);
      const nx = e.x1 + (Math.sin(e.phase * 0.9) * 0.5 + 0.5) * span;
      if (!enemyHitsWall(walls, e, nx)) e.x = nx;
      e.y = e.baseY + Math.sin(e.phase * 1.7) * 18;
    } else if (e.type === 'relay') {
      // shield-generator node: stationary, gently bobs; destroy all to drop the boss shield
      e.y = e.baseY + Math.sin(e.phase * 2) * 4;
    }
    // tank: a stationary blocker whose cannon lobs a shell when the player is in range
    if (e.type === 'tank' && player && player.alive) {
      const tx = e.x + e.w / 2, ty = e.y + e.h * 0.25, dx = player.cx - tx;
      e.dir = dx < 0 ? -1 : 1;
      e.shootT = (e.shootT || ET.tankFireInterval) - dt;
      if (e.shootT <= 0 && Math.abs(dx) < ET.tankRange) {
        e.shootT = ET.tankFireInterval;
        // a lob that lands on the player's spot: flight time from the distance
        const T = clamp(Math.abs(dx) / 420, 0.7, 1.6), g = ET.tankShellGrav;
        const vx = dx / T, vy = (player.cy - ty - 0.5 * g * T * T) / T;
        world.projectiles.push({ x: tx + e.dir * e.w * 0.7, y: ty, vx, vy, grav: g, r: 10, dmg: ET.enemyBulletDrain * 1.5, from: 'enemy', skin: 'tank-shell', life: 4, alive: true });
        e.recoil = 1;
      }
    }
    e.vx = dt > 0 ? (e.x - ox) / dt : 0;
  }
};

// ── shared boss helpers ────────────────────────────────────────────────────
const shoot = (world, x, y, ang, speed, dmg, extra = {}) =>
  world.projectiles.push({ x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, r: 9, dmg, from: 'boss', life: 6, alive: true, ...extra });

// aimed fan of bullets toward the player; widens as armor is stripped
const fireSpread = (world, b, player, fromBottom = true) => {
  const cx = b.x + b.w / 2, cy = fromBottom ? b.y + b.h : b.y + b.h / 2;
  // escalation follows the SHARE of armor lost, not the plate count, so a boss
  // with more plates fights longer without ever firing a denser fan than the
  // 3-plate tuning (where the share and the count were the same thing)
  const ang = Math.atan2(player.cy - cy, player.cx - cx);
  const n = 3 + ET.bossExtraBullets + Math.round(3 * (b.maxArmor - b.armor) / b.maxArmor);
  for (let i = 0; i < n; i++) shoot(world, cx, cy, ang + (i - (n - 1) / 2) * 0.18, ET.bossBulletSpeed, ET.bossBulletDmg);
};

// full radial ring (panic pattern)
const fireRing = (world, b, count) => {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  for (let i = 0; i < count; i++) shoot(world, cx, cy, (i / count) * TAU + b.phaseT, ET.bossBulletSpeed * 0.8, ET.bossBulletDmg);
};

// spawn capped harasser turrets (overlord swarm)
const spawnChildren = (world, b, dt, player, cap, every) => {
  b.childT -= dt;
  const live = world.enemies.filter((e) => e.child && e.alive).length;
  if (b.childT <= 0 && live < cap && player.alive) {
    b.childT = every;
    const cx = b.x + b.w / 2 + rrange(-b.w / 2, b.w / 2), cy = b.y + b.h * 0.6;
    world.enemies.push({ x: cx, y: cy, w: 30, h: 30, type: 'shooter', child: true, x1: cx, x2: cx, baseY: cy, baseX: cx, phase: rng() * 6, hp: 24, maxHp: 24, shield: false, dir: 1, vx: 0, vy: 0, alive: true, hitFlash: 0, shootT: rrange(0.6, 1.6) });
  }
};

// telegraphed volley scheduler (gunner): wind-up flash, then fire (roadmap #10)
const scheduleVolley = (world, b, dt, player, interval, fire) => {
  if (b.telegraph > 0) {
    b.telegraph -= dt;
    if (b.telegraph <= 0 && player.alive) fire();
  } else {
    b.fireT -= dt;
    if (b.fireT <= 0 && player.alive) { b.fireT = Math.max(0.4 * ET.bossRate, interval * ET.bossRate); b.telegraph = ET.bossTelegraph; }
  }
};

// ── boss move kit ───────────────────────────────────────────────────────────
// Every boss now fights in MOVES: a telegraphed attack, a recovery, then the next move picked at random (never the same
// twice in a row, weighted by how much of its health is gone). The vocabulary borrows from the best of the genre: Mega Man X's
// charge-lanes and wall-clings, Hollow Knight's ground shockwaves you jump, Hades' marked floor strikes, Celeste's
// "read it, then move once".

/** How much of its health is gone, 0..1, continuous (a half-worn bar counts). */
const worn = (b) => (b.maxArmor - b.armor + (1 - (b.bar ?? 1))) / b.maxArmor;
/** The arena floor (the widest platform). */
const floorOf = (world) => { let y = world.h - 80; for (const q of world.platforms) if (!q.bound && !q.wall && q.w >= world.w * 0.8 && q.y < y) y = q.y; return y; };
/** Weighted pick from [[id, weight]], skipping weight 0 and the last move used. */
const choose = (b, opts) => {
  const pool = opts.filter(([id, w]) => w > 0 && id !== b.last);
  const list = pool.length ? pool : opts.filter(([, w]) => w > 0);
  let r = rng() * list.reduce((t, [, w]) => t + w, 0);
  for (const [id, w] of list) { r -= w; if (r <= 0) { b.last = id; return id; } }
  b.last = list[0][0]; return list[0][0];
};
/** A floor-hugging shockwave: jump it. */
const shock = (world, x, floorY, dir, speed, dmg) =>
  world.projectiles.push({ x, y: floorY - 17, vx: dir * speed, vy: 0, r: 16, dmg, from: 'boss', skin: 'shock', life: 3.4, alive: true });
/** A Hades-style marked strike: a warning column, then the bolt (hazards.js runs it once). */
const markStrike = (world, cx, w = 96) => world.strikes.push({ x: cx - w / 2, w, period: ET.strikeWarn + ET.strikeHit + 0.04, t: 0, hitDone: false, groundY: null, once: true });
/** Plunge: lock the player's column, fall, land, throw shockwaves both ways. Shared by the diver's slam and the overlord's pound. */
const startPlunge = (b, player, world) => { b.state = 'rise'; b.stateT = 0.85; b.slamX = clamp(player.cx - b.w / 2, 40, world.w - 40 - b.w); b.vertical = false; };
const updatePlunge = (world, b, dt, player, opts) => {
  const floorY = floorOf(world);
  if (b.state === 'rise') {
    b.y += (opts.top - b.y) * Math.min(1, dt * 6);
    if (b.stateT > 0.32) b.slamX = clamp(player.cx - b.w / 2, 40, world.w - 40 - b.w); // tracks until the last beat, then locks
    b.x += (b.slamX - b.x) * Math.min(1, dt * 7);
    if (b.stateT > 0.3 && b.stateT - dt <= 0.3) markStrike(world, b.slamX + b.w / 2, b.w * 0.8); // the marked column appears at the lock
    if (b.stateT <= 0) { b.state = 'plunge'; b.vertical = true; b.vy = 0; }
    return true;
  }
  if (b.state === 'plunge') {
    b.vy = Math.min(2200, (b.vy || 0) + 5200 * dt);
    b.y += b.vy * dt;
    if (b.y + b.h >= floorY) { // impact: shockwaves both ways, a shower, then it is exposed
      b.y = floorY - b.h; b.vertical = false; b.state = 'recover'; b.stateT = opts.recover; b.vy = 0;
      const cx = b.x + b.w / 2, sp = ET.bossBulletSpeed * 1.35;
      shock(world, cx - b.w / 2, floorY, -1, sp, ET.bossBulletDmg * 1.4); shock(world, cx + b.w / 2, floorY, 1, sp, ET.bossBulletDmg * 1.4);
      if (opts.debris) for (let i = 0; i < opts.debris; i++) shoot(world, rrange(60, world.w - 60), 40, Math.PI / 2 + rrange(-0.12, 0.12), ET.bossBulletSpeed * 0.8, ET.bossBulletDmg);
      world.slam = { x: cx, y: floorY }; // the engine kicks the camera and sparks
    }
    return true;
  }
  return false;
};

// ── archetype brains ────────────────────────────────────────────────────────

// L3 — GUNNER (a saucer): sways across the top and picks a move. FAN = the telegraphed aimed spread; RAIN = a slow bombing run
// edge to edge; PILLARS = marked floor strikes around where you stand (move once, early); RING = a pulse of bullets.
const bossGunner = (world, b, dt, player) => {
  const lost = worn(b);
  b.sway += dt;
  if (!b.state) { b.state = 'sway'; b.cool = 1.2; }
  const home = b.baseX + Math.sin(b.sway * 0.7) * 180;
  if (b.state === 'sway') {
    b.x += (home - b.x) * Math.min(1, dt * 3); b.y += (b.baseY - b.y) * Math.min(1, dt * 4);
    b.cool -= dt;
    if (b.cool <= 0 && player.alive) {
      const mv = choose(b, [['fan', 3], ['rain', 1.6 + lost], ['pillars', lost > 0.12 ? 2.4 : 0], ['ring', lost > 0.35 ? 1.6 : 0]]);
      if (mv === 'fan') { b.state = 'fan'; b.telegraph = ET.bossTelegraph; b.volleys = lost > 0.5 ? 2 : 1; }
      else if (mv === 'rain') { b.state = 'rain'; b.stateT = 3.4; b.rainDir = b.x > world.w / 2 ? -1 : 1; b.bombT = 0.3; }
      else if (mv === 'pillars') { b.state = 'pillars'; b.stateT = 1.9; b.telegraph = ET.bossTelegraph; markPillars(world, player, lost); }
      else { b.state = 'ring'; b.telegraph = ET.bossTelegraph; }
    }
    return;
  }
  if (b.state === 'fan') {
    b.telegraph -= dt;
    if (b.telegraph <= 0) {
      fireSpread(world, b, player);
      if (--b.volleys > 0) b.telegraph = ET.bossTelegraph * 0.7;
      else { b.state = 'sway'; b.cool = (1.5 - lost * 0.5) * ET.bossRate; }
    }
  } else if (b.state === 'rain') {
    b.stateT -= dt;
    const wallL = 40, wallR = world.w - 40 - b.w;
    b.x = clamp(b.x + b.rainDir * 300 * dt, wallL, wallR);
    b.y = b.baseY + Math.sin(b.stateT * 5) * 14;
    b.bombT -= dt;
    if (b.bombT <= 0) { // a bomb that falls and bursts on the floor
      b.bombT = 0.46 * ET.bossRate;
      world.projectiles.push({ x: b.x + b.w / 2, y: b.y + b.h, vx: 0, vy: 60, grav: 640, r: 13, dmg: ET.bossBulletDmg * 1.3, from: 'boss', skin: 'tank-shell', life: 4, alive: true });
    }
    if (b.stateT <= 0 || (b.rainDir > 0 ? b.x >= wallR : b.x <= wallL)) { b.state = 'sway'; b.cool = 1.1 * ET.bossRate; }
  } else if (b.state === 'pillars') {
    b.telegraph = Math.max(0, b.telegraph - dt); b.stateT -= dt;
    if (b.stateT <= 0) { b.state = 'sway'; b.cool = 1.2 * ET.bossRate; }
  } else if (b.state === 'ring') {
    b.telegraph -= dt;
    if (b.telegraph <= 0) { fireRing(world, b, 14 + Math.round(lost * 12)); b.state = 'sway'; b.cool = 1.4 * ET.bossRate; }
  }
};
/** Floor strikes around the player: one under them (move!) and flanking columns that close the easy exits. */
const markPillars = (world, player, lost) => {
  const offs = lost > 0.55 ? [-240, -80, 80, 240] : lost > 0.3 ? [-190, 0, 190] : [-150, 150];
  for (const o of offs) markStrike(world, clamp(player.cx + o + rrange(-20, 20), 70, world.w - 70), 90);
};

// L6 — DIVER (Storm Eagle): hovers dropping a feather fan, then one of three runs. DIVE locks your height and charges the
// lane; SWOOP is a curved low pass (jump over the dip); SLAM rises over you, locks, and falls: a marked column and two
// floor shockwaves to jump. After each run it is exposed for a beat.
const bossDiver = (world, b, dt, player) => {
  const lost = worn(b);
  if (!b.state) { b.state = 'hover'; b.stateT = 1.2; }
  b.stateT -= dt;
  if (updatePlunge(world, b, dt, player, { top: b.baseY, recover: 1.0 })) return;
  if (b.state === 'hover') {
    const targX = b.side < 0 ? 120 : world.w - 120 - b.w;
    b.x += (targX - b.x) * Math.min(1, dt * 3);
    b.y = b.baseY + Math.sin(b.phaseT * 3) * 12;
    b.fireT -= dt;
    if (b.fireT <= 0 && player.alive) {
      b.fireT = 0.55 * ET.bossRate;
      const cx = b.x + b.w / 2, n = 3 + ET.bossExtraBullets + Math.round(3 * lost); // share-based, like the gunner
      for (let i = 0; i < n; i++) shoot(world, cx, b.y + b.h, Math.PI / 2 + (i - (n - 1) / 2) * 0.22, ET.bossBulletSpeed * 0.7, ET.bossBulletDmg, { skin: "feather" });
    }
    if (b.stateT <= 0) {
      const mv = choose(b, [['dive', 3], ['swoop', lost > 0.1 ? 2.2 : 0], ['slam', lost > 0.2 ? 2.6 : 0]]);
      if (mv === 'slam') { startPlunge(b, player, world); return; }
      b.curve = mv === 'swoop'; b.y0 = b.y;
      b.state = 'wind'; b.stateT = ET.bossDiveWind;
      b.diveY = b.curve ? floorOf(world) - b.h - 6 : clamp(player.cy - b.h / 2, 110, world.h - 200);
    }
  } else if (b.state === 'wind') {
    b.y += (b.baseY - b.y) * Math.min(1, dt * 5); // pull back up to lunge
    if (b.stateT <= 0) { b.state = 'dive'; b.diveDir = b.side < 0 ? 1 : -1; b.span = Math.max(1, world.w - 48 - b.w); b.x0 = b.x; }
  } else if (b.state === 'dive') {
    if (b.curve) { const prog = clamp((b.x - b.x0) * b.diveDir / b.span, 0, 1); b.y = b.baseY + (b.diveY - b.baseY) * Math.sin(prog * Math.PI); }
    else b.y += (b.diveY - b.y) * Math.min(1, dt * 9);
    b.x += b.diveDir * ET.bossDiveSpeed * (b.curve ? 0.85 : 1) * dt;
    if ((b.diveDir > 0 && b.x + b.w >= world.w - 24) || (b.diveDir < 0 && b.x <= 24)) {
      b.state = 'recover'; b.stateT = 0.7; b.side = -b.side; b.diveY = null; b.curve = false;
    }
  } else { // recover — vulnerable climb back to the top
    b.y += (b.baseY - b.y) * Math.min(1, dt * 3);
    if (b.stateT <= 0) { b.state = 'hover'; b.stateT = 1.0; }
  }
};

// L9 — WARDEN (Boomer Kuwanger): blinks around throwing returning boomerangs. Now it also HORN-RUSHES along the floor (a
// marked lane: only a double jump clears its body) and, wounded, throws a boomerang STORM from a corner. Each move leaves
// it exposed for a window: time your charge.
const bossWarden = (world, b, dt, player) => {
  const lost = worn(b), floorY = floorOf(world);
  if (!b.state) { b.state = 'attack'; b.stateT = 0.6; }
  b.stateT -= dt;
  if (b.state === 'attack') {
    b.y = b.baseY + Math.sin(b.phaseT * 2) * 14;
    // exposed: throw, then re-blink. The move for this beat was chosen at the blink.
    if (b.stateT <= 0 && player.alive) {
      if (b.mv === 'storm') fireStorm(world, b, player, 3 + Math.round(lost * 3)); else fireBoomerang(world, b, player);
      b.state = 'blink'; b.stateT = 1.5 * ET.bossWindow;
    }
  } else if (b.state === 'blink') { // brief fade, then reappear elsewhere
    b.y = b.baseY + Math.sin(b.phaseT * 2) * 14;
    if (b.stateT <= 0) {
      const mv = choose(b, [['boomer', 3], ['rush', lost > 0.1 ? 2.4 : 0], ['storm', lost > 0.35 ? 1.8 : 0]]);
      b.mv = mv;
      if (mv === 'rush') { // appears on the far side, on the floor, and marks its lane
        b.state = 'rushw'; b.stateT = 0.8 * ET.bossRate + 0.2;
        b.diveDir = player.cx < world.w / 2 ? -1 : 1; // runs toward the side the player is NOT on first, then sweeps through
        b.x = b.diveDir > 0 ? 40 : world.w - 40 - b.w; b.y = floorY - b.h; b.diveY = b.y;
        b.telegraph = ET.bossTelegraph;
      } else {
        b.x = rrange(180, world.w - 180 - b.w); b.baseY = rrange(100, 340);
        b.state = 'attack'; b.stateT = 1.1;
      }
    }
  } else if (b.state === 'rushw') {
    b.telegraph = Math.max(0, b.telegraph - dt);
    if (b.stateT <= 0) { b.state = 'rush'; b.telegraph = 0; }
  } else if (b.state === 'rush') {
    b.x += b.diveDir * ET.bossDiveSpeed * 1.1 * dt;
    b.sparkT -= dt;
    if (b.sparkT <= 0) { b.sparkT = 0.14; shoot(world, b.x + b.w / 2, b.y + 20, -Math.PI / 2 + rrange(-0.4, 0.4), ET.bossBulletSpeed * 0.7, ET.bossBulletDmg * 0.7); }
    if ((b.diveDir > 0 && b.x + b.w >= world.w - 24) || (b.diveDir < 0 && b.x <= 24)) { b.state = 'blink'; b.stateT = 1.4 * ET.bossWindow; b.baseY = 200; } // spent: it stands, exposed, then blinks
  }
};

const fireBoomerang = (world, b, player) => {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const base = Math.atan2(player.cy - cy, player.cx - cx);
  for (const s of [-1, 1]) shoot(world, cx, cy, base, ET.bossBulletSpeed, ET.bossBulletDmg, { life: 3.2, turn: s * ET.bossBoomerangTurn });
};
/** The wounded throw: a fan of curving boomerangs from where it stands, wider than the pair. */
const fireStorm = (world, b, player, n) => {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2, base = Math.atan2(player.cy - cy, player.cx - cx);
  for (let i = 0; i < n; i++) {
    const off = (i - (n - 1) / 2) * 0.34;
    shoot(world, cx, cy, base + off, ET.bossBulletSpeed * (0.85 + (i % 2) * 0.2), ET.bossBulletDmg, { life: 3.4, turn: (i % 2 ? 1 : -1) * ET.bossBoomerangTurn });
  }
};

// L12 — OVERLORD (Spark Mandrill finale): clings to a wall firing aimed shots, then WALL-DASHES (marked lane) raining ceiling
// sparks, or POUNDS (rises, locks your column, falls: a marked strike and two floor shockwaves). A harasser swarm all the
// while and, past two thirds, radial enrage rings. The everything-fight.
const bossOverlord = (world, b, dt, player) => {
  const lost = worn(b);
  spawnChildren(world, b, dt, player, ET.overlordSwarmMax, ET.overlordSwarmEvery);
  if (!b.state) { b.state = 'cling'; b.stateT = ET.overlordCling + 0.8; } // a longer look before the first dash
  b.stateT -= dt;
  if (updatePlunge(world, b, dt, player, { top: 90, recover: 1.1, debris: 3 + Math.round(lost * 3) })) { /* rising / plunging */ }
  else if (b.state === 'cling') {
    const wx = b.wall < 0 ? 24 : world.w - 24 - b.w;
    b.x += (wx - b.x) * Math.min(1, dt * 4);
    b.y = clamp(player.cy - b.h / 2 + Math.sin(b.phaseT * 2) * 18, 90, world.h - 220);
    b.fireT -= dt;
    if (b.fireT <= 0 && player.alive) { b.fireT = ET.overlordFireEvery; fireSpread(world, b, player, false); }
    if (b.stateT <= 0) {
      if (choose(b, [['dash', 3], ['pound', lost > 0.12 ? 2.4 : 0]]) === 'pound') { startPlunge(b, player, world); return; }
      b.state = 'wind'; b.stateT = ET.bossDiveWind; b.diveY = clamp(player.cy - b.h / 2, 90, world.h - 220);
    }
  } else if (b.state === 'wind') {
    if (b.stateT <= 0) { b.state = 'dash'; b.diveDir = b.wall < 0 ? 1 : -1; }
  } else if (b.state === 'dash') {
    b.y += (b.diveY - b.y) * Math.min(1, dt * 9);
    b.x += b.diveDir * ET.bossDiveSpeed * 1.15 * dt;
    b.sparkT -= dt;
    if (b.sparkT <= 0) { b.sparkT = ET.overlordSparkEvery; shoot(world, b.x + b.w / 2, b.y, Math.PI / 2, ET.bossBulletSpeed * 0.9, ET.bossBulletDmg); }
    if ((b.diveDir > 0 && b.x + b.w >= world.w - 24) || (b.diveDir < 0 && b.x <= 24)) {
      b.state = 'cling'; b.stateT = ET.overlordCling; b.wall = -b.wall; b.diveY = null;
    }
  } else if (b.state === 'recover') { // after a pound: exposed, then back to the wall
    b.y += (clamp(player.cy - b.h / 2, 90, world.h - 220) - b.y) * Math.min(1, dt * 2);
    if (b.stateT <= 0) { b.state = 'cling'; b.stateT = ET.overlordCling * 0.8; b.wall = b.x + b.w / 2 < world.w / 2 ? -1 : 1; }
  }
  // enrage: radial bursts over the last third of its health
  if (lost >= 0.66) {
    b.ragT -= dt;
    if (b.ragT <= 0 && player.alive) { b.ragT = 2.0; fireRing(world, b, 16); }
  }
};

const BOSS_BRAINS = { gunner: bossGunner, diver: bossDiver, warden: bossWarden, overlord: bossOverlord };

/** Every boss answers a player who has found a spot and stays in it: a marked strike lands there (once per stay). */
const punishCamping = (world, b, dt, player) => {
  if (!player || !player.alive) { b.camp = null; return; }
  const c = b.camp;
  // hard and up: shuffling along one ledge is still the same spot
  const radius = ET.bossCampRadius * (ET.bossRate < 0.8 ? 2.2 : 1);
  if (!c || Math.hypot(player.cx - c.x, player.cy - c.y) > radius) { b.camp = { x: player.cx, y: player.cy, t: 0 }; return; }
  c.t += dt;
  const limit = ET.bossCampAfter * (0.5 + 0.5 * ET.bossRate);
  if (c.t < limit || world.strikes.some((s) => s.once)) return;
  // the finale does not send weather: it comes down on you itself (and so leaves the line you were lining up)
  if (b.archetype === 'overlord') {
    if (b.state !== 'cling' && b.state !== 'recover') return;
    c.t = 0;
    startPlunge(b, player, world);
    return;
  }
  c.t = 0;
  markStrike(world, clamp(player.cx, 70, world.w - 70), 110);
  world.strikes[world.strikes.length - 1].drain = ET.bossCampDrain * (ET.bossBulletDrain / 7);
};

export const updateBoss = (world, dt, player) => {
  const b = world.boss;
  if (!b || !b.alive) return;
  b.hitFlash = Math.max(0, b.hitFlash - dt * 3);
  b.phaseT += dt;
  punishCamping(world, b, dt, player);
  (BOSS_BRAINS[b.archetype] || bossGunner)(world, b, dt, player);
};

// Energy a boss gives back per bar of its health you wear down. A full shot (35 Volt) returns 45, so a player who lands
// their shots can always keep fighting; the burst and the boss weapons return less than they cost (TUNING.bossRefundOther).
const dropRefund = (world, b, frac, perBar) => {
  b.dropAcc = (b.dropAcc || 0) + frac * perBar;
  let i = 0;
  while (b.dropAcc >= 10 && i < 3) {
    const big = b.dropAcc >= 30;
    b.dropAcc -= big ? 30 : 10;
    const c = world.dropCapsule(b.x + b.w / 2 + rrange(-140, 140), b.y + b.h + rrange(40, 120), big);
    c.homeT = ET.crackDropHomeDelay + i * 0.18; // they home onto the player: the reward reaches the perch
    i++;
  }
};

/**
 * A shot connects with the boss. `frac` is how much of one health bar it takes: a full charge takes a whole bar, half a
 * charge takes half, a tap takes a sliver. When a bar runs out the plate tears off (spectacle, slow-mo).
 */
export const bossTakeHit = (world, juice, audio, player, frac = 1, refund = ET.bossRefundShot) => {
  const b = world.boss;
  if (!b || !b.alive) return;
  const f = clamp(frac, 0.02, 1);
  b.bar = (b.bar ?? 1) - f;
  b.hitFlash = 0.35 + 0.65 * f;
  dropRefund(world, b, f, refund);
  if (b.bar > 0) { // a chip: the boss flinches, the hit is felt but not a crack
    juice?.bossChip?.(b.x + b.w / 2, b.y + b.h / 2, f);
    audio?.bossHit();
    return;
  }
  b.armor = Math.max(0, b.armor - 1);
  b.bar = b.armor > 0 ? clamp(1 + b.bar, 0.05, 1) : 0; // the overkill carries into the next bar
  b.hitFlash = 1;
  // the finale hits back: a cracked Overlord winds up at once and dashes your lane (telegraphed),
  // so every plate has to be earned twice — land the shot, then get out of the way
  if (b.archetype === 'overlord' && b.armor > 0 && b.state === 'cling') { b.state = 'wind'; b.stateT = ET.bossDiveWind; b.diveY = clamp(player ? player.cy - b.h / 2 : b.y, 90, world.h - 220); }
  juice?.bossCrack(b.x + b.w / 2, b.y + b.h / 2);
  juice?.armorDebris(b.x + b.w / 2, b.y + b.h * 0.2, b.armor > b.maxArmor / 2 ? '#3f5aa8' : '#a83a5a'); // the plate tears off (plan D3)
  audio?.armorCrack?.();
  juice?.hitstop(ET.hitstopBoss);                 // freeze (roadmap #5)
  juice?.slowmo(ET.slowmoBossTime, ET.slowmoScale); // cinematic slow-mo (roadmap #10)
  audio?.bossHit();
  if (b.armor <= 0) {
    b.alive = false; b.dead = true;
    // clear incoming fire on the kill
    world.projectiles = world.projectiles.filter((p) => p.from !== 'boss');
    juice?.bossDeath(b.x + b.w / 2, b.y + b.h / 2);
    audio?.bossDeath();
  }
};
