// tutorial.js — the first-play coach. Wordless lessons woven into stages 1–2,
// each one a short beat with ONE job:
//
//   move      the ball rolls a ghost of itself to the right; the ▶ input glows
//   jump      a freeze-frame at the hop step; the ghost leaves the frozen ball and hops it
//   double    bullet-time at the top of a jump; the ghost jumps again from there
//   energy    THE ONE BAR: the Volt bar is born out of the ball (it was hidden until now),
//             stamps ♥ LIFE = ⚡ AMMO, and the first charge visibly pours out of that bar
//             into the ball; the kill's capsules fly back into it
//   walljump  a freeze-frame in the chimney; the ghost wall-jumps to the top on a loop
//   hurt      the first hit: a freeze-frame, the hit bites the same bar (♥ side lights)
//   low       the first time under 30 %: the bar, the pale ball and the nearest capsule
//   dash      (stage 2) a freeze-frame at the low-ceiling gap; the ghost dashes it
//
// Rules every lesson keeps (playbook: wordless lessons · no lesson dead-locks):
//   • it completes the instant the player performs the move, never on a "next" button;
//     doing it before the lesson shows counts as learned;
//   • a freeze holds at most a few seconds and ends at the player's first input of
//     any kind, the taught move or not (the hint then stays live, without the dim);
//   • the demo is the REAL Player physics against the level's own solids (recordGhost),
//     so it can never drift from the game; it never completes anything itself;
//   • nothing here changes the stage for anyone: a returning player never runs it, and a
//     first-timer gets the same stage with a coach on top. The freeze is engine-internal
//     (the shell's pause gate, the portal bracket and the ad clock are untouched: a
//     lesson IS play, see useTutorialPauseGate's note);
//   • it is shown once: progress lives in the `volt_tutorial` key of the one save blob
//     (host.tutorial: load/save), skip retires all of it, options can replay it.
//
// The engine calls frame(dt) once per rendered frame with REAL time (the freeze must
// keep the coach animating while the world is still), postStep() after each fixed
// step (where lessons arm and complete), press(kind) from the jump/dash inputs, and
// onLevel(i) / onWin(i). The overlay (TutorialLayer.vue) reads `render` and drains `fx`.

import { TUNING } from './tuning.js';
import { Player } from './player.js';

const T = TUNING;
export const TUT_LESSONS = ['move', 'jump', 'double', 'energy', 'walljump', 'hurt', 'low', 'dash', 'armor'];
/** The run is over once these are learned (the others are opportunistic beats). */
export const TUT_CORE = ['move', 'jump', 'double', 'energy', 'walljump', 'dash', 'armor'];

const STEP = 1 / 120;
/** The least time (s) a freeze-frame lesson stays up before a press can dismiss it. */
export const MIN_FREEZE = 1.5;
/** ...unless the player clearly means it: this many clicks or taps in a row, each within SKIP_GAP seconds of the last. */
export const SKIP_CLICKS = 3, SKIP_GAP = 0.6;
/** Count a click against a frozen lesson or tip `c`; true when it completes the run. */
export const countClick = (c) => {
  c.clicks = c.t - (c.clickT ?? -9) <= SKIP_GAP ? (c.clicks || 0) + 1 : 1;
  c.clickT = c.t;
  return c.clicks >= SKIP_CLICKS;
};

/**
 * Play a scripted policy through a fresh Player against `world`'s solids and record it.
 * `policy(p, st)` → { move, jump, dash } per fixed step; stops at `goal(p)` or `maxT`.
 * Frames are every 2nd step (60 Hz): { x: centre x, y: feet y, s: sliding, d: dashing, press }.
 */
export const recordGhost = (world, start, policy, goal, maxT = 3) => {
  const p = new Player();
  p.reset(start.x, start.y, start.facing || 1);
  p.vx = start.vx || 0; p.vy = start.vy || 0;
  p.onGround = !!start.onGround;
  if (start.airJumps != null) p.airJumps = start.airJumps;
  const input = { moveDir: 0, beamHeld: false, radialHeld: false };
  const st = { t: 0 }, frames = [];
  let press = null, ok = false;
  for (let i = 0; i < maxT * 120; i++) {
    const c = policy(p, st) || {};
    input.moveDir = c.move | 0;
    if (c.jump) { p.tryJump(); press = 'jump'; }
    if (c.dash) { p.tryDash(); press = 'dash'; }
    p.update(STEP, input, world);
    st.t += STEP;
    const end = goal(p);
    if (i % 2 === 0 || end) {
      frames.push({ x: p.cx, y: p.y + p.h, s: p.sliding ? 1 : 0, d: p.dashing ? 1 : 0, f: p.facing, press });
      press = null;
    }
    if (end) { ok = true; break; }
    if (!p.alive) break;
  }
  return { frames, ok, dt: 1 / 60 };
};

// ── the demos (stage 1 = level index 0, stage 2 = index 1) ──────────────────
const once = (st, k) => (st[k] ? false : (st[k] = true));
export const DEMOS = {
  move: (w, p) => recordGhost(w, { x: p.x, y: p.y, onGround: true }, () => ({ move: 1 }), (q) => q.x > p.x + 230, 1.4),
  // a running start into the hop step; the press comes at the lip
  jump: (w, p) => recordGhost(w, { x: Math.min(p.x, 330), y: p.y, vx: 360, onGround: true },
    (q, st) => ({ move: 1, jump: q.onGround && q.x + q.w > 370 && once(st, 'j') }), (q) => q.onGround && q.x > 560, 2),
  // the gate: a block past one jump. Jump, and jump AGAIN at the top: the second press lifts it over (the real physics)
  double: (w, p) => recordGhost(w, { x: p.x, y: p.y, onGround: true, facing: 1 },
    (q, st) => {
      const out = { move: st.j2 && q.x + q.w / 2 > 622 && !q.onGround ? -1 : 1 }; // over the block: ease off so it LANDS on it
      if (q.onGround && !st.j1 && st.t > 0.25) { st.j1 = true; out.jump = true; }
      else if (st.j1 && !st.j2 && !q.onGround && q.vy > -140) { st.j2 = true; out.jump = true; }
      return out;
    }, (q) => q.onGround && q.y + q.h <= 492 && q.x > 600, 3),
  // the chimney: toward a wall, jump, kick off it to the other, and over the top onto the block
  walljump: (w) => recordGhost(w, { x: 1435, y: 678, onGround: true }, (q, st) => {
    st.dir ??= 1;
    if (q.y + q.h < 375) return { move: 1 };
    if (q.onGround) return { move: st.dir, jump: once(st, 'j0') };
    // hold into the wall for a beat (the slide shows), then kick off it toward the other one
    if (q.sliding) { st.slide = (st.slide || 0) + STEP; if (st.slide > 0.09) { st.slide = 0; st.dir = -q.wallDir; return { move: st.dir, jump: true }; } return { move: q.wallDir }; }
    if (q.wallDir !== 0 && q.vy > -100) return { move: q.wallDir };
    return { move: st.dir };
  }, (q) => q.onGround && q.y + q.h <= 381 && q.x > 1500, 3),
  // stage 2: a jump would hit the low ceiling; a dash at the lip crosses
  dash: (w, p) => recordGhost(w, { x: Math.min(p.x, 760), y: p.y, vx: 360, onGround: true },
    (q, st) => ({ move: 1, dash: q.x + q.w >= 882 && once(st, 'd') }), (q) => q.onGround && q.x > 1120, 2)
};

// where each lesson arms (pure: tested) — p = player, s = run state
export const ARM = {
  move: (p, s) => s.time > 0.7,
  jump: (p) => p.onGround && p.x + p.w > 318 && p.x < 420,
  // at the foot of the gate (stage 1): standing, a double jump still in hand
  double: (p, s) => p.onGround && p.airJumps > 0 && p.x + p.w > 508 && p.x + p.w < 600 && s.done.has('jump'),
  energy: (p, s) => (p.onGround && p.x > 875) || s.beam || s.hit || p.volt < 70,
  walljump: (p) => p.x > 1404 && p.x + p.w < 1500 && p.y > 560,
  // the first boss, the moment its name plate is gone (the intro's control lock is over)
  armor: (p, s) => !!s.boss && s.boss.alive && !s.boss.shielded && s.intro <= 0,
  hurt: (p, s) => s.hit && s.done.has('energy'),
  low: (p, s) => p.alive && p.volt < 30 && s.done.has('energy'),
  // at the lip (the dash only lands from its last ~20 units): the freeze snaps, and the taught press dashes from right here
  dash: (p) => p.onGround && p.x + p.w >= 880 && p.x + p.w < 900
};
/** The stage (level index) each lesson belongs to. */
export const STAGE_OF = { move: 0, jump: 0, double: 0, energy: 0, walljump: 0, hurt: [0, 1], low: [0, 1], dash: 1, armor: 2 };
const inStage = (id, i) => { const s = STAGE_OF[id]; return Array.isArray(s) ? s.includes(i) : s === i; };

const BLOCK_TOP = 380; // stage 1: the chimney's right block
const onBlock = (p) => (p.onGround && p.y + p.h <= BLOCK_TOP + 2 && p.x > 1480) || p.x > 1920;

export class Tutorial {
  /** @param {any} g the Game · @param {{ load: () => any, save: (r: any) => void } | undefined} store */
  constructor(g, store) {
    this.g = g; this.store = store;
    const rec = store?.load?.();
    this.on = !!rec && !rec.over;
    this.done = new Set(rec && Array.isArray(rec.done) ? rec.done.filter((x) => TUT_LESSONS.includes(x)) : []);
    this.cur = null; this.timeScale = 1; this.holdWorld = false;
    this.fx = []; this.clock = 0; this.level = -1;
    this.render = this._blankRender();
    this._pm = 0; this._pb = false; this._pr = false; this._q = [];
    this.tries = 0; this.nextTry = 0; this.badgeT = 0; this.payback = 0; this.arrowT = 0;
    this.ev = this._blankEv();
  }

  _blankRender() { return { cd: 0, lesson: null, phase: null, dim: 0, spots: [], bar: false, pips: false, coach: null, hold: false, holdProg: 0, urgent: false, ghost: null, arrow: null, charge: null, demo: null }; }
  _blankEv() { return { jumped: false, air: false, dashed: false, fired: false, hit: false, caps: 0 }; }
  get active() { return this.on; }

  // ── persistence ──
  _save() { this.store?.save?.({ v: 1, done: [...this.done], over: !this.on }); }
  _learn(id) {
    if (this.done.has(id)) return;
    this.done.add(id);
    if (TUT_CORE.every((k) => this.done.has(k))) this.on = false;
    this._save();
    this._ui();
  }

  /** Throw away the whole run: skip button, a veteran's late cloud save, a test. */
  retire() {
    const was = this.on || this.cur;
    this.on = false; this._end(); this.ev = this._blankEv();
    for (const k of TUT_LESSONS) this.done.add(k);
    this.badgeT = 0; this.arrowT = 0; this.payback = 0;
    if (was) this._save();
    this._ui();
  }
  /** Options → replay: forget every lesson and start over (the caller reloads stage 1). */
  replay() { this.done.clear(); this.on = true; this.barBorn = false; this._end(); this.ev = this._blankEv(); this._save(); this._ui(); }

  /** Pending lessons of the current stage. */
  pending(i = this.level) { return this.on ? TUT_LESSONS.filter((id) => !this.done.has(id) && inStage(id, i)) : []; }

  onLevel(i) {
    this.level = i; this._end(); this.ev = this._blankEv(); this._armor = null; this.tries = 0; this.nextTry = 0; this.payback = 0; this.arrowT = 0;
    this._ui();
  }
  /** The run ends at the first boss's fall (its armor lesson is the last beat). */
  onWin(i) { if (this.on && i >= 2) { this.on = false; this._save(); } this._end(); this._ui(); }
  /** A jump / dash press from any device (keys, touch, pad). */
  press(kind) { if (this.on) this._q.push(kind); }
  /** A mouse click or a tap anywhere: three in a row end a freeze before its countdown has run out. */
  click() { const c = this.cur; if (c && c.cdOn && c.phase !== 'live' && countClick(c)) { c.min = Math.min(c.min, c.t); c.act = true; } }

  // ── the reactive DOM side (skip button, bar birth, badge, touch-button glow) ──
  _ui() {
    const p = this.g.player, s = this._screen(p.cx, p.cy);
    const energyDone = !this.on || this.done.has('energy') || this.level !== 0 || this.barBorn; // once born, the bar stays
    const c = this.cur;
    const bar = c && c.id === 'energy' && c.phase === 'birth' ? 'birth' : energyDone ? 'shown' : 'hidden';
    this.g.ui.tutor?.({
      active: this.on, lesson: c ? c.id : null, coach: c ? this.render.coach : null,
      bar, ballX: s.x, ballY: s.y,
      badge: this.badgeT > 0 ? (this.badgeKind || 'both') : null
    });
  }
  _screen(x, y) {
    const v = this.g._view;
    return v ? { x: (x - v.camX) * v.scale, y: (y - v.camY) * v.scale } : { x: 0, y: 0 };
  }

  // ── showing a lesson ──
  _show(id, phase, opt) {
    const g = this.g, p = g.player;
    // a lesson that stops the world cannot be dismissed by a stray press: it stays for at least MIN_FREEZE seconds, with a
    // countdown on screen, and only presses AFTER the countdown count (players hammer buttons as a stage begins)
    const frozen = opt.hold === 'full' || opt.hold === 'slow' || phase === 'birth';
    const min = frozen ? Math.max(MIN_FREEZE, opt.min ?? 0) : (opt.min ?? 0.3);
    this.cur = { id, phase, t: 0, act: false, snap: !!opt.snap, hold: opt.hold || 'none', slow: opt.slow ?? 0.15, dim: opt.dim ?? 0.55, min, max: opt.exact ? Math.max(opt.max ?? 4, min + 0.6) : Math.max(opt.max ?? 4, frozen ? min + 6 : 0), cdOn: frozen };
    const demo = DEMOS[id] && opt.ghost !== false ? DEMOS[id](g.world, p) : null;
    const R = this.render;
    R.lesson = id; R.phase = phase; R.coach = opt.coach || null; R.hold = !!opt.holdGlyph; R.holdProg = 0; R.urgent = false;
    R.ghost = demo && demo.frames.length ? { frames: demo.frames, t: 0, dt: demo.dt } : null;
    R.arrow = null; R.charge = null; R.bar = !!opt.bar;
    this._spots = opt.spots || (() => [{ x: p.cx, y: p.cy, r: 80 }]);
    if (opt.hold === 'full') g.audio.tutFreeze?.();
    this._ui();
  }
  _goLive() {
    const c = this.cur; if (!c) return;
    if (c.hold === 'full' || c.hold === 'slow') this.g.audio.tutRelease?.();
    c.phase = 'live'; c.hold = 'none'; c.dim = this.cur.id === 'walljump' ? 0.12 : 0; this.render.phase = 'live';
    if (c.id === 'armor') this.render.demo = null; // the boss moves again: the coach glyph stays, the demo goes
    this._ui();
  }
  _end() {
    this.cur = null; this.holdWorld = false; this.timeScale = 1;
    const R = this.render; R.cd = 0; R.lesson = null; R.phase = null; R.coach = null; R.ghost = null; R.spots = []; R.bar = false; R.hold = false; R.charge = null; R.urgent = false; R.demo = null; R.pips = false;
  }
  _finish(id, quiet) {
    if (this.cur && this.cur.id === id) {
      const hard = this.cur.hold === 'full' || this.cur.hold === 'slow';
      this._end();
      if (hard && !quiet) this.g.audio.tutRelease?.();
    }
    if (!quiet) { this.g.audio.tutDone?.(); this.fx.push({ kind: 'done' }); }
    this._learn(id);
  }

  _start(id) {
    const p = this.g.player;
    const ball = () => ({ x: p.cx, y: p.cy, r: 78 });
    switch (id) {
      case 'move': return this._show('move', 'hint', { hold: 'world', dim: 0.32, coach: 'right', max: 99, spots: () => [ball()] });
      case 'jump': return this._show('jump', 'freeze', { hold: 'full', dim: 0.58, coach: 'jump', spots: () => [ball(), { x: 480, y: 660, r: 110 }] });
      case 'double': return this._show('double', 'freeze', { hold: 'full', dim: 0.58, coach: 'jump', spots: () => [ball(), { x: 645, y: 600, r: 150 }] });
      case 'energy':
        this.badgeKind = 'both'; this.badgeT = 0;
        this.g.audio.tutBirth?.(); this.barBorn = true;
        return this._show('energy', 'birth', { hold: 'full', dim: 0.62, ghost: false, max: 1.7, min: 0.9, spots: () => [ball()], bar: true });
      case 'walljump': return this._show('walljump', 'freeze', { hold: 'full', dim: 0.55, coach: 'jump', spots: () => [ball(), { x: 1452, y: 500, r: 190 }] });
      case 'hurt':
        this.badgeKind = 'life'; this.badgeT = 2.2; this.fx.push({ kind: 'bite' });
        this.g.audio.tutStamp?.();
        return this._show('hurt', 'freeze', { hold: 'full', dim: 0.5, ghost: false, exact: true, max: 3.6, min: 0.35, spots: () => [ball()], bar: true });
      case 'low': {
        this.badgeKind = 'life'; this.badgeT = 2.6; this.arrowT = 4;
        this.g.audio.heartbeat?.(0.8);
        return this._show('low', 'freeze', { hold: 'full', dim: 0.55, ghost: false, exact: true, max: 3.6, min: 0.35, bar: true, spots: () => { const c = this._nearestCap(); return c ? [ball(), { x: c.x, y: c.y, r: 50 }] : [ball()]; } });
      }
      case 'dash': return this._show('dash', 'freeze', { hold: 'full', snap: true, dim: 0.58, coach: 'dash', spots: () => [ball(), { x: 1005, y: 990, r: 140 }] });
      case 'armor': {
        // the first boss: a ghost on a high perch shows a partial shot bouncing off (✗), then a FULL
        // charge cracking exactly one plate (−1). Frozen once per session; after a reload it is a live coach.
        const b = this.g.world.boss;
        const first = !this.armorSeen; this.armorSeen = true;
        this._show('armor', first ? 'freeze' : 'live', { hold: first ? 'full' : 'none', dim: first ? 0.6 : 0, ghost: false, coach: 'beam', holdGlyph: true, min: 1.2, max: 7,
          spots: () => (b && b.alive ? [ball(), { x: b.x + b.w / 2, y: b.y + b.h / 2, r: Math.max(b.w, b.h) * 0.62 }] : [ball()]) });
        this.render.pips = true;
        if (first) this.render.demo = { kind: 'armor', t: 0, perch: this._perch() };
        return;
      }
    }
  }

  /** The high perch nearest the boss: where a full charge's band reaches it from (the demo stands there). */
  _perch() {
    const b = this.g.world.boss, bx = b ? b.x + b.w / 2 : 700;
    let best = null, bd = Infinity;
    for (const q of this.g.world.platforms) {
      if (q.wall || q.bound || q.y > 320 || q.w > 400) continue;
      const d = Math.abs(q.x + q.w / 2 - bx);
      if (d < bd) { bd = d; best = q; }
    }
    return best ? { x: best.x + best.w / 2, y: best.y } : { x: bx - 300, y: 280 };
  }

  _nearestCap() {
    const p = this.g.player, v = this.g._view;
    let best = null, bd = Infinity;
    for (const c of this.g.world.capsules) {
      if (c.taken) continue;
      if (v && (c.x < v.camX - 40 || c.x > v.camX + v.w + 40 || c.y < v.camY - 40 || c.y > v.camY + v.h + 40)) continue;
      // a capsule beside a live foe is a worse first pointer than a farther safe one
      const guarded = this.g.world.enemies.some((e) => e.alive && Math.hypot(e.x + e.w / 2 - c.x, e.y + e.h / 2 - c.y) < 140);
      const d = Math.hypot(c.x - p.cx, c.y - p.cy) + (guarded ? 600 : 0);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }

  // ── after every fixed step: events, completions, arming ──
  postStep() {
    if (!this.on && !this.cur) return;
    const g = this.g, p = g.player, w = g.world, E = this.ev;
    if (p.justJumped) { E.jumped = true; if (!p.onGround && p.airJumps < T.maxAirJumps) E.air = true; }
    if (p.justWallJumped) E.jumped = true;
    if (p.justDashed) E.dashed = true;
    if (w.beamBlast && w.beamBlast !== this._blast) { E.fired = true; this._lastCost = this._chargeCost || 0; }
    this._blast = w.beamBlast;
    if (p.hitFlash > (this._hf || 0) + 0.5) E.hit = true; // a fresh hit (hitFlash jumps to 1)
    this._hf = p.hitFlash;
    let caps = 0; for (const c of w.capsules) if (c.taken) caps++;
    if (caps > E.caps && this.payback > 0) this.fx.push({ kind: 'gain', amount: caps - E.caps });
    E.caps = caps;
    if (g.skills.beamActive) { const c = g.skills.previewCost(p); this._chargeCost = c ? c.amount : 0; } else this._chargeCost = 0;
    if (!this.on) { E.jumped = E.air = E.dashed = E.fired = E.hit = false; return; }

    // completions (doing it before the lesson showed counts too)
    const lv = this.level, has = (id) => this.done.has(id);
    if (lv === 0) {
      if (!has('move') && Math.abs(p.x - w.spawn.x) > 40) this._finish('move', !this.cur || this.cur.id !== 'move');
      if (!has('jump') && E.jumped) this._finish('jump', !this.cur || this.cur.id !== 'jump');
      if (!has('double') && E.air && has('jump')) this._finish('double', !this.cur || this.cur.id !== 'double');
      if (!has('walljump') && onBlock(p)) this._finish('walljump', !this.cur || this.cur.id !== 'walljump');
      if (!has('energy') && E.fired && this.cur && this.cur.id === 'energy') {
        this._finish('energy');
        this.fx.push({ kind: 'tear', amount: this._lastCost || T.costBeamMax });
        this.badgeKind = 'both'; this.badgeT = 3.5; this.payback = 8;
      }
    }
    if (lv === 1 && !has('dash') && E.dashed) this._finish('dash', !this.cur || this.cur.id !== 'dash');
    if (lv === 2 && !has('armor')) {
      const b = w.boss;
      if (b && this._armor != null && b.armor < this._armor) { this._finish('armor'); this.fx.push({ kind: 'crack' }); }
      // the refused answer: a partial shot that reaches the boss tinks off it with a red ✗
      else if (E.fired && b && w.beamBlast && !w.beamBlast.max && w.beamBlast.y < b.y + b.h && w.beamBlast.y + w.beamBlast.h > b.y) this.fx.push({ kind: 'tink' });
      this._armor = b ? b.armor : null;
    }

    // the current lesson's own exits
    const c = this.cur;
    if (c) {
      if (c.id === 'double' && c.phase === 'live' && (p.x > 780 || p.x < 380)) this._end(); // walked away from the gate: the coach rests
      else if (c.id === 'walljump' && c.phase === 'live' && (p.x < 1340 || p.x > 1560)) this._end(); // left the chimney: the coach rests until they come back
      else if (c.id === 'jump' && c.phase === 'live' && p.x > 600) this._end();
      else if (c.id === 'dash' && c.phase === 'live' && p.x > 1200) this._end();
    }

    // arm the next lesson (one at a time; the run state is what ARM reads)
    if (!this.cur && p.alive) {
      const s = { time: g.time, done: this.done, beam: g.input.beamHeld, hit: E.hit, boss: w.boss, intro: g.introT };
      for (const id of this.pending()) {
        if (id === 'energy' && !this.done.has('move')) continue;
        if (id === 'walljump' && this.ev._wjSeen) continue;
        if (ARM[id](p, s)) {
          if (id === 'hurt' || id === 'low') this._learn(id); // one-shot panels: shown = learned
          if (id === 'walljump') this.ev._wjSeen = true;
          this._start(id);
          break;
        }
      }
      // the chimney coach comes back (live, no freeze) whenever they stand in it again
      if (!this.cur && lv === 0 && !this.done.has('walljump') && this.ev._wjSeen && ARM.walljump(p)) {
        this._show('walljump', 'live', { hold: 'none', dim: 0.12, coach: 'jump', spots: () => [{ x: p.cx, y: p.cy, r: 78 }, { x: 1452, y: 500, r: 190 }] });
      }
    }
    E.jumped = E.air = E.dashed = E.fired = E.hit = false;
  }

  // ── every rendered frame, real time ──
  frame(dt) {
    this.clock += dt;
    if (this.badgeT > 0) { this.badgeT -= dt; if (this.badgeT <= 0) this._ui(); }
    if (this.payback > 0) this.payback -= dt;
    if (this.arrowT > 0) this.arrowT -= dt;
    const g = this.g, p = g.player;
    // input edges from every device
    const K = g.keys, M = g.mouse, U = g.uiHold, P = g.pad, D = g.dbgHold;
    const md = g._moveDir(), beam = !!(K.beam || M.beam || U.beam || P.beam || D.beam), radial = !!(K.radial || M.radial || U.radial || P.radial || D.radial);
    const edges = this._q.splice(0);
    if (md !== 0 && md !== this._pm) edges.push('move');
    if (beam && !this._pb) edges.push('beam');
    if (radial && !this._pr) edges.push('radial');
    this._pm = md; this._pb = beam; this._pr = radial;

    const c = this.cur, R = this.render;
    if (!c) { this.timeScale = 1; this.holdWorld = false; R.dim = Math.max(0, R.dim - dt * 4); this._arrow(); return; }
    c.t += dt;
    if (R.ghost) R.ghost.t += dt;
    if (R.demo) R.demo.t += dt;
    if (edges.length && c.t >= c.min) c.act = true; // only presses after the countdown count
    R.cd = c.cdOn && c.phase !== 'live' ? Math.max(0, c.min - c.t) : 0;
    const acted = c.t >= c.min && c.act;

    switch (c.id) {
      case 'energy': this._energy(c, dt, edges, beam); break;
      case 'move': if (edges.length && c.phase !== 'live') { c.hold = 'none'; c.phase = 'live'; R.phase = 'live'; c.dim = 0.18; } break;
      case 'hurt': case 'low':
        if (acted || c.t > c.max) { this._end(); this.g.audio.tutRelease?.(); }
        break;
      default:
        if (c.phase !== 'live') {
          // the taught press releases the world at once (its own step then performs it)
          const taught = c.t >= c.min && edges.includes(c.id === 'dash' ? 'dash' : c.id === 'armor' ? 'beam' : 'jump');
          if (taught || acted || c.t > c.max) this._goLive();
        }
    }
    // a hold-coach (the boss lesson) fills its ring while the shot is held
    if (this.cur && this.cur.id === 'armor') R.holdProg = beam ? Math.min(1, R.holdProg + dt / (T.beamMaxHold - T.beamDeadzone)) : Math.max(0, R.holdProg - dt * 3);
    const cc = this.cur;
    // the clock: ease into the freeze ("bullet time"), snap out of it
    const target = !cc ? 1 : cc.hold === 'full' ? 0 : cc.hold === 'slow' ? cc.slow : 1;
    this.timeScale = target < this.timeScale ? (cc && cc.snap ? target : Math.max(target, this.timeScale - dt * 7)) : target;
    this.holdWorld = !!cc && cc.hold === 'world';
    // the lightbox
    const dimT = cc ? cc.dim : 0;
    R.dim += (dimT - R.dim) * Math.min(1, dt * (dimT > R.dim ? 9 : 5));
    if (cc) {
      R.spots = this._spots();
      R.urgent = cc.id === 'walljump' && p.sliding;
      if (cc.id === 'move' && c.t > 6) cc.dim = 0.12;
    }
    this._arrow();
  }

  _arrow() {
    const R = this.render;
    if (this.arrowT > 0) { const cap = this._nearestCap(); R.arrow = cap ? { x: cap.x, y: cap.y } : null; if (!cap) this.arrowT = 0; }
    else R.arrow = null;
  }

  _energy(c, dt, edges, beam) {
    const R = this.render;
    if (c.phase === 'birth') {
      if (c.t > 0.85 && !this._stamped) { this._stamped = true; this.badgeKind = 'both'; this.badgeT = 99; this.g.audio.tutStamp?.(); this._ui(); }
      if ((c.t >= c.min && c.act) || c.t > c.max) {
        this._stamped = false;
        c.phase = 'charge'; c.cdOn = false; c.t = 0; c.hold = 'world'; c.dim = 0.5; c.max = 6; R.phase = 'charge';
        R.coach = 'beam'; R.hold = true; R.bar = true; R.ghost = null;
        const p = this.g.player;
        const foe = this.g.world.enemies.find((e) => e.alive && e.type === 'patrol' && Math.abs(e.x - p.cx) < 700);
        this._spots = () => { const s = [{ x: p.cx, y: p.cy, r: 78 }]; if (foe && foe.alive) s.push({ x: foe.x + foe.w / 2, y: foe.y + foe.h / 2, r: 60 }); return s; };
        this.g.audio.tutRelease?.();
        this._ui();
      }
      return;
    }
    if (c.phase === 'charge') {
      // the world holds its breath while they learn the charge; any OTHER input gives it back
      const other = edges.some((e) => e !== 'beam');
      R.holdProg = beam ? Math.min(1, R.holdProg + dt / (T.beamMaxHold - T.beamDeadzone)) : Math.max(0, R.holdProg - dt * 3);
      R.charge = this.g.skills.beamActive && this._chargeCost > 0 ? { amount: this._chargeCost } : null;
      c.dim = beam ? 0.4 : 0.5;
      if (other || (!beam && c.t > c.max) || c.t > c.max + 4) { c.phase = 'live'; c.hold = 'none'; c.dim = 0; R.phase = 'live'; this._ui(); }
      return;
    }
    // live: the coach glyph stays until a shot is fired
    R.holdProg = beam ? Math.min(1, R.holdProg + dt / (T.beamMaxHold - T.beamDeadzone)) : Math.max(0, R.holdProg - dt * 3);
    R.charge = this.g.skills.beamActive && this._chargeCost > 0 ? { amount: this._chargeCost } : null;
  }
}
