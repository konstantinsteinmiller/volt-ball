// @ts-nocheck — a plain .mjs tool
// The recording probe's verdict (tools/poki-recorder/judge.mjs). The game's canvas reaches Poki's recorder live, its DOM (HUD, touch
// controls) only as a snapshot up to 12 s old (src/utils/pokiRecording.ts, by design): so a frame is judged on the canvas cells, with
// the DOM pieces seen in the last 15 s masked. A correct phone build failed the old whole-frame verdict about half the time.
import { describe, expect, it } from 'vitest'
import { maskCells, isOff, thumbH, recentRects, maskWindowMs, THUMB_W, CELL, MIN_CANVAS_SHARE, MASK_WINDOW_MS, LAYER_SLACK_MS } from '../../tools/poki-recorder/judge.mjs'
import { setRecordingLowCost } from '@/utils/pokiRecording'

describe('the cells a DOM piece covers', () => {
  it('a phone HUD bar across the top masks the top row, a stick in the corner the corner cells', () => {
    const vw = 390, vh = 844, cols = Math.ceil(THUMB_W / CELL), rows = Math.ceil(thumbH(vw, vh) / CELL)
    const m = maskCells([[0, 0, 390, 60], [20, 640, 160, 204]], vw, vh)
    expect(m.length).toBe(cols * rows)
    for (let c = 0; c < cols; c++) expect(m[c]).toBe(1) // the bar
    expect(m[(rows - 1) * cols]).toBe(1) // the stick, bottom-left
    expect(m[(rows - 1) * cols + cols - 1]).toBe(0) // bottom-right is canvas
    expect(m[Math.floor(rows / 2) * cols + Math.floor(cols / 2)]).toBe(0) // the middle is canvas
  })
  it('nothing outside the viewport, and an empty box masks nothing', () => {
    expect([...maskCells([[-50, -50, 10, 10], [10, 10, 0, 40]], 1280, 720)].every((v) => v === 0)).toBe(true)
  })
  it('only the pieces seen inside the window: a card gone before it is not masked', () => {
    const seen = new Map([['bar', { r: [0, 0, 390, 60], at: 100_000 }], ['card', { r: [40, 300, 300, 200], at: 100_000 - MASK_WINDOW_MS - 1 }]])
    expect(recentRects(seen, 100_000, MASK_WINDOW_MS)).toEqual([[0, 0, 390, 60]])
  })
})

describe('how far back the mask reaches: as old as the DOM snapshot the video shows', () => {
  it('a layer that first showed up 20 s ago: everything seen in the last 20 s and the slack', () => {
    expect(maskWindowMs(100_000, 80_000)).toBe(20_000 + LAYER_SLACK_MS)
  })
  it('a fresh layer: only the last few seconds (a card that left before it was taken is not masked)', () => {
    expect(maskWindowMs(100_000, 99_000)).toBe(1000 + LAYER_SLACK_MS)
  })
  it('no layer yet: the default window', () => {
    expect(maskWindowMs(100_000, null)).toBe(MASK_WINDOW_MS)
  })
})

describe('is a frame off the screen?', () => {
  const staleHud = { diff: 0.05, worstCell: 0.38, canvasDiff: 0.04, canvasWorstCell: 0.18, canvasShare: 0.7 }
  it('a HUD cell seconds old does not fail a frame whose canvas matches the screen', () => {
    expect(isOff(staleHud)).toBe(false)
  })
  it('a canvas that does not match still fails', () => {
    expect(isOff({ ...staleHud, canvasWorstCell: 0.45 })).toBe(true)
    expect(isOff({ ...staleHud, canvasDiff: 0.12 })).toBe(true)
  })
  it('a frame that is mostly DOM is judged in full again', () => {
    expect(isOff({ ...staleHud, canvasShare: MIN_CANVAS_SHARE - 0.05 })).toBe(true)
  })
  it('without canvas figures (no mask) the whole frame decides, as before', () => {
    expect(isOff({ diff: 0.05, worstCell: 0.38 })).toBe(true)
    expect(isOff({ diff: 0.05, worstCell: 0.2 })).toBe(false)
  })
})

describe('the game tells the probe when it records at low cost', () => {
  it('window.__pokiRecLowCost follows setRecordingLowCost', () => {
    setRecordingLowCost(true); expect(window.__pokiRecLowCost).toBe(true)
    setRecordingLowCost(false); expect(window.__pokiRecLowCost).toBe(false)
  })
})
