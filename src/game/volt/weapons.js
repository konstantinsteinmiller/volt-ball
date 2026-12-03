// weapons.js — the boss-weapon arsenal (roadmap Phase 4, Mega Man 2's loadout).
//
// Slot 0 is the Volt Buster: the charge-to-Max-Power beam in skills.js, the
// game's signature and the only thing that cracks boss armor. Every other slot
// is a weapon won from a boss. Each one spends Volt its own way, so the core
// premise — every shot costs — grows into the loadout. Switching is Q, the
// gamepad's left bumper, or a tap on the HUD weapon chip.
//
// A boss weapon fires on PRESS of the shot button (J / left mouse / X / touch
// BEAM), with a short auto-repeat while held; a shot the Volt can't pay for
// fizzles and answers with the refusal sound (playbook: refused input answers).

import { TUNING } from './tuning.js';

/**
 * The arsenal, in switch order. `unlockLevel` is the LEVEL INDEX whose clear
 * unlocks the weapon (beating the boss there). Names live in i18n as `volt.weapon.<id>`,
 * translated in every language (not kept English like the boss names).
 */
export const WEAPONS = [
  { id: 'buster', unlockLevel: -1 },
  // the three bosses' arenas in play order (stage 1 split in three moved every index after it two along: fit test 0.5.1)
  { id: 'mortar', unlockLevel: 4, cost: TUNING.mortarCost, color: '#ffb23a' },
  { id: 'feather', unlockLevel: 8, cost: TUNING.featherCost, color: '#7fe9ff' },
  { id: 'coil', unlockLevel: 11, cost: TUNING.coilCost, color: '#c9a0ff' }
];

export const weaponById = (id) => WEAPONS.find((w) => w.id === id) || WEAPONS[0];

/** Weapons unlocked by a progress record: clearing level i makes unlockedCount ≥ i + 2. */
export const unlockedWeapons = (unlockedCount) =>
  WEAPONS.filter((w) => w.unlockLevel < 0 || w.unlockLevel <= (unlockedCount | 0) - 2);

export class Arsenal {
  constructor() { this.current = 'buster'; this.repeatT = 0; this.prevHeld = false; }
  reset() { this.repeatT = 0; this.prevHeld = false; }
  get weapon() { return weaponById(this.current); }
  get isBuster() { return this.current === 'buster'; }

  /** Step to the next unlocked weapon; returns the new id. */
  cycle(unlockedCount) {
    const list = unlockedWeapons(unlockedCount);
    if (list.length < 2) return this.current;
    const i = list.findIndex((w) => w.id === this.current);
    this.current = list[(i + 1) % list.length].id;
    this.reset();
    return this.current;
  }
  /** Keep the selection valid after a progress reset / load. */
  validate(unlockedCount) {
    if (!unlockedWeapons(unlockedCount).some((w) => w.id === this.current)) this.current = 'buster';
  }

  /** Boss-weapon firing (not the buster): press fires, holding auto-repeats. */
  update(dt, held, ctx) {
    if (this.isBuster) { this.prevHeld = held; return; }
    this.repeatT = Math.max(0, this.repeatT - dt);
    const press = held && !this.prevHeld;
    this.prevHeld = held;
    if (!(press || (held && this.repeatT <= 0))) return;
    const { player, audio } = ctx;
    if (!player.alive) return;
    const w = this.weapon;
    // the Boomer Coil is a boomerang: one in the air at a time (it comes back, then you throw again)
    if (w.id === 'coil' && ctx.world.projectiles.some((q) => q.kind === 'coil' && q.alive)) return;
    if (player.volt <= 0) { if (press) audio?.fizz(); return; }
    this.repeatT = TUNING.mortarRepeat;
    if (w.id === 'mortar') fireMortar(ctx, w);
    else if (w.id === 'feather') fireFeathers(ctx, w);
    else if (w.id === 'coil') fireCoil(ctx, w);
    player.spend(player.price ? player.price(w.cost) : w.cost);
  }
}

// ── Arc Mortar (Gunner) ──────────────────────────────────────────────────────
// A shell lobbed in a high arc that bursts on whatever it touches: over a
// wall, onto a turret that shoots back across the floor, down a shaft.
const fireMortar = (ctx, w) => {
  const { player, world, juice, audio } = ctx;
  const dir = player.facing;
  world.projectiles.push({
    x: player.cx + dir * 14, y: player.cy - 10,
    vx: dir * TUNING.mortarSpeedX + player.vx * 0.3, vy: -TUNING.mortarSpeedY,
    r: 8, dmg: 0, chip: 0, from: 'player', kind: 'mortar', grav: TUNING.mortarGravity, life: 4, alive: true, color: w.color
  });
  juice?.muzzle(player.cx, player.cy, dir, 0.35);
  audio?.mortar?.();
};

// ── Storm Feather (Diver) ────────────────────────────────────────────────────
// Three darts in a fan (up, level, down) that PIERCE: each passes through every
// enemy in its line, hitting each once. For the floaters and flyers a straight
// beam keeps missing, and for a lane of walkers.
const fireFeathers = (ctx, w) => {
  const { player, world, juice, audio } = ctx;
  const dir = player.facing;
  for (const a of [-TUNING.featherSpread, 0, TUNING.featherSpread]) {
    world.projectiles.push({
      x: player.cx + dir * 12, y: player.cy - 4,
      vx: Math.cos(a) * dir * TUNING.featherSpeed, vy: Math.sin(a) * TUNING.featherSpeed,
      r: 7, dmg: TUNING.featherDmg, chip: TUNING.featherChip, from: 'player', kind: 'feather', pierce: true, hits: [], life: 0.9, alive: true, color: w.color
    });
  }
  juice?.muzzle(player.cx, player.cy, dir, 0.25);
  audio?.feather?.();
};

// ── Boomer Coil (Warden) ─────────────────────────────────────────────────────
// A ring of charge thrown forward that curves up into one full loop (radius
// ≈ 230), piercing everything on its path once: forward, the ledge above, and
// the space behind you at the loop's far side.
const fireCoil = (ctx, w) => {
  const { player, world, audio } = ctx;
  const dir = player.facing;
  world.projectiles.push({
    x: player.cx + dir * 14, y: player.cy - 6,
    vx: dir * TUNING.coilSpeed, vy: 0, turn: -dir * TUNING.coilTurn,
    r: 11, dmg: TUNING.coilDmg, chip: TUNING.coilChip, from: 'player', kind: 'coil', pierce: true, hits: [], life: TUNING.coilLife, alive: true, color: w.color
  });
  audio?.coil?.();
};

/**
 * A mortar shell has burst at (x, y): damage everything in the blast radius
 * (shields included — it is an explosion), crack breakables, power switches.
 * Called by World when the shell dies; returns the blast for the effects.
 */
export const mortarBlast = (world, x, y) => {
  const R = TUNING.mortarRadius;
  const inR = (o) => {
    const ox = o.x + (o.w || 0) / 2, oy = o.y + (o.h || 0) / 2;
    return Math.hypot(ox - x, oy - y) <= R + Math.max(o.w || 0, o.h || 0) / 2;
  };
  for (const e of world.enemies) if (e.alive && inR(e)) world.damageEnemy(e, TUNING.mortarDmg, 'radial');
  for (const b of world.breakables) if (b.alive && inR(b)) world.damageBreakable(b, TUNING.mortarDmg);
  for (const sw of world.switches) if (!sw.on && !sw.shotOnly && Math.hypot(sw.x - x, sw.y - y) <= R) world.triggerSwitch(sw);
  if (world.boss && world.boss.alive && inR(world.boss)) (world.bossChips ||= []).push(TUNING.mortarChip); // a shell's blast bites a boss from the FLOOR: no climb, no charge
  (world.blasts || (world.blasts = [])).push({ x, y, r: R });
};
