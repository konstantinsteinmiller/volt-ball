// extract.js — the extraction, as an event instead of a door. The guardian is down and the hero is near the Storm Dynamo:
// control is taken, the ball hops into the middle of it, and charges up like a thunderstorm in a bottle for a few seconds
// (mashing the shot / burst buttons pumps it much faster, the movement keys a third as much), then launches out.
//
//   roll    the ball arcs from where it is into the cradle (nothing can hurt it from here on)
//   charge  progress 0..1 fills by itself in `seconds`, plus a kick per press
//   (on stage 1 all three take half their time: `eventPace`)
//   launch  a column of light takes it up; then the stage is won
//
// State only; the drawing is extractRender.js. Nothing here depends on frame rate.

export const EXTRACT = {
  nearX: 460, nearY: 230,  // how close to the dynamo the hero must be for the roll to begin
  afterKill: 0.75,         // the guardian's last (charged) shot plays out before control is taken
  delay: 0.45,             // a beat after the guardian falls, so the kill is seen
  seconds: 3,              // the charge fills by itself in this long
  first: 0.5,              // stage 1's whole event (the hop in, the charge, the launch) runs in this share of the time (`eventPace`)
  attack: 0.06,            // what one press of shot / burst adds...
  move: 0.02,              // ...and what a movement key adds (a third)
  launch: 0.9,
  hover: 34                // the ball floats this far above the dynamo's floor while charging
};

/** The dynamo's centre and floor for a world with an exit. */
export const dynamoAt = (world) => ({ x: world.exit.x + world.exit.w / 2, y: world.exit.y + world.exit.h });

/** Should the roll begin now? The gate is open and the hero is within reach of it. */
export const inReach = (world, player) => {
  if (!world.exit || world.exitLocked || !player.alive) return false;
  const d = dynamoAt(world);
  return Math.abs(player.cx - d.x) <= EXTRACT.nearX && Math.abs(player.y + player.h - d.y) <= EXTRACT.nearY;
};

// The hero is the power meter: three forms, each with its own body and lightning colour. No bar is drawn.
export const FORM_AT = [0, 0.34, 0.68];
export const formOf = (x) => (!x || x.phase === 'roll' ? 0 : x.phase === 'launch' || x.p >= FORM_AT[2] ? 3 : x.p >= FORM_AT[1] ? 2 : 1);

/**
 * The share of the normal time the event takes on stage `i` (0-based play order). Stage 1's is half as long (owner, 12 Dec 2026:
 * "make the first … pump event at the level 1 exit door shorter by 50 %, as the first-time players seem overwhelmed by it, but keep
 * the normal time from level 2+"): the hop into the cradle, the charge and the launch each take half their time there. What a
 * press adds, the three forms and everything drawn are the same.
 */
export const eventPace = (i) => (i === 0 ? EXTRACT.first : 1);
/** How long the charge fills by itself on stage `i`. */
export const chargeSeconds = (i) => EXTRACT.seconds * eventPace(i);

/** `pace`: the share of the normal time this one takes (`eventPace`). */
export const createExtraction = (world, player, stageTime, pace = 1) => {
  const d = dynamoAt(world);
  const from = { x: player.x, y: player.y };
  const to = { x: d.x - player.w / 2, y: d.y - player.h - EXTRACT.hover };
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  return { phase: 'roll', t: 0, p: 0, presses: 0, pulse: 0, form: 1, burst: 0, from, to, dynamo: d, rollTime: Math.min(1.1, 0.45 + dist / 700) * pace, stageTime, seconds: EXTRACT.seconds * pace, launch: EXTRACT.launch * pace };
};

/** A press during the charge. `kind`: 'attack' (shot / burst) or 'move'. Returns true when it counted. */
export const pump = (x, kind) => {
  if (!x || x.phase !== 'charge') return false;
  x.p = Math.min(1, x.p + (kind === 'attack' ? EXTRACT.attack : EXTRACT.move));
  x.presses++;
  x.pulse = kind === 'attack' ? 1 : Math.max(x.pulse, 0.5);
  return true;
};

const ease = (k) => k * k * (3 - 2 * k);

/**
 * One step: moves the hero along its path and fills the charge. Returns an event name when something begins
 * ('charge' | 'launch' | 'done'), else null.
 */
export const stepExtraction = (x, player, dt) => {
  x.t += dt;
  x.pulse = Math.max(0, x.pulse - dt * 4);
  x.burst = Math.max(0, x.burst - dt * 2.4);
  player.vx = 0; player.vy = 0;
  if (x.phase === 'roll') {
    const k = Math.min(1, x.t / x.rollTime), e = ease(k);
    const nx = x.from.x + (x.to.x - x.from.x) * e;
    player.facing = x.to.x >= x.from.x ? 1 : -1;
    player.x = nx;
    player.y = x.from.y + (x.to.y - x.from.y) * e - Math.sin(k * Math.PI) * 120; // a hop over whatever is between
    player.onGround = false;
    if (k >= 1) { x.phase = 'charge'; x.t = 0; return 'charge'; }
    return null;
  }
  if (x.phase === 'charge') {
    x.p = Math.min(1, x.p + dt / (x.seconds || EXTRACT.seconds));
    // it floats, and strains harder the fuller it gets
    player.x = x.to.x + Math.sin(x.t * 47) * 2.2 * x.p;
    player.y = x.to.y - x.p * 26 + Math.sin(x.t * 6) * 4 + Math.cos(x.t * 53) * 1.8 * x.p;
    if (x.p >= 1) { x.phase = 'launch'; x.t = 0; return 'launch'; }
    const form = formOf(x);
    if (form > x.form) { x.form = form; x.burst = 1; return 'form'; }
    return null;
  }
  const launch = x.launch || EXTRACT.launch, k = x.t / launch;
  player.x = x.to.x;
  player.y = x.to.y - 26 - ease(Math.min(1, Math.max(0, k - 0.25) / 0.75)) * 900;
  return x.t >= launch ? 'done' : null;
};
