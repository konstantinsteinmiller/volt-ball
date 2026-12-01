// The first 2 minutes of PLAY are ad-free: no rewarded, no interstitial, whoever asks.
//  • the clock counts play (a real gesture, tab visible, game unpaused), never page age — a page that loaded long before the tester
//    started cannot run it out;
//  • the debug chords may pass { debug: true } on every portal EXCEPT Poki, where the quiet period has no bypass;
//  • the Poki SDK wrapper repeats the check right at the SDK call, so a caller that skips `useAds` cannot open a break either.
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
vi.mock('@/platforms/resolveAdProvider', () => ({ resolveAdProvider: () => mockProvider }))

type Flag = { __AD_QUIET_TEST__?: boolean }
const quietOn = (): void => { (globalThis as Flag).__AD_QUIET_TEST__ = true }

const importAds = async () => {
  vi.resetModules()
  mockProvider.showRewardedAd.mockClear()
  mockProvider.showMidgameAd.mockClear()
  const ads = await import('@/use/useAds')
  const quiet = await import('@/use/useAdQuiet')
  const pause = await import('@/use/useGamePause')
  return { ads, quiet, pause }
}

afterEach(() => {
  delete (globalThis as Flag).__AD_QUIET_TEST__
  vi.unstubAllEnvs()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('ad quiet period', () => {
  it('a tester chord opens the quiet period for a moment, and it closes again', async () => {
    quietOn()
    const { ads, quiet } = await importAds()
    expect(quiet.isAdQuiet()).toBe(true)
    quiet.grantAdQuietBypass(30_000)
    expect(quiet.isAdQuiet()).toBe(false)
    expect(await ads.showRewardedAd()).toBe(true)
    quiet.grantAdQuietBypass(-1)
    expect(quiet.isAdQuiet()).toBe(true)
  })
  it('blocks rewarded and interstitial requests and hides the reward UI', async () => {
    quietOn()
    const { ads } = await importAds()
    expect(ads.adsQuiet.value).toBe(true)
    expect(ads.isRewardedReady.value).toBe(false)
    expect(await ads.showRewardedAd()).toBe(false)
    await ads.showMidgameAd()
    expect(mockProvider.showRewardedAd).not.toHaveBeenCalled()
    expect(mockProvider.showMidgameAd).not.toHaveBeenCalled()
  })

  it('lets a debug chord through on a portal that has no recorded playtests', async () => {
    quietOn()
    const { ads } = await importAds()
    expect(await ads.showRewardedAd({ debug: true })).toBe(true)
    await ads.showMidgameAd({ debug: true })
    expect(mockProvider.showRewardedAd).toHaveBeenCalledTimes(1)
    expect(mockProvider.showMidgameAd).toHaveBeenCalledTimes(1)
  })

  it('has NO bypass on Poki: a debug chord is refused like any other caller', async () => {
    quietOn()
    vi.stubEnv('VITE_APP_POKI', 'true')
    const { ads } = await importAds()
    expect(await ads.showRewardedAd({ debug: true })).toBe(false)
    await ads.showMidgameAd({ debug: true })
    expect(mockProvider.showRewardedAd).not.toHaveBeenCalled()
    expect(mockProvider.showMidgameAd).not.toHaveBeenCalled()
  })

  it('is not run out by page age: a page that loaded long before the player started is still quiet', async () => {
    quietOn()
    const { ads } = await importAds()
    const real = performance.now.bind(performance)
    vi.spyOn(performance, 'now').mockImplementation(() => real() + ads.AD_QUIET_MS * 10)
    expect(ads.adsQuiet.value).toBe(true)
    expect(await ads.showRewardedAd()).toBe(false)
  })

  describe('the play clock', () => {
    beforeEach(() => { vi.useFakeTimers() })

    it('does not run before the first real gesture', async () => {
      quietOn()
      const { ads } = await importAds()
      await vi.advanceTimersByTimeAsync(ads.AD_QUIET_MS * 3)
      expect(ads.adsQuiet.value).toBe(true)
      expect(await ads.showRewardedAd()).toBe(false)
    })

    it('does not run for a synthetic event: only a trusted gesture is a player', async () => {
      quietOn()
      const { ads } = await importAds()
      window.dispatchEvent(new Event('pointerdown'))
      await vi.advanceTimersByTimeAsync(ads.AD_QUIET_MS * 3)
      expect(ads.adsQuiet.value).toBe(true)
    })

    it('does not run while the game is paused (modal, hidden tab, ad)', async () => {
      quietOn()
      const { ads, quiet, pause } = await importAds()
      quiet.noteAdQuietGesture()
      const release = pause.acquireAppPause()
      await vi.advanceTimersByTimeAsync(ads.AD_QUIET_MS * 3)
      expect(ads.adsQuiet.value).toBe(true)
      release()
    })

    it('ends after two minutes of real play, then ads flow', async () => {
      quietOn()
      const { ads, quiet } = await importAds()
      quiet.noteAdQuietGesture()
      await vi.advanceTimersByTimeAsync(ads.AD_QUIET_MS - 5_000)
      expect(ads.adsQuiet.value).toBe(true)
      expect(await ads.showRewardedAd()).toBe(false)
      await vi.advanceTimersByTimeAsync(6_000)
      expect(ads.adsQuiet.value).toBe(false)
      expect(await ads.showRewardedAd()).toBe(true)
    })

    it('a frozen or throttled page cannot jump the clock forward', async () => {
      quietOn()
      const { ads, quiet } = await importAds()
      quiet.noteAdQuietGesture()
      const real = performance.now.bind(performance)
      let skew = 0
      vi.spyOn(performance, 'now').mockImplementation(() => real() + skew)
      skew = ads.AD_QUIET_MS * 5 // a laptop that slept for ten minutes
      await vi.advanceTimersByTimeAsync(600)
      expect(ads.adsQuiet.value).toBe(true)
    })
  })
})

describe('poki SDK wrapper: the last line of defence', () => {
  const installSdk = () => {
    const calls = { rewarded: 0, commercial: 0 }
    ;(window as unknown as { PokiSDK: unknown }).PokiSDK = {
      init: () => Promise.resolve(),
      gameLoadingFinished: () => {},
      gameplayStart: () => {},
      gameplayStop: () => {},
      commercialBreak: () => { calls.commercial++; return Promise.resolve() },
      rewardedBreak: () => { calls.rewarded++; return Promise.resolve(true) },
      measure: () => {},
      captureError: () => {},
      getLanguage: () => 'en',
      getDeviceInfo: () => ({ category: 'desktop' }),
      setDebug: () => {}
    }
    return calls
  }
  afterEach(() => { delete (window as unknown as { PokiSDK?: unknown }).PokiSDK })

  it('never reaches rewardedBreak / commercialBreak inside the quiet period, even when called directly', async () => {
    quietOn()
    const calls = installSdk()
    vi.resetModules()
    const plugin = await import('@/utils/pokiPlugin')
    await plugin.pokiPlugin()
    expect(plugin.isPokiSdkActive.value).toBe(true)
    await expect(plugin.showRewardedAdPoki()).resolves.toBe(false)
    await plugin.showMidgameAdPoki()
    expect(calls).toEqual({ rewarded: 0, commercial: 0 })
  })

  it('calls through once the quiet period is over', async () => {
    quietOn()
    const calls = installSdk()
    vi.resetModules()
    const quiet = await import('@/use/useAdQuiet')
    const plugin = await import('@/utils/pokiPlugin')
    await plugin.pokiPlugin()
    quiet.__advanceAdQuietForTests(quiet.AD_QUIET_MS)
    await expect(plugin.showRewardedAdPoki()).resolves.toBe(true)
    await plugin.showMidgameAdPoki()
    expect(calls).toEqual({ rewarded: 1, commercial: 1 })
  })
})
