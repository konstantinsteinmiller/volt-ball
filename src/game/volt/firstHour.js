// firstHour.js — THE THREE STAGES BEFORE THE GUNNER (0.9.3 fit test, 10 Dec 2026: 4:30 average, the goal is 8:00).
//
// Owner, 12 Dec 2026: "redesign the first levels with Nintendo's four-step progression (kishōtenketsu) — introduction, development,
// twist, conclusion — three stages before the Gunner, no place a player rage-quits at, helper post signs instead of text".
//
// Each stage has ONE idea and walks it through the four steps. Nothing new is asked of the player before it was shown in a spot
// where trying it costs nothing, and no obstacle is a wall: every one of them has a way on for a player who does not get it (a pit is
// shallow and has a way out on its far side, a ledge grows a spring pad, a charged field shorts out, a door's switch is thrown by the
// storm, a wrecked robot comes back). The stage's own lesson is drawn on a post sign standing before it.
//
//   1 SPARK            the JUMP and the SHOT
//        intro        THE FIRST RIDE: the ball arrives on a cliff, and the only way off it is the storm cable at its lip (walked
//                     onto, never explained); it sets the ball down on a flat run of capsules, a knee-high block and three slabs
//                     over one unbroken floor. A second cable carries a ball that climbs the slabs over the first walker
//        development  the first foe, a step, the low gate, a shallow pit; a CRYSTAL plugs the way (the first shot: nothing fires
//                     back); a ledge only a DOUBLE JUMP tops (a sign, a trail of capsules along its arc, a spring pad after 8 s)
//        twist        the floor ends: two storm cables carry the ball over a valley at speed, the second one uphill; a fall into the
//                     valley is safe and its way out is the second cable's low end
//        conclusion   two pillars over a shallow pit, two walkers, and the guardian tank tied to the gate (the charged shot)
//
//   2 GAP RUN          the DASH
//        intro        a charged field that only pushes the ball back, the dash on a sign before it, a big capsule behind it
//        development  a pit under a low roof (no jump fits: the dash crosses; a fall is a hop out of its far side), a field that
//                     bites, a charger, a gap wider than the jumps carry
//        twist        the dash becomes flight: a chain of spark crystals over a canyon, each one giving the jump and the dash back,
//                     to a high ledge and a cable down. The canyon floor is the low road
//        conclusion   two fields in a row, then the Storm Flutter's yard
//
//   3 GENERATOR YARD   the BURST, and the ROBOT
//        intro        a nest of sleeping red bugs round a capsule: one burst pops them all, nothing bites
//        development  the airship drops three bugs that follow; a bunker whose switch only a burst reaches (loot, off the way on);
//                     the yard's door, whose switch stands behind it
//        twist        the ride-in robot: a steel door, a generator, a lift, a deck
//        conclusion   on foot again: bugs, a field, a crystal, and the armored turret at the gate (the full charge)
//
// The stages are written whole, in their own numbers (no tower, passage or B-side is cut into them: levels.js).
// tests/volt/firstHour.test.ts walks every beat with the real engine.

import { kit } from './mechPassages.js';

export const F = 720, H = 900;

/** The frame every first-hour stage shares: gentle (every life comes back at the last checkpoint), no OVERPOWERED. */
export const stage = (id, name, w, extra = {}) => {
  const l = {
    id, name, w, h: H, spawn: { x: 110, y: 670 }, facing: 1, noOvercharge: true, gentle: true, liveTips: true,
    platforms: [
      { x: 0, y: 0, w: 24, h: F, wall: true, bound: true },
      { x: w - 24, y: 0, w: 24, h: H, wall: true, bound: true }
    ],
    capsules: [], enemies: [], doors: [], switches: [], traps: [], tutorial: [], grids: [], signs: [], drops: [],
    ...extra
  };
  const add = (list, o) => { (l[list] || (l[list] = [])).push(o); return o; };
  const k = kit(l, 0, F);
  return {
    l, k, add,
    plat: (o) => add('platforms', { wall: false, bound: false, ...o }),
    caps: (v, ...us) => { for (const u of us) k.capsule(u, v); },
    /** A crystal that plugs the way under a pillar to the sky: a shot shatters it (`hp` 25 = one tap). */
    plug: (u, v, hp = 25, w = 60, auto = 14) => {
      add('platforms', { x: u, y: F - v - 1600, w, h: 1600, wall: true, slick: true, bound: false });
      add('breakables', { x: u, y: F - v, w, h: v, hp, auto });
    },
    /** A charged field under a block to the sky (only a dash crosses), the dash's post sign before it. `soft`: it only pushes back. `fuse`: seconds of standing before
     *  it until it shorts out (game.js _fieldFuses: nobody is left at a field for good). */
    field: (u, o = {}) => {
      k.sign(u - 170, 'dash'); // (the dash, on a post before every field: roadmap13.test.ts)
      add('zaps', { x: u, y: F - 130, w: 70, h: 130, ...o });
      add('platforms', { x: u - 20, y: F - 130 - 1600, w: 110, h: 1600, wall: false, bound: false, slick: true });
    },
    /** A beacon on a floor `v` above the stage's. */
    beacon: (u, v = 0) => add('grids', { x: u, y: F - v }),
    /** A foe by its CENTRE (cx, v above the floor). */
    /** A red bug of the first hour: one tap of anything pops it, and it only nibbles (game.js: never under NIBBLE_FLOOR). */
    bug: (cx, v, extra = {}) => k.foe('swarm', cx - 28, v + 22, { w: 56, h: 44, hp: 12, bite: 1.5, ...extra })
  };
};

/**
 * THE FIRST RIDE (owner, 12 Dec 2026: "most players walk below it as they don't understand the mechanic yet … let the player start
 * on an elevated platform and force the player to use the first slide by walking onto it, so he learns"). Spark opens on a cliff
 * `top` high and `deck` wide; a storm cable leaves its lip (`walkOn`: the ground runs onto it, there is nothing to point at) and
 * the only way off the cliff is along it. It lets go `end` over the floor at `x1`, and the ball lands where the stage used to
 * begin. These `lead` units stand in FRONT of the stage: everything else in Spark is `lead` further right than its own numbers.
 * THE ARRIVAL ON THE CABLE (0.10.3 report, hook ideas: "land the lightning arrival on the cable, already rolling"; owner, 13 Dec
 * 2026): the lightning sets the ball down on the cable `land` past where it leaves the cliff, so the first second is motion, not a
 * choice. It rides down by itself (rails.js: a cable carries the ball), knocks the walker off the wire and lands where the stage used
 * to begin; the first press is asked for there. (The cliff stays: the cable's anchor, behind the ball.)
 */
export const SPARK_RIDE = { lead: 980, deck: 330, top: 220, x1: 960, end: 80, walker: [320, 460], land: 24 };
/** Spark in the world's numbers: its own (the body of `spark()` below, and the comments in it) plus the ride's lead. */
export const sparkX = (u) => u + SPARK_RIDE.lead;

/** Spark's opening ends here; the stage's first foe walks past it (tutorial.js and hooks.js read it too). */
const OPEN0 = 1000;
export const SPARK_OPEN = sparkX(OPEN0);

// ── 1 ── SPARK — the jump and the shot ─────────────────────────────────────────────────────────────────────────────────────────
/** Where Spark's set pieces stand, in the stage's own numbers (the body below is written in them). */
const SPARK0 = {
  plug: 2140,            // the crystal across the way: the first shot
  ledge: 2960, ledgeV: 200, ledgeEnd: 3480, // the double-jump ledge, and where it drops into the valley
  valley: [3480, 4470],
  far: 4470, farV: 120,  // the plateau the second cable sets the ball down on
  pillars: [4920, 5200], // the two hop stones of the conclusion (each 120 wide)
  gateFloor: 5320
};
/** ...and in the world's (the coach, the critter and the tests read these). */
export const SPARK = {
  ...SPARK0, plug: sparkX(SPARK0.plug), ledge: sparkX(SPARK0.ledge), ledgeEnd: sparkX(SPARK0.ledgeEnd), valley: SPARK0.valley.map(sparkX),
  far: sparkX(SPARK0.far), pillars: SPARK0.pillars.map(sparkX), gateFloor: sparkX(SPARK0.gateFloor)
};

/** Every key of a stage's things that is a place along it. */
const X_KEYS = ['x', 'x0', 'x1', 'x2', 'tipX'];
/** Puts `d` units of new stage in FRONT of one written in its own numbers: everything in it moves `d` right, the left wall stays. */
const leadIn = (l, d) => {
  const move = (o) => { if (o && typeof o === 'object' && !(o.bound && o.x === 0)) for (const key of X_KEYS) if (typeof o[key] === 'number') o[key] += d; };
  for (const v of Object.values(l)) if (Array.isArray(v)) v.forEach(move);
  move(l.exit);
  l.w += d;
};

export const spark = () => {
  const S = SPARK0, R = SPARK_RIDE, { l, k, add, plat, caps, plug, beacon } = stage(1, 'Spark', 5920, { legend: ['move', 'jump', 'beam'] });
  // INTRODUCTION: one unbroken floor (it runs back under the first ride to the cliff's foot: one piece, no seam). A running jump
  // carries ~220 units, so each piece sits a whole jump past the last
  k.ground(R.deck - R.lead, 1700 + R.lead - R.deck);
  plat({ x: 300, y: 664, w: 120, h: 56 });               // a low block, one small hop
  k.ledge(560, 108, 150);                                // a slab the ball walks under
  k.ledge(790, 140, 150);                                // a higher one, a short hop from the first
  k.ledge(1010, 90, 110);                                // and one on the way down
  // one capsule on each piece (the row that paid the first press stands on the cliff now, and runs on along the first ride: below)
  k.capsule(345, 86); k.capsule(635, 138); k.capsule(865, 170);
  // THE SECOND CABLE (the ride, developed: the first one is walked onto, this one is earned by a jump): from a pylon before the
  // first slab down over the first walker, to the floor before the low gate. Roll off the high slab and it catches the ball, a jump off the block or
  // the first slab goes up through it and is caught coming down; from the floor a plain jump never reaches it
  add('rails', { x0: 480, y0: 532, x1: OPEN0 + 400, y1: 632 });
  // DEVELOPMENT: the first foe, alone on flat ground (one tap pops it); a step; the low gate (one plain jump clears its 110); a
  // shallow pit with a capsule in it
  // (0.10.3 report, action C: Spark's middle lost 17 % of all sessions, twice 0.9.3. The step that stood between this walker and
  // the low gate is gone, the plug's storm bolt comes after 6 s, and past the plug the airship's drone is the one foe to try the
  // shot on: the walker that stood under it is gone)
  k.foe('patrol', 1240, 40, { x1: 1160, x2: 1370 });
  plat({ x: 1600, y: 610, w: 90, h: 110, slick: true }); k.capsule(1645, 154);
  k.pit(1700, 160, 100); k.capsule(1780, -70);
  k.ground(1860, 1100);
  // THE CRYSTAL: it plugs the way, nothing fires back, and the shot's own button hangs in the air before it. One tap shatters it;
  // the energy tank behind it is the first one every player carries (the low-Volt helper shows what it does)
  k.hint(2010, 150, 'beam', { tap: true }); // (one tap shatters it: the hint shows the button pressed, not held — no ring, no word)
  plug(S.plug, 180, 25, 60, 6);
  add('tanks', { id: 'p1', x: 2262, y: 686 });
  k.capsule(2350, 40);
  // the airship's drone to try the shot on (the mid-stage drop), a screen past the plug
  add('drops', { x: 2600, y: F, x1: 2450, x2: 2750, kind: 'float' });
  // THE DOUBLE JUMP: a ledge 200 up (one jump rises 149). The sign shows two hops, three capsules trace the second one's arc, and a
  // spring pad rises at its foot for a ball that has stood there 5 s
  k.sign(2770, 'double');
  k.capsule(2850, 120); k.capsule(2895, 200); k.capsule(2935, 262);
  k.ground(S.ledge, S.ledgeEnd - S.ledge, S.ledgeV);
  add('nets', { x: S.ledge - 100, y: F, w: 100, top: F - S.ledgeV, after: 5 });
  k.capsule(3040, 240); k.capsule(3110, 240, true);
  k.foe('patrol', 3220, S.ledgeV + 40, { x1: 3180, x2: 3360 });
  // TWIST: the floor ends. Two storm cables over a valley: the first catches a ball that rolls off the ledge and carries it down,
  // the second takes it from the air and carries it UP the far side. Capsules on both, a few above them for a jump.
  k.pit(S.valley[0], S.valley[1] - S.valley[0], 100);
  const c1 = { x0: 3470, y0: 526, x1: 3900, y1: 580 }, c2 = { x0: 3990, y0: 710, x1: 4480, y1: 590 };
  add('rails', c1); add('rails', c2);
  const on = (c, x) => c.y0 + ((c.y1 - c.y0) * (x - c.x0)) / (c.x1 - c.x0) - 26;
  for (const x of [3580, 3680, 3780]) add('capsules', { x, y: on(c1, x) });
  add('capsules', { x: 3730, y: on(c1, 3730) - 150, big: true });
  for (const x of [4110, 4210, 4310]) add('capsules', { x, y: on(c2, x) });
  add('capsules', { x: 4260, y: on(c2, 4260) - 150 });
  // the valley floor: a fall is safe. The second cable's low end is a plain jump up from it, the far wall a double jump (a spring
  // pad rises at its foot after 8 s), and the stage's secret waits at its near end (the tank a player finds by falling)
  add('tanks', { id: 's1', x: 3520, y: F + 100 - 34 });
  caps(-70, 3700, 3840);
  add('nets', { x: S.far - 100, y: F + 100, w: 100, top: F - S.farV, after: 8 });
  // CONCLUSION: the far plateau (a beacon), two pillars, the gate floor. Each pillar is 120 wide and stands where one running
  // jump off the edge before it comes down (a jump carries ~244, ~262 onto the lower one). Between them the floor is never
  // deeper than one plain jump (100 and 70): a ball that drops off hops back up, it never needs the second jump down there
  k.ground(S.far, 300, S.farV);
  beacon(4530, S.farV);
  k.ground(4770, 150, 20);
  k.ground(S.pillars[0], 120, S.farV); k.capsule(S.pillars[0] + 60, S.farV + 40, true);
  k.ground(S.pillars[0] + 120, 160); k.capsule(S.pillars[0] + 200, 40);
  k.ground(S.pillars[1], 120, 70); k.capsule(S.pillars[1] + 60, 110, true);
  k.ground(S.gateFloor, 600);
  beacon(S.gateFloor + 50);
  k.foe('patrol', S.gateFloor + 130, 40, { x1: S.gateFloor + 110, x2: S.gateFloor + 230 });
  k.capsule(S.gateFloor + 200, 30);
  // THE GUARDIAN: a small tank parked before the gate, a live tether from it into the gate's padlock, the charged-shot icon hopping
  // over it, and a curtain of lightning in front of it that only the ball meets (it cannot be jumped past). Two taps or one charge.
  // (and for a ball that has stood before it 25 s without one hit landing, the storm's own bolt: Spark has no wall)
  add('enemies', { x: S.gateFloor + 340, y: 648, type: 'tank', hp: 50, w: 72, h: 72, guardian: true, fireMul: 1.6, curtain: true, patience: 25 });
  l.chargeHints = [{ x: S.gateFloor + 376, y: 520, bounce: true }];
  l.exit = { x: S.gateFloor + 490, y: 600, w: 56, h: 120 };
  // the stage's beats for the fit test's funnel (analytics.js mark: room / S01 / y1…y3 and the seconds there)
  l.marks = [{ id: 'y1', x: 1100 }, { id: 'y2', x: S.valley[0] }, { id: 'y3', x: S.far }];
  // ── THE FIRST RIDE, in front of all of the above (from here on the numbers are the world's) ──
  leadIn(l, R.lead);
  // the cliff the ball arrives on, flush with the stage's left wall (the floor under the cable is the opening's own: above)
  k.ground(0, R.deck, R.top);
  // the cable: anchored on the cliff's top just inside its lip, so the walk runs onto it without a drop (rails.js catches feet
  // within 2 of it: the last 19 units of the cliff), and a ball that jumps or dashes off the cliff comes down on it
  const c0 = { x0: R.deck - 10, y0: F - R.top - 2, x1: R.x1, y1: F - R.end, walkOn: true };
  add('rails', c0);
  const along = (x) => c0.y0 + ((c0.y1 - c0.y0) * (x - c0.x0)) / (c0.x1 - c0.x0) - 26;
  // the arrival: the ball's feet on the cable (the first step of the sim catches it: rails.js catchRail)
  l.spawn = { x: c0.x0 + R.land, y: along(c0.x0 + R.land + 17) + 26 - 42 };
  // THE RIDE PAYS AT ONCE: a string along it (the way on, drawn in capsules) and a big one where it lets go (the Storm Flutter takes
  // that one from under the ball's nose on the first run of a session: hooks.js SNATCH)
  for (let i = 0; i < 3; i++) add('capsules', { x: c0.x0 + 35 + i * 100, y: along(c0.x0 + 35 + i * 100) });
  add('capsules', { x: c0.x0 + 535, y: along(c0.x0 + 535), big: true });
  // A WALKER ON THE WIRE (owner, 13 Dec 2026: "an enemy on the first slide line in the first entering screen as an interest peak
  // to go right"): it paces the cable's lower half in plain sight of the cliff, the one thing on the first screen that moves and
  // is plainly a foe. Up there it has no footing: the ball that rides into it knocks it off the wire and takes no harm
  // (`onRail`: game.js), so the only move the opening asks for cannot cost anything, and the first ride ends in the first kill.
  // It stands where two of the ride's capsules hung (its own capsule drops in their place), and it is the stage's LAST foe in
  // the list: the walkers after it keep the paces they were tested with (world.js seeds each foe's pace in list order)
  const W0 = R.walker;
  add('enemies', { type: 'patrol', onRail: true, x: c0.x0 + W0[0], y: along(c0.x0 + W0[0] + 20) + 26 - 40, x1: c0.x0 + W0[0], x2: c0.x0 + W0[1] });
  return l;
};

// ── 2 ── GAP RUN — the dash ────────────────────────────────────────────────────────────────────────────────────────────────────
export const GAP = {
  field: 1040,           // the first field: it only pushes back
  tunnel: [1560, 2260], pit: [1750, 1960],
  gap: [3560, 4080],     // the gap the jumps do not carry (520: a double jump carries 483 at best)
  canyon: [4300, 5300], crystals: [[4470, 150], [4700, 170], [4930, 190], [5160, 210]],
  bluff: 220, bluffV: 250, // the bluff at the canyon's far end: the crystals' last hop lands on it, the fan lifts onto it
  yard: 6520
};
export const gapRun = () => {
  const G = GAP, { l, k, add, plat, caps, field, beacon } = stage(14, 'Gap Run', 7920, { legend: ['dash', 'beam'], skillAt: { dash: 880 } });
  // INTRODUCTION: a step with a capsule on it, the dash on a sign, and a field that does no harm: it pushes the ball back until a
  // dash carries it through (and shorts out for a ball that has stood before it 4 s: 0.10.3 report, action D — 32 % of Gap Run's
  // players waited out its old 8 s). A big capsule behind it, in plain sight
  k.ground(0, 1750);
  caps(30, 260, 420);
  k.crag(620, 70, 110); k.capsule(675, 110);
  field(G.field, { soft: true, fuse: 4 });
  k.capsule(1180, 40, true); caps(30, 1260, 1310, 1360);
  beacon(1440);
  // DEVELOPMENT 1: a pit under a roof too low for any jump. The dash crosses it (its far side sits 40 lower, so the dash lands); a
  // ball that falls in hops out of the far side, 50 up
  k.sign(1500, 'dash');
  plat({ x: G.tunnel[0], y: F - 420, w: G.tunnel[1] - G.tunnel[0], h: 330, slick: true });
  k.pit(G.pit[0], G.pit[1] - G.pit[0], 90); k.capsule(1855, -60);
  k.ground(G.pit[1], 2340 - G.pit[1], -40); k.capsule(2060, -10);
  k.ground(2340, G.gap[0] - 2340);
  // DEVELOPMENT 2: a field that bites (lightly, on this stage), a drone from the airship, a charger on open ground
  field(2560, { drain: 10, fuse: 10 }); k.capsule(2700, 40);
  add('drops', { x: 2950, y: F, x1: 2800, x2: 3100, kind: 'float' });
  k.foe('charger', 3260, 40, { x1: 3140, x2: 3420, hp: 25 });
  k.capsule(3480, 40, true);
  // DEVELOPMENT 3: the gap. Two jumps fall short of its 520 whatever their timing, and so do a jump and a dash; a jump, a second
  // jump and a dash carry well past it. The pit under it is shallow, with a capsule in it and a plain jump out of either side
  k.pit(G.gap[0], G.gap[1] - G.gap[0], 120); k.dashgap(G.gap[0], G.gap[1] - G.gap[0]);
  k.capsule(3690, 150); k.capsule(3800, 200); k.capsule(3930, 160); k.capsule(3820, -90);
  k.ground(G.gap[1], G.canyon[0] - G.gap[1]);
  beacon(4170);
  // TWIST: the canyon. Four spark crystals hang over it, each a little higher than the last: touch one and the jump and the dash
  // are back. The chain ends on a high bluff (the stage's energy tank) with a storm cable down its far side. The canyon's floor
  // is the low road: capsules, two walkers, and at its end a STORM FAN against the bluff's wall that lifts the ball up onto the
  // same bluff. A fall costs nothing: both roads end at the tank and the ride
  k.pit(G.canyon[0], G.canyon[1] - G.canyon[0], 130);
  for (const [x, v] of G.crystals) add('crystals', { x, y: F - v });
  k.ground(G.canyon[1], G.bluff, G.bluffV);
  k.ground(G.canyon[1] + G.bluff, l.w - G.canyon[1] - G.bluff);
  // (a gentle one: it carries the ball up the wall at 380 a second and ends 10 over the bluff's lip, so the ball hops onto the
  // bluff's near end instead of sailing over the tank)
  add('updrafts', { x: G.canyon[1] - 110, y: F - G.bluffV - 10, w: 110, h: G.bluffV + 10 + 130, max: 380 });
  for (const v of [-70, 30, 130, 230]) k.capsule(G.canyon[1] - 55, v);
  add('tanks', { id: 's14', x: G.canyon[1] + 130, y: F - G.bluffV - 34 }); k.capsule(G.canyon[1] + 180, G.bluffV + 40, true);
  add('rails', { x0: G.canyon[1] + G.bluff - 8, y0: F - G.bluffV + 6, x1: 5790, y1: F - 80 }); // (it sets the ball down well before the next field)
  caps(-100, 4500, 4750, 5000);
  k.foe('patrol', 4640, -90, { x1: 4580, x2: 4840 });
  k.foe('patrol', 4990, -90, { x1: 4930, x2: 5110 });
  // CONCLUSION: two fields in a row (the low road's check), a beacon, and the Storm Flutter's yard: the bird that taunts the hero
  // comes down and fights for the gate. Three points; it rests on the floor at the yard's ends, long enough for a full charge.
  // Two low ledges to step out of a dive's lane on
  field(5960, { drain: 10, fuse: 10 }); k.capsule(6100, 40, true); field(6220, { drain: 10, fuse: 10 });
  beacon(6400);
  k.ledge(G.yard + 340, 110, 150); k.capsule(G.yard + 415, 140);
  k.ledge(G.yard + 760, 110, 150); k.capsule(G.yard + 835, 140);
  add('enemies', { x: G.yard + 1060, y: 380, type: 'flutter', guardian: true, id: 'gap-flutter', arena: { from: -1060, to: 200, rests: [-960, 140] } });
  l.exit = { x: G.yard + 1270, y: 600, w: 56, h: 120 };
  // the Storm Flutter sweeps over, mocking, as the ball comes through its first field (game.js _sparkTaunt); the hero's own airship
  // crosses the sky as the ball lands past the wide gap (hooks.js ESCORT).
  // (The bird's crossing holds the sky for FLYBY.dur seconds, and a drop whose window the ball runs through meanwhile is missed:
  // at the tunnel's mouth, 2300, it swallowed the drone drop at 2950 in 6 of 7 bot runs — 12 Dec 2026. From here it is long over.)
  l.taunts = [G.field + 210];
  l.escorts = [{ x: 4110 }];
  // the stage's beats for the fit test's funnel (analytics.js mark: room / S02 / y1…y3 and the seconds there)
  l.marks = [{ id: 'y1', x: G.tunnel[0] }, { id: 'y2', x: G.canyon[0] }, { id: 'y3', x: G.canyon[1] + G.bluff }];
  return l;
};

// ── 3 ── GENERATOR YARD — the burst, and the robot ─────────────────────────────────────────────────────────────────────────────
export const YARD = {
  nest: 1500,            // the sleeping bugs' pedestal
  bunker: 2700, door: 3600,
  suit: 4080, dock: 5660, deck: 5230, deckV: 170,
  chimney: [6264, 6360], chimneyTop: 340
};
export const generatorYard = () => {
  const Y = YARD, { l, k, add, plat, caps, plug, field, beacon, bug } = stage(15, 'Generator Yard', 7840, { legend: ['radial', 'beam'], skillAt: { radial: 1180 } });
  k.ground(0, l.w);
  // INTRODUCTION: two ledges with capsules, the burst on a sign, and the NEST: five red bugs asleep in an arc round a big capsule
  // on a pedestal. They never wake and never bite; a burst from the pedestal pops all five
  k.capsule(300, 30);
  k.ledge(700, 110, 150); k.capsule(775, 140);
  k.ledge(930, 190, 150); k.capsule(1005, 220);
  k.sign(1180, 'burst');
  plat({ x: Y.nest - 60, y: F - 70, w: 120, h: 70 }); k.capsule(Y.nest, 110, true);
  for (const [dx, v] of [[-105, 120], [-74, 194], [0, 225], [74, 194], [105, 120]]) bug(Y.nest + dx, v, { dozy: true });
  beacon(1760);
  // DEVELOPMENT 1: the airship crosses and drops three bugs round the ball: these follow, and nibble
  k.ledge(1880, 120, 140); k.capsule(1950, 150);
  add('drops', { x: 2200, y: F, x1: 2000, x2: 2400, kind: 'swarm' });
  // DEVELOPMENT 2: the bunker, a low shed with a door at each end and its switch inside. The burst passes the door, both doors
  // open, and the way THROUGH holds the stage's energy tank. A plain jump goes over its roof instead (124 up): never a wall
  k.sign(2580, 'burst');
  add('doors', { id: 'loot', x: Y.bunker, y: F - 104, w: 28, h: 104 });
  add('doors', { id: 'loot', x: Y.bunker + 272, y: F - 104, w: 28, h: 104 });
  plat({ x: Y.bunker, y: F - 124, w: 300, h: 20 });
  add('switches', { x: Y.bunker + 86, y: F - 52, door: 'loot', burst: true });
  add('tanks', { id: 's15', x: Y.bunker + 150, y: F - 34 }); k.capsule(Y.bunker + 220, 40, true);
  caps(160, Y.bunker + 60, Y.bunker + 150, Y.bunker + 240);
  // DEVELOPMENT 3: the yard's door, floor to sky, and its switch right behind it. The sign again; after ten seconds rings pulse
  // from the switch and the burst button, and the storm throws it for a ball that is still there eight seconds later
  k.foe('patrol', 3160, 40, { x1: 3100, x2: 3300 });
  k.sign(3400, 'burst');
  k.gateDoor(Y.door, 'yard');
  add('switches', { x: Y.door + 100, y: F - 50, door: 'yard', burst: true, helpAfter: 6, auto: 4 }); // (its ring beats through the door after 6 s, the storm throws it after 10)
  k.capsule(3760, 40, true);
  // TWIST: the ride-in robot. Walk into it: its fists fell the walkers, the steel door (two swings), a charger and the yard's
  // generator; its legs take the gun deck's wall in one jump, and one swing fells the armored turret up there. It sets the ball
  // down at the deck's far end. No lift, nothing that moves: the robot is the stage's power trip, and nothing in it waits
  beacon(3900);
  k.sign(3990);
  k.suit(Y.suit, Y.dock, { minU: 3950 });
  k.foe('patrol', 4380, 40, { x1: 4320, x2: 4470 });
  k.foe('patrol', 4540, 40, { x1: 4500, x2: 4640 });
  k.capsule(4650, 40);
  k.gate(4680);
  k.foe('charger', 4830, 40, { x1: 4800, x2: 4980 });
  k.capsule(4860, 40, true);
  k.machine(5040, 'm1');                                 // fists only; three capsules ride on it
  caps(190, 5060, 5090, 5120);
  k.ground(Y.deck, Y.dock + 40 - Y.deck, Y.deckV);        // the gun deck: 170 up (the robot's one jump, the ball's two)
  add('nets', { x: Y.deck - 100, y: F, w: 100, top: F - Y.deckV, after: 8 }); // (on foot, and never found the second jump: a spring)
  // (the turret stands at the deck's far end, right before the dock: a robot that takes the deck in a double jump comes down
  // short of it and walks into it swinging — it is never left alive behind the ball the dock sets down)
  k.foe('shooter', Y.dock - 90, Y.deckV + 64, { hp: 900, w: 50, h: 64, firstDelay: 2 });
  k.foe('float', 5380, Y.deckV + 200, { x1: 5300, x2: 5520 });
  k.capsule(5330, Y.deckV + 40); k.capsule(5460, Y.deckV + 40, true);
  k.capsule(5760, 120); k.capsule(5800, 60);             // down the drop off the deck's end
  beacon(5880);
  // CONCLUSION, on foot: two bugs that follow (the burst), a side shaft for a wall jump (two big capsules up there, nothing in the
  // way below), a field (the dash), a crystal (the shot), and the armored turret at the gate: a full charge cracks it at once
  bug(6040, 150); bug(6120, 230);
  plat({ x: Y.chimney[0] - 24, y: F - Y.chimneyTop - 20, w: 24, h: Y.chimneyTop - 60, wall: true });
  plat({ x: Y.chimney[1], y: F - Y.chimneyTop - 20, w: 24, h: Y.chimneyTop - 60, wall: true });
  k.ledge(Y.chimney[1] + 24, Y.chimneyTop, 150);        // (flush against the wall's far face: clearance.js leaves it)
  k.capsule(Y.chimney[1] + 80, Y.chimneyTop + 40, true); k.capsule(Y.chimney[1] + 130, Y.chimneyTop + 40, true);
  add('tutorial', { x: (Y.chimney[0] + Y.chimney[1]) / 2, y: 650, skill: 'walljump', w: 70, h: 250 });
  l.chimney = { x0: Y.chimney[0], x1: Y.chimney[1], floor: F, top: F - Y.chimneyTop };
  field(6700, { drain: 10, fuse: 10 }); k.capsule(6840, 40);
  plug(6960, 180, 40);
  caps(40, 7060, 7110); k.capsule(7160, 40, true);
  k.sign(7220, 'charge');
  // (the gate's guardian is the stage's last word: at a turret's usual 50 x 64 it was the smallest thing on its own screen)
  add('enemies', { x: 7460, y: F - 104, type: 'shooter', hp: 900, w: 82, h: 104, guardian: true, firstDelay: 2.5, fireMul: 1.4, curtain: true, patience: 35 });
  l.chargeHints = [{ x: 7501, y: F - 240, bounce: true }];
  l.exit = { x: 7700, y: 600, w: 56, h: 120 };
  // the hero's own airship: on the tail of the airship that drops the bugs, guns flashing (the two are at war: hooks.js ESCORT).
  // (Once: a second crossing over the wall-jump shaft put a sixth thing on a screen that already held five.)
  l.escorts = [{ x: 2000, chase: true }];
  l.marks = [{ id: 'y1', x: 1900 }, { id: 'y2', x: Y.suit }, { id: 'y3', x: 5880 }];
  return l;
};
