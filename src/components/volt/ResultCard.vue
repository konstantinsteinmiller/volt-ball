<script setup lang="ts">
/**
 * The stage result: EXTRACTED / BOSS DOWN, three stats (time, Volt left, hits
 * taken) and Next · Replay · Stages. It is an FModal, so the shell's pause gate
 * and the CrazyGames gameplay bracket close while it is up.
 *
 * Ads: the paced interstitial (`playResultInterstitial`, ~2 min of ACTIVE play
 * between ads, none on the CrazyGames basic launch) plays AFTER the player has
 * read this card and picked where to go, before the next stage loads — never
 * over the boss kill or the stats. A second tap while it is pending is ignored.
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { primaryCode } from '@/game/volt/keyBindings'
import { keyLabel, type KeyWords } from '@/game/volt/keyLabels'
import FModal from '@/components/molecules/FModal.vue'
import FButton from '@/components/atoms/FButton.vue'
import { screens, voltGame } from '@/game/volt/host'
import { playResultInterstitial } from '@/use/useBreakInterstitial'
import { LEVELS, PAR } from '@/game/volt/levels.js'
import { loadVoltBests, medalsFor } from '@/game/volt/progress'
import { prependBaseUrl } from '@/utils/function'
import { artUrl } from '@/game/volt/art.js'

const { t } = useI18n()
/** The painted level-select icon (control-icons sheet), or the vector menu glyph until it is in. */
const levelsArt = artUrl('ui/ctl-levels')
/** The key bound to an action, in this keyboard's letters (the caps follow a rebinding at once). */
const keyOf = (a: 'weapon' | 'tank' | 'bolt'): string => keyLabel(primaryCode(a), t as KeyWords)
const r = computed(() => screens.result)
const open = computed(() => !!screens.result)
const clock = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const MEDALS = ['speed', 'power', 'untouched'] as const
const medals = computed(() => {
  const res = r.value
  if (!res) return null
  const id = (LEVELS as { id: number }[])[res.level]?.id ?? res.level + 1
  const par = (PAR as Record<number, number>)[id] ?? 999
  const now = medalsFor(res, par)
  const best = medalsFor(res.best?.best ?? res, par)
  const target = { speed: `≤ ${clock(par)}`, power: '≥ 60%', untouched: '= 0' }
  return MEDALS.map((k) => ({ k, lit: best[k], fresh: now[k], target: target[k] }))
})
// the hidden tanks of the stage on a little map: found ones lit, missed ones marked where they hide (the hint)
const secrets = computed(() => {
  const list = r.value && !r.value.rush ? r.value.secrets ?? [] : []
  if (!list.length) return null
  const X = (x: number): number => 8 + x * 184, Y = (y: number): number => 52 - y * 42
  return {
    got: list.filter((s) => s.found).length,
    total: list.length,
    marks: list.map((s) => ({ found: s.found, x: X(s.x), y: Y(s.y) })),
    climbs: (r.value!.climbs ?? []).map((k) => ({ x: X(k.x), y: Y(k.h), w: Math.max(6, k.w * 184), h: k.h * 42 }))
  }
})
const art = {
  tank: artUrl('pickup/tank'), found: artUrl('ui/map-found'), missed: artUrl('ui/map-missed'), hero: artUrl('ui/map-hero'),
  dynamo: artUrl('prop/extractor-on'), girder: artUrl('prop/girder'), stone: artUrl('tile/stone')
}
const newBest = computed(() => { const i = r.value?.best?.improved; return !!i && (i.time || i.volt || i.hits) })

// the last stage has no Next: its card is the campaign's ending, with the medal tally to come back for
const finale = computed(() => {
  if (!r.value || r.value.hasNext || r.value.rush) return null
  const bests = loadVoltBests()
  const list = LEVELS as { id: number }[]
  let got = 0
  for (const lv of list) {
    const m = medalsFor(bests[String(lv.id)], (PAR as Record<number, number>)[lv.id] ?? 999)
    got += Number(m.speed) + Number(m.power) + Number(m.untouched)
  }
  return { n: list.length, got, total: list.length * 3 }
})
const title = computed(() => !r.value ? '' : r.value.rush ? t('volt.rush.title') : t(finale.value ? 'volt.result.finaleTitle' : r.value.boss ? 'volt.result.bossDown' : 'volt.result.extracted'))
const logo = prependBaseUrl('images/brand/volt-logo.webp')

let leaving = false
const leave = async (next: () => void): Promise<void> => {
  if (leaving) return
  leaving = true
  try {
    screens.result = null
    await playResultInterstitial()
  } finally {
    leaving = false
    next()
  }
}
const go = (level: number): void => { void leave(() => voltGame.value?.loadLevel(level)) }
const rush = (): void => { void leave(() => voltGame.value?.startRush()) }
const stages = (): void => { void leave(() => voltGame.value?.openLevels()) }
</script>

<template lang="pug">
  FModal(:model-value="open" :is-closable="false" :title="title")
    .result(v-if="r")
      img.finale-logo(v-if="finale" :src="logo" alt="Volt Ball" draggable="false")
      .sub {{ finale ? t('volt.result.finaleStages', { n: finale.n }) : t(r.boss ? 'volt.result.systemPurged' : 'volt.result.stageClear') }}
      .finale-medals(v-if="finale") {{ t('volt.result.finaleMedals', { got: finale.got, total: finale.total }) }}
      .finale-medals(v-if="r.rushBest") {{ t('volt.result.best') }} {{ clock(r.rushBest.best) }}
      .stats
        .stat(:class="{ 'is-best': r.best?.improved.time }")
          .v {{ clock(r.time) }}
          .l {{ t('volt.result.time') }}
          .b(v-if="r.best && !r.best.first") {{ t('volt.result.best') }} {{ clock(r.best.best.time) }}
        .stat(:class="{ 'is-best': r.best?.improved.volt }")
          .v {{ r.volt }}%
          .l {{ t('volt.result.voltLeft') }}
          .b(v-if="r.best && !r.best.first") {{ t('volt.result.best') }} {{ r.best.best.volt }}%
        .stat(:class="{ 'is-best': r.best?.improved.hits }")
          .v {{ r.hits }}
          .l {{ t('volt.result.hits') }}
          .b(v-if="r.best && !r.best.first") {{ t('volt.result.best') }} {{ r.best.best.hits }}
      .medals(v-if="medals && !r.rush" role="list" :aria-label="t('volt.medal.title')")
        .medal(v-for="m in medals" :key="m.k" role="listitem" :class="[`is-${m.k}`, { 'is-lit': m.lit, 'is-fresh': m.fresh }]")
          span.gem
          span.ml {{ t(`volt.medal.${m.k}`) }}
          span.mt {{ m.target }}
      .secrets(v-if="secrets")
        .s-title {{ t('volt.result.secrets', { got: secrets.got, total: secrets.total }) }}
        svg.s-map(viewBox="-6 -10 212 70" aria-hidden="true")
          //- the stage as a painted miniature: its girder floor, its towers in masonry, Volt at the start, the dynamo at the end
          svg(v-for="(k, i) in secrets.climbs" :key="`c${i}`" :x="k.x" :y="k.y" :width="k.w" :height="k.h" overflow="hidden")
            image(:href="art.stone" x="0" y="0" width="60" height="20.4" preserveAspectRatio="none")
            image(:href="art.stone" x="0" y="20.4" width="60" height="20.4" preserveAspectRatio="none")
            image(:href="art.stone" x="0" y="40.8" width="60" height="20.4" preserveAspectRatio="none")
          rect.s-climb(v-for="(k, i) in secrets.climbs" :key="`r${i}`" :x="k.x" :y="k.y" :width="k.w" :height="k.h")
          image(v-for="i in 4" :key="`g${i}`" :href="art.girder" :x="4 + (i - 1) * 48" y="51" width="48" height="6.5" preserveAspectRatio="none")
          image(:href="art.hero" x="-6" y="30" width="26" height="22")
          image(:href="art.dynamo" x="174" y="25" width="32" height="28")
          g(v-for="(m, i) in secrets.marks" :key="`m${i}`" :transform="`translate(${m.x} ${m.y - 3})`")
            g(:class="{ 's-missed': !m.found }")
              image(:href="m.found ? art.found : art.missed" x="-12" y="-12" width="24" height="24")
            image(v-if="m.found" :href="art.tank" x="-6" y="-7.5" width="12" height="15")
      .new-best(v-if="newBest" role="status") {{ t('volt.result.newBest') }}
      .new-weapon(v-if="r.newWeapon" role="status")
        .nw-title {{ t('volt.result.newWeapon') }}
        .nw-name {{ t(`volt.weapon.${r.newWeapon}`) }}
        .nw-how
          kbd {{ keyOf('weapon') }}
          span {{ t('volt.hud.weapon') }}
      .acts
        FButton(v-if="r.hasNext" type="warning" size="lg" icon="skip-forward" :label="t('volt.result.next')" @click="go(r.level + 1)")
        FButton(v-if="finale" type="warning" size="lg" :label="t('volt.rush.title')" @click="rush()")
        FButton(type="secondary" icon="replay" :label="t('volt.result.replay')" @click="r.rush ? rush() : go(r.level)")
        FButton(type="secondary" icon="menu" :art="levelsArt" :label="t('volt.result.stages')" @click="stages()")
</template>

<style scoped lang="sass">
@use '@/assets/css/tech' as *

.result
  display: flex
  flex-direction: column
  align-items: center
  gap: 1.6vmin
  min-width: min(84vw, 26rem)

.finale-logo
  width: min(60vw, 16rem, 34vh)
  height: auto

.finale-medals
  font-size: clamp(0.8rem, 2.8vmin, 1.15rem)
  letter-spacing: 0.12em
  text-transform: uppercase
  color: var(--ui-gold-hi)
  text-shadow: var(--ui-text-outline)

.sub
  font-size: clamp(0.7rem, 2.4vmin, 1rem)
  letter-spacing: 0.3em
  text-transform: uppercase
  color: var(--ui-dim)

.stats
  display: grid
  grid-template-columns: repeat(3, minmax(0, 1fr))
  gap: 1vmin
  width: 100%

.stat
  +tech-plate(var(--ui-slate), tech-fill(var(--ui-slate), 10%), 0.35rem, var(--ui-rim-w), false)
  padding: 1vmin 0.6vmin
  text-align: center
  .v
    font-size: clamp(1rem, 3.6vmin, 1.6rem)
    color: var(--ui-gold-hi)
    text-shadow: var(--ui-text-outline)
  .l
    font-size: clamp(0.55rem, 1.6vmin, 0.75rem)
    letter-spacing: 0.12em
    text-transform: uppercase
    color: var(--ui-dim)
  .b
    margin-top: 0.3em
    font-size: clamp(0.5rem, 1.4vmin, 0.68rem)
    letter-spacing: 0.06em
    color: var(--ui-cyan-hi)
  &.is-best
    --plate-edge: var(--ui-gold)
    .v
      color: #fff6c8

.medals
  display: flex
  gap: 1vmin
  flex-wrap: wrap
  justify-content: center

.medal
  display: flex
  align-items: center
  gap: 0.4em
  padding: 0.25em 0.7em 0.25em 0.35em
  border-radius: 999px
  background: rgba(143, 163, 199, 0.12)
  color: var(--ui-dim)
  font-size: clamp(0.6rem, 1.8vmin, 0.8rem)
  letter-spacing: 0.06em
  text-transform: uppercase
  opacity: 0.7
  .gem
    +tech-hex(rgba(255, 255, 255, 0.5), rgba(143, 163, 199, 0.35))
    width: 1.3em
    aspect-ratio: 1.1547
  .mt
    opacity: 0.75
    letter-spacing: 0.02em
  &.is-lit
    opacity: 1
    color: var(--ui-text)
    background: rgba(255, 210, 60, 0.14)
  &.is-lit.is-speed .gem
    +tech-hex(#e8fbff, radial-gradient(circle at 50% 35%, #fff, var(--ui-cyan)))
  &.is-lit.is-power .gem
    +tech-hex(#fff6c8, radial-gradient(circle at 50% 35%, #fff, var(--ui-gold)))
  &.is-lit.is-untouched .gem
    +tech-hex(#efe6ff, radial-gradient(circle at 50% 35%, #fff, #b08bff))
  &.is-lit.is-fresh
    animation: best-pop 0.5s cubic-bezier(0.2, 1.6, 0.4, 1) both

.secrets
  width: 100%
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.3vmin
  .s-title
    font-size: clamp(0.6rem, 1.8vmin, 0.8rem)
    letter-spacing: 0.14em
    text-transform: uppercase
    color: var(--ui-cyan-hi)
  .s-map
    width: min(100%, 28rem)
    height: clamp(4.2rem, 18vmin, 9.5rem)
    overflow: visible
  .s-climb
    fill: none
    stroke: #0a0812
    stroke-width: 1.2
  // a missed tank calls: its socket breathes
  .s-missed
    transform-box: fill-box
    transform-origin: center
    animation: s-ping 0.8s ease-in-out infinite alternate

@keyframes s-ping
  to
    transform: scale(1.22)

.new-weapon
  +tech-plate(#ffb23a, tech-fill(#ffb23a, 22%), 0.5rem)
  display: grid
  justify-items: center
  gap: 0.25em
  padding: 0.7em 1.6em
  animation: best-pop 0.5s 0.15s cubic-bezier(0.2, 1.6, 0.4, 1) both
  .nw-title
    font-size: clamp(0.6rem, 1.8vmin, 0.8rem)
    letter-spacing: 0.24em
    text-transform: uppercase
    color: var(--ui-dim)
  .nw-name
    font-size: clamp(1.1rem, 4vmin, 1.7rem)
    letter-spacing: 0.06em
    text-transform: uppercase
    color: #ffd27a
    text-shadow: var(--ui-text-outline), 0 0 14px rgba(255, 178, 58, 0.6)
  .nw-how
    display: flex
    align-items: center
    gap: 0.5em
    font-size: clamp(0.6rem, 1.8vmin, 0.8rem)
    color: var(--ui-dim)
    kbd
      font: inherit
      padding: 0 0.45em
      border: 1px solid var(--ui-dim)
      border-radius: 3px
      // a key cap means nothing on a touch screen (the HUD chip is tapped there)
      @media (pointer: coarse)
        display: none

.new-best
  +tech-plate(var(--ui-gold), tech-fill(var(--ui-gold), 26%), 0.4rem)
  padding: 0.4em 1.2em
  font-size: clamp(0.75rem, 2.4vmin, 1.05rem)
  letter-spacing: 0.14em
  text-transform: uppercase
  color: var(--ui-gold-hi)
  text-shadow: var(--ui-text-outline)
  animation: best-pop 0.5s cubic-bezier(0.2, 1.6, 0.4, 1) both

@keyframes best-pop
  from
    transform: scale(0.4)
    opacity: 0

@media (prefers-reduced-motion: reduce)
  .new-best, .new-weapon, .medal, .secrets .s-missed
    animation: none

.acts
  display: flex
  flex-wrap: wrap
  justify-content: center
  gap: 1.2vmin
</style>
