// tuning.js — Volt economy, movement feel, and palette for Project Volt-Ball.
// World units are virtual pixels; the camera shows a VIEW_H-tall window scaled to
// the device, so the game is resolution-independent (see render.js / game.js).

export const TUNING = {
  // ── Graphics tier (quality.js; set at run time, never authored; `lite` is further down) ──
  minimal: false,        // the minimum tier (#perf-3): ~30 drawn frames a second, no screen-wide glows, a quarter of the sparks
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
  costBeamTap: 1.5,      // (was 2.5 at 10 damage: a first-timer tapping at a turret ran dry long before it fell — fit test 0.5.1)
  costBeamMax: 35,       // Max Power Discharge (the charge stops at what you can afford: chargeReserve)
  lastStandBelow: 25,    // LAST STAND: an emptying shot fired under this much Volt...
  lastStandLeft: 5,      // ...leaves you here instead of killing you, once...
  lastStandReset: 30,    // ...and is re-armed once you climb back above this
  costRadialTap: 5,
  costRadialMax: 30,
  debtGrace: 1.6,        // seconds you survive on borrowed power while Volt < 0 (feature #4)
  // ── Overpowered state (roadmap #20 — the jam-theme core) ──
  voltOverMax: 150,      // capsules can overcharge Volt up to here
  overEnter: 110,        // surpass this → OVERPOWERED
  overExit: 100,         // drains until below this, then it ends
  overDrain: 5,          // %/s burned while overpowered
  overSpeedMult: 1.755,  // 75 % faster than a walk (the 1.35 it was, plus 30 %; at 3× it skipped the whole stage)
  overKills: 2,          // it ends after this many contact kills, back to a normal 100 %
  // ── Checkpoint (roadmap #3) ──
  checkpointVolt: 40,    // respawn Volt at the last ground touched
  // Damage is deliberately LOWER than the shot costs (smash-hit plan A1): Volt
  // should drain through the player's own spending decisions, not through
  // incidental bumps (was 20/18/9/8 → a single bump ate a max-shot's worth).
  trapDrain: 14,         // trap contact
  zapDrain: 26,          // a charged field touched without a dash: a heavy bite, and it throws you back out
  enemyContactDrain: 10, // generic enemy/hazard contact
  bossDiveDrain: 16,     // a boss's telegraphed dive / wall-dash body (diver, overlord)
  slamMult: 1.35,        // a SLAM hurts this much more: its falling body and both shockwaves (owner, 2026-11-29)
  slamGrounded: 1.15,    // ...and leaves the boss stuck on the floor this long: the floor fighter's opening
  slamFloorForce: 2.6,   // a player who has stayed on the floor this long gets a slam next
  floorRefundFinale: 0.62,
  slamRise: 0.85,        // the wind-up above the ball...
  slamRiseFloor: 0.72,   // ...shorter against one who fights from the floor, and then it comes twice
  floorRefund: 0.5,      // a shot from the floor wins back this share of a high one's energy: the floor is the hard way
  rampageAt: 0.5,        // share of health gone that sets a boss off, once
  rampageTime: 8,        // seconds it rages
  chickDrain: 3,         // a boss's little helper: more nuisance than harm
  chickSpeed: 165,
  chickMax: 3,
  chickEvery: 4.5,
  // ── the airship stage (flight.js) ──
  laserDrain: 13, rocketDrain: 11, airShellDrain: 9,
  // ── the picked foes (stages 4+, newFoes.js) ──
  moleRange: 320, molePull: 230, moleWind: 0.55, molePullTime: 1.8, moleDown: 1.5,
  mirrorTurn: 1.5, mirrorDrain: 14,
  jellyZap: 8,
  runnerAggro: 360, runnerSpeed: 250, runnerFuse: 2.0, runnerBlast: 120, runnerDrain: 16,
  snailSee: 420, snailSpit: 2.8, snailSpitDrain: 8,
  spiderRange: 400, spiderEvery: 4.2, plugSpeed: 320, plugDrain: 4, tetherLen: 190, tetherTime: 3.2,
  mimicSnap: 46, mimicDrain: 12, mimicSpeed: 130,
  wheelSpeed: 170, wheelStun: 1.5,
  // ── later-stage foes (levels 5+) ──
  bomberHp: 24,
  bomberInterval: 1.9,   // a bomb at most this often, and only when the ball is nearly under it
  bombDrain: 11,
  bombRadius: 72,
  swarmHp: 24,           // three quick shots, two quick bursts, or one real charge
  swarmSpeed: 175,       // the ball can outrun it for a while; it never gives up
  swarmWake: 520,
  swarmDrain: 6,         // % of Volt per tick...
  swarmEvery: 1.0,       // ...once a second while it is on you
  bruteHp: 1000,         // the foreman (stage 7 mini-boss): about 11 punches, or four full charges
  bruteDrain: 14,
  bossBulletDrain: 7,
  enemyBulletDrain: 6,   // turret/shooter bullet
  // the guard (shielded) once its bubble is popped: small, slow, weak shots at the ball, so the little jet-pack pilot that is left
  // reads as a foe still to beat (owner, 3 Dec 2026: almost every player took it for a harmless leftover and waited at its door)
  guardShotDrain: 3, guardShotEvery: 1.7, guardShotSpeed: 240, guardShotRange: 560, guardShotFirst: 0.9,
  capsuleMagnetR: 120,   // capsules within this range drift to the player (B5)
  capsuleMagnetAcc: 2400,
  crackDropHomeDelay: 0.7, // boss-crack capsules hang for this long, then home on the player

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
  // ── stage set pieces (hazards.js) ──
  crumbleDelay: 0.45,    // a crumbling slab holds this long once stood on
  crumbleBack: 2.6,      // ...and is gone this long
  updraftLift: 4200,     // upward accel inside a storm updraft (beats gravity 2600)
  crystalRegrow: 2.2,    // a spent spark crystal is back after this many seconds (hazards.js)
  updraftMax: 700,       // the updraft's top rising speed
  strikeWarn: 0.9,       // a sky strike's telegraph
  strikeHit: 0.22,       // ...and how long the bolt stands
  strikeDrain: 16,       // Volt a strike takes
  strikeEnemyDmg: 400,   // a strike fries what stands in it (lure enemies in)
  chaseDrain: 60,        // Volt per second inside the blackout wall
  chaseRespawnGap: 700,
  gridMin: 75,           // a grid tap charges you up to this (never beyond)
  gridRate: 45,          // ...at this many % per second
  gridReach: 60,         // half-width of a tap's glow  // after a respawn the wall restarts this far behind you
  wallSlideSpeed: 220,
  wallJumpVX: 520,
  wallJumpVY: 820,
  wallStickTime: 0.12,
  // TOUCH WALL JUMPS (owner, 4 Dec 2026: jump is a button again; Poki recordings showed phone players unable to steer a wall
  // jump). On a touch pad only (input.wallAssist), so the jump button alone climbs a chimney:
  wallReach: 12,         // a stone face this close counts as the wall (no push into it needed)
  wallKickHold: 0.2,     // after a wall jump the kick carries the ball this long, whatever the stick says (reaches the other wall)
  wallStickTimeTouch: 0.2, // the wall's grace, on touch
  dashSpeed: 1050,
  dashTime: 0.16,
  dashCooldown: 0.30,
  dashDoubleTapWindow: 0.26,
  hitInvuln: 0.9,        // i-frames after taking damage

  // ── Skill 1: Plasma Beam ──────────────────────────────────────────────
  beamDeadzone: 0.1,     // the charge starts to grow here: a shorter press is the weakest bolt
  beamMinHold: 0.5,      // legacy threshold (unused since beam is charge-scaled)
  beamMaxHold: 2.5,      // full Max Power
  beamTapSpeed: 1500,    // tap projectile speed (u/s)
  beamTapDmg: 25,
  beamTapRange: 360,
  beamMaxDmg: 1000,      // 40× a tap
  // a charge short of Max Power tops out here. Damage per Volt rises with the charge — tap 16.7, half 17.1, full 28.6 — so
  // holding stays the smart play while tapping still gets a first-timer through
  beamChargeDmgMax: 600,
  bigShotBase: 2 / 3,     // a full charge, or one past half, costs this share of its price up front; the last third only on a hit
  bigShotAbove: 0.5,      // (the charge fraction a shot must be past to count as big)
  // A foe or crystal wall tougher than a part charge (above `softenAbove`) only ever fell to a full Max Power: first-timers
  // tapped at it until they ran dry (fit test 0.5.1: 40 % of sessions died of an empty bar in stage 1). They keep this
  // share of their health, so taps and part charges take them too. Mini-bosses with their own rules (brute, siege) keep theirs.
  softenAbove: 500,
  softenMul: 0.62,
  // the first stages forgive: every life respawns at the last checkpoint with this much Volt, never a full restart
  gentleVolt: 60,
  recoilBeamMin: 220,    // feature #3: knockback from a low charge
  recoilBeamMax: 950,    // knockback from a Max Power shot (beam-jump)
  recoilBeamLift: 0.2,   // fraction of recoil applied upward (gain air)
  recoilRadial: 760,     // upward pop from a charged radial (omnidirectional)
  beamMaxThick: 0.55,    // fraction of view height the max beam covers
  beamMaxDuration: 0.5,  // how long the max beam stays lethal
  beamChargeThickMin: 40, // a charged shot is a FAT beam: its hit area reads and forgives // mid-charge visual thickness range
  beamChargeThickMax: 150,
  beamDmgPad: 24,        // damage band extends this far BEYOND the visible beam edge
                         // so the WHOLE laser connects (overpowered), not just the core

  // ── Skill 2: Radial Discharge ─────────────────────────────────────────
  radialTapRadius: 150,
  radialMaxRadius: 470,  // a full burst: most of the screen around you (its edge stays in view), never the whole stage
  radialBossTap: 0.04,   // share of one boss health bar: a tap...
  radialBossMin: 0.12,   // ...a charged wave from its weakest...
  radialBossMax: 0.35,   // ...to its fullest (it needs no aim and passes walls, so it stays well under the full shot's whole bar)
  radialTapDmg: 14,
  radialMinHold: 0.0,
  radialMaxHold: 1.6,
  radialMaxDuration: 0.6,
  radialDmgMax: 40,

  // ── Enemies / boss ────────────────────────────────────────────────────
  enemyHp: 12,
  enemyHpScale: 1,       // difficulty.js scales every foe's health
  bossArmorBonus: 0,     // ...and adds armour plates to every boss
  difficulty: 'easy',
  bossRate: 1,           // multiplies every boss firing interval (difficulty.js)
  bossWindow: 1,         // multiplies the Warden's exposed window
  bossExtraBullets: 0,   // extra bullets in a boss fan
  enemyContactKnock: 260,
  shooterHp: 900,        // armored turret — only a full Max Power shot one-kills it
  shooterFireInterval: 1.5,
  enemyBulletSpeed: 230,
  breakableHp: 40,       // breakable wall — a charged/max shot or radial smashes it
  // ── enemy variety (roadmap #7) ──
  chargerHp: 50,         // rusher — sprints at you, dies fast
  chargerSpeed: 380,
  chargerAggro: 560,     // horizontal aggro range
  chargerWindup: 0.45,   // crouch + drill rev before a rush (the telegraph)
  chargerAccel: 950,     // how fast it changes its mind: it overshoots and comes round again
  chargerRamWindup: 0.22,// ...and the short rev before it rams a ball that has just landed
  chargerRam: 1.25,      // ramming speed, as a share of its rush
  chargerRamTime: 0.9,
  chargerStandOff: 90,   // under a ball in the air it keeps this far to one side, never hidden beneath it
  turretRange: 760,         // a turret wakes only this close (about a screen): none fires from off the map
  turretBurst: 3,        // the pedestal gatling fires this many cannonballs per volley
  turretBurstGap: 0.16,
  turretBurstInterval: 2.1,
  turretBallDrain: 5,    // per ball (a whole burst ≈ one old bullet and a half)
  tankFireInterval: 2.6, // the tank lobs a shell this often while the player is in range
  tankRange: 620,
  tankShellGrav: 900,
  shieldedHp: 36,        // shielded foe — a shot only grazes it (shieldLeak) until a Radial pops the shield
  shieldLeak: 0.2,       // the share of a shot's damage that gets through a foe's shield
  // ── hit/kill feedback + boss telegraph (roadmap #5, #10) ──
  hitstopKill: 0.05,     // freeze on every kill (~3 frames)
  // Arc Mortar (Gunner's weapon, roadmap Phase 4)
  mortarCost: 6,         // Volt % per shell
  mortarRepeat: 0.38,    // auto-repeat while the shot button is held
  mortarSpeedX: 430, mortarSpeedY: 640, mortarGravity: 1500,
  mortarRadius: 78,      // blast radius
  mortarDmg: 60,         // kills walkers / floaters / chargers / shielded foes; turrets and crystals still need Max Power
  // Storm Feather (Diver's weapon)
  featherCost: 5,
  featherSpeed: 900, featherSpread: 0.32, // radians off level for the upper / lower dart
  featherChip: 0.03,     // boss bar share per dart (all three can land: 0.09 a volley)
  mortarChip: 0.09,      // boss bar share per shell blast
  coilChip: 0.12,        // boss bar share per pass (out, and back: 0.24 a throw)
  coilCatchRefund: 0.5,  // catching the coil gives back half its cost
  // Volt a boss gives back per BAR of damage. The full shot is the earner; everything else pays back less than it costs,
  // so no attack can feed itself.
  bossRefundShot: 45,
  // No free spot: hold within `bossCampRadius` of one place this long and the boss marks a sky strike on you (step out, or stand
  // under a ledge). Harder settings wait less.
  bossCampAfter: 3.0,    // one full charge (2.5 s) fits; a second one from the same spot does not
  bossCampDrain: 22,
  bossCampRadius: 70,
  bossRefundOther: 14,
  featherDmg: 20,        // per dart per enemy (pierces)
  // Boomer Coil (Warden's weapon): a loop of radius speed/turn ≈ 230 units
  coilCost: 6,
  coilSpeed: 720, coilTurn: 3.1, coilLife: 2.0, // ~2 s ≈ one full loop back past the thrower
  coilDmg: 30,
  // Energy tanks (Mega Man 2's E-tanks, roadmap Phase 5): found once each, carried, spent to refill
  tankMax: 4,            // carried at most
  comboWindow: 1.5,      // kills / capsules within this many seconds climb the SFX scale
  dmgNumberMin: 30,      // only hits at least this big show a damage number
  hitstopBoss: 0.12,     // freeze on a boss armor crack
  slowmoBossTime: 0.45,  // real-seconds of slow-mo after an armor crack
  slowmoScale: 0.32,     // gameplay time scale during slow-mo
  bossTelegraph: 0.5,    // wind-up flash before each volley
  // ── bloom post-process (roadmap #8) ──
  bloom: true,
  bloomScale: 0.35,      // offscreen resolution fraction
  bloomBlur: 7,          // px blur on the downsampled copy
  bloomAlpha: 0.55,      // additive strength
  lite: false,           // the reduced-effects tier of weak devices (quality.js)
  bossArmorShots: 3,     // fully-charged max-power hits to win
  bossBulletSpeed: 240,
  bossBulletDmg: 7,
  bossHintDeaths: 2,        // deaths in one boss arena before the coaching hint shows
  bossHintTime: 9,          // seconds the hint stays (it also clears on the first crack)
  bossIntroTime: 1.6,       // name-plate + control lock at the start of a boss arena (D3)
  bossDeathTime: 1.6,       // chain-explosion spectacle before the result card (D3)
  // ── boss archetypes (distinct MMX-style brains, not just tiers) ──
  //   gunner (L3) · diver (L6) · warden (L9, relay-shield) · overlord (L12)
  // the finale (L12, Overlord): its pressure, tuned by sim so a death is a mistake, not a toll
  overlordDashDrain: 26,    // its wall-dash body: the one thing the fight asks you to dodge
  overlordCling: 2.1,       // seconds on a wall before it winds up the dash
  overlordSwarmMax: 2,      // gun drones alive at once
  overlordSwarmEvery: 3.8,  // seconds between drones
  overlordFireEvery: 0.95,  // aimed fan while it holds a wall
  overlordSparkEvery: 0.16, // ceiling sparks shed while it dashes
  bossDiveWind: 0.7,        // wind-up before a diver/overlord charge (locks the lane)
  bossDiveSpeed: 760,       // horizontal charge speed across the arena
  bossBoomerangTurn: 2.4,   // rad/s the warden's boomerangs curve (out + back)

  // ── Lightning art (plan B) ──
  arcSurfaceBase: 90,    // surface-arc reach at 0% Volt …
  arcSurfaceVolt: 110,   // … plus this much at 100%
  arcEnemyR: 150,        // core snaps a warning bolt to enemies this close
  arcRefresh: 0.07,      // seconds between arc re-rolls (flicker rate)

  // ── Juice (kept subtle on purpose) ────────────────────────────────────
  shakeCap: 4,
  shakeBeamTap: 1.5,
  shakeBeamMax: 4,
  shakeHit: 3,
  shakeDeath: 4,
  // a full charge that CONNECTS: its own channel on top of the capped shake (the release alone already sits at the cap)
  shakeImpact: 3.5,      // peak, in screen px
  shakeImpactTime: 0.22, // s; outlasts the release's kick (~0.11 s), so the hit reads apart from the shot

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

// ── ONBOARDING RELIEF, by place in play order (1-based) ─────────────────────
// The 0.6.1 fit test (P4D, 592 desktop loads, 3 Dec 2026): on the three gentle stages an empty bar ended as many lives as every
// enemy together (Gap Run: 68 sessions ran dry, 52 more were saved by an automatic tank). The owner's call: every ACTION (shot,
// charge, discharge, dash, weapon, Bolt) costs 30 % less on stages 1–3 and 15 % less on stage 4; from stage 5 on the normal price.
// Hits, traps and the passive drain are untouched: it is the spending that teaches, not the bar that starves.
export const ACTION_COST_RELIEF = { 1: 0.7, 2: 0.7, 3: 0.7, 4: 0.85 };
/** The multiplier on every action's Volt cost at stage `pos` (1-based play order). */
export const actionCostMul = (pos) => ACTION_COST_RELIEF[pos | 0] ?? 1;
/** Stages (1-based play order) where an empty bar never ends a life: the carried tanks go first, then the ball revives where it
 *  stands (owner, 3 Dec 2026: Spark is where 54 % of the fit test's players left; nobody should lose a life there). */
export const REVIVE_IN_PLACE_UNTIL = 1;
