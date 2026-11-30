// @ts-nocheck
import { describe, expect, it } from 'vitest'
import { makeGame, DT } from './bossBot'
import { LEVELS } from '@/game/volt/levels.js'

// a calm camera: walking left, right, left (or wall-jumping between two pillars) must not swing the view
describe('camera', () => {
  it('does not swing when the hero turns on the spot', () => {
    const g = makeGame(0)
    delete g.computeView
    g.cssW = 1000; g.cssH = 640
    g.player.reset(1500, g.world.spawn.y, 1)
    for (let k = 0; k < 120; k++) g._step(DT)
    const start = g.computeView().camX
    const xs = []
    for (let t = 0, i = 0; t < 4; t += DT, i++) { g.uiMove = Math.floor(t / 0.35) % 2 ? -1 : 1; g._step(DT); if (i % 2 === 0) xs.push(g.computeView().camX) }
    const spread = Math.max(...xs) - Math.min(...xs)
    expect(spread).toBeLessThan(90) // the hero itself wiggles about 100+ units; the view barely moves
    const stepMax = Math.max(...xs.slice(1).map((x, i) => Math.abs(x - xs[i])))
    expect(stepMax).toBeLessThan(4) // never a jump
    expect(Math.abs(xs[0] - start)).toBeLessThan(40)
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
