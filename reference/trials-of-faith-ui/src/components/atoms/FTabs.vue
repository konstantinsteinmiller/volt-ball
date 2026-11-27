<script setup lang="ts">
/**
 * Folder tabs (Rune & Gold kit) that sit FLUSH on the FModal panel under them,
 * the way zora-arena solved it: the row overlaps the panel's rim by
 * --tab-overlap, and the OPEN tab is the panel's own top: the same stone, its
 * gold frame line running up the tab's sides and over its top, and its colour
 * carried down over the rim (::after), so tab and panel read as one piece (no
 * gap, no floating gold block). Closed tabs stand a little lower in a darker
 * stone and tuck behind. The open tab wears the kit's painted gem stud.
 */
import { uiSound } from '@/use/uiSound'
import { UI_ART } from '@/components/rune/uiKitArt'

export interface TabOption {
  label: string
  value: string | number
  icon?: string
}

interface Props {
  modelValue: string | number | undefined
  options: TabOption[]
}

const props = defineProps<Props>()
const emit = defineEmits(['update:modelValue'])

const selectTab = (value: string | number): void => {
  if (value !== props.modelValue) uiSound('ui-tab')
  emit('update:modelValue', value)
}
</script>

<template lang="pug">
  .rk-tabs(role="tablist")
    button.rk-tab(
      v-for="tab in options"
      :key="tab.value"
      type="button"
      role="tab"
      :aria-selected="modelValue === tab.value"
      :class="{ 'is-on': modelValue === tab.value }"
      @click="selectTab(tab.value)"
    )
      span.rk-tab__shadow(aria-hidden="true")
      span.rk-tab__body
        img.rk-tab__icon(v-if="tab.icon" :src="tab.icon" alt="" draggable="false")
        span.rk-tab__label(v-else) {{ tab.label }}
      img.rk-tab__stud(v-if="modelValue === tab.value" :src="UI_ART.stud" alt="" aria-hidden="true" draggable="false")
</template>

<style lang="sass" scoped>
@use '@/assets/css/rune-kit' as *

.rk-tabs
  // how far the row reaches down over the panel's rim (its ink border + the gold / brown inner frame lines)
  --tab-overlap: 0.42rem
  // the panel's own top colour (+rk-panel's gradient at its top edge, under the cyan sheen)
  --tab-panel: #22565d
  --tab-gold: #ffd23f
  position: relative
  z-index: 3
  display: flex
  align-items: flex-end
  justify-content: flex-start
  gap: 0.25rem
  max-width: 100%
  // room above for the open tab's gem stud
  padding: 0.7em clamp(0.25rem, 2vw, 1rem) 0
  margin-bottom: calc(var(--tab-overlap) * -1)
  overflow-x: auto
  overflow-y: hidden
  scrollbar-width: none
  &::-webkit-scrollbar
    display: none
  // centred when the row fits, scrollable from its first tab when it does not
  > :first-child
    margin-left: auto
  > :last-child
    margin-right: auto

.rk-tab
  position: relative
  flex: 0 0 auto
  min-width: 3.25rem
  min-height: var(--rk-touch)
  // a closed tab stands lower than the open one
  margin-top: 0.3em
  // the rim the open tab paints over (and the closed ones stop short of)
  padding: 0 0 var(--tab-overlap)
  border: 0
  background: none
  cursor: pointer
  transition: transform var(--rk-dur-3) var(--rk-ease-spring)
  -webkit-tap-highlight-color: transparent
  +rk-focus
  &:focus-visible
    border-radius: var(--rk-r-md) var(--rk-r-md) 0 0
  &:active:not(.is-on)
    transform: scale(0.94)
  &.is-on
    z-index: 10
    margin-top: 0

// the hard ink plate under a closed tab (the open one has none: it is the panel)
.rk-tab__shadow
  position: absolute
  inset: 0 0 var(--tab-overlap)
  transform: translateY(0.18em)
  border-radius: var(--rk-r-md) var(--rk-r-md) 0 0
  background: var(--rk-ink)
  .is-on &
    display: none

.rk-tab__body
  position: relative
  display: flex
  align-items: center
  justify-content: center
  min-height: var(--rk-touch)
  box-sizing: border-box
  padding: 0.5rem clamp(0.9rem, 3.6vw, 1.4rem) 0.3rem
  border: var(--rk-line-thick) solid var(--rk-ink)
  border-bottom: 0
  border-radius: var(--rk-r-md) var(--rk-r-md) 0 0
  background: linear-gradient(180deg, #17434a 0%, #0f3036 100%)
  // a dim gold hairline inside the ink (the panel's own frame line, dimmed)
  box-shadow: inset 0 0 0 0.09em rgba(255, 210, 63, 0.35), inset 0 0.18em 0 rgba(255, 255, 255, 0.1)
  transition: filter var(--rk-dur-1)
  @media (hover: hover)
    .rk-tab:hover:not(.is-on) &
      filter: brightness(1.15)
  // The open tab IS the panel's top: its stone runs down over the panel rim (::after), the gold frame line runs up its
  // sides and over its top, and carries on down to meet the panel's own.
  .rk-tab.is-on &
    background: radial-gradient(120% 90% at 50% 0%, rgba(95, 242, 230, 0.16), transparent 70%), linear-gradient(180deg, #2a6a70 0%, var(--tab-panel) 100%)
    box-shadow: inset 0.13em 0 0 var(--tab-gold), inset -0.13em 0 0 var(--tab-gold), inset 0 0.13em 0 var(--tab-gold), inset 0 0.3em 0 rgba(255, 255, 255, 0.12)
    &::after
      content: ''
      position: absolute
      left: 0
      right: 0
      top: 100%
      height: calc(var(--tab-overlap) + 0.08rem)
      background: var(--tab-panel)
      box-shadow: inset 0.13em 0 0 var(--tab-gold), inset -0.13em 0 0 var(--tab-gold)

.rk-tab__label
  position: relative
  +rk-display
  font-size: clamp(0.82rem, 3.2vw, 1.05rem)
  text-transform: uppercase
  white-space: nowrap
  color: #a9cfd0
  .is-on &
    color: var(--rk-gold)

.rk-tab__icon
  width: 1.75rem
  height: 1.75rem
  object-fit: contain
  filter: drop-shadow(0 0.08em 0 var(--rk-ink))

// the open tab's gem stud on its top edge, popping in when the tab opens
.rk-tab__stud
  position: absolute
  z-index: 2
  left: 50%
  top: -0.62em
  width: 1.15em
  height: 1.15em
  margin-left: -0.575em
  pointer-events: none
  filter: drop-shadow(0 0.08em 0 rgba(3, 9, 14, 0.6))
  animation: rk-pop 0.4s var(--rk-ease-spring) both
</style>
