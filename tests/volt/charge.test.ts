// @ts-nocheck
// THE FULL CHARGE'S LESSON (Generator Yard's gate, firstHour.js): the armored turret that guards it. Small shots barely dent it, a
// full charge cracks it at once; taps alone fell it too; a post sign before it shows the held shot, and a ball that stands
// before it for a long while without one hit landing has the storm fell it (no stage before the Gunner has a wall).
import { describe, expect, it } from 'vitest'
import { LEVELS } from '@/game/volt/levels.js'
import { TUNING } from '@/game/volt/tuning.js'
import { DT, makeGame } from './bossBot'
import { FIND } from '@/game/volt/tips.js'

const YARD = LEVELS.findIndex((l) => l.id === 15)
const yard = () => {
  const g = makeGame(YARD)
  g.introT = 0; g.tut.retire()
  const turret = g.world.enemies.find((e) => e.type === 'shooter' && e.guardian)
  g.world.enemies = [turret]; g.world.zaps = []; g.world.breakables = []
  return { g, turret, floorY: turret.y + turret.h }
}
const hold = (g, key, secs) => { for (let t = 0; t < secs; t += DT) { g.player.volt = 100; g.dbgHold[key] = true; g._step(DT) } g.dbgHold[key] = false; for (let t = 0; t < 0.6; t += DT) { g.player.volt = 100; g._step(DT) } }

describe("Generator Yard's armored turret", () => {
  it('guards the gate behind a curtain, with the held shot on a post sign before it and the charge icon over it', () => {
    const { g, turret } = yard(), l = LEVELS[YARD]
    expect(turret.maxHp).toBeGreaterThan(500) // more than a part charge's worth... (softened from 900: fit test 0.5.1)
    expect(turret.curtain).toBe(true)
    expect(g.world.exitLocked).toBe(true)
    const sign = l.signs.find((s) => s.kind === 'charge')
    expect(sign.x).toBeLessThan(turret.x); expect(turret.x - sign.x).toBeLessThan(400)
    expect(l.chargeHints.some((h) => Math.abs(h.x - (turret.x + turret.w / 2)) < 40)).toBe(true)
    expect(l.enemies.some((e) => e.type === 'shielded')).toBe(false) // (no shielded trooper before the Gunner)
  })
  it('small shots barely dent the turret and a full charge cracks it', () => {
    const a = yard(), b = yard()
    a.g.player.reset(a.turret.x - 420, a.floorY - a.g.player.h, 1)
    for (let i = 0; i < 8; i++) hold(a.g, 'beam', 0.08)
    expect(a.turret.alive).toBe(true)
    b.g.player.reset(b.turret.x - 420, b.floorY - b.g.player.h, 1)
    hold(b.g, 'beam', 3)
    expect(b.turret.alive).toBe(false)
    expect(b.g.world.exitLocked).toBe(false)
  })
  it('...but taps alone fell it too, for about what one Max Power costs (fit test 0.5.1: no foe is Max-Power-only)', () => {
    const { g, turret, floorY } = yard()
    let spent = 0
    for (let i = 0; i < 40 && turret.alive; i++) {
      g.player.reset(turret.x - 300, floorY - g.player.h, 1) // (a player walks back into reach after each tap's recoil)
      const v0 = g.player.volt = 100
      g.dbgHold.beam = true; g._step(DT); g.dbgHold.beam = false
      for (let t = 0; t < 0.15; t += DT) { g._step(DT); if (t === 0) spent += v0 - g.player.volt; g.player.volt = 100 }
    }
    expect(turret.alive).toBe(false)
    expect(spent).toBeLessThan(TUNING.costBeamMax * 1.3)
  })
  it('the charge tip finds the turret from the floor', () => {
    const { g, turret, floorY } = yard()
    g.player.reset(turret.x - 380, floorY - g.player.h, 1); g.player.onGround = true
    expect(FIND.charge(g)).toBeTruthy()
  })
  it('a ball that stands before it without one hit landing has the storm fell it after `patience` seconds; a hit starts the count again', () => {
    const { g, turret, floorY } = yard()
    const wait = (secs) => { for (let t = 0; t < secs; t += DT) { g.player.reset(turret.x - 420, floorY - g.player.h, 1); g.player.volt = 100; g.player.invuln = 1; g._step(DT) } }
    expect(turret.patience).toBeGreaterThanOrEqual(25)
    wait(turret.patience - 2)
    expect(turret.alive).toBe(true)
    g.world.damageEnemy(turret, 25, 'beam') // one tap lands: the player has found the shot
    wait(4)
    expect(turret.alive).toBe(true)
    wait(turret.patience)
    expect(turret.alive).toBe(false)
    expect(g.world.exitLocked).toBe(false)
  })
})
