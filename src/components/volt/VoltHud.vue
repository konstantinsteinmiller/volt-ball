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
import WeaponChip from './WeaponChip.vue'
import TankChip from './TankChip.vue'
import BoltChip from './BoltChip.vue'
import { computed } from 'vue'
import { isMuted, toggleMute } from '@/use/useCrazyMuteSync'
import { cheatOn } from '@/use/useDebugUnlock'
import { LEVELS, stretchOf } from '@/game/volt/levels.js'
import { artUrl } from '@/game/volt/art.js'

const emit = defineEmits<{ stages: []; options: []; editor: [] }>()
const { t } = useI18n()
// The info button opens the level editor (F2). Never in normal play: only on a dev server on THIS machine with cheat mode on
// (owner, 2026-12-02).
// the painted level-select icon (control-icons sheet; the vector menu glyph until it is in or with the art layer off)
const levelsArt = artUrl('ui/ctl-levels')
const isLocalhost = typeof location !== 'undefined' && ['localhost', '127.0.0.1', '[::1]', '::1'].includes(location.hostname)
const showEditor = computed(() => import.meta.env.DEV && isLocalhost && cheatOn.value)

// the hidden ad checks (useAdDebugChord): 20 taps in 25 s on the level badge or, mid-level, the energy bar. No counter is shown.
const hasAds = adProviderName !== 'noop'
const badgeTap = (): void => { if (hasAds) registerAdChordTap('rewarded') }
const barTap = (): void => { if (hasAds && voltGame.value?.phase === 'playing') registerAdChordTap('interstitial') }

// The progress strip: the stretch of stages up to the NEXT boss — one square per stage, the boss as a red diamond (stage 1:
// four squares and the Gunner). A first-timer sees at once that the game goes on and how far the next boss is (fit test 0.5.1:
// 94 % never saw a second stage). Only the current stretch, never the whole run: the run outgrows a phone's badge (15 pips ran
// past it) and will keep growing.
const bossAt = (LEVELS as { boss?: unknown }[]).map((l) => !!l.boss)
const pips = computed(() => {
  const at = hud.levelNum - 1, { from, to } = stretchOf(at)
  return Array.from({ length: to - from + 1 }, (_, k) => ({ boss: bossAt[from + k], done: from + k < at, here: from + k === at }))
})

</script>

<template lang="pug">
  .volt-hud
    FHudButton.hud-btn(tone="blue" icon="menu" :art="levelsArt" :aria-label="t('volt.hud.stages')" @click="emit('stages')")
    .stage-plate(@pointerdown="badgeTap")
      .stage-num {{ hud.levelNum }}
      .stage-text
        .stage-name {{ t(`volt.level.${hud.levelId}`) }}
        .stage-pips(role="img" :aria-label="t('volt.hud.progress', { n: hud.levelNum, total: bossAt.length })")
          span.pip(v-for="(p, i) in pips" :key="i" :class="{ 'is-boss': p.boss, 'is-done': p.done, 'is-here': p.here }")
    WeaponChip
    TankChip
    BoltChip
    VoltMeter.volt-row(@pointerdown="barTap")
    .hud-buttons
      FHudButton.hud-btn(v-if="showEditor" tone="slate" icon="info" aria-label="Level editor (F2)" @click="emit('editor')")
      FHudButton.hud-btn(tone="blue" :icon="isMuted ? 'sound-off' : 'sound'" :aria-label="t('options.soundEffects')" @click="toggleMute()")
      FHudButton.hud-btn(tone="blue" icon="settings" :aria-label="t('options.title')" @click="emit('options')")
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

.stage-text
  display: flex
  flex-direction: column
  gap: 0.2em
  min-width: 0

.stage-pips
  display: flex
  align-items: center
  gap: 0.18em
  line-height: 0

.pip
  flex: 0 0 auto
  width: 0.42em
  height: 0.42em
  background: color-mix(in srgb, var(--ui-text) 22%, transparent)
  &.is-boss
    width: 0.5em
    height: 0.5em
    transform: rotate(45deg)
    background: color-mix(in srgb, #ff5a6e 45%, transparent)
  &.is-done
    background: var(--ui-cyan)
  &.is-here
    background: var(--ui-gold-hi)
    box-shadow: 0 0 0.35em var(--ui-gold-hi)
    animation: pip-here 1.4s ease-in-out infinite

@keyframes pip-here
  50%
    opacity: 0.55

@media (prefers-reduced-motion: reduce)
  .pip.is-here
    animation: none

.stage-name
  letter-spacing: 0.08em
  text-transform: uppercase
  white-space: nowrap
  overflow: hidden
  text-overflow: ellipsis
  text-shadow: var(--ui-text-outline)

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
  // the badge is too narrow here for a name beside the gem: a smaller gem, the stretch's pips under it (owner, 2026-12-02)
  .stage-plate
    flex: 0 0 auto
    flex-direction: column
    justify-content: center
    gap: 0.25em
    padding: 0.2em 0.5em
  .stage-num
    width: 1.55em
  .stage-name
    display: none
  .stage-pips
    justify-content: center
  .volt-row
    order: 10
    flex: 1 1 100%

// Landscape phones (owner, 2026-12-02): the playfield is only ~390 px tall, so the top bar gives some back. The hex buttons are
// about 30 % smaller (54 → 38 px), and the badges — stage, weapon, carried tanks, Bolt — share ONE height, about 25 % under the
// tallest (54 → 40 px; that height lives with the painted plates' shared height, art-ui.sass). Desktop and portrait keep theirs.
@media (orientation: landscape) and (max-height: 500px)
  .hud-btn
    width: 2.375rem
    height: 2.375rem
    min-width: 2.375rem
    min-height: 2.375rem
  .stage-plate
    gap: 0.4em
  .stage-num
    width: 1.9em

</style>
