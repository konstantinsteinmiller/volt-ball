import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createI18n } from 'vue-i18n'
import en from '@/i18n/locales/en'

/**
 * ─── The first-paint splash shows real progress ─────────────────────────────
 *
 * `index.html` paints a static splash (logo, bar, percentage) before any script runs; on a slow machine it is the only thing a
 * player sees for seconds, and it sits ABOVE the Vue loading screen, so the Vue screen's own percentage is hidden behind it.
 * The bar moves from the first paint (CSS), is taken over by the loader (class `started`) and never runs backwards.
 */

const assets = vi.hoisted(() => ({ progress: { value: 0 } }))

vi.mock('@/use/useAssets', async () => {
  const { ref: r } = await import('vue')
  assets.progress = r(0)
  return {
    default: () => ({
      loadingProgress: assets.progress,
      preloadAssets: () => Promise.resolve(),
      resourceCache: { images: new Map(), audioBuffers: new Map() }
    })
  }
})
vi.mock('@/use/useCrazyGames', () => ({ stopLoading: vi.fn(), startGameplay: vi.fn() }))
vi.mock('@/use/useFirstLoadInterstitial', () => ({
  armFirstLoadInterstitial: vi.fn(),
  notifySplashGone: vi.fn()
}))

import FLogoProgress from '@/components/atoms/FLogoProgress.vue'
import { sceneProgress, sceneReady } from '@/use/useSceneReady'

const i18n = createI18n({ legacy: false, locale: 'en', messages: { en } })

/** The slice of index.html the component feeds. */
const addStaticSplash = (): HTMLElement => {
  const el = document.createElement('div')
  el.id = 'static-splash'
  el.innerHTML = '<div class="splash-meter"><div class="splash-bar"><div class="splash-bar-fill"></div></div><div class="splash-pct"></div></div>'
  document.body.appendChild(el)
  return el
}

beforeEach(() => { vi.useFakeTimers(); assets.progress.value = 0 })
afterEach(() => { vi.useRealTimers(); document.getElementById('static-splash')?.remove() })

describe('the static splash in index.html', () => {
  it('walks to each phase instead of snapping, keeps moving, never goes back, and fills when the stage is ready', async () => {
    const splash = addStaticSplash()
    sceneReady.value = false; sceneProgress.value = 0
    const w = mount(FLogoProgress, { global: { plugins: [i18n], stubs: { transition: false } }, attachTo: document.body })
    const p = () => Number(splash.style.getPropertyValue('--p'))
    const wait = async (ms: number) => { await vi.advanceTimersByTimeAsync(ms); await nextTick() }

    expect(splash.classList.contains('started')).toBe(true)
    // the splash's own images land at once: that is a slice of the bar, not the whole of it
    assets.progress.value = 100
    await wait(100)
    expect(p()).toBeGreaterThan(0)
    expect(p()).toBeLessThanOrEqual(8)
    await wait(900)
    expect(p()).toBeGreaterThanOrEqual(40)
    expect(p()).toBeLessThan(60)
    expect(splash.querySelector('.splash-pct')!.textContent).toBe(`${p()}%`)

    // the stage's paintings: the count starts low again and the bar must not
    const before = p()
    sceneProgress.value = 5
    await wait(100)
    expect(p()).toBeGreaterThanOrEqual(before)
    sceneProgress.value = 80
    await wait(1000)
    expect(p()).toBeGreaterThanOrEqual(84)
    expect(p()).toBeLessThan(100)

    sceneReady.value = true
    await wait(400)
    expect(p()).toBe(100)
    w.unmount()
  })

  it('is left alone when the page has no static splash (a rebuilt or embedded index.html)', async () => {
    const w = mount(FLogoProgress, { global: { plugins: [i18n], stubs: { transition: false } }, attachTo: document.body })
    assets.progress.value = 50
    await nextTick()
    expect(document.getElementById('static-splash')).toBeNull()
    w.unmount()
  })
})
