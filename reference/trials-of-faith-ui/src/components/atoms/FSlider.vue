<script setup lang="ts">
/**
 * Slider (Rune & Gold kit): the approved bar look (a two-band green pill inset
 * in the dark depth well) with the painted gem stud as the thumb, which swells
 * while it is held.
 */
import { computed, ref } from 'vue'
import { UI_ART } from '@/components/rune/uiKitArt'
import { uiTick } from '@/use/uiSound'

interface Props {
  modelValue: number
  min?: number
  max?: number
  step?: number
  label?: string
  colorFrom?: string
  colorTo?: string
  trackColor?: string
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: 50,
  min: 0,
  max: 100,
  step: 1
})

const emit = defineEmits(['update:modelValue'])
const held = ref(false)

const progress = computed(() => ((props.modelValue - props.min) / (props.max - props.min)) * 100)
const fill = computed(() => props.colorFrom || props.colorTo
  ? `linear-gradient(180deg, ${props.colorFrom ?? props.colorTo}, ${props.colorTo ?? props.colorFrom})`
  : undefined)

const updateValue = (event: Event): void => {
  const v = Number((event.target as HTMLInputElement).value)
  uiTick((v - props.min) / (props.max - props.min))
  emit('update:modelValue', v)
}
</script>

<template lang="pug">
  .rk-slider
    .rk-slider__label(v-if="label") {{ label }}
    .rk-slider__rail(:class="{ 'is-held': held }")
      .rk-slider__well
        .rk-slider__fill(:style="{ width: progress + '%', background: fill }")
      input(
        type="range"
        :min="min"
        :max="max"
        :step="step"
        :value="modelValue"
        :aria-label="label"
        @input="updateValue"
        @pointerdown="held = true"
        @pointerup="held = false"
        @pointercancel="held = false"
        @blur="held = false"
      )
      img.rk-slider__thumb(:src="UI_ART.stud" alt="" aria-hidden="true" draggable="false" :style="{ left: progress + '%' }")
</template>

<style scoped lang="sass">
@use '@/assets/css/rune-kit' as *

.rk-slider
  width: 100%
  padding: 0.6rem 0
  -webkit-tap-highlight-color: transparent

.rk-slider__label
  margin-bottom: 0.4rem
  +rk-display(var(--rk-t-md))
  text-transform: uppercase

.rk-slider__rail
  position: relative
  height: 2.4rem
  display: flex
  align-items: center
  margin: 0 1rem

.rk-slider__well
  position: absolute
  left: 0
  right: 0
  height: 1.45rem
  +rk-bar-well(3px)

.rk-slider__fill
  height: 100%
  +rk-bar-fill
  transition: width 60ms linear

.rk-slider__thumb
  position: absolute
  top: 50%
  width: 2.5rem
  height: 2.5rem
  // plain offsets, not `translate` (older WebViews drop individual transform properties)
  margin: -1.25rem 0 0 -1.25rem
  pointer-events: none
  filter: drop-shadow(0 0.14em 0 rgba(3, 9, 14, 0.7))
  transition: transform var(--rk-dur-3) var(--rk-ease-spring)
  .is-held &
    transform: scale(1.22)

input[type="range"]
  position: absolute
  inset: 0
  z-index: 2
  width: 100%
  height: 100%
  margin: 0
  opacity: 0
  cursor: pointer
  touch-action: manipulation
  -webkit-appearance: none
  background: transparent
  &::-webkit-slider-thumb
    -webkit-appearance: none
    width: 44px
    height: 44px
  &::-moz-range-thumb
    width: 44px
    height: 44px
    border: none
    background: transparent
</style>
