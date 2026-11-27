<script setup lang="ts">
/**
 * ─── The candy button (Rune & Gold kit, roadmap #11) ────────────────────────
 *
 * ONE button for the whole game, shaped and outlined like the approved reference
 * ("BUY NOW!"): a rounded rectangle with a thin dark outline in its own colour
 * family, one smooth light-to-deep body, a darker lip along the bottom, two soft
 * light points near its top-left corner and white type with a dark outline.
 * Any tone (no sheen band, no glow), plus the kit's painted moss sprigs on its
 * shoulders.
 *
 *   tone   gold (primary) · sky (secondary) · rune · moss · ember · violet · stone
 *   size   sm · md · lg · xl          (font-size steps; never a transform scale)
 *   rewarded  the painted film badge leads the label: a video follows
 *
 * Feel: a jelly squash on press that springs back with an overshoot, a ring of
 * gold / cyan sparkles on every tap, a hop every few seconds with `attention`. A DISABLED button still
 * answers a tap: it wobbles "no" and plays the refusal thud, never `click`.
 *
 * Legacy props (`type`, `variant="brawl"`, `colorFrom/To`, `shadowColor`) keep
 * working so the Merge Idle War scenes that share this file need no edit.
 */
import { computed, ref } from 'vue'
import { UI_ART } from '@/components/rune/uiKitArt'
import icoMovieBase from '@/assets/ui-icons/movie.webp'
import { paintedUi } from '@/game/art/paintedArt'
import { uiSound } from '@/use/uiSound'

type Tone = 'gold' | 'sky' | 'rune' | 'moss' | 'ember' | 'violet' | 'stone'

interface Props {
  label?: string
  type?: 'primary' | 'secondary'
  tone?: Tone
  variant?: 'default' | 'brawl'
  isDisabled?: boolean
  colorFrom?: string
  colorTo?: string
  shadowColor?: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
  attention?: boolean
  rewarded?: boolean
  block?: boolean
  /** Shoulder sprigs (off for a row of small buttons). */
  sprigs?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  label: '',
  type: 'primary',
  variant: 'default',
  size: 'md',
  attention: false,
  rewarded: false,
  block: false,
  sprigs: true
})

const emit = defineEmits<{ click: [e: MouseEvent]; refused: [] }>()

/** The film badge of every rewarded button: the painted icon where it shipped (Art Desk, icons-ui-4), the base icon otherwise. */
const icoMovie = computed(() => paintedUi('movie') ?? icoMovieBase)
const toneOf = computed<Tone>(() => props.tone ?? (props.rewarded ? 'moss' : props.type === 'secondary' ? 'sky' : 'gold'))
const sizeOf = computed(() => (props.variant === 'brawl' && props.size === 'md' ? 'lg' : props.variant === 'brawl' && !props.size ? 'xl' : props.size))
const custom = computed(() => props.colorFrom || props.colorTo
  ? { '--g-hi': props.colorFrom ?? props.colorTo, '--g-mid': props.colorTo ?? props.colorFrom, '--g-lo': props.colorTo ?? props.colorFrom }
  : undefined)

const burst = ref(0)
const shaking = ref(false)
let shakeTimer: ReturnType<typeof setTimeout> | null = null

const onDown = (): void => {
  if (!props.isDisabled) burst.value++
}

const onClick = (e: MouseEvent): void => {
  if (props.isDisabled) {
    uiSound('ui-refuse')
    shaking.value = false
    if (shakeTimer) clearTimeout(shakeTimer)
    requestAnimationFrame(() => { shaking.value = true })
    shakeTimer = setTimeout(() => { shaking.value = false }, 460)
    emit('refused')
    return
  }
  uiSound('ui-tap')
  emit('click', e)
}

/** Eight sparkles on a ring, alternating far and near. */
const SPARKS = Array.from({ length: 8 }, (_, i) => {
  const a = (i / 8) * Math.PI * 2 + 0.3
  const r = i % 2 ? 1.7 : 2.6
  return { '--dx': `${(Math.cos(a) * r).toFixed(2)}em`, '--dy': `${(Math.sin(a) * r).toFixed(2)}em`, '--d': `${i * 12}ms` }
})
</script>

<template lang="pug">
  button.rk-btn(
    type="button"
    :class="['is-' + toneOf, isDisabled ? 'rk-tone-off' : 'rk-tone-' + toneOf, 'is-' + sizeOf, { 'is-block': block, 'is-disabled': isDisabled, 'is-shaking': shaking, 'is-attention': attention && !isDisabled }]"
    :style="custom"
    :aria-disabled="isDisabled ? 'true' : undefined"
    @pointerdown="onDown"
    @click="onClick"
  )
    span.rk-btn__body
      img.rk-btn__film(v-if="rewarded" :src="icoMovie" alt="" aria-hidden="true" draggable="false")
      span.rk-btn__label
        slot {{ label }}
      //- the sprigs live INSIDE the body, so they ride every hop, hover lift and press squash with it
      template(v-if="sprigs && sizeOf !== 'sm'")
        img.rk-btn__sprig.is-l(:src="UI_ART.stud" alt="" aria-hidden="true" draggable="false")
        img.rk-btn__sprig.is-r(:src="UI_ART.stud" alt="" aria-hidden="true" draggable="false")
    span.rk-burst(v-if="burst" :key="burst" aria-hidden="true")
      i(v-for="(s, i) in SPARKS" :key="i" :style="s")
</template>

<style scoped lang="sass">
@use '@/assets/css/rune-kit' as *

.rk-btn
  --btn-font: var(--rk-t-md)
  --btn-pad: 0.5em 1.3em
  --btn-min-h: var(--rk-touch)
  --btn-min-w: 6.5em
  position: relative
  display: inline-flex
  min-height: var(--btn-min-h)
  min-width: min(var(--btn-min-w), 100%)
  max-width: 100%
  padding: 0 0 0.3em
  border: 0
  background: none
  font-size: var(--btn-font)
  cursor: pointer
  touch-action: manipulation
  -webkit-tap-highlight-color: transparent
  vertical-align: middle
  +rk-focus
  &:focus-visible
    border-radius: var(--rk-r-lg)
  &.is-block
    display: flex
    width: 100%

  &.is-sm
    --btn-font: var(--rk-t-sm)
    --btn-pad: 0.4em 0.95em
    --btn-min-w: 4.5em
  &.is-lg
    --btn-font: var(--rk-t-lg)
    --btn-pad: 0.5em 1.5em
    --btn-min-h: 3.3rem
    --btn-min-w: 8em
  &.is-xl
    --btn-font: clamp(1.3rem, 6vw, 1.9rem)
    --btn-pad: 0.45em 1.7em
    --btn-min-h: 3.8rem
    --btn-min-w: 9em

  &.is-disabled
    cursor: not-allowed
    .rk-btn__label, .rk-btn__film
      opacity: 0.75
    .rk-btn__sprig
      filter: grayscale(1) brightness(0.8)

  &.is-shaking
    animation: rk-shake 0.42s var(--rk-ease-out)
  &.is-attention .rk-btn__body
    animation: rk-nudge 2.6s var(--rk-ease-out) infinite
    animation-play-state: var(--rk-idle)

.rk-btn__body
  position: relative
  display: flex
  flex: 1 1 auto
  align-items: center
  justify-content: center
  gap: 0.4em
  min-height: calc(var(--btn-min-h) - 0.3em)
  padding: var(--btn-pad)
  +rk-glossy(0.42em)
  +rk-light-points(1em)
  transition: transform var(--rk-dur-3) var(--rk-ease-jelly), filter var(--rk-dur-1)
  transform-origin: 50% 100%
  @media (hover: hover)
    .rk-btn:hover:not(.is-disabled) &
      filter: brightness(1.06)
      transform: translateY(-0.06em) scale(1.03)
  // pressed: squash and sink onto its lip
  .rk-btn:active:not(.is-disabled) &
    transform: translateY(0.12em) scale(1.06, 0.88)
    box-shadow: inset 0 -0.1em 0 var(--g-rim), 0 0.04em 0 var(--g-ink)
    transition-duration: 70ms
    transition-timing-function: ease-out

.rk-btn__label
  position: relative
  z-index: 1
  font-family: var(--rk-font-display)
  font-weight: 700
  font-size: 1em
  line-height: 1.12
  color: #fff
  // the reference's type: white, a firm outline in the tone's dark shade, a small hard drop
  // an outline of text-shadows, not -webkit-text-stroke + paint-order (Poki's recorder snapshot ignores paint-order: see _rune-kit.sass)
  text-shadow: rk-outline(0.055em, var(--g-ink)), 0 0.06em 0 var(--g-ink)
  letter-spacing: 0.02em
  text-align: center
  text-transform: uppercase
  white-space: normal
  text-wrap: balance
  overflow-wrap: normal
  min-width: 0
  & *
    font-family: inherit
  // slotted icon + text rows (the legacy watch-label) line up with the label
  :deep(.watch-label)
    display: inline-flex
    align-items: center
    gap: 0.4em

.rk-btn__film
  position: relative
  z-index: 1
  flex: 0 0 auto
  width: 1.7em
  height: 1.7em
  object-fit: contain
  filter: drop-shadow(0 0.08em 0 var(--g-ink))
  animation: rk-float 1.8s ease-in-out infinite
  animation-play-state: var(--rk-idle)

.rk-btn__sprig
  position: absolute
  z-index: 2
  // a gem stud capping each end of the button, centred on the rim so it merges into the border
  top: 50%
  width: 1.05em
  height: 1.05em
  margin-top: -0.55em
  pointer-events: none
  filter: drop-shadow(0 0.06em 0 rgba(3, 9, 14, 0.5))
  &.is-l
    left: -0.28em
  &.is-r
    right: -0.28em
</style>
