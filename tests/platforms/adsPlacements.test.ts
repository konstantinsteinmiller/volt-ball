// The rewarded and interstitial placements of Volt Ball, pinned:
//   • the two hidden tap chords: 20 taps in 20 s on the LIFE STONE badge = an interstitial, on the FAITH badge = a rewarded video
//   • CrazyGames BASIC LAUNCH never emits a gameplayStop; the full release does
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'

const mockProvider = {
  name: 'mock',
  isReady: ref(true),
  isRewardedReady: ref(true),
  isInterstitialReady: ref(true),
  isAdsBlocked: ref(false),
  init: vi.fn(async () => {}),
  showRewardedAd: vi.fn(async () => true),
  showMidgameAd: vi.fn(async () => {})
}
let providerName = 'mock'
vi.mock('@/platforms/resolveAdProvider', () => ({ resolveAdProvider: () => ({ ...mockProvider, name: providerName }) }))
vi.mock('@/use/useAssets', () => ({ suspendAllAudio: vi.fn(), resumeAllAudio: vi.fn(), killOneShotSfx: vi.fn() }))
vi.mock('@/use/useSound', () => ({
  useMusic: () => ({ forceStopMusic: vi.fn(), resumeMusicAfterAd: vi.fn() }),
  forceStopMusic: vi.fn(),
  resumeMusicAfterAd: vi.fn()
}))

const TAP_SPACING_MS = 120

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))
  window.localStorage.clear()
  mockProvider.showRewardedAd.mockClear()
  mockProvider.showMidgameAd.mockClear()
  mockProvider.isRewardedReady.value = true
  mockProvider.isInterstitialReady.value = true
  mockProvider.showRewardedAd.mockImplementation(async () => true)
  providerName = 'mock'
})
afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

describe('the hidden tap chords', () => {
  const loadChord = async () => {
    vi.resetModules()
    vi.stubEnv('VITE_APP_CRAZY_WEB', '')
    const chord = await import('@/use/useAdDebugChord')
    chord.resetAdDebugChord()
    return chord
  }
  const tap = (chord: typeof import('@/use/useAdDebugChord'), kind: 'interstitial' | 'rewarded', n: number): void => {
    for (let i = 0; i < n; i++) {
      chord.registerAdChordTap(kind)
      vi.advanceTimersByTime(TAP_SPACING_MS)
    }
  }

  it('the window is 20 seconds and the threshold 20 taps', async () => {
    const chord = await loadChord()
    expect(chord.AD_CHORD_WINDOW_MS).toBe(20_000)
    expect(chord.AD_CHORD_TAP_THRESHOLD).toBe(20)
  })

  it('20 taps on the life stone badge play an interstitial and no rewarded video', async () => {
    const chord = await loadChord()
    tap(chord, 'interstitial', 19)
    expect(mockProvider.showMidgameAd).not.toHaveBeenCalled()
    tap(chord, 'interstitial', 1)
    await vi.advanceTimersByTimeAsync(400)
    expect(mockProvider.showMidgameAd).toHaveBeenCalledTimes(1)
    expect(mockProvider.showRewardedAd).not.toHaveBeenCalled()
  })

  it('20 taps on the faith badge play a rewarded video and pay the registered reward', async () => {
    const chord = await loadChord()
    const reward = vi.fn()
    chord.setAdChordRewardHook(reward)
    tap(chord, 'rewarded', 19)
    expect(mockProvider.showRewardedAd).not.toHaveBeenCalled()
    tap(chord, 'rewarded', 1)
    await vi.advanceTimersByTimeAsync(400)
    expect(mockProvider.showRewardedAd).toHaveBeenCalledTimes(1)
    expect(mockProvider.showMidgameAd).not.toHaveBeenCalled()
    expect(reward).toHaveBeenCalledTimes(1)
  })

  it('a rewarded video that was not completed pays nothing', async () => {
    const chord = await loadChord()
    const reward = vi.fn()
    chord.setAdChordRewardHook(reward)
    mockProvider.showRewardedAd.mockImplementation(async () => false)
    tap(chord, 'rewarded', 20)
    await vi.advanceTimersByTimeAsync(400)
    expect(mockProvider.showRewardedAd).toHaveBeenCalledTimes(1)
    expect(reward).not.toHaveBeenCalled()
  })

  it('the two badges count separately', async () => {
    const chord = await loadChord()
    tap(chord, 'interstitial', 12)
    tap(chord, 'rewarded', 12)
    expect(chord.adChordTapCounts.interstitial.value).toBe(12)
    expect(chord.adChordTapCounts.rewarded.value).toBe(12)
    expect(mockProvider.showMidgameAd).not.toHaveBeenCalled()
    expect(mockProvider.showRewardedAd).not.toHaveBeenCalled()
  })

  it('taps older than 20 seconds do not count', async () => {
    const chord = await loadChord()
    tap(chord, 'rewarded', 10)
    vi.advanceTimersByTime(21_000)
    tap(chord, 'rewarded', 10)
    await vi.advanceTimersByTimeAsync(400)
    expect(mockProvider.showRewardedAd).not.toHaveBeenCalled()
    expect(chord.adChordTapCounts.rewarded.value).toBe(10)
  })
})

describe('CrazyGames gameplay events', () => {
  const makeSdk = () => {
    const calls: string[] = []
    return {
      calls,
      sdk: {
        environment: 'local',
        init: vi.fn(async () => {}),
        game: { gameplayStart: vi.fn(() => calls.push('start')), gameplayStop: vi.fn(() => calls.push('stop')) },
        user: {},
        ad: { requestAd: vi.fn() }
      }
    }
  }
  const load = async (full: boolean, sdk: unknown) => {
    vi.resetModules()
    vi.unstubAllEnvs()
    vi.stubEnv('VITE_APP_CRAZY_WEB', 'true')
    vi.stubEnv('VITE_APP_CRAZY_GAMES_FULL_RELEASE', full ? 'true' : 'false')
    ;(window as unknown as Record<string, unknown>).CrazyGames = { SDK: sdk }
    const cg = await import('@/use/useCrazyGames')
    await cg.initCrazyGames()
    return cg
  }

  it('the basic launch says gameplayStart and never gameplayStop', async () => {
    const { sdk, calls } = makeSdk()
    const cg = await load(false, sdk)
    cg.startGameplay()
    cg.stopGameplay()
    cg.startGameplay()
    cg.stopGameplay()
    expect(calls).toEqual(['start'])
    expect(sdk.game.gameplayStop).not.toHaveBeenCalled()
  })

  it('the full release brackets play with start and stop', async () => {
    const { sdk, calls } = makeSdk()
    const cg = await load(true, sdk)
    cg.startGameplay()
    cg.stopGameplay()
    cg.startGameplay()
    expect(calls).toEqual(['start', 'stop', 'start'])
  })
})
