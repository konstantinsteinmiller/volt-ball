<template lang="pug">
  //- ⚠️ NO `<Transition>` IN THIS COMPONENT — the fades are plain CSS classes
  //- and `setTimeout` owns every unmount. Vue's transition system schedules the
  //- `-leave-to` class inside a `requestAnimationFrame` and only unmounts on the
  //- resulting `transitionend`. A page that receives no animation frames during
  //- the ~0.5 s splash fade never gets that frame, so the element stays in
  //- `-leave-from -leave-active` at opacity 1 — and this backdrop is opaque,
  //- fixed, inset-0, z-150. The result is a featureless dark rectangle covering
  //- a perfectly healthy, running game, forever: the "black screen" reported
  //- from screenshot tools and playtest recordings. Frames stop exactly there
  //- for a background/occluded tab, a hidden or offscreen iframe, and any
  //- headless capture or session-recording harness that doesn't drive the
  //- compositor — and the logo (z-200) usually unmounts a frame earlier, which
  //- is why the stuck frame has no logo on it either.
  //-
  //- Timers fire in all of those cases (throttled to ~1 Hz when hidden, but they
  //- fire), so the splash now always clears — worst case it pops instead of
  //- fading. Anything added here that hides the game MUST stay timer-driven.
  div.splash-backdrop.no-os-ui(
    v-if="!backdropGone"
    :class="{ 'splash-backdrop--out': backdropHidden }"
    :style="backdropStyle"
  )
    //- the backdrop art is painted on a canvas (recorders and replays that drop CSS/img files still show it)

  //- Logo only renders during the loading sequence. Once `done` flips
  //- true (progress = 100% OR the 4s fallback fires), the logo fades out
  //- and unmounts — it deliberately does NOT shrink to the top-left
  //- corner like the previous splash flow.
  div.no-os-ui.splash-logo(
    v-if="!logoGone"
    ref="logoRef"
    class="fixed z-[200] top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
    :class="{ 'splash-logo--out': backdropHidden }"
  )
    div(class="relative flex flex-col items-center")
      div(:style="sizeStyle")
        BakedImg(:src="logoSrc" class="w-full h-full" aria-hidden="true")

      //- the painted Storm Ink bar (same drawings as the static splash in index.html), then the percentage
      div.absolute(class="flex flex-col items-center gap-1" style="top: 100%; margin-top: 52px")
        div.lb(:style="{ '--p': shown }" aria-hidden="true")
          //- the checkpoint stands at -5 % of the way; the hero charges as it rolls from there to the end
          img.lb-post(:src="postSrc" alt="" draggable="false")
          img.lb-frame(:src="barArt('frame')" alt="" draggable="false")
          div.lb-trough
            img.lb-fill(:src="barArt('fill')" alt="" draggable="false")
          div.lb-hero
            i.lh-f(v-for="n in 4" :key="n" :class="`lh-f${n - 1}`")
              img(:src="heroSrc" alt="" draggable="false")
        canvas.pct-canvas(ref="pctEl" width="160" height="44" :aria-label="shown + '%'")

      div.stuck-hint.mt-4(v-if="showStuckHint") {{ t('loading.tooLong') }}
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import useAssets from '@/use/useAssets'
import { prependBaseUrl } from '@/utils/function'
import { stopLoading, startGameplay } from '@/use/useCrazyGames'
import { armFirstLoadInterstitial, notifySplashGone, playPrerollBeforeIntro } from '@/use/useFirstLoadInterstitial'
import { notifyIntroSplashGone, whenIntroDone, whenIntroGameplay } from '@/use/useIntro'
import { onForcedDarkGuardClear } from '@/use/useForcedDarkModeGuard'

const { t } = useI18n()

import BakedImg from '@/components/atoms/BakedImg.vue'
import { markLoaderGone, sceneProgress, sceneReady } from '@/use/useSceneReady'
import { loadBaked } from '@/utils/bakedImages'
const logoSrc = prependBaseUrl('images/brand/volt-logo.webp')
// the percentage is drawn on a canvas too (DOM text is invisible to canvas-only recorders)
const pctEl = ref<HTMLCanvasElement | null>(null)
const drawPct = () => {
  const c = pctEl.value
  const g = c?.getContext('2d')
  if (!c || !g) return
  g.clearRect(0, 0, c.width, c.height)
  g.font = '900 30px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.lineWidth = 6; g.strokeStyle = '#120e1a'; g.strokeText(`${shown.value}%`, c.width / 2, c.height / 2)
  g.fillStyle = '#ffd23a'; g.fillText(`${shown.value}%`, c.width / 2, c.height / 2)
}

// Full-screen arena backdrop behind the loading logo. Bound inline (not a CSS
// url) so it goes through `prependBaseUrl` and resolves on base-path builds
// (e.g. GitHub Pages `/volt-ball/`). The `.splash-backdrop` colour stays
// as the fallback and shows through until the bitmap decodes.
// The same storm sky + halftone screen as the static splash (index.html), all CSS — nothing to download.
const backdropStyle = {
  background: 'radial-gradient(circle at 1px 1px, rgba(10, 8, 18, 0.55) 1px, transparent 1.5px) 0 0 / 7px 7px, radial-gradient(ellipse at 50% 40%, #3a4566 0%, #1d2438 48%, #0e101c 100%), #0e101c'
}

const { loadingProgress, preloadAssets } = useAssets()
// assets in is not enough: leaving then showed a blank screen for seconds on a slow device
// while the game scene was still parsing, so the splash also waits for its first frames
const progress = computed(() => loadingProgress.value)
const barArt = (k: string): string => prependBaseUrl(`images/art/ui/loadbar-${k}.webp`)
const heroSrc = prependBaseUrl('images/brand/load-hero.webp')
const postSrc = prependBaseUrl('images/art/prop/grid-charge.webp')
// what the player reads: the splash's own assets, then the first stage's paintings as they
// land (the bar must keep moving while the loader waits for them)
// Each phase of the boot owns a slice of the bar: the code itself (the static splash's creep, up to a third), the splash's
// own images, then the first stage's paintings, which are most of the wait. `ready` fills it.
const target = computed(() => {
  if (sceneReady.value && progress.value >= 100) return 100
  if (sceneProgress.value > 0) return 40 + sceneProgress.value * 0.56
  return 25 + progress.value * 0.15
})
// what the player reads: it walks to the target instead of snapping to it, keeps inching on while a phase reports nothing
// (a chunk downloading, a decode), and never runs backwards
const STEP_MS = 50
const MAX_PER_STEP = 3.5 // % per step: a sweep of the whole bar takes about a second and a half
const level = ref(0)
const shown = computed(() => Math.floor(level.value))
// where the static splash's creep had got to when the code arrived
const creptTo = (): number => {
  const fill = document.querySelector('#static-splash .splash-bar-fill')
  const m = fill ? /matrix\(([\d.]+)/.exec(getComputedStyle(fill).transform) : null
  return m ? Math.min(40, Number(m[1]) * 100) : 0
}
const advance = (finishing = false) => {
  const now = level.value
  if (finishing || target.value >= 100) { level.value = Math.min(100, now + MAX_PER_STEP * 2.5); return }
  const inch = now + Math.max(0, 94 - now) * 0.004
  level.value = Math.max(now, Math.min(now + MAX_PER_STEP, Math.max(target.value, inch)))
}
// redrawn at most ten times a second: one redraw per arriving sprite cost real startup time
let pctDue = false
watch(shown, () => { if (pctDue) return; pctDue = true; setTimeout(() => { pctDue = false; drawPct() }, 100) })

// The static splash (index.html) is the first thing a player sees and, on a slow machine, the only thing for seconds: it carries
// its own bar and percentage, fed from here (class `started` hands the bar from its CSS creep to these numbers). Plain DOM and a
// CSS variable: no component, no animation frame.
const feedStaticSplash = (pct: number) => {
  const el = document.getElementById('static-splash')
  if (!el) return
  const p = Math.max(0, Math.min(100, Math.round(pct)))
  el.classList.add('started')
  el.style.setProperty('--p', String(p))
  const label = el.querySelector('.splash-pct')
  if (label) label.textContent = `${p}%`
}
watch(shown, (v) => feedStaticSplash(v))
let pctTimer: ReturnType<typeof setInterval> | null = null
let barTimer: ReturnType<typeof setInterval> | null = null
onMounted(() => {
  drawPct()
  pctTimer = setInterval(drawPct, 800)
  barTimer = setInterval(() => {
    advance(done.value)
    if (level.value >= 100 && barTimer) { clearInterval(barTimer); barTimer = null }
  }, STEP_MS)
})
onUnmounted(() => { if (pctTimer) clearInterval(pctTimer); if (barTimer) clearInterval(barTimer) })

// Not before `preloadAssets()` runs: the loader's resting value is 100, which is not progress.
void preloadAssets()
level.value = creptTo()
feedStaticSplash(shown.value)

// First-load interstitial — GameMonetize and GamePix. Both portals' moderation
// requires an ad right after the game loads (GM's rejection text: "Ads should
// be shown the first time after the game loads"). This game has no Play
// button — it boots straight into the battle — so a first-PLAY placement
// would never fire; the post-splash readiness watcher is the only path, and
// it is the only first-ad path armed on either build.
// Every env read is a static literal so Rollup DCEs the entire branch (helper
// module included) on other platform builds — same pattern as the Playgama /
// GamePix loading signals further down.
if (import.meta.env.VITE_APP_GAMEPIX === 'true' || import.meta.env.VITE_APP_GAME_MONETIZE === 'true') {
  armFirstLoadInterstitial()
}

const done = ref(false)
const backdropHidden = ref(false)
// `*Gone` = removed from the DOM. `done` / `backdropHidden` only START the
// respective fade (a CSS class); a timer one fade-length later does the
// unmount. See the template header for why this is not a `<Transition>`.
const logoGone = ref(false)
const backdropGone = ref(false)
// Keep in sync with the two `transition-duration`s in the <style> block.
const LOGO_FADE_MS = 350
const BACKDROP_FADE_MS = 400
const showStuckHint = ref(false)
let stuckHintId: number | null = null
let logoGoneId: number | null = null
let backdropGoneId: number | null = null

// Start the fade → unmount one fade-length later. `+ 80 ms` of slack so a
// frame-starved page still gets the element out even if the CSS transition
// never visibly ran (it pops instead of fading — always better than a splash
// that outlives the game).
// the logo leaves WITH the backdrop, not before it: alone, the backdrop is a blank screen
watch(backdropHidden, (hidden) => {
  if (!hidden || logoGoneId !== null) return
  logoGoneId = window.setTimeout(() => { logoGone.value = true }, LOGO_FADE_MS + 80)
})
watch(backdropHidden, (hidden) => {
  if (!hidden || backdropGoneId !== null) return
  backdropGoneId = window.setTimeout(() => { backdropGone.value = true }, BACKDROP_FADE_MS + 80)
})

const viewportSize = ref(Math.min(window.innerWidth, window.innerHeight))
const logoRef = ref<HTMLElement | null>(null)

const onResize = () => {
  viewportSize.value = Math.min(window.innerWidth, window.innerHeight)
}

let settleFallbackId: number | null = null

onMounted(() => {
  window.addEventListener('resize', onResize)

  // the static splash (inline logo, no file to wait for) stays up until the painted logo here is drawn, so a slow connection never shows an empty dark screen
  const staticSplash = document.getElementById('static-splash')
  if (staticSplash) {
    const dropStatic = () => { staticSplash.classList.add('hidden'); setTimeout(() => staticSplash.remove(), 500) }
    void loadBaked(logoSrc).then(() => setTimeout(dropStatic, 150))
    setTimeout(dropStatic, 6000)
  }

  // Hard fallback so the splash always clears, even if the asset loader never reports 100% (offline / blocked images / dropped
  // requests). The level's art is now part of the load, so this waits long enough for a slow connection to finish it.
  // assets stuck: give up at 7 s. Assets in but the scene still parsing (a slow
  // device): keep the logo up, never longer than 20 s.
  settleFallbackId = window.setTimeout(() => {
    if (done.value) return
    if (progress.value < 100) done.value = true
    else settleFallbackId = window.setTimeout(() => { done.value = true }, 13000)
  }, 7000)
  stuckHintId = window.setTimeout(() => {
    if (!done.value) showStuckHint.value = true
  }, 8000)
})
onUnmounted(() => {
  window.removeEventListener('resize', onResize)
  if (settleFallbackId !== null) clearTimeout(settleFallbackId)
  if (stuckHintId !== null) clearTimeout(stuckHintId)
  if (logoGoneId !== null) clearTimeout(logoGoneId)
  if (backdropGoneId !== null) clearTimeout(backdropGoneId)
})

// the logo is 768×400 (≈1.92:1); it matches the static splash's min(70vmin, 384px) so the hand-over does not jump
const centeredSize = computed(() => Math.min(384, Math.floor(viewportSize.value * 0.7)))
const sizeStyle = computed(() => ({
  width: `${centeredSize.value}px`,
  height: `${Math.round(centeredSize.value / 1.92)}px`
}))

// `immediate: true` fires the handler with the current value the moment
// the watcher is set up. Without it, an asset loader that already reports
// 100% (instant boots, especially on localhost) never trips the watcher
// and the splash sits around for the full 4s `settleFallbackId` window.
watch([progress, sceneReady], ([val, ready]) => {
  if (val >= 100 && ready && !done.value) {
    setTimeout(() => { done.value = true }, 100)
  }
}, { immediate: true })

let cgLoadSignaled = false
const signalGameReadyToCG = () => {
  if (cgLoadSignaled) return
  cgLoadSignaled = true
  try {
    // Hot-loading is done and we boot straight into the arena → close the CG
    // loading phase AND flag gameplay as started. We deliberately do NOT pair a
    // gameplayStop() with the basic launch; only the CG full release stops it
    // on menus (see useModalGameplayGate). Both wrappers no-op off CrazyGames.
    stopLoading()
    // A first-timer's story intro is not gameplay: the launch gameplayStart()
    // waits for the player's first touch in the Last Stand prologue (or the
    // intro's end if they never touch it); immediate for everyone else.
    // Both wait behind the forced-dark notice ("please turn off dark mode"):
    // loadingStop above is NOT held — loading did finish — but play has not
    // started while that notice covers the game.
    onForcedDarkGuardClear(() => whenIntroGameplay(startGameplay))
  } catch (e) { console.warn('[FLogoProgress] CG ready-to-play failed', e) }
}

// Playgama's `game_ready` is certification-mandatory — fire it on the same
// splash-resolved edge as CG's loadingStop. The plugin guards the message
// internally so it fires once even if the watcher re-triggers.
//
// Gate uses the inline `import.meta.env.VITE_APP_*` literal (NOT the
// `isPlaygama` re-export from `useUser`) so Rollup can statically
// eliminate the dynamic-import branch on non-Playgama builds. The
// cross-module constant propagation isn't reliable enough for the
// re-exported `const` to be recognised as a build-time literal, and
// without DCE every build picks up a ~5 KB lazy `playgamaPlugin` chunk
// it never loads. Same pattern in `main.ts`.
let playgamaLoadSignaled = false
const signalGameReadyToPlaygama = () => {
  if (playgamaLoadSignaled) return
  if (import.meta.env.VITE_APP_PLAYGAMA !== 'true') return
  playgamaLoadSignaled = true
  void import('@/utils/playgamaPlugin').then(({ playgamaGameLoadingStop }) => {
    try { playgamaGameLoadingStop() }
    catch (e) { console.warn('[FLogoProgress] Playgama game_ready failed', e) }
  })
}

// Feed the Bridge's own loading logo. v2 moved this off the deleted
// `bridge.game` module onto `bridge.setGameLoadingProgress(percent)`, and the
// Bridge renders that overlay BY DEFAULT on every platform except Yandex/Y8
// (`disableLoadingLogo` in the config would suppress it). We deliberately keep
// it — it is Playgama's own branding on their own portal, and suppressing a
// portal's loading UI is the kind of deviation a reviewer notices — but an
// overlay stuck at 0% while our splash loads underneath is worse than no
// overlay, so it gets the real number.
//
// Rounded + deduped: `progress` ticks on every asset, and each report walks
// the Bridge's DOM overlay.
let playgamaProgressPromise: Promise<typeof import('@/utils/playgamaPlugin')> | null = null
let lastReportedProgress = -1
if (import.meta.env.VITE_APP_PLAYGAMA === 'true') {
  watch(progress, (val) => {
    const pct = Math.max(0, Math.min(100, Math.round(val)))
    if (pct === lastReportedProgress) return
    lastReportedProgress = pct
    if (!playgamaProgressPromise) playgamaProgressPromise = import('@/utils/playgamaPlugin')
    void playgamaProgressPromise
      .then(({ playgamaSetLoadingProgress }) => playgamaSetLoadingProgress(pct))
      .catch(() => undefined)
  }, { immediate: true })
}

// GamePix's `gameLoaded` is the analogous certification-critical edge —
// the toolkit's pause/resume self-test requires a complete
// `customLoading → gameLoading(0..100) → gameLoaded` chain or
// `processLoadingEvent` dies on every pause click. The plugin guards the
// `gameLoaded` fire internally so re-triggering is harmless. Same
// `import.meta.env` literal pattern as the Playgama branch above so
// non-GamePix builds DCE the dynamic-import entirely.
let gamepixLoadSignaled = false
const signalGameReadyToGamepix = () => {
  if (gamepixLoadSignaled) return
  if (import.meta.env.VITE_APP_GAMEPIX !== 'true') return
  gamepixLoadSignaled = true
  void import('@/utils/gamepixPlugin').then(({ gamePixGameLoadingStop }) => {
    try { gamePixGameLoadingStop() }
    catch (e) { console.warn('[FLogoProgress] GamePix gameLoaded failed', e) }
  })
}

// Yandex's `LoadingAPI.ready()` is certification-mandatory — fire it on the
// same splash-resolved edge as CG / Playgama / GamePix. Cert text: "At the
// moment when the user can start playing the game, the LoadingAPI.ready()
// method from Game Ready must be called." The plugin guards the call
// internally so re-triggering is harmless. Same `import.meta.env` literal
// pattern as the platform branches above so non-Yandex builds DCE the
// dynamic-import entirely.
let yandexLoadSignaled = false
const signalGameReadyToYandex = () => {
  if (yandexLoadSignaled) return
  if (import.meta.env.VITE_APP_YANDEX !== 'true') return
  yandexLoadSignaled = true
  void import('@/utils/yandexPlugin').then(({ yandexLoadingReady }) => {
    try { yandexLoadingReady() }
    catch (e) { console.warn('[FLogoProgress] Yandex LoadingAPI.ready failed', e) }
  })
}

// Poki's `gameLoadingFinished()` is the ONE strictly-required SDK call — every
// byte transferred before it counts toward the load-size metric P4D reports.
// Same splash-resolved edge as CG's `loadingStop` / Playgama's `game_ready` /
// GamePix's `gameLoaded` / Yandex's `LoadingAPI.ready()`; the plugin guards it
// internally so a re-trigger is harmless.
//
// `notifyPortalGameLive()` rides along on the same edge: this game boots straight
// into a live arena, so "the splash is gone" IS "the simulation is running".
// That opens the gameplay bracket — which the plugin then HOLDS until the
// player's first trusted gesture, so nothing is reported for a player who has
// not touched anything yet. See `usePortalGameplay.ts`.
//
// Same `import.meta.env` literal pattern as the branches above so non-Poki
// builds DCE the dynamic import entirely (this component is in the obfuscator's
// exclude list, which is what keeps the `'@/…'` specifier resolvable).
let pokiLoadSignaled = false
const signalGameReadyToPoki = (clearedAtMs: number) => {
  if (pokiLoadSignaled) return
  if (import.meta.env.VITE_APP_POKI !== 'true') return
  pokiLoadSignaled = true
  void import('@/utils/pokiPlugin').then(({ pokiGameLoadingFinished, pokiReportLoad }) => {
    try { pokiGameLoadingFinished() }
    catch (e) { console.warn('[FLogoProgress] Poki gameLoadingFinished failed', e) }
    // how long the loading screen held the player, and whether they were looking at the tab meanwhile (Poki's recordings show
    // "Game tab in background" without saying whether the game made them wait)
    try { pokiReportLoad(clearedAtMs) }
    catch (e) { console.warn('[FLogoProgress] Poki load report failed', e) }
  })
  void import('@/use/usePortalGameplay').then(({ notifyPortalGameLive }) => {
    try { notifyPortalGameLive() }
    catch (e) { console.warn('[FLogoProgress] Poki game-live signal failed', e) }
  })
}

watch(done, (isDone) => {
  if (isDone) {
    const clearedAtMs = performance.now() // since navigation start: HTML, bundle and level art all count
    setTimeout(() => {
      backdropHidden.value = true
      markLoaderGone() // background art and sounds may start now
      signalGameReadyToCG()
      signalGameReadyToPlaygama()
      signalGameReadyToGamepix()
      signalGameReadyToYandex()
      signalGameReadyToPoki(clearedAtMs)
      // Starts the first-time story intro's beat clock (no-op for returning
      // players — nothing is showing). Held while the forced-dark notice is
      // up, so a first-timer's story never plays behind it. On GameMonetize
      // the story also waits for the pre-roll: GM's moderation wants the ad
      // right after load, and the story must not run underneath it.
      onForcedDarkGuardClear(() => {
        if (import.meta.env.VITE_APP_GAME_MONETIZE === 'true') {
          void playPrerollBeforeIntro().finally(notifyIntroSplashGone)
        } else {
          notifyIntroSplashGone()
        }
      })
      // Triggers the GameMonetize / GamePix first-load interstitial (no-op on
      // other builds — the orchestrator was never armed). Runs alongside the platform
      // `game_ready` / `gameLoaded` signals so the ad lands immediately once
      // the splash is gone and the SDK is fillable — or, for a first-timer,
      // once the story intro ends: no ad before or on top of the story.
      // Also behind the forced-dark notice: no ad before or over it.
      onForcedDarkGuardClear(() => whenIntroDone(notifySplashGone))
    }, 150)
  }
})
</script>

<style scoped lang="sass">
.no-os-ui
  caret-color: transparent
  user-select: none
  -webkit-user-select: none
  -webkit-touch-callout: none
  -webkit-tap-highlight-color: transparent

  &, & *
    -webkit-user-drag: none

.percentage-text
  font-size: 1.2rem
  font-weight: bold
.splash-bg-canvas
  position: absolute
  inset: 0
  width: 100%
  height: 100%
  pointer-events: none
.pct-canvas
  width: 80px
  height: 22px
// the painted bar (Art Desk): the frame, the lightning fill growing from the left, the hero riding the tip.
// No transitions: all follow `--p` (stepped every 50 ms) in the same frame, so the hero never trails the fill
.lb
  position: relative
  width: min(64vmin, 340px)
  aspect-ratio: 670 / 110
.lb-frame
  position: absolute
  inset: 0
  width: 100%
  height: 100%
.lb-trough
  position: absolute
  left: 11.2%
  top: 32%
  width: 77.6%
  height: 40%
  overflow: hidden
.lb-fill
  position: absolute
  inset: 0
  width: 100%
  height: 100%
  // grown the same way as the static splash's, so the hand-over does not change its colours
  transform-origin: 0 50%
  transform: scaleX(calc(var(--p, 0) / 100))
.lb-post
  position: absolute
  left: -5%
  bottom: 22%
  height: 150%
  width: auto
  transform: translateX(-50%)
// four charge states stacked, each fading in over the one before
.lb-hero
  position: absolute
  bottom: -12%
  left: calc(11.2% + 77.6% * var(--p, 0) / 100)
  width: 22.5%
  aspect-ratio: 1
  transform: translateX(-50%)
  pointer-events: none
.lh-f
  position: absolute
  inset: 0
  display: block
  overflow: hidden

  img
    position: absolute
    top: 0
    left: 0
    width: 400%
    height: 100%
    max-width: none
.lh-f1
  opacity: clamp(0, calc((var(--p, 0) - 18) / 12), 1)

  img
    left: -100%
.lh-f2
  opacity: clamp(0, calc((var(--p, 0) - 48) / 12), 1)

  img
    left: -200%
.lh-f3
  opacity: clamp(0, calc((var(--p, 0) - 82) / 10), 1)

  img
    left: -300%

// The two fades below are the former `splash-fade` / `logo-fade` <Transition>
// leaves, re-expressed as state classes. Same durations, same easing, same
// end state — but the element's removal is a `setTimeout`, not a
// `transitionend` that a frame-starved page never delivers.
.splash-backdrop
  position: fixed
  inset: 0
  z-index: 150
  background-color: #0e101c
  background-repeat: repeat
  background-position: center
  background-size: 400px 400px
  transition: opacity 0.4s ease-out

.splash-backdrop--out
  opacity: 0
  pointer-events: none

.splash-logo
  transition: opacity 0.35s ease-out, transform 0.35s ease-out

.splash-logo--out
  opacity: 0
  transform: translate(-50%, -50%) scale(0.85)
  pointer-events: none

.stuck-hint
  color: rgba(255, 200, 0, 0.85)
  font-size: 0.9rem
  text-align: center
  max-width: 80vw
</style>
