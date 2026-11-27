<script setup lang="ts">
// ─── ForcedDarkModeModal ────────────────────────────────────────────────
//
// "Please turn off dark mode for this game" — shown while a forced dark-mode
// / colour overrider (Dark Reader, Chromium auto-dark, forced colours, …) is
// repainting the game. Mounted unconditionally in App.vue; visibility is
// purely `forcedDarkBlocking`, so it disappears BY ITSELF the moment the
// player turns the overrider off (the watcher re-checks on focus, tab return,
// DOM mutation, media-query change and a short retry ladder). No close
// button, no backdrop dismiss: the exits are "fix it" or the quiet
// "Continue at own risk" link.
//
// Why not FModal: FModal dismisses on a backdrop / header click, sits at z-50
// (under the splash and the story intro) and unmounts through a Vue
// `<Transition>` leave — which a frame-starved page never finishes, leaving a
// full-screen overlay behind (see `FLogoProgress.vue`). This notice borrows
// FModal's frame colours and unmounts on a plain `v-if` instead.
//
// Legibility with the overrider still ON: solid dark card, light text,
// `color-scheme: only dark` + `forced-color-adjust: none` on the subtree,
// no meaning carried by colour, no text in images.
//
// While up it takes the modal pause (sim frozen, tutorial coach-marks hidden).
// The CrazyGames / Poki lifecycle part of that pause is only claimed once the
// game has actually started (splash gone, intro no longer holding gameplay):
// on the boot path nothing has started yet, and the launch gameplayStart
// simply waits on `whenForcedDarkGuardClear()` instead.
import { computed, onBeforeUnmount, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useForcedDarkModeGuard } from '@/use/useForcedDarkModeGuard'
import { acquireModalOpen } from '@/use/useModalState'
import { introHoldsGameplay, introSplashGone } from '@/use/useIntro'

const { t } = useI18n()
const { result, isBlocking, canContinueAnyway, continueAnyway } = useForcedDarkModeGuard()

// Never translated: the flags page is English-only, and the URL must be exact.
const FLAG_URL: Record<string, string> = {
  chrome: 'chrome://flags/#enable-force-dark',
  edge: 'edge://flags/#enable-force-dark',
  opera: 'opera://flags/#enable-force-dark',
  brave: 'brave://flags/#enable-force-dark'
}

/** One "how to turn it off" line, picked from what was detected. */
const hint = computed(() => {
  const { kind, browser } = result.value
  switch (kind) {
    case 'dark-reader':
      return t('forcedDark.hint.darkReader')
    case 'chromium-auto-dark':
      if (browser === 'samsung') return t('forcedDark.hint.samsung')
      return t('forcedDark.hint.chromiumFlag', { flagUrl: FLAG_URL[browser] ?? FLAG_URL.chrome })
    case 'forced-colors':
      return browser === 'firefox' ? t('forcedDark.hint.firefoxColors') : t('forcedDark.hint.forcedColors')
    default: // night-eye, css-filter-invert, unknown-css-override
      return t('forcedDark.hint.extension')
  }
})

// Filter-mode overriders (Dark Reader Filter, invert extensions) invert the
// WHOLE page, this notice included. Inverting it back (the filter is its own
// inverse, near enough) shows the card in its real colours over a dark wash.
const uninvert = computed(() =>
  result.value.signals.some((s) => s.kind === 'css-filter-invert' && !s.prevented))

let release: (() => void) | null = null
watch(isBlocking, (on) => {
  if (on && !release) {
    const gameStarted = introSplashGone.value && !introHoldsGameplay.value
    release = acquireModalOpen({ firesGameplayLifecycle: gameStarted })
  }
  if (!on) { release?.(); release = null }
}, { immediate: true })
onBeforeUnmount(() => { release?.(); release = null })
</script>

<template lang="pug">
  Teleport(to="body")
    .fdm(
      v-if="isBlocking"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="fdm-title"
      aria-describedby="fdm-body"
      :data-kind="result.kind"
      :class="{ 'fdm--uninvert': uninvert }"
    )
      .fdm__backdrop
      .fdm__frame
        .fdm__card
          .fdm__icon(aria-hidden="true") 🌓
          h2#fdm-title.fdm__title {{ t('forcedDark.title') }}
          p#fdm-body.fdm__body {{ t('forcedDark.body') }}
          p.fdm__hint {{ hint }}
          p.fdm__waiting(aria-live="polite") {{ t('forcedDark.waiting') }}
          button.fdm__continue(
            v-if="canContinueAnyway"
            type="button"
            @click="continueAnyway"
          ) {{ t('forcedDark.continueAnyway') }}
</template>

<style scoped lang="sass">
// z-index: above everything the game draws — the splash (150) and its logo
// (200), the story intro (140), the prologue (58, own stacking context) and
// the ads-blocked notice (150). Loading carries on underneath: the guard gates
// gameplay, not boot.
.fdm
  position: fixed
  inset: 0
  z-index: 1000
  display: flex
  align-items: center
  justify-content: center
  padding: calc(1rem + env(safe-area-inset-top, 0px)) calc(1rem + env(safe-area-inset-right, 0px)) calc(1rem + env(safe-area-inset-bottom, 0px)) calc(1rem + env(safe-area-inset-left, 0px))
  color-scheme: only dark
  forced-color-adjust: none
  animation: fdm-in 0.2s ease-out

.fdm--uninvert
  filter: invert(1) hue-rotate(180deg)

@keyframes fdm-in
  from
    opacity: 0

.fdm__backdrop
  position: absolute
  inset: 0
  background: rgba(3, 9, 12, 0.88)

// The Rune & Gold window in plain colours (no painted art: a dark-mode override must not get to restyle an image here):
// dark teal stone, a gold inner line, the ink rim and the hard offset plate.
.fdm__frame
  position: relative
  width: 100%
  max-width: 27rem
  max-height: 100%
  display: flex
  &::before
    content: ''
    position: absolute
    inset: 0
    transform: translateY(0.5rem)
    border-radius: 1.5rem
    background: #050b12

.fdm__card
  position: relative
  width: 100%
  max-height: 100%
  overflow-y: auto
  padding: 1.4rem 1.25rem 0.75rem
  border: 4px solid #0b1622
  border-radius: 1.25rem
  background: linear-gradient(180deg, #1d4e55 0%, #123840 48%, #0b252c 100%)
  box-shadow: inset 0 0 0 2px #ffd23f, inset 0 0 0 4px #7a4306
  color: #e6fbf8
  text-align: center

.fdm__icon
  font-size: 2.6rem
  line-height: 1
  margin-bottom: 0.5rem

.fdm__title
  margin: 0 0 0.6rem
  font-size: 1.3rem
  font-weight: 900
  line-height: 1.2
  color: #ffd23f
  text-shadow: 0.08em 0em 0 #0b1622, -0.08em 0em 0 #0b1622, 0em 0.08em 0 #0b1622, 0em -0.08em 0 #0b1622, 0.057em 0.057em 0 #0b1622, -0.057em 0.057em 0 #0b1622, 0.057em -0.057em 0 #0b1622, -0.057em -0.057em 0 #0b1622, 0 0.1em 0 #0b1622
  overflow-wrap: break-word

.fdm__body
  margin: 0 0 0.75rem
  font-size: 1rem
  line-height: 1.35
  color: #e6fbf8

.fdm__hint
  margin: 0 0 0.75rem
  padding: 0.6rem 0.75rem
  border-radius: 0.6rem
  border: 1px solid #266068
  background: #0b1622
  font-size: 0.9rem
  line-height: 1.35
  color: #fff3b0
  overflow-wrap: anywhere   // a flag URL must wrap, never scroll the page sideways

.fdm__waiting
  margin: 0 0 0.25rem
  font-size: 0.8rem
  color: #8fb4b5

// A quiet text link, not a button: fixing the overrider is the primary path.
.fdm__continue
  appearance: none
  border: 0
  background: none
  padding: 0.5rem 0.75rem
  min-height: 44px
  font: inherit
  font-size: 0.8rem
  color: #8fb4b5
  text-decoration: underline
  cursor: pointer
  &:hover, &:focus-visible
    color: #cfeeea
</style>
