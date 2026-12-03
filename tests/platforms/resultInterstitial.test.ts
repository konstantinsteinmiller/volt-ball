// The result-screen interstitial (Volt Ball's one trigger): it plays AFTER the player has read the result and chosen where to go,
// only when the cadence clock says one is owed, resolves when the ad is closed, and never on CrazyGames.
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
  // Resolves on the NEXT macrotask, the way a real interstitial resolves on
  // its close edge — so a test can observe the in-flight state.
  showMidgameAd: vi.fn(() => new Promise<void>((resolve) => setTimeout(resolve, 50)))
}

vi.mock('@/platforms/resolveAdProvider', () => ({
  resolveAdProvider: () => mockProvider
}))

// `showMidgameAd` in `useAds` hard-stops music and kills SFX; none of that is
// under test here and all of it wants a live audio graph.
vi.mock('@/use/useAssets', () => ({
  suspendAllAudio: vi.fn(),
  resumeAllAudio: vi.fn(),
  killOneShotSfx: vi.fn()
}))
vi.mock('@/use/useSound', () => ({
  useMusic: () => ({ forceStopMusic: vi.fn(), resumeMusicAfterAd: vi.fn() }),
  forceStopMusic: vi.fn(),
  resumeMusicAfterAd: vi.fn()
}))

const FIRST_GAP_S = 480 // (pre-1.0: 8 min while the Poki fit tests run; 240 again at 1.0.0)
const MIN_GAP_S = 150
const MAX_GAP_S = 180

/** Fresh module graph. `crazyBuild` picks the one platform that is excluded. */
const loadCadence = async (crazyBuild = false) => {
  vi.resetModules()
  vi.unstubAllEnvs()
  vi.stubEnv('VITE_APP_CRAZY_WEB', crazyBuild ? 'true' : '')
  mockProvider.isInterstitialReady.value = true
  mockProvider.showMidgameAd.mockClear()
  const ads = await import('@/use/useBreakInterstitial')
  ads.resetBreakInterstitial()
  return ads
}

/** Burn N seconds of "active play" the way the battle RAF does. */
const play = (
  ads: typeof import('@/use/useBreakInterstitial'),
  seconds: number
): void => {
  for (let i = 0; i < seconds * 10; i++) ads.tickBreakInterstitial(0.1)
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})


/** Let the ad's audio-drain wait and the provider's own close edge pass, then wait for the trigger's promise. */
const settle = async (p: Promise<void>): Promise<void> => {
  await vi.advanceTimersByTimeAsync(2_000)
  await p
}

describe('result-screen interstitial', () => {
  it('plays nothing (and resolves at once) before the first 480 s of active play', async () => {
    const ads = await loadCadence()
    play(ads, FIRST_GAP_S - 5)
    await settle(ads.playResultInterstitial())
    expect(mockProvider.showMidgameAd).not.toHaveBeenCalled()
  })

  it('plays one once owed and resolves only after the ad has closed', async () => {
    const ads = await loadCadence()
    play(ads, FIRST_GAP_S + 1)
    let done = false
    const p = ads.playResultInterstitial().then(() => { done = true })
    await vi.advanceTimersByTimeAsync(215)
    expect(mockProvider.showMidgameAd).toHaveBeenCalledTimes(1)
    expect(done).toBe(false)
    await vi.advanceTimersByTimeAsync(500)
    await p
    expect(done).toBe(true)
  })

  it('does not play a second one on the very next result screen', async () => {
    const ads = await loadCadence()
    play(ads, FIRST_GAP_S + 1)
    await settle(ads.playResultInterstitial())
    play(ads, 30)
    await settle(ads.playResultInterstitial())
    expect(mockProvider.showMidgameAd).toHaveBeenCalledTimes(1)
  })

  it('stays silent when no interstitial is ready (no fill) and plays at the next result once one is', async () => {
    const ads = await loadCadence()
    play(ads, FIRST_GAP_S + 1)
    mockProvider.isInterstitialReady.value = false
    await settle(ads.playResultInterstitial())
    expect(mockProvider.showMidgameAd).not.toHaveBeenCalled()
    mockProvider.isInterstitialReady.value = true
    await settle(ads.playResultInterstitial())
    expect(mockProvider.showMidgameAd).toHaveBeenCalledTimes(1)
  })

  it('never plays on the CrazyGames build', async () => {
    const ads = await loadCadence(true)
    play(ads, FIRST_GAP_S * 3)
    await settle(ads.playResultInterstitial())
    expect(mockProvider.showMidgameAd).not.toHaveBeenCalled()
  })
})
