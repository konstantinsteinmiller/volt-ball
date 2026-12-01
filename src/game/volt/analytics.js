// analytics.js — gameplay events for Poki's playtests and the Player Fit test (roadmap #Analytics-1).
//
// Poki's SDK takes `measure(category, what, action)`: three LABELS, no numbers, `/` and `^` forbidden, and a `start` must be followed by
// exactly one `complete` or `fail`. So every number is bucketed into a label, and the stage is always `what` (L01 … L13) so a dashboard
// can slice any event by stage. The tracker knows nothing of Poki: it is handed an `emit(category, what, action)`.
//
// What it sends (one attempt = from a stage being loaded to its end: cleared, left, restarted, or the page going away):
//   session / start / desktop|touch       the page opened
//   session / first / yes|no              (a first visit, from the save: set by the host)
//   level   / L07 / start                 an attempt began              ┐ exactly one of these two follows every start:
//   level   / L07 / complete | fail       it ended: cleared, or not    ┘ fail = died out, left, restarted, closed the tab
//   reach   / L07 / first                 the first time this session the stage was loaded (the highest one = how far the session got)
//   first_input / L07 / 0-1|1-2|2-4|4-8|8+|never   seconds from the stage being playable to the first press (never: ended without one)
//   time    / L07 / 0-15|15-30|30-60|60-120|120-240|240-480|480+   seconds of ACTIVE play in the attempt (paused / menus do not count)
//   capsules/ L07 / c0 … c100             the share of the stage's capsules this attempt took, in tens
//   death   / L07 / enemy|boss|trap|hazard|fall|volt     what ended a life (fall = below the world's edge; volt = ran dry with no hit to blame)
//   leave   / L07 / p40                   the tab went to the background: how far along the stage (tens of %) — NOT the end of the attempt
//   quit    / L07 / p40                   the page is closing (pagehide): the stage and how far along
//   quit_in / playing|paused|down|won / L07   what the player was looking at when the page closed
//   summary / maxlevel / L07              the highest stage reached this session
//   summary / deaths / n0 … n20+          deaths this session
//   summary / attempts / n1 … n20+        attempts this session
//   summary / seconds / <time bucket>     active play this session

export const lv = (id) => `L${String(id | 0).padStart(2, '0')}`;
const bucket = (v, edges, labels) => { for (let i = 0; i < edges.length; i++) if (v < edges[i]) return labels[i]; return labels[labels.length - 1]; };
export const timeBucket = (s) => bucket(s, [15, 30, 60, 120, 240, 480], ['0-15', '15-30', '30-60', '60-120', '120-240', '240-480', '480+']);
export const inputBucket = (s) => bucket(s, [1, 2, 4, 8], ['0-1', '1-2', '2-4', '4-8', '8+']);
export const tens = (frac) => `${Math.round(Math.min(1, Math.max(0, frac)) * 10) * 10}`;
export const countBucket = (n) => (n > 20 ? 'n20+' : `n${n}`);

export class Analytics {
  /** @param {(category: string, what: string, action: string) => void} emit */
  constructor(emit) {
    this.emit = emit;
    this.log = [];              // the last events, for the dev probe (window.__prism.analytics)
    this.seen = new Set();      // stages already reached this session
    this.maxLevel = 0;
    this.deaths = 0; this.attempts = 0; this.seconds = 0;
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

  /** A stage was loaded: a new attempt. The one before it, if it never ended, ends as a fail (restart, left, died out). */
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
    if (live) { a.t += dt; this.seconds += dt; }
  }

  /** The first press of the attempt (move, jump, dash, a shot): once. */
  input() {
    const a = this.att;
    if (!a || a.first != null) return;
    a.first = a.real;
    this.send('first_input', lv(a.id), inputBucket(a.real));
  }
  get sawInput() { return !this.att || this.att.first != null; }

  death(cause) {
    const a = this.att;
    if (!a) return;
    a.died++; this.deaths++;
    this.send('death', lv(a.id), cause);
  }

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
