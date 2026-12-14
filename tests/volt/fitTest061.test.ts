// @ts-nocheck
// What the 0.6.1 Player Fit Test asked for (P4D, 592 desktop loads, read 3 Dec 2026; reports/p4d-events-0.6.1/report.html):
// cheaper actions on the first stages, a stage 1 that never takes a life, no result card between stages 1–3, slower turrets at
// the two death peaks, refills and a beacon where the lives ran out, a reward for Spark's first press.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeGame } from './bossBot'
import { TUNING, actionCostMul } from '@/game/volt/tuning.js'
import { SEAMLESS_UNTIL } from '@/game/volt/game.js'
import { LEVELS } from '@/game/volt/levels.js'
import { updateEnemies } from '@/game/volt/enemies.js'

const DT = 1 / 120

describe('every action costs less on the first stages (owner: −30 % on 1–3, −15 % on 4)', () => {
  it('the multiplier by place in play order', () => {
    expect([1, 2, 3, 4, 5, 9].map(actionCostMul)).toEqual([0.7, 0.7, 0.7, 0.85, 1, 1])
    for (const [i, mul] of [[0, 0.7], [1, 0.7], [2, 0.7], [3, 0.85], [4, 1]]) {
      const g = makeGame(i)
      expect(g.player.costMul, `stage ${i + 1}`).toBe(mul)
      expect(g.player.price(TUNING.costBeamMax)).toBeCloseTo(TUNING.costBeamMax * mul, 6)
    }
  })
  it('a dash on stage 1 spends 70 % of its price, and a respawn keeps the stage price', () => {
    const g = makeGame(0)
    const p = g.player
    p.volt = 50; p.onGround = true; p.dashCd = 0; p.tryDash(); p.update(DT, { moveDir: 0 }, g.world)
    expect(50 - p.volt).toBeCloseTo(TUNING.costDash * 0.7, 6)
    p.reset(p.x, p.y, 1)
    expect(p.costMul).toBe(0.7)
  })
  it('the charged shot and the discharge are priced the same way (the cost preview too)', () => {
    const g = makeGame(0)
    g.skills.radialActive = true; g.skills.radialCharge = TUNING.radialMaxHold
    expect(g.skills.previewCost(g.player).amount).toBeCloseTo(TUNING.costRadialMax * 0.7, 4)
    const g5 = makeGame(4)
    g5.skills.radialActive = true; g5.skills.radialCharge = TUNING.radialMaxHold
    expect(g5.skills.previewCost(g5.player).amount).toBeCloseTo(TUNING.costRadialMax, 4)
  })
})

describe('stage 1 never takes a life: the tanks first, then the ball revives where it stands', () => {
  const flatline = (g) => { g.player.volt = -TUNING.voltMax; g.player.debtTimer = 0; g._step(DT) }
  it('with a tank carried, the tank saves it', () => {
    const ev = []
    const g = makeGame(0, 1, undefined, { analytics: (c, w, a) => ev.push(`${c}/${w}/${a}`) })
    g.prism_state.tanks = 1
    flatline(g)
    expect(g.player.alive).toBe(true)
    expect(g.prism_state.tanks).toBe(0)
    expect(g.player.volt).toBe(TUNING.voltMax)
    expect(ev).toContain('tank/S01/auto')
  })
  it('with none, it revives on the spot: no death, no walk back', () => {
    const ev = []
    const g = makeGame(0, 1, undefined, { analytics: (c, w, a) => ev.push(`${c}/${w}/${a}`) })
    g.prism_state.tanks = 0
    g.player.x = 900; const x = g.player.x
    flatline(g)
    expect(g.player.alive).toBe(true)
    expect(Math.abs(g.player.x - x)).toBeLessThan(4)
    expect(g.player.volt).toBe(TUNING.gentleVolt)
    expect(ev.some((e) => e.startsWith('revive/S01/'))).toBe(true)
    expect(ev.some((e) => e.startsWith('death/'))).toBe(false)
  })
  it('from stage 2 on, an empty bar still ends the life', () => {
    const g = makeGame(1)
    g.prism_state.tanks = 0
    const die = vi.spyOn(g, '_die')
    flatline(g)
    expect(die).toHaveBeenCalled()
  })
})

describe('no result card between stages 1–3 (0.6.1: 19 % of the players who cleared Spark quit on its card)', () => {
  const win = (i) => {
    const g = makeGame(i)
    g.ui.stageClear = vi.fn(); g.ui.showResult = vi.fn()
    g._win(!!g.world.boss)
    return g.ui
  }
  it(`stages 1–${SEAMLESS_UNTIL} hand over; stage 4 and every boss get the card`, () => {
    for (let i = 0; i < SEAMLESS_UNTIL; i++) {
      const ui = win(i)
      expect(ui.stageClear, `stage ${i + 1}`).toHaveBeenCalledTimes(1)
      expect(ui.showResult).not.toHaveBeenCalled()
      expect(ui.stageClear.mock.calls[0][0]).toMatchObject({ level: i, hasNext: true, boss: false })
    }
    expect(win(SEAMLESS_UNTIL).showResult).toHaveBeenCalledTimes(1)
    const boss = LEVELS.findIndex((l) => l.boss)
    expect(win(boss).showResult).toHaveBeenCalledTimes(1)
  })
})

describe('the host hands over by itself', () => {
  afterEach(() => { vi.useRealTimers(); vi.doUnmock('@/use/useBreakInterstitial'); vi.resetModules() })
  it('records the clear, shows the banner, then loads the next stage (a due interstitial first); a stage select cancels it', async () => {
    vi.resetModules()
    const ad = vi.fn(async () => {})
    vi.doMock('@/use/useBreakInterstitial', () => ({ playResultInterstitial: ad }))
    vi.useFakeTimers()
    const host = await import('@/game/volt/host')
    const loadLevel = vi.fn()
    host.voltGame.value = { loadLevel }
    const ui = host.createUiBridge()
    ui.stageClear({ boss: false, level: 0, hasNext: true, time: 40, volt: 80, hits: 1 })
    expect(host.screens.clear).toEqual({ level: 0, next: 1 })
    await vi.advanceTimersByTimeAsync(host.STAGE_CLEAR_HOLD_MS + 10)
    expect(ad).toHaveBeenCalledTimes(1)
    expect(loadLevel).toHaveBeenCalledWith(1)
    // (0.9.0, report action 2: the strip rides over the new stage's first seconds, then goes by itself)
    expect(host.screens.clear).toEqual({ level: 0, next: 1 })
    await vi.advanceTimersByTimeAsync(host.CLEAR_STRIP_MS + 10)
    expect(host.screens.clear).toBeNull()
    // the player opened the stage select meanwhile (any loadLevel hides the message): no hand-over
    loadLevel.mockClear()
    ui.stageClear({ boss: false, level: 1, hasNext: true, time: 40, volt: 80, hits: 1 })
    ui.hideMessage()
    await vi.advanceTimersByTimeAsync(host.STAGE_CLEAR_HOLD_MS + 10)
    expect(loadLevel).not.toHaveBeenCalled()
    host.voltGame.value = null
  })
  // bot playtest, 12 Dec 2026: the first boss's armor lesson ran behind "Stage clear" and the boss's own name plate
  it("the strip does not ride on over a boss's arena: its name plate, and the lesson that points at it, stand alone", async () => {
    vi.resetModules()
    vi.doMock('@/use/useBreakInterstitial', () => ({ playResultInterstitial: vi.fn(async () => {}) }))
    vi.useFakeTimers()
    const host = await import('@/game/volt/host')
    const { LEVELS } = await import('@/game/volt/levels.js')
    const boss = LEVELS.findIndex((l) => l.boss)
    expect(boss).toBe(3)
    expect([1, 2, boss].map(host.clearStripRides)).toEqual([true, true, false])
    const loadLevel = vi.fn()
    host.voltGame.value = { loadLevel }
    const ui = host.createUiBridge()
    ui.stageClear({ boss: false, level: boss - 1, hasNext: true, time: 40, volt: 80, hits: 1 })
    expect(host.screens.clear).toEqual({ level: boss - 1, next: boss }) // (the clear itself is still said)
    await vi.advanceTimersByTimeAsync(host.STAGE_CLEAR_HOLD_MS + 10)
    expect(loadLevel).toHaveBeenCalledWith(boss)
    ui.hideMessage() // (what the real loadLevel does first)
    expect(host.screens.clear).toBeNull()
    host.voltGame.value = null
  })
})

describe('the turrets before the Gunner wake slowly, and the one at the gate fires slower', () => {
  it('every turret of the first three stages waits 2 s or more before its first burst; the gate\'s turret 2.5 s, at 1.4× the pause', () => {
    const all = [0, 1, 2].flatMap((i) => makeGame(i).world.enemies.filter((e) => e.type === 'shooter'))
    expect(all.length).toBeGreaterThanOrEqual(2)
    for (const e of all) expect(e.firstDelay, `turret at ${e.x}`).toBeGreaterThanOrEqual(2)
    const gate = all.find((e) => e.guardian)
    expect(gate.firstDelay).toBe(2.5); expect(gate.fireMul).toBe(1.4)
  })
  it('no burst before firstDelay once the hero comes in range', () => {
    const g = makeGame(2)
    const e = g.world.enemies.find((q) => q.type === 'shooter' && q.guardian)
    g.world.enemies = [e]
    g.player.x = e.x - 300; g.player.y = e.y
    e.shootT = 0.01
    let t = 0
    for (; t < 4 && !(e.burst > 0); t += DT) updateEnemies(g.world, DT, g.player)
    expect(t).toBeGreaterThan(2.4)
  })
})

describe('the stages around the death peaks', () => {
  it('Spark pays at once: three capsules within 250 units of the spawn (since the 0.10.3 report on the cable the arrival rides: no press needed)', () => {
    const g = makeGame(0)
    expect(g.world.capsules.filter((c) => !c.bside && c.x > g.world.spawn.x && c.x < g.world.spawn.x + 250).length).toBeGreaterThanOrEqual(3)
  })
  it('Generator Yard has a beacon after its nest and one behind the yard door; no shield stands anywhere before the Gunner', () => {
    const g = makeGame(2)
    const door = g.world.switches.find((q) => q.burst && q.door === 'yard')
    expect(g.world.grids.some((q) => q.x < door.x && q.x > door.x - 2100)).toBe(true)
    expect(g.world.grids.some((q) => q.x > door.x && q.x < door.x + 400)).toBe(true)
    for (const i of [0, 1, 2]) expect(makeGame(i).world.enemies.some((e) => e.type === 'shielded' || e.shield), LEVELS[i].name).toBe(false)
  })
})
