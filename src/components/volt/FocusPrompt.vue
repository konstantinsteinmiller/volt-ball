<script setup lang="ts">
/**
 * "Click to continue" over a game that cannot hear the keyboard. Embedded in a portal page (an iframe), the keys go to the PAGE
 * until the player clicks into the game (game.js focuses on the first pointerdown). A desktop player who presses D first sees
 * nothing happen — the 0.6.1 fit test had 19 % of Spark's players leave without a single game press. So: while the game's
 * window has no focus for a moment (in an iframe, on a mouse device, the stage playing), say so; it clears on focus.
 * analytics: focus / prompt / S01 when it shows, focus / gained / S01 when the click came.
 */
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { voltGame } from '@/game/volt/host'
import { isVisibilityHidden } from '@/use/useGamePause'

const { t } = useI18n()
/** Unfocused this long before it shows (a focus that is merely late to arrive must not flash it). */
const SHOW_AFTER_MS = 1200
const POLL_MS = 400

const show = ref(false)
const embedded = (() => { try { return window.top !== window.self } catch { return true } })()
const mouse = typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches
let since = 0
let timer = 0
let prompted = false

const check = (): void => {
  const g = voltGame.value as unknown as { phase?: string, an?: { focus: (k: string) => void } } | null
  const playing = g?.phase === 'playing' && !isVisibilityHidden.value
  const focused = document.hasFocus()
  if (focused || !playing) {
    since = 0
    if (show.value) { show.value = false; if (focused) g?.an?.focus('gained') }
    return
  }
  since ||= performance.now()
  if (!show.value && performance.now() - since >= SHOW_AFTER_MS) {
    show.value = true
    if (!prompted) { prompted = true; g?.an?.focus('prompt') }
  }
}

/** After the click's own focus() has run (game.js focuses on pointerdown, in the capture phase). */
const soon = (): void => { window.setTimeout(check, 0) }

onMounted(() => {
  if (!embedded || !mouse) return
  timer = window.setInterval(check, POLL_MS)
  window.addEventListener('focus', check)
  window.addEventListener('pointerdown', soon, { capture: true, passive: true }) // the click that focuses: clear at once
})
onBeforeUnmount(() => {
  window.clearInterval(timer)
  window.removeEventListener('focus', check)
  window.removeEventListener('pointerdown', soon, { capture: true })
})
</script>

<template lang="pug">
  Transition(name="focus")
    .focus-prompt(v-if="show" role="status")
      span.mouse(aria-hidden="true")
      span {{ t('clickToContinue') }}
</template>

<style scoped lang="sass">
@use '@/assets/css/tech' as *

.focus-prompt
  position: absolute
  left: 50%
  top: 58%
  transform: translateX(-50%)
  z-index: 17
  pointer-events: none
  display: flex
  align-items: center
  gap: 1.4vmin
  max-width: calc(100vw - 32px)
  +tech-plate(var(--ui-gold), tech-fill(var(--ui-gold), 22%), 0.6rem)
  padding: 1.2vmin 3vmin
  font-size: clamp(0.95rem, 3vmin, 1.5rem)
  letter-spacing: 0.08em
  text-transform: uppercase
  color: var(--ui-gold-hi)
  text-shadow: var(--ui-text-outline)
  animation: focus-pulse 1.1s ease-in-out infinite

// a little mouse with its left button lit
.mouse
  position: relative
  flex: none
  width: 1.1em
  height: 1.6em
  border: 2px solid currentColor
  border-radius: 0.55em
  &::before
    content: ''
    position: absolute
    left: 0
    top: 0
    width: 50%
    height: 42%
    border-top-left-radius: 0.45em
    background: currentColor
    opacity: 0.85
  &::after
    content: ''
    position: absolute
    left: 50%
    top: 0
    width: 2px
    height: 42%
    background: currentColor

.focus-enter-active
  transition: opacity 0.3s
.focus-leave-active
  transition: opacity 0.12s
.focus-enter-from, .focus-leave-to
  opacity: 0

@keyframes focus-pulse
  50%
    filter: brightness(1.35)

@media (prefers-reduced-motion: reduce)
  .focus-prompt
    animation: none
</style>
