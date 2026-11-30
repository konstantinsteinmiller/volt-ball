// @ts-nocheck
// Power-line grinding (rails.js): land on a cable and ride it, charge on it, jump or run off its end, hop to the next one; the zip
// lines carry enough capsules for OVERPOWERED, their drones home in, and the camera pulls back 20 % on them.
import { describe, expect, it } from 'vitest'
import { LEVELS } from '@/game/volt/levels.js'
import { RAIL, railY } from '@/game/volt/rails.js'
import { TUNING as T } from '@/game/volt/tuning.js'
import { DT, makeGame } from './bossBot'

const stageWith = (kind) => LEVELS.map((l, i) => [i, l]).filter(([, l]) => l.passages?.some((p) => p.kind === kind))

describe('the cables', () => {
  it('zip lines on stages 4, 8 and 11 and rail yards on 7 and 10, all extra passages', () => {
    expect(stageWith('zip').map(([, l]) => l.id)).toEqual([4, 8, 11])
    expect(stageWith('rails').map(([, l]) => l.id)).toEqual([7, 10])
  })
  const [zi, zl] = stageWith('zip')[0]
  const ride = (i, withEnemies = false) => {
    const g = makeGame(i)
    g.introT = 0; g.tut.retire(); if (!withEnemies) g.world.enemies = []
    const r = g.world.rails.find((q) => q.zip)
    return { g, r, p: g.player }
  }
  const drop = (g, r, p, u = 80) => { p.reset(r.x0 + u - p.w / 2, railY(r, r.x0 + u) - p.h - 40, 1); p.vy = 200 }
  it('a falling hero is caught by the cable and carried along it, charging', () => {
    const { g, r, p } = ride(zi)
    drop(g, r, p); p.volt = 40
    for (let t = 0; t < 0.4; t += DT) g._step(DT)
    expect(p.grind?.rail).toBe(r)
    const x0 = p.x
    for (let t = 0; t < 1; t += DT) g._step(DT)
    expect(p.x - x0).toBeGreaterThan(RAIL.speed * 0.9)
    expect(Math.abs(p.y + p.h - railY(r, p.cx))).toBeLessThan(2)
    expect(p.volt).toBeGreaterThan(50)
  })
  it('a zip line ridden to its end, picking up what is strung on it, ends OVERPOWERED', () => {
    const { g, r, p } = ride(zi)
    drop(g, r, p); p.volt = 100
    for (let t = 0; t < 12 && (p.grind || t < 0.5); t += DT) g._step(DT)
    expect(p.grind).toBeFalsy()
    expect(p.volt).toBeGreaterThan(T.overEnter)
  })
  it('jumping leaves the cable with the double jump back; the cable does not catch you for a beat', () => {
    const { g, r, p } = ride(zi)
    drop(g, r, p)
    for (let t = 0; t < 0.4; t += DT) g._step(DT)
    g._jumpInput(); g._step(DT)
    expect(p.grind).toBeFalsy()
    expect(p.vy).toBeLessThan(0)
    expect(p.airJumps).toBe(T.maxAirJumps)
    for (let t = 0; t < 0.15; t += DT) g._step(DT)
    expect(p.grind).toBeFalsy()
  })
  it('the camera pulls back about 20 percent on a zip line and eases back in after leaving it', () => {
    const { g, r, p } = ride(zi)
    delete g.computeView; g.cssW = 1280; g.cssH = 720
    const at = () => g.computeView().w
    for (let t = 0; t < 0.5; t += DT) g._step(DT)
    const before = at()
    drop(g, r, p)
    for (let t = 0; t < 2.5; t += DT) g._step(DT)
    expect(p.grind).toBeTruthy()
    const during = at()
    expect(during / before).toBeGreaterThan(1.18)
    for (let t = 0; t < 14 && p.grind; t += DT) g._step(DT) // to the end of the line (a jump would only come down on it again)
    expect(p.grind).toBeFalsy()
    for (let t = 0; t < 3; t += DT) g._step(DT)
    expect(at() / before).toBeLessThan(1.08)
  })
  it('the drones hover until the hero is near, then fly at him', () => {
    const { g, r, p } = ride(zi, true)
    const d = g.world.enemies.find((e) => e.homing)
    expect(d).toBeTruthy()
    const y0 = d.y
    for (let t = 0; t < 1; t += DT) g._step(DT)
    expect(Math.abs(d.x - d.baseX)).toBeLessThan(2)
    p.reset(d.x - 400, d.y, 1); p.volt = 100; p.invuln = 99
    const x0 = d.x
    for (let t = 0; t < 1; t += DT) { p.invuln = 99; g._step(DT) }
    expect(Math.abs(d.x - x0) + Math.abs(d.y - y0)).toBeGreaterThan(100)
  })
  it('the rail yard: a hop from one cable to the next', () => {
    const [i] = stageWith('rails')[0]
    const g = makeGame(i); g.introT = 0; g.tut.retire(); g.world.enemies = []
    const [a, b] = g.world.rails, p = g.player
    p.reset(a.x0 + 60, railY(a, a.x0 + 60) - p.h - 30, 1); p.vy = 100
    for (let t = 0; t < 0.4; t += DT) g._step(DT)
    expect(p.grind?.rail).toBe(a)
    // ride to near its end, then jump and hold forward: the next cable catches him
    for (let t = 0; t < 3 && p.cx < a.x1 - 120; t += DT) g._step(DT)
    g._jumpInput(); g.uiMove = 1
    for (let t = 0; t < 2; t += DT) { p.volt = 100; g._step(DT) }
    expect(p.grind?.rail === b || p.x > b.x0 + 60, `x=${p.x}`).toBe(true)
  })
})
