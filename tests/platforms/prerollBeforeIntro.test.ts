// GameMonetize pre-roll: the first-time story intro waits for the first-load
// ad, a slow SDK can't hold the story forever, and the ad fires only once.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const setup = async (opts: { ready: boolean; intro: boolean }) => {
  vi.resetModules()
  const { ref } = await import('vue')
  const ready = ref(opts.ready)
  let closeAd: () => void = () => {}
  const showMidgameAd = vi.fn(() => new Promise<void>((r) => { closeAd = r }))
  const noteExternalInterstitial = vi.fn()
  vi.doMock('@/use/useAds', () => ({ isInterstitialReady: ready, showMidgameAd }))
  vi.doMock('@/use/useBreakInterstitial', () => ({ noteExternalInterstitial }))
  vi.doMock('@/use/useForcedDarkModeGuard', () => ({ forcedDarkBlocking: ref(false) }))
  vi.doMock('@/use/useIntro', () => ({ introActive: ref(opts.intro) }))
  const mod = await import('@/use/useFirstLoadInterstitial')
  return { mod, ready, showMidgameAd, noteExternalInterstitial, closeAd: () => closeAd() }
}

describe('playPrerollBeforeIntro', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    for (const m of ['@/use/useAds', '@/use/useBreakInterstitial', '@/use/useForcedDarkModeGuard', '@/use/useIntro']) vi.doUnmock(m)
  })

  it('holds the intro until the ad has closed, then never fires a second first-load ad', async () => {
    const t = await setup({ ready: true, intro: true })
    t.mod.armFirstLoadInterstitial()
    const introStart = vi.fn()
    t.mod.playPrerollBeforeIntro().then(introStart)
    await vi.advanceTimersByTimeAsync(10)
    expect(t.showMidgameAd).toHaveBeenCalledTimes(1)
    expect(introStart).not.toHaveBeenCalled()
    t.closeAd()
    await vi.advanceTimersByTimeAsync(0)
    expect(introStart).toHaveBeenCalledTimes(1)
    expect(t.noteExternalInterstitial).toHaveBeenCalledTimes(1)
    t.mod.notifySplashGone() // the post-intro watcher must not fire again
    await vi.advanceTimersByTimeAsync(0)
    expect(t.showMidgameAd).toHaveBeenCalledTimes(1)
  })

  it('waits for an SDK that becomes ready late', async () => {
    const t = await setup({ ready: false, intro: true })
    t.mod.armFirstLoadInterstitial()
    const introStart = vi.fn()
    t.mod.playPrerollBeforeIntro().then(introStart)
    await vi.advanceTimersByTimeAsync(3000)
    expect(t.showMidgameAd).not.toHaveBeenCalled()
    t.ready.value = true
    await vi.advanceTimersByTimeAsync(0)
    expect(t.showMidgameAd).toHaveBeenCalledTimes(1)
    t.closeAd()
    await vi.advanceTimersByTimeAsync(0)
    expect(introStart).toHaveBeenCalledTimes(1)
  })

  it('starts the intro without an ad at the cap, and the watcher still fires after the story', async () => {
    const t = await setup({ ready: false, intro: true })
    t.mod.armFirstLoadInterstitial()
    const introStart = vi.fn()
    t.mod.playPrerollBeforeIntro().then(introStart)
    await vi.advanceTimersByTimeAsync(t.mod.PREROLL_READY_CAP_MS)
    expect(introStart).toHaveBeenCalledTimes(1)
    expect(t.showMidgameAd).not.toHaveBeenCalled()
    t.ready.value = true // ready mid-story: no ad over the story
    await vi.advanceTimersByTimeAsync(0)
    expect(t.showMidgameAd).not.toHaveBeenCalled()
    t.mod.notifySplashGone() // story over → fallback fires
    await vi.advanceTimersByTimeAsync(0)
    expect(t.showMidgameAd).toHaveBeenCalledTimes(1)
  })

  it('resolves at once for a returning player (no intro to hold)', async () => {
    const t = await setup({ ready: true, intro: false })
    t.mod.armFirstLoadInterstitial()
    const introStart = vi.fn()
    t.mod.playPrerollBeforeIntro().then(introStart)
    await vi.advanceTimersByTimeAsync(0)
    expect(introStart).toHaveBeenCalledTimes(1)
    expect(t.showMidgameAd).not.toHaveBeenCalled()
  })
})
