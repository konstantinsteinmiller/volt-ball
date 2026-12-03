// newFoes.js — the eight foes the owner picked from the pitch (2026-11-30). Each asks one new question of the player:
//   mole    surfaces and PULLS the ball toward whatever lies behind it: dash against it, shoot while it is up
//   mirror  holds a mirror: a shot from the front comes straight back. Burst it, or get behind
//   jelly   weak shots only swell it (three, and it spits a ring); ONE full charge pops it into capsules
//   runner  a walking bomb: sprints with a lit fuse and bursts, hurting everything near it, foes and crystals too
//   snail   pulls its shutter down while the ball faces it: turn your back, or get round behind it
//   spider  fires a plug that leashes the ball: dash to snap the cable, or shoot the spider
//   mimic   looks like a capsule and bites; any shot or burst shows it up
//   wheel   rolls a fixed loop over floor and block; jump its rhythm, a burst stalls it
// State and rules only (the drawing is render.js). Everything hostile it asks of the engine is queued on the world:
// world.pull (px/s on the ball this step), world.booms, world.tether, world.bites, world.shower.

import { TUNING } from './tuning.js';
import { TAU, clamp, approach, aabbOverlap } from './core.js';

const T = TUNING;

export const NEW_FOES = ['mole', 'mirror', 'jelly', 'runner', 'snail', 'spider', 'mimic', 'wheel'];
export const isNewFoe = (type) => NEW_FOES.includes(type);

/** Size, health and what a foe needs from the start, by type (level data may override size and health). */
export const NEW_FOE_SPEC = {
  mole: { w: 56, h: 46, hp: 40 },
  mirror: { w: 46, h: 58, hp: 40 },
  jelly: { w: 56, h: 56, hp: 60 },
  runner: { w: 40, h: 44, hp: 20 },
  snail: { w: 62, h: 48, hp: 50 },
  spider: { w: 48, h: 42, hp: 36 },
  mimic: { w: 30, h: 30, hp: 20 },
  wheel: { w: 54, h: 54, hp: 60 }
};

export const initNewFoe = (e, def) => {
  e.state = null; e.stateT = 0; e.windup = 0; e.act = 0; // act: 0..1 through the attack, for the animation
  if (e.type === 'mole') { e.state = 'hidden'; e.stateT = 0.8; e.noContact = true; }
  if (e.type === 'mirror') { e.dir = -1; e.turnT = 0; }
  if (e.type === 'jelly') e.swell = 0;
  if (e.type === 'snail') { e.closed = 0; e.dir = -1; e.shootT = 1.5; }
  if (e.type === 'spider') { e.anchorY = def.y1 ?? def.y - 130; e.shootT = 1.4; }
  if (e.type === 'mimic') { e.state = 'disguised'; e.noContact = true; e.landY = null; }
  if (e.type === 'wheel') { e.top = def.y1 ?? def.y; e.along = def.along ?? 0; e.stun = 0; e.rot = 0; }
};

/**
 * The top of the floor under a foe's home spot (the nearest platform top at or below its box's floor, within 400), or null.
 * Found once and kept on the foe: what stands on the floor must not bob into it or hover over it (owner, 3 Dec 2026).
 */
export const floorBelow = (world, e) => {
  if (e.floorY !== undefined) return e.floorY;
  const by = (e.baseY ?? e.y) + e.h;
  let best = null;
  for (const p of world.platforms || []) {
    if (p.off || p.move || p.x >= e.x + e.w - 4 || p.x + p.w <= e.x + 4 || p.y < by - 8 || p.y > by + 400) continue;
    if (best == null || p.y < best) best = p.y;
  }
  return (e.floorY = best);
};

const ballNear = (e, player, dx, dy) => player?.alive && Math.abs(player.cx - (e.x + e.w / 2)) < dx && Math.abs(player.cy - (e.y + e.h / 2)) < dy;
const towards = (e, player) => (player.cx >= e.x + e.w / 2 ? 1 : -1);

const mole = (world, e, dt, player) => {
  e.stateT -= dt;
  if (e.state === 'hidden') {
    e.noContact = true; e.act = 0;
    if (e.stateT <= 0 && ballNear(e, player, T.moleRange, 100)) { e.state = 'wind'; e.stateT = T.moleWind * T.bossRate; e.windup = e.stateT; }
    return;
  }
  e.noContact = false;
  if (player?.alive) e.dir = towards(e, player);
  if (e.state === 'wind') {
    e.windup = Math.max(0, e.stateT); e.act = 0.1;
    if (e.stateT <= 0) { e.state = 'pull'; e.stateT = T.molePullTime; }
  } else if (e.state === 'pull') {
    e.windup = 0; e.act = 0.35 + 0.3 * (Math.floor(e.phase * 8) % 2);
    const dx = e.x + e.w / 2 - (player?.cx ?? 0);
    if (player?.alive && Math.abs(dx) > 26 && Math.abs(dx) < T.moleRange * 1.2 && Math.abs(player.cy - e.y) < 160) world.pull = (world.pull || 0) + Math.sign(dx) * T.molePull;
    if (e.stateT <= 0) { e.state = 'tired'; e.stateT = 0.9; }
  } else { // tired: still up, dizzy, the safe moment to hit it
    e.act = 0.9;
    if (e.stateT <= 0) { e.state = 'hidden'; e.stateT = T.moleDown; }
  }
};

const mirror = (world, e, dt, player) => {
  const span = Math.max(1, e.x2 - e.x1);
  e.x = e.x1 + (Math.sin(e.phase * 0.6) * 0.5 + 0.5) * span;
  e.y = e.baseY + Math.sin(e.phase * 2) * 10;
  // it turns to face the ball, but slowly: slip past and it shows its back for a moment
  if (player?.alive && towards(e, player) !== e.dir) { e.turnT += dt; if (e.turnT >= T.mirrorTurn) { e.dir = -e.dir; e.turnT = 0; } } else e.turnT = 0;
  e.flashT = Math.max(0, (e.flashT || 0) - dt);
  e.act = e.flashT > 0 ? 0.6 : 0;
};

const jelly = (world, e, dt, player) => {
  const span = Math.max(1, e.x2 - e.x1);
  e.x = e.x1 + (Math.sin(e.phase * 0.7) * 0.5 + 0.5) * span;
  e.y = e.baseY + Math.sin(e.phase * 1.5) * 24;
  e.calmT = Math.max(0, (e.calmT || 0) - dt);
  if (e.calmT <= 0 && e.swell > 0) { e.swell = 0; } // it settles if left alone
  if (e.swell >= 3) { // three taps: it lets everything go
    e.swell = 0;
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + 0.2;
      world.projectiles.push({ x: cx, y: cy, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, r: 8, dmg: T.jellyZap, from: 'enemy', life: 2.2, alive: true });
    }
    e.spentT = 0.7; e.recoil = 1;
  }
  e.spentT = Math.max(0, (e.spentT || 0) - dt);
  e.act = e.spentT > 0 ? 0.9 : e.swell === 2 ? 0.6 : e.swell === 1 ? 0.3 : 0;
};

const runner = (world, e, dt, player) => {
  const cx = e.x + e.w / 2;
  if (e.state !== 'lit') {
    const span = Math.max(1, e.x2 - e.x1);
    const nx = e.x1 + (Math.sin(e.phase * 1.1) * 0.5 + 0.5) * span;
    e.dir = nx >= e.x ? 1 : -1; e.x = nx; e.act = 0;
    if (ballNear(e, player, T.runnerAggro, 110)) { e.state = 'lit'; e.stateT = T.runnerFuse; e.windup = 0.35; e.dir = towards(e, player); }
    return;
  }
  e.stateT -= dt;
  if (e.windup > 0) { e.windup = Math.max(0, e.windup - dt); e.act = 0.1; return; } // the fuse catches: the warning
  const want = player?.alive ? towards(e, player) : e.dir;
  e.dir = want;
  e.x = clamp(e.x + want * T.runnerSpeed * dt, 20, world.w - 20 - e.w);
  e.act = e.stateT < 0.35 ? 0.65 : 0.35;
  const hit = player?.alive && aabbOverlap(e, player.box);
  if (e.stateT <= 0 || hit) { e.hp = 0; e.alive = false; boom(world, e); }
};

/** The runner goes up: queued for the engine, which hurts the ball, the foes around and any crystal. */
export const boom = (world, e) => {
  if (e.boomed) return;
  e.boomed = true;
  (world.booms ||= []).push({ x: e.x + e.w / 2, y: e.y + e.h / 2, by: e });
};

const snail = (world, e, dt, player) => {
  const cx = e.x + e.w / 2;
  // watched: the ball is in front of it, near, level, and looking its way
  const watched = ballNear(e, player, T.snailSee, 100) && towards(e, player) === e.dir && player.facing === -e.dir;
  e.closed = approach(e.closed, watched ? 1 : 0, dt * (watched ? 4 : 2.4));
  if (e.closed < 0.15) {
    const span = Math.max(1, e.x2 - e.x1);
    const nx = e.x1 + (Math.sin(e.phase * 0.35) * 0.5 + 0.5) * span;
    // it only turns round when the ball is not close: turning on the spot would make its back unreachable
    if (!ballNear(e, player, T.snailSee, 100) && Math.abs(nx - e.x) > 0.05) e.dir = nx > e.x ? 1 : -1;
    e.x = nx;
    e.shootT -= dt;
    if (e.shootT <= 0 && ballNear(e, player, 300, 80) && towards(e, player) === e.dir) {
      e.shootT = T.snailSpit * T.bossRate; e.spitT = 0.45;
      world.projectiles.push({ x: cx + e.dir * e.w * 0.55, y: e.y + e.h * 0.4, vx: e.dir * 230, vy: -60, grav: 260, r: 8, dmg: T.snailSpitDrain, from: 'enemy', life: 2.4, alive: true });
    }
  }
  e.spitT = Math.max(0, (e.spitT || 0) - dt);
  e.act = e.closed > 0.7 ? 0.35 : e.closed > 0.2 ? 0.1 : e.spitT > 0 ? 0.9 : 0;
};

const spider = (world, e, dt, player) => {
  e.y = e.baseY + Math.sin(e.phase * 1.8) * 14;
  const cx = e.x + e.w / 2;
  if (player?.alive) e.dir = towards(e, player);
  e.shootT -= dt;
  e.fireT = Math.max(0, (e.fireT || 0) - dt);
  const near = ballNear(e, player, T.spiderRange, 300);
  e.windup = near && e.shootT < 0.5 && e.shootT > 0 && !world.tether ? e.shootT : 0;
  if (e.shootT <= 0 && near && !world.tether) {
    e.shootT = T.spiderEvery * T.bossRate; e.fireT = 0.35;
    const a = Math.atan2(player.cy - (e.y + e.h / 2), player.cx - cx);
    world.projectiles.push({ x: cx + Math.cos(a) * 24, y: e.y + e.h / 2 + Math.sin(a) * 24, vx: Math.cos(a) * T.plugSpeed, vy: Math.sin(a) * T.plugSpeed, r: 9, dmg: T.plugDrain, from: 'enemy', skin: 'plug', leash: e, life: 1.8, alive: true });
  }
  e.act = e.fireT > 0 ? 0.35 : world.tether?.foe === e ? 0.6 : e.windup > 0 ? 0.1 : 0;
};

const mimic = (world, e, dt, player) => {
  if (e.state === 'disguised') {
    e.noContact = true;
    // the tell: once in a while it blinks
    e.act = (e.phase % 3.4) < 0.16 ? 0.35 : 0;
    if (player?.alive && Math.hypot(player.cx - (e.x + e.w / 2), player.cy - (e.y + e.h / 2)) < T.mimicSnap) {
      reveal(e); e.biteT = 0.35; (world.bites ||= []).push(e);
    }
    return;
  }
  e.noContact = false;
  e.biteT = Math.max(0, (e.biteT || 0) - dt);
  e.hop = (e.hop || 0) + dt * 6;
  if (player?.alive && e.biteT <= 0) {
    e.dir = towards(e, player);
    e.x = clamp(e.x + e.dir * T.mimicSpeed * dt, e.x1 - 200, e.x2 + 200);
  }
  // it sat at a capsule's height; awake, it drops to the floor and every hop lands on it (it hopped in mid-air before)
  const floor = floorBelow(world, e);
  const ground = floor != null ? floor - e.h : e.baseY;
  e.landY = e.landY == null ? e.baseY : approach(e.landY, ground, 260 * dt);
  e.y = e.landY - Math.abs(Math.sin(e.hop)) * 22;
  e.act = e.biteT > 0 ? 0.65 : 0;
};
export const reveal = (e) => {
  if (e.state !== 'disguised') return;
  e.state = 'awake'; e.noContact = false; e.hop = 0;
};

/** The wheel's loop: along the floor, up the block's side, over its top and down the other. `along` is the distance run. */
export const wheelAt = (e, along) => {
  const w = Math.max(1, e.x2 - e.x1), h = Math.max(1, e.baseY - e.top), L = 2 * (w + h);
  let s = ((along % L) + L) % L;
  if (s < w) return { x: e.x1 + s, y: e.top, face: 1 };              // over the top, rightwards
  s -= w;
  if (s < h) return { x: e.x2, y: e.top + s, face: 1 };              // down the right side
  s -= h;
  if (s < w) return { x: e.x2 - s, y: e.baseY, face: -1 };           // along the floor, back
  return { x: e.x1, y: e.baseY - (s - w), face: -1 };                // up the left side
};
const wheel = (world, e, dt) => {
  e.stun = Math.max(0, e.stun - dt);
  if (e.stun <= 0) { e.along += T.wheelSpeed * dt; e.rot += (T.wheelSpeed * dt) / (e.w / 2); }
  const p = wheelAt(e, e.along);
  e.x = p.x; e.y = p.y; e.dir = p.face;
  e.act = e.stun > 0 ? 0.9 : 0;
};

const UPDATE = { mole, mirror, jelly, runner, snail, spider, mimic, wheel };
export const updateNewFoe = (world, e, dt, player) => UPDATE[e.type](world, e, dt, player);

/** Does a hit coming from `fromX` land on the side the foe is facing? */
const fromFront = (e, fromX) => fromX != null && Math.sign(fromX - (e.x + e.w / 2)) === e.dir;

/**
 * A hit on one of these. Returns the damage it should take (0 = shrugged off, with whatever that does instead), so the one
 * health rule stays in world.damageEnemy. `kind`: 'beam' | 'max' | 'radial' | 'fist' | 'shot' | 'strike'.
 */
export const takeHit = (world, e, dmg, kind, fromX) => {
  const aimed = kind === 'beam' || kind === 'max' || kind === 'shot';
  switch (e.type) {
    case 'mole': return e.state === 'hidden' ? 0 : dmg;
    case 'mirror':
      if (aimed && fromFront(e, fromX)) {
        if ((e.flashT || 0) <= 0) { // one return per shot, not one per step of a standing beam
          const d = e.dir, x = e.x + e.w / 2 + d * (e.w / 2 + 12);
          world.projectiles.push({ x, y: e.y + e.h / 2, vx: d * 520, vy: 0, r: 13, dmg: T.mirrorDrain, from: 'enemy', skin: 'mirrored', life: 1.6, alive: true });
        }
        e.flashT = 0.35;
        return 0;
      }
      return dmg;
    case 'jelly':
      if (kind === 'max') { e.shower = true; return e.hp; }
      if (aimed) { e.swell++; e.calmT = 4; return 0; }
      return dmg;
    case 'snail': return e.closed > 0.6 && kind !== 'fist' && kind !== 'strike' && (kind === 'radial' || fromFront(e, fromX)) ? 0 : dmg;
    case 'mimic': reveal(e); return dmg;
    case 'wheel': if (kind === 'radial') { e.stun = T.wheelStun; return Math.min(dmg, e.maxHp * 0.34); } return dmg;
    default: return dmg;
  }
};

/** After a respawn: whatever had woken goes back to sleep. */
export const resetNewFoe = (e) => {
  if (e.type !== 'wheel') { e.x = e.baseX; e.y = e.baseY; }
  e.hp = e.maxHp; e.shower = false; e.boomed = false;
  initNewFoe(e, { y: e.baseY, y1: e.type === 'spider' ? e.anchorY : e.top, along: 0 });
};
