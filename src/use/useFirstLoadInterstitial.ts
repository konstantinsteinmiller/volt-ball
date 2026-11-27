// First-load interstitial orchestrator. Portal QA on GameDistribution +
// GameMonetize + GamePix requires an interstitial right after the game
// finishes loading ("show ads the first time after the game loads"). The
// fire is gated on TWO signals so it lands cleanly:
//
//   • Splash gone — flipped from `FLogoProgress` when the logo unmounts.
//     Without this, a fast SDK init would race the splash and the ad
//     would cover the loading screen.
//   • SDK reports a fillable interstitial — `isInterstitialReady` from
//     `useAds`. Avoids pausing the game just to hit a no-fill, and gives
//     a slow SDK init room to finish.
//
// Fires once per session. Other platform builds never call `arm()` so the
// module is inert (and the watcher is never installed).
import { watch } from 'vue'
import { isInterstitialReady, showMidgameAd } from '@/use/useAds'
import { noteExternalInterstitial } from '@/use/useBreakInterstitial'
import { forcedDarkBlocking } from '@/use/useForcedDarkModeGuard'
import { introActive } from '@/use/useIntro'

let armed = false
let splashGone = false
let fired = false

/** Fire the one first-load ad. Resolves once it has closed, no-filled or
 *  failed (`showMidgameAd` caps every await, so this always settles). */
const fire = (): Promise<void> => {
  fired = true
  // This ad bypasses the break cadence by design; seed its clock so the NEXT
  // break still owes a full gap from here instead of landing seconds later.
  return showMidgameAd()
    .catch((e) => console.warn('[first-load-ad] failed', e))
    .finally(() => noteExternalInterstitial())
}

const tryFire = (): void => {
  if (!armed || !splashGone || fired) return
  if (!isInterstitialReady.value) return
  // Never before / over the forced-dark notice; the watcher below retries
  // the moment it clears, so the placement is deferred, not lost.
  if (forcedDarkBlocking.value) return
  void fire()
}

/** How long the pre-roll waits for the SDK to report a fillable ad before the
 *  story starts without it. Covers a cross-origin SDK load on a slow line; a
 *  missed pre-roll is not lost — the watcher still fires after the story. */
export const PREROLL_READY_CAP_MS = 8_000

/**
 * GameMonetize PRE-ROLL: the first-load ad plays BEFORE the first-time story
 * intro, and the intro waits for it. Resolves when the ad has closed (or
 * no-filled), or — when no interstitial becomes ready within `readyCapMs` —
 * without an ad, so the story is never held hostage by a dead SDK. Resolves
 * at once when there is no intro to hold (a returning player: the watcher
 * fires the ad right after the splash instead), when nothing is armed, or when
 * the ad already fired.
 */
export const playPrerollBeforeIntro = (readyCapMs = PREROLL_READY_CAP_MS): Promise<void> => {
  if (!armed || fired || !introActive.value) return Promise.resolve()
  return new Promise<void>((resolve) => {
    let stop: (() => void) | null = null
    const timer = setTimeout(() => {
      stop?.()
      console.info('[first-load-ad] no fillable ad before the intro — starting it without one')
      resolve()
    }, readyCapMs)
    stop = watch([isInterstitialReady, forcedDarkBlocking], ([ready, blocked]) => {
      if (fired || !ready || blocked) return
      clearTimeout(timer)
      queueMicrotask(() => stop?.())
      void fire().then(resolve)
    }, { immediate: true })
    if (fired) stop()
  })
}

/** Install the SDK-readiness watcher. Idempotent — safe to call from
 *  multiple component setups. Only call on builds that actually need
 *  a first-load interstitial. */
export const armFirstLoadInterstitial = (): void => {
  if (armed) return
  armed = true
  watch([isInterstitialReady, forcedDarkBlocking], () => tryFire(), { immediate: true })
}

/** Mark the splash as gone. Triggers the fire if the SDK is already
 *  ready; otherwise the watcher set up in `arm()` catches the next
 *  flip. */
export const notifySplashGone = (): void => {
  if (splashGone) return
  splashGone = true
  tryFire()
}
