<script setup lang="ts">
/**
 * ─── The window (Rune & Gold kit, roadmap #11) ──────────────────────────────
 *
 * A carved rune-stone panel inside a gold inner frame, the four PAINTED corner
 * brackets (one painting, mirrored by the cutter), the painted title ribbon
 * with its crest — or a tab bar — and the painted ember close button. Every
 * modal in the game is this one component, so the windows can never drift
 * apart in look.
 *
 * Motion: the scrim fades, the panel springs up from 0.7 with an overshoot, the
 * ribbon unfurls a beat later, and the first content rows rise in one after
 * another. Leaving is a quick back-in. Reduced motion keeps fades only.
 *
 * Behaviour kept from the old modal: Teleport to <body>, the refcounted
 * modal-open signal (sim pause + CrazyGames gameplayStop/Start), the open
 * sound, the `.modal-content-slot` scroller (FSelect and the codex scroll to
 * it), `after-leave`, and the landscape-phone compact layout.
 */
import { watch, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import FTabs, { type TabOption } from '@/components/atoms/FTabs.vue'
import RuneRibbon from '@/components/rune/RuneRibbon.vue'
import { UI_ART } from '@/components/rune/uiKitArt'
import { isMobileLandscape } from '@/use/useUser'
import { uiSound } from '@/use/uiSound'
import { acquireModalOpen } from '@/use/useModalState'

interface Props {
  modelValue: boolean | any
  title?: string
  isClosable?: boolean
  tabs?: TabOption[]
  activeTab?: string | number
  /** Report this modal to the CrazyGames gameplay lifecycle (gameplayStop on
   *  open, gameplayStart on close). Set false for modals that open on their
   *  own during boot — the sim pause below is unconditional either way. */
  firesGameplayLifecycle?: boolean
  /** Ribbon colour: `threat` for a defeat card (red is reserved for losses). */
  tone?: 'teal' | 'threat'
}

const props = withDefaults(defineProps<Props>(), {
  isClosable: true,
  firesGameplayLifecycle: true,
  tabs: () => [],
  tone: 'teal'
})

// `after-leave`: the close transition has finished and the modal is gone.
const emit = defineEmits(['update:modelValue', 'update:activeTab', 'after-leave'])

// Root is a <Teleport>, so class/style passed by parents can't auto-inherit.
defineOptions({ inheritAttrs: false })

// the close label; a modal mounted outside the app (a unit test) has no i18n and falls back to the key
const t = ((): ((k: string) => string) => { try { return useI18n().t } catch { return (k: string) => k } })()

let releaseModalOpen: (() => void) | null = null
const markOpen = (): void => {
  if (!releaseModalOpen) {
    releaseModalOpen = acquireModalOpen({ firesGameplayLifecycle: props.firesGameplayLifecycle })
  }
}
const markClosed = (): void => { releaseModalOpen?.(); releaseModalOpen = null }

watch(() => props.modelValue, (open, prev) => {
  if (open && !prev) uiSound('ui-open')
  if (open) markOpen()
  else markClosed()
})

onMounted(() => { if (props.modelValue) markOpen() })
onUnmounted(() => markClosed())

const close = (): void => {
  uiSound('ui-back')
  emit('update:modelValue', false)
}

const handleTabChange = (val: string | number): void => {
  emit('update:activeTab', val)
}
</script>

<template lang="pug">
  Teleport(to="body")
    Transition(name="rk-modal" appear @after-leave="emit('after-leave')")
      .rk-modal.modal-overlay(
        v-if="modelValue"
        v-bind="$attrs"
        :class="{ 'fmodal-landscape': isMobileLandscape }"
        role="dialog"
        aria-modal="true"
      )
        .rk-modal__scrim(@click="isClosable && close()")
        .rk-modal__container.model-container
          //- Header: the ribbon (or tabs) in the layout flow, dipping into the frame
          .rk-modal__header(v-if="(tabs && tabs.length > 0) || title" :class="{ 'is-tabs': tabs && tabs.length > 0 }")
            FTabs(
              v-if="tabs && tabs.length > 0"
              :model-value="activeTab"
              :options="tabs"
              @update:model-value="handleTabChange"
            )
            RuneRibbon.rk-modal__ribbon(v-else-if="title" :tone="tone") {{ title }}

          .rk-modal__frame.modal-frame(:class="{ 'has-ribbon': title && !(tabs && tabs.length > 0), 'has-tabs': tabs && tabs.length > 0 }")
            img.rk-modal__corner.is-tl(:src="UI_ART.corner.tl" alt="" aria-hidden="true" draggable="false")
            img.rk-modal__corner.is-tr(:src="UI_ART.corner.tr" alt="" aria-hidden="true" draggable="false")
            img.rk-modal__corner.is-bl(:src="UI_ART.corner.bl" alt="" aria-hidden="true" draggable="false")
            img.rk-modal__corner.is-br(:src="UI_ART.corner.br" alt="" aria-hidden="true" draggable="false")
            button.rk-modal__close(v-if="isClosable" type="button" :aria-label="t('close')" @click="close")
              img(:src="UI_ART.close" alt="" draggable="false")

            .rk-modal__content.modal-content-slot
              slot

            .rk-modal__footer.modal-footer-slot
              slot(name="footer")
</template>

<style scoped lang="sass">
@use '@/assets/css/rune-kit' as *

.rk-modal
  position: fixed
  inset: 0
  z-index: 50
  display: flex
  align-items: center
  justify-content: center
  padding: calc(1rem + env(safe-area-inset-top, 0px)) calc(1rem + env(safe-area-inset-right, 0px)) calc(1rem + env(safe-area-inset-bottom, 0px)) calc(1rem + env(safe-area-inset-left, 0px))

.rk-modal__scrim
  position: absolute
  inset: 0
  background: var(--rk-scrim)

.rk-modal__container
  position: relative
  display: flex
  flex-direction: column
  width: 100%
  max-width: 42rem
  max-height: 100%

.rk-modal__header
  position: relative
  z-index: 20
  display: flex
  flex-shrink: 0
  justify-content: center
  // the ribbon dips into the frame; the frame's top padding clears exactly this dip
  margin-bottom: -1.25rem
  padding-top: 1.2rem // room for the crest above the ribbon
  // a tab row sits FLUSH on the panel by itself (FTabs overlaps the rim by its own --tab-overlap)
  &.is-tabs
    margin-bottom: 0
    padding-top: 0

.rk-modal__ribbon
  font-size: clamp(1.05rem, 4.6vw, 1.6rem)
  max-width: calc(100% - 3rem)

.rk-modal__frame
  --corner: clamp(3.2rem, 15vw, 5.4rem)
  position: relative
  display: flex
  flex: 1 1 auto
  flex-direction: column
  min-height: 0
  font-size: clamp(0.88rem, 2.8vw, 1rem)
  // square-ish: the painted corner brackets are right angles, a round border curves away from them
  +rk-panel(0.25rem)
  &.has-ribbon
    padding-top: 1.1rem

.rk-modal__corner
  position: absolute
  z-index: 3
  width: var(--corner)
  height: var(--corner)
  pointer-events: none
  filter: drop-shadow(0 0.12em 0 rgba(3, 9, 14, 0.55))
  // each painted elbow is nudged 1.5 px outward so it wraps the gold rim exactly (it lay 1.5 px inside it)
  &.is-tl
    left: calc(-0.5rem - 1.5px)
    top: calc(-0.5rem - 1.5px)
  &.is-tr
    right: calc(-0.5rem - 1.5px)
    top: calc(-0.5rem - 1.5px)
  &.is-bl
    left: calc(-0.5rem - 1.5px)
    bottom: calc(-0.5rem - 1.5px)
  &.is-br
    right: calc(-0.5rem - 1.5px)
    bottom: calc(-0.5rem - 1.5px)

.rk-modal__close
  position: absolute
  // plain offsets, not `translate` (older WebViews drop individual transform properties)
  top: calc(clamp(2.6rem, 9vw, 3.1rem) * -0.38)
  right: calc(clamp(2.6rem, 9vw, 3.1rem) * -0.34)
  z-index: 30
  width: clamp(2.6rem, 9vw, 3.1rem)
  height: clamp(2.6rem, 9vw, 3.1rem)
  // a round lapis plate with a gold rim carries the painted gold cross
  padding: 18%
  box-sizing: border-box
  border: 2px solid #f5c542
  border-radius: 50%
  background: radial-gradient(circle at 50% 35%, #3b7aa8, #123452 70%)
  box-shadow: inset 0 0 0 1.5px rgba(8, 22, 34, .85), 0 0.14em 0 rgba(3, 9, 14, 0.7)
  cursor: pointer
  +rk-press(1.12, 0.86)
  +rk-focus
  &:focus-visible
    border-radius: 50%
  img
    display: block
    width: 100%
    height: 100%
    filter: drop-shadow(0 1px 0 rgba(3, 9, 14, 0.7))
  @media (hover: hover)
    &:hover
      rotate: 90deg
      transition: rotate var(--rk-dur-3) var(--rk-ease-spring), transform var(--rk-dur-3) var(--rk-ease-jelly)

.rk-modal__content
  position: relative
  z-index: 1
  flex: 1 1 auto
  min-height: 0
  +rk-scroll
  +rk-body
  text-align: center
  padding: clamp(0.8rem, 2.6vw, 1.2rem) clamp(0.9rem, 4vw, 1.6rem) clamp(0.5rem, 1.8vw, 0.85rem)
  // the first rows rise in one after another
  > :deep(*)
    animation: rk-modal-rise 0.42s var(--rk-ease-out) both
  @for $i from 1 through 6
    > :deep(*:nth-child(#{$i}))
      animation-delay: #{90 + $i * 45}ms

.rk-modal__footer
  position: relative
  z-index: 3
  flex-shrink: 0
  display: flex
  flex-wrap: wrap
  justify-content: center
  gap: clamp(0.4rem, 2.4vw, 1rem)
  padding: 0 clamp(0.9rem, 4vw, 1.6rem) clamp(0.7rem, 2vw, 1rem)
  &:empty
    display: none

@keyframes rk-modal-rise
  from
    opacity: 0
    translate: 0 0.9em

// ── Enter / leave ──
.rk-modal-enter-active
  transition: opacity 0.22s ease-out
  .rk-modal__container
    animation: rk-modal-in 0.5s var(--rk-ease-spring) both
.rk-modal-leave-active
  transition: opacity 0.2s ease-in 0.04s
  .rk-modal__container
    animation: rk-modal-out 0.2s var(--rk-ease-back-in) both
.rk-modal-enter-from, .rk-modal-leave-to
  opacity: 0

@keyframes rk-modal-in
  0%
    transform: translateY(2.2rem) scale(0.72)
  60%
    transform: translateY(-0.2rem) scale(1.03)
  100%
    transform: none

@keyframes rk-modal-out
  to
    transform: translateY(1.6rem) scale(0.8)
    opacity: 0

@media (prefers-reduced-motion: reduce)
  .rk-modal-enter-active .rk-modal__container, .rk-modal-leave-active .rk-modal__container, .rk-modal__content > :deep(*)
    animation: none

// ── Landscape phone: claim the full short axis, smaller chrome ──
.fmodal-landscape
  padding: 0.3rem !important
  align-items: stretch
  .rk-modal__container
    max-width: 46rem
    max-height: 100%
  .rk-modal__header
    padding-top: 0.7rem
    margin-bottom: -0.9rem
    &.is-tabs
      padding-top: 0
      margin-bottom: 0
  .rk-modal__ribbon
    font-size: 0.95rem
  .rk-modal__frame
    --corner: 2.6rem
    &.has-ribbon
      padding-top: 0.8rem
  .rk-modal__content
    padding: 0.4rem 0.7rem 0.2rem
  .rk-modal__footer
    padding-bottom: 0.3rem
    gap: 0.25rem
</style>
