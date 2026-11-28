// @ts-nocheck
// The one-time mechanic tips (tips.js): each arms where the thing is first met,
// freezes the clock, hands it back on any input or by itself, and never repeats.
import { describe, expect, it } from 'vitest'
import { makeGame } from './bossBot'
import { FIND, TIP_IDS } from '@/game/volt/tips.js'
import en from '@/i18n/locales/en'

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
    const { g, box } = tipGame(1, TIP_IDS.filter((t) => t !== 'beacon'))
    put(g, 1560, 958); step(g, 2)
    expect(g.tips.render?.id).toBe('beacon')
    expect(g.tips.timeScale).toBe(0)
    step(g, 60 * 4)
    expect(g.tips.render).toBe(null)
    expect(g.tips.timeScale).toBe(1)
    expect(box.seen).toContain('beacon')
    put(g, 1560, 958); step(g, 5)
    expect(g.tips.render).toBe(null)
  })
  it('an input after the minimum hands the clock back', () => {
    const { g } = tipGame(1)
    put(g, 1560, 958); step(g, 2)
    step(g, 45)
    g.tips.press('jump'); step(g, 1)
    expect(g.tips.timeScale).toBe(1)
  })
  const MET = [
    ['threshold', 3, 380, 718], ['surge', 3, 2560, 718], ['updraft', 3, 4800, 700], ['spring', 1, 3780, 958],
    ['crumble', 1, 4120, 958], ['switch', 7, 600, 318]
  ]
  for (const [id, lv, x, y] of MET) {
    it(`${id}: arms where it is first met`, () => {
      const { g } = tipGame(lv, TIP_IDS.filter((t) => t !== id))
      put(g, x, y); step(g, 2)
      expect(g.tips.render?.id).toBe(id)
      expect(g.tips.render.spots.length).toBeGreaterThan(0)
    })
  }
  it('relay and finale tips wait for the name plate, then arm', () => {
    const { g } = tipGame(8, TIP_IDS.filter((t) => t !== 'relay'))
    g.introT = 1; step(g, 2)
    expect(g.tips.render).toBe(null)
    g.introT = 0; g.tips.wait = 0; step(g, 2)
    expect(g.tips.render?.id).toBe('relay')
  })
  it('the weapon tip stays as a pointer until the weapon is switched', () => {
    const { g } = tipGame(3, TIP_IDS.filter((t) => t !== 'weapon'))
    g.prism_state.unlockedCount = 4
    g.time = 1; put(g, 120, 718); step(g, 2)
    expect(g.tips.render?.id).toBe('weapon')
    step(g, 60 * 4)
    expect(g.tips.render?.frozen).toBe(false)
    g.cycleWeapon(); step(g, 2)
    expect(g.tips.render).toBe(null)
  })
  it('skip retires every tip', () => {
    const { g, box } = tipGame(1)
    put(g, 1560, 958); step(g, 2)
    g.tips.retire()
    expect(g.tips.timeScale).toBe(1)
    expect(box.seen.length).toBe(TIP_IDS.length)
  })
})
