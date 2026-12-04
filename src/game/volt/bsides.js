// bsides.js — the B-SIDE rooms (Celeste's B-sides, golden strawberries). Every tower hides a door at its summit; behind it is a short,
// dense room of its own: a puzzle, not a remix. Clear it WITHOUT A HIT and the golden core at its far end is yours (it unlocks the golden
// hero). A hit, or running out of Volt, sends you back to the door; the door is always open for another try, and the room is made again
// (foes, doors, switches, crumbled slabs). Nothing of the stage is replaced: the room is APPENDED to the right of the stage's last wall
// (the level gets wider), and the only thing added to the stage is the door and the ledge it stands on, in the tower's summit (towers.js).
//
// Eight rooms, one for each summit, each its own idea (the stage id they hang off in brackets):
//   (1) SWITCHYARD     shoot a switch from a ledge, walk through its door, dash a phase wall, cross crumbling slabs, ride a lift
//   (2) CONDUCTOR'S RUN  timed lifts over a spiked pit: wait on the islands, step on the swing
//   (4) SPARK GARDEN   a pit crossed on crystals alone (each refills the jump and the dash), a shutter over the middle one
//   (5) THE LOCKSMITH  three switches, one door: a crumbling stair, a crystal hop over spikes, a pocket behind a phase wall
//   (7) WIND TUNNEL    storm columns to ride between spiked ledges, then a spring
//   (8) CRUMBLE CATHEDRAL  a shaft of crumbling stairs, a crumbling bridge, a crystal pair
//   (10) BURST VAULTS  two walled cavities whose switches only a discharge reaches, two doors, a crystal pit between
//   (11) FINAL EXAM    all of it in a row
// tests/volt/bsideRooms.test.ts proves each one can be finished (and cannot without its switches) with the real movement.
const PIT = 120;          // a pit's depth: a miss is a climb back, and with the no-hit rule only the time is lost

/** Which room, by the stage id its tower stands in. */
export const BSIDE_OF = { 1: ['switchyard', 1], 2: ['conductor', 1], 4: ['garden', 1], 5: ['locksmith', 1], 7: ['wind', 1], 8: ['cathedral', 1], 10: ['vaults', 1], 11: ['exam', 1] };

/** The kit a room is written with, in its own frame: u from the room's left, v above its floor. */
const kitOf = (level, x0, floorY, id) => {
  const add = (list, o) => { (level[list] || (level[list] = [])).push({ bside: id, ...o }); };
  const plat = (o) => add('platforms', { wall: false, bound: false, ...o });
  const X = (u) => x0 + u, Y = (v) => floorY - v;
  const k = {
    X, Y, add, plat,
    ground: (u, w, top = 0) => plat({ x: X(u), y: Y(top), w, h: Math.max(60, level.h - (floorY - top)) }),
    // (a stage shorter than its floor plus the pit's depth would give the pit's floor a negative height: it is always at least a slab thick)
    pit: (u, w, depth = PIT) => plat({ x: X(u), y: Y(-depth), w, h: Math.max(60, level.h - (floorY + depth)) }),
    slab: (u, top, w, h = 16, extra) => plat({ x: X(u), y: Y(top), w, h, ...extra }),
    wall: (u, v0, v1, w = 30) => plat({ x: X(u), y: Y(v1), w, h: v1 - v0, wall: true, slick: true }),
    trap: (u, top, w, h, period, phase) => add('traps', { x: X(u), y: Y(top), w, h, period, phase }),
    /** Spikes lying on the floor of a pit: a fall into it is a hit. */
    spikes: (u, w) => add('traps', { x: X(u), y: Y(-PIT + 14), w, h: 14, period: 0, phase: 0 }),
    capsule: (u, v, big = false) => add('capsules', { x: X(u), y: Y(v), big }),
    crystal: (u, v) => add('crystals', { x: X(u), y: Y(v) }),
    updraft: (u, v0, w, h) => add('updrafts', { x: X(u), y: Y(v0 + h), w, h }),
    enemy: (e, u, top) => add('enemies', { ...e, x: X(u), y: Y(top), ...(e.x1 != null ? { x1: X(e.x1), x2: X(e.x2) } : {}) }),
    /** A lift: rests at (u, v), rides to (u + du, v + dv) and back, `period` s per round trip, `phase` s ahead on the shared clock. */
    mover: (u, v, w, du, dv, period, phase = 0) => plat({ x: X(u), y: Y(v), w, h: 18, move: { x2: X(u + du), y2: Y(v + dv), period, phase } }),
    /** A slab that shakes when stood on, drops away, and comes back. */
    crumble: (u, v, w) => plat({ x: X(u), y: Y(v), w, h: 18, crumble: true }),
    spring: (u, v, w, vy = 1250) => plat({ x: X(u), y: Y(v + 6), w, h: 6, spring: vy }),
    /** A full-height door (shut until every switch that names it is on) and a switch that names it: any shot, or `burst` for a discharge. */
    door: (name, u, v0, h) => add('doors', { id: `${id}-${name}`, x: X(u), y: Y(v0 + h), w: 40, h, open: false }),
    sw: (name, u, v, extra = {}) => add('switches', { on: false, x: X(u), y: Y(v), door: `${id}-${name}`, ...extra }),
    /** A phase wall: any dash goes through it. */
    thin: (u, v0, v1, w = 26) => add('blockers', { x: X(u), y: Y(v1), w, h: v1 - v0 }),
    /** A walled cavity (floor `v0`, two walls, a lid) of w x h inside, with a burst switch in it: only a discharge reaches it. */
    vault: (u, w, h, switchU, switchV, name, v0 = 0) => {
      plat({ x: X(u), y: Y(v0 + h + 30), w: w + 60, h: 30 });
      plat({ x: X(u), y: Y(v0 + h), w: 30, h, wall: true });
      plat({ x: X(u + 30 + w), y: Y(v0 + h), w: 30, h, wall: true });
      k.sw(name, switchU, v0 + switchV, { burst: true });
      // the box the painted vault cell covers (render.js drawVaults): lid, walls and the cavity between them
      add('vaults', { x: X(u), y: Y(v0 + h + 30), w: w + 60, h: h + 30, door: `${id}-${name}` });
    }
  };
  return k;
};

/** SWITCHYARD: the first of them, and gentle: every lesson once. */
const switchyard = (k) => {
  k.ground(0, 420); k.capsule(150, 40);
  k.slab(60, 190, 120); k.sw('a', 170, 212);              // a ledge a double jump up; the switch on its end, shot from the ledge
  k.door('a', 420, 0, 460);                                // the door that switch opens
  k.ground(460, 420); k.capsule(560, 40);
  k.thin(640, 0, 330);                                     // a phase wall: dash through it
  k.pit(880, 480);
  k.crumble(930, 0, 120); k.crumble(1090, 0, 120); k.crumble(1250, 0, 100);
  k.ground(1360, 400); k.trap(1480, 14, 90, 14, 2.4, 0); k.capsule(1420, 40);
  k.pit(1760, 460);
  k.mover(1790, 0, 120, 0, 300, 4.4);                      // the lift to the last ledge
  k.slab(1960, 300, 220); k.slab(2240, 300, 300); k.capsule(2300, 350, true);
  return { w: 2560, core: { u: 2420, v: 340 }, enter: { u: 90 } };
};

/** CONDUCTOR'S RUN: lifts on a clock over a spiked pit; the islands are where to wait. */
const conductor = (k) => {
  k.ground(0, 300); k.capsule(120, 40);
  k.pit(300, 1900); k.spikes(300, 1900);
  k.mover(330, 0, 120, 300, 0, 3.8, 0);                    // across to the first island
  k.slab(760, 0, 170); k.capsule(830, 50);
  k.mover(960, 0, 110, 0, 220, 3.2, 1.0);                  // up
  k.slab(1120, 220, 140);
  k.mover(1290, 220, 110, 260, 0, 3.6, 2.0);               // across again, high
  k.slab(1650, 220, 140); k.capsule(1720, 270);
  k.mover(1830, 220, 110, 0, 170, 3.0, 0.5);               // and up
  k.slab(1990, 390, 150);
  k.crumble(2190, 390, 100);                               // the last gap crumbles under the feet
  k.slab(2340, 390, 300); k.capsule(2420, 440, true);
  return { w: 2660, core: { u: 2520, v: 430 }, enter: { u: 90 } };
};

/** SPARK GARDEN: no ground for 1700 units; every crystal gives the jump and the dash back, and regrows too slowly to use twice. */
const garden = (k) => {
  k.ground(0, 300); k.capsule(120, 40);
  k.pit(300, 1700); k.spikes(300, 1700);
  [[450, 130], [710, 170], [970, 120], [1230, 170], [1490, 130], [1750, 170]].forEach(([u, v]) => k.crystal(u, v));
  k.trap(930, 300, 100, 14, 2.4, 0);                       // a shutter over the middle crystal: do not jump too high
  k.slab(1900, 0, 220); k.capsule(1990, 50);
  k.crystal(2210, 110); k.crystal(2280, 200); k.crystal(2210, 290);   // the last climb: short hops
  k.slab(2340, 330, 260); k.capsule(2420, 380, true);
  return { w: 2620, core: { u: 2500, v: 370 }, enter: { u: 90 } };
};

/** THE LOCKSMITH: one door, three switches, found in any order: up a crumbling stair, over a crystal hop, into a pocket. */
const locksmith = (k) => {
  k.ground(0, 520); k.capsule(100, 40);
  k.crumble(110, 95, 100); k.crumble(250, 190, 100); k.crumble(390, 285, 100);   // the stair (it drops away behind you: you fall back to the hub)
  k.slab(530, 300, 150); k.sw('f', 660, 322);                                      // switch one, at the stair's end
  k.pit(520, 560); k.spikes(520, 560);
  k.crystal(720, 150); k.crystal(930, 170);                                         // the hop to the far side
  k.ground(1080, 800); k.trap(1240, 14, 140, 14, 0, 0); k.sw('f', 1420, 24);        // switch two, behind a strip of spikes
  k.thin(1500, 0, 300);                                                             // the pocket's phase wall
  k.slab(1560, 100, 130); k.sw('f', 1670, 122); k.capsule(1620, 150);               // switch three, inside it
  k.door('f', 1840, 0, 460);
  k.ground(1880, 440); k.capsule(1960, 40, true);
  return { w: 2320, core: { u: 2120, v: 50 }, enter: { u: 80 } };
};

/** WIND TUNNEL: ride the storm columns up to ledges under spike shutters, then a spring over the last gap. */
const wind = (k) => {
  k.ground(0, 300); k.capsule(120, 40);
  k.updraft(330, 0, 130, 470); k.trap(330, 450, 130, 14, 2.2, 0);
  k.slab(520, 400, 160);
  k.pit(300, 1100); k.spikes(300, 1100);
  k.updraft(860, 0, 130, 440); k.trap(860, 420, 130, 14, 2.2, 1.1);
  k.slab(1040, 380, 160); k.capsule(1100, 430);
  k.slab(1280, 380, 100);
  k.spring(1480, 0, 120, 1450);                            // a pad on the floor of the pit's far side
  k.ground(1400, 320);
  k.slab(1750, 560, 240); k.capsule(1830, 610, true);
  return { w: 2050, core: { u: 1900, v: 600 }, enter: { u: 90 }, height: 820 };
};

/** CRUMBLE CATHEDRAL: nothing stays under you: a stair, a bridge, a crystal pair. Keep moving. */
const cathedral = (k) => {
  k.ground(0, 260); k.capsule(110, 40);
  [[300, 90], [470, 180], [300, 270], [470, 360], [300, 450]].forEach(([u, v]) => k.crumble(u, v, 110));
  k.slab(600, 450, 130);                                    // a ledge to breathe on (it does not crumble)
  for (let i = 0; i < 6; i++) k.crumble(780 + i * 160, 450, 110);   // the bridge
  k.slab(1780, 450, 120); k.capsule(1830, 500);
  k.crystal(2000, 545); k.crystal(2090, 650);
  k.slab(2160, 760, 280); k.capsule(2240, 810, true);   // 310 above the bridge: past a double jump, so the crystals are the way
  return { w: 2480, core: { u: 2330, v: 800 }, enter: { u: 90 }, height: 980 };
};

/** BURST VAULTS: two switches walled in on all sides: a discharge reaches them. Two doors, a crystal pit between. */
const vaults = (k) => {
  k.ground(0, 400); k.capsule(120, 40);
  k.vault(440, 130, 110, 500, 50, 'a');                    // vault one on the ground
  k.door('a', 760, 0, 520);
  k.ground(400, 640); k.capsule(880, 40);
  k.pit(1040, 900); k.spikes(1040, 900);
  k.crystal(1230, 140); k.crystal(1470, 175); k.crystal(1710, 140);
  k.ground(1940, 600); k.trap(2020, 14, 90, 14, 2.4, 1.2);
  k.vault(2060, 130, 110, 2120, 50, 'b');                  // vault two
  k.door('b', 2380, 0, 520);
  k.ground(2420, 420); k.capsule(2510, 40, true);
  return { w: 2840, core: { u: 2660, v: 50 }, enter: { u: 90 } };
};

/** FINAL EXAM: a switch and its door, a crystal pit, a phase wall, a crumbling climb, a lift, the last gap. */
const exam = (k) => {
  k.ground(0, 380); k.capsule(120, 40);
  k.slab(70, 195, 110); k.sw('a', 170, 217);
  k.door('a', 380, 0, 480);
  k.ground(420, 300);
  k.pit(720, 760); k.spikes(720, 760);
  [[860, 140], [1090, 175], [1320, 135]].forEach(([u, v]) => k.crystal(u, v));
  k.trap(1060, 290, 100, 14, 2.2, 0);
  k.ground(1480, 360); k.thin(1560, 0, 330); k.capsule(1700, 40);
  k.crumble(1900, 100, 100); k.crumble(2040, 200, 100); k.crumble(2180, 300, 100); k.crumble(2320, 400, 100);
  k.pit(1840, 640);
  k.mover(2480, 400, 110, 260, 0, 3.4, 0.5);
  k.slab(2820, 400, 140); k.capsule(2870, 450);
  k.crystal(3030, 480); k.crystal(3110, 560);
  k.slab(3180, 600, 280); k.capsule(3260, 650, true);
  return { w: 3500, core: { u: 3340, v: 640 }, enter: { u: 90 }, height: 820 };
};

const BUILDERS = { switchyard, conductor, garden, locksmith, wind, cathedral, vaults, exam };

/**
 * Append the B-side room(s) of `level` (one per summit door) to its right. Call after every cut: it only extends the level.
 * Adds `level.bsides` [{ id, x0, x1, enter: {x, y}, core: {x, y}, kind, n }], `level.cores` [{ id, x, y }], and points each warp at it.
 */
export const addBSides = (level) => {
  const doors = level.warps || [];
  const tower = (level.towers || [])[0];
  if (!doors.length || !tower) return level;
  const key = level.bsideKey ?? level.id; // the generator yard (id 15) keeps the old stage 1's room and core ids
  const [kind, n] = BSIDE_OF[key] || ['needle', 1];
  const floorY = tower.floorY;
  const x0 = level.w + 60;
  const id = `bside-${key}`;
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
  (level.bsides || (level.bsides = [])).push({ id, kind, n, x0, x1, enter: { x: x0 + 40 + r.enter.u, y: floorY - 42 }, back: { x: x0 + 40 + 8, y: floorY, w: 44, h: 72 }, core: { x: x0 + 40 + r.core.u, y: floorY - r.core.v }, door: doors[0].id });
  (level.cores || (level.cores = [])).push({ id: `core-${key}`, stage: key, bside: id, x: x0 + 40 + r.core.u, y: floorY - r.core.v });
  doors[0].to = id;
  level.w = x1;
  return level;
};
