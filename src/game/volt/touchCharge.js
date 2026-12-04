// touchCharge.js — THE LOCKED CHARGE (touch only; owner, 4 Dec 2026).
//
// The flick-up jump on the movement stick failed most phone players (Poki playtest recordings: no room to steer a wall jump
// with the thumb that also jumps). Jump is a button again, under the right thumb — the same thumb that holds a charge. So on a
// touch pad a charge no longer needs the thumb to stay on its button:
//
//   • a TAP (lifted before LOCK_AFTER) fires the quick bolt / the small burst, exactly as before;
//   • a HOLD past LOCK_AFTER starts the charge and LOCKS it: the thumb may lift, the charge keeps growing to full and waits
//     there, and the thumb is free to tap jump, dash, the other skill;
//   • the next TAP on that button fires it.
//
// Keyboard, mouse and pad keep hold-and-release (they have the fingers for it). The robot's punch / hop-out, a boss weapon and
// the airship's take-off are not charges: those presses pass straight through (`canLock` false).
// The fallback, if this does not work out: mega-man-touch-controls.md (Mega Man X iOS: auto-charge).

/** Seconds a press must last before the charge locks (shorter: a tap, the quick shot). */
export const LOCK_AFTER = 0.25;

const idle = () => ({ state: 'idle', t0: 0 });

export class TouchCharge {
  /** @param {() => number} now seconds (real time: a lesson's freeze must not turn a tap into a lock) */
  constructor(now = () => performance.now() / 1000) { this.now = now; this.beam = idle(); this.radial = idle(); }

  /** The thumb lands on the button. Returns whether the skill is held now, and whether this press starts a charge (a tap). */
  press(which, canLock) {
    const s = this[which];
    if (s.state === 'locked') { s.state = 'firing'; return { held: false, start: false }; } // the second tap: fire the locked charge
    s.state = canLock ? 'held' : 'plain'; s.t0 = this.now();
    return { held: true, start: true };
  }

  /** The thumb lifts. Returns whether the skill stays held (true: the charge just locked, or is still locked). */
  release(which) {
    const s = this[which];
    if (s.state === 'held') {
      if (this.now() - s.t0 >= LOCK_AFTER) { s.state = 'locked'; return true; }
      s.state = 'idle'; return false;
    }
    if (s.state === 'locked') return true; // (a stray lift: the charge stays)
    s.state = 'idle';
    return false;
  }

  /** True while a charge waits for its tap (the thumb is off the button). */
  locked(which) { return this[which].state === 'locked'; }
  /** True while the button's charge is running: held past the lock, or locked. */
  charging(which) { const s = this[which]; return s.state === 'locked' || (s.state === 'held' && this.now() - s.t0 >= LOCK_AFTER); }

  /** Forget every lock (death, a respawn, boarding the robot, a new stage, focus lost). Returns which skills were held. */
  drop() {
    const was = { beam: this.beam.state !== 'idle', radial: this.radial.state !== 'idle' };
    this.beam = idle(); this.radial = idle();
    return was;
  }
}
