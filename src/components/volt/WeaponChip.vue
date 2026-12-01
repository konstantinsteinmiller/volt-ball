<script setup lang="ts">
/**
 * The selected weapon, once a boss weapon is unlocked: a tech plate with the
 * weapon's colour socket, its name and its Volt cost per shot. Tapping it (or
 * Q / the gamepad's left bumper) cycles the arsenal. Hidden while only the
 * Volt Buster exists, so stages 1–3 stay as uncluttered as before.
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { primaryCode } from '@/game/volt/keyBindings'
import { keyLabel, type KeyWords } from '@/game/volt/keyLabels'
import { hud, voltGame } from '@/game/volt/host'
import { artUrl } from '@/game/volt/art.js'

const { t } = useI18n()
/** The key bound to an action, in this keyboard's letters (the caps follow a rebinding at once). */
const keyOf = (a: 'weapon' | 'tank' | 'bolt'): string => keyLabel(primaryCode(a), t as KeyWords)
const COLORS: Record<string, string> = { buster: 'var(--ui-cyan)', mortar: '#ffb23a', feather: '#7fe9ff', coil: '#c9a0ff' }
const color = computed(() => COLORS[hud.weapon.id] ?? 'var(--ui-cyan)')
const icon = computed(() => artUrl(`ui/wpn-${hud.weapon.id}`))
</script>

<template lang="pug">
  button.weapon-chip(
    v-if="hud.weapon.count > 1"
    type="button"
    :style="{ '--wc': color }"
    :aria-label="`${t('volt.hud.weapon')}: ${t(`volt.weapon.${hud.weapon.id}`)}`"
    @click="voltGame?.cycleWeapon()"
  )
    img.icon(v-if="icon" :src="icon" alt="" aria-hidden="true" draggable="false")
    span.socket(v-else)
    span.name {{ t(`volt.weapon.${hud.weapon.id}`) }}
    span.cost(v-if="hud.weapon.cost") {{ hud.weapon.cost }}%
    kbd.key {{ keyOf('weapon') }}
</template>

<style scoped lang="sass">
@use '@/assets/css/tech' as *

.weapon-chip
  +tech-plate(var(--wc), tech-fill(var(--wc), 18%), 0.5rem)
  display: flex
  align-items: center
  gap: 0.45em
  min-height: 44px
  padding: 0.2em 0.8em 0.2em 0.4em
  font-family: inherit
  font-size: clamp(0.65rem, 2vmin, 0.95rem)
  color: var(--ui-text)
  cursor: pointer
  white-space: nowrap
  &:active
    transform: scale(0.95)

.socket
  +tech-hex(#ffffff, radial-gradient(circle at 50% 35%, #fff, var(--wc)))
  width: 1.5em
  aspect-ratio: 1.1547

.icon
  width: 2em
  height: 2em
  object-fit: contain

.name
  letter-spacing: 0.06em
  text-transform: uppercase
  text-shadow: var(--ui-text-outline)

.cost
  color: var(--ui-gold-hi)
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
