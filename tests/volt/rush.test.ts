// @ts-nocheck
// Boss rush, chain-kill rewards, and the secrets every stage now holds.
import { describe, expect, it } from 'vitest'
import { makeGame } from './bossBot'
import { LEVELS } from '@/game/volt/levels.js'

const BOSSES = LEVELS.map((l, i) => (l.boss ? i : -1)).filter((i) => i >= 0)

describe('boss rush', () => {
  it('runs every boss back to back and reports one result with the total time', () => {
    const g = makeGame(0)
    let result = null
    g.ui.showResult = (r) => { result = r }
    g.startRush()
    for (const i of BOSSES) {
      expect(g.prism_state.currentLevel).toBe(i)
      g.introT = 0; g.time = 10; g.player.volt = 20
      g.phase = 'playing'; g._win(true)
      if (i !== BOSSES.at(-1)) expect(g.player.volt).toBeGreaterThanOrEqual(60)
    }
    expect(result.rush).toBe(true)
    expect(result.time).toBe(40)
    expect(g.rush).toBe(null)
  })
  it('a death retries the same boss and keeps the run; picking a stage ends it', () => {
    const g = makeGame(0)
    g.startRush()
    g.introT = 0; g.time = 7; g.phase = 'playing'; g.player.alive = false; g._die()
    expect(g.rush.i).toBe(0); expect(g.rush.time).toBeCloseTo(7)
    g.loadLevel(3)
    expect(g.rush).toBe(null)
  })
})

describe('chain kills pay', () => {
  it('a second kill inside the window shows its count and sends a capsule', () => {
    const g = makeGame(5); g.introT = 0
    const [a, b] = g.world.enemies
    const n = g.world.capsules.length
    a.alive = false; g._step(1 / 120)
    const one = g.world.capsules.length - n
    b.alive = false; g._step(1 / 120)
    expect(g.world.capsules.length - n - one).toBeGreaterThan(one) // the chain bonus on top of the drop
    expect(g.juice.labels.some((l) => l.text === '×2')).toBe(true)
  })
})

describe('every platforming stage hides an energy tank', () => {
  it('has its own, plus one at the top of its climb where it has one, each with a unique id', () => {
    const ids = []
    for (const l of LEVELS) if (!l.boss && !l.gentle) { expect((l.tanks || []).filter((t) => !t.bolt).length, `stage ${l.id}`).toBe(1 + (l.towers || []).length); ids.push(...l.tanks.map((t) => t.id)) }
    // the three stages the old stage 1 became share its tanks: the secret one, the one atop the climb, and one on the path;
    // Conductor (gentle since playtest-flaws) keeps its own secret and the one atop its climb
    const gentle = LEVELS.filter((l) => l.gentle).flatMap((l) => (l.tanks || []).filter((t) => !t.bolt))
    expect(gentle.map((t) => t.id).sort()).toEqual(['p1', 's1', 't1-1-tank', 's2', 't2-4-tank'].sort())
    ids.push(...gentle.map((t) => t.id))
    expect(new Set(ids).size).toBe(ids.length)
  })
})
