// ─── useForcedDarkModeGuard ──────────────────────────────────────────────
//
// Module singleton around `@/utils/forcedDarkModeGuard` (the user-level
// `forced-dark-mode-guard` skill). One watcher per page, however many modules
// read it. Leaf-level on purpose (vue, the detector and the pause gate only)
// so the portal
// bracket, the ad layer, the splash and the intro can all import it without
// cycles.
//
//   main.ts          startForcedDarkModeGuard({ onDetected, onContinueAnyway })
//                    — first thing in bootstrap(), before any SDK await
//   App.vue          <ForcedDarkModeModal />  (mounted unconditionally)
//   gates            whenForcedDarkGuardClear() in front of the launch
//                    gameplayStart (CG) and the intro's beat clock;
//                    `forcedDarkBlocking` inside the Poki / Playgama bracket
//                    expression and the ad entry points
//
// State model:
//   result          latest DetectionResult from the watcher
//   isBlocking      an override is live AND the player has not picked
//                   "Continue at own risk" for that override KIND
//   continuedKinds  in memory only, i.e. for this page load. Deliberately not
//                   sessionStorage / localStorage: CrazyGames QA rejects raw
//                   storage keys on its builds, YouTube Playables has no
//                   storage at all, and a reload is a cheap, honest re-ask —
//                   the player who fixed nothing sees the notice again and
//                   one tap gets them through.
//
// Capture switch: `?darkguard=off` (DEV builds only, like `?clean=1`) never
// starts the watcher, so the preview-video recorder can never frame the
// notice. `tools/preview-video/preview.config.mjs` sets it on every take.

import { computed, readonly, shallowRef, watch, type ComputedRef, type Ref } from 'vue'
import { isAudioPaused } from '@/use/useGamePause'
import {
  applyPreventionOptOuts,
  watchForcedDarkMode,
  type DetectionResult,
  type OverrideKind,
  type WatchOptions
} from '@/utils/forcedDarkModeGuard'

export interface StartOptions extends WatchOptions {
  /** Fired once per override kind per page load, when it is first seen live. */
  onDetected?: (r: DetectionResult) => void
  /** Fired when the player picks "Continue at own risk". */
  onContinueAnyway?: (r: DetectionResult) => void
  /** Never offer "Continue at own risk". Default false (see the skill's UX contract). */
  hardBlock?: boolean
}

/** DEV-only capture switch, resolved once at module load (see header). */
export const FORCED_DARK_GUARD_CAPTURE_OFF: boolean = import.meta.env.DEV && (() => {
  try { return new URLSearchParams(window.location.search).get('darkguard') === 'off' } catch { return false }
})()

const EMPTY: DetectionResult = { detected: false, kind: null, confidence: null, browser: 'other', signals: [] }

const result = shallowRef<DetectionResult>(EMPTY)
const continuedKinds = shallowRef<ReadonlySet<OverrideKind>>(new Set())
const hardBlock = shallowRef(false)
const hasFirstVerdict = shallowRef(false)
/** True when the guard will never run (capture switch) — every gate is open. */
const disabled = shallowRef(false)

let stopWatcher: (() => void) | null = null
let opts: StartOptions = {}
const reported = new Set<OverrideKind>()
const clearWaiters: (() => void)[] = []

/** True while the "turn off dark mode" notice is up and holding the game. */
export const forcedDarkBlocking: ComputedRef<boolean> = computed(() => {
  if (disabled.value) return false
  const r = result.value
  if (!r.detected || !r.kind) return false
  return hardBlock.value || !continuedKinds.value.has(r.kind)
})

/** No verdict to wait for: the guard is off (capture) or was never started
 *  (unit tests that mount a piece of the app on its own). */
const gateOpen = (): boolean =>
  disabled.value || stopWatcher === null || hasFirstVerdict.value

function flushWaiters(): void {
  if (!gateOpen() || forcedDarkBlocking.value) return
  clearWaiters.splice(0).forEach((fn) => {
    try { fn() } catch (e) { console.warn('[forced-dark-guard] waiter threw', e) }
  })
}

/** Idempotent. Call once, first thing in bootstrap(). */
export function startForcedDarkModeGuard(options: StartOptions = {}): void {
  if (stopWatcher || disabled.value || typeof window === 'undefined') return
  if (FORCED_DARK_GUARD_CAPTURE_OFF) {
    disabled.value = true
    flushWaiters()
    return
  }
  opts = options
  hardBlock.value = !!options.hardBlock
  applyPreventionOptOuts()
  // Re-check on the way back from a tab hide / portal pause / ad: the falling
  // edge of the audio pause gate, which on the Playgama (Playables) build is
  // fed by the Bridge instead of the banned Page Visibility API.
  const resumeSignal = (recheck: () => void): (() => void) =>
    watch(isAudioPaused, (paused, was) => { if (was && !paused) recheck() })
  stopWatcher = watchForcedDarkMode((r) => {
    result.value = r
    hasFirstVerdict.value = true
    if (r.detected && r.kind && !reported.has(r.kind)) {
      reported.add(r.kind)
      try { opts.onDetected?.(r) } catch (e) { console.warn('[forced-dark-guard] onDetected threw', e) }
    }
    flushWaiters()
  }, { resumeSignal, ...options })
}

export function stopForcedDarkModeGuard(): void {
  stopWatcher?.()
  stopWatcher = null
}

/**
 * Resolves once the guard has a verdict and nothing is blocking — checked at
 * CALL time, so a gate that asks while the notice is up waits for it. Use it
 * in front of the launch gameplayStart / the intro. `maxWaitMs` caps only the
 * wait for the FIRST verdict (a detector that never answers must not hold the
 * game hostage); a live block always waits.
 */
export function whenForcedDarkGuardClear(maxWaitMs = 1500): Promise<void> {
  return new Promise((resolve) => onForcedDarkGuardClear(resolve, maxWaitMs))
}

/**
 * Callback form of `whenForcedDarkGuardClear`: runs `cb` SYNCHRONOUSLY when the
 * gate is already open (so the splash-resolved edge keeps its exact ordering),
 * otherwise the moment it opens. Same `maxWaitMs` rule.
 */
export function onForcedDarkGuardClear(cb: () => void, maxWaitMs = 1500): void {
  if (gateOpen() && !forcedDarkBlocking.value) { cb(); return }
  clearWaiters.push(cb)
  if (!hasFirstVerdict.value) {
    setTimeout(() => {
      if (!hasFirstVerdict.value) { hasFirstVerdict.value = true; flushWaiters() }
    }, maxWaitMs)
  }
}

export interface ForcedDarkModeGuard {
  result: Readonly<Ref<DetectionResult>>
  isBlocking: ComputedRef<boolean>
  canContinueAnyway: ComputedRef<boolean>
  continueAnyway: () => void
}

export function useForcedDarkModeGuard(): ForcedDarkModeGuard {
  return {
    result: readonly(result) as Readonly<Ref<DetectionResult>>,
    isBlocking: forcedDarkBlocking,
    canContinueAnyway: computed(() => !hardBlock.value),
    continueAnyway: () => {
      const r = result.value
      if (hardBlock.value || !r.kind) return
      continuedKinds.value = new Set([...continuedKinds.value, r.kind])
      try { opts.onContinueAnyway?.(r) } catch { /* noop */ }
      flushWaiters()
    }
  }
}

/** Condensed, PII-free evidence for logs: `kind:confidence[:prevented]`. */
export const summariseSignals = (r: DetectionResult): string =>
  r.signals.map((s) => `${s.kind}:${s.confidence}${s.prevented ? ':prevented' : ''}`).join(',')

/** Test-only: drop every piece of module state. */
export const __resetForcedDarkGuardForTest = (): void => {
  stopForcedDarkModeGuard()
  result.value = EMPTY
  continuedKinds.value = new Set()
  hardBlock.value = false
  hasFirstVerdict.value = false
  disabled.value = false
  opts = {}
  reported.clear()
  clearWaiters.splice(0)
}

/** Test-only: feed a verdict as if the watcher had produced it. */
export const __setForcedDarkResultForTest = (r: DetectionResult): void => {
  result.value = r
  hasFirstVerdict.value = true
  flushWaiters()
}

/** Test-only: act as if the capture switch were on. */
export const __disableForcedDarkGuardForTest = (): void => {
  disabled.value = true
  flushWaiters()
}
