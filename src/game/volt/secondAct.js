// secondAct.js — THE STAGE AFTER THE FIRST BOSS, written whole on the first hour's four beats (firstHour.js; 0.10.3 report,
// action B; owner, 14 Dec 2026). Threshold used to be a 20 000-unit stage of cut-in parts — a tower, a robot yard, a room of
// mimics, a B-side — whose attempts ran 4–8 minutes. Now it is ONE idea:
//
//   5 THRESHOLD        the VOLT FLOOR: gold bars that are solid only while the bar is at 50 % or more
//        intro        a Volt bridge over a shallow pit holds the full ball; two crystals that take a full charge each leave it
//                     under the line, the next bridge is gone, and it drops into a safe pit of capsules: refuelled, the bridge
//                     comes back (spend → the floor goes; refuel → it returns)
//        development  a bridge in two steps with a drone over it (a bump can cost the floor: the pit under it is safe and pays),
//                     a Volt staircase up to the energy tank (stay high, get the prize), a walker the airship drops
//        twist        the rule turned over: a SURGE WALL, solid while the bar is high (spend to pass), then a deck whose way on
//                     is DOWN — spend on its Volt floor and the ball drops into a tunnel; the steps out of it want a refill.
//                     Both give way to a ball that waits (`fuse`: game.js _voltFuses), as Gap Run's fields do
//        conclusion   a canyon of Volt stones under the guardian's fire (a hit can cost the floor), the guardian, the gate
//
// Not `gentle` (it comes after the boss: a second life without a beacon asks for the continue), no OVERPOWERED (Sealed Vault,
// two stages on, teaches that). tests/volt/threshold.test.ts walks every beat on the real engine.

import { F, stage } from './firstHour.js';

/** Where Threshold's set pieces stand (the tests read these). */
export const TH = {
  bridge1: [700, 420], pit1: 120,
  plugs: [1400, 1620],
  pit2: [2060, 480], bridge2: [2060, 380],
  pit3: [3060, 600], bridge3: [[3060, 260], [3400, 160]], bridge3V: 90,
  stairs: [3800, 3960, 4120], stairV: 120, loft: [4280, 240],
  surge: 5400, surgeH: 300,
  deck: [5800, 7000], deckV: 260, trap: [6200, 760], deadEnd: 6960,
  climb: [[7020, 100], [7130, 200]], cliff: 7300, cliffV: 300,
  canyon: [7520, 8520], stones: [7620, 7920, 8220], stoneW: 200, // (gaps of 100: a running jump, ~245 long, from any lip lands mid-stone)
  guardian: 8900, exit: 9140,
  kennel: 2720, boltLedge: [2800, 230], boltV: 470
};

/** A Volt bar: solid only at `minVolt` % or more (world.syncThreshold). */
const VOLT = 50;

export const threshold = () => {
  const T = TH, { l, k, add, plat, plug, beacon } = stage(4, 'Threshold', 9300, { gentle: false, liveTips: false, legend: ['beam'], voltFuses: true });
  const bar = (x, v, w, extra = {}) => plat({ x, y: F - v, w, h: 16, minVolt: VOLT, ...extra });

  // ── INTRODUCTION ── the Volt bridge holds a charged ball; spending takes the floor away; refuelling brings it back
  k.ground(0, T.bridge1[0]);
  k.sign(560, 'volt');                                   // the bar, half full, over a gold slab with the ball on it
  k.pit(T.bridge1[0], T.bridge1[1], T.pit1);             // (a fall is a hop out of a shallow pit, never a death)
  bar(T.bridge1[0], 0, T.bridge1[1]);
  k.ground(T.bridge1[0] + T.bridge1[1], T.pit2[0] - (T.bridge1[0] + T.bridge1[1]));
  // two crystals across the corridor, a full charge each (a pillar to the sky over each: no way over). Behind them the ball is
  // under the line: the next bridge is a ghost
  k.sign(1290, 'charge');
  plug(T.plugs[0], 160, 600, 40, 12);
  plug(T.plugs[1], 160, 600, 40, 12);
  // the safe pit: four capsules under the ghost bridge lift the ball past the line, the bridge comes back over it, and a gap at
  // its far end is the way up and out
  k.pit(T.pit2[0], T.pit2[1], 120);
  bar(T.bridge2[0], 0, T.bridge2[1]);
  for (const [x, big] of [[2210, false], [2370, true]]) k.capsule(x, -90, big); // (30 % + 40, less the drain: over the line)
  k.ground(T.pit2[0] + T.pit2[1], T.pit3[0] - (T.pit2[0] + T.pit2[1]));
  beacon(2640);
  // BOLT'S KENNEL (he was freed in a passage cut into the old Threshold, bolt.js): his cage by the way, and over the beacon a ledge
  // out of every jump, with the stash only his spring pad reaches
  k.cage(T.kennel);
  k.ledge(T.boltLedge[0], T.boltV, T.boltLedge[1]);
  k.boltCapsule(T.boltLedge[0] + 60, T.boltV + 50); k.boltCapsule(T.boltLedge[0] + 120, T.boltV + 50); k.boltCapsule(T.boltLedge[0] + 180, T.boltV + 50, true);
  k.boltTank(T.boltLedge[0] + 200, T.boltV + 50);

  // ── DEVELOPMENT ── the bridge with company: a step up mid-way, a drone over it; then the Volt staircase to the tank
  k.foe('patrol', 2900, 40, { x1: 2830, x2: 3030 });     // (clear of the cage: a walker does not pace through it)
  k.capsule(2960, 40);
  k.pit(T.pit3[0], T.pit3[1], 120);
  bar(T.bridge3[0][0], 0, T.bridge3[0][1]);
  bar(T.bridge3[1][0], T.bridge3V, T.bridge3[1][1]);    // (a hop up onto the second half; past its end, a gap to jump)
  k.foe('float', 3250, 230, { x1: 3150, x2: 3460 });
  k.capsule(3480, T.bridge3V + 60);
  k.capsule(3600, -90, true); // (the pit under it is safe, and pays)
  k.ground(T.pit3[0] + T.pit3[1], T.deck[0] - (T.pit3[0] + T.pit3[1]));
  // the Volt staircase: three gold steps up to a loft with the stage's energy tank (stay above the line, take the prize)
  T.stairs.forEach((x, i) => bar(x, T.stairV * (i + 1), 110));
  plat({ x: T.loft[0], y: F - T.stairV * 3, w: T.loft[1], h: 20 });
  add('tanks', { id: 's4', x: T.loft[0] + 120, y: F - T.stairV * 3 - 34 });
  k.capsule(T.loft[0] + 60, T.stairV * 3 + 40);
  add('drops', { x: 4500, y: F, x1: 3700, x2: 4760, kind: 'patrol' }); // the airship's walker, under the loft
  beacon(4700);

  // ── TWIST ── the rule turned over: high Volt is what stops you now
  // the surge wall: a gold bar stood on end under a pillar to the sky. Two walkers before it to spend on; a ball that only waits
  // has it short out after `fuse` seconds. A big capsule behind it: back above the line for the deck
  k.foe('patrol', 4950, 40, { x1: 4880, x2: 5100 });
  k.foe('patrol', 5160, 40, { x1: 5130, x2: 5320 });
  plat({ x: T.surge, y: F - T.surgeH, w: 28, h: T.surgeH, minVolt: VOLT, fuse: 10 });
  plat({ x: T.surge - 20, y: F - T.surgeH - 1600, w: 68, h: 1600, wall: true, slick: true });
  k.capsule(5560, 40, true);
  // the deck: up a ledge onto it; its middle is a Volt floor over a tunnel, and it ends at a pillar. The way on is DOWN: spend
  // on the gold floor and it drops the ball into the tunnel (capsules hang in the drop, the way on drawn in them). A ball that
  // stands on the deck long enough has the floor blow under it
  k.ledge(5640, 130, 110);
  k.ground(T.deck[0], T.trap[0] - T.deck[0], T.deckV);
  plat({ x: T.trap[0], y: F - T.deckV, w: T.trap[1], h: 24, minVolt: VOLT, fuse: 12 });
  plat({ x: T.trap[0] + T.trap[1], y: F - T.deckV, w: T.deck[1] - T.trap[0] - T.trap[1], h: 40 });
  plat({ x: T.deadEnd, y: F - T.deckV - 1600, w: 40, h: 1600, wall: true, slick: true });
  k.foe('float', 6560, T.deckV + 200, { x1: 6520, x2: 6880 });
  k.capsule(T.trap[0] + 150, 150); k.capsule(T.trap[0] + 150, 60);
  // the tunnel under the deck: a refill, then gold steps up to the canyon's cliff (a spring rises at the cliff's foot for a ball
  // that cannot climb them: nothing here is a wall)
  k.ground(T.trap[0], T.cliff - T.trap[0]);
  k.capsule(6800, 40, true);
  for (const [x, v] of T.climb) bar(x, v, 90);
  add('nets', { x: 7220, y: F, w: 80, top: F - T.cliffV, after: 8, always: true }); // (a stage that is not gentle: game.js _wallNets)

  // ── CONCLUSION ── the canyon of Volt stones under the guardian's fire, and the gate
  k.ground(T.cliff, T.canyon[0] - T.cliff, T.cliffV);
  beacon(7400, T.cliffV);
  k.capsule(7460, T.cliffV + 40, true);
  for (const x of T.stones) bar(x, T.cliffV, T.stoneW);
  for (const x of T.stones) k.capsule(x + T.stoneW / 2, T.cliffV + 60);
  k.foe('float', 7950, T.cliffV + 200, { x1: 7850, x2: 8150 });
  k.ground(T.canyon[1], l.w - T.canyon[1], T.cliffV);
  // THE OVERCHARGE CACHE: the rest of the stage refuels to 100 % and no further; these three tip the ball past it, OVERPOWERED
  // for the guardian (it is first met here: the stages after it keep it)
  for (const [u, big] of [[8580, false], [8640, true], [8700, true]]) add('capsules', { x: u, y: F - T.cliffV - 40, big, over: true });
  add('signs', { x: 8760, y: F - T.cliffV, kind: 'charge' });
  add('enemies', { x: T.guardian, y: F - T.cliffV - 104, type: 'shooter', hp: 900, w: 82, h: 104, guardian: true, firstDelay: 2.5, fireMul: 1.4, curtain: true, patience: 35 });
  l.chargeHints = [{ x: T.guardian + 41, y: F - T.cliffV - 240, bounce: true }];
  l.exit = { x: T.exit, y: F - T.cliffV - 120, w: 56, h: 120 };
  // the hero's own airship crosses over the canyon (hooks.js ESCORT)
  l.escorts = [{ x: T.cliff }];
  l.marks = [{ id: 'y1', x: T.pit3[0] - 500 }, { id: 'y2', x: 4800 }, { id: 'y3', x: T.cliff }];
  return l;
};
