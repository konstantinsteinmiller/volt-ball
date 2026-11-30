<script setup lang="ts">
/**
 * The top bar: stage plate (hex number socket + stage name), the Volt meter
 * (VoltMeter.vue: its own component, so a Volt tick re-renders only the bar)
 * and the HUD buttons.
 *
 * Volt is health, ammo and clock at once, so this bar is the most-read pixel
 * strip in the game: it never wraps behind anything and keeps its own row in
 * narrow portrait.
 */
import { useI18n } from 'vue-i18n'
import FHudButton from '@/components/atoms/FHudButton.vue'
import { hud, voltGame } from '@/game/volt/host'
import { registerAdChordTap } from '@/use/useAdDebugChord'
import { adProviderName } from '@/use/useAds'
import VoltMeter from './VoltMeter.vue'
import LevelProgress from './LevelProgress.vue'
import WeaponChip from './WeaponChip.vue'
import TankChip from './TankChip.vue'
import { isMuted, toggleMute } from '@/use/useCrazyMuteSync'

const emit = defineEmits<{ stages: []; options: []; editor: [] }>()
const { t } = useI18n()
const isDev = import.meta.env.DEV

// the hidden ad checks (useAdDebugChord): 20 taps in 25 s on the level badge or, mid-level, the energy bar. No counter is shown.
const hasAds = adProviderName !== 'noop'
const badgeTap = (): void => { if (hasAds) registerAdChordTap('rewarded') }
const barTap = (): void => { if (hasAds && voltGame.value?.phase === 'playing') registerAdChordTap('interstitial') }

</script>

<template lang="pug">
  .volt-hud
    FHudButton.hud-btn(tone="blue" icon="menu" :aria-label="t('volt.hud.stages')" @click="emit('stages')")
    .stage-plate(@pointerdown="badgeTap")
      .stage-num {{ hud.levelNum }}
      .stage-name {{ t(`volt.level.${hud.levelId}`) }}
    WeaponChip
    TankChip
    .volt-stack(@pointerdown="barTap")
      VoltMeter.volt-row
      LevelProgress
    .hud-buttons
      FHudButton.hud-btn(v-if="isDev" tone="slate" icon="info" aria-label="Level editor (F2)" @click="emit('editor')")
      FHudButton.hud-btn(tone="blue" :icon="isMuted ? 'sound-off' : 'sound'" :aria-label="t('options.soundEffects')" @click="toggleMute()")
      FHudButton.hud-btn(tone="blue" icon="settings" :aria-label="t('options.title')" @click="emit('options')")
      FHudButton.hud-btn(tone="blue" icon="pause" :aria-label="t('ui.pause')" @click="emit('stages')")
</template>

<style scoped lang="sass">
@use '@/assets/css/tech' as *

.volt-hud
  position: absolute
  inset: 0 0 auto 0
  z-index: 20
  display: flex
  align-items: center
  gap: clamp(0.35rem, 1.4vmin, 0.8rem)
  padding: calc(1.2vmin + env(safe-area-inset-top)) calc(1.8vmin + env(safe-area-inset-right)) 0.8vmin calc(1.8vmin + env(safe-area-inset-left))
  pointer-events: none
  > *
    pointer-events: auto

.stage-plate
  +tech-plate(var(--ui-cyan), tech-fill(var(--ui-cyan), 18%), 0.55rem)
  display: flex
  align-items: center
  gap: 0.5em
  min-width: 0
  padding: 0.25em 0.9em 0.25em 0.35em
  font-size: clamp(0.7rem, 2.2vmin, 1.05rem)

.stage-num
  +tech-hex(var(--ui-gold-hi), linear-gradient(180deg, var(--ui-gold-hi), var(--ui-gold)))
  flex: 0 0 auto
  width: 2.2em
  aspect-ratio: 1.1547
  display: flex
  align-items: center
  justify-content: center
  color: var(--ui-ink)

.stage-name
  letter-spacing: 0.08em
  text-transform: uppercase
  white-space: nowrap
  overflow: hidden
  text-overflow: ellipsis
  text-shadow: var(--ui-text-outline)

.volt-stack
  position: relative
  flex: 1
  min-width: 4rem
  display: flex

.volt-row
  flex: 1
  min-width: 4rem

.hud-buttons
  display: flex
  gap: clamp(0.25rem, 1vmin, 0.5rem)

// Narrow portrait: the Volt track gets a full-width row under the plates.
@media (max-aspect-ratio: 4/5)
  .volt-hud
    flex-wrap: wrap
    row-gap: 1vmin
  .stage-plate
    flex: 1 1 0
  .volt-stack
    order: 10
    flex: 1 1 100%

</style>
