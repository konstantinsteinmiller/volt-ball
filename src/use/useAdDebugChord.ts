// ─── Hidden tester chords: force a REAL portal ad on demand ──────────────────
//
// Two badges on the duel HUD carry a hidden chord, 20 taps inside a rolling 20 s window:
//
//   • the LIFE STONE badge ("7/7")  → one interstitial        (kind 'interstitial')
//   • the FAITH badge (the ankh)    → one rewarded video      (kind 'rewarded')
//
// There is no other way to see a REAL portal ad on demand: every shipping placement is paced (`useBreakInterstitial`: nothing for the
// first 4 minutes of play, then one per 121 s, only after a result card; the rewarded ones only while the SDK reports one READY), so
// verifying the ad path on a device means playing for minutes and hoping the SDK fills. This is the tester's shortcut.
//
// Shipped in EVERY build, on purpose: a dev build has no real ad SDK, so a `DEV` gate would make it useless for the one thing it is for.
// Both badges carry no other tap handler, so nothing here is reachable by accident; a player would have to deliberately hammer a HUD
// counter twenty times inside twenty seconds.
//
// What this deliberately does NOT re-implement: it calls `showMidgameAd()` / `showRewardedAd()`, the same entry points every real
// placement uses, so the whole ad contract comes along (music hard-stopped, one-shots killed, `isAdShowing` flipped synchronously, the
// audio-drain wait, errors swallowed, the pause gate dropped and the music restarted in a `finally`). A debug path that opened an ad
// by another route would test something the players never run. On Poki neither chord bypasses the quiet period (see `useAdQuiet`).
//
// The interstitial must be charged to the cadence clock (`noteExternalInterstitial`): it bypasses the pacing by design, and without
// the charge the next result card could request one seconds later, inside the window the portal SDK rate-limits on.
// A granted rewarded chord pays what a real rewarded ad in this game pays: one Ma'at's Boon (via the hook the scene registers).

import { ref, type Ref } from 'vue'
import { adProviderName, showMidgameAd, showRewardedAd } from '@/use/useAds'
import { isAdShowing } from '@/use/useGamePause'
import { noteExternalInterstitial } from '@/use/useBreakInterstitial'

export type AdChordKind = 'interstitial' | 'rewarded'

/** Taps that must land inside the window to fire. Exported so the on-screen `N/20` readout and the tests stay in lockstep with the gate. */
export const AD_CHORD_TAP_THRESHOLD = 20
/** Rolling window the taps must fall inside. */
export const AD_CHORD_WINDOW_MS = 20_000
/** The counter stays hidden below this, so an idle double-tap on a badge never puts a mystery number on a player's HUD. */
export const AD_CHORD_HINT_AT = 5

// One physical touch fires pointerdown AND touchstart AND click within ~30-50 ms, and a badge may listen for several (cross-WebView
// reliability). Without this dedupe the chord would trip after seven real taps.
const COALESCE_MS = 60

interface Chord {
  taps: number[]
  lastTapAt: number
  timer: ReturnType<typeof setTimeout> | null
  count: Ref<number>
  firing: Ref<boolean>
}
const makeChord = (): Chord => ({ taps: [], lastTapAt: 0, timer: null, count: ref(0), firing: ref(false) })
const chords: Record<AdChordKind, Chord> = { interstitial: makeChord(), rewarded: makeChord() }

/** Reactive: taps inside the current window, per badge. Rendered as `N/20` from `AD_CHORD_HINT_AT` up. */
export const adChordTapCounts: Record<AdChordKind, Ref<number>> = { interstitial: chords.interstitial.count, rewarded: chords.rewarded.count }
/** Reactive: the interstitial chord's count (kept for the original single-chord API and its tests). */
export const adChordTapCount: Ref<number> = chords.interstitial.count
/** Reactive: true from the request until the ad has fully closed. */
export const isAdChordFiring: Ref<boolean> = chords.interstitial.firing
export const isRewardedChordFiring: Ref<boolean> = chords.rewarded.firing

/** What a granted rewarded chord pays (the scene registers it: one Ma'at's Boon). */
let rewardHook: (() => void) | null = null
export const setAdChordRewardHook = (fn: (() => void) | null): void => {
  rewardHook = fn
}

const trim = (c: Chord, now: number): void => {
  while (c.taps.length > 0 && now - c.taps[0]! > AD_CHORD_WINDOW_MS) c.taps.shift()
  c.count.value = c.taps.length
}

/** Re-trim when the OLDEST tap expires, so a half-finished chord's readout clears itself instead of sitting on the HUD until the next tap. */
const armLapse = (c: Chord): void => {
  if (c.timer !== null) clearTimeout(c.timer)
  c.timer = null
  const oldest = c.taps[0]
  if (oldest === undefined) return
  c.timer = setTimeout(() => {
    c.timer = null
    trim(c, Date.now())
    armLapse(c)
  }, Math.max(50, oldest + AD_CHORD_WINDOW_MS - Date.now()))
}

const resetChord = (c: Chord): void => {
  c.taps.length = 0
  c.count.value = 0
  if (c.timer !== null) clearTimeout(c.timer)
  c.timer = null
}

/** Request a midgame interstitial through the normal ad path. Never rejects (`showMidgameAd` swallows backend errors). */
export const fireDebugInterstitial = async (): Promise<void> => {
  const c = chords.interstitial
  if (c.firing.value) return
  c.firing.value = true
  console.info(`[ads/chord] ▶ debug interstitial requested (provider=${adProviderName})`)
  try {
    await showMidgameAd({ debug: true })
  } finally {
    c.firing.value = false
    noteExternalInterstitial()
    console.info('[ads/chord] ⏹ debug interstitial done')
  }
}

/** Request a rewarded video through the normal ad path; a granted one pays the registered reward. Resolves whether it was granted. */
export const fireDebugRewarded = async (): Promise<boolean> => {
  const c = chords.rewarded
  if (c.firing.value) return false
  c.firing.value = true
  console.info(`[ads/chord] ▶ debug rewarded requested (provider=${adProviderName})`)
  let granted = false
  try {
    granted = await showRewardedAd({ debug: true })
    if (granted) rewardHook?.()
  } finally {
    c.firing.value = false
    console.info(`[ads/chord] ⏹ debug rewarded done (granted=${granted})`)
  }
  return granted
}

/**
 * Register a tap on a chord trigger. Returns true when this tap reached the threshold and requested the ad.
 * `kind` defaults to the interstitial chord (the life stone badge).
 */
export const registerAdChordTap = (kind: AdChordKind = 'interstitial'): boolean => {
  const c = chords[kind]
  // An ad already on screen (this one, or any real placement): taps landing on the HUD behind an overlay must not queue another request.
  if (c.firing.value || isAdShowing.value || isRewardedChordFiring.value || isAdChordFiring.value) return false

  const now = Date.now()
  if (now - c.lastTapAt < COALESCE_MS) return false
  c.lastTapAt = now

  c.taps.push(now)
  trim(c, now)
  armLapse(c)
  if (c.taps.length < AD_CHORD_TAP_THRESHOLD) return false

  // Reset BEFORE firing: the ad holds the call stack for its whole lifetime, and a chord left armed would re-trigger on the first tap after it closes.
  resetChord(c)
  if (kind === 'rewarded') void fireDebugRewarded()
  else void fireDebugInterstitial()
  return true
}

/** Test-only: forget every buffered tap and the coalesce guard. */
export const resetAdDebugChord = (): void => {
  for (const c of Object.values(chords)) {
    resetChord(c)
    c.lastTapAt = 0
    c.firing.value = false
  }
  rewardHook = null
}
