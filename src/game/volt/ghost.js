// ghost.js — race your own best run. While a stage is played the hero's path is noted ten times a second; the path of
// the fastest clear is kept on this device and replayed as a pale hero the next time. It touches nothing in the game.
//
// Kept outside the cloud save on purpose: it is a few kilobytes a stage and worth nothing on another device.

export const GHOST_HZ = 10;
const MAX = 6000; // ten minutes
const KEY = 'volt_ghost_';

/** Path of one run: x, feet y and facing, flat, one triple every 1/GHOST_HZ s. */
export const createRecorder = () => {
  const p = [];
  return {
    add(t, x, y, face) {
      // a gap (a death, a lesson freeze) is filled with the new spot, so the index always says the time
      while (p.length / 3 <= t * GHOST_HZ && p.length < MAX * 3) p.push(Math.round(x), Math.round(y), face < 0 ? -1 : 1);
    },
    finish(time, level) { return p.length >= 6 ? { v: 1, t: time, w: level.w, p } : null; }
  };
};

/** Where the ghost is `t` seconds into the stage, or null once it has finished. */
export const ghostAt = (g, t) => {
  if (!g) return null;
  const n = g.p.length / 3, f = t * GHOST_HZ, i = Math.floor(f);
  if (i < 0 || i >= n - 1) return null;
  const k = f - i, a = i * 3, b = a + 3;
  // a respawn moves the hero across the stage at once: jump there, do not glide through walls
  const far = Math.abs(g.p[b] - g.p[a]) + Math.abs(g.p[b + 1] - g.p[a + 1]) > 400;
  const m = far ? 0 : k;
  return { x: g.p[a] + (g.p[b] - g.p[a]) * m, y: g.p[a + 1] + (g.p[b + 1] - g.p[a + 1]) * m, face: g.p[a + 2] };
};

const store = () => { try { return globalThis.localStorage || null; } catch { return null; } };

/** The kept run of a stage, if it was made on this layout. */
export const loadGhost = (levelId, level, s = store()) => {
  try {
    const g = JSON.parse(s?.getItem(KEY + levelId) || 'null');
    return g && g.v === 1 && g.w === level.w && Array.isArray(g.p) ? g : null;
  } catch { return null; }
};

/** Keep `run` when it beats the kept one. */
export const keepGhost = (levelId, level, run, s = store()) => {
  if (!run) return false;
  const old = loadGhost(levelId, level, s);
  if (old && old.t <= run.t) return false;
  try { s?.setItem(KEY + levelId, JSON.stringify(run)); return !!s; } catch { return false; } // a full or blocked store
};
