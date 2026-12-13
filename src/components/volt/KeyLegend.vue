<script setup lang="ts">
/**
 * The per-stage key legend (plan A2): each stage lists only the actions it
 * teaches (`legend` in levels.js). A key cap lights while it is pressed, an action's
 * label turns green once its keys have been pressed often enough, and when every one has, the legend slides away.
 *
 * Stage 1's legend opens with THE W A S D CLUSTER (owner, 13 Dec 2026: "nothing tells the player how to move … the WASD helpers
 * with button highlight on press, hidden after the player pressed all buttons twice"): the four keys laid out as they lie under
 * the hand, in the letters of this keyboard (Z Q S D on AZERTY), each lighting on its press; the key that walks on (D) glows
 * until it has been pressed once. That legend leaves once every key in it has been pressed twice (legendRule.ts). Desktop only —
 * touch devices have the pad.
 *
 * The shot and the burst show their key AND the mouse button that does the same (the painted mouse, not the letters "LMB": a
 * laptop without a mouse reads the key, a mouse player the picture).
 */
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { screens, tutor, type LegendId } from '@/game/volt/host'
import { codesFor, primaryCode, type Action } from '@/game/volt/keyBindings'
import { keyLabel, type KeyWords } from '@/game/volt/keyLabels'
import { artUrl } from '@/game/volt/art.js'
import { countPresses, entryDone, legendDone, pressesNeeded, type Presses } from '@/game/volt/legendRule'

const { t } = useI18n()

// Each cap is an ACTION: its label is the key the player has bound, in the letters of this keyboard (keyBindings.ts, keyLabels.ts).
// `mouse` is the button that does the same: drawn beside the key.
type Active = keyof typeof screens.active
interface Entry { id: LegendId; keys: [Action, Active][]; mouse?: 'left' | 'right'; hold?: boolean; text?: string }
const LEGEND: Record<LegendId, Entry> = {
  move: { id: 'move', keys: [['left', 'left'], ['right', 'right']] }, // (drawn as the W A S D cluster: the template)
  jump: { id: 'jump', keys: [['jump', 'jump']] },
  dash: { id: 'dash', keys: [['dash', 'dash']] },
  beam: { id: 'beam', keys: [['beam', 'beam']], mouse: 'left', hold: true },
  radial: { id: 'radial', keys: [['radial', 'radial']], mouse: 'right', hold: true },
  // aboard the ride-in robot the two skill buttons do its things
  punch: { id: 'punch', keys: [['beam', 'beam']], mouse: 'left', text: 'volt.touch.punch' },
  eject: { id: 'eject', keys: [['radial', 'radial']], mouse: 'right', text: 'volt.touch.eject' }
}
const cap = (a: Action): string => keyLabel(primaryCode(a), t as KeyWords)
/** The cluster's top key: W while it still jumps (it is the jump's second key), else whatever the jump is bound to. */
const upCap = computed(() => keyLabel(codesFor('jump').includes('KeyW') ? 'KeyW' : primaryCode('jump'), t as KeyWords))
const MOUSE = { left: artUrl('ui/mouse-left'), right: artUrl('ui/mouse-right') }

const presses = ref<Presses>({})
const hidden = ref(false)
let hideTimer: ReturnType<typeof setTimeout> | null = null

const entries = computed(() => (screens.legend ?? []).map((id) => LEGEND[id]))
const need = computed(() => pressesNeeded(screens.legend ?? []))
const done = (id: LegendId): boolean => entryDone(id, presses.value, need.value)
/** The legend entry the first-play coach is teaching right now pulses. */
const COACHED: Record<string, LegendId> = { right: 'move', jump: 'jump', beam: 'beam', dash: 'dash' }
const coached = computed(() => (tutor.coach ? COACHED[tutor.coach] : null))

watch(() => screens.legend, () => {
  presses.value = {}
  hidden.value = false
  if (hideTimer) { clearTimeout(hideTimer); hideTimer = null }
})

watch(() => ({ ...screens.active }), (now, was) => {
  const legend = screens.legend
  if (!legend) return
  presses.value = countPresses({ ...presses.value }, was, now)
  // every key pressed often enough: it slides away after a moment
  if (!hideTimer && !hidden.value && legendDone(legend, presses.value)) hideTimer = setTimeout(() => { hideTimer = null; hidden.value = true }, 1800)
})
</script>

<template lang="pug">
  .key-legend(v-if="entries.length" :class="{ 'is-hidden': hidden, 'is-dim': screens.legendDim }")
    .entry(v-for="e in entries" :key="e.id" :class="{ 'is-used': done(e.id), 'is-coach': coached === e.id }")
      .wasd(v-if="e.id === 'move'")
        span.cap.is-w(:class="{ 'is-on': screens.active.jump }") {{ upCap }}
        span.cap.is-a(:class="{ 'is-on': screens.active.left }") {{ cap('left') }}
        span.cap.is-s(:class="{ 'is-on': screens.active.down }") {{ cap('down') }}
        span.cap.is-d(:class="{ 'is-on': screens.active.right, 'is-go': !presses.right }") {{ cap('right') }}
      .keys(v-else)
        span.cap(v-for="k in e.keys" :key="k[0]" :class="{ 'is-on': screens.active[k[1]] }") {{ cap(k[0]) }}
        template(v-if="e.mouse")
          span.or /
          img.mouse(v-if="MOUSE[e.mouse]" :src="MOUSE[e.mouse]" alt="" aria-hidden="true" draggable="false" :class="{ 'is-on': screens.active[e.keys[0][1]] }")
          span.cap.is-mouse(v-else :class="{ 'is-on': screens.active[e.keys[0][1]], 'is-right': e.mouse === 'right' }" aria-hidden="true")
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
  // in the cluster the coach teaches ONE key: the way on
  &.is-coach .wasd .cap:not(.is-d)
    animation: none
  // ...and that key glows from the first frame until it has been pressed once (a player who has not moved yet sees which one)
  .wasd .cap.is-go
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

// the four movement keys as they lie on the keyboard: one above, three below
.wasd
  display: grid
  grid-template-columns: repeat(3, auto)
  gap: 0.4vmin
  justify-items: center
  .is-w
    grid-area: 1 / 2
  .is-a
    grid-area: 2 / 1
  .is-s
    grid-area: 2 / 2
    opacity: 0.55 // (on foot it does nothing: there for the shape every keyboard player knows)
    &.is-on
      opacity: 1
  .is-d
    grid-area: 2 / 3

// the painted mouse, its pressed button lit; it brightens while that button (or its key) is down
.mouse
  height: clamp(1.9rem, 6vmin, 3rem)
  width: auto
  display: block
  filter: drop-shadow(0 1px 0 rgba(10, 8, 18, 0.6))
  &.is-on
    filter: brightness(1.35) drop-shadow(0 0 6px var(--ui-ok))
// (only while the painting is not in: a plain cap with one half marked)
.cap.is-mouse
  min-width: clamp(1rem, 3vmin, 1.5rem)
  padding: 0
  border-radius: 45% 45% 50% 50%
  background-image: linear-gradient(90deg, var(--ui-gold) 50%, transparent 50%)
  &.is-right
    background-image: linear-gradient(270deg, var(--ui-gold) 50%, transparent 50%)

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
