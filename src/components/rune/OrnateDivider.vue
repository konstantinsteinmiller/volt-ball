<script setup lang="ts">
// The painted gold divider (jewel between two papyrus scrolls) under a card's title or between its sections. Decoration only.
import { UI_ART } from './uiKitArt'
</script>

<template lang="pug">
img.orn-div(:src="UI_ART.divider" alt="" aria-hidden="true" draggable="false")
</template>

<style scoped lang="sass">
.orn-div
  display: block
  width: min(100%, 260px)
  height: auto
  margin: 0 auto
  pointer-events: none
  user-select: none
  filter: drop-shadow(0 1px 1px rgba(0, 0, 0, .5))
</style>
