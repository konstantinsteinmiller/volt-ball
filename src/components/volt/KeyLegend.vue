<script setup lang="ts">
/**
 * The per-stage key legend (plan A2): each stage lists only the actions it
 * teaches (`legend` in levels.js). A key cap lights while held, an action's
 * label turns green once it has been used, and when every action has been
 * used the legend slides away. Desktop only — touch devices have the pad.
 */
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { screens, tutor, type LegendId } from '@/game/volt/host'

const { t } = useI18n()

interface Entry { id: LegendId; keys: [string, keyof typeof screens.active][]; alt?: [string, keyof typeof screens.active][]; hold?: boolean; text?: string }
const LEGEND: Record<LegendId, Entry> = {
  move: { id: 'move', keys: [['A', 'left'], ['D', 'right']] },
  jump: { id: 'jump', keys: [['Space', 'jump']] },
  dash: { id: 'dash', keys: [['E', 'dash']], alt: [['Shift', 'dash']] },
  beam: { id: 'beam', keys: [['J', 'beam']], alt: [['LMB', 'beam']], hold: true },
  radial: { id: 'radial', keys: [['K', 'radial']], alt: [['RMB', 'radial']], hold: true },
  // aboard the ride-in robot the two skill buttons do its things
  punch: { id: 'punch', keys: [['J', 'beam']], alt: [['LMB', 'beam']], text: 'volt.touch.punch' },
  eject: { id: 'eject', keys: [['K', 'radial']], alt: [['RMB', 'radial']], text: 'volt.touch.eject' }
}

const used = ref<Partial<Record<LegendId, boolean>>>({})
const hidden = ref(false)
let hideTimer: ReturnType<typeof setTimeout> | null = null

const entries = computed(() => (screens.legend ?? []).map((id) => LEGEND[id]))
/** The legend entry the first-play coach is teaching right now pulses. */
const COACHED: Record<string, LegendId> = { right: 'move', jump: 'jump', beam: 'beam', dash: 'dash' }
const coached = computed(() => (tutor.coach ? COACHED[tutor.coach] : null))

watch(() => screens.legend, () => {
  used.value = {}
  hidden.value = false
  if (hideTimer) { clearTimeout(hideTimer); hideTimer = null }
})

watch(() => ({ ...screens.active }), (a) => {
  const legend = screens.legend
  if (!legend) return
  const act: Record<LegendId, boolean> = { move: a.left || a.right, jump: a.jump, dash: a.dash, beam: a.beam, radial: a.radial, punch: a.beam, eject: a.radial }
  for (const id of legend) if (act[id] && !used.value[id]) used.value = { ...used.value, [id]: true }
  if (!hideTimer && legend.every((id) => used.value[id])) hideTimer = setTimeout(() => { hidden.value = true }, 1800)
})
</script>

<template lang="pug">
  .key-legend(v-if="entries.length" :class="{ 'is-hidden': hidden, 'is-dim': screens.legendDim }")
    .entry(v-for="e in entries" :key="e.id" :class="{ 'is-used': used[e.id], 'is-coach': coached === e.id }")
      .keys
        span.cap(v-for="k in e.keys" :key="k[0]" :class="{ 'is-on': screens.active[k[1]] }") {{ k[0] }}
        template(v-if="e.alt")
          span.or /
          span.cap(v-for="k in e.alt" :key="k[0]" :class="{ 'is-on': screens.active[k[1]] }") {{ k[0] }}
      .label {{ t(e.text ?? `volt.legend.${e.id}`) }}{{ e.hold ? ` (${t('volt.legend.hold')})` : '' }}
</template>

<style scoped lang="sass">
@use '@/assets/css/tech' as *

.key-legend
  position: absolute
  left: 50%
  bottom: calc(2vmin + env(safe-area-inset-bottom))
  transform: translateX(-50%)
  z-index: 12
  display: flex
  flex-wrap: wrap
  justify-content: center
  align-items: flex-end
  gap: 1.6vmin
  max-width: 96vw
  padding: 1vmin 1.8vmin
  pointer-events: none
  +tech-plate(color-mix(in srgb, var(--ui-cyan) 55%, transparent), linear-gradient(180deg, rgba(20, 34, 67, 0.78), rgba(10, 18, 36, 0.82)), 0.5rem, var(--ui-rim-w), false)
  transition: opacity 0.6s, transform 0.6s
  &.is-dim
    opacity: 0.22
  &.is-hidden
    opacity: 0
    transform: translateX(-50%) translateY(20px)

.entry
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.5vmin
  &.is-used .label
    color: var(--ui-ok)
  &.is-coach .cap
    animation: coach-cap 0.9s ease-in-out infinite
@keyframes coach-cap
  0%, 100%
    filter: brightness(1)
  50%
    filter: brightness(1.8) drop-shadow(0 0 6px var(--ui-gold))

.keys
  display: flex
  align-items: center
  gap: 0.4vmin

.or
  color: var(--ui-slate)
  font-size: clamp(0.5rem, 1.4vmin, 0.65rem)

.cap
  +tech-plate(var(--ui-slate), linear-gradient(180deg, #1c2c52, #0e1730), 0.25rem, var(--ui-edge), false)
  min-width: clamp(1.4rem, 4.4vmin, 2.2rem)
  height: clamp(1.4rem, 4.4vmin, 2.2rem)
  padding: 0 0.7vmin
  display: flex
  align-items: center
  justify-content: center
  font-size: clamp(0.55rem, 1.7vmin, 0.8rem)
  &.is-on
    --plate-edge: var(--ui-ok)
    --plate-fill: linear-gradient(180deg, var(--ui-ok), #1fae73)
    color: var(--ui-ink)

.label
  font-size: clamp(0.5rem, 1.5vmin, 0.7rem)
  letter-spacing: 0.1em
  text-transform: uppercase
  color: var(--ui-dim)
  white-space: nowrap

@media (pointer: coarse)
  .key-legend
    display: none
</style>
