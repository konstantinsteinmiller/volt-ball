<script setup lang="ts">
/**
 * ─── The title ribbon (Rune & Gold kit) ─────────────────────────────────────
 *
 * The PAINTED ribbon (ui-kit/ribbon.webp) as a CSS border-image: the folded
 * tails are the two fixed slices and the plain cloth band in the middle
 * stretches to the title, so one painting fits "Options" and "Errungenschaften
 * 12/30" alike. The crest (crown on a golf ball, the logo's motif) sits on top.
 *
 * Unfurls on mount (scaleX spring), the crest drops in after it, and two gold
 * twinkles idle at the tails. Decoration is aria-hidden; the title is the slot.
 *
 * A title wider than the ribbon may grow shrinks its type to fit (useFitText).
 *
 * `tone="threat"` is the same painting with its cloth re-dyed red by the cutter
 * (ribbon-threat.webp; gold trim and crest untouched) for the defeat card:
 * red is reserved for the broken line and enemies.
 */
import { UI_ART } from './uiKitArt'
import { useFitText } from '@/use/useFitText'
import { absUrl } from '@/utils/absUrl'

// a long title (German, Russian) shrinks to the ribbon's width instead of being cut off
const textEl = useFitText(11)

const props = withDefaults(defineProps<{
  tone?: 'teal' | 'threat' | 'night'
  crest?: boolean
  /** Unfurl on mount (off for a ribbon that re-renders often). */
  animated?: boolean
}>(), { tone: 'teal', crest: true, animated: true })
</script>

<template lang="pug">
.rk-ribbon(:class="['is-' + tone, { 'is-animated': animated }]" :style="{ '--ribbon-src': `url(${absUrl(props.tone === 'threat' ? UI_ART.ribbonThreat : UI_ART.ribbon)})` }")
  //- the painting as three plain background pieces, not border-image: Poki's playtest snapshot drops border images and filled the tails with solid squares
  i.rk-ribbon__piece.is-l(aria-hidden="true")
  i.rk-ribbon__piece.is-m(aria-hidden="true")
  i.rk-ribbon__piece.is-r(aria-hidden="true")
  img.rk-ribbon__crest(v-if="crest" :src="UI_ART.crest" alt="" aria-hidden="true" draggable="false")
  i.rk-ribbon__twinkle.is-l(aria-hidden="true")
  i.rk-ribbon__twinkle.is-r(aria-hidden="true")
  span.rk-ribbon__text(ref="textEl")
    slot
</template>

<style scoped lang="sass">
@use '@/assets/css/rune-kit' as *

.rk-ribbon
  // the painting is 768x170 with tails 160 px wide: the end slice keeps that ratio to the ribbon's height
  --h: 2.75em
  --end: calc(var(--h) * 0.94)
  position: relative
  display: inline-flex
  align-items: center
  justify-content: center
  box-sizing: border-box
  height: var(--h)
  // never squeezed by a flex column parent: the crest keeps its size, so a ribbon shrunk to ~60% (a short window) put the wings over the title
  flex: 0 0 auto
  min-width: 9em
  max-width: 100%
  padding: 0 calc(var(--end) + 0.2em) calc(var(--h) * 0.2)
  filter: drop-shadow(0 0.16em 0 rgba(3, 9, 14, 0.55))
  &.is-threat .rk-ribbon__twinkle
    background: #ffd0c8
  &.is-night
    filter: saturate(0.55) brightness(0.8) drop-shadow(0 0.16em 0 rgba(3, 9, 14, 0.55))
  &.is-animated
    animation: rk-ribbon-unfurl 0.62s var(--rk-ease-spring) both
    .rk-ribbon__crest
      animation: rk-ribbon-crest 0.55s var(--rk-ease-spring) 0.22s both

// 768x170 painting: 160 px tails, a 448 px middle stretched to the text (what border-image-slice 0 160 did)
.rk-ribbon__piece
  position: absolute
  top: 0
  bottom: 0
  background-image: var(--ribbon-src)
  background-repeat: no-repeat
  pointer-events: none
  &.is-l
    left: 0
    width: var(--end)
    background-size: auto 100%
    background-position: left top
  &.is-r
    right: 0
    width: var(--end)
    background-size: auto 100%
    background-position: right top
  &.is-m
    left: var(--end)
    right: var(--end)
    background-size: 171.4286% 100%
    background-position: 50% 0

.rk-ribbon__text
  position: relative
  z-index: 1
  display: block
  min-width: 0
  max-width: 100%
  overflow: hidden
  text-overflow: ellipsis
  white-space: nowrap
  +rk-display-gold
  font-size: 1em
  line-height: 1.1
  padding-top: 0.08em

.rk-ribbon__crest
  position: absolute
  z-index: 2
  left: 50%
  top: calc(var(--h) * -0.3)
  width: calc(var(--h) * 1.7)
  height: auto
  margin-left: calc(var(--h) * -0.85)
  filter: drop-shadow(0 0.08em 0 rgba(3, 9, 14, 0.6))
  pointer-events: none

.rk-ribbon__twinkle
  position: absolute
  z-index: 2
  width: 0.7em
  height: 0.7em
  background: var(--rk-gold-hi)
  clip-path: polygon(50% 0, 60% 40%, 100% 50%, 60% 60%, 50% 100%, 40% 60%, 0 50%, 40% 40%)
  animation: rk-twinkle 2.4s ease-in-out infinite
  animation-play-state: var(--rk-idle)
  pointer-events: none
  &.is-l
    left: calc(var(--end) * -0.55)
    top: -0.1em
  &.is-r
    right: calc(var(--end) * -0.45)
    bottom: 0.15em
    animation-delay: -1.2s

@keyframes rk-ribbon-unfurl
  0%
    opacity: 0
    transform: scaleX(0.25) scaleY(0.8)
  55%
    opacity: 1
    transform: scaleX(1.06) scaleY(1.04)
  100%
    transform: scale(1)

@keyframes rk-ribbon-crest
  0%
    opacity: 0
    transform: translateY(-1.2em) scale(0.4) rotate(-14deg)
  100%
    opacity: 1
    transform: none
</style>
