<script setup lang="ts">
/**
 * "Click to continue" over a game that cannot hear the keyboard. Embedded in a portal page (an iframe), the keys go to the PAGE
 * until the player clicks into the game (game.js focuses on the first pointerdown). A desktop player who presses D first sees
 * nothing happen — the 0.6.1 fit test had 19 % of Spark's players leave without a single game press. So: while the game's
 * window has no focus for a moment (in an iframe, on a mouse device, the stage playing), say so; it clears on focus.
 * analytics: focus / prompt / S01 when it shows, focus / gained / S01 when the click came, focus / never / S01 when the page was left
 * with the prompt up and no click ever came.
 *
 * (0.8.6 fit test, report action 4: still 24 % of the desktop players never moved 170 units from the spawn. The small plate low on the
 * screen was missed: it is now big, in the middle, pulsing, with the mouse and the arrow keys drawn, and the click that answers it
 * also rolls the ball a step — game.js NUDGE_S.)
 *
 * (0.9.0 fit test, report action 7: 44 players still never moved off Spark's spawn. The prompt now covers the whole game — a dim
 * layer over everything, the plate in its middle — while the frame has no focus; the attract loop in the world does the rest.)
 */
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { voltGame } from '@/game/volt/host'
import { isVisibilityHidden, onGameSuspended } from '@/use/useGamePause'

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
let gained = false

const check = (): void => {
  const g = voltGame.value as unknown as { phase?: string, an?: { focus: (k: string) => void } } | null
  const playing = g?.phase === 'playing' && !isVisibilityHidden.value
  const focused = document.hasFocus()
  if (focused || !playing) {
    since = 0
    if (show.value) { show.value = false; if (focused) { gained = true; g?.an?.focus('gained') } }
    return
  }
  since ||= performance.now()
  if (!show.value && performance.now() - since >= SHOW_AFTER_MS) {
    show.value = true
    if (!prompted) { prompted = true; g?.an?.focus('prompt') }
  }
}

/** The game went away (tab hidden or closed, the portal paused it) after the prompt showed and before any click came: that player
 *  never got in. (useGamePause owns the page's visibility: onGameSuspended is its edge.) */
const leaving = (): void => {
  if (!prompted || gained || neverSent) return
  neverSent = true
  ;(voltGame.value as unknown as { an?: { focus: (k: string) => void } } | null)?.an?.focus('never')
}
let neverSent = false
let offSuspend: (() => void) | null = null

/** After the click's own focus() has run (game.js focuses on pointerdown, in the capture phase). */
const soon = (): void => { window.setTimeout(check, 0) }

onMounted(() => {
  if (!embedded || !mouse) return
  timer = window.setInterval(check, POLL_MS)
  window.addEventListener('focus', check)
  window.addEventListener('pointerdown', soon, { capture: true, passive: true }) // the click that focuses: clear at once
  offSuspend = onGameSuspended(leaving)
})
onBeforeUnmount(() => {
  window.clearInterval(timer)
  window.removeEventListener('focus', check)
  window.removeEventListener('pointerdown', soon, { capture: true })
  offSuspend?.()
})
</script>

<template lang="pug">
  Transition(name="focus")
    .focus-cover(v-if="show")
      .focus-prompt(role="status")
        .row
          span.mouse(aria-hidden="true")
          span.label {{ t('clickToContinue') }}
        //- the arrow keys, drawn (the keys the game is waiting for)
        .keys(aria-hidden="true")
          span.key.up ▲
          span.key.left ◀
          span.key.down ▼
          span.key.right ▶
</template>

<style scoped lang="sass">
@use '@/assets/css/tech' as *

.focus-cover
  position: absolute
  inset: 0
  z-index: 17
  pointer-events: none // (the click that answers it goes through to the game)
  background: radial-gradient(ellipse at 50% 46%, rgba(8, 6, 16, 0.35) 0%, rgba(8, 6, 16, 0.72) 70%)

.focus-prompt
  position: absolute
  left: 50%
  top: 46%
  transform: translate(-50%, -50%)
  pointer-events: none
  display: flex
  flex-direction: column
  align-items: center
  gap: 2vmin
  max-width: calc(100vw - 32px)
  +tech-plate(var(--ui-gold), tech-fill(var(--ui-gold), 30%), 0.9rem)
  padding: 2.4vmin 5vmin
  font-size: clamp(1.3rem, 5.2vmin, 2.6rem)
  letter-spacing: 0.08em
  text-transform: uppercase
  color: var(--ui-gold-hi)
  text-shadow: var(--ui-text-outline), 0 0 16px rgba(255, 210, 58, 0.6)
  animation: focus-pulse 1.1s ease-in-out infinite
  .row
    display: flex
    align-items: center
    gap: 2vmin
  .label
    text-align: center

// the arrow keys: an inverted T of keycaps, the right one lit (the way the stage goes)
.keys
  display: grid
  grid-template-columns: repeat(3, 1.7em)
  grid-template-rows: repeat(2, 1.7em)
  gap: 0.25em
  font-size: clamp(0.8rem, 3.2vmin, 1.5rem)
  .key
    display: grid
    place-items: center
    border-radius: 0.3em
    border: 0.14em solid #120e1a
    background: #f4ecd6
    color: #26304a
    text-shadow: none
    box-shadow: 0 0.18em 0 #120e1a
  .up
    grid-column: 2
    grid-row: 1
  .left
    grid-column: 1
    grid-row: 2
  .down
    grid-column: 2
    grid-row: 2
  .right
    grid-column: 3
    grid-row: 2
    background: #ffd23a
    animation: key-press 0.9s ease-in-out infinite

@keyframes key-press
  50%
    transform: translateY(0.12em)
    box-shadow: 0 0.06em 0 #120e1a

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
    transform: translate(-50%, -50%) scale(1.06)

@media (prefers-reduced-motion: reduce)
  .focus-prompt, .keys .right
    animation: none
</style>
