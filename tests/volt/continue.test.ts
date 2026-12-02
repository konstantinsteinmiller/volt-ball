// @ts-nocheck
// The rewarded continue (roadmap Phase 3): offered on the SECOND death of a
// normal stage, only while an ad is ready, once per run, never in a boss arena.
import { describe, expect, it } from 'vitest'
import { makeGame } from './bossBot'

const kill = (g) => { g.player.alive = false; g._die() }

describe('rewarded continue (from stage 4 on: the three gentle first stages respawn for free and never offer it)', () => {
  it('second death with an ad ready freezes on a choice; continue = checkpoint at full Volt', () => {
    const g = makeGame(3, 1, undefined, { canContinue: () => true })
    let shown = 0; g.ui.showDown = () => { shown++ }
    g.cp = { x: 1500, y: 300 }
    kill(g) // first death: the free checkpoint respawn
    expect(g.phase).toBe('playing'); expect(g.cpUsed).toBe(true); expect(shown).toBe(0)
    g.cp = { x: 1500, y: 300 }
    kill(g)
    expect(g.phase).toBe('down'); expect(shown).toBe(1)
    g.continueRun()
    expect(g.phase).toBe('playing')
    expect(g.player.volt).toBe(100)
    expect(Math.round(g.player.x)).toBe(1500)
    // once per run: the next death restarts the stage, no second offer
    kill(g)
    expect(shown).toBe(1); expect(g.phase).toBe('playing'); expect(g.cpUsed).toBe(false); expect(g.continued).toBe(false)
  })
  it('declining restarts the stage', () => {
    const g = makeGame(3, 1, undefined, { canContinue: () => true })
    kill(g); kill(g)
    expect(g.phase).toBe('down')
    g.restartRun()
    expect(g.phase).toBe('playing'); expect(g.cpUsed).toBe(false)
    expect(g.player.x).toBe(g.world.spawn.x)
  })
  it('no ad ready: the second death restarts at once', () => {
    const g = makeGame(3, 1, undefined, { canContinue: () => false })
    kill(g); kill(g)
    expect(g.phase).toBe('playing'); expect(g.cpUsed).toBe(false)
  })
  it('a boss arena never offers it', () => {
    const g = makeGame(4, 1, undefined, { canContinue: () => true })
    g.introT = 0
    kill(g); kill(g)
    expect(g.phase).toBe('playing')
  })
})

describe('the boss hint names what works against THIS boss', () => {
  const hintAfterTwoDeaths = (level) => {
    const g = makeGame(level, 1)
    let key = null
    g.ui.showHint = (k) => { key = k }
    g.introT = 0; kill(g); g.introT = 0; kill(g)
    return key
  }
  it('Gunner and Diver: climb and charge', () => {
    expect(hintAfterTwoDeaths(4)).toBe('volt.hint.boss')
    expect(hintAfterTwoDeaths(8)).toBe('volt.hint.boss')
  })
  it('Warden: height plus a full charge, like the first two', () => { expect(hintAfterTwoDeaths(11)).toBe('volt.hint.boss') })
  it('Overlord: it comes to your height', () => { expect(hintAfterTwoDeaths(14)).toBe('volt.hint.finale') })
})

describe('a lit beacon holds: the stage never restarts before it', () => {
  const lightFirst = (g) => {
    const t = g.world.grids[0]
    g.world.enemies = []
    g.player.reset(t.x - g.player.w / 2, t.y - g.player.h, 1)
    g._step(1 / 120)
    expect(t.on).toBe(true)
    return t
  }
  it('second death goes back to the beacon, third is a quick respawn again', () => {
    const g = makeGame(12)
    const t = lightFirst(g)
    g.player.x += 600
    kill(g); expect(g.cpUsed).toBe(true)
    kill(g)
    expect(g.phase).toBe('playing'); expect(g.cpUsed).toBe(false)
    expect(g.player.cx).toBeCloseTo(t.x, 0)
    expect(g.player.volt).toBe(75)
    expect(g.world.grids[0].on).toBe(true)
  })
  it('declining the continue offer leads to the beacon too', () => {
    const g = makeGame(12, 1, undefined, { canContinue: () => true })
    let beacon = null; g.ui.showDown = (b) => { beacon = b }
    const t = lightFirst(g)
    kill(g); kill(g)
    expect(beacon).toBe(true)
    g.restartRun()
    expect(g.player.cx).toBeCloseTo(t.x, 0)
  })
})
