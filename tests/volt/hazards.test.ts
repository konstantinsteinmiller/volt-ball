// The stage set pieces (hazards.js), on a tiny test stage driven through the real Game._step.
import { describe, expect, it } from 'vitest'
import { makeGame } from './bossBot'
import { TUNING } from '../../src/game/volt/tuning.js'

const stage = (extra: Record<string, unknown> = {}) => ({
  id: 99, name: 'Lab', w: 2000, h: 800, spawn: { x: 100, y: 600 }, facing: 1,
  platforms: [{ x: 0, y: 700, w: 2000, h: 100 }], doors: [], switches: [], traps: [], capsules: [], enemies: [], tutorial: [],
  ...extra
})
const boot = (extra: Record<string, unknown> = {}) => {
  const g: any = makeGame(0, 1)
  g.world.load(stage(extra))
  g.player.reset(g.world.spawn.x, g.world.spawn.y, 1)
  return g
}
const run = (g: any, s: number) => { for (let t = 0; t < s; t += 1 / 120) g._step(1 / 120) }

describe('stage set pieces', () => {
  it('a spring coil launches the player', () => {
    const g = boot({ platforms: [{ x: 0, y: 700, w: 2000, h: 100, spring: 1300 }] })
    run(g, 0.4)
    expect(g.player.vy).toBeLessThan(0)
    let top = 9999
    for (let t = 0; t < 0.6; t += 1 / 120) { g._step(1 / 120); top = Math.min(top, g.player.y) }
    expect(700 - top).toBeGreaterThan(200)
  })

  it('a crumbling slab drops away, then comes back', () => {
    const g = boot({ platforms: [{ x: 0, y: 700, w: 300, h: 30, crumble: true }, { x: 0, y: 780, w: 2000, h: 20 }] })
    run(g, 0.2)
    expect(g.world.platforms[0].off).toBe(false)
    run(g, TUNING.crumbleDelay + 0.1)
    expect(g.world.platforms[0].off).toBe(true)
    g.player.x = 800 // step out from under it
    run(g, TUNING.crumbleBack + 0.2)
    expect(g.world.platforms[0].off).toBe(false)
  })

  it('an updraft lifts the player', () => {
    const g = boot({ updrafts: [{ x: 60, y: 200, w: 120, h: 500 }] })
    run(g, 0.5)
    expect(g.player.y).toBeLessThan(500)
  })

  it('a sky strike hits in the open and a ledge above shelters', () => {
    const open = boot({ strikes: [{ x: 60, w: 120, period: 2 }] })
    const v0 = open.player.volt
    run(open, 2.05)
    expect(open.player.volt).toBeLessThan(v0 - TUNING.strikeDrain + 1)
    const roof = boot({ strikes: [{ x: 60, w: 120, period: 2 }], platforms: [{ x: 0, y: 700, w: 2000, h: 100 }, { x: 40, y: 560, w: 200, h: 20 }] })
    const v1 = roof.player.volt
    run(roof, 2.05)
    expect(roof.player.volt).toBeGreaterThan(v1 - 3)
  })

  it('the blackout chase drains a player who stands still, and spares one who runs', () => {
    const still = boot({ chase: { x0: -300, trigger: 0, speed: 260, end: 1900 } })
    run(still, 2.5)
    expect(still.player.volt).toBeLessThan(80)
    const runner = boot({ chase: { x0: -300, trigger: 0, speed: 260, end: 1900 } })
    runner.input.moveDir = 1
    runner._moveDir = () => 1
    const v = runner.player.volt
    run(runner, 2.5)
    expect(runner.player.volt).toBeGreaterThan(v - 5)
  })

  it('a grid tap becomes the checkpoint, re-arms a respawn and charges to 75 %, never beyond, every time', () => {
    const g = boot({ grids: [{ x: 130, y: 700 }] })
    g.cpUsed = true; g.player.volt = 20
    run(g, 0.1)
    expect(g.world.grids[0].on).toBe(true)
    expect(g.cpUsed).toBe(false)
    run(g, 2)
    expect(g.player.volt).toBeGreaterThan(TUNING.gridMin - 2)
    expect(g.player.volt).toBeLessThanOrEqual(TUNING.gridMin)
    g.player.volt = 30 // a second visit charges again
    run(g, 2)
    expect(g.player.volt).toBeGreaterThan(TUNING.gridMin - 2)
    g.player.volt = 95 // above the line it takes nothing away
    run(g, 0.5)
    expect(g.player.volt).toBeGreaterThan(90)
  })
})
