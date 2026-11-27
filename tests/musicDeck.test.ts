import { describe, expect, it } from 'vitest'
import { CROSSFADE_S, LOOPS_PER_TRACK, fadeCurves, nextIndex, secondsUntilFade } from '../src/use/musicDeck'

describe('atmospheric playlist maths', () => {
  it('cycles through the tracks and wraps around', () => {
    expect(nextIndex(0, 3)).toBe(1)
    expect(nextIndex(2, 3)).toBe(0)
  })

  it('starts the cross-fade one fade-length before the last loop ends, never earlier than a quarter second', () => {
    expect(secondsUntilFade(60, 0)).toBe(60 * LOOPS_PER_TRACK - CROSSFADE_S)
    expect(secondsUntilFade(60, 100)).toBe(60 * LOOPS_PER_TRACK - CROSSFADE_S - 100)
    expect(secondsUntilFade(60, 119)).toBe(0.25)
  })

  it('uses equal-power fade curves: the two gains always carry the same energy', () => {
    const { out, inn } = fadeCurves(64)
    expect(out[0]).toBeCloseTo(1, 6); expect(inn[0]).toBeCloseTo(0, 6)
    expect(out[63]).toBeCloseTo(0, 6); expect(inn[63]).toBeCloseTo(1, 6)
    for (let i = 0; i < 64; i++) expect(out[i]! ** 2 + inn[i]! ** 2).toBeCloseTo(1, 6)
  })
})

describe('the first track of a first-time player', () => {
  it('is always atmos-crossing, then the rule is spent', async () => {
    const { firstTrackIndex, markFirstMusicDone, isFirstTimeListener } = await import('../src/use/musicDeck')
    const { ATMOS_URLS, FIRST_ATMOS_URL } = await import('../src/use/atmosTracks')
    expect(ATMOS_URLS.indexOf(FIRST_ATMOS_URL)).toBeGreaterThanOrEqual(0)
    expect(FIRST_ATMOS_URL).toContain('atmos-crossing')
    expect(isFirstTimeListener()).toBe(true)
    expect(firstTrackIndex()).toBe(ATMOS_URLS.indexOf(FIRST_ATMOS_URL))
    markFirstMusicDone()
    expect(isFirstTimeListener()).toBe(false)
    expect(firstTrackIndex()).toBeNull()
  })

  it('the engine opens on the picked track however its random start fell', async () => {
    const { PlaylistEngine } = await import('../src/use/musicDeck')
    for (let n = 0; n < 20; n++) {
      const e = new PlaylistEngine(['a', 'b', 'c'], { first: () => 1 })
      try { e.load() } catch { /* no audio in the test environment */ }
      expect(e.debug().index).toBe(1)
    }
    const r = new PlaylistEngine(['a', 'b', 'c'], { first: () => null })
    try { r.load() } catch { /* no audio */ }
    expect(r.debug().index).toBeGreaterThanOrEqual(0)
  })
})
