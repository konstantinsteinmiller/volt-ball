// @ts-nocheck — drives engine internals
// The attack balance against bosses: nothing multi-hits, nothing feeds itself, and the full charge stays the strongest.
import { describe, expect, it } from 'vitest'
import { makeGame } from './bossBot'
import { radialReach } from '@/game/volt/skills.js'
import { TUNING as T } from '@/game/volt/tuning.js'

const DT = 1 / 120
/** A boss pinned in place, so only the attack under test touches it. */
const arena = () => {
  const g = makeGame(4); g.introT = 0
  const b = g.world.boss
  b.armor = b.maxArmor = 20
  g.world.enemies = []
  return { g, b, w: g.world, p: g.player }
}
const worn = (b) => (b.maxArmor - b.armor) + (1 - b.bar)
const flyAll = (g, secs, pin) => {
  const b = g.world.boss, at = { x: b.x, y: b.y }
  for (let i = 0; i < secs / DT; i++) {
    g.world._lastDt = DT
    g.world.update(DT)
    for (const f of (g.world.bossChips || []).splice(0)) {
      b.hitFlash = 0
      // the engine's own path
      const { bossTakeHit } = pin
      bossTakeHit(g.world, null, null, g.player, f, T.bossRefundOther)
    }
    b.x = at.x; b.y = at.y
  }
}

describe('attack balance against bosses', () => {
  it('one Boomer Coil throw bites at most twice (out and back), however long it overlaps the boss', async () => {
    const enemies = await import('@/game/volt/enemies.js')
    const { g, b, w, p } = arena()
    g.prism_state.unlockedCount = 14
    g.arsenal.current = 'coil'
    p.reset(b.x - 60, b.y + 40, 1); p.volt = 100
    g.arsenal.update(DT, true, { player: p, world: w })
    expect(w.projectiles.filter((q) => q.kind === 'coil')).toHaveLength(1)
    flyAll(g, 2.5, enemies)
    expect(worn(b)).toBeLessThanOrEqual(T.coilChip * 2 + 1e-6)
  })
  it('only one coil is in the air at a time', () => {
    const { g, w, p } = arena()
    g.arsenal.current = 'coil'
    for (let i = 0; i < 120; i++) g.arsenal.update(DT, true, { player: p, world: w })
    expect(w.projectiles.filter((q) => q.kind === 'coil')).toHaveLength(1)
  })
  it('no attack but the shot pays back more energy than it costs', () => {
    const attacks = {
      tapShot: { bite: 0.02, cost: T.costBeamTap, refund: T.bossRefundShot },
      burstTap: { bite: T.radialBossTap, cost: T.costRadialTap, refund: T.bossRefundOther },
      burstFull: { bite: T.radialBossMax, cost: T.costRadialMax, refund: T.bossRefundOther },
      mortar: { bite: T.mortarChip, cost: T.mortarCost, refund: T.bossRefundOther },
      feather: { bite: T.featherChip * 3, cost: T.featherCost, refund: T.bossRefundOther },
      coil: { bite: T.coilChip * 2, cost: T.coilCost * (1 - T.coilCatchRefund), refund: T.bossRefundOther }
    }
    for (const [name, a] of Object.entries(attacks)) expect(a.bite * a.refund, name).toBeLessThanOrEqual(a.cost + 0.5)
  })
  it('a full charge stays the biggest single hit by far', () => {
    for (const bite of [T.radialBossMax, T.mortarChip, T.featherChip * 3, T.coilChip * 2]) expect(bite).toBeLessThanOrEqual(0.4)
  })
  it('the burst reaches about a screen, never across the stage', () => {
    expect(radialReach(0)).toBe(T.radialTapRadius)
    expect(radialReach(T.radialMaxHold)).toBe(T.radialMaxRadius)
    expect(radialReach(99)).toBeLessThanOrEqual(800)
  })
})
