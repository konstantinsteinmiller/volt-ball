// enemies.js — enemy brains (patrol / float / tank) and the boss bullet-hell AI
// + the 3-Max-Power-shot armor loop that refuels the player with Big capsules.
// All functions operate on the World passed in (no engine state of their own).

import { updateFlutter } from './flutter.js';
import { TUNING } from './tuning.js';
import { isNewFoe, updateNewFoe, resetNewFoe, floorBelow } from './newFoes.js';
import { TAU, rrange, clamp, rng, approach, aabbOverlap, rayRect } from './core.js';
import { railY } from './rails.js';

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

/** A hovering foe's bob, kept a little above the floor under its home spot (a drone 20 up bobbing 26 dipped into the ground). */
const FLOOR_CLEAR = 6;
const keepOffFloor = (world, e, y) => {
  const f = floorBelow(world, e);
  return f == null || f - (e.baseY + e.h) <= 0 ? y : Math.min(y, f - e.h - FLOOR_CLEAR);
};

/**
 * The guard with its bubble popped (owner, 3 Dec 2026): the little jet-pack pilot left behind was taken for a harmless leftover,
 * and players waited at the door it keeps shut. Now it turns to the ball, its eyes blink (render.js) and it plinks small, slow,
 * weak shots at it from in range: plainly a foe still to beat.
 */
const guardFire = (world, e, dt, player) => {
  if (!player || !player.alive) return;
  const cx = e.x + e.w / 2, cy = e.y + e.h * 0.35, dx = player.cx - cx, dy = player.cy - cy;
  e.dir = dx < 0 ? -1 : 1;
  if (e.gunT == null) e.gunT = ET.guardShotFirst;
  if (Math.abs(dx) > ET.guardShotRange || Math.abs(dy) > ET.guardShotRange * 0.6) { e.gunT = Math.max(e.gunT, ET.guardShotFirst); return; }
  e.gunT -= dt;
  if (e.gunT > 0) return;
  e.gunT = ET.guardShotEvery;
  const a = Math.atan2(dy, dx);
  world.projectiles.push({ x: cx + Math.cos(a) * e.w * 0.5, y: cy + Math.sin(a) * e.w * 0.5, vx: Math.cos(a) * ET.guardShotSpeed, vy: Math.sin(a) * ET.guardShotSpeed, r: 6, dmg: ET.guardShotDrain, from: 'enemy', life: 3, alive: true });
  e.recoil = 1;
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

// ── the later stages' foes ──────────────────────────────────────────────────
/** A flying bomber: sweeps high over its beat and drops a bomb when the ball is nearly underneath. */
const updateBomber = (world, e, dt, player) => {
  const span = Math.max(1, e.x2 - e.x1);
  e.x = e.x1 + (Math.sin(e.phase * 0.9) * 0.5 + 0.5) * span;
  e.y = e.baseY + Math.sin(e.phase * 2.3) * 9;
  e.dir = Math.cos(e.phase * 0.9) >= 0 ? 1 : -1;
  e.shootT = Math.max(0, (e.shootT || 0) - dt);
  const cx = e.x + e.w / 2;
  if (e.shootT <= 0 && player?.alive && Math.abs(player.cx - cx) < 110 && player.cy > e.y + e.h && player.cy - e.y < 620) {
    e.shootT = ET.bomberInterval * ET.bossRate; e.recoil = 1;
    world.projectiles.push({ x: cx, y: e.y + e.h + 6, vx: 0, vy: 40, grav: 760, r: 12, dmg: ET.bombDrain, from: 'enemy', kind: 'bomb', skin: 'bomb', life: 4, alive: true });
  }
};
/**
 * A swarm: asleep until the ball comes near, then it follows for good, through walls, hovering just beside the ball (so a
 * level shot finds it) and biting once a second for as long as it is there. Kill it, or be drained.
 */
const updateSwarm = (world, e, dt, player) => {
  if (!player?.alive || e.drop) return; // (still falling from the airship: hooks.js)
  const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
  if (!e.awake) {
    e.y = e.baseY + Math.sin(e.phase * 2) * 10;
    if (e.dozy) { e.dir = player.cx > cx ? 1 : -1; return; } // asleep for good: a target, never a threat (Generator Yard's nest)
    if (Math.hypot(player.cx - cx, player.cy - cy) > ET.swarmWake) return;
    e.awake = true; e.side = cx < player.cx ? -1 : 1; e.biteT = ET.swarmEvery; e.cvx = 0; e.cvy = 0;
  }
  const tx = player.cx + e.side * 36 + Math.sin(e.phase * 5) * 8, ty = player.cy + Math.sin(e.phase * 3.3) * 10;
  const dx = tx - cx, dy = ty - cy, d = Math.hypot(dx, dy) || 1, sp = Math.min(ET.swarmSpeed, d * 4);
  e.cvx = approach(e.cvx || 0, (dx / d) * sp, 700 * dt); e.cvy = approach(e.cvy || 0, (dy / d) * sp, 700 * dt);
  e.x += e.cvx * dt; e.y += e.cvy * dt;
  e.dir = player.cx > cx ? 1 : -1;
  // the bite clock only runs while it is on the ball, so a swarm just arriving gives a beat of warning
  if (Math.hypot(player.cx - cx, player.cy - cy) < 66) {
    e.biteT -= dt;
    if (e.biteT <= 0) { e.biteT = ET.swarmEvery; world.swarmBites = (world.swarmBites || 0) + (e.bite != null ? e.bite / ET.swarmDrain : 1); }
  } else e.biteT = Math.max(e.biteT ?? 0, ET.swarmEvery * 0.6);
};
/** The Diver's helper: bumbles after the ball, springs back off it. */
const updateChick = (world, e, dt, player) => {
  if (!player?.alive) return;
  const dx = player.cx - (e.x + e.w / 2), dy = player.cy - (e.y + e.h / 2), d = Math.hypot(dx, dy) || 1;
  if (player.invuln > 0 && player.box && aabbOverlap(e, player.box)) { e.cvx = -(dx / d) * 240; e.cvy = -140; }
  e.cvx = approach(e.cvx, (dx / d) * ET.chickSpeed, 420 * dt); e.cvy = approach(e.cvy, (dy / d) * ET.chickSpeed + Math.sin(e.phase * 7) * 60, 420 * dt);
  e.x = clamp(e.x + e.cvx * dt, 26, world.w - 26 - e.w); e.y = clamp(e.y + e.cvy * dt, 30, world.h - 90);
  e.dir = dx >= 0 ? 1 : -1;
};
/**
 * The foreman (stage 7): walks the ball down, POUNDS the floor when close (a shockwave each way: jump), RUSHES when the
 * ball keeps its distance, and lobs scrap in between. Below half it hurries and pounds twice.
 */
const updateBrute = (world, e, dt, player) => {
  if (!player?.alive) return;
  const cx = e.x + e.w / 2, dx = player.cx - cx, hurt = e.hp < e.maxHp * 0.5, floorY = e.y + e.h;
  if (!e.awake) { if (Math.abs(dx) > 620 || Math.abs(player.cy - e.y) > 300) return; e.awake = true; e.state = 'walk'; e.stateT = 1; e.tossT = 2.5; world.bruteWoke = e; }
  e.stateT -= dt; e.tossT -= dt;
  const clampX = (x) => clamp(x, e.x1, e.x2);
  const wave = () => {
    const sp = ET.bossBulletSpeed * 1.3, dmg = ET.bruteDrain;
    shock(world, cx - e.w / 2, floorY, -1, sp, dmg); shock(world, cx + e.w / 2, floorY, 1, sp, dmg);
    world.slam = { x: cx, y: floorY };
  };
  if (e.state === 'walk') {
    e.dir = dx >= 0 ? 1 : -1;
    e.x = clampX(e.x + e.dir * (hurt ? 150 : 95) * dt);
    if (Math.abs(dx) < 170) { e.state = 'raise'; e.stateT = (hurt ? 0.5 : 0.7) * ET.bossRate; e.windup = e.stateT; }
    else if (Math.abs(dx) > 400 && e.stateT <= 0) { e.state = 'aim'; e.stateT = 0.7 * ET.bossRate; e.windup = e.stateT; }
    else if (e.tossT <= 0) {
      e.tossT = (hurt ? 2.4 : 3.8) * ET.bossRate; e.recoil = 1;
      for (const lead of hurt ? [-90, 40, 170] : [0, 130]) {
        const T = 1.1, ty = e.y + 20, g = 900, tx = player.cx + lead * e.dir;
        world.projectiles.push({ x: cx, y: ty, vx: (tx - cx) / T, vy: (player.cy - ty - 0.5 * g * T * T) / T, grav: g, r: 11, dmg: ET.bruteDrain * 0.7, from: 'enemy', skin: 'tank-shell', life: 4, alive: true });
      }
    }
  } else if (e.state === 'raise') {
    e.windup = Math.max(0, e.stateT);
    if (e.stateT <= 0) { wave(); e.state = 'stuck'; e.stateT = 1.0; e.second = hurt ? 0.45 : 0; e.recoil = 1; }
  } else if (e.state === 'stuck') { // fist in the floor: the opening
    if (e.second > 0) { e.second -= dt; if (e.second <= 0) wave(); }
    if (e.stateT <= 0) { e.state = 'walk'; e.stateT = 0.8; }
  } else if (e.state === 'aim') {
    e.windup = Math.max(0, e.stateT); e.dir = dx >= 0 ? 1 : -1;
    if (e.stateT <= 0) { e.state = 'rush'; e.stateT = 0.9; e.rushDir = e.dir; }
  } else if (e.state === 'rush') {
    const nx = clampX(e.x + e.rushDir * 470 * dt);
    if (nx === e.x || e.stateT <= 0 || (cx - player.cx) * e.rushDir > 110) { e.state = 'stuck'; e.stateT = 0.8; e.second = 0; }
    e.x = nx;
  }
  e.rushing = e.state === 'rush';
};

/** After a respawn: what had woken goes home and to sleep; the foreman is whole again. */
export const resetFoes = (world) => {
  for (const e of world.enemies) {
    if (!e.alive || e.air) continue;
    if (isNewFoe(e.type)) { resetNewFoe(e); continue; }
    if (!(e.type === 'swarm' || e.type === 'brute')) continue;
    e.x = e.baseX; e.y = e.baseY; e.awake = false; e.state = null; e.windup = 0; e.rushing = false;
    if (e.type === 'brute') e.hp = e.maxHp;
  }
  world.swarmBites = 0; world.tether = null; world.pull = 0;
};

export const updateEnemies = (world, dt, player) => {
  // one list for the whole step: it was rebuilt for every foe, a fifth of the simulation on a slow phone
  const walls = world.solids();
  for (const e of world.enemies) {
    if (!e.alive) continue;
    e.hitFlash = Math.max(0, e.hitFlash - dt * 6);
    if (e.drop) continue; // falling from the airship (hooks.js moves it): itself once it lands
    if (e.xMark > 0) { e.xMark -= dt; e.xAge += dt; }
    if (e.nudge) { e.nudge *= Math.exp(-dt * 14); if (Math.abs(e.nudge) < 0.2) e.nudge = 0; } // knockback nudge (render offset)
    e.phase += dt;
    const ox = e.x; // the renderer animates from the real velocity (e.vx below)
    if (e.recoil) e.recoil = Math.max(0, e.recoil - dt * 5);
    if (e.type === 'patrol') {
      const span = Math.max(1, e.x2 - e.x1);
      const t = (Math.sin(e.phase * 1.4) * 0.5 + 0.5);
      const nx = e.x1 + t * span;
      if (!enemyHitsWall(walls, e, nx)) { e.dir = nx > e.x ? 1 : -1; e.x = nx; }
      if (e.onRail) { // a walker on a storm cable: its feet follow the wire's slope
        if (e._rail === undefined) { const cx = e.x + e.w / 2; e._rail = (world.rails || []).find((r) => cx >= r.x0 && cx <= r.x1 && Math.abs(railY(r, cx) - (e.y + e.h)) < 80) || null; }
        if (e._rail) e.y = railY(e._rail, clamp(e.x + e.w / 2, e._rail.x0, e._rail.x1)) - e.h;
      }
    } else if (e.type === 'float' && e.homing) {
      // a ZIP-LINE drone (rails.js): hovers until the hero is close, then flies straight at him; shoot it down before it arrives
      const dx = player.cx - (e.x + e.w / 2), dy = player.cy - (e.y + e.h / 2), d = Math.hypot(dx, dy) || 1;
      if (player.alive && d < (e.range || 760)) { e.homeOn = true; }
      if (e.homeOn && player.alive) { const sp = e.homeSpeed || 300; e.x += (dx / d) * sp * dt; e.y += (dy / d) * sp * 0.85 * dt; e.dir = dx > 0 ? 1 : -1; }
      else e.y = e.baseY + Math.sin(e.phase * 2.2) * 18;
    } else if (e.type === 'float') {
      const span = Math.max(1, e.x2 - e.x1);
      const nx = e.x1 + (Math.sin(e.phase * 1.1) * 0.5 + 0.5) * span;
      if (!enemyHitsWall(walls, e, nx)) e.x = nx;
      e.y = keepOffFloor(world, e, e.baseY + Math.sin(e.phase * 2.2) * 26);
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
      // a turret with `firstDelay` wakes slowly: the first time the hero comes in range its clock waits that long (a teaching beat)
      else if (e.firstDelay && !e.woke) { e.woke = true; e.shootT = Math.max(e.shootT, e.firstDelay); }
      if (e.shootT <= 0 && player && player.alive) {
        e.shootT = e.child ? ET.shooterFireInterval : ET.turretBurstInterval * (e.fireMul || 1);
        e.burst = e.child ? 1 : ET.turretBurst + (e.extraBurst || 0); e.burstT = 0;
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
      // a guard set down ON a floor walks it (legs planted, jets off: render.js); one placed in the air hovers on its jets, and
      // its bob never dips it into the floor below (it bobbed 18 into and out of the ground, legs dangling: "a jellyfish")
      if (e.grounded == null) { const f = floorBelow(world, e); e.grounded = f != null && Math.abs(f - (e.baseY + e.h)) <= 6; }
      e.y = e.grounded ? e.baseY : keepOffFloor(world, e, e.baseY + Math.sin(e.phase * 1.7) * 18);
      if (!e.shield) guardFire(world, e, dt, player);
    } else if (e.type === 'relay') {
      // shield-generator node: stationary, gently bobs; destroy all to drop the boss shield
      e.y = e.baseY + Math.sin(e.phase * 2) * 4;
    }
    else if (e.type === 'bomber') updateBomber(world, e, dt, player);
    else if (e.type === 'swarm') updateSwarm(world, e, dt, player);
    else if (e.type === 'chick') updateChick(world, e, dt, player);
    else if (e.type === 'brute') updateBrute(world, e, dt, player);
    else if (isNewFoe(e.type)) updateNewFoe(world, e, dt, player);
    else if (e.type === 'flutter') updateFlutter(world, e, dt, player);
    // tank: a stationary blocker whose cannon lobs a shell when the player is in range
    if (e.type === 'tank' && player && player.alive) {
      const tx = e.x + e.w / 2, ty = e.y + e.h * 0.25, dx = player.cx - tx;
      e.dir = dx < 0 ? -1 : 1;
      e.shootT = (e.shootT || ET.tankFireInterval) - dt;
      if (e.shootT <= 0 && Math.abs(dx) < ET.tankRange) {
        e.shootT = ET.tankFireInterval * (e.fireMul || 1);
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
/**
 * SLAM (every boss): rise, lock the ball's column, fall, throw shockwaves both ways, then stay STUCK on the floor for a
 * beat. It hits `slamMult` harder than anything else of its size, and that beat is how a fight from the floor is won.
 */
const startPlunge = (b, player, world) => {
  const low = onFloor(world, player);
  b.state = 'rise'; b.stateT = low ? ET.slamRiseFloor : ET.slamRise; b.slamX = clamp(player.cx - b.w / 2, 40, world.w - 40 - b.w); b.vertical = false; b.floorT = 0;
};
/** A slam chosen against a floor fighter is a double: the second falls as soon as the first lets go. */
const slamAt = (b, player, world, again = onFloor(world, player) ? 1 : 0) => { b.again = again; startPlunge(b, player, world); };
const updatePlunge = (world, b, dt, player, opts) => {
  const floorY = floorOf(world);
  if (b.state === 'rise') {
    b.y += (opts.top - b.y) * Math.min(1, dt * 6);
    const lock = b.lock ?? 0.3; // (the first boss locks, and marks the column, earlier: GUNNER_SLAM)
    if (b.stateT > lock + 0.02) b.slamX = clamp(player.cx - b.w / 2, 40, world.w - 40 - b.w); // tracks until the last beat, then locks
    b.x += (b.slamX - b.x) * Math.min(1, dt * 7);
    if (b.stateT > lock && b.stateT - dt <= lock) markStrike(world, b.slamX + b.w / 2, b.w * 0.8); // the marked column appears at the lock
    if (b.stateT <= 0) { b.state = 'plunge'; b.vertical = true; b.vy = 0; }
    return true;
  }
  if (b.state === 'plunge') {
    b.vy = Math.min(2200, (b.vy || 0) + 5200 * dt);
    b.y += b.vy * dt;
    if (b.y + b.h >= floorY) { // impact: shockwaves both ways, a shower, then it is exposed
      b.y = floorY - b.h; b.vertical = false; b.state = 'grounded'; b.stateT = ET.slamGrounded * ET.bossWindow; b.vy = 0; b.after = opts.recover;
      const cx = b.x + b.w / 2, sp = ET.bossBulletSpeed * 1.35, dmg = ET.bossBulletDmg * 1.4 * ET.slamMult;
      shock(world, cx - b.w / 2, floorY, -1, sp, dmg); shock(world, cx + b.w / 2, floorY, 1, sp, dmg);
      if (opts.debris) for (let i = 0; i < opts.debris; i++) shoot(world, rrange(60, world.w - 60), 40, Math.PI / 2 + rrange(-0.12, 0.12), ET.bossBulletSpeed * 0.8, ET.bossBulletDmg);
      world.slam = { x: cx, y: floorY }; // the engine kicks the camera and sparks
    }
    return true;
  }
  if (b.state === 'grounded') { // stuck where it landed
    b.y = floorY - b.h;
    if (b.stateT <= 0) {
      if (b.again > 0 && player.alive) { b.again--; startPlunge(b, player, world); } else { b.state = 'recover'; b.stateT = b.after ?? opts.recover; }
    }
    return true;
  }
  return false;
};

// ── what every boss shares: how long the ball has held the floor, and the half-health rampage ──
const onFloor = (world, player) => player.y + player.h >= floorOf(world) - 6;
/** The slam's weight in a move draw: rare for a climber, the usual answer to a player who fights from the floor. */
const slamWeight = (b, world, player, base) => (onFloor(world, player) ? 5 + base : base);
// (never twice running: between two forced slams the boss still shows what else it has)
const slamDue = (b) => (b.floorT || 0) >= ET.slamFloorForce * ET.bossRate + 0.5 && b.last !== 'slam' && b.last !== 'pound';
/** Raging: shorter rests between moves. */
const rest = (b, t) => t * ET.bossRate * (b.rampage > 0 ? 0.45 : 1);

const updateRage = (world, b, dt, player) => {
  if (player?.alive) b.floorT = onFloor(world, player) ? (b.floorT || 0) + dt : Math.max(0, (b.floorT || 0) - dt * 2);
  if (!b.raged && worn(b) >= ET.rampageAt) { b.raged = true; b.rampage = ET.rampageTime; b.rageT = 0.9; world.rampage = { x: b.x + b.w / 2, y: b.y + b.h / 2 }; }
  if (b.rampage > 0) b.rampage = Math.max(0, b.rampage - dt);
};

/** The Diver's helpers: small robot chicks that follow the ball about. They die to anything and barely hurt. */
const spawnChicks = (world, b, dt, player) => {
  b.chickT = (b.chickT ?? 2) - dt * (b.rampage > 0 ? 2.5 : 1);
  if (b.chickT > 0 || !player.alive) return;
  const cap = ET.chickMax + (b.rampage > 0 ? 1 : 0);
  if (world.enemies.filter((e) => e.type === 'chick' && e.alive).length >= cap) return;
  b.chickT = ET.chickEvery * ET.bossRate;
  const x = b.x + b.w / 2, y = b.y + b.h * 0.7;
  world.enemies.push({ x, y, w: 36, h: 32, type: 'chick', child: true, noDrop: true, contact: ET.chickDrain * (ET.bossBulletDrain / 7), x1: x, x2: x, baseY: y, baseX: x, phase: rng() * 6, hp: 8, maxHp: 8, shield: false, dir: 1, vx: 0, vy: 0, cvx: rrange(-80, 80), cvy: 60, alive: true, hitFlash: 0, shootT: 0 });
};

export const updateMines = (world, dt) => {
  if (!world.mines?.length) return;
  for (let i = world.mines.length - 1; i >= 0; i--) {
    const m = world.mines[i];
    m.t += dt;
    if (m.t < m.fly) { const k = Math.min(1, dt / Math.max(dt, m.fly - m.t + dt)); m.x += (m.tx - m.x) * k; m.y += (m.ty - m.y) * k; continue; }
    m.x = m.tx; m.y = m.ty;
    if (m.t < m.fly + m.fuse) continue;
    for (let n = 0; n < 7; n++) shoot(world, m.x, m.y - 6, Math.PI + (n / 6) * Math.PI, ET.bossBulletSpeed * 0.85, ET.bossBulletDmg, { life: 1.5 });
    world.impacts.push({ x: m.x, y: m.y, big: true });
    world.mines.splice(i, 1);
  }
};
/** A walking barrage: marked columns march from one wall to the other, one after another. Run with it, or cross early. */
const barrage = (world, b, player, lost) => {
  const fromLeft = player.cx > world.w / 2, step = lost > 0.5 ? 150 : 185;
  b.walk = { x: fromLeft ? 110 : world.w - 110, dir: fromLeft ? 1 : -1, step, t: 0 };
};
const walkBarrage = (world, b, dt) => {
  const w = b.walk;
  if (!w) return;
  w.t -= dt;
  if (w.t > 0) return;
  w.t = 0.3 * ET.bossRate + 0.05;
  markStrike(world, w.x, 96);
  w.x += w.dir * w.step;
  if (w.x < 70 || w.x > world.w - 70) b.walk = null;
};

// ── archetype brains ────────────────────────────────────────────────────────

// L3 — GUNNER (a saucer): sways across the top and draws its next move from a shuffled bag of four (owner, 5 Dec 2026: the
// constant slams made the first boss too hard). FAN twice: three fireballs, the middle one at the ball and the outer two
// turned off the perches; RAIN once: the horizontal flight edge to edge, bombing; SLAM once, a single one (no forced slam
// for a floor fighter, no double). Below half it still rages: rings pulse for 8 s whatever the move.
export const GUNNER_BAG = ['fan', 'fan', 'rain', 'slam'];
/**
 * THE FIRST BOSS A PHONE PLAYER BEATS (reports/p4d-events-0.10.3, action A: 22 % of the phone players who reached it won, and the
 * slam's falling body ended more lives than anything else). Its slam rises longer and marks its column 0.75 s before it falls
 * (every other boss: 0.3 s), so a late thumb still steps out. Four plates, not six (levels.js). After every fan it SETTLES on the floor to vent (GUNNER_VENT),
 * away from the ball and harmless to touch: the floor fighter's window, every round, with a charge icon over it (game.js).
 * Raging only shortens its rests: no rings.
 */
export const GUNNER_SLAM = { extra: 0.45, lock: 0.75 };
export const GUNNER_VENT = { sink: 0.55, vent: 1.9, clear: 150 };
/** Where the Gunner settles to vent: under where it is, pushed clear of the ball (never on it). */
export const ventX = (world, b, player) => {
  const lo = 40, hi = world.w - 40 - b.w, c = GUNNER_VENT.clear;
  let x = clamp(b.x, lo, hi);
  const pcx = player.cx;
  if (pcx > x - c && pcx < x + b.w + c) {
    const left = pcx - c - b.w, right = pcx + c, okL = left >= lo, okR = right <= hi;
    x = okL && (!okR || Math.abs(left - x) <= Math.abs(right - x)) ? left : okR ? right : x;
  }
  return clamp(x, lo, hi);
};
const nextGunnerMove = (b) => {
  if (!b.bag?.length) {
    const bag = [...GUNNER_BAG];
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
    if (bag[0] === b.last && b.last !== 'fan') bag.push(bag.shift()); // never the same slam or flight twice running
    b.bag = bag;
  }
  return (b.last = b.bag.shift());
};
/** The angle between the outer fireballs and the middle one, before they are turned off a perch. */
export const GUNNER_SPREAD = 0.18;
/** Would a fireball (radius r) flying from (x, y) at `ang` meet a perch before it reaches the floor? */
export const perchInPath = (world, x, y, ang, r = 9) => {
  const dx = Math.cos(ang), dy = Math.sin(ang), floorY = floorOf(world);
  const maxT = dy > 0.05 ? Math.max(0, (floorY - r - y) / dy) : 1600;
  for (const q of world.platforms) {
    if (q.wall || q.bound || q.w >= world.w * 0.8) continue; // the floor and the arena walls are where it ends anyway
    if (rayRect(x, y, dx, dy, { x: q.x - r, y: q.y - r, w: q.w + 2 * r, h: q.h + 2 * r }, maxT) < maxT) return true;
  }
  return false;
};
/** The angles an outer fireball tries, nearest the usual spread first; out to 0.7 rad (40 deg) it still reads as part of the fan. */
export const OUTER_TRIES = [GUNNER_SPREAD, 0.24, 0.13, 0.3, 0.36, 0.09, 0.42, 0.5, 0.6, 0.7];
/** An outer fireball's angle: the nearest one to the usual spread on its own side whose path misses every perch. */
export const outerFireballAngle = (world, x, y, ang, side, r = 9) => {
  for (const o of OUTER_TRIES) { const a = ang + side * o; if (!perchInPath(world, x, y, a, r)) return a; }
  return ang + side * GUNNER_SPREAD; // boxed in on that side: the usual spread
};
/** The Gunner's three fireballs: the middle at the ball (a perch over the ball still shelters it), the outer two around the perches. */
const fireGunnerFan = (world, b, player) => {
  const cx = b.x + b.w / 2, cy = b.y + b.h, ang = Math.atan2(player.cy - cy, player.cx - cx);
  for (const a of [outerFireballAngle(world, cx, cy, ang, -1), ang, outerFireballAngle(world, cx, cy, ang, 1)]) shoot(world, cx, cy, a, ET.bossBulletSpeed, ET.bossBulletDmg);
};
const bossGunner = (world, b, dt, player) => {
  b.sway += dt;
  if (!b.state) { b.state = 'sway'; b.cool = 1.2; }
  const home = b.baseX + Math.sin(b.sway * 0.7) * 180;
  if (b.state === 'sink') { // settling on the floor to vent: the window a floor fighter waits for
    b.stateT -= dt; const floorY = floorOf(world), k = Math.min(1, dt * 7);
    b.x += (b.ventX - b.x) * k; b.y += (floorY - b.h - b.y) * k;
    if (b.stateT <= 0) { b.x = b.ventX; b.y = floorY - b.h; b.state = 'grounded'; b.stateT = GUNNER_VENT.vent * ET.bossWindow; b.again = 0; b.after = 0.7; }
    return;
  }
  if (b.state === 'rise' || b.state === 'plunge' || b.state === 'grounded') { b.stateT -= dt; updatePlunge(world, b, dt, player, { top: b.baseY, recover: 0.7 }); return; }
  if (b.state === 'recover') { b.stateT -= dt; b.y += (b.baseY - b.y) * Math.min(1, dt * 3); if (b.stateT <= 0) { b.state = 'sway'; b.cool = rest(b, 1.1); } return; }
  if (b.state === 'sway') {
    b.x += (home - b.x) * Math.min(1, dt * 3); b.y += (b.baseY - b.y) * Math.min(1, dt * 4);
    b.cool -= dt;
    if (b.cool <= 0 && player.alive) {
      const mv = nextGunnerMove(b);
      if (mv === 'slam') { slamAt(b, player, world, 0); b.stateT += GUNNER_SLAM.extra; b.lock = GUNNER_SLAM.lock; return; }
      if (mv === 'fan') { b.state = 'fan'; b.telegraph = ET.bossTelegraph; }
      else { b.state = 'rain'; b.stateT = 3.4; b.rainDir = b.x > world.w / 2 ? -1 : 1; b.bombT = 0.3; }
    }
    return;
  }
  if (b.state === 'fan') {
    b.telegraph -= dt;
    if (b.telegraph <= 0) { fireGunnerFan(world, b, player); b.state = 'sink'; b.stateT = GUNNER_VENT.sink; b.ventX = ventX(world, b, player); }
  } else if (b.state === 'rain') {
    b.stateT -= dt;
    const wallL = 40, wallR = world.w - 40 - b.w;
    b.x = clamp(b.x + b.rainDir * 300 * dt, wallL, wallR);
    b.y = b.baseY + Math.sin(b.stateT * 5) * 14;
    b.bombT -= dt;
    if (b.bombT <= 0) { // a bomb that falls and bursts on the floor
      b.bombT = (b.rampage > 0 ? 0.26 : 0.46) * ET.bossRate; // raging: a carpet
      world.projectiles.push({ x: b.x + b.w / 2, y: b.y + b.h, vx: 0, vy: 60, grav: 640, r: 13, dmg: ET.bossBulletDmg * 1.3, from: 'boss', skin: 'tank-shell', life: 4, alive: true });
    }
    if (b.stateT <= 0 || (b.rainDir > 0 ? b.x >= wallR : b.x <= wallL)) { b.state = 'sway'; b.cool = rest(b, 1.1); }
  }
};

// L6 — DIVER (Storm Eagle): hovers dropping a feather fan, then one of three runs. DIVE locks your height and charges the
// lane; SWOOP is a curved low pass (jump over the dip); SLAM rises over you, locks, and falls: a marked column and two
// floor shockwaves to jump. After each run it is exposed for a beat.
const bossDiver = (world, b, dt, player) => {
  const lost = worn(b);
  if (!b.state) { b.state = 'hover'; b.stateT = 1.2; }
  b.stateT -= dt;
  spawnChicks(world, b, dt, player);
  if (world.wind) { world.wind.t -= dt; if (world.wind.t <= 0) world.wind = null; }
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
      const mv = slamDue(b) ? (b.last = 'slam') : choose(b, [['dive', 3], ['swoop', lost > 0.1 ? 2.2 : 0], ['slam', slamWeight(b, world, player, b.rampage > 0 ? 5 : lost > 0.2 ? 2.6 : 0.8)], ['gust', lost > 0.25 ? 1.8 : 0], ['double', lost > 0.35 || b.rampage > 0 ? 2 : 0]]);
      if (mv === 'slam') { slamAt(b, player, world); return; }
      if (mv === 'gust') { // beats its wings: the wind shoves the ball toward the far wall while feathers come down
        world.wind = { vx: b.side < 0 ? 230 : -230, t: 1.8 };
        b.stateT = 2.0; b.fireT = 0.2; return;
      }
      b.again = mv === 'double' ? 1 : 0;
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
      if (b.again > 0) { // the second pass: straight back at the new height
        b.again--; b.state = 'wind'; b.stateT = ET.bossDiveWind * 0.8; b.diveY = clamp(player.cy - b.h / 2, 110, world.h - 200);
      }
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
  if (b.appearT > 0) b.appearT = Math.max(0, b.appearT - dt);
  if (updatePlunge(world, b, dt, player, { top: 90, recover: 0.5 })) return;
  if (b.state === 'recover') { if (b.stateT <= 0) { b.state = 'blink'; b.stateT = 0.5; b.baseY = 200; } return; }
  if (b.state === 'attack') {
    b.y = b.baseY + Math.sin(b.phaseT * 2) * 14;
    // exposed: throw, then re-blink. The move for this beat was chosen at the blink.
    if (b.stateT <= 0 && player.alive) {
      if (b.mv === 'storm') fireStorm(world, b, player, 3 + Math.round(lost * 3)); else if (b.mv === 'cross') fireCross(world, player); else fireBoomerang(world, b, player);
      b.state = 'blink'; b.stateT = b.rampage > 0 ? 0.55 : 1.5 * ET.bossWindow;
    }
  } else if (b.state === 'blink') { // it dissolves into its warp rune, and re-forms in the rune that opened where it will land
    b.y = b.baseY + Math.sin(b.phaseT * 2) * 14;
    if (!b.warp) { // the next move and its landing spot are fixed at the start, so the player can read them (the render draws the rune there)
      const mv = slamDue(b) ? (b.last = 'slam') : choose(b, [['boomer', 3], ['rush', lost > 0.1 ? 2.4 : 0], ['storm', lost > 0.35 ? (b.rampage > 0 ? 5 : 1.8) : 0], ['slam', slamWeight(b, world, player, 1)], ['cross', lost > 0.2 ? 2 : 0]]);
      b.mv = mv;
      const wp = { mv, t0: Math.max(b.stateT, 0.35), fx: b.x + b.w / 2, fy: b.y + b.h / 2, x: b.x, y: b.y };
      if (mv === 'rush') { wp.dir = player.cx < world.w / 2 ? -1 : 1; wp.x = wp.dir > 0 ? 40 : world.w - 40 - b.w; wp.y = floorY - b.h; }
      else if (mv !== 'slam') { wp.x = rrange(180, world.w - 180 - b.w); wp.base = rrange(100, 340); wp.y = wp.base; }
      b.warp = wp; b.warpPing = true;
    }
    if (b.warp.mv === 'slam') { b.warp.x = clamp(player.cx - b.w / 2, 40, world.w - 40 - b.w); b.warp.y = 90; } // it comes down on where you are
    if (b.stateT <= 0) {
      const wp = b.warp; b.warp = null; b.appearT = 0.35; b.warpPing = true;
      if (wp.mv === 'slam') { b.x = wp.x; b.y = 90; slamAt(b, player, world); return; }
      if (wp.mv === 'rush') { // appears on the far side, on the floor, and marks its lane
        b.state = 'rushw'; b.stateT = 0.8 * ET.bossRate + 0.2;
        b.diveDir = wp.dir; // runs toward the side the player is NOT on first, then sweeps through
        b.x = wp.x; b.y = wp.y; b.diveY = b.y;
        b.telegraph = ET.bossTelegraph;
      } else {
        b.x = wp.x; b.baseY = wp.base;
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

/** The crossfire: a boomerang from each wall at the ball's height. Jump it, or be elsewhere. */
const fireCross = (world, player) => {
  for (const [x, dir] of [[40, 0], [world.w - 40, Math.PI]]) shoot(world, x, player.cy, dir, ET.bossBulletSpeed * 1.15, ET.bossBulletDmg, { life: 5.5, skin: 'cross' });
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
  walkBarrage(world, b, dt);
  if (!b.state) { b.state = 'cling'; b.stateT = ET.overlordCling + 0.8; } // a longer look before the first dash
  b.stateT -= dt;
  if (updatePlunge(world, b, dt, player, { top: 90, recover: 1.1, debris: 3 + Math.round(lost * 3) })) { /* rising / plunging / stuck */ }
  else if (b.state === 'cling') {
    const wx = b.wall < 0 ? 24 : world.w - 24 - b.w;
    b.x += (wx - b.x) * Math.min(1, dt * 4);
    b.y = clamp(player.cy - b.h / 2 + Math.sin(b.phaseT * 2) * 18, 90, world.h - 220);
    b.fireT -= dt;
    if (b.fireT <= 0 && player.alive) { b.fireT = ET.overlordFireEvery; fireSpread(world, b, player, false); }
    if (b.stateT <= 0) {
      const mv = slamDue(b) ? (b.last = 'pound') : choose(b, [['dash', 3], ['pound', slamWeight(b, world, player, lost > 0.12 ? 2.4 : 0.8)], ['triple', lost > 0.3 || b.rampage > 0 ? (b.rampage > 0 ? 8 : 2) : 0], ['grid', lost > 0.2 ? 2 : 0]]);
      if (mv === 'pound') { slamAt(b, player, world); return; }
      if (mv === 'triple') { slamAt(b, player, world, 2); return; } // three slams in a row
      if (mv === 'grid') { barrage(world, b, player, lost); b.stateT = rest(b, 2.2); return; }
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
    if (b.ragT <= 0 && player.alive) { b.ragT = b.rampage > 0 ? 1.3 : 2.0; fireRing(world, b, 16); }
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
  updateRage(world, b, dt, player);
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
  // from the floor a shot wins back less (the finale pays more: its swarm and rings already drain a low player)
  const window = b.archetype === 'gunner' && b.state === 'grounded'; // (the first boss on the floor: the floor's own window pays in full)
  dropRefund(world, b, f, player && onFloor(world, player) && !window ? refund * (b.archetype === 'overlord' ? ET.floorRefundFinale : ET.floorRefund) : refund);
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
    world.mines = []; world.wind = null;
    for (const e of world.enemies) if (e.child) e.alive = false;
    juice?.bossDeath(b.x + b.w / 2, b.y + b.h / 2);
    audio?.bossDeath();
  }
};
