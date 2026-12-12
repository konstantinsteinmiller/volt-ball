// skills.js — Skill 1 (Plasma Beam) and Skill 2 (Radial Discharge), both
// charge-on-hold / fire-on-release. Effects are written onto the world
// (world.beamBlast, world.radial, world.projectiles) for render + per-frame
// resolution. Boss interaction is delegated to enemies.bossTakeHit.

import { TUNING } from './tuning.js';
import { clamp, lerp, aabbOverlap, rayRect } from './core.js';
import { bossTakeHit } from './enemies.js';

const ST = TUNING;
/** A listed cost at this stage's price (player.price: tuning.js actionCostMul). Bare test doubles have no `price`. */
const priced = (player, c) => (player.price ? player.price(c) : c);

export class Skills {
  constructor() { this.reset(); }
  reset() {
    this.beamCharge = 0; this.beamHeldPrev = false; this.beamActive = false;
    this.radialCharge = 0; this.radialHeldPrev = false; this.radialActive = false;
  }

  // What the skill being charged WILL cost on release (plan A1) — the HUD draws
  // it as a ghost segment on the Volt bar, red when it would push into debt.
  previewCost(player) {
    let c = 0;
    if (this.beamActive && this.beamCharge >= ST.beamDeadzone) {
      const frac = clamp((this.beamCharge - ST.beamDeadzone) / (ST.beamMaxHold - ST.beamDeadzone), 0, 1);
      c = this.beamCharge >= ST.beamMaxHold - 0.01 ? ST.costBeamMax : lerp(ST.costBeamTap, ST.costBeamMax, frac);
    } else if (this.radialActive) {
      const frac = clamp(this.radialCharge / ST.radialMaxHold, 0, 1);
      c = frac > 0.25 ? lerp(ST.costRadialTap, ST.costRadialMax, frac) : ST.costRadialTap;
    }
    c = priced(player, c); // (the first stages are cheaper: tuning.js actionCostMul)
    // the last stand will catch this shot: the ghost shows it leaving you on the floor, not in debt
    const saved = c > 0 && this._saves(player, c);
    if (saved) c = Math.max(0, player.volt - ST.lastStandLeft);
    return c > 0 ? { amount: c, debt: player.volt - c < 0 } : null;
  }

  // LAST STAND (user design): a shot that would empty you, fired while you are under
  // 25 % Volt, does not kill you ONCE: it leaves you at 5 %. The next one that costs
  // more than you have is fatal as before. Climbing back above 30 % re-arms it
  // (player.lastStand, re-armed in player.update).
  _saves(player, cost) { return player.lastStand && player.volt < ST.lastStandBelow && player.volt - cost <= 0; }
  /** The Volt a shot of `cost` really takes; springs the last stand when it applies. */
  _pay(player, cost, juice, audio) {
    if (!this._saves(player, cost)) return cost;
    player.lastStand = false;
    juice?.lastStand?.(player.cx, player.cy);
    audio?.lastStand?.();
    return player.volt - ST.lastStandLeft; // may be negative: you are lifted to the 5 % floor
  }

  // input: { beamHeld, radialHeld }; ctx: { player, world, juice, audio, view:{w,h} }
  update(dt, input, ctx) {
    const { player } = ctx;
    if (!player.alive) { this.beamCharge = 0; this.radialCharge = 0; return; }

    // ── Beam (Skill 1) ──
    if (input.beamHeld && player.volt > 0) {
      if (!this.beamHeldPrev) this.beamCharge = 0; // the rising charge tone is steered by the engine each step
      this.beamCharge = Math.min(ST.beamMaxHold, this.beamCharge + dt);
      this.beamActive = true;
    } else if (this.beamHeldPrev) {
      this._fireBeam(ctx);
      this.beamCharge = 0; this.beamActive = false;
    }
    this.beamHeldPrev = input.beamHeld && player.volt > 0;

    // ── Radial (Skill 2) ──
    if (input.radialHeld && player.volt > 0) {
      if (!this.radialHeldPrev) { this.radialCharge = 0; }
      this.radialCharge = Math.min(ST.radialMaxHold, this.radialCharge + dt);
      this.radialActive = true;
    } else if (this.radialHeldPrev) {
      this._fireRadial(ctx);
      this.radialCharge = 0; this.radialActive = false;
    }
    this.radialHeldPrev = input.radialHeld && player.volt > 0;
  }

  _fireBeam(ctx) {
    const { player, world, juice, audio, view } = ctx;
    const charge = this.beamCharge;
    // Every release fires, however short the press: a click that did nothing read as a dead game. Below `beamDeadzone`
    // it is the weakest bolt (frac 0); the charge grows from there. There is no separate traveling "tap bullet".
    // single charge-scaled hitscan beam (fires on release only)
    const frac = clamp((charge - ST.beamDeadzone) / (ST.beamMaxHold - ST.beamDeadzone), 0, 1);
    const isMax = charge >= ST.beamMaxHold - 0.01;
    const cost = priced(player, isMax ? ST.costBeamMax : lerp(ST.costBeamTap, ST.costBeamMax, frac));
    if (!player.canSpend(Math.min(cost, 0.0001))) { audio?.fizz(); return; } // a refused shot answers
    const thick = isMax ? view.h * ST.beamMaxThick : lerp(ST.beamChargeThickMin, ST.beamChargeThickMax, frac);
    const dmg = isMax ? ST.beamMaxDmg : lerp(ST.beamTapDmg, ST.beamChargeDmgMax, frac);
    world.turnToward?.(player); // (a guardian behind the ball: the shot goes at it — world.turnToward)
    const dir = player.facing;
    const x0 = player.cx, yC = player.cy;
    const reach = isMax ? view.w : lerp(player.fly ? 640 : 300, view.w, frac); // aboard the airship even a tap carries across the sky

    // the beam is a FAT band: each slice of it runs until ITS OWN first wall, so the top of
    // the beam passes over a low obstacle and keeps hitting what lies beyond it
    const solids = world.solids();
    const wallAt = (y) => { let t = reach; for (const s of solids) { const d = rayRect(x0, y, dir, 0, s, reach); if (d < t) t = d; } return t; };
    const n = Math.max(1, Math.min(24, Math.round(thick / 14)));
    const rows = [];
    for (let i = 0; i < n; i++) { const y = yC - thick / 2 + (i * thick) / n, h = thick / n; rows.push({ y, h, len: wallAt(y + h / 2) }); }
    const len = wallAt(yC); // the centre line: the bolt, the muzzle and the scorch
    const reachLen = Math.max(...rows.map((r) => r.len));
    const band = { x: dir > 0 ? x0 : x0 - reachLen, y: yC - thick / 2, w: reachLen, h: thick };
    // damage band is slightly TALLER than the visible beam so its full width
    // connects (overpowered feel) — not just the bright core.
    const pad = ST.beamDmgPad;
    const dband = { x: band.x, y: yC - thick / 2 - pad, w: reachLen, h: thick + pad * 2 };
    const rects = beamRects({ rows, dir, x0 }, pad);
    const touches = (o) => rects.some((r) => aabbOverlap(r, o));
    // apply damage. Enemies aren't solid → the band overlaps them directly. A
    // breakable IS solid, so it STOPS the beam and the band ends exactly at its
    // face (no overlap) — damage it by ray-distance instead: the wall the beam
    // hit sits at t ≈ len.
    let killed = false, struck = false; // struck: something was really hurt (a shield or a mirror that turns the shot does not count)
    const hits = []; // the renderer arcs lightning from the beam to every foe it struck
    for (const e of world.enemies) if (e.alive && touches(e)) {
      hits.push({ x: e.x + e.w / 2, y: e.y + e.h / 2 });
      const tick = e.hitTick | 0;
      if (world.damageEnemy(e, dmg, isMax ? 'max' : 'beam', player.cx)) killed = true;
      if ((e.hitTick | 0) !== tick && !e.shield) struck = true; // (a graze through a shield is not a real hit: no impact shake)
    }
    let walled = false; // a crystal plug, a generator or a barrel took it: the shot did its job
    for (const b of world.breakables) { if (!b.alive) continue; if (rows.some((r) => rayRect(x0, r.y + r.h / 2, dir, 0, b, reach) <= r.len + 1)) { world.damageBreakable(b, dmg); walled = true; } }
    if (world.boss && world.boss.alive && touches(world.boss)) { hits.push({ x: world.boss.x + world.boss.w / 2, y: world.boss.y + world.boss.h / 2 }); bossTakeHit(world, juice, audio, player, isMax ? 1 : frac); struck = true; } // every shot hurts, in proportion to its charge
    if (killed && isMax) juice?.hitstop(ST.hitstopKill); // hitstop on a Max Power kill (roadmap #5)
    if (struck && isMax) juice?.impact?.(dir); // once per shot, however many it went through

    // A BIG SHOT PAYS IN TWO PARTS (owner, 2026-12-02): a full charge, or one past half, costs `bigShotBase` of its price up front
    // and the rest only when it hits — a foe, the boss, or a breakable wall. The beam is hitscan, so both are known here and it is
    // ONE payment: a miss costs two thirds, a hit the full price. (No refund afterwards: nothing to cap, nothing to stack.)
    const big = isMax || frac > ST.bigShotAbove;
    const due = big && !hits.length && !walled ? cost * ST.bigShotBase : cost;
    this.lastCost = due;
    // spend AFTER firing: an unaffordable shot is fatal (GDD warning), unless the last stand catches it once
    player.spend(this._pay(player, due, juice, audio));
    player.fireT = 0.2;
    world.beamBlast = { x: band.x, y: band.y, w: band.w, h: band.h, dir, x0, yC, len, reach, rows, hits, frac: isMax ? 1 : frac, life: isMax ? ST.beamMaxDuration : 0.18, maxLife: isMax ? ST.beamMaxDuration : 0.18, max: isMax };
    pulverise(world); // the shots already in the band die with the release
    // scorch + impact sparks where the beam stopped against a wall (plan B3)
    if (len < reach - 1) juice?.scorch(dir > 0 ? x0 + len : x0 - len, yC, dir, isMax ? 1 : 0.35 + frac * 0.5);
    // RECOIL DRIVE (feature #3): the shot blasts the player backward (opposite
    // the beam) with force scaling on charge — a Max Power shot is a beam-jump.
    const recoil = isMax ? ST.recoilBeamMax : lerp(ST.recoilBeamMin, ST.recoilBeamMax, frac);
    player.vx -= dir * recoil;
    player.vy -= recoil * ST.recoilBeamLift;
    juice?.kick(isMax ? ST.shakeBeamMax : ST.shakeBeamTap * (1 + frac));
    juice?.beamBurst(dir > 0 ? band.x + len : band.x, yC, isMax);
    juice?.muzzle(x0, yC, dir, isMax ? 1 : frac);
    audio?.beamFire(isMax);
  }

  _fireRadial(ctx) {
    const { player, world, juice, audio } = ctx;
    const charge = this.radialCharge;
    const frac = clamp(charge / ST.radialMaxHold, 0, 1);
    const isBig = frac > 0.25;
    const cost = priced(player, isBig ? lerp(ST.costRadialTap, ST.costRadialMax, frac) : ST.costRadialTap);
    if (!player.canSpend(Math.min(cost, 0.0001))) return;
    player.spend(this._pay(player, cost, juice, audio));
    const maxR = radialReach(charge);
    world.radial = {
      x: player.cx, y: player.cy, r: 0, maxR,
      life: isBig ? ST.radialMaxDuration : 0.28, maxLife: isBig ? ST.radialMaxDuration : 0.28,
      dmg: isBig ? ST.radialDmgMax : ST.radialTapDmg, big: isBig, hit: new Set(),
      bite: isBig ? lerp(ST.radialBossMin, ST.radialBossMax, frac) : ST.radialBossTap
    };
    // RECOIL DRIVE (feature #3): a charged radial is omnidirectional, so it pops
    // the player straight up — a discharge-jump for reaching height.
    if (isBig) player.vy -= ST.recoilRadial * frac;
    juice?.kick(isBig ? ST.shakeBeamMax : ST.shakeBeamTap);
    // the release lands: a beat of freeze and a teal flash for a charged wave
    if (isBig) { juice?.hitstop(0.05 + 0.05 * frac); juice?.flashScreen('#8ffbe6', 0.18 + 0.2 * frac); }
    if (isBig) juice?.say?.('boom');
    audio?.radial(isBig);
  }
}

/**
 * Everything a burst released now would reach: foes, switches, armed traps (a charged one), crystals and the boss, each as
 * { o, x, y, r }. The aim marks draw exactly this list.
 */
export const radialTargets = (world, x, y, charge) => {
  const R = radialReach(charge), big = charge / ST.radialMaxHold > 0.25;
  const out = [];
  const add = (o, cx, cy, r) => { if (Math.hypot(cx - x, cy - y) <= R) out.push({ o, x: cx, y: cy, r }); };
  const box = (o) => add(o, o.x + (o.w || 0) / 2, o.y + (o.h || 0) / 2, Math.max(o.w || 30, o.h || 30) / 2);
  for (const e of world.enemies) if (e.alive) box(e);
  for (const sw of world.switches) if (!sw.on && !sw.shotOnly) add(sw, sw.x, sw.y, 22);
  if (big) for (const t of world.traps) if (t.armed) box(t);
  for (const b of world.breakables) if (b.alive && !b.steel) box(b);
  if (world.boss && world.boss.alive) box(world.boss);
  return out;
};

/** How far the burst will reach if released now (the aim ring draws exactly this). */
export const radialReach = (charge) => {
  const frac = clamp(charge / ST.radialMaxHold, 0, 1);
  return frac > 0.25 ? lerp(ST.radialTapRadius * 1.7, ST.radialMaxRadius, frac) : ST.radialTapRadius;
};

// Grow + resolve the active radial pulse each frame (passes through walls).
export const updateRadial = (world, juice) => {
  const r = world.radial;
  if (!r) return;
  r.life -= world._lastDt || 0.016;
  const p = 1 - clamp(r.life / r.maxLife, 0, 1);
  r.r = r.maxR * Math.pow(p, r.big ? 0.8 : 0.5); // the big wave is meant to be SEEN crossing the screen, not to flash
  const within = (o) => {
    const ox = o.x + (o.w || 0) / 2, oy = o.y + (o.h || 0) / 2;
    return Math.hypot(ox - r.x, oy - r.y) <= r.r;
  };
  for (const sw of world.switches) if (!sw.on && !sw.shotOnly && within({ x: sw.x, y: sw.y })) { world.triggerSwitch(sw); juice?.switchSpark(sw.x, sw.y); }
  for (const t of world.traps) if (r.big && t.armed && within(t)) { t.armed = false; juice?.trapDetonate(t.x + t.w / 2, t.y + t.h / 2); }
  for (const e of world.enemies) if (e.alive && !r.hit.has(e) && within(e)) { r.hit.add(e); if (e.shield) e.shield = false; world.damageEnemy(e, r.dmg, 'radial', r.x); juice?.switchSpark(e.x + e.w / 2, e.y + e.h / 2); }
  for (const b of world.breakables) if (b.alive && !r.hit.has(b) && within(b)) { r.hit.add(b); world.damageBreakable(b, r.dmg); }
  // the burst reaches the boss too: a sliver for a tap, a real bite for a charged wave
  const bs = world.boss;
  if (bs && bs.alive && !r.hit.has(bs) && within({ x: bs.x, y: bs.y, w: bs.w, h: bs.h })) { r.hit.add(bs); bossTakeHit(world, juice, null, null, r.bite ?? ST.radialBossTap, ST.bossRefundOther); }
  if (r.life <= 0) world.radial = null;
};

// Tick down the beam blast visual.
/**
 * A FULL charge pulverises hostile shots (fireballs, cannonballs, shells, feathers,
 * boomerangs) anywhere in its band, for as long as the band stands — the shot that
 * was coming for you is gone. Partial charges do not. Each one is listed in
 * world.pulverised for the engine's effects.
 */
export const pulverise = (world) => {
  const b = world.beamBlast;
  if (!b || !b.max) return 0;
  const rects = beamRects(b, ST.beamDmgPad);
  let n = 0;
  for (const pr of world.projectiles) {
    if (pr.from === 'player' || !pr.alive || pr.life <= 0) continue;
    const box = { x: pr.x - pr.r, y: pr.y - pr.r, w: pr.r * 2, h: pr.r * 2 };
    if (!rects.some((r) => aabbOverlap(r, box))) continue;
    pr.life = 0; // the world removes it this step, with no impact burst
    (world.pulverised ||= []).push({ x: pr.x, y: pr.y, big: pr.skin === 'tank-shell' || pr.from === 'boss' });
    n++;
  }
  return n;
};

/** The beam's hit area as rectangles, one per slice (each ends at its own wall); the outer slices grow by `pad`. */
export const beamRects = (b, pad = 0) => {
  const rows = b.rows || [{ y: b.y, h: b.h, len: b.w }];
  return rows.map((r, i) => {
    const up = i === 0 ? pad : 0, down = i === rows.length - 1 ? pad : 0;
    return { x: b.dir > 0 ? b.x0 : b.x0 - r.len, y: r.y - up, w: r.len, h: r.h + up + down };
  });
};

export const updateBeamBlast = (world, dt) => {
  if (!world.beamBlast) return;
  pulverise(world);
  world.beamBlast.life -= dt;
  if (world.beamBlast.life <= 0) world.beamBlast = null;
};
