// @ts-nocheck
// The static yards: a door whose switch is sealed in a vault. Only a discharge (hold the burst) opens it, and the walls do not stop it.
import { describe, expect, it } from 'vitest'
import { LEVELS } from '@/game/volt/levels.js'
import { DT, makeGame } from './bossBot'

const yards = LEVELS.map((l, i) => [i, l]).filter(([, l]) => l.passages?.some((p) => p.kind === 'discharge'))

describe('the static yards', () => {
  it('on stages 4, 7 and 10 (the stages before the Gunner teach the burst with a nest of bugs and a shed: firstHour.js)', () => {
    expect(yards.map(([, l]) => l.id)).toEqual([4, 7, 10])
  })
  for (const [i, l] of yards) {
    const pas = l.passages.find((p) => p.kind === 'discharge')
    it(`stage ${l.id}: the switches sit sealed in vaults and a held burst flips them through the walls`, () => {
      const g = makeGame(i)
      g.introT = 0; g.tut.retire(); g.world.enemies = []; g.world.traps = []
      const sws = g.world.switches.filter((s) => s.burst && s.x > pas.x && s.x < pas.x + pas.w)
      expect(sws.length).toBeGreaterThanOrEqual(1)
      const door = g.world.doors.find((d) => d.id === sws[0].door)
      expect(door && !door.open).toBe(true)
      // for each switch: stand on the floor about 330 before it (inside the burst's reach) and hold the burst
      const p = g.player, floor = pas.floorY
      g.world.switches.forEach((s) => { if (!sws.includes(s)) s.on = true })
      for (const sw of sws) {
        p.reset(sw.x - 330, floor - p.h, 1); p.vx = 0
        for (let t = 0; t < 4 && !sw.on; t += DT) {
          p.volt = 100
          g.dbgHold.radial = t < 2.2
          g._step(DT)
        }
        g.dbgHold.radial = false
        for (let t = 0; t < 0.5; t += DT) g._step(DT)
      }
      expect(sws.every((s) => s.on), `switches on: ${sws.map((s) => s.on)}`).toBe(true)
      expect(door.open).toBe(true)
    })
  }
})
