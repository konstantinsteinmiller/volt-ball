// tutorial.js — the first-play coach. Wordless lessons woven into stages 1–2,
// each one a short beat with ONE job:
//
//   move      the ball rolls a ghost of itself to the right; the ▶ input glows
//   jump      (0.8.6 fit test: 42 touch players never got past the first knee-high block) the ball is pushed against a wall one
//             jump clears and has never jumped: the jump input glows (the touch button breathes, a finger taps it), the world
//             runs. The double jump has no lesson any more (owner, 5 Dec 2026): it is found
//   energy    THE ONE BAR: the Volt bar is born out of the ball (it was hidden until now),
//             stamps ♥ LIFE = ⚡ AMMO, and the first charge visibly pours out of that bar
//             into the ball; the kill's capsules fly back into it
//   walljump  (Generator Yard's side shaft, off the way on: firstHour.js) a live coach while the ball stands in it; the ghost
//             wall-jumps to the top on a loop. Never a freeze: no stage before the first boss needs the move
//   hurt      the first hit: a freeze-frame, the hit bites the same bar (♥ side lights)
//   low       the first time under 30 %: the bar, the pale ball and the nearest capsule
//   dash      learned by dashing anywhere past Spark (Gap Run's signs and its harmless first field teach it: no lesson shows)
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
import { stepGrind, catchRail } from './rails.js';
import { SPARK_OPEN as SO } from './levels.js';

const T = TUNING;
export const TUT_LESSONS = ['move', 'jump', 'energy', 'walljump', 'hurt', 'low', 'dash', 'armor'];
/** The run is over once these are learned (the others are opportunistic beats). */
export const TUT_CORE = ['move', 'energy', 'armor'];

const STEP = 1 / 120;
/** Seconds on Spark without moving before the ▶ coach shows (roadmap #12: the player finds the controls first). */
export const MOVE_WAIT = 4;
/** ...on a keyboard (0.8.6 fit test: 24 % of the desktop players never moved 170 units from the spawn, against 9 % of the phones):
 *  the arrow / WASD keys show beside the ball much sooner. */
export const MOVE_WAIT_KEYS = 1.5;
/** Seconds pushed against a wall one jump clears, never having jumped, before the jump coach shows. */
export const JUMP_WAIT = 1.2;
/** ...on a touch screen, where the jump is a button the thumb has to find: the button flashes after this much (0.10.3 report:
 *  10.5 % of phone sessions pushed against Spark's first block for 1.2 s; `blocked` is still sent at JUMP_WAIT, to compare). */
export const JUMP_WAIT_TOUCH = 0.5;
/** The tallest step the jump coach answers (a jump rises 149; taller is the double jump's or the wall's business). */
export const JUMP_STEP = 140;
/** The solid the ball (on the ground) is pushed against in direction `dir`, if it is a step one jump clears; else null. */
export const stepAhead = (p, world, dir) => {
  if (!dir || !p.onGround) return null;
  const feet = p.y + p.h;
  for (const s of world.platforms) {
    if (s.bound || s.off || s.move || s.phase) continue;
    const gap = dir > 0 ? s.x - (p.x + p.w) : p.x - (s.x + s.w);
    if (gap < -2 || gap > 6) continue;
    const rise = feet - s.y;
    if (rise < 12 || rise > JUMP_STEP || s.y + s.h < feet - 4) continue;
    return s;
  }
  return null;
};
/** The least time (s) a freeze-frame lesson stays up before a press can dismiss it (counted from the end of the slow-down). */
export const MIN_FREEZE = 1.5;
/**
 * THE SLOW-DOWN INTO A FREEZE (playtest-flaws, 3 Dec 2026): a lesson or a tip never yanks the player out of play. The world
 * eases from full speed to a stop over RAMP seconds (the hero still answers the stick while it slows), the lesson's words and
 * marks are up from the first frame of it, and the least time on screen grows by the same RAMP.
 */
export const RAMP = 0.75;
/** The clock's speed `t` seconds into a freeze (0 = still): a quadratic ease-out to `floor`. */
export const rampScale = (t, floor = 0) => (t >= RAMP ? floor : floor + (1 - floor) * (1 - t / RAMP) ** 2);
/** Game seconds that pass during a whole ramp to a stop: ∫(1-u)² over RAMP = RAMP / 3. A lesson that must stop the hero at a
 *  spot arms this much travel early (`ahead`). */
export const RAMP_TRAVEL = RAMP / 3;
/** No two freezes within this many seconds of each other: a beat that would arm sooner shows without stopping the world. */
export const FREEZE_GAP = 10;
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
  // (the cables carry the ghost as they carry the ball: on Spark's cliff the "move" ghost rolls onto the first ride, it does not
  // drop off the lip — rails.js needs no more of the game than this)
  const sim = { player: p, world, input, juice: {}, audio: {} };
  const st = { t: 0 }, frames = [];
  let press = null, ok = false;
  for (let i = 0; i < maxT * 120; i++) {
    const c = policy(p, st) || {};
    input.moveDir = c.move | 0;
    if (c.jump) { p.tryJump(); press = 'jump'; }
    if (c.dash) { p.tryDash(); press = 'dash'; }
    if (!stepGrind(sim, STEP)) { p.update(STEP, input, world); catchRail(sim); }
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

// ── the demos ───────────────────────────────────────────────────────────────
const once = (st, k) => (st[k] ? false : (st[k] = true));
/** The wall-jump shaft of a stage (`level.chimney`: its inner faces x0..x1, its floor and the height of its top), or null. */
const chimneyOf = (w) => w?.level?.chimney || null;
export const DEMOS = {
  // (a ghost that has rolled onto a cable rides it to its end: on Spark's cliff the answer to "move" is the whole first ride)
  move: (w, p) => recordGhost(w, { x: p.x, y: p.y, onGround: true }, () => ({ move: 1 }), (q) => q.x > p.x + 230 && !q.grind, 2.6),
  // the chimney: toward a wall, jump, kick off it to the other, and over the top onto the ledge
  walljump: (w) => {
    const c = chimneyOf(w);
    if (!c) return { frames: [], ok: false, dt: 1 / 60 };
    return recordGhost(w, { x: c.x0 + 31, y: c.floor - 42, onGround: true }, (q, st) => {
      st.dir ??= 1;
      if (q.y + q.h < c.top - 5) return { move: 1 };
      if (q.onGround) return { move: st.dir, jump: once(st, 'j0') };
      // hold into the wall for a beat (the slide shows), then kick off it toward the other one
      if (q.sliding) { st.slide = (st.slide || 0) + STEP; if (st.slide > 0.09) { st.slide = 0; st.dir = -q.wallDir; return { move: st.dir, jump: true }; } return { move: q.wallDir }; }
      if (q.wallDir !== 0 && q.vy > -100) return { move: q.wallDir };
      return { move: st.dir };
    }, (q) => q.onGround && q.y + q.h <= c.top + 22 && q.x > c.x1, 4);
  }
};

// where each lesson arms (pure: tested) — p = player, s = run state
export const ARM = {
  // roadmap #12 (owner, 4 Dec 2026: "let the player find out the base controls on his own first"): no prompt at the landing any
  // more — only a player who has not moved after MOVE_WAIT seconds gets the live ▶ coach (no lightbox, the world runs)
  move: (p, s) => s.time > (s.touch ? MOVE_WAIT : MOVE_WAIT_KEYS),
  // pushed against a step one jump clears for a moment, never having jumped (s.pushT: tutorial.postStep)
  jump: (p, s) => s.pushT >= (s.touch ? JUMP_WAIT_TOUCH : JUMP_WAIT),
  // (past Spark's pit, a short roll before the crystal that plugs the way: the bar is born where the first shot is asked for)
  energy: (p, s) => (p.onGround && p.x > SO + 880) || s.beam || s.hit || p.volt < 70,
  // standing in the stage's wall-jump shaft, low in it (s.chimney: the level's own)
  // (the shaft stands over the path: its coach is for a ball that JUMPS in it, after the capsules up there — walking through
  // under it used to raise the ghost, the keys and "wall jump" over a screen that already held a field, a crystal and two posts)
  walljump: (p, s) => !!s.chimney && !p.onGround && p.x > s.chimney.x0 - 6 && p.x + p.w < s.chimney.x1 + 6 && p.y > s.chimney.top + 120,
  // the first boss, the moment its name plate is gone (the intro's control lock is over)
  armor: (p, s) => !!s.boss && s.boss.alive && !s.boss.shielded && s.intro <= 0,
  hurt: (p, s) => s.hit && s.done.has('energy'),
  low: (p, s) => p.alive && p.volt < 30 && s.done.has('energy'),
  // (no lesson shows for the dash: Gap Run's signs and its harmless first field teach it, and any dash there counts as learned)
  dash: () => false
};
/** The stage (level index) each lesson belongs to. */
// (three stages, then the first boss: firstHour.js. The dash is Gap Run's, the wall-jump shaft Generator Yard's)
export const STAGE_OF = { move: 0, jump: 0, energy: 0, walljump: 2, hurt: [0, 1, 2], low: [0, 1, 2], dash: 1, armor: 3 };
/** The first boss's arena: its fall ends the tutorial run. */
export const FIRST_BOSS_AT = 3;
const inStage = (id, i) => { const s = STAGE_OF[id]; return Array.isArray(s) ? s.includes(i) : s === i; };

/** On the ledge the shaft `c` leads to. */
const onBlock = (p, c) => !!c && p.onGround && p.y + p.h <= c.top + 22 && p.x > c.x1 - 12 && p.x < c.x1 + 260;
/** Where the coach's second light sits: half way up the shaft. */
const shaftSpot = (c) => ({ x: (c.x0 + c.x1) / 2, y: (c.floor + c.top) / 2, r: 190 });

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
    if (this.cur) this.g.an?.lesson(this.cur.id, 'skip'); // (analytics: the skip button, with the lesson it cut short)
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
    this.guideT = 0; this._climbBest = null; this._climbT = 0; this._kicks = 0;
    this._ui();
  }
  /** The run ends at the first boss's fall (its armor lesson is the last beat). */
  onWin(i) { if (this.on && i >= FIRST_BOSS_AT) { this.on = false; this._save(); } this._end(); this._ui(); }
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
    // a freeze slows in over RAMP (the countdown and the least time on screen grow by it); its words show from the start
    const ramp = frozen ? RAMP : 0;
    const min = frozen ? Math.max(MIN_FREEZE, opt.min ?? 0) + ramp : (opt.min ?? 0.3);
    if (!(this._shown ||= new Set()).has(id)) { this._shown.add(id); g.an?.lesson(id, 'shown'); } // (analytics: once a session)
    this.cur = { id, phase, t: 0, act: false, ramp, hold: opt.hold || 'none', slow: opt.slow ?? 0.15, dim: opt.dim ?? 0.55, min, max: (opt.exact ? Math.max(opt.max ?? 4, min + 0.6) : Math.max(opt.max ?? 4, frozen ? min + 6 : 0)) + (opt.exact ? ramp : 0), cdOn: frozen, demoAt: DEMOS[id] && opt.ghost !== false ? ramp : -1 };
    const R = this.render;
    R.lesson = id; R.phase = phase; R.coach = opt.coach || null; R.hold = !!opt.holdGlyph; R.holdProg = 0; R.urgent = false;
    R.cdMax = min; R.cd = frozen ? min : 0; R.ghost = null; // the ghost is recorded where the world comes to rest (frame(), at demoAt)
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
    if (!this.done.has(id)) this.g.an?.lesson(id, this._shown?.has(id) ? 'done' : 'early'); // (early: done before the lesson ever showed)
    this._learn(id);
  }

  _start(id) {
    const p = this.g.player;
    const ball = () => ({ x: p.cx, y: p.cy, r: 78 });
    switch (id) {
      // roadmap #12 (owner, 4 Dec 2026): the first two lessons no longer stop the world or dim it — "too many tutorial
      // interruptions": a live coach (the glyph, the ghost, the spot), the world running
      case 'move': return this._show('move', 'live', { hold: 'none', dim: 0, coach: 'right', max: 99, spots: () => [ball()] });
      case 'jump': {
        const st = this._step;
        return this._show('jump', 'live', { hold: 'none', dim: 0, coach: 'jump', max: 99, spots: () => (st ? [ball(), { x: st.x + st.w / 2, y: st.y + 10, r: 90 }] : [ball()]) });
      }
      case 'energy':
        this.badgeKind = 'both'; this.badgeT = 0;
        this.g.audio.tutBirth?.(); this.barBorn = true;
        // (playtest-flaws: the birth + charge held the world 10.4 s, wordless: now the birth is ≤ 3 s and the charge hold ≤ 3 s)
        return this._show('energy', 'birth', { hold: 'full', dim: 0.62, ghost: false, exact: true, max: 2.4, min: 0.9, spots: () => [ball()], bar: true });
      // (a live coach, the world running: the shaft is a side way with a prize, nothing the stage needs)
      case 'walljump': { const c = chimneyOf(this.g.world); return this._show('walljump', 'live', { hold: 'none', dim: 0.12, coach: 'jump', max: 99, spots: () => (c ? [ball(), shaftSpot(c)] : [ball()]) }); }
      // the two panels that only SAY something stop the world only when nothing else has lately (FREEZE_GAP): a hit in the
      // middle of the first fight, right after the guardian's own beat, gets the badge and the bar's light without a stop
      case 'hurt': {
        this.badgeKind = 'life'; this.badgeT = 2.2; this.fx.push({ kind: 'bite' });
        this.g.audio.tutStamp?.();
        const calm = this.g.sinceFreeze?.() >= FREEZE_GAP;
        return this._show('hurt', calm ? 'freeze' : 'live', { hold: calm ? 'full' : 'none', dim: calm ? 0.5 : 0, ghost: false, exact: true, max: calm ? 3.6 : 2.2, min: 0.35, spots: () => [ball()], bar: true });
      }
      case 'low': {
        this.badgeKind = 'life'; this.badgeT = 2.6; this.arrowT = 4;
        this.g.audio.heartbeat?.(0.8);
        const calm = this.g.sinceFreeze?.() >= FREEZE_GAP;
        return this._show('low', calm ? 'freeze' : 'live', { hold: calm ? 'full' : 'none', dim: calm ? 0.55 : 0, ghost: false, exact: true, max: calm ? 3.6 : 2.6, min: 0.35, bar: true, spots: () => { const c = this._nearestCap(); return c ? [ball(), { x: c.x, y: c.y, r: 50 }] : [ball()]; } });
      }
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

  /** Nothing stopped the world in the last FREEZE_GAP seconds. */
  _calm() { return !(this.g.sinceFreeze?.() < FREEZE_GAP); }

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
      // never a capsule behind a door that is still shut (playtest-flaws: the low arrow pointed past the armor yard's door)
      if (this.g.world.doors.some((d) => !d.open && d.y < c.y && d.y + d.h > c.y && (d.x - p.cx) * (d.x - c.x) < 0)) continue;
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
    let caps = 0; for (const c of w.capsules) if (c.taken && !c.stolen) caps++; // (stolen: the Storm Flutter's, hooks.js SNATCH)
    if (caps > E.caps && this.payback > 0) this.fx.push({ kind: 'gain', amount: caps - E.caps });
    E.caps = caps;
    if (g.skills.beamActive) { const c = g.skills.previewCost(p); this._chargeCost = c ? c.amount : 0; } else this._chargeCost = 0;
    if (!this.on) { E.jumped = E.air = E.dashed = E.fired = E.hit = false; return; }

    // completions (doing it before the lesson showed counts too)
    const lv = this.level, has = (id) => this.done.has(id);
    if (lv === 0) {
      // (a press that moves the ball: the arrival rides the first cable down by itself, 0.10.3 report, so the distance from the
      // spawn says nothing any more)
      if (!has('move') && (g._moveDir?.() || 0) !== 0 && !p.grind && Math.abs(p.vx) > 40) this._finish('move', !this.cur || this.cur.id !== 'move');
      if (!has('jump') && E.jumped) this._finish('jump', !this.cur || this.cur.id !== 'jump');
      // the jump coach's clock: pushed against a step one jump clears (never counts once a jump was made)
      const st = !has('jump') && stepAhead(p, w, Math.sign(g._moveDir?.() || 0));
      if (st && Math.abs(p.vx) < 20) {
        const was = this.pushT || 0;
        this.pushT = was + STEP; this._step = st;
        if (was < JUMP_WAIT && this.pushT >= JUMP_WAIT) g.an?.blocked?.(g._anWhere?.().progress ?? 0);
      } else this.pushT = 0;
      // (a shot during the bar's birth — the world still slowing in — is not the answer: "hold to charge" is shown first. Run 2:
      // a stray shot ended the lesson at once, and that player never learned to charge)
      if (!has('energy') && E.fired && this.cur && this.cur.id === 'energy' && this.cur.phase !== 'birth') {
        this._finish('energy');
        this.fx.push({ kind: 'tear', amount: this._lastCost || T.costBeamMax });
        this.badgeKind = 'both'; this.badgeT = 3.5; this.payback = 8;
      }
    }
    // a dash anywhere past Spark is the dash learned (Gap Run's signs and its first field teach it)
    if (lv >= 1 && !has('dash') && E.dashed) this._finish('dash', true);
    // the shaft's top reached (or two kicks off its walls): the wall jump is learned
    const ch = chimneyOf(w);
    if (ch && !has('walljump')) {
      if (p.justWallJumped && p.x > ch.x0 - 30 && p.x < ch.x1 + 30) this._kicks = (this._kicks || 0) + 1;
      if (onBlock(p, ch) || this._kicks >= 2) this._finish('walljump', !this.cur || this.cur.id !== 'walljump');
    }
    if (lv === FIRST_BOSS_AT && !has('armor')) {
      const b = w.boss;
      if (b && this._armor != null && b.armor < this._armor) { this._finish('armor'); this.fx.push({ kind: 'crack' }); }
      // the refused answer: a partial shot that reaches the boss tinks off it with a red ✗
      else if (E.fired && b && w.beamBlast && !w.beamBlast.max && w.beamBlast.y < b.y + b.h && w.beamBlast.y + w.beamBlast.h > b.y) this.fx.push({ kind: 'tink' });
      this._armor = b ? b.armor : null;
    }

    // the current lesson's own exits
    const c = this.cur;
    if (c) {
      if (c.id === 'jump' && c.phase === 'live' && c.t > 0.6 && !stepAhead(p, w, Math.sign(g._moveDir?.() || 0)) && p.onGround && Math.abs(p.vx) > 60) this._end(); // walked away from the step: the coach rests
      else if (c.id === 'walljump' && c.phase === 'live' && (!ch || p.x < ch.x0 - 70 || p.x > ch.x1 + 70)) this._end(); // left the shaft: the coach rests until they come back
    }

    // arm the next lesson (one at a time; the run state is what ARM reads)
    if (!this.cur && p.alive) {
      const s = { time: g.time, done: this.done, beam: g.input.beamHeld, hit: E.hit, boss: w.boss, intro: g.introT, touch: !!g.touchPlay, pushT: this.pushT || 0, chimney: ch };
      for (const id of this.pending()) {
        if (id === 'energy' && !this.done.has('move')) continue;
        if (id === 'energy' && !this._calm()) continue; // the bar's birth waits out the gap (it has no place it must happen)
        if (id === 'walljump' && this.ev._wjSeen) continue;
        if (ARM[id](p, s)) {
          if (id === 'hurt' || id === 'low') this._learn(id); // one-shot panels: shown = learned
          if (id === 'walljump') this.ev._wjSeen = true;
          this._start(id);
          break;
        }
      }
      // the shaft's coach comes back whenever they stand in it again
      if (!this.cur && ch && inStage('walljump', lv) && !this.done.has('walljump') && this.ev._wjSeen && ARM.walljump(p, s)) this._start('walljump');
    }
    E.jumped = E.air = E.dashed = E.fired = E.hit = false;
  }

  // ── every rendered frame, real time ──
  frame(dt) {
    this.clock += dt; this._dt = dt;
    if (this.guideT > 0) this.guideT -= dt;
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
    // the dash lesson holds the hero ON the lip while the world slows (the dash only lands from its last ~20 units: a ball that
    // slid on past it during the slow-down would drop into the pit before it could answer)
    if (c.id === 'dash' && c.phase !== 'live' && p.onGround && p.x + p.w > 898) { p.x = 898 - p.w; p.vx = Math.min(p.vx, 0); }
    // the demo starts from where the slow-down left the hero (recorded once the world has stopped)
    if (c.demoAt >= 0 && c.t >= c.demoAt) {
      const demo = DEMOS[c.id](g.world, p); c.demoAt = -1;
      R.ghost = demo && demo.frames.length ? { frames: demo.frames, t: 0, dt: demo.dt } : null;
    }
    if (R.ghost) R.ghost.t += dt;
    if (R.demo) R.demo.t += dt;
    // only presses after the countdown count; a panel that only says something (hurt, low) also ends on a HELD direction
    if ((edges.length || (md !== 0 && (c.id === 'hurt' || c.id === 'low'))) && c.t >= c.min) c.act = true;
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
    // the clock: ease into the freeze over RAMP ("bullet time": the hero still steers while it slows), snap out of it
    const target = !cc ? 1 : cc.hold === 'full' ? 0 : cc.hold === 'slow' ? cc.slow : 1;
    this.timeScale = target < 1 && cc ? (cc.ramp > 0 ? rampScale(cc.t, target) : target) : target;
    this.holdWorld = !!cc && cc.hold === 'world';
    // the lightbox
    const dimT = cc ? cc.dim : 0;
    R.dim += (dimT - R.dim) * Math.min(1, dt * (dimT > R.dim ? 9 : 5));
    if (cc) {
      R.spots = this._spots();
      R.urgent = cc.id === 'walljump' && p.sliding;
    }
    this._arrow();
  }

  /** Point the painted guide arrow at something for `secs` seconds: 'perch' (the boss's high perch), 'cap' (the nearest capsule). */
  pointAt(kind, secs) { this.guideKind = kind; this.guideT = secs; }

  _arrow() {
    const R = this.render, g = this.g, p = g.player;
    if (this.arrowT > 0) { const cap = this._nearestCap(); R.arrow = cap ? { x: cap.x, y: cap.y, r: 26 } : null; if (!cap) this.arrowT = 0; return; }
    if (this.guideT > 0 && this.guideKind === 'perch' && g.world.boss?.alive) {
      const q = this._perch(); R.arrow = { x: q.x, y: q.y - 20, r: 40 }; return;
    }
    // THE ROBOT YARD (playtest-flaws run 2: five of six runs stopped there). Aboard and getting nowhere beside steel the fists can
    // break (a barricade, a generator): point at it. On foot at such steel, with the suit parked behind: point at the suit.
    const steel = p.alive && !this.cur && g.world.breakables.find((b) => b.alive && b.steel && Math.abs(b.x + b.w / 2 - p.cx) < 460 && b.y < p.y + p.h + 40 && b.y + b.h > p.y - 260);
    if (steel) {
      this._steelT = (this._steelT || 0) + (this._dt || 0);
      const suit = !p.ride && (g.world.mechs || []).find((m) => m.state === 'parked' && Math.abs(m.x - p.cx) < 1400);
      if (this._steelT > 3 && p.ride) { R.arrow = { x: steel.x + steel.w / 2, y: steel.y - 10, r: 40 }; return; }
      if (this._steelT > 4 && suit && Math.abs(steel.x + steel.w / 2 - p.cx) < 260) { R.arrow = { x: suit.x + suit.w / 2, y: suit.y - 10, r: 44 }; return; }
    } else this._steelT = 0;
    // STUCK IN A CLIMB (playtest-flaws: 120 s on one ledge of a tower, nothing showing the next one): after 8 s without gaining
    // height inside a tower, the arrow points at the next ledge up that a double jump reaches
    const tw = (g.world.level?.towers || []).find((t) => p.cx > t.x && p.cx < t.x + t.w);
    if (tw && p.alive && !this.cur) {
      const feet = p.y + p.h;
      if (this._climbBest == null || feet < this._climbBest - 30 || this._climbTower !== tw) { this._climbBest = feet; this._climbT = 0; this._climbTower = tw; }
      this._climbT = (this._climbT || 0) + (this._dt || 0);
      if (this._climbT > 8) {
        let best = null, bd = Infinity;
        for (const q of g.world.platforms) {
          if (q.wall || q.bound || q.move || q.x > tw.x + tw.w || q.x + q.w < tw.x) continue;
          const up = feet - q.y;
          if (up < 40 || up > 280) continue;
          const d = up + Math.abs(q.x + q.w / 2 - p.cx) * 0.6;
          if (d < bd) { bd = d; best = q; }
        }
        R.arrow = best ? { x: Math.min(Math.max(p.cx, best.x + 20), best.x + best.w - 20), y: best.y - 6, r: 24 } : null;
        return;
      }
    } else { this._climbBest = null; this._climbT = 0; }
    R.arrow = null;
  }

  _energy(c, dt, edges, beam) {
    const R = this.render;
    if (c.phase === 'birth') {
      if (c.t > 0.85 && !this._stamped) { this._stamped = true; this.badgeKind = 'both'; this.badgeT = 99; this.g.audio.tutStamp?.(); this._ui(); }
      if ((c.t >= c.min && c.act) || c.t > c.max) {
        this._stamped = false;
        c.phase = 'charge'; c.cdOn = false; c.t = 0; c.ramp = 0; c.hold = 'world'; c.dim = 0.5; c.max = 3; R.phase = 'charge';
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
      if (other || (!beam && c.t > c.max) || c.t > c.max + 2.5) { c.phase = 'live'; c.hold = 'none'; c.dim = 0; R.phase = 'live'; this._ui(); }
      return;
    }
    // live: the coach glyph stays until a shot is fired
    R.holdProg = beam ? Math.min(1, R.holdProg + dt / (T.beamMaxHold - T.beamDeadzone)) : Math.max(0, R.holdProg - dt * 3);
    R.charge = this.g.skills.beamActive && this._chargeCost > 0 ? { amount: this._chargeCost } : null;
  }
}
