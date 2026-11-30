<script setup lang="ts">
/**
 * The stage progress gauge, hung centred under the energy bar (about 60 % of its width) so the two read as one piece:
 * the energy bar's own painted frame, a whitish ground line, and the painted fluffy hero that walks along it towards a
 * miniature extraction device. No numbers, no fill: only the hero moves, by where he stands in the stage.
 * Decorative (aria-hidden); a lesson that hides the bar hides it too.
 */
import { computed } from 'vue'
import { hud, tutor } from '@/game/volt/host'
import { artUrl } from '@/game/volt/art.js'

const hero = artUrl('ui/map-hero')
const goal = artUrl('prop/extractor-on')
const frame = artUrl('ui/bar')
const shown = computed(() => hud.progress != null && tutor.bar !== 'hidden')
const at = computed(() => `${((hud.progress ?? 0) * 100).toFixed(2)}%`)
</script>

<template lang="pug">
.level-progress(v-if="shown" aria-hidden="true" :class="{ 'is-plain': !frame }" :style="frame ? { '--frame': `url(${frame})` } : undefined")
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
  // the energy bar's painted frame, cut in three (the caps stay as drawn, the middle repeats), hung from its bottom rim
  --h: clamp(1.5rem, 4.4vmin, 2.2rem)
  --cap: calc(var(--h) * 78 / 152)
  position: absolute
  top: calc(100% - var(--h) * 0.24) // the painted bar leaves a margin under its rim: the gauge starts on the rim itself
  left: 50%
  width: 60%
  height: var(--h)
  margin-left: -30%
  box-sizing: border-box
  pointer-events: none
  border-style: solid
  border-width: 0 var(--cap)
  border-image: var(--frame) 0 78 fill / 0 var(--cap) / 0 round
  &.is-plain
    border: 0
    border-radius: 0.4rem
    background: linear-gradient(180deg, #e9dcb4, #b9a877)

// the channel inside the painted frame
.lp-lane
  position: absolute
  inset: 26% 0.15rem 24% 0.15rem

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
  --s: calc(var(--h) * 0.66)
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
    object-fit: contain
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
