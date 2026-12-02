// @ts-nocheck
import { describe, expect, it } from 'vitest'
import { makeGame, fight, perchCharger } from './bossBot'
import { bossTakeHit } from '@/game/volt/enemies.js'
import { TUNING } from '@/game/volt/tuning.js'

describe('boss health bars: every hit counts in proportion', () => {
  it('half a charge takes half a bar, a tap a sliver, a full charge a whole bar', () => {
    const g = makeGame(4), b = g.world.boss, n = b.armor
    bossTakeHit(g.world, null, null, g.player, 0.5)
    expect(b.armor).toBe(n); expect(b.bar).toBeCloseTo(0.5, 5)
    bossTakeHit(g.world, null, null, g.player, 0.03)
    expect(b.bar).toBeCloseTo(0.47, 5)
    bossTakeHit(g.world, null, null, g.player, 1)
    expect(b.armor).toBe(n - 1) // the overkill spilled into the next bar
    expect(b.bar).toBeGreaterThan(0.4)
  })
  it('wearing it down drops energy: enough to pay for the shots that did it', () => {
    const g = makeGame(4), b = g.world.boss
    g.world.capsules = []
    bossTakeHit(g.world, null, null, g.player, 1)
    const volt = g.world.capsules.reduce((t, c) => t + (c.big ? 30 : 10), 0)
    expect(volt).toBeGreaterThanOrEqual(TUNING.costBeamMax) // a full shot costs 35: the bar pays for it
  })
  it('no boss carries a shield any more', () => {
    for (const lvl of [4, 8, 11, 14]) { const g = makeGame(lvl); expect(g.world.boss.shielded).toBe(false); expect(g.world.enemies.some((e) => e.type === 'relay')).toBe(false) }
  })
  it('a perch charger still wins every boss, so the new moves are beatable', () => {
    for (const lvl of [4, 8, 11]) expect(fight(makeGame(lvl, 3), perchCharger, 300).won, 'level ' + lvl).toBe(true)
  })
})

describe('overpowered is a short burst, not a stage skip', () => {
  it('runs about three quarters faster, and two contact kills spend it', () => {
    expect(TUNING.overSpeedMult).toBeLessThanOrEqual(1.8)
    const g = makeGame(0); g.introT = 0; g.phase = 'playing'
    const p = g.player
    g.world.enemies = [0, 1, 2].map((i) => ({ x: p.x, y: p.y, w: 40, h: 40, type: 'patrol', x1: p.x, x2: p.x, baseY: p.y, baseX: p.x, phase: 0, hp: 12, maxHp: 12, shield: false, dir: 1, vx: 0, vy: 0, alive: true, hitFlash: 0, shootT: 0 }))
    p.volt = 140; p.over = true; p.overKills = 0
    g._step(1 / 120)
    const dead = g.world.enemies.filter((e) => !e.alive).length
    expect(dead).toBeGreaterThanOrEqual(2)
    expect(p.over).toBe(false)
    expect(p.volt).toBeLessThanOrEqual(TUNING.voltMax) // back to a normal 100 % (the third foe, standing on you, already bit)
    expect(p.volt).toBeGreaterThanOrEqual(TUNING.voltMax - 12)
  })
  it('a guardian is never one-shot by contact', () => {
    const g = makeGame(0); g.introT = 0
    const gd = g.world.enemies.find((e) => e.guardian)
    g.player.reset(gd.x, gd.y, 1); g.player.over = true; g.player.volt = 140
    g._step(1 / 120)
    expect(gd.alive).toBe(true)
  })
})

describe('boss weapons have real jobs', () => {
  it('the Storm Feather shoots hostile bullets out of the air', () => {
    const g = makeGame(0); g.introT = 0
    const w = g.world; w.enemies = []
    w.projectiles.push({ x: 300, y: 300, vx: 0, vy: 0, r: 9, dmg: 5, from: 'enemy', life: 5, alive: true })
    w.projectiles.push({ x: 300, y: 300, vx: 0, vy: 0, r: 7, dmg: 20, chip: 0.05, from: 'player', kind: 'feather', pierce: true, hits: [], life: 0.9, alive: true })
    w.update(1 / 120)
    expect(w.projectiles.filter((q) => q.from === 'enemy').length).toBe(0)
  })
  it('a feather wears a boss down for a twentieth of a bar and flies on', () => {
    const g = makeGame(4); g.introT = 0
    const w = g.world, b = w.boss
    w.projectiles.push({ x: b.x + 40, y: b.y + 40, vx: 0, vy: 0, r: 7, dmg: 20, chip: 0.05, from: 'player', kind: 'feather', pierce: true, hits: [], life: 0.9, alive: true })
    w.update(1 / 120)
    expect(w.bossChips).toEqual([0.05])
    expect(w.projectiles.some((q) => q.kind === 'feather')).toBe(true)
  })
})
