// GamePix ad awaits are capped and rewarded offers cool down after an ad.
//
// `useAds` holds the pause gate for as long as the SDK's ad promise is
// pending, so a promise that never settles (Edge tracking prevention, an ad
// blocker eating the request) would freeze the game for good.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

describe('gamepixPlugin ad caps', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.resetModules()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('a promise that never settles is handed back at the cap', async () => {
    const mod = await import('@/utils/gamepixPlugin')
    const settled = vi.fn()
    mod.capAdAwait(new Promise(() => {}), mod.INTERSTITIAL_AWAIT_CAP_MS).then(settled)
    await vi.advanceTimersByTimeAsync(mod.INTERSTITIAL_AWAIT_CAP_MS - 1)
    expect(settled).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(settled).toHaveBeenCalledWith({ success: false, timedOut: true })
  })

  it('a real answer before the cap wins, and a rejection still propagates', async () => {
    const mod = await import('@/utils/gamepixPlugin')
    await expect(mod.capAdAwait(Promise.resolve({ success: true }), 1000)).resolves.toEqual({ success: true })
    await expect(mod.capAdAwait(Promise.reject(new Error('sdk')), 1000)).rejects.toThrow('sdk')
  })

  it('caps sit where no honest ad reaches them', async () => {
    const mod = await import('@/utils/gamepixPlugin')
    expect(mod.INTERSTITIAL_AWAIT_CAP_MS).toBeGreaterThanOrEqual(30_000)
    expect(mod.REWARDED_AWAIT_CAP_MS).toBeGreaterThanOrEqual(45_000)
    expect(mod.REWARDED_MIN_GAP_MS).toBe(120_000)
  })

  it('rewarded readiness hides while an ad cooldown runs', async () => {
    const plugin = await import('@/utils/gamepixPlugin')
    const { createGamepixProvider } = await import('@/use/ads/GamepixProvider')
    const provider = createGamepixProvider()
    plugin.isGamepixSdkActive.value = true
    expect(provider.isRewardedReady.value).toBe(true)
    plugin.isGamepixAdCoolingDown.value = true
    expect(provider.isRewardedReady.value).toBe(false)
    expect(provider.isInterstitialReady.value).toBe(true)
  })
})
