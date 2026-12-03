// @ts-nocheck
// The extraction: no door to walk through; near the dynamo, with the guard down, the ball is taken in and charges up.
import { describe, expect, it } from 'vitest'
import { makeGame, DT } from './bossBot'
import { EXTRACT, dynamoAt } from '@/game/volt/extract.js'
import { LEVELS } from '@/game/volt/levels.js'

const at = (guardDown = true) => {
  const results = []
  const g = makeGame(0)
  g.ui.showResult = (r) => results.push(r)
  g.ui.stageClear = (r) => results.push(r) // (stages 1–3 hand over without the card: the same facts go to the banner)
  g.introT = 0
  g.world.enemies = guardDown ? [] : g.world.enemies.filter((e) => e.guardian)
  const d = dynamoAt(g.world)
  g.player.reset(d.x - 300, d.y - 42, 1); g.player.onGround = true; g.player.volt = 100
  return { g, d, results }
}
const run = (g, s) => { for (let t = 0; t < s; t += DT) g._step(DT) }

describe('the extraction', () => {
  it('stays shut while the guardian stands', () => {
    const { g } = at(false)
    run(g, 2)
    expect(g.extraction).toBe(null)
    expect(g.phase).toBe('playing')
  })
  it('takes the ball in by itself, charges it in about three seconds, then wins', () => {
    const { g, d, results } = at()
    run(g, EXTRACT.delay + 0.2)
    expect(g.extraction?.phase).toBe('roll')
    run(g, 1.2)
    expect(g.extraction.phase).toBe('charge')
    expect(Math.abs(g.player.cx - d.x)).toBeLessThan(8)
    run(g, EXTRACT.seconds - 0.4)
    expect(g.phase).toBe('playing')
    run(g, 0.5 + EXTRACT.launch + 0.2)
    expect(g.phase).toBe('won')
    expect(results).toHaveLength(1)
    expect(results[0].time).toBeLessThanOrEqual(1) // the charge-up is not stage time
    expect(results[0].secrets.length).toBe(LEVELS[0].tanks.length)
  })
  it('shot and burst presses pump it much faster; movement keys a third as much', () => {
    const full = (kind) => {
      const { g } = at()
      run(g, EXTRACT.delay + 1.4)
      expect(g.extraction.phase).toBe('charge')
      let t = 0
      while (g.extraction.phase === 'charge' && t < 5) { g._pump(kind); run(g, 0.12); t += 0.12 }
      return t
    }
    const none = (() => { const { g } = at(); run(g, EXTRACT.delay + 1.4); let t = 0; while (g.extraction.phase === 'charge') { run(g, 0.12); t += 0.12 } return t })()
    const attack = full('attack'), move = full('move')
    expect(attack).toBeLessThan(move)
    expect(move).toBeLessThan(none)
    expect(EXTRACT.move).toBeCloseTo(EXTRACT.attack / 3)
  })
  it('nothing can hurt the ball once it is taken', () => {
    const { g } = at()
    run(g, EXTRACT.delay + 0.2)
    const v = g.player.volt
    g.world.projectiles.push({ x: g.player.cx, y: g.player.cy, vx: 0, vy: 0, r: 40, dmg: 50, from: 'enemy', life: 3, alive: true })
    run(g, 1)
    expect(g.player.volt).toBe(v)
  })
})
