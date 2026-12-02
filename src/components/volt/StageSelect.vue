<script setup lang="ts">
/**
 * Stage select (the pause menu too): a grid of tech-plate cards, gold for the
 * stage being played, red for boss arenas, slate and inert for locked stages.
 * The precursor of the Phase 4 Mega Man 2 boss select. Each cleared card
 * shows its three medals (speed, power, untouched) in the corner.
 */
import { useI18n } from 'vue-i18n'
import FModal from '@/components/molecules/FModal.vue'
import { computed } from 'vue'
import { LEVELS, PAR } from '@/game/volt/levels.js'
import { screens, voltGame } from '@/game/volt/host'
import { loadVoltBests, loadVoltProgress, medalsFor } from '@/game/volt/progress'
import FButton from '@/components/atoms/FButton.vue'
import { artUrl } from '@/game/volt/art.js'
import { loadCores } from '@/game/volt/cores'

// the painted look of a card: its stage's backdrop as a preview, a boss's portrait
const BOSS_PORTRAIT: Record<string, string> = { gunner: 'rig/gunner-ufo', diver: 'rig/diver-body', warden: 'rig/warden-body', overlord: 'rig/overlord-body' }
type CardLevel = { id: number, backdrop?: string, boss?: { archetype?: string }, flight?: unknown }
const cardBg = (lv: CardLevel): Record<string, string> => {
  const u = artUrl(`bg/${lv.backdrop || 'storm'}`)
  return u ? { '--card-bg': `url("${u}")` } : {}
}
// the airship stage shows the skimmer you fly, smaller than a boss (the card is not a boss card)
const portrait = (lv: CardLevel): string | null => (lv.boss?.archetype ? artUrl(BOSS_PORTRAIT[lv.boss.archetype] ?? '') : lv.flight ? artUrl('air/ship-fly') : null)

const { t } = useI18n()
// medals per stage, read from the bests each time the select opens
const medals = computed(() => {
  if (!screens.stageSelect) return {} as Record<number, boolean[]>
  const bests = loadVoltBests()
  const out: Record<number, boolean[]> = {}
  for (const lv of LEVELS as { id: number }[]) {
    const m = medalsFor(bests[String(lv.id)], (PAR as Record<number, number>)[lv.id] ?? 999)
    out[lv.id] = [m.speed, m.power, m.untouched]
  }
  return out
})
// stages hide energy tanks (a second one at the top of a climb): the card shows the icon, dim until all are found
const found = computed(() => new Set(screens.stageSelect ? (loadVoltProgress()?.found ?? []) : []))
const tankIcon = artUrl('pickup/tank')
// a stage with a B-side room shows its golden core: dark until the room is cleared without a hit
const coreIcon = artUrl('prop/bcore')
const cores = computed(() => new Set(screens.stageSelect ? loadCores() : []))
const hasSide = (lv: { warps?: unknown[] }): boolean => !!lv.warps?.length
const secret = (lv: { tanks?: { id: string }[] }): 'found' | 'hidden' | null => (lv.tanks?.length ? (lv.tanks.every((k) => found.value.has(k.id)) ? 'found' : 'hidden') : null)
const tally = (lv: { tanks?: { id: string }[] }): string => `${(lv.tanks ?? []).filter((k) => found.value.has(k.id)).length}/${lv.tanks?.length ?? 0}`

// the boss rush opens once the last boss has fallen
const rushOpen = computed(() => screens.stageSelect && !!loadVoltBests()[String((LEVELS as { id: number }[])[LEVELS.length - 1]!.id)])
const rush = (): void => { screens.stageSelect = false; voltGame.value?.startRush() }
const close = (): void => { screens.stageSelect = false }
const pick = (i: number): void => {
  if (i >= screens.unlocked) return
  screens.stageSelect = false
  voltGame.value?.loadLevel(i)
}
</script>

<template lang="pug">
  FModal(:model-value="screens.stageSelect" :title="t('volt.select.title')" @update:model-value="close()")
    .grid
      button.stage(
        v-for="(lv, i) in LEVELS"
        :key="lv.id"
        :class="{ 'is-boss': !!lv.boss, 'has-ship': !!lv.flight, 'is-current': i === screens.current, 'is-locked': i >= screens.unlocked }"
        :disabled="i >= screens.unlocked"
        :aria-label="`${i + 1} · ${t(`volt.level.${lv.id}`)}`"
        :style="cardBg(lv)"
        @click="pick(i)"
      )
        img.portrait(v-if="portrait(lv)" :class="{ 'is-ship': !!lv.flight }" :src="portrait(lv)" alt="" aria-hidden="true" draggable="false")
        span.n {{ i + 1 }}
        span.nm {{ t(`volt.level.${lv.id}`) }}
        span.tag(v-if="lv.boss") {{ t('volt.select.boss') }}
        img.secret(v-if="tankIcon && i < screens.unlocked && secret(lv)" :src="tankIcon" :class="`is-${secret(lv)}`" alt="" aria-hidden="true" draggable="false")
        img.core(v-if="coreIcon && i < screens.unlocked && hasSide(lv)" :src="coreIcon" :class="cores.has(lv.bsideKey ?? lv.id) ? 'is-won' : 'is-open'" alt="" aria-hidden="true" draggable="false")
        span.tally(v-if="i < screens.unlocked && (lv.tanks?.length ?? 0) > 1" aria-hidden="true") {{ tally(lv) }}
        span.medals(v-if="i < screens.unlocked && medals[lv.id]?.some(Boolean)" :aria-label="t('volt.medal.title')")
          i(v-for="(on, k) in medals[lv.id]" :key="k" :class="[['is-speed', 'is-power', 'is-untouched'][k], { 'is-on': on }]")
    .rush(v-if="rushOpen")
      FButton(type="danger" size="sm" :label="t('volt.rush.title')" @click="rush()")
</template>

<style scoped lang="sass">
@use '@/assets/css/tech' as *

.portrait
  display: none // shown by the painted skin (art-ui.sass)

.grid
  display: grid
  grid-template-columns: repeat(3, minmax(0, 1fr))
  gap: 1.4vmin
  margin-inline: auto
  // portrait: 3 × 4 cards, the width follows the height left over by the modal chrome
  width: min(100%, 86vw, 36rem, calc((100dvh - 12rem) * 1.1)) // 100 %: never wider than the modal's content box

// tall portrait phones: 2 × 6 wide cards, so long names keep one line
@media (max-aspect-ratio: 3/4)
  .grid
    grid-template-columns: repeat(2, minmax(0, 1fr))
    width: min(100%, 86vw, 26rem, calc((100dvh - 12rem) * 0.49))

// landscape (phones above all: 390 px tall): 4 × 3 cards, so the height budget
// buys width instead of leaving the grid a narrow column in a wide panel
@media (min-aspect-ratio: 5/4)
  .grid
    grid-template-columns: repeat(4, minmax(0, 1fr))
    width: min(100%, 86vw, 46rem, calc((100dvh - 8.5rem) * 1.95))

.stage
  +tech-plate(var(--ui-cyan), tech-fill(var(--ui-cyan), 16%), 0.6rem)
  aspect-ratio: 1.55 // room for a two-line name plus the BOSS tag
  min-height: 0
  overflow: hidden
  position: relative
  display: flex
  flex-direction: column
  align-items: center
  justify-content: center
  gap: 0.2em
  color: var(--ui-text)
  font: inherit
  transition: transform 0.08s, filter 0.12s
  &:hover:not(:disabled)
    filter: brightness(1.2)
  &:active:not(:disabled)
    transform: scale(0.95)
  &:focus-visible
    outline: 2px solid var(--ui-gold-hi)
    outline-offset: 3px
  &.is-boss
    --plate-edge: var(--ui-danger)
    --plate-fill: #{tech-fill(var(--ui-danger), 18%)}
  &.is-current
    --plate-edge: var(--ui-gold)
  &.is-locked
    --plate-edge: var(--ui-slate)
    opacity: 0.4
    filter: grayscale(0.8)
    cursor: default

.tally
  position: absolute
  right: 0.4em
  top: 62%
  font-size: 0.55em
  color: var(--ui-cyan-hi)
  text-shadow: var(--ui-text-outline)

.core
  position: absolute
  left: 0.35em
  bottom: 0.3em
  height: 26%
  &.is-open
    filter: brightness(0) opacity(0.5)
  &.is-won
    filter: drop-shadow(0 0 0.3em rgba(255, 205, 60, 0.9))

.secret
  position: absolute
  right: 0.35em
  bottom: 0.3em
  height: 26%
  &.is-hidden
    filter: brightness(0) opacity(0.55)

.rush
  display: flex
  justify-content: center
  padding-top: 0.8vmin

.n
  font-size: clamp(1.1rem, 4.6vmin, 2rem)
  text-shadow: var(--ui-text-outline)
.nm
  font-size: clamp(0.5rem, 1.4vmin, 0.66rem)
  letter-spacing: 0
  text-transform: uppercase
  color: var(--ui-dim)
  text-align: center
  line-height: 1.15
  // long compounds (ÜBERSPANNUNG, KONDENSATORLAGER) break with a hyphen in their
  // language instead of running under the corner brackets
  max-width: 100%
  padding: 0 0.9em
  hyphens: auto
  overflow-wrap: anywhere
.medals
  position: absolute
  top: 0.45em
  left: 0.6em
  display: flex
  gap: 0.25em
  i
    width: 0.55em
    height: 0.55em
    transform: rotate(45deg)
    background: rgba(143, 163, 199, 0.3)
    &.is-on.is-speed
      background: var(--ui-cyan)
    &.is-on.is-power
      background: var(--ui-gold)
    &.is-on.is-untouched
      background: #b08bff

.tag
  font-size: clamp(0.45rem, 1.4vmin, 0.62rem)
  letter-spacing: 0.2em
  text-transform: uppercase
  color: var(--ui-danger-hi)
</style>
