<script setup lang="ts">
/**
 * Bolt's call button (bolt.js): the robot dog, the Volt it costs and the key. Hidden until he is freed (stage 4). Dim while he
 * cannot come (on cooldown, or not enough Volt); it pulses when he barks at a hidden stash.
 */
import { useI18n } from 'vue-i18n'
import { primaryCode } from '@/game/volt/keyBindings'
import { keyLabel, type KeyWords } from '@/game/volt/keyLabels'
import { hud, voltGame } from '@/game/volt/host'
import { artUrl } from '@/game/volt/art.js'

const { t } = useI18n()
/** The key bound to an action, in this keyboard's letters (the caps follow a rebinding at once). */
const keyOf = (a: 'weapon' | 'tank' | 'bolt'): string => keyLabel(primaryCode(a), t as KeyWords)
const icon = artUrl('prop/bolt-stand')
</script>

<template lang="pug">
  button.bolt-chip(
    v-if="hud.bolt"
    type="button"
    :class="{ 'is-wait': !hud.bolt.ready }"
    :key="hud.bolt.pulse"
    :aria-label="`${t('volt.hud.bolt')} (-${hud.bolt.cost})`"
    @click="voltGame?.callBolt()"
  )
    img.icon(v-if="icon" :src="icon" alt="" aria-hidden="true" draggable="false")
    svg.paw(v-else viewBox="0 0 24 24" aria-hidden="true")
      path(d="M12 13c-3 0-5.5 2-5.5 4.2 0 1.6 1.4 2.3 3 2.3 1 0 1.7-.4 2.5-.4s1.5.4 2.5.4c1.6 0 3-.7 3-2.3C17.5 15 15 13 12 13zM6 11.5a1.9 2.4 0 100-4.8 1.9 2.4 0 000 4.8zm12 0a1.9 2.4 0 100-4.8 1.9 2.4 0 000 4.8zM9.5 8.6a1.9 2.5 0 100-5 1.9 2.5 0 000 5zm5 0a1.9 2.5 0 100-5 1.9 2.5 0 000 5z")
    span.cost -{{ hud.bolt.cost }}
    kbd.key {{ keyOf('bolt') }}
</template>

<style scoped lang="sass">
@use '@/assets/css/tech' as *

.bolt-chip
  +tech-plate(#7fe9ff, tech-fill(#7fe9ff, 16%), 0.5rem)
  display: flex
  align-items: center
  gap: 0.4em
  min-height: 44px
  padding: 0.2em 0.7em 0.2em 0.45em
  font-family: inherit
  font-size: clamp(0.65rem, 2vmin, 0.95rem)
  color: var(--ui-text)
  cursor: pointer
  white-space: nowrap
  animation: bark 0.6s ease-out
  &:active
    transform: scale(0.95)
  &.is-wait
    opacity: 0.5
    filter: grayscale(0.6)

.icon
  height: 2em
  width: auto

.paw
  width: 1.6em
  height: 1.6em
  fill: #7fe9ff

.cost
  color: #7fe9ff
  text-shadow: var(--ui-text-outline)

@keyframes bark
  0%
    transform: scale(1.18)
    filter: brightness(1.8)
  100%
    transform: none

@media (prefers-reduced-motion: reduce)
  .bolt-chip
    animation: none
</style>
