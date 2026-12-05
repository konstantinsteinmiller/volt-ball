// towers.js — the climbs. A tower is cut INTO a stage: the stage is split open at `atX`, everything past it moves right, and an
// enclosed stack of rooms goes up above the old ceiling (the level gets a negative `top`). You walk in through a doorway on the
// ground, climb room by room (each one has its own problem), step over the far wall at the summit and drop down the chute back
// to the route. The outer walls are SLICK (no clinging), so no room can be skipped from outside or in.
//
// Rooms are written once, "enter through the floor on the RIGHT, leave through the ceiling on the LEFT", in their own frame:
// u = 0..ROOM_W from the left inner wall, v = height above the room's floor. Every other room is mirrored, so the climb
// zig-zags by itself.

export const TOWER_W = 960;   // the whole cut: doorway lane 120 · wall 40 · rooms 600 · wall 40 · chute 160
export const ROOM_W = 600;
const IN = 160;               // where the rooms start, from atX
const HOLE = 140;             // the hatch in a ceiling
const SLAB = 24;
/**
 * A tower's WAY ROUND (owner, 5 Dec 2026: "make the tower climb optional, with an escape route one jump reaches, so a player who
 * struggles in the climb can go on with the level"): an opening through the first room's far side — the chimney's panel and the
 * tower's far wall — from this sill to this lintel above the ground. One jump (149) clears the sill; it lets out into the chute.
 */
export const BYPASS = [60, 160];

/**
 * The room kit. Each gets `k`, the builder for its own frame, and returns nothing; `h` is its height. `mid` rooms get a ceiling
 * with the exit hatch from the builder itself.
 */
export const ROOMS = {
  // WALL KICK: a narrow shaft between a panel and a pillar; walk under the pillar, kick up
  chimney: { h: 380, build: (k) => {
    if (k.bypass) { k.wall(0, 0, BYPASS[0], 18); k.wall(0, BYPASS[1], 380, 18); } // (the way round goes through this panel)
    else k.wall(0, 0, 380, 18);
    k.wall(HOLE, 100, 380, 24);
    k.capsule(79, 220, true); // a BIG one: every climb opens here, and a first climb ran dry in it (playtest-flaws)
  } },
  // THE GAUNTLET: a zig-zag of ledges under a turret, with a spike strip that comes and goes
  gauntlet: { h: 400, build: (k) => {
    // (3 Dec 2026, the owner: the last ledge sat 300 up, 34 under the head-room the ceiling leaves (376 − the ball's 42), so
    // the hop to it from the middle ledge hit the next floor's slab and dropped the ball, "too hard for no reason". Both upper
    // ledges now sit ~100 under it: the hop is a plain one, and the way out through the hatch is the room's only real jump.)
    k.slab(300, 130, 130);
    k.slab(160, 230, 130);
    k.slab(10, 240, 100);
    k.slab(540, 200, 60);
    k.enemy({ type: 'shooter', hp: 600, w: 50, h: 64 }, 545, 264);
    k.trap(345, 144, 50, 14, 2.0, 0.4);
    k.capsule(225, 285);
  } },
  // THE HATCH: foes on the floor, a beacon, and a shut hatch whose switch sits in a sealed box: only the burst reaches it
  hatch: { h: 380, build: (k, id) => {
    k.beacon(430);
    k.slab(330, 130, 130);
    k.slab(20, 270, 90);
    k.box(524, 190, 76, 80);
    k.door(`${id}-a`, 0, 380, HOLE, SLAB);
    k.switch({ door: `${id}-a`, burst: true }, 566, 230);
    k.enemy({ type: 'patrol', x1: 150, x2: 300 }, 220, 40);
    k.enemy({ type: 'shielded', x1: 120, x2: 300 }, 200, 170);
  } },
  // THE LIFT: power it from the floor switch, ride it up past a drone
  lift: { h: 440, build: (k, id) => {
    k.switch({ power: `${id}-lift` }, 60, 40);
    k.mover(230, 24, 100, { top2: 320, period: 3.6, power: `${id}-lift` });
    k.slab(20, 340, 90);
    k.enemy({ type: 'float', x1: 100, x2: 440 }, 380, 250);
    k.capsule(280, 380);
  } },
  // CRUMBLE: slabs that will not wait, a drone in the way
  crumble: { h: 440, build: (k) => {
    k.slab(330, 130, 110, 20, { crumble: true });
    k.slab(180, 250, 110, 20, { crumble: true });
    k.slab(20, 340, 90);
    k.enemy({ type: 'float', x1: 80, x2: 460 }, 300, 190);
    k.capsule(235, 300);
  } },
  // TWO LOCKS: one switch in a sealed box (burst), one a bare contact high on the far wall that ONLY a shot reaches
  // (cling to the climbing panel and fire back across the room)
  locks: { h: 420, build: (k, id) => {
    k.wall(582, 60, 300, 18);
    k.slab(240, 140, 120);
    k.slab(20, 300, 90);
    k.box(0, 60, 76, 80, 'right');
    k.door(`${id}-b`, 0, 420, HOLE, SLAB);
    k.switch({ door: `${id}-b`, burst: true }, 34, 100);
    k.switch({ door: `${id}-b`, shotOnly: true }, 16, 230);
    k.enemy({ type: 'shooter', hp: 900, w: 50, h: 64 }, 420, 64);
    k.capsule(300, 200, true);
  } },
  // THE THIN WALL: it splits the room floor to ceiling; any dash goes through it, into a charger's lane
  thin: { h: 360, build: (k) => {
    k.thinWall(262, 0, 360 - SLAB);
    k.slab(140, 130, 100);
    k.slab(20, 250, 90);
    k.enemy({ type: 'charger', x1: 20, x2: 220 }, 120, 40);
    k.capsule(420, 120);
  } },
  // STORM WIND: cross a spiked floor into the wind column and steer past the drones on the way up
  wind: { h: 480, build: (k) => {
    k.trap(260, 14, 90, 14, 1.8, 0);
    k.updraft(16, 0, 110, 520);
    k.slab(300, 250, 90);
    k.enemy({ type: 'float', x1: 30, x2: 300 }, 180, 300);
    k.enemy({ type: 'float', x1: 40, x2: 280 }, 120, 180);
    k.capsule(345, 290, true);
  } },
  // ── spark crystals (hazards.js): no panel to kick off in these, and the ledges are further apart than a double jump ──
  // EASE (owner, 2026-12-01: "almost nobody will solve it"): a jump rises 149, a crystal catches within ~45 of its centre, so a crystal 110 above
  // the last asked for the apex of every jump and a 130-190 sideways swing on top. Every step is now at most ~90 up and ~90 sideways, with
  // an extra crystal where the old one was far: a late or early jump still catches the next one (tests/volt/crystalEase.test.ts holds the rule).
  // FIRST SPARK (teach): nothing hurts. One crystal turns the double jump into the ledge above
  sparkTeach: { h: 620, build: (k) => {
    k.trap(0, 14, 360, 14, 0, 0);
    k.crystal(320, 235);
    k.slab(60, 470, 170);
    k.slab(20, 520, 90);
    k.capsule(145, 560);
  } },
  // LADDER (develop): the same, four in a row over a spiked floor
  sparkLadder: { h: 760, build: (k) => {
    k.trap(0, 14, 360, 14, 0, 0);
    k.crystal(300, 205);
    k.crystal(235, 295);
    k.crystal(300, 385);
    k.crystal(235, 475);
    k.crystal(170, 565);
    k.slab(20, 660, 110);
    k.capsule(260, 690);
  } },
  // UPDRAFT AND SPARK (twist): ride the wind column up, then leave it for the chain
  sparkWind: { h: 880, build: (k) => {
    k.trap(0, 14, 170, 14, 0, 0);
    k.updraft(190, 0, 120, 320);
    k.crystal(130, 520);
    k.crystal(215, 590);
    k.crystal(290, 660);
    k.crystal(210, 725);
    k.slab(20, 780, 110);
    k.crystal(420, 520);
    k.capsule(540, 520, true);
  } },
  // NEEDLES (test): wide steps, a dash between them, and spike shutters that open and close
  sparkNeedles: { h: 960, build: (k) => {
    k.trap(0, 14, 400, 14, 0, 0);
    k.crystal(300, 215);
    k.crystal(230, 300);
    k.crystal(160, 385);
    k.trap(200, 470, 120, 14, 2.4, 0);
    k.crystal(95, 470);
    k.crystal(185, 555);
    k.crystal(275, 635);
    k.slab(430, 600, 150);
    k.crystal(350, 715);
    k.trap(150, 790, 110, 14, 2.4, 1.2);
    k.crystal(300, 795);
    k.crystal(215, 845);
    k.slab(20, 860, 110);
    k.capsule(505, 650, true);
  } },
  // THE LONG CHAIN (test): five up with a drone patrolling the middle of it; one ledge to breathe on
  sparkLong: { h: 900, build: (k) => {
    k.trap(0, 14, 360, 14, 0, 0);
    k.crystal(310, 215);
    k.crystal(245, 300);
    k.crystal(310, 385);
    k.slab(460, 470, 120);
    k.crystal(415, 585);
    k.crystal(335, 675);
    k.crystal(250, 755);
    k.enemy({ type: 'float', x1: 60, x2: 420 }, 200, 570);
    k.slab(20, 800, 110);
    k.capsule(525, 520);
  } },
  // THE SUMMIT (always last): a spring, a refill, a secret above it, and the lip of the far wall
  summit: { h: 360, summit: true, build: (k) => {
    k.beacon(150);
    k.slab(220, 6, 70, 6, { spring: 1250 });
    k.slab(430, 270, 140);
    k.slab(40, 440, 100);
    k.tank(90, 480); // the climb's secret: off the spring, a double jump up and back
    k.capsule(500, 320);
    k.slab(470, 440, 110); // ...and, up on the right, the door to the B-side room: a ledge a double jump above the slab below it
    k.warp(525, 440);
  } }
};

/** Shift (and, where a floor spans the cut, split) everything at or past `atX` by `W` (a tower's width, or a passage's). */
export const openStage = (level, atX, W = TOWER_W, calm = 0) => {
  const move = (o, keys) => { for (const key of keys) if (o[key] != null && o[key] >= atX) o[key] += W; };
  const platforms = [];
  for (const p of level.platforms) {
    if (p.x < atX && p.x + p.w > atX && !p.move) { // a floor across the cut: two pieces, the tower brings its own floor
      platforms.push({ ...p, w: atX - p.x }, { ...p, x: atX + W, w: p.x + p.w - atX });
      continue;
    }
    if (p.x >= atX) { p.x += W; if (p.move) p.move = { ...p.move, x2: p.move.x2 + W }; }
    platforms.push(p);
  }
  level.platforms = platforms;
  for (const list of ['blockers', 'breakables', 'doors', 'switches', 'traps', 'zaps', 'capsules', 'tanks', 'grids', 'updrafts', 'crystals', 'dashGaps', 'warps', 'strikes', 'tutorial', 'signs', 'nets']) for (const o of level[list] || []) move(o, ['x']);
  for (const r of level.rails || []) move(r, ['x0', 'x1']);
  for (const e of level.enemies || []) {
    // a patrol on this side of the cut ends before it (and `calm` units earlier): carried across with the cut it ran the
    // whole length of whatever was put in between
    const end = atX - calm - (e.w || 40);
    if (e.x < atX && e.x2 != null && e.x2 > end) {
      e.x2 = end;
      if (e.x1 > end - 200) e.x1 = end - 200;
      e.x = Math.min(e.x, end);
    }
    move(e, ['x', 'x1', 'x2']);
  }
  for (const m of level.mechs || []) move(m, ['x', 'min', 'dock']);
  // the records of towers and passages already cut move with their stretches
  for (const r of [...(level.towers || []), ...(level.passages || [])]) move(r, ['x']);
  if (level.exit) move(level.exit, ['x']);
  if (level.chase) {
    // a chase that would wake past the cut starts its wall past it too, or it arrives from a stretch away
    if (level.chase.x0 < atX && level.chase.trigger >= atX) level.chase.x0 += W;
    move(level.chase, ['x0', 'trigger', 'end']);
  }
  level.w += W;
};

/**
 * Cut a tower into `level` at `atX`, whose ground there is at `floorY`. `rooms` are ROOMS keys, bottom to top, ending with
 * 'summit'. Returns the level.
 */
export const addTower = (level, { id, atX, floorY, rooms, bypass = false, summitTank = null }) => {
  if (bypass && (rooms[0] !== 'chimney')) throw new Error(`${id}: a way round needs a chimney first`);
  openStage(level, atX);
  const add = (list, o) => { (level[list] || (level[list] = [])).push(o); };
  const plat = (o) => add('platforms', { wall: false, bound: false, ...o });

  let base = 0; // height of the current room's floor above the ground
  rooms.forEach((key, i) => {
    const room = ROOMS[key], mirrored = i % 2 === 0; // the first room climbs on the right
    const rid = `${id}-${i}`, b = base;
    const X = (u, w = 0) => atX + IN + (mirrored ? ROOM_W - u - w : u);
    const Y = (v) => floorY - (b + v);
    const k = {
      bypass: bypass && i === 0,
      slab: (u, top, w, h = 16, extra) => plat({ x: X(u, w), y: Y(top), w, h, ...extra }),
      wall: (u, v0, v1, w) => plat({ x: X(u, w), y: Y(v1), w, h: v1 - v0, wall: true }),
      mover: (u, top, w, m) => plat({ x: X(u, w), y: Y(top), w, h: 18, move: { x2: X(u, w), y2: Y(m.top2), period: m.period }, power: m.power }),
      // a sealed switch box against one side wall: lid, sill and the one open face walled up
      box: (u, v0, w, h, face = 'left') => {
        plat({ x: X(u, w), y: Y(v0 + h), w, h: 14 });
        plat({ x: X(u, w), y: Y(v0 + 14), w, h: 14 });
        plat({ x: X(face === 'left' ? u : u + w - 14, 14), y: Y(v0 + h), w: 14, h, wall: true });
      },
      thinWall: (u, v0, v1) => add('blockers', { x: X(u, 30), y: Y(v1), w: 30, h: v1 - v0, bound: false }),
      door: (did, u, top, w, h) => add('doors', { id: did, x: X(u, w), y: Y(top), w, h, open: false }),
      switch: (o, u, v) => add('switches', { on: false, ...o, x: X(u), y: Y(v) }),
      trap: (u, top, w, h, period, phase) => add('traps', { x: X(u, w), y: Y(top), w, h, period, phase }),
      capsule: (u, v, big = false) => add('capsules', { x: X(u), y: Y(v), big }),
      crystal: (u, v) => add('crystals', { x: X(u), y: Y(v) }),
      // the door to this climb's B-side room (bsides.js): its base stands at (u, v)
      warp: (u, v) => add('warps', { id: `${rid}-door`, x: X(u), y: Y(v), w: 44, h: 72, tower: id }),
      beacon: (u) => add('grids', { x: X(u), y: Y(0) }),
      // (`summitTank`: a climb that lost rooms keeps its summit tank's old id — saves list the tanks found by id)
      tank: (u, v) => add('tanks', { id: room.summit && summitTank ? summitTank : `${rid}-tank`, x: X(u), y: Y(v) }),
      updraft: (u, v0, w, h) => add('updrafts', { x: X(u, w), y: Y(v0 + h), w, h }),
      // (u, top): the enemy's left edge and the height of its TOP
      enemy: (e, u, top) => {
        const w = e.w || 40;
        const o = { ...e, x: X(u, w), y: Y(top) };
        if (e.x1 != null) { const a = X(e.x1, w), z = X(e.x2, w); o.x1 = Math.min(a, z); o.x2 = Math.max(a, z); }
        add('enemies', o);
      }
    };
    room.build(k, rid);
    // the wall-jump room's SAFETY NET (0.7.5 report, action 3): its shaft, floor and the height it must be climbed to
    if (key === 'chimney') add('nets', { x: X(18, HOLE - 18), y: Y(0), w: HOLE - 18, top: Y(room.h) });
    if (!room.summit) {
      // the ceiling (the next room's floor) with the hatch on the exit side
      plat({ x: X(HOLE, ROOM_W - HOLE), y: Y(room.h), w: ROOM_W - HOLE, h: SLAB });
      base += room.h;
    }
  });

  const summit = base; // the summit room's floor
  const lip = summit + ROOMS.summit.h; // the far wall's top: hop it
  const roof = summit + 880;           // the near wall: out of reach from anywhere inside
  // the ground under the whole cut, and the two outer walls
  plat({ x: atX, y: floorY, w: TOWER_W, h: level.h - floorY });
  plat({ x: atX + IN - 40, y: floorY - roof, w: 40, h: roof - 110, wall: true, slick: true });
  if (bypass) { // the far wall with the way round through it (BYPASS): the sill is stone, the rest slick as ever
    plat({ x: atX + IN + ROOM_W, y: floorY - BYPASS[0], w: 40, h: BYPASS[0], wall: true });
    plat({ x: atX + IN + ROOM_W, y: floorY - lip, w: 40, h: lip - BYPASS[1], wall: true, slick: true });
  } else plat({ x: atX + IN + ROOM_W, y: floorY - lip, w: 40, h: lip, wall: true, slick: true });
  // the reward on the way down the chute, and the beacon at the door
  const chuteX = atX + IN + ROOM_W + 40 + 80;
  add('capsules', { x: chuteX, y: floorY - lip * 0.4, big: false });
  // a beacon at the door, unless the stage already has one a few steps away
  if (!(level.grids || []).some((g) => Math.abs(g.x - atX) < 400)) add('grids', { x: atX + 60, y: floorY });
  add('signs', { x: atX + 62, y: floorY, kind: 'climb' });

  level.top = Math.min(level.top || 0, floorY - roof - 80);
  (level.towers || (level.towers = [])).push({ id, x: atX, w: TOWER_W, floorY, lip, top: floorY - roof, bypass });
  return level;
};
