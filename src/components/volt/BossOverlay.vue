<script setup lang="ts">
/**
 * Boss arena overlays: the WARNING name plate that slides in while the engine
 * holds control for the intro beat, and the armor bar along the bottom edge
 * (one pip per armor plate; cyan while the relay shield holds). The bar sits
 * at the bottom because the bosses live along the arena ceiling, right under
 * the top HUD.
 *
 * After repeated deaths in the same arena the engine raises a hint plate
 * (`screens.hint`, an i18n key) above the bar, once the intro has cleared.
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { hud, screens } from '@/game/volt/host'

const { t } = useI18n()
const bossId = computed(() => screens.bossIntro ?? hud.levelId)
const showBar = computed(() => screens.bossBar && !!hud.boss?.alive)
</script>

<template lang="pug">
  .boss-overlay
    Transition(name="intro")
      .boss-intro(v-if="screens.bossIntro !== null")
        .warn ⚠ {{ t('volt.boss.warning') }} ⚠
        .plate
          .name {{ t(`volt.boss.${bossId}.name`) }}
          .title {{ t(`volt.boss.${bossId}.title`) }}
    Transition(name="hint")
      .boss-hint(v-if="screens.hint && screens.bossIntro === null" role="status") {{ t(screens.hint) }}
    .boss-bar(v-if="showBar && hud.boss" :class="{ 'is-shielded': hud.boss.shielded }")
      .bar-name {{ t(`volt.boss.${hud.levelId}.name`) }}
      .pips(role="meter" :aria-valuenow="hud.boss.armor" aria-valuemin="0" :aria-valuemax="hud.boss.maxArmor" :aria-label="t(`volt.boss.${hud.levelId}.name`)")
        .pip(v-for="i in hud.boss.maxArmor" :key="i" :class="{ 'is-gone': i > hud.boss.armor, 'is-wearing': i === hud.boss.armor && hud.boss.bar < 1 }" :style="i === hud.boss.armor ? { '--bar': hud.boss.bar } : null")
</template>

<style scoped lang="sass">
@use '@/assets/css/tech' as *

.boss-overlay
  position: absolute
  inset: 0
  pointer-events: none
  z-index: 15
  // where the armor bar sits: the bottom edge — or, on a PORTRAIT touch screen,
  // above the touch pad (there its two groups span the whole bottom band; in
  // landscape they sit at the two edges and the bottom centre is free)
  --bar-bottom: calc(2.4vmin + env(safe-area-inset-bottom))
  @media (pointer: coarse) and (max-aspect-ratio: 1/1)
    --bar-bottom: calc(2.2vmin + env(safe-area-inset-bottom) + max(27vmin, 8.6rem))

.boss-intro
  position: absolute
  left: 0
  right: 0
  top: 32%
  display: flex
  flex-direction: column
  align-items: center
  gap: 1vmin
  .warn
    font-size: clamp(0.75rem, 2.6vmin, 1.15rem)
    letter-spacing: 0.5em
    text-transform: uppercase
    color: var(--ui-danger)
    text-shadow: var(--ui-text-outline)
    animation: blink 0.25s steps(2) infinite
  .plate
    +tech-plate(var(--ui-danger), tech-fill(var(--ui-danger), 26%), 0.9rem)
    padding: 1.4vmin 6vmin
    text-align: center
  .name
    font-size: clamp(1.6rem, 7vmin, 3.8rem)
    letter-spacing: 0.06em
    text-transform: uppercase
    text-shadow: var(--ui-text-outline), 0 0 18px rgba(255, 85, 118, 0.7)
  .title
    font-size: clamp(0.7rem, 2.2vmin, 1rem)
    letter-spacing: 0.2em
    text-transform: uppercase
    color: var(--ui-danger-hi)

.intro-enter-active
  transition: transform 0.45s cubic-bezier(0.2, 1.4, 0.4, 1), opacity 0.3s
.intro-leave-active
  transition: transform 0.3s ease-in, opacity 0.3s
.intro-enter-from
  transform: translateX(-60vw) skewX(-12deg)
  opacity: 0
.intro-leave-to
  transform: translateX(60vw) skewX(12deg)
  opacity: 0

.boss-bar
  position: absolute
  left: 50%
  bottom: var(--bar-bottom)
  transform: translateX(-50%)
  display: flex
  align-items: center
  gap: 1.2vmin
  +tech-plate(var(--ui-danger), tech-fill(var(--ui-danger), 22%), 0.5rem)
  padding: 0.8vmin 1.8vmin

.boss-hint
  position: absolute
  left: 50%
  bottom: calc(var(--bar-bottom) + clamp(2.6rem, 8vmin, 3.6rem))
  transform: translateX(-50%)
  max-width: min(92vw, 34rem)
  +tech-plate(var(--ui-gold), tech-fill(var(--ui-gold), 20%), 0.5rem)
  padding: 0.9vmin 2.4vmin
  text-align: center
  font-size: clamp(0.75rem, 2.4vmin, 1.05rem)
  line-height: 1.25
  color: var(--ui-gold-hi)
  text-shadow: var(--ui-text-outline)
  animation: hint-pulse 1.2s ease-in-out infinite

.hint-enter-active, .hint-leave-active
  transition: opacity 0.35s, transform 0.35s
.hint-enter-from, .hint-leave-to
  opacity: 0
  transform: translate(-50%, 1rem)

@keyframes hint-pulse
  50%
    filter: brightness(1.35)

.bar-name
  font-size: clamp(0.7rem, 2.2vmin, 1rem)
  letter-spacing: 0.1em
  text-transform: uppercase
  white-space: nowrap
  color: var(--ui-danger-hi)
  text-shadow: var(--ui-text-outline)

.pips
  display: flex
  gap: 0.6vmin

.pip
  +tech-cut(0.25rem)
  width: clamp(1rem, 3.4vmin, 1.6rem)
  height: clamp(0.6rem, 1.8vmin, 0.9rem)
  background: var(--ui-danger)
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.4)
  transition: background 0.2s
  &.is-gone
    background: rgba(143, 163, 199, 0.25)
    box-shadow: none
.pip.is-wearing
  background: linear-gradient(90deg, var(--ui-danger) calc(var(--bar, 1) * 100%), rgba(143, 163, 199, 0.25) 0)
  transition: none

@keyframes blink
  50%
    opacity: 0.25

@media (prefers-reduced-motion: reduce)
  .boss-intro .warn, .boss-hint
    animation: none
</style>
