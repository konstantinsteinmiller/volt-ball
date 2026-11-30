// @ts-nocheck
// The siege room (stage 2): boss doors, a siege tank that shots barely scratch, explosive barrels, and the suit breaking apart.
import { describe, expect, it } from 'vitest'
import { LEVELS } from '@/game/volt/levels.js'
import { DT, makeGame } from './bossBot'

const i = LEVELS.findIndex((l) => l.id === 2)
const room = () => {
  const g = makeGame(i)
  g.introT = 0; g.tut.retire()
  const pas = LEVELS[i].passages.find((p) => p.kind === 'siege')
  const tank = g.world.enemies.find((e) => e.siege), barrels = g.world.breakables.filter((b) => b.barrel)
  const dIn = g.world.doors.find((d) => d.id === 'siege-in'), dOut = g.world.doors.find((d) => d.id === 'gate-siege')
  g.player.reset(pas.x + 60, pas.floorY - g.player.h, 1)
  return { g, pas, tank, barrels, dIn, dOut }
}

describe('the siege room', () => {
  it('is cut into stage 2 as an extra passage, with a siege tank, four barrels and two boss doors', () => {
    const { g, tank, barrels, dIn, dOut } = room()
    expect(tank && tank.alive).toBeTruthy()
    expect(barrels).toHaveLength(4)
    expect(dIn.auto && dIn.lockOn).toBe('siege')
    expect(dOut.openOnKill).toBe('siege')
    expect(g.world.mechs.length).toBe(1)
  })
  it('the entry door opens as the hero walks up, slams shut behind him, and the exit opens when the tank falls', () => {
    const { g, pas, tank, barrels, dIn, dOut } = room()
    const p = g.player
    p.reset(dIn.x - 90, pas.floorY - p.h, 1)
    for (let t = 0; t < 0.2; t += DT) g._step(DT)
    expect(dIn.open).toBe(true)
    p.reset(dIn.x + dIn.w + 200, pas.floorY - p.h, 1)
    for (let t = 0; t < 0.3; t += DT) g._step(DT)
    expect(dIn.locked && !dIn.open).toBe(true)
    expect(dOut.open).toBe(false)
    g.world.enemies = g.world.enemies.filter((e) => e === tank)
    for (const b of barrels) g.world.damageBreakable(b, 999, 'fist')
    for (let t = 0; t < 2; t += DT) g._step(DT)
    expect(tank.alive).toBe(false)
    expect(dOut.open).toBe(true)
    expect(dIn.locked).toBe(false)
  })
  it('shots only scratch the tank, and a fist chips it', () => {
    const { g, tank } = room()
    const hp = tank.hp
    g.world.damageEnemy(tank, 900, 'max')
    expect(hp - tank.hp).toBeLessThanOrEqual(100)
    const h2 = tank.hp
    g.world.damageEnemy(tank, 900, 'fist')
    expect(h2 - tank.hp).toBeLessThanOrEqual(250)
  })
  it('a barrel blast hurts a hero standing next to it', () => {
    const { g, barrels } = room()
    g.world.enemies = []
    const b = barrels[0]
    g.player.reset(b.x - 60, b.y + b.h - g.player.h, 1); g.player.volt = 100
    g.world.damageBreakable(b, 999, 'fist')
    for (let t = 0; t < 0.3; t += DT) g._step(DT)
    expect(g.player.volt).toBeLessThan(100)
  })
  it('a suit shot to pieces throws its parts and leaves the ball to fight on alone', () => {
    const { g, pas } = room()
    const m = g.world.mechs[0], p = g.player
    m.x = pas.x + 300; p.reset(m.x, pas.floorY - 42, 1)
    // board it
    for (let t = 0; t < 1 && !p.ride; t += DT) g._step(DT)
    expect(p.ride).toBeTruthy()
    m.armor = 0; p.mechHit = true
    for (let t = 0; t < 0.2; t += DT) g._step(DT)
    expect(p.ride).toBeNull()
    expect(m.state).toBe('wrecked')
    expect(g.juice.debris.length).toBeGreaterThan(2)
    expect(p.vy).toBeLessThan(0) // the ball is thrown clear
  })
})
