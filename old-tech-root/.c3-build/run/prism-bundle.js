/* Prism Shift: OVERPOWERED — generated bundle. Do not edit by hand.
   Source: .c3-build/run/prism/*.js  →  rebuild with: node .c3-build/bundle.mjs */
(function(){
'use strict';

// ── tuning.js ──────────────────────────────────────────────
// tuning.js — Volt economy, movement feel, and palette for Project Volt-Flicker.
// World units are virtual pixels; the camera shows a VIEW_H-tall window scaled to
// the device, so the game is resolution-independent (see render.js / game.js).

const TUNING = {
  // ── Camera / responsiveness ───────────────────────────────────────────
  viewH: 640,            // visible world-height; scale = screenH / viewH
  viewHMin: 540,         // clamp so phones don't zoom in too far
  viewHMax: 820,         // and large screens don't zoom out too far

  // ── Volt economy (all values are PERCENT, 0..100) ─────────────────────
  voltMax: 100,
  voltStart: 100,
  voltDecayPerSec: 0.5,  // passive drain
  capsuleSmall: 10,
  capsuleBig: 30,
  costDash: 0.5,         // dash is cheap now
  costBeamTap: 2.5,
  costBeamMax: 35,       // Max Power Discharge; fatal if you can't afford it
  costRadialTap: 5,
  costRadialMax: 30,
  debtGrace: 1.6,        // seconds you survive on borrowed power while Volt < 0 (feature #4)
  // ── Overpowered state (roadmap #20 — the jam-theme core) ──
  voltOverMax: 150,      // capsules can overcharge Volt up to here
  overEnter: 110,        // surpass this → OVERPOWERED
  overExit: 100,         // drains until below this, then it ends
  overDrain: 5,          // %/s burned while overpowered
  overSpeedMult: 3,      // 3× movement speed
  // ── Checkpoint (roadmap #3) ──
  checkpointVolt: 40,    // respawn Volt at the last ground touched
  // Damage is deliberately LOWER than the shot costs (smash-hit plan A1): Volt
  // should drain through the player's own spending decisions, not through
  // incidental bumps (was 20/18/9/8 → a single bump ate a max-shot's worth).
  trapDrain: 14,         // trap contact
  enemyContactDrain: 10, // generic enemy/hazard contact
  bossBulletDrain: 7,
  enemyBulletDrain: 6,   // turret/shooter bullet
  capsuleMagnetR: 120,   // capsules within this range drift to the player (B5)
  capsuleMagnetAcc: 2400,

  // ── Movement (units, seconds) ─────────────────────────────────────────
  gravity: 2600,
  runSpeed: 360,
  runAccel: 4200,
  runDecel: 5200,
  airAccel: 2600,
  jumpVel: 880,
  maxFall: 1500,
  coyoteTime: 0.10,
  jumpBuffer: 0.10,
  maxAirJumps: 1,        // → double jump
  wallSlideSpeed: 220,
  wallJumpVX: 520,
  wallJumpVY: 820,
  wallStickTime: 0.12,
  dashSpeed: 1050,
  dashTime: 0.16,
  dashCooldown: 0.30,
  dashDoubleTapWindow: 0.26,
  hitInvuln: 0.9,        // i-frames after taking damage

  // ── Skill 1: Plasma Beam ──────────────────────────────────────────────
  beamDeadzone: 0.1,     // press shorter than this fires nothing (ignore stray clicks)
  beamMinHold: 0.5,      // legacy threshold (unused since beam is charge-scaled)
  beamMaxHold: 2.5,      // full Max Power
  beamTapSpeed: 1500,    // tap projectile speed (u/s)
  beamTapDmg: 10,
  beamTapRange: 360,
  beamMaxDmg: 1000,      // 100× base
  recoilBeamMin: 220,    // feature #3: knockback from a low charge
  recoilBeamMax: 950,    // knockback from a Max Power shot (beam-jump)
  recoilBeamLift: 0.2,   // fraction of recoil applied upward (gain air)
  recoilRadial: 760,     // upward pop from a charged radial (omnidirectional)
  beamMaxThick: 0.55,    // fraction of view height the max beam covers
  beamMaxDuration: 0.5,  // how long the max beam stays lethal
  beamChargeThickMin: 16, // mid-charge visual thickness range
  beamChargeThickMax: 72,
  beamDmgPad: 18,        // damage band extends this far BEYOND the visible beam edge
                         // so the WHOLE laser connects (overpowered), not just the core

  // ── Skill 2: Radial Discharge ─────────────────────────────────────────
  radialTapRadius: 150,
  radialTapDmg: 14,
  radialMinHold: 0.0,
  radialMaxHold: 1.6,
  radialMaxDuration: 0.45,
  radialDmgMax: 40,

  // ── Enemies / boss ────────────────────────────────────────────────────
  enemyHp: 12,
  enemyContactKnock: 260,
  shooterHp: 900,        // armored turret — only a full Max Power shot one-kills it
  shooterFireInterval: 1.5,
  enemyBulletSpeed: 230,
  breakableHp: 40,       // breakable wall — a charged/max shot or radial smashes it
  // ── enemy variety (roadmap #7) ──
  chargerHp: 50,         // rusher — sprints at you, dies fast
  chargerSpeed: 380,
  chargerAggro: 560,     // horizontal aggro range
  shieldedHp: 36,        // shielded foe — beam-proof until a Radial pops the shield
  // ── hit/kill feedback + boss telegraph (roadmap #5, #10) ──
  hitstopKill: 0.05,     // freeze on a Max Power kill (~3 frames)
  hitstopBoss: 0.12,     // freeze on a boss armor crack
  slowmoBossTime: 0.45,  // real-seconds of slow-mo after an armor crack
  slowmoScale: 0.32,     // gameplay time scale during slow-mo
  bossTelegraph: 0.5,    // wind-up flash before each volley
  // ── bloom post-process (roadmap #8) ──
  bloom: true,
  bloomScale: 0.35,      // offscreen resolution fraction
  bloomBlur: 7,          // px blur on the downsampled copy
  bloomAlpha: 0.55,      // additive strength
  bossArmorShots: 3,     // fully-charged max-power hits to win
  bossBulletSpeed: 240,
  bossBulletDmg: 7,
  bossIntroTime: 1.6,       // name-plate + control lock at the start of a boss arena (D3)
  bossDeathTime: 1.6,       // chain-explosion spectacle before the result card (D3)
  // ── boss archetypes (distinct MMX-style brains, not just tiers) ──
  //   gunner (L3) · diver (L6) · warden (L9, relay-shield) · overlord (L12)
  bossDiveWind: 0.7,        // wind-up before a diver/overlord charge (locks the lane)
  bossDiveSpeed: 760,       // horizontal charge speed across the arena
  bossBoomerangTurn: 2.4,   // rad/s the warden's boomerangs curve (out + back)

  // ── Lightning art (plan B) ──
  arcSurfaceBase: 90,    // surface-arc reach at 0% Volt …
  arcSurfaceVolt: 110,   // … plus this much at 100%
  arcEnemyR: 150,        // core snaps a warning bolt to enemies this close
  arcRefresh: 0.07,      // seconds between arc re-rolls (flicker rate)

  // ── Juice (kept subtle on purpose) ────────────────────────────────────
  shakeCap: 7,
  shakeBeamTap: 2.5,
  shakeBeamMax: 7,
  shakeHit: 5,
  shakeDeath: 7,

  // ── Palette ───────────────────────────────────────────────────────────
  col: {
    bg0: '#070b16',         // deep navy
    bg1: '#0d1530',
    shardDark: '#0a1024',
    shardEdge: 'rgba(90,140,220,0.10)',
    ground: '#10193a',
    groundEdge: '#2b4790',
    platform: '#142150',
    platformEdge: '#3b66c8',
    door: '#3a2a66',
    doorEdge: '#9a6bff',
    voltHi: '#ffe23a',      // hot lightning yellow (high volt)
    voltMid: '#7fd8ff',     // electric cyan
    voltLo: '#5b6b86',      // dull grey-blue (near 0)
    arc: '#bfe9ff',
    beam: '#9fe8ff',
    beamHot: '#ffffff',
    beamMax: '#aef2ff',
    radial: '#9a6bff',
    enemy: '#e2466a',       // red angular enemy
    enemyEdge: '#ff8aa2',
    enemy2: '#ff9a3c',
    trap: '#ff3b4e',
    trapArmed: '#ff7a3c',
    switchOff: '#5b6b86',
    switchOn: '#56e0a0',
    capsuleS: '#7fd8ff',
    capsuleB: '#ffe23a',
    boss: '#2a3566',
    bossEdge: '#7f9fff',
    bossCore: '#ff3b6a',
    hud: '#7fd8ff',
    hudWarn: '#ff3b4e',
    text: '#dff1ff'
  }
};


// ── core.js ──────────────────────────────────────────────
// core.js — math, geometry, rng, and a tiny particle pool.
// Pure functions, no engine state. Names are globally unique (the bundler
// flattens modules into one IIFE).

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const approach = (v, target, maxDelta) => {
  if (v < target) return Math.min(v + maxDelta, target);
  if (v > target) return Math.max(v - maxDelta, target);
  return v;
};
const TAU = Math.PI * 2;
const deg2rad = (d) => (d * Math.PI) / 180;

// Deterministic-ish rng wrapper (Math.random by default; swappable for tests).
let _rngSeed = 0x9e3779b9;
const rngSeed = (s) => { _rngSeed = (s >>> 0) || 1; };
const rng = () => {
  // xorshift32 — deterministic so solvability sweeps are repeatable.
  _rngSeed ^= _rngSeed << 13; _rngSeed >>>= 0;
  _rngSeed ^= _rngSeed >> 17;
  _rngSeed ^= _rngSeed << 5; _rngSeed >>>= 0;
  return _rngSeed / 0xffffffff;
};
const rrange = (a, b) => a + (b - a) * rng();

// Axis-aligned box overlap. Boxes are {x,y,w,h} with x,y = top-left.
const aabbOverlap = (a, b) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

const pointInRect = (px, py, r) =>
  px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;

// Ray (origin o, unit dir d) vs AABB rect. Returns nearest positive t (entry
// distance) or Infinity if no hit within [0, maxT]. Slab method.
const rayRect = (ox, oy, dx, dy, r, maxT = Infinity) => {
  let tmin = 0, tmax = maxT;
  // X slab
  if (Math.abs(dx) < 1e-9) {
    if (ox < r.x || ox > r.x + r.w) return Infinity;
  } else {
    let t1 = (r.x - ox) / dx;
    let t2 = (r.x + r.w - ox) / dx;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return Infinity;
  }
  // Y slab
  if (Math.abs(dy) < 1e-9) {
    if (oy < r.y || oy > r.y + r.h) return Infinity;
  } else {
    let t1 = (r.y - oy) / dy;
    let t2 = (r.y + r.h - oy) / dy;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return Infinity;
  }
  return tmin >= 0 ? tmin : (tmax >= 0 ? 0 : Infinity);
};

// Shortest distance from point p to segment a→b (for beam-band hit tests).
const distPointSeg = (px, py, ax, ay, bx, by) => {
  const vx = bx - ax, vy = by - ay;
  const wx = px - ax, wy = py - ay;
  const c1 = vx * wx + vy * wy;
  if (c1 <= 0) return Math.hypot(px - ax, py - ay);
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return Math.hypot(px - bx, py - by);
  const t = c1 / c2;
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
};

// Rotate a unit vector by ±90° (used for refraction).
const rot90 = (dx, dy, sign) => (sign >= 0 ? { x: -dy, y: dx } : { x: dy, y: -dx });

const rectCenter = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

// ── Particle pool ───────────────────────────────────────────────────────
// Fixed-cap ring so bursts never allocate during play. Each particle:
// {x,y,vx,vy,life,maxLife,size,color,grav,additive,spin,angle,va}.
class ParticlePool {
  constructor(cap = 900) {
    this.cap = cap;
    this.p = new Array(cap);
    for (let i = 0; i < cap; i++) this.p[i] = { life: 0 };
    this.head = 0;
  }
  spawn(o) {
    const q = this.p[this.head];
    this.head = (this.head + 1) % this.cap;
    q.x = o.x; q.y = o.y;
    q.vx = o.vx || 0; q.vy = o.vy || 0;
    q.life = q.maxLife = o.life || 0.6;
    q.size = o.size || 3;
    q.color = o.color || '#fff';
    q.grav = o.grav || 0;
    q.additive = !!o.additive;
    q.drag = o.drag || 0;
    q.angle = o.angle || 0;
    q.va = o.va || 0;
  }
  burst(x, y, n, opts) {
    for (let i = 0; i < n; i++) {
      const a = rng() * TAU;
      const sp = rrange(opts.speedMin || 40, opts.speedMax || 220);
      this.spawn({
        x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: rrange(opts.lifeMin || 0.35, opts.lifeMax || 0.9),
        size: rrange(opts.sizeMin || 2, opts.sizeMax || 5),
        color: opts.color || '#fff',
        grav: opts.grav || 0,
        additive: opts.additive,
        drag: opts.drag || 1.5,
        angle: rng() * TAU, va: rrange(-8, 8)
      });
    }
  }
  update(dt) {
    const arr = this.p;
    for (let i = 0; i < this.cap; i++) {
      const q = arr[i];
      if (q.life <= 0) continue;
      q.life -= dt;
      if (q.drag) { const f = Math.exp(-q.drag * dt); q.vx *= f; q.vy *= f; }
      q.vy += q.grav * dt;
      q.x += q.vx * dt; q.y += q.vy * dt;
      q.angle += q.va * dt;
    }
  }
  forEach(fn) {
    const arr = this.p;
    for (let i = 0; i < this.cap; i++) { if (arr[i].life > 0) fn(arr[i]); }
  }
  clear() { for (let i = 0; i < this.cap; i++) this.p[i].life = 0; }
}


// ── levels.js ──────────────────────────────────────────────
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

// Bump when the built-in level data changes shape so stale editor overrides in
// localStorage (`prism_lvl_<index>`) auto-invalidate instead of shadowing the new
// built-ins. (Editor saves stamp this rev; loadLevelOverride drops mismatches.)
const LEVELS_REV = 6;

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
const bossArena = (id, name, tier, archetype, relays) => mk({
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
  boss: { x: 540, y: 70, w: 240, h: 160, tier, archetype, relays }
});

const LEVELS = [
  // ══ SMASH-HIT VERTICAL SLICE (plan D) — levels 1–3 rebuilt in four beats:
  //    TEACH (safe) → DEVELOP (with enemies) → TWIST (new use) → TEST (mastery).
  //    Rules: no damage near spawn · enemies stand on terrain features · capsules
  //    are rewards, not a carpet · each stage ends at an extraction gate / boss.

  // ── 1 ── SPARK — run, jump, wall-jump, then the charged shot FROM HEIGHT ──
  //  TEACH   hop a step, clear a gap (its pit is shallow + rewarded, not lethal),
  //          climb a two-wall CHIMNEY by wall-jumping → big capsule on top.
  //  DEVELOP a walker patrols a raised ledge: get level with it to hit it.
  //  TWIST   an armored turret on a pillar can't be hit from the floor. Climb
  //          the stairs to the PERCH and land a FULL charge across the gap
  //          (jump its shots while you charge). It drops the Volt you spent.
  //  TEST    a crystal plug seals the only corridor (a wall to the ceiling):
  //          only a Max Power shot breaks it, with a charger rushing you first.
  mk({
    id: 1, name: 'Spark', w: 4300, h: 900, spawn: { x: 110, y: 670 }, facing: 1,
    legend: ['move', 'jump', 'beam'],
    platforms: [
      { x: 0, y: 0, w: 24, h: 720, wall: true, bound: true },
      { x: 4276, y: 0, w: 24, h: 900, wall: true, bound: true },
      { x: 0, y: 720, w: 700, h: 180 },                  // A  (T720)
      { x: 420, y: 668, w: 120, h: 52 },                 // hop step
      { x: 700, y: 820, w: 160, h: 80 },                 // shallow pit floor (safe)
      { x: 860, y: 720, w: 640, h: 180 },                // B  → chimney floor
      { x: 1380, y: 300, w: 24, h: 340, wall: true },    // CHIMNEY left wall (walk under at 640..720)
      { x: 1500, y: 380, w: 420, h: 340, wall: true },   // CHIMNEY right face = block (top T380)
      { x: 1920, y: 720, w: 2380, h: 180 },              // C  long floor to the exit
      { x: 2160, y: 600, w: 300, h: 120 },               // walker ledge (T600)
      { x: 2560, y: 600, w: 120, h: 22 },                // stair 1
      { x: 2700, y: 480, w: 110, h: 22 },                // stair 2
      { x: 2830, y: 380, w: 190, h: 22 },                // PERCH (T380)
      { x: 3160, y: 420, w: 90, h: 300 },                // turret pillar (T420)
      { x: 3700, y: 0, w: 300, h: 640, wall: true }      // TEST: ceiling-high wall over the corridor
    ],
    breakables: [{ x: 3720, y: 640, w: 30, h: 80, hp: 600 }], // crystal plug — Max Power only
    capsules: [
      { x: 330, y: 690 }, { x: 780, y: 790 },            // run-in · pit reward
      { x: 1600, y: 340, big: true },                    // chimney summit
      { x: 2310, y: 560 },                               // walker ledge
      { x: 2925, y: 340 },                               // perch
      { x: 3560, y: 690 },                               // before the plug
      { x: 4000, y: 690, big: true }                     // through the plug
    ],
    enemies: [
      { x: 2200, y: 560, type: 'patrol', x1: 2170, x2: 2410 },     // DEVELOP: on the ledge
      { x: 3185, y: 356, type: 'shooter', hp: 900, w: 50, h: 64 }, // TWIST: pillar turret
      { x: 3500, y: 680, type: 'charger', x1: 3330, x2: 3680 }     // TEST: rusher at the plug
    ],
    exit: { x: 4150, y: 600, w: 56, h: 120 },
    tutorial: [{ x: 2925, y: 250, skill: 'beam' }]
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
    id: 2, name: 'Conductor', w: 3700, h: 1100, spawn: { x: 110, y: 910 }, facing: 1,
    legend: ['dash', 'radial'],
    platforms: [
      { x: 0, y: 0, w: 24, h: 960, wall: true, bound: true },
      { x: 3676, y: 0, w: 24, h: 1100, wall: true, bound: true },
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
      { x: 3340, y: 620, w: 336, h: 380, wall: true }    // turret block (T620) = chimney right face
    ],
    switches: [
      { x: 1765, y: 950, power: 'lift' },                // tight behind the wall → RADIAL only (in tap range from x≥1600)
      { x: 2470, y: 950, power: 'bridge' }
    ],
    capsules: [
      { x: 420, y: 930 }, { x: 1005, y: 975 },           // run-in · dash-gap pickup
      { x: 1720, y: 350 },                               // wall top (lift reward)
      { x: 2250, y: 960 }, { x: 2735, y: 950 },          // drifter zone · on the bridge
      { x: 3290, y: 960, big: true }                     // chimney foot — fuel for the climb + shot
    ],
    enemies: [
      { x: 1300, y: 960, type: 'patrol', x1: 1180, x2: 1480 },     // B walker (on the lower deck)
      { x: 2150, y: 920, type: 'shielded', x1: 2000, x2: 2400 },   // TWIST drifter (needs a radial)
      { x: 2880, y: 860, type: 'float', x1: 2760, x2: 3000 },      // floater over the lethal pit
      { x: 3470, y: 556, type: 'shooter', hp: 900, w: 50, h: 64 }  // TEST: turret on the block
    ],
    exit: { x: 3600, y: 500, w: 56, h: 120 },
    tutorial: [{ x: 1640, y: 820, skill: 'radial' }]
  }),

  // ── 3 ── BOSS I: GUNNER — height is safety, height is damage ──────────────
  // The gunner sways across the ceiling; a Max Power band only reaches it from
  // the high perches. Two wall-top perches (wall-jump the arena walls) join the
  // mid ones, so the fight is: climb, charge, jump the volley, release.
  (() => {
    const l = bossArena(3, 'Gunner', 1, 'gunner');
    l.platforms.push({ x: 24, y: 200, w: 110, h: 20 }, { x: 1266, y: 200, w: 110, h: 20 });
    l.bossName = 'GUNNER'; l.bossTitle = 'artillery core · unit 01';
    return l;
  })(),

  // ── 4 ── Power Surge (OVERPOWERED intro — overcharge & feel the rush) ──
  // MMX beats: warm-up → DROP INTO A CRATER (chargers + a shielded drifter) →
  // staircase climb-out → a moving-platform bridge over a death-pit → a turret
  // nest → an OVERCHARGE trove that blows you past 110% into OVERPOWERED, then a
  // one-shot-everything rush down a charger-lined corridor to the exit.
  mk({
    id: 4, name: 'Power Surge', w: 3600, h: 1000, spawn: { x: 120, y: 560 }, facing: 1,
    platforms: [
      ...bounds(3600, 1000, 900),
      { x: 0, y: 640, w: 700, h: 360 },                 // start plateau (T640)
      { x: 700, y: 880, w: 940, h: 120 },               // crater floor — drop in (T880)
      { x: 1480, y: 760, w: 150, h: 22 },               // climb-out step 1
      { x: 1280, y: 640, w: 150, h: 22 },               // climb-out step 2
      { x: 1500, y: 520, w: 160, h: 22 },               // climb-out step 3
      { x: 1720, y: 640, w: 520, h: 360 },              // upper ledge (T640)
      { x: 2280, y: 600, w: 160, h: 24, move: { x2: 2560, y2: 600, period: 3 } }, // bridge over the pit
      { x: 2720, y: 700, w: 880, h: 300 },              // landing + OP run-out (T700)
      { x: 2820, y: 520, w: 260, h: 22 }                // OVERCHARGE trove platform (T520)
    ],
    capsules: [
      { x: 300, y: 600 }, { x: 520, y: 600 },
      { x: 900, y: 840 }, { x: 1150, y: 840 }, { x: 1400, y: 820 }, // crater
      { x: 1280, y: 600 }, { x: 1500, y: 480 },                     // climb
      { x: 1850, y: 600 }, { x: 2080, y: 600 }, { x: 2780, y: 660 },
      // OVERCHARGE trove — load up past 110% → OVERPOWERED for the run-out
      { x: 2840, y: 480, big: true }, { x: 2900, y: 480, big: true }, { x: 2960, y: 480, big: true },
      { x: 3020, y: 480, big: true }, { x: 2880, y: 430, big: true }, { x: 2980, y: 430, big: true },
      { x: 3500, y: 660, big: true }
    ],
    enemies: [
      { x: 380, y: 600, type: 'charger', x1: 240, x2: 620 },      // warm-up (T640)
      { x: 1000, y: 840, type: 'charger', x1: 760, x2: 1240 },    // crater (T880)
      { x: 1380, y: 840, type: 'charger', x1: 1240, x2: 1600 },
      { x: 1100, y: 800, type: 'shielded', x1: 950, x2: 1420 },   // crater drifter (needs Radial)
      { x: 2120, y: 576, type: 'shooter', hp: 900, w: 50, h: 64 },// upper-ledge turret (T640)
      { x: 2900, y: 636, type: 'shooter', hp: 900, w: 50, h: 64 },// run-out turret (T700)
      { x: 3200, y: 660, type: 'charger', x1: 3140, x2: 3440 },   // OP-rush line (T700)
      { x: 3400, y: 660, type: 'charger', x1: 3300, x2: 3520 }
    ],
    exit: { x: 3500, y: 580, w: 56, h: 120 },
    tutorial: []
  }),

  // ── 5 ── Sealed Vault (OVERPOWERED gate — only an OP dash phases the wall) ──
  // MMX beats: a Radial gauntlet (shielded foes) → a mover over a death-pit → a
  // mandatory wall-climb set-piece (forgiving ledge zig-zag past a tall wall, with
  // a big-cap reward at the top) → drop to the gate floor, load the OVERCHARGE
  // trove, and DASH (while OVERPOWERED) straight through the solid, non-breakable
  // plug sealing the corridor. No other way through.
  mk({
    id: 5, name: 'Sealed Vault', w: 3000, h: 1100, spawn: { x: 120, y: 940 }, facing: 1,
    platforms: [
      ...bounds(3000, 1100, 1040),
      { x: 0, y: 1040, w: 760, h: 60 },                 // start floor (T1040)
      { x: 300, y: 920, w: 150, h: 22 },
      { x: 540, y: 820, w: 150, h: 22 },
      { x: 780, y: 980, w: 160, h: 24, move: { x2: 1020, y2: 980, period: 2.8 } }, // mover over pit
      { x: 1040, y: 1040, w: 520, h: 60 },              // mid floor (T1040)
      { x: 1560, y: 360, w: 26, h: 680, wall: true },   // tall climb wall (wall-jump assist)
      { x: 1380, y: 900, w: 150, h: 22 },               // climb zig-zag
      { x: 1180, y: 780, w: 150, h: 22 },
      { x: 1380, y: 660, w: 150, h: 22 },
      { x: 1180, y: 540, w: 150, h: 22 },
      { x: 1300, y: 420, w: 320, h: 22 },               // top landing (reward)
      { x: 1700, y: 520, w: 200, h: 22 },               // high road back down
      { x: 1980, y: 640, w: 200, h: 22 },
      { x: 2200, y: 1040, w: 800, h: 60 },              // gate floor (T1040)
      { x: 2300, y: 920, w: 240, h: 22 },               // OVERCHARGE trove platform
      { x: 2600, y: 0, w: 120, h: 960, bound: true }    // corridor seal (top → just above floor)
    ],
    // the OP-gate: non-breakable, non-boundary plug fills the only gap (at body
    // height on the floor). bound:false → the OVERPOWERED dash phases it; nothing
    // else gets through, over, or under.
    blockers: [{ x: 2600, y: 960, w: 120, h: 80, bound: false }],
    capsules: [
      { x: 200, y: 1000 }, { x: 360, y: 880 }, { x: 600, y: 780 },
      { x: 1100, y: 1000 }, { x: 1300, y: 1000 },
      { x: 1450, y: 860 }, { x: 1250, y: 740 }, { x: 1450, y: 620 }, { x: 1250, y: 500 },
      { x: 1400, y: 380, big: true },                   // top-landing reward
      { x: 1760, y: 480 }, { x: 2040, y: 600 },
      // OVERCHARGE trove — surge past 110% right before the plug
      { x: 2340, y: 880, big: true }, { x: 2400, y: 880, big: true }, { x: 2460, y: 880, big: true },
      { x: 2360, y: 830, big: true }, { x: 2440, y: 830, big: true }, { x: 2400, y: 1000, big: true },
      { x: 2820, y: 1000, big: true }                   // reward past the gate
    ],
    enemies: [
      { x: 400, y: 960, type: 'shielded', x1: 300, x2: 560 },     // gauntlet drifter (Radial)
      { x: 550, y: 1000, type: 'charger', x1: 380, x2: 740 },
      { x: 1400, y: 596, type: 'shooter', hp: 900, w: 50, h: 64 },// climb-ledge turret
      { x: 2350, y: 960, type: 'shielded', x1: 2260, x2: 2540 },
      { x: 2400, y: 1000, type: 'charger', x1: 2260, x2: 2560 }
    ],
    exit: { x: 2900, y: 920, w: 56, h: 120 },
    tutorial: []
  }),

  // ── 6 ── BOSS II: Storm Flicker (diver — charge-dives your height) ────
  bossArena(6, 'Storm Flicker', 2, 'diver'),

  // ── 7 ── Capacitor Run (island-hop over death-pits; movers + perched turrets) ─
  // MMX "ride the platforms" stage: chain jumps and three moving platforms across
  // bottomless pits, dodging floaters in the gaps and turrets on high perches.
  mk({
    id: 7, name: 'Capacitor Run', w: 3600, h: 900, spawn: { x: 120, y: 640 }, facing: 1,
    platforms: [
      ...bounds(3600, 900, 760),
      { x: 0, y: 760, w: 560, h: 140 },                 // start island (T760)
      { x: 760, y: 700, w: 260, h: 200 },               // island 2 (T700)
      { x: 1060, y: 660, w: 150, h: 24, move: { x2: 1200, y2: 660, period: 2.6 } }, // mover 1
      { x: 1260, y: 760, w: 300, h: 140 },              // island 3 (T760)
      { x: 1620, y: 700, w: 150, h: 24, move: { x2: 1760, y2: 700, period: 2.8 } }, // mover 2
      { x: 1900, y: 700, w: 360, h: 200 },              // island 4 (T700)
      { x: 2060, y: 560, w: 160, h: 22 },               // turret perch (T560)
      { x: 2300, y: 640, w: 150, h: 24, move: { x2: 2460, y2: 640, period: 2.4 } }, // mover 3
      { x: 2520, y: 760, w: 360, h: 140 },              // island 5 (T760)
      { x: 3120, y: 760, w: 480, h: 140 },              // final floor (T760)
      { x: 1300, y: 580, w: 160, h: 22 },               // high-ledge cap
      { x: 2600, y: 580, w: 160, h: 22 }
    ],
    capsules: [
      { x: 280, y: 720 }, { x: 880, y: 660 }, { x: 1130, y: 620 },
      { x: 1380, y: 720 }, { x: 1380, y: 540 },
      { x: 2000, y: 660 }, { x: 2080, y: 520 },
      { x: 2680, y: 540 }, { x: 2700, y: 720 },
      { x: 2600, y: 520, big: true }, { x: 3400, y: 720, big: true }
    ],
    enemies: [
      { x: 300, y: 720, type: 'charger', x1: 160, x2: 520 },      // start (T760)
      { x: 640, y: 600, type: 'float', x1: 580, x2: 740 },        // floater over pit 1
      { x: 1380, y: 696, type: 'shooter', hp: 900, w: 50, h: 64 },// island-3 turret
      { x: 2080, y: 500, type: 'shooter', hp: 1800, w: 54, h: 60 },// perch turret
      { x: 2000, y: 620, type: 'shielded', x1: 1920, x2: 2200 },  // island-4 drifter
      { x: 2700, y: 720, type: 'charger', x1: 2540, x2: 2860 },   // island 5
      { x: 3000, y: 640, type: 'float', x1: 2900, x2: 3100 },     // floater over final pit
      { x: 3350, y: 720, type: 'charger', x1: 3180, x2: 3520 }    // final floor
    ],
    exit: { x: 3500, y: 640, w: 56, h: 120 },
    tutorial: []
  }),

  // ── 8 ── Substation (two-switch AND-gate + breakable vault + mover-lift) ─
  // MMX hunt: the exit gate stays sealed until BOTH switches are thrown — one up
  // a left wall-climb (with a breakable-wall big-cap VAULT off the top), one up a
  // vertical mover-lift. Then cross the pit to the exit. Turrets + a drifter +
  // a timed spike strip keep the route honest.
  mk({
    id: 8, name: 'Substation', w: 3600, h: 900, spawn: { x: 120, y: 640 }, facing: 1,
    platforms: [
      ...bounds(3600, 900, 760),
      { x: 0, y: 760, w: 2080, h: 140 },                // floor 1 (up to the gate)
      { x: 2108, y: 760, w: 800, h: 140 },              // floor 2 (past the gate)
      { x: 3200, y: 760, w: 400, h: 140 },              // end floor (pit 2908..3200)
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
    doors: [{ id: 'g1', x: 2080, y: 640, w: 28, h: 120 }],
    switches: [{ x: 800, y: 380, door: 'g1' }, { x: 1780, y: 340, door: 'g1' }],
    traps: [{ x: 1450, y: 740, w: 180, h: 20, period: 2.0, phase: 0.3 }],
    capsules: [
      { x: 300, y: 720 }, { x: 780, y: 600 }, { x: 900, y: 480 },
      { x: 540, y: 360, big: true }, { x: 620, y: 360, big: true }, // vault reward
      { x: 1780, y: 320 }, { x: 1500, y: 560 },
      { x: 2300, y: 720 }, { x: 2700, y: 720 },
      { x: 2950, y: 520, big: true }, { x: 3450, y: 720, big: true }
    ],
    enemies: [
      { x: 600, y: 720, type: 'charger', x1: 440, x2: 820 },     // floor 1 (T760)
      { x: 1100, y: 660, type: 'shielded', x1: 1000, x2: 1300 }, // floor-1 drifter
      { x: 760, y: 336, type: 'shooter', hp: 900, w: 50, h: 64 },// guards switch 1
      { x: 2400, y: 720, type: 'charger', x1: 2200, x2: 2620 },  // floor 2
      { x: 2700, y: 700, type: 'shooter', hp: 1800, w: 54, h: 60 },
      { x: 3050, y: 640, type: 'float', x1: 2960, x2: 3140 },    // floater over end pit
      { x: 3350, y: 720, type: 'charger', x1: 3220, x2: 3520 }   // end floor
    ],
    exit: { x: 3500, y: 640, w: 56, h: 120 },
    tutorial: []
  }),

  // ── 9 ── BOSS III: Bastion Flicker (warden — blinks + boomerangs, relay shield) ─
  bossArena(9, 'Bastion Flicker', 3, 'warden', [{ x: 200, y: 470 }, { x: 1160, y: 470 }, { x: 670, y: 250 }]),

  // ── 10 ── Cascade (3-layer serpentine — climb each layer by WALL-JUMP) ─────
  // A complex stack: traverse the BOTTOM right, WALL-JUMP up Shaft A to the MID
  // layer, traverse it left (RADIAL through the gate wall to throw the hidden
  // switch and open the door), WALL-JUMP up Shaft B to the TOP, traverse right
  // over a mover + a DASH-gap to the exit. Beam-breakable secret vault on the
  // bottom; dense chargers/turrets/shielded/tank/float throughout.
  mk({
    id: 10, name: 'Cascade', w: 3000, h: 1700, spawn: { x: 120, y: 1560 }, facing: 1,
    platforms: [
      ...bounds(3000, 1700, 1640),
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
      { x: 1960, y: 440, w: 1016, h: 60 },              // T3 (DASH-gap 1700..1960 → exit)
      { x: 800, y: 380, w: 150, h: 24, move: { x2: 940, y2: 380, period: 2.6 } }, // tm1
      { x: 1300, y: 300, w: 160, h: 22 }                // top cap perch
    ],
    breakables: [{ x: 480, y: 1380, w: 20, h: 120 }],   // beam through it to open the bottom vault
    doors: [{ id: 'gd1', x: 1240, y: 940, w: 28, h: 100 }],
    switches: [{ x: 1215, y: 1000, door: 'gd1' }],      // tucked behind the gate wall → RADIAL only
    traps: [
      { x: 1340, y: 1620, w: 160, h: 20, period: 1.8, phase: 0 },   // bottom
      { x: 1200, y: 420, w: 160, h: 20, period: 1.8, phase: 0.5 }   // top
    ],
    capsules: [
      { x: 200, y: 1600 }, { x: 600, y: 1560 }, { x: 1380, y: 1460 }, { x: 1620, y: 1360 },
      { x: 580, y: 1460, big: true }, { x: 650, y: 1460, big: true }, // vault reward
      { x: 2300, y: 1600 }, { x: 2600, y: 1560 },
      { x: 2500, y: 1000 }, { x: 1900, y: 960 }, { x: 600, y: 1000 }, { x: 1700, y: 520 },
      { x: 200, y: 400 }, { x: 1380, y: 260 }, { x: 2200, y: 400 }, { x: 1800, y: 300 },
      { x: 2880, y: 400, big: true }
    ],
    enemies: [
      { x: 500, y: 1600, type: 'charger', x1: 360, x2: 760 },          // BOTTOM
      { x: 1300, y: 1600, type: 'patrol', x1: 1100, x2: 1760 },
      { x: 1400, y: 1576, type: 'shooter', hp: 900, w: 50, h: 64 },
      { x: 1500, y: 1560, type: 'shielded', x1: 1400, x2: 1700 },
      { x: 2300, y: 1600, type: 'charger', x1: 2100, x2: 2600 },
      { x: 2700, y: 1544, type: 'tank', hp: 600, w: 96, h: 96 },
      { x: 2400, y: 1000, type: 'charger', x1: 2320, x2: 2740 },       // MID
      { x: 1900, y: 976, type: 'shooter', hp: 900, w: 50, h: 64 },
      { x: 1500, y: 960, type: 'shielded', x1: 1320, x2: 1700 },
      { x: 600, y: 1000, type: 'charger', x1: 300, x2: 1000 },
      { x: 300, y: 400, type: 'charger', x1: 220, x2: 700 },           // TOP
      { x: 1300, y: 376, type: 'shooter', hp: 900, w: 50, h: 64 },
      { x: 1400, y: 360, type: 'shielded', x1: 1320, x2: 1600 },
      { x: 2300, y: 400, type: 'charger', x1: 2000, x2: 2700 },
      { x: 1800, y: 300, type: 'float', x1: 1700, x2: 1960 }
    ],
    exit: { x: 2880, y: 320, w: 56, h: 120 },
    tutorial: []
  }),

  // ── 11 ── Meltdown Approach (a vertical TOWER — climb it with everything) ──
  // Ascend bottom→top: WALL-JUMP up Shaft 1 to the MID tier, fight left, BEAM
  // through a breakable, RADIAL the switch behind the gate wall to open the door,
  // WALL-JUMP up Shaft 2 to the TOP tier, then clear a DASH-gap to the summit
  // exit. Every tier is packed (chargers/turrets/shielded/tank/float) over a long
  // fall — the climb itself is the gate, so there's no "jump up and leave".
  mk({
    id: 11, name: 'Meltdown Approach', w: 2000, h: 2200, spawn: { x: 150, y: 2040 }, facing: 1,
    platforms: [
      ...bounds(2000, 2200, 2140),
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
      { x: 1160, y: 1140, w: 816, h: 60 },              // T-right (DASH-gap 940..1160 → exit)
      { x: 500, y: 1020, w: 160, h: 22 }, { x: 1500, y: 1020, w: 160, h: 22 } // top caps
    ],
    breakables: [{ x: 900, y: 1520, w: 24, h: 120 }],   // MID: beam through it to keep going left
    doors: [{ id: 'g1', x: 1240, y: 1540, w: 28, h: 100 }],
    switches: [{ x: 1215, y: 1600, door: 'g1' }],       // tucked behind the gate wall → RADIAL only
    traps: [
      { x: 1000, y: 2120, w: 160, h: 20, period: 1.8, phase: 0 },   // base
      { x: 600, y: 1620, w: 160, h: 20, period: 2.0, phase: 0.5 }   // mid
    ],
    capsules: [
      { x: 300, y: 2100 }, { x: 660, y: 1980 }, { x: 960, y: 1880 }, { x: 1500, y: 2100 },
      { x: 1840, y: 1980 }, { x: 1500, y: 1600 }, { x: 820, y: 1440 }, { x: 600, y: 1600 },
      { x: 300, y: 1100 }, { x: 560, y: 980 }, { x: 1560, y: 980 }, { x: 1700, y: 1100 },
      { x: 960, y: 1880, big: true }, { x: 820, y: 1440, big: true }, { x: 1840, y: 1020, big: true }
    ],
    enemies: [
      { x: 400, y: 2100, type: 'charger', x1: 260, x2: 760 },          // BASE
      { x: 900, y: 2100, type: 'charger', x1: 800, x2: 1200 },
      { x: 1200, y: 2044, type: 'tank', hp: 600, w: 96, h: 96 },
      { x: 1500, y: 2076, type: 'shooter', hp: 900, w: 50, h: 64 },
      { x: 1500, y: 1600, type: 'charger', x1: 1300, x2: 1700 },       // MID (right of gate)
      { x: 1500, y: 1560, type: 'shielded', x1: 1320, x2: 1700 },
      { x: 1000, y: 1576, type: 'shooter', hp: 900, w: 50, h: 64 },    // MID (left of gate)
      { x: 600, y: 1600, type: 'charger', x1: 300, x2: 1000 },
      { x: 300, y: 1100, type: 'charger', x1: 240, x2: 880 },          // TOP
      { x: 600, y: 1060, type: 'shielded', x1: 520, x2: 880 },
      { x: 1500, y: 1076, type: 'shooter', hp: 1800, w: 54, h: 60 },
      { x: 1060, y: 1000, type: 'float', x1: 960, x2: 1180 },          // floater over the dash-gap
      { x: 1700, y: 1100, type: 'charger', x1: 1500, x2: 1900 }
    ],
    exit: { x: 1820, y: 1020, w: 56, h: 120 },
    tutorial: []
  }),

  // ── 12 ── BOSS IV: The Final Flicker (overlord — wall-dash + sparks + swarm + enrage) ─
  bossArena(12, 'The Final Flicker', 4, 'overlord')
];

const levelCount = () => LEVELS.length;


// ── world.js ──────────────────────────────────────────────
// world.js — live, mutable level instance. Holds solids (platforms, blockers,
// closed doors), switches, traps, capsules, enemies, the boss, and all flying
// projectiles. Owns simple per-frame updates (traps, doors, projectile motion);
// enemy/boss brains live in enemies.js, skills in skills.js.


class World {
  constructor() { this.reset(); }

  reset() {
    this.w = 1280; this.h = 720;
    this.platforms = [];
    this.blockers = [];     // solid walls that hide switches (radial bypasses)
    this.breakables = [];   // solid walls destroyed by player shots → reveal loot
    this.doors = [];
    this.switches = [];
    this.traps = [];
    this.capsules = [];
    this.enemies = [];
    this.projectiles = [];  // {x,y,vx,vy,r,dmg,from,life,alive}
    this.boss = null;
    this.exit = null;
    this.spawn = { x: 0, y: 0 };
    this.facing = 1;
    this.tutorial = [];
    this.time = 0;
    this.level = null;
    this.powered = {};      // conductor ids energised by a switch (plan D2)
  }

  load(level) {
    this.reset();
    this.level = level;
    this.w = level.w; this.h = level.h;
    this.spawn = { ...level.spawn };
    this.facing = level.facing || 1;
    this.platforms = level.platforms.map((p) => ({ ...p, _x0: p.x, _y0: p.y, dx: 0, dy: 0 }));
    // Flag level-boundary walls so the OVERPOWERED dash (which phases interior
    // walls) can never carry the player out of bounds (roadmap #20).
    for (const p of this.platforms) {
      if (p.bound === undefined) p.bound = (p.x <= 0 || p.y <= 0 || p.x + p.w >= this.w || p.y + p.h >= this.h);
    }
    this.blockers = (level.blockers || []).map((b) => ({ ...b }));
    this.breakables = (level.breakables || []).map((b) => ({
      x: b.x, y: b.y, w: b.w, h: b.h, hp: b.hp || TUNING.breakableHp, maxHp: b.hp || TUNING.breakableHp, alive: true, hitFlash: 0
    }));
    this.doors = level.doors.map((d) => ({ ...d, open: false }));
    this.switches = level.switches.map((s) => ({ ...s, on: false }));
    this.traps = level.traps.map((t) => ({ ...t, armed: true }));
    this.capsules = level.capsules.map((c) => ({ ...c, w: c.big ? 30 : 22, h: c.big ? 30 : 22, taken: false, bob: Math.random() * 6 }));
    this.enemies = level.enemies.map((e) => {
      const defHp = e.hp ?? (e.type === 'charger' ? TUNING.chargerHp : e.type === 'shielded' ? TUNING.shieldedHp : e.type === 'shooter' ? TUNING.shooterHp : TUNING.enemyHp);
      return {
        x: e.x, y: e.y, w: e.w || 40, h: e.h || 40, type: e.type,
        x1: e.x1 ?? e.x, x2: e.x2 ?? e.x, baseY: e.y, baseX: e.x, phase: Math.random() * 6,
        hp: defHp, maxHp: defHp, shield: e.type === 'shielded' || !!e.shield,
        dir: 1, vx: 0, vy: 0, alive: true, hitFlash: 0, shootT: 0
      };
    });
    this.exit = level.exit ? { ...level.exit } : null;
    this.tutorial = (level.tutorial || []).map((t) => ({ ...t }));
    if (level.boss) {
      const b = level.boss;
      const tier = b.tier || 1;
      const armor = b.armor || (2 + tier); // escalates: t1=3, t2=4, t3=5, t4=6
      // Each boss runs a distinct brain (see enemies.js). Default by tier for
      // back-compat: 1→gunner, 2→diver, 3→warden, 4→overlord.
      const archetype = b.archetype || ['gunner', 'diver', 'warden', 'overlord'][tier - 1] || 'gunner';
      this.boss = {
        x: b.x, y: b.y, w: b.w, h: b.h, baseX: b.x, baseY: b.y, tier, archetype,
        armor, maxArmor: armor,
        phaseT: 0, fireT: 1, telegraph: 0, childT: 2.5, hitFlash: 0,
        alive: true, dead: false, sway: 0,
        // archetype state machine (movement phases): lazily initialised by the brain
        state: null, stateT: 0, diveY: null, diveDir: 1, side: -1, wall: -1, sparkT: 0, ragT: 0,
        // tier ≥ 3: a shield held up by relay stations — destroy them all first.
        shielded: !!(b.relays && b.relays.length)
      };
      // relays are destructible enemies; the boss is invulnerable until all die.
      for (const r of (b.relays || [])) {
        this.enemies.push({
          x: r.x, y: r.y, w: 44, h: 44, type: 'relay', x1: r.x, x2: r.x, baseY: r.y, baseX: r.x,
          phase: Math.random() * 6, hp: 90, maxHp: 90, shield: false, dir: 1, vx: 0, vy: 0, alive: true, hitFlash: 0, shootT: 0
        });
      }
    }
  }

  // Everything the player collides with and beams are blocked by.
  solids() {
    const s = this.platforms.slice();
    for (const b of this.blockers) s.push(b);
    for (const b of this.breakables) if (b.alive) s.push(b);
    for (const d of this.doors) if (!d.open) s.push(d);
    return s;
  }

  damageBreakable(b, dmg) {
    if (!b.alive) return false;
    b.hp -= dmg; b.hitFlash = 0.15;
    if (b.hp <= 0) b.alive = false;
    return !b.alive;
  }

  triggerSwitch(sw) {
    if (sw.on) return;
    sw.on = true; sw.onAt = this.time;
    // CONDUCTOR (smash-hit plan D2): a switch with `power` energises every
    // platform carrying the same `power` id — an unpowered mover sits still.
    if (sw.power) this.powered[sw.power] = true;
    if (!sw.door) return;
    // A door opens only when ALL switches targeting it are on (multi-switch gates).
    const allOn = this.switches.filter((s) => s.door === sw.door).every((s) => s.on);
    if (allOn) { const door = this.doors.find((d) => d.id === sw.door); if (door) door.open = true; }
  }

  spawnProjectile(p) { this.projectiles.push({ r: 6, life: 1.5, alive: true, from: 'player', ...p }); }

  // Spawn an energy capsule, nudging it clear of any solid it would be buried in
  // (capsules float, so an open spot — biased upward — stays reachable). Fixes
  // boss/enemy drops landing inside the level mesh and becoming uncollectable.
  dropCapsule(x, y, big = false) {
    const w = big ? 30 : 22, h = w;
    const free = (px, py) => px >= w && py >= h && px <= this.w - w && py <= this.h - h &&
      !this.solids().some((s) => aabbOverlap({ x: px - w / 2, y: py - h / 2, w, h }, s));
    let fx = clamp(x, w, this.w - w), fy = clamp(y, h, this.h - h);
    if (!free(fx, fy)) {
      // ring-search outward for the nearest open spot, preferring up then sideways
      const dirs = [[0, -1], [-1, -1], [1, -1], [-1, 0], [1, 0], [0, 1], [-1, 1], [1, 1]];
      let found = null;
      for (let r = 24; r <= 600 && !found; r += 24)
        for (const [dx, dy] of dirs) { if (free(x + dx * r, y + dy * r)) { found = [x + dx * r, y + dy * r]; break; } }
      if (found) { fx = found[0]; fy = found[1]; } else fy = h;
    }
    this.capsules.push({ x: fx, y: fy, w, h, big, taken: false, bob: Math.random() * 6 });
  }

  update(dt) {
    this.time += dt;
    // moving platforms (roadmap #11): oscillate between base and (move.x2,move.y2)
    for (const p of this.platforms) {
      if (!p.move) continue;
      const prevX = p.x, prevY = p.y;
      // a conductor-driven mover runs on its own clock, which only advances
      // while powered; it starts at its base (t = 0) and rests there until then.
      let clock;
      if (p.power) { if (!this.powered[p.power]) { p.dx = p.dy = 0; continue; } p._pt = (p._pt || 0) + dt; clock = p._pt - p.move.period / 4; }
      else clock = this.time + (p.move.phase || 0);
      const t = Math.sin((clock / p.move.period) * TAU) * 0.5 + 0.5;
      p.x = p._x0 + (p.move.x2 - p._x0) * t;
      p.y = p._y0 + (p.move.y2 - p._y0) * t;
      p.dx = p.x - prevX; p.dy = p.y - prevY;
    }
    // traps: timed ones toggle armed
    for (const t of this.traps) {
      if (t.period > 0) {
        const ph = ((this.time + t.phase) % t.period) / t.period;
        t.armed = ph < 0.6;
      }
    }
    // capsules bob
    for (const c of this.capsules) c.bob += dt;
    // breakable hit-flash decay
    for (const b of this.breakables) if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 6);
    // projectiles
    const solids = this.solids();
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      // `turn` rotates the velocity each frame → curving arcs (warden boomerangs)
      if (p.turn) {
        const c = Math.cos(p.turn * dt), s = Math.sin(p.turn * dt);
        const vx = p.vx * c - p.vy * s; p.vy = p.vx * s + p.vy * c; p.vx = vx;
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
      let dead = p.life <= 0;
      if (!dead && p.x < 0 || p.x > this.w || p.y < -50 || p.y > this.h + 50) dead = true;
      if (!dead) {
        const box = { x: p.x - p.r, y: p.y - p.r, w: p.r * 2, h: p.r * 2 };
        if (p.from === 'player') {
          // player shots smash breakables + damage enemies/boss
          for (const b of this.breakables) { if (b.alive && aabbOverlap(box, b)) { this.damageBreakable(b, p.dmg); dead = true; break; } }
          if (!dead) for (const e of this.enemies) { if (e.alive && aabbOverlap(box, e)) { this.damageEnemy(e, p.dmg); dead = true; break; } }
          if (!dead && this.boss && this.boss.alive && aabbOverlap(box, this.boss)) { this.boss.hitFlash = 0.15; dead = true; }
        }
        // any projectile dies on a solid wall (breakables included)
        if (!dead) for (const s of solids) { if (aabbOverlap(box, s)) { dead = true; break; } }
      }
      if (dead) { p.alive = false; this.projectiles.splice(i, 1); }
    }
  }

  damageEnemy(e, dmg, kind = 'beam') {
    if (!e.alive) return false;
    // Shielded foes are beam/projectile-proof until a Radial pops the shield.
    if (e.shield && kind !== 'radial') { e.hitFlash = 0.1; return false; }
    e.hp -= dmg; e.hitFlash = 0.12;
    if (e.hp <= 0) e.alive = false;
    return !e.alive;
  }

  enemiesAlive() { return this.enemies.filter((e) => e.alive).length; }
}


// ── player.js ──────────────────────────────────────────────
// player.js — the lightning entity. Nimble platforming (run, jump, double-jump,
// wall-slide, wall-jump, lightning dash) + the single Volt resource (health AND
// ammo). Movement is free; dash and skills cost Volt; 0% = death.


const PT = TUNING;

class Player {
  constructor() { this.w = 34; this.h = 42; this.reset(0, 0, 1); }

  reset(x, y, facing = 1) {
    this.x = x; this.y = y; this.vx = 0; this.vy = 0;
    this.facing = facing;
    this.onGround = false; this.wallDir = 0; this.sliding = false;
    this.airJumps = 0; this.coyote = 0; this.jumpBuffer = 0;
    this.dashQueued = false; this.dashing = false; this.dashTimer = 0; this.dashCd = 0;
    this.volt = PT.voltStart;
    this.debtTimer = PT.debtGrace; // feature #4: grace window while Volt < 0
    this.invuln = 0;
    this.alive = true;
    this.hitFlash = 0;
    this.trail = [];      // dash afterimages
    this._ground = null;  // platform currently stood on (for moving-platform carry)
    this.over = false;    // OVERPOWERED state (roadmap #20)
    this.justDashed = false; this.justJumped = false; this.justWallJumped = false;
    this.squash = 0;      // landing squash spring 0..1 (render only, plan B2)
    this.wallJumpX = null; // contact x of the last wall jump (spark origin)
  }

  get box() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }
  get voltFrac() { return clamp(this.volt / PT.voltMax, 0, 1); }

  // ── Volt economy with overdraw / debt (feature #4) ──────────────────────
  // You may fire skills you can't afford: Volt drops BELOW zero into debt and a
  // grace timer (debtTimer, managed in game._step) counts down to flatline.
  // canSpend lets you overdraw until the −voltMax floor.
  canSpend() { return this.alive && this.volt > -PT.voltMax; }
  spend(c) { this.volt = Math.max(this.volt - c, -PT.voltMax); }
  addVolt(d) { this.volt = Math.min(this.volt + d, PT.voltOverMax); } // capsules can overcharge past 100% (roadmap #20)

  hit(amount) {
    if (!this.alive || this.invuln > 0 || this.dashing) return false;
    this.volt = Math.max(this.volt - amount, -PT.voltMax);
    this.invuln = PT.hitInvuln; this.hitFlash = 1;
    return true; // death is decided by the debt grace timer in game._step
  }
  _die() { this.alive = false; }

  tryJump() { this.jumpBuffer = PT.jumpBuffer; }
  tryDash() { this.dashQueued = true; }

  update(dt, input, world) {
    if (!this.alive) return;
    this.justDashed = this.justJumped = this.justWallJumped = false;
    this.invuln = Math.max(0, this.invuln - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt * 4);
    this.coyote = Math.max(0, this.coyote - dt);
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.squash = Math.max(0, this.squash - dt * 7);

    const dir = input.moveDir | 0;
    if (dir !== 0 && !this.dashing) this.facing = dir;

    const solids = world.solids();

    // ── dash ────────────────────────────────────────────────────────────
    if (this.dashQueued) {
      this.dashQueued = false;
      if (!this.dashing && this.dashCd <= 0 && this.canSpend(PT.costDash)) {
        this.dashing = true; this.dashTimer = PT.dashTime; this.dashDir = this.facing;
        this.spend(PT.costDash); this.justDashed = true; this.invuln = Math.max(this.invuln, PT.dashTime + 0.02);
        this.vy = 0;
      }
    }
    if (this.dashing) {
      this.vx = this.dashDir * PT.dashSpeed; this.vy = 0;
      this.dashTimer -= dt;
      this.trail.push({ x: this.cx, y: this.cy, a: 1 });
      if (this.dashTimer <= 0) { this.dashing = false; this.dashCd = PT.dashCooldown; this.vx *= 0.4; }
    } else {
      // ── horizontal (3× while OVERPOWERED — roadmap #20) ──
      const target = dir * PT.runSpeed * (this.over ? PT.overSpeedMult : 1);
      const accel = (this.onGround ? (dir !== 0 ? PT.runAccel : PT.runDecel) : PT.airAccel) * (this.over ? PT.overSpeedMult : 1) * dt;
      this.vx = approach(this.vx, target, accel);
      // ── gravity / wall slide ──
      this.vy += PT.gravity * dt;
      this.sliding = false;
      if (!this.onGround && this.wallDir !== 0 && dir === this.wallDir && this.vy > 0) {
        this.vy = Math.min(this.vy, PT.wallSlideSpeed); this.sliding = true;
      }
      this.vy = clamp(this.vy, -Infinity, PT.maxFall);
      // ── jump / double / wall ──
      if (this.jumpBuffer > 0) {
        if (this.onGround || this.coyote > 0) {
          this.vy = -PT.jumpVel; this.jumpBuffer = 0; this.coyote = 0; this.airJumps = PT.maxAirJumps; this.justJumped = true;
        } else if (this.wallDir !== 0) {
          this.wallJumpX = this.wallDir > 0 ? this.x + this.w : this.x;
          this.vy = -PT.wallJumpVY; this.vx = -this.wallDir * PT.wallJumpVX;
          this.facing = -this.wallDir; this.jumpBuffer = 0; this.airJumps = PT.maxAirJumps;
          this.justWallJumped = true; this.wallDir = 0;
        } else if (this.airJumps > 0) {
          this.vy = -PT.jumpVel; this.airJumps--; this.jumpBuffer = 0; this.justJumped = true;
        }
      }
    }

    // ride a moving platform: carry by the platform's last delta (roadmap #11)
    if (this._ground && this._ground.move) { this.x += this._ground.dx; this.y += this._ground.dy; }

    // ── integrate + collide ──────────────────────────────────────────────
    const wasGround = this.onGround;
    this.onGround = false; this._ground = null; let wall = 0;
    this.x += this.vx * dt;
    this._resolve(solids, 'x', (side) => { wall = side; });
    this.y += this.vy * dt;
    this._resolve(solids, 'y');
    this.wallDir = (!this.onGround && wall !== 0) ? wall : 0;
    if (this.onGround) { this.airJumps = PT.maxAirJumps; this.coyote = PT.coyoteTime; }
    else if (wasGround) { this.coyote = PT.coyoteTime; }

    // bounds
    this.x = clamp(this.x, 0, world.w - this.w);
    if (this.y > world.h + 200) { this.volt = 0; this._die(); } // fell out

    // trail fade
    for (const t of this.trail) t.a -= dt * 3.5;
    while (this.trail.length && this.trail[0].a <= 0) this.trail.shift();
  }

  _resolve(solids, axis, onWall) {
    const me = this.box;
    // OVERPOWERED dash phases through interior walls (not level boundaries) — #20
    const phasing = this.over && this.dashing;
    for (const s of solids) {
      if (phasing && !s.bound) continue;
      if (!aabbOverlap(me, s)) continue;
      if (axis === 'x') {
        const fromLeft = (me.x + me.w / 2) < (s.x + s.w / 2);
        this.x = fromLeft ? s.x - me.w : s.x + s.w;
        this.vx = 0; me.x = this.x;
        if (onWall) onWall(fromLeft ? 1 : -1); // wallDir = direction player faces into wall
      } else {
        const fromTop = (me.y + me.h / 2) < (s.y + s.h / 2);
        if (fromTop) { this.y = s.y - me.h; this.onGround = true; this._ground = s; }
        else { this.y = s.y + s.h; }
        this.vy = 0; me.y = this.y;
      }
    }
  }
}


// ── enemies.js ──────────────────────────────────────────────
// enemies.js — enemy brains (patrol / float / tank) and the boss bullet-hell AI
// + the 3-Max-Power-shot armor loop that refuels the player with Big capsules.
// All functions operate on the World passed in (no engine state of their own).


const ET = TUNING;

// True if the enemy's body at candidate x would overlap a solid WALL/platform
// (the 2px vertical inset ignores the surface it stands on / a flush ceiling).
// Keeps ground & drifting foes from sliding through walls and obstacles.
const enemyHitsWall = (world, e, x) => {
  for (const s of world.solids()) {
    if (s.x < x + e.w && s.x + s.w > x && s.y < e.y + e.h - 2 && s.y + s.h > e.y + 2) return true;
  }
  return false;
};

const updateEnemies = (world, dt, player) => {
  for (const e of world.enemies) {
    if (!e.alive) continue;
    e.hitFlash = Math.max(0, e.hitFlash - dt * 6);
    e.phase += dt;
    if (e.type === 'patrol') {
      const span = Math.max(1, e.x2 - e.x1);
      const t = (Math.sin(e.phase * 1.4) * 0.5 + 0.5);
      const nx = e.x1 + t * span;
      if (!enemyHitsWall(world, e, nx)) { e.dir = nx > e.x ? 1 : -1; e.x = nx; }
    } else if (e.type === 'float') {
      const span = Math.max(1, e.x2 - e.x1);
      const nx = e.x1 + (Math.sin(e.phase * 1.1) * 0.5 + 0.5) * span;
      if (!enemyHitsWall(world, e, nx)) e.x = nx;
      e.y = e.baseY + Math.sin(e.phase * 2.2) * 26;
    } else if (e.type === 'shooter') {
      // armored turret: stationary, bobs slightly, fires aimed bullets at the player
      e.y = e.baseY + Math.sin(e.phase * 1.6) * 8;
      e.shootT = (e.shootT || ET.shooterFireInterval) - dt;
      if (e.shootT <= 0 && player && player.alive) {
        e.shootT = ET.shooterFireInterval;
        const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
        const a = Math.atan2(player.cy - cy, player.cx - cx);
        world.projectiles.push({ x: cx, y: cy, vx: Math.cos(a) * ET.enemyBulletSpeed, vy: Math.sin(a) * ET.enemyBulletSpeed, r: 8, dmg: ET.enemyBulletDrain, from: 'enemy', life: 6, alive: true });
      }
    } else if (e.type === 'charger') {
      // rusher: sprints toward the player when in range, within its zone
      let nx = e.x;
      if (player && player.alive && Math.abs(player.cx - (e.x + e.w / 2)) < ET.chargerAggro) {
        e.dir = player.cx > e.x + e.w / 2 ? 1 : -1;
        nx = e.x + e.dir * ET.chargerSpeed * dt;
      } else {
        nx = e.baseX + Math.sin(e.phase * 1.2) * Math.max(1, (e.x2 - e.x1) / 2);
      }
      if (e.x1 !== e.x2) nx = Math.max(Math.min(nx, e.x2), e.x1);
      if (!enemyHitsWall(world, e, nx)) e.x = nx; // never barrel through a wall
    } else if (e.type === 'shielded') {
      // drifts like a float foe; beam-proof until a Radial pops its shield
      const span = Math.max(1, e.x2 - e.x1);
      const nx = e.x1 + (Math.sin(e.phase * 0.9) * 0.5 + 0.5) * span;
      if (!enemyHitsWall(world, e, nx)) e.x = nx;
      e.y = e.baseY + Math.sin(e.phase * 1.7) * 18;
    } else if (e.type === 'relay') {
      // shield-generator node: stationary, gently bobs; destroy all to drop the boss shield
      e.y = e.baseY + Math.sin(e.phase * 2) * 4;
    }
    // tank: stationary blocker (no movement)
  }
};

// ── shared boss helpers ────────────────────────────────────────────────────
const shoot = (world, x, y, ang, speed, dmg, extra = {}) =>
  world.projectiles.push({ x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, r: 9, dmg, from: 'boss', life: 6, alive: true, ...extra });

// aimed fan of bullets toward the player; widens as armor is stripped
const fireSpread = (world, b, player, fromBottom = true) => {
  const cx = b.x + b.w / 2, cy = fromBottom ? b.y + b.h : b.y + b.h / 2;
  const crack = b.maxArmor - b.armor;
  const ang = Math.atan2(player.cy - cy, player.cx - cx);
  const n = 3 + crack;
  for (let i = 0; i < n; i++) shoot(world, cx, cy, ang + (i - (n - 1) / 2) * 0.18, ET.bossBulletSpeed, ET.bossBulletDmg);
};

// full radial ring (panic pattern)
const fireRing = (world, b, count) => {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  for (let i = 0; i < count; i++) shoot(world, cx, cy, (i / count) * TAU + b.phaseT, ET.bossBulletSpeed * 0.8, ET.bossBulletDmg);
};

// spawn capped harasser turrets (overlord swarm)
const spawnChildren = (world, b, dt, player, cap, every) => {
  b.childT -= dt;
  const live = world.enemies.filter((e) => e.child && e.alive).length;
  if (b.childT <= 0 && live < cap && player.alive) {
    b.childT = every;
    const cx = b.x + b.w / 2 + rrange(-b.w / 2, b.w / 2), cy = b.y + b.h * 0.6;
    world.enemies.push({ x: cx, y: cy, w: 30, h: 30, type: 'shooter', child: true, x1: cx, x2: cx, baseY: cy, baseX: cx, phase: Math.random() * 6, hp: 24, maxHp: 24, shield: false, dir: 1, vx: 0, vy: 0, alive: true, hitFlash: 0, shootT: rrange(0.6, 1.6) });
  }
};

// telegraphed volley scheduler (gunner): wind-up flash, then fire (roadmap #10)
const scheduleVolley = (world, b, dt, player, interval, fire) => {
  if (b.telegraph > 0) {
    b.telegraph -= dt;
    if (b.telegraph <= 0 && player.alive) fire();
  } else {
    b.fireT -= dt;
    if (b.fireT <= 0 && player.alive) { b.fireT = Math.max(0.4, interval); b.telegraph = ET.bossTelegraph; }
  }
};

// ── archetype brains ────────────────────────────────────────────────────────

// L3 — GUNNER: stationary artillery; sways across the top, aimed spread + (once
// cracked) a radial ring. The readable baseline the others diverge from.
const bossGunner = (world, b, dt, player) => {
  b.sway += dt;
  b.x = b.baseX + Math.sin(b.sway * 0.7) * 180;
  b.y = b.baseY;
  const interval = 1.3 - (b.maxArmor - b.armor) * 0.12;
  scheduleVolley(world, b, dt, player, interval, () => {
    fireSpread(world, b, player);
    if (b.maxArmor - b.armor >= 1) fireRing(world, b, 12 + (b.maxArmor - b.armor) * 4);
  });
};

// L6 — DIVER (Storm Eagle): hovers on one side dropping a feather-rain fan, then
// LOCKS the player's height and CHARGE-DIVES across the arena. Dash or jump out
// of the telegraphed lane. A mobile aggressor, not a turret.
const bossDiver = (world, b, dt, player) => {
  if (!b.state) { b.state = 'hover'; b.stateT = 1.2; }
  b.stateT -= dt;
  if (b.state === 'hover') {
    const targX = b.side < 0 ? 120 : world.w - 120 - b.w;
    b.x += (targX - b.x) * Math.min(1, dt * 3);
    b.y = b.baseY + Math.sin(b.phaseT * 3) * 12;
    b.fireT -= dt;
    if (b.fireT <= 0 && player.alive) {
      b.fireT = 0.55;
      const cx = b.x + b.w / 2, n = 3 + (b.maxArmor - b.armor);
      for (let i = 0; i < n; i++) shoot(world, cx, b.y + b.h, Math.PI / 2 + (i - (n - 1) / 2) * 0.22, ET.bossBulletSpeed * 0.7, ET.bossBulletDmg);
    }
    if (b.stateT <= 0) { b.state = 'wind'; b.stateT = ET.bossDiveWind; b.diveY = clamp(player.cy - b.h / 2, 110, world.h - 200); }
  } else if (b.state === 'wind') {
    b.y += (b.baseY - b.y) * Math.min(1, dt * 5); // pull back up to lunge
    if (b.stateT <= 0) { b.state = 'dive'; b.diveDir = b.side < 0 ? 1 : -1; }
  } else if (b.state === 'dive') {
    b.y += (b.diveY - b.y) * Math.min(1, dt * 9);
    b.x += b.diveDir * ET.bossDiveSpeed * dt;
    if ((b.diveDir > 0 && b.x + b.w >= world.w - 24) || (b.diveDir < 0 && b.x <= 24)) {
      b.state = 'recover'; b.stateT = 0.7; b.side = -b.side; b.diveY = null;
    }
  } else { // recover — vulnerable climb back to the top
    b.y += (b.baseY - b.y) * Math.min(1, dt * 3);
    if (b.stateT <= 0) { b.state = 'hover'; b.stateT = 1.0; }
  }
};

// L9 — WARDEN (Boomer Kuwanger): teleport-blinks around the arena throwing
// returning boomerang arcs. Its shield (3 relays) holds until they're destroyed;
// after that each blink leaves a longer exposed window — time your Max Power.
const bossWarden = (world, b, dt, player) => {
  if (!b.state) { b.state = 'attack'; b.stateT = 0.6; }
  b.stateT -= dt;
  b.y = b.baseY + Math.sin(b.phaseT * 2) * 14;
  if (b.state === 'attack') {
    // exposed: throw a boomerang then re-blink. Window is longer once unshielded.
    if (b.stateT <= 0 && player.alive) {
      fireBoomerang(world, b, player);
      b.state = 'blink'; b.stateT = b.shielded ? 1.1 : 1.6;
    }
  } else { // blink: brief fade, then reappear elsewhere and pause (the punish gap)
    if (b.stateT <= 0) {
      b.x = rrange(180, world.w - 180 - b.w);
      b.baseY = rrange(100, 340);
      b.state = 'attack'; b.stateT = b.shielded ? 0.7 : 1.1;
    }
  }
};

const fireBoomerang = (world, b, player) => {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const base = Math.atan2(player.cy - cy, player.cx - cx);
  for (const s of [-1, 1]) shoot(world, cx, cy, base, ET.bossBulletSpeed, ET.bossBulletDmg, { life: 3.2, turn: s * ET.bossBoomerangTurn });
};

// L12 — OVERLORD (Spark Mandrill finale): clings to a wall at the player's
// height firing aimed shots, then WALL-DASHES across raining ceiling sparks —
// plus a harasser swarm and, at low armor, a radial enrage. The everything-fight.
const bossOverlord = (world, b, dt, player) => {
  spawnChildren(world, b, dt, player, 4, 2.4);
  if (!b.state) { b.state = 'cling'; b.stateT = 1.5; }
  b.stateT -= dt;
  if (b.state === 'cling') {
    const wx = b.wall < 0 ? 24 : world.w - 24 - b.w;
    b.x += (wx - b.x) * Math.min(1, dt * 4);
    b.y = clamp(player.cy - b.h / 2 + Math.sin(b.phaseT * 2) * 18, 90, world.h - 220);
    b.fireT -= dt;
    if (b.fireT <= 0 && player.alive) { b.fireT = 0.7; fireSpread(world, b, player, false); }
    if (b.stateT <= 0) { b.state = 'wind'; b.stateT = ET.bossDiveWind; b.diveY = clamp(player.cy - b.h / 2, 90, world.h - 220); }
  } else if (b.state === 'wind') {
    if (b.stateT <= 0) { b.state = 'dash'; b.diveDir = b.wall < 0 ? 1 : -1; }
  } else if (b.state === 'dash') {
    b.y += (b.diveY - b.y) * Math.min(1, dt * 9);
    b.x += b.diveDir * ET.bossDiveSpeed * 1.15 * dt;
    b.sparkT -= dt;
    if (b.sparkT <= 0) { b.sparkT = 0.11; shoot(world, b.x + b.w / 2, b.y, Math.PI / 2, ET.bossBulletSpeed * 0.9, ET.bossBulletDmg); }
    if ((b.diveDir > 0 && b.x + b.w >= world.w - 24) || (b.diveDir < 0 && b.x <= 24)) {
      b.state = 'cling'; b.stateT = 1.3; b.wall = -b.wall; b.diveY = null;
    }
  }
  // enrage: radial bursts when the armor is nearly gone
  if (b.armor <= 2) {
    b.ragT -= dt;
    if (b.ragT <= 0 && player.alive) { b.ragT = 2.0; fireRing(world, b, 16); }
  }
};

const BOSS_BRAINS = { gunner: bossGunner, diver: bossDiver, warden: bossWarden, overlord: bossOverlord };

const updateBoss = (world, dt, player) => {
  const b = world.boss;
  if (!b || !b.alive) return;
  b.hitFlash = Math.max(0, b.hitFlash - dt * 3);
  b.phaseT += dt;
  // shield stays up while any relay station survives (warden, roadmap #21)
  if (b.shielded) b.shielded = world.enemies.some((e) => e.type === 'relay' && e.alive);
  (BOSS_BRAINS[b.archetype] || bossGunner)(world, b, dt, player);
};

// A fully-charged Max Power shot connects with the boss.
const bossTakeMaxHit = (world, juice, audio) => {
  const b = world.boss;
  if (!b || !b.alive) return;
  // Shield up (relays alive) → the hit is deflected; destroy the relays first.
  if (b.shielded) { b.hitFlash = 0.5; juice?.spawnLabel('SHIELDED', b.x + b.w / 2, b.y, '#7fd8ff', 28); audio?.bossHit(); return; }
  b.armor = Math.max(0, b.armor - 1);
  b.hitFlash = 1;
  juice?.bossCrack(b.x + b.w / 2, b.y + b.h / 2);
  juice?.hitstop(ET.hitstopBoss);                 // freeze (roadmap #5)
  juice?.slowmo(ET.slowmoBossTime, ET.slowmoScale); // cinematic slow-mo (roadmap #10)
  audio?.bossHit();
  // drop Big capsules to refuel the next phase (GDD §5.3) — dropCapsule lifts any
  // that would land inside the arena mesh so they're always collectable.
  const drops = 3;
  for (let i = 0; i < drops; i++) {
    world.dropCapsule(b.x + b.w / 2 + rrange(-140, 140), b.y + b.h + rrange(40, 120), true);
  }
  if (b.armor <= 0) {
    b.alive = false; b.dead = true;
    // clear incoming fire on the kill
    world.projectiles = world.projectiles.filter((p) => p.from !== 'boss');
    juice?.bossDeath(b.x + b.w / 2, b.y + b.h / 2);
    audio?.bossDeath();
  }
};


// ── skills.js ──────────────────────────────────────────────
// skills.js — Skill 1 (Plasma Beam) and Skill 2 (Radial Discharge), both
// charge-on-hold / fire-on-release. Effects are written onto the world
// (world.beamBlast, world.radial, world.projectiles) for render + per-frame
// resolution. Boss interaction is delegated to enemies.bossTakeMaxHit.


const ST = TUNING;

class Skills {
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
    return c > 0 ? { amount: c, debt: player.volt - c < 0 } : null;
  }

  // input: { beamHeld, radialHeld }; ctx: { player, world, juice, audio, view:{w,h} }
  update(dt, input, ctx) {
    const { player } = ctx;
    if (!player.alive) { this.beamCharge = 0; this.radialCharge = 0; return; }

    // ── Beam (Skill 1) ──
    if (input.beamHeld && player.volt > 0) {
      if (!this.beamHeldPrev) { this.beamCharge = 0; ctx.audio?.beamCharge(); }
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
    // Deadzone: a brief accidental click fires NOTHING. The beam only fires on
    // release of a deliberate press; there is no separate traveling "tap bullet".
    if (charge < ST.beamDeadzone) return;
    // single charge-scaled hitscan beam (fires on release only)
    const frac = clamp((charge - ST.beamDeadzone) / (ST.beamMaxHold - ST.beamDeadzone), 0, 1);
    const isMax = charge >= ST.beamMaxHold - 0.01;
    const cost = isMax ? ST.costBeamMax : lerp(ST.costBeamTap, ST.costBeamMax, frac);
    if (!player.canSpend(Math.min(cost, 0.0001))) { audio?.fizz(); return; } // a refused shot answers
    const thick = isMax ? view.h * ST.beamMaxThick : lerp(ST.beamChargeThickMin, ST.beamChargeThickMax, frac);
    const dmg = isMax ? ST.beamMaxDmg : lerp(ST.beamTapDmg, ST.beamMaxDmg * 0.5, frac);
    const dir = player.facing;
    const x0 = player.cx, yC = player.cy;
    const reach = isMax ? view.w : lerp(300, view.w, frac);

    // stop at first solid wall in the beam's path
    let len = reach;
    for (const s of world.solids()) {
      const t = rayRect(x0, yC, dir, 0, s, reach);
      if (t < len) len = t;
    }
    const band = { x: dir > 0 ? x0 : x0 - len, y: yC - thick / 2, w: len, h: thick };
    // damage band is slightly TALLER than the visible beam so its full width
    // connects (overpowered feel) — not just the bright core.
    const pad = ST.beamDmgPad;
    const dband = { x: band.x, y: yC - thick / 2 - pad, w: len, h: thick + pad * 2 };
    // apply damage. Enemies aren't solid → the band overlaps them directly. A
    // breakable IS solid, so it STOPS the beam and the band ends exactly at its
    // face (no overlap) — damage it by ray-distance instead: the wall the beam
    // hit sits at t ≈ len.
    let killed = false;
    for (const e of world.enemies) if (e.alive && aabbOverlap(dband, e)) { if (world.damageEnemy(e, dmg, 'beam')) killed = true; }
    for (const b of world.breakables) { if (!b.alive) continue; const tb = rayRect(x0, yC, dir, 0, b, reach); if (tb <= len + 1) world.damageBreakable(b, dmg); }
    if (isMax && world.boss && aabbOverlap(dband, world.boss)) bossTakeMaxHit(world, juice, audio);
    if (killed && isMax) juice?.hitstop(ST.hitstopKill); // hitstop on a Max Power kill (roadmap #5)

    // spend AFTER firing so a max shot at <=50% Volt is fatal (GDD warning)
    player.spend(cost);
    world.beamBlast = { x: band.x, y: band.y, w: band.w, h: band.h, dir, x0, yC, len, frac: isMax ? 1 : frac, life: isMax ? ST.beamMaxDuration : 0.18, maxLife: isMax ? ST.beamMaxDuration : 0.18, max: isMax };
    // scorch + impact sparks where the beam stopped against a wall (plan B3)
    if (len < reach - 1) juice?.scorch(dir > 0 ? x0 + len : x0 - len, yC, dir, isMax ? 1 : 0.35 + frac * 0.5);
    // RECOIL DRIVE (feature #3): the shot blasts the player backward (opposite
    // the beam) with force scaling on charge — a Max Power shot is a beam-jump.
    const recoil = isMax ? ST.recoilBeamMax : lerp(ST.recoilBeamMin, ST.recoilBeamMax, frac);
    player.vx -= dir * recoil;
    player.vy -= recoil * ST.recoilBeamLift;
    juice?.kick(isMax ? ST.shakeBeamMax : ST.shakeBeamTap * (1 + frac));
    juice?.beamBurst(dir > 0 ? band.x + len : band.x, yC, isMax);
    audio?.beamFire(isMax);
  }

  _fireRadial(ctx) {
    const { player, world, juice, audio } = ctx;
    const charge = this.radialCharge;
    const frac = clamp(charge / ST.radialMaxHold, 0, 1);
    const isBig = frac > 0.25;
    const cost = isBig ? lerp(ST.costRadialTap, ST.costRadialMax, frac) : ST.costRadialTap;
    if (!player.canSpend(Math.min(cost, 0.0001))) return;
    player.spend(cost);
    const maxR = isBig ? lerp(ST.radialTapRadius * 2, Math.max(world.w, world.h), frac) : ST.radialTapRadius;
    world.radial = {
      x: player.cx, y: player.cy, r: 0, maxR,
      life: isBig ? ST.radialMaxDuration : 0.28, maxLife: isBig ? ST.radialMaxDuration : 0.28,
      dmg: isBig ? ST.radialDmgMax : ST.radialTapDmg, big: isBig, hit: new Set()
    };
    // RECOIL DRIVE (feature #3): a charged radial is omnidirectional, so it pops
    // the player straight up — a discharge-jump for reaching height.
    if (isBig) player.vy -= ST.recoilRadial * frac;
    juice?.kick(isBig ? ST.shakeBeamMax : ST.shakeBeamTap);
    audio?.radial(isBig);
  }
}

// Grow + resolve the active radial pulse each frame (passes through walls).
const updateRadial = (world, juice) => {
  const r = world.radial;
  if (!r) return;
  r.life -= world._lastDt || 0.016;
  const p = 1 - clamp(r.life / r.maxLife, 0, 1);
  r.r = r.maxR * Math.sqrt(p);
  const within = (o) => {
    const ox = o.x + (o.w || 0) / 2, oy = o.y + (o.h || 0) / 2;
    return Math.hypot(ox - r.x, oy - r.y) <= r.r;
  };
  for (const sw of world.switches) if (!sw.on && within({ x: sw.x, y: sw.y })) { world.triggerSwitch(sw); juice?.switchSpark(sw.x, sw.y); }
  for (const t of world.traps) if (r.big && t.armed && within(t)) { t.armed = false; juice?.trapDetonate(t.x + t.w / 2, t.y + t.h / 2); }
  for (const e of world.enemies) if (e.alive && !r.hit.has(e) && within(e)) { r.hit.add(e); if (e.shield) e.shield = false; world.damageEnemy(e, r.dmg, 'radial'); }
  for (const b of world.breakables) if (b.alive && !r.hit.has(b) && within(b)) { r.hit.add(b); world.damageBreakable(b, r.dmg); }
  if (r.life <= 0) world.radial = null;
};

// Tick down the beam blast visual.
const updateBeamBlast = (world, dt) => {
  if (!world.beamBlast) return;
  world.beamBlast.life -= dt;
  if (world.beamBlast.life <= 0) world.beamBlast = null;
};


// ── juice.js ──────────────────────────────────────────────
// juice.js — particles + a DELIBERATELY SUBTLE screen-shake (earlier build was
// "abnormally strong"; capped hard here). Electric, capsule, explosion and boss
// bursts; a brief flash on big events. No constant tremble.


const JC = TUNING.col;

class Juice {
  constructor() { this.particles = new ParticlePool(1200); this.reset(); }
  reset() {
    this.shake = 0; this.flash = 0; this.flashCol = '#ffffff'; this.freezeT = 0; this.slowmoT = 0; this.slowmoScale = 1; this.labels = []; this.particles.clear();
    this.bolts = [];   // transient world-space lightning bolts {x0,y0,x1,y1,life,maxLife,w,col,seed} (plan B5)
    this.scorches = []; // fading wall scorch marks where a beam stopped (plan B3)
  }

  // ── lightning-art events (plan B) ──
  chainBolt(x0, y0, x1, y1, col = JC.arc, w = 3, life = 0.22) {
    if (this.bolts.length > 24) this.bolts.shift();
    this.bolts.push({ x0, y0, x1, y1, life, maxLife: life, w, col, seed: (rng() * 1e9) | 0 });
  }
  scorch(x, y, dir, k) {
    if (this.scorches.length > 12) this.scorches.shift();
    this.scorches.push({ x, y, dir, r: 10 + k * 26, life: 1.2, maxLife: 1.2 });
    this.particles.burst(x, y, 8 + (k * 22) | 0, { color: JC.beamHot, speedMin: 120, speedMax: 260 + k * 420, grav: 900, lifeMin: 0.2, lifeMax: 0.6, sizeMin: 2, sizeMax: 4, additive: true, drag: 1.4 });
  }
  wallSpark(x, y, n) {
    this.particles.burst(x, y, n, { color: n > 4 ? JC.beamHot : JC.voltHi, speedMin: 60, speedMax: 240, grav: 900, lifeMin: 0.12, lifeMax: 0.35, sizeMin: 1.5, sizeMax: 3, additive: true, drag: 2 });
  }
  jumpPuff(x, y) {
    this.particles.burst(x, y, 6, { color: JC.arc, speedMin: 40, speedMax: 140, lifeMin: 0.12, lifeMax: 0.28, sizeMin: 1.5, sizeMax: 3, additive: true, drag: 4 });
  }
  land(x, y, v) {
    const k = clamp(v / 1400, 0, 1);
    for (const s of [-1, 1]) for (let i = 0; i < 3 + k * 7; i++) {
      this.particles.spawn({ x: x + s * rrange(4, 14), y, vx: s * rrange(80, 220 + k * 260), vy: -rrange(20, 140 * k + 40), life: rrange(0.15, 0.4), size: rrange(1.5, 3.5), color: i % 2 ? JC.voltHi : JC.arc, grav: 700, additive: true, drag: 3 });
    }
    if (k > 0.6) this.kick(1.5 * k);
  }
  crystalShatter(b) {
    this.kick(3);
    for (let i = 0; i < 26; i++) {
      this.particles.spawn({ x: b.x + rng() * b.w, y: b.y + rng() * b.h, vx: rrange(-260, 260), vy: rrange(-380, -60), life: rrange(0.5, 1.1), size: rrange(3, 8), color: i % 3 ? '#8af3ff' : '#e9fdff', grav: 1200, additive: i % 2 === 0, drag: 0.6, angle: rng() * TAU, va: rrange(-12, 12) });
    }
  }
  explode(x, y) {
    this.kick(3);
    this.particles.burst(x, y, 16, { color: rng() < 0.5 ? JC.voltHi : JC.beamHot, speedMin: 100, speedMax: 420, lifeMin: 0.25, lifeMax: 0.7, sizeMin: 2, sizeMax: 6, additive: true, drag: 1.3 });
    this.chainBolt(x + rrange(-60, 60), y + rrange(-60, 60), x, y, JC.beamHot, 2.5, 0.16);
  }

  // Floating wobble-rise-fade labels (damage-number style) — used for OVERPOWERED.
  spawnLabel(text, x, y, color = '#ffe23a', size = 34) {
    this.labels.push({ text, x, y, vy: -46, life: 1.3, maxLife: 1.3, wob: Math.random() * TAU, size, color });
  }

  // roadmap #5/#10: brief full-freeze (hitstop) + cinematic slow-mo. game.js
  // consumes freezeT/slowmoT each frame (they tick on REAL time, not game time).
  hitstop(t) { this.freezeT = Math.max(this.freezeT, t); }
  slowmo(t, scale) { this.slowmoT = Math.max(this.slowmoT, t); this.slowmoScale = scale; }

  update(dt) {
    this.shake = Math.max(0, this.shake - dt * 36);
    this.flash = Math.max(0, this.flash - dt * 2.4);
    for (let i = this.labels.length - 1; i >= 0; i--) {
      const l = this.labels[i]; l.life -= dt; l.y += l.vy * dt; l.wob += dt * 9;
      if (l.life <= 0) this.labels.splice(i, 1);
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) { this.bolts[i].life -= dt; if (this.bolts[i].life <= 0) this.bolts.splice(i, 1); }
    for (let i = this.scorches.length - 1; i >= 0; i--) { this.scorches[i].life -= dt; if (this.scorches[i].life <= 0) this.scorches.splice(i, 1); }
    this.particles.update(dt);
  }
  offset() {
    if (this.shake <= 0.01) return { x: 0, y: 0 };
    return { x: (rng() * 2 - 1) * this.shake, y: (rng() * 2 - 1) * this.shake };
  }
  kick(a) { this.shake = Math.min(TUNING.shakeCap, this.shake + a); }
  flashScreen(col, amt) { this.flash = Math.max(this.flash, amt); this.flashCol = col; }

  dash(x, y) {
    this.particles.burst(x, y, 10, { color: JC.arc, speedMin: 60, speedMax: 260, lifeMin: 0.15, lifeMax: 0.4, sizeMin: 2, sizeMax: 4, additive: true, drag: 3 });
  }
  beamBurst(x, y, big) {
    this.particles.burst(x, y, big ? 34 : 12, { color: big ? JC.beamHot : JC.beam, speedMin: 80, speedMax: big ? 520 : 260, lifeMin: 0.2, lifeMax: 0.7, sizeMin: 2, sizeMax: big ? 6 : 4, additive: true, drag: 1.6 });
  }
  switchSpark(x, y) {
    this.particles.burst(x, y, 14, { color: JC.switchOn, speedMin: 60, speedMax: 240, lifeMin: 0.25, lifeMax: 0.6, sizeMin: 2, sizeMax: 4, additive: true, drag: 2 });
  }
  trapDetonate(x, y) {
    this.kick(2);
    this.particles.burst(x, y, 18, { color: JC.trap, speedMin: 80, speedMax: 320, grav: 500, lifeMin: 0.3, lifeMax: 0.8, sizeMin: 2, sizeMax: 5, drag: 1 });
  }
  capsule(x, y, big) {
    this.particles.burst(x, y, big ? 22 : 12, { color: big ? JC.capsuleB : JC.capsuleS, speedMin: 60, speedMax: 280, lifeMin: 0.25, lifeMax: 0.7, sizeMin: 2, sizeMax: 5, additive: true, drag: 2 });
  }
  enemyDie(x, y, type) {
    this.kick(1.5);
    this.particles.burst(x, y, 10, { color: JC.beamHot, speedMin: 120, speedMax: 420, lifeMin: 0.1, lifeMax: 0.3, sizeMin: 2, sizeMax: 4, additive: true, drag: 2 });
    this.particles.burst(x, y, 18, { color: (type === 'charger' || type === 'shooter') ? JC.enemy2 : JC.enemy, speedMin: 90, speedMax: 360, grav: 600, lifeMin: 0.3, lifeMax: 0.8, sizeMin: 2, sizeMax: 6, drag: 0.8 });
  }
  hit(x, y) {
    this.kick(TUNING.shakeHit);
    this.flashScreen('#ff3b4e', 0.16);
    this.particles.burst(x, y, 16, { color: JC.trap, speedMin: 80, speedMax: 360, lifeMin: 0.2, lifeMax: 0.6, sizeMin: 2, sizeMax: 5, additive: true, drag: 1.5 });
  }
  death(x, y) {
    this.kick(TUNING.shakeDeath);
    this.flashScreen('#ff3b4e', 0.6);
    this.particles.burst(x, y, 40, { color: JC.voltMid, speedMin: 80, speedMax: 460, grav: 500, lifeMin: 0.4, lifeMax: 1.1, sizeMin: 2, sizeMax: 6, additive: true, drag: 0.9 });
  }
  bossCrack(x, y) {
    this.kick(6);
    this.particles.burst(x, y, 36, { color: '#ffffff', speedMin: 120, speedMax: 520, lifeMin: 0.3, lifeMax: 0.9, sizeMin: 2, sizeMax: 6, additive: true, drag: 1.2 });
  }
  bossDeath(x, y) {
    this.kick(TUNING.shakeCap);
    this.flashScreen('#aef2ff', 0.85);
    for (let k = 0; k < 3; k++) this.particles.burst(x + rrange(-60, 60), y + rrange(-40, 40), 30, { color: k % 2 ? JC.beamHot : JC.voltHi, speedMin: 120, speedMax: 560, lifeMin: 0.4, lifeMax: 1.2, sizeMin: 2, sizeMax: 7, additive: true, drag: 1 });
  }
  win(x, y) { this.flashScreen('#aef2ff', 0.7); this.kick(5); this.particles.burst(x, y, 50, { color: JC.beamHot, speedMin: 120, speedMax: 520, lifeMin: 0.4, lifeMax: 1.1, sizeMin: 2, sizeMax: 6, additive: true, drag: 1.1 }); }
}


// ── audio.js ──────────────────────────────────────────────
// audio.js — fully procedural WebAudio (no asset files). One-shot electric SFX
// for movement + both skills + combat. Lazily created on first gesture.

class Audio2 {
  constructor() { this.ctx = null; this.master = null; this.muted = false; }
  _ensure() {
    if (this.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
      this.ctx = new AC(); this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5; this.master.connect(this.ctx.destination);
    } catch { return false; } return true;
  }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.5; }

  _tone(freq, dur, type = 'square', gain = 0.2, slideTo = null) {
    if (this.muted || !this._ensure()) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  _noise(dur, gain = 0.2, freq = 1200, q = 1) {
    if (this.muted || !this._ensure()) return;
    const t = this.ctx.currentTime, n = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master); src.start(t); src.stop(t + dur);
  }

  jump() { this._tone(420, 0.14, 'square', 0.14, 720); }
  dash() { this._noise(0.16, 0.16, 1800, 0.6); this._tone(300, 0.18, 'sawtooth', 0.12, 1000); }
  beamCharge() { this._tone(180, 0.5, 'sawtooth', 0.08, 520); }
  beamFire(isMax) { if (isMax) { this._noise(0.4, 0.28, 700, 0.5); this._tone(120, 0.5, 'sawtooth', 0.22, 1400); } else { this._tone(820, 0.12, 'square', 0.14, 1300); } }
  radial(isBig) { if (isBig) { this._noise(0.4, 0.24, 500, 0.4); this._tone(90, 0.45, 'sine', 0.2, 260); } else { this._tone(300, 0.18, 'triangle', 0.14, 520); } }
  capsule(big) { this._tone(880, 0.1, 'square', 0.14, 1320); if (big) this._tone(1320, 0.14, 'sine', 0.12, 1760); }
  hit() { this._noise(0.25, 0.26, 600, 0.7); this._tone(200, 0.3, 'sawtooth', 0.16, 80); }
  enemyDie() { this._noise(0.18, 0.16, 900, 0.6); }
  bossHit() { this._noise(0.3, 0.24, 500, 0.5); this._tone(160, 0.3, 'square', 0.16, 320); }
  bossDeath() { const n = [523, 659, 784, 1047]; n.forEach((f, i) => setTimeout(() => this._tone(f, 0.5, 'triangle', 0.2), i * 110)); this._noise(0.6, 0.3, 400, 0.4); }
  death() { this._noise(0.5, 0.3, 400, 0.4); this._tone(220, 0.6, 'sawtooth', 0.22, 36); }
  land(v) { const k = Math.min(1, v / 1400); this._noise(0.08 + k * 0.08, 0.06 + k * 0.14, 260, 0.8); }
  shatter() { this._noise(0.35, 0.22, 2600, 0.7); this._tone(1800, 0.25, 'triangle', 0.08, 2600); }
  fizz() { this._noise(0.12, 0.1, 3200, 2); this._tone(140, 0.12, 'square', 0.06, 90); }
  bossIntro() { this._tone(110, 0.9, 'sawtooth', 0.14, 55); this._noise(0.6, 0.12, 300, 0.5); }
  win() { const n = [659, 784, 988, 1319]; n.forEach((f, i) => setTimeout(() => this._tone(f, 0.45, 'triangle', 0.18), i * 100)); }
}


// ── render.js ──────────────────────────────────────────────
// render.js — Canvas2D. Camera follows the player; the world is drawn in world
// space (scaled to a VIEW_H-tall window → resolution independent).
//
// Smash-hit plan B: LIGHTNING is the art direction. One allocation-free bolt
// primitive (`strokeBolt`) draws every electric thing: the player's arcs that
// snap to nearby walls and enemies, the forked charged beam, the radial ring,
// chain-lightning kills, conductor wires, trap emitters and the extraction gate.
// A storm-city parallax backdrop sits behind it all; bloom adds the glow.


const RC = TUNING.col;
const FONT = "'Russo One','Segoe UI',system-ui,sans-serif";
let _bloomC = null, _bloomCtx = null;

// Bloom (roadmap #8): downsample the frame, blur it, add it back so bright /
// additive areas (arcs, beams, capsules) glow.
const applyBloom = (ctx) => {
  if (!TUNING.bloom) return;
  const cw = ctx.canvas.width, ch = ctx.canvas.height;
  const ow = Math.max(1, Math.round(cw * TUNING.bloomScale)), oh = Math.max(1, Math.round(ch * TUNING.bloomScale));
  try {
    if (!_bloomC) { _bloomC = document.createElement('canvas'); _bloomCtx = _bloomC.getContext('2d'); }
    if (_bloomC.width !== ow || _bloomC.height !== oh) { _bloomC.width = ow; _bloomC.height = oh; }
    _bloomCtx.clearRect(0, 0, ow, oh);
    _bloomCtx.filter = `blur(${TUNING.bloomBlur}px)`;
    _bloomCtx.drawImage(ctx.canvas, 0, 0, ow, oh);
    _bloomCtx.filter = 'none';
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = TUNING.bloomAlpha;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(_bloomC, 0, 0, cw, ch);
    ctx.restore();
  } catch { /* filter/drawImage unsupported → skip bloom */ }
};

// ── The bolt primitive (plan B1) ─────────────────────────────────────────
// A jagged random-walk polyline between two points, enveloped so both ends are
// pinned, stroked twice (wide coloured glow, thin hot core) additively. Seeded,
// so a bolt holds its shape for a frame and re-rolls when the seed changes.
// Scratch buffers → zero allocation per bolt.
const SX = new Float32Array(72), SY = new Float32Array(72);
const BX = new Float32Array(10), BY = new Float32Array(10), BA = new Float32Array(10);
let _bs = 1;
const brnd = () => { _bs = (_bs * 16807) % 2147483647; return _bs / 2147483647; };

const tracePath = (ctx, n) => { ctx.beginPath(); ctx.moveTo(SX[0], SY[0]); for (let i = 1; i <= n; i++) ctx.lineTo(SX[i], SY[i]); };

// o: { amp, w, col, core, alpha, branches, seg }
const strokeBolt = (ctx, x0, y0, x1, y1, seed, o) => {
  _bs = (Math.abs(seed | 0) % 2147483646) + 1;
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const n = clamp((len / (o.seg || 16)) | 0, 3, 70);
  const amp = o.amp ?? len * 0.12;
  let off = 0;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    off = clamp(off + (brnd() - 0.5) * amp * 0.9, -amp, amp);
    const env = Math.sqrt(Math.sin(Math.PI * t));
    SX[i] = x0 + dx * t + nx * off * env; SY[i] = y0 + dy * t + ny * off * env;
  }
  // pick branch roots BEFORE stroking (a branch reuses the scratch buffers)
  const nb = Math.min(o.branches || 0, 10);
  for (let b = 0; b < nb; b++) {
    const i = 1 + ((brnd() * (n - 1)) | 0);
    BX[b] = SX[i]; BY[b] = SY[i];
    BA[b] = Math.atan2(dy, dx) + (brnd() < 0.5 ? -1 : 1) * (0.35 + brnd() * 0.6);
  }
  const a = o.alpha ?? 1;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  tracePath(ctx, n);
  ctx.globalAlpha = a * 0.33; ctx.strokeStyle = o.col; ctx.lineWidth = o.w * (o.w > 5 ? 2.2 : 3.2); ctx.stroke();
  ctx.globalAlpha = a; ctx.strokeStyle = o.core || '#ffffff'; ctx.lineWidth = o.w; ctx.stroke();
  for (let b = 0; b < nb; b++) {
    const bl = len * (0.12 + brnd() * 0.22);
    strokeBolt(ctx, BX[b], BY[b], BX[b] + Math.cos(BA[b]) * bl, BY[b] + Math.sin(BA[b]) * bl, seed * 31 + b * 7 + 3,
      { amp: bl * 0.25, w: Math.max(1, o.w * 0.5), col: o.col, core: o.core, alpha: a * 0.8, branches: 0, seg: 10 });
  }
};

const frameSeed = (time, k) => ((time * 24) | 0) * 7919 + k * 104729;

// view: { scale, camX, camY, w, h } computed by game.js
const drawScene = (ctx, cssW, cssH, st) => {
  const { world, player, skills, juice, view, time, dpr } = st;
  const off = juice.offset();

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawBackdrop(ctx, cssW, cssH, world, view, time);

  ctx.save();
  ctx.translate(off.x, off.y);
  ctx.scale(view.scale, view.scale);
  ctx.translate(-view.camX, -view.camY);

  drawWires(ctx, world, time);
  drawPlatforms(ctx, world, view, time);
  drawBreakables(ctx, world, time);
  drawDoors(ctx, world, time);
  drawTraps(ctx, world, time);
  drawSwitches(ctx, world, time);
  drawCapsules(ctx, world, time);
  drawExit(ctx, world, player, time);
  drawScorches(ctx, juice);
  drawEnemies(ctx, world, time);
  drawBoss(ctx, world, time);
  drawProjectiles(ctx, world);
  drawRadial(ctx, world, time);
  drawBeam(ctx, world, time);
  drawTutorial(ctx, world, time);
  drawPlayer(ctx, player, skills, world, time);
  drawBolts(ctx, juice);
  drawParticles(ctx, juice);
  drawLabels(ctx, juice);

  ctx.restore();

  applyBloom(ctx); // roadmap #8

  // flash overlay (screen space)
  if (juice.flash > 0) {
    ctx.globalAlpha = clamp(juice.flash, 0, 1) * 0.8;
    ctx.fillStyle = juice.flashCol; ctx.fillRect(0, 0, cssW, cssH);
    ctx.globalAlpha = 1;
  }
  // low-Volt / debt vignette: the screen closes in as power runs out
  const vf = player.volt / TUNING.voltMax;
  if (player.alive && vf < 0.25) {
    const k = clamp((0.25 - vf) / 0.25, 0, 1) * (0.55 + 0.25 * Math.sin(time * (vf < 0 ? 14 : 6)));
    const g = ctx.createRadialGradient(cssW / 2, cssH / 2, Math.min(cssW, cssH) * 0.35, cssW / 2, cssH / 2, Math.max(cssW, cssH) * 0.75);
    g.addColorStop(0, 'rgba(255,40,70,0)'); g.addColorStop(1, `rgba(255,40,70,${0.45 * k})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, cssW, cssH);
  }
};

// ── Backdrop: a storm city in three parallax layers (plan B6) ────────────────
let _bd = null, _bdLevel = -1;
const buildBackdrop = (world) => {
  let s = 4242 + (world.level?.id || 0) * 97;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const towers = [], cables = [];
  for (let x = -200; x < world.w * 0.3 + 1600; x += 60 + r() * 90) towers.push({ x, w: 40 + r() * 70, h: 0.25 + r() * 0.5, lit: r(), ant: r() < 0.35 });
  for (let x = -400; x < world.w * 0.6 + 1600; x += 380 + r() * 260) cables.push({ x, span: 300 + r() * 220, sag: 40 + r() * 50, y: 0.18 + r() * 0.22 });
  return { towers, cables };
};
const drawBackdrop = (ctx, W, H, world, view, time) => {
  if (_bdLevel !== world.level?.id) { _bdLevel = world.level?.id; _bd = buildBackdrop(world); }
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0b1230'); g.addColorStop(0.55, RC.bg1); g.addColorStop(1, RC.bg0);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const sc = view.scale;
  // far: sheet lightning inside the cloud deck every few seconds
  const ph = time % 5.3;
  if (ph < 0.22) {
    const k = ph < 0.06 ? 1 : 1 - (ph - 0.06) / 0.16;
    const lx = ((Math.floor(time / 5.3) * 0.618) % 1) * W;
    const fg = ctx.createRadialGradient(lx, H * 0.12, 0, lx, H * 0.12, W * 0.55);
    fg.addColorStop(0, `rgba(150,200,255,${0.22 * k})`); fg.addColorStop(1, 'rgba(150,200,255,0)');
    ctx.fillStyle = fg; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    strokeBolt(ctx, lx, -10, lx + W * 0.08, H * 0.42, Math.floor(time / 5.3) * 13 + 1, { amp: 60, w: 1.6, col: '#7fb8ff', core: '#e8f4ff', alpha: 0.55 * k, branches: 3, seg: 22 });
    ctx.restore();
  }
  // mid: circuit towers (parallax 0.25)
  const px = view.camX * 0.25 * sc;
  ctx.fillStyle = '#0c1634';
  for (const t of _bd.towers) {
    const x = t.x * sc - px; if (x > W || x + t.w * sc < 0) continue;
    const h = H * t.h, y = H - h;
    ctx.fillRect(x, y, t.w * sc, h);
    if (t.ant) ctx.fillRect(x + t.w * sc * 0.45, y - 30 * sc, 3, 30 * sc);
  }
  ctx.fillStyle = 'rgba(127,216,255,0.18)';
  for (const t of _bd.towers) {
    const x = t.x * sc - px; if (x > W || x + t.w * sc < 0) continue;
    const y = H - H * t.h;
    for (let wy = y + 12; wy < H - 10; wy += 22) if (((wy * 13 + t.lit * 97) | 0) % 5 === 0) ctx.fillRect(x + 6, wy, t.w * sc - 12, 2);
    if (t.ant && Math.sin(time * 3 + t.lit * 9) > 0.6) { ctx.fillStyle = 'rgba(255,90,110,0.8)'; ctx.fillRect(x + t.w * sc * 0.45 - 1, y - 32 * sc, 5, 5); ctx.fillStyle = 'rgba(127,216,255,0.18)'; }
  }
  // near: sagging power cables with a spark running along them (parallax 0.6)
  const nx = view.camX * 0.6 * sc;
  ctx.strokeStyle = 'rgba(40,64,120,0.9)'; ctx.lineWidth = Math.max(1.5, 2.5 * sc);
  for (const c of _bd.cables) {
    const x0 = c.x * sc - nx, x1 = x0 + c.span * sc, y = H * c.y;
    if (x0 > W || x1 < 0) continue;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.quadraticCurveTo((x0 + x1) / 2, y + c.sag * sc * 2, x1, y); ctx.stroke();
    const u = ((time * 0.35 + c.y * 7) % 1);
    const sx = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * ((x0 + x1) / 2) + u * u * x1;
    const sy = (1 - u) * (1 - u) * y + 2 * (1 - u) * u * (y + c.sag * sc * 2) + u * u * y;
    ctx.fillStyle = 'rgba(255,226,58,0.85)'; ctx.fillRect(sx - 2, sy - 2, 4, 4);
  }
};

// ── Platforms: dark silicon with a neon rim and etched circuit traces ────────
const _traces = new WeakMap();
const tracesFor = (p) => {
  let t = _traces.get(p);
  if (t) return t;
  t = [];
  let s = ((p._x0 ?? p.x) * 73856093 ^ (p._y0 ?? p.y) * 19349663) >>> 0 || 7;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  if (p.w >= 60 && p.h >= 40) {
    const n = Math.min(10, ((p.w * p.h) / 14000) | 0) + 1;
    for (let i = 0; i < n; i++) {
      const x = 10 + r() * (p.w - 20), y = 14 + r() * Math.max(1, p.h - 24);
      const run = 30 + r() * 120, down = r() < 0.5 ? 1 : -1;
      t.push(x, y, Math.min(p.w - 8, x + run), y, Math.min(p.w - 8, x + run + 14), clamp(y + down * 14, 8, p.h - 6));
    }
  }
  _traces.set(p, t);
  return t;
};
const drawPlatforms = (ctx, world, view, time) => {
  const vx0 = view.camX - 40, vx1 = view.camX + view.w + 40, vy0 = view.camY - 40, vy1 = view.camY + view.h + 40;
  for (const p of world.platforms) {
    if (p.x > vx1 || p.x + p.w < vx0 || p.y > vy1 || p.y + p.h < vy0) continue;
    const thin = p.h <= 26;
    ctx.fillStyle = thin ? RC.platform : RC.ground;
    ctx.fillRect(p.x, p.y, p.w, p.h);
    if (!thin) { ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(p.x, p.y + Math.min(p.h * 0.45, 60), p.w, p.h - Math.min(p.h * 0.45, 60)); }
    // circuit traces
    const tr = tracesFor(p);
    if (tr.length) {
      ctx.strokeStyle = 'rgba(90,150,255,0.22)'; ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 0; i < tr.length; i += 6) { ctx.moveTo(p.x + tr[i], p.y + tr[i + 1]); ctx.lineTo(p.x + tr[i + 2], p.y + tr[i + 3]); ctx.lineTo(p.x + tr[i + 4], p.y + tr[i + 5]); }
      ctx.stroke();
      ctx.fillStyle = 'rgba(127,216,255,0.45)';
      for (let i = 0; i < tr.length; i += 6) { const pulse = 0.5 + 0.5 * Math.sin(time * 2 + i); ctx.globalAlpha = 0.3 + pulse * 0.6; ctx.fillRect(p.x + tr[i + 4] - 2, p.y + tr[i + 5] - 2, 4, 4); }
      ctx.globalAlpha = 1;
    }
    // neon rim: bright top edge + soft walls
    const edge = p.move ? (p.power && !world.powered[p.power] ? RC.switchOff : RC.voltHi) : (thin ? RC.platformEdge : RC.groundEdge);
    ctx.fillStyle = edge; ctx.fillRect(p.x, p.y, p.w, 3);
    ctx.globalAlpha = 0.35; ctx.fillRect(p.x, p.y + 3, p.w, 3); ctx.globalAlpha = 1;
    if (p.wall || !thin) { ctx.fillStyle = edge; ctx.globalAlpha = p.wall ? 0.55 : 0.25; ctx.fillRect(p.x, p.y, 2, p.h); ctx.fillRect(p.x + p.w - 2, p.y, 2, p.h); ctx.globalAlpha = 1; }
    if (p.move) { // mover: emitter pods under the slab
      ctx.fillStyle = p.power && !world.powered[p.power] ? 'rgba(91,107,134,0.6)' : `rgba(255,226,58,${0.45 + 0.35 * Math.sin(time * 9)})`;
      ctx.fillRect(p.x + 8, p.y + p.h, 14, 4); ctx.fillRect(p.x + p.w - 22, p.y + p.h, 14, 4);
    }
  }
  // OP-gate blockers: translucent, dashed — hints "an overpowered dash phases through"
  for (const b of world.blockers) {
    ctx.fillStyle = 'rgba(120,150,220,0.18)'; ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = 'rgba(150,180,255,0.5)'; ctx.lineWidth = 2; ctx.setLineDash([8, 8]);
    ctx.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2); ctx.setLineDash([]);
  }
};

// ── Doors: violet forcefields that dissolve upward when opened ───────────────
const drawDoors = (ctx, world, time) => {
  for (const d of world.doors) {
    if (d.open) { d._openAt ??= time; }
    const k = d.open ? clamp(1 - (time - d._openAt) / 0.45, 0, 1) : 1;
    if (k <= 0) continue;
    const h = d.h * k;
    ctx.save();
    ctx.fillStyle = 'rgba(154,107,255,0.22)'; ctx.fillRect(d.x, d.y, d.w, h);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(190,150,255,0.55)';
    for (let y = (time * 60) % 10; y < h; y += 10) ctx.fillRect(d.x + 2, d.y + y, d.w - 4, 2);
    ctx.fillStyle = RC.doorEdge; ctx.fillRect(d.x - 2, d.y - 4, d.w + 4, 5); ctx.fillRect(d.x - 2, d.y + d.h - 1, d.w + 4, 5);
    ctx.restore();
  }
};

// ── Breakables: energy crystals that crack, then shatter (plan B6) ───────────
const drawBreakables = (ctx, world, time) => {
  for (const b of world.breakables) {
    if (!b.alive) continue;
    const frac = 1 - b.hp / b.maxHp;
    const cx = b.x + b.w / 2, top = b.y, bot = b.y + b.h;
    ctx.save();
    // faceted prism silhouette
    ctx.beginPath();
    ctx.moveTo(cx, top - 6); ctx.lineTo(b.x + b.w + 3, top + b.h * 0.18); ctx.lineTo(b.x + b.w, bot); ctx.lineTo(b.x, bot); ctx.lineTo(b.x - 3, top + b.h * 0.18); ctx.closePath();
    const g = ctx.createLinearGradient(b.x, top, b.x + b.w, bot);
    g.addColorStop(0, b.hitFlash > 0 ? '#ffffff' : '#1d6f9a'); g.addColorStop(0.5, b.hitFlash > 0 ? '#e9fdff' : '#0f3f66'); g.addColorStop(1, '#0a2444');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = '#8af3ff'; ctx.lineWidth = 2; ctx.stroke();
    // facet lines + inner glow that pulses faster as it nears breaking
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(138,243,255,0.35)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(cx, top - 6); ctx.lineTo(cx - b.w * 0.15, bot); ctx.moveTo(b.x - 3, top + b.h * 0.18); ctx.lineTo(cx + b.w * 0.2, top + b.h * 0.55); ctx.stroke();
    ctx.fillStyle = `rgba(138,243,255,${0.15 + 0.2 * (0.5 + 0.5 * Math.sin(time * (3 + frac * 14)))})`;
    ctx.fillRect(b.x + 3, top + b.h * 0.25, b.w - 6, b.h * 0.6);
    // cracks grow with damage
    if (frac > 0.02) {
      ctx.strokeStyle = `rgba(255,255,255,${0.4 + frac * 0.6})`; ctx.lineWidth = 1 + frac * 2;
      ctx.beginPath();
      ctx.moveTo(cx, top + b.h * 0.15); ctx.lineTo(cx - b.w * 0.3, top + b.h * (0.3 + frac * 0.4));
      ctx.moveTo(cx, top + b.h * 0.15); ctx.lineTo(cx + b.w * 0.35, top + b.h * (0.35 + frac * 0.5));
      if (frac > 0.5) { ctx.moveTo(b.x, bot - b.h * 0.2); ctx.lineTo(cx, bot - b.h * 0.45); }
      ctx.stroke();
    }
    ctx.restore();
  }
};

// ── Traps: arc-emitter strips with a visible charge-up before arming ─────────
const drawTraps = (ctx, world, time) => {
  for (const t of world.traps) {
    ctx.fillStyle = '#1a1020'; ctx.fillRect(t.x, t.y + t.h * 0.35, t.w, t.h * 0.65);
    const pods = Math.max(2, Math.round(t.w / 40));
    let warn = false;
    if (t.period > 0) { const ph = ((world.time + t.phase) % t.period) / t.period; warn = !t.armed && ph > 0.82; }
    for (let i = 0; i <= pods; i++) {
      const x = t.x + (t.w * i) / pods;
      ctx.fillStyle = t.armed ? RC.trapArmed : (warn && Math.sin(time * 40) > 0 ? RC.trap : '#4a3040');
      ctx.fillRect(x - 3, t.y, 6, t.h * 0.5);
    }
    if (t.armed || warn) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < pods; i++) {
        const xa = t.x + (t.w * i) / pods, xb = t.x + (t.w * (i + 1)) / pods;
        strokeBolt(ctx, xa, t.y + 2, xb, t.y + 2, frameSeed(time, i + t.x), { amp: t.armed ? 9 : 3, w: t.armed ? 2 : 1, col: RC.trap, core: t.armed ? '#ffd0c0' : '#ff8a7a', alpha: t.armed ? 0.95 : 0.45, seg: 8 });
      }
      ctx.restore();
    }
  }
};

// ── Switches = conductor nodes, wired to what they power (plan D2) ───────────
const switchTarget = (world, s) => {
  if (s.door) { const d = world.doors.find((q) => q.id === s.door); if (d) return { x: d.x + d.w / 2, y: d.y + d.h / 2 }; }
  if (s.power) { const p = world.platforms.find((q) => q.power === s.power); if (p) return { x: p.x + p.w / 2, y: p.y + p.h / 2 }; }
  return null;
};
const drawWires = (ctx, world, time) => {
  ctx.save();
  for (const s of world.switches) {
    const t = switchTarget(world, s); if (!t) continue;
    if (!s.on) { // dormant conduit: a faint dashed line shows cause → effect
      ctx.strokeStyle = 'rgba(91,107,134,0.35)'; ctx.lineWidth = 2; ctx.setLineDash([6, 8]);
      ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(t.x, t.y); ctx.stroke(); ctx.setLineDash([]);
    } else {
      ctx.globalCompositeOperation = 'lighter';
      const fresh = clamp(1 - (time - (s._seenAt ??= time)) / 0.6, 0, 1);
      strokeBolt(ctx, s.x, s.y, t.x, t.y, frameSeed(time, s.x | 0), { amp: 10 + fresh * 22, w: 1.5 + fresh * 2.5, col: RC.switchOn, core: '#d8fff0', alpha: 0.35 + fresh * 0.6, seg: 18 });
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  ctx.restore();
};
const drawSwitches = (ctx, world, time) => {
  for (const s of world.switches) {
    ctx.save(); ctx.translate(s.x, s.y);
    // hex socket
    ctx.fillStyle = '#0d1530'; ctx.strokeStyle = s.on ? RC.switchOn : RC.switchOff; ctx.lineWidth = 2.5;
    ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; const px = Math.cos(a) * 17, py = Math.sin(a) * 17; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    if (s.on) {
      ctx.fillStyle = 'rgba(86,224,160,0.35)'; ctx.beginPath(); ctx.arc(0, 0, 24 + Math.sin(time * 6) * 3, 0, TAU); ctx.fill();
      ctx.fillStyle = RC.switchOn;
      for (let k = 0; k < 3; k++) { const a = time * 4 + (k * TAU) / 3; ctx.fillRect(Math.cos(a) * 22 - 2, Math.sin(a) * 22 - 2, 4, 4); }
    } else { // "hit me" pulse
      const pr = (time * 0.9) % 1;
      ctx.strokeStyle = `rgba(127,216,255,${0.5 * (1 - pr)})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 14 + pr * 22, 0, TAU); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = s.on ? RC.switchOn : '#7d8ca8';
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.fill();
    ctx.restore();
  }
};

const drawCapsules = (ctx, world, time) => {
  for (const c of world.capsules) {
    if (c.taken) continue;
    const cx = c.x, cy = c.y + (c.pulled ? 0 : Math.sin(c.bob * 2.5) * 5);
    const col = c.big ? RC.capsuleB : RC.capsuleS;
    ctx.save(); ctx.translate(cx, cy);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = col; ctx.globalAlpha = 0.3 + 0.1 * Math.sin(time * 5 + c.bob);
    ctx.beginPath(); ctx.arc(0, 0, c.w, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    // spinning crystal cell
    const r = c.w * 0.55, sq = Math.cos(time * 3 + c.bob);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * sq, 0); ctx.lineTo(0, r); ctx.lineTo(-r * sq, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = 0.8; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.85;
    ctx.fillRect(-1.5, -r * 0.45, 3, r * 0.9); ctx.fillRect(-r * 0.45 * Math.abs(sq), -1.5, r * 0.9 * Math.abs(sq), 3);
    ctx.globalAlpha = 1; ctx.restore();
  }
};

// ── Extraction gate: twin pylons with a bolt that intensifies as you near ────
const drawExit = (ctx, world, player, time) => {
  const e = world.exit; if (!e) return;
  const d = Math.hypot(player.cx - (e.x + e.w / 2), player.cy - (e.y + e.h / 2));
  const near = clamp(1 - d / 600, 0, 1);
  const lx = e.x - 4, rx = e.x + e.w + 4;
  ctx.save();
  ctx.fillStyle = '#16244c'; ctx.strokeStyle = RC.arc; ctx.lineWidth = 2;
  for (const x of [lx - 8, rx]) { ctx.fillRect(x, e.y, 8, e.h); ctx.strokeRect(x, e.y, 8, e.h); }
  ctx.fillStyle = RC.voltHi; ctx.fillRect(lx - 12, e.y - 6, 16, 6); ctx.fillRect(rx - 4, e.y - 6, 16, 6);
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(lx, 0, rx, 0);
  g.addColorStop(0, 'rgba(127,216,255,0)'); g.addColorStop(0.5, `rgba(127,216,255,${0.12 + near * 0.25})`); g.addColorStop(1, 'rgba(127,216,255,0)');
  ctx.fillStyle = g; ctx.fillRect(lx, e.y, rx - lx, e.h);
  const n = 2 + Math.round(near * 3);
  for (let i = 0; i < n; i++) {
    const y = e.y + 12 + ((e.h - 24) * (i + 0.5)) / n + Math.sin(time * 3 + i) * 6;
    strokeBolt(ctx, lx, y, rx, y, frameSeed(time, i + 50), { amp: 8 + near * 8, w: 1.5 + near * 1.5, col: RC.arc, core: '#ffffff', alpha: 0.5 + near * 0.5, seg: 8 });
  }
  // chevrons pointing in
  ctx.fillStyle = `rgba(255,226,58,${0.4 + 0.4 * Math.sin(time * 6)})`;
  ctx.font = `20px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('▲', e.x + e.w / 2, e.y - 14);
  ctx.restore();
};

const drawScorches = (ctx, juice) => {
  if (!juice.scorches.length) return;
  ctx.save();
  for (const s of juice.scorches) {
    const a = clamp(s.life / s.maxLife, 0, 1);
    const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r);
    g.addColorStop(0, `rgba(255,240,200,${0.7 * a * a})`); g.addColorStop(0.4, `rgba(255,140,60,${0.35 * a})`); g.addColorStop(1, 'rgba(40,20,10,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill();
  }
  ctx.restore();
};

const drawEnemies = (ctx, world, time) => {
  for (const e of world.enemies) {
    if (!e.alive) continue;
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
    ctx.save(); ctx.translate(cx, cy);
    const flash = e.hitFlash > 0;
    ctx.fillStyle = flash ? '#ffffff' : (e.type === 'tank' ? RC.boss : (e.type === 'shooter' ? RC.enemy2 : (e.type === 'shielded' ? '#6a86c8' : RC.enemy)));
    ctx.strokeStyle = RC.enemyEdge; ctx.lineWidth = 2;
    if (e.type === 'float' || e.type === 'shielded') {
      ctx.beginPath(); ctx.moveTo(0, -e.h / 2); ctx.lineTo(e.w / 2, e.h / 2); ctx.lineTo(-e.w / 2, e.h / 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffe0e8'; ctx.fillRect(-5, e.h * 0.05, 10, 4); // visor slit
    } else if (e.type === 'shooter') {
      const r = e.w / 2;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + Math.PI / 8; const px = Math.cos(a) * r, py = Math.sin(a) * r; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // charging core: brightens before each shot (telegraph, plan B8)
      const charge = clamp(1 - (e.shootT || 0) / TUNING.shooterFireInterval, 0, 1);
      ctx.fillStyle = flash ? '#ffffff' : RC.bossCore;
      ctx.beginPath(); ctx.arc(0, 0, e.w * (0.14 + charge * 0.1), 0, TAU); ctx.fill();
      if (charge > 0.75) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,120,140,${(charge - 0.75) * 3})`; ctx.beginPath(); ctx.arc(0, 0, e.w * 0.45, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
    } else if (e.type === 'relay') {
      const r = e.w / 2;
      ctx.fillStyle = flash ? '#ffffff' : '#27406e';
      ctx.beginPath();
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + Math.PI / 6; const px = Math.cos(a) * r, py = Math.sin(a) * r; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#7fd8ff'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = '#7fd8ff'; ctx.globalAlpha = 0.4 + 0.4 * Math.sin(time * 6 + e.phase);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.45, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    } else if (e.type === 'charger') {
      const d = e.dir || 1, r = e.w / 2;
      ctx.fillStyle = flash ? '#ffffff' : RC.enemy2;
      ctx.beginPath(); ctx.moveTo(d * r, 0); ctx.lineTo(-d * r, -e.h / 2); ctx.lineTo(-d * r * 0.4, 0); ctx.lineTo(-d * r, e.h / 2); ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else {
      ctx.fillRect(-e.w / 2, -e.h / 2, e.w, e.h); ctx.strokeRect(-e.w / 2, -e.h / 2, e.w, e.h);
      ctx.fillStyle = '#ffe0e8'; ctx.fillRect((e.dir || 1) * e.w * 0.12 - 6, -e.h * 0.2, 12, 5); // visor
      if (e.type === 'tank') { ctx.fillStyle = RC.bossCore; ctx.beginPath(); ctx.arc(0, 0, e.w * 0.18, 0, TAU); ctx.fill(); }
    }
    if (e.shield) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(120,200,255,0.9)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, e.w * 0.85, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 0.18; ctx.fillStyle = '#7fd8ff';
      ctx.beginPath(); ctx.arc(0, 0, e.w * 0.85, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
    if (e.maxHp > 40 && e.hp < e.maxHp) {
      const w = e.w, frac = e.hp / e.maxHp;
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(e.x, e.y - 10, w, 5);
      ctx.fillStyle = RC.trap; ctx.fillRect(e.x, e.y - 10, w * frac, 5);
    }
  }
};

const drawBoss = (ctx, world, time) => {
  const b = world.boss; if (!b || !b.alive) return;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  if (b.state === 'wind' && b.diveY != null) {
    ctx.save();
    ctx.globalAlpha = 0.18 + 0.22 * Math.abs(Math.sin(time * 22));
    ctx.fillStyle = RC.trap;
    ctx.fillRect(0, b.diveY, world.w, b.h);
    ctx.globalAlpha = 0.9; ctx.strokeStyle = '#ff5c7a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, b.diveY); ctx.lineTo(world.w, b.diveY);
    ctx.moveTo(0, b.diveY + b.h); ctx.lineTo(world.w, b.diveY + b.h); ctx.stroke();
    ctx.restore();
  }
  if (b.shielded) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const e of world.enemies) {
      if (e.type !== 'relay' || !e.alive) continue;
      strokeBolt(ctx, cx, cy, e.x + e.w / 2, e.y + e.h / 2, frameSeed(time, e.x | 0), { amp: 18, w: 2, col: '#7fd8ff', core: '#e0f6ff', alpha: 0.6, seg: 20 });
    }
    const pr = 0.5 + 0.5 * Math.sin(time * 5);
    ctx.strokeStyle = '#7fd8ff'; ctx.lineWidth = 4; ctx.globalAlpha = 0.7;
    ctx.beginPath(); ctx.arc(cx, cy, b.w * 0.85 + pr * 6, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 0.12; ctx.fillStyle = '#7fd8ff';
    ctx.beginPath(); ctx.arc(cx, cy, b.w * 0.85, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // anger: each armor crack shifts the hull toward red (plan D3)
  const anger = 1 - b.armor / b.maxArmor;
  ctx.save(); ctx.translate(cx, cy);
  ctx.fillStyle = b.hitFlash > 0.5 ? '#ffffff' : mixc(RC.boss, '#5a1830', anger);
  ctx.strokeStyle = mixc(RC.bossEdge, '#ff5c7a', anger); ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -b.h / 2); ctx.lineTo(b.w / 2, -b.h * 0.1); ctx.lineTo(b.w * 0.35, b.h / 2);
  ctx.lineTo(-b.w * 0.35, b.h / 2); ctx.lineTo(-b.w / 2, -b.h * 0.1); ctx.closePath();
  ctx.fill(); ctx.stroke();
  // armor plates (one per remaining armor point) bolted along the hull
  ctx.fillStyle = mixc('#3f5aa8', '#a83a5a', anger);
  for (let i = 0; i < b.armor; i++) { const ax = -b.w * 0.3 + (i + 0.5) * (b.w * 0.6 / b.maxArmor); ctx.fillRect(ax - 9, -b.h * 0.32, 18, 10); }
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = RC.bossCore; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(time * (5 + anger * 10));
  ctx.beginPath(); ctx.arc(0, 0, b.w * 0.12, 0, TAU); ctx.fill();
  if (anger > 0) for (let i = 0; i < 1 + anger * 4; i++) {
    const a = rng() * TAU;
    strokeBolt(ctx, 0, 0, Math.cos(a) * b.w * 0.5, Math.sin(a) * b.h * 0.5, frameSeed(time, i + 900), { amp: 10, w: 1.5, col: '#ff5c7a', core: '#ffd0da', alpha: 0.6, seg: 10 });
  }
  if (b.telegraph > 0) {
    const tw = 1 - b.telegraph / TUNING.bossTelegraph;
    ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(time * 30));
    ctx.fillStyle = '#fff0a0';
    ctx.beginPath(); ctx.arc(0, b.h * 0.4, b.w * (0.14 + tw * 0.22), 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.5; ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, b.w * 0.5 * (1 - tw) + 6, 0, TAU); ctx.stroke();
  }
  ctx.restore();
};

const drawProjectiles = (ctx, world) => {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const p of world.projectiles) {
    const col = p.from === 'player' ? RC.beam : RC.trap;
    ctx.fillStyle = col; ctx.globalAlpha = 0.18;
    ctx.beginPath(); ctx.arc(p.x - p.vx * 0.03, p.y - p.vy * 0.03, p.r * 1.4, 0, TAU); ctx.fill(); // motion trail
    ctx.globalAlpha = 0.45;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 1.8, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = p.from === 'player' ? '#ffffff' : '#ffd0d0';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.7, 0, TAU); ctx.fill();
  }
  ctx.restore();
};

// ── Beam: a forked bolt, not a slab (plan B3) ───────────────────────────────
const drawBeam = (ctx, world, time) => {
  const b = world.beamBlast; if (!b) return;
  const a = clamp(b.life / b.maxLife, 0, 1);
  const x1 = b.x0 + b.dir * b.len, yC = b.yC;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  // the damage band as a faint ionised sheath that fades to its edges (keeps
  // the hit area readable without drawing a hard box)
  const sg = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
  const sa = a * (b.max ? 0.2 : 0.12);
  sg.addColorStop(0, 'rgba(159,232,255,0)'); sg.addColorStop(0.5, `rgba(159,232,255,${sa})`); sg.addColorStop(1, 'rgba(159,232,255,0)');
  ctx.fillStyle = sg; ctx.fillRect(b.x, b.y, b.w, b.h);
  // max shot: a brief white flash along the core, then decay
  if (b.max && b.life > b.maxLife - 0.06) {
    const fg = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
    fg.addColorStop(0, 'rgba(255,255,255,0)'); fg.addColorStop(0.5, 'rgba(255,255,255,0.5)'); fg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = fg; ctx.fillRect(b.x, b.y, b.w, b.h);
  }
  const f = b.frac ?? 1, seed = frameSeed(time, 77);
  const w = b.max ? 9 : 2.5 + f * 5;
  strokeBolt(ctx, b.x0, yC, x1, yC, seed, { amp: 8 + f * 14, w, col: b.max ? RC.beamMax : RC.beam, core: '#ffffff', alpha: a, branches: b.max ? 7 : 2 + ((f * 4) | 0), seg: 26 });
  // max: a fan of thinner bolts filling the band, converging on the muzzle
  if (b.max) for (const k of [-0.3, 0.3, -0.15, 0.15]) {
    strokeBolt(ctx, b.x0, yC, x1, yC + b.h * k, seed + ((k * 100) | 0), { amp: 10, w: 2.2, col: RC.beam, core: '#e8fbff', alpha: a * 0.7, branches: 1, seg: 30 });
  }
  // muzzle + impact glows
  for (const [x, r] of [[b.x0, 18 + f * 22], [x1, 14 + f * 30]]) {
    const g = ctx.createRadialGradient(x, yC, 0, x, yC, r * (b.max ? 2.2 : 1));
    g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(159,232,255,0)');
    ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, yC, r * (b.max ? 2.2 : 1), 0, TAU); ctx.fill();
  }
  ctx.restore();
};

// ── Radial: a jagged ring with spokes to everything it touched (plan B4) ─────
const drawRadial = (ctx, world, time) => {
  const r = world.radial; if (!r || r.r < 2) return;
  const a = clamp(r.life / r.maxLife, 0, 1);
  const col = r.big ? RC.radial : RC.beam;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = a * 0.12; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, TAU); ctx.fill();
  const n = r.big ? 22 : 14, seed = frameSeed(time, 333);
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU;
    strokeBolt(ctx, r.x + Math.cos(a0) * r.r, r.y + Math.sin(a0) * r.r, r.x + Math.cos(a1) * r.r, r.y + Math.sin(a1) * r.r, seed + i, { amp: 6 + r.r * 0.02, w: r.big ? 3 : 2, col, core: '#f3ecff', alpha: a, seg: 10 });
  }
  let k = 0;
  for (const o of r.hit) {
    if (k++ > 8) break;
    strokeBolt(ctx, r.x, r.y, o.x + (o.w || 0) / 2, o.y + (o.h || 0) / 2, seed + 50 + k, { amp: 14, w: 2, col, core: '#ffffff', alpha: a * 0.9, branches: 1, seg: 16 });
  }
  ctx.restore();
};

// ── Player: the Volt core whose lightning reaches for the world (plan B2) ────
const ARC = { t: -1, n: 0, x: new Float32Array(6), y: new Float32Array(6), kind: new Uint8Array(6) };
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.707, 0.707], [-0.707, 0.707], [0.707, -0.707], [-0.707, -0.707]];
const refreshArcs = (p, world, time) => {
  ARC.n = 0; ARC.t = time;
  const reach = TUNING.arcSurfaceBase + TUNING.arcSurfaceVolt * clamp(p.voltFrac, 0, 1.5);
  const solids = world.solids();
  // nearest surface hit per probe direction; keep the 3 closest (rotating start for variety)
  const start = (rng() * 8) | 0;
  for (let j = 0; j < 8 && ARC.n < 3; j++) {
    const [dx, dy] = DIRS[(start + j) % 8];
    let best = reach;
    for (const s of solids) { const t = rayRect(p.cx, p.cy, dx, dy, s, reach); if (t < best) best = t; }
    if (best < reach && best > p.w * 0.45) { ARC.x[ARC.n] = p.cx + dx * best; ARC.y[ARC.n] = p.cy + dy * best; ARC.kind[ARC.n++] = 0; }
  }
  for (const e of world.enemies) {
    if (!e.alive || ARC.n >= 6) continue;
    const ex = e.x + e.w / 2, ey = e.y + e.h / 2;
    if (Math.hypot(ex - p.cx, ey - p.cy) < TUNING.arcEnemyR) { ARC.x[ARC.n] = ex; ARC.y[ARC.n] = ey; ARC.kind[ARC.n++] = 1; }
  }
};

const drawPlayer = (ctx, p, skills, world, time) => {
  if (!p.alive) return;
  const vf = p.voltFrac;
  const cf = skills && skills.beamActive ? clamp(skills.beamCharge / TUNING.beamMaxHold, 0, 1) : 0;
  const full = cf >= 0.99;
  let cx = p.cx, cy = p.cy;
  if (full) { cx += (rng() - 0.5) * 3; cy += (rng() - 0.5) * 3; } // full-charge tremble (player only)
  const baseR = p.w * 0.46 * (0.6 + 0.4 * vf) * (1 - cf * 0.15);
  const col = p.over ? '#fff6c0' : (vf > 0.5 ? mix(RC.voltMid, RC.voltHi, (vf - 0.5) * 2) : mix(RC.voltLo, RC.voltMid, vf * 2));
  const blink = p.invuln > 0 && p.invuln < 5 && Math.floor(time * 20) % 2 === 0;

  if (p.over) {
    const hb = 0.5 + 0.5 * Math.sin(time * 42);
    ctx.save(); ctx.translate(cx, cy); ctx.globalCompositeOperation = 'lighter';
    // a tight aura (the old screen-wide glow softened the whole frame through bloom)
    ctx.fillStyle = '#fff2a0'; ctx.globalAlpha = 0.16 + 0.2 * hb;
    ctx.beginPath(); ctx.arc(0, 0, baseR * (2.6 + hb * 0.6), 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffe23a'; ctx.lineWidth = 2 + hb * 3; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.arc(0, 0, baseR * 2.3, 0, TAU); ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + time * 3, len = baseR * (3 + ((i * 37) % 5) * 0.5);
      strokeBolt(ctx, 0, 0, Math.cos(a) * len, Math.sin(a) * len, frameSeed(time, i + 600), { amp: 9, w: 1.5, col: '#ffe23a', core: '#ffffff', alpha: 0.75, seg: 8 });
    }
    ctx.restore();
  }

  // dash trail: afterimages + a lightning streak through them
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const t of p.trail) { ctx.globalAlpha = clamp(t.a, 0, 1) * 0.45; ctx.fillStyle = RC.arc; ctx.beginPath(); ctx.arc(t.x, t.y, baseR * 0.8, 0, TAU); ctx.fill(); }
  if (p.trail.length > 2) { const t0 = p.trail[0]; strokeBolt(ctx, t0.x, t0.y, cx, cy, frameSeed(time, 5), { amp: 10, w: 2.5, col: RC.arc, core: '#ffffff', alpha: clamp(t0.a, 0, 1), seg: 12 }); }
  ctx.globalAlpha = 1; ctx.restore();

  if (blink) return;

  // lightning that spans out to nearby walls / enemies
  if (time - ARC.t > TUNING.arcRefresh || time < ARC.t) refreshArcs(p, world, time);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < ARC.n; i++) {
    const enemy = ARC.kind[i] === 1;
    if (!enemy && rng() > 0.55 + vf * 0.4) continue; // flicker: arcs come and go
    strokeBolt(ctx, cx, cy, ARC.x[i], ARC.y[i], frameSeed(time, i + 10), {
      amp: 14, w: enemy ? 1.8 : 1.2 + vf, col: enemy ? '#ff8aa2' : RC.arc, core: enemy ? '#ffe0e8' : '#ffffff', alpha: (enemy ? 0.7 : 0.45 + vf * 0.45) * (1 - cf * 0.7), branches: enemy ? 0 : 1, seg: 12
    });
    if (!enemy) { ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.7; ctx.fillRect(ARC.x[i] - 2, ARC.y[i] - 2, 4, 4); }
  }
  ctx.restore();

  ctx.save(); ctx.translate(cx, cy);
  // squash on landing, stretch with vertical speed
  const st = clamp(Math.abs(p.vy) / 2000, 0, 0.18) * (p.onGround ? 0 : 1);
  const sq = p.squash || 0;
  ctx.scale(1 + sq * 0.35 - st * 0.5, 1 - sq * 0.3 + st);
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = col; ctx.globalAlpha = 0.22 + 0.22 * vf + cf * 0.2;
  ctx.beginPath(); ctx.arc(0, 0, baseR * (2.0 + vf), 0, TAU); ctx.fill();
  // core arcs — pulled inward while charging
  const arcs = 4 + Math.round(vf * 6) + Math.round(cf * 6);
  for (let i = 0; i < arcs; i++) {
    const a = (i / arcs) * TAU + time * 2;
    const len = baseR * (1.6 + vf * 2.0) * (1 - cf * 0.55) * (0.7 + ((i * 53) % 7) / 10);
    strokeBolt(ctx, 0, 0, Math.cos(a) * len, Math.sin(a) * len, frameSeed(time, i + 200), { amp: 6, w: 1 + cf, col: full ? '#ffffff' : RC.arc, core: '#ffffff', alpha: 0.45 + 0.4 * vf, seg: 6 });
  }
  if (cf > 0) {
    ctx.globalAlpha = 0.9; ctx.strokeStyle = full ? (Math.sin(time * 40) > 0 ? '#ffffff' : RC.voltHi) : RC.beam; ctx.lineWidth = 3 + cf * 4;
    ctx.beginPath(); ctx.arc(0, 0, baseR * 1.7, -Math.PI / 2, -Math.PI / 2 + cf * TAU); ctx.stroke();
  }
  if (skills && skills.radialActive) {
    const rf = clamp(skills.radialCharge / TUNING.radialMaxHold, 0, 1);
    ctx.globalAlpha = 0.5; ctx.strokeStyle = RC.radial; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, baseR + rf * 120, 0, TAU); ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1; ctx.fillStyle = p.hitFlash > 0 ? '#ffffff' : col;
  ctx.beginPath(); ctx.arc(0, 0, baseR, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.7 * (0.4 + vf * 0.6);
  ctx.beginPath(); ctx.arc(-baseR * 0.25, -baseR * 0.25, baseR * 0.4, 0, TAU); ctx.fill();
  ctx.restore();
};

const drawBolts = (ctx, juice) => {
  if (!juice.bolts.length) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const b of juice.bolts) {
    const a = clamp(b.life / b.maxLife, 0, 1);
    strokeBolt(ctx, b.x0, b.y0, b.x1, b.y1, b.seed + ((a * 6) | 0), { w: b.w * (0.5 + a * 0.5), col: b.col, core: '#ffffff', alpha: a, branches: 2, seg: 14 });
  }
  ctx.restore();
};

const drawTutorial = (ctx, world, time) => {
  const pulse = 0.5 + 0.5 * Math.sin(time * 3);
  for (const tut of world.tutorial) {
    ctx.save(); ctx.translate(tut.x, tut.y);
    ctx.globalAlpha = 0.5 + pulse * 0.4;
    ctx.strokeStyle = RC.text; ctx.lineWidth = 3; ctx.fillStyle = 'rgba(20,30,60,0.6)';
    roundRect(ctx, -22, -34, 44, 64, 20); ctx.fill();
    const left = tut.skill === 'beam';
    ctx.save();
    roundRect(ctx, -22, -34, 44, 64, 20); ctx.clip();
    ctx.fillStyle = pulse > 0.5 ? RC.voltHi : RC.beam; ctx.globalAlpha = 0.45 + pulse * 0.45;
    ctx.fillRect(left ? -22 : 0, -34, 22, 32);
    ctx.restore();
    ctx.globalAlpha = 0.5 + pulse * 0.4;
    roundRect(ctx, -22, -34, 44, 64, 20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(0, -2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-22, -2); ctx.lineTo(22, -2); ctx.stroke();
    ctx.globalAlpha = 0.6 + pulse * 0.3; ctx.fillStyle = RC.text;
    ctx.font = `18px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(left ? 'HOLD' : 'TAP', 0, 56);
    ctx.strokeStyle = left ? RC.voltHi : RC.radial; ctx.lineWidth = 3; ctx.globalAlpha = 0.4 + pulse * 0.5;
    ctx.beginPath(); ctx.arc(70, 0, 16 + pulse * 8, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1; ctx.textAlign = 'left';
};

const drawLabels = (ctx, juice) => {
  if (!juice.labels || !juice.labels.length) return;
  ctx.save(); ctx.textAlign = 'center';
  for (const l of juice.labels) {
    const a = clamp(l.life / l.maxLife, 0, 1);
    const dx = Math.sin(l.wob) * 6;
    ctx.globalAlpha = a;
    ctx.font = `${l.size}px ${FONT}`;
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(4,8,20,0.8)';
    ctx.strokeText(l.text, l.x + dx, l.y);
    ctx.fillStyle = l.color; ctx.fillText(l.text, l.x + dx, l.y);
  }
  ctx.globalAlpha = 1; ctx.textAlign = 'left'; ctx.restore();
};

const drawParticles = (ctx, juice) => {
  ctx.save();
  juice.particles.forEach((q) => {
    const a = clamp(q.life / q.maxLife, 0, 1);
    ctx.globalCompositeOperation = q.additive ? 'lighter' : 'source-over';
    ctx.globalAlpha = a; ctx.fillStyle = q.color;
    const s = q.size * (0.5 + a * 0.5);
    ctx.fillRect(q.x - s / 2, q.y - s / 2, s, s);
  });
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
};

// ── helpers ──
const roundRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
};
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const mix = (a, b, t) => { t = clamp(t, 0, 1); const A = hex(a), B = hex(b); return `rgb(${Math.round(lerp(A[0], B[0], t))},${Math.round(lerp(A[1], B[1], t))},${Math.round(lerp(A[2], B[2], t))})`; };
const mixc = mix;


// ── fontdata.js ──────────────────────────────────────────────
// fontdata.js — Russo One (latin, OFL) inlined as a data URI: portals forbid font
// CDNs and the bundle ships JS only. Copied from mega-droid's @fontsource build.
const VF_RUSSO_WOFF2 = "data:font/woff2;base64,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";


// ── ui.js ──────────────────────────────────────────────
// ui.js — DOM overlay over the canvas, in the TECH-PLATE material ported from
// mega-droid (`src/assets/css/_tech.sass` + `tokens.sass`, smash-hit plan C):
// cut-corner plates whose neon edge runs DOWN the cuts, corner brackets,
// machining lines, hexagon sockets with all six sides stroked, a ruler-ticked
// Volt track. Russo One is inlined (fontdata.js) — portals forbid font CDNs.
//
// HUD: level plate · Volt track (+ cost ghost while charging) · hex buttons ·
// boss bar + boss intro · result card with stats · per-level key legend ·
// touch controls · stage-select modal. All vmin/clamp + safe-area.


// ── tech-plate CSS generators (the sass mixins, as strings) ──────────────────
// The edge along the two cut corners, as two background layers: a clip-path
// cuts a border off square at a cut corner, so the diagonal is painted.
const techCutStrokes = (edge, c, bw) =>
  `linear-gradient(135deg,transparent calc(50% - 1px),${edge} calc(50% - 1px),${edge} calc(50% + ${bw}),transparent calc(50% + ${bw})) left top/${c} ${c} no-repeat border-box,` +
  `linear-gradient(135deg,transparent calc(50% - ${bw}),${edge} calc(50% - ${bw}),${edge} calc(50% + 1px),transparent calc(50% + 1px)) right bottom/${c} ${c} no-repeat border-box`;
const techCut = (c) => `clip-path:polygon(${c} 0,100% 0,100% calc(100% - ${c}),calc(100% - ${c}) 100%,0 100%,0 ${c});`;
const techFill = (tone, amt = 18) =>
  `linear-gradient(180deg,color-mix(in srgb,${tone} ${amt}%,var(--ui-deep-1)) 0%,color-mix(in srgb,${tone} ${amt * 0.6}%,var(--ui-deep-2)) 62%,color-mix(in srgb,${tone} ${amt * 0.4}%,var(--ui-deep-3)) 100%)`;
// A full plate: edge color via --plate-edge, fill via --plate-fill (states recolour those, never border/background).
const techPlate = (c = '0.5rem', deco = true) => `${techCut(c)}border:var(--ui-rim-w) solid var(--plate-edge);border-radius:0;
  background:${techCutStrokes('var(--plate-edge)', c, 'var(--ui-rim-w)')},${deco ? `linear-gradient(var(--plate-edge),var(--plate-edge)) right .22em top .22em/.55em 2px no-repeat padding-box,linear-gradient(var(--plate-edge),var(--plate-edge)) right .22em top .22em/2px .55em no-repeat padding-box,linear-gradient(var(--plate-edge),var(--plate-edge)) left .22em bottom .22em/.55em 2px no-repeat padding-box,linear-gradient(var(--plate-edge),var(--plate-edge)) left .22em bottom .22em/2px .55em no-repeat padding-box,repeating-linear-gradient(115deg,rgba(255,255,255,.035) 0 .08em,rgba(255,255,255,0) .08em .3em) padding-box,` : ''}var(--plate-fill) padding-box;
  box-shadow:inset 0 0 .9em color-mix(in srgb,var(--plate-edge) 22%,transparent),inset 0 .12em 0 rgba(255,255,255,.12);`;
// Hexagon (flat top/bottom) with all six sides stroked.
const techHexBg = (edge, bw, body) => ['to bottom right', 'to bottom left', 'to top right', 'to top left'].map((d, i) =>
  `linear-gradient(${d},transparent calc(50% - 1px),${edge} calc(50% - 1px),${edge} calc(50% + ${bw}),transparent calc(50% + ${bw})) ${i % 2 ? 'right' : 'left'} ${i < 2 ? 'top' : 'bottom'}/25.5% 50.5% no-repeat`).join(',') +
  `,linear-gradient(${edge},${edge}) center top/calc(50% + 2px) ${bw} no-repeat,linear-gradient(${edge},${edge}) center bottom/calc(50% + 2px) ${bw} no-repeat,${body}`;
const techHex = (edge, body, bw = 'var(--ui-edge)') => `clip-path:polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%);border:0;border-radius:0;background:${techHexBg(edge, bw, body)};`;

const CSS = `
@font-face{font-family:'Russo One';font-style:normal;font-weight:400;font-display:swap;src:url(${VF_RUSSO_WOFF2}) format('woff2')}
.vf-ui{
  --ui-ink:#070d1c;--ui-deep-1:#243a63;--ui-deep-2:#142243;--ui-deep-3:#0a1224;
  --ui-cyan:#4de8ff;--ui-cyan-hi:#a8f5ff;--ui-gold:#ffcd00;--ui-gold-hi:#ffe98f;--ui-ok:#4dffb0;
  --ui-danger:#ff5576;--ui-danger-hi:#ff96ab;--ui-violet:#9a78ff;--ui-slate:#8fa3c7;
  --ui-text:#f1f6ff;--ui-dim:#9fb0d0;
  --ui-edge:clamp(1.5px,.35vmin,3px);--ui-rim-w:clamp(2px,.55vmin,4px);
  --ui-text-outline:.06em .08em 0 var(--ui-ink),-.04em -.04em 0 var(--ui-ink),.04em -.04em 0 var(--ui-ink),-.04em .04em 0 var(--ui-ink);
  --font-ui:'Russo One','Segoe UI','Noto Sans',system-ui,sans-serif;
  position:fixed;inset:0;pointer-events:none;z-index:2147483600;color:var(--ui-text);font-family:var(--font-ui)}
.vf-ui *{box-sizing:border-box;font-family:inherit;-webkit-tap-highlight-color:transparent;user-select:none}
.vf-ui button{pointer-events:auto;cursor:pointer;color:inherit;font:inherit;padding:0}
.vf-top{position:absolute;top:0;left:0;right:0;display:flex;align-items:center;gap:1.4vmin;
  padding:calc(1.4vmin + env(safe-area-inset-top)) calc(2vmin + env(safe-area-inset-right)) 1vmin calc(2vmin + env(safe-area-inset-left))}
/* hex icon sockets */
.vf-icn{width:clamp(40px,7vmin,56px);aspect-ratio:1.1547;display:flex;align-items:center;justify-content:center;
  font-size:clamp(15px,3vmin,22px);color:var(--ui-cyan-hi);text-shadow:0 0 8px var(--ui-cyan);
  ${techHex('var(--ui-cyan)', 'radial-gradient(circle at 50% 35%,#1d3a6a,#0a1224)')};transition:transform .08s,filter .12s}
.vf-icn:hover{filter:brightness(1.25)}.vf-icn:active{transform:scale(.9)}
.vf-icn.off{color:var(--ui-slate);text-shadow:none}
/* level plate: hex number socket + name */
.vf-lvlplate{--plate-edge:var(--ui-cyan);--plate-fill:${techFill('#4de8ff')};${techPlate('.55rem')}
  display:flex;align-items:center;gap:1vmin;padding:.5vmin 1.6vmin .5vmin .6vmin;min-width:0;flex:0 1 auto}
.vf-lvlnum{width:clamp(30px,5.4vmin,42px);aspect-ratio:1.1547;display:flex;align-items:center;justify-content:center;flex:0 0 auto;
  font-size:clamp(13px,2.6vmin,20px);color:var(--ui-ink);${techHex('var(--ui-gold-hi)', 'linear-gradient(180deg,#ffe98f,#ffcd00)')}}
.vf-name{font-size:clamp(11px,2.2vmin,17px);letter-spacing:.08em;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:var(--ui-text-outline)}
.vf-center{flex:1;display:flex;align-items:center;gap:1.2vmin;min-width:0}
/* Volt track: cut corners, ruler ticks every 10 %, cut fill + cost ghost */
.vf-bar{position:relative;flex:1;min-width:60px;height:clamp(16px,3vmin,24px);${techCut('.4rem')}border:var(--ui-edge) solid var(--ui-cyan);
  background:${techCutStrokes('var(--ui-cyan)', '.4rem', 'var(--ui-edge)')},repeating-linear-gradient(90deg,rgba(255,255,255,.22) 0 1px,transparent 1px 10%) padding-box,linear-gradient(180deg,var(--ui-deep-3),var(--ui-deep-2)) padding-box}
.vf-fillwrap{position:absolute;inset:0;${techCut('calc(.4rem - .58 * var(--ui-edge))')}}
.vf-fill{position:absolute;left:0;top:0;bottom:0;width:100%;transition:width .1s linear}
.vf-fill::after{content:'';position:absolute;inset:0 0 55% 0;background:linear-gradient(180deg,rgba(255,255,255,.45),rgba(255,255,255,0))}
.vf-ghost{position:absolute;top:0;bottom:0;width:0;background:repeating-linear-gradient(135deg,rgba(255,255,255,.85) 0 4px,rgba(255,255,255,.35) 4px 8px);opacity:0;transition:opacity .1s}
.vf-ghost.on{opacity:1}.vf-ghost.debt{background:repeating-linear-gradient(135deg,#ff5576 0 4px,#7a1028 4px 8px)}
.vf-bar.debt{border-color:var(--ui-danger);animation:vfPulse .5s ease-in-out infinite}
.vf-bar.over{border-color:var(--ui-gold);animation:vfPulse .3s ease-in-out infinite}
.vf-bar.hurt{animation:vfShake .25s linear}
@keyframes vfPulse{0%,100%{filter:brightness(.8)}50%{filter:brightness(1.5)}}
@keyframes vfShake{0%,100%{transform:translateX(0)}25%{transform:translateX(-4px)}50%{transform:translateX(4px)}75%{transform:translateX(-2px)}}
.vf-volt{font-size:clamp(13px,2.8vmin,21px);color:var(--ui-gold-hi);text-shadow:var(--ui-text-outline),0 0 10px rgba(255,205,0,.6);min-width:3.6em;text-align:right;white-space:nowrap}
.vf-btns{display:flex;gap:.6vmin}
/* narrow portrait: the Volt track gets its own full-width row under the plates */
@media (max-aspect-ratio:4/5){.vf-top{flex-wrap:wrap;row-gap:1.2vmin}.vf-lvlplate{flex:1 1 auto}.vf-center{order:10;flex:1 1 100%}.vf-bar{height:clamp(16px,2.6vmin,22px)}[data-act="editor"]{display:none}}
/* boss bar */
.vf-bossbar{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(2.4vmin + env(safe-area-inset-bottom));display:none;align-items:center;gap:1.2vmin;
  --plate-edge:var(--ui-danger);--plate-fill:${techFill('#ff5576', 22)};${techPlate('.5rem')}padding:.8vmin 1.8vmin}
.vf-bossbar.on{display:flex}
.vf-bossname{font-size:clamp(11px,2.2vmin,16px);letter-spacing:.1em;text-transform:uppercase;color:var(--ui-danger-hi);text-shadow:var(--ui-text-outline);white-space:nowrap}
.vf-pips{display:flex;gap:.6vmin}
.vf-pip{width:clamp(16px,3.4vmin,26px);height:clamp(10px,1.8vmin,14px);${techCut('.25rem')}background:var(--ui-danger);box-shadow:inset 0 2px 0 rgba(255,255,255,.4)}
.vf-pip.gone{background:rgba(143,163,199,.25);box-shadow:none}
.vf-bossbar.shield .vf-pip{background:var(--ui-cyan)}
/* boss intro banner */
.vf-intro{position:absolute;left:0;right:0;top:34%;display:none;flex-direction:column;align-items:center;gap:1vmin}
.vf-intro.on{display:flex}
.vf-intro .warn{font-size:clamp(12px,2.6vmin,18px);letter-spacing:.5em;color:var(--ui-danger);animation:vfBlink .25s steps(2) infinite;text-shadow:var(--ui-text-outline)}
.vf-intro .plate{--plate-edge:var(--ui-danger);--plate-fill:${techFill('#ff5576', 26)};${techPlate('.9rem')}padding:1.6vmin 6vmin;animation:vfSlide .45s cubic-bezier(.2,1.4,.4,1) both}
.vf-intro .nm{font-size:clamp(26px,7vmin,60px);letter-spacing:.06em;text-transform:uppercase;text-shadow:var(--ui-text-outline),0 0 18px rgba(255,85,118,.7)}
.vf-intro .tt{font-size:clamp(11px,2.2vmin,16px);letter-spacing:.2em;color:var(--ui-danger-hi);text-align:center;text-transform:uppercase}
@keyframes vfSlide{from{transform:translateX(-60vw) skewX(-12deg);opacity:0}to{transform:none;opacity:1}}
@keyframes vfBlink{50%{opacity:.25}}
/* result card */
.vf-msg{position:absolute;inset:0;display:none;align-items:center;justify-content:center;padding:0 4vw;background:radial-gradient(ellipse at center,rgba(7,13,28,.55),rgba(7,13,28,.85))}
.vf-card{pointer-events:auto;--plate-edge:var(--ui-cyan);--plate-fill:${techFill('#4de8ff', 20)};${techPlate('1rem')}
  width:min(92vw,520px);padding:2.6vmin 3vmin 3vmin;display:flex;flex-direction:column;align-items:center;gap:1.8vmin;animation:vfPop .35s cubic-bezier(.2,1.5,.4,1) both}
.vf-card.lose{--plate-edge:var(--ui-danger);--plate-fill:${techFill('#ff5576', 22)}}
@keyframes vfPop{from{transform:scale(.7);opacity:0}to{transform:none;opacity:1}}
.vf-card .big{font-size:clamp(28px,7.5vmin,58px);letter-spacing:.06em;text-transform:uppercase;color:var(--ui-cyan-hi);text-shadow:var(--ui-text-outline),0 0 20px rgba(77,232,255,.7)}
.vf-card .sub{font-size:clamp(11px,2.4vmin,17px);letter-spacing:.3em;text-transform:uppercase;color:var(--ui-dim)}
.vf-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1vmin;width:100%}
.vf-stat{--plate-edge:var(--ui-slate);--plate-fill:${techFill('#8fa3c7', 10)};${techPlate('.35rem', false)}padding:1vmin .6vmin;text-align:center}
.vf-stat .v{font-size:clamp(16px,3.6vmin,26px);color:var(--ui-gold-hi);text-shadow:var(--ui-text-outline)}
.vf-stat .l{font-size:clamp(9px,1.6vmin,12px);letter-spacing:.12em;text-transform:uppercase;color:var(--ui-dim)}
.vf-acts{display:flex;gap:1.4vmin;flex-wrap:wrap;justify-content:center;width:100%}
.vf-btn{--plate-edge:var(--ui-cyan);--plate-fill:${techFill('#4de8ff', 26)};${techPlate('.45rem', false)}
  min-height:44px;padding:1.2vmin 3.4vmin;font-size:clamp(13px,2.6vmin,19px);letter-spacing:.1em;text-transform:uppercase;text-shadow:var(--ui-text-outline);transition:transform .08s,filter .12s}
.vf-btn.primary{--plate-edge:var(--ui-gold);--plate-fill:linear-gradient(180deg,#ffe98f,#ffcd00 60%,#d9a400);color:var(--ui-ink);text-shadow:none}
.vf-btn:hover{filter:brightness(1.18)}.vf-btn:active{transform:scale(.94)}
.vf-btn:focus-visible,.vf-icn:focus-visible,.vf-lvl:focus-visible{outline:2px solid var(--ui-gold-hi);outline-offset:3px}
/* key legend */
.vf-keymap{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(2vmin + env(safe-area-inset-bottom));
  display:flex;gap:1.6vmin;align-items:flex-end;justify-content:center;flex-wrap:wrap;max-width:96vw;transition:opacity .6s,transform .6s;
  --plate-edge:color-mix(in srgb,var(--ui-cyan) 55%,transparent);--plate-fill:linear-gradient(180deg,rgba(20,34,67,.78),rgba(10,18,36,.82));${techPlate('.5rem', false)}padding:1vmin 1.8vmin}
.vf-keymap.hide{opacity:0;transform:translateX(-50%) translateY(20px)}
.vf-km{display:flex;flex-direction:column;align-items:center;gap:.5vmin}
.vf-km.used .lbl{color:var(--ui-ok)}
.vf-km .lbl{font-size:clamp(8px,1.5vmin,11px);letter-spacing:.1em;text-transform:uppercase;color:var(--ui-dim);white-space:nowrap}
.vf-km .keys{display:flex;gap:.4vmin;align-items:center}
.vf-km .or{color:var(--ui-slate);font-size:clamp(8px,1.4vmin,10px)}
.vf-cap{--plate-edge:var(--ui-slate);--plate-fill:linear-gradient(180deg,#1c2c52,#0e1730);${techPlate('.25rem', false)}
  min-width:clamp(22px,4.4vmin,36px);height:clamp(22px,4.4vmin,36px);padding:0 .7vmin;display:flex;align-items:center;justify-content:center;
  font-size:clamp(9px,1.7vmin,13px);color:var(--ui-text);transition:filter .07s}
.vf-cap.on{--plate-edge:var(--ui-ok);--plate-fill:linear-gradient(180deg,#4dffb0,#1fae73);color:var(--ui-ink)}
/* touch controls */
.vf-ui.vf-no-touch .vf-controls{display:none}
.vf-controls{position:absolute;left:0;right:0;bottom:0;display:flex;justify-content:space-between;align-items:flex-end;
  padding:calc(2vmin) calc(2vmin + env(safe-area-inset-right)) calc(2.2vmin + env(safe-area-inset-bottom)) calc(2vmin + env(safe-area-inset-left))}
.vf-pad{display:flex;gap:1.4vmin}
.vf-key{width:clamp(56px,12vmin,84px);height:clamp(56px,12vmin,84px);display:flex;align-items:center;justify-content:center;font-size:clamp(18px,4vmin,28px);
  --plate-edge:color-mix(in srgb,var(--ui-cyan) 70%,transparent);--plate-fill:linear-gradient(180deg,rgba(29,58,106,.6),rgba(10,18,36,.6));${techPlate('.6rem', false)}color:var(--ui-cyan-hi)}
.vf-key.on{--plate-edge:var(--ui-cyan-hi);--plate-fill:linear-gradient(180deg,rgba(77,232,255,.45),rgba(20,60,110,.6));transform:scale(.94)}
.vf-right{display:grid;grid-template-columns:repeat(2,auto);gap:1.2vmin}
.vf-act{width:clamp(60px,13vmin,92px);aspect-ratio:1.1547;display:flex;align-items:center;justify-content:center;font-size:clamp(10px,2vmin,14px);letter-spacing:.04em;color:var(--ui-ink)}
.vf-act.on,.vf-act:active{transform:scale(.92);filter:brightness(1.3)}
.vf-jump{${techHex('#e8fbff', 'radial-gradient(circle at 50% 35%,#a8f5ff,#2a9fd0)', 'var(--ui-rim-w)')}}
.vf-dash{${techHex('#efe6ff', 'radial-gradient(circle at 50% 35%,#c9b4ff,#6a3fd0)', 'var(--ui-rim-w)')}}
.vf-beam{${techHex('#fff6c8', 'radial-gradient(circle at 50% 35%,#ffe98f,#d9a400)', 'var(--ui-rim-w)')}}
.vf-burst{${techHex('#efe6ff', 'radial-gradient(circle at 50% 35%,#b08bff,#7a3fd0)', 'var(--ui-rim-w)')}}
/* stage select */
.vf-modal{position:absolute;inset:0;background:rgba(4,8,18,.84);backdrop-filter:blur(6px);pointer-events:auto;display:none;overflow-y:auto;
  flex-direction:column;align-items:center;justify-content:safe center;gap:2.4vmin;padding:calc(3vmin + env(safe-area-inset-top)) 4vw calc(3vmin + env(safe-area-inset-bottom))}
.vf-modal.open{display:flex}
.vf-modal h2{margin:0;font-weight:400;letter-spacing:.14em;text-transform:uppercase;font-size:clamp(22px,5.5vmin,42px);color:var(--ui-cyan-hi);text-shadow:var(--ui-text-outline),0 0 18px rgba(77,232,255,.7)}
.vf-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1.6vmin;width:min(92vw,620px,calc((100vh - 170px) * 1.25))}
.vf-lvl{--plate-edge:var(--ui-cyan);--plate-fill:${techFill('#4de8ff', 16)};${techPlate('.6rem')}
  aspect-ratio:1.75;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.4vmin;transition:transform .08s,filter .12s}
.vf-lvl:hover{filter:brightness(1.2)}.vf-lvl:active{transform:scale(.95)}
.vf-lvl.boss{--plate-edge:var(--ui-danger);--plate-fill:${techFill('#ff5576', 18)}}
.vf-lvl.cur{--plate-edge:var(--ui-gold)}
.vf-lvl .n{font-size:clamp(20px,5vmin,36px);text-shadow:var(--ui-text-outline)}
.vf-lvl .nm{font-size:clamp(8px,1.6vmin,11px);letter-spacing:.06em;text-transform:uppercase;color:var(--ui-dim);text-align:center;padding:0 1vmin}
.vf-lvl .tag{font-size:clamp(8px,1.4vmin,10px);letter-spacing:.2em;color:var(--ui-danger-hi)}
.vf-lvl.locked{--plate-edge:var(--ui-slate);opacity:.4;filter:grayscale(.8);cursor:default}
`;

// Every action the legend can teach. A level lists the ones it needs
// (`legend: ['move','jump','beam']`); a level without one shows no legend.
const LEGEND = {
  move: { label: 'Move', keys: [['A', 'left'], ['D', 'right']] },
  jump: { label: 'Jump', keys: [['Space', 'jump']] },
  dash: { label: 'Dash', keys: [['E', 'dash']], alt: [['Shift', 'dash']] },
  beam: { label: 'Charge shot', keys: [['J', 'beam']], alt: [['LMB', 'beam']], hold: true },
  radial: { label: 'Discharge', keys: [['K', 'radial']], alt: [['RMB', 'radial']], hold: true }
};

class UI {
  constructor() { this.cb = {}; this.held = { left: false, right: false }; this.legend = null; this.used = {}; }

  mount(root, cb) {
    this.cb = cb || {};
    const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
    const isTouch = (navigator.maxTouchPoints > 0) || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || ('ontouchstart' in window);
    const el = document.createElement('div'); el.className = 'vf-ui' + (isTouch ? '' : ' vf-no-touch'); el.innerHTML = `
      <div class="vf-top">
        <button class="vf-icn" data-act="levels" title="Stages (Esc)" aria-label="Stages">▦</button>
        <div class="vf-lvlplate"><div class="vf-lvlnum" data-id="num">1</div><div class="vf-name" data-id="name">Stage</div></div>
        <div class="vf-center">
          <div class="vf-bar"><div class="vf-fillwrap"><div class="vf-fill" data-id="fill"></div><div class="vf-ghost" data-id="ghost"></div></div></div>
          <div class="vf-volt" data-id="volt">100%</div>
        </div>
        <div class="vf-btns">
          <button class="vf-icn" data-act="editor" title="Level editor (F2)" aria-label="Level editor">✎</button>
          <button class="vf-icn" data-act="mute" title="Sound (M)" aria-label="Sound">♪</button>
          <button class="vf-icn" data-act="pause" title="Pause (Esc)" aria-label="Pause">❚❚</button>
        </div>
      </div>
      <div class="vf-bossbar" data-id="bossbar"><div class="vf-bossname" data-id="bossname"></div><div class="vf-pips" data-id="pips"></div></div>
      <div class="vf-intro" data-id="intro"><div class="warn">⚠ WARNING ⚠</div><div class="plate"><div class="nm" data-id="introname"></div><div class="tt" data-id="introtitle"></div></div></div>
      <div class="vf-msg" data-id="msg">
        <div class="vf-card" data-id="card">
          <div class="big" data-id="msgbig"></div><div class="sub" data-id="msgsub"></div>
          <div class="vf-stats" data-id="stats"></div>
          <div class="vf-acts" data-id="acts"></div>
        </div>
      </div>
      <div class="vf-controls">
        <div class="vf-pad">
          <button class="vf-key" data-pad="left" aria-label="Left">◀</button>
          <button class="vf-key" data-pad="right" aria-label="Right">▶</button>
        </div>
        <div class="vf-right">
          <button class="vf-act vf-beam" data-hold="beam">BEAM</button>
          <button class="vf-act vf-burst" data-hold="burst">BURST</button>
          <button class="vf-act vf-dash" data-tap="dash">DASH</button>
          <button class="vf-act vf-jump" data-tap="jump">JUMP</button>
        </div>
      </div>
      <div class="vf-keymap hide" data-id="keymap"></div>
      <div class="vf-modal" data-id="modal">
        <h2>Select stage</h2><div class="vf-grid" data-id="grid"></div>
        <button class="vf-btn" data-act="closeModal">Close</button>
      </div>`;
    root.appendChild(el);
    this.el = el; this.$ = (id) => el.querySelector(`[data-id="${id}"]`);
    this._bar = el.querySelector('.vf-bar');

    el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); this._act(b.getAttribute('data-act')); }));
    el.querySelectorAll('[data-pad]').forEach((b) => {
      const dir = b.getAttribute('data-pad');
      const dn = (e) => { e.preventDefault(); e.stopPropagation(); this.held[dir] = true; b.classList.add('on'); this._move(); };
      const up = (e) => { e.stopPropagation(); this.held[dir] = false; b.classList.remove('on'); this._move(); };
      b.addEventListener('pointerdown', dn); b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up);
    });
    el.querySelectorAll('[data-tap]').forEach((b) => {
      const act = b.getAttribute('data-tap');
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (act === 'jump') this.cb.jump && this.cb.jump(); else this.cb.dash && this.cb.dash(); });
    });
    el.querySelectorAll('[data-hold]').forEach((b) => {
      const which = b.getAttribute('data-hold');
      const dn = (e) => { e.preventDefault(); e.stopPropagation(); this.cb.hold && this.cb.hold(which, true); b.classList.add('on'); };
      const up = (e) => { e.stopPropagation(); this.cb.hold && this.cb.hold(which, false); b.classList.remove('on'); };
      b.addEventListener('pointerdown', dn); b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up);
    });
  }

  _act(a) {
    if (a === 'levels' || a === 'pause') this.cb.openLevels && this.cb.openLevels();
    else if (a === 'closeModal') this.closeModal();
    else if (a === 'editor') this.cb.openEditor && this.cb.openEditor();
    else if (a === 'mute') this.cb.toggleMute && this.cb.toggleMute();
  }
  _move() { const d = (this.held.right ? 1 : 0) - (this.held.left ? 1 : 0); this.cb.move && this.cb.move(d); }

  update(m) {
    const num = this.$('num'), name = this.$('name');
    if (num.textContent !== String(m.levelNum)) num.textContent = m.levelNum;
    if (name.textContent !== m.levelName) name.textContent = m.levelName;
    const v = m.volt, f = this.$('fill'), vt = this.$('volt'), bar = this._bar;
    f.style.width = `${Math.max(0, Math.min(100, v))}%`;
    bar.classList.toggle('debt', v < 0); bar.classList.toggle('over', v > 100);
    if (v < 0) { f.style.background = 'var(--ui-danger)'; vt.textContent = `DEBT ${Math.ceil(v)}%`; vt.style.color = 'var(--ui-danger-hi)'; }
    else if (v > 100) { f.style.background = 'linear-gradient(90deg,#ffcd00,#fff7c0,#ffe98f)'; vt.textContent = `${Math.ceil(v)}%${m.over ? ' ⚡' : ''}`; vt.style.color = '#fff2a0'; }
    else {
      f.style.background = v <= 25 ? 'linear-gradient(90deg,#ff5576,#ff9a3c)' : v <= 55 ? 'linear-gradient(90deg,#4de8ff,#ffcd00)' : 'linear-gradient(90deg,#4de8ff,#a8f5ff 55%,#ffcd00)';
      vt.textContent = `${Math.ceil(v)}%`; vt.style.color = v <= 25 ? 'var(--ui-danger-hi)' : '';
    }
    // cost ghost: the slice of the bar the charging shot will burn
    const g = this.$('ghost');
    if (m.cost && v > 0) {
      const hi = Math.min(100, v), lo = Math.max(0, v - m.cost.amount);
      g.style.left = `${lo}%`; g.style.width = `${Math.max(0.6, hi - lo)}%`;
      g.classList.add('on'); g.classList.toggle('debt', m.cost.debt);
    } else g.classList.remove('on');
    const mb = this.el.querySelector('[data-act="mute"]'); if (mb) mb.classList.toggle('off', !!m.muted);
    // boss bar
    const bb = this.$('bossbar');
    if (m.boss && m.boss.alive && this._bossOn) {
      bb.classList.add('on'); bb.classList.toggle('shield', !!m.boss.shielded);
      const key = `${m.boss.armor}/${m.boss.maxArmor}`;
      if (this._pipKey !== key) {
        this._pipKey = key;
        this.$('pips').innerHTML = Array.from({ length: m.boss.maxArmor }, (_, i) => `<div class="vf-pip${i < m.boss.armor ? '' : ' gone'}"></div>`).join('');
      }
    } else bb.classList.remove('on');
  }

  hurt() { const b = this._bar; b.classList.remove('hurt'); void b.offsetWidth; b.classList.add('hurt'); }

  showBossIntro(name, title) {
    this.$('introname').textContent = name; this.$('introtitle').textContent = title;
    this.$('intro').classList.add('on');
    this._bossOn = true; this._pipKey = null; this.$('bossname').textContent = name;
  }
  hideBossIntro() { this.$('intro').classList.remove('on'); }
  hideBoss() { this.hideBossIntro(); this._bossOn = false; this.$('bossbar').classList.remove('on'); }

  // legend: array of LEGEND keys, or null to hide. Each action turns green once
  // used; when every action has been used the legend slides away.
  showKeymap(legend) {
    const km = this.$('keymap');
    this.legend = legend && legend.length ? legend : null; this.used = {}; clearTimeout(this._kmT);
    if (!this.legend) { km.classList.add('hide'); km.innerHTML = ''; this._caps = null; return; }
    const cap = (k) => `<span class="vf-cap" data-k="${k[1]}">${k[0]}</span>`;
    km.innerHTML = this.legend.map((id) => {
      const L = LEGEND[id];
      return `<div class="vf-km" data-legend="${id}"><div class="keys">${L.keys.map(cap).join('')}${L.alt ? `<span class="or">/</span>${L.alt.map(cap).join('')}` : ''}</div><div class="lbl">${L.label}${L.hold ? ' (hold)' : ''}</div></div>`;
    }).join('');
    this._caps = [...km.querySelectorAll('.vf-cap[data-k]')];
    km.classList.remove('hide');
  }
  // map: { left, right, jump, dash, beam, radial } booleans → lit key-caps
  setActive(map) {
    if (!this._caps) return;
    for (const c of this._caps) {
      const on = !!map[c.getAttribute('data-k')];
      if (c.classList.contains('on') !== on) c.classList.toggle('on', on);
    }
    if (!this.legend) return;
    const act = { move: map.left || map.right, jump: map.jump, dash: map.dash, beam: map.beam, radial: map.radial };
    let all = true;
    for (const id of this.legend) {
      if (act[id] && !this.used[id]) { this.used[id] = true; const n = this.el.querySelector(`[data-legend="${id}"]`); if (n) n.classList.add('used'); }
      if (!this.used[id]) all = false;
    }
    if (all && !this._kmT) this._kmT = setTimeout(() => { this.$('keymap').classList.add('hide'); }, 1800);
  }

  showMessage(big, sub, cls, actions, stats) {
    const msg = this.$('msg');
    this.$('card').className = 'vf-card ' + (cls || '');
    this.$('msgbig').textContent = big;
    this.$('msgsub').textContent = sub || '';
    const st = this.$('stats');
    st.innerHTML = '';
    (stats || []).forEach((s) => { const d = document.createElement('div'); d.className = 'vf-stat'; const v = document.createElement('div'); v.className = 'v'; v.textContent = s.value; const l = document.createElement('div'); l.className = 'l'; l.textContent = s.label; d.append(v, l); st.appendChild(d); });
    st.style.display = stats && stats.length ? '' : 'none';
    const ac = this.$('acts'); ac.innerHTML = '';
    (actions || []).forEach((a, i) => { const b = document.createElement('button'); b.className = 'vf-btn' + (i === 0 && !a.alt ? ' primary' : ''); b.textContent = a.label; b.addEventListener('click', (e) => { e.stopPropagation(); a.onClick(); }); ac.appendChild(b); });
    msg.style.display = 'flex';
    this.$('keymap').classList.add('hide'); // the legend never shows through a card
    const first = ac.querySelector('button'); if (first) setTimeout(() => first.focus({ preventScroll: true }), 50);
  }
  hideMessage() { this.$('msg').style.display = 'none'; }

  openModal(levels, unlocked, current) {
    const grid = this.$('grid'); grid.innerHTML = '';
    levels.forEach((lv, i) => {
      const locked = i >= unlocked; const b = document.createElement('button');
      const boss = !!lv.boss;
      b.className = 'vf-lvl' + (locked ? ' locked' : '') + (boss ? ' boss' : '') + (i === current ? ' cur' : '');
      const n = document.createElement('div'); n.className = 'n'; n.textContent = String(i + 1);
      const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = lv.name;
      b.append(n, nm);
      if (boss) { const t = document.createElement('div'); t.className = 'tag'; t.textContent = 'BOSS'; b.appendChild(t); }
      if (locked) b.disabled = true;
      else b.addEventListener('click', (e) => { e.stopPropagation(); this.closeModal(); this.cb.selectLevel && this.cb.selectLevel(i); });
      grid.appendChild(b);
    });
    this.$('modal').classList.add('open');
  }
  closeModal() { this.$('modal').classList.remove('open'); }
  isModalOpen() { return this.$('modal').classList.contains('open'); }
}


// ── editor.js ──────────────────────────────────────────────
// editor.js — in-game level editor (roadmap #19). Toggle with F2 (or the ✎ HUD
// button). Pick a tool from the palette, click/drag on the level to place,
// drag to move, Delete to remove. Save writes a per-level override to
// localStorage (the game loads it automatically) and copies the level JSON to
// the clipboard so you can paste it back into levels.js.
//
// It edits the LIVE world arrays, so changes are visible immediately. Gameplay
// is paused while the editor is open.


const TOOLS = [
  ['select', 'Select'], ['platform', 'Platform'], ['wall', 'Wall'], ['breakable', 'Breakable'],
  ['exit', 'Exit'], ['door', 'Door'], ['switch', 'Switch'], ['trap', 'Trap'], ['mover', 'Mover'],
  ['capS', 'Capsule'], ['capB', 'Big Cap'],
  ['patrol', 'Patrol'], ['float', 'Float'], ['charger', 'Charger'], ['shielded', 'Shielded'],
  ['shooter', 'Turret'], ['tank', 'Tank'], ['relay', 'Relay'], ['spawn', 'Spawn']
];

const ED_CSS = `
.ed-ui{position:fixed;inset:0;z-index:2147483640;pointer-events:none;font-family:system-ui,sans-serif;color:#dff1ff;display:none}
.ed-ui.on{display:block}
.ed-pal{position:absolute;top:0;left:0;bottom:0;width:148px;overflow:auto;background:rgba(6,12,24,.92);border-right:2px solid #1de0ff;
  pointer-events:auto;padding:8px;display:flex;flex-direction:column;gap:5px}
.ed-pal b{font-size:12px;color:#7fd8ff;letter-spacing:.1em;text-transform:uppercase}
.ed-tool{pointer-events:auto;cursor:pointer;border:1px solid #2b4790;background:#10193a;color:#cfe6ff;border-radius:6px;padding:6px 8px;font-size:12px;text-align:left}
.ed-tool.sel{background:#1de0ff;color:#04121f;border-color:#bff4ff;font-weight:800}
.ed-bar{position:absolute;top:8px;left:160px;display:flex;gap:6px;pointer-events:auto;flex-wrap:wrap}
.ed-btn{pointer-events:auto;cursor:pointer;border:2px solid #1de0ff;background:#0a1530;color:#cfe6ff;border-radius:8px;padding:6px 12px;font-weight:700;font-size:12px}
.ed-btn:active{transform:scale(.95)}
.ed-info{position:absolute;bottom:8px;left:160px;background:rgba(6,12,24,.8);border:1px solid #2b4790;border-radius:6px;padding:6px 10px;font-size:12px;color:#9fc0d8;pointer-events:none}
`;

class Editor {
  constructor(game) { this.game = game; this.enabled = false; this.tool = 'select'; this.sel = null; this.drag = null; this.grid = 10; }

  mount(root) {
    const style = document.createElement('style'); style.textContent = ED_CSS; document.head.appendChild(style);
    const el = document.createElement('div'); el.className = 'ed-ui';
    const pal = document.createElement('div'); pal.className = 'ed-pal';
    pal.innerHTML = '<b>Tools</b>';
    for (const [id, label] of TOOLS) {
      const b = document.createElement('button'); b.className = 'ed-tool'; b.textContent = label; b.dataset.tool = id;
      b.addEventListener('click', () => { this.tool = id; this._refreshTools(); });
      pal.appendChild(b);
    }
    const bar = document.createElement('div'); bar.className = 'ed-bar';
    const mkBtn = (label, fn) => { const b = document.createElement('button'); b.className = 'ed-btn'; b.textContent = label; b.addEventListener('click', fn); return b; };
    bar.appendChild(mkBtn('Save+Copy JSON', () => this.save()));
    bar.appendChild(mkBtn('Revert Level', () => this.revert()));
    bar.appendChild(mkBtn('Wider', () => this._resize(20, 0)));
    bar.appendChild(mkBtn('Narrower', () => this._resize(-20, 0)));
    bar.appendChild(mkBtn('Taller', () => this._resize(0, 20)));
    bar.appendChild(mkBtn('Shorter', () => this._resize(0, -20)));
    bar.appendChild(mkBtn('Delete', () => this._delete()));
    bar.appendChild(mkBtn('Exit (F2)', () => this.toggle()));
    const info = document.createElement('div'); info.className = 'ed-info';
    info.textContent = 'Click to place · drag to move · Delete removes · Save overwrites this level';
    el.appendChild(pal); el.appendChild(bar); el.appendChild(info);
    root.appendChild(el);
    this.el = el; this.pal = pal; this._refreshTools();

    const c = this.game.canvas;
    c.addEventListener('pointerdown', (e) => { if (this.enabled) { this._down(e); e.stopPropagation(); } }, true);
    c.addEventListener('pointermove', (e) => { if (this.enabled) this._move(e); }, true);
    window.addEventListener('pointerup', () => { this.drag = null; });
  }

  _refreshTools() { this.pal.querySelectorAll('.ed-tool').forEach((b) => b.classList.toggle('sel', b.dataset.tool === this.tool)); }
  toggle() { this.enabled = !this.enabled; this.el.classList.toggle('on', this.enabled); }

  _w2(e) {
    const v = this.game.computeView();
    const r = this.game.canvas.getBoundingClientRect();
    const g = this.grid;
    return {
      x: Math.round((v.camX + (e.clientX - r.left) / v.scale) / g) * g,
      y: Math.round((v.camY + (e.clientY - r.top) / v.scale) / g) * g
    };
  }
  _hit(p) {
    const w = this.game.world;
    const lists = [w.platforms, w.breakables, w.doors, w.traps, w.enemies, w.capsules];
    for (const list of lists) for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i], ow = o.w || 22, oh = o.h || 22;
      if (p.x >= o.x - 4 && p.x <= o.x + ow + 4 && p.y >= o.y - 4 && p.y <= o.y + oh + 4) return { o, list };
    }
    return null;
  }

  _down(e) {
    const p = this._w2(e);
    if (this.tool === 'select') {
      const h = this._hit(p);
      this.sel = h ? h.o : null; this._selList = h ? h.list : null;
      if (h) this.drag = { ox: p.x - h.o.x, oy: p.y - h.o.y };
      return;
    }
    this._place(p);
  }
  _move(e) {
    if (!this.drag || !this.sel) return;
    const p = this._w2(e);
    this.sel.x = p.x - this.drag.ox; this.sel.y = p.y - this.drag.oy;
    if (this.sel._x0 !== undefined) { this.sel._x0 = this.sel.x; this.sel._y0 = this.sel.y; }
  }

  _place(p) {
    const w = this.game.world, t = this.tool;
    const add = (list, o) => { list.push(o); this.sel = o; this._selList = list; this.tool = 'select'; this._refreshTools(); };
    if (t === 'platform') add(w.platforms, { x: p.x, y: p.y, w: 160, h: 22, wall: false, _x0: p.x, _y0: p.y, dx: 0, dy: 0 });
    else if (t === 'wall') add(w.platforms, { x: p.x, y: p.y, w: 28, h: 160, wall: true, _x0: p.x, _y0: p.y, dx: 0, dy: 0 });
    else if (t === 'mover') add(w.platforms, { x: p.x, y: p.y, w: 150, h: 24, _x0: p.x, _y0: p.y, dx: 0, dy: 0, move: { x2: p.x + 200, y2: p.y, period: 3 } });
    else if (t === 'breakable') add(w.breakables, { x: p.x, y: p.y, w: 24, h: 100, hp: 40, maxHp: 40, alive: true, hitFlash: 0 });
    else if (t === 'exit') w.exit = { x: p.x, y: p.y, w: 56, h: 120 };
    else if (t === 'door') { const id = 'g' + (w.doors.length + 1); add(w.doors, { id, x: p.x, y: p.y, w: 30, h: 110, open: false }); }
    else if (t === 'switch') { const d = w.doors[0]; add(w.switches, { x: p.x, y: p.y, door: d ? d.id : 'g1', on: false }); }
    else if (t === 'trap') add(w.traps, { x: p.x, y: p.y, w: 160, h: 20, armed: true, period: 0, phase: 0 });
    else if (t === 'capS') add(w.capsules, { x: p.x, y: p.y, w: 22, h: 22, big: false, taken: false, bob: 0 });
    else if (t === 'capB') add(w.capsules, { x: p.x, y: p.y, w: 30, h: 30, big: true, taken: false, bob: 0 });
    else if (t === 'spawn') { w.spawn = { x: p.x, y: p.y }; this.game.cp = { x: p.x, y: p.y }; this.game.player.reset(p.x, p.y, 1); }
    else { // enemy types (incl relay)
      const hp = t === 'shooter' ? 900 : t === 'tank' ? 600 : undefined;
      const sz = t === 'tank' ? 96 : t === 'shooter' ? 50 : t === 'relay' ? 44 : 40;
      add(w.enemies, { x: p.x, y: p.y, w: sz, h: sz, type: t, x1: p.x - 120, x2: p.x + 120, baseX: p.x, baseY: p.y, phase: 0, hp: hp ?? 12, maxHp: hp ?? 12, shield: t === 'shielded', dir: 1, vx: 0, vy: 0, alive: true, hitFlash: 0, shootT: 0 });
    }
  }

  _resize(dw, dh) { if (!this.sel || this.sel.w === undefined) return; this.sel.w = Math.max(10, this.sel.w + dw); this.sel.h = Math.max(10, this.sel.h + dh); }
  _delete() {
    if (!this.sel || !this._selList) return;
    const i = this._selList.indexOf(this.sel); if (i >= 0) this._selList.splice(i, 1);
    this.sel = null; this._selList = null;
  }

  // draw selection + grid overlay (called from game after drawScene, in world space)
  draw(ctx, view) {
    if (!this.enabled) return;
    if (this.sel) {
      const o = this.sel, ow = o.w || 22, oh = o.h || 22;
      ctx.save();
      ctx.strokeStyle = '#ffe23a'; ctx.lineWidth = 2 / view.scale;
      ctx.setLineDash([6 / view.scale, 4 / view.scale]);
      ctx.strokeRect(o.x - 2, o.y - 2, ow + 4, oh + 4);
      ctx.restore();
    }
  }

  // ── serialize the live world back to a level object ──
  serialize() {
    const w = this.game.world, lv = w.level || {};
    const clean = (o, keys) => { const r = {}; for (const k of keys) if (o[k] !== undefined) r[k] = o[k]; return r; };
    const relays = w.enemies.filter((e) => e.type === 'relay').map((e) => ({ x: e.x, y: e.y }));
    const out = {
      id: lv.id, name: lv.name || 'Custom', w: w.w, h: w.h, spawn: { ...w.spawn }, facing: w.facing || 1,
      platforms: w.platforms.map((p) => { const o = clean(p, ['x', 'y', 'w', 'h', 'wall', 'bound']); if (p.move) o.move = { x2: p.move.x2, y2: p.move.y2, period: p.move.period, phase: p.move.phase || 0 }; return o; }),
      breakables: w.breakables.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h, hp: b.maxHp })),
      doors: w.doors.map((d) => ({ id: d.id, x: d.x, y: d.y, w: d.w, h: d.h })),
      switches: w.switches.map((s) => ({ x: s.x, y: s.y, door: s.door })),
      traps: w.traps.map((t) => clean(t, ['x', 'y', 'w', 'h', 'period', 'phase'])),
      capsules: w.capsules.filter((c) => !c.taken).map((c) => ({ x: c.x, y: c.y, big: !!c.big })),
      enemies: w.enemies.filter((e) => e.type !== 'relay' && !e.child).map((e) => clean({ x: e.x, y: e.y, type: e.type, hp: e.maxHp, w: e.w, h: e.h, x1: e.x1, x2: e.x2 }, ['x', 'y', 'type', 'hp', 'w', 'h', 'x1', 'x2']))
    };
    if (w.exit) out.exit = { ...w.exit };
    if (w.boss) out.boss = { x: w.boss.x, y: w.boss.y, w: w.boss.w, h: w.boss.h, tier: w.boss.tier, archetype: w.boss.archetype, relays: relays.length ? relays : undefined };
    return out;
  }

  save() {
    const obj = this.serialize();
    obj._rev = LEVELS_REV;            // stamp so a later levels.js change invalidates this
    const json = JSON.stringify(obj);
    try { localStorage.setItem('prism_lvl_' + this.game.prism_state.currentLevel, json); } catch {}
    const pretty = JSON.stringify(obj, null, 2);
    try { navigator.clipboard && navigator.clipboard.writeText(pretty); } catch {}
    console.log('[editor] saved level override + copied JSON:\n', pretty);
    this.el.querySelector('.ed-info').textContent = 'Saved! Override stored + JSON copied to clipboard.';
  }
  revert() {
    try { localStorage.removeItem('prism_lvl_' + this.game.prism_state.currentLevel); } catch {}
    this.game.loadLevel(this.game.prism_state.currentLevel);
    this.el.querySelector('.ed-info').textContent = 'Reverted to the built-in level.';
  }
}

// Returns a localStorage level override for index i, or null. Overrides stamped
// with an older LEVELS_REV are stale (the built-in changed underneath them) → drop
// them so edits can't silently shadow a redesigned built-in level.
const loadLevelOverride = (i) => {
  try {
    const r = localStorage.getItem('prism_lvl_' + i); if (!r) return null;
    const o = JSON.parse(r);
    if (!o || o._rev !== LEVELS_REV) { localStorage.removeItem('prism_lvl_' + i); return null; }
    return o;
  } catch {}
  return null;
};


// ── game.js ──────────────────────────────────────────────
// game.js — the engine. Fixed-step loop, raw DOM input (keyboard + mouse-hold +
// touch via ui), camera-follow, collisions, Volt decay, the single `prism_state`,
// persistence, and the `window.__prism` verification API.


const SAVE_KEY = 'prism_state';
const FIXED = 1 / 120;
const GT = TUNING;

class Game {
  constructor(canvas) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.dpr = 1;
    this.world = new World(); this.player = new Player(); this.skills = new Skills();
    this.juice = new Juice(); this.audio = new Audio2(); this.ui = new UI(); this.editor = new Editor(this);
    this.acc = 0; this.last = 0; this.running = false;
    this.keys = { left: false, right: false, beam: false, radial: false }; this.uiMove = 0;
    // Every hold source is tracked apart and OR-ed each step, so releasing one
    // (mouse) never cancels another still held (gamepad) and vice versa.
    this.mouse = { beam: false, radial: false };
    this.uiHold = { beam: false, radial: false };
    this.dbgHold = { beam: false, radial: false };
    this.pad = { move: 0, beam: false, radial: false, prevJump: false, prevDash: false, prevStart: false, active: false };
    this.input = { beamHeld: false, radialHeld: false, moveDir: 0 };
    this.stats = { hits: 0 };  // per-run stats for the result card
    this.introT = 0;           // boss intro control-lock (plan D3)
    this.bossDeathT = 0;       // boss defeat spectacle timer (plan D3)
    this.legendUsed = {};
    this.lastJumpAt = -1; this.time = 0; this.phase = 'playing';
    this.cp = null;          // checkpoint: last ground touched (roadmap #3)
    this.cpUsed = false;     // one checkpoint respawn per run; 2nd death = full reset
    this.prism_state = this._load(); window.prism_state = this.prism_state;
  }

  _default() { return { version: 1, currentLevel: 0, unlockedCount: 1, muted: false }; }
  _load() { try { const r = localStorage.getItem(SAVE_KEY); if (r) return Object.assign(this._default(), JSON.parse(r)); } catch {} return this._default(); }
  _save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 1, currentLevel: this.prism_state.currentLevel, unlockedCount: this.prism_state.unlockedCount, muted: this.prism_state.muted })); } catch {} }

  boot(root) {
    this.audio.setMuted(this.prism_state.muted);
    this.ui.mount(root, {
      move: (d) => { this.uiMove = d; },
      jump: () => this._jumpInput(),
      dash: () => this._dashInput(),
      hold: (which, v) => { if (which === 'beam') this.uiHold.beam = v; else this.uiHold.radial = v; this.audio.resume(); },
      openLevels: () => this.openLevels(),
      openEditor: () => this.editor.toggle(),
      selectLevel: (i) => this.loadLevel(i),
      toggleMute: () => { this.prism_state.muted = !this.prism_state.muted; this.audio.setMuted(this.prism_state.muted); this._save(); }
    });
    this.editor.mount(root);
    this._bindInput(); this.resize(); window.addEventListener('resize', () => this.resize());
    this.loadLevel(clamp(this.prism_state.currentLevel | 0, 0, LEVELS.length - 1));
    this.start();
  }

  resize() {
    // Never draw below the display's own pixel ratio (a 2-cap blurred 3× phones);
    // 3 bounds the fill cost, and bloom renders at its own fixed fraction anyway.
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = window.innerWidth, h = window.innerHeight;
    this.dpr = dpr; this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    this.cssW = w; this.cssH = h;
  }

  _bindInput() {
    window.addEventListener('keydown', (e) => {
      const k = e.code;
      if (k === 'F2') { this.editor.toggle(); e.preventDefault(); return; } // level editor (#19)
      if (this.editor.enabled) return; // editor open → ignore gameplay keys
      // Keymap (smash-hit plan A2). NO Ctrl binding any more: holding Ctrl for the
      // radial while pressing W to jump fired the browser's Ctrl+W and closed the
      // tab — a page cannot block that. Shift is now a dash alias (Shift+W/A/D
      // has no browser meaning).
      if (['ArrowLeft', 'KeyA'].includes(k)) this.keys.left = true;
      else if (['ArrowRight', 'KeyD'].includes(k)) this.keys.right = true;
      else if (['Space', 'ArrowUp', 'KeyW'].includes(k)) { if (!e.repeat) this._jumpInput(); }
      else if (['KeyE', 'KeyL', 'ShiftLeft', 'ShiftRight'].includes(k)) { if (!e.repeat) this._dashInput(); }
      else if (k === 'KeyJ') { this.keys.beam = true; this.audio.resume(); }
      else if (k === 'KeyK') { this.keys.radial = true; this.audio.resume(); }
      else if (['Escape', 'KeyP'].includes(k)) { if (!e.repeat) this.openLevels(); }
      else if (k === 'KeyM') { this.prism_state.muted = !this.prism_state.muted; this.audio.setMuted(this.prism_state.muted); this._save(); }
      else return;
      e.preventDefault();
    });
    window.addEventListener('keyup', (e) => {
      const k = e.code;
      if (['ArrowLeft', 'KeyA'].includes(k)) this.keys.left = false;
      else if (['ArrowRight', 'KeyD'].includes(k)) this.keys.right = false;
      else if (k === 'KeyJ') this.keys.beam = false;
      else if (k === 'KeyK') this.keys.radial = false;
    });
    // A focus loss while a key/button is held would leave a skill charging
    // forever (keyup never arrives) — drop every held input instead.
    const releaseAll = () => {
      this.keys.left = this.keys.right = this.keys.beam = this.keys.radial = false;
      this.mouse.beam = this.mouse.radial = false; this.uiHold.beam = this.uiHold.radial = false;
    };
    window.addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
    // mouse hold = skills (bound to canvas so HUD clicks don't fire skills)
    this.canvas.addEventListener('mousedown', (e) => {
      if (this.editor.enabled) return; // editor handles canvas clicks
      this.audio.resume();
      if (e.button === 0) this.mouse.beam = true;
      else if (e.button === 2) this.mouse.radial = true;
      e.preventDefault();
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.beam = false;
      else if (e.button === 2) this.mouse.radial = false;
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _jumpInput() {
    this.audio.resume();
    if (this.phase !== 'playing') return;
    this.player.tryJump();
    this.jumpFlash = this.time;
  }

  _dashInput() {
    this.audio.resume();
    if (this.phase !== 'playing') return;
    this.player.tryDash();
    this.dashFlash = this.time;
  }

  _moveDir() { const kd = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0); const d = kd + this.uiMove + this.pad.move; return d > 0 ? 1 : d < 0 ? -1 : 0; }

  // Standard-mapping gamepad (plan A2): stick/D-pad move, A jump, X beam (hold),
  // B radial (hold), RB/RT dash, Start pause. Polled once per frame, edge-
  // detected for taps; allocation-free apart from the browser's own array.
  _pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : null;
    let gp = null;
    if (pads) for (let i = 0; i < pads.length; i++) if (pads[i] && pads[i].connected) { gp = pads[i]; break; }
    const P = this.pad;
    if (!gp) { if (P.active) { P.move = 0; P.beam = P.radial = false; P.active = false; } return; }
    P.active = true;
    const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
    const ax = gp.axes[0] || 0;
    P.move = (b(15) || ax > 0.4) ? 1 : (b(14) || ax < -0.4) ? -1 : 0;
    P.beam = b(2); P.radial = b(1);
    const jump = b(0), dash = b(5) || b(7), start = b(9);
    if (jump && !P.prevJump) this._jumpInput();
    if (dash && !P.prevDash) this._dashInput();
    if (start && !P.prevStart) { if (this.ui.isModalOpen()) this.ui.closeModal(); else this.openLevels(); }
    P.prevJump = jump; P.prevDash = dash; P.prevStart = start;
  }

  loadLevel(i) {
    i = clamp(i | 0, 0, LEVELS.length - 1);
    this.prism_state.currentLevel = i;
    this.world.load(loadLevelOverride(i) || LEVELS[i]); // editor override if present (#19)
    this.player.reset(this.world.spawn.x, this.world.spawn.y, this.world.facing);
    this.skills.reset(); this.juice.reset();
    this.input.beamHeld = this.input.radialHeld = false;
    this.dbgHold.beam = this.dbgHold.radial = false;
    this.time = 0; this.phase = 'playing';
    this.cp = { x: this.world.spawn.x, y: this.world.spawn.y };
    this.cpUsed = false;
    this.stats = { hits: 0 };
    this.bossDeathT = 0;
    const lv = LEVELS[i];
    // Boss arena: name-plate intro + a short control lock (plan D3).
    this.introT = this.world.boss ? GT.bossIntroTime : 0;
    this.ui.hideMessage(); this.ui.closeModal();
    this.ui.showKeymap(lv.legend || null);
    if (this.world.boss) { this.ui.showBossIntro(lv.bossName || lv.name, lv.bossTitle || ''); this.audio.bossIntro(); }
    else this.ui.hideBoss();
    this._save(); this._hud();
  }

  openLevels() { this.releaseHolds(); this.ui.openModal(LEVELS, this.prism_state.unlockedCount, this.prism_state.currentLevel); }
  releaseHolds() { this.keys.beam = this.keys.radial = false; this.mouse.beam = this.mouse.radial = false; this.uiHold.beam = this.uiHold.radial = false; }

  _hud() {
    const lv = LEVELS[this.prism_state.currentLevel];
    const b = this.world.boss;
    this.ui.update({
      levelNum: this.prism_state.currentLevel + 1, levelName: lv.name, volt: this.player.volt, over: this.player.over, muted: this.prism_state.muted,
      cost: this.skills.previewCost(this.player), boss: b ? { armor: b.armor, maxArmor: b.maxArmor, shielded: b.shielded, alive: b.alive } : null
    });
  }

  start() { if (this.running) return; this.running = true; this.last = performance.now(); requestAnimationFrame((t) => this._frame(t)); }
  stop() { this.running = false; }

  _frame(t) {
    if (!this.running) return;
    let dt = (t - this.last) / 1000; this.last = t; dt = Math.min(dt, 0.05);
    this._pollPad();
    const active = !this.ui.isModalOpen() && !this.editor.enabled; // editor pauses gameplay
    // Hitstop (roadmap #5): brief full-freeze. Slow-mo (roadmap #10): time scale.
    const j = this.juice;
    if (j.freezeT > 0) j.freezeT -= dt;
    let gdt = dt;
    if (j.freezeT > 0) gdt = 0;
    else if (j.slowmoT > 0) { j.slowmoT -= dt; gdt = dt * j.slowmoScale; }
    this.acc += gdt;
    while (this.acc >= FIXED) { if (active && this.phase === 'playing') this._step(FIXED); this.acc -= FIXED; }
    if (!(active && this.phase === 'playing') && j.freezeT <= 0) this.juice.particles.update(dt);
    // keymap green-highlight for currently-active inputs (Level 1 legend)
    const tt = this.time;
    const md = this._moveDir();
    this.ui.setActive({
      left: md < 0,
      right: md > 0,
      jump: (tt - (this.jumpFlash ?? -1)) < 0.18,
      dash: this.player.dashing || (tt - (this.dashFlash ?? -1)) < 0.18,
      beam: this.input.beamHeld,
      radial: this.input.radialHeld
    });
    drawScene(this.ctx, this.cssW, this.cssH, this._rs());
    if (this.editor.enabled) {
      const v = this.computeView();
      this.ctx.save();
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.ctx.scale(v.scale, v.scale); this.ctx.translate(-v.camX, -v.camY);
      this.editor.draw(this.ctx, v);
      this.ctx.restore();
    }
    requestAnimationFrame((t2) => this._frame(t2));
  }

  computeView() {
    const scale = Math.min(this.cssH / GT.viewH, this.cssW / 560);
    const visW = this.cssW / scale, visH = this.cssH / scale;
    const p = this.player;
    let camX = clamp(p.cx - visW / 2, 0, Math.max(0, this.world.w - visW));
    let camY = clamp(p.cy - visH / 2, 0, Math.max(0, this.world.h - visH));
    if (this.world.w < visW) camX = (this.world.w - visW) / 2;
    if (this.world.h < visH) camY = (this.world.h - visH) / 2;
    return { scale, camX, camY, w: visW, h: visH };
  }

  _rs() { return { world: this.world, player: this.player, skills: this.skills, juice: this.juice, view: this.computeView(), time: this.time, dpr: this.dpr }; }

  _step(dt) {
    this.time += dt;
    this.world._lastDt = dt;
    const view = this.computeView();
    const K = this.keys, M = this.mouse, U = this.uiHold, P = this.pad, D = this.dbgHold;
    this.input.beamHeld = K.beam || M.beam || U.beam || P.beam || D.beam;
    this.input.radialHeld = K.radial || M.radial || U.radial || P.radial || D.radial;
    this.input.moveDir = this._moveDir();
    // Boss intro: the arena is shown, the name plate slides in, and control is
    // locked for a beat so the first volley never lands before the player reads it.
    if (this.introT > 0) {
      this.introT -= dt;
      this.input.moveDir = 0; this.input.beamHeld = this.input.radialHeld = false; this.player.jumpBuffer = 0;
      if (this.introT <= 0) this.ui.hideBossIntro();
    }
    // Boss defeat spectacle: chain explosions over the corpse, then the result.
    if (this.bossDeathT > 0) {
      this.bossDeathT -= dt;
      const b = this.world.boss;
      if (b && Math.random() < dt * 14) this.juice.explode(b.x + Math.random() * b.w, b.y + Math.random() * b.h);
      this.juice.update(dt); this.world.update(dt);
      updateBeamBlast(this.world, dt); updateRadial(this.world, this.juice); // let the killing shot decay
      if (this.bossDeathT <= 0) this._win(true);
      return;
    }

    const wasGround = this.player.onGround, fallV = this.player.vy;
    this.player.update(dt, this.input, this.world);
    const pl = this.player;
    if (pl.justJumped) { this.audio.jump(); this.juice.jumpPuff(pl.cx, pl.y + pl.h); }
    if (pl.justWallJumped) { this.audio.jump(); this.juice.wallSpark(pl.wallJumpX ?? pl.cx, pl.cy, 10); }
    if (pl.justDashed) { this.audio.dash(); this.juice.dash(pl.cx, pl.cy); }
    // landing: spark dust scaled by impact speed + squash (plan B2)
    if (!wasGround && pl.onGround && fallV > 300) { this.juice.land(pl.cx, pl.y + pl.h, fallV); pl.squash = Math.min(1, fallV / 1400); this.audio.land(fallV); }
    // wall slide: a spark stream at the contact point (plan B2)
    if (pl.sliding) { this.slideT = (this.slideT || 0) - dt; if (this.slideT <= 0) { this.slideT = 0.035; this.juice.wallSpark(pl.wallDir > 0 ? pl.x + pl.w : pl.x, pl.cy + 6, 2); } }

    this.skills.update(dt, this.input, { player: this.player, world: this.world, juice: this.juice, audio: this.audio, view });
    // charged beam band → trigger switches it reaches (LOS, blocked by walls)
    if (this.world.beamBlast) this._beamSwitches();

    this.world.update(dt);
    updateEnemies(this.world, dt, this.player);
    if (this.introT <= 0) updateBoss(this.world, dt, this.player);
    updateRadial(this.world, this.juice);
    updateBeamBlast(this.world, dt);

    // passive Volt decay (may push into debt; not clamped at 0)
    if (this.player.alive) this.player.volt = Math.max(-GT.voltMax, this.player.volt - GT.voltDecayPerSec * dt);

    this._collide();

    // VOLT DEBT (feature #4): below 0 you run on borrowed power; a grace timer
    // counts down to flatline. Climb back to ≥0 (capsules) to reset it.
    const p = this.player;
    if (p.alive) {
      if (p.volt < 0) { p.debtTimer -= dt; if (p.volt <= -GT.voltMax || p.debtTimer <= 0) p.alive = false; }
      else p.debtTimer = GT.debtGrace;
    }

    // OVERPOWERED (roadmap #20): overcharge >110% → 3× speed, one-shot contact,
    // dash through walls; burns overDrain%/s until it drops below 100%.
    if (p.alive) {
      if (!p.over && p.volt > GT.overEnter) {
        p.over = true;
        this.juice.spawnLabel('OVERPOWERED', p.cx, p.cy - 46, '#ffe23a', 42);
        this.juice.flashScreen('#fff2a0', 0.5); this.juice.kick(GT.shakeBeamMax);
        this.audio.beamFire(true);
      }
      if (p.over) { p.volt = Math.max(p.volt - GT.overDrain * dt, -GT.voltMax); if (p.volt < GT.overExit) p.over = false; }
    }

    // checkpoint: remember the last ground touched (roadmap #3)
    if (p.alive && p.onGround) this.cp = { x: p.x, y: p.y };

    this.juice.update(dt);

    if (!this.player.alive) { this._die(); return; }
    if (this.world.boss && this.world.boss.dead) { this.bossDeathT = GT.bossDeathTime; this.player.invuln = 99; this.ui.hideBoss(); return; }
    if (this.world.exit && aabbOverlap(this.player.box, this.world.exit)) { this._win(false); return; }
    this._hud();
  }

  _beamSwitches() {
    const b = this.world.beamBlast;
    for (const sw of this.world.switches) if (!sw.on && aabbOverlap({ x: sw.x - 12, y: sw.y - 12, w: 24, h: 24 }, b)) { this.world.triggerSwitch(sw); this.juice.switchSpark(sw.x, sw.y); }
  }

  _collide() {
    const p = this.player, w = this.world;
    // enemy + boss projectiles vs player
    for (let i = w.projectiles.length - 1; i >= 0; i--) {
      const pr = w.projectiles[i];
      if (pr.from === 'player') continue;
      if (aabbOverlap({ x: pr.x - pr.r, y: pr.y - pr.r, w: pr.r * 2, h: pr.r * 2 }, p.box)) {
        if (p.hit(pr.dmg)) { this.juice.hit(p.cx, p.cy); this.stats.hits++; this.ui.hurt(); }
        w.projectiles.splice(i, 1);
      }
    }
    // player projectiles vs switches (LOS taps)
    for (const pr of w.projectiles) {
      if (pr.from !== 'player') continue;
      for (const sw of w.switches) if (!sw.on && aabbOverlap({ x: pr.x - pr.r, y: pr.y - pr.r, w: pr.r * 2, h: pr.r * 2 }, { x: sw.x - 12, y: sw.y - 12, w: 24, h: 24 })) { w.triggerSwitch(sw); this.juice.switchSpark(sw.x, sw.y); pr.life = 0; }
    }
    // capsule magnetism (plan B5): nearby capsules accelerate into the player
    const mR = GT.capsuleMagnetR, dt = 1 / 120;
    for (const c of w.capsules) {
      if (c.taken) continue;
      const dx = p.cx - c.x, dy = p.cy - c.y, d = Math.hypot(dx, dy);
      if (d < mR && d > 1) { c.mv = (c.mv || 0) + GT.capsuleMagnetAcc * dt; c.x += (dx / d) * c.mv * dt; c.y += (dy / d) * c.mv * dt; c.pulled = true; }
      else c.mv = 0;
    }
    // capsules
    for (const c of w.capsules) { if (!c.taken && aabbOverlap(p.box, { x: c.x - c.w / 2, y: c.y - c.h / 2, w: c.w, h: c.h })) { c.taken = true; p.addVolt(c.big ? GT.capsuleBig : GT.capsuleSmall); this.juice.capsule(c.x, c.y, c.big); this.audio.capsule(c.big); } }
    // traps
    for (const t of w.traps) if (t.armed && aabbOverlap(p.box, t)) { if (p.hit(GT.trapDrain)) { this.juice.hit(p.cx, p.cy); this.stats.hits++; this.ui.hurt(); } }
    // enemies (contact)
    for (const e of w.enemies) {
      if (!e.alive) continue;
      if (aabbOverlap(p.box, e)) {
        if (p.over) {
          // OVERPOWERED: one-shot enemies on contact, take no damage (roadmap #20)
          if (!e.shield || true) { e.alive = false; this.juice.kick(2); this.juice.enemyDie(e.x + e.w / 2, e.y + e.h / 2); }
        } else if (p.hit(GT.enemyContactDrain)) {
          this.stats.hits++; this.ui.hurt();
          this.juice.hit(p.cx, p.cy); const kn = Math.sign(p.cx - (e.x + e.w / 2)) || 1; p.vx = kn * GT.enemyContactKnock; p.vy = -260;
        }
      }
    }
    // boss body contact (immune while OVERPOWERED)
    if (w.boss && w.boss.alive && !p.over && aabbOverlap(p.box, w.boss)) { if (p.hit(GT.enemyContactDrain)) { this.juice.hit(p.cx, p.cy); p.vy = -260; this.stats.hits++; this.ui.hurt(); } }
    // dead enemies → chain-lightning from the player to the corpse + burst (once)
    for (const e of w.enemies) if (!e.alive && !e._fx) {
      e._fx = true; const ex = e.x + e.w / 2, ey = e.y + e.h / 2;
      this.juice.chainBolt(p.cx, p.cy, ex, ey);
      this.juice.enemyDie(ex, ey, e.type); this.audio.enemyDie(); this._dropCapsules(e);
    }
    // shattered breakables → crystal shards (once)
    for (const b of w.breakables) if (!b.alive && !b._fx) { b._fx = true; this.juice.crystalShatter(b); this.audio.shatter(); }
  }

  // Dead enemies drop energy capsules — at least a small one; stronger enemies
  // (tanks/turrets) give big ones so killing them refuels the Volt they cost.
  _dropCapsules(e) {
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
    const bigs = e.maxHp >= 1500 ? 2 : e.maxHp >= 100 ? 1 : 0;
    const smalls = e.maxHp >= 100 ? 1 : 1; // everyone drops at least one small
    // dropCapsule lifts drops clear of any solid so they can't end up buried.
    const push = (big) => this.world.dropCapsule(cx + (Math.random() * 2 - 1) * 22, cy + (Math.random() * 2 - 1) * 14, big);
    for (let i = 0; i < bigs; i++) push(true);
    for (let i = 0; i < smalls; i++) push(false);
  }

  // CHECKPOINT RESPAWN (roadmap #3): instead of a full restart, flicker back to
  // the last ground touched at 40% Volt — level progress (dead enemies, opened
  // gates) is kept, so death costs momentum, not the whole run.
  _die() {
    if (this.phase !== 'playing') return;
    const p = this.player;
    const dx = p.cx, dy = p.cy;
    this.audio.death(); this.audio.silenceHum && this.audio.silenceHum();
    // Boss arenas NEVER checkpoint (roadmap #3 is for platforming stages): a
    // mid-fight respawn would let you chip the boss down across deaths, since its
    // armor/relays/children/projectiles persist. And on a normal level you get
    // exactly ONE checkpoint respawn — a second death restarts the level fresh
    // at full Volt. Both cases reload the arena so nothing persists.
    if (this.world.boss || this.cpUsed) {
      this.loadLevel(this.prism_state.currentLevel);
      this.juice.death(dx, dy);
      this.player.invuln = 1.0; // brief mercy invuln on the fresh start
      this.juice.spawnLabel('RETRY', this.world.spawn.x + p.w / 2, this.world.spawn.y - 10, '#ff5c7a', 26);
      return;
    }
    // first death on a normal level → seamless checkpoint respawn
    this.juice.death(dx, dy);
    this.cpUsed = true;
    const cp = this.cp || this.world.spawn;
    this.world.projectiles = this.world.projectiles.filter((pr) => pr.from === 'player'); // clear incoming fire
    p.reset(cp.x, cp.y, this.world.facing);
    p.volt = GT.checkpointVolt;
    p.invuln = 1.0; // brief mercy invuln on respawn
    this.juice.spawnLabel('RESPAWN', cp.x + p.w / 2, cp.y - 10, '#7fd8ff', 26);
  }

  _win(boss) {
    if (this.phase !== 'playing') return;
    this.phase = 'won';
    this.juice.win(this.player.cx, this.player.cy); this.audio.win();
    const i = this.prism_state.currentLevel;
    if (i + 1 >= this.prism_state.unlockedCount) this.prism_state.unlockedCount = Math.min(LEVELS.length, i + 2);
    this._save();
    const hasNext = i + 1 < LEVELS.length;
    const acts = [];
    if (hasNext) acts.push({ label: 'Next', onClick: () => this.loadLevel(i + 1) });
    acts.push({ label: 'Replay', alt: true, onClick: () => this.loadLevel(i) });
    acts.push({ label: 'Levels', alt: true, onClick: () => this.openLevels() });
    const t = this.time | 0;
    const stats = [
      { label: 'Time', value: `${(t / 60) | 0}:${String(t % 60).padStart(2, '0')}` },
      { label: 'Volt left', value: `${Math.max(0, Math.round(this.player.volt))}%` },
      { label: 'Hits taken', value: String(this.stats.hits) }
    ];
    this.ui.showMessage(boss ? 'BOSS DOWN' : 'EXTRACTED', boss ? 'system purged' : 'stage clear', 'win', acts, stats);
  }

  // ── verification API ──
  installDebugApi() {
    const self = this;
    window.__prism = {
      get engine() { return self; }, get world() { return self.world; }, get player() { return self.player; },
      snapshot() {
        const p = self.player, b = self.world.boss;
        return {
          level: self.prism_state.currentLevel, levelNum: self.prism_state.currentLevel + 1, name: LEVELS[self.prism_state.currentLevel].name,
          phase: self.phase, time: +self.time.toFixed(2),
          player: { x: +p.x.toFixed(1), y: +p.y.toFixed(1), vx: +p.vx.toFixed(0), vy: +p.vy.toFixed(0), onGround: p.onGround, wallDir: p.wallDir, dashing: p.dashing, alive: p.alive },
          volt: +p.volt.toFixed(1), enemiesAlive: self.world.enemiesAlive(),
          boss: b ? { armor: b.armor, alive: b.alive, dead: b.dead } : null,
          projectiles: self.world.projectiles.length, beamBlast: !!self.world.beamBlast, radial: !!self.world.radial,
          dead: self.phase === 'dead', won: self.phase === 'won', unlocked: self.prism_state.unlockedCount
        };
      },
      loadLevel: (i) => self.loadLevel(i),
      tick: (dt = 1 / 120, n = 1) => { const a = !self.ui.isModalOpen(); for (let k = 0; k < n; k++) if (a && self.phase === 'playing') self._step(dt); },
      pin: (x, y) => { const p = self.player; p.x = x; p.y = y; p.vx = 0; p.vy = 0; },
      setMove: (d) => { self.uiMove = d; },
      jump: () => self._jumpInput(), dash: () => self.player.tryDash(),
      hold: (which, v) => { if (which === 'beam') self.dbgHold.beam = v; else self.dbgHold.radial = v; },
      skipIntro: () => { self.introT = 0; self.ui.hideBossIntro(); },
      addVolt: (d) => self.player.addVolt(d), setVolt: (v) => { self.player.volt = v; },
      win: () => self._win(!!self.world.boss), die: () => { self.player.volt = 0; self.player.alive = false; }
    };
    return window.__prism;
  }
}


// ── c3-entry.js ──────────────────────────────────────────────
// c3-entry.js — single boot path for BOTH targets. Creates a full-bleed canvas,
// starts the engine, installs the debug API. In volt-flicker the global
// `runOnStartup` exists (boot when the runtime is ready); in the standalone
// harness it doesn't, so we boot on DOMContentLoaded. The engine itself never
// touches any volt-flicker API, so identical code runs in both.


const startPrism = () => {
  if (window.__prismGame) return;
  const canvas = document.createElement('canvas');
  canvas.id = 'prism-canvas';
  // z-index must sit ABOVE volt-flicker's own runtime canvas/shell, or Preview shows
  // a blank C3 canvas over our game. A huge z-index guarantees we're on top in
  // both the harness (no other canvas) and inside volt-flicker.
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block;z-index:2147483000;touch-action:none;background:#e9edf1';
  document.body.appendChild(canvas);
  const game = new Game(canvas);
  window.__prismGame = game;
  game.installDebugApi();
  game.boot(document.body);
};

if (typeof runOnStartup === 'function') {
  // volt-flicker: boot once the runtime is ready. Wrapped in try/catch so a boot
  // throw surfaces in the console instead of silently leaving a blank canvas.
  // eslint-disable-next-line no-undef
  runOnStartup(async () => {
    try { startPrism(); }
    catch (e) { console.error('[Prism] boot failed', e); }
  });
} else if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startPrism);
  else startPrism();
}


})();
