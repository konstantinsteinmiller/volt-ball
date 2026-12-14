// skyLevel.js — the airship stage (roadmap #5), the fifth in play order. Its id is 13: ids are how names, medals, ghosts and
// secrets are stored, so a stage put in the middle takes a new id and nothing else is renumbered.
//
// A short walk to the parked skimmer, the flight (flight.js) over open sky, and the landing ground with the Storm Dynamo.
// `waves`: [seconds into the flight, foe, height in the sky band 0 (top) .. 1 (bottom)].

const FLOOR = 840, H = 880, W = 10300;
/** The flight ends here: the camera stands still for the fortress. */
const END_CAM = 520 + 165 * 46;

// FOUR BEATS (Dec 2026 rework; the walk, the boarding and the fortress stay):
//   introduction  drones alone: they only cross, nothing shoots back — steer and tap
//   development   one shooter at a time (the gunship's laser with its warning line, the rocketeer, the bombard), then a pair
//   twist         STORM GATES: lightning columns with a gap to steer through, capsules in each gap; few foes among them
//   conclusion    a short last push, then the fortress
const waves = [
  // introduction
  [1.0, 'skydrone', 0.3], [1.8, 'skydrone', 0.55], [2.6, 'skydrone', 0.8],
  [5.0, 'skydrone', 0.5], [5.5, 'skydrone', 0.5], [6.0, 'skydrone', 0.5],
  [8.2, 'skydrone', 0.25], [8.2, 'skydrone', 0.75],
  // development
  [11.0, 'gunship', 0.45],
  [14.5, 'skydrone', 0.15], [14.9, 'skydrone', 0.85],
  [16.0, 'rocketeer', 0.6],
  [19.5, 'bombard', 0.1],
  [22.0, 'gunship', 0.15], [22.4, 'gunship', 0.8],
  // twist (the gates: below)
  [28.6, 'skydrone', 0.5],
  [33.6, 'gunship', 0.5],
  // conclusion
  [38.0, 'rocketeer', 0.2], [39.0, 'skydrone', 0.4], [39.4, 'skydrone', 0.6],
  [40.5, 'bombard', 0.15], [42.0, 'gunship', 0.85]
];
/** The storm gates: [seconds into the flight, where the gap stands in the band 0 (top) .. 1 (bottom), the gap's height]. */
const gates = [[25.0, 0.25, 230], [27.5, 0.75, 220], [30.0, 0.35, 210], [32.5, 0.8, 200], [35.0, 0.5, 190]];
/** Where the ship is at a moment of the flight (it rides ~170 into the view). */
const shipAt = (t) => 520 + 165 * t + 170;

export const SKY_LEVEL = {
  id: 13, name: 'Sky Raid', w: W, h: H, spawn: { x: 120, y: FLOOR - 42 }, facing: 1,
  noOvercharge: true, // no OVERPOWERED aboard: capsules stop at full
  platforms: [
    { x: 0, y: 0, w: 24, h: FLOOR, wall: true, bound: true },
    { x: W - 24, y: 0, w: 24, h: H, wall: true, bound: true },
    { x: 0, y: FLOOR, w: 1300, h: H - FLOOR },       // the airfield
    { x: 8500, y: FLOOR, w: W - 8500, h: H - FLOOR }, // the landing ground
    { x: 40, y: FLOOR - 170, w: 150, h: 18 }          // the ledge under the secret
  ],
  doors: [], switches: [], traps: [], blockers: [], breakables: [], tutorial: [],
  // the secret: behind the start, above a ledge nobody walking right will look back at
  tanks: [{ id: 't13-secret', x: 90, y: FLOOR - 330 }],
  capsules: [{ x: 420, y: FLOOR - 60 }, { x: 560, y: FLOOR - 90 }, { x: 9100, y: FLOOR - 60, big: true }],
  enemies: [],
  exit: { x: 9640, y: FLOOR - 120, w: 56, h: 120 },
  // analytics: the end of each beat (game.js _marks)
  marks: [{ id: 'y1', x: shipAt(11) }, { id: 'y2', x: shipAt(25) }, { id: 'y3', x: shipAt(38) }],
  flight: { dock: 780, ground: FLOOR, startCam: 520, speed: 165, cruise: (END_CAM - 520) / 165, top: 190, bottom: 690, landX: 8650, waves, gates }
};
