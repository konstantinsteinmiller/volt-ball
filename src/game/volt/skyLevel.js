// skyLevel.js — the airship stage (roadmap #5), the fifth in play order. Its id is 13: ids are how names, medals, ghosts and
// secrets are stored, so a stage put in the middle takes a new id and nothing else is renumbered.
//
// A short walk to the parked skimmer, the flight (flight.js) over open sky, and the landing ground with the Storm Dynamo.
// `waves`: [seconds into the flight, foe, height in the sky band 0 (top) .. 1 (bottom)].

const FLOOR = 840, H = 880, W = 10300;
/** The flight ends here: the camera stands still for the fortress. */
const END_CAM = 520 + 165 * 46;

const waves = [
  // meet the sky: drones first, then one of each shooter, alone
  [1.0, 'skydrone', 0.3], [1.8, 'skydrone', 0.55], [2.6, 'skydrone', 0.8],
  [5.0, 'gunship', 0.45],
  [9.5, 'skydrone', 0.15], [10.1, 'skydrone', 0.85],
  [11.5, 'bombard', 0.1],
  [16.0, 'rocketeer', 0.6],
  // in pairs
  [20.0, 'gunship', 0.15], [20.4, 'gunship', 0.8],
  [23.5, 'skydrone', 0.5], [24.1, 'skydrone', 0.35], [24.7, 'skydrone', 0.65],
  [27.0, 'bombard', 0.05], [28.0, 'rocketeer', 0.75],
  // the last push
  [33.0, 'gunship', 0.5], [34.0, 'skydrone', 0.1], [34.6, 'skydrone', 0.9],
  [36.5, 'rocketeer', 0.2], [37.5, 'bombard', 0.15], [39.0, 'gunship', 0.85],
  [41.0, 'skydrone', 0.4], [41.6, 'skydrone', 0.6]
];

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
  flight: { dock: 780, ground: FLOOR, startCam: 520, speed: 165, cruise: (END_CAM - 520) / 165, top: 190, bottom: 690, landX: 8650, waves }
};
