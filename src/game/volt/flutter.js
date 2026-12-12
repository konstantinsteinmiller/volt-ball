// flutter.js — THE STORM FLUTTER AT GAP RUN'S GATE (0.9.0 report, action 5: the first peak of the run came at minute 12+, at the
// Gunner; owner, 8 Dec 2026: "the small boss at the end of gap run should only have 3 life points and rather easy to beat, he still
// has some abilities to make the fight interesting, but also offers some resting positions so the player can deliver fully charged
// shots more easily").
//
// The bird that taunts the hero on Spark comes down to fight at Gap Run's gate, where a shielded walker used to stand guard. It is
// a foe of the stage (type 'flutter', a guardian: the gate stays sealed while it fights), not a boss arena: the stage runs on round
// it, and a life lost comes back at the beacon before the yard with the bird's lost points still lost.
//
//   3 LIFE POINTS   a full charge takes one; smaller hits chip, and FLUTTER.chip of chip takes one (about four taps). After a point
//                   it is untouchable for a moment and takes to the air: one point per opening.
//   ITS MOVES       a fan of feathers at the ball (telegraphed: wings up, a glow), a dive along a lane drawn a beat ahead (jump or
//                   step out of it), and a lightning mark on the floor under the ball that strikes a beat later.
//   ITS RESTS       after every two moves it glides down to the far end of the yard from the ball and rests ON THE FLOOR, panting,
//                   harmless, at the ball's own height, long enough to charge a full shot from a standstill; the charged-shot icon
//                   hops over it. It comes down to rest earlier and stays down longer than it needs to: the fight is a lesson in
//                   the full charge (Gap Run's charge yard taught it a minute before), not a test.
//   TWO PHASES      on its last point it flies faster, dives twice, and rests a little less.
//   THE BAR         the fight feeds it (0.9.1 report, action D: empty-bar deaths on Gap Run went from 24 to 61 with the fight in):
//                   every landing to rest shakes a capsule loose that flies to the ball, and every point lost knocks out two
//                   (game.js _flutterEvents). Ammunition for the fight, not a reward.
//   BEATEN          it does not die (it is the stage-6 boss): it tumbles, sheds a shower of capsules, and flees off to the right.
//                   The gate opens.
//
// State and rules only; render.js drawFlutter draws it with the diver's rig. The engine hears about it through world.flutterEv.

import { clamp, lerp } from './core.js';

export const FLUTTER = {
  points: 3,
  chip: 75,                  // chip damage (a tap is 25) that takes a point without a full charge: three taps (the full charge is
                             // Generator Yard's lesson now, a stage later: firstHour.js)
  iframes: 0.9,              // after a point: untouchable
  w: 96, h: 76,
  sky: 330,                  // its hover height over the yard's floor
  wake: 140,                 // the ball this far into the yard wakes it
  hover: [1.7, 1.15],        // seconds between moves (phase 1, phase 2)
  rest: [4.2, 3.4],          // seconds on the floor (a full charge takes 2.5)
  glide: 0.9,                // the glide down to a rest
  featherTel: 0.6, feathers: [3, 5], featherSpeed: 320, featherDmg: 7,
  diveTel: 0.8, diveT: 0.95, diveDmg: 10, // (14 → 10, 0.9.1 report action D: 40 of 194 ended their session in its yard)
  strikeTel: 1.0, strikeDmg: 12, strikeR: 48,
  speed: [260, 360]          // how fast it closes on its hover spot
};
/** Its move order: ONE move and a rest to open with (the rest, and the icon over it, is the fight's lesson: it comes within a few
 *  seconds), then two moves and a rest. Phase 2 dives twice in a row. */
export const PLAN = [['feathers', 'rest', 'dive', 'feathers', 'rest', 'dive', 'strike', 'rest'], ['dive', 'dive', 'rest', 'feathers', 'strike', 'rest']];

/** Set a flutter foe up from its level definition (world._foe). `arena`: offsets from its own x (they move with the stage's cuts). */
export const initFlutter = (e, def) => {
  const a = def.arena || { from: -1000, to: 160, rests: [-920, 80] };
  e.w = FLUTTER.w; e.h = FLUTTER.h;
  e.floor = def.floor ?? 720;
  e.ax0 = def.x + a.from; e.ax1 = def.x + a.to;
  e.rests = a.rests.map((r) => def.x + r);
  e.points = FLUTTER.points; e.chip = 0; e.iframe = 0;
  e.state = 'wait'; e.stateT = 0; e.plan = 0; e.dir = -1;
  e.noContact = true; e.contact = FLUTTER.diveDmg;
  e.hp = e.maxHp = 1; // (its health is its points: world.damageEnemy routes every hit here)
  e.x = e.ax1 + 400; e.y = e.floor - FLUTTER.sky - 260; // off to the right, above the view: it swoops in
  e.strike = null; e.lane = null; e.restAt = null;
};

const phase = (e) => (e.points <= 1 ? 1 : 0);
/**
 * The dive's path at u (0..1) from its centre (x0, y0) along lane L: down to the floor where the lane meets it, up the far side to
 * `sky`. Its centre, { x, y }. The renderer draws the lane with the same function, so the warning is the path.
 */
export const divePoint = (x0, y0, L, sky, u) => {
  const a = u < 0.5 ? u / 0.5 : (u - 0.5) / 0.5;
  return u < 0.5 ? { x: lerp(x0, L.x, a), y: lerp(y0, L.y, a * a * (2 - a) * 0.5 + a * 0.5) } : { x: lerp(L.x, L.x1, a), y: lerp(L.y, sky, a * a) };
};
const skyY = (e) => e.floor - FLUTTER.sky - e.h / 2;
const go = (e, s, t = 0) => { e.state = s; e.stateT = t; e.t0 = t; };
const emit = (world, ev) => (world.flutterEv || (world.flutterEv = [])).push(ev);

/** A hit (world.damageEnemy routes here). Never kills: points come off, and the last one sends it away. Returns true if a point fell. */
export const flutterHit = (world, e, dmg, kind) => {
  e.hitFlash = 0.1;
  if (e.iframe > 0 || e.state === 'wait' || e.state === 'enter' || e.state === 'beaten' || e.state === 'flee') return false;
  e.hitTick = (e.hitTick | 0) + 1; e.lastDmg = 0;
  if (kind !== 'max') { e.chip += dmg; if (e.chip < FLUTTER.chip) return false; }
  e.chip = 0; e.points--; e.iframe = FLUTTER.iframes; e.hitFlash = 0.35;
  if (e.points <= 0) { e.guardian = false; go(e, 'beaten', 0.9); e.noContact = true; e.strike = null; e.lane = null; emit(world, { kind: 'won', x: e.x + e.w / 2, y: e.y + e.h / 2 }); return true; }
  emit(world, { kind: 'point', left: e.points, x: e.x + e.w / 2, y: e.y + e.h / 2 });
  // knocked into the air: a rest ends, a dive breaks off
  e.noContact = true; e.lane = null; e.restAt = null;
  go(e, 'hover', FLUTTER.hover[phase(e)] + 0.4);
  return true;
};

/** One step of its brain. */
export const updateFlutter = (world, e, dt, player) => {
  e.stateT -= dt; e.iframe = Math.max(0, e.iframe - dt);
  const cx = e.x + e.w / 2, ph = phase(e);
  const toward = (tx, ty, sp) => {
    const dx = tx - (e.x + e.w / 2), dy = ty - (e.y + e.h / 2), d = Math.hypot(dx, dy);
    if (d < 1) return true;
    const s = Math.min(d, sp * dt);
    e.x += (dx / d) * s; e.y += (dy / d) * s;
    return d < 6;
  };
  if (e.strike) { // the floor mark: it strikes once its clock runs out, and the flash lingers a moment
    e.strike.t -= dt;
    if (e.strike.t <= 0 && !e.strike.hit) {
      e.strike.hit = true;
      if (player?.alive && Math.abs(player.cx - e.strike.x) < FLUTTER.strikeR + player.w / 2 && player.cy > e.floor - 170) emit(world, { kind: 'strike', dmg: FLUTTER.strikeDmg });
      emit(world, { kind: 'bolt', x: e.strike.x });
    }
    if (e.strike.t < -0.3) e.strike = null;
  }
  switch (e.state) {
    case 'wait':
      if (player?.alive && player.cx > e.ax0 + FLUTTER.wake) { go(e, 'enter', 1.3); emit(world, { kind: 'enter' }); }
      return;
    case 'enter':
      toward(lerp(e.ax0, e.ax1, 0.7), skyY(e), 620);
      e.dir = -1;
      if (e.stateT <= 0) go(e, 'hover', 1.0);
      return;
    case 'hover': {
      // over the yard, a little to the side of the ball (never straight over it: the feathers and the dive come at an angle)
      const side = player && player.cx > lerp(e.ax0, e.ax1, 0.5) ? -1 : 1;
      const tx = clamp((player?.cx ?? cx) + side * 230, e.ax0 + 60, e.ax1 - 60);
      toward(tx, skyY(e) + Math.sin(world.time * 2.4) * 22, FLUTTER.speed[ph]);
      if (player) e.dir = player.cx < cx ? -1 : 1;
      if (e.stateT <= 0) {
        const plan = PLAN[ph]; let move = plan[e.plan % plan.length]; e.plan++;
        // the first round is gentler (0.9.1 report, action D): no lightning strike before its first point is lost
        if (move === 'strike' && e.points >= FLUTTER.points) move = 'feathers';
        if (move === 'feathers') go(e, 'feathers', FLUTTER.featherTel);
        else if (move === 'dive') {
          // the lane is drawn NOW, through where the ball stands now: moving off it is the dodge
          const tx = clamp(player?.cx ?? cx, e.ax0 + 40, e.ax1 - 40);
          e.lane = { x0: cx, y0: e.y + e.h / 2, x: tx, y: e.floor - e.h / 2 - 4, x1: clamp(tx + (tx - cx) * 0.9, e.ax0, e.ax1) };
          go(e, 'diveTel', FLUTTER.diveTel);
        } else if (move === 'strike') { e.strike = { x: clamp(player?.cx ?? cx, e.ax0, e.ax1), t: FLUTTER.strikeTel, T: FLUTTER.strikeTel, hit: false }; go(e, 'cast', 0.5); }
        else {
          // a rest: the end of the yard farther from the ball, on the floor
          const far = player ? e.rests.reduce((a, b) => (Math.abs(b - player.cx) > Math.abs(a - player.cx) ? b : a)) : e.rests[0];
          e.restAt = far; go(e, 'glide', FLUTTER.glide); emit(world, { kind: 'glide' });
        }
      }
      return;
    }
    case 'feathers':
      if (player) e.dir = player.cx < cx ? -1 : 1;
      if (e.stateT <= 0) {
        const n = FLUTTER.feathers[ph], ox = cx, oy = e.y + e.h * 0.6;
        const base = player ? Math.atan2(player.cy - oy, player.cx - ox) : Math.PI / 2;
        for (let i = 0; i < n; i++) {
          const a = base + (i - (n - 1) / 2) * 0.2;
          world.projectiles.push({ x: ox, y: oy, vx: Math.cos(a) * FLUTTER.featherSpeed, vy: Math.sin(a) * FLUTTER.featherSpeed, r: 8, dmg: FLUTTER.featherDmg, from: 'enemy', skin: 'feather', life: 4, alive: true });
        }
        emit(world, { kind: 'feathers' });
        go(e, 'hover', FLUTTER.hover[ph]);
      }
      return;
    case 'diveTel':
      e.dir = e.lane.x < cx ? -1 : 1;
      e.y -= 40 * dt; // it rears up
      if (e.stateT <= 0) { go(e, 'dive', FLUTTER.diveT); e.noContact = false; e.diveFrom = { x: e.x, y: e.y }; emit(world, { kind: 'dive' }); }
      return;
    case 'dive': {
      // down the lane to the floor and up the far side: a swoop on a curve, its lowest point where the lane met the floor
      const L = e.lane, u = clamp(1 - e.stateT / FLUTTER.diveT, 0, 1);
      const { x, y } = divePoint(e.diveFrom.x + e.w / 2, e.diveFrom.y + e.h / 2, L, skyY(e), u);
      e.x = x - e.w / 2; e.y = y - e.h / 2; e.dir = L.x1 >= L.x ? 1 : -1;
      if (e.stateT <= 0) {
        e.noContact = true; e.lane = null;
        // phase 2: a second dive straight after the first, at the ball again
        if (ph === 1 && !e.second) { e.second = true; go(e, 'hover', 0.25); e.plan--; } else { e.second = false; go(e, 'hover', FLUTTER.hover[ph]); }
      }
      return;
    }
    case 'cast':
      if (e.stateT <= 0) go(e, 'hover', FLUTTER.hover[ph]);
      return;
    case 'glide':
      e.dir = player && player.cx < cx ? -1 : 1;
      if (toward(e.restAt, e.floor - e.h / 2, Math.max(260, Math.hypot(e.restAt - cx, e.floor - (e.y + e.h / 2)) / Math.max(0.2, e.stateT))) || e.stateT <= -0.6) {
        e.x = e.restAt - e.w / 2; e.y = e.floor - e.h;
        go(e, 'rest', FLUTTER.rest[ph]); emit(world, { kind: 'rest', x: e.restAt, y: e.floor - e.h });
      }
      return;
    case 'rest':
      if (player) e.dir = player.cx < cx ? -1 : 1;
      e.y = e.floor - e.h;
      if (e.stateT <= 0) { e.restAt = null; go(e, 'hover', FLUTTER.hover[ph]); }
      return;
    case 'beaten': // it tumbles to the floor...
      e.y = Math.min(e.floor - e.h, e.y + 520 * dt);
      if (e.stateT <= 0) go(e, 'flee', 1.6);
      return;
    case 'flee': // ...and makes off over the gate, up and to the right
      e.x += 640 * dt; e.y -= 380 * dt; e.dir = 1;
      if (e.stateT <= 0) { e.alive = false; e._fx = true; } // (gone, not killed: no death burst)
      return;
  }
};

/** Where the charged-shot icon hops while the bird rests (null otherwise): over its head. */
export const flutterHint = (e) => (e.alive && (e.state === 'rest' || e.state === 'glide') ? { x: (e.restAt ?? e.x + e.w / 2), y: e.floor - e.h - 92 } : null);
/** The sky line its dives climb back to (for the renderer's lane). */
export const flutterSky = (e) => skyY(e);
