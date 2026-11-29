// difficulty.js — four presets over the tuning table. EASY is the balance the game shipped with (no change at all);
// the others scale how hard the stage hits back (damage, fire rate, telegraph, speeds, armour plates, foe health).
// Applied on top of a snapshot of the shipped values, so switching back to easy restores the exact original numbers.
import { TUNING } from './tuning.js';

export const DIFFICULTIES = ['easy', 'medium', 'hard', 'challenger'];

// value × multiplier (dmg = what a hit drains, rate = firing intervals, speed = bullet / charge speeds)
const DMG = ['bombDrain', 'swarmDrain', 'bruteDrain', 'chickDrain', 'bossDiveDrain', 'bossBulletDrain', 'enemyBulletDrain', 'enemyContactDrain', 'turretBallDrain', 'overlordDashDrain', 'trapDrain', 'strikeDrain'];
const RATE = ['shooterFireInterval', 'turretBurstInterval', 'tankFireInterval', 'overlordFireEvery', 'overlordSwarmEvery'];
const SPEED = ['enemyBulletSpeed', 'bossBulletSpeed', 'bossDiveSpeed'];
const WIND = ['bossTelegraph', 'bossDiveWind'];

const preset = (dmg, rate, speed, wind, extra) => ({ dmg, rate, speed, wind, ...extra });
const PRESETS = {
  easy: preset(1, 1, 1, 1, {}),
  // a fair fight: the same attacks, a little quicker and a little more painful, one more armour plate, three drones
  medium: preset(1.45, 0.85, 1.08, 0.88, { bossArmorBonus: 1, overlordSwarmMax: 3, bossRate: 0.9, bossWindow: 0.9, bossExtraBullets: 0 }),
  hard: preset(1.8, 0.72, 1.16, 0.76, { bossArmorBonus: 1, overlordSwarmMax: 3, enemyHpScale: 1.3, capsuleScale: 0.85, bossRate: 0.65, bossWindow: 0.7, bossExtraBullets: 2 }),
  challenger: preset(2.3, 0.6, 1.25, 0.66, { bossArmorBonus: 2, overlordSwarmMax: 4, enemyHpScale: 1.6, capsuleScale: 0.7, voltDecayPerSec: 0.8, bossRate: 0.5, bossWindow: 0.55, bossExtraBullets: 3 })
};
const CAPS = ['capsuleSmall', 'capsuleBig'];
const ALL = [...DMG, ...RATE, ...SPEED, ...WIND, ...CAPS, 'overlordSwarmMax', 'voltDecayPerSec'];

let BASE = null;
export const applyDifficulty = (name) => {
  if (!BASE) BASE = Object.fromEntries(ALL.map((k) => [k, TUNING[k]]));
  const p = PRESETS[name] || PRESETS.easy;
  for (const k of ALL) TUNING[k] = BASE[k];
  for (const k of DMG) TUNING[k] = BASE[k] * p.dmg;
  for (const k of RATE) TUNING[k] = BASE[k] * p.rate;
  for (const k of SPEED) TUNING[k] = BASE[k] * p.speed;
  for (const k of WIND) TUNING[k] = BASE[k] * p.wind;
  for (const k of CAPS) TUNING[k] = BASE[k] * (p.capsuleScale ?? 1);
  if (p.overlordSwarmMax) TUNING.overlordSwarmMax = Math.max(BASE.overlordSwarmMax, p.overlordSwarmMax);
  if (p.voltDecayPerSec) TUNING.voltDecayPerSec = p.voltDecayPerSec;
  TUNING.bossArmorBonus = p.bossArmorBonus || 0;
  TUNING.bossRate = p.bossRate || 1; TUNING.bossWindow = p.bossWindow || 1; TUNING.bossExtraBullets = p.bossExtraBullets || 0;
  TUNING.enemyHpScale = p.enemyHpScale || 1;
  TUNING.difficulty = DIFFICULTIES.includes(name) ? name : 'easy';
  return TUNING.difficulty;
};
