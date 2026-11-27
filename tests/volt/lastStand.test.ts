// LAST STAND: an emptying shot fired under 25 % Volt leaves you at 5 % once;
// the next one is fatal as before; climbing back above 30 % re-arms it.
import { describe, expect, it } from 'vitest'
import { makeGame } from './bossBot'
import { TUNING } from '../../src/game/volt/tuning.js'

const fullShot = (g: any) => {
  g.skills.beamCharge = TUNING.beamMaxHold
  g.skills._fireBeam({ player: g.player, world: g.world, juice: g.juice, audio: null, view: g.computeView() })
}

describe('last stand', () => {
  it('saves the first emptying full shot under 25 %, leaving 5 %', () => {
    const g = makeGame(0, 1)
    g.player.volt = 20
    fullShot(g)
    expect(g.player.volt).toBe(5)
    expect(g.player.lastStand).toBe(false)
  })
  it('the second one is not saved', () => {
    const g = makeGame(0, 1)
    g.player.volt = 20; fullShot(g)
    fullShot(g)
    expect(g.player.volt).toBeLessThan(0)
  })
  it('never applies at 25 % or more (that shot was affordable or a choice)', () => {
    const g = makeGame(0, 1)
    g.player.volt = 30; fullShot(g)
    expect(g.player.volt).toBeCloseTo(30 - TUNING.costBeamMax)
    expect(g.player.lastStand).toBe(true)
  })
  it('re-arms above 30 %', () => {
    const g = makeGame(0, 1)
    g.player.volt = 20; fullShot(g)
    g.player.volt = 31
    g.player.update(1 / 120, { moveDir: 0 }, g.world)
    expect(g.player.lastStand).toBe(true)
  })
})
