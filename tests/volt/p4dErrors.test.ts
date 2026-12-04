// @ts-nocheck
// The P4D Errors page (4 Dec 2026): a lost canvas context must not leave a cache blank, and a chunk that did not arrive must
// not leave the page black.
import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { CANVAS_LOSS, onCanvasReset, resetCanvasCaches, watchContextLoss } from '@/game/volt/canvasReset.js'
import { importRetry, isChunkError, reloadOnce, RELOAD_KEY } from '@/utils/importRetry'

describe('a lost canvas context', () => {
  it('forgets every registered cache, even when one of them throws', () => {
    const hit: string[] = []
    onCanvasReset(() => hit.push('a')); onCanvasReset(() => { throw new Error('x') }); onCanvasReset(() => hit.push('b'))
    resetCanvasCaches()
    expect(hit).toEqual(['a', 'b'])
  })
  it('forgets them on the loss and again on the restore, and asks for a redraw; the loss is never cancelled', () => {
    const cv = new EventTarget(), ac = new AbortController()
    let n = 0; onCanvasReset(() => n++)
    const redraw = vi.fn()
    watchContextLoss(cv, ac.signal, redraw)
    const lost = new Event('contextlost', { cancelable: true })
    cv.dispatchEvent(lost)
    expect(lost.defaultPrevented).toBe(false) // preventDefault() would tell the browser not to give the context back
    expect(n).toBe(1); expect(redraw).not.toHaveBeenCalled()
    cv.dispatchEvent(new Event('contextrestored'))
    expect(n).toBe(2); expect(redraw).toHaveBeenCalledOnce()
    expect(CANVAS_LOSS).toMatchObject({ lost: 1, restored: 1 })
    ac.abort(); cv.dispatchEvent(new Event('contextrestored'))
    expect(redraw).toHaveBeenCalledOnce()
  })
  it('every cache painted into a canvas of its own is registered (the #perf-6 level tiles first) — measured: a GPU crash left the level blank', () => {
    const src = (p) => readFileSync(p, 'utf8')
    const registered = (p) => [...src(p).matchAll(/onCanvasReset\(\(\) => \{? ?([\w.]+)/g)].map((m) => m[1].split('.')[0])
    expect(registered('src/game/volt/render.js').sort()).toEqual(
      ['GHOST_CV', 'SHADED', '_bloomC', '_cockKey', '_fluffSets', '_ghKey', '_halftone', '_mids', '_paintedStone', '_plates', '_stillKey', '_stone', '_tc'].sort())
    expect(registered('src/game/volt/extractRender.js').sort()).toEqual(['_glows', '_tints'])
    expect(registered('src/components/volt/tutorialDraw.ts').sort()).toEqual(['_dots', 'numCanvas'])
    // a canvas used again after a loss may never get its context back: the resets hand out FRESH canvases
    expect(src('src/game/volt/render.js')).toMatch(/_stillKey = ''; _still = _stillCtx = null/)
    // a NEW canvas made in these files, outside the known caches and scratch canvases, must be looked at (and registered)
    const made = (p) => (src(p).match(/createElement\('canvas'\)/g) || []).length
    expect([made('src/game/volt/render.js'), made('src/game/volt/extractRender.js'), made('src/components/volt/tutorialDraw.ts')]).toEqual([13, 2, 2])
    expect(src('src/game/volt/game.js')).toMatch(/watchContextLoss\(canvas, this\._ac\.signal/)
  })
})

describe('a chunk that did not arrive', () => {
  it('knows the browsers\' words for it, and nothing else', () => {
    for (const m of ['Importing a module script failed.', 'Failed to fetch dynamically imported module: https://x/a.js',
      'error loading dynamically imported module: https://x/a.js', 'Unable to preload CSS for /assets/a.css', 'Load failed'])
      expect(isChunkError(new TypeError(m))).toBe(true)
    expect(isChunkError(new TypeError('x is not a function'))).toBe(false)
  })
  it('is fetched again after a wait, up to three tries; any other error is thrown at once', async () => {
    const wait = vi.fn(async () => {})
    let n = 0
    await expect(importRetry(async () => { if (++n < 3) throw new TypeError('Importing a module script failed.'); return 'ok' }, { wait })).resolves.toBe('ok')
    expect(n).toBe(3); expect(wait.mock.calls.map((c) => c[0])).toEqual([500, 1000])
    n = 0
    await expect(importRetry(async () => { n++; throw new TypeError('Importing a module script failed.') }, { wait })).rejects.toThrow(/module script/)
    expect(n).toBe(3)
    n = 0
    await expect(importRetry(async () => { n++; throw new Error('boom') }, { wait })).rejects.toThrow('boom')
    expect(n).toBe(1)
  })
  it('reloads the page once a minute at most, and never without storage', () => {
    const m = new Map(), storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }
    const reload = vi.fn()
    expect(reloadOnce(storage, 1_000_000, reload)).toBe(true)
    expect(reloadOnce(storage, 1_030_000, reload)).toBe(false) // a broken build must not loop
    expect(reloadOnce(storage, 1_061_000, reload)).toBe(true)
    expect(reload).toHaveBeenCalledTimes(2); expect(m.get(RELOAD_KEY)).toBe('1061000')
    expect(reloadOnce({ getItem: () => { throw new Error('denied') }, setItem: () => {} }, 0, reload)).toBe(false)
    expect(reloadOnce(null, 0, reload)).toBe(false)
  })
  it('guards the game\'s view and the App shell', () => {
    expect(readFileSync('src/router/index.ts', 'utf8')).toMatch(/importRetry\(\(\) => import\('@\/views\/VoltScene\.vue'\)\)[\s\S]*router\.onError\(\(e\) => \{ if \(isChunkError\(e\)\) reloadOnce\(\) \}\)/)
    expect(readFileSync('src/main.ts', 'utf8')).toMatch(/importRetry\(\(\) => import\('@\/App\.vue'\)\)/)
  })
})
