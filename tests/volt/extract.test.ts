// @ts-nocheck
// The extraction: no door to walk through; near the dynamo, with the guard down, the ball is taken in and charges up.
import { describe, expect, it } from 'vitest'
import { makeGame, DT } from './bossBot'
import { EXTRACT, chargeSeconds, dynamoAt, eventPace } from '@/game/volt/extract.js'

const at = (guardDown = true, stage = 0) => {
  const results = []
  const g = makeGame(stage)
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
  // (stage 2: the normal time. Stage 1's is half of it — below)
  it('takes the ball in by itself, charges it in about three seconds, then wins', () => {
    const { g, d, results } = at(true, 1)
    run(g, EXTRACT.delay + 0.2)
    expect(g.extraction?.phase).toBe('roll')
    run(g, 1.2)
    expect(g.extraction.phase).toBe('charge')
    expect(g.extraction.seconds).toBe(EXTRACT.seconds); expect(g.extraction.launch).toBe(EXTRACT.launch)
    expect(Math.abs(g.player.cx - d.x)).toBeLessThan(8)
    run(g, EXTRACT.seconds - 0.4)
    expect(g.phase).toBe('playing')
    run(g, 0.5 + EXTRACT.launch + 0.2)
    expect(g.phase).toBe('won')
    expect(results).toHaveLength(1)
    expect(results[0].time).toBeLessThanOrEqual(1) // the charge-up is not stage time
  })
  // owner, 12 Dec 2026: "make the first … pump event at the level 1 exit door shorter by 50 %, as the first-time players seem
  // overwhelmed by it, but keep the normal time from level 2+"
  it("stage 1's event takes half the time — the hop in, the charge and the launch alike; every stage after it keeps the normal time", () => {
    expect(eventPace(0)).toBe(0.5)
    expect(chargeSeconds(0)).toBeCloseTo(EXTRACT.seconds / 2)
    for (const i of [1, 2, 4, 9, 13]) { expect(eventPace(i), `stage ${i + 1}`).toBe(1); expect(chargeSeconds(i), `stage ${i + 1}`).toBe(EXTRACT.seconds) }
    // untouched, how long does each part take in the game?
    const event = (stage) => {
      const { g } = at(true, stage)
      const t = { roll: 0, charge: 0, launch: 0 }
      let forms = 0, was = 1
      for (let s = 0; s < 8 && g.phase === 'playing'; s += DT) {
        g._step(DT)
        const x = g.extraction
        if (!x) continue
        t[x.phase] += DT
        if (x.form > was) { forms++; was = x.form }
      }
      return { ...t, all: t.roll + t.charge + t.launch, forms, won: g.phase === 'won' }
    }
    const one = event(0), two = event(1)
    expect(two.charge).toBeCloseTo(EXTRACT.seconds, 1); expect(two.launch).toBeCloseTo(EXTRACT.launch, 1)
    expect(one.charge).toBeCloseTo(EXTRACT.seconds / 2, 1); expect(one.launch).toBeCloseTo(EXTRACT.launch / 2, 1)
    expect(one.roll).toBeCloseTo(two.roll / 2, 1)
    expect(one.all / two.all).toBeGreaterThan(0.47); expect(one.all / two.all).toBeLessThan(0.53)
    expect(one.forms).toBe(two.forms) // (the hero still goes through all its forms: only the time is halved)
    expect(one.won && two.won).toBe(true)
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
