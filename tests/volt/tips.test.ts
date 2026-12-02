// @ts-nocheck
// The one-time mechanic tips (tips.js): each arms where the thing is first met,
// freezes the clock, hands it back on any input or by itself, and never repeats.
import { describe, expect, it } from 'vitest'
import { makeGame } from './bossBot'
import { FIND, TIP_IDS } from '@/game/volt/tips.js'
import en from '@/i18n/locales/en'
import { LEVELS } from '@/game/volt/levels.js'
import { TOWER_W } from '@/game/volt/towers.js'

/** A spot given in the stage's authored numbers, moved past the tower cut and the robot passage where there are any. */
const past = (lv, x) => {
  // every cut (tower or passage) has its FINAL x; its authored x is that minus the widths of the cuts that lie before it
  const cuts = [...(LEVELS[lv].towers || []).map((t) => ({ x: t.x, w: TOWER_W, slack: 120 })), ...(LEVELS[lv].passages || []).map((p) => ({ x: p.x, w: p.w, slack: 0 }))]
  for (const c of cuts) c.at = c.x - cuts.filter((o) => o !== c && o.x < c.x).reduce((a, o) => a + o.w, 0)
  let y = x
  for (const c of cuts.sort((a, b) => a.at - b.at)) if (y >= c.at - c.slack) y += c.w
  return y
}

const tipGame = (level, seen = []) => {
  const box = { seen }
  const g = makeGame(level, 1, undefined, { tips: { load: () => box.seen, save: (r) => { box.seen = r } } })
  g.introT = 0; g.world.enemies = g.world.enemies.filter((e) => e.type === 'relay')
  return { g, box }
}
const step = (g, n = 1) => { for (let i = 0; i < n; i++) { g.tips.frame(1 / 60); if (g.tips.timeScale > 0) g._step(1 / 120) } }
const put = (g, x, y) => { g.player.reset(x, y, 1); g.player.onGround = true; g.tips.wait = 0 }

describe('mechanic tips', () => {
  it('every tip has a finder and a caption', () => {
    for (const id of TIP_IDS) {
      expect(typeof FIND[id], id).toBe('function')
      expect(typeof en.volt.tip[id], id).toBe('string')
    }
  })
  it('a host without a tip store never shows one', () => {
    const g = makeGame(0)
    g.player.reset(2000, 678, 1); step(g, 5)
    expect(g.tips.render).toBe(null)
  })
  it('the beacon tip: freezes at the first beacon, releases by itself, never repeats', () => {
    const { g, box } = tipGame(3, TIP_IDS.filter((t) => t !== 'beacon'))
    put(g, 1560, 958); step(g, 2)
    expect(g.tips.render?.id).toBe('beacon')
    expect(g.tips.timeScale).toBe(0)
    step(g, 60 * 13)
    expect(g.tips.render).toBe(null)
    expect(g.tips.timeScale).toBe(1)
    expect(box.seen).toContain('beacon')
    put(g, 1560, 958); step(g, 5)
    expect(g.tips.render).toBe(null)
  })
  it('an input after the countdown hands the clock back, one before it does not', () => {
    const { g } = tipGame(3)
    put(g, 1560, 958); step(g, 2)
    step(g, 45)
    g.tips.press('jump'); step(g, 1)
    expect(g.tips.timeScale).toBe(0) // 0.75 s in: the 1.5-second countdown is still running
    expect(g.tips.render.cd).toBeGreaterThan(0.5)
    step(g, 60 * 3)
    expect(g.tips.render.cd).toBe(0)
    g.tips.press('jump'); step(g, 1)
    expect(g.tips.timeScale).toBe(1)
  })
  it('three clicks in a row dismiss a tip during its countdown; two, or slow ones, do not', () => {
    const { g } = tipGame(3)
    put(g, 1560, 958); step(g, 2)
    g.tips.click(); step(g, 3); g.tips.click(); step(g, 3)
    expect(g.tips.timeScale).toBe(0) // two are not enough
    step(g, 45); g.tips.click(); step(g, 1) // 0.75 s later: the run starts again
    expect(g.tips.timeScale).toBe(0)
    g.tips.click(); g.tips.click(); step(g, 1)
    expect(g.tips.timeScale).toBe(1)
  })
  const MET = [
    ['threshold', 5, 380, 718], ['surge', 5, 2560, 718], ['updraft', 5, 4800, 700], ['spring', 3, 3780, 958],
    ['crumble', 3, 4120, 958], ['switch', 10, 600, 318], ['phase', 7, 480, 998], ['burst', 3, 1640, 958]
  ]
  for (const [id, lv, x, y] of MET) {
    it(`${id}: arms where it is first met`, () => {
      const { g } = tipGame(lv, TIP_IDS.filter((t) => t !== id))
      put(g, past(lv, x), y); step(g, 2)
      expect(g.tips.render?.id).toBe(id)
      expect(g.tips.render.spots.length).toBeGreaterThan(0)
    })
  }
  it('the robot tips: hop in beside the empty suit, then the fist once aboard', () => {
    const { g } = tipGame(2, TIP_IDS.filter((t) => t !== 'mech' && t !== 'punch')) // the robot's yard: the generator yard since the split
    const m = g.world.mechs[0]
    put(g, m.x - 160, m.y + m.h - 42); step(g, 2)
    expect(g.tips.render?.id).toBe('mech')
    step(g, 60 * 13)
    put(g, m.x + 20, m.y + m.h - 42); g.tips.wait = 0
    for (let i = 0; i < 90 && !g.tips.render; i++) step(g, 1)
    expect(g.player.ride).toBe(m)
    expect(g.tips.render?.id).toBe('punch')
    expect(g.tips.render.coach).toBe('beam')
  })
  it('there is no relay tip any more: bosses have health bars, not shields', () => { expect(TIP_IDS).not.toContain('relay') })
  it('the weapon tip stays as a pointer until the weapon is switched', () => {
    const { g } = tipGame(5, TIP_IDS.filter((t) => t !== 'weapon'))
    g.prism_state.unlockedCount = 6
    g.time = 1; put(g, 120, 718); step(g, 2)
    expect(g.tips.render?.id).toBe('weapon')
    step(g, 60 * 13)
    expect(g.tips.render?.frozen).toBe(false)
    g.cycleWeapon(); step(g, 2)
    expect(g.tips.render).toBe(null)
  })
  it('the gate tip: a sealed gate points at its guardian', () => {
    const box = { seen: TIP_IDS.filter((t) => t !== 'guardian') }
    const g = makeGame(0, 1, undefined, { tips: { load: () => box.seen, save: (r) => { box.seen = r } } })
    g.introT = 0
    const gd = g.world.enemies.find((e) => e.guardian)
    expect(gd).toBeTruthy()
    expect(g.world.exitLocked).toBe(true)
    put(g, g.world.exit.x - 250, 678); step(g, 2)
    expect(g.tips.render?.id).toBe('guardian')
    gd.alive = false
    expect(g.world.exitLocked).toBe(false)
  })
  it('skip retires every tip', () => {
    const { g, box } = tipGame(3)
    put(g, 1560, 958); step(g, 2)
    g.tips.retire()
    expect(g.tips.timeScale).toBe(1)
    expect(box.seen.length).toBe(TIP_IDS.length)
  })
})
