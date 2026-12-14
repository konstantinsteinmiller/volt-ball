// flight.js — the airship stage (roadmap #5). The ball walks to a parked skimmer and hops in; the stage then flies itself
// sideways: foes come in from the right, the ship is steered inside the sky band, and the shot and the burst work as always,
// on the same Volt. At the end waits a flying fortress. When it falls the ball bails out, lands by the Storm Dynamo, and the
// ship goes down behind it.
//
//   parked → takeoff → cruise → boss → bail → done
//
// State and rules only (the drawing is flightRender.js). The ship IS the player's box while flying (player.fly), so shots,
// capsules and hits need no second rule; the foes are ordinary world enemies marked `air`.

import { TUNING } from './tuning.js';
import { approach, clamp, aabbOverlap } from './core.js';

const T = TUNING;

export const SHIP = { w: 92, h: 46, speedX: 330, rise: 300, sink: 70, dive: 330, accel: 1700, dashSpeed: 720, dashTime: 0.18 };
export const AIR = {
  skydrone: { w: 50, h: 44, hp: 20 },
  gunship: { w: 66, h: 50, hp: 60 },
  bombard: { w: 70, h: 60, hp: 90 },
  rocketeer: { w: 56, h: 62, hp: 50 },
  fortress: { w: 320, h: 210, hp: 7200 }
};
/** The fortress sheds capsules as it takes damage: one big and one small every this much. */
export const FORT_DROP = 480;
const BOARD_RISE = 1.4;

export const createFlight = (level) => {
  const c = level.flight;
  if (!c) return null;
  return { cfg: c, stage: 'parked', t: 0, camX: c.startCam, wave: 0, gate: 0, gates: [], viewW: 1150, fort: null, lasers: [], ship: { x: c.dock, y: c.ground - SHIP.h }, wreck: null, fall: null, escortT: 5, dropAt: 0, from: null };
};

/** Is the ball in the ship right now? */
export const flying = (f) => !!f && (f.stage === 'takeoff' || f.stage === 'cruise' || f.stage === 'boss');

const board = (world, player, f) => {
  f.stage = 'takeoff'; f.t = 0; f.from = { x: f.ship.x, y: f.ship.y, cam: Math.max(0, f.ship.x - f.viewW * 0.35) };
  player.fly = true; player.w = SHIP.w; player.h = SHIP.h; player.x = f.ship.x; player.y = f.ship.y;
  player.vx = player.vy = 0; player.facing = 1; player.onGround = false; player.wallDir = 0; player.sliding = false; player.invuln = 1.5;
  world.boarded = true;
};

/** Start a stage again from its checkpoint: aboard at take-off, or aboard in front of the fortress. */
export const resumeFlight = (world, player, f, at) => {
  const c = f.cfg;
  f.ship.x = c.dock; f.ship.y = c.ground - SHIP.h;
  board(world, player, f);
  f.camX = at === 'boss' ? c.startCam + c.speed * c.cruise : c.startCam;
  f.stage = at === 'boss' ? 'boss' : 'cruise'; f.t = 0;
  player.x = f.camX + 160; player.y = (c.top + c.bottom) / 2;
  f.gates.length = 0;
  if (at === 'boss') { f.wave = c.waves.length; f.gate = (c.gates || []).length; spawnFortress(world, f); }
};

const airFoe = (world, type, x, y, air) => {
  const s = AIR[type], hp = Math.round(s.hp * (type === 'fortress' ? 1 : T.enemyHpScale || 1));
  const e = { x, y, w: s.w, h: s.h, type, x1: x, x2: x, baseX: x, baseY: y, phase: (x % 700) / 100, hp, maxHp: hp, shield: false, dir: -1, vx: 0, vy: 0, alive: true, hitFlash: 0, shootT: air.first ?? 1.2, windup: 0, act: 0, air, noContact: false };
  world.enemies.push(e);
  return e;
};

export const spawnAir = (world, f, type, fy) => {
  const c = f.cfg, y = c.top + (c.bottom - c.top - AIR[type].h) * fy;
  return airFoe(world, type, f.camX + f.viewW + 40, y, { off: f.viewW + 40, hold: f.viewW * (type === 'skydrone' ? -0.2 : 0.68 + (fy - 0.5) * 0.2), y0: y, t: 0, stay: type === 'skydrone' ? 99 : 9 });
};

const spawnFortress = (world, f) => {
  const c = f.cfg;
  f.fort = airFoe(world, 'fortress', f.camX + f.viewW + 80, (c.top + c.bottom) / 2 - 105, { off: f.viewW + 80, hold: 0, y0: (c.top + c.bottom) / 2 - 105, t: 0, stay: 999, first: 2.6 });
  f.fort.guardian = true;
  f.dropAt = f.fort.hp - FORT_DROP;
  f.escortT = 6;
  world.fortressArrived = true;
};

/**
 * A STORM GATE (Sky Raid's twist, four-beat rework Dec 2026): two lightning columns, one from the top of the sky band and one from
 * the bottom, with a gap between their emitter heads. It stands in the world, so the scroll brings it in from the right; touching a
 * column drains like a laser (once per gate). Capsules hang in the gap: the way through drawn in them, no words.
 */
export const GATE = { w: 34, head: 18, capsules: 2 };
const spawnGate = (world, f, fy, gap) => {
  const c = f.cfg, x = f.camX + f.viewW + 60;
  const y = c.top + gap / 2 + (c.bottom - c.top - gap) * fy;
  const g = { x, w: GATE.w, y0: y - gap / 2, y1: y + gap / 2, hit: false };
  f.gates.push(g);
  for (let i = 0; i < GATE.capsules; i++) world.capsules.push({ x: x + GATE.w / 2 + (i - (GATE.capsules - 1) / 2) * 70, y, w: 22, h: 22, big: false, taken: false, bob: i, fixed: true });
  return g;
};
/** The two columns of a gate as boxes (they reach well past the band, so nothing slips round them). */
export const gateBoxes = (f, g) => [{ x: g.x, y: f.cfg.top - 400, w: g.w, h: g.y0 - (f.cfg.top - 400) }, { x: g.x, y: g.y1, w: g.w, h: f.cfg.bottom + 400 - g.y1 }];
const stepGates = (world, f, player, dt) => {
  for (let i = f.gates.length - 1; i >= 0; i--) {
    const g = f.gates[i];
    if (g.x + g.w < f.camX - 120) { f.gates.splice(i, 1); continue; }
    if (g.flash > 0) g.flash -= dt; // the overloaded cap after a hit, a few frames (drawn only)
    if (g.hit || !player.alive || player.invuln > 0) continue;
    if (gateBoxes(f, g).some((b) => aabbOverlap(player.box, b))) {
      g.hit = true; g.flash = 0.3; world.laserHit = { dmg: T.laserDrain, gate: g };
      player.vy = player.cy < (g.y0 + g.y1) / 2 ? -260 : 260; // thrown back towards the gap's side it came from
    }
  }
};

const rocket = (world, x, y, speed = 210) => world.projectiles.push({ x, y, vx: -speed, vy: 0, r: 11, dmg: T.rocketDrain, from: 'enemy', skin: 'rocket', homing: true, life: 6, alive: true });
const shell = (world, x, y, tx, ty, flight) => {
  const g = 620;
  world.projectiles.push({ x, y, vx: (tx - x) / flight, vy: (ty - y - 0.5 * g * flight * flight) / flight, grav: g, r: 11, dmg: T.airShellDrain, from: 'enemy', skin: 'tank-shell', life: 5, alive: true });
};
/** A beam that is first only drawn thin (the warning), then burns for a moment. */
const laser = (f, from, y, warn = 0.75) => f.lasers.push({ from, y, t: 0, warn, burn: 0.35, dmg: T.laserDrain, hit: false });

const attack = {
  gunship: (world, f, e, player) => { laser(f, e, e.y + e.h * 0.5); return 2.9; },
  bombard: (world, f, e, player) => { shell(world, e.x + e.w * 0.4, e.y, player.cx + f.cfg.speed * 1.1, player.cy, 1.15); return 2.4; },
  rocketeer: (world, f, e) => { rocket(world, e.x - 8, e.y + e.h * 0.35); return 3.2; },
  skydrone: () => 99
};

const stepFoe = (world, f, e, dt, player) => {
  const a = e.air;
  a.t += dt; e.phase += dt;
  if (e.type === 'skydrone') { // crosses the whole screen in a weave: shoot it or dodge it
    a.off -= 210 * dt;
    e.x = f.camX + a.off; e.y = a.y0 + Math.sin(a.t * 3) * 46;
    if (a.off < -80) { e.alive = false; e._fx = true; }
    return;
  }
  const leaving = a.t > a.stay;
  a.off = approach(a.off, leaving ? f.viewW + 200 : a.hold, (leaving ? 260 : 330) * dt);
  // a gunship or a rocketeer slides to the ship's height (not while it aims): sitting low or high is no shelter
  if (!leaving && !e.windup && !(e.fireT > 0) && e.type !== 'bombard') a.y0 += clamp(player.y + player.h / 2 - (a.y0 + e.h / 2), -80 * dt, 80 * dt);
  e.x = f.camX + a.off; e.y = a.y0 + Math.sin(a.t * 1.7) * 14;
  if (leaving && a.off >= f.viewW + 190) { e.alive = false; e._fx = true; return; }
  if (leaving || a.off > a.hold + 40 || !player.alive) { e.windup = 0; e.act = 0; return; }
  e.shootT -= dt;
  const warn = 0.7;
  e.windup = e.shootT < warn && e.shootT > 0 ? e.shootT : 0;
  e.fireT = Math.max(0, (e.fireT || 0) - dt);
  if (e.shootT <= 0) { e.shootT = attack[e.type](world, f, e, player) * T.bossRate; e.fireT = 0.4; }
  e.act = e.fireT > 0 ? (e.fireT > 0.2 ? 0.6 : 0.85) : e.windup > 0 ? (e.windup > 0.35 ? 0.1 : 0.35) : 0;
};

const stepFortress = (world, f, e, dt, player) => {
  const c = f.cfg, a = e.air;
  a.t += dt; e.phase += dt;
  const want = f.viewW - e.w - 40;
  a.off = approach(a.off, want, 260 * dt);
  e.x = f.camX + a.off; e.y = a.y0 + Math.sin(a.t * 0.8) * 120;
  const hurt = e.hp < e.maxHp * 0.5;
  // capsules shaken loose as it is damaged: the fight is paid for by landing hits
  while (e.hp <= f.dropAt && f.dropAt > 0) {
    f.dropAt -= FORT_DROP;
    const a1 = world.dropCapsule(e.x + 30, e.y + e.h * 0.55, true), a2 = world.dropCapsule(e.x + 70, e.y + e.h * 0.2, false);
    a1.homeT = 0.35; a2.homeT = 0.55; a1.mult = a2.mult = 1.15; // more of them, and each a little richer: the fight pays for itself
  }
  if (a.off > want + 30 || !player.alive) return;
  f.escortT -= dt;
  if (f.escortT <= 0) { f.escortT = hurt ? 5 : 7; if (world.enemies.filter((o) => o.alive && o.type === 'skydrone').length < 2) spawnAir(world, f, 'skydrone', 0.15 + ((a.t * 0.37) % 0.7)); }
  e.shootT -= dt;
  e.windup = e.shootT < 0.8 && e.shootT > 0 ? e.shootT : 0;
  if (e.shootT > 0) return;
  e.shootT = (hurt ? 1.9 : 2.8) * T.bossRate;
  e.volley = ((e.volley | 0) + 1) % 3;
  if (e.volley === 1) { // twin lasers: one at the ball's height, one a gap away
    const y = clamp(player.cy, c.top + 20, c.bottom - 20);
    laser(f, e, y, 0.85); laser(f, e, y > (c.top + c.bottom) / 2 ? y - 170 : y + 170, 0.85);
    if (hurt) laser(f, e, y > (c.top + c.bottom) / 2 ? y - 330 : y + 330, 0.85);
  } else if (e.volley === 2) {
    for (let i = 0; i < (hurt ? 3 : 2); i++) rocket(world, e.x - 10, e.y + 40 + i * 70, 200 + i * 20);
  } else {
    for (let i = 0; i < (hurt ? 5 : 3); i++) shell(world, e.x + 90 + i * 20, e.y - 4, player.cx + f.cfg.speed * 1.2 + (i - 1) * 110, player.cy, 1.2 + i * 0.12);
  }
  e.fireT = 0.4;
};

const stepLasers = (world, f, dt, player) => {
  for (let i = f.lasers.length - 1; i >= 0; i--) {
    const l = f.lasers[i];
    l.t += dt;
    if (l.t > l.warn + l.burn || (!l.from.alive && l.t < l.warn)) { f.lasers.splice(i, 1); continue; }
    l.x1 = l.from.x + 6; // it starts at the muzzle and reaches the left edge
    if (l.t >= l.warn && !l.hit && player.alive && player.y < l.y + 9 && player.y + player.h > l.y - 9 && player.x < l.x1) { l.hit = true; world.laserHit = l; }
  }
};

/** Rockets home in gently, and anything the player fires knocks them out of the sky. */
const stepRockets = (world, f, dt, player) => {
  for (const r of world.projectiles) {
    if (!r.homing || !r.alive) continue;
    const want = Math.atan2(player.cy - r.y, player.cx - r.x), has = Math.atan2(r.vy, r.vx);
    const turn = clamp(Math.atan2(Math.sin(want - has), Math.cos(want - has)), -1.25 * dt, 1.25 * dt);
    const v = Math.hypot(r.vx, r.vy), dir = r.life > 3.4 ? has + turn : has; // it gives up after a while and flies straight
    r.vx = Math.cos(dir) * v; r.vy = Math.sin(dir) * v;
    const box = { x: r.x - 14, y: r.y - 14, w: 28, h: 28 };
    const beam = world.beamBlast, burst = world.radial;
    if ((beam && aabbOverlap(box, beam)) || (burst && Math.hypot(r.x - burst.x, r.y - burst.y) <= burst.r) || world.projectiles.some((q) => q.from === 'player' && q.alive && Math.hypot(q.x - r.x, q.y - r.y) < q.r + 14)) {
      r.life = 0; (world.pulverised ||= []).push({ x: r.x, y: r.y, big: true });
    }
  }
};

const bail = (world, f, player) => {
  const c = f.cfg;
  f.stage = 'bail'; f.t = 0;
  // it comes down well ahead of where the ball will land, never on top of it (a narrow screen framed them together)
  f.fall = { x: Math.max(f.fort.x, Math.max(player.x + 20, c.landX) + 300), y: f.fort.y, vx: 90, vy: -40, rot: 0, down: false };
  f.wreck = { x: player.x, y: player.y, vx: 150, vy: -160, rot: 0, down: false };
  const x = Math.max(player.x + 20, c.landX);
  player.fly = false; player.w = 34; player.h = 42;
  player.x = x; player.vx = 90; player.vy = -520; player.invuln = 4.5; player.airJumps = T.maxAirJumps; player.onGround = false;
  f.lasers.length = 0;
  world.projectiles = world.projectiles.filter((q) => q.from === 'player');
  for (const e of world.enemies) if (e.alive && e.air && e !== f.fort) { e.alive = false; }
  world.bailed = true;
};

const stepFalling = (world, f, body, dt, big) => {
  if (!body || body.down) return;
  body.vy += 620 * dt; body.x += body.vx * dt; body.y += body.vy * dt; body.rot += dt * (big ? 0.35 : 1.4);
  if (body.y + (big ? 170 : 40) >= f.cfg.ground) {
    body.down = true; body.y = f.cfg.ground - (big ? 170 : 40); body.rot = big ? 0.2 : 0;
    (world.crashes ||= []).push({ x: body.x + (big ? 160 : 46), y: f.cfg.ground - 20, big });
  }
};

/** The ship under the player's hands, carried along by the stage's own speed. */
export const stepShip = (world, player, f, input, dt, scroll) => {
  player.justDashed = player.justJumped = player.justWallJumped = false;
  player.invuln = Math.max(0, player.invuln - dt); player.hitFlash = Math.max(0, player.hitFlash - dt * 4);
  player.fireT = Math.max(0, (player.fireT || 0) - dt); player.dashCd = Math.max(0, player.dashCd - dt); player.squash = 0;
  player.facing = 1; player.onGround = false; player.jumpBuffer = 0;
  if (player.volt > T.lastStandReset) player.lastStand = true;
  if (!player.alive) return;
  const dir = input.moveDir | 0, up = !!input.jumpHeld, down = !!input.downHeld;
  if (player.dashQueued) {
    player.dashQueued = false;
    if (!player.dashing && player.dashCd <= 0 && player.canSpend(T.costDash)) {
      player.dashing = true; player.dashTimer = SHIP.dashTime; player.spend(player.price ? player.price(T.costDash) : T.costDash); player.justDashed = true;
      player.invuln = Math.max(player.invuln, SHIP.dashTime + 0.05);
      player.dashX = dir || (up || down ? 0 : 1); player.dashY = up ? -1 : down ? 1 : 0;
    }
  }
  if (player.dashing) {
    player.vx = player.dashX * SHIP.dashSpeed; player.vy = player.dashY * SHIP.dashSpeed;
    player.dashTimer -= dt;
    if (player.dashTimer <= 0) { player.dashing = false; player.dashCd = T.dashCooldown; }
  } else {
    player.vx = approach(player.vx, dir * SHIP.speedX, SHIP.accel * dt);
    player.vy = approach(player.vy, up ? -SHIP.rise : down ? SHIP.dive : SHIP.sink, SHIP.accel * dt);
  }
  const c = f.cfg;
  player.x = clamp(player.x + (player.vx + scroll) * dt, f.camX + 24, f.camX + f.viewW * 0.72 - player.w);
  player.y = clamp(player.y + player.vy * dt, c.top, c.bottom - player.h);
  f.ship.x = player.x; f.ship.y = player.y;
};

/** One step of the stage's own timeline (after the player has moved). `viewW`: how wide the camera is, in world units. */
export const updateFlight = (world, player, f, dt, viewW) => {
  if (!f) return;
  const c = f.cfg;
  f.viewW = clamp(viewW || f.viewW, 700, 1600);
  f.t += dt;
  if (f.stage === 'parked') {
    if (player.alive && aabbOverlap(player.box, { x: f.ship.x + 8, y: f.ship.y, w: SHIP.w - 16, h: SHIP.h })) board(world, player, f);
    return;
  }
  if (f.stage === 'takeoff') { // lift off the dock into the middle of the sky while the camera settles into its run
    const k = Math.min(1, f.t / BOARD_RISE), e = k * k * (3 - 2 * k);
    f.camX = f.from.cam + (c.startCam - f.from.cam) * e;
    player.x = f.from.x + (c.startCam + 170 - f.from.x) * e;
    player.y = f.from.y + ((c.top + c.bottom) / 2 - f.from.y) * e;
    player.vx = player.vy = 0; f.ship.x = player.x; f.ship.y = player.y;
    if (k >= 1) { f.stage = 'cruise'; f.t = 0; }
    return;
  }
  if (f.stage === 'cruise') {
    f.camX = Math.min(c.startCam + c.speed * c.cruise, f.camX + c.speed * dt);
    while (f.wave < c.waves.length && f.t >= c.waves[f.wave][0]) { const [, type, fy] = c.waves[f.wave++]; spawnAir(world, f, type, fy); }
    const gates = c.gates || [];
    while (f.gate < gates.length && f.t >= gates[f.gate][0]) { const [, fy, gap] = gates[f.gate++]; spawnGate(world, f, fy, gap); }
    if (f.t >= c.cruise) { f.stage = 'boss'; f.t = 0; spawnFortress(world, f); }
  }
  if (flying(f)) {
    for (const e of world.enemies) if (e.alive && e.air) { if (e.type === 'fortress') stepFortress(world, f, e, dt, player); else stepFoe(world, f, e, dt, player); }
    stepLasers(world, f, dt, player);
    stepRockets(world, f, dt, player);
    stepGates(world, f, player, dt);
    // loose capsules drift along with the screen, so a dropped one is never simply left behind (a gate's stand in its gap)
    if (f.stage === 'cruise') for (const k of world.capsules) if (!k.taken && !k.fixed && k.homeT == null && k.x > f.camX - 40) k.x += c.speed * dt;
    if (f.stage === 'boss' && f.fort && !f.fort.alive) bail(world, f, player);
    return;
  }
  if (f.stage === 'bail') {
    stepFalling(world, f, f.wreck, dt, false);
    stepFalling(world, f, f.fall, dt, true);
    if (player.onGround && f.t > 0.8) f.stage = 'done';
    return;
  }
  stepFalling(world, f, f.wreck, dt, false);
  stepFalling(world, f, f.fall, dt, true);
};

/** The fortress as the HUD's boss bar shows it, or null. */
export const fortressHud = (f) => {
  const e = f?.fort;
  if (!e || !e.alive) return null;
  const maxArmor = 8, left = (e.hp / e.maxHp) * maxArmor;
  const armor = Math.max(1, Math.ceil(left));
  return { armor, maxArmor, bar: Math.round((left - (armor - 1)) * 50) / 50, shielded: false, alive: true };
};
