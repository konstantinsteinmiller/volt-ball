// A phone short on GPU memory can take the backing store of a 2D canvas away ("contextlost"; P4D's Errors page logs it as
// `canvas.contextlost`, Poki's SDK watches the canvases itself). The browser hands the context back ("contextrestored"), but
// BLANK: the game canvas is fine, it is redrawn every frame, while every cache painted once into a canvas of its own (the
// static level's tiles on weak phones, the washed backdrop, the stone pattern, the shaded rig parts …) would keep drawing
// that blank for the rest of the stage. So each such cache registers how to forget itself, and a loss forgets them all:
// the next frame paints them again.
const resets = new Set();

/** Register how a cache forgets itself (it is painted again on its next use). Returns `fn`. */
export const onCanvasReset = (fn) => { resets.add(fn); return fn; };

/** Forget every registered canvas cache. Returns how many ran. */
export const resetCanvasCaches = () => {
  let n = 0;
  for (const f of resets) { try { f(); n++; } catch { /* one cache must never stop the others */ } }
  return n;
};

/** Losses and restores seen this page (the dev API reads it). */
export const CANVAS_LOSS = { lost: 0, restored: 0 };

/**
 * Watch the game canvas. On a loss and again on the restore, the caches are forgotten (one rebuilt while the context was
 * gone may itself be blank). Never `preventDefault()` the loss: that tells the browser NOT to give the context back.
 */
export const watchContextLoss = (canvas, signal, onRestored) => {
  canvas.addEventListener('contextlost', () => { CANVAS_LOSS.lost++; resetCanvasCaches(); }, { signal });
  canvas.addEventListener('contextrestored', () => { CANVAS_LOSS.restored++; resetCanvasCaches(); onRestored?.(); }, { signal });
};
