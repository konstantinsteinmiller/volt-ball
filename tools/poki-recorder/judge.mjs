/**
 * The recording probe's verdict on one frame, kept apart from the browser work so it can be tested (tests/platforms/recProbeJudge.test.ts).
 *
 * THE HUD IN THE VIDEO IS SECONDS OLD, BY DESIGN. The game's canvas reaches Poki's recorder live, but the DOM (the HUD, the touch
 * controls, banners) only through the SDK's DOM snapshot, which freezes the game for 0.2-1 s each time; src/utils/pokiRecording.ts
 * therefore takes one during play at most every 4 s (elements added/removed), 8 s (text) or 12 s (otherwise), and a slow device
 * none at all while it plays (low cost). An energy bar is an inline style, which triggers nothing. On a 390 px phone the bar and
 * the buttons fill whole 12 px cells of the 96 px thumbnail, so the old verdict (every cell of the frame) failed phone runs on a
 * correct build about half the time (Dec 2026, three deploys in a row).
 *
 * So a frame is judged on the cells the game's CANVAS shows: the cells under a DOM piece that was on screen since the DOM snapshot
 * the video shows was taken (its age is read off the recorder's own snapshot counter; a floating stick moves, so every place it
 * stood counts) are masked. A DOM piece covering the playfield in the video after it left the screen BEFORE that snapshot (a
 * stuck card) still fails, and so does a black recording (judged on every cell) or a missing DOM layer (its own check).
 */

/** The 12 px cell grid the scorer uses on its 96 px-wide thumbnail. */
export const THUMB_W = 96
export const CELL = 12
export const thumbH = (viewW, viewH) => Math.max(8, Math.round(THUMB_W * viewH / viewW))

/** Before the DOM layer has arrived: mask the pieces seen this long (a little more than the 12 s in-play snapshot gap). */
export const MASK_WINDOW_MS = 15000
/**
 * The DOM layer in the video was captured a little before the first worker frame that carried it: the probe samples the worker
 * every 2.5 s, and the SDK's capture itself takes up to ~1 s. So the pieces seen from (that frame - LAYER_SLACK_MS) on are masked.
 */
export const LAYER_SLACK_MS = 4000
/** How far back to mask at `now`, given when the video's current DOM layer first showed up (`layerAt`, epoch ms; null: not yet). */
export const maskWindowMs = (now, layerAt) => (layerAt == null ? MASK_WINDOW_MS : Math.max(0, now - layerAt) + LAYER_SLACK_MS)

/**
 * Which thumbnail cells a DOM piece covers: a Uint8Array over the cell grid, 1 = masked. `rects` are [x, y, w, h] in CSS px of a
 * `viewW` x `viewH` viewport. A cell is masked when any rect overlaps it at all (a button's edge alone moves a cell's mean).
 */
export const maskCells = (rects, viewW, viewH) => {
  const H = thumbH(viewW, viewH), cols = Math.ceil(THUMB_W / CELL), rows = Math.ceil(H / CELL)
  const m = new Uint8Array(cols * rows)
  const sx = THUMB_W / viewW, sy = H / viewH
  for (const [x, y, w, h] of rects) {
    if (!(w > 0 && h > 0)) continue
    const c0 = Math.max(0, Math.floor(x * sx / CELL)), c1 = Math.min(cols - 1, Math.floor(((x + w) * sx - 0.001) / CELL))
    const r0 = Math.max(0, Math.floor(y * sy / CELL)), r1 = Math.min(rows - 1, Math.floor(((y + h) * sy - 0.001) / CELL))
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) m[r * cols + c] = 1
  }
  return m
}

/** The DOM pieces seen within MASK_WINDOW_MS of `now`, from a Map of key -> { r: [x, y, w, h], at: ms }. */
export const recentRects = (seen, now, windowMs = MASK_WINDOW_MS) => [...seen.values()].filter((s) => now - s.at <= windowMs).map((s) => s.r)

/** Least share of the frame that must stay unmasked for a canvas verdict to mean anything; below it the frame is judged in full. */
export const MIN_CANVAS_SHARE = 0.4

/** Is a recorded frame OFF the screen it records? On the canvas cells (`canvasDiff`, `canvasWorstCell`) when enough of the frame is canvas, else in full. */
export const isOff = (f, { maxDiff = 0.09, worstCell = 0.3 } = {}) => {
  const canvasOnly = f.canvasShare != null && f.canvasShare >= MIN_CANVAS_SHARE
  const diff = canvasOnly ? f.canvasDiff : f.diff
  const worst = canvasOnly ? f.canvasWorstCell : f.worstCell
  return diff > maxDiff || worst > worstCell
}
