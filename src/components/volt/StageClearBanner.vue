<script setup lang="ts">
/**
 * The first stages' clear (host.stageClear): no result card, a banner over the stage that was just cleared — "Stage clear" and the
 * name of the stage that comes next — while it loads by itself (0.6.1 fit test: the card after Spark was where 19 % of the players
 * who cleared it quit). From stage 4 on the result card comes back.
 *
 * A PULL ACROSS THE CLEAR (0.8.6 fit test, report action 2: 22 % of the players who cleared Spark were gone before Gap Run's first
 * fifth): the road to the next boss — a node per stage, the cleared ones lit, the next one glowing, the boss's own portrait at the
 * end, "Stages to the boss: N" — and the skill the next stage brings, with its painted icon.
 *
 * A STRIP OVER PLAY (0.9.0 fit test, report action 2: about 1 in 10 of the players who cleared a stage never pressed on the next one):
 * the clear no longer holds the screen. The next stage loads after a beat with the ball already rolling (game.launchIn), and this
 * rides over its first seconds as a compact strip high on the screen, then slides away (host.CLEAR_STRIP_MS).
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { screens } from '@/game/volt/host'
import { LEVELS } from '@/game/volt/levels.js'
import { artUrl } from '@/game/volt/art.js'
import { clearRoad } from '@/game/volt/clearRoad.js'

const { t } = useI18n()
const nextId = computed(() => screens.clear ? (LEVELS as { id: number }[])[screens.clear.next]?.id ?? null : null)
const road = computed(() => screens.clear ? clearRoad(screens.clear.next) : null)
const bossArt = computed(() => road.value?.boss ? artUrl(`boss/${road.value.boss}`) : null)
const skillArt = computed(() => (road.value?.skills || []).map((k: string) => ({ k, src: artUrl(k) })).filter((s: { src: string | null }) => s.src))
</script>

<template lang="pug">
  .stage-clear-layer
    Transition(name="clear")
      .stage-clear(v-if="screens.clear" role="status")
        .title {{ t('volt.result.stageClear') }}
        .next(v-if="nextId !== null")
          span.arrow ▶
          span {{ t(`volt.level.${nextId}`) }}
        //- the road to the next boss: cleared, the next one (glowing), the rest, the boss
        .road(v-if="road")
          .nodes
            template(v-for="(n, i) in road.nodes" :key="i")
              span.link(v-if="i > 0" :class="{ 'is-done': n === 'done' || n === 'next' }")
              span.node(:class="`is-${n}`")
                img.boss-face(v-if="n === 'boss' && bossArt" :src="bossArt" alt="")
          .count {{ road.left > 0 ? t('volt.result.road', { n: road.left }) : t('volt.result.bossNext') }}
        //- the skill the next stage brings
        .skill(v-if="skillArt.length")
          img(v-for="s in skillArt" :key="s.k" :src="s.src" alt="")
          span {{ t('volt.result.newSkill') }}
    //- a label across the play field for a few seconds (host.banner): the B-side's "No-hit challenge!", its locked door
    Transition(name="clear")
      .room-banner(v-if="screens.banner && !screens.clear" :key="screens.banner" role="status" :class="{ 'is-gold': screens.banner === 'volt.bside.nohit' }") {{ t(screens.banner) }}
</template>

<style scoped lang="sass">
@use '@/assets/css/tech' as *

.stage-clear-layer
  position: absolute
  inset: 0
  pointer-events: none
  z-index: 16

.stage-clear
  position: absolute
  left: 0
  right: 0
  top: 15%
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.6vmin
  padding: 0 16px
  .title
    +tech-plate(var(--ui-cyan), tech-fill(var(--ui-cyan), 24%), 0.7rem)
    padding: 0.5vmin 3vmin
    font-size: clamp(1rem, 3.4vmin, 1.8rem)
    letter-spacing: 0.08em
    text-transform: uppercase
    text-align: center
    color: var(--ui-cyan-hi)
    text-shadow: var(--ui-text-outline), 0 0 18px rgba(127, 233, 255, 0.65)
  .next
    display: flex
    align-items: center
    gap: 0.8vmin
    font-size: clamp(0.75rem, 2.3vmin, 1.1rem)
    letter-spacing: 0.16em
    text-transform: uppercase
    color: var(--ui-gold-hi)
    text-shadow: var(--ui-text-outline)
    .arrow
      animation: nudge 0.7s ease-in-out infinite

.road
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.6vmin
  margin-top: 0.6vmin
  .nodes
    display: flex
    align-items: center
  .link
    width: clamp(14px, 4vmin, 34px)
    height: 0.6vmin
    min-height: 3px
    background: rgba(255, 255, 255, 0.25)
    box-shadow: 0 0 0 1px #120e1a
    &.is-done
      background: var(--ui-cyan)
  .node
    width: clamp(12px, 2.8vmin, 22px)
    aspect-ratio: 1
    border-radius: 50%
    border: 2px solid #120e1a
    background: rgba(255, 255, 255, 0.3)
    &.is-done
      background: var(--ui-cyan)
    &.is-next
      background: var(--ui-gold-hi)
      box-shadow: 0 0 0 2px #120e1a, 0 0 14px 4px rgba(255, 210, 58, 0.9)
      animation: road-glow 0.9s ease-in-out infinite
    &.is-boss
      width: clamp(30px, 7vmin, 54px)
      border-radius: 18%
      border-width: 3px
      background: radial-gradient(circle, #6a1b2a 0%, #2a0c16 75%)
      box-shadow: 0 0 12px 2px rgba(255, 90, 60, 0.7)
      display: grid
      place-items: center
      overflow: hidden
  .boss-face
    width: 92%
    height: 92%
    object-fit: contain
  .count
    font-size: clamp(0.75rem, 2.3vmin, 1.1rem)
    letter-spacing: 0.08em
    text-transform: uppercase
    color: #ffb59a
    text-shadow: var(--ui-text-outline)

.skill
  display: flex
  align-items: center
  gap: 1vmin
  margin-top: 0.8vmin
  font-size: clamp(0.75rem, 2.3vmin, 1.1rem)
  letter-spacing: 0.08em
  text-transform: uppercase
  color: #fff3c4
  text-shadow: var(--ui-text-outline), 0 0 12px rgba(255, 210, 58, 0.7)
  img
    height: clamp(24px, 5.5vmin, 44px)
    filter: drop-shadow(0 0 0.4rem rgba(255, 210, 58, 0.85))
    animation: skill-hop 0.9s ease-in-out infinite
    &:nth-child(2)
      animation-delay: 0.15s

@keyframes road-glow
  50%
    transform: scale(1.3)
@keyframes skill-hop
  0%, 100%
    transform: translateY(0)
  40%
    transform: translateY(-0.9vmin)

.room-banner
  +tech-plate(#ff7a4c, tech-fill(#ff7a4c, 30%), 0.7rem)
  position: absolute
  left: 0
  right: 0
  top: 18%
  width: fit-content
  margin: 0 auto
  padding: 0.9vmin 4vmin
  max-width: calc(100% - 32px)
  font-size: clamp(1rem, 4.4vmin, 2.2rem)
  letter-spacing: 0.06em
  text-transform: uppercase
  text-align: center
  color: #ffffff
  text-shadow: var(--ui-text-outline)
  &.is-gold
    +tech-plate(#ffd23a, tech-fill(#ffd23a, 26%), 0.7rem)
    color: #fff3c4
    text-shadow: var(--ui-text-outline), 0 0 16px rgba(255, 210, 58, 0.7)

.clear-enter-active
  transition: transform 0.4s cubic-bezier(0.2, 1.4, 0.4, 1), opacity 0.25s
.clear-leave-active
  transition: transform 0.35s ease-in, opacity 0.35s
.clear-enter-from
  transform: scale(0.7)
  opacity: 0
.clear-leave-to
  transform: translateY(-3vmin)
  opacity: 0

@keyframes nudge
  50%
    transform: translateX(0.5vmin)

@media (prefers-reduced-motion: reduce)
  .stage-clear .next .arrow, .road .node.is-next, .skill img
    animation: none
</style>
