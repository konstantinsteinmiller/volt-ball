// mechPassages.js — the stretches built for the ride-in robot (roadmap #1). Like a tower (towers.js), a passage is cut
// INTO a stage: the stage is split open at `atX`, everything past it moves right, and the passage is written in its own
// frame (u = 0 at the cut). Heights are above the passage's floor.
//
// What only the suit can do here:
//   gate    a steel barricade (or a crystal one) under a wall: fists only for steel
//   crag    a smooth block 320 tall: past the ball's double jump (298), inside the suit's (388).
//           Its far side has a half-way ledge, so a ball without the suit can always walk back.
import { openStage } from './towers.js';

/**
 * The opening through the wall over a STEEL barricade: its sill and its lintel, above the passage floor. The sill is past a double
 * jump (298) so it takes a wall jump; the opening is twice the ball's height (42) and lower than the suit.
 */
export const GATE_HOLE = [330, 430];
/** Gap Run's charged field: how wide it is (tips.js shows a ghost dashing through it). */
export const ZAP_W = 70;

const kit = (level, atX, floorY) => {
  const add = (list, o) => { (level[list] || (level[list] = [])).push(o); };
  const plat = (o) => add('platforms', { wall: false, bound: false, ...o });
  const X = (u) => atX + u;
  const Y = (v) => floorY - v;
  return {
    floor: (w) => plat({ x: X(0), y: Y(0), w, h: level.h - floorY }),
    // a stretch of ground `top` above the passage's floor, and a shallow pit under a gap (a fall is a climb back, never a death)
    ground: (u, w, top = 0) => plat({ x: X(u), y: Y(top), w, h: level.h - (floorY - top) }),
    pit: (u, w, depth = 120) => plat({ x: X(u), y: Y(-depth), w, h: level.h - (floorY + depth) }),
    // a gap only a dash closes: the tip (tips.js) shows the dash when the hero stands before it
    dashgap: (u, w, up = 0) => add('dashGaps', { x: X(u), w, y: Y(0), up }),
    // a CHARGED FIELD `w` wide under a ceiling `h` up: the floor and the ceiling arc into each other. Walk in or jump in and it
    // bites hard and throws you back; a dash crosses it untouched (game.js). The ceiling block keeps anyone from going over.
    // With `hatch`, the block has an opening at GATE_HOLE's heights, like the one over a steel barricade: the stone under it is
    // climbed by wall jumps, so a ball that cannot make the dash still gets through (owner, 5 Dec 2026: "an escape hatch").
    zap: (u, w, h, hatch = false) => {
      add('zaps', { x: X(u), y: Y(h), w, h });
      if (!hatch) { plat({ x: X(u) - 20, y: Y(h) - 1600, w: w + 40, h: 1600 }); return; }
      const [lo, hi] = GATE_HOLE;
      plat({ x: X(u) - 20, y: Y(lo), w: w + 40, h: lo - h, wall: true, gateHole: true });
      plat({ x: X(u) - 20, y: Y(hi) - 1600, w: w + 40, h: 1600, wall: true, slick: true });
    },
    // a switch only a burst reaches, walled in on all sides: a cavity (floor, two walls, a lid) of `w` x `h` inside
    vault: (u, w, h, switchU, switchV, door, v0 = 0) => {
      plat({ x: X(u), y: Y(v0 + h + 30), w: w + 60, h: 30 });
      plat({ x: X(u), y: Y(v0 + h), w: 30, h, wall: true });
      plat({ x: X(u + 30 + w), y: Y(v0 + h), w: 30, h, wall: true });
      add('switches', { on: false, x: X(switchU), y: Y(v0 + switchV), door, burst: true });
    },
    // an explosive barrel: shots and fists set it off (a blast hurts what stands near it, foes included)
    barrel: (u) => add('breakables', { x: X(u), y: Y(70), w: 48, h: 70, hp: 40, barrel: true }),
    // a MegaMan boss door: a shutter that opens when the hero walks up to it. With `lockOn` (a foe id) it slams shut behind him once he
    // is in the room and the foe lives, and opens again when the foe falls. Without `auto`, it opens only when `openOnKill` falls.
    bossDoor: (u, h, o) => add('doors', { id: o.id, x: X(u), y: Y(h), w: 40, h, open: false, ...o }),
    wallOver: (u, w, v0, v1) => plat({ x: X(u), y: Y(v1), w, h: v1 - v0, wall: true }),
    ceiling: (u, w, v) => plat({ x: X(u), y: Y(v + 30), w, h: 30 }),
    // a storm cable to ride (rails.js): from (u0, v0) down or up to (u1, v1); `zip` makes it a zip line
    rail: (u0, v0, u1, v1, o = {}) => add('rails', { x0: X(u0), y0: Y(v0), x1: X(u1), y1: Y(v1), ...o }),
    // Bolt's cage (bolt.js): break it and the robot dog joins you for good
    cage: (u) => add('breakables', { x: X(u), y: Y(84), w: 70, h: 84, hp: 120, cage: true }),
    // a stash only Bolt's spring pad reaches: the dog barks near it
    boltTank: (u, v) => add('tanks', { id: `bolt-${atX}-${u}`, x: X(u), y: Y(v), bolt: true }),
    boltCapsule: (u, v, big = false) => add('capsules', { x: X(u), y: Y(v), big, bolt: true }),
    gateDoor: (u, id) => add('doors', { id, x: X(u), y: Y(720), w: 40, h: 720, open: false }),
    hint: (u, v, skill) => add('tutorial', { x: X(u), y: Y(v), skill }),
    sign: (u, kind = 'mech') => add('signs', { x: X(u), y: floorY, kind }),
    suit: (u, dockU, extra = {}) => add('mechs', { x: X(u), y: floorY, min: X(extra.minU ?? 20), dock: X(dockU), noReboot: !!extra.noReboot }),
    gate: (u, steel = true) => {
      if (steel) {
        // THE BALL'S WAY THROUGH (owner, 4 Dec 2026: a playtester who had lost the suit stood at the steel door and rage-quit):
        // an opening in the wall above the slab, higher than a double jump reaches; the wall under it is stone, so a wall jump
        // up its face (either side) gets the ball in. The suit is too tall for it and still smashes the door.
        const [lo, hi] = GATE_HOLE;
        plat({ x: X(u), y: Y(lo), w: 90, h: lo - 170, wall: true, gateHole: true });
        plat({ x: X(u), y: Y(720), w: 90, h: 720 - hi, wall: true, slick: true });
      } else plat({ x: X(u), y: Y(720), w: 90, h: 720 - 170, wall: true, slick: true });
      // the steel slab fills the corridor mouth (its painting is half as wide as it is tall); the crystal one is a plug
      add('breakables', steel ? { x: X(u + 5), y: Y(170), w: 80, h: 170, hp: 1200, steel } : { x: X(u + 28), y: Y(170), w: 34, h: 170, hp: 600 });
    },
    // a generator only fists smash; the lifts and bridges that carry its `power` id start moving when it falls (world.js)
    machine: (u, power, v = 0) => add('breakables', { x: X(u), y: Y(v + 150), w: 100, h: 150, hp: 900, steel: true, machine: true, power }),
    // a lift: rests at its base until its machine is smashed, then rides between v and v2 (period s per round trip)
    lift: (u, v, w, v2, power, period = 6) => plat({ x: X(u), y: Y(v), w, h: 18, move: { x2: X(u), y2: Y(v2), period }, power }),
    tank: (u, v) => add('tanks', { id: `t${u}`, x: X(u), y: Y(v) }),
    crag: (u, v, w) => plat({ x: X(u), y: Y(v), w, h: v, wall: true, slick: true }),
    spring: (u, w, vy) => plat({ x: X(u), y: Y(6), w, h: 6, spring: vy }),
    ledge: (u, v, w) => plat({ x: X(u), y: Y(v), w, h: 18 }),
    capsule: (u, v, big = false) => add('capsules', { x: X(u), y: Y(v), big }),
    trap: (u, w) => add('traps', { x: X(u), y: Y(20), w, h: 20, period: 0, phase: 0 }),
    // (u, top): the foe's left edge and the height of its TOP
    beacon: (u) => add('grids', { x: X(u), y: floorY }),
    // a full-height door that gives way when the foe named `id` falls
    door: (u, id) => add('doors', { id: `gate-${id}`, x: X(u), y: Y(720), w: 40, h: 720, openOnKill: id }),
    foe: (type, u, top, extra = {}) => {
      const w = extra.w || 40;
      const o = { type, ...extra, x: X(u), y: Y(top) };
      if (extra.x1 != null) { o.x1 = X(extra.x1); o.x2 = X(extra.x2); } else { o.x1 = X(u); o.x2 = X(u + w); }
      add('enemies', o);
    }
  };
};

/**
 * THE STATIC YARDS: a door that only a discharge opens, because its switch sits sealed in a vault (hold the burst: the
 * wave goes through walls). One per two stages or so, each a twist on the first (stage 1's, above, teaches it).
 */
const staticYard = (atX, floorY, variant) => ({
  atX, floorY, w: 1700, kind: 'discharge', build: (k) => {
    k.hint(260, 200, 'radial');
    if (variant === 'fuses') { // two vaults, one on a pillar: BOTH switches open the door, a charger rushes the first
      k.foe('charger', 320, 40, { x1: 260, x2: 520 });
      k.vault(620, 120, 110, 710, 50, 'yard-door');
      k.ground(900, 160, 180);
      k.vault(930, 100, 100, 1000, 50, 'yard-door', 180);
      k.gateDoor(1280, 'yard-door');
      k.capsule(1400, 40); k.capsule(1560, 40, true);
    } else if (variant === 'spikes') { // a spike bed lies between you and the vault: no walking up to it, the wave carries over
      k.foe('shielded', 300, 40, { x1: 240, x2: 420 });
      k.trap(560, 340);
      k.vault(960, 130, 120, 1055, 50, 'yard-door');
      k.gateDoor(1300, 'yard-door');
      k.capsule(480, 40); k.capsule(1420, 40); k.capsule(1580, 40, true);
    } else { // 'tower': the vault stands high on a pillar; a drone circles over the way
      k.foe('shielded', 300, 40, { x1: 240, x2: 430 });
      k.foe('float', 760, 230, { x1: 600, x2: 1000 });
      k.ground(700, 240, 220);
      k.vault(730, 120, 110, 820, 50, 'yard-door', 220);
      k.gateDoor(1240, 'yard-door');
      k.capsule(1380, 40); k.capsule(1560, 40, true);
    }
  }
});

/**
 * THE SIEGE ROOM (stage 2, a mini-boss in the middle of the stage): a low corridor with a fresh suit, a boss door that opens as
 * the hero walks up to it, an isolated room with a siege tank whose plating shrugs shots off (fists chip it; the four explosive
 * barrels beside it are what it fears), a door that slams shut behind him, and a second door and corridor that open when the
 * tank falls. Wreck the suit and it breaks apart and the ball climbs out to fight on alone.
 */
const siegeRoom = (atX, floorY) => ({
  atX, floorY, w: 2900, kind: 'siege', build: (k) => {
    k.beacon(80);
    k.sign(170);
    k.suit(230, 2780, { minU: 150, noReboot: true });
    k.capsule(420, 60, true);
    k.ceiling(0, 680, 330);                                   // the entry corridor
    k.bossDoor(660, 330, { id: 'siege-in', auto: true, lockOn: 'siege', boss: true });
    k.wallOver(660, 40, 330, 700);                            // the wall over the door
    k.ceiling(700, 1380, 700);                                // the room's ceiling
    k.ledge(840, 170, 150); k.capsule(910, 215);
    k.barrel(1300); k.barrel(1356);
    k.foe('tank', 1470, 170, { id: 'siege', siege: true, hp: 3000, w: 200, h: 170, fireMul: 0.7 });
    k.barrel(1780); k.barrel(1836);
    k.ledge(1900, 170, 150); k.capsule(1970, 215, true);
    k.capsule(1100, 60);
    k.bossDoor(2060, 330, { id: 'gate-siege', openOnKill: 'siege', boss: true });
    k.wallOver(2060, 40, 330, 700);
    k.ceiling(2100, 700, 330);                                // the way out
    k.capsule(2300, 60); k.capsule(2500, 60, true);
  }
});

/**
 * THE ZIP LINE: a short stair up to a pylon, then one long cable down the whole passage. Ride it (the camera pulls back 20 %),
 * shoot the drones that home in on you before they arrive, and take the energy capsules strung along it: on a clean ride they
 * carry the hero past a full bar, into OVERPOWERED. A few hang above the cable (jump, land on it again).
 */
const zipLine = (atX, floorY) => ({
  atX, floorY, w: 4500, kind: 'zip', build: (k) => {
    k.beacon(60);
    k.sign(120);
    k.ledge(170, 170, 150); k.ledge(340, 330, 130); k.ledge(500, 470, 120);   // the stair up to the pylon (each step within a double jump)
    const U0 = 660, V0 = 520, U1 = 4100, V1 = 70, lineV = (u) => V0 + ((V1 - V0) * (u - U0)) / (U1 - U0);
    k.rail(U0, V0, U1, V1, { zip: true, speed: 560 });
    for (let i = 0; i < 9; i++) { // the drones: hovering over the cable until the hero is near
      const u = 1500 + i * 280;
      k.foe('float', u, lineV(u) + 70 + (i % 3) * 40, { homing: true, range: 700, homeSpeed: 300 + (i > 5 ? 40 : 0), x1: u, x2: u });
    }
    for (let i = 0; i < 11; i++) { // the capsules: on the cable (player centre is ~24 above it), a few above it for a jump
      const u = 950 + i * 270, big = i % 4 === 3;
      k.capsule(u, lineV(u) + 26, big);
      if (i % 3 === 1) k.capsule(u + 130, lineV(u + 130) + 170, false);
    }
    k.capsule(4300, 40, true);
  }
});

/**
 * THE RAIL YARD: three cables over a pit, each starting a little past where the last one ends and a little higher or lower: ride one,
 * jump (the double jump is back) and land on the next. Volt charges all the way; drones patrol the gaps.
 */
const railYard = (atX, floorY) => ({
  atX, floorY, w: 3000, kind: 'rails', noFloor: true, build: (k) => {
    k.ground(0, 480);
    k.spring(250, 90, 1250);                           // a spring to throw you up to the first cable
    k.pit(480, 1900);
    k.rail(400, 290, 1080, 190);
    k.rail(1160, 340, 1840, 250);
    k.rail(1920, 400, 2540, 140);
    k.ground(2380, 620);
    const L = [[400, 290, 1080, 190], [1160, 340, 1840, 250], [1920, 400, 2540, 140]];
    for (const [u0, v0, u1, v1] of L) for (let i = 1; i <= 4; i++) { const u = u0 + ((u1 - u0) * i) / 5; k.capsule(u, v0 + ((v1 - v0) * i) / 5 + 26, i === 4); }
    k.foe('float', 1100, 230, { x1: 1000, x2: 1260 });
    k.foe('float', 1880, 330, { x1: 1760, x2: 2020 });
    k.capsule(2750, 40, true);
  }
});

/**
 * BOLT'S KENNEL (stage 4): a cage between two guards. Break it and the storm-dog robot is yours (B calls him; he drops in as a
 * spring pad). A little further on, a ledge too high for the double jump shows what he is for.
 */
const kennel = (atX, floorY) => ({
  atX, floorY, w: 1700, kind: 'kennel', build: (k) => {
    k.beacon(60);
    k.sign(160);
    k.foe('patrol', 380, 40, { x1: 320, x2: 560 });
    k.foe('charger', 1000, 40, { x1: 880, x2: 1060 });
    k.capsule(260, 40, true); k.capsule(700, 40);
    k.cage(760);
    k.ledge(1180, 470, 240);                          // out of reach of any jump: Bolt's pad takes you there
    k.boltCapsule(1240, 520); k.boltCapsule(1300, 520); k.boltCapsule(1360, 520, true);
    k.boltTank(1430, 520);
  }
});

/**
 * A BOLT NOOK: a plain stretch with a ledge high above the ground (out of every jump the hero has) and a stash on it that Bolt
 * barks at. `n` = how much higher (and, at 3, a second ledge above the first: call him again from up there).
 */
const boltNook = (atX, floorY, n) => ({
  atX, floorY, w: 1400, kind: 'nook', build: (k) => {
    const H = [0, 540, 600, 560][n];
    k.capsule(180, 40); k.capsule(1200, 40, true);
    k.ledge(500, H, 260);
    k.boltCapsule(560, H + 50); k.boltCapsule(620, H + 50); k.boltCapsule(680, H + 50, true);
    if (n >= 3) { k.ledge(820, H + 380, 200); k.boltTank(900, H + 430); } else k.boltTank(740, H + 50);
  }
});

/** Nothing that walks comes nearer than this to a passage: the ball meets the robot in peace. */
const CALM = 320;

/** Bombers overhead, girders to shelter under, and a swarm that follows: the later stages' stretches. */
const airRaid = (atX, floorY, bombers, swarms) => ({
  atX, floorY, w: 1700, kind: 'raid', build: (k) => {
    k.ledge(420, 170, 150);
    k.ledge(960, 170, 150);
    k.ledge(1360, 170, 120);
    k.capsule(495, 60);
    k.capsule(1035, 215, true);
    k.capsule(1560, 60);
    for (let i = 0; i < bombers; i++) k.foe('bomber', 620 + i * 420, 330 + (i % 2) * 40, { x1: 460 + i * 420, x2: 900 + i * 420, w: 56, h: 40 });
    for (let i = 0; i < swarms; i++) k.foe('swarm', 1150 + i * 220, 190 + i * 60, { x1: 1150 + i * 220, x2: 1150 + i * 220, w: 66, h: 52 });
  }
});

const PASSAGES = {
  // stage 2, mid-level: THE SIEGE ROOM (a mini-boss behind a boss door), cut in at the long floor after the lift
  2: [siegeRoom(1960, 1000)],
  // stage 15 (the generator yard, third in play order): THE GENERATOR YARD. Two machines, each locking a way up: smash it and its lift starts. Walkers and a charger
  // first (the fists answer them), a steel barricade, then the yard: a wall too high to climb, a lift that is dead until the
  // generator beside it falls, a gun deck, a second generator on it, a second lift up to a bridge high over the last wall.
  // (4970 in the old stage 1's frame, after its climb: that stage moved 1520 left when it was split, fit test 0.5.1)
  15: [{ atX: 3450, floorY: 720, w: 3300, build: (k) => {
    k.sign(80);
    k.suit(230, 3150);
    k.foe('patrol', 560, 40, { x1: 500, x2: 640 });
    k.foe('patrol', 720, 40, { x1: 680, x2: 800 });
    k.capsule(835, 40);                              // a refill before the barricade, for a ball that walked up to it on foot (run 2)
    k.gate(860);
    // the yard: the charger runs at the ball while it swings at generator A
    k.foe('charger', 960, 40, { x1: 940, x2: 1160 });
    k.machine(1030, 'm1');
    k.capsule(980, 40, true);                        // BIG: through the barricade, a refill (the yard ran a first robot dry — playtest-flaws)
    k.lift(1190, 14, 120, 560, 'm1');                // dead until A falls; then it rides to the deck
    k.crag(1330, 500, 110);                          // the wall under the deck: no way on at ground level
    // the deck (560 up): two turrets, a drone, a charger; generator B at its far end
    k.ledge(1310, 560, 1000);
    k.foe('shooter', 1540, 624, { hp: 900, w: 50, h: 64 });
    k.foe('shooter', 1950, 624, { hp: 900, w: 50, h: 64 });
    k.foe('charger', 1650, 600, { x1: 1600, x2: 1880 });
    k.foe('float', 1700, 830, { x1: 1450, x2: 1950 });
    k.capsule(1480, 620);
    k.capsule(1790, 625, true);
    k.machine(2150, 'm2', 560);
    // the way back down for a ball that dropped off the deck (every step within a double jump)
    k.ledge(1450, 150, 110);
    k.ledge(1500, 300, 110);
    k.ledge(1450, 440, 110);
    // the bridge (980 up): lift B carries the suit up; the last wall (640) is beneath it
    k.lift(2330, 560, 120, 980, 'm2');
    k.ledge(2450, 980, 380);
    k.foe('shooter', 2700, 1044, { hp: 900, w: 50, h: 64 });
    k.capsule(2520, 1040);
    k.capsule(2640, 1040, true);
    k.crag(2570, 640, 110);
    k.ledge(2440, 400, 110);                         // the ball's way back up from the pocket under the bridge
    k.ledge(2500, 250, 100);
    k.beacon(2900);
    k.foe('tank', 2970, 96, { hp: 600, w: 96, h: 96 });
    k.gate(3040);
  } }],
  // stage 14 (GAP RUN, second in play order): the three lesson yards that sat in the old stage 1 after its chimney.
  // THE GAP RUN. Two pits wider than a double jump: the dash closes the last stretch.
  // (3 Dec 2026, the owner: the dash is taught FIRST on its own, in a charged field whose floor and ceiling bite anyone who walks
  // or jumps in, while a dash crosses untouched; then the two gaps ask for it after two jumps)
  14: [{ atX: 400, floorY: 720, w: 2280, kind: 'dash', noFloor: true, build: (k) => {
    k.ground(0, 660);
    k.crag(60, 70, 110);                            // a step up and down on the way in (owner: the yards were flat floor)
    k.capsule(115, 110);                            // ...with its capsule on top
    // THE FIELD: 70 across (owner, 4 Dec 2026: 150 was too wide to cross easily with one dash — 87; 5 Dec 2026: 20 % less again,
    // same centre), under a ceiling 130 up, with a hatch in it at the steel door's heights (the way over for a ball that cannot dash it)
    k.zap(371, ZAP_W, 130, true);
    k.sign(250, 'dash');                            // ...and before it a sign with the dash button (roadmap #13: a reminder that outlasts the tip)
    k.capsule(560, 40);                             // ...and a capsule for having crossed it
    k.pit(660, 540); k.dashgap(660, 540);           // a jump and a double jump carry less than this: the dash adds the rest
    k.ground(1200, 260);
    k.capsule(1330, 40, true);                      // the dash costs energy: a refill before the second gap
    k.pit(1460, 480); k.dashgap(1460, 480, 80);
    k.ground(1940, 240, 80);                        // the far side is a step higher: reach it, not only cross
    k.capsule(2060, 130);
    k.ground(2180, 100);
  } },
  // ...and right behind it THE STATIC YARD: a shielded walker and a door whose switch sits sealed in a vault. Hold the burst:
  // the discharge goes through the walls, pops the shield and flips the switch.
  { atX: 2680, floorY: 720, w: 1500, kind: 'discharge', build: (k) => {
    k.beacon(120);                                   // a checkpoint at each yard's door (the first stages never restart)
    k.hint(300, 200, 'radial');
    k.capsule(210, 40);                              // a refill before the vault (0.6.1: Gap Run's lives ran dry here — 50 % along)
    // a painted sign before the vault: the burst button and a switch lit through a wall (0.8.6 fit test: the vault was where Gap
    // Run's players stood longest; owner, 5 Dec 2026: "a painted sign that tells the player to use the burst on the switch")
    k.sign(520, 'burst');
    k.vault(640, 130, 120, 735, 50, 'static-door');
    k.crag(850, 90, 70);                             // a block to hop between the vault and its door
    k.gateDoor(1000, 'static-door');
    // (no shielded walker in this yard any more: it stood before the vault, and the burst button appears AT the vault, where it is
    // first needed — game.js skillsShown. Past the door there is no room for its patrol before the armor yard's cut, and the armor
    // yard's own shielded walker teaches popping a shield with the burst right after.)
    k.capsule(1120, 40);
    // through the door: two ledges up to the yard's big capsule
    k.ledge(1170, 130, 120);
    k.ledge(1320, 250, 110);
    k.capsule(1375, 290, true);
  } },
  // ...and then THE ARMOR YARD: a turret in armor that small shots cannot dent (hold the shot to full, release: the full charge
  // cracks it), then a shielded walker with real hp: pop the shield with the discharge, finish it with a full charge. A door
  // waits for the walker.
  { atX: 4180, floorY: 720, w: 1700, kind: 'charge', build: (k) => {
    // (no beacon at this door: on a gentle stage every life comes back where it last stood — three beacons in a row read as
    // filler, owner 3 Dec 2026)
    k.hint(240, 200, 'beam');
    k.capsule(140, 40, true); k.capsule(300, 40);
    // (0.6.1 fit test: 70–80 % along Gap Run was a death peak — the turret wakes 2.5 s after the hero comes in range, then fires its
    // bursts 40 % slower: one threat at a time on a teaching stage)
    k.foe('shooter', 800, 64, { id: 'armor-turret', hp: 900, w: 50, h: 64, firstDelay: 2.5, fireMul: 1.4 });
    // a high route in front of the turret: two ledges up to a capsule, in its line of fire
    k.ledge(380, 130, 120);
    k.ledge(560, 250, 120);
    k.capsule(620, 290); k.capsule(1000, 40, true);
    k.foe('shielded', 1180, 40, { id: 'armor-walker', x1: 1100, x2: 1330, hp: 250 }); // (500 → 250, playtest-flaws: 60–81 s and 2–3 deaths at its door on every device)
    k.door(1560, 'armor-walker');
    k.capsule(1640, 40, true);
  } }
  ],
  // stage 4: charger and walker, a barricade, a turret on the crag, a shielded guard, a run of crystal walls
  4: [{ atX: 5560, floorY: 760, w: 2700, build: (k) => {
    k.sign(80);
    k.suit(230, 2520);
    k.capsule(480, 40);
    k.foe('charger', 700, 40, { x1: 560, x2: 800 });
    k.foe('patrol', 780, 40, { x1: 740, x2: 840 });
    k.gate(900);
    k.crag(1170, 320, 220);
    k.ledge(1390, 170, 110);
    k.foe('shooter', 1300, 384, { hp: 900, w: 50, h: 64 });
    k.capsule(1230, 380, true);
    k.foe('shielded', 1660, 40, { x1: 1580, x2: 1760 });
    k.foe('float', 1720, 150, { x1: 1620, x2: 1840 });
    k.gate(1900, false);
    k.gate(2060, false);
    k.capsule(2200, 40);
    k.gate(2330);
  } },

  staticYard(5560, 760, 'fuses'),
  zipLine(5560, 760),
  kennel(5560, 760)],
  // stage 7: stomp through a spike bed, fell a tank, climb two crags, clear the chargers, break out
  5: [airRaid(5560, 1040, 1, 1), boltNook(5560, 1040, 1)],
  8: [airRaid(2108, 760, 2, 1), zipLine(2108, 760), boltNook(2108, 760, 2)],
  10: [airRaid(5340, 440, 2, 1), staticYard(5340, 440, 'tower'), railYard(5340, 440), boltNook(5340, 440, 3)],
  11: [airRaid(4220, 1140, 2, 2), zipLine(4220, 1140), boltNook(4220, 1140, 3)],
  7: [{ atX: 5260, floorY: 760, w: 2900, build: (k) => {
    k.sign(80);
    k.suit(230, 2700);
    k.trap(520, 330);
    k.capsule(700, 150);
    k.foe('tank', 990, 96, { hp: 600, w: 96, h: 96 });
    k.gate(1180);
    k.crag(1470, 320, 170);
    k.crag(1640, 600, 170);
    k.ledge(1810, 450, 100);
    k.ledge(1940, 300, 100);
    k.ledge(2070, 150, 100);
    k.capsule(1725, 660, true);
    k.foe('charger', 2160, 40, { x1: 2080, x2: 2280 });
    k.foe('charger', 2300, 40, { x1: 2220, x2: 2400 });
    k.capsule(2330, 150);
    k.gate(2470);
  } },
  // the foreman's yard, straight after: a checkpoint, a fresh suit, the mini-boss, and a door that waits for its fall.
  // Wreck the suit here and it stays a wreck: finish on foot (the foreman takes shots and bursts too)
  { atX: 8160, floorY: 760, w: 2100, kind: 'boss', build: (k) => {
    k.beacon(80);
    k.sign(180);
    k.suit(300, 1950, { minU: 230, noReboot: true });
    k.capsule(520, 60, true);
    k.ledge(760, 170, 140);
    k.capsule(830, 215);
    k.foe('brute', 1200, 140, { id: 'foreman', x1: 640, x2: 1560, w: 120, h: 140 });
    k.ledge(1420, 170, 140);
    k.capsule(1490, 215, true);
    k.door(1720, 'foreman');
  } },
  staticYard(5260, 760, 'spikes'),
  railYard(5260, 760),
  boltNook(5260, 760, 2)]
};

/** Cut the robot passage of stage `id` into `level`, if it has one. */
export const addMechPassage = (id, level) => {
  // in order: each `atX` is measured on the stage as the ones before it left it
  for (const s of PASSAGES[id] || []) {
    openStage(level, s.atX, s.w, CALM);
    const k = kit(level, s.atX, s.floorY);
    if (!s.noFloor) k.floor(s.w);
    s.build(k);
    (level.passages || (level.passages = [])).push({ x: s.atX, w: s.w, floorY: s.floorY, kind: s.kind || 'mech' });
  }
  return level;
};
