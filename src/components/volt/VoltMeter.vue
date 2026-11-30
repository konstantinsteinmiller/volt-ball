<script setup lang="ts">
/**
 * The Volt track and its readout, split out of the HUD so that a Volt tick
 * (the engine writes one several times a second) re-renders only this bar,
 * never the stage plate, the HUD buttons or their translated labels.
 *
 * Ruler ticks every 10 %, a cut fill, the cost ghost of the shot being charged,
 * debt / overcharge states and a shake on every hit.
 */
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { hud, tutor } from '@/game/volt/host'
import LevelProgress from './LevelProgress.vue'

const { t } = useI18n()
const ariaLabel = computed(() => t('volt.hud.volt'))

const fill = computed(() => Math.max(0, Math.min(100, hud.volt)))
const state = computed<'debt' | 'over' | 'low' | 'mid' | 'high'>(() =>
  hud.volt < 0 ? 'debt' : hud.volt > 100 ? 'over' : hud.volt <= 25 ? 'low' : hud.volt <= 55 ? 'mid' : 'high'
)
const readout = computed(() => {
  const v = Math.ceil(hud.volt)
  return hud.volt < 0 ? t('volt.hud.debt', { n: v }) : `${v}%`
})
/** The slice of the bar the charging shot will burn. */
const ghost = computed(() => {
  if (!hud.cost || hud.volt <= 0) return null
  const hi = Math.min(100, hud.volt)
  const lo = Math.max(0, hud.volt - hud.cost.amount)
  return { left: `${lo}%`, width: `${Math.max(0.6, hi - lo)}%`, debt: hud.cost.debt }
})

// The first-play coach keeps the bar hidden until the energy lesson, then the bar is BORN
// out of the ball: it flies from the ball's place on screen to its slot (tutorial.js).
const row = ref<HTMLElement | null>(null)
const birth = ref<{ x: string; y: string } | null>(null)
watch(() => tutor.bar, async (b) => {
  if (b !== 'birth') return
  await nextTick()
  const r = row.value?.getBoundingClientRect()
  if (!r) return
  birth.value = { x: `${Math.round(tutor.ballX - (r.left + r.width / 2))}px`, y: `${Math.round(tutor.ballY - (r.top + r.height / 2))}px` }
}, { immediate: true })
const onBirthEnd = (e: AnimationEvent): void => { if (e.animationName.includes('bar-birth')) birth.value = null }

// restart the shake animation on every hit
const shaking = ref(false)
watch(() => hud.hurtTick, () => {
  shaking.value = false
  requestAnimationFrame(() => { shaking.value = true })
})
</script>

<template lang="pug">
.volt-row(
  ref="row"
  :class="{ 'is-tut-hidden': tutor.bar === 'hidden', 'is-born': !!birth }"
  :style="birth ? { '--bx': birth.x, '--by': birth.y } : undefined"
  @animationend="onBirthEnd"
)
  .volt-track(
    :class="[`is-${state}`, { 'is-shaking': shaking }]"
    role="meter"
    :aria-label="ariaLabel"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-valuenow="fill"
    @animationend="shaking = false"
  )
    .volt-well
      .volt-fill(:style="{ width: `${fill}%` }")
      .volt-line(v-if="hud.threshold" :class="{ 'is-below': hud.volt < hud.threshold }" :style="{ left: `${hud.threshold}%` }")
      .volt-ghost(v-if="ghost" :class="{ 'is-debt': ghost.debt }" :style="{ left: ghost.left, width: ghost.width }")
    LevelProgress
  .volt-readout(:class="`is-${state}`") {{ readout }}
    span.over-mark(v-if="hud.over") ⚡
</template>

<style scoped lang="sass">
@use '@/assets/css/tech' as *

.volt-row
  flex: 1
  min-width: 4rem
  display: flex
  align-items: center
  gap: 0.6em

// first play: hidden until the energy lesson, then born out of the ball
.volt-row.is-tut-hidden
  visibility: hidden
  opacity: 0
.volt-row.is-born
  animation: bar-birth 0.85s cubic-bezier(0.2, 1.25, 0.35, 1) both
@keyframes bar-birth
  0%
    transform: translate(var(--bx), var(--by)) scale(0.08, 0.3)
    opacity: 0
    filter: brightness(3)
  25%
    opacity: 1
  70%
    filter: brightness(2)
  100%
    transform: none
    opacity: 1
    filter: none

.volt-track
  --track: var(--ui-cyan)
  +tech-track(var(--track), 0.4rem)
  position: relative
  flex: 1
  height: clamp(1rem, 3vmin, 1.5rem)
  // ruler ticks every 10 %
  &::after
    content: ''
    position: absolute
    inset: 0
    pointer-events: none
    background: repeating-linear-gradient(90deg, transparent 0 calc(10% - 1px), rgba(255, 255, 255, 0.28) calc(10% - 1px) 10%)
  &.is-debt
    --track: var(--ui-danger)
    animation: pulse 0.5s ease-in-out infinite
  &.is-over
    --track: var(--ui-gold)
    animation: pulse 0.3s ease-in-out infinite
  &.is-shaking
    animation: shake 0.25s linear

.volt-well
  position: absolute
  inset: 0
  +tech-track-fill(0.4rem)
  overflow: hidden

.volt-fill
  position: absolute
  inset: 0 auto 0 0
  transition: width 0.1s linear
  background: linear-gradient(90deg, var(--ui-cyan), var(--ui-cyan-hi) 55%, var(--ui-gold))
  // the gloss stripe along the top of the liquid
  &::after
    content: ''
    position: absolute
    inset: 0 0 55% 0
    background: linear-gradient(180deg, rgba(255, 255, 255, 0.45), transparent)
.is-mid .volt-fill
  background: linear-gradient(90deg, var(--ui-cyan), var(--ui-gold))
.is-low .volt-fill
  background: linear-gradient(90deg, var(--ui-danger), #ff9a3c)
.is-over .volt-fill
  background: linear-gradient(90deg, var(--ui-gold), #fff7c0, var(--ui-gold-hi))

.volt-ghost
  position: absolute
  top: 0
  bottom: 0
  background: repeating-linear-gradient(135deg, rgba(255, 255, 255, 0.85) 0 4px, rgba(255, 255, 255, 0.35) 4px 8px)
  &.is-debt
    background: repeating-linear-gradient(135deg, var(--ui-danger) 0 4px, #7a1028 4px 8px)

.volt-line
  // the Threshold line: platforms on this stage need Volt at or above it
  position: absolute
  top: -3px
  bottom: -3px
  width: 3px
  margin-left: -1.5px
  background: var(--ui-gold-hi)
  box-shadow: 0 0 6px var(--ui-gold), 0 0 0 1px rgba(0, 0, 0, 0.6)
  z-index: 2
  &.is-below
    background: var(--ui-danger-hi)
    box-shadow: 0 0 8px var(--ui-danger)
    animation: pulse 0.5s ease-in-out infinite

.volt-readout
  min-width: 3.4em
  text-align: right
  white-space: nowrap
  font-size: clamp(0.8rem, 2.8vmin, 1.3rem)
  color: var(--ui-gold-hi)
  text-shadow: var(--ui-text-outline), 0 0 10px rgba(255, 205, 0, 0.6)
  &.is-low, &.is-debt
    color: var(--ui-danger-hi)

@keyframes pulse
  0%, 100%
    filter: brightness(0.8)
  50%
    filter: brightness(1.5)
@keyframes shake
  0%, 100%
    transform: translateX(0)
  25%
    transform: translateX(-4px)
  50%
    transform: translateX(4px)
  75%
    transform: translateX(-2px)

@media (prefers-reduced-motion: reduce)
  .volt-track.is-shaking, .volt-track.is-debt, .volt-track.is-over
    animation: none
</style>
