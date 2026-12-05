// levels.js — pure data. Camera follows the player. Top-left origin, y down.
//
// Schema:
//  platforms:[{x,y,w,h, wall?, bound?, move?:{x2,y2,period,phase}}]
//  blockers / breakables / doors / switches / traps / capsules / enemies / exit / tutorial
//  enemies type: patrol|float|tank|shooter|charger|shielded|relay
//  boss:{x,y,w,h, tier?, archetype?, armor?, relays?:[{x,y}]}   tier 1..4 sets armor
//
// Campaign shape (roadmap #21): a BOSS every 3 levels — 3,6,9,12. Each runs a
// DISTINCT MMX-style brain (enemies.js), not just a harder tier:
//   gunner  (L3) — stationary artillery: aimed spread + radial once cracked
//   diver   (L6) — Storm Eagle: hovers, locks your height, charge-dives the lane
//   warden  (L9) — Boomer Kuwanger: teleport-blinks + boomerangs, relay shield
//   overlord(L12)— Spark Mandrill finale: wall-dashes + sparks + swarm + enrage

import { addTower } from './towers.js';
import { addMechPassage } from './mechPassages.js';
import { openStage } from './towers.js';
import { addFoePassage } from './foePassages.js';
import { SKY_LEVEL } from './skyLevel.js';
import { TUNING } from './tuning.js';
import { addBSides } from './bsides.js';
import { clearWalls } from './clearance.js';

// Bump when the built-in level data changes shape so stale editor overrides in
// localStorage (`prism_lvl_<index>`) auto-invalidate instead of shadowing the new
// built-ins. (Editor saves stamp this rev; loadLevelOverride drops mismatches.)
export const LEVELS_REV = 24;

const mk = (l) => {
  l.platforms = (l.platforms || []).map((p) => ({ wall: false, ...p }));
  l.doors = (l.doors || []).map((d) => ({ open: false, ...d }));
  l.switches = (l.switches || []).map((s) => ({ on: false, ...s }));
  l.traps = (l.traps || []).map((t) => ({ period: 0, phase: 0, ...t }));
  l.capsules = (l.capsules || []).map((c) => ({ big: false, ...c }));
  l.enemies = (l.enemies || []).map((e) => ({ type: 'patrol', ...e }));
  l.tutorial = l.tutorial || [];
  return l;
};

const bounds = (w, h, floorH = 660) => [
  { x: 0, y: 0, w: 24, h: floorH, wall: true, bound: true },
  { x: w - 24, y: 0, w: 24, h: h, wall: true, bound: true }
];

// A reusable boss arena (platforms for dodging). relays optional (warden).
const bossArena = (id, name, tier, archetype) => mk({
  id, name, w: 1400, h: 760, spawn: { x: 200, y: 600 }, facing: 1, tier,
  platforms: [
    { x: 0, y: 680, w: 1400, h: 80 },
    { x: 0, y: 0, w: 24, h: 680, wall: true, bound: true },
    { x: 1376, y: 0, w: 24, h: 760, wall: true, bound: true },
    { x: 120, y: 500, w: 200, h: 20 },
    { x: 1080, y: 500, w: 200, h: 20 },
    { x: 600, y: 380, w: 200, h: 20 },
    { x: 340, y: 280, w: 160, h: 20 },
    { x: 900, y: 280, w: 160, h: 20 }
  ],
  capsules: [
    { x: 90, y: 620, big: true }, { x: 1300, y: 620, big: true },
    { x: 200, y: 460 }, { x: 1180, y: 460 }, { x: 680, y: 340 },
    { x: 420, y: 240 }, { x: 960, y: 240 }, { x: 700, y: 620 }
  ],
  boss: { x: 540, y: 70, w: 240, h: 160, tier, archetype }
});

/** Spark's new opening (roadmap #12): everything of the old stage 1 starts this far right (tutorial.js reads it too). */
export const SPARK_OPEN = 1000;
const SO = SPARK_OPEN;

export const LEVELS = [
  // ══ THE FIRST HOUR, SPLIT IN THREE (fit test 0.5.1, 2 Dec 2026) ══
  // Stage 1 used to teach EVERYTHING in one 16 400-unit run — move, double jump, wall-jump, the dash gap run, the static yard,
  // the armor yard, the perch turret, a tower, the generator yard, five crystal plugs — and 94 % of 619 players never cleared it.
  // It is now three stages, each one lesson set and its own clear: SPARK (id 1) keeps the opening the tutorial is drawn on,
  // GAP RUN (id 14) carries the dash / discharge / charge yards, GENERATOR YARD (id 15) the rest of the old stage.
  // All three are `gentle`: every life respawns at the last checkpoint, never a full restart (game.js _die).

  // ── 1 ── SPARK — run, hop, jump, double jump, wall-jump, the first foe ─────
  //  OPENING (roadmap #12, owner 4 Dec 2026: the double jump came too soon for a first-timer): x 0..SPARK_OPEN is new — a few
  //          plain hops onto low slabs with capsules on them, all over one unbroken floor (a slip off a slab lands on it and the
  //          run goes on), and one slow walker that a single shot pops. No lesson stops the world here.
  //  TEACH   hop a step, jump the low gate, clear a gap (its pit is shallow + rewarded, not lethal),
  //          climb a two-wall CHIMNEY by wall-jumping → big capsule on top.
  //  TEST    a small tank guards the gate on the far floor, tied to it by a tether: two taps and the way out opens.
  //  Past SPARK_OPEN the geometry is the old stage 1's, moved right by SPARK_OPEN: the lessons' ghosts and arm zones
  //  (tutorial.js) are written on it with the same offset.
  mk({
    id: 1, name: 'Spark', w: SO + 2700, h: 900, spawn: { x: 110, y: 670 }, facing: 1,
    noOvercharge: true, // OVERPOWERED is taught later: here a full player's capsules stop at 100 %
    gentle: true,
    // THE MID-STAGE DROP (owner, 5 Dec 2026: "an airship dropping an enemy in the middle of level 1 and 2"): half way, past the
    // pit, the ship drops a drone over the walker's stretch (the floor has a walker of its own, so this one hovers over it)
    drops: [{ x: SO + 1100, y: 720, x1: SO + 880, x2: SO + 1360, kind: 'float' }],
    legend: ['move', 'jump', 'beam'],
    platforms: [
      { x: 0, y: 0, w: 24, h: 720, wall: true, bound: true },
      { x: SO + 2676, y: 0, w: 24, h: 900, wall: true, bound: true },
      { x: 0, y: 720, w: SO + 700, h: 180 },             // the opening's floor, on into A (T720): nothing to fall into
      // OPENING: a running jump carries ~220 units, so each piece sits a whole jump past the last (a jump from the floor beside a
      // slab never meets its edge: tests/volt/routes.test.ts)
      { x: 300, y: 664, w: 120, h: 56 },                 //   a low block, one small hop
      { x: 560, y: 612, w: 150, h: 18 },                 //   a slab ~110 up (the ball walks under it)
      { x: 790, y: 580, w: 150, h: 18 },                 //   a slab ~140 up, a short hop from the first
      { x: 1010, y: 630, w: 110, h: 18 },                //   and one on the way down
      { x: SO + 420, y: 668, w: 120, h: 52 },            // hop step
      // THE GATE (0.8.6 fit test: 46 players, 14 % of the phones, stopped at it when it was 230 tall and asked for a double jump;
      // owner, 5 Dec 2026: "lower it, so everyone can pass"): 110 tall, one plain jump (149) clears it. The double jump is found, not taught.
      { x: SO + 600, y: 610, w: 90, h: 110, slick: true },
      { x: SO + 700, y: 820, w: 160, h: 80 },            // shallow pit floor (safe)
      { x: SO + 860, y: 720, w: 640, h: 180 },           // B  → chimney floor
      { x: SO + 1380, y: 300, w: 24, h: 340, wall: true }, // CHIMNEY left wall (walk under at 640..720)
      { x: SO + 1500, y: 380, w: 420, h: 340, wall: true }, // CHIMNEY right face = block (top T380)
      { x: SO + 1240, y: 230, w: 110, h: 16 },           // SECRET ledge above the chimney (double jump up-left off the block): energy tank
      { x: SO + 1920, y: 720, w: 780, h: 180 }           // C  the gate floor
    ],
    // the secret tank above the chimney, and one on the path that nobody can miss: every player carries a tank by the time
    // the bar first runs low, and the low-Volt helper shows what it does (TankHint.vue)
    tanks: [{ id: 's1', x: SO + 1295, y: 196 }, { id: 'p1', x: SO + 1180, y: 686 }],
    capsules: [
      // THE FIRST PRESS PAYS AT ONCE (0.6.1 fit test: 54 % left Spark uncleared, almost none of them by dying): a row on the run-in,
      // a second of walking from the spawn — every step right is a pickup and a chime; then one on each slab of the opening
      { x: 175, y: 690 }, { x: 215, y: 690 }, { x: 255, y: 690 },
      { x: 345, y: 634 },                                // on the block (a fourth pickup within 250 of the spawn)
      { x: 635, y: 582 },                                // on the first slab
      { x: 865, y: 550 },                                // on the second
      { x: SO + 780, y: 790 },                           // pit reward
      { x: SO + 645, y: 566 },                           // on the gate: the reward for jumping it
      { x: SO + 1600, y: 340, big: true },               // chimney summit
      { x: SO + 2080, y: 690 }
    ],
    enemies: [
      { x: SO + 240, y: 680, type: 'patrol', x1: SO + 160, x2: SO + 370 },        // OPENING: a slow walker on flat ground, one tap pops it
      { x: SO + 1000, y: 680, type: 'patrol', x1: SO + 960, x2: SO + 1300 },      // the first foe past the gate, alone on open ground
      // THE GUARDIAN (0.8.6 fit test: 300 players stood at the sealed gate, 253 got through — the walker that held it was jumped
      // past and never shot; owner, 5 Dec 2026: "a simple weak tank, clearly a guardian, strongly tied to the gate"): a small
      // tank parked just before the gate, two taps or one charge, a live lightning tether from it into the gate's padlock
      // (render.js drawGuardianTethers) and a bouncing charged-shot icon over it (chargeHints)
      { x: SO + 2400, y: 648, type: 'tank', hp: 50, w: 72, h: 72, guardian: true, fireMul: 1.6 }
    ],
    chargeHints: [{ x: SO + 2436, y: 520, bounce: true }],
    grids: [{ x: SO + 2010, y: 720 }],
    exit: { x: SO + 2560, y: 600, w: 56, h: 120 },
    // the wall-jump SAFETY NET (game.js _wallNets): 20 s at the chimney's foot without topping it and a spring pad rises
    nets: [{ x: SO + 1404, y: 720, w: 96, top: 380 }],
    tutorial: [{ x: SO + 1452, y: 660, skill: 'walljump', w: 70, h: 260 }]
  }),

  // ── 2 ── GAP RUN — the dash, the discharge, the charge (three yards) ───────
  //  A short floor, then the three lesson yards of mechPassages.js (stage 14): two pits only a dash closes, a door whose switch
  //  sits sealed in a vault (the discharge goes through walls), an armored turret and a shielded walker. A shielded walker guards
  //  the gate: pop it with the discharge, finish it with a shot.
  mk({
    id: 14, name: 'Gap Run', w: 1400, h: 900, spawn: { x: 110, y: 670 }, facing: 1,
    noOvercharge: true,
    gentle: true,
    midDrop: 'patrol', // (hooks.js dropSpots: half way the ship drops a walker, and the prize later on)
    legend: ['dash', 'radial', 'beam'],
    platforms: [
      { x: 0, y: 0, w: 24, h: 720, wall: true, bound: true },
      { x: 1376, y: 0, w: 24, h: 900, wall: true, bound: true },
      { x: 0, y: 720, w: 1400, h: 180 }
    ],
    capsules: [{ x: 260, y: 690 }, { x: 760, y: 690 }, { x: 900, y: 690, big: true }],
    enemies: [{ x: 1050, y: 680, type: 'shielded', x1: 980, x2: 1180, guardian: true }],
    // one beacon at the static yard's door (mechPassages.js) and this one before the gate: none at the start, where a respawn
    // already lands (owner, 3 Dec 2026: "3 checkpoints back to back")
    grids: [{ x: 700, y: 720 }],
    exit: { x: 1250, y: 600, w: 56, h: 120 },
    tutorial: []
  }),

  // ── 3 ── GENERATOR YARD — height, the full charge, the climb, the robot ────
  //  The old stage 1 from its walker ledge on, moved 1520 left (x 1920 → 400) behind a short safe run-in. A walker and a drone on a ledge; the PERCH and
  //  its turret (land a charge across the gap); the high route; the climb (towers.js); the robot's GENERATOR YARD
  //  (mechPassages.js); a crystal plug, a charger, and the gate's guardian turret.
  mk({
    id: 15, name: 'Generator Yard', w: 2780, h: 900, spawn: { x: 110, y: 670 }, facing: 1,
    noOvercharge: true,
    gentle: true,
    bsideKey: 1, // its B-side room is the old stage 1's: found cores keep their ids
    legend: ['beam', 'jump'],
    platforms: [
      { x: 0, y: 0, w: 24, h: 720, wall: true, bound: true },
      { x: 2756, y: 0, w: 24, h: 900, wall: true, bound: true },
      { x: 0, y: 720, w: 2780, h: 180 },                 // C  long floor to the exit
      { x: 640, y: 600, w: 300, h: 120 },                // walker ledge (T600)
      { x: 1040, y: 600, w: 120, h: 22 },                 // stair 1
      { x: 1180, y: 480, w: 110, h: 22 },                 // stair 2
      { x: 1310, y: 380, w: 190, h: 22 },                // PERCH (T380)
      { x: 1640, y: 420, w: 90, h: 300 },                // turret pillar (T420)
      { x: 2180, y: 0, w: 300, h: 640, wall: true },     // TEST: ceiling-high wall over the corridor
      // the HIGH ROUTE (SMB3's optional sky path): from the perch, girders hop over the turret's pillar to the wall
      { x: 1540, y: 280, w: 80, h: 16 },
      { x: 1770, y: 250, w: 120, h: 16 },
      { x: 1980, y: 300, w: 130, h: 16 }
    ],
    breakables: [{ x: 2200, y: 640, w: 30, h: 80, hp: 600 }], // crystal plug
    capsules: [
      { x: 500, y: 690 },
      { x: 790, y: 560 },                                // walker ledge
      { x: 1405, y: 340 },                               // perch
      { x: 2040, y: 690 },                               // before the plug
      { x: 1580, y: 245 }, { x: 1830, y: 215 },          // high route
      { x: 2045, y: 262, big: true },                    // high route payoff
      { x: 2480, y: 690, big: true }                     // through the plug
    ],
    enemies: [
      { x: 680, y: 560, type: 'patrol', x1: 650, x2: 890 },       // DEVELOP: on the ledge (get level with it)
      { x: 730, y: 470, type: 'float', x1: 660, x2: 920 },        // ...and a drone over it: the two combine
      // TWIST: pillar turret (0.6.1 fit test: Generator Yard's deaths peaked here, 20 % along — it wakes 2.5 s after the hero comes
      // in range and fires its bursts 40 % slower, so landing the charge from the perch is a duel, not a hail)
      { x: 1665, y: 356, type: 'shooter', hp: 900, w: 50, h: 64, firstDelay: 2.5, fireMul: 1.4 },
      { x: 1980, y: 680, type: 'charger', x1: 1810, x2: 2160 },   // TEST: rusher at the plug
      { x: 2520, y: 656, type: 'shooter', hp: 900, w: 50, h: 64, guardian: true } // the GUARDIAN: the gate stays sealed until it falls
    ],
    // a beacon at the foot of the stairs to the perch (0.6.1: the deaths' peak was the perch and its turret, 20 % along); the one
    // before the walker ledge is gone (owner, 4 Dec 2026: two beacons 520 apart, either side of the ledge, "back to back")
    grids: [{ x: 1010, y: 720 }, { x: 1900, y: 720 }],
    exit: { x: 2630, y: 600, w: 56, h: 120 },
    tutorial: [{ x: 1260, y: 330, skill: 'beam' }]
  }),

  // ── 2 ── CONDUCTOR — dash, the radial THROUGH walls, conductors ───────────
  //  TEACH   a low ceiling kills every jump over a pit: only a DASH crosses
  //          (the far side sits 40 lower so the dash lands). The pit is safe.
  //  DEVELOP a wall too tall to climb; its CONDUCTOR node sits behind it. A
  //          radial passes through the wall, powers the node → the LIFT runs.
  //  TWIST   a shielded drifter guards a second conductor: one radial pops the
  //          shield AND powers the bridge over a lethal pit.
  //  TEST    wall-jump a chimney under turret fire to the turret's block, land a
  //          full charge from up there, then extract.
  mk({
    id: 2, name: 'Conductor', w: 6000, h: 1100, spawn: { x: 110, y: 910 }, facing: 1,
    noOvercharge: true,
    // FORGIVING TOO (playtest-flaws, 3 Dec 2026: the first stage that restarted on a second death; none of five runs cleared it
    // without help, one lost x 7363 → 110). It still teaches the dash and the discharge through walls.
    gentle: true,
    legend: ['dash', 'radial'],
    platforms: [
      { x: 0, y: 0, w: 24, h: 960, wall: true, bound: true },
      { x: 5976, y: 0, w: 24, h: 1100, wall: true, bound: true },
      { x: 0, y: 960, w: 900, h: 140 },                  // A (T960)
      { x: 760, y: 0, w: 560, h: 900 },                  // LOW CEILING over the dash pit (60 clearance)
      { x: 900, y: 1060, w: 210, h: 40 },                // dash-pit floor (safe)
      { x: 1110, y: 1000, w: 630, h: 100 },              // B (T1000) — 40 lower so a dash lands
      { x: 1700, y: 380, w: 40, h: 620, wall: true },    // the tall wall (conductor behind it)
      { x: 1540, y: 980, w: 150, h: 20, move: { x2: 1540, y2: 400, period: 4.4 }, power: 'lift' }, // LIFT
      { x: 1740, y: 1000, w: 900, h: 100 },              // C (T1000)
      { x: 2660, y: 990, w: 150, h: 20, move: { x2: 2930, y2: 990, period: 3.2 }, power: 'bridge' }, // BRIDGE
      { x: 3100, y: 1000, w: 600, h: 100 },              // D (T1000)
      { x: 3220, y: 560, w: 24, h: 360, wall: true },    // TEST chimney left wall (enter under at 920..1000)
      { x: 3340, y: 620, w: 336, h: 380, wall: true },   // turret block (T620) = chimney right face
      { x: 1800, y: 250, w: 100, h: 16 },                // SECRET: off the tall wall's top, a double jump up-right
      // ── ACT III "the substation roofs": springs and crumbling slabs ──
      //  TEACH  a spring on solid ground launches you to a reward ledge (nothing to lose)
      //         then crumbling slabs over a SAFE shallow pit: keep moving or drop 80 (and climb out)
      //  DEVELOP the same two over a LETHAL pit: spring → crumble → crumble → floating spring → ledge
      //  TEST   the drone over the landing ledge, a walker on the gate floor, then extract
      { x: 3676, y: 1000, w: 204, h: 100 },              // E floor below the turret block (T1000)
      { x: 3880, y: 1000, w: 80, h: 100, spring: 1400 }, // TEACH spring (safe), flush: run onto it
      { x: 3960, y: 1000, w: 180, h: 100 },
      { x: 4040, y: 660, w: 150, h: 20 },                //   its reward ledge (beside the arc's top: you come DOWN onto it)
      { x: 4140, y: 1080, w: 470, h: 20 },               // safe shallow pit (80 deep)
      { x: 4160, y: 1000, w: 130, h: 20, crumble: true },// TEACH crumbling slabs over it (20 gaps: a run carries you)
      { x: 4310, y: 1000, w: 130, h: 20, crumble: true },
      { x: 4460, y: 1000, w: 130, h: 20, crumble: true },
      { x: 4610, y: 1000, w: 70, h: 100 },               // F ledge before the lethal pit (4760–5530)
      { x: 4680, y: 1000, w: 80, h: 100, spring: 1320 }, // DEVELOP spring (flush, at the brink)
      { x: 4870, y: 760, w: 140, h: 20, crumble: true },
      { x: 5090, y: 720, w: 130, h: 20, crumble: true },
      { x: 5290, y: 800, w: 90, h: 20, spring: 1380 },   // the floating spring
      { x: 5520, y: 500, w: 200, h: 20 },                // landing ledge (drone)
      { x: 5530, y: 1000, w: 446, h: 100 }               // gate floor (T1000)
    ],
    tanks: [{ id: 's2', x: 1838, y: 216 }],
    // grid taps: right after the lift, before the moving bridge over the lethal pit (9 falls in one run went back past the
    // siege room — playtest-flaws), at the act III gate
    grids: [{ x: 1820, y: 1000 }, { x: 2560, y: 1000 }, { x: 3760, y: 1000 }],
    switches: [
      { x: 1765, y: 950, power: 'lift', burst: true },   // tight behind the wall → RADIAL only (in tap range from x≥1600)
      { x: 2470, y: 950, power: 'bridge' }
    ],
    capsules: [
      { x: 420, y: 930 }, { x: 1005, y: 975 },           // run-in · dash-gap pickup
      { x: 1720, y: 350 },                               // wall top (lift reward)
      { x: 2250, y: 960 }, { x: 2735, y: 950 },          // drifter zone · on the bridge
      { x: 3290, y: 960, big: true },                    // chimney foot — fuel for the climb + shot
      { x: 4110, y: 620 },                               // spring reward ledge
      { x: 4385, y: 960 },                               // on the middle crumbling slab
      { x: 5620, y: 460, big: true }                     // the landing ledge: refuel after the pit
    ],
    enemies: [
      { x: 1300, y: 960, type: 'patrol', x1: 1180, x2: 1480 },     // B walker (on the lower deck)
      { x: 2150, y: 920, type: 'shielded', x1: 2000, x2: 2400 },   // TWIST drifter (needs a radial)
      { x: 2880, y: 860, type: 'float', x1: 2760, x2: 3000 },      // floater over the lethal pit
      { x: 3470, y: 556, type: 'shooter', hp: 900, w: 50, h: 64 }, // TEST: turret on the block
      { x: 5600, y: 400, type: 'float', x1: 5530, x2: 5710 },      // ACT III: drone over the landing ledge
      { x: 5700, y: 960, type: 'patrol', x1: 5600, x2: 5880 },     //   and a walker on the gate floor
      { x: 5790, y: 930, type: 'shielded', x1: 5760, x2: 5830, guardian: true } // the GUARDIAN (a burst pops its shield first)
    ],
    exit: { x: 5900, y: 880, w: 56, h: 120 },
    tutorial: [{ x: 1640, y: 820, skill: 'radial' }, { x: 3282, y: 940, skill: 'walljump', w: 70, h: 300 }],
    // the painted burst sign before the lift's switch behind the wall (owner, 5 Dec 2026: as at Gap Run's vault)
    signs: [{ x: 1470, y: 1000, kind: 'burst' }]
  }),

  // ── 3 ── BOSS I: GUNNER — height is safety, height is damage ──────────────
  // The gunner sways across the ceiling; a Max Power band only reaches it from
  // the high perches. Two wall-top perches (wall-jump the arena walls) join the
  // mid ones, so the fight is: climb, charge, jump the volley, release.
  (() => {
    const l = bossArena(3, 'Gunner', 1, 'gunner');
    l.noOvercharge = true; // the crack drops refuel, never tip you OVERPOWERED (boss-contact immunity)
    // every perch 30 % shorter (owner, 5 Dec 2026): the Gunner's fireballs find gaps past them instead of all dying on the
    // stone. The floating ones keep their centres, the wall-top ones stay against their walls.
    for (const p of l.platforms) if (!p.wall && !p.bound && p.w < l.w * 0.8) { p.x += p.w * 0.15; p.w *= 0.7; }
    l.platforms.push({ x: 24, y: 200, w: 77, h: 20 }, { x: 1299, y: 200, w: 77, h: 20 });
    l.bossName = 'GUNNER'; l.bossTitle = 'artillery core · unit 01';
    // 6 health bars: every shot wears them down in proportion to its charge (chips count), so a first boss is longer
    // but never a grind; each bar torn off still tightens its volley.
    l.boss.armor = 6;
    // full-charge icons in the air either side (roadmap #13: players did not take the hint that a charged shot beats it)
    l.chargeHints = [{ x: 210, y: 470 }, { x: 1190, y: 470 }];
    return l;
  })(),

  // ── 4 ── THRESHOLD — platforms that exist only at or above 50 % Volt ───────
  //  The gimmick turns Volt into the floor itself: every shot you take can take
  //  the ground away. The HUD meter marks the 50 % line on this stage.
  //  TEACH   a Threshold bridge holds you at full Volt. Then two crystal plugs
  //          seal a low corridor: each needs a Max Power shot (35 %), so you come
  //          out near 30 % — and the next bridge is GONE. You drop into a SAFE
  //          pit stocked with capsules; refuel past 50 % and the bridge returns.
  //  DEVELOP a walker and a floater on solid ground; an optional climb up two
  //          Threshold steps to a big capsule (the detour rewards staying high).
  //  TWIST   a SURGE WALL: solid while you are at or above 50 %. The rule is the
  //          same, the want is reversed — you spend on purpose to get through.
  //  TEST    Threshold stepping stones over a lethal pit, under turret fire;
  //          a refuel cache waits right after the wall. Then an OVERCHARGE
  //          cache tips you past 110 % into OVERPOWERED for the rush through
  //          the gate turret to the extraction gate (stage 5 builds on it).
  mk({
    id: 4, name: 'Threshold', w: 7600, h: 1000, spawn: { x: 120, y: 700 }, facing: 1,
    platforms: [
      { x: 0, y: 0, w: 24, h: 1000, wall: true, bound: true },
      { x: 7576, y: 0, w: 24, h: 1000, wall: true, bound: true },
      { x: 0, y: 760, w: 560, h: 240 },                                  // A spawn (T760)
      { x: 560, y: 880, w: 400, h: 120 },                                // pit 1 floor (safe)
      { x: 560, y: 760, w: 400, h: 16, minVolt: 50 },                    // TEACH bridge 1
      { x: 960, y: 760, w: 500, h: 240 },                                // B (T760)
      { x: 1080, y: 0, w: 360, h: 600 },                                 // low ceiling over the plug corridor
      { x: 1460, y: 880, w: 440, h: 120 },                               // pit 2 floor (safe, capsules)
      { x: 1460, y: 760, w: 350, h: 16, minVolt: 50 },                   // TEACH bridge 2 (gap 1810–1900 to climb out)
      { x: 1900, y: 760, w: 1100, h: 240 },                              // C (T760) develop + twist
      { x: 2150, y: 630, w: 130, h: 16, minVolt: 50 },                   // detour step 1
      { x: 2330, y: 500, w: 130, h: 16, minVolt: 50 },                   // detour step 2 (big capsule)
      { x: 2760, y: 440, w: 28, h: 320, minVolt: 50 },                   // TWIST surge wall (T440 — above a double jump)
      { x: 3055, y: 760, w: 140, h: 16, minVolt: 50 },                   // TEST stone 1 (lethal pit 3000–3640, 55 gaps:
      { x: 3250, y: 760, w: 140, h: 16, minVolt: 50 },                   //   a natural run-jump lands on the next stone,
      { x: 3445, y: 760, w: 140, h: 16, minVolt: 50 },                   //   the tension is the Volt line and the turret)
      { x: 3640, y: 760, w: 960, h: 240 },                               // D (T760): the OVERPOWERED rush floor
      // ── ACT II "the spring tower" (new concepts: UPDRAFT, SKY STRIKE; springs + crumbles develop) ──
      //  The OP window ends on the rush floor; then a lethal pit with ONE way up:
      //  spring → crumbling ledge → an updraft column (falling into it is forgiven: it lifts you)
      //  → a ledge under a sky strike (cross between bolts) → crumble → floating spring → the top.
      { x: 4600, y: 760, w: 100, h: 240, spring: 1300 },                 // S1 (flush, at the brink)
      { x: 4760, y: 540, w: 140, h: 20, crumble: true },                 // A (beside the spring's arc top)
      { x: 5060, y: 260, w: 170, h: 20 },                                // B (sky strike)
      { x: 5290, y: 330, w: 130, h: 20, crumble: true },                 // C
      { x: 5480, y: 560, w: 100, h: 20, spring: 1360 },                  // D floating spring
      { x: 5680, y: 240, w: 300, h: 20 },                                // E the top (reward)
      // ── ACT III "blackout" (new concept: the CHASE): the storm wall wakes at 6000 ──
      { x: 5700, y: 760, w: 650, h: 240 },                               // F1
      { x: 6380, y: 760, w: 120, h: 20, crumble: true },                 // crumble bridge over a lethal gap
      { x: 6550, y: 760, w: 120, h: 20, crumble: true },
      { x: 6700, y: 760, w: 370, h: 240 },                               // F2
      { x: 6860, y: 600, w: 180, h: 20 },                                // shelter girder: duck under it as the strike falls
      { x: 7070, y: 760, w: 80, h: 240, spring: 1150 },                  // spring onto the last block (flush)
      { x: 7150, y: 760, w: 426, h: 240 },                               // F3
      { x: 7150, y: 560, w: 200, h: 200 }                                // the last block (T560)
    ],
    tanks: [{ id: 's4', x: 2395, y: 466 }],
    grids: [{ x: 1960, y: 760 }, { x: 3665, y: 760 }, { x: 5780, y: 760 }],                  // grid taps: after the plugs, after the tower (before the chase)                              // top of the detour
    breakables: [
      { x: 1180, y: 600, w: 30, h: 160, hp: 600 },                       // plug 1 — Max Power only
      { x: 1330, y: 600, w: 30, h: 160, hp: 600 }                        // plug 2
    ],
    capsules: [
      { x: 1540, y: 850 }, { x: 1620, y: 850 }, { x: 1700, y: 850 },     // pit 2: the refuel
      { x: 1780, y: 850, big: true },
      // (the detour's reward is the energy tank below — a big capsule would tip you OVERPOWERED, whose dash phases the surge wall)
      { x: 2860, y: 720, big: true }, { x: 2930, y: 720, big: true },    // after the wall: fuel for the stones
      { x: 3700, y: 720, big: true }, { x: 3750, y: 690, big: true },    // OVERCHARGE cache → OVERPOWERED
      { x: 3800, y: 720, big: true },                                    //   (+90: past 110 % from anywhere above 20 %)
      { x: 5830, y: 200, big: true },                                    // the tower top
      { x: 6100, y: 720 }, { x: 6780, y: 720 }                           // the chase: fuel on the run
    ],
    enemies: [
      { x: 2100, y: 720, type: 'patrol', x1: 2000, x2: 2300 },          // develop walker
      { x: 2520, y: 600, type: 'float', x1: 2470, x2: 2650 },           // develop floater
      { x: 3880, y: 696, type: 'shooter', hp: 900, w: 50, h: 64 },       // gate turret (fires across the stones)
      { x: 4150, y: 720, type: 'patrol', x1: 4000, x2: 4350 },           // the OP rush: break them on contact
      { x: 4500, y: 720, type: 'charger', x1: 4380, x2: 4690 },
      { x: 4300, y: 600, type: 'float', x1: 4200, x2: 4500 },
      { x: 5820, y: 150, type: 'float', x1: 5720, x2: 5940 },            // the tower top's drone
      { x: 7330, y: 664, type: 'tank', hp: 600, w: 96, h: 96, guardian: true } // the GUARDIAN before the gate
    ],
    updrafts: [{ x: 4900, y: 120, w: 110, h: 880 }],                     // the tower's wind column (it also saves a fall)
    strikes: [
      { x: 5060, w: 170, period: 2.4 },                                  // over ledge B
      { x: 6860, w: 180, period: 1.9 }                                   // over the chase: shelter under the girder
    ],
    chase: { x0: 5300, trigger: 6000, speed: 230, end: 7470 },
    // a BURST passage: a shutter seals the long floor and its switch sits just behind it: the wave passes the wall (stage 2's lesson, again)
    doors: [{ id: 'r4', x: 3980, y: 60, w: 28, h: 700 }],
    switches: [{ x: 4070, y: 710, door: 'r4', burst: true }],
    exit: { x: 7480, y: 640, w: 56, h: 120 },
    tutorial: []
  }),

  // ── 5 ── SEALED VAULT — the OVERPOWERED dash phases the vault seals ─────────
  //  Overcharge past 110 % → OVERPOWERED: triple speed, enemies break on contact,
  //  and the dash phases INTERIOR walls. It drains 5 %/s, so it is a window.
  //  TEACH   at spawn, two big capsules tip you OVERPOWERED and the first seal
  //          stands right there with nothing around it: dash, and you are through.
  //  DEVELOP a mover over a pit, then a shielded drifter and a charger on the
  //          mid floor (moved off the spawn floor: no damage in the first beats).
  //  TWIST   the wall-climb set piece: a turret on the zig-zag that a Max Power
  //          shot from the ledge ABOVE it kills (from the floor it passes under);
  //          a big capsule waits on the top landing.
  //  TEST    the overcharge cache sits on the high road, ~900 units and a drop
  //          from the final seal: load up, then run the descent and the chargers
  //          on the gate floor before the OVERPOWERED window (~10 s) closes.
  mk({
    id: 5, name: 'Sealed Vault', w: 6200, h: 1100, spawn: { x: 120, y: 940 }, facing: 1,
    legend: ['dash'],
    platforms: [
      ...bounds(6200, 1100, 1040),
      { x: 0, y: 1040, w: 760, h: 60 },                 // start floor (T1040)
      { x: 640, y: 0, w: 60, h: 960, bound: true },     // TEACH seal: wall from the top to body height
      { x: 780, y: 980, w: 160, h: 24, move: { x2: 1020, y2: 980, period: 2.8 } }, // mover over the pit
      { x: 1040, y: 1040, w: 520, h: 60 },              // mid floor (T1040)
      { x: 1560, y: 360, w: 26, h: 680, wall: true },   // tall climb wall
      { x: 1380, y: 900, w: 150, h: 22 },               // climb zig-zag
      { x: 1180, y: 780, w: 150, h: 22 },
      { x: 1380, y: 660, w: 150, h: 22 },
      { x: 1180, y: 540, w: 150, h: 22 },
      { x: 1300, y: 420, w: 320, h: 22 },               // top landing (reward)
      { x: 1700, y: 520, w: 200, h: 22 },               // high road back down
      { x: 1980, y: 640, w: 200, h: 22 },
      { x: 2200, y: 1040, w: 1400, h: 60 },             // gate floor (T1040), now the vault's inner hall
      // ── ACT II "the shaft": an updraft lifts you to the broken roof ──
      { x: 3780, y: 300, w: 30, h: 800, wall: true },   // the shaft's far wall
      // ── ACT III "the storm roof": a girder walk under sky strikes, one crumbling span ──
      { x: 3810, y: 300, w: 340, h: 22 },               // C1
      { x: 4150, y: 300, w: 120, h: 22, crumble: true },// crumbling span
      { x: 4270, y: 300, w: 330, h: 22 },               // C2
      { x: 4040, y: 170, w: 90, h: 16 },                // shelter over the first strike
      // ── ACT IV "the alarm": an OVERPOWERED cache, then the storm wall chases you out ──
      { x: 4600, y: 1040, w: 600, h: 60 },              // H1
      { x: 5220, y: 1040, w: 120, h: 22, crumble: true },
      { x: 5370, y: 1040, w: 120, h: 22, crumble: true },
      { x: 5500, y: 1040, w: 120, h: 60 },              // H2
      { x: 5620, y: 1040, w: 60, h: 60, spring: 1250 }, // spring over the last block (flush)
      { x: 5680, y: 1040, w: 496, h: 60 },
      { x: 5700, y: 780, w: 160, h: 260 },              // the last block (T780)
      { x: 2600, y: 0, w: 120, h: 960, bound: true }    // TEST seal (top → just above floor)
    ],
    tanks: [{ id: 's5', x: 1500, y: 386 }],
    grids: [{ x: 2800, y: 1040 }, { x: 4640, y: 1040 }],              // grid taps: past the seal, before the alarm            // the top landing, clear of the climb wall that pokes through it
    // the seals: non-breakable, non-boundary plugs at body height. bound:false →
    // only the OVERPOWERED dash phases them; nothing gets over or under.
    blockers: [
      { x: 640, y: 960, w: 60, h: 80, bound: false },   // TEACH seal
      { x: 2600, y: 960, w: 120, h: 80, bound: false }  // TEST seal
    ],
    capsules: [
      { x: 420, y: 1000, big: true }, { x: 520, y: 1000, big: true },   // TEACH: tip past 110 %
      { x: 900, y: 930 },                                                // on the mover's run
      { x: 1400, y: 380, big: true },                                    // top-landing reward
      { x: 1730, y: 480, big: true }, { x: 1800, y: 480, big: true },    // TEST cache on the high road:
      { x: 1870, y: 480, big: true },                                    //   the window opens here, the seal is ~900 away
      { x: 2820, y: 1000, big: true },                                   // reward past the seal
      { x: 4450, y: 260 },                                               // on the storm roof
      { x: 4700, y: 1000, big: true }, { x: 4760, y: 1000, big: true },  // the alarm cache: tip OVERPOWERED,
      { x: 4820, y: 1000, big: true },                                   //   then run (the wall wakes at 4900)
      { x: 5950, y: 1000 }                                               // the last stretch
    ],
    enemies: [
      { x: 1250, y: 960, type: 'shielded', x1: 1120, x2: 1360 },  // DEVELOP drifter (Radial, or OP contact)
      { x: 1450, y: 1000, type: 'charger', x1: 1200, x2: 1540 },
      { x: 1400, y: 596, type: 'shooter', hp: 900, w: 50, h: 64 },// TWIST turret on the zig-zag
      { x: 2350, y: 960, type: 'shielded', x1: 2260, x2: 2540 },  // TEST gauntlet
      { x: 2450, y: 1000, type: 'charger', x1: 2260, x2: 2560 },
      { x: 3200, y: 960, type: 'shielded', x1: 3050, x2: 3400 },  // the inner hall
      { x: 3450, y: 1000, type: 'patrol', x1: 3300, x2: 3580 },
      { x: 5100, y: 1000, type: 'charger', x1: 4950, x2: 5190 },  // the alarm run
      { x: 5600, y: 1000, type: 'patrol', x1: 5510, x2: 5690 },
      { x: 5990, y: 976, type: 'shooter', hp: 900, w: 50, h: 64, guardian: true } // the GUARDIAN before the gate
    ],
    updrafts: [{ x: 3620, y: 260, w: 150, h: 840 }],             // the shaft
    strikes: [
      { x: 4000, w: 150, period: 2.2 },                            // the first one has a shelter girder above
      { x: 4330, w: 150, period: 2.2, phase: 1.1 }                 // the second: time it
    ],
    chase: { x0: 4300, trigger: 4900, speed: 260, end: 6080 },
    exit: { x: 6100, y: 920, w: 56, h: 120 },
    tutorial: []
  }),

  // ── 6 ── BOSS II: Storm Flutter (diver — charge-dives your height) ────
  // Tier-default 4 plates. Its dive costs 16 % (bossDiveDrain): the height lock is
  // telegraphed, so the fight is "read the lane, get out of it, punish the
  // recovery climb". Sim (tests/volt/bossFight, a bot that holds its charge and
  // steps out of the lane): 9 of 10 wins, median 55 s, 0.6 deaths per run.
  (() => {
    // The diver locks your HEIGHT and dives that lane. Two storm updrafts at the walls
    // are the escape hatches: ride one to change lanes fast (and climb to the high
    // perches without a double jump), then punish its recovery climb from up there.
    const l = bossArena(6, 'Storm Flutter', 2, 'diver');
    l.updrafts = [{ x: 30, y: 150, w: 80, h: 530 }, { x: 1290, y: 150, w: 80, h: 530 }];
    return l;
  })(),

  // ── 7 ── Capacitor Run (island-hop over death-pits; movers + perched turrets) ─
  // MMX "ride the platforms" stage: chain jumps and moving platforms across
  // bottomless pits, dodging floaters in the gaps and turrets on high perches.
  //  ACT I    the movers (the original run).
  //  ACT II   crumbling slabs, taught over a SAFE pit, then over the void.
  //  ACT III  an island under a sky strike (the girder is the shelter), a mover,
  //           and a floor spring to a high ledge.
  //  ACT IV   the updraft column, two falling slabs, and the storm floor.
  mk({
    id: 7, name: 'Capacitor Run', w: 8200, h: 900, spawn: { x: 120, y: 640 }, facing: 1,
    platforms: [
      ...bounds(8200, 900, 760),
      { x: 2790, y: 320, w: 120, h: 22 },   // SECRET: above the mover-3 ledge, off the route
      { x: 0, y: 760, w: 560, h: 140 },                 // start island (T760)
      { x: 760, y: 700, w: 260, h: 200 },               // island 2 (T700)
      { x: 1060, y: 660, w: 150, h: 24, move: { x2: 1200, y2: 660, period: 2.6 } }, // mover 1
      { x: 1260, y: 760, w: 300, h: 140 },              // island 3 (T760)
      { x: 1620, y: 700, w: 150, h: 24, move: { x2: 1760, y2: 700, period: 2.8 } }, // mover 2
      { x: 1900, y: 700, w: 360, h: 200 },              // island 4 (T700)
      { x: 2060, y: 560, w: 160, h: 22 },               // turret perch (T560)
      { x: 2300, y: 640, w: 150, h: 24, move: { x2: 2460, y2: 640, period: 2.4 } }, // mover 3
      { x: 2520, y: 760, w: 360, h: 140 },              // island 5 (T760)
      { x: 3120, y: 760, w: 680, h: 140 },              // floor F1 (grid tap)
      // act II: TEACH slabs over a safe pit, then DEVELOP over the void
      { x: 3800, y: 850, w: 500, h: 50 },               // the safe pit floor
      { x: 3810, y: 760, w: 150, h: 22, crumble: true },
      { x: 3975, y: 760, w: 150, h: 22, crumble: true },
      { x: 4140, y: 760, w: 145, h: 22, crumble: true },
      { x: 4300, y: 760, w: 320, h: 140 },              // F2
      { x: 4740, y: 730, w: 120, h: 22, crumble: true },
      { x: 4980, y: 700, w: 120, h: 22, crumble: true },
      // act III: the strike island, a mover, the spring
      { x: 5220, y: 740, w: 340, h: 160 },              // strike island
      { x: 5230, y: 580, w: 130, h: 22 },               // its shelter girder
      { x: 5640, y: 740, w: 150, h: 24, move: { x2: 5800, y2: 740, period: 2.6 } },
      { x: 5990, y: 760, w: 260, h: 140 },              // spring island (grid tap)
      { x: 6250, y: 760, w: 80, h: 140, spring: 1250 },
      { x: 6480, y: 520, w: 180, h: 22 },               // L1: land coming DOWN
      // act IV: the updraft column, the descent, the storm floor
      { x: 6900, y: 280, w: 190, h: 22 },               // L2
      { x: 7180, y: 390, w: 120, h: 22, crumble: true },
      { x: 7360, y: 500, w: 120, h: 22, crumble: true },
      { x: 7520, y: 760, w: 680, h: 140 },              // final floor
      { x: 1300, y: 580, w: 160, h: 22 },               // high-ledge cap
      { x: 2600, y: 580, w: 160, h: 22 }
    ],
    tanks: [{ id: 's7', x: 2850, y: 292 }],
    capsules: [
      { x: 880, y: 660 }, { x: 1130, y: 620 },
      { x: 1380, y: 540 },
      { x: 2000, y: 660 }, { x: 2080, y: 520 },
      { x: 2680, y: 540 }, { x: 2700, y: 720 },
      { x: 2600, y: 520, big: true }, { x: 3400, y: 720, big: true },
      { x: 4050, y: 720 }, { x: 4920, y: 640 }, { x: 5295, y: 540 },
      { x: 6570, y: 480 }, { x: 6990, y: 240, big: true }, { x: 7660, y: 720 }
    ],
    enemies: [
      // (the start island and pit 1 are enemy-free: the first hop is the lesson)
      { x: 880, y: 660, type: 'patrol', x1: 800, x2: 980 },       // island 2 walker (T700)
      { x: 1380, y: 696, type: 'shooter', hp: 900, w: 50, h: 64 },// island-3 turret
      { x: 2080, y: 500, type: 'shooter', hp: 1800, w: 54, h: 60 },// perch turret
      { x: 2000, y: 620, type: 'shielded', x1: 1920, x2: 2200 },  // island-4 drifter
      { x: 2700, y: 720, type: 'charger', x1: 2540, x2: 2860 },   // island 5
      { x: 3000, y: 640, type: 'float', x1: 2900, x2: 3100 },     // floater over final pit
      { x: 3350, y: 720, type: 'charger', x1: 3180, x2: 3520 },   // F1
      { x: 4900, y: 580, type: 'float', x1: 4820, x2: 5000 },      // over the void slabs
      { x: 5440, y: 700, type: 'patrol', x1: 5380, x2: 5530 },     // lure it into the strike
      { x: 6580, y: 380, type: 'float', x1: 6520, x2: 6700 },
      { x: 7760, y: 720, type: 'patrol', x1: 7660, x2: 7880 },
      { x: 7960, y: 664, type: 'tank', hp: 600, w: 96, h: 96, guardian: true }, // the GUARDIAN: the gate stays sealed until it falls
      { x: 8100, y: 720, type: 'charger', x1: 7900, x2: 8150 }
    ],
    grids: [{ x: 1960, y: 700 }, { x: 3250, y: 760 }, { x: 4420, y: 760 }, { x: 6070, y: 760 }],
    updrafts: [{ x: 6720, y: 160, w: 140, h: 740 }],
    strikes: [
      { x: 5240, w: 110, period: 2.4 },                            // the girder takes it: shelter, shown safely
      { x: 5400, w: 130, period: 2.4, phase: 1.2 },                // the open half: time it
      { x: 7680, w: 140, period: 2.2 }
    ],
    // a BURST passage on the F-floor: the shutter's switch is behind it
    doors: [{ id: 'r7', x: 3640, y: 60, w: 28, h: 700 }],
    switches: [{ x: 3720, y: 710, door: 'r7', burst: true }],
    exit: { x: 8080, y: 640, w: 56, h: 120 },
    tutorial: []
  }),

  // ── 8 ── Substation (two-switch AND-gate + breakable vault + mover-lift) ─
  // MMX hunt: the exit gate stays sealed until BOTH switches are thrown — one up
  // a left wall-climb (with a breakable-wall big-cap VAULT off the top), one up a
  // vertical mover-lift. Then cross the pit to the exit. Turrets + a drifter +
  // a timed spike strip keep the route honest.
  //  ACT II   slabs over the void, then a SECOND gate: a floor spring throws you
  //           to the ledge that holds its switch.
  //  ACT III  the strike yard (a girder to learn under, an open column to time),
  //           then an updraft over the last pit to the relay roof and the exit.
  mk({
    id: 8, name: 'Substation', w: 7100, h: 900, spawn: { x: 120, y: 640 }, facing: 1,
    platforms: [
      ...bounds(7100, 900, 760),
      { x: 280, y: 190, w: 120, h: 22 },   // SECRET: high over the breakable vault
      { x: 0, y: 760, w: 2080, h: 140 },                // floor 1 (up to the gate)
      { x: 2108, y: 760, w: 800, h: 140 },              // floor 2 (past the gate)
      { x: 3200, y: 760, w: 500, h: 140 },              // F3 (pit 2908..3200, grid tap)
      // act II: the crumble bridge and the second gate
      { x: 3790, y: 760, w: 140, h: 22, crumble: true },
      { x: 4010, y: 760, w: 190, h: 22, crumble: true },
      { x: 4200, y: 760, w: 180, h: 140 },
      { x: 4380, y: 760, w: 80, h: 140, spring: 1250 },  // flush spring to switch 3
      { x: 4460, y: 760, w: 1140, h: 140 },             // floor: ledge, gate, strike yard
      { x: 4540, y: 520, w: 130, h: 22 },               // switch-3 ledge
      { x: 4700, y: 0, w: 28, h: 640, wall: true, bound: true }, // second gate pillar
      // act III: the strike yard, the updraft, the relay roof
      { x: 4880, y: 580, w: 170, h: 22 },               // shelter girder
      { x: 5990, y: 300, w: 220, h: 22 },               // relay roof ledge
      { x: 6300, y: 760, w: 800, h: 140 },              // exit floor
      { x: 2080, y: 0, w: 28, h: 640, wall: true, bound: true }, // gate pillar (door fills 640..760)
      { x: 480, y: 400, w: 216, h: 22 },                // VAULT cap-nook ledge (behind breakable)
      { x: 720, y: 400, w: 220, h: 22 },                // switch-1 platform
      { x: 700, y: 640, w: 160, h: 22 },                // climb step
      { x: 900, y: 520, w: 160, h: 22 },                // climb step
      { x: 1500, y: 640, w: 160, h: 24, move: { x2: 1500, y2: 380, period: 3.2 } }, // mover-lift to switch 2
      { x: 1680, y: 360, w: 220, h: 22 },               // switch-2 platform
      { x: 2960, y: 700, w: 150, h: 24, move: { x2: 3120, y2: 700, period: 2.6 } }, // mover over end pit
      { x: 2950, y: 560, w: 180, h: 22 }                // high perch (big-cap reward)
    ],
    breakables: [{ x: 696, y: 280, w: 20, h: 120 }],    // shoot it to open the vault nook
    doors: [{ id: 'g1', x: 2080, y: 640, w: 28, h: 120 }, { id: 'g2', x: 4700, y: 640, w: 28, h: 120 }, { id: 'r8', x: 5000, y: 60, w: 28, h: 700 }],
    switches: [{ x: 800, y: 380, door: 'g1' }, { x: 1780, y: 340, door: 'g1' }, { x: 4652, y: 500, door: 'g2' }, { x: 5080, y: 710, door: 'r8', burst: true }], // r8: a BURST passage, the switch is behind the shutter
    traps: [{ x: 1450, y: 740, w: 180, h: 20, period: 2.0, phase: 0.3 }],
    tanks: [{ id: 's8', x: 340, y: 162 }],
    capsules: [
      { x: 780, y: 600 }, { x: 900, y: 480 },
      { x: 540, y: 360, big: true }, { x: 620, y: 360, big: true }, // vault reward
      { x: 1780, y: 320 }, { x: 1500, y: 560 },
      { x: 2300, y: 720 }, { x: 2700, y: 720 },
      { x: 2950, y: 520, big: true }, { x: 3450, y: 720, big: true },
      { x: 4060, y: 720 }, { x: 4965, y: 540 }, { x: 5805, y: 420 },
      { x: 6100, y: 260, big: true }, { x: 6450, y: 720 }
    ],
    enemies: [
      { x: 1200, y: 720, type: 'charger', x1: 1120, x2: 1420 },  // floor 1 (T760), past the climb — not at spawn
      { x: 1100, y: 660, type: 'shielded', x1: 1000, x2: 1300 }, // floor-1 drifter
      { x: 760, y: 336, type: 'shooter', hp: 900, w: 50, h: 64 },// guards switch 1
      { x: 2400, y: 720, type: 'charger', x1: 2200, x2: 2620 },  // floor 2
      { x: 2700, y: 700, type: 'shooter', hp: 1800, w: 54, h: 60 },
      { x: 3050, y: 640, type: 'float', x1: 2960, x2: 3140 },    // floater over end pit
      { x: 3350, y: 720, type: 'charger', x1: 3220, x2: 3520 },  // F3
      { x: 4000, y: 620, type: 'float', x1: 3880, x2: 4120 },
      { x: 4900, y: 720, type: 'patrol', x1: 4820, x2: 5040 },
      { x: 5300, y: 720, type: 'shielded', x1: 5180, x2: 5460 },
      { x: 5520, y: 696, type: 'shooter', hp: 900, w: 50, h: 64 },
      { x: 6600, y: 720, type: 'charger', x1: 6450, x2: 6800 },
      { x: 6850, y: 664, type: 'tank', hp: 600, w: 96, h: 96, guardian: true } // the GUARDIAN
    ],
    grids: [{ x: 2160, y: 760 }, { x: 3420, y: 760 }, { x: 5480, y: 760 }],
    updrafts: [{ x: 5730, y: 180, w: 150, h: 720 }],
    strikes: [
      { x: 4900, w: 130, period: 2.4 },                            // the girder takes it
      { x: 5160, w: 140, period: 2.4, phase: 1.2 }                 // the open column
    ],
    exit: { x: 7000, y: 640, w: 56, h: 120 },
    tutorial: []
  }),

  // ── 9 ── BOSS III: Bastion Flicker (warden — blinks + boomerangs, relay shield) ─
  // Two bastion launch pads in the corners, flush with the floor: a bounce
  // carries you level with the side relays, and out from under a boomerang.
  (() => {
    const l = bossArena(9, 'Bastion Flicker', 3, 'warden');
    l.platforms.splice(0, 1,
      { x: 0, y: 680, w: 30, h: 80, wall: false },
      { x: 30, y: 680, w: 80, h: 80, spring: 1250, wall: false },
      { x: 110, y: 680, w: 1180, h: 80, wall: false },
      { x: 1290, y: 680, w: 80, h: 80, spring: 1250, wall: false },
      { x: 1370, y: 680, w: 30, h: 80, wall: false });
    return l;
  })(),

  // ── 10 ── Cascade (3-layer serpentine — climb each layer by WALL-JUMP) ─────
  // A complex stack: traverse the BOTTOM right, WALL-JUMP up Shaft A to the MID
  // layer, traverse it left (RADIAL through the gate wall to throw the hidden
  // switch and open the door), WALL-JUMP up Shaft B to the TOP, traverse right
  // over a mover + a DASH-gap to the exit. Beam-breakable secret vault on the
  // bottom; dense chargers/turrets/shielded/tank/float throughout.
  //  ACT IV  the storm gantry past the top layer: slabs over the drop, the
  //          strike deck, a spring to a high ledge, and one updraft that runs
  //          the whole height (a fall into it is forgiven).
  mk({
    id: 10, name: 'Cascade', w: 5800, h: 1700, spawn: { x: 120, y: 1560 }, facing: 1,
    platforms: [
      ...bounds(5800, 1700, 1640),
      { x: 60, y: 1330, w: 130, h: 22 },   // SECRET: back over the bottom vault, behind the start
      { x: 2976, y: 500, w: 24, h: 1200, wall: true, bound: true }, // closes the lower layers off
      // ===== BOTTOM layer (go right) T1640 =====
      { x: 0, y: 1640, w: 820, h: 60 },                 // B1
      { x: 1060, y: 1640, w: 760, h: 60 },              // B2 (pit 820..1060 → mover m1)
      { x: 2040, y: 1640, w: 936, h: 60 },              // B3 (pit 1820..2040 jump → Shaft A)
      { x: 840, y: 1580, w: 150, h: 24, move: { x2: 980, y2: 1580, period: 2.6 } }, // m1
      { x: 1300, y: 1500, w: 160, h: 22 }, { x: 1560, y: 1400, w: 160, h: 22 }, // detours/caps
      { x: 300, y: 1500, w: 180, h: 22 }, { x: 500, y: 1500, w: 200, h: 22 },   // beam vault A | nook B
      { x: 2820, y: 1040, w: 24, h: 480, wall: true },  // SHAFT A left wall (bottom gap 1520..1640)
      // ===== MID layer (go left) T1040, continuous floor 24..2820 =====
      { x: 24, y: 1040, w: 180, h: 60 },                // Shaft B channel base
      { x: 200, y: 1040, w: 2620, h: 60 },
      { x: 1240, y: 560, w: 28, h: 380, wall: true, bound: true }, // MID GATE wall (stops at door top; door fills 940..1040)
      { x: 1700, y: 560, w: 150, h: 24, move: { x2: 1700, y2: 800, period: 3 } }, // vertical cap-lift
      { x: 180, y: 440, w: 24, h: 500, wall: true },    // SHAFT B right wall (bottom gap 940..1040)
      // ===== TOP layer (go right) T440 =====
      { x: 210, y: 440, w: 550, h: 60 },                // T1 (Shaft B tops out beside it, open top)
      { x: 1020, y: 440, w: 680, h: 60 },               // T2 (pit 760..1020 → mover tm1)
      { x: 1960, y: 440, w: 1240, h: 60 },              // T3 (DASH-gap 1700..1960 → the gantry)
      { x: 800, y: 380, w: 150, h: 24, move: { x2: 940, y2: 380, period: 2.6 } }, // tm1
      { x: 1300, y: 300, w: 160, h: 22 },               // top cap perch
      // ===== the storm gantry =====
      { x: 3290, y: 440, w: 140, h: 22, crumble: true },
      { x: 3500, y: 440, w: 190, h: 22, crumble: true },
      { x: 3710, y: 440, w: 590, h: 60 },               // strike deck
      { x: 3890, y: 290, w: 170, h: 22 },               // its shelter
      { x: 4300, y: 440, w: 80, h: 60, spring: 1250 },
      { x: 4470, y: 190, w: 190, h: 22 },               // high ledge
      { x: 5040, y: 210, w: 200, h: 22 },               // beyond the updraft
      { x: 5340, y: 440, w: 436, h: 60 }                // exit deck
    ],
    breakables: [{ x: 480, y: 1380, w: 20, h: 120 }],   // beam through it to open the bottom vault
    doors: [{ id: 'gd1', x: 1240, y: 940, w: 28, h: 100 }],
    switches: [{ x: 1215, y: 1000, door: 'gd1', burst: true }],      // tucked behind the gate wall → RADIAL only
    traps: [
      { x: 1340, y: 1620, w: 160, h: 20, period: 1.8, phase: 0 },   // bottom
      { x: 1200, y: 420, w: 160, h: 20, period: 1.8, phase: 0.5 }   // top
    ],
    tanks: [{ id: 's10', x: 108, y: 1302 }],
    capsules: [
      { x: 1380, y: 1460 }, { x: 1620, y: 1360 },
      { x: 580, y: 1460, big: true }, { x: 650, y: 1460, big: true }, // vault reward
      { x: 2500, y: 1000 }, { x: 1900, y: 960 }, { x: 1700, y: 520 },
      { x: 1380, y: 260 }, { x: 1800, y: 300 },
      { x: 2880, y: 400, big: true },
      { x: 3570, y: 400 }, { x: 3975, y: 250 }, { x: 4565, y: 150 },
      { x: 5140, y: 170, big: true }, { x: 5420, y: 400 }
    ],
    enemies: [
      // BOTTOM (B1 is enemy-free: no damage near spawn)
      { x: 1300, y: 1600, type: 'patrol', x1: 1100, x2: 1760 },
      { x: 1400, y: 1576, type: 'shooter', hp: 900, w: 50, h: 64 },
      { x: 2500, y: 1600, type: 'charger', x1: 2380, x2: 2640 },
      { x: 2700, y: 1544, type: 'tank', hp: 600, w: 96, h: 96 },
      { x: 2400, y: 1000, type: 'charger', x1: 2200, x2: 2520 },       // MID
      { x: 1900, y: 976, type: 'shooter', hp: 900, w: 50, h: 64 },
      { x: 1500, y: 960, type: 'shielded', x1: 1320, x2: 1700 },
      { x: 600, y: 1000, type: 'charger', x1: 300, x2: 1000 },
      { x: 620, y: 400, type: 'charger', x1: 520, x2: 720 },           // TOP
      { x: 1300, y: 376, type: 'shooter', hp: 900, w: 50, h: 64 },
      { x: 2300, y: 400, type: 'charger', x1: 2000, x2: 2700 },
      { x: 1800, y: 300, type: 'float', x1: 1700, x2: 1960 },
      { x: 3500, y: 300, type: 'float', x1: 3380, x2: 3640 },
      { x: 4160, y: 400, type: 'patrol', x1: 4080, x2: 4260 },
      { x: 5560, y: 400, type: 'charger', x1: 5460, x2: 5700 },
      { x: 5620, y: 376, type: 'shooter', hp: 900, w: 50, h: 64, guardian: true } // the GUARDIAN before the gate
    ],
    // a beacon at the head of every layer: a fall or a second death costs that layer, never the climb
    grids: [{ x: 2140, y: 1640 }, { x: 2740, y: 1040 }, { x: 300, y: 440 }, { x: 3080, y: 440 }, { x: 3760, y: 440 }],
    updrafts: [{ x: 4770, y: 80, w: 150, h: 1620 }],
    strikes: [
      { x: 3920, w: 120, period: 2.4 },
      { x: 4100, w: 140, period: 2.4, phase: 1.2 }
    ],
    exit: { x: 5690, y: 320, w: 56, h: 120 },
    tutorial: []
  }),

  // ── 11 ── Meltdown Approach (a vertical TOWER — climb it with everything) ──
  // Ascend bottom→top: WALL-JUMP up Shaft 1 to the MID tier, fight left, BEAM
  // through a breakable, RADIAL the switch behind the gate wall to open the door,
  // WALL-JUMP up Shaft 2 to the TOP tier, then clear a DASH-gap to the summit
  // exit. Every tier is packed (chargers/turrets/shielded/tank/float) over a long
  // fall — the climb itself is the gate, so there's no "jump up and leave".
  //  SUMMIT  the gantry out to the core: slabs over the drop, the strike deck,
  //          one great updraft, two falling slabs and the core floor.
  mk({
    id: 11, name: 'Meltdown Approach', w: 4600, h: 2200, spawn: { x: 150, y: 2040 }, facing: 1,
    platforms: [
      ...bounds(4600, 2200, 2140),
      { x: 400, y: 1790, w: 110, h: 22 },   // SECRET: back over the base tier detour
      { x: 1976, y: 1200, w: 24, h: 1000, wall: true, bound: true }, // closes the tower off
      // ===== BASE tier (T2140) =====
      { x: 0, y: 2140, w: 2000, h: 60 },
      { x: 600, y: 2020, w: 180, h: 22 }, { x: 900, y: 1920, w: 180, h: 22 }, // detours/caps
      { x: 1760, y: 1640, w: 24, h: 440, wall: true },  // SHAFT 1 left wall (bottom gap 2080..2140)
      // ===== MID tier (T1640, go left) =====
      { x: 24, y: 1640, w: 180, h: 60 },                // Shaft 2 channel base
      { x: 200, y: 1640, w: 1576, h: 60 },              // MID floor
      { x: 1240, y: 1160, w: 28, h: 380, wall: true, bound: true }, // MID GATE (stops at door top; door fills 1540..1640)
      { x: 760, y: 1480, w: 160, h: 22 },               // mid ledge/cap
      { x: 200, y: 1140, w: 24, h: 440, wall: true },   // SHAFT 2 right wall (bottom gap 1580..1640)
      // ===== TOP tier (T1140, go right) =====
      { x: 230, y: 1140, w: 710, h: 60 },               // T-left (Shaft 2 tops out beside it, open top)
      { x: 1160, y: 1140, w: 1040, h: 60 },             // T-right (DASH-gap 940..1160 → the summit)
      { x: 500, y: 1020, w: 160, h: 22 }, { x: 1500, y: 1020, w: 160, h: 22 }, // top caps
      // ===== the summit gantry =====
      { x: 2290, y: 1140, w: 130, h: 22, crumble: true },
      { x: 2490, y: 1100, w: 180, h: 22, crumble: true },
      { x: 2700, y: 1140, w: 540, h: 60 },              // strike deck
      { x: 2850, y: 990, w: 170, h: 22 },               // its shelter
      { x: 3580, y: 840, w: 210, h: 22 },               // beyond the updraft
      { x: 3870, y: 940, w: 120, h: 22, crumble: true },
      { x: 4060, y: 1040, w: 120, h: 22, crumble: true },
      { x: 4220, y: 1140, w: 356, h: 60 }               // the core floor
    ],
    breakables: [{ x: 900, y: 1520, w: 24, h: 120 }],   // MID: beam through it to keep going left
    doors: [{ id: 'g1', x: 1240, y: 1540, w: 28, h: 100 }],
    switches: [{ x: 1215, y: 1600, door: 'g1', burst: true }],       // tucked behind the gate wall → RADIAL only
    traps: [
      { x: 1000, y: 2120, w: 160, h: 20, period: 1.8, phase: 0 },   // base
      { x: 600, y: 1620, w: 160, h: 20, period: 2.0, phase: 0.5 }   // mid
    ],
    tanks: [{ id: 's11', x: 455, y: 1762 }],
    capsules: [
      { x: 660, y: 1980 }, { x: 1840, y: 1980 }, { x: 1500, y: 1600 },
      { x: 300, y: 1100 }, { x: 560, y: 980 }, { x: 1560, y: 980 }, { x: 1700, y: 1100 },
      { x: 960, y: 1880, big: true }, { x: 820, y: 1440, big: true }, { x: 1840, y: 1020, big: true },
      { x: 2935, y: 950 }, { x: 3685, y: 800, big: true }
    ],
    enemies: [
      { x: 900, y: 2100, type: 'charger', x1: 800, x2: 1200 },          // BASE (the spawn end is enemy-free)
      { x: 1200, y: 2044, type: 'tank', hp: 600, w: 96, h: 96 },
      { x: 1500, y: 2076, type: 'shooter', hp: 900, w: 50, h: 64 },
      { x: 1420, y: 1600, type: 'charger', x1: 1300, x2: 1520 },       // MID (right of gate)
      { x: 1000, y: 1576, type: 'shooter', hp: 900, w: 50, h: 64 },    // MID (left of gate)
      { x: 600, y: 1600, type: 'charger', x1: 300, x2: 1000 },
      { x: 760, y: 1100, type: 'charger', x1: 620, x2: 880 },          // TOP
      { x: 1500, y: 1080, type: 'shooter', hp: 1800, w: 54, h: 60 },
      { x: 1060, y: 1000, type: 'float', x1: 960, x2: 1180 },          // floater over the dash-gap
      { x: 1700, y: 1100, type: 'charger', x1: 1500, x2: 1900 },
      { x: 2480, y: 980, type: 'float', x1: 2360, x2: 2640 },
      { x: 3140, y: 1100, type: 'shielded', x1: 3040, x2: 3200 },
      { x: 4420, y: 1100, type: 'charger', x1: 4300, x2: 4520 },
      { x: 4320, y: 1044, type: 'tank', hp: 600, w: 96, h: 96, guardian: true } // the GUARDIAN before the gate
    ],
    // a beacon at the head of every tier and of the summit gantry
    grids: [{ x: 1660, y: 2140 }, { x: 1700, y: 1640 }, { x: 300, y: 1140 }, { x: 2080, y: 1140 }, { x: 2750, y: 1140 }],
    updrafts: [{ x: 3330, y: 720, w: 150, h: 1480 }],
    strikes: [
      { x: 2880, w: 120, period: 2.2 },
      { x: 3060, w: 140, period: 2.2, phase: 1.1 }
    ],
    exit: { x: 4500, y: 1020, w: 56, h: 120 },
    tutorial: []
  }),

  // ── 12 ── BOSS IV: The Final Flicker (overlord — wall-dash + sparks + swarm + enrage) ─
  // The finale at its tier-default 6 plates, enrage over the last third. It clings
  // at YOUR height, so every verb works here. Sim: a floor charger that never
  // dodges wins half its runs in ~60 s with ~6 deaths — the hardest fight.
  // The throne hall's two storm rods strike in turn: they fry the swarm (lure it
  // in) and they will take you too. The perches are the shelter.
  (() => {
    const l = bossArena(12, 'The Final Flicker', 4, 'overlord');
    l.boss.armor = 9; // health bars, no shield: chips count too, so the finale is long but every hit is felt
    l.boss.wall = 1;  // it opens on the FAR wall: the left one is a flight straight through the spawn
    l.strikes = [{ x: 360, w: 120, period: 4.4 }, { x: 920, w: 120, period: 4.4, phase: 2.2 }];
    return l;
  })()
];

// the airship stage goes in after stage 4 (id 4): seventh in play order since stage 1 was split in three, with its own id (skyLevel.js)
LEVELS.splice(LEVELS.findIndex((l) => l.id === 4) + 1, 0, mk(SKY_LEVEL));

// ── THE CLIMBS ────────────────────────────────────────────────────────────
// Every traversal stage goes UP somewhere (towers.js). Stage 2 has the first real tower, stages 5 and 8 longer and harder ones
// that reuse its rooms and add the lift, the two locks, the thin wall and the storm wind; stages 1, 4 and 7 a short climb.
// Stages 10 and 11 end on a tall spire of spark crystals.
// Cut at a spot where no patrol, door or moving platform straddles the line.
const TOWERS = [
  // (the old stage 1's climb, now in the generator yard: 3660 in the old stage's frame, moved 1520 left with the rest of it)
  // (0.8.6 fit test: the generator yard's climb is where Generator Yard's players stopped; owner, 5 Dec 2026: the climb is for the
  // B-side door, a way round through the first room lets the others go on — towers.js BYPASS)
  [15, { id: 't1', atX: 2140, floorY: 720, rooms: ['chimney', 'summit'], bypass: true }],
  // (0.8.6 fit test: "the five-room tower stops the best players" — Conductor's climb is three rooms now: the gauntlet and the
  // hatch room went, the chimney, the crumbling slabs and the summit stay)
  [2, { id: 't2', atX: 3880, floorY: 1000, rooms: ['chimney', 'crumble', 'summit'], summitTank: 't2-4-tank' }],
  [4, { id: 't4', atX: 2000, floorY: 760, rooms: ['chimney', 'crumble', 'summit'] }],
  [5, { id: 't5', atX: 2880, floorY: 1040, rooms: ['chimney', 'gauntlet', 'lift', 'hatch', 'locks', 'crumble', 'summit'] }],
  [7, { id: 't7', atX: 3560, floorY: 760, rooms: ['chimney', 'gauntlet', 'sparkTeach', 'summit'] }],
  [8, { id: 't8', atX: 5600, floorY: 760, rooms: ['chimney', 'gauntlet', 'lift', 'thin', 'hatch', 'wind', 'locks', 'crumble', 'summit'] }],
  // the spark spires: the two tallest climbs, on the far decks of stages 10 and 11 (nothing of the stage is above them)
  [10, { id: 't10', atX: 5420, floorY: 440, rooms: ['sparkLadder', 'sparkWind', 'sparkTeach', 'sparkLong', 'summit'] }],
  [11, { id: 't11', atX: 3400, floorY: 1140, rooms: ['sparkLadder', 'sparkNeedles', 'sparkWind', 'sparkLong', 'summit'] }]
];
/** The stages as authored, before the towers are cut in: the route tests walk the original sections by their own numbers. */
export const FLAT_LEVELS = import.meta.env?.VITEST ? structuredClone(LEVELS) : null;
for (const [id, spec] of TOWERS) addTower(LEVELS.find((l) => l.id === id), spec);
// ...and some have a stretch built for the ride-in robot (mechPassages.js), cut in after the climbs
for (const l of LEVELS) addMechPassage(l.id, l);
// ...and from stage 4 on, one built around the newer foes (foePassages.js), after all of those
for (const l of LEVELS) addFoePassage(l.id, l, openStage);
// ...and last, the B-side room behind each climb's summit door, appended to the right of the stage (bsides.js)
for (const l of LEVELS) addBSides(l);
// ONE BEACON PER SPOT (owner, 3 Dec 2026: "why are there 2 checkpoints next to each other"): a passage brings its own beacon,
// and where the stage already had one a few steps away both stood side by side. The first along the route stays.
export const BEACON_SPACING = 400;
for (const l of LEVELS) {
  const kept = [];
  for (const g of [...(l.grids || [])].sort((a, b) => a.x - b.x)) if (!kept.some((k) => Math.abs(k.x - g.x) < BEACON_SPACING && Math.abs(k.y - g.y) < 160)) kept.push(g);
  l.grids = kept;
}
export const CLEARANCE_CHANGES = LEVELS.flatMap((l) => clearWalls(l)); // no slab or lift touches a pillar (clearance.js)
// The airship's drops (roadmap #14) find their own places (hooks.js dropSpots). Generator Yard has none clear of its ride-in robot,
// its foes and its hazards, so its one drop is placed by hand: a hovering drone over the open floor between the two patrol bots
// past the robot (it floats well above them).
LEVELS.find((l) => l.id === 15).drops = [{ x: 4070, y: 720, x1: 3470, x2: 6730, kind: 'float' }];

// The painted Storm Ink backdrop each stage stands in front of (public/images/art/bg/<name>.webp);
// a plate that is not painted yet falls back to the storm city.
const BACKDROPS = { 13: 'sky', 1: 'storm', 14: 'storm', 15: 'storm', 2: 'conductor', 3: 'storm', 4: 'threshold', 5: 'vault', 6: 'sky', 7: 'threshold', 8: 'conductor', 9: 'bastion', 10: 'reactor', 11: 'reactor', 12: 'throne' };
// stages that share a painting get their own light, so progress is seen
const TINTS = { 14: 'rgba(14,110,120,0.16)', 15: 'rgba(170,90,20,0.14)', 13: 'rgba(190,110,40,0.2)', 7: 'rgba(14,110,120,0.22)', 8: 'rgba(70,30,130,0.22)', 11: 'rgba(170,36,20,0.14)' };
for (const l of LEVELS) { l.backdrop = BACKDROPS[l.id] || 'storm'; l.tint = TINTS[l.id] || null; }

// THE GATE GUARDIANS GROW WITH THE RUN: stage by stage in play order each one is bigger (it fills more of the screen and
// is easier to read as "the" obstacle), tougher, fires sooner and, from the middle of the run, in longer bursts. The feet stay on
// the ground the author placed them on.
// (the three stages stage 1 was split into all count as the first step: from stage 4 on the growth runs as it always did)
LEVELS.forEach((l, at) => {
  const i = Math.max(0, at - 2);
  for (const e of l.enemies || []) {
    if (!e.guardian) continue;
    const w0 = e.w || 40, h0 = e.h || 40, s = 1 + 0.075 * i, w = Math.round(w0 * s), h = Math.round(h0 * s);
    e.y -= h - h0; e.w = w; e.h = h;
    e.hp = Math.round((e.hp || TUNING.shieldedHp) * (1 + 0.1 * i)); // (a shielded guardian has no hp of its own: the stock 36)
    e.fireMul = 1 / (1 + 0.045 * i);
    e.extraBurst = i >= 6 ? 1 : 0;
  }
});

export const levelCount = () => LEVELS.length;

/**
 * The stretch of stages the HUD's progress strip shows for play position `at`: from the stage after the last boss before it to
 * the next boss at or after it (or the end of the run). Stage 1: 0..4 (four stages and the Gunner).
 */
export const stretchOf = (at) => {
  let from = at; while (from > 0 && !LEVELS[from - 1].boss) from--;
  let to = at; while (to < LEVELS.length - 1 && !LEVELS[to].boss) to++;
  return { from, to };
};

/**
 * Par seconds per stage id for the SPEED medal (roadmap Phase 5). Set from the
 * route bots' clear times plus room for a human first-try learning curve
 * (boss pars from the 10-seed sims, tests/volt/bossFight).
 */
export const PAR = { 13: 170, 1: 60, 14: 150, 15: 210, 2: 240, 3: 60, 4: 275, 5: 335, 6: 60, 7: 350, 8: 440, 9: 70, 10: 375, 11: 405, 12: 120 };
