<script setup lang="ts">
/**
 * Carried energy tanks (Mega Man 2's E-tanks): a canister and the count. Tap it
 * (or T / the gamepad's Y) to refill Volt to 100 %. Hidden until the first tank
 * is found, so it never clutters a first run.
 *
 * THE LOW-VOLT HELPER (fit test 0.5.1: players carried tanks and died of an empty bar anyway — nothing said a tank is a full
 * refill on demand). On the first stages, with a tank carried and the bar under 30 %, the chip pulses and a callout under it
 * reads "[T] Full energy" (touch: "Tap: full energy"). It never stops the game. (A tank also saves a life by itself when the bar
 * would flatline: game.js useTank(auto).)
 */
import { onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { primaryCode } from '@/game/volt/keyBindings'
import { keyLabel, type KeyWords } from '@/game/volt/keyLabels'
import { hud, voltGame } from '@/game/volt/host'
import { artUrl } from '@/game/volt/art.js'

const { t } = useI18n()
/** The key bound to an action, in this keyboard's letters (the caps follow a rebinding at once). */
const keyOf = (a: 'weapon' | 'tank' | 'bolt'): string => keyLabel(primaryCode(a), t as KeyWords)
const icon = artUrl('pickup/tank')
// A tap must work while the other thumb holds the stick: Chrome and Safari fire no `click` while a second finger is down
// (playtest-flaws T2: 14 taps at an empty bar, none answered). So a pointer acts on pointerdown, like the action buttons; the
// `click` that follows a mouse press is swallowed, and a keyboard's click (Enter / Space) still drinks it.
let pressedAt = -1e9
const onDown = (e: PointerEvent): void => { if (e.button > 0) return; e.preventDefault(); pressedAt = performance.now(); voltGame.value?.useTank() }
const onClick = (): void => { if (performance.now() - pressedAt > 700) voltGame.value?.useTank() }

// A tank picked up (roadmap #12): the count flashes yellow and swells to twice its size for 0.75 s, so the player sees what they
// just took. The swollen copy floats over the chip (the chip's cut corners would clip it); the count under it waits.
const GOT_MS = 750
const got = ref(0)
let gotTimer = 0
watch(() => hud.tanks, (n, was) => {
  if (!(n > (was ?? 0))) return
  window.clearTimeout(gotTimer)
  got.value = 0
  requestAnimationFrame(() => { got.value = n; gotTimer = window.setTimeout(() => { got.value = 0 }, GOT_MS) })
})
onBeforeUnmount(() => window.clearTimeout(gotTimer))
</script>

<template lang="pug">
  .tank-wrap(v-if="hud.tanks > 0")
    button.tank-chip(
      type="button"
      :class="{ 'is-hint': hud.tankHint }"
      :aria-label="`${t('volt.hud.tank')} (${hud.tanks})`"
      @pointerdown="onDown"
      @click="onClick"
    )
      img.icon(v-if="icon" :src="icon" alt="" aria-hidden="true" draggable="false")
      span.can(v-else) E
      span.count(:class="{ 'is-got': got }") ×{{ hud.tanks }}
      kbd.key {{ keyOf('tank') }}
    span.count-pop(v-if="got" :key="got" aria-hidden="true") ×{{ got }}
    //- the callout is a button too: "Tap: full energy" must do what it says (playtest-2)
    button.tank-hint(v-if="hud.tankHint" type="button" aria-live="polite" @pointerdown="onDown" @click="onClick")
      span.hint-keys
        kbd.hint-key {{ keyOf('tank') }}
        |  {{ t('volt.hud.tankHint') }}
      span.hint-touch {{ t('volt.hud.tankHintTouch') }}
</template>

<style scoped lang="sass">
@use '@/assets/css/tech' as *

.tank-wrap
  position: relative
  display: flex

.tank-chip
  +tech-plate(#7fe9ff, tech-fill(#7fe9ff, 16%), 0.5rem)
  display: flex
  align-items: center
  gap: 0.4em
  min-height: 44px
  padding: 0.2em 0.7em 0.2em 0.45em
  font-family: inherit
  font-size: clamp(0.65rem, 2vmin, 0.95rem)
  color: var(--ui-text)
  cursor: pointer
  white-space: nowrap
  &:active
    transform: scale(0.95)

.can
  display: grid
  place-items: center
  width: 1.2em
  height: 1.6em
  border: 2px solid #7fe9ff
  border-radius: 0.25em
  background: linear-gradient(0deg, #2ef2ff 62%, #123247 62%)
  color: #ffffff
  font-size: 0.8em
  text-shadow: var(--ui-text-outline)

.icon
  width: 1.7em
  height: 2em
  object-fit: contain

.count
  color: #bff6ff
  text-shadow: var(--ui-text-outline)
  &.is-got
    visibility: hidden

// the picked-up count: yellow, swelling to 2x and back over 0.75 s, over the chip's count
.count-pop
  position: absolute
  left: 2.4em
  top: 50%
  z-index: 2
  font-size: clamp(0.65rem, 2vmin, 0.95rem)
  font-weight: 700
  color: #ffd23a
  white-space: nowrap
  pointer-events: none
  text-shadow: var(--ui-text-outline), 0 0 0.6em rgba(255, 210, 58, 0.8)
  transform-origin: left center
  animation: tank-got 0.75s cubic-bezier(0.3, 1.6, 0.5, 1) both

@keyframes tank-got
  0%
    transform: translateY(-50%) scale(1)
  25%
    transform: translateY(-50%) scale(2.15) rotate(-6deg)
  45%
    transform: translateY(-50%) scale(1.9) rotate(4deg)
  75%
    transform: translateY(-50%) scale(2)
    color: #fff3a8
  100%
    transform: translateY(-50%) scale(1)
    color: #bff6ff

.key
  font: inherit
  font-size: 0.75em
  padding: 0 0.4em
  border: 1px solid color-mix(in srgb, var(--ui-text) 45%, transparent)
  border-radius: 3px
  color: var(--ui-dim)

.tank-chip.is-hint
  animation: tank-pulse 0.9s ease-in-out infinite

@keyframes tank-pulse
  50%
    transform: scale(1.12)
    filter: brightness(1.5) drop-shadow(0 0 0.5em #7fe9ff)

// the callout right under the chip (a tech plate clips its corners, so no arrow): tapping it uses a tank, like the chip
.tank-hint
  +tech-plate(#7fe9ff, tech-fill(#7fe9ff, 30%), 0.4rem)
  position: absolute
  top: calc(100% + 0.7em)
  left: 50%
  transform: translateX(-50%)
  padding: 0.3em 0.7em
  font-size: clamp(0.7rem, 2.1vmin, 1rem)
  color: #ffffff
  white-space: nowrap
  text-shadow: var(--ui-text-outline)
  font-family: inherit
  min-height: 44px
  cursor: pointer
  animation: hint-in 0.25s ease-out both
  &:active
    filter: brightness(1.3)

.hint-key
  font: inherit
  padding: 0 0.45em
  border: 2px solid #ffffff
  border-radius: 4px
  background: rgba(0, 0, 0, 0.35)

.hint-touch
  display: none

@keyframes hint-in
  from
    opacity: 0
    transform: translate(-50%, -0.4em)

@media (prefers-reduced-motion: reduce)
  .tank-chip.is-hint, .tank-hint, .count-pop
    animation: none

@media (pointer: coarse)
  .key
    display: none
  .hint-keys
    display: none
  .hint-touch
    display: inline
</style>
