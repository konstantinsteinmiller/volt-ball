<script setup lang="ts">
/**
 * The stage progress gauge, hung centred under the energy bar (about 60 % of its width): a painted frame, a whitish ground
 * line, and a miniature of the hero that walks along it towards a miniature extraction device. No numbers, no fill: only
 * the hero moves, by where he stands in the stage. Decorative (aria-hidden); a lesson that hides the bar hides it too.
 */
import { computed } from 'vue'
import { hud, tutor } from '@/game/volt/host'
import { artUrl } from '@/game/volt/art.js'

const hero = artUrl('hero/ball')
const goal = artUrl('prop/extractor-on')
const frame = artUrl('ui/progress-frame')
const shown = computed(() => hud.progress != null && tutor.bar !== 'hidden')
const at = computed(() => `${((hud.progress ?? 0) * 100).toFixed(2)}%`)
</script>

<template lang="pug">
.level-progress(v-if="shown" aria-hidden="true" :style="frame ? { '--frame': `url(${frame})` } : undefined")
  .lp-lane
    .lp-ground
    img.lp-goal(v-if="goal" :src="goal" alt="")
    .lp-goal.is-draw(v-else)
    .lp-hero(:style="{ left: at }")
      img(v-if="hero" :src="hero" alt="")
      .lp-dot(v-else)
</template>

<style scoped lang="sass">
.level-progress
  position: absolute
  top: 100%
  left: 50%
  width: 60%
  height: clamp(1.1rem, 3.3vmin, 1.7rem)
  margin: -1px 0 0 -30%
  pointer-events: none
  background: var(--frame, linear-gradient(180deg, #3b4658, #232b3a)) center / 100% 100% no-repeat
  border-radius: 0.5rem

// the channel inside the painted frame
.lp-lane
  position: absolute
  inset: 20% 6.5% 20% 5.5%

.lp-ground
  position: absolute
  left: 0
  right: 0
  bottom: 14%
  height: 2px
  border-radius: 1px
  background: rgba(255, 250, 235, 0.85)
  box-shadow: 0 0 4px rgba(255, 250, 235, 0.5)

.lp-hero
  --s: clamp(0.85rem, 2.5vmin, 1.25rem)
  position: absolute
  bottom: 14%
  width: var(--s)
  height: var(--s)
  margin-left: calc(var(--s) / -2)
  // the hero's feet are on the line, his middle on the position
  img, .lp-dot
    display: block
    width: 100%
    height: 100%
  .lp-dot
    border-radius: 50%
    background: #fff3b0
    box-shadow: 0 0 6px #ffd24a

.lp-goal
  position: absolute
  right: 0
  bottom: 14%
  height: 190%
  width: auto
  transform: translateX(45%)
  &.is-draw
    width: 0.5rem
    background: #ffd24a
    border-radius: 2px
</style>
