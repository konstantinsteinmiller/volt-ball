<script setup lang="ts">
/**
 * Touch pad for phones and tablets: a left/right pad under the left thumb and
 * four hexagon action buttons under the right (beam and burst are HOLD to
 * charge, dash and jump are taps). Pointer events with capture, so a thumb
 * that slides off a button still releases it. Hidden on fine-pointer devices.
 */
import { computed, reactive, type Directive } from 'vue'
import { useI18n } from 'vue-i18n'
import { hud, riding, tutor, voltGame } from '@/game/volt/host'
import { LEVELS } from '@/game/volt/levels.js'

const { t } = useI18n()
const pressed = new Set<string>()

// The joystick: a thumb on the base (or sliding off it: pointer capture) steers, the knob follows it and the game gets -1 / 0 / 1.
// A dead zone in the middle keeps a resting thumb from walking the hero; pushing past a third of the radius runs.
const DEAD = 0.28
const knob = reactive({ x: 0, y: 0, on: false })
let stickId = -1
const stick = (e: PointerEvent): void => {
  const el = e.currentTarget as HTMLElement
  const r = el.getBoundingClientRect(), R = r.width / 2
  let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + r.height / 2)
  const len = Math.hypot(dx, dy), reach = R * 0.62
  if (len > reach) { dx = dx / len * reach; dy = dy / len * reach }
  knob.x = dx; knob.y = dy
  voltGame.value?.setTouchMove(Math.abs(dx) / reach < DEAD ? 0 : Math.sign(dx))
}
const stickDown = (e: PointerEvent): void => {
  e.preventDefault()
  if (stickId >= 0) return
  stickId = e.pointerId; knob.on = true
  ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  stick(e)
}
const stickMove = (e: PointerEvent): void => { if (e.pointerId === stickId) stick(e) }
const stickUp = (e: PointerEvent): void => {
  if (e.pointerId !== stickId) return
  stickId = -1; knob.on = false; knob.x = knob.y = 0
  voltGame.value?.setTouchMove(0)
}
const hold = (which: 'beam' | 'radial', on: boolean, e: PointerEvent): void => {
  e.preventDefault()
  if (on === pressed.has(which)) return
  if (on) pressed.add(which); else pressed.delete(which)
  const el = e.currentTarget as HTMLElement
  el.classList.toggle('is-on', on)
  if (on) el.setPointerCapture?.(e.pointerId)
  voltGame.value?.setTouchHold(which, on)
}
const tap = (which: 'jump' | 'dash', e: PointerEvent): void => {
  e.preventDefault()
  if (which === 'jump') voltGame.value?.touchJump(); else voltGame.value?.touchDash()
}
// aboard the airship JUMP is HELD to climb, and says so
const flightStage = computed(() => !!(LEVELS as { id: number, flight?: unknown }[]).find((l) => l.id === hud.levelId)?.flight)
// a long word in some language ("SALTAR") must not run out of the hexagon: shrink the label until it fits the middle of the button
const vFit: Directive<HTMLElement> = {
  mounted: (el) => { fit(el); void document.fonts?.ready.then(() => fit(el)); new ResizeObserver(() => fit(el)).observe(el) }, updated: (el) => fit(el)
}
const fit = (el: HTMLElement): void => {
  if (!el.clientWidth) return
  el.style.fontSize = ''
  const room = el.clientWidth * 0.5
  const r = document.createRange(); r.selectNodeContents(el)
  let size = parseFloat(getComputedStyle(el).fontSize)
  for (let i = 0; i < 24 && size > 6 && r.getBoundingClientRect().width > room; i++) { size -= 0.5; el.style.fontSize = size + 'px' }
}

const rise = (on: boolean, e: PointerEvent): void => {
  e.preventDefault()
  const el = e.currentTarget as HTMLElement
  el.classList.toggle('is-on', on)
  if (on) { el.setPointerCapture?.(e.pointerId); voltGame.value?.touchJump() }
  voltGame.value?.setTouchRise(on)
}
</script>

<template lang="pug">
  .touch-controls
    .stick(
      data-coach="right"
      :data-coaching="tutor.coach === 'right' ? 'on' : undefined"
      role="slider"
      :aria-label="t('ui.forward')"
      @pointerdown="stickDown" @pointermove="stickMove" @pointerup="stickUp" @pointercancel="stickUp"
    )
      .stick-knob(:class="{ 'is-on': knob.on }" :style="{ transform: `translate(${knob.x}px, ${knob.y}px)` }")
    .actions
      button.act.is-beam(v-fit data-coach="beam" :data-coaching="tutor.coach === 'beam' ? 'on' : undefined" @pointerdown="hold('beam', true, $event)" @pointerup="hold('beam', false, $event)" @pointercancel="hold('beam', false, $event)") {{ riding ? t('volt.touch.punch') : t('volt.touch.beam') }}
      button.act.is-burst(v-fit data-coach="radial" :data-coaching="tutor.coach === 'radial' ? 'on' : undefined" @pointerdown="hold('radial', true, $event)" @pointerup="hold('radial', false, $event)" @pointercancel="hold('radial', false, $event)") {{ riding ? t('volt.touch.eject') : t('volt.touch.burst') }}
      button.act.is-dash(v-fit data-coach="dash" :data-coaching="tutor.coach === 'dash' ? 'on' : undefined" @pointerdown="tap('dash', $event)") {{ t('volt.touch.dash') }}
      button.act.is-jump(v-fit data-coach="jump" :data-coaching="tutor.coach === 'jump' ? 'on' : undefined" @pointerdown="rise(true, $event)" @pointerup="rise(false, $event)" @pointercancel="rise(false, $event)") {{ flightStage ? t('volt.touch.rise') : t('volt.touch.jump') }}
</template>

<style scoped lang="sass">
@use '@/assets/css/tech' as *

.touch-controls
  position: absolute
  inset: auto 0 0 0
  z-index: 12
  display: none
  justify-content: space-between
  align-items: flex-end
  padding: 2vmin calc(2vmin + env(safe-area-inset-right)) calc(2.2vmin + env(safe-area-inset-bottom)) calc(2vmin + env(safe-area-inset-left))
  pointer-events: none
  touch-action: none
  user-select: none
  -webkit-user-select: none
  button
    pointer-events: auto
    font-family: inherit // not the `font` shorthand: it would reset each button's own font-size
    touch-action: none

@media (pointer: coarse)
  .touch-controls
    display: flex

.stick
  pointer-events: auto
  position: relative
  width: clamp(7.5rem, 29vmin, 11.5rem)
  aspect-ratio: 1
  border-radius: 50%
  background: radial-gradient(circle, rgba(10, 18, 36, 0.35) 0 58%, rgba(77, 232, 255, 0.16) 60% 100%)
  border: var(--ui-rim-w) solid color-mix(in srgb, var(--ui-cyan) 70%, transparent)
  box-shadow: inset 0 0 1.2rem rgba(77, 232, 255, 0.18)
  touch-action: none
.stick-knob
  position: absolute
  inset: 50% auto auto 50%
  width: 46%
  aspect-ratio: 1
  margin: -23% 0 0 -23%
  border-radius: 50%
  background: radial-gradient(circle at 50% 35%, var(--ui-cyan-hi), #1f6f9c)
  border: var(--ui-rim-w) solid #e8fbff
  box-shadow: 0 0.2rem 0.8rem rgba(0, 0, 0, 0.5)
  pointer-events: none
  &.is-on
    filter: brightness(1.25)

// the first-play coach points at this button: it breathes (the ring and the finger are
// drawn by TutorialLayer over it, so a class churn here can never clobber them)
[data-coaching]
  animation: coach-breathe 0.9s ease-in-out infinite
@keyframes coach-breathe
  0%, 100%
    transform: scale(1)
    filter: brightness(1)
  50%
    transform: scale(1.1)
    filter: brightness(1.35)
@media (prefers-reduced-motion: reduce)
  [data-coaching]
    animation: none
    filter: brightness(1.3)

.actions
  display: grid
  grid-template-columns: repeat(2, auto)
  gap: 1.2vmin

.act
  width: clamp(6.1rem, 20.8vmin, 9.3rem)
  aspect-ratio: 1.1547
  display: flex
  align-items: center
  justify-content: center
  // the hexagon narrows toward its points: the label keeps to the middle 60 %
  font-size: clamp(0.8rem, 2.4vmin, 1.1rem)
  letter-spacing: 0
  padding: 0 18%
  text-transform: uppercase
  white-space: nowrap
  color: var(--ui-ink)
  &.is-on, &:active
    transform: scale(0.92)
    filter: brightness(1.3)
.is-jump
  +tech-hex(#e8fbff, radial-gradient(circle at 50% 35%, var(--ui-cyan-hi), #2a9fd0), var(--ui-rim-w))
.is-dash
  +tech-hex(#efe6ff, radial-gradient(circle at 50% 35%, #c9b4ff, #6a3fd0), var(--ui-rim-w))
.is-beam
  +tech-hex(#fff6c8, radial-gradient(circle at 50% 35%, var(--ui-gold-hi), #d9a400), var(--ui-rim-w))
.is-burst
  +tech-hex(#efe6ff, radial-gradient(circle at 50% 35%, #b08bff, #7a3fd0), var(--ui-rim-w))
</style>
