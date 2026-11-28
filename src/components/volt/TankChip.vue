<script setup lang="ts">
/**
 * Carried energy tanks (Mega Man 2's E-tanks): a canister and the count. Tap it
 * (or T / the gamepad's Y) to refill Volt to 100 %. Hidden until the first tank
 * is found, so it never clutters a first run.
 */
import { useI18n } from 'vue-i18n'
import { hud, voltGame } from '@/game/volt/host'
import { artUrl } from '@/game/volt/art.js'

const { t } = useI18n()
const icon = artUrl('pickup/tank')
</script>

<template lang="pug">
  button.tank-chip(
    v-if="hud.tanks > 0"
    type="button"
    :aria-label="`${t('volt.hud.tank')} (${hud.tanks})`"
    @click="voltGame?.useTank()"
  )
    img.icon(v-if="icon" :src="icon" alt="" aria-hidden="true" draggable="false")
    span.can(v-else) E
    span.count ×{{ hud.tanks }}
    kbd.key T
</template>

<style scoped lang="sass">
@use '@/assets/css/tech' as *

.tank-chip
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
  &:active
    transform: scale(0.95)

.can
  display: grid
  place-items: center
  width: 1.2em
  height: 1.6em
  border: 2px solid #7fe9ff
  border-radius: 0.25em
  background: linear-gradient(0deg, #2ef2ff 62%, #123247 62%)
  color: #ffffff
  font-size: 0.8em
  text-shadow: var(--ui-text-outline)

.icon
  width: 1.7em
  height: 2em
  object-fit: contain

.count
  color: #bff6ff
  text-shadow: var(--ui-text-outline)

.key
  font: inherit
  font-size: 0.75em
  padding: 0 0.4em
  border: 1px solid color-mix(in srgb, var(--ui-text) 45%, transparent)
  border-radius: 3px
  color: var(--ui-dim)

@media (pointer: coarse)
  .key
    display: none
</style>
