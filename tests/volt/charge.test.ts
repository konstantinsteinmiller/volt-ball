// @ts-nocheck
// The armor yard (stage 1): small shots do not dent the armored turret, a full charge cracks it; the shielded walker
// takes a discharge first and a full charge after; the door waits for the walker.
import { describe, expect, it } from 'vitest'
import { LEVELS } from '@/game/volt/levels.js'
import { DT, makeGame } from './bossBot'
import { FIND } from '@/game/volt/tips.js'

const yard = () => {
  const g = makeGame(0)
  g.introT = 0; g.tut.retire()
  const pas = LEVELS[0].passages.find((p) => p.kind === 'charge')
  const turret = g.world.enemies.find((e) => e.id === 'armor-turret'), walker = g.world.enemies.find((e) => e.id === 'armor-walker')
  g.world.enemies = g.world.enemies.filter((e) => e === turret || e === walker)
  return { g, pas, turret, walker }
}
const hold = (g, key, secs) => { for (let t = 0; t < secs; t += DT) { g.player.volt = 100; g.dbgHold[key] = true; g._step(DT) } g.dbgHold[key] = false; for (let t = 0; t < 0.6; t += DT) { g.player.volt = 100; g._step(DT) } }

describe('the armor yard', () => {
  it('is cut in after the static yard, with an armored turret, a shielded walker and a door that waits for it', () => {
    const { g, pas, turret, walker } = yard()
    expect(pas).toBeTruthy()
    expect(turret.maxHp).toBeGreaterThanOrEqual(600)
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
  it('the shielded walker shrugs shots off until a discharge pops its shield, then a full charge fells it', () => {
    const { g, pas, walker } = yard()
    g.player.reset(walker.x - 250, pas.floorY - g.player.h, 1)
    hold(g, 'beam', 3)
    expect(walker.alive && walker.shield).toBe(true)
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
