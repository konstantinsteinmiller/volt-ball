// An interstitial whose SDK never answers must not strand the player: the
// result card waits on this await before the next stage loads (playbook Phase 6,
// "a promise that never SETTLES cannot be caught").
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'

const mockProvider = {
  name: 'mock',
  isReady: ref(true),
  isRewardedReady: ref(true),
  isInterstitialReady: ref(true),
  isAdsBlocked: ref(false),
  managesMidgameAudio: false,
  init: vi.fn(async () => {}),
  showRewardedAd: vi.fn(async () => true),
  showMidgameAd: vi.fn((_onImpression?: () => void) => new Promise<void>(() => {})) // never settles
}

vi.mock('@/platforms/resolveAdProvider', () => ({ resolveAdProvider: () => mockProvider }))
vi.mock('@/use/useAssets', () => ({ suspendAllAudio: vi.fn(), resumeAllAudio: vi.fn(), killOneShotSfx: vi.fn() }))
vi.mock('@/use/useSound', () => ({
  useMusic: () => ({ forceStopMusic: vi.fn(), resumeMusicAfterAd: vi.fn() }),
  forceStopMusic: vi.fn(),
  resumeMusicAfterAd: vi.fn()
}))

const load = async () => {
  vi.resetModules()
  const ads = await import('@/use/useAds')
  const pause = await import('@/use/useGamePause')
  return { ads, pause }
}

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); mockProvider.managesMidgameAudio = false })

describe('interstitial await caps', () => {
  it('a provider that never answers is released at the 60 s ceiling, and the pause gate drops', async () => {
    const { ads, pause } = await load()
    let done = false
    const p = ads.showMidgameAd().then(() => { done = true })
    await vi.advanceTimersByTimeAsync(30_000)
    expect(done).toBe(false)
    expect(pause.isAdShowing.value).toBe(true)
    await vi.advanceTimersByTimeAsync(ads.AD_CEILING_MS)
    await p
    expect(done).toBe(true)
    expect(pause.isAdShowing.value).toBe(false)
  })

  it('an impression-reporting provider that never opens is treated as a no-fill after 6 s', async () => {
    mockProvider.managesMidgameAudio = true
    const { ads } = await load()
    let done = false
    const p = ads.showMidgameAd().then(() => { done = true })
    await vi.advanceTimersByTimeAsync(ads.AD_NEVER_OPENED_MS + 500)
    await p
    expect(done).toBe(true)
  })

  it('an ad that opened is NOT cut at 6 s (a real video runs on)', async () => {
    mockProvider.managesMidgameAudio = true
    mockProvider.showMidgameAd.mockImplementationOnce((onImpression?: () => void) => new Promise<void>((resolve) => {
      setTimeout(() => onImpression?.(), 1000)
      setTimeout(resolve, 25_000)
    }))
    const { ads } = await load()
    let done = false
    const p = ads.showMidgameAd().then(() => { done = true })
    await vi.advanceTimersByTimeAsync(10_000)
    expect(done).toBe(false)
    await vi.advanceTimersByTimeAsync(20_000)
    await p
    expect(done).toBe(true)
  })
})
