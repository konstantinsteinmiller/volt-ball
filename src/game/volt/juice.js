// juice.js — particles + a DELIBERATELY SUBTLE screen-shake (earlier build was
// "abnormally strong"; capped hard here). Electric, capsule, explosion and boss
// bursts; a brief flash on big events. No constant tremble.

import { createCallouts, say, updateCallouts, clearCallout, CALLOUT_FONT } from './callouts.js';
import { TUNING } from './tuning.js';
import { ParticlePool, rng, rrange, clamp, TAU } from './core.js';

const JC = TUNING.col;
// the parts a destroyed robot throws (rig sheets), as [part, size in box-heights]
// cosmetic dice: new effects never draw from the seeded gameplay rng (a sim's outcome must not move with the art)
const fx = (a, b) => a + Math.random() * (b - a);
const RIG_DEBRIS = {
  patrol: [['walker-leg', 0.6], ['walker-leg', 0.6]],
  shooter: [['turret-gun', 0.42]],
  float: [['drone-rotor', 0.2]],
  tank: [['tank-turret', 0.5]],
  charger: [['charger-drill', 0.45], ['charger-leg', 0.5]],
  shielded: [['guard-arm', 0.6], ['guard-leg', 0.6]]
};
// painted burst flipbooks (fx sheet, scripts/art/volt/sheets.mjs)
const DEATH_FX = ['fx/death-1', 'fx/death-2', 'fx/death-3', 'fx/death-4'];
const CRACK_FX = ['fx/crack-1', 'fx/crack-2', 'fx/crack-3', 'fx/crack-4'];
export const HIT_FX = ['fx/hit-1', 'fx/hit-2', 'fx/hit-3', 'fx/hit-4'];

export class Juice {
  constructor() {
    this.particles = new ParticlePool(1200);
    this.reduced = false; // Options → reduced motion (set by the host)
    /** @type {((key: string) => string) | null} */
    this.tr = null;       // i18n for canvas labels (set by the host)
    this.callouts = createCallouts(); // the comic voice over the hero's head
    try { document.fonts?.load(`40px ${CALLOUT_FONT}`); } catch { /* the fallback face stands in */ }
    this.reset();
  }
  reset() {
    this.shake = 0; this.flash = 0; this.flashCol = '#ffffff'; this.freezeT = 0; this.slowmoT = 0; this.slowmoScale = 1; this.labels = []; this.particles.clear(); if (this.callouts) clearCallout(this.callouts);
    this.bolts = [];   // transient world-space lightning bolts {x0,y0,x1,y1,life,maxLife,w,col,seed} (plan B5)
    this.scorches = []; // fading wall scorch marks where a beam stopped (plan B3)
    this.rings = [];    // expanding shock rings {x,y,r0,r1,life,maxLife,col,w} (muzzle recoil, plan B3)
    this.debris = [];   // tumbling boss armor plates {x,y,vx,vy,a,va,w,h,col,life,maxLife} (plan D3)
    this.puffs = [];    // painted burst sprites {key,x,y,size,a,life,maxLife} (the Storm Ink art layer)
    this.impactT = 0; this.impactA = 0; this.impactDir = 1; // the full charge's hit punch (impact)
  }

  // A full charge connected: a short damped punch along the shot. Not part of `shake`, whose cap the release has
  // already filled. A second call restarts it and never adds, so many foes (or two shots) cannot pile up.
  impact(dir = 1) {
    this.impactT = TUNING.shakeImpactTime;
    this.impactA = TUNING.shakeImpact * (this.reduced ? 0.25 : 1);
    this.impactDir = dir < 0 ? -1 : 1;
  }
  // no dice: neither the seeded gameplay rng nor a sim may notice it
  impactOffset() {
    if (this.impactT <= 0) return { x: 0, y: 0 };
    const k = this.impactT / TUNING.shakeImpactTime, a = this.impactA * k * k, ph = (1 - k) * TAU * 3;
    return { x: this.impactDir * Math.cos(ph) * a, y: Math.sin(ph) * a * 0.5 };
  }

  // Muzzle recoil (plan B3): a ring pulse at the player and dust kicked back
  // opposite the fire direction, scaled by charge.
  muzzle(x, y, dir, k) {
    if (this.rings.length > 7) this.rings.shift();
    this.rings.push({ x, y, r0: 8, r1: 34 + k * 70, life: 0.16 + k * 0.14, maxLife: 0.16 + k * 0.14, col: k >= 1 ? '#ffffff' : JC.beamHot, w: 2 + k * 3 });
    for (let i = 0; i < 4 + k * 10; i++) {
      this.particles.spawn({ x: x - dir * rrange(4, 12), y: y + rrange(-8, 14), vx: -dir * rrange(120, 260 + k * 380), vy: rrange(-90, 40), life: rrange(0.14, 0.32 + k * 0.2), size: rrange(1.5, 3.5), color: i % 2 ? JC.arc : JC.voltHi, grav: 500, additive: true, drag: 3 });
    }
  }
  // Arc Mortar burst: a hot ring the size of the blast, sparks and a short shake.
  blast(x, y, r) {
    if (this.rings.length > 7) this.rings.shift();
    this.rings.push({ x, y, r0: 10, r1: r, life: 0.32, maxLife: 0.32, col: '#ffb23a', w: 5 });
    this.particles.burst(x, y, 22, { color: '#ffd27a', speedMin: 120, speedMax: 420, grav: 700, lifeMin: 0.2, lifeMax: 0.55, sizeMin: 2, sizeMax: 5, additive: true, drag: 1.6 });
    this.flashScreen('#ffcf80', 0.12);
    this.kick(2.4);
  }
  // Run dust on a sharp direction change (plan B2): sparks thrown from the
  // planted foot, away from the new heading.
  turnDust(x, y, dir) {
    for (let i = 0; i < 6; i++) this.particles.spawn({ x: x - dir * 6, y, vx: -dir * rrange(60, 200), vy: -rrange(20, 120), life: rrange(0.12, 0.3), size: rrange(1.5, 3), color: i % 2 ? JC.voltHi : JC.arc, grav: 700, additive: true, drag: 3 });
  }
  footDust(x, y) {
    this.particles.spawn({ x, y, vx: rrange(-40, 40), vy: -rrange(10, 50), life: rrange(0.1, 0.2), size: rrange(1, 2.2), color: JC.arc, grav: 400, additive: true, drag: 4 });
  }
  // A painted burst (art layer). `frames` is one sprite key or a FLIPBOOK of keys
  // shown in order over its life (a painted burst sheet: every frame a different
  // moment, so painter drift reads as the effect evolving — ANIMATE.md);
  // `fallback` is the single sprite used while the flipbook is not painted.
  // Drawn only when a sprite exists; the particles underneath play either way.
  puff(frames, x, y, size, life = 0.42, fallback = null) {
    if (this.puffs.length > 10) this.puffs.shift();
    this.puffs.push({ frames: Array.isArray(frames) ? frames : [frames], fallback, x, y, size, a: (Math.random() - 0.5) * 0.6, life, maxLife: life });
  }
  // Boss armor crack (plan D3): the plate tears off and tumbles away with gravity.
  armorDebris(x, y, col) {
    for (let i = 0; i < 6; i++) {
      if (this.debris.length > 17) this.debris.shift();
      this.debris.push({ x: x + rrange(-30, 30), y: y + rrange(-16, 10), vx: rrange(-420, 420), vy: rrange(-620, -220), a: rng() * TAU, va: rrange(-14, 14), w: rrange(12, 22), h: rrange(6, 11), col, life: 1.6, maxLife: 1.6 });
    }
    this.particles.burst(x, y, 20, { color: '#ffd23c', speedMin: 160, speedMax: 560, grav: 900, lifeMin: 0.2, lifeMax: 0.6, sizeMin: 1.5, sizeMax: 3.5, additive: true, drag: 1.2 });
  }
  // A damage number for big hits only (plan B5). Digits are script-neutral, so
  // they need no translation; the label pool is the one the i18n labels use.
  spawnNumber(n, x, y, color = '#fff6c8', size = 24) {
    if (this.labels.length > 10) this.labels.shift();
    this.labels.push({ text: String(n), x, y, vy: -70, life: 0.8, maxLife: 0.8, wob: 0, size, color });
  }

  // ── lightning-art events (plan B) ──
  chainBolt(x0, y0, x1, y1, col = JC.arc, w = 3, life = 0.22) {
    if (this.bolts.length > 24) this.bolts.shift();
    this.bolts.push({ x0, y0, x1, y1, life, maxLife: life, w, col, seed: (rng() * 1e9) | 0 });
  }
  // the hero ARRIVES as a lightning strike out of the sky (stage start, respawn,
  // continue): a fat bolt down to the spot, a white flash, a ground ring, sparks
  arrive(x, y) {
    this.chainBolt(x + fx(-60, 60), y - 760, x, y, JC.arc, 9, 0.34);
    this.chainBolt(x + fx(-120, 120), y - 640, x, y - 30, JC.beamHot, 3, 0.26);
    this.rings.push({ x, y, r0: 6, r1: 120, life: 0.4, maxLife: 0.4, col: JC.arc, w: 5 });
    this.kick(5); this.flashScreen('#fff8dc', 0.35);
    this.particles.burst(x, y - 6, 26, { color: JC.beamHot, speedMin: 120, speedMax: 520, grav: 900, lifeMin: 0.25, lifeMax: 0.7, sizeMin: 2, sizeMax: 5, additive: true, drag: 1.2 });
  }
  // LAST STAND: the shot that should have emptied you did not: a heartbeat of slow
  // motion, a white-gold flash, a ring snapping IN to the hero, the words over it
  lastStand(x, y) {
    this.slowmo(0.45, 0.35); this.kick(6); this.flashScreen('#fff3b0', 0.5);
    this.rings.push({ x, y, r0: 150, r1: 10, life: 0.45, maxLife: 0.45, col: '#ffd23a', w: 6 });
    this.spawnLabel('volt.fx.lastStand', x, y - 46, '#ffd23a', 30);
    this.particles.burst(x, y, 24, { color: JC.beamHot, speedMin: 80, speedMax: 380, lifeMin: 0.3, lifeMax: 0.8, sizeMin: 2, sizeMax: 5, additive: true, drag: 1.4 });
  }
  // ── stage set pieces (hazards.js) ──
  spring(x, y) {
    this.say('whee');
    this.kick(2);
    this.rings.push({ x, y, r0: 6, r1: 70, life: 0.25, maxLife: 0.25, col: JC.arc, w: 4 });
    this.particles.burst(x, y, 14, { color: JC.beamHot, speedMin: 120, speedMax: 360, grav: 900, lifeMin: 0.2, lifeMax: 0.5, sizeMin: 2, sizeMax: 4, additive: true, drag: 1.2 });
  }
  crystal(x, y) {
    this.kick(2);
    this.rings.push({ x, y, r0: 8, r1: 78, life: 0.26, maxLife: 0.26, col: '#8fe0c8', w: 5 });
    this.particles.burst(x, y, 16, { color: '#8fe0c8', speedMin: 110, speedMax: 320, lifeMin: 0.2, lifeMax: 0.5, sizeMin: 2, sizeMax: 4, additive: true, drag: 2 });
  }
  crystalBack(x, y) { this.particles.burst(x, y, 7, { color: '#8fe0c8', speedMin: 30, speedMax: 100, lifeMin: 0.2, lifeMax: 0.4, sizeMin: 2, sizeMax: 3, additive: true, drag: 2.4 }); }
  crumble(s) {
    this.kick(2);
    for (let i = 0; i < 6; i++) {
      if (this.debris.length > 17) this.debris.shift();
      this.debris.push({ x: s.x + Math.random() * s.w, y: s.y + Math.random() * s.h, vx: (Math.random() - 0.5) * 200, vy: -Math.random() * 200, a: Math.random() * 6, va: (Math.random() - 0.5) * 10, w: 10 + Math.random() * 14, h: 8 + Math.random() * 8, col: '#28324c', life: 1.1, maxLife: 1.1 });
    }
    this.particles.burst(s.x + s.w / 2, s.y + s.h / 2, 12, { color: '#e8dcc0', speedMin: 40, speedMax: 180, grav: 700, lifeMin: 0.3, lifeMax: 0.7, sizeMin: 2, sizeMax: 4, drag: 1 });
  }
  // a hostile shot caught in a full charge: it bursts into sulfur sparks and a puff
  pulverise(x, y, big) {
    this.puff(HIT_FX, x, y, big ? 70 : 44, 0.26);
    this.rings.push({ x, y, r0: 4, r1: big ? 60 : 36, life: 0.2, maxLife: 0.2, col: JC.arc, w: 3 });
    this.particles.burst(x, y, big ? 16 : 9, { color: JC.beamHot, speedMin: 90, speedMax: 340, lifeMin: 0.15, lifeMax: 0.4, sizeMin: 2, sizeMax: 4, additive: true, drag: 1.6 });
  }
  gridOn(x, y) {
    this.say('saved');
    this.kick(3);
    this.rings.push({ x, y, r0: 10, r1: 150, life: 0.5, maxLife: 0.5, col: JC.radial, w: 5 });
    this.rings.push({ x, y, r0: 10, r1: 90, life: 0.35, maxLife: 0.35, col: JC.arc, w: 4 });
    this.particles.burst(x, y, 24, { color: JC.arc, speedMin: 80, speedMax: 340, lifeMin: 0.3, lifeMax: 0.8, sizeMin: 2, sizeMax: 4, additive: true, drag: 1.4 });
  }
  crumbleBack(s) { this.particles.burst(s.x + s.w / 2, s.y, 8, { color: JC.arc, speedMin: 30, speedMax: 120, lifeMin: 0.2, lifeMax: 0.5, sizeMin: 2, sizeMax: 3, additive: true, drag: 2 }); }
  strike(x, y) {
    this.kick(7); this.flashScreen('#fff8dc', 0.35);
    this.rings.push({ x, y, r0: 10, r1: 130, life: 0.35, maxLife: 0.35, col: JC.arc, w: 6 });
    this.particles.burst(x, y, 30, { color: JC.beamHot, speedMin: 120, speedMax: 520, grav: 1100, lifeMin: 0.25, lifeMax: 0.7, sizeMin: 2, sizeMax: 5, additive: true, drag: 1 });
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
  // `key` is an i18n key (volt.fx.*); the host injects `tr` (vue-i18n t).
  /** A chain count or a rush progress mark: digits, so no translation. */
  combo(x, y, n) {
    this.labels.push({ text: typeof n === 'number' ? `×${n}` : n, x, y, vy: -52, life: 1.1, maxLife: 1.1, wob: 0, size: typeof n === 'number' ? Math.min(46, 26 + n * 4) : 34, color: '#5ff0e0' });
  }

  spawnLabel(key, x, y, color = '#ffe23a', size = 34) {
    const text = this.tr ? this.tr(key) : key;
    this.labels.push({ text, x, y, vy: -46, life: 1.3, maxLife: 1.3, wob: Math.random() * TAU, size, color });
  }

  // roadmap #5/#10: brief full-freeze (hitstop) + cinematic slow-mo. game.js
  // consumes freezeT/slowmoT each frame (they tick on REAL time, not game time).
  // `reduced` (Options → reduced motion) quarters the shake, softens flashes,
  // halves the hit-stop and drops the slow-mo.
  hitstop(t) { this.freezeT = Math.max(this.freezeT, this.reduced ? t * 0.5 : t); }
  slowmo(t, scale) { if (this.reduced) return; this.slowmoT = Math.max(this.slowmoT, t); this.slowmoScale = scale; }

  /** A comic callout over the hero (callouts.js); the engine and the effects both speak through here. */
  say(kind) { const took = say(this.callouts, kind); if (took) this.onSay?.(kind); return took; }

  update(dt) {
    updateCallouts(this.callouts, dt);
    this.shake = Math.max(0, this.shake - dt * 36);
    this.impactT = Math.max(0, this.impactT - dt); // game time: a hit-stop holds the punch where it landed
    this.flash = Math.max(0, this.flash - dt * 2.4);
    for (let i = this.labels.length - 1; i >= 0; i--) {
      const l = this.labels[i]; l.life -= dt; l.y += l.vy * dt; l.wob += dt * 9;
      if (l.life <= 0) this.labels.splice(i, 1);
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) { this.bolts[i].life -= dt; if (this.bolts[i].life <= 0) this.bolts.splice(i, 1); }
    for (let i = this.scorches.length - 1; i >= 0; i--) { this.scorches[i].life -= dt; if (this.scorches[i].life <= 0) this.scorches.splice(i, 1); }
    for (let i = this.rings.length - 1; i >= 0; i--) { this.rings[i].life -= dt; if (this.rings[i].life <= 0) this.rings.splice(i, 1); }
    for (let i = this.puffs.length - 1; i >= 0; i--) { this.puffs[i].life -= dt; if (this.puffs[i].life <= 0) this.puffs.splice(i, 1); }
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i]; d.life -= dt;
      if (d.life <= 0) { this.debris.splice(i, 1); continue; }
      d.vy += 1500 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.a += d.va * dt;
    }
    this.particles.update(dt);
  }
  offset() {
    const p = this.impactOffset();
    if (this.shake <= 0.01) return p;
    return { x: p.x + (rng() * 2 - 1) * this.shake, y: p.y + (rng() * 2 - 1) * this.shake };
  }
  kick(a) { this.shake = Math.min(TUNING.shakeCap, this.shake + (this.reduced ? a * 0.25 : a)); }
  flashScreen(col, amt) { this.flash = Math.max(this.flash, this.reduced ? amt * 0.4 : amt); this.flashCol = col; }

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
  /** The ride-in robot gives out: its painted arms, legs and torso fly off and fall (drawn where painted), the shell is left. */
  mechBreak(x, y) {
    for (const [key, sz, vx, vy] of [['mech-arm', 70, -260, -620], ['mech-arm', 70, 300, -540], ['mech-leg', 80, -180, -380], ['mech-leg', 80, 210, -420], ['mech-body', 74, 40, -760]]) {
      if (this.debris.length > 17) this.debris.shift();
      this.debris.push({ key, sz, x: x + fx(-8, 8), y: y + fx(-10, 6), vx: vx + fx(-60, 60), vy: vy + fx(-80, 80), a: fx(0, TAU), va: fx(-9, 9), w: 0, h: 0, col: JC.enemy, life: 1.9, maxLife: 1.9 });
    }
  }
  enemyDie(x, y, type, h = 40) {
    this.say('pow');
    this.kick(1.5);
    // the robot bursts into its own painted rig parts (drawn only where painted)
    for (const [key, k] of RIG_DEBRIS[type] || []) {
      if (this.debris.length > 17) this.debris.shift();
      this.debris.push({ key, sz: h * k, x: x + fx(-10, 10), y: y + fx(-10, 6), vx: fx(-380, 380), vy: fx(-720, -320), a: fx(0, TAU), va: fx(-12, 12), w: 0, h: 0, col: JC.enemy, life: 1.3, maxLife: 1.3 });
    }
    this.puff(DEATH_FX, x, y, type === 'tank' ? 130 : 84, 0.46, 'pickup/death-burst');
    this.particles.burst(x, y, 10, { color: JC.beamHot, speedMin: 120, speedMax: 420, lifeMin: 0.1, lifeMax: 0.3, sizeMin: 2, sizeMax: 4, additive: true, drag: 2 });
    this.particles.burst(x, y, 18, { color: (type === 'charger' || type === 'shooter') ? JC.enemy2 : JC.enemy, speedMin: 90, speedMax: 360, grav: 600, lifeMin: 0.3, lifeMax: 0.8, sizeMin: 2, sizeMax: 6, drag: 0.8 });
  }
  /** `suit`: the robot took it, not the ball: the shake, the flash and the sparks, but the hero does not say OUCH. */
  hit(x, y, suit = false) {
    if (!suit) this.say('ouch');
    this.kick(TUNING.shakeHit);
    this.flashScreen('#ff3b4e', 0.16);
    this.particles.burst(x, y, 16, { color: JC.trap, speedMin: 80, speedMax: 360, lifeMin: 0.2, lifeMax: 0.6, sizeMin: 2, sizeMax: 5, additive: true, drag: 1.5 });
  }
  death(x, y) {
    this.kick(TUNING.shakeDeath);
    this.flashScreen('#ff3b4e', 0.6);
    this.particles.burst(x, y, 40, { color: JC.voltMid, speedMin: 80, speedMax: 460, grav: 500, lifeMin: 0.4, lifeMax: 1.1, sizeMin: 2, sizeMax: 6, additive: true, drag: 0.9 });
  }
  /** A hit that wears a boss down without cracking a plate: a small ink burst, sized by how hard it hit. */
  bossChip(x, y, f) {
    this.kick(1 + f * 2);
    this.particles.burst(x, y, 4 + Math.round(f * 10), { color: JC.beamHot, speedMin: 90, speedMax: 120 + f * 260, lifeMin: 0.15, lifeMax: 0.4, sizeMin: 2, sizeMax: 4, additive: true, drag: 1.5 });
  }
  bossCrack(x, y) {
    this.say('boom');
    this.kick(6);
    this.puff(CRACK_FX, x, y, 170, 0.5);
    this.particles.burst(x, y, 36, { color: '#ffffff', speedMin: 120, speedMax: 520, lifeMin: 0.3, lifeMax: 0.9, sizeMin: 2, sizeMax: 6, additive: true, drag: 1.2 });
  }
  bossDeath(x, y) {
    this.kick(TUNING.shakeCap);
    this.flashScreen('#aef2ff', 0.85);
    for (let k = 0; k < 3; k++) this.particles.burst(x + rrange(-60, 60), y + rrange(-40, 40), 30, { color: k % 2 ? JC.beamHot : JC.voltHi, speedMin: 120, speedMax: 560, lifeMin: 0.4, lifeMax: 1.2, sizeMin: 2, sizeMax: 7, additive: true, drag: 1 });
  }
  win(x, y) { this.flashScreen('#aef2ff', 0.7); this.kick(5); this.particles.burst(x, y, 50, { color: JC.beamHot, speedMin: 120, speedMax: 520, lifeMin: 0.4, lifeMax: 1.1, sizeMin: 2, sizeMax: 6, additive: true, drag: 1.1 }); }
}
