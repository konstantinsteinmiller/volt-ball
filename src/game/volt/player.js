// player.js — the lightning entity. Nimble platforming (run, jump, double-jump,
// wall-slide, wall-jump, lightning dash) + the single Volt resource (health AND
// ammo). Movement is free; dash and skills cost Volt; 0% = death.

import { TUNING } from './tuning.js';
import { MECH } from './mech.js';
import { clamp, approach, aabbOverlap } from './core.js';

const PT = TUNING;
// how high a jump carries the feet: the air jump (jumpVel) and the wall jump (wallJumpVY)
const AIR_RISE = PT.jumpVel ** 2 / (2 * PT.gravity), WALL_RISE = PT.wallJumpVY ** 2 / (2 * PT.gravity);
/** A wall this close across from a stone face makes the two a shaft (a wall kick carries the ball about 100 in its hold). */
const SHAFT_W = 240;

export class Player {
  constructor() { this.w = 34; this.h = 42; this.costMul = 1; this.reset(0, 0, 1); }

  reset(x, y, facing = 1) {
    this.ride = null; this.mechHit = false; this.w = 34; this.h = 42; // out of any robot (mech.js)
    this.x = x; this.y = y; this.vx = 0; this.vy = 0; this.launchT = 0;
    this.facing = facing; this.lastStand = true; // armed on every (re)spawn
    this.onGround = false; this.wallDir = 0; this.sliding = false;
    this.airJumps = 0; this.coyote = 0; this.jumpBuffer = 0;
    this.dashQueued = false; this.dashing = false; this.dashTimer = 0; this.dashCd = 0;
    this.volt = PT.voltStart;
    this.debtTimer = PT.debtGrace; // feature #4: grace window while Volt < 0
    this.invuln = 0;
    this.alive = true;
    this.hitFlash = 0;
    this.dashRefreshed = false; // a spark crystal caught during a dash: no cooldown after it
    this.trail = [];      // dash afterimages
    this._ground = null;  // platform currently stood on (for moving-platform carry)
    this.over = false;    // OVERPOWERED state (roadmap #20)
    this.overKills = 0;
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
  /** What an action listed at `c` really costs on this stage (`costMul`, tuning.js actionCostMul: the first stages are cheaper).
   *  Set by the game when a stage loads; a respawn keeps it. */
  price(c) { return c * this.costMul; }
  addVolt(d) { this.volt = Math.min(this.volt + d, PT.voltOverMax); } // capsules can overcharge past 100% (roadmap #20)

  hit(amount, src = 'enemy') {
    if (!this.alive || this.invuln > 0 || this.dashing) return false;
    // in the robot a hit wears its armor, never the ball (mech.js answers it: false = the ball was not hurt)
    if (this.ride) { this.ride.armor--; this.invuln = MECH.hitInvuln; this.mechHit = true; return false; }
    this.volt = Math.max(this.volt - amount, -PT.voltMax);
    this.invuln = PT.hitInvuln; this.hitFlash = 1;
    this.lastHitSrc = src; this.lastHitAt = performance.now(); // what hurt last (analytics: the cause of a death)
    return true; // death is decided by the debt grace timer in game._step
  }
  _die() { this.alive = false; }

  tryJump() { this.jumpBuffer = PT.jumpBuffer; }
  tryDash() { this.dashQueued = true; }

  update(dt, input, world) {
    if (!this.alive) return;
    this.justDashed = this.justJumped = this.justWallJumped = false;
    this.invuln = Math.max(0, this.invuln - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt * 5); // the red flash of a hit: 0.2 s (then the i-frames blink, render.js)
    this.coyote = Math.max(0, this.coyote - dt);
    this.wallGrace = Math.max(0, (this.wallGrace || 0) - dt);
    this.kickT = Math.max(0, (this.kickT || 0) - dt);
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.squash = Math.max(0, this.squash - dt * 7);
    this.fireT = Math.max(0, (this.fireT || 0) - dt); // the painted FIRING pose shows for a beat after a shot
    if (this.volt > PT.lastStandReset) this.lastStand = true; // back above 30 %: the last stand is armed again

    const assist = !!input.wallAssist && !this.ride; // the touch pad: the wall assists (tuning.js wallReach…)
    if (!assist || this.onGround) this.kickT = 0;
    // a wall kick carrying the ball across (touch): the stick has no say until it is spent
    let dir = this.kickT > 0 ? this.kickDir : input.moveDir | 0;
    // arriving mid-roll after a stage clear (game.launchIn): a moment of rolling on by itself, unless the player steers
    if (this.launchT > 0) { this.launchT -= dt; if (!dir) dir = this.facing; }
    if (dir !== 0 && !this.dashing) this.facing = dir;

    const solids = world.ballSolids ? world.ballSolids() : world.solids(); // (a guardian's curtain and a sealed gate stop the ball only)
    const M = this.ride ? MECH : PT; // the robot has its own legs

    // ── dash ────────────────────────────────────────────────────────────
    if (this.dashQueued) {
      this.dashQueued = false;
      if (!this.dashing && this.dashCd <= 0 && (this.ride || this.canSpend(PT.costDash))) {
        this.dashing = true; this.dashTimer = M.dashTime; this.dashDir = this.facing; this.kickT = 0;
        if (!this.ride) this.spend(this.price(PT.costDash)); this.justDashed = true; this.invuln = Math.max(this.invuln, M.dashTime + 0.02);
        this.vy = 0;
      }
    }
    if (this.dashing) {
      this.vx = this.dashDir * M.dashSpeed; this.vy = 0;
      this.dashTimer -= dt;
      if (!this.ride) this.trail.push({ x: this.cx, y: this.cy, a: 1 });
      if (this.dashTimer <= 0) { this.dashing = false; this.dashCd = this.dashRefreshed ? 0 : M.dashCooldown; this.dashRefreshed = false; this.vx *= 0.4; }
    } else {
      // ── horizontal (3× while OVERPOWERED — roadmap #20) ──
      const target = dir * M.runSpeed * (this.over ? PT.overSpeedMult : 1);
      const accel = (this.onGround ? (dir !== 0 ? M.runAccel : M.runDecel) : M.airAccel) * (this.over ? PT.overSpeedMult : 1) * dt;
      this.vx = this.kickT > 0 ? this.kickDir * PT.wallJumpVX : approach(this.vx, target, accel); // (a touch wall kick keeps its speed)
      // ── gravity / wall slide ──
      this.vy += PT.gravity * dt;
      this.sliding = false;
      if (!this.ride && !this.onGround && this.wallDir !== 0 && dir === this.wallDir && this.vy > 0) {
        this.vy = Math.min(this.vy, PT.wallSlideSpeed); this.sliding = true;
        this.facing = -this.wallDir; // Mega Man X: cling facing OUT, so shots go away from the wall (up the shaft's other side)
      }
      this.vy = clamp(this.vy, -Infinity, PT.maxFall);
      // ── jump / double / wall ──
      if (this.jumpBuffer > 0) {
        if (this.onGround || this.coyote > 0) {
          this.vy = -M.jumpVel; this.jumpBuffer = 0; this.coyote = 0; this.airJumps = M.maxAirJumps; this.justJumped = true;
        } else if ((this.wallDir !== 0 || this.wallGrace > 0 || (assist && this._wallNear(solids))) && !this.ride && !(assist && this.airJumps > 0 && this._ledge(solids) <= AIR_RISE - 12)) {
          // the wall's GRACE (owner, 3 Dec 2026: walls felt like they would not hold): a jump up to wallStickTime after the ball
          // left a wall — let go of it, or pushed away from it first, as other platformers allow — is still the wall jump.
          // On touch a stone face within wallReach is the wall too, pushed into or not (_wallNear)
          // (...but a LEDGE the second jump tops is not a wall to kick off: the condition above leaves that press to the air jump
          // below — the bot playtest of 12 Dec 2026: at Spark's double-jump ledge 13 of 14 touch timings were kicked back off its face)
          const near = !this.wallDir && !(this.wallGrace > 0) ? this._near : null;
          const side = this.wallDir || (near ? near.side : this.lastWallDir);
          this.wallJumpX = this.wallDir ? (side > 0 ? this.x + this.w : this.x) : near ? near.x : this.lastWallX;
          // the kick carries the ball across a SHAFT; off a lone ledge this jump tops, the stick keeps its say, as on a keyboard
          if (assist && !(this._ledge(solids) <= WALL_RISE)) { this.kickT = PT.wallKickHold; this.kickDir = -side; }
          this.vy = -PT.wallJumpVY; this.vx = -side * PT.wallJumpVX;
          this.facing = -side; this.jumpBuffer = 0; this.airJumps = PT.maxAirJumps;
          this.justWallJumped = true; this.wallDir = 0; this.wallGrace = 0;
        } else if (this.airJumps > 0) {
          this.vy = -M.jumpVel; this.airJumps--; this.jumpBuffer = 0; this.justJumped = true;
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
    if (this.wallDir) { this.wallGrace = assist ? PT.wallStickTimeTouch : PT.wallStickTime; this.lastWallDir = this.wallDir; this.lastWallX = this.wallDir > 0 ? this.x + this.w : this.x; }
    else if (this.onGround || this.ride) this.wallGrace = 0;
    if (this.onGround) { this.airJumps = M.maxAirJumps; this.coyote = PT.coyoteTime; }
    else if (wasGround) { this.coyote = PT.coyoteTime; }

    // bounds
    this.x = clamp(this.x, 0, world.w - this.w);
    if (this.y > world.h + 200) { this.volt = 0; this._die(); } // fell out

    // trail fade
    for (const t of this.trail) t.a -= dt * 3.5;
    while (this.trail.length && this.trail[0].a <= 0) this.trail.shift();
  }

  /**
   * A stone face within wallReach of the ball's side (touch: no push into it needed), or null. One the ball is moving toward wins;
   * else the nearer one. A slick (steel) face is never a wall. Kept in `_near` for the jump that asked.
   */
  /**
   * TOUCH: how far above the ball's feet the stone face beside it ends, when that face is a lone LEDGE — nothing stands across
   * from it within a shaft's width, so a kick off it would only throw the ball back where it came from. Infinity for a shaft's
   * wall (the kick is the way up there), for a face too far to count, and for no face at all. Stacked blocks are one face.
   */
  _ledge(solids) {
    const side = this.wallDir || this._near?.side || this.lastWallDir;
    if (!side) return Infinity;
    const edge = side > 0 ? this.x + this.w : this.x, feet = this.y + this.h, reach = PT.wallReach + 2;
    const beside = (s) => !s.off && Math.abs((side > 0 ? s.x : s.x + s.w) - edge) <= reach;
    let top = null;
    for (const s of solids) if (beside(s) && s.y < feet - 4 && s.y + s.h > this.y + 4) top = top == null ? s.y : Math.min(top, s.y);
    if (top == null) return Infinity;
    for (let grew = true; grew;) { grew = false; for (const s of solids) if (beside(s) && s.y < top && s.y + s.h >= top - 2) { top = s.y; grew = true; } }
    // a wall across from it, at the ball's height: a shaft
    const back = side > 0 ? this.x : this.x + this.w;
    for (const s of solids) {
      if (s.off || s.y >= feet - 4 || s.y + s.h <= this.y + 4) continue;
      const gap = side > 0 ? back - (s.x + s.w) : s.x - back;
      if (gap >= -2 && gap <= SHAFT_W) return Infinity;
    }
    return feet - top;
  }

  _wallNear(solids) {
    let best = null, bd = Infinity;
    for (const s of solids) {
      if (s.slick || s.off) continue;
      if (s.y >= this.y + this.h - 4 || s.y + s.h <= this.y + 4) continue; // beside the ball, not under or over it
      const r = s.x - (this.x + this.w), l = this.x - (s.x + s.w);
      for (const [gap, side, x] of [[r, 1, s.x], [l, -1, s.x + s.w]]) {
        if (gap < -2 || gap > PT.wallReach) continue;
        const d = gap - (Math.sign(this.vx) === side ? PT.wallReach : 0); // moving toward it: it wins
        if (d < bd) { bd = d; best = { side, x }; }
      }
    }
    this._near = best;
    return best;
  }

  _resolve(solids, axis, onWall) {
    const me = this.box;
    // OVERPOWERED dash phases through interior walls (not level boundaries) — #20
    const phasing = false; // (overpowered no longer skips walls: only thin phase-walls give way, to every dash)
    for (const s of solids) {
      if (phasing && !s.bound) continue;
      if (s.phase && this.dashing && !this.ride) continue; // a thin phase-wall: any dash passes it (no overcharge needed)
      if (!aabbOverlap(me, s)) continue;
      if (axis === 'x') {
        const fromLeft = (me.x + me.w / 2) < (s.x + s.w / 2);
        this.x = fromLeft ? s.x - me.w : s.x + s.w;
        this.vx = 0; me.x = this.x;
        if (onWall && !s.slick) onWall(fromLeft ? 1 : -1); // wallDir = direction player faces into wall (a slick face is no wall to cling to)
      } else {
        const fromTop = (me.y + me.h / 2) < (s.y + s.h / 2);
        if (fromTop) { this.y = s.y - me.h; this.onGround = true; this._ground = s; }
        else { this.y = s.y + s.h; }
        this.vy = 0; me.y = this.y;
      }
    }
  }
}
