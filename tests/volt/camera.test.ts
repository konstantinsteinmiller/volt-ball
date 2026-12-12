// @ts-nocheck
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeGame, DT } from './bossBot'
import { CAM_LANE_TOUCH_L, CAM_LANE_TOUCH_R } from '@/game/volt/game.js'
import { LEVELS } from '@/game/volt/levels.js'

// desktop: the hero rides in the 2nd of 6 columns heading right and the 5th heading left, and a turn swings the frame slowly
describe('camera', () => {
  const run = (g, dir, secs, onFrame) => {
    g._moveDir = () => dir
    for (let t = 0; t < secs; t += DT) { g._step(DT); onFrame?.(t, g.computeView()) }
  }
  const frac = (g, v) => (g.player.cx - v.camX) / v.w
  const setup = () => {
    const g = makeGame(4)
    delete g.computeView
    g.cssW = 1280; g.cssH = 720
    g.introT = 0; g.world.enemies = []; g.tut.retire()
    g.player.reset(g.world.spawn.x, g.world.spawn.y, 1)
    return g
  }
  it('keeps the hero in column 2 heading right and column 5 heading left', () => {
    const g = setup()
    run(g, 1, 3)
    const r = frac(g, g.computeView())
    expect(r).toBeGreaterThanOrEqual(1 / 6 - 0.01); expect(r).toBeLessThanOrEqual(2 / 6 + 0.01)
    run(g, -1, 1.9)
    const v = g.computeView(), l = frac(g, v)
    expect(g._cam.dir).toBe(-1)
    expect(g._cam.anchor).toBeGreaterThan(0.6) // the swing is nearly home (the stage's left edge stops the frame short of the lane)
    if (v.camX > 1) { expect(l).toBeGreaterThanOrEqual(4 / 6 - 0.01); expect(l).toBeLessThanOrEqual(5 / 6 + 0.01) }
  })
  it('swings across slowly at first after a turn, never jumping', () => {
    const g = setup()
    run(g, 1, 3)
    const xs = []
    run(g, -1, 2.5, (t, v) => xs.push(v.camX))
    const steps = xs.slice(1).map((x, i) => Math.abs(x - xs[i]))
    expect(Math.max(...steps)).toBeLessThan(9)
    const early = Math.abs(xs[Math.round(0.4 / DT)] - xs[0]) // 0.4 s after the turn (0.18 s hold included)
    const later = Math.abs(xs[Math.round(1.2 / DT)] - xs[Math.round(0.8 / DT)])
    expect(early).toBeLessThan(later + 40)
  })
  it('is zoomed out on desktop only', () => {
    const g = setup()
    run(g, 0, 0.5)
    const wide = g.computeView()
    g.cssW = 390; g.cssH = 844; g._cam = null
    const tall = g.computeView()
    expect(wide.w / wide.h).toBeGreaterThan(1.5)
    expect(tall.w).toBeLessThan(720)
  })
})

// bot playtest, 12 Dec 2026: on a phone held sideways the hero rode at 61 % of the width, and the shot button (on the floor line,
// at the right) covered what came next: a signpost, a field, the gate's tank.
describe('a phone held sideways', () => {
  afterEach(() => { vi.unstubAllGlobals() })
  const touch = (coarse) => vi.stubGlobal('matchMedia', (q) => ({ matches: coarse && q.includes('coarse'), addEventListener() {}, removeEventListener() {} }))
  const setup = (w, h) => {
    const g = makeGame(1)
    delete g.computeView
    g.cssW = w; g.cssH = h
    g.introT = 0; g.world.enemies = []; g.tut.retire()
    g.player.reset(2400, g.world.h - 40 - g.player.h, 1)
    return g
  }
  const settle = (g, dir, secs = 3) => { g._moveDir = () => dir; let v; for (let t = 0; t < secs; t += DT) { g._step(DT); v = g.computeView() } return (g.player.cx - v.camX) / v.w }
  it('the hero rides left of the middle heading right, with the way ahead clear of the shot button, and right of the stick', () => {
    touch(true)
    const g = setup(844, 390)
    const r = settle(g, 1)
    expect(r).toBeGreaterThan(0.24)                   // right of the stick's zone
    expect(r).toBeLessThan(0.4)
    expect(Math.abs(g._cam.anchor - CAM_LANE_TOUCH_R)).toBeLessThan(0.02)
    // ...and heading left it stays clear of the buttons on the right
    const l = settle(g, -1, 4)
    expect(Math.abs(g._cam.anchor - CAM_LANE_TOUCH_L)).toBeLessThan(0.03)
    expect(l).toBeLessThan(0.7)
  })
  it('a narrow window with a mouse keeps the calm centred camera', () => {
    touch(false)
    const g = setup(844, 390)
    settle(g, 1)
    expect(g._cam?.dir ?? null).toBe(null)
  })
})

describe('tall screens', () => {
  it('ground play stays above the touch buttons on every stage, and a wide screen is as before', () => {
    // the buttons own about the bottom 140 of 844 css px on a phone held upright
    for (let i = 0; i < LEVELS.length; i++) {
      if (LEVELS[i].boss) continue
      const g = makeGame(i)
      delete g.computeView
      const floor = g.world.h - 40
      const settle = (w, h) => {
        g.cssW = w; g.cssH = h; g._cam = null
        g.player.reset(g.world.spawn.x, floor - g.player.h, 1)
        for (let k = 0; k < 3; k++) { g.time += 0.1; g.computeView() }
        return g.computeView()
      }
      const tall = settle(390, 844)
      expect((floor - tall.camY) * tall.scale, `stage ${i + 1}`).toBeLessThan(844 - 140)
      const wide = settle(1280, 720)
      expect(wide.camY + wide.h, `stage ${i + 1} wide`).toBeLessThanOrEqual(g.world.h + 0.5)
    }
  })
})

describe('switch wires', () => {
  it('only the part of a wire that is on screen is drawn, and none of one that is off it', async () => {
    const { clipToView } = await import('@/game/volt/render.js')
    const view = { camX: 0, camY: 0, w: 1000, h: 600 }
    expect(clipToView(100, 100, 300, 200, view)).toEqual([100, 100, 300, 200])
    expect(clipToView(500, 300, 500, -5000, view, 0)).toEqual([500, 300, 500, 0])
    expect(clipToView(5000, -900, 6000, -2000, view)).toBe(null)
  })
})

// P4D 0.6.1 (Safari desktop): "The provided value is non-finite" from createLinearGradient in the platform draw, every frame after a 0x0
// window: the scale went NaN, the camera's eases kept the NaN, and the throw ended the frame loop (the game froze for good)
describe('a window that measures 0x0 for a moment', () => {
  const setup = () => {
    const g = makeGame(4)
    delete g.computeView
    g.cssW = 1280; g.cssH = 720
    g.introT = 0; g.world.enemies = []; g.tut.retire()
    return g
  }
  const finite = (v) => [v.scale, v.camX, v.camY, v.w, v.h].every(Number.isFinite)
  it('keeps the last real size', () => {
    const g = setup(), was = { w: globalThis.innerWidth, h: globalThis.innerHeight }
    try {
      globalThis.innerWidth = 0; globalThis.innerHeight = 0
      g.resize()
      expect([g.cssW, g.cssH]).toEqual([1280, 720])
      expect(finite(g.computeView())).toBe(true)
    } finally { globalThis.innerWidth = was.w; globalThis.innerHeight = was.h }
  })
  it('a camera that took a NaN anyway finds the hero again', () => {
    const g = setup()
    g.computeView()
    g._cam.sx = NaN; g._cam.sy = NaN; g.lookX = NaN; g._zipZ = NaN
    g.computeView(); g._step(DT)
    const v = g.computeView()
    expect(finite(v)).toBe(true)
    expect(g.player.cx).toBeGreaterThan(v.camX); expect(g.player.cx).toBeLessThan(v.camX + v.w)
  })
  it('a frame that throws does not end the loop', () => {
    const g = setup(), raf = globalThis.requestAnimationFrame, err = console.error, asked = []
    globalThis.requestAnimationFrame = (f) => { asked.push(f); return asked.length }
    console.error = () => {}
    try {
      g.running = true; g._tick = () => { throw new TypeError('The provided value is non-finite') }
      g._frame(16); g._frame(32)
      expect(asked.length).toBe(2)
      g.running = false; g._frame(48)
      expect(asked.length).toBe(2)
    } finally { globalThis.requestAnimationFrame = raf; console.error = err }
  })
})
