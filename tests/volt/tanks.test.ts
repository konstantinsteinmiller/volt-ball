// @ts-nocheck
// Energy tanks (roadmap Phase 5, Mega Man 2's E-tanks): hidden once per stage,
// found once ever, carried (max 4), spent to refill Volt to 100 %.
import { describe, expect, it } from 'vitest'
import { makeGame } from './bossBot'
import { SPARK } from '@/game/volt/firstHour.js'

const DT = 1 / 120
const step = (g, n = 1) => { for (let i = 0; i < n; i++) g._step(DT) }
const grab = (g) => { const t = g.world.tanks[0]; g.player.x = t.x - g.player.w / 2; g.player.y = t.y - g.player.h / 2; g.player.vx = g.player.vy = 0; step(g, 2) }

describe('energy tanks', () => {
  it('stages 1, 4 and 5 each hide one', () => {
    expect(makeGame(4).world.tanks.filter((t) => !t.bolt).map((t) => t.id)).toEqual(['s4']) // Threshold: on the loft over its gold stairs
    for (const lvl of [6]) expect(makeGame(lvl).world.tanks.filter((t) => !t.bolt).length, `stage ${lvl + 1}`).toBe(2) // the stage's own and the one at the top of its climb
    // Spark: one on the path nobody can miss and its secret one in the valley; Gap Run and Generator Yard: one each
    expect(makeGame(0).world.tanks.map((t) => t.id).sort()).toEqual(['p1', 's1'])
    expect(makeGame(1).world.tanks.filter((t) => !t.bolt).map((t) => t.id)).toEqual(['s14'])
    expect(makeGame(2).world.tanks.filter((t) => !t.bolt).map((t) => t.id)).toEqual(['s15'])
  })
  it('picking one up carries it, marks it found and saves at once', () => {
    let saved = null
    const g = makeGame(0, 1, undefined, { save: (s) => { saved = s } })
    grab(g)
    expect(g.prism_state.tanks).toBe(1)
    expect(saved.found).toEqual(['p1'])
    expect(saved.tanks).toBe(1)
  })
  it('a found tank is gone from its stage for good', () => {
    const g = makeGame(0)
    grab(g)
    g.loadLevel(0)
    expect(g.world.tanks[0].taken).toBe(true)
    grab(g)
    expect(g.prism_state.tanks).toBe(1)
  })
  it('spending one refills Volt to 100 %, and a full bar refuses it', () => {
    const g = makeGame(0); g.introT = 0
    g.prism_state.tanks = 2
    g.player.volt = 30
    expect(g.useTank()).toBe(true)
    expect(g.player.volt).toBe(100)
    expect(g.prism_state.tanks).toBe(1)
    expect(g.useTank()).toBe(false)
    expect(g.prism_state.tanks).toBe(1)
  })
  it('it also rescues a player in debt', () => {
    const g = makeGame(0); g.introT = 0
    g.prism_state.tanks = 1; g.player.volt = -20; g.player.debtTimer = 0.2
    g.useTank()
    expect(g.player.volt).toBe(100)
    step(g, 60)
    expect(g.player.alive).toBe(true)
  })
  it("stage 1: the secret one lies in the valley under the storm cables, where a ball that drops off the first cable lands; the path's one is rolled over", () => {
    const g = makeGame(0); g.introT = 0; g.tut.retire(); g.world.enemies = []
    const p = g.player, path = g.world.tanks.find((t) => t.id === 'p1'), secret = g.world.tanks.find((t) => t.id === 's1')
    // the path's: on the floor, in the way of a ball that only rolls right
    p.reset(path.x - 50, 720 - p.h, 1); g.uiMove = 1 // (just past the crystal plug)
    for (let t = 0; t < 1.5 && !path.taken; t += DT) g._step(DT)
    expect(path.taken).toBe(true)
    // the secret: on the valley's floor, a step in from the ledge's end — stepping off the ledge (no cable caught) falls onto it
    expect(secret.x).toBeGreaterThan(SPARK.valley[0]); expect(secret.x).toBeLessThan(SPARK.valley[0] + 120)
    p.reset(SPARK.ledgeEnd - 30, 720 - SPARK.ledgeV - p.h, 1); g.uiMove = 1
    for (let t = 0; t < 0.25; t += DT) g._step(DT)
    g.uiMove = 0
    for (let t = 0; t < 2.5 && !secret.taken; t += DT) { if (p.onGround) g.uiMove = Math.sign(secret.x - (p.x + p.w / 2)); g._step(DT) }
    expect(secret.taken).toBe(true)
    expect(g.prism_state.tanks).toBe(2)
    expect(p.alive).toBe(true)
  })
})
