// analytics.js — gameplay events for Poki's playtests and the Player Fit test (roadmap #Analytics-1).
//
// Poki's SDK takes `measure(category, what, action)`: three LABELS, no numbers, `/` and `^` forbidden, and a `start` must be followed by
// exactly one `complete` or `fail`. So every number is bucketed into a label, and the stage is always `what` (S01 … S15, its place in
// PLAY ORDER) so a dashboard can slice any event by stage. The tracker knows nothing of Poki: it is handed an `emit(category, what, action)`.
//
// LABEL RULES learnt from the 0.5.1 fit test (P4D's events page, 2 Dec 2026):
//  · the digit-range labels this file used to send for time and first input (`0-15`, `60-120`, `0-1` …) never showed up — only `480+`,
//    `8+` and `never` did. The SDK's reason (read from poki-sdk.js on 3 Dec): it refuses a call with MORE THAN TWO RUNS OF DIGITS across
//    category, what and action (`time / L07 / 60-120` has three) and logs a console.error, which P4D counted on 69 % of the fit test's
//    game loads. Every label here has at most two (`S07` + `s120`); pokiPlugin's `measureProblem` and tests/volt/analytics.test keep it so.
//  · nothing sent from `pagehide` arrived (quit, quit_in, summary, and the attempt's last time / capsules). They are still sent, best
//    effort, but what must survive is sent DURING play: `played / m3 / S04` when the session's active play passes each minute mark.
//  · stage labels were the stage ID (L01 …), which stopped matching play order once stages were inserted; they are S + play position.
//
// WHAT THE 0.6.1 FIT TEST TAUGHT (P4D, 592 desktop loads, 3 Dec 2026): 309 of 573 players left Spark uncleared and left NO trace —
// the SDK posts every measure() to the poki.com page (window.parent.postMessage), so whatever is sent while the tab closes dies
// with that page. Where a player quits, and in what state, must therefore be known BEFORE the quit, from events sent live:
//  · prog / S07 / p40                 the first time this session the hero got that far along the stage (tens of %): the LAST one a
//                                     session sent is where it ended
//  · idle / S07 / p40                 10 s without a single press while the stage was on screen (bored, lost, or gone) — where
//  · stuck / S07 / p40                30 s of active play without getting any further than that: a hurdle being fought
//  · revive / S01 / enemy|volt…       stage 1 never takes a life: the bar ran dry, the tanks were gone, the ball came back on the spot
//  · lesson / double / shown|done|skip   each first-play lesson (tutorial.js); tip / zap / S02 each context tip shown (tips.js)
//  · played / s15|s30|s45 / S01       the first minute in detail (then the minute marks)
//  · perf / boot / none|weak-gpu…     what the device said about itself at start (quality.js weakReason), once
//  · perf / tier / lite|res2|res15|res1|minimal   each step the game took down for a slow device (#perf-3)
//  · perf / fps|fpslate / f0 … f55    the median DRAWN frame rate after 30 s and after 2 min of active play
//  · focus / prompt|gained / S01      the "click to play" prompt over a game that has no keyboard focus (a key pressed on the
//                                     portal page never reaches the game)
//  · leave_as, quit_as / idle|stuck|dying|moving / S07   the player's state when the tab went to the background / the page closed:
//                                     idle = no press for 10 s · dying = two lives lost in this tenth of the stage · stuck = 30 s
//                                     without getting further · moving = making progress. Boring (idle) and too hard (dying, stuck)
//                                     read apart, at the position `leave` / `quit` already carry.
//
// What it sends (one attempt = from a stage being loaded to its end: cleared, left, restarted, or the page going away):
//   session / start / desktop|touch       the page opened
//   session / first / yes|no              (a first visit, from the save: set by the host)
//   level   / S07 / start                 an attempt began              ┐ exactly one of these two follows every start:
//   level   / S07 / complete | fail       it ended: cleared, or not    ┘ fail = died out, left, restarted, closed the tab
//   reach   / S07 / first                 the first time this session the stage was loaded (the highest one = how far the session got)
//   played  / s15|s30|s45|m1|m2|m3|m5|m8|m10|m15 / S07   the session's ACTIVE play passed that mark, on this stage (sent live)
//   first_input / S07 / i0|i1|i2|i4|i8|never   seconds from the stage being playable to the first press (lower edge of the bucket)
//   time    / S07 / s0|s15|s30|s60|s120|s240|s480   seconds of ACTIVE play in the attempt (lower edge; paused / menus do not count)
//   capsules/ S07 / c0 … c100             the share of the stage's capsules this attempt took, in tens
//   death   / S07 / enemy|boss|trap|hazard|fall|volt     what ended a life (fall = below the world's edge; volt = ran dry with no hit to blame)
//   death_at/ S07 / p0 … p100             how far along the stage that life ended (tens of %)
//   tank    / S07 / manual|auto           an energy tank was drunk: by the player, or by itself to save a life on an empty bar
//   prog    / S07 / p10 … p100            the first time this session the hero got that far along the stage (live)
//   idle    / S07 / p40                   10 s without a press, there (live, once per stage and place)
//   stuck   / S07 / p40                   30 s of active play without getting further than there (live, once per stage and place)
//   revive  / S01 / <cause>, revive_at / S01 / p40   stage 1 caught a life: the bar ran dry with no tank left (not a death)
//   lesson  / <id> / shown|done|skip      a first-play lesson; tip / <id> / S07: a context tip opened
//   focus   / prompt|gained / S07         the click-to-play prompt over a game without keyboard focus
//   leave   / S07 / p40                   the tab went to the background: how far along the stage (tens of %) — NOT the end of the attempt
//   leave_as / idle|stuck|dying|moving / S07   ...and the player's state at that moment (mood())
//   quit    / S07 / p40                   the page is closing (pagehide, best effort): the stage and how far along
//   quit_in / playing|paused|down|won / S07   what the player was looking at when the page closed (best effort)
//   quit_as / idle|stuck|dying|moving|none / S07   the player's state when the page closed (best effort)
//   summary / maxlevel / S07              the highest stage reached this session (best effort)
//   summary / deaths / n0 … n20+          deaths this session (best effort)
//   summary / attempts / n1 … n20+        attempts this session (best effort)
//   summary / seconds / <time bucket>     active play this session (best effort)
//
// ADDED AFTER THE 0.7.5 MOBILE FIT TEST (report: reports/p4d-events-0.7.5, "Analytics fixes before the next fit test"):
//   bside   / S03 / enter|won|out|back    a B-side room: walked in, its core won, thrown out (a hit or an empty bar), walked out of its
//                                         entry door. While the hero
//                                         is in one, prog / idle / stuck / death_at are NOT sent: the room lies past the exit, so its
//                                         x read as p100 and latched the stage's progress (no p50-p90 after it, a false stuck p100)
//   wj      / S01 / first|chain5          the first wall jump on that stage this session; five wall jumps without touching ground
//   stuckwall / S01 / p50                 the wall-jump safety net rose (a spring pad at the foot of a climb the player was stuck at)
//   fps_on  / S01 / f15                   the drawn frame rate on that stage, once, after 20 s of active play on it
//   stuck_fps / f15 / S01, leave_fps / f15 / S01   the frame rate at the moment a stuck / a leave was sent: slow phones and hurdles
//   bound   / S01 / js|render|gpu|ok      with fps_on: what holds the frame back (Long Animation Frames, Chrome 123+; #perf-6
//                                         step 7). ok: 30 fps or more. Under 30: js = the main thread busy over half the time,
//                                         mostly in script; render = busy, mostly style/layout/paint; gpu = the main thread mostly
//                                         free (raster, compositing, the GPU). Not sent where the browser has no LoAF.
//                                         read together
//   hook    / S01 / seen|shot             the opening's attention hook (the airship's drone): it came into view; it was shot
//   session / first / yes|no              now really sent (it never was): from whether a save existed when the game started
//
// ADDED AFTER THE 0.9.0 FIT TEST (report: reports/p4d-events-0.9.0, "Analytics gaps to close before the next fit test"):
//   gate    / S01 / knock|past|curtain|open   a guardian's sealed gate: the ball bumped the shut gate; the ball stood beyond a live
//                                         guardian (it should not happen any more); the ball met the guardian's lightning curtain;
//                                         the guardian fell and the gate opened (each once per session and stage)
//   first_shot / S01 / p30                the session's first shot (any weapon), on which stage and how far along it
//   clear   / S02 / banner                a stage clear was shown (the hand-over strip), sent for the stage it hands over TO: a session
//                                         that has it and no `reach / S02` closed the tab in the hand-over itself
//   room    / S04 / r1 … r3               the ball came into that room of a climb (towers.js), once per session: a climb reads as
//                                         "stuck" in x-only progress, the room says where in it
//   hook    / S02 / dropshot|dropdeath    a foe the airship dropped was shot down; a life ended by one
//   mini    / S02 / enter|p2|p1|won       the Storm Flutter at Gap Run's gate (flutter.js): it came down to fight; it has two points
//                                         left, one; it was beaten and fled
//
// ADDED AFTER THE 0.9.2 FIT TEST (report: reports/p4d-events-0.9.2, "Analytics gaps to close before the next test"):
//   room    / S04 / out|round             the ball left the tower: by the summit (its doorway, or over the lip) | by the way round
//                                         (game.js _summits; once per session) — the summit's exit, no longer read off tenths
//   room    / S04 / fallback              the first time a ball that stood in the summit dropped back down its hatch (the shutter
//                                         should make it impossible: this proves it)
//   room    / S01 / y1|y2|y3              a beat of the stage was reached (level.marks, on each of the three stages before the
//                                         Gunner — firstHour.js: y1 its development, y2 its twist, y3 its conclusion), with
//                                         ymark / y1 / s0…s480: the attempt's active seconds there
//   bside   / S03 / leave|quit            the tab hid / the page closed while the hero was inside a B-side room (those sessions send
//                                         no prog, so they read as summit losses)

export const lv = (pos) => `S${String(pos | 0).padStart(2, '0')}`;
const bucket = (v, edges, labels) => { for (let i = 0; i < edges.length; i++) if (v < edges[i]) return labels[i]; return labels[labels.length - 1]; };
export const timeBucket = (s) => bucket(s, [15, 30, 60, 120, 240, 480], ['s0', 's15', 's30', 's60', 's120', 's240', 's480']);
export const inputBucket = (s) => bucket(s, [1, 2, 4, 8], ['i0', 'i1', 'i2', 'i4', 'i8']);
export const tens = (frac) => `${Math.round(Math.min(1, Math.max(0, frac)) * 10) * 10}`;
export const countBucket = (n) => (n > 20 ? 'n20+' : `n${n}`);
/** The minute marks of active play reported live (`played / m<N> / S..`): the fit test's 3–8 minute window in detail. */
export const MINUTES = [1, 2, 3, 5, 8, 10, 15];
/** Every live mark in order: the first minute in 15 s steps (s15 s30 s45), then the minute marks. */
export const MARKS = [...[15, 30, 45].map((s) => ({ at: s, label: `s${s}` })), ...MINUTES.map((m) => ({ at: m * 60, label: `m${m}` }))];
/** Seconds without a press that make a player idle; seconds of active play without getting further that make one stuck. */
export const IDLE_S = 10;
export const STUCK_S = 30;
const band = (frac) => Number(tens(frac));
/** Frames a second, as a letter-first bucket (lower edge): f0 f5 f10 f15 f20 f25 f30 f45 f55. */
export const fpsBucket = (fps) => bucket(fps, [5, 10, 15, 20, 25, 30, 45, 55], ['f0', 'f5', 'f10', 'f15', 'f20', 'f25', 'f30', 'f45', 'f55']);
/** Active-play seconds at which the drawn frame rate is reported, and the label each goes out under. */
export const FPS_MARKS = [{ at: 30, what: 'fps' }, { at: 120, what: 'fpslate' }];
/** The `bound` label: the fps bucket, the share of wall time in long animation frames, the script share of those. */
export const boundLabel = (f, busy, script) => (['f30', 'f45', 'f55'].includes(f) ? 'ok' : busy > 0.5 ? (script > 0.5 ? 'js' : 'render') : 'gpu');

/** Active-play seconds on a stage before its own frame rate is sent (`fps_on / S01 / f15`). */
export const FPS_ON_STAGE_S = 20;

export class Analytics {
  /** @param {(category: string, what: string, action: string) => void} emit */
  constructor(emit) {
    this.emit = emit;
    this.log = [];              // the last events, for the dev probe (window.__prism.analytics)
    this.seen = new Set();      // stages already reached this session
    this.maxLevel = 0;
    this.deaths = 0; this.attempts = 0; this.seconds = 0;
    this.minute = 0;            // the next MARKS mark to report
    this.once = new Set();      // prog / idle / stuck / tip already sent this session (one each per stage and place)
    this.frames = new Float32Array(240); this.nFrames = 0; this.lastDrew = 0; this.fpsMark = 0; // drawn frame intervals (ms)
    this.att = null;            // the attempt in progress
    this.lastId = 0;            // the stage last played (a player closing the tab on the result card has no attempt any more)
    this.inBside = false;       // the hero is in a B-side room: no prog / idle / stuck / death_at (bside())
    this.closed = false;
    // Long Animation Frames (#perf-6 step 7): main-thread time in frames over 50 ms, and the script share of it
    this.loaf = null;
    try {
      if (typeof PerformanceObserver !== 'undefined' && PerformanceObserver.supportedEntryTypes?.includes('long-animation-frame')) {
        this.loaf = { busy: 0, script: 0, mark: null };
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) { this.loaf.busy += e.duration; for (const sc of e.scripts || []) this.loaf.script += sc.duration; }
        }).observe({ type: 'long-animation-frame' });
      }
    } catch { this.loaf = null; }
  }

  send(category, what, action) {
    this.log.push(`${category}/${what}/${action}`);
    if (this.log.length > 300) this.log.shift();
    try { this.emit(category, what, action); } catch { /* measurement is decoration */ }
  }

  sessionStart(touch, first) {
    this.send('session', 'start', touch ? 'touch' : 'desktop');
    if (first != null) this.sessionFirst(first);
  }
  /** A first visit (no save when the game started) or a returning player: once a session. */
  sessionFirst(first) { this._onceTo('session', 'first', first ? 'yes' : 'no'); }

  /** A stage was loaded: a new attempt (`id` = its place in play order, 1-based). The one before it, if it never ended, ends as a fail. */
  levelStart(id, capsules) {
    if (this.att) this.levelEnd('fail');
    this.inBside = false;
    this.attempts++;
    this.att = { id, capsules: capsules || [], t: 0, real: 0, first: null, died: 0,
      pos: 0, top: 0, topT: 0, idle: 0, idleSent: false, stuckAt: -1, deathsAt: {} };
    this.lastId = id;
    if (this.loaf) this.loaf.mark = { busy: this.loaf.busy, script: this.loaf.script, at: performance.now() };
    this.send('level', lv(id), 'start');
    if (!this.seen.has(id)) { this.seen.add(id); this.send('reach', lv(id), 'first'); }
    if (id > this.maxLevel) this.maxLevel = id;
  }

  /** `dt` seconds passed with the stage on screen and playable (not paused, not behind the loader or a menu); `live` = the world moved
   *  too. `where` = how far along the stage the hero is (0..1, null when unknown); `pressing` = any control is down this frame. */
  play(dt, live = true, where = null, pressing = false) {
    const a = this.att;
    if (!a) return;
    a.real += dt; // the clock the first press is read on: it runs while a first-play lesson holds the stage still (the player is reading it)
    if (live) {
      a.t += dt; this.seconds += dt;
      if (!this.inBside) a.topT += dt;
      a.stageT = (a.stageT || 0) + dt;
      if (!a.fpsSent && a.stageT >= FPS_ON_STAGE_S) { const f = this.fps(); if (f) { a.fpsSent = true; this._onceTo('fps_on', lv(a.id), f); const b = this.bound(f); if (b) this._onceTo('bound', lv(a.id), b); } }
      while (this.minute < MARKS.length && this.seconds >= MARKS[this.minute].at) this.send('played', MARKS[this.minute++].label, lv(a.id));
      while (this.fpsMark < FPS_MARKS.length && this.seconds >= FPS_MARKS[this.fpsMark].at) this._sendFps(FPS_MARKS[this.fpsMark++].what);
    }
    if (this.inBside) { if (pressing) a.idle = 0; return; } // (the room past the exit: no progress, idle or stuck from it)
    if (where != null && Number.isFinite(where)) {
      a.pos = where;
      const b = band(where);
      if (b > a.top) { a.top = b; a.topT = 0; this._once('prog', a.id, b); }
    }
    // idle: real time with nothing pressed (it runs while a lesson holds the world: a player who never answers it is the one wanted)
    if (pressing) { a.idle = 0; a.idleSent = false; } else a.idle += dt;
    if (a.idle >= IDLE_S && !a.idleSent) { a.idleSent = true; this._once('idle', a.id, band(a.pos)); }
    if (a.topT >= STUCK_S && a.stuckAt !== a.top) {
      a.stuckAt = a.top;
      if (this._once('stuck', a.id, a.top)) { const f = this.fps(); if (f) this.send('stuck_fps', f, lv(a.id)); }
    }
  }

  /** `category / what / action`, once per session. */
  _onceTo(category, what, action) {
    const k = `${category}:${what}:${action}`;
    if (this.once.has(k)) return false;
    this.once.add(k);
    this.send(category, what, action);
    return true;
  }

  /** A B-side room: `enter`, `won` (its core), `out` (a hit or an empty bar threw the hero back to the door). */
  bside(kind) {
    this.inBside = kind === 'enter';
    if (this.att) this.send('bside', lv(this.att.id), kind);
  }

  /** A wall jump; `chain` = wall jumps since the ball last stood on ground. The first one per stage, and the first chain of five. */
  wallJump(chain) {
    const a = this.att;
    if (!a) return;
    this._onceTo('wj', lv(a.id), 'first');
    if (chain >= 5) this._onceTo('wj', lv(a.id), 'chain5');
  }

  /** The wall-jump safety net rose (game.js _wallNet): where. */
  stuckWall(progress) { if (this.att) this._onceTo('stuckwall', lv(this.att.id), `p${tens(progress)}`); }

  /** The opening's attention hook (game.js _hook): `seen` (it came into view), `shot` (the drone was shot down). */
  hook(kind) { if (this.att) this._onceTo('hook', lv(this.att.id), kind); }

  /** A guardian's gate (game.js): `knock` | `past` | `curtain` | `open`, once per session and stage. */
  gate(kind) { if (this.att) this._onceTo('gate', lv(this.att.id), kind); }

  /** The session's first shot: `first_shot / S01 / p30` (where along the stage), once. */
  firstShot(progress) { if (this.att && !this.shot) { this.shot = true; this.send('first_shot', lv(this.att.id), `p${tens(progress ?? 0)}`); } }

  /** A stage clear handed over to stage `id` (1-based play order): `clear / S02 / banner`. */
  clear(id) { this._onceTo('clear', lv(id), 'banner'); }

  /** The ball came into room `r` (1-based) of a climb on this stage: `room / S04 / r2`, once per session. With a word (`out`,
   *  `round`, `fallback`: game.js _summits) the event is that word. */
  room(r) { if (this.att) this._onceTo('room', lv(this.att.id), typeof r === 'string' ? r : `r${r | 0}`); }

  /** A marker along the stage (level.marks): `room / S02 / y1`, and `ymark / y1 / s60` the attempt's active seconds there. Once. */
  mark(id) {
    const a = this.att;
    if (a && this._onceTo('room', lv(a.id), id)) this.send('ymark', id, timeBucket(a.t));
  }

  /** The Storm Flutter's fight (flutter.js): `enter`, `p2` / `p1` (points left), `won`. */
  mini(kind) { if (this.att) this._onceTo('mini', lv(this.att.id), kind); }

  /** The ball stood pushed against a step one jump clears, never having jumped (tutorial.js JUMP_WAIT): `blocked / S01 / p10`. */
  blocked(progress) { if (this.att) this._onceTo('blocked', lv(this.att.id), `p${tens(progress)}`); }

  /** The session's first jump, and on which stage: `jump / first / S01`. */
  firstJump() { if (this.att && !this.jumped) { this.jumped = true; this.send('jump', 'first', lv(this.att.id)); } }

  /** `category / S07 / p40`, once per session for that stage and place. */
  _once(category, id, b) {
    const k = `${category}:${id}:${b}`;
    if (this.once.has(k)) return false;
    this.once.add(k);
    this.send(category, lv(id), `p${b}`);
    return true;
  }

  /** The player's state right now: idle (no press for IDLE_S) · dying (two lives lost in this tenth of the stage) · stuck (STUCK_S of
   *  active play without getting further) · moving · none (no stage). Sent with every leave and quit: boring and too hard read apart. */
  mood() {
    const a = this.att;
    if (!a) return 'none';
    if (a.idle >= IDLE_S) return 'idle';
    if ((a.deathsAt[band(a.pos)] | 0) >= 2) return 'dying';
    if (a.topT >= STUCK_S) return 'stuck';
    return 'moving';
  }

  /** The first press of the attempt (move, jump, dash, a shot): once. */
  input() {
    const a = this.att;
    if (a) { a.idle = 0; a.idleSent = false; } // any press ends an idle stretch (a jump or a dash is a tap: no key stays down)
    if (!a || a.first != null) return;
    a.first = a.real;
    this.send('first_input', lv(a.id), inputBucket(a.real));
  }
  get sawInput() { return !this.att || this.att.first != null; }

  /** A life ended: what ended it, and (when known) how far along the stage, 0..1. */
  death(cause, progress = null) {
    const a = this.att;
    if (!a) return;
    a.died++; this.deaths++;
    this.send('death', lv(a.id), cause);
    if (progress != null && !this.inBside) { this.send('death_at', lv(a.id), `p${tens(progress)}`); const b = band(progress); a.deathsAt[b] = (a.deathsAt[b] | 0) + 1; }
  }

  /** Stage 1 caught a life that would have ended (game._reviveHere): what drained it, and where. Not a death. */
  revive(cause, progress = null) {
    const a = this.att;
    if (!a) return;
    this.send('revive', lv(a.id), cause);
    if (progress != null) { this.send('revive_at', lv(a.id), `p${tens(progress)}`); const b = band(progress); a.deathsAt[b] = (a.deathsAt[b] | 0) + 1; }
  }

  /** A first-play lesson (tutorial.js): `shown` when it opens, `done` when it was answered, `skip` when the player skipped it. */
  lesson(id, what) { this.send('lesson', id, what); }

  /** A context tip opened (tips.js): once per session per tip and stage. */
  tip(id) {
    const a = this.att;
    if (!a) return;
    const k = `tip:${id}:${a.id}`;
    if (this.once.has(k)) return;
    this.once.add(k);
    this.send('tip', id, lv(a.id));
  }

  /** A frame was drawn at `t` (ms, the rAF clock): its interval joins the last 240 (a pause or a hidden tab is not a frame). */
  drew(t) {
    const d = t - this.lastDrew;
    this.lastDrew = t;
    if (!(d > 0 && d < 1000)) return;
    this.frames[this.nFrames++ % this.frames.length] = d;
  }

  /** The median drawn frame rate of the last 240 frames, as a bucket (f0 … f55), or null before 10 frames. */
  fps() {
    const n = Math.min(this.nFrames, this.frames.length);
    if (n < 10) return null;
    const median = Array.from(this.frames.subarray(0, n)).sort((x, y) => x - y)[n >> 1];
    return fpsBucket(1000 / median);
  }

  /** What holds the frame back since the stage started (see `bound` above), or null without Long Animation Frames. */
  bound(f, now = performance.now()) {
    const L = this.loaf, m = L?.mark;
    if (!L || !m || now - m.at < 1000) return null;
    return boundLabel(f, (L.busy - m.busy) / (now - m.at), (L.script - m.script) / Math.max(1, L.busy - m.busy));
  }

  _sendFps(what) {
    const f = this.fps();
    if (f) this.send('perf', what, f);
  }

  /** What the graphics did for this device (game.js setQuality / the slow watches): each label once a session. */
  perf(what, label) {
    const k = `perf:${what}:${label}`;
    if (this.once.has(k)) return;
    this.once.add(k);
    this.send('perf', what, label);
  }

  /** The keyboard-focus prompt (`prompt`: shown over a game the portal page kept the keys from; `gained`: the click came). */
  focus(kind) { this.send('focus', kind, lv(this.att?.id ?? this.lastId ?? 0)); }

  /** An energy tank was drunk: `manual` (the player) or `auto` (it saved a life on an empty bar). */
  tank(kind) { if (this.att) this.send('tank', lv(this.att.id), kind); }

  /** The attempt is over: `complete` (cleared) or `fail`. Its time and its capsules go with it. */
  levelEnd(kind) {
    const a = this.att;
    if (!a) return;
    this.att = null; this.inBside = false;
    if (a.first == null) this.send('first_input', lv(a.id), 'never');
    this.send('time', lv(a.id), timeBucket(a.t));
    if (a.capsules.length) this.send('capsules', lv(a.id), `c${tens(a.capsules.filter((c) => c.taken && !c.stolen).length / a.capsules.length)}`);
    this.send('level', lv(a.id), kind);
  }

  /** The tab went to the background. Not the end: the player may come back. */
  leave(progress) {
    if (!this.att) return;
    if (this.inBside) this.send('bside', lv(this.att.id), 'leave'); // (sent while the tab hides, live: a quit's own event is best effort)
    this.send('leave', lv(this.att.id), `p${tens(progress)}`);
    this.send('leave_as', this.mood(), lv(this.att.id));
    const f = this.fps();
    if (f) this.send('leave_fps', f, lv(this.att.id));
  }

  /** The page is going away (once): where, what they were looking at, and the session in numbers. */
  quit(progress, phase) {
    if (this.closed) return;
    this.closed = true;
    const id = this.att?.id ?? this.lastId;
    if (id) {
      if (this.inBside && this.att) this.send('bside', lv(id), 'quit');
      this.send('quit', lv(id), `p${tens(progress)}`);
      this.send('quit_in', phase, lv(id));
      this.send('quit_as', this.mood(), lv(id));
      this.levelEnd('fail'); // (nothing to end after a clear)
    }
    if (this.maxLevel) this.send('summary', 'maxlevel', lv(this.maxLevel));
    this.send('summary', 'deaths', countBucket(this.deaths));
    this.send('summary', 'attempts', countBucket(this.attempts));
    this.send('summary', 'seconds', timeBucket(this.seconds));
  }
}
