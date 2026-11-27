// ─── Poki load report ───────────────────────────────────────────────────────
//
// Poki's playtest recordings open on "Game tab in background" for testers who left. Two measure() events let the next playtest say
// whether the game made them wait: how long the loading screen held them, and whether the tab was in front while it did. These
// specs pin the labels (they are the analytics keys: changing one splits the funnel) and that nothing the SDK would reject goes out.

import { afterEach, describe, expect, it, vi } from 'vitest'

type Call = [category: string, what: string, action: string]

/** PokiSDK double that records measure() calls. */
const installSdk = (): Call[] => {
  const calls: Call[] = []
  ;(window as unknown as { PokiSDK: unknown }).PokiSDK = {
    measure: (c: string, w: string, a: string) => { calls.push([c, w, a]) },
    gameplayStart: () => {}, gameplayStop: () => {}, gameLoadingFinished: () => {},
    init: () => Promise.resolve(), commercialBreak: () => Promise.resolve(), rewardedBreak: () => Promise.resolve(false),
    captureError: () => {}, getLanguage: () => 'en', getDeviceInfo: () => ({ category: 'desktop' })
  }
  return calls
}

/** A fresh module, evaluated while the page is `state` (the plugin samples the tab when it is first imported, i.e. at boot). */
const loadAt = async (state: 'visible' | 'hidden') => {
  vi.resetModules()
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state)
  return await import('@/utils/pokiPlugin')
}

/** The characters PokiSDK.measure() accepts (from the loader shim: /[^A-Za-z0-9_: .+|-]/ is rejected). */
const MEASURE_OK = /^[A-Za-z0-9_: .+|-]+$/

afterEach(() => {
  delete (window as unknown as { PokiSDK?: unknown }).PokiSDK
  vi.restoreAllMocks()
})

describe('poki load report', () => {
  it('buckets the load time coarsely, from "under 2 s" to "20 s or more"', async () => {
    const { pokiLoadBucket } = await loadAt('visible')
    expect([0, 1999, 2000, 3999, 4000, 5999, 6000, 7999, 8000, 11999, 12000, 19999, 20000, 90000].map(pokiLoadBucket)).toEqual(
      ['0-2', '0-2', '2-4', '2-4', '4-6', '4-6', '6-8', '6-8', '8-12', '8-12', '12-20', '12-20', '20+', '20+']
    )
  })

  it('reports the seconds bucket and a tab that stayed in front as "visible"', async () => {
    const calls = installSdk()
    const { pokiReportLoad } = await loadAt('visible')
    pokiReportLoad(2600)
    expect(calls).toEqual([['load', 'splash_s', '2-4'], ['load', 'tab', 'visible']])
  })

  it('says "hidden_at_start" for a page that was already in the background when the game began to load', async () => {
    const calls = installSdk()
    const { pokiReportLoad } = await loadAt('hidden')
    pokiReportLoad(9000)
    expect(calls).toEqual([['load', 'splash_s', '8-12'], ['load', 'tab', 'hidden_at_start']])
  })

  it('says "hidden_during" when the tab went to the background while the game was still loading, even if it came back', async () => {
    const calls = installSdk()
    const { pokiReportLoad } = await loadAt('visible')
    const vis = vi.spyOn(document, 'visibilityState', 'get')
    vis.mockReturnValue('hidden')
    document.dispatchEvent(new Event('visibilitychange'))
    vis.mockReturnValue('visible')
    document.dispatchEvent(new Event('visibilitychange'))
    pokiReportLoad(13000)
    expect(calls).toEqual([['load', 'splash_s', '12-20'], ['load', 'tab', 'hidden_during']])
  })

  it('reports once per page load', async () => {
    const calls = installSdk()
    const { pokiReportLoad } = await loadAt('visible')
    pokiReportLoad(1500)
    pokiReportLoad(30000)
    expect(calls).toHaveLength(2)
  })

  it('only ever sends labels the SDK accepts (no "/", no "^", nothing outside its character set)', async () => {
    const calls = installSdk()
    const mod = await loadAt('visible')
    const labels = [100, 3000, 5000, 7000, 10000, 15000, 25000].map(mod.pokiLoadBucket)
    labels.push('visible', 'hidden_at_start', 'hidden_during', 'load', 'splash_s', 'tab')
    for (const l of labels) expect(l, l).toMatch(MEASURE_OK)
    mod.pokiReportLoad(4200)
    expect(calls).toHaveLength(2) // the plugin's own "/ and ^" guard did not swallow either
  })
})
