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
 * The bar stays empty until the loader reports its first number (then class `started`), fills, and never runs backwards.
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
  it('stays empty until the loader reports a real number, then fills, reads it out and never goes back', async () => {
    const splash = addStaticSplash()
    const w = mount(FLogoProgress, { global: { plugins: [i18n], stubs: { transition: false } }, attachTo: document.body })
    const label = () => splash.querySelector('.splash-pct')!.textContent

    expect(splash.classList.contains('started')).toBe(false)
    expect(splash.style.getPropertyValue('--p')).toBe('')
    expect(label()).toBe('')

    assets.progress.value = 37
    await nextTick()
    expect(splash.classList.contains('started')).toBe(true)
    expect(splash.style.getPropertyValue('--p')).toBe('37')
    expect(label()).toBe('37%')

    assets.progress.value = 20
    await nextTick()
    expect(splash.style.getPropertyValue('--p')).toBe('37')

    assets.progress.value = 100
    await nextTick()
    expect(splash.style.getPropertyValue('--p')).toBe('100')
    expect(label()).toBe('100%')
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
