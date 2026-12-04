// hooks.js — THE ATTENTION HOOK of Spark's first minute (0.7.5 mobile fit test: 26 % of the players left before the chimney,
// spread over the first 15–40 s; report "The attention hook", owner 4 Dec 2026). Two beats, both cheap, both on Spark only:
//
//   • THE OVERLORD'S AIRSHIP crosses the sky behind the city as the ball leaves the opening, and drops a DRONE that settles on the
//     run-in carrying a big capsule. One shot pops it and the capsule bursts in a shower that flies to the ball. A surprise, a
//     reward and the first shot, in one beat. Once a session. (analytics: hook / S01 / seen, shot)
//   • A SPARK CRITTER (a little volt creature) waits ahead of the ball and hops on whenever it comes close: over the opening's
//     slabs, the gate, the pit, up the chimney — it leads the eye right, and sits on the chimney top until it is CAUGHT, where it
//     gives up a shower of its own (and the big capsule up there is the climb's prize anyway). (hook / S01 / critter)
//
// Nothing here is solid or blocks a route: the critter is a drawing with a clock, the drone a plain float foe (one tap).
// render.js draws both (drawHooksBack: the ship; drawHooks: the drone's capsule and the critter).

import { SPARK_OPEN as SO } from './levels.js';

export const HOOK = {
  /** The ship is set off when the ball gets this far (the end of the opening's slabs: ~15–25 s in). */
  shipAt: SO - 420,
  /** Seconds the ship takes to cross the view. */
  shipCross: 4.2,
  /** The drone's hover: its top (Spark's floor is at 720, the drone 36 tall, the capsule under it 34 more, its bob ±26): the
   *  capsule never dips into the floor, and the drone stays in a shot from the floor. */
  droneTop: 720 - 36 - 34 - 26 - 4,
  /** How fast the drone sinks to it (units / s). */
  droneSink: 300,
  /** Capsules in the shower: small ones, and the big one it carried. */
  shower: 6,
  /** The critter hops on when the ball comes this close (world units). */
  critterFlee: 250,
  /** ...and is caught within this. */
  critterCatch: 46,
  /** One hop's length in seconds. */
  critterHop: 0.55
};

/** Where the critter waits, in order (feet positions): the opening's slabs, the run-in, the gate's top, past the pit, the chimney,
 *  its top. The last one is where it is caught. */
export const CRITTER_PATH = [
  { x: 420, y: 664 }, { x: 640, y: 612 }, { x: 870, y: 580 }, { x: 1070, y: 630 }, { x: SO + 160, y: 720 },
  { x: SO + 645, y: 490 }, { x: SO + 900, y: 720 }, { x: SO + 1200, y: 720 }, { x: SO + 1452, y: 560 }, { x: SO + 1600, y: 380 }
];

const lerp = (a, b, t) => a + (b - a) * t;

/** Set the stage's hooks up (game.loadLevel). `seen` = the session's set of hooks already played. */
export const loadHooks = (g, levelId, seen) => {
  const w = g.world;
  w.hook = null; w.critter = null;
  if (levelId !== 1) return;
  if (!seen.has('ship')) w.hook = { state: 'wait', ship: null, drone: null };
  if (!seen.has('critter')) {
    const p0 = CRITTER_PATH[0];
    w.critter = { i: 0, x: p0.x, y: p0.y, from: null, t: 0, caught: false, face: -1, gone: 0 };
  }
};

/** One fixed step of both hooks. */
export const stepHooks = (g, dt, seen) => {
  stepShip(g, dt, seen);
  stepCritter(g, dt, seen);
};

const stepShip = (g, dt, seen) => {
  const w = g.world, h = w.hook, p = g.player, v = g._view;
  if (!h || h.state === 'done') return;
  if (h.state === 'wait') {
    if (!v || !p.alive || p.cx < HOOK.shipAt || g.flyby) return; // (never in the same sky as the stage's own fly-by)
    seen.add('ship');
    const speed = (v.w + 520) / HOOK.shipCross;
    // the drone settles a little ahead of the ball, well inside the view (clear of a phone's action buttons at its right edge),
    // on the run-in (never past the hop step at SO + 420)
    const dropX = Math.min(SO + 70, Math.max(v.camX + v.w * 0.56, p.cx + 160));
    h.ship = { x: v.camX - 260, y: v.camY + v.h * 0.14, vx: speed, t: 0 };
    h.dropX = dropX; h.state = 'cross';
    g.an?.hook('seen');
    g.audio.strike?.(); g.juice.kick?.(3); // a far rumble: look up
    return;
  }
  const s = h.ship;
  if (s) {
    s.x += s.vx * dt; s.t += dt;
    if (!h.drone && s.x >= h.dropX) {
      const e = w._foe({ type: 'float', x: h.dropX - 22, y: s.y + 40, w: 44, h: 36, x1: h.dropX - 70, x2: h.dropX + 30, hp: 12 });
      e.carrier = true; e.baseY = s.y + 40; e.sinking = true; e.noContact = true; // (a prize, not a threat: it never bumps the ball)
      w.enemies.push(e); h.drone = e;
      g.audio.dash?.();
    }
    if (v && s.x > v.camX + v.w + 400) h.ship = null;
  }
  const e = h.drone;
  if (e) {
    if (e.sinking) { e.baseY = Math.min(HOOK.droneTop, e.baseY + HOOK.droneSink * dt); if (e.baseY >= HOOK.droneTop) e.sinking = false; }
    if (!e.alive && !h.popped) { h.popped = true; popDrone(g, e); }
  }
  if (!h.ship && (!h.drone || h.popped)) h.state = 'done';
};

/** The drone is shot down: its big capsule bursts into a shower that flies to the ball. */
const popDrone = (g, e) => {
  const w = g.world, cx = e.x + e.w / 2, cy = e.y + e.h / 2;
  for (let i = 0; i < HOOK.shower; i++) {
    const a = -Math.PI / 2 + (i - (HOOK.shower - 1) / 2) * 0.42;
    const c = w.dropCapsule(cx + Math.cos(a) * 46, cy + Math.sin(a) * 46 - 10, false);
    c.homeT = 0.35 + i * 0.07;
  }
  const big = w.dropCapsule(cx, cy - 30, true); big.homeT = 0.8;
  g.juice.flashScreen?.('#ffd23a', 0.3); g.juice.say?.('shiny'); g.audio.capsule?.(true, 6);
  g.an?.hook('shot');
};

const stepCritter = (g, dt, seen) => {
  const c = g.world.critter, p = g.player;
  if (!c || c.gone >= 1) return;
  if (c.caught) { c.gone = Math.min(1, c.gone + dt * 1.6); return; }
  c.t += dt;
  if (c.from) { // hopping
    const k = Math.min(1, c.t / HOOK.critterHop), to = CRITTER_PATH[c.i];
    const arc = Math.max(40, Math.abs(to.x - c.from.x) * 0.25 + Math.max(0, c.from.y - to.y));
    c.x = lerp(c.from.x, to.x, k); c.y = lerp(c.from.y, to.y, k) - Math.sin(k * Math.PI) * arc;
    if (k >= 1) { c.from = null; c.t = 0; c.x = to.x; c.y = to.y; }
    return;
  }
  const last = c.i >= CRITTER_PATH.length - 1;
  const dx = c.x - p.cx, dy = c.y - (p.y + p.h);
  c.face = dx > 0 ? -1 : 1; // it looks back at the ball
  if (last) {
    if (p.alive && Math.abs(dx) < HOOK.critterCatch && Math.abs(dy) < 60) {
      c.caught = true; seen.add('critter');
      const w = g.world;
      for (let i = 0; i < 4; i++) { const cap = w.dropCapsule(c.x + (i - 1.5) * 26, c.y - 40, false); cap.homeT = 0.3 + i * 0.08; }
      g.juice.flashScreen?.('#aef2ff', 0.25); g.juice.say?.('yum'); g.audio.capsule?.(true, 4);
      g.an?.hook('critter');
    }
    return;
  }
  // the ball is close (or already past it): hop on to the next place that is ahead of the ball
  if (p.alive && (Math.abs(dx) < HOOK.critterFlee && Math.abs(dy) < 220 || p.cx > c.x)) {
    let n = c.i + 1;
    while (n < CRITTER_PATH.length - 1 && CRITTER_PATH[n].x < p.cx + 120) n++;
    c.from = { x: c.x, y: c.y }; c.i = n; c.t = 0;
    g.audio.chirp?.();
  }
};
