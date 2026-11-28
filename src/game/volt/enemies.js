// enemies.js — enemy brains (patrol / float / tank) and the boss bullet-hell AI
// + the 3-Max-Power-shot armor loop that refuels the player with Big capsules.
// All functions operate on the World passed in (no engine state of their own).

import { TUNING } from './tuning.js';
import { TAU, rrange, clamp, rng } from './core.js';

const ET = TUNING;

// True if the enemy's body at candidate x would overlap a solid WALL/platform
// (the 2px vertical inset ignores the surface it stands on / a flush ceiling).
// Keeps ground & drifting foes from sliding through walls and obstacles.
const enemyHitsWall = (world, e, x) => {
  for (const s of world.solids()) {
    if (s.x < x + e.w && s.x + s.w > x && s.y < e.y + e.h - 2 && s.y + s.h > e.y + 2) return true;
  }
  return false;
};

export const updateEnemies = (world, dt, player) => {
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
      if (!enemyHitsWall(world, e, nx)) { e.dir = nx > e.x ? 1 : -1; e.x = nx; }
    } else if (e.type === 'float') {
      const span = Math.max(1, e.x2 - e.x1);
      const nx = e.x1 + (Math.sin(e.phase * 1.1) * 0.5 + 0.5) * span;
      if (!enemyHitsWall(world, e, nx)) e.x = nx;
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
      // rusher: spots the player, WINDS UP (crouch + drill rev, a fair telegraph), then sprints
      let nx = e.x;
      const inRange = player && player.alive && Math.abs(player.cx - (e.x + e.w / 2)) < ET.chargerAggro;
      if (inRange && !(e.windup > 0) && !e.rushing) { e.windup = ET.chargerWindup; e.dir = player.cx > e.x + e.w / 2 ? 1 : -1; }
      if (!inRange) e.rushing = false;
      if (e.windup > 0) {
        e.windup -= dt; if (e.windup <= 0) { e.windup = 0; e.rushing = true; }
      } else if (e.rushing) {
        e.dir = player.cx > e.x + e.w / 2 ? 1 : -1;
        nx = e.x + e.dir * ET.chargerSpeed * dt;
      } else {
        nx = e.baseX + Math.sin(e.phase * 1.2) * Math.max(1, (e.x2 - e.x1) / 2);
      }
      if (e.x1 !== e.x2) nx = Math.max(Math.min(nx, e.x2), e.x1);
      if (!enemyHitsWall(world, e, nx)) e.x = nx; // never barrel through a wall
    } else if (e.type === 'shielded') {
      // drifts like a float foe; beam-proof until a Radial pops its shield
      const span = Math.max(1, e.x2 - e.x1);
      const nx = e.x1 + (Math.sin(e.phase * 0.9) * 0.5 + 0.5) * span;
      if (!enemyHitsWall(world, e, nx)) e.x = nx;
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

// ── archetype brains ────────────────────────────────────────────────────────

// L3 — GUNNER: stationary artillery; sways across the top, aimed spread + (once
// cracked) a radial ring. The readable baseline the others diverge from.
const bossGunner = (world, b, dt, player) => {
  b.sway += dt;
  b.x = b.baseX + Math.sin(b.sway * 0.7) * 180;
  b.y = b.baseY;
  const lost = (b.maxArmor - b.armor) / b.maxArmor; // 0 → 1 over the fight
  const interval = 1.3 - lost * 0.36;
  scheduleVolley(world, b, dt, player, interval, () => {
    fireSpread(world, b, player);
    if (lost > 0) fireRing(world, b, 12 + Math.round(lost * 12));
  });
};

// L6 — DIVER (Storm Eagle): hovers on one side dropping a feather-rain fan, then
// LOCKS the player's height and CHARGE-DIVES across the arena. Dash or jump out
// of the telegraphed lane. A mobile aggressor, not a turret.
const bossDiver = (world, b, dt, player) => {
  if (!b.state) { b.state = 'hover'; b.stateT = 1.2; }
  b.stateT -= dt;
  if (b.state === 'hover') {
    const targX = b.side < 0 ? 120 : world.w - 120 - b.w;
    b.x += (targX - b.x) * Math.min(1, dt * 3);
    b.y = b.baseY + Math.sin(b.phaseT * 3) * 12;
    b.fireT -= dt;
    if (b.fireT <= 0 && player.alive) {
      b.fireT = 0.55 * ET.bossRate;
      const cx = b.x + b.w / 2, n = 3 + ET.bossExtraBullets + Math.round(3 * (b.maxArmor - b.armor) / b.maxArmor); // share-based, like the gunner
      for (let i = 0; i < n; i++) shoot(world, cx, b.y + b.h, Math.PI / 2 + (i - (n - 1) / 2) * 0.22, ET.bossBulletSpeed * 0.7, ET.bossBulletDmg, { skin: "feather" });
    }
    if (b.stateT <= 0) { b.state = 'wind'; b.stateT = ET.bossDiveWind; b.diveY = clamp(player.cy - b.h / 2, 110, world.h - 200); }
  } else if (b.state === 'wind') {
    b.y += (b.baseY - b.y) * Math.min(1, dt * 5); // pull back up to lunge
    if (b.stateT <= 0) { b.state = 'dive'; b.diveDir = b.side < 0 ? 1 : -1; }
  } else if (b.state === 'dive') {
    b.y += (b.diveY - b.y) * Math.min(1, dt * 9);
    b.x += b.diveDir * ET.bossDiveSpeed * dt;
    if ((b.diveDir > 0 && b.x + b.w >= world.w - 24) || (b.diveDir < 0 && b.x <= 24)) {
      b.state = 'recover'; b.stateT = 0.7; b.side = -b.side; b.diveY = null;
    }
  } else { // recover — vulnerable climb back to the top
    b.y += (b.baseY - b.y) * Math.min(1, dt * 3);
    if (b.stateT <= 0) { b.state = 'hover'; b.stateT = 1.0; }
  }
};

// L9 — WARDEN (Boomer Kuwanger): teleport-blinks around the arena throwing
// returning boomerang arcs. Its shield (3 relays) holds until they're destroyed;
// after that each blink leaves a longer exposed window — time your Max Power.
const bossWarden = (world, b, dt, player) => {
  if (!b.state) { b.state = 'attack'; b.stateT = 0.6; }
  b.stateT -= dt;
  b.y = b.baseY + Math.sin(b.phaseT * 2) * 14;
  if (b.state === 'attack') {
    // exposed: throw a boomerang then re-blink. Window is longer once unshielded.
    if (b.stateT <= 0 && player.alive) {
      fireBoomerang(world, b, player);
      b.state = 'blink'; b.stateT = (b.shielded ? 1.1 : 1.6) * ET.bossWindow;
    }
  } else { // blink: brief fade, then reappear elsewhere and pause (the punish gap)
    if (b.stateT <= 0) {
      b.x = rrange(180, world.w - 180 - b.w);
      b.baseY = rrange(100, 340);
      b.state = 'attack'; b.stateT = b.shielded ? 0.7 : 1.1;
    }
  }
};

const fireBoomerang = (world, b, player) => {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const base = Math.atan2(player.cy - cy, player.cx - cx);
  for (const s of [-1, 1]) shoot(world, cx, cy, base, ET.bossBulletSpeed, ET.bossBulletDmg, { life: 3.2, turn: s * ET.bossBoomerangTurn });
};

// L12 — OVERLORD (Spark Mandrill finale): clings to a wall at the player's
// height firing aimed shots, then WALL-DASHES across raining ceiling sparks —
// plus a harasser swarm and, at low armor, a radial enrage. The everything-fight.
const bossOverlord = (world, b, dt, player) => {
  spawnChildren(world, b, dt, player, ET.overlordSwarmMax, ET.overlordSwarmEvery);
  if (!b.state) { b.state = 'cling'; b.stateT = ET.overlordCling + 0.8; } // a longer look before the first dash
  b.stateT -= dt;
  if (b.state === 'cling') {
    const wx = b.wall < 0 ? 24 : world.w - 24 - b.w;
    b.x += (wx - b.x) * Math.min(1, dt * 4);
    b.y = clamp(player.cy - b.h / 2 + Math.sin(b.phaseT * 2) * 18, 90, world.h - 220);
    b.fireT -= dt;
    if (b.fireT <= 0 && player.alive) { b.fireT = ET.overlordFireEvery; fireSpread(world, b, player, false); }
    if (b.stateT <= 0) { b.state = 'wind'; b.stateT = ET.bossDiveWind; b.diveY = clamp(player.cy - b.h / 2, 90, world.h - 220); }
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
  }
  // enrage: radial bursts over the last third of its armor (share-based, so it
  // scales with the plate count like the other brains)
  if ((b.maxArmor - b.armor) / b.maxArmor >= 0.66) {
    b.ragT -= dt;
    if (b.ragT <= 0 && player.alive) { b.ragT = 2.0; fireRing(world, b, 16); }
  }
};

const BOSS_BRAINS = { gunner: bossGunner, diver: bossDiver, warden: bossWarden, overlord: bossOverlord };

export const updateBoss = (world, dt, player) => {
  const b = world.boss;
  if (!b || !b.alive) return;
  b.hitFlash = Math.max(0, b.hitFlash - dt * 3);
  b.phaseT += dt;
  // shield stays up while any relay station survives (warden, roadmap #21)
  if (b.shielded) b.shielded = world.enemies.some((e) => e.type === 'relay' && e.alive);
  (BOSS_BRAINS[b.archetype] || bossGunner)(world, b, dt, player);
};

// A fully-charged Max Power shot connects with the boss.
export const bossTakeMaxHit = (world, juice, audio, player) => {
  const b = world.boss;
  if (!b || !b.alive) return;
  // Shield up (relays alive) → the hit is deflected; destroy the relays first.
  if (b.shielded) { b.hitFlash = 0.5; juice?.spawnLabel('volt.fx.shielded', b.x + b.w / 2, b.y, '#7fd8ff', 28); audio?.bossHit(); return; }
  // ...and an Overlord mid-charge shrugs the beam off the same way: its plates only crack while it holds a wall
  if (b.archetype === 'overlord' && (b.state === 'wind' || b.state === 'dash')) { b.hitFlash = 0.5; juice?.spawnLabel('volt.fx.shielded', b.x + b.w / 2, b.y, '#ffd23a', 28); audio?.bossHit(); return; }
  b.armor = Math.max(0, b.armor - 1);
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
  // drop Big capsules to refuel the next phase (GDD §5.3) — dropCapsule lifts any
  // that would land inside the arena mesh so they're always collectable.
  // …one big + one small (+40): the 35 % shot is refunded with a little over,
  // but a crack never tips a full player OVERPOWERED (three bigs did: +90 put a
  // perch player at ~150 % with boss-contact immunity — seen in the preview take).
  // They HOME on the player after a beat (staggered), so the reward reaches the
  // perch: the fight stays "hold the high ground", not a trek down and back up.
  const drops = [true, false];
  for (let i = 0; i < drops.length; i++) {
    const c = world.dropCapsule(b.x + b.w / 2 + rrange(-140, 140), b.y + b.h + rrange(40, 120), drops[i]);
    c.homeT = ET.crackDropHomeDelay + i * 0.18;
  }
  if (b.armor <= 0) {
    b.alive = false; b.dead = true;
    // clear incoming fire on the kill
    world.projectiles = world.projectiles.filter((p) => p.from !== 'boss');
    juice?.bossDeath(b.x + b.w / 2, b.y + b.h / 2);
    audio?.bossDeath();
  }
};
