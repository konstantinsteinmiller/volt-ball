// foePassages.js — the stretches built around the eight picked foes (newFoes.js), one for each stage from 4 on. Each is a
// small puzzle that makes its foes' questions matter: spikes behind the magnet, a roof to slip over the mirror, walkers to
// stand a fuse runner beside. Cut in after the stage's other passages, on their own clean floor.
// Frame: u = 0 at the cut, v = height above the floor. `foe(type, u, top)`: left edge and the height of its TOP.

export const FOE_PASSAGES = {
  // stage 4 — meet the mimic among real capsules, then a fuse runner next to two walkers: aim the bomb
  4: { floorY: 760, w: 1700, kind: 'foes', build: (k) => {
    k.capsule(240, 40);
    k.foe('mimic', 400, 55, { w: 30, h: 30 });
    k.capsule(580, 40);
    k.ledge(660, 170, 130);
    k.foe('mimic', 710, 232, { w: 30, h: 30 });
    k.foe('patrol', 1040, 40, { x1: 980, x2: 1080 });
    k.foe('patrol', 1130, 40, { x1: 1100, x2: 1200 });
    k.foe('runner', 1360, 44, { x1: 1320, x2: 1460, w: 40, h: 44 });
    k.capsule(1580, 60, true);
  } },
  // stage 5 — the shutter snail holds a corridor; past it the mirror drone, with a girder to get over and behind it
  5: { floorY: 1040, w: 1800, kind: 'foes', build: (k) => {
    k.capsule(200, 60);
    k.foe('snail', 560, 48, { x1: 480, x2: 660, w: 62, h: 48 });
    k.ledge(760, 170, 120);
    k.capsule(820, 215);
    k.ledge(1050, 190, 320);
    k.foe('mirror', 1200, 120, { x1: 1160, x2: 1260, w: 46, h: 58 });
    k.capsule(1210, 235, true);
    k.foe('snail', 1540, 48, { x1: 1480, x2: 1620, w: 62, h: 48 });
  } },
  // stage 7 — a magnet mole behind a spike bed, then a gyro wheel looping a block you must cross
  7: { floorY: 760, w: 2000, kind: 'foes', build: (k) => {
    k.capsule(180, 40);
    k.ledge(380, 170, 120);
    k.trap(560, 150);
    k.ledge(590, 170, 110);
    k.foe('mole', 820, 46, { w: 56, h: 46 });
    k.capsule(960, 40, true);
    k.block(1240, 110, 200);
    k.foe('wheel', 1186, 54, { x1: 1186, x2: 1440, y1: 164, w: 54, h: 54 });
    k.capsule(1340, 260);
    k.foe('mimic', 1720, 55, { w: 30, h: 30 });
    k.capsule(1800, 40);
  } },
  // stage 8 — capacitor jellies guard high capsules (one full charge each); spiders hang under the girders
  8: { floorY: 760, w: 2000, kind: 'foes', build: (k) => {
    k.capsule(180, 60);
    k.foe('jelly', 430, 190, { x1: 380, x2: 520, w: 56, h: 56 });
    k.ledge(640, 170, 130);
    k.capsule(700, 220, true);
    k.ledge(880, 330, 220);
    k.foe('spider', 970, 270, { y1: 312, w: 48, h: 42 });
    k.foe('patrol', 1180, 40, { x1: 1140, x2: 1260 });
    k.foe('jelly', 1370, 200, { x1: 1320, x2: 1460, w: 56, h: 56 });
    k.ledge(1560, 330, 200);
    k.foe('spider', 1640, 270, { y1: 312, w: 48, h: 42 });
    k.capsule(1860, 60, true);
  } },
  // stage 10 — wheel, mirror and fuse runners together: the runner's blast does what your beam cannot
  10: { floorY: 440, w: 2000, kind: 'foes', build: (k) => {
    k.capsule(180, 60);
    k.block(420, 110, 180);
    k.foe('wheel', 366, 54, { x1: 366, x2: 600, y1: 164, w: 54, h: 54 });
    k.ledge(760, 180, 130);
    k.foe('mirror', 1000, 90, { x1: 960, x2: 1040, w: 46, h: 58 });
    k.foe('runner', 1160, 44, { x1: 1120, x2: 1240, w: 40, h: 44 });
    k.ledge(1260, 180, 130);
    k.capsule(1320, 230, true);
    k.foe('snail', 1520, 48, { x1: 1460, x2: 1580, w: 62, h: 48 });
    k.foe('runner', 1760, 44, { x1: 1720, x2: 1840, w: 40, h: 44 });
    k.capsule(1900, 60);
  } },
  // stage 11 — the gauntlet: magnet over spikes, a spider on the leash, a snail, jellies, a mimic at the end
  11: { floorY: 1140, w: 2200, kind: 'foes', build: (k) => {
    k.capsule(180, 60);
    k.trap(380, 140);
    k.ledge(390, 170, 120);
    k.foe('mole', 640, 46, { w: 56, h: 46 });
    k.ledge(800, 330, 220);
    k.foe('spider', 890, 270, { y1: 312, w: 48, h: 42 });
    k.capsule(910, 60, true);
    k.foe('snail', 1180, 48, { x1: 1120, x2: 1260, w: 62, h: 48 });
    k.foe('jelly', 1430, 190, { x1: 1380, x2: 1500, w: 56, h: 56 });
    k.foe('runner', 1620, 44, { x1: 1580, x2: 1700, w: 40, h: 44 });
    k.ledge(1760, 170, 130);
    k.foe('mimic', 1810, 232, { w: 30, h: 30 });
    k.capsule(2050, 60, true);
  } }
};

const kit = (level, atX, floorY) => {
  const add = (list, o) => { (level[list] || (level[list] = [])).push(o); };
  const plat = (o) => add('platforms', { wall: false, bound: false, ...o });
  const X = (u) => atX + u;
  const Y = (v) => floorY - v;
  return {
    floor: (w) => plat({ x: X(0), y: Y(0), w, h: level.h - floorY }),
    ledge: (u, v, w) => plat({ x: X(u), y: Y(v), w, h: 18 }),
    block: (u, v, w) => plat({ x: X(u), y: Y(v), w, h: v, wall: true, slick: true }),
    capsule: (u, v, big = false) => add('capsules', { x: X(u), y: Y(v), big }),
    trap: (u, w) => add('traps', { x: X(u), y: Y(20), w, h: 20, period: 0, phase: 0 }),
    // extra.x1/x2 are u like the position; extra.y1 is a height above the floor, like `top`
    foe: (type, u, top, extra = {}) => {
      const o = { type, ...extra, x: X(u), y: Y(top) };
      o.x1 = extra.x1 != null ? X(extra.x1) : o.x; o.x2 = extra.x2 != null ? X(extra.x2) : o.x;
      if (extra.y1 != null) o.y1 = Y(extra.y1);
      add('enemies', o);
    }
  };
};

/** Nothing that walks comes nearer than this to a passage from outside it. */
const CALM = 320;

/** Cut the new-foe passage of stage `id` into `level`, if it has one: right after the stage's last passage. */
export const addFoePassage = (id, level, openStage) => {
  const s = FOE_PASSAGES[id];
  if (!s) return level;
  const last = (level.passages || []).reduce((a, p) => Math.max(a, p.x + p.w), 0);
  const atX = last || Math.round(level.w * 0.6);
  openStage(level, atX, s.w, CALM);
  const k = kit(level, atX, s.floorY);
  k.floor(s.w);
  s.build(k);
  (level.passages || (level.passages = [])).push({ x: atX, w: s.w, floorY: s.floorY, kind: s.kind });
  return level;
};
