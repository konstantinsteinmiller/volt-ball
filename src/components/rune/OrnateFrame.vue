<script setup lang="ts">
/**
 * The painted dressing of a card or window: four gold-and-lapis corner pieces (one painting, mirrored), and optionally the winged
 * sun disk on the top edge and a lotus finial on the bottom edge. Drop it as the FIRST child of any `position: relative` panel; it
 * is aria-hidden, never takes a tap, and lies over the panel's own border so the corners wrap it.
 *
 *   OrnateFrame                      four corners
 *   OrnateFrame(crest)               + the winged sun disk centred on the top edge
 *   OrnateFrame(finial)              + the lotus finial centred on the bottom edge
 *
 * Size comes from the custom property `--orn` (corner edge, default 46 px), so a small card can shrink the pieces.
 */
import { UI_ART } from './uiKitArt'

defineProps<{ crest?: boolean; finial?: boolean }>()
</script>

<template lang="pug">
.orn(aria-hidden="true")
  img.c.tl(:src="UI_ART.corner.tl" alt="" draggable="false")
  img.c.tr(:src="UI_ART.corner.tr" alt="" draggable="false")
  img.c.bl(:src="UI_ART.corner.bl" alt="" draggable="false")
  img.c.br(:src="UI_ART.corner.br" alt="" draggable="false")
  img.crest(v-if="crest" :src="UI_ART.crest" alt="" draggable="false")
  img.finial(v-if="finial" :src="UI_ART.finial" alt="" draggable="false")
</template>

<style scoped lang="sass">
.orn
  position: absolute
  inset: -7px
  pointer-events: none
  z-index: 2
.c
  position: absolute
  width: var(--orn, 46px)
  height: var(--orn, 46px)
  object-fit: contain
  filter: drop-shadow(0 2px 2px rgba(0, 0, 0, .55))
  user-select: none
  // the painted elbow lies 1.5 px inside the gold rim it wraps: every corner is nudged outward by that much (up/left, up/right, down/left, down/right)
  &.tl
    left: -1.5px
    top: -1.5px
  &.tr
    right: -1.5px
    top: -1.5px
  &.bl
    left: -1.5px
    bottom: -1.5px
  &.br
    right: -1.5px
    bottom: -1.5px
.crest
  position: absolute
  left: 50%
  top: 0
  width: calc(var(--orn, 46px) * 2.1)
  transform: translate(-50%, -62%)
  filter: drop-shadow(0 3px 3px rgba(0, 0, 0, .6))
.finial
  position: absolute
  left: 50%
  bottom: 0
  width: calc(var(--orn, 46px) * 1.1)
  transform: translate(-50%, 55%)
  filter: drop-shadow(0 3px 3px rgba(0, 0, 0, .6))
</style>
