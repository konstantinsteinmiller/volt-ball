// assetPlan.js — which paintings and sounds are needed WHEN (roadmap #hot-1).
//
// Three tiers, decided by the player's own progress:
//   critical  everything the stage being entered can put on screen — decoded BEFORE
//             the loader clears, so nothing pops in;
//   next      the following stage, then the ones after it — fetched in the
//             background once the player is already playing;
//   rest      what is left (menus, earlier stages), last.
// Pure data in, key lists out: tested against the level data, so a new foe or set
// piece cannot be forgotten silently (tests/volt/assetPlan.test.ts).

import { DROP_KINDS, dropSpots } from './hooks.js';

/** Painted rig parts per enemy type (render.js RIGS), plus what that foe fires or wears. */
const FOE_ART = {
  flutter: ['rig/diver-body', 'rig/diver-wing', 'boss/diver', 'pickup/feather', 'ui/ctl-beam'], // the Storm Flutter at Gap Run's gate (flutter.js)
  patrol: ['rig/walker-body', 'rig/walker-leg', 'enemy/patrol'],
  float: ['rig/drone-body', 'rig/drone-rotor', 'enemy/float'],
  shooter: ['rig/turret-base', 'rig/turret-gun', 'rig/shell', 'enemy/shooter', 'pickup/bullet'],
  tank: ['rig/tank-hull', 'rig/tank-turret', 'rig/tank-shell', 'enemy/tank'],
  charger: ['rig/charger-body', 'rig/charger-leg', 'rig/charger-drill', 'enemy/charger'],
  // a popped shield is drawn with the walker's painting
  shielded: ['rig/guard-body', 'rig/guard-arm', 'rig/guard-leg', 'enemy/shielded', 'enemy/bubble', 'enemy/patrol'],
  relay: ['enemy/relay'],
  bomber: ['rig/bomber-body', 'rig/bomber-prop', 'rig/bomb', 'rig/bomb-blast'],
  swarm: ['rig/swarm-bug', 'rig/swarm-wing'],
  brute: ['rig/brute-body', 'rig/brute-arm', 'rig/brute-leg', 'rig/tank-shell'],
  chick: ['rig/chick-body', 'rig/chick-wing'],
  // the picked foes: one animation strip each (a runner's blast and a mimic's disguise borrow existing paintings)
  mole: ['anim/mole'], mirror: ['anim/mirror'], jelly: ['anim/jelly'], runner: ['anim/runner', 'rig/bomb-blast'], snail: ['anim/snail'],
  spider: ['anim/spider'], mimic: ['anim/mimic', 'pickup/capsule'], wheel: ['anim/wheel']
};

const BOSS_ART = {
  gunner: ['rig/gunner-ufo', 'rig/gunner-cannon', 'rig/ufo-flame', 'rig/bomb', 'rig/tank-shell'],
  diver: ['rig/diver-body', 'rig/diver-wing', 'pickup/feather', 'rig/chick-body', 'rig/chick-wing'],
  warden: ['rig/warden-body', 'rig/beetle-wing', 'pickup/boomerang', 'fx/warp-gate', 'fx/warp-column'], // (the rune: its warp)
  // the overlord's swarm are flying gun drones
  overlord: ['rig/overlord-body', 'rig/jetpack', 'rig/booster-flame', ...FOE_ART.float, 'pickup/bullet', 'rig/turret-gun'] // the barrel: a downed drone sheds one (juice.js)
};
const ARCHETYPES = ['gunner', 'diver', 'warden', 'overlord'];
/** The ride-in robot, its signpost and the barricade only its fists break (mech.js). */
const MECH_ART = ['rig/mech-body', 'rig/mech-arm', 'rig/mech-leg', 'ui/sign-mech', 'prop/mech-gate', 'prop/mech-gate-dented'];

/** The Storm Dynamo's charge-up: three auras of two frames, the lift-off column, rings and rubble. */
const PUMP_ART = ['aura-1a', 'aura-1b', 'aura-2a', 'aura-2b', 'aura-3a', 'aura-3b', 'lift-column', 'lift-ring', 'lift-burst', 'rock-1', 'rock-2', 'rock-3'].map((k) => `fx/${k}`);

/** The airship stage: the skimmer, the fortress, the flying foes and what they throw. */
const AIR_ART = ['air/ship-park', 'air/ship-fly', 'air/ship-hurt', 'air/ship-wreck', 'air/fort', 'air/fort-hurt', 'air/fort-wreck', 'air/rocket',
  'anim/gunship', 'anim/bombard', 'anim/rocketeer', 'rig/drone-body', 'rig/drone-rotor', 'rig/booster-flame', 'rig/tank-shell', 'rig/bomb-blast', 'fx/strike-cloud', 'ui/plaque',
  'air/gate-a', 'air/gate-b', 'air/gate-off', 'air/gate-flash']; // (the storm gates' emitter caps, flight.js GATE)

/** Every stage can show these: the hero, the shot, the bursts, the pickups, the HUD plates. */
const CORE = [
  'hero/ball', 'hero/ball-drained', 'hero/ball-over', 'hero/ball-hit',
  'fx/hero-bolt-1', 'fx/hero-bolt-5', 'fx/hero-bolt-6', 'fx/hero-spark', 'fx/hero-crackle', 'fx/charge-ring', 'fx/charge-cell', 'fx/charge-cell-hot', 'fx/spark', 'fx/charge-orb', 'fx/charge-crown',
  'fx/hit-1', 'fx/hit-2', 'fx/hit-3', 'fx/hit-4', 'fx/death-1', 'fx/death-2', 'fx/death-3', 'fx/death-4',
  'pickup/capsule', 'pickup/capsule-big',
  'ui/socket', 'ui/bar', 'ui/gem', 'ui/btn-primary', 'ui/btn-secondary'
];

/** The art a stage needs. `ctx.weapons` = how many weapons are unlocked, `ctx.tanks` = tanks carried. */
export const stageArt = (level, ctx = {}) => {
  const out = new Set(CORE);
  out.add(`bg/${level.backdrop || 'storm'}`);
  out.add(`bg/par-${level.backdrop || 'storm'}`);
  for (const e of level.enemies || []) for (const k of FOE_ART[e.type] || []) out.add(k);
  if (level.boss) {
    const a = level.boss.archetype || ARCHETYPES[(level.boss.tier || 1) - 1] || 'gunner';
    for (const k of BOSS_ART[a] || []) out.add(k);
    for (const k of [`boss/${a}`, `boss/${a}-cracked`, 'pickup/boss-bullet', 'fx/crack-1', 'fx/crack-2', 'fx/crack-3', 'fx/crack-4', 'ui/plaque']) out.add(k);
    if (level.boss.relays?.length) out.add('enemy/relay');
  }
  const add = (cond, ...keys) => { if (cond) for (const k of keys) out.add(k); };
  const plats = level.platforms || [];
  add(level.exit, 'prop/extractor-off', 'prop/extractor-on', 'prop/extractor-full', ...PUMP_ART);
  add(level.signs?.length, 'ui/sign-double', 'prop/sign-climb');
  add(level.signs?.some((s) => s.kind === 'dash'), 'ui/ctl-dash', 'ui/sign-dash');
  add(level.signs?.some((s) => s.kind === 'burst'), 'ui/ctl-burst', 'ui/sign-burst');
  add(level.chargeHints?.length, 'ui/ctl-beam');
  add(level.signs?.some((s) => s.kind === 'charge'), 'ui/ctl-beam', 'ui/sign-charge');
  add(level.signs?.some((s) => s.kind === 'volt'), 'ui/sign-volt'); // the volt floor's board at Threshold's start (secondAct.js)
  add(level.escorts?.length, 'air/ship-fly', 'air/jet-a', 'air/jet-b', 'air/jet-c', 'air/bolt'); // the hero's own airship crosses the sky (hooks.js ESCORT)
  add(level.enemies?.some((e) => e.dozy), 'fx/snooze-z'); // the sleep mark over a sleeper (render.js drawSnooze)
  add(level.flight, ...AIR_ART);
  add(level.mechs?.length, ...MECH_ART);
  add(level.mechs?.some((m) => m.noReboot), 'prop/mech-wrecked');
  add(level.towers?.length, 'prop/wall-smooth', 'prop/wall-climb', 'prop/hatch');
  add(plats.some((p) => p.wall && p.w <= 40 && p.h >= 100), 'prop/wall-climb');
  add(plats.some((p) => p.slick), 'prop/wall-smooth'); // every slick face, narrow or a wide block's steel casing, wears it
  add(true, 'tile/stone', 'prop/girder'); // the masonry and its cream lip are in every stage
  add(plats.some((p) => p.minVolt), 'prop/power-floor');
  add(plats.some((p) => p.move), 'prop/hover-pod', 'prop/hover-pod-off'); // a lift hangs on two painted thrusters
  add(level.switches?.length, 'prop/switch-post');
  add(level.doors?.some((d) => d.w <= d.h), 'prop/door', 'prop/door-open'); // the steel doors (a hatch is its own piece)
  add(level.traps?.length, 'prop/trap', 'prop/trap-armed');
  add(true, 'ui/hint-arrow', 'ui/hint-arrow-lit', 'ui/arrow-straight'); // every painted arrow: the wall kick, the lessons' and tips' pointers (TutorialLayer)
  add(true, 'ui/countdown-ring', 'ui/countdown-ring-lit'); // a lesson's countdown (lesson-ui sheet)
  add(level.zaps?.length, 'ui/zap-rail'); // the charged field's emitter rails (the dash lesson)
  // the touch buttons' icons: the world's HOLD hint and every coach glyph on a touch pad draw them (small: always)
  add(true, 'ui/ctl-beam', 'ui/ctl-burst', 'ui/ctl-dash', 'ui/ctl-jump');
  add(level.flight, 'ui/ctl-rise'); // the jump button climbs the airship
  add(level.mechs?.length, 'ui/ctl-punch', 'ui/ctl-eject');
  add(level.strikes?.length || level.boss, 'fx/strike-rune', 'fx/strike-cloud', 'fx/strike-bolt', 'fx/strike-burst'); // sky strikes (and the bosses' marked floor strikes)
  add(level.switches?.length, 'prop/switch', 'prop/switch-on', 'prop/node', 'prop/node-on');
  add(level.breakables?.length, 'prop/crystal', 'prop/crystal-cracked');
  add(level.breakables?.some((b) => b.machine), 'prop/machine', 'prop/machine-smashed');
  add(level.warps?.length, 'prop/bdoor', 'prop/bcore');
  add(true, 'ui/mouse-left', 'ui/mouse-right', 'ui/finger'); // the coach's mouse and tapping hand
  add(true, 'fx/check', 'fx/cross'); // the coach's tick and the boss's shrug (small)
  add(level.id === 1, 'air/fort', 'anim/critter'); // Spark's attention hooks: the airship crosses the sky, the critter hops ahead (hooks.js)
  // the airship's drops on every other normal stage (roadmap #14): the ship and what it may drop
  const drops = dropSpots(level);
  add(drops.length, 'air/fort');
  for (const d of drops) { const t = DROP_KINDS[d.kind].type; for (const k of FOE_ART[t] || []) out.add(k); if (DROP_KINDS[d.kind].prize) out.add('pickup/capsule-big'); }
  add(level.rails?.length, 'prop/pylon', 'prop/cable');
  add(level.breakables?.some((b) => b.cage), 'prop/bolt-cage');
  add((level.id >= 4 && !level.gentle) || level.tanks?.some((t) => t.bolt), 'prop/bolt-stand', 'prop/bolt-spring'); // Bolt: freed in stage 4, called from then on
  add(level.breakables?.some((b) => b.barrel), 'prop/barrel');
  add(level.grids?.length, 'prop/grid-off', 'prop/grid-on', 'prop/grid-charge');
  add(level.updrafts?.length, 'prop/vent');
  add(level.crystals?.length, 'prop/dashcrystal', 'prop/dashcrystal-spent');
  add(plats.some((p) => p.spring) || (level.nets || []).some((n) => level.gentle || n.always), 'prop/spring', 'prop/spring-squash'); // (a wall-jump net rises a spring)
  add(plats.some((p) => p.crumble || p.crumbleOn), 'prop/slab'); // (crumbleOn: a boss perch that turns to one mid-fight)
  add(level.tanks?.length || ctx.tanks > 0, 'pickup/tank');
  // art-todo 4b (2026-12-02): the hero's attacks are in every stage (beam body, muzzle, wall splash, the wave rings, the dial, the
  // burn marks and the burst's lock-on), and what each stage shows of the rest
  add(true, 'fx/beam-1', 'fx/beam-2', 'fx/beam-muzzle', 'fx/beam-impact', 'fx/ring-tap', 'fx/ring-big', 'fx/dial-face', 'fx/scorch', 'prop/lock-on');
  add(level.enemies?.length || level.boss, 'fx/hp-frame');
  add(level.boss, 'fx/boss-pointer', 'prop/pip-full', 'prop/pip-empty');
  add(level.enemies?.some((e) => e.guardian) || level.warps?.length, 'fx/padlock'); // (and a B-side door on a stage not yet cleared)
  add(plats.some((p) => p.minVolt), 'prop/power-floor-off');
  add(level.updrafts?.length, 'prop/wind');
  add(level.vaults?.length, 'prop/vault', 'prop/vault-open');
  add(level.switches?.length, 'prop/cable'); // the dormant wire to what a switch powers
  add(level.flight, 'fx/laser', 'prop/smoke');
  if (ctx.weapons > 1) {
    out.add('ui/wpn-buster');
    for (const [i, id] of ['mortar', 'feather', 'coil'].entries()) if (ctx.weapons > i + 1) out.add(`ui/wpn-${id}`);
    out.add('pickup/feather'); out.add('pickup/boomerang');
  }
  return [...out];
};

/**
 * Of a stage's art, what is first seen far from the spawn point (the extraction dynamo at the far end, sky strikes
 * further on): fetched right after the loader clears, so the loader is shorter and nothing pops in.
 */
export const FAR = 1600; // world units: more than two screens
export const lateArt = (level) => {
  const sx = level.spawn?.x ?? 0, far = (x) => Math.abs(x - sx) > FAR;
  const out = [];
  if (level.mechs?.length && level.mechs.every((m) => far(m.x))) out.push(...MECH_ART);
  if (level.exit && far(level.exit.x)) out.push('prop/extractor-off', 'prop/extractor-on', 'prop/extractor-full', ...PUMP_ART);
  // the painted doors and spike shutters: only when none is near the start (they were five pieces on stage 1's first load)
  if (level.doors?.length && level.doors.every((d) => far(d.x))) out.push('prop/door', 'prop/door-open');
  if (level.traps?.length && level.traps.every((t) => far(t.x))) out.push('prop/trap', 'prop/trap-armed');
  if (level.strikes?.length && !level.boss && level.strikes.every((s) => far(s.x))) out.push('fx/strike-rune', 'fx/strike-cloud', 'fx/strike-bolt', 'fx/strike-burst');
  return out;
};

/**
 * The background queue once the current stage is in: the next stages in play order,
 * then the earlier ones (stage select), then anything else the index holds
 * (menu art). Never repeats a key, never includes what is already critical.
 */
export const backgroundArt = (levels, current, allKeys, ctx = {}) => {
  const seen = new Set(stageArt(levels[current], ctx));
  const out = [];
  const push = (keys) => { for (const k of keys) if (!seen.has(k)) { seen.add(k); out.push(k); } };
  for (let i = current + 1; i < levels.length; i++) push(stageArt(levels[i], ctx));
  for (let i = current - 1; i >= 0; i--) push(stageArt(levels[i], ctx));
  push(allKeys);
  return out;
};

/** The big backdrop plates: only the entered stage's pair is part of its start; every other one waits until the sound is in. */
export const isBackdrop = (key) => key.startsWith('bg/');

/** Sounds heard in the first seconds of any stage: fetched first, once the loader has cleared. */
export const FIRST_SFX = ['jump', 'land', 'roll', 'dash', 'shot', 'charge', 'charge-full', 'capsule', 'capsule-big', 'hurt', 'arrive', 'enemy-hit', 'enemy-die', 'fizz', 'shot-max'];
