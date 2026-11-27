// juice.js — particles + a DELIBERATELY SUBTLE screen-shake (earlier build was
// "abnormally strong"; capped hard here). Electric, capsule, explosion and boss
// bursts; a brief flash on big events. No constant tremble.

import { TUNING } from './tuning.js';
import { ParticlePool, rng, rrange, clamp, TAU } from './core.js';

const JC = TUNING.col;

export class Juice {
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
