// @ts-nocheck
// Energy tanks (roadmap Phase 5, Mega Man 2's E-tanks): hidden once per stage,
// found once ever, carried (max 4), spent to refill Volt to 100 %.
import { describe, expect, it } from 'vitest'
import { climb, makeGame } from './bossBot'
import { SPARK_OPEN } from '@/game/volt/levels.js'

const DT = 1 / 120
const step = (g, n = 1) => { for (let i = 0; i < n; i++) g._step(DT) }
const grab = (g) => { const t = g.world.tanks[0]; g.player.x = t.x - g.player.w / 2; g.player.y = t.y - g.player.h / 2; g.player.vx = g.player.vy = 0; step(g, 2) }

describe('energy tanks', () => {
  it('stages 1, 4 and 5 each hide one', () => {
    for (const lvl of [3, 5, 7]) expect(makeGame(lvl).world.tanks.filter((t) => !t.bolt).length).toBe(2) // the stage's own and the one at the top of its climb
    // stage 1 (since the split): its secret one and one on the path nobody can miss; the generator yard: the one atop its climb
    expect(makeGame(0).world.tanks.map((t) => t.id).sort()).toEqual(['p1', 's1'])
    expect(makeGame(2).world.tanks.filter((t) => !t.bolt)).toHaveLength(1)
  })
  it('picking one up carries it, marks it found and saves at once', () => {
    let saved = null
    const g = makeGame(0, 1, undefined, { save: (s) => { saved = s } })
    grab(g)
    expect(g.prism_state.tanks).toBe(1)
    expect(saved.found).toEqual(['s1'])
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
  it('stage 1: the secret ledge is a double jump up-left off the chimney block', () => {
    const g = makeGame(0); g.world.enemies = []
    const p = g.player; p.x = SPARK_OPEN + 1560; p.y = 380 - p.h; p.vx = p.vy = 0
    const st = { t: 0 }; let prev = false
    for (; st.t < 6 && g.prism_state.tanks === 0; st.t += DT) {
      const c = climb(g, st, [{ x: SPARK_OPEN + 1240, y: 230, w: 110 }]) || { move: -1 }
      g.uiMove = c.move || 0
      if (c.jump && !prev) g._jumpInput()
      prev = !!c.jump
      p.volt = 100
      g._step(DT)
    }
    expect(g.prism_state.tanks).toBe(1)
  })
})
