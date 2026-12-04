// mech.js — the ride-in robot (roadmap #1). The ball hops into an empty exoskeleton and drives it: it jumps about
// 30 % higher (with the same double jump), dashes for free, and its fists smash foes, crystals and steel barricades.
//
//   hop in     touch a parked suit (a jump into it, or stand in it for a beat)
//   punch      the shot button (hold to keep swinging)
//   hop out    the burst button; the suit waits where it was left
//   dock       the end of its passage: the suit stops there and puts the ball down
//
// While riding, the player IS the suit (its box and its numbers), so cameras, pickups and hazards need nothing new.
// Hits wear the suit's armor, never the ball's Volt. Nothing can be soft-locked: a broken or lost suit comes back to
// where it stood, and a respawn before the dock puts it back too.
import { TUNING } from './tuning.js';
import { aabbOverlap } from './core.js';

export const MECH = {
  w: 76, h: 104,
  armor: 8,                      // hits the suit takes before it throws the ball out
  runSpeed: 320, runAccel: 3000, runDecel: 4200, airAccel: 2200,
  jumpVel: 1004,                 // ball 880: height goes with the square, so this is 30 % higher
  maxAirJumps: 1,
  dashSpeed: 760, dashTime: 0.2, dashCooldown: 0.55,
  punchEvery: 0.3,               // seconds between swings while the button is held
  punchLands: 0.05,              // ...the fist connects this far into one
  reach: 96,                     // how far in front of the suit the fist hits
  punchDmg: 900,                 // fells a turret or a tank in one
  breakDmg: 600,                 // a crystal plug in one, a steel barricade in two
  hitInvuln: 0.8,
  standToBoard: 0.2,             // seconds of standing in a parked suit before it takes you
  reboot: 2.5                    // a wrecked suit is back where it started after this
};

const BALL = { w: 34, h: 42 };

/** The level's suits: `{ x, y (floor), dock, min }` — x is the left edge, min/dock bound where it may go. */
export const loadMechs = (world, level) => {
  world.mechs = (level.mechs || []).map((m) => {
    const home = { x: m.x, y: m.y - MECH.h };
    return {
      x: home.x, y: home.y, w: MECH.w, h: MECH.h, home, vy: 0, face: 1,
      min: m.min ?? 0, dock: m.dock ?? world.w, noReboot: !!m.noReboot,
      // where a wrecked suit comes back (see stationFor): its start, then a short walk before every steel barricade of its passage
      stations: [home.x, ...world.breakables.filter((b) => b.steel && b.x > (m.min ?? 0) && b.x < (m.dock ?? world.w)).map((b) => b.x - 150)].sort((a, b) => a - b).map((x) => ({ x, y: home.y })),
      state: 'parked', // 'parked' | 'ridden' | 'spent' (stands at its dock) | 'broken' | 'wrecked' (stays a wreck)
      armor: MECH.armor, hitFlash: 0, near: 0, away: true, reboot: 0, punch: 0, punchHit: false, arm: 0, stride: 0
    };
  });
};

const park = (m, at = m.home) => {
  m.x = at.x; m.y = at.y; m.vy = 0; m.face = 1; m.state = 'parked';
  m.armor = MECH.armor; m.hitFlash = 0; m.near = 0; m.away = true; m.reboot = 0; m.punch = 0;
};

/**
 * Where a wrecked suit returns (owner, 2026-12-01: a player lost the suit before a steel door and could not go on). Not far back at its
 * start: on the passage floor a short walk behind the ball (or ahead of it), on clear ground; if the ball is up on a ledge, at the last
 * station it has passed (beside a steel barricade).
 */
export const stationFor = (world, m, p) => {
  if (Math.abs(m.home.x - p.x) < 450) return m.home; // the ball is still near where it started: back where it stood
  const onFloor = Math.abs(p.y + p.h - (m.home.y + m.h)) < 70;
  if (onFloor) {
    for (const dx of [-150, -280, 150, 280, -420]) {
      const x = Math.min(Math.max(p.x + dx, m.min), m.dock - m.w);
      const box = { x, y: m.home.y, w: m.w, h: m.h };
      if (!world.solids().some((s) => aabbOverlap(box, s))) return { x, y: m.home.y };
    }
  }
  let best = m.stations[0] ?? m.home;
  for (const s of m.stations) if (s.x <= p.x - 40) best = s;
  return best;
};

/** A respawn at `x`: every suit whose passage is still ahead of the ball goes back to where it stood. */
export const resetMechs = (world, x) => {
  for (const m of world.mechs || []) if (x < m.dock || m.state !== 'spent') park(m);
};

/** Is `x` inside the passage of a suit that is not finished with? (No checkpoint there: it would strand the suit.) */
export const inPassage = (world, x) => (world.mechs || []).some((m) => m.state !== 'spent' && x > m.min && x < m.dock);

export const board = (g, m) => {
  const p = g.player;
  if (g._resetSkills) g._resetSkills(); else g.skills.reset(); // (a locked touch charge goes too: the buttons work the robot now)
  p.x = m.x; p.y = m.y; p.w = MECH.w; p.h = MECH.h;
  p.vx = 0; p.vy = 0; p.dashing = false; p.sliding = false; p.wallDir = 0; p.trail.length = 0;
  p.airJumps = MECH.maxAirJumps; p.jumpBuffer = 0; p.over = false;
  p.volt = Math.min(TUNING.voltMax, Math.max(p.volt, 25)); // the suit tops up a ball running on fumes
  p.invuln = Math.max(p.invuln, 0.3);
  p.ride = m; m.state = 'ridden'; m.near = 0; m.punch = 0;
  m.boardedAt = g.time; // (a burst still held from before boarding, or a burst-spamming thumb, must not hop straight back out)
  // buttons already held belong to what came before: they must be pressed again
  g.mechLatch = { radial: g.input.radialHeld, beam: false };
  g.juice.capsule(p.cx, p.cy, true); g.juice.kick(4); g.juice.flashScreen('#fff2a0', 0.3); g.juice.say('cranked');
  g.audio.chargeLock?.(); g.audio.capsule?.(true, 4);
};

/** Out of the suit. `why`: 'hop' (the button), 'dock' (the end of its passage), 'broken'. */
export const eject = (g, why = 'hop') => {
  const p = g.player, m = p.ride;
  if (!m) return;
  m.x = p.x; m.y = p.y; m.vy = 0; m.face = p.facing; m.punch = 0;
  // in a fight that wrecks it for good the shell stays where it fell, powerless, and the ball fights on alone
  m.state = why === 'dock' ? 'spent' : why === 'broken' ? (m.noReboot ? 'wrecked' : 'broken') : 'parked';
  m.reboot = why === 'broken' ? MECH.reboot : 0;
  m.away = false; m.near = 0; // it does not take the ball back until the ball has left it
  m.leftAt = g.time; // ...nor within a second (run 2: a ball hopping out standing still fell back in within 0.42 s)
  p.ride = null; p.w = BALL.w; p.h = BALL.h;
  p.x = m.x + (m.w - BALL.w) / 2; p.y = m.y + 12;
  p.vx = why === 'dock' ? p.facing * 220 : 0; p.vy = -TUNING.jumpVel * 0.8;
  p.airJumps = TUNING.maxAirJumps; p.dashing = false; p.onGround = false;
  p.invuln = Math.max(p.invuln, 0.8);
  g.mechLatch = { radial: g.input.radialHeld, beam: g.input.beamHeld };
  if (why === 'broken') { g.juice.explode(m.x + m.w / 2, m.y + m.h / 2); g.juice.mechBreak?.(m.x + m.w / 2, m.y + m.h / 2); m.brokeAt = g.time; g.juice.kick(6); g.audio.blast?.(); g.juice.say('oof'); } else { g.juice.jumpPuff(p.cx, p.y + p.h); g.audio.dash?.(); }
};

/** The box a fist reaches, in front of the suit. */
export const fistBox = (p) => ({ x: p.facing > 0 ? p.x + p.w - 18 : p.x + 18 - MECH.reach, y: p.y + 6, w: MECH.reach, h: p.h - 10 });

const strike = (g) => {
  const w = g.world, p = g.player, box = fistBox(p);
  let hit = false;
  for (const e of w.enemies) {
    if (!e.alive || !aabbOverlap(box, e)) continue;
    if (e.shield) e.shield = false;
    w.damageEnemy(e, MECH.punchDmg, 'fist'); hit = true;
    g.juice.switchSpark(e.x + e.w / 2, e.y + e.h / 2);
  }
  for (const b of w.breakables) if (b.alive && aabbOverlap(box, b)) {
    w.damageBreakable(b, MECH.breakDmg, 'fist'); hit = true;
    g.juice.switchSpark(p.facing > 0 ? b.x : b.x + b.w, p.y + p.h * 0.5);
  }
  for (const s of w.switches) if (!s.on && aabbOverlap(box, { x: s.x - 12, y: s.y - 12, w: 24, h: 24 })) { w.triggerSwitch(s); g.juice.switchSpark(s.x, s.y); g.audio.switchOn?.(); hit = true; }
  for (let i = w.projectiles.length - 1; i >= 0; i--) {
    const q = w.projectiles[i];
    if (q.from === 'player' || !aabbOverlap(box, { x: q.x - q.r, y: q.y - q.r, w: q.r * 2, h: q.r * 2 })) continue;
    g.juice.pulverise?.(q.x, q.y, false); w.projectiles.splice(i, 1); hit = true;
  }
  if (hit) { g.juice.hitstop(0.07); g.juice.kick(5); g.audio.shellImpact?.(true); g.audio.enemyHit?.(); } else g.juice.kick(1);
};

/** One fixed step, after the player has moved: boarding, driving, punching, leaving. */
export const updateMechs = (g, dt) => {
  const w = g.world, p = g.player;
  if (!w.mechs?.length) return;
  // the key legend follows what the buttons do: aboard they punch and hop out
  if (!!p.ride !== !!g.rideLegend) { g.rideLegend = !!p.ride; g.ui.showKeymap?.(p.ride ? ['move', 'jump', 'dash', 'punch', 'eject'] : null); }
  const input = g.input, latch = g.mechLatch || (g.mechLatch = { radial: false, beam: false });
  if (!input.radialHeld) latch.radial = false;
  if (!input.beamHeld) latch.beam = false;

  for (const m of w.mechs) {
    if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - dt * 4);
    if (m.state === 'ridden') continue;
    if (m.state === 'broken') {
      m.reboot -= dt;
      if (m.reboot <= 0) { park(m, stationFor(w, m, p)); g.juice.puff?.(['hit-1', 'hit-2', 'hit-3', 'hit-4'], m.x + m.w / 2, m.y + m.h / 2, 120, 0.4); }
      continue;
    }
    // a suit that was wrecked for good in a fight comes back once the ball stands at a steel barricade that is still up: no dead end
    if (m.state === 'wrecked' && w.breakables.some((b) => b.alive && b.steel && b.x > m.min && b.x < m.dock && Math.abs(b.x - p.x) < 320)) { m.state = 'broken'; m.reboot = MECH.reboot; }
    // a suit left in the air comes down
    m.vy = Math.min(m.vy + TUNING.gravity * dt, TUNING.maxFall);
    m.y += m.vy * dt;
    for (const s of w.solids()) {
      if (!aabbOverlap(m, s)) continue;
      if (m.vy >= 0 && m.y + m.h - s.y < s.h / 2 + 24) { m.y = s.y - m.h; m.vy = 0; } else if (m.vy < 0) { m.y = s.y + s.h; m.vy = 0; }
    }
    if (m.y > w.h + 200) { park(m, stationFor(w, m, p)); continue; }
    if (m.state !== 'parked' || p.ride || !p.alive) continue;
    const touching = aabbOverlap(p.box, { x: m.x + 12, y: m.y, w: m.w - 24, h: m.h });
    if (!touching) { m.away = true; m.near = 0; continue; }
    if (!m.away || g.time - (m.leftAt ?? -9) < 1) continue;
    m.near += dt;
    if (!p.onGround || m.near >= MECH.standToBoard) board(g, m);
  }

  const m = p.ride;
  if (!m || !p.alive) return;
  m.x = p.x; m.y = p.y; m.face = p.facing;
  m.stride += Math.abs(p.vx) * dt / 34;
  if (p.mechHit) {
    p.mechHit = false; m.hitFlash = 1;
    g.juice.hit(p.cx, p.cy, true); g.audio.shellImpact?.(false); g.juice.kick(3);
    if (m.armor <= 0) { eject(g, 'broken'); return; }
  }
  // its passage ends here
  if (p.x < m.min) { p.x = m.min; p.vx = Math.max(0, p.vx); }
  if (p.x + p.w >= m.dock) { p.x = m.dock - p.w; eject(g, 'dock'); return; }
  // HOP OUT — not in the first second aboard (playtest-flaws: a burst-spamming kid kept leaving the suit beside its dock)
  if (input.radialHeld && !latch.radial) { latch.radial = true; if (g.time - (m.boardedAt ?? -9) >= 1) { eject(g, 'hop'); return; } }
  // the fists
  m.punch = Math.max(0, m.punch - dt);
  if (m.punch <= 0 && input.beamHeld) {
    m.punch = MECH.punchEvery; m.punchHit = false; m.arm ^= 1;
    p.vx += p.facing * 90;
    g.audio.dash?.();
  }
  if (m.punch > 0 && !m.punchHit && MECH.punchEvery - m.punch >= MECH.punchLands) { m.punchHit = true; strike(g); }
};
