// bsides.js — the B-SIDE rooms (Celeste's B-sides, golden strawberries). Every tower hides a door at its summit; behind it is a short,
// dense remix room built from the mechanics of that stretch of the game. Clear it WITHOUT A HIT and the golden core at its far
// end is yours (it unlocks the golden hero). A hit, or running out of Volt, sends you back to the door; the door is always open
// for another try. Nothing of the stage is replaced: the room is APPENDED to the right of the stage's last wall (the level gets
// wider), and the only thing added to the stage is the door and the ledge it stands on, in the tower's summit (towers.js).
//
// The rooms, from the stage they hang off (A: dash and spikes, B: crystals, C: guns), each harder than the one before it:
import { ROOMS } from './towers.js';

const W_B = 700;          // inner width of a crystal room (the tower rooms are 600: the room is cut from the same kit)
const PIT = 120;          // a pit's depth: a miss is a climb back, and with the no-hit rule only the time is lost

/** Which room and how hard, by the stage id its tower stands in. */
export const BSIDE_OF = { 1: ['needle', 1], 2: ['crystal', 1], 4: ['gallery', 1], 5: ['needle', 2], 7: ['crystal', 2], 8: ['gallery', 2], 10: ['needle', 3], 11: ['crystal', 3] };

/** The kit a room is written with, in its own frame: u from the room's left, v above its floor. */
const kitOf = (level, x0, floorY, id) => {
  const add = (list, o) => { (level[list] || (level[list] = [])).push({ bside: id, ...o }); };
  const plat = (o) => add('platforms', { wall: false, bound: false, ...o });
  const X = (u, w = 0) => x0 + u + w * 0, Y = (v) => floorY - v;
  return {
    X, Y, add, plat,
    ground: (u, w, top = 0) => plat({ x: X(u), y: Y(top), w, h: level.h - (floorY - top) }),
    pit: (u, w, depth = PIT) => plat({ x: X(u), y: Y(-depth), w, h: level.h - (floorY + depth) }),
    wall: (u, v0, v1, w = 30) => plat({ x: X(u), y: Y(v1), w, h: v1 - v0, wall: true, slick: true }), // (slick, like the tower walls: nothing to cling to)
    // the tower kit's names, so the crystal rooms of towers.js can be built here unchanged
    slab: (u, top, w, h = 16, extra) => plat({ x: X(u), y: Y(top), w, h, ...extra }),
    trap: (u, top, w, h, period, phase) => add('traps', { x: X(u), y: Y(top), w, h, period, phase }),
    capsule: (u, v, big = false) => add('capsules', { x: X(u), y: Y(v), big }),
    crystal: (u, v) => add('crystals', { x: X(u), y: Y(v) }),
    updraft: (u, v0, w, h) => add('updrafts', { x: X(u), y: Y(v0 + h), w, h }),
    enemy: (e, u, top) => add('enemies', { ...e, x: X(u), y: Y(top), ...(e.x1 != null ? { x1: X(e.x1), x2: X(e.x2) } : {}) }),
    beacon: () => {}, tank: () => {}, switch: () => {}, door: () => {}, box: () => {}, thinWall: () => {}, mover: () => {}
  };
};

/** NEEDLE RUN: pits wider than the jumps carry (the dash closes them), spike shutters on the islands, a drone late on. */
const needle = (k, n) => {
  let u = 0;
  k.ground(u, 360); k.capsule(160, 40); u += 360;
  const gaps = [520, 500, 540].slice(0, 1 + n);
  gaps.forEach((g, i) => {
    k.pit(u, g);
    u += g;
    k.ground(u, 300 + 40 * (2 - i)); // an island
    k.trap(u + 70, 14, 90, 14, 2.4 - 0.3 * n * 0.5, i * 1.1); // a shutter across it: time the landing
    k.capsule(u + 250, 40, i === 1);
    u += 300 + 40 * (2 - i);
  });
  if (n >= 3) k.enemy({ type: 'float', x1: u - 480, x2: u - 60 }, u - 400, 230);
  k.ground(u, 200);
  return { w: u + 200, core: { u: u + 110, v: 50 }, enter: { u: 90 } };
};

/** SPARK TOWER: the crystal rooms of the spires (towers.js) with a spiked floor, the climb is the room. */
const crystal = (k, n) => {
  const room = ROOMS[['sparkLadder', 'sparkNeedles', 'sparkLong'][n - 1]];
  k.wall(-30, 0, room.h + 120, 30);
  k.wall(W_B, 0, room.h + 120, 30);
  k.ground(-30, W_B + 60);
  room.build(k, `b${n}`);
  // the floor of the room is the way in only: a fall is a hit, the spikes lie wherever the room has none
  if (n === 1) { /* its own spiked floor is built by the room */ }
  const top = { 1: 660, 2: 860, 3: 800 }[n];
  return { w: W_B + 60, core: { u: 75, v: top + 50 }, enter: { u: 560 }, height: room.h + 140 };
};

/** GUN GALLERY: armored turrets down a long corridor, cover to dash between, spike shutters in the gaps. */
const gallery = (k, n) => {
  const count = 3 + n;
  k.ground(0, 380); k.capsule(200, 40, true);
  let u = 380;
  for (let i = 0; i < count; i++) {
    k.ground(u, 420);
    k.enemy({ type: 'shooter', hp: 900, w: 50, h: 64, fireMul: 0.8 - 0.1 * n }, u + 300, 64);
    k.slab(u + 100, 150, 120); // cover: a low roof to duck under, the shots pass over it
    if (i % 2) k.trap(u + 40, 14, 80, 14, 2.2, i * 0.7);
    if (i === 1) k.capsule(u + 160, 190);
    u += 420;
  }
  k.ground(u, 200);
  return { w: u + 200, core: { u: u + 110, v: 50 }, enter: { u: 90 } };
};

const BUILDERS = { needle, crystal, gallery };

/**
 * Append the B-side room(s) of `level` (one per summit door) to its right. Call after every cut: it only extends the level.
 * Adds `level.bsides` [{ id, x0, x1, enter: {x, y}, core: {x, y}, kind, n }], `level.cores` [{ id, x, y }], and points each warp at it.
 */
export const addBSides = (level) => {
  const doors = level.warps || [];
  const tower = (level.towers || [])[0];
  if (!doors.length || !tower) return level;
  const [kind, n] = BSIDE_OF[level.id] || ['needle', 1];
  const floorY = tower.floorY;
  const x0 = level.w + 60;
  const id = `bside-${level.id}`;
  const k = kitOf(level, x0 + 40, floorY, id);
  const r = BUILDERS[kind](k, n);
  const x1 = x0 + 40 + r.w + 60;
  // the walls of the chamber: left (against the stage's last wall) and right
  k.plat({ x: x0, y: floorY - 1400, w: 40, h: 1400 + (level.h - floorY), wall: true, bound: true });
  k.plat({ x: x1 - 40, y: floorY - 1400, w: 40, h: 1400 + (level.h - floorY), wall: true, bound: true });
  const top = floorY - (r.height || 760) - 120;
  level.top = Math.min(level.top || 0, top);
  // the stage's walls that were built up to the old ceiling (y = 0: the plug wall of stage 1, the bounds) now reach the new one,
  // or a climb above them walks over the wall that is meant to seal the corridor (and the gate guardian behind it)
  for (const list of ['platforms', 'blockers', 'doors', 'breakables']) for (const o of level[list] || []) {
    if (o.y === 0 && !o.bside && o.h > 0 && !o.move && level.top < 0) { o.h += -level.top; o.y = level.top; }
  }
  (level.bsides || (level.bsides = [])).push({ id, kind, n, x0, x1, enter: { x: x0 + 40 + r.enter.u, y: floorY - 42 }, core: { x: x0 + 40 + r.core.u, y: floorY - r.core.v }, door: doors[0].id });
  (level.cores || (level.cores = [])).push({ id: `core-${level.id}`, stage: level.id, bside: id, x: x0 + 40 + r.core.u, y: floorY - r.core.v });
  doors[0].to = id;
  level.w = x1;
  return level;
};
