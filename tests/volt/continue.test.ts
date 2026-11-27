// @ts-nocheck
// The rewarded continue (roadmap Phase 3): offered on the SECOND death of a
// normal stage, only while an ad is ready, once per run, never in a boss arena.
import { describe, expect, it } from 'vitest'
import { makeGame } from './bossBot'

const kill = (g) => { g.player.alive = false; g._die() }

describe('rewarded continue', () => {
  it('second death with an ad ready freezes on a choice; continue = checkpoint at full Volt', () => {
    const g = makeGame(0, 1, undefined, { canContinue: () => true })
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
    const g = makeGame(0, 1, undefined, { canContinue: () => true })
    kill(g); kill(g)
    expect(g.phase).toBe('down')
    g.restartRun()
    expect(g.phase).toBe('playing'); expect(g.cpUsed).toBe(false)
    expect(g.player.x).toBe(g.world.spawn.x)
  })
  it('no ad ready: the second death restarts at once', () => {
    const g = makeGame(0, 1, undefined, { canContinue: () => false })
    kill(g); kill(g)
    expect(g.phase).toBe('playing'); expect(g.cpUsed).toBe(false)
  })
  it('a boss arena never offers it', () => {
    const g = makeGame(2, 1, undefined, { canContinue: () => true })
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
    expect(hintAfterTwoDeaths(2)).toBe('volt.hint.boss')
    expect(hintAfterTwoDeaths(5)).toBe('volt.hint.boss')
  })
  it('Warden, while shielded: the relays first', () => { expect(hintAfterTwoDeaths(8)).toBe('volt.hint.relays') })
  it('Overlord: it comes to your height', () => { expect(hintAfterTwoDeaths(11)).toBe('volt.hint.finale') })
})
