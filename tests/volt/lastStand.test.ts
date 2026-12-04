// LAST STAND: an emptying shot fired under 25 % Volt leaves you at 5 % once;
// the next one is fatal as before; climbing back above 30 % re-arms it.
import { describe, expect, it } from 'vitest'
import { makeGame } from './bossBot'
import { TUNING } from '../../src/game/volt/tuning.js'
import { SPARK_OPEN } from '../../src/game/volt/levels.js'
/** The listed prices: stage 1's actions are 30 % cheaper since the 0.6.1 fit test (fitTest061.test pins that relief). */
const base = (g) => { g.player.costMul = 1; return g }

/** A full shot. `atFoe` (the default): a target stands in front, so the miss refund stays out of these sums. */
const fullShot = (g: any, atFoe = true) => {
  if (atFoe && !g.world.enemies.some((e: any) => e.dummy && e.alive)) {
    const d = g.world._foe({ x: g.player.x + 140 * g.player.facing, y: g.player.y - 10, type: 'patrol', hp: 99999 }); d.dummy = true; g.world.enemies.push(d)
  }
  g.skills.beamCharge = TUNING.beamMaxHold
  g.skills._fireBeam({ player: g.player, world: g.world, juice: g.juice, audio: null, view: g.computeView() })
}

describe('last stand', () => {
  it('saves the first emptying full shot under 25 %, leaving 5 %', () => {
    const g = base(makeGame(0, 1))
    g.player.volt = 20
    fullShot(g)
    expect(g.player.volt).toBe(5)
    expect(g.player.lastStand).toBe(false)
  })
  it('an emptying full shot that misses (two thirds of the price) is saved the same way', () => {
    const g = base(makeGame(0, 1))
    g.world.enemies = []; g.world.breakables = []
    g.player.volt = 20 // two thirds of a full shot is still more than 20: it would empty the bar
    fullShot(g, false)
    expect(g.player.volt).toBe(5)
  })
  it('the second one is not saved', () => {
    const g = base(makeGame(0, 1))
    g.player.volt = 20; fullShot(g)
    fullShot(g)
    expect(g.player.volt).toBeLessThan(0)
  })
  it('never applies at 25 % or more (that shot was affordable or a choice)', () => {
    const g = base(makeGame(0, 1))
    g.player.volt = 30; fullShot(g)
    expect(g.player.volt).toBeCloseTo(30 - TUNING.costBeamMax)
    expect(g.player.lastStand).toBe(true)
  })
  it('re-arms above 30 %', () => {
    const g = base(makeGame(0, 1))
    g.player.volt = 20; fullShot(g)
    g.player.volt = 31
    g.player.update(1 / 120, { moveDir: 0 }, g.world)
    expect(g.player.lastStand).toBe(true)
  })
})

describe('a full charge pulverises hostile shots', () => {
  const shoot = (g: any, hold: number) => {
    g.skills.beamCharge = hold
    g.skills._fireBeam({ player: g.player, world: g.world, juice: g.juice, audio: null, view: g.computeView() })
  }
  const incoming = (g: any) => {
    g.world.projectiles.push({ x: g.player.cx + 200, y: g.player.cy, vx: -230, vy: 0, r: 9, dmg: 6, from: 'boss', life: 6, alive: true })
    g.world.projectiles.push({ x: g.player.cx + 260, y: g.player.cy - 30, vx: -230, vy: 0, r: 7, dmg: 5, from: 'enemy', skin: 'shell', life: 6, alive: true })
  }
  it('a full charge destroys the fireballs and shells in its band', () => {
    const g = base(makeGame(0, 1)); g.player.volt = 100; g.player.facing = 1; g.world.enemies = []
    g.player.x = SPARK_OPEN + 40 // open floor (the opening's slabs would catch the shots)
    incoming(g)
    shoot(g, TUNING.beamMaxHold)
    g._step(1 / 120)
    expect(g.world.projectiles.filter((p: any) => p.from !== 'player').length).toBe(0)
  })
  it('a partial charge does not', () => {
    const g = base(makeGame(0, 1)); g.player.volt = 100; g.player.facing = 1; g.world.enemies = []
    g.player.x = SPARK_OPEN + 40 // open floor (the opening's slabs would catch the shots)
    incoming(g)
    shoot(g, 1.0)
    g._step(1 / 120)
    expect(g.world.projectiles.filter((p: any) => p.from !== 'player').length).toBe(2)
  })
})

describe('the fat beam passes over a low obstacle', () => {
  it('hits a foe beyond a low wall that only blocks the bottom of the band', async () => {
    const { makeGame } = await import('./bossBot')
    const g = base(makeGame(0)); g.introT = 0
    const w = g.world, p = g.player
    p.reset(200, 600, 1); p.volt = 100
    w.enemies = [{ x: 700, y: 500, w: 40, h: 40, type: 'patrol', x1: 700, x2: 700, baseX: 700, baseY: 500, phase: 0, hp: 10000, maxHp: 10000, shield: false, dir: 1, vx: 0, vy: 0, alive: true, hitFlash: 0, shootT: 0 }]
    w.platforms.push({ x: 450, y: 630, w: 40, h: 200, wall: false })
    g.skills.beamCharge = 2.5
    g.skills._fireBeam({ player: p, world: w, juice: g.juice, audio: g.audio, view: { w: 1000, h: 640 } })
    expect(w.beamBlast).toBeTruthy()
    expect(w.beamBlast.rows.some((r) => r.len > 400)).toBe(true) // the upper slices fly on past the wall
    expect(w.beamBlast.rows.some((r) => r.len < 300)).toBe(true) // the lower ones stop at it
  })
})
