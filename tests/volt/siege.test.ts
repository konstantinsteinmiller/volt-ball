// @ts-nocheck
// The siege yard (stage 8): a siege tank that shots barely scratch, fists chip, and exploding barrels take down.
import { describe, expect, it } from 'vitest'
import { LEVELS } from '@/game/volt/levels.js'
import { DT, makeGame } from './bossBot'

const i = LEVELS.findIndex((l) => l.id === 8)
const yard = () => {
  const g = makeGame(i)
  g.introT = 0; g.tut.retire()
  const pas = LEVELS[i].passages.find((p) => p.kind === 'siege')
  const tank = g.world.enemies.find((e) => e.siege), barrels = g.world.breakables.filter((b) => b.barrel)
  g.player.reset(pas.x + 60, pas.floorY - g.player.h, 1)
  return { g, pas, tank, barrels }
}

describe('the siege yard', () => {
  it('is on stage 8 with a siege tank, four barrels and a door that waits for its fall', () => {
    const { g, tank, barrels } = yard()
    expect(tank && tank.alive).toBeTruthy()
    expect(barrels).toHaveLength(4)
    expect(g.world.doors.some((d) => d.openOnKill === 'siege' && !d.open)).toBe(true)
  })
  it('shots only scratch the tank, and a fist chips it', () => {
    const { g, tank } = yard()
    const hp = tank.hp
    g.world.damageEnemy(tank, 900, 'max')
    expect(hp - tank.hp).toBeLessThanOrEqual(100)
    const h2 = tank.hp
    g.world.damageEnemy(tank, 900, 'fist')
    expect(h2 - tank.hp).toBeLessThanOrEqual(250)
  })
  it('the four barrels, set off, bring it down and open the door', () => {
    const { g, tank, barrels } = yard()
    g.world.enemies = g.world.enemies.filter((e) => e === tank)
    for (const b of barrels) g.world.damageBreakable(b, 999, 'fist')
    for (let t = 0; t < 2; t += DT) g._step(DT)
    expect(tank.alive).toBe(false)
    expect(g.world.doors.find((d) => d.openOnKill === 'siege').open).toBe(true)
  })
  it('a barrel blast hurts a hero standing next to it', () => {
    const { g, barrels } = yard()
    g.world.enemies = []
    const b = barrels[0]
    g.player.reset(b.x - 60, b.y + b.h - g.player.h, 1); g.player.volt = 100
    g.world.damageBreakable(b, 999, 'fist')
    for (let t = 0; t < 0.3; t += DT) g._step(DT)
    expect(g.player.volt).toBeLessThan(100)
  })
})
