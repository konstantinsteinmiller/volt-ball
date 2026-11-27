// ─── Forced dark-mode guard ─────────────────────────────────────────────────
//
// "Please turn off dark mode for this game": the detector, the singleton that
// turns its verdict into `forcedDarkBlocking`, the self-dismissing modal, and
// every gate that must hold while the notice is up — the launch gameplayStart
// (CrazyGames via the splash, Poki / Playgama via the bracket), ads, and the
// first-timer's story intro. Plus the two promises that keep it from ever
// being the wrong thing on screen: plain OS dark mode is NOT an override, and
// the preview-video capture switch turns the whole guard off.
//
// Real-browser coverage (Dark Reader injected late, forced colours, the real
// Chrome force-dark flag with OS light/dark, portal iframes) lives outside the
// unit suite — jsdom has no paint and no matchMedia.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { resolve } from 'node:path'
import type { DetectionResult, OverrideKind } from '@/utils/forcedDarkModeGuard'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const verdict = (kind: OverrideKind | null, browser: DetectionResult['browser'] = 'chrome'): DetectionResult => ({
  detected: kind !== null,
  kind,
  confidence: kind ? 'high' : null,
  browser,
  signals: kind ? [{ kind, confidence: 'high', evidence: 'test', prevented: false }] : []
})

const injectDarkReader = (): void => {
  const m = document.createElement('meta'); m.name = 'darkreader'; m.content = 'test'; document.head.appendChild(m)
  const s = document.createElement('style'); s.className = 'darkreader darkreader--sync'; document.head.appendChild(s)
  document.documentElement.setAttribute('data-darkreader-mode', 'dynamic')
  document.documentElement.setAttribute('data-darkreader-scheme', 'dark')
}
const removeDarkReader = (): void => {
  document.querySelectorAll('meta[name=darkreader], style.darkreader').forEach((n) => n.remove())
  document.documentElement.removeAttribute('data-darkreader-mode')
  document.documentElement.removeAttribute('data-darkreader-scheme')
}

/** matchMedia stub: every query in `on` matches. jsdom ships none. */
const stubMedia = (on: string[]): void => {
  window.matchMedia = ((q: string) => ({
    matches: on.includes(q), media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false
  })) as unknown as typeof window.matchMedia
}
const realMatchMedia = window.matchMedia

const cleanDom = (): void => {
  removeDarkReader()
  document.documentElement.removeAttribute('nighteye')
  document.documentElement.removeAttribute('native-dark-active')
  document.querySelectorAll('meta[name=darkreader-lock], [data-fdmg-style]').forEach((n) => n.remove())
}

afterEach(() => {
  cleanDom()
  window.matchMedia = realMatchMedia
  vi.unstubAllEnvs()
})

// ─── Detector ───────────────────────────────────────────────────────────────

describe('forced-dark detector', () => {
  it('a clean page is not detected', async () => {
    const { detectForcedDarkMode } = await import('@/utils/forcedDarkModeGuard')
    const r = detectForcedDarkMode()
    expect(r.detected).toBe(false)
    expect(r.signals.filter((s) => !s.prevented && s.confidence !== 'low')).toEqual([])
  })

  it('plain OS dark mode (prefers-color-scheme: dark) is NEVER an override', async () => {
    stubMedia(['(prefers-color-scheme: dark)'])
    const { detectForcedDarkMode } = await import('@/utils/forcedDarkModeGuard')
    expect(detectForcedDarkMode().detected).toBe(false)
  })

  it('Dark Reader markers → dark-reader, high', async () => {
    injectDarkReader()
    const { detectForcedDarkMode } = await import('@/utils/forcedDarkModeGuard')
    const r = detectForcedDarkMode()
    expect(r).toMatchObject({ detected: true, kind: 'dark-reader', confidence: 'high' })
  })

  it('Dark Reader with the lock and only its transient fallback sheet → not detected', async () => {
    const lock = document.createElement('meta'); lock.name = 'darkreader-lock'; document.head.appendChild(lock)
    const s = document.createElement('style'); s.className = 'darkreader darkreader--fallback'; document.head.appendChild(s)
    const { detectForcedDarkMode } = await import('@/utils/forcedDarkModeGuard')
    expect(detectForcedDarkMode().detected).toBe(false)
    s.remove()
  })

  it('Night Eye and the native-dark extension markers are detected (medium)', async () => {
    const { detectForcedDarkMode } = await import('@/utils/forcedDarkModeGuard')
    document.documentElement.setAttribute('nighteye', 'active')
    expect(detectForcedDarkMode()).toMatchObject({ detected: true, kind: 'night-eye', confidence: 'medium' })
    document.documentElement.removeAttribute('nighteye')
    document.documentElement.setAttribute('native-dark-active', '')
    expect(detectForcedDarkMode()).toMatchObject({ detected: true, kind: 'unknown-css-override' })
  })

  it('forced colours → forced-colors, and prevented once the page opts out', async () => {
    stubMedia(['(forced-colors: active)'])
    const { detectForcedDarkMode } = await import('@/utils/forcedDarkModeGuard')
    expect(detectForcedDarkMode()).toMatchObject({ detected: true, kind: 'forced-colors' })
    const opt = document.createElement('style')
    opt.textContent = '[data-fdmg-fca] { forced-color-adjust: none }'
    document.head.appendChild(opt)
    const r = detectForcedDarkMode()
    opt.remove()
    // jsdom may not resolve the property at all; where it does, the opt-out wins.
    const sig = r.signals.find((s) => s.kind === 'forced-colors')
    expect(sig).toBeDefined()
    if (sig!.evidence.includes('forced-color-adjust=none')) expect(r.detected).toBe(false)
  })

  it('applyPreventionOptOuts adds the Dark Reader lock exactly once', async () => {
    const { applyPreventionOptOuts } = await import('@/utils/forcedDarkModeGuard')
    applyPreventionOptOuts(); applyPreventionOptOuts()
    expect(document.querySelectorAll('meta[name="darkreader-lock"]')).toHaveLength(1)
  })

  it('index.html ships both opt-out tags above every script', async () => {
    const { readFileSync } = await import('node:fs')
    const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8')
    const firstScript = html.indexOf('<script')
    for (const tag of ['<meta name="color-scheme" content="dark only">', '<meta name="darkreader-lock">']) {
      const at = html.indexOf(tag)
      expect(at, tag).toBeGreaterThan(-1)
      expect(at, tag).toBeLessThan(firstScript)
    }
  })
})

// ─── Singleton: blocking, auto-dismiss, continue-at-own-risk ────────────────

const loadGuard = async () => {
  vi.resetModules()
  return import('@/use/useForcedDarkModeGuard')
}

describe('forced-dark guard singleton', () => {
  it('Dark Reader injected late → blocking; turned off → auto-dismiss; analytics once per kind', async () => {
    const g = await loadGuard()
    const onDetected = vi.fn()
    g.startForcedDarkModeGuard({ onDetected, retryLadderMs: [0], debounceMs: 10 })
    await wait(20)
    expect(g.forcedDarkBlocking.value).toBe(false)

    injectDarkReader()
    await wait(60) // MutationObserver → debounce → check
    expect(g.forcedDarkBlocking.value).toBe(true)
    expect(onDetected).toHaveBeenCalledTimes(1)
    expect(onDetected.mock.calls[0]![0]).toMatchObject({ kind: 'dark-reader' })

    removeDarkReader()
    await wait(60)
    expect(g.forcedDarkBlocking.value).toBe(false)

    injectDarkReader() // same kind again: blocks again, but is not re-reported
    await wait(60)
    expect(g.forcedDarkBlocking.value).toBe(true)
    expect(onDetected).toHaveBeenCalledTimes(1)
    g.__resetForcedDarkGuardForTest()
  })

  it('plain OS dark mode never blocks', async () => {
    stubMedia(['(prefers-color-scheme: dark)'])
    const g = await loadGuard()
    g.startForcedDarkModeGuard({ retryLadderMs: [0] })
    await wait(20)
    expect(g.forcedDarkBlocking.value).toBe(false)
    g.__resetForcedDarkGuardForTest()
  })

  it('"Continue at own risk" dismisses for that kind; a different overrider re-shows it', async () => {
    const g = await loadGuard()
    const onContinue = vi.fn()
    g.startForcedDarkModeGuard({ retryLadderMs: [], onContinueAnyway: onContinue })
    g.__setForcedDarkResultForTest(verdict('dark-reader'))
    const guard = g.useForcedDarkModeGuard()
    expect(guard.isBlocking.value).toBe(true)
    expect(guard.canContinueAnyway.value).toBe(true)

    guard.continueAnyway()
    expect(guard.isBlocking.value).toBe(false)
    expect(onContinue).toHaveBeenCalledTimes(1)

    g.__setForcedDarkResultForTest(verdict('dark-reader')) // still on: stays dismissed
    expect(guard.isBlocking.value).toBe(false)
    g.__setForcedDarkResultForTest(verdict('chromium-auto-dark'))
    expect(guard.isBlocking.value).toBe(true)
    g.__resetForcedDarkGuardForTest()
  })

  it('"Continue" is remembered in memory only — a reload (fresh module) asks again', async () => {
    let g = await loadGuard()
    g.startForcedDarkModeGuard({ retryLadderMs: [] })
    g.__setForcedDarkResultForTest(verdict('dark-reader'))
    g.useForcedDarkModeGuard().continueAnyway()
    const storage = JSON.stringify({ ...window.localStorage }) + JSON.stringify({ ...window.sessionStorage })
    expect(storage).not.toMatch(/dark/i)
    g.__resetForcedDarkGuardForTest()

    g = await loadGuard()
    g.startForcedDarkModeGuard({ retryLadderMs: [] })
    g.__setForcedDarkResultForTest(verdict('dark-reader'))
    expect(g.forcedDarkBlocking.value).toBe(true)
    g.__resetForcedDarkGuardForTest()
  })

  it('whenForcedDarkGuardClear waits for a live block and releases on dismiss', async () => {
    const g = await loadGuard()
    g.startForcedDarkModeGuard({ retryLadderMs: [] })
    g.__setForcedDarkResultForTest(verdict('forced-colors'))
    let released = false
    void g.whenForcedDarkGuardClear().then(() => { released = true })
    const cb = vi.fn()
    g.onForcedDarkGuardClear(cb)
    await wait(1700) // past maxWaitMs: a live block is never timed out
    expect(released).toBe(false)
    expect(cb).not.toHaveBeenCalled()

    g.__setForcedDarkResultForTest(verdict(null))
    await nextTick(); await wait(0)
    expect(released).toBe(true)
    expect(cb).toHaveBeenCalledTimes(1)
    g.__resetForcedDarkGuardForTest()
  })

  it('onForcedDarkGuardClear runs synchronously when nothing is blocking', async () => {
    const g = await loadGuard()
    const cb = vi.fn()
    g.onForcedDarkGuardClear(cb) // guard never started (unit mount) → open
    expect(cb).toHaveBeenCalledTimes(1)
    g.startForcedDarkModeGuard({ retryLadderMs: [] })
    g.__setForcedDarkResultForTest(verdict(null))
    g.onForcedDarkGuardClear(cb)
    expect(cb).toHaveBeenCalledTimes(2)
    g.__resetForcedDarkGuardForTest()
  })

  it('the capture switch (?darkguard=off, DEV) never starts the watcher', async () => {
    window.history.replaceState(null, '', '/?darkguard=off')
    try {
      const g = await loadGuard()
      expect(g.FORCED_DARK_GUARD_CAPTURE_OFF).toBe(true)
      injectDarkReader()
      g.startForcedDarkModeGuard({ retryLadderMs: [0] })
      await wait(30)
      expect(g.forcedDarkBlocking.value).toBe(false)
      expect(document.querySelector('meta[name="darkreader-lock"]')).toBeNull() // truly inert
      const cb = vi.fn()
      g.onForcedDarkGuardClear(cb)
      expect(cb).toHaveBeenCalledTimes(1)
      g.__resetForcedDarkGuardForTest()
    } finally {
      window.history.replaceState(null, '', '/')
    }
  })

  it('the preview-video recorder sets the capture switch on every take', async () => {
    const { readFileSync } = await import('node:fs')
    const cfg = readFileSync(resolve(process.cwd(), 'tools/preview-video/preview.config.mjs'), 'utf8')
    expect(cfg).toMatch(/urlParams:\s*\{\s*darkguard:\s*'off'\s*\}/)
  })
})

// ─── The modal ──────────────────────────────────────────────────────────────

const mountModal = async (locale = 'en') => {
  const { mount } = await import('@vue/test-utils')
  const { createI18n } = await import('vue-i18n')
  const en = (await import('@/i18n/locales/en')).default
  const msgs: Record<string, unknown> = { en }
  if (locale === 'de') msgs.de = (await import('@/i18n/locales/de')).default
  const i18n = createI18n({ legacy: false, locale, fallbackLocale: 'en', messages: msgs as never })
  const Modal = (await import('@/components/organisms/ForcedDarkModeModal.vue')).default
  return mount(Modal, { global: { plugins: [i18n] }, attachTo: document.body })
}

describe('ForcedDarkModeModal', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.localStorage.setItem('volt_ball_state', JSON.stringify({ intro_seen: true }))
  })

  const cases: Array<[OverrideKind, DetectionResult['browser'], RegExp]> = [
    ['dark-reader', 'chrome', /Dark Reader: click its icon/],
    ['chromium-auto-dark', 'chrome', /chrome:\/\/flags\/#enable-force-dark/],
    ['chromium-auto-dark', 'edge', /edge:\/\/flags\/#enable-force-dark/],
    ['chromium-auto-dark', 'samsung', /Samsung Internet/],
    ['forced-colors', 'chrome', /Contrast themes/],
    ['forced-colors', 'firefox', /Website contrast → "Override colors": Off/],
    ['night-eye', 'chrome', /dark-mode extension/],
    ['css-filter-invert', 'chrome', /dark-mode extension/],
    ['unknown-css-override', 'chrome', /dark-mode extension/]
  ]
  it.each(cases)('%s on %s → modal with the right hint', async (kind, browser, hint) => {
    vi.resetModules()
    const g = await import('@/use/useForcedDarkModeGuard')
    const wrapper = await mountModal()
    expect(document.querySelector('.fdm')).toBeNull()
    g.startForcedDarkModeGuard({ retryLadderMs: [] })
    g.__setForcedDarkResultForTest(verdict(kind, browser))
    await nextTick()
    const el = document.querySelector('.fdm')!
    expect(el).not.toBeNull()
    expect(el.getAttribute('role')).toBe('alertdialog')
    expect(el.querySelector('#fdm-title')!.textContent).toBe('Please turn off dark mode for this game')
    expect(el.querySelector('.fdm__hint')!.textContent).toMatch(hint)
    wrapper.unmount()
    g.__resetForcedDarkGuardForTest()
  })

  it('freezes the sim while up (modal pause) without a boot-time gameplay lifecycle event', async () => {
    vi.resetModules()
    const g = await import('@/use/useForcedDarkModeGuard')
    const modals = await import('@/use/useModalState')
    const wrapper = await mountModal()
    g.startForcedDarkModeGuard({ retryLadderMs: [] })
    g.__setForcedDarkResultForTest(verdict('dark-reader'))
    await nextTick()
    expect(modals.isAnyModalOpen.value).toBe(true)
    // Splash not gone yet → nothing has started → no CG / Poki stop to report.
    expect(modals.isGameplayInterruptingModalOpen.value).toBe(false)

    // Turned off → the notice unmounts by itself and releases the pause.
    g.__setForcedDarkResultForTest(verdict(null))
    await nextTick()
    expect(document.querySelector('.fdm')).toBeNull()
    expect(modals.isAnyModalOpen.value).toBe(false)
    wrapper.unmount()
    g.__resetForcedDarkGuardForTest()
  })

  it('mid-session (game started) it interrupts gameplay like any blocking menu', async () => {
    vi.resetModules()
    const g = await import('@/use/useForcedDarkModeGuard')
    const intro = await import('@/use/useIntro')
    const modals = await import('@/use/useModalState')
    intro.notifyIntroSplashGone()
    const wrapper = await mountModal()
    g.startForcedDarkModeGuard({ retryLadderMs: [] })
    g.__setForcedDarkResultForTest(verdict('dark-reader'))
    await nextTick()
    expect(modals.isGameplayInterruptingModalOpen.value).toBe(true)
    wrapper.unmount()
    g.__resetForcedDarkGuardForTest()
  })

  it('"Continue at own risk" closes it; there is no other close control', async () => {
    vi.resetModules()
    const g = await import('@/use/useForcedDarkModeGuard')
    const wrapper = await mountModal()
    g.startForcedDarkModeGuard({ retryLadderMs: [] })
    g.__setForcedDarkResultForTest(verdict('dark-reader'))
    await nextTick()
    const buttons = document.querySelectorAll<HTMLButtonElement>('.fdm button')
    expect(buttons).toHaveLength(1)
    expect(buttons[0]!.textContent).toBe('Continue at own risk')
    ;(document.querySelector('.fdm__backdrop') as HTMLElement).click() // backdrop does nothing
    await nextTick()
    expect(document.querySelector('.fdm')).not.toBeNull()
    buttons[0]!.click()
    await nextTick()
    expect(document.querySelector('.fdm')).toBeNull()
    wrapper.unmount()
    g.__resetForcedDarkGuardForTest()
  })

  it('renders in German with the flag URL interpolated, untranslated', async () => {
    vi.resetModules()
    const g = await import('@/use/useForcedDarkModeGuard')
    const wrapper = await mountModal('de')
    g.startForcedDarkModeGuard({ retryLadderMs: [] })
    g.__setForcedDarkResultForTest(verdict('chromium-auto-dark', 'brave'))
    await nextTick()
    expect(document.querySelector('#fdm-title')!.textContent).toBe('Bitte schalte den Dunkelmodus für dieses Spiel aus')
    expect(document.querySelector('.fdm__hint')!.textContent).toContain('brave://flags/#enable-force-dark')
    wrapper.unmount()
    g.__resetForcedDarkGuardForTest()
  })
})

// ─── Gates ──────────────────────────────────────────────────────────────────

describe('gates held by the forced-dark notice', () => {
  afterEach(() => {
    delete (window as unknown as { PokiSDK?: unknown }).PokiSDK
  })

  it('Poki: no first gameplayStart while the notice is up — it opens when it clears', async () => {
    vi.resetModules()
    window.localStorage.clear()
    window.localStorage.setItem('volt_ball_state', JSON.stringify({ intro_seen: true }))
    vi.stubEnv('VITE_APP_POKI', 'true')
    const emitted: string[] = []
    ;(window as unknown as { PokiSDK: unknown }).PokiSDK = {
      gameplayStart: () => emitted.push('start'), gameplayStop: () => emitted.push('stop'),
      gameLoadingFinished: () => {}, init: () => Promise.resolve(), commercialBreak: () => Promise.resolve(),
      rewardedBreak: () => Promise.resolve(false), measure: () => {}, captureError: () => {},
      getLanguage: () => 'en', getDeviceInfo: () => ({ category: 'desktop' })
    }
    const g = await import('@/use/useForcedDarkModeGuard')
    const gameplay = await import('@/use/usePortalGameplay')
    const plugin = await import('@/utils/pokiPlugin')
    gameplay.installPortalGameplayBracket()
    g.startForcedDarkModeGuard({ retryLadderMs: [] })
    g.__setForcedDarkResultForTest(verdict('dark-reader'))

    gameplay.notifyPortalGameLive() // loading finished — not gated
    plugin.pokiNoteUserInteraction()
    await wait(300)
    expect(gameplay.__isPortalGameplayLive()).toBe(false)
    expect(emitted).toEqual([])

    g.useForcedDarkModeGuard().continueAnyway()
    await wait(300)
    expect(emitted).toEqual(['start'])

    // Mid-session: a new overrider closes the bracket, its removal reopens it.
    g.__setForcedDarkResultForTest(verdict('forced-colors'))
    expect(emitted).toEqual(['start', 'stop'])
    g.__setForcedDarkResultForTest(verdict(null))
    await wait(300)
    expect(emitted).toEqual(['start', 'stop', 'start'])
    g.__resetForcedDarkGuardForTest()
  })

  it('ads: no interstitial and no rewarded while the notice is up', async () => {
    vi.resetModules()
    const { ref } = await import('vue')
    const provider = {
      name: 'mock', isReady: ref(true), isRewardedReady: ref(true), isInterstitialReady: ref(true),
      isAdsBlocked: ref(false), init: vi.fn(async () => {}),
      showRewardedAd: vi.fn(async () => true), showMidgameAd: vi.fn(async () => {})
    }
    vi.doMock('@/platforms/resolveAdProvider', () => ({ resolveAdProvider: () => provider }))
    try {
      const g = await import('@/use/useForcedDarkModeGuard')
      const ads = await import('@/use/useAds')
      const pause = await import('@/use/useGamePause')
      g.startForcedDarkModeGuard({ retryLadderMs: [] })
      g.__setForcedDarkResultForTest(verdict('dark-reader'))

      await ads.showMidgameAd()
      expect(await ads.showRewardedAd()).toBe(false)
      expect(provider.showMidgameAd).not.toHaveBeenCalled()
      expect(provider.showRewardedAd).not.toHaveBeenCalled()
      expect(pause.isAdShowing.value).toBe(false)

      g.useForcedDarkModeGuard().continueAnyway()
      await ads.showMidgameAd()
      expect(provider.showMidgameAd).toHaveBeenCalledTimes(1)
      g.__resetForcedDarkGuardForTest()
    } finally {
      vi.doUnmock('@/platforms/resolveAdProvider')
    }
  })

  it('first-load interstitial (GamePix) is deferred, not lost', async () => {
    vi.resetModules()
    const { ref } = await import('vue')
    const ready = ref(true)
    const showMidgameAd = vi.fn(() => Promise.resolve())
    vi.doMock('@/use/useAds', () => ({ isInterstitialReady: ready, showMidgameAd }))
    try {
      const g = await import('@/use/useForcedDarkModeGuard')
      const fl = await import('@/use/useFirstLoadInterstitial')
      g.startForcedDarkModeGuard({ retryLadderMs: [] })
      g.__setForcedDarkResultForTest(verdict('dark-reader'))
      fl.armFirstLoadInterstitial()
      fl.notifySplashGone()
      await nextTick()
      expect(showMidgameAd).not.toHaveBeenCalled()
      g.__setForcedDarkResultForTest(verdict(null))
      await nextTick()
      expect(showMidgameAd).toHaveBeenCalledTimes(1)
      g.__resetForcedDarkGuardForTest()
    } finally {
      vi.doUnmock('@/use/useAds')
    }
  })

})

// ─── Locales ────────────────────────────────────────────────────────────────

describe('forcedDark.* in every locale', () => {
  const locales = import.meta.glob<{ default: Record<string, unknown> }>('../src/i18n/locales/*.ts', { eager: true })
  const flatten = (o: Record<string, unknown>, p = ''): Record<string, string> =>
    Object.entries(o).reduce<Record<string, string>>((acc, [k, v]) => {
      if (v && typeof v === 'object') Object.assign(acc, flatten(v as Record<string, unknown>, `${p}${k}.`))
      else acc[`${p}${k}`] = String(v)
      return acc
    }, {})

  it('all 39 locales carry every key, non-empty, with {flagUrl} intact and no vue-i18n specials', () => {
    expect(Object.keys(locales)).toHaveLength(39)
    const en = flatten((locales['../src/i18n/locales/en.ts']!.default as { forcedDark: Record<string, unknown> }).forcedDark)
    expect(Object.keys(en)).toHaveLength(10)
    for (const [path, mod] of Object.entries(locales)) {
      const fd = (mod.default as { forcedDark?: Record<string, unknown> }).forcedDark
      expect(fd, path).toBeDefined()
      const flat = flatten(fd!)
      expect(Object.keys(flat).sort(), path).toEqual(Object.keys(en).sort())
      for (const [k, v] of Object.entries(flat)) {
        expect(v.trim().length, `${path} ${k}`).toBeGreaterThan(0)
        expect(v, `${path} ${k}`).not.toMatch(/[@|]/)
      }
      expect(flat['hint.chromiumFlag'], path).toContain('{flagUrl}')
      expect(flat['hint.chromiumFlag'], path).toContain('Auto Dark Mode for Web Contents')
      expect(flat['hint.darkReader'], path).toContain('Dark Reader')
      if (!path.endsWith('/en.ts')) expect(flat.title, path).not.toBe(en.title)
    }
  })
})

describe('resume edge (no Page Visibility API — Playables)', () => {
  it('re-checks when the pause gate drops (tab back / portal resume), so a fix made while away is seen', async () => {
    vi.resetModules()
    const g = await import('@/use/useForcedDarkModeGuard')
    const pause = await import('@/use/useGamePause')
    // Forced colours on; the stub's media listeners are inert, so turning it
    // off below fires NO change event and touches no DOM — only the resume
    // edge can notice (no ladder beyond t=0, no focus event).
    stubMedia(['(forced-colors: active)'])
    g.startForcedDarkModeGuard({ retryLadderMs: [0], debounceMs: 5 })
    await wait(20)
    expect(g.forcedDarkBlocking.value).toBe(true)

    pause.isPlatformPaused.value = true
    await nextTick()
    stubMedia([]) // the player switched contrast themes off while away
    await wait(30)
    expect(g.forcedDarkBlocking.value).toBe(true) // nothing noticed yet

    pause.isPlatformPaused.value = false
    await nextTick()
    await wait(30)
    expect(g.forcedDarkBlocking.value).toBe(false)
    g.__resetForcedDarkGuardForTest()
  })
})


describe('ForcedDarkModeModal under a page-wide invert filter', () => {
  it('counter-inverts itself when an invert filter is live, not otherwise', async () => {
    vi.resetModules()
    const g = await import('@/use/useForcedDarkModeGuard')
    const wrapper = await mountModal()
    g.startForcedDarkModeGuard({ retryLadderMs: [] })
    g.__setForcedDarkResultForTest({
      ...verdict('dark-reader'),
      signals: [
        { kind: 'dark-reader', confidence: 'high', evidence: 'style#dark-reader-style', prevented: false },
        { kind: 'css-filter-invert', confidence: 'high', evidence: 'html filter: invert(1)', prevented: false }
      ]
    })
    await nextTick()
    expect(document.querySelector('.fdm')!.classList.contains('fdm--uninvert')).toBe(true)
    g.__setForcedDarkResultForTest(verdict('chromium-auto-dark'))
    await nextTick()
    expect(document.querySelector('.fdm')!.classList.contains('fdm--uninvert')).toBe(false)
    wrapper.unmount()
    g.__resetForcedDarkGuardForTest()
  })
})
