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
//
// THE AIRSHIP'S DROPS (roadmap #14, owner 4 Dec 2026: "incorporate that into every level 1-2 times per normal level, more dropped
// enemy variations"): on every stage that is not a boss or the airship stage, the same ship crosses once or twice as the ball
// nears a stretch of open floor, and drops one of five: the prize carrier, a drone, a capacitor jelly, a walker or a shutter
// snail. The foe falls out of the sky harmless and becomes itself where it lands. The places are worked out from the stage
// (dropSpots: a wide floor with open sky above it, clear of the stage's own foes, hazards and doors), so a new stage has them too.
//
// THE SNATCH (0.10.3 report, hook ideas: "introduce the villain in the first 5 seconds"): as the lightning sets the ball on Spark's
// first cable, the Storm Flutter dives in from the upper left, overtakes the riding ball and takes the big capsule that hangs where
// the cable lets go, right under its nose; it cackles (its taunt bubble) and makes off to the right, the way on — the bird whose
// fight guards Gap Run's gate. A drawing with a clock like the critter: it touches nothing. Once a session. (hook / S01 / snatch)

import { SPARK_OPEN as SO, SPARK_RIDE, sparkX } from './levels.js';

export const HOOK = {
  /** The ship is set off when the ball gets this far: past the knee-high block, at the foot of the steps up to the lookout (Spark was
   *  rebuilt on the jump after the 0.11.0 fit tests: the ball looks up from the steps). */
  shipAt: SO - 680,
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

/** Where the critter waits, in order (feet positions): the block, the lookout, past the dip, the run-in, past the first pit, past the
 *  crystal, the stepping stone, the double-jump ledge and its end, the far plateau past the crumbling stones, the first pillar
 *  (firstHour.js SPARK, rebuilt on the jump after the 0.11.0 fit tests). The last one is where it is caught. */
// (written in Spark's own numbers, like the stage: `sparkX` adds the first ride's lead)
export const CRITTER_PATH = [
  { x: 360, y: 664 }, { x: 790, y: 580 }, { x: 1100, y: 650 }, { x: 1300, y: 720 },
  { x: 1920, y: 720 }, { x: 2330, y: 720 }, { x: 2560, y: 660 }, { x: 3080, y: 520 }, { x: 3440, y: 520 },
  { x: 4600, y: 600 }, { x: 4980, y: 550 }
].map((q) => ({ x: sparkX(q.x), y: q.y }));

const lerp = (a, b, t) => a + (b - a) * t;
const bez = (a, b, c, t) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c;

/**
 * The snatch's clock (seconds from the arrival): the bird has the capsule at `grab` (the riding ball is then still ~100–150 short of
 * it), cackles at `laugh`, its bubble is up from `grab` to `talk`, and it is gone at `dur`. `from` / `to`: where it comes from and
 * goes, against the capsule; it is drawn `w` × `h`, the size of its Gap Run fight (flutter.js FLUTTER).
 */
export const SNATCH = { grab: 0.65, laugh: 0.8, talk: 2.3, dur: 2.6, from: [-500, -400], to: [1100, -560], w: 96, h: 76 };
/** Where the bird is (its centre) at time t of the snatch `s`, and whether it is diving: a dive along the cable onto the capsule,
 *  then a skim low over the run-in and up and away. */
export const snatchAt = (s, t) => {
  const S = SNATCH, cx = s.cx, cy = s.cy - S.h * 0.45;
  if (t <= S.grab) {
    const k = Math.max(0, t) / S.grab;
    return { x: bez(cx + S.from[0], cx - 200, cx, k), y: bez(cy + S.from[1], cy + 10, cy, k), dive: true };
  }
  const k = Math.min(1, (t - S.grab) / (S.dur - S.grab));
  return { x: bez(cx, cx + 520, cx + S.to[0], k), y: bez(cy, cy + 30, cy + S.to[1], k), dive: false };
};

/** What the ship can drop: the foe type, and how high over the floor it settles (0: it stands on it). */
export const DROP_KINDS = {
  carrier: { type: 'float', hover: 34 + 26 + 4, prize: true },
  float: { type: 'float', hover: 150 },
  jelly: { type: 'jelly', hover: 130 },
  patrol: { type: 'patrol', hover: 0 },
  snail: { type: 'snail', hover: 0 },
  // a PACK of three red bugs that follow and nibble (Generator Yard's ambush, firstHour.js): one burst pops them all
  swarm: { type: 'swarm', hover: 150, pack: [[0, 60], [-90, 0], [90, 0]], foe: { w: 56, h: 44, hp: 12, bite: 1.5 } }
};
/**
 * THE HERO'S OWN AIRSHIP (owner, 12 Dec 2026: "show another hook feature like the player airship in the background at a fitting
 * point"): on a stage with `escorts` (firstHour.js) the skimmer the ball flies later in the run comes up from behind as the ball
 * reaches a mark, crosses the sky slowly enough to be looked at (it lingers mid-view and rocks its wings at the ball) and climbs
 * away. One with `chase` comes in on the tail of the airship's drop instead, guns flashing: the two are at war. Never with the
 * stage's fly-by; a drawing with a clock, nothing to touch.
 */
export const ESCORT = { cross: 5.2, y: 0.26, w: 150, chaseGap: 330, late: 900, far: 1600 };
/** A taunting bird holds the sky for this part of its crossing: after it (the mock said, the bird on its way out) a drop may
 *  come. Held for the whole crossing, a ball that ran on lost the drop behind it (bot playtest, 12 Dec 2026: 6 of 7 runs). */
export const TAUNT_CLEAR = 0.6;
const DROP_ORDER = ['float', 'patrol', 'jelly', 'snail', 'carrier'];
/** The drop: the ship sets off when the ball is this far before the spot (so it lands ahead, in view)... */
export const DROP_AT = { from: 620, to: 140, fall: 560 };

/**
 * Where the ship drops on a stage (none on a boss stage, the airship stage, or Spark, which has its own beat): up to two places,
 * near 35 % and 70 % of the stage (one near the middle on a short stage), each on a solid floor at least 360 wide with nothing
 * over it for 700 units, at least 300 from the stage's own foes and 200 from its hazards, doors, beacons and exit, 900 past the
 * start, and 1400 apart. Each place carries the kind it drops (varied by stage).
 */
export const dropSpots = (level) => {
  if (!level || level.boss || level.flight) return [];
  if (level.drops) return level.drops; // (a stage that places its own: Spark's mid-stage drone)
  if (level.id === 1) return [];
  const plats = level.platforms || [];
  const near = (x, list, d) => (list || []).some((o) => Math.abs((o.x + (o.w || 0) / 2) - x) < d + (o.w || 0) / 2);
  const ok = (x, p) => {
    if (x < 900 || x > level.w - 500) return false;
    if (plats.some((q) => q !== p && q.x < x + 80 && q.x + q.w > x - 80 && q.y + q.h <= p.y && q.y + q.h > p.y - 700)) return false;
    if ((level.enemies || []).some((e) => !e.bside && Math.abs(e.x - x) < 300)) return false;
    if (near(x, level.mechs, 300) || near(x, level.signs, 160)) return false; // (not onto a ride-in robot or a sign: Generator Yard's carrier landed on its robot)
    for (const k of ['zaps', 'traps', 'doors', 'grids', 'warps', 'breakables', 'switches', 'dashGaps', 'strikes', 'updrafts', 'nets']) if (near(x, level[k], 200)) return false;
    return !(level.exit && Math.abs(level.exit.x - x) < 400);
  };
  const floors = plats.filter((p) => !p.wall && p.h > 26 && !p.move && !p.crumble && !p.minVolt && !p.bside && !p.slick && !p.spring && p.w >= 360);
  // a stage with a `midDrop` (Gap Run): the ship drops that foe half way, and the prize later on
  const want = level.midDrop ? [0.5, 0.8] : level.w >= 3000 ? [0.35, 0.7] : [0.5];
  const out = [];
  let anywhere = null; // (the nearest legal place to the first target, however far: a stage keeps at least one drop)
  for (const f of want) {
    const tx = level.w * f;
    let best = null, bd = Infinity;
    for (const p of floors) {
      for (let x = p.x + 180; x <= p.x + p.w - 180; x += 40) {
        const d = Math.abs(x - tx);
        if (d < bd && ok(x, p) && out.every((o) => Math.abs(o.x - x) >= 1400)) { bd = d; best = { x, y: p.y, x1: p.x + 20, x2: p.x + p.w - 20 }; }
      }
    }
    if (best && bd < level.w * 0.2) out.push(best);
    anywhere ||= best;
  }
  if (!out.length && anywhere) out.push(anywhere);
  // a gentle stage (the first hour) drops the prize or the plain drone; the others go round all five
  const order = level.gentle ? ['carrier', 'float'] : DROP_ORDER;
  if (level.midDrop) return out.map((s) => ({ ...s, kind: Math.abs(s.x - level.w * 0.5) < Math.abs(s.x - level.w * 0.8) ? level.midDrop : 'carrier' }));
  return out.map((s, i) => ({ ...s, kind: order[((level.id | 0) * 2 + i) % order.length] }));
};

/**
 * THE OPENING DROP (0.8.6 fit test, report action 2: every stage should start with something happening within 2 s, and a small
 * reward at its spawn): on a gentle stage past Spark the airship crosses as the stage starts and drops its prize carrier on the
 * spawn floor, a short roll ahead. The spot: on the floor under the spawn, OPEN_DROP.ahead past it (kept OPEN_DROP.edge inside the
 * floor's ends), never nearer than OPEN_DROP.min, with open sky over it. Null where there is no such floor.
 */
export const OPEN_DROP = { ahead: 420, min: 250, max: 620, edge: 120, sky: 420, at: 0.3, cross: 2.2 };
export const openingDrop = (level) => {
  if (!level || !level.gentle || level.boss || level.flight || level.id === 1 || !level.spawn) return null;
  const { x: sx, y: sy } = level.spawn, plats = level.platforms || [];
  const solid = (p) => !p.move && !p.crumble && !p.minVolt && !p.bside && !p.spring;
  const floor = plats.filter((p) => solid(p) && !p.wall && p.x <= sx && p.x + p.w >= sx && p.y >= sy - 10).sort((a, b) => a.y - b.y)[0];
  if (!floor) return null;
  // the run of floor at that height, across pieces that touch (a passage's ground joins the stage's)
  let x0 = floor.x, x1 = floor.x + floor.w, grew = true;
  while (grew) {
    grew = false;
    for (const p of plats) {
      if (!solid(p) || p.wall || p.y !== floor.y) continue;
      if (p.x <= x1 + 1 && p.x + p.w > x1) { x1 = p.x + p.w; grew = true; }
      if (p.x + p.w >= x0 - 1 && p.x < x0) { x0 = p.x; grew = true; }
    }
  }
  // what stands on that floor, or hangs low over it (a step, a wall, a ceiling): the carrier keeps clear of it
  const over = plats.filter((q) => q.y + q.h <= floor.y + 1 && q.y + q.h > floor.y - OPEN_DROP.sky && q.x < x1 && q.x + q.w > x0);
  const free = (x) => x >= x0 + OPEN_DROP.edge && x <= x1 - OPEN_DROP.edge && !over.some((q) => q.x < x + 80 && q.x + q.w > x - 80);
  let x = null;
  for (let d = 0; d <= OPEN_DROP.max - OPEN_DROP.min; d += 20) {
    for (const c of [sx + OPEN_DROP.ahead + d, sx + OPEN_DROP.ahead - d]) if (x == null && c - sx >= OPEN_DROP.min && c - sx <= OPEN_DROP.max && free(c)) x = c;
    if (x != null) break;
  }
  if (x == null) return null;
  // its patrol: along the floor, short of anything standing on it either side, never back over the spawn
  let lo = Math.max(x0 + 20, sx + 120), hi = x1 - 20;
  for (const q of over) { if (q.x + q.w <= x) lo = Math.max(lo, q.x + q.w + 20); else if (q.x >= x) hi = Math.min(hi, q.x - 20); }
  return { x, y: floor.y, x1: lo, x2: hi, kind: 'carrier', opening: true };
};

/** Set the stage's hooks up (game.loadLevel). `seen` = the session's set of hooks already played. */
export const loadHooks = (g, levelId, seen) => {
  const w = g.world;
  w.hook = null; w.critter = null;
  const lv = w.level && w.level.id === levelId ? w.level : null;
  w.drops = dropSpots(lv).map((s) => ({ ...s, state: 'wait', ship: null, foe: null }));
  w.escorts = (lv?.escorts || []).filter((s) => !seen.has(`escort${levelId}:${s.x}`)).map((s) => ({ ...s, state: 'wait', ship: null }));
  const open = !seen.has(`open${levelId}`) && openingDrop(lv);
  if (open) { seen.add(`open${levelId}`); w.drops.unshift({ ...open, state: 'wait', ship: null, foe: null, t: 0 }); }
  w.snatch = null;
  if (levelId !== 1) return;
  if (!seen.has('ship')) w.hook = { state: 'wait', ship: null, drone: null };
  // the snatch: the big capsule where the first cable lets go is the bird's (the ball cannot take it, nor pull it in, until then)
  const cap = !seen.has('snatch') && w.capsules.find((c) => c.big && !c.taken && c.x < SPARK_RIDE.x1 && c.x > SPARK_RIDE.deck);
  if (cap) { cap.snatch = true; w.snatch = { t: 0, cap, cx: cap.x, cy: cap.y, got: false, laughed: false }; }
  if (!seen.has('critter')) {
    const p0 = CRITTER_PATH[0];
    w.critter = { i: 0, x: p0.x, y: p0.y, from: null, t: 0, caught: false, face: -1, gone: 0 };
  }
};

/** One fixed step of both hooks. */
export const stepHooks = (g, dt, seen) => {
  if (g.world.snatch) stepSnatch(g, dt, seen);
  stepShip(g, dt, seen);
  stepCritter(g, dt, seen);
  if (g.world.drops?.length) stepDrops(g, dt);
  if (g.world.escorts?.length) stepEscorts(g, dt, seen);
};

const stepSnatch = (g, dt, seen) => {
  const s = g.world.snatch, S = SNATCH;
  if (s.t === 0) { seen.add('snatch'); g.an?.hook('snatch'); g.audio.dash?.(); } // (the first step is the arrival: beginSpawn)
  s.t += dt;
  if (!s.got && s.t >= S.grab) {
    s.got = true; s.cap.snatch = false; s.cap.taken = true; s.cap.stolen = true;
    g.juice.wallSpark?.(s.cx, s.cy, 12); g.audio.capsule?.(true, 2);
  }
  if (!s.laughed && s.t >= S.laugh) { s.laughed = true; g.audio.laugh?.(); }
  if (s.t >= S.dur) g.world.snatch = null;
};

/** The hero's airship crosses (ESCORT): placed against the VIEW, so it crosses whatever the ball does meanwhile. */
const stepEscorts = (g, dt, seen) => {
  const w = g.world, p = g.player, v = g._view;
  if (!v) return;
  for (const s of w.escorts) {
    if (s.state === 'done') continue;
    if (s.state === 'wait') {
      if (!p.alive || g.flyby) continue;
      const lead = s.chase ? w.drops.find((d) => d.ship && d.foe && !d.opening) : null;
      if (s.chase && !lead && p.cx < s.x + ESCORT.late) continue; // (the drop was run past: it comes alone, a little later)
      // (a ball long past its place, the sky busy all the way — a speedrun: it stays away rather than cross over the gate's fight)
      if (!s.chase && p.cx > s.x + ESCORT.far) { s.state = 'done'; continue; }
      if (!lead && (p.cx < s.x || w.drops.some((d) => d.ship) || w.hook?.ship)) continue;
      s.state = 'cross'; s.lead = lead?.ship || null;
      s.ship = { x: v.camX - 220, y: v.camY + v.h * ESCORT.y, t: 0, tilt: 0, guns: !!lead };
      seen.add(`escort${w.level.id}:${s.x}`);
      g.an?.hook('escort'); g.audio.dash?.();
      continue;
    }
    const k = s.ship;
    k.t += dt;
    if (s.lead) { // on the airship's tail until it is out of the view, then on after it
      k.x = s.lead.x - ESCORT.chaseGap; k.y = s.lead.y + 34 + Math.sin(k.t * 3.1) * 14; k.tilt = Math.sin(k.t * 3.1 + 1.2) * 0.1;
      if (!w.drops.some((d) => d.ship === s.lead)) { s.lead = null; k.from = k.x - v.camX; k.t0 = k.t; }
    } else if (k.from != null) { // ...and out of the view on its own
      k.x = v.camX + k.from + (k.t - k.t0) * 620; k.tilt = -0.12;
      k.y -= 60 * dt;
    } else {
      // across the view: quick in, a slow middle (0.35–0.65 of the way) where it rocks its wings, quick out and up
      const u = Math.min(1, k.t / ESCORT.cross), e = u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u), f = 0.5 * u + 0.5 * e;
      const mid = Math.max(0, 1 - Math.abs(u - 0.5) / 0.22);
      k.x = v.camX - 220 + (v.w + 440) * f;
      k.y = v.camY + v.h * (ESCORT.y + 0.05 * mid - 0.2 * Math.max(0, u - 0.7));
      k.tilt = Math.sin(k.t * 9) * 0.2 * mid - 0.3 * Math.max(0, u - 0.7);
    }
    // (gone: out of the view on the right — or, on its own crossing, its time up: at the end of it the ship stands exactly on that line)
    if (k.x > v.camX + v.w + 220 || (!s.lead && k.from == null && k.t >= ESCORT.cross)) { s.ship = null; s.state = 'done'; }
  }
};

/** The other stages' drops: one ship in the sky at a time, never with the stage's own fly-by. */
const stepDrops = (g, dt) => {
  const w = g.world, p = g.player, v = g._view;
  const f = g.flyby;
  const busy = w.drops.some((d) => d.ship) || !!w.hook?.ship || (!!f && !(f.taunt && f.t > f.dur * TAUNT_CLEAR));
  for (const d of w.drops) {
    if (d.state === 'wait' && d.opening) { // (the opening drop goes on the clock, not on the ball's place: OPEN_DROP)
      d.t += dt;
      if (!v || !p.alive || d.t < OPEN_DROP.at) continue;
      if (p.cx > d.x - DROP_AT.to) { d.state = 'missed'; continue; }
      d.ship = { x: v.camX - 260, y: v.camY + v.h * 0.14, vx: (v.w + 520) / OPEN_DROP.cross, t: 0 };
      d.state = 'cross';
      g.an?.hook('opening');
      g.audio.strike?.(); g.juice.kick?.(3);
      continue;
    }
    if (d.state === 'wait') {
      if (!v || !p.alive) continue;
      if (p.cx > d.x - DROP_AT.to) { d.state = 'missed'; continue; } // run past it (a dash): no ship behind the ball
      if (busy || p.cx < d.x - DROP_AT.from) continue;
      d.ship = { x: v.camX - 260, y: v.camY + v.h * 0.14, vx: (v.w + 520) / HOOK.shipCross, t: 0 };
      d.state = 'cross';
      g.an?.hook('drop');
      g.audio.strike?.(); g.juice.kick?.(3);
      continue;
    }
    const s = d.ship;
    if (s) {
      s.x += s.vx * dt; s.t += dt;
      if (!d.foe && s.x >= d.x) d.foe = dropFoe(g, d, s);
      if (v && s.x > v.camX + v.w + 400) d.ship = null;
    }
    const e = d.foe;
    for (const q of d.pack || (e ? [e] : [])) {
      if (!q.drop) continue; // falling out of the sky, harmless, until it lands
      q.y = Math.min(q.drop.to, q.y + DROP_AT.fall * dt); q.baseY = q.y;
      if (q.y >= q.drop.to) { q.noContact = q.drop.nc; q.drop = null; g.juice.kick?.(2); g.audio.land?.(900); }
    }
    if (e && DROP_KINDS[d.kind].prize && !e.alive && !d.popped) { d.popped = true; popDrone(g, e); }
    if (e && !DROP_KINDS[d.kind].prize && !(d.pack || [e]).some((q) => q.alive) && !d.shot) { d.shot = true; g.an?.hook('dropshot'); } // (analytics: the dropped foe was shot down)
    if (d.state === 'cross' && !d.ship && d.foe && !(d.pack || [d.foe]).some((q) => q.drop)) d.state = 'done';
  }
};

/** The ship lets its foe go over the spot: it falls from the ship to its place over (or on) the floor. */
const dropFoe = (g, d, s) => {
  const w = g.world, k = DROP_KINDS[d.kind];
  const one = (dx, dv) => {
    const e = w._foe({ type: k.type, x: d.x + dx - 22, y: s.y + 40, hp: k.prize ? 12 : undefined, ...k.foe, x1: Math.max(d.x1, d.x - 170), x2: Math.min(d.x2, d.x + 170) });
    e.x = d.x + dx - e.w / 2; e.x1 = Math.max(d.x1, d.x - 170); e.x2 = Math.min(d.x2 - e.w, d.x + 170);
    e.drop = { to: d.y - e.h - k.hover - dv, nc: e.noContact }; e.noContact = true; e.dropped = true; // (dv: a pack hangs at two heights)
    if (k.prize) { e.carrier = true; e.drop.nc = true; } // a prize, not a threat: it never bumps the ball
    w.enemies.push(e);
    return e;
  };
  if (k.pack) d.pack = k.pack.map(([dx, dv]) => one(dx, dv));
  g.audio.dash?.();
  return k.pack ? d.pack[0] : one(0, 0);
};

const stepShip = (g, dt, seen) => {
  const w = g.world, h = w.hook, p = g.player, v = g._view;
  if (!h || h.state === 'done') return;
  if (h.state === 'wait') {
    if (!v || !p.alive || p.cx < HOOK.shipAt || g.flyby) return; // (never in the same sky as the stage's own fly-by)
    seen.add('ship');
    const speed = (v.w + 520) / HOOK.shipCross;
    // the drone settles a little ahead of the ball, well inside the view (clear of a phone's action buttons at its right edge),
    // on the run-in past the lookout and its dip (never over the steps: the drone hovers at floor height)
    const dropX = Math.max(SO + 20, Math.min(SO + 70, Math.max(v.camX + v.w * 0.56, p.cx + 160)));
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
