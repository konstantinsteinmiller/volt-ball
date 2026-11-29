// frameWatch.js — the automatic low-effects tier. It watches the real frame times of live play; when most of a window of
// frames is slow it says so, once, and the engine drops the costly post effects for the rest of the session. It never
// touches the canvas resolution (the render never goes below the display's own pixel ratio).

export const WATCH = { window: 90, slowMs: 25, share: 0.6, ignoreMs: 250 };

export const createFrameWatch = () => {
  let n = 0, slow = 0, low = false;
  return {
    get low() { return low; },
    /** Feed one frame's real duration (s). Returns true exactly when the tier drops. */
    frame(dt) {
      const ms = dt * 1000;
      if (low || ms > WATCH.ignoreMs) return false; // a hidden tab or a stall at load is not the device's pace
      n++; if (ms > WATCH.slowMs) slow++;
      if (n < WATCH.window) return false;
      low = slow / n >= WATCH.share;
      n = 0; slow = 0;
      return low;
    }
  };
};
