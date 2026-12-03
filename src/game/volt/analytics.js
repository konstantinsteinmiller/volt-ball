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
// What it sends (one attempt = from a stage being loaded to its end: cleared, left, restarted, or the page going away):
//   session / start / desktop|touch       the page opened
//   session / first / yes|no              (a first visit, from the save: set by the host)
//   level   / S07 / start                 an attempt began              ┐ exactly one of these two follows every start:
//   level   / S07 / complete | fail       it ended: cleared, or not    ┘ fail = died out, left, restarted, closed the tab
//   reach   / S07 / first                 the first time this session the stage was loaded (the highest one = how far the session got)
//   played  / m1|m2|m3|m5|m8|m10|m15 / S07   the session's ACTIVE play passed that many minutes, on this stage (sent live)
//   first_input / S07 / i0|i1|i2|i4|i8|never   seconds from the stage being playable to the first press (lower edge of the bucket)
//   time    / S07 / s0|s15|s30|s60|s120|s240|s480   seconds of ACTIVE play in the attempt (lower edge; paused / menus do not count)
//   capsules/ S07 / c0 … c100             the share of the stage's capsules this attempt took, in tens
//   death   / S07 / enemy|boss|trap|hazard|fall|volt     what ended a life (fall = below the world's edge; volt = ran dry with no hit to blame)
//   death_at/ S07 / p0 … p100             how far along the stage that life ended (tens of %)
//   tank    / S07 / manual|auto           an energy tank was drunk: by the player, or by itself to save a life on an empty bar
//   leave   / S07 / p40                   the tab went to the background: how far along the stage (tens of %) — NOT the end of the attempt
//   quit    / S07 / p40                   the page is closing (pagehide, best effort): the stage and how far along
//   quit_in / playing|paused|down|won / S07   what the player was looking at when the page closed (best effort)
//   summary / maxlevel / S07              the highest stage reached this session (best effort)
//   summary / deaths / n0 … n20+          deaths this session (best effort)
//   summary / attempts / n1 … n20+        attempts this session (best effort)
//   summary / seconds / <time bucket>     active play this session (best effort)

export const lv = (pos) => `S${String(pos | 0).padStart(2, '0')}`;
const bucket = (v, edges, labels) => { for (let i = 0; i < edges.length; i++) if (v < edges[i]) return labels[i]; return labels[labels.length - 1]; };
export const timeBucket = (s) => bucket(s, [15, 30, 60, 120, 240, 480], ['s0', 's15', 's30', 's60', 's120', 's240', 's480']);
export const inputBucket = (s) => bucket(s, [1, 2, 4, 8], ['i0', 'i1', 'i2', 'i4', 'i8']);
export const tens = (frac) => `${Math.round(Math.min(1, Math.max(0, frac)) * 10) * 10}`;
export const countBucket = (n) => (n > 20 ? 'n20+' : `n${n}`);
/** The minute marks of active play reported live (`played / m<N> / S..`): the fit test's 3–8 minute window in detail. */
export const MINUTES = [1, 2, 3, 5, 8, 10, 15];

export class Analytics {
  /** @param {(category: string, what: string, action: string) => void} emit */
  constructor(emit) {
    this.emit = emit;
    this.log = [];              // the last events, for the dev probe (window.__prism.analytics)
    this.seen = new Set();      // stages already reached this session
    this.maxLevel = 0;
    this.deaths = 0; this.attempts = 0; this.seconds = 0;
    this.minute = 0;            // the next MINUTES mark to report
    this.att = null;            // the attempt in progress
    this.lastId = 0;            // the stage last played (a player closing the tab on the result card has no attempt any more)
    this.closed = false;
  }

  send(category, what, action) {
    this.log.push(`${category}/${what}/${action}`);
    if (this.log.length > 300) this.log.shift();
    try { this.emit(category, what, action); } catch { /* measurement is decoration */ }
  }

  sessionStart(touch, first) {
    this.send('session', 'start', touch ? 'touch' : 'desktop');
    if (first != null) this.send('session', 'first', first ? 'yes' : 'no');
  }

  /** A stage was loaded: a new attempt (`id` = its place in play order, 1-based). The one before it, if it never ended, ends as a fail. */
  levelStart(id, capsules) {
    if (this.att) this.levelEnd('fail');
    this.attempts++;
    this.att = { id, capsules: capsules || [], t: 0, real: 0, first: null, died: 0 };
    this.lastId = id;
    this.send('level', lv(id), 'start');
    if (!this.seen.has(id)) { this.seen.add(id); this.send('reach', lv(id), 'first'); }
    if (id > this.maxLevel) this.maxLevel = id;
  }

  /** `dt` seconds passed with the stage on screen and playable (not paused, not behind the loader or a menu); `live` = the world moved too. */
  play(dt, live = true) {
    const a = this.att;
    if (!a) return;
    a.real += dt; // the clock the first press is read on: it runs while a first-play lesson holds the stage still (the player is reading it)
    if (live) {
      a.t += dt; this.seconds += dt;
      while (this.minute < MINUTES.length && this.seconds >= MINUTES[this.minute] * 60) this.send('played', `m${MINUTES[this.minute++]}`, lv(a.id));
    }
  }

  /** The first press of the attempt (move, jump, dash, a shot): once. */
  input() {
    const a = this.att;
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
    if (progress != null) this.send('death_at', lv(a.id), `p${tens(progress)}`);
  }

  /** An energy tank was drunk: `manual` (the player) or `auto` (it saved a life on an empty bar). */
  tank(kind) { if (this.att) this.send('tank', lv(this.att.id), kind); }

  /** The attempt is over: `complete` (cleared) or `fail`. Its time and its capsules go with it. */
  levelEnd(kind) {
    const a = this.att;
    if (!a) return;
    this.att = null;
    if (a.first == null) this.send('first_input', lv(a.id), 'never');
    this.send('time', lv(a.id), timeBucket(a.t));
    if (a.capsules.length) this.send('capsules', lv(a.id), `c${tens(a.capsules.filter((c) => c.taken).length / a.capsules.length)}`);
    this.send('level', lv(a.id), kind);
  }

  /** The tab went to the background. Not the end: the player may come back. */
  leave(progress) { if (this.att) this.send('leave', lv(this.att.id), `p${tens(progress)}`); }

  /** The page is going away (once): where, what they were looking at, and the session in numbers. */
  quit(progress, phase) {
    if (this.closed) return;
    this.closed = true;
    const id = this.att?.id ?? this.lastId;
    if (id) {
      this.send('quit', lv(id), `p${tens(progress)}`);
      this.send('quit_in', phase, lv(id));
      this.levelEnd('fail'); // (nothing to end after a clear)
    }
    if (this.maxLevel) this.send('summary', 'maxlevel', lv(this.maxLevel));
    this.send('summary', 'deaths', countBucket(this.deaths));
    this.send('summary', 'attempts', countBucket(this.attempts));
    this.send('summary', 'seconds', timeBucket(this.seconds));
  }
}
