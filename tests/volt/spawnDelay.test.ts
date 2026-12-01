// @ts-nocheck
// The hero's first arrival waits 2 s after the loader has gone (Game.beginSpawn): the stage stands frozen and empty, then the lightning lands.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeGame } from './bossBot'

afterEach(() => { vi.useRealTimers() })
describe('the first arrival', () => {
  it('holds the world and hides the hero for 2 s, then lands the lightning', () => {
    vi.useFakeTimers()
    const g = makeGame(0)
    let arrivals = 0
    g.juice.arrive = () => { arrivals++ }
    g.beginSpawn(2000)
    expect(g.heroHidden).toBe(true)
    expect(g.held).toBe('sim')
    expect(g._rs().heroHidden).toBe(true)
    vi.advanceTimersByTime(1990)
    expect(g.heroHidden).toBe(true)
    expect(arrivals).toBe(0)
    vi.advanceTimersByTime(20)
    expect(g.heroHidden).toBe(false)
    expect(g.held).toBeNull()
    expect(arrivals).toBe(1)
  })
  it('does not release a stage that is loading its art (held stays)', () => {
    vi.useFakeTimers()
    const g = makeGame(0)
    g.beginSpawn(2000)
    g.held = 'all'
    vi.advanceTimersByTime(2100)
    expect(g.held).toBe('all')
    expect(g.heroHidden).toBe(false)
  })
})
