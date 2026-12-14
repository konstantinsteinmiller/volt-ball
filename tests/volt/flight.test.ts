// @ts-nocheck
// The airship stage (roadmap #5), through the real Game step.
import { describe, expect, it } from 'vitest'
import { DT, makeGame } from './bossBot'
import { fly, SKY } from './flightBot'
import { LEVELS, PAR } from '@/game/volt/levels.js'
import { FORT_DROP, flying } from '@/game/volt/flight.js'
import { unlockedWeapons } from '@/game/volt/weapons.js'
import { stageArt } from '@/game/volt/assetPlan.js'

const run = (g, s) => { for (let t = 0; t < s; t += DT) g._step(DT) }
/** The stage, with the ball already hopped into the skimmer and up in the sky. */
const aboard = () => {
  const g = makeGame(SKY); g.introT = 0
  g.player.x = g.world.flight.ship.x; g.player.y = g.world.flight.ship.y
  run(g, 2)
  return g
}

describe('where it sits', () => {
  it('follows stage 4 (sixth: three stages and the Gunner come before Threshold), with its own id, and the boss weapons still unlock at their bosses', () => {
    expect(SKY).toBe(5)
    expect(LEVELS.map((l) => l.id)).toEqual([1, 14, 15, 3, 4, 13, 5, 6, 7, 8, 9, 10, 11, 12])
    expect(PAR[13]).toBeGreaterThan(60)
    const bosses = LEVELS.map((l, i) => (l.boss ? i : -1)).filter((i) => i >= 0)
    expect(bosses).toEqual([3, 7, 10, 13])
    bosses.slice(0, 3).forEach((i, n) => expect(unlockedWeapons(i + 2)).toHaveLength(n + 2))
    expect(stageArt(LEVELS[SKY])).toEqual(expect.arrayContaining(['air/ship-fly', 'air/fort', 'anim/gunship']))
  })
})

describe('the ride', () => {
  it('walking into the parked skimmer boards it, and it takes off by itself', () => {
    const g = makeGame(SKY); g.introT = 0
    g.uiMove = 1
    for (let t = 0; t < 6 && !flying(g.world.flight); t += DT) g._step(DT)
    expect(flying(g.world.flight)).toBe(true)
    run(g, 2)
    expect(g.world.flight.stage).toBe('cruise')
    expect(g.player.fly).toBe(true)
  })

  it('the screen scrolls on its own; JUMP held climbs, let go it sinks, and it never leaves the sky band', () => {
    const g = aboard(), f = g.world.flight, p = g.player
    g.world.enemies = []; f.wave = 999
    const x = f.camX
    g.dbgHold.up = true; run(g, 2.5)
    expect(f.camX).toBeGreaterThan(x + 300)
    expect(p.y).toBe(f.cfg.top)
    g.dbgHold.up = false; run(g, 1)
    expect(p.y).toBeGreaterThan(f.cfg.top + 30)
    g.dbgHold.down = true; run(g, 3)
    expect(p.y + p.h).toBeCloseTo(f.cfg.bottom, 0)
    expect(g.phase).toBe('playing')
  })

  it('shots cost Volt, kills drop capsules that come to the ship, and nothing tips it OVERPOWERED', () => {
    const g = aboard(), f = g.world.flight, p = g.player
    g.world.enemies = []; f.wave = 999
    p.volt = 60
    const e = { type: 'skydrone', x: p.x + 220, y: p.y, w: 40, h: 36, hp: 20, maxHp: 20, alive: true, hitFlash: 0, phase: 0, dir: -1, vx: 0, vy: 0, baseX: 0, baseY: 0, x1: 0, x2: 0, air: { off: 1000, y0: p.y, t: 0 } }
    g.world.enemies.push(e)
    e.alive = false
    g._step(DT)
    expect(g.world.capsules.filter((c) => !c.taken && c.homeT != null).length).toBe(1)
    run(g, 2)
    expect(p.volt).toBeGreaterThan(60)
    p.volt = 100; g.world.capsules.push({ x: p.cx, y: p.cy, w: 30, h: 30, big: true, taken: false, bob: 0 })
    g._step(DT)
    expect(p.volt).toBeLessThanOrEqual(100)
    expect(p.over).toBe(false)
  })

  it('the gate stays shut until the fortress is down and the ball has landed', () => {
    const g = aboard()
    expect(g.world.exitLocked).toBe(true)
  })

  it('the fortress arrives, sheds capsules as it is hit, and its fall throws the ball clear to land by the dynamo', () => {
    const g = aboard(), f = g.world.flight, p = g.player
    g.world.enemies = []; f.wave = 999; f.t = f.cfg.cruise
    run(g, 3)
    expect(f.stage).toBe('boss')
    expect(f.fort.alive).toBe(true)
    const before = g.world.capsules.length
    g.world.damageEnemy(f.fort, FORT_DROP + 10, 'max', p.cx)
    p.invuln = 9; run(g, 0.1)
    expect(g.world.capsules.length).toBeGreaterThanOrEqual(before + 1)
    expect(g.world.damageEnemy(f.fort, 5000, 'radial', p.cx)).toBe(false) // a burst only rattles it
    expect(g.world.damageEnemy(f.fort, 1e6, 'max', p.cx)).toBe(true)
    run(g, 0.1)
    expect(f.stage).toBe('bail')
    expect(p.fly).toBe(false)
    expect(p.x).toBeGreaterThanOrEqual(f.cfg.landX)
    run(g, 4)
    expect(f.stage).toBe('done')
    expect(p.onGround).toBe(true)
    expect(f.wreck.down && f.fall.down).toBe(true)
    expect(g.world.exitLocked).toBe(false)
    expect(g.world.exit.x - p.x).toBeGreaterThan(0)
  })

  it('dying in the air starts the flight again where it was: aboard, never back at the walk', () => {
    const g = aboard(), f = g.world.flight
    g.world.enemies = []; f.wave = 999; f.t = f.cfg.cruise
    run(g, 3)
    g.player.alive = false; g._step(DT)
    expect(g.world.flight.stage).toBe('boss')
    expect(g.player.fly).toBe(true)
    expect(g.player.volt).toBe(100)
    expect(g.world.flight.fort.hp).toBe(g.world.flight.fort.maxHp)
  })
})

describe('a pilot can finish it', () => {
  it('a careful pilot gets through on most seeds', () => {
    const runs = [1, 2, 3, 4].map((s) => fly(s, 1))
    expect(runs.filter((r) => r.won).length, JSON.stringify(runs)).toBeGreaterThanOrEqual(3)
  }, 200_000)
  it('sitting in the middle tapping does not get through unharmed', () => {
    const r = fly(1, 0, 90)
    expect(r.won && r.deaths === 0, JSON.stringify(r)).toBe(false)
  }, 100_000)
})

// Dec 2026 rework: the flight on the four beats (skyLevel.js), its twist the STORM GATES (flight.js). The walk, the boarding and
// the fortress stay as they were.
describe('the four beats', () => {
  const cfg = LEVELS[SKY].flight
  const shooters = (t0, t1) => cfg.waves.filter(([t, type]) => t >= t0 && t < t1 && type !== 'skydrone')
  it('introduction: drones only; development: one shooter at a time before the pair; twist: the gates, with few foes; conclusion: a push, then the fortress', () => {
    expect(shooters(0, 11)).toHaveLength(0)
    const dev = shooters(11, 22)
    expect(dev.map(([, type]) => type)).toEqual(['gunship', 'rocketeer', 'bombard'])
    for (let i = 1; i < dev.length; i++) expect(dev[i][0] - dev[i - 1][0]).toBeGreaterThanOrEqual(3)
    expect(shooters(22, 23)).toHaveLength(2)
    expect(cfg.gates.length).toBeGreaterThanOrEqual(4)
    for (const [t] of cfg.gates) { expect(t).toBeGreaterThanOrEqual(24); expect(t).toBeLessThan(37) }
    expect(cfg.waves.filter(([t]) => t >= 24 && t < 37).length).toBeLessThanOrEqual(3)
    expect(shooters(37, cfg.cruise).length).toBeGreaterThanOrEqual(2)
    expect(cfg.gates.every(([t]) => t < cfg.cruise)).toBe(true)
    expect(LEVELS[SKY].marks.map((m) => m.id)).toEqual(['y1', 'y2', 'y3'])
  })

  /** Aboard, alone, with the first gate just come in. */
  const atGate = () => {
    const g = aboard(), f = g.world.flight
    g.world.enemies = []; f.wave = 999
    f.t = cfg.gates[0][0] - 0.01; f.gate = 0
    run(g, 0.05)
    return { g, f, gate: f.gates[0] }
  }
  it('a gate scrolls in from the right, with capsules standing in its gap', () => {
    const { f, g, gate } = atGate()
    expect(gate).toBeTruthy()
    expect(gate.x).toBeGreaterThan(f.camX + f.viewW)
    const caps = g.world.capsules.filter((c) => c.fixed && !c.taken)
    expect(caps.length).toBeGreaterThanOrEqual(2)
    for (const c of caps) { expect(c.y).toBeGreaterThan(gate.y0); expect(c.y).toBeLessThan(gate.y1) }
    const x = caps[0].x; run(g, 1)
    expect(caps[0].x).toBe(x) // (it stands with the gate: the screen moves past it)
  })
  it('steered through the gap: untouched, and the capsules taken', () => {
    const { g, f, gate } = atGate(), p = g.player
    const v0 = p.volt, hits = g.stats.hits
    for (let t = 0; t < 8 && gate.x > p.x - 80; t += DT) {
      const want = (gate.y0 + gate.y1) / 2 - p.h / 2
      g.dbgHold.up = p.y > want + 8; g.dbgHold.down = p.y < want - 8
      g._step(DT)
    }
    expect(gate.hit).toBe(false)
    expect(g.stats.hits).toBe(hits)
    expect(g.world.capsules.filter((c) => c.fixed && c.taken).length).toBeGreaterThanOrEqual(1)
    expect(p.volt).toBeGreaterThan(v0 - 15)
  })
  it('flown into a column: one drain, the ship thrown back, never a death', () => {
    const { g, gate } = atGate(), p = g.player
    const hits = g.stats.hits
    for (let t = 0; t < 8 && gate.x > p.x - 80; t += DT) { // hold the ship far from the gap
      const want = gate.y0 > 400 ? g.world.flight.cfg.top : g.world.flight.cfg.bottom - p.h
      g.dbgHold.up = p.y > want + 8; g.dbgHold.down = p.y < want - 8
      g._step(DT)
    }
    expect(gate.hit).toBe(true)
    expect(g.stats.hits).toBe(hits + 1)
    expect(p.alive).toBe(true)
  })
  it('a careful pilot threads most of the gates', () => {
    let bitten = 0, total = 0
    fly(2, 1, 60, (g) => { const f = g.world.flight; for (const q of f.gates || []) if (!q._n) { q._n = true; total++ } if (f.gates) bitten = Math.max(bitten, (g._gb = new Set([...(g._gb || []), ...f.gates.filter((q) => q.hit)])).size) })
    expect(total).toBe(cfg.gates.length)
    expect(bitten).toBeLessThanOrEqual(1)
  }, 100_000)
})

describe('analytics', () => {
  it('the end of each beat is reported in flight (y1 development, y2 twist, y3 conclusion)', () => {
    const ids = new Set()
    fly(1, 1, 70, (g) => { if (!g._spied) { g._spied = true; g.an = new Proxy({}, { get: (_, k) => (k === 'mark' ? (id) => ids.add(id) : () => {}) }) } })
    expect([...ids].sort()).toEqual(['y1', 'y2', 'y3'])
  }, 100_000)
})
