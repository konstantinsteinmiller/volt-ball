// @ts-nocheck
import { describe, expect, it } from 'vitest'
import { makeGame, DT } from './bossBot'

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
