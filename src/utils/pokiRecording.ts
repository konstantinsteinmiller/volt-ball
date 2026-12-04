/**
 * What Poki's playtest recorder films — and why it filmed black.
 *
 * The recorder in the PokiSDK core does NOT film the page. It streams CANVASES (`canvas.captureStream()` into a worker that
 * stretches every source over the whole video) and, optionally, lays a ~1 fps DOM snapshot on top (html-to-image of
 * `document.body`, canvases left out, body made transparent). Which canvases: the ones the game names with
 * `PokiSDK.playtestSetCanvas()`, else every visible canvas tied for the LARGEST CSS area. A pure DOM game (no canvas) falls
 * back to DOM-only snapshots, which is why this game's DOM-only predecessor recorded fine.
 *
 * This game's largest canvas is the full-window, transparent particle overlay. So on desktop the video was that canvas alone:
 * black, with the confetti (the 0.3.5 / 0.4.1 recordings). On a phone the playfield ties with it, so the course showed but the
 * DOM toolbar and HUD came out black.
 *
 * The fix (Poki builds only) has two parts:
 *   1. One invisible, full-window SOURCE canvas, handed to `playtestSetCanvas`. While the recorder is streaming it (it calls
 *      `captureStream` on it), each frame gets the page background (`[data-rec-bg]`, plus the body's) and every visible
 *      `canvas[data-rec-layer]` (playfield, particles) composited into it at its on-screen rect, so gameplay records at the
 *      recorder's full frame rate. Before and after recording nothing runs.
 *   2. The DOM (HUD, toolbar, modals) recorded on top, as Poki's own DOM snapshot: `playtestCaptureHtmlOnce()`, re-requested
 *      about once a second while the page changes. NOT `playtestCaptureHtmlOn()`: that continuous mode always rasterises
 *      through an SVG <foreignObject> image, which Chrome never treats as origin-clean, so its first snapshot fails with
 *      "non-origin-clean ImageBitmap transfer blocked" and the SDK switches DOM capture off for good. A one-shot capture is a
 *      "primary" one, and only primary captures fall back to PNG (which works). The snapshot drops every <canvas>, so on Poki
 *      the UI's painted icons are <img> (BakedImg, the wheel face), and everything the source canvas already paints is marked
 *      `data-poki-playtest-skip="true"` or kept transparent, so the snapshot does not cover the canvas layer.
 * `tools/poki-recorder/probe.mjs` runs Poki's real recorder on a build and checks the frames against the screen.
 */
import { bakedNow } from '@/utils/bakedImages'
import { isAwaitingPlayer, isGamePaused } from '@/use/useGamePause'

export const IS_POKI_BUILD = import.meta.env.VITE_APP_POKI === 'true'

interface PlaytestSdk {
  playtestSetCanvas?: (c: HTMLCanvasElement | HTMLCanvasElement[]) => void
  playtestCaptureHtmlOnce?: () => void
}

/** Composite cadence; the recorder samples its sources at 24 fps. */
let FRAME_MS = 1000 / 30
/** How often the background styles are re-read (the scene and its art change rarely). */
const STYLE_MS = 500
/**
 * DOM snapshot cadence. Each snapshot is the SDK's html-to-image pass on the main thread: it copies all ~700 computed
 * properties onto a clone of every node (~75 k style reads + writes here), serialises an SVG, rasterises it and PNG-encodes it.
 * The probe measured 0.5-1 s of long task per snapshot on the dev box (GPU or not), against ~2 ms/s for the whole canvas layer;
 * at one snapshot a second the recorded game fell from ~35 to ~18 fps. Only recorded sessions pay this (the recorder never
 * starts otherwise). So: every `PAUSED_MS` while the game is PAUSED (a modal, an ad, the pause menu: the UI is the content and
 * nothing moves), and during play only when the UI really changed: elements added/removed (toasts, banners) at most every
 * `PLAY_STRUCT_MS`, text/class changes (the score) at most every `PLAY_TEXT_MS`, otherwise every `PLAY_IDLE_MS`. Inline-style
 * writes (animations) do not count. The SDK serves a request on its own 1 s tick.
 */
const HTML_TICK_MS = 500
const PAUSED_MS = 1500
/** While the game waits for the player's tap (a turn-based duel is idle most of the time): a snapshot every 3 s, grown by the measured cost. */
const IDLE_MS = 3000
/** An idle snapshot this slow (ms of long task) is not worth the freeze: idle snapshots stop for good (a paused game still gets them). */
const IDLE_OFF_COST_MS = 8000
/** The DOM has been structurally quiet this long: the screen that is on show is the one that stays. */
const SETTLE_MS = 600
const PLAY_STRUCT_MS = 4000
const PLAY_TEXT_MS = 8000
const PLAY_IDLE_MS = 12000

let sdkRef: PlaytestSdk | null = null
let htmlTimer: ReturnType<typeof setInterval> | null = null
let htmlObserver: MutationObserver | null = null
let structDirty = true
let textDirty = true
let lastHtmlAt = -1e9
/** When the DOM last changed structurally: a snapshot of a screen that is still sliding in films the old card. */
let lastStructAt = 0
let canvas: HTMLCanvasElement | null = null
let ctx: CanvasRenderingContext2D | null = null
let tracks: MediaStreamTrack[] = []
let raf = 0
let lastPaint = 0

interface BgSpec { el: Element; color: string; src: string | null; tileW: number; tileH: number; posX: string; posY: string; repeat: boolean }
let bgs: BgSpec[] = []
let bgsAt = -1e9
const patterns = new Map<string, CanvasPattern>()

const urlOf = (bgImage: string): string | null => {
  const m = /url\(\s*["']?([^"')]+)["']?\s*\)/.exec(bgImage)
  return m?.[1] ?? null
}

const readBgs = (): void => {
  // the page backdrop is on <html> (index.html), outside the <body> the SDK snapshots
  const els: Element[] = [document.documentElement, document.body, ...Array.from(document.querySelectorAll('[data-rec-bg]'))]
  bgs = els.map((el) => {
    const s = getComputedStyle(el)
    const [tw, th] = s.backgroundSize.split(' ').map((v) => Number.parseFloat(v))
    const [px = '0%', py = '0%'] = (s.backgroundPosition.split(',')[0] ?? '').trim().split(/\s+/)
    return { el, color: s.backgroundColor, src: urlOf(s.backgroundImage), tileW: tw || 0, tileH: th || tw || 0, posX: px, posY: py, repeat: s.backgroundRepeat.startsWith('repeat') }
  })
  bgsAt = performance.now()
}

const offset = (pos: string, box: number, tile: number): number =>
  pos.endsWith('%') ? (box - tile) * (Number.parseFloat(pos) / 100) : Number.parseFloat(pos) || 0

const patternFor = (g: CanvasRenderingContext2D, img: HTMLImageElement, w: number, h: number): CanvasPattern | null => {
  const key = `${img.src}|${w}x${h}`
  let p = patterns.get(key)
  if (!p) {
    const tile = document.createElement('canvas')
    tile.width = Math.max(1, Math.round(w)); tile.height = Math.max(1, Math.round(h))
    tile.getContext('2d')?.drawImage(img, 0, 0, tile.width, tile.height)
    p = g.createPattern(tile, 'repeat') ?? undefined
    if (p) patterns.set(key, p)
  }
  return p ?? null
}

const visible = (el: Element): boolean => {
  const c = el as Element & { checkVisibility?: (o?: Record<string, boolean>) => boolean }
  return c.checkVisibility ? c.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : el.getClientRects().length > 0
}

const paint = (): void => {
  const c = canvas, g = ctx
  if (!c || !g) return
  const w = window.innerWidth, h = window.innerHeight
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
  if (performance.now() - bgsAt > STYLE_MS) readBgs()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.fillStyle = '#000'
  g.fillRect(0, 0, w, h)
  for (const b of bgs) {
    const page = b.el === document.body || b.el === document.documentElement
    if (!page && (!b.el.isConnected || !visible(b.el))) continue
    const r = page ? { left: 0, top: 0, width: w, height: h } : b.el.getBoundingClientRect()
    if (r.width <= 0 || r.height <= 0) continue
    if (b.color && b.color !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(b.color)) { g.fillStyle = b.color; g.fillRect(r.left, r.top, r.width, r.height) }
    const img = b.src ? bakedNow(b.src) : null
    if (!img) continue
    const tw = b.tileW || img.naturalWidth, th = b.tileH || img.naturalHeight
    if (!b.repeat) { g.drawImage(img, r.left + offset(b.posX, r.width, tw), r.top + offset(b.posY, r.height, th), tw, th); continue }
    const p = patternFor(g, img, tw, th)
    if (!p) continue
    p.setTransform(new DOMMatrix().translate(r.left + offset(b.posX, r.width, tw), r.top + offset(b.posY, r.height, th)))
    g.fillStyle = p
    g.fillRect(r.left, r.top, r.width, r.height)
  }
  const layers = document.querySelectorAll<HTMLCanvasElement>('canvas[data-rec-layer]')
  for (const l of layers) {
    if (!l.width || !l.height || !visible(l)) continue
    const r = l.getBoundingClientRect()
    if (r.width <= 0 || r.height <= 0 || r.right < 0 || r.bottom < 0 || r.left > w || r.top > h) continue
    try { g.drawImage(l, r.left, r.top, r.width, r.height) } catch { /* a context that is being restored: skip this frame */ }
  }
}

const live = (): boolean => tracks.some((t) => t.readyState !== 'ended')

/**
 * The SDK sizes its snapshot canvas by `window.devicePixelRatio`: 1170x2532 px on a 3x phone, ~1.2 s of main thread per
 * snapshot (probe-measured), for a video that is at most 640 px tall on mobile and 1280 px wide on desktop. So for a few
 * seconds after each request, a devicePixelRatio read that comes from Poki's CDN script answers 1. The game's own reads always
 * get the real ratio (it must render sharp), and outside those windows the getter only forwards.
 */
const CLAMP_MS = 5000
let clampUntil = 0
let clampInstalled = false
const installSnapshotDprClamp = (): void => {
  if (clampInstalled) return
  clampInstalled = true
  try {
    const own = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio')
    const proto = Object.getOwnPropertyDescriptor(Window.prototype, 'devicePixelRatio')
    const read = own?.get ?? proto?.get
    if (!read || (own && !own.configurable)) return
    Object.defineProperty(window, 'devicePixelRatio', {
      configurable: true,
      enumerable: own?.enumerable ?? true,
      get (this: Window) {
        const real = read.call(this) as number
        if (performance.now() > clampUntil) return real
        const st = new Error().stack ?? ''
        return st.includes('game-cdn.poki.com/scripts/') ? 1 : real
      },
      set: own?.set ?? proto?.set
    })
  } catch { /* snapshots stay at the display's ratio: slower, still correct */ }
}

/**
 * Back-off by measured cost. A snapshot is one long main-thread task whose length scales with the machine: ~0.6 s here, ~4.5 s on a CPU
 * 4x slower (the probe, `--cpu 4`: 4 fps with a 2.7 s worst frame against 48 fps without the recorder). Playtesters are exactly the
 * players on such machines and every playtest is recorded, so 0.4.6 froze the game for seconds at a time and 7 of 8 testers left inside
 * 35 s. Each snapshot's own long-task time is read back; the next in-play gap grows with it, and past `OFF_COST_MS` in-play snapshots stop
 * for good (a paused game still gets them: nothing moves, so a freeze costs no play).
 */
const OK_COST_MS = 250
const OFF_COST_MS = 1200
/** First snapshot only after this long, so the game's first seconds (loader hand-over, the first pull) are never frozen. */
const FIRST_HTML_MS = 8000
/** ... unless the game is waiting for the player's first tap (a duel opens that way): then the HUD is in the video right away, not after 8 s. */
const FIRST_IDLE_MS = 400
/**
 * Machine speed, measured before the first snapshot: the SDK's html-to-image pass copies every computed property of every node onto a
 * clone (getPropertyValue + setProperty, ~700 per node). This times the same work on a few nodes. The result is stored on
 * `window.__pokiRecCalibMs` for the probe. A machine this slow (see SLOW_CALIB_MS) gets in-play snapshots only rarely (SLOW_PLAY_MS): they would freeze it for seconds.
 */
export const calibrateSnapshotCost = (): number => {
  try {
    const nodes = Array.from(document.body.querySelectorAll('*')).slice(0, 12)
    const t0 = performance.now()
    const sink = document.createElement('div')
    for (const el of nodes) {
      const cs = getComputedStyle(el)
      for (let i = 0; i < cs.length; i++) { const p = cs[i]!; sink.style.setProperty(p, cs.getPropertyValue(p), cs.getPropertyPriority(p)) }
    }
    return performance.now() - t0
  } catch { return 0 }
}
const SLOW_CALIB_MS = 45 // 1x dev machine: 16-27 ms (snapshot 0.2-0.5 s); a 4x slower CPU reads ~100 ms (snapshot 4.4 s)
let playGapK = 1
let playHtmlOff = false
/** A game that is always in play still needs its HUD in the video: on a slow or busy machine the DOM snapshot comes only every SLOW_PLAY_MS. */
let slowMachine = false
const SLOW_PLAY_MS = 14000
let idleHtmlOff = false
/**
 * A device the game itself found slow (its reduced-effects tier is on: quality.js). A 0.7.1 playtest on a Mali-G71 phone ran at
 * 3–11 fps with the recorder on top: the recording copies the game canvas every frame and its DOM snapshot freezes an old phone for
 * seconds. So on such a device the copy runs at LOW_COST_FPS and in-play snapshots stop (a paused game still gets them: nothing moves).
 */
let lowCost = false
const LOW_COST_FPS = 10
const frameMs = (): number => (lowCost ? 1000 / LOW_COST_FPS : slowMachine ? 1000 / 15 : 1000 / 30)
/** Called by the scene when the game's graphics tier changes (VoltScene onLite). */
export const setRecordingLowCost = (on: boolean): void => {
  lowCost = !!on; FRAME_MS = frameMs()
  // for the recording probe (tools/poki-recorder/judge.mjs): a low-cost recording's HUD is stale by design, so it judges the canvas
  if (typeof window !== 'undefined') (window as unknown as { __pokiRecLowCost?: boolean }).__pokiRecLowCost = lowCost
}
/** What the last snapshot cost (ms of long task): the next one waits at least 4x that, so the recorder never holds the game more than a fifth of the time. */
let lastCostMs = 0
let pendingSince = 0
/** Long-task milliseconds since the last snapshot was requested: the SDK's pass is several tasks, so the SUM is what the player feels (the probe measures the same). */
let worstTask = 0
let taskObserver: PerformanceObserver | null = null
const observeTasks = (): void => {
  if (taskObserver || typeof PerformanceObserver === 'undefined') return
  try {
    taskObserver = new PerformanceObserver((list) => { for (const e of list.getEntries()) if (e.startTime >= pendingSince) worstTask += e.duration })
    taskObserver.observe({ type: 'longtask', buffered: false })
  } catch { taskObserver = null }
}
/** Judge the snapshot requested last (call before the next one): grows the in-play gap, or turns in-play snapshots off. */
const judgeLastSnapshot = (): void => {
  if (!pendingSince) return
  const cost = worstTask
  pendingSince = 0; worstTask = 0
  lastCostMs = cost
  if (cost >= IDLE_OFF_COST_MS) idleHtmlOff = true
  if (cost >= OFF_COST_MS) playHtmlOff = true
  else if (cost > OK_COST_MS) playGapK = Math.min(8, Math.max(playGapK, cost / OK_COST_MS))
}

const requestHtml = (): void => {
  judgeLastSnapshot()
  observeTasks()
  pendingSince = performance.now()
  worstTask = 0
  structDirty = false
  textDirty = false
  lastHtmlAt = performance.now()
  clampUntil = lastHtmlAt + CLAMP_MS
  // window.PokiSDK, not the object handed in: that was the loader shim, whose queue is only drained once, when the core lands
  const sdk = ((window as unknown as { PokiSDK?: PlaytestSdk }).PokiSDK) ?? sdkRef
  try { sdk?.playtestCaptureHtmlOnce?.() } catch { /* the recording keeps its canvas layer */ }
}

const startHtml = (): void => {
  if (htmlTimer) return
  installSnapshotDprClamp()
  if (typeof MutationObserver !== 'undefined') {
    htmlObserver = new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === 'childList') { if ([...m.addedNodes, ...m.removedNodes].some((n) => n.nodeType === 1)) { structDirty = true; lastStructAt = performance.now() } else textDirty = true }
        else textDirty = true
      }
    })
    htmlObserver.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'src', 'disabled'] })
  }
  const calib = calibrateSnapshotCost()
  ;(window as unknown as { __pokiRecCalibMs?: number }).__pokiRecCalibMs = calib
  if (calib >= SLOW_CALIB_MS) { slowMachine = true; FRAME_MS = frameMs() } // a slow (or busy) machine: a rare in-play DOM snapshot, half the composite rate
  const startedAt = performance.now()
  lastHtmlAt = startedAt
  htmlTimer = setInterval(() => {
    if (!live()) { stopHtml(); return }
    const now = performance.now()
    if (now - startedAt < (isAwaitingPlayer.value ? FIRST_IDLE_MS : FIRST_HTML_MS)) return // the first one is due FIRST_HTML_MS after the recorder starts
    if (pendingSince && now - pendingSince > 5000) judgeLastSnapshot() // the snapshot is done by now: read its cost before the next one is due
    const since = now - lastHtmlAt
    if (isGamePaused.value) { if (since >= PAUSED_MS) requestHtml(); return }
    // waiting for the player's tap: nothing moves, so the snapshot's freeze costs no play, even on a machine too slow for in-play snapshots
    if (isAwaitingPlayer.value) {
      // a screen changed (a story panel, the preview, a result card): the video must catch up soon, at a duty cycle of at most a third; otherwise a snapshot every few seconds
      const calm = since >= Math.max(IDLE_MS * Math.min(3, playGapK), 4 * lastCostMs)
      // ... and it is taken once the new screen has SETTLED (a card or banner mid-slide would be filmed half-way, and the next change is a whole gap away),
      // at the latest after twice the gap. The gap itself is 1.3x the last cost: the game is idle, so the freeze costs no play.
      const gap = Math.max(1000, 1.3 * lastCostMs)
      const changed = structDirty && since >= gap && (now - lastStructAt >= SETTLE_MS || since >= 2 * gap)
      if (!idleHtmlOff && (calm || changed)) requestHtml()
      return
    }
    if (playHtmlOff || lowCost) return
    if (slowMachine) { if (since >= SLOW_PLAY_MS * playGapK) requestHtml(); return }
    const k = playGapK
    if ((structDirty && since >= PLAY_STRUCT_MS * k) || (textDirty && since >= PLAY_TEXT_MS * k) || since >= PLAY_IDLE_MS * k) requestHtml()
  }, HTML_TICK_MS)
}

const stopHtml = (): void => {
  if (htmlTimer) clearInterval(htmlTimer)
  htmlTimer = null
  htmlObserver?.disconnect()
  htmlObserver = null
  structDirty = true
  textDirty = true
}

const loop = (t: number): void => {
  if (!live()) { raf = 0; tracks = []; stopHtml(); return }
  raf = requestAnimationFrame(loop)
  if (t - lastPaint < FRAME_MS) return
  lastPaint = t
  try { paint() } catch { /* never let the recording source break the game */ }
}

/**
 * Poki builds: mount the recording source and point the recorder at it. Call as soon as `window.PokiSDK` exists (the loader
 * shim queues both calls until the core is up, so they land before the recorder's first look for a canvas). Idempotent.
 */
export const startPokiRecordingSource = (sdk: PlaytestSdk | null | undefined): void => {
  if (!IS_POKI_BUILD || canvas || !sdk?.playtestSetCanvas || typeof document === 'undefined' || !document.body) return
  const c = document.createElement('canvas')
  c.id = 'poki-rec-source'
  c.setAttribute('aria-hidden', 'true')
  c.setAttribute('data-poki-playtest-skip', 'true')
  // full-window so the recorder's video, its pointer overlay and its DOM snapshot all share one frame; never seen by the player
  c.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;opacity:0;pointer-events:none;z-index:-1'
  c.width = window.innerWidth; c.height = window.innerHeight
  const native = HTMLCanvasElement.prototype.captureStream
  // the recorder calls this when it starts streaming us (and again after a relayout): that is the only time we paint
  c.captureStream = function (fps?: number): MediaStream {
    const s = native.call(this, fps)
    tracks.push(...s.getVideoTracks())
    paint()
    if (!raf) raf = requestAnimationFrame(loop)
    startHtml()
    return s
  }
  document.body.appendChild(c)
  canvas = c
  ctx = c.getContext('2d', { alpha: false })
  sdkRef = sdk
  try { sdk.playtestSetCanvas(c) } catch (e) { console.warn('[poki] playtestSetCanvas threw', e) }
}
