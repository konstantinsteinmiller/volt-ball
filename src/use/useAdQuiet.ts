// ─── Ad quiet period: no ad of any kind until the player has really played ───
//
// The first AD_QUIET_MS of PLAY are ad-free: no rewarded break, no interstitial, no first-load ad, no welcome-back x2.
//
// WHY IT COUNTS PLAY, NOT PAGE AGE. The first version measured `performance.now()` — the age of the document. A portal that loads the
// game iframe before the tester starts (Poki's playtest recorder, a preloaded tab, a slow device parked on the splash, a hidden tab)
// burns that clock with nobody playing, and the very first thing a recording then shows is an ad. So the clock here advances only
// while ALL of these hold:
//
//   • the player has made a real gesture on THIS document (a trusted pointer/touch/key event — a synthetic dispatch is not a player),
//   • the tab is visible and nothing pauses the game (modal, ad, platform pause),
//
// and it advances by at most MAX_STEP_MS per tick, so a suspended laptop or a throttled timer cannot jump it forward. It starts at 0
// on every page load (not persisted): every recording is one session.
//
// Zero game dependencies on purpose (only `vue` and the pause gate): the Poki SDK wrapper imports this too, and that wrapper is the
// last line of defence — see `pokiPlugin.ts`.

import { ref } from 'vue'
import { isGamePaused } from '@/use/useGamePause'

export const AD_QUIET_MS = 120_000

/** The longest a single tick may add. The timer fires every TICK_MS; anything much longer means the page was frozen or throttled. */
const TICK_MS = 500
const MAX_STEP_MS = 1500

// the unit-test runner starts every module seconds after page start and never plays: the quiet period is off there unless a test asks
const quietOff = (): boolean => !!import.meta.env.VITEST && !(globalThis as { __AD_QUIET_TEST__?: boolean }).__AD_QUIET_TEST__

let playedMs = 0
let gestured = false
let lastTickAt = 0
let timer: ReturnType<typeof setInterval> | null = null

/** True while no ad of any kind may be requested. Reactive: reward UI binds to it. */
export const adsQuiet = ref(!quietOff())

/** Milliseconds of play still owed before ads may start. 0 once the period is over. */
/** A tester's deliberate HUD chord (useAdDebugChord) opens the quiet period for a moment, so the ad it asks for is really requested. Never set in the Poki playtest build. */
let bypassUntil = 0
export const grantAdQuietBypass = (ms: number): void => { bypassUntil = Date.now() + ms }

export const adQuietLeftMs = (): number => (quietOff() || Date.now() < bypassUntil ? 0 : Math.max(0, AD_QUIET_MS - playedMs))

/** Quiet right now? Read at the moment of asking, not from the ref, so a stale ref can never let an ad through. */
export const isAdQuiet = (): boolean => adQuietLeftMs() > 0

const finish = (): void => {
  adsQuiet.value = false
  if (timer !== null) clearInterval(timer)
  timer = null
  removeGestureListeners()
}

const tick = (): void => {
  const now = performance.now()
  const dt = Math.min(MAX_STEP_MS, Math.max(0, now - lastTickAt))
  lastTickAt = now
  if (!gestured || isGamePaused.value) return
  playedMs += dt
  if (playedMs >= AD_QUIET_MS) finish()
}

const GESTURE_EVENTS = ['pointerdown', 'mousedown', 'touchstart', 'keydown'] as const
const onGesture = (e: Event): void => { if (e.isTrusted) noteAdQuietGesture() }
let listening = false

const removeGestureListeners = (): void => {
  if (!listening || typeof window === 'undefined') return
  listening = false
  for (const type of GESTURE_EVENTS) window.removeEventListener(type, onGesture, true)
}

/** The player has genuinely acted. Exported for the specs, where `dispatchEvent` cannot make a trusted event — never call it from a timer. */
export const noteAdQuietGesture = (): void => {
  if (gestured) return
  gestured = true
  lastTickAt = performance.now()
  removeGestureListeners()
}

/** Test seam: add played milliseconds as if the player had been playing. */
export const __advanceAdQuietForTests = (ms: number): void => {
  playedMs += ms
  if (playedMs >= AD_QUIET_MS) finish()
}

if (adsQuiet.value && typeof window !== 'undefined') {
  listening = true
  for (const type of GESTURE_EVENTS) window.addEventListener(type, onGesture, { capture: true, passive: true })
  lastTickAt = performance.now()
  timer = setInterval(tick, TICK_MS)
}
