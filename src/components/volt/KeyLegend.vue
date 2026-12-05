<script setup lang="ts">
/**
 * The per-stage key legend (plan A2): each stage lists only the actions it
 * teaches (`legend` in levels.js). A key cap lights while held, an action's
 * label turns green once it has been used, and when every action has been
 * used the legend slides away — on Spark not before the ball is half way along (screens.legendHold, owner 5 Dec 2026: the floor
 * under it is solid there, it hides nothing). Desktop only — touch devices have the pad.
 */
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { screens, tutor, type LegendId } from '@/game/volt/host'
import { codesFor, primaryCode, type Action } from '@/game/volt/keyBindings'
import { keyLabel, type KeyWords } from '@/game/volt/keyLabels'

const { t } = useI18n()

// Each cap is an ACTION: its label is the key the player has bound, in the letters of this keyboard (keyBindings.ts, keyLabels.ts).
// `alt` is the other way to do it: a second default key that still works (Shift for the dash), or the mouse.
type Active = keyof typeof screens.active
interface Entry { id: LegendId; keys: [Action, Active][]; alt?: { code?: string; text?: string; active: Active }[]; hold?: boolean; text?: string }
const LEGEND: Record<LegendId, Entry> = {
  move: { id: 'move', keys: [['left', 'left'], ['right', 'right']] },
  jump: { id: 'jump', keys: [['jump', 'jump']] },
  dash: { id: 'dash', keys: [['dash', 'dash']], alt: [{ code: 'ShiftLeft', active: 'dash' }] },
  beam: { id: 'beam', keys: [['beam', 'beam']], alt: [{ text: 'LMB', active: 'beam' }], hold: true },
  radial: { id: 'radial', keys: [['radial', 'radial']], alt: [{ text: 'RMB', active: 'radial' }], hold: true },
  // aboard the ride-in robot the two skill buttons do its things
  punch: { id: 'punch', keys: [['beam', 'beam']], alt: [{ text: 'LMB', active: 'beam' }], text: 'volt.touch.punch' },
  eject: { id: 'eject', keys: [['radial', 'radial']], alt: [{ text: 'RMB', active: 'radial' }], text: 'volt.touch.eject' }
}
const cap = (a: Action): string => keyLabel(primaryCode(a), t as KeyWords)
/** The alternates still working: a default second key (Shift) only while no rebinding has taken it. */
const altsOf = (e: Entry): { label: string; active: Active }[] =>
  (e.alt ?? []).filter((x) => !x.code || codesFor(e.keys[0]![0]).includes(x.code)).map((x) => ({ label: x.text ?? keyLabel(x.code!, t as KeyWords), active: x.active }))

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
  maybeHide()
})
watch(() => screens.legendHold, () => maybeHide())
/** Every action used, and nothing holding it: it slides away after a moment. */
function maybeHide (): void {
  const legend = screens.legend
  if (!legend || hideTimer || screens.legendHold || !legend.every((id) => used.value[id])) return
  hideTimer = setTimeout(() => { hideTimer = null; if (!screens.legendHold) hidden.value = true }, 1800)
}
</script>

<template lang="pug">
  .key-legend(v-if="entries.length" :class="{ 'is-hidden': hidden, 'is-dim': screens.legendDim }")
    .entry(v-for="e in entries" :key="e.id" :class="{ 'is-used': used[e.id], 'is-coach': coached === e.id }")
      .keys
        span.cap(v-for="k in e.keys" :key="k[0]" :class="{ 'is-on': screens.active[k[1]] }") {{ cap(k[0]) }}
        template(v-if="altsOf(e).length")
          span.or /
          span.cap(v-for="k in altsOf(e)" :key="k.label" :class="{ 'is-on': screens.active[k.active] }") {{ k.label }}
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
