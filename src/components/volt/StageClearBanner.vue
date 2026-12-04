<script setup lang="ts">
/**
 * The first stages' clear (host.stageClear): no result card, a banner over the stage that was just cleared — "Stage clear" and the
 * name of the stage that comes next — while it loads by itself (0.6.1 fit test: the card after Spark was where 19 % of the players
 * who cleared it quit). From stage 4 on the result card comes back.
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { screens } from '@/game/volt/host'
import { LEVELS } from '@/game/volt/levels.js'

const { t } = useI18n()
const nextId = computed(() => screens.clear ? (LEVELS as { id: number }[])[screens.clear.next]?.id ?? null : null)
</script>

<template lang="pug">
  .stage-clear-layer
    Transition(name="clear")
      .stage-clear(v-if="screens.clear" role="status")
        .title {{ t('volt.result.stageClear') }}
        .next(v-if="nextId !== null")
          span.arrow ▶
          span {{ t(`volt.level.${nextId}`) }}
    //- a label across the play field for a few seconds (host.banner): the B-side's "No-hit challenge!", its locked door
    Transition(name="clear")
      .room-banner(v-if="screens.banner && !screens.clear" :key="screens.banner" role="status" :class="{ 'is-gold': screens.banner === 'volt.bside.nohit' }") {{ t(screens.banner) }}
</template>

<style scoped lang="sass">
@use '@/assets/css/tech' as *

.stage-clear-layer
  position: absolute
  inset: 0
  pointer-events: none
  z-index: 16

.stage-clear
  position: absolute
  left: 0
  right: 0
  top: 28%
  display: flex
  flex-direction: column
  align-items: center
  gap: 1.2vmin
  padding: 0 16px
  .title
    +tech-plate(var(--ui-cyan), tech-fill(var(--ui-cyan), 24%), 0.9rem)
    padding: 1.2vmin 6vmin
    font-size: clamp(1.5rem, 6.4vmin, 3.4rem)
    letter-spacing: 0.08em
    text-transform: uppercase
    text-align: center
    color: var(--ui-cyan-hi)
    text-shadow: var(--ui-text-outline), 0 0 18px rgba(127, 233, 255, 0.65)
  .next
    display: flex
    align-items: center
    gap: 0.8vmin
    font-size: clamp(0.85rem, 2.8vmin, 1.3rem)
    letter-spacing: 0.16em
    text-transform: uppercase
    color: var(--ui-gold-hi)
    text-shadow: var(--ui-text-outline)
    .arrow
      animation: nudge 0.7s ease-in-out infinite

.room-banner
  +tech-plate(#ff7a4c, tech-fill(#ff7a4c, 30%), 0.7rem)
  position: absolute
  left: 0
  right: 0
  top: 18%
  width: fit-content
  margin: 0 auto
  padding: 0.9vmin 4vmin
  max-width: calc(100% - 32px)
  font-size: clamp(1rem, 4.4vmin, 2.2rem)
  letter-spacing: 0.06em
  text-transform: uppercase
  text-align: center
  color: #ffffff
  text-shadow: var(--ui-text-outline)
  &.is-gold
    +tech-plate(#ffd23a, tech-fill(#ffd23a, 26%), 0.7rem)
    color: #fff3c4
    text-shadow: var(--ui-text-outline), 0 0 16px rgba(255, 210, 58, 0.7)

.clear-enter-active
  transition: transform 0.4s cubic-bezier(0.2, 1.4, 0.4, 1), opacity 0.25s
.clear-leave-active
  transition: opacity 0.25s
.clear-enter-from
  transform: scale(0.7)
  opacity: 0
.clear-leave-to
  opacity: 0

@keyframes nudge
  50%
    transform: translateX(0.5vmin)

@media (prefers-reduced-motion: reduce)
  .stage-clear .next .arrow
    animation: none
</style>
