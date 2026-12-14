// world.js — live, mutable level instance. Holds solids (platforms, blockers,
// closed doors), switches, traps, capsules, enemies, the boss, and all flying
// projectiles. Owns simple per-frame updates (traps, doors, projectile motion);
// enemy/boss brains live in enemies.js, skills in skills.js.

import { TUNING } from './tuning.js';
import { mortarBlast } from './weapons.js';
import { loadHazards } from './hazards.js';
import { NEW_FOE_SPEC, initNewFoe, isNewFoe, takeHit, boom } from './newFoes.js';
import { initFlutter, flutterHit } from './flutter.js';
import { loadMechs } from './mech.js';
import { createFlight } from './flight.js';
import { loadRails } from './rails.js';
import { aabbOverlap, TAU, clamp, rng } from './core.js';

/** Health past what a part charge deals is cut (TUNING.softenAbove / softenMul): nothing short of the robot's own rules is
 *  Max-Power-only any more. Steel (fists only), the foreman and the siege tank keep their own mechanics. */
export const softHp = (hp, def = {}) =>
  hp > TUNING.softenAbove && !def.steel && !def.siege && def.type !== 'brute' ? Math.round(hp * TUNING.softenMul) : hp;

/** A guardian's lightning curtain: its width, and the gap between it and the guardian's front face (world.curtains). */
export const CURTAIN = { w: 24, gap: 10 };

export class World {
  constructor() { this.reset(); }

  reset() {
    this.w = 1280; this.h = 720;
    this.top = 0;           // the highest y of the stage (negative where a tower climbs above the old ceiling)
    this.platforms = [];
    this.blockers = [];     // solid walls that hide switches (radial bypasses)
    this.breakables = [];   // solid walls destroyed by player shots → reveal loot
    this.doors = [];
    this.switches = [];
    this.traps = [];
    this.capsules = [];
    this.enemies = [];
    this.projectiles = [];  // {x,y,vx,vy,r,dmg,from,life,alive}
    this.blasts = [];       // mortar bursts this step → engine effects (weapons.js)
    this.impacts = [];      // enemy shells that burst on a wall this step → engine effects
    this.pulverised = [];   // hostile shots a full charge destroyed this step → engine effects
    this.tanks = [];        // hidden energy tanks {id,x,y,w,h,taken,bob} (roadmap Phase 5)
    this.boss = null;
    this.mines = []; this.wind = null; this.rampage = null; this.bombs = []; this.swarmBites = 0; this.opened = null;
    this.pull = 0; this.booms = []; this.tether = null; this.bites = [];
    this.flight = null; this.boarded = false; this.fortressArrived = false; this.bailed = false; this.laserHit = null; this.crashes = [];
    this.mechs = [];        // ride-in robots (mech.js)
    this.exit = null;
    this.signs = [];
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
    this.w = level.w; this.h = level.h; this.top = level.top || 0;
    this.spawn = { ...level.spawn };
    this.facing = level.facing || 1;
    this.platforms = level.platforms.map((p) => ({ ...p, _x0: p.x, _y0: p.y, dx: 0, dy: 0, off: false }));
    // the Volt line the HUD marks when the stage has Threshold platforms
    const lines = this.platforms.filter((p) => p.minVolt).map((p) => p.minVolt);
    this.thresholdLine = lines.length ? Math.min(...lines) : null;
    // Flag level-boundary walls so the OVERPOWERED dash (which phases interior
    // walls) can never carry the player out of bounds (roadmap #20).
    for (const p of this.platforms) {
      if (p.bound === undefined) p.bound = (p.x <= 0 || p.y <= 0 || p.x + p.w >= this.w || p.y + p.h >= this.h);
    }
    this.blockers = (level.blockers || []).map((b) => ({ phase: true, ...b }));
    this.tanks = (level.tanks || []).map((t) => ({ ...t, w: 26, h: 34, taken: false, bob: Math.random() * 6 }));
    this.breakables = (level.breakables || []).map((b) => ({
      x: b.x, y: b.y, w: b.w, h: b.h, hp: softHp(b.hp || TUNING.breakableHp, b), maxHp: softHp(b.hp || TUNING.breakableHp, b), alive: true, hitFlash: 0, steel: !!b.steel, machine: !!b.machine, power: b.power, barrel: !!b.barrel, cage: !!b.cage,
      auto: b.auto // (seconds a ball may stand before it until the storm shatters it: game.js _fieldFuses)
    }));
    this.doors = level.doors.map((d) => ({ ...d, open: !!d.shutter })); // (a summit's shutter stands open until the ball is up: game.js _summits)
    this.switches = level.switches.map((s) => ({ ...s, on: false }));
    this.traps = level.traps.map((t) => ({ ...t, armed: !t.power })); // (a powered strip sleeps until its beat)
    // charged fields (the dash lesson): floor and ceiling arc into each other; only a dash crosses (game.js _hazards)
    this.zaps = (level.zaps || []).map((z) => ({ ...z, flash: 0 }));
    this.capsules = level.capsules.map((c) => ({ ...c, w: c.big ? 30 : 22, h: c.big ? 30 : 22, taken: false, bob: Math.random() * 6 }));
    this.enemies = level.enemies.map((def0) => this._foe(def0));
    this.exit = level.exit ? { ...level.exit } : null;
    this.tutorial = (level.tutorial || []).map((t) => ({ ...t }));
    this.chargeHints = (level.chargeHints || []).map((h) => ({ ...h })); // the first boss's full-charge icons (render.js)
    this.signs = (level.signs || []).map((t) => ({ ...t }));
    this.dashGaps = (level.dashGaps || []).map((t) => ({ ...t })); // gaps only a dash closes (tips.js)
    loadRails(this, level); // power cables to grind along (rails.js)
    this.warps = (level.warps || []).map((t) => ({ ...t })); // doors to the B-side rooms (bsides.js)
    this.cores = (level.cores || []).map((c) => ({ ...c, taken: false })); // their golden cores
    this.bsides = level.bsides || [];
    this.nets = (level.nets || []).map((n) => ({ ...n, t: 0, done: false, pad: null })); // wall-jump safety nets (game.js _wallNets)
    loadHazards(this, level); // updrafts, sky strikes, the blackout chase
    loadMechs(this, level);
    this.flight = createFlight(level);
    if (level.boss) {
      const b = level.boss;
      const tier = b.tier || 1;
      const armor = (b.armor || [6, 7, 8, 9][tier - 1] || 6) + TUNING.bossArmorBonus; // hit-point bars: no shields, more health instead
      // Each boss runs a distinct brain (see enemies.js). Default by tier for
      // back-compat: 1→gunner, 2→diver, 3→warden, 4→overlord.
      const archetype = b.archetype || ['gunner', 'diver', 'warden', 'overlord'][tier - 1] || 'gunner';
      this.boss = {
        x: b.x, y: b.y, w: b.w, h: b.h, baseX: b.x, baseY: b.y, tier, archetype,
        armor, maxArmor: armor, bar: 1, dropAcc: 0, // bar: what is left of the plate being worn down (1 = untouched)
        phaseT: 0, fireT: 1, telegraph: 0, childT: 2.5, hitFlash: 0,
        alive: true, dead: false, sway: 0,
        // archetype state machine (movement phases): lazily initialised by the brain
        state: null, stateT: 0, diveY: null, diveDir: 1, side: -1, wall: b.wall || -1, sparkT: 0, ragT: 0,
        // tier ≥ 3: a shield held up by relay stations — destroy them all first.
        shielded: false
      };
    }
  }

  /** Extra floating foes (portrait sky drones), built exactly like the stage's own. */
  addSkyFoes(defs) {
    for (const e of defs) {
      const hp = Math.round(TUNING.enemyHp * TUNING.enemyHpScale);
      this.enemies.push({ x: e.x, y: e.y, w: e.w, h: e.h, type: 'float', x1: e.x1, x2: e.x2, baseY: e.y, baseX: e.x, phase: (e.x % 600) / 100, hp, maxHp: hp, shield: false, dir: 1, vx: 0, vy: 0, alive: true, hitFlash: 0, shootT: 0, sky: true });
    }
  }

  // Everything the player collides with and beams are blocked by.
  // THRESHOLD platforms (roadmap Phase 4): `minVolt` makes a platform exist only
  // while the player's Volt is at or above it. Spending below the line removes
  // the floor; it comes back once refuelled, but never INSIDE the player (it
  // waits until the player is clear, so a returning slab can't trap anyone).
  // Called by the engine before the player moves.
  syncThreshold(player) {
    this.voltLevel = player.volt;
    for (const q of this.platforms) {
      if (!q.minVolt) continue;
      if (player.volt < q.minVolt) q.off = true;
      else if (q.off && !aabbOverlap(q, player.box)) q.off = false;
    }
  }

  /** One foe from its definition (also the B-side rooms re-make theirs on every entry). */
  _foe(def0) {
      const spec = NEW_FOE_SPEC[def0.type];
      const e = spec ? { ...def0, w: def0.w || spec.w, h: def0.h || spec.h, hp: def0.hp ?? spec.hp } : def0;
      const defHp = e.hp ?? (e.type === 'bomber' ? TUNING.bomberHp : e.type === 'swarm' ? TUNING.swarmHp : e.type === 'brute' ? TUNING.bruteHp : e.type === 'charger' ? TUNING.chargerHp : e.type === 'shielded' ? TUNING.shieldedHp : e.type === 'shooter' ? TUNING.shooterHp : TUNING.enemyHp);
      const foe = {
        x: e.x, y: e.y, w: e.w || 40, h: e.h || 40, type: e.type,
        x1: e.x1 ?? e.x, x2: e.x2 ?? e.x, baseY: e.y, baseX: e.x, phase: rng() * 6, // seeded: a sim replays exactly
        hp: softHp(Math.round(defHp * TUNING.enemyHpScale), e), maxHp: softHp(Math.round(defHp * TUNING.enemyHpScale), e), shield: e.type === 'shielded' || !!e.shield,
        dir: 1, vx: 0, vy: 0, alive: true, hitFlash: 0, shootT: 0, guardian: !!e.guardian, siege: !!e.siege, bside: e.bside, homing: !!e.homing, range: e.range, homeSpeed: e.homeSpeed, id: e.id, fireMul: e.fireMul, extraBurst: e.extraBurst, firstDelay: e.firstDelay,
        noContact: e.type === 'swarm' || e.type === 'runner', // a swarm bites on its own clock, a runner by going off
        dozy: !!e.dozy, bite: e.bite, // (a bug that never wakes, and one that only nibbles: firstHour.js)
        onRail: !!e.onRail, // (a walker pacing a storm cable: enemies.js keeps it on the wire, game.js lets the ball knock it off)
        patience: e.patience // (a gate's guardian the storm fells for a ball that has stood before it this long unharmed: game.js _plugHelp)
      };
      if (isNewFoe(e.type)) initNewFoe(foe, e);
      if (e.type === 'flutter') { initFlutter(foe, e); foe.turnTo = true; }
      foe.curtain = !!e.curtain; foe.turnTo ||= !!e.curtain;
      return foe;
  }

  /** A B-side room afresh for a new try: its foes made again from their definitions, its capsules and core back. */
  resetBSide(id) {
    this.enemies = this.enemies.filter((e) => e.bside !== id);
    for (const d of this.level.enemies) if (d.bside === id) this.enemies.push(this._foe(d));
    for (const c of this.capsules) if (c.bside === id) c.taken = false;
    for (const c of this.cores) if (c.bside === id) c.taken = false;
    // the puzzle made again: doors shut, switches off, crumbled slabs whole, lifts back at their clock's start
    for (const d of this.doors) if (d.bside === id) d.open = false;
    for (const s of this.switches) if (s.bside === id) { s.on = false; s.onAt = undefined; }
    for (const p of this.platforms) if (p.bside === id && p.crumble) { p.off = false; p.shakeT = 0; p.backT = 0; }
    this.projectiles = [];
  }

  /** A life comes back: every crumbled stone is whole again (outside the B-side rooms, which make their own puzzle again). A ball
   *  set down before a row of crumbling stones over a drop would otherwise walk onto the gap the last fall left (Spark's twist). */
  wholeAgain() {
    for (const p of this.platforms) if (p.crumble && !p.bside) { p.off = false; p.shakeT = 0; p.backT = 0; }
  }

  solids() {
    const s = [];
    for (const p of this.platforms) if (!p.off) s.push(p);
    for (const b of this.blockers) s.push(b);
    for (const b of this.breakables) if (b.alive) s.push(b);
    for (const d of this.doors) if (!d.open) s.push(d);
    return s;
  }

  /**
   * What stops the BALL (and nothing else: shots, foes and the camera use solids()). Two walls only the ball meets
   * (0.9.0 fit test, report action 1: 70 of 347 players stood at Spark's guardian and never got past it — a running jump carried the
   * ball over the 72-tall tank, past the gate, against the stage's end with the tank behind it, where every shot went the wrong way):
   *  · A GUARDIAN'S CURTAIN: over a guardian with `curtain`, from its top to the top of the stage, a sheet of lightning while it
   *    lives (render.js drawCurtains). The ball cannot jump the guardian: it always faces it.
   *  · THE SEALED GATE: while any guardian stands, the exit is a closed door from the floor to the top of the stage (it knocks,
   *    game.js). Nothing past it but the stage's end.
   */
  ballSolids() {
    const s = this.solids();
    for (const c of this.curtains()) s.push(c);
    const g = this.sealedGate();
    if (g) s.push(g);
    return s;
  }

  /** The lightning curtain over every live guardian that has one (see ballSolids). */
  curtains() {
    const out = [];
    // (in front of it, floor to sky: the ball meets the curtain, never the guardian's body — no bumps, only the soft bounce)
    for (const e of this.enemies) if (e.curtain && e.alive) out.push({ x: e.x - CURTAIN.gap - CURTAIN.w, y: this.top - 400, w: CURTAIN.w, h: e.y + e.h - (this.top - 400), curtain: e, wall: true, slick: true });
    return out;
  }

  /** The exit as a closed door while a guardian holds it (not on a flight stage, whose exit waits for the fortress), else null. */
  sealedGate() {
    const x = this.exit;
    if (!x || this.flight || !this.enemies.some((e) => e.guardian && e.alive)) return null;
    return { x: x.x, y: this.top - 400, w: x.w, h: x.y + x.h - (this.top - 400), gate: true, wall: true, slick: true };
  }

  /**
   * FIRE TURNS TOWARD THE GUARDIAN (report action 1, belt and braces): a shot let go with a live `turnTo` foe BEHIND the ball, within
   * a screen and about level with it, while nothing else live is in front of it, is fired at that foe. Spark's tank (while the ball
   * stands between it and its gate) and the resting Storm Flutter. Returns true if the ball turned.
   */
  turnToward(player) {
    let best = null, bd = 900;
    for (const e of this.enemies) {
      if (!e.alive || !e.turnTo || !e.guardian) continue;
      if (e.type === 'flutter' && e.state !== 'rest' && e.state !== 'glide') continue;
      const dx = e.x + e.w / 2 - player.cx;
      if (Math.sign(dx) === player.facing || Math.abs(dx) > bd || Math.abs(e.y + e.h / 2 - player.cy) > 220) continue;
      best = e; bd = Math.abs(dx);
    }
    if (!best) return false;
    const ahead = this.enemies.some((o) => o !== best && o.alive && !o.noContact && Math.sign(o.x + o.w / 2 - player.cx) === player.facing && Math.abs(o.x + o.w / 2 - player.cx) < 500 && Math.abs(o.y + o.h / 2 - player.cy) < 200);
    if (ahead) return false;
    player.facing = -player.facing;
    return true;
  }

  damageBreakable(b, dmg, kind) {
    if (!b.alive) return false;
    if (b.steel && kind !== 'fist') { b.hitFlash = 0.08; return false; } // steel: only the robot's fists
    b.hp -= dmg; b.hitFlash = 0.15;
    if (b.hp <= 0) {
      b.alive = false; if (b.power) this.powered[b.power] = true; // a smashed generator starts its lifts
      if (b.barrel) this.booms.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, by: null, r: 250, dmg: 800, kind: 'blast' }); // an explosive barrel goes off
    }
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
    if (allOn) for (const door of this.doors) if (door.id === sw.door) door.open = true; // (a shed's two ends share an id: firstHour.js)
  }

  spawnProjectile(p) { this.projectiles.push({ r: 6, life: 1.5, alive: true, from: 'player', ...p }); }

  // Spawn an energy capsule, nudging it clear of any solid it would be buried in
  // (capsules float, so an open spot — biased upward — stays reachable). Fixes
  // boss/enemy drops landing inside the level mesh and becoming uncollectable.
  dropCapsule(x, y, big = false) {
    const w = big ? 30 : 22, h = w;
    const free = (px, py) => px >= w && py >= this.top + h && px <= this.w - w && py <= this.h - h &&
      !this.solids().some((s) => aabbOverlap({ x: px - w / 2, y: py - h / 2, w, h }, s));
    let fx = clamp(x, w, this.w - w), fy = clamp(y, this.top + h, this.h - h);
    if (!free(fx, fy)) {
      // ring-search outward for the nearest open spot, preferring up then sideways
      const dirs = [[0, -1], [-1, -1], [1, -1], [-1, 0], [1, 0], [0, 1], [-1, 1], [1, 1]];
      let found = null;
      for (let r = 24; r <= 600 && !found; r += 24)
        for (const [dx, dy] of dirs) { if (free(x + dx * r, y + dy * r)) { found = [x + dx * r, y + dy * r]; break; } }
      if (found) { fx = found[0]; fy = found[1]; } else fy = this.top + h;
    }
    const c = { x: fx, y: fy, w, h, big, taken: false, bob: Math.random() * 6 };
    this.capsules.push(c);
    return c;
  }

  update(dt) {
    this.time += dt;
    // A BOSS ARENA CHANGES WITH ITS BARS (level-design-philosophy.md: a fight walks the four beats too): a lift or a trap whose
    // `power` is `armorN` wakes once the boss has N bars or fewer left, and stays awake
    if (this.boss) for (let n = Math.max(0, this.boss.armor | 0); n <= 9; n++) this.powered['armor' + n] = true;
    for (const p of this.platforms) if (p.crumbleOn && !p.crumble && this.powered[p.crumbleOn]) p.crumble = true; // (a perch that turns to a crumbling slab)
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
      if (t.power && !this.powered[t.power]) { t.armed = false; continue; } // (a dormant strip: its arena beat has not come yet)
      if (t.period > 0) {
        const ph = ((this.time + t.phase) % t.period) / t.period;
        t.armed = ph < (t.duty ?? 0.6);
      }
    }
    // a door that waits for a foe to fall (the stage 7 foreman)
    for (const d of this.doors) if (d.openOnKill && !d.open && [].concat(d.openOnKill).some((id) => !this.enemies.some((e) => e.id === id && e.alive))) { d.open = true; this.opened = d; } // (a list: any one of them falling opens it)
    // capsules bob
    for (const c of this.capsules) c.bob += dt;
    for (const t of this.tanks) t.bob += dt;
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
      if (p.grav) p.vy += p.grav * dt; // lobbed shells (Arc Mortar)
      p.x += p.vx * dt; p.y += p.vy * dt;
      let dead = p.life <= 0;
      if (!dead && p.x < 0 || p.x > this.w || p.y < this.top - 50 || p.y > this.h + 50) dead = true;
      if (!dead) {
        const box = { x: p.x - p.r, y: p.y - p.r, w: p.r * 2, h: p.r * 2 };
        if (p.from === 'player') {
          // player shots smash breakables + damage enemies/boss
          for (const b of this.breakables) { if (b.alive && aabbOverlap(box, b)) { this.damageBreakable(b, p.dmg); dead = true; break; } }
          if (!dead) for (const e of this.enemies) {
            if (!e.alive || !aabbOverlap(box, e)) continue;
            if (p.pierce) { if (!p.hits.includes(e)) { p.hits.push(e); this.damageEnemy(e, p.dmg, 'shot', p.x - p.vx); } continue; } // feathers fly on
            this.damageEnemy(e, p.dmg, 'shot', p.x - p.vx); dead = true; break;
          }
          if (!dead && this.boss && this.boss.alive && aabbOverlap(box, this.boss)) {
            this.boss.hitFlash = 0.15;
            if (p.pierce) { if (!p.hits.includes(this.boss)) { p.hits.push(this.boss); (this.bossChips ||= []).push(p.chip ?? 0.03); } } // darts and coils go on through, wearing it each pass
            else { if ((p.chip ?? 0.03) > 0) (this.bossChips ||= []).push(p.chip ?? 0.03); dead = true; } // a mortar shell bites with its blast, not twice
          }
          // the Storm Feather's darts shoot hostile bullets out of the air as they fly through them
          if (!dead && p.kind === 'feather') for (const q of this.projectiles) {
            if (q === p || q.from === 'player' || !q.alive || q.life <= 0) continue;
            if (aabbOverlap(box, { x: q.x - q.r, y: q.y - q.r, w: q.r * 2, h: q.r * 2 })) { q.life = 0; (this.pulverised ||= []).push({ x: q.x, y: q.y, big: false }); }
          }
          // the Boomer Coil comes home: caught on the way back, it refunds most of its cost
          if (!dead && p.kind === 'coil' && this.player) {
            if (p.life < TUNING.coilLife * 0.55 && !p.returned) { p.returned = true; p.hits.length = 0; } // the return pass may hit again: ONCE (clearing every step let one throw strip three bars)
            if (p.life < TUNING.coilLife * 0.75 && Math.hypot(p.x - this.player.cx, p.y - this.player.cy) < 46) {
              this.player.addVolt?.(TUNING.coilCost * TUNING.coilCatchRefund); dead = true; p.caught = true;
              this.coilCatches = (this.coilCatches || 0) + 1;
            }
          }
        }
        // any projectile dies on a solid wall (breakables included)
        if (!dead) for (const s of solids) { if (aabbOverlap(box, s)) { dead = true; break; } }
      }
      if (dead) { p.alive = false; this.projectiles.splice(i, 1); if (p.kind === 'bomb') (this.bombs ||= []).push({ x: p.x, y: p.y }); else if (p.kind === 'mortar') mortarBlast(this, p.x, p.y); else if (p.from !== 'player' && p.life > 0) this.impacts.push({ x: p.x, y: p.y, big: p.skin === 'tank-shell' }); }
    }
  }

  /** `kind`: 'beam' | 'max' (a full charge) | 'radial' | 'shot' | 'fist' | 'strike'; `fromX`: where the hit came from. */
  damageEnemy(e, dmg, kind = 'beam', fromX = null) {
    if (!e.alive) return false;
    if (e.type === 'flutter') { flutterHit(this, e, dmg, kind); return false; } // (points, not health: flutter.js)
    if (isNewFoe(e.type)) {
      dmg = takeHit(this, e, dmg, kind, fromX);
      if (dmg <= 0) { e.hitFlash = 0.1; return false; }
    }
    // the foreman is armoured: fists bite best, a full charge takes a fifth, nothing takes it in one
    // the flying fortress is a hull, not a turret: shots bite in full, a burst only rattles it
    if (e.type === 'fortress' && kind === 'radial') dmg = Math.min(dmg, 120);
    // the siege tank (a mini-boss): its plating shrugs shots off; fists chip it, an exploding barrel next to it is what it fears
    if (e.siege) dmg = kind === 'blast' ? dmg : kind === 'fist' ? Math.min(dmg, 250) : Math.min(dmg * 0.12, 100);
    if (e.type === 'brute') dmg = kind === 'fist' ? 90 : kind === 'beam' || kind === 'max' ? Math.min(dmg * 0.25, 250) : Math.min(dmg, 60);
    // Shielded foes: a shot through the shield only grazes them (owner, 3 Dec 2026: "0 damage from the shot while the discharge
    // kills with small shocks is stupid") — it bites at a fraction, so the discharge, which pops the shield, is simply the FAST way
    if (e.shield && kind !== 'radial') {
      // ...and never more than a third of its health per shot (run 2: 20 % of a full charge felled a 36-hp walker shield and all)
      dmg = Math.min(dmg * TUNING.shieldLeak, (e.maxHp || e.hp) / 3);
      if (kind !== 'fist' && !(e.xMark > 0)) { e.xAge = 0; e.xMark = 0.6; } // the painted ✗ still says "the wrong tool" (render.js drawRefusal)
    }
    e.hp -= dmg; e.hitFlash = 0.12;
    e.hitTick = (e.hitTick | 0) + 1; e.lastDmg = dmg; // the engine turns this into a nudge + damage number
    if (e.hp <= 0) { e.alive = false; if (e.type === 'runner') boom(this, e); }
    return !e.alive;
  }

  /** The gate is sealed while a guardian stands: the way out is through it. */
  get exitLocked() { return (this.flight && this.flight.stage !== 'done') || this.enemies.some((e) => e.guardian && e.alive); }
  enemiesAlive() { return this.enemies.filter((e) => e.alive).length; }
}
