// @ts-nocheck
// The armor yard (stage 2, Gap Run — out of the old stage 1 since the split): small shots do not dent the armored turret, a full charge cracks it; the shielded walker
// takes a discharge first and a full charge after; the door waits for the walker.
import { describe, expect, it } from 'vitest'
import { LEVELS } from '@/game/volt/levels.js'
import { TUNING } from '@/game/volt/tuning.js'
import { DT, makeGame } from './bossBot'
import { FIND } from '@/game/volt/tips.js'

const yard = () => {
  const g = makeGame(1)
  g.introT = 0; g.tut.retire()
  const pas = LEVELS[1].passages.find((p) => p.kind === 'charge')
  const turret = g.world.enemies.find((e) => e.id === 'armor-turret'), walker = g.world.enemies.find((e) => e.id === 'armor-walker')
  g.world.enemies = g.world.enemies.filter((e) => e === turret || e === walker)
  return { g, pas, turret, walker }
}
const hold = (g, key, secs) => { for (let t = 0; t < secs; t += DT) { g.player.volt = 100; g.dbgHold[key] = true; g._step(DT) } g.dbgHold[key] = false; for (let t = 0; t < 0.6; t += DT) { g.player.volt = 100; g._step(DT) } }

describe('the armor yard', () => {
  it('is cut in after the static yard, with an armored turret, a shielded walker and a door that waits for it', () => {
    const { g, pas, turret, walker } = yard()
    expect(pas).toBeTruthy()
    expect(turret.maxHp).toBeGreaterThan(500) // more than a part charge's worth... (softened from 900: fit test 0.5.1)
    expect(walker.shield).toBe(true)
    expect(g.world.doors.some((d) => d.openOnKill === 'armor-walker' && !d.open)).toBe(true)
  })
  it('small shots barely dent the turret and a full charge cracks it', () => {
    const a = yard(), b = yard()
    a.g.player.reset(a.turret.x - 420, a.pas.floorY - a.g.player.h, 1)
    for (let i = 0; i < 8; i++) hold(a.g, 'beam', 0.08)
    expect(a.turret.alive).toBe(true)
    b.g.player.reset(b.turret.x - 420, b.pas.floorY - b.g.player.h, 1)
    hold(b.g, 'beam', 3)
    expect(b.turret.alive).toBe(false)
  })
  it('...but taps alone fell it too, for about what one Max Power costs (fit test 0.5.1: no foe is Max-Power-only)', () => {
    const { g, pas, turret } = yard()
    g.player.reset(turret.x - 300, pas.floorY - g.player.h, 1)
    let spent = 0
    for (let i = 0; i < 40 && turret.alive; i++) {
      g.player.reset(turret.x - 300, pas.floorY - g.player.h, 1) // (a player walks back into reach after each tap's recoil)
      const v0 = g.player.volt = 100
      g.dbgHold.beam = true; g._step(DT); g.dbgHold.beam = false
      for (let t = 0; t < 0.15; t += DT) { g._step(DT); if (t === 0) spent += v0 - g.player.volt; g.player.volt = 100 }
    }
    expect(turret.alive).toBe(false)
    expect(spent).toBeLessThan(TUNING.costBeamMax * 1.3)
  })
  it('the shielded walker shrugs shots off until a discharge pops its shield, then a full charge fells it', () => {
    const { g, pas, walker } = yard()
    g.player.reset(walker.x - 250, pas.floorY - g.player.h, 1)
    hold(g, 'beam', 3)
    expect(walker.alive && walker.shield).toBe(true)
    // (back within a discharge's reach of it: where its patrol took it meanwhile hangs on the seeded foes' dice)
    g.player.reset(walker.x - 200, pas.floorY - g.player.h, 1)
    hold(g, 'radial', 2.2)
    expect(walker.shield).toBe(false)
    hold(g, 'beam', 3)
    expect(walker.alive).toBe(false)
    expect(g.world.doors.find((d) => d.openOnKill === 'armor-walker').open).toBe(true)
  })
  it('the charge tip finds the turret from the floor', () => {
    const { g, pas, turret } = yard()
    g.player.reset(turret.x - 380, pas.floorY - g.player.h, 1); g.player.onGround = true
    expect(FIND.charge(g)).toBeTruthy()
  })
})
