<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { uiSound } from '@/use/uiSound'

interface Option {
  value: string | number
  label: string
  /** The label's own language (BCP-47) and font stack — the language picker
   *  shows every autonym in its own script, whatever the UI language is. */
  lang?: string
  font?: string
}

interface Props {
  modelValue: string | number
  options: Option[]
  placeholder?: string
  label?: string
  maxHeight?: string
}

const props = withDefaults(defineProps<Props>(), {
  placeholder: 'SELECT...',
  maxHeight: '200px'
})

const emit = defineEmits(['update:modelValue'])

const isOpen = ref(false)
const dropdownRef = ref<HTMLElement | null>(null)

const selectedOption = computed(() => props.options.find(opt => opt.value === props.modelValue))
const selectedLabel = computed(() => selectedOption.value?.label ?? props.placeholder)

const openUp = ref(false)
const toggle = () => {
  if (!isOpen.value) {
    // open upward when the list would run under the modal footer / past the viewport
    const el = dropdownRef.value
    const host = el?.closest('.modal-content-slot') as HTMLElement | null
    const bottom = Math.min(host?.getBoundingClientRect().bottom ?? Infinity, window.innerHeight)
    const room = bottom - (el?.getBoundingClientRect().bottom ?? 0)
    const top = (host?.getBoundingClientRect().top ?? 0)
    openUp.value = room < parseInt(props.maxHeight) + 24 && (el?.getBoundingClientRect().top ?? 0) - top > room
  }
  isOpen.value = !isOpen.value
  uiSound('ui-tab')
}

const selectOption = (value: string | number) => {
  uiSound('ui-select')
  emit('update:modelValue', value)
  isOpen.value = false
}

// Close when clicking outside
const handleClickOutside = (event: MouseEvent) => {
  if (dropdownRef.value && !dropdownRef.value.contains(event.target as Node)) {
    isOpen.value = false
  }
}

onMounted(() => document.addEventListener('click', handleClickOutside))
onUnmounted(() => document.removeEventListener('click', handleClickOutside))
</script>

<template lang="pug">
  .rk-select(ref="dropdownRef" :class="{ 'is-open': isOpen }")
    .rk-select__label(v-if="label") {{ label }}
    button.rk-select__trigger(type="button" :aria-expanded="isOpen" @click="toggle")
      span.rk-select__value(
        :lang="selectedOption?.lang"
        :style="selectedOption?.font ? { fontFamily: selectedOption.font } : undefined"
      ) {{ selectedLabel }}
      span.rk-select__chev(aria-hidden="true")
        svg(width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round")
          path(d="m6 9 6 6 6-6")
    transition(name="rk-drop")
      .rk-select__menu(v-if="isOpen" :class="openUp ? 'is-up' : 'is-down'")
        .rk-select__scroll(:style="{ maxHeight: maxHeight }")
          button.rk-select__option(
            v-for="option in options"
            :key="option.value"
            type="button"
            :class="{ 'is-on': modelValue === option.value }"
            @click="selectOption(option.value)"
          )
            span(:lang="option.lang" :style="option.font ? { fontFamily: option.font } : undefined") {{ option.label }}
</template>

<style scoped lang="sass">
@use '@/assets/css/rune-kit' as *

.rk-select
  position: relative
  width: 100%

.rk-select__label
  margin: 0 0 0.3rem 0.2rem
  +rk-display(var(--rk-t-md))
  text-transform: uppercase
  text-align: left

.rk-select__trigger
  position: relative
  display: flex
  align-items: center
  justify-content: space-between
  gap: 0.6rem
  width: 100%
  min-height: var(--rk-touch)
  padding: 0.55rem 0.9rem
  cursor: pointer
  font-size: var(--rk-t-md)
  --g-hi: #3f7f86
  --g-mid: #286068
  --g-lo: #20525a
  --g-rim: #174047
  --g-ink: #06181c
  +rk-glossy(0.42em)
  +rk-light-points(1em)
  +rk-press(1.02, 0.94)
  +rk-focus

.rk-select__value
  min-width: 0
  overflow: hidden
  text-overflow: ellipsis
  white-space: nowrap
  +rk-display
  font-size: 1em

.rk-select__chev
  flex: none
  display: grid
  place-items: center
  width: 1.8rem
  height: 1.8rem
  border-radius: 50%
  border: 0.12em solid var(--rk-ink)
  background: var(--rk-grad-gold)
  color: var(--rk-ink)
  transition: transform var(--rk-dur-3) var(--rk-ease-spring)
  .is-open &
    transform: rotate(180deg)

.rk-select__menu
  position: absolute
  z-index: 5
  left: 0
  right: 0
  overflow: hidden
  +rk-panel(var(--rk-r-md))
  &.is-down
    top: calc(100% + 0.5rem)
  &.is-up
    bottom: calc(100% + 0.5rem)

.rk-select__scroll
  padding: 0.45rem
  +rk-scroll

.rk-select__option
  display: block
  width: 100%
  margin-bottom: 0.25rem
  padding: 0.55rem 0.8rem
  border: 0.12em solid transparent
  border-radius: var(--rk-r-sm)
  background: rgba(3, 9, 14, 0.25)
  cursor: pointer
  text-align: left
  +rk-display(var(--rk-t-md))
  transition: transform var(--rk-dur-2) var(--rk-ease-spring), background var(--rk-dur-1)
  &:last-child
    margin-bottom: 0
  @media (hover: hover)
    &:hover
      background: rgba(95, 242, 230, 0.16)
      transform: translateX(0.2rem)
  &.is-on
    border-color: var(--rk-ink)
    background: var(--rk-grad-gold)

.rk-drop-enter-active
  transition: transform 0.28s var(--rk-ease-spring), opacity 0.14s
.rk-drop-leave-active
  transition: transform 0.14s var(--rk-ease-in), opacity 0.12s
.rk-drop-enter-from, .rk-drop-leave-to
  opacity: 0
  transform: translateY(-0.6rem) scale(0.95)
</style>
