// @ts-nocheck
// The roadmap's level rules (section 2) as a lint over every stage:
//   • no damage source within ~3 s of spawn (no enemy / armed trap close by),
//   • capsules are rewards, not a carpet (a budget per stage),
//   • every stage ends at an extraction gate or a boss.
// Stages not yet rebuilt are listed in PENDING with what they break, so the
// rebuild queue is measured rather than remembered; a rebuilt stage must pass.
import { describe, expect, it } from 'vitest'
import { LEVELS } from '@/game/volt/levels.js'

const SAFE_RADIUS = 3 * 360 * 0.5 // ~half the distance a 3 s run covers: nothing hostile inside it
const CAPSULE_BUDGET = 10          // placed capsules per non-boss stage (caches of a twist/test count)

export const lint = (lv) => {
  const out = []
  const sx = lv.spawn.x, sy = lv.spawn.y
  for (const e of lv.enemies || []) {
    if (e.onRail) continue // (a walker on a storm cable: any touch of the ball knocks it off and costs nothing — game.js; it is no threat)
    const ex = e.x1 != null ? Math.min(Math.abs(e.x1 - sx), Math.abs(e.x2 - sx), Math.abs(e.x - sx)) : Math.abs(e.x - sx)
    if (ex < SAFE_RADIUS && Math.abs(e.y - sy) < 300) out.push(`enemy ${e.type} ${Math.round(ex)} from spawn`)
  }
  for (const t of lv.traps || []) if (Math.abs(t.x - sx) < SAFE_RADIUS && Math.abs(t.y - sy) < 300) out.push(`trap ${Math.round(Math.abs(t.x - sx))} from spawn`)
  const climb = (lv.towers || []).reduce((a, t) => a + t.lip, 0) // a tower is travel too
  // a longer stage earns more (one per ~400 units). The three stages before the Gunner (gentle, firstHour.js) earn one per ~200:
  // there a capsule is a signpost too — a trail along a double jump's arc, along a cable, into a pit that is safe to fall in
  const budget = Math.max(CAPSULE_BUDGET, Math.round(lv.w / (lv.gentle ? 200 : 400))) + Math.round(climb / 400)
  if (!lv.boss && (lv.capsules || []).length > budget) out.push(`${lv.capsules.length} capsules (budget ${budget})`)
  if (!lv.boss && !lv.exit) out.push('no extraction gate')
  // no pickup may sit inside a wall or a slab (a capsule half-buried in a pillar reads as a bug)
  const sol = [...(lv.platforms || []), ...(lv.blockers || []), ...(lv.breakables || [])]
  const items = [...(lv.capsules || []).map((c) => ({ ...c, k: 'capsule', w: c.big ? 30 : 22, h: c.big ? 30 : 22 })), ...(lv.tanks || []).map((t) => ({ ...t, k: 'tank', w: 26, h: 34 }))]
  for (const it of items) {
    const b = { x: it.x - it.w / 2, y: it.y - it.h / 2, w: it.w, h: it.h }
    for (const s of sol) if (b.x < s.x + s.w && b.x + b.w > s.x && b.y < s.y + s.h && b.y + b.h > s.y) out.push(`${it.k} at ${it.x},${it.y} overlaps a solid at ${s.x},${s.y}`)
  }
  return out
}

/** Stages still in the old prototype form, with their known breaks (the rebuild queue). */
export const PENDING = new Set<number>([])

describe('level rules', () => {
  for (const lv of LEVELS) {
    const issues = lint(lv)
    if (PENDING.has(lv.id)) {
      it.skip(`stage ${lv.id} ${lv.name} (rebuild pending): ${issues.join('; ') || 'clean'}`, () => {})
    } else {
      it(`stage ${lv.id} ${lv.name} follows the level rules`, () => { expect(issues).toEqual([]) })
    }
  }
})

describe('OVERPOWERED is taught on stage 4, not before', () => {
  it('the stages before Threshold refuel to 100 % and no further', async () => {
    const { makeGame } = await import('./bossBot')
    for (const lvl of [0, 1, 2, 3]) { // (the gentle three and the Gunner)
      const g = makeGame(lvl); g.introT = 0; g.world.enemies = []
      g.player.volt = 95
      const c = g.world.capsules.find((q) => q.big) || g.world.capsules[0]
      g.player.x = c.x - g.player.w / 2; g.player.y = c.y - g.player.h / 2; g.player.vx = g.player.vy = 0
      g._step(1 / 120)
      expect(g.player.volt, `stage ${lvl + 1}`).toBeLessThanOrEqual(100)
      expect(g.player.over).toBe(false)
    }
  })
  it('Threshold\'s overcharge cache, before its guardian, tips the ball OVERPOWERED (the rest of the stage stops at 100 %)', async () => {
    const { makeGame } = await import('./bossBot')
    const g = makeGame(4); g.introT = 0; g.world.enemies = []; g.tut?.retire?.()
    const cache = g.world.capsules.filter((c) => c.over)
    expect(cache.length).toBeGreaterThanOrEqual(3)
    g.player.reset(cache[0].x - 80, cache[0].y + 40 - 42, 1); g.player.volt = 75
    let over = false
    for (let t = 0; t < 2; t += 1 / 120) { g.uiMove = 1; g._step(1 / 120); over ||= g.player.over }
    expect(over).toBe(true)
  })
})
