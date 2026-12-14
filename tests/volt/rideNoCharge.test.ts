// Aboard the robot nothing charges (owner, 14 Dec 2026): its plain punch hits hard, so no charge ring is drawn while it is driven —
// not round the robot's fist icon in the coach or a tip, not on a hint in the level.
import { afterEach, describe, expect, it } from 'vitest'
import { drawChargeGauge, setRidingForRings, chargeRingsHidden } from '@/game/volt/render.js'

const spyCtx = () => {
  const calls: string[] = []
  const ctx = new Proxy({}, { get: (_, k) => (typeof k === 'string' && !['canvas'].includes(k) ? (...a: unknown[]) => { calls.push(k); return { addColorStop: () => {} } } : undefined), set: () => true })
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls }
}

describe('the charge ring while the robot is driven', () => {
  afterEach(() => setRidingForRings(false))
  it('on foot the helper ring draws', () => {
    setRidingForRings(false)
    const { ctx, calls } = spyCtx()
    drawChargeGauge(ctx, 100, 100, 40, 0.5, 1)
    expect(calls.length).toBeGreaterThan(0)
  })
  it('aboard the robot it draws nothing at all', () => {
    setRidingForRings(true)
    expect(chargeRingsHidden()).toBe(true)
    const { ctx, calls } = spyCtx()
    drawChargeGauge(ctx, 100, 100, 40, 1, 1)
    expect(calls).toEqual([])
  })
  it('the robot never starts a charge of its own (the skills stay empty while it punches)', async () => {
    const { makeGame } = await import('./bossBot')
    const g = makeGame(2)
    const m = g.world.mechs[0]
    g.player.reset(m.x, m.y + 10, 1)
    g.introT = 0
    for (let i = 0; i < 120; i++) g._step(1 / 120)
    expect(!!g.player.ride, 'boarded').toBe(true)
    let ring = 0, swung = false
    for (let i = 0; i < 240; i++) { g.dbgHold.beam = true; g._step(1 / 120); ring = Math.max(ring, g.skills.beamCharge || 0); swung ||= g.world.mechs[0].punch > 0 }
    expect(swung, 'it punched').toBe(true)
    expect(ring).toBe(0)
    expect(g.skills.beamActive).toBeFalsy()
    expect(g.skills.beamCharge || 0).toBe(0)
  })
})
