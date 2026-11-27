import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { nextTick } from 'vue'

/**
 * ─── Poki playtest recordings show the game ──────────────────────────────────
 *
 * Poki's recorder streams CANVASES: the ones named with playtestSetCanvas, else the largest visible one. Here that was the
 * transparent full-window particle overlay, so 0.3.5 / 0.4.1 recordings were black with confetti. On Poki builds the game hands
 * the recorder one full-window source canvas (src/utils/pokiRecording.ts) and requests the SDK's DOM snapshots itself. These
 * specs pin the wiring; `pnpm poki:rec-probe` (also a `deploy:poki` gate) runs Poki's real recorder on a build.
 */
const root = resolve(__dirname, '..')
const src = (p: string): string => readFileSync(resolve(root, p), 'utf8').replace(/\r\n/g, '\n')

const load = async (poki: boolean) => {
  vi.resetModules()
  vi.stubEnv('VITE_APP_POKI', poki ? 'true' : 'false')
  return import('@/utils/pokiRecording')
}

let tracks: { readyState: string }[] = []
beforeEach(() => {
  document.body.innerHTML = ''
  tracks = [{ readyState: 'live' }]
  // jsdom has no captureStream
  ;(HTMLCanvasElement.prototype as unknown as { captureStream: () => unknown }).captureStream = () => ({ getVideoTracks: () => tracks })
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.useRealTimers()
  delete (window as unknown as { PokiSDK?: unknown }).PokiSDK
})

describe('Poki recording source', () => {
  it('Poki build: one full-window source canvas in <body>, handed to playtestSetCanvas (idempotent)', async () => {
    const { startPokiRecordingSource } = await load(true)
    const sdk = { playtestSetCanvas: vi.fn(), playtestCaptureHtmlOnce: vi.fn() }
    startPokiRecordingSource(sdk)
    startPokiRecordingSource(sdk)
    const c = document.getElementById('poki-rec-source') as HTMLCanvasElement
    expect(c).toBeTruthy()
    expect(document.body.contains(c)).toBe(true)
    expect(sdk.playtestSetCanvas).toHaveBeenCalledTimes(1)
    expect(sdk.playtestSetCanvas).toHaveBeenCalledWith(c)
    // invisible, never interactive, never part of the DOM snapshot
    expect(c.style.opacity).toBe('0')
    expect(c.style.pointerEvents).toBe('none')
    expect(c.getAttribute('data-poki-playtest-skip')).toBe('true')
    // nothing is requested before the recorder starts streaming
    expect(sdk.playtestCaptureHtmlOnce).not.toHaveBeenCalled()
  })

  it('other builds: nothing is mounted', async () => {
    const { startPokiRecordingSource } = await load(false)
    const sdk = { playtestSetCanvas: vi.fn() }
    startPokiRecordingSource(sdk)
    expect(document.getElementById('poki-rec-source')).toBeNull()
    expect(sdk.playtestSetCanvas).not.toHaveBeenCalled()
  })

  it('when the recorder streams it: a one-shot DOM snapshot on the CURRENT window.PokiSDK (never the continuous mode)', async () => {
    vi.useFakeTimers()
    const { startPokiRecordingSource } = await load(true)
    const shim = { playtestSetCanvas: vi.fn(), playtestCaptureHtmlOnce: vi.fn(), playtestCaptureHtmlOn: vi.fn() }
    startPokiRecordingSource(shim)
    // the core replaces the loader shim once it lands
    const core = { playtestCaptureHtmlOnce: vi.fn(), playtestCaptureHtmlOn: vi.fn() }
    ;(window as unknown as { PokiSDK: unknown }).PokiSDK = core
    ;(document.getElementById('poki-rec-source') as HTMLCanvasElement).captureStream(24)
    // not at once: the game's first seconds are never frozen by a snapshot (FIRST_HTML_MS)
    vi.advanceTimersByTime(3000)
    expect(core.playtestCaptureHtmlOnce).not.toHaveBeenCalled()
    vi.advanceTimersByTime(7000)
    expect(core.playtestCaptureHtmlOnce).toHaveBeenCalledTimes(1)
    expect(shim.playtestCaptureHtmlOnce).not.toHaveBeenCalled()
    // `On` rasterises through an SVG image Chrome never treats as origin-clean: the SDK then disables DOM capture for good
    expect(core.playtestCaptureHtmlOn).not.toHaveBeenCalled()
    expect(shim.playtestCaptureHtmlOn).not.toHaveBeenCalled()
    // the recording ends: no more requests
    tracks[0].readyState = 'ended'
    vi.advanceTimersByTime(60000)
    expect(core.playtestCaptureHtmlOnce).toHaveBeenCalledTimes(1)
  })

  it('snapshot pixel ratio: 1 for reads from Poki\'s CDN script while a snapshot is due, the real ratio for the game', async () => {
    vi.useFakeTimers()
    Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: () => 3 })
    const { startPokiRecordingSource } = await load(true)
    startPokiRecordingSource({ playtestSetCanvas: vi.fn() })
    ;(window as unknown as { PokiSDK: unknown }).PokiSDK = { playtestCaptureHtmlOnce: vi.fn() }
    ;(document.getElementById('poki-rec-source') as HTMLCanvasElement).captureStream(24)
    vi.advanceTimersByTime(9000) // the first snapshot is due after FIRST_HTML_MS
    const fromPoki = (0, eval)('window.devicePixelRatio\n//# sourceURL=https://game-cdn.poki.com/scripts/abc/poki-sdk-core-abc.js')
    expect(fromPoki).toBe(1)
    expect(window.devicePixelRatio).toBe(3)
  })
})

describe('what the recorder sees: markup guards', () => {
  // The scene-level markup guards (particle overlay, backdrop, playfield layers) return with the Volt Ball table view.

  it('the page backdrop is on <html>: the snapshot clears body\'s colour but not its background image', () => {
    const t = src('index.html')
    const body = /\n\s*body \{([^}]*)\}/.exec(t)?.[1] ?? ''
    expect(body).toContain('margin') // the rule was found
    expect(body).not.toMatch(/background/)
    expect(t).toMatch(/\n\s*html \{[^}]*background-image/)
  })

  it('Poki: BakedImg is an <img> (the DOM snapshot drops every canvas)', async () => {
    vi.resetModules()
    vi.stubEnv('VITE_APP_POKI', 'true')
    const { mount } = await import('@vue/test-utils')
    const BakedImg = (await import('@/components/atoms/BakedImg.vue')).default
    const w = mount(BakedImg, { props: { src: '/x.webp', width: 18, height: 18 }, attachTo: document.body })
    await nextTick()
    expect(w.find('canvas').exists()).toBe(false)
    const img = w.find('img').element as HTMLImageElement
    expect(img.getAttribute('src')).toBe('/x.webp')
    expect(img.style.width).toBe('18px')
    w.unmount()
  })
})
