<script setup lang="ts">
/**
 * Touch pad for phones and tablets: the stick under the left thumb MOVES and JUMPS (flick it up), and three hexagon action
 * buttons under the right: beam and burst are HOLD to charge, dash a tap. So a charged shot can be held with the right thumb
 * while the left one jumps and steers — the two-thumb answer to "jump, then release the charge mid-air" (owner, 2026-12-02:
 * a separate jump button made that impossible). Pointer events with capture, so a thumb that slides off still releases.
 * Hidden on fine-pointer devices.
 */
import { computed, onBeforeUnmount, onMounted, reactive, ref, type Directive } from 'vue'
import { useI18n } from 'vue-i18n'
import { riding, tutor, voltGame } from '@/game/volt/host'
import { artUrl } from '@/game/volt/art.js'
import { createStickJump, stickJumpStep } from '@/game/volt/stickJump'

const { t } = useI18n()
const pressed = new Set<string>()

// The joystick is FLOATING: a thumb landing anywhere in the left half of the screen (below the top bar) plants the stick under itself, so
// nobody has to find a small base in the corner. The knob follows the thumb, and the game gets -1 / 0 / 1: a dead zone in the middle keeps a
// resting thumb from walking the hero, pushing past it runs. The base waits near the corner, away from the screen edge, until it is used.
const DEAD = 0.28
// FLICK UP TO JUMP: the thresholds and the cone live in stickJump.ts (tested there)
const knob = reactive({ x: 0, y: 0, on: false, cx: -1, cy: -1, up: false, pop: 0 })
const haptic = (): void => { try { navigator.vibrate?.(9) } catch { /* not allowed here: the jump is felt on screen */ } }
const setUp = (on: boolean): void => {
  if (on === knob.up) return
  knob.up = on
  if (on) { voltGame.value?.touchJump(); knob.pop++; haptic() }
  voltGame.value?.setTouchRise(on)
}
let stickId = -1
const jumpState = createStickJump()
let reach = 40
// the push is measured from where the thumb LANDED, never from the drawn base: a base kept on screen near an edge sits a little
// away from the thumb, and measured from it a thumb landing high in the zone jumped, one at the left edge walked (playtest-2)
let ox = 0, oy = 0
const stickMoveTo = (e: PointerEvent): void => {
  let dx = e.clientX - ox, dy = e.clientY - oy
  const len = Math.hypot(dx, dy)
  if (len > reach) { dx = dx / len * reach; dy = dy / len * reach }
  // the knob is drawn under the thumb, kept inside the base's ring
  let kx = ox + dx - knob.cx, ky = oy + dy - knob.cy
  const kl = Math.hypot(kx, ky), kr = reach * 1.15
  if (kl > kr) { kx = kx / kl * kr; ky = ky / kl * kr }
  knob.x = kx; knob.y = ky
  voltGame.value?.setTouchMove(Math.abs(dx) / reach < DEAD ? 0 : Math.sign(dx))
  const next = stickJumpStep(jumpState, dx, dy, reach) // (a small pump of the thumb is a second flick: stickJump.ts)
  if (next) setUp(next === 'fire')
}
const stickDown = (e: PointerEvent): void => {
  e.preventDefault()
  if (stickId >= 0) return
  const zone = e.currentTarget as HTMLElement
  const z = zone.getBoundingClientRect()
  const base = zone.querySelector('.stick') as HTMLElement | null
  const R = (base?.getBoundingClientRect().width ?? 120) / 2
  reach = R * 0.62
  stickId = e.pointerId; knob.on = true
  ox = e.clientX; oy = e.clientY
  // the base is drawn under the thumb, kept whole on the screen (its top may reach above the zone: it is only a drawing)
  knob.cx = Math.min(Math.max(e.clientX, z.left + R + 8), z.right - R - 8)
  knob.cy = Math.min(Math.max(e.clientY, R + 8), z.bottom - R - 8)
  zone.setPointerCapture?.(e.pointerId)
  stickMoveTo(e)
}
const stickMove = (e: PointerEvent): void => { if (e.pointerId === stickId) stickMoveTo(e) }
const stickUp = (e: PointerEvent): void => {
  if (e.pointerId !== stickId) return
  stickId = -1; knob.on = false; knob.x = knob.y = 0; knob.cx = knob.cy = -1
  jumpState.up = false; jumpState.peak = jumpState.trough = 0
  setUp(false)
  voltGame.value?.setTouchMove(0)
}
// THE STICK STEPS ASIDE (owner, 2026-12-02): while the hero is on screen near the stick, it fades to 40 % so the hero is never
// hidden under it. Checked ~8 times a second from the engine's own camera — no per-frame Vue update (the HUD was profiled for that).
const stickEl = ref<HTMLElement | null>(null)
const near = ref(false)
const NEAR_PAD = 56 // css px around the base: the ball's own size plus a little air
let nearTimer: ReturnType<typeof setInterval> | null = null
const checkNear = (): void => {
  const g = voltGame.value as { player?: { cx: number, cy: number }, _view?: { camX: number, camY: number, scale: number } } | null
  const el = stickEl.value
  if (!g?.player || !g._view || !el) { near.value = false; return }
  const r = el.getBoundingClientRect(), v = g._view
  const hx = (g.player.cx - v.camX) * v.scale, hy = (g.player.cy - v.camY) * v.scale
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2
  near.value = Math.hypot(hx - cx, hy - cy) < r.width / 2 + NEAR_PAD
}
// ...and so do the action buttons (playtest-flaws: at a stage's end the camera stops at the edge and the hero stood inside the
// discharge button; tip targets hid under them on a phone). Each one fades on its own while the hero is under it.
const actsEl = ref<HTMLElement | null>(null)
const nearAct = reactive({ beam: false, radial: false, dash: false } as Record<string, boolean>)
// ...and a foe behind a button (owner, 3 Dec 2026): the buttons stand at 80 % and drop to 60 % while a live foe (or the boss) is
// under one, so the player sees what is coming; back to 80 % once the area is clear
const foeAct = reactive({ beam: false, radial: false, dash: false } as Record<string, boolean>)
interface Box { x: number, y: number, w: number, h: number, alive?: boolean }
const FOE_PAD = 10 // css px: a foe touching the button's edge counts
const checkActs = (): void => {
  const g = voltGame.value as { player?: { cx: number, cy: number }, _view?: { camX: number, camY: number, scale: number }, world?: { enemies?: Box[], boss?: Box | null } } | null
  const box = actsEl.value
  if (!g?.player || !g._view || !box) return
  const v = g._view, hx = (g.player.cx - v.camX) * v.scale, hy = (g.player.cy - v.camY) * v.scale
  const foes: Box[] = (g.world?.enemies ?? []).filter((e) => e.alive)
  if (g.world?.boss?.alive) foes.push(g.world.boss)
  for (const el of Array.from(box.querySelectorAll<HTMLElement>('[data-coach]'))) {
    const r = el.getBoundingClientRect(), k = el.dataset.coach!
    nearAct[k] = hx > r.left - 30 && hx < r.right + 30 && hy > r.top - 30 && hy < r.bottom + 30
    foeAct[k] = foes.some((e) => {
      const l = (e.x - v.camX) * v.scale, t = (e.y - v.camY) * v.scale
      return l < r.right + FOE_PAD && l + e.w * v.scale > r.left - FOE_PAD && t < r.bottom + FOE_PAD && t + e.h * v.scale > r.top - FOE_PAD
    })
  }
}
onMounted(() => { nearTimer = setInterval(() => { checkNear(); checkActs() }, 120) })
onBeforeUnmount(() => { if (nearTimer) clearInterval(nearTimer) })
const baseStyle = computed(() => (knob.cx < 0 ? undefined : { left: `${knob.cx}px`, top: `${knob.cy}px`, bottom: 'auto', transform: 'translate(-50%, -50%)' }))
const hold = (which: 'beam' | 'radial', on: boolean, e: PointerEvent): void => {
  e.preventDefault()
  if (on === pressed.has(which)) return
  if (on) pressed.add(which); else pressed.delete(which)
  const el = e.currentTarget as HTMLElement
  el.classList.toggle('is-on', on)
  if (on) el.setPointerCapture?.(e.pointerId)
  voltGame.value?.setTouchHold(which, on)
}
const tap = (which: 'jump' | 'dash', e: PointerEvent): void => {
  e.preventDefault()
  if (which === 'jump') voltGame.value?.touchJump(); else voltGame.value?.touchDash()
}
// THE PAINTED ICONS (owner, 2026-12-02: "SUPER CLEARLY" what each button does; control-icons sheet). Each button shows its
// action's icon, and its word becomes the accessible name; with the art layer off or a painting missing, the word shows as before.
const ICON = { beam: artUrl('ui/ctl-beam'), punch: artUrl('ui/ctl-punch'), burst: artUrl('ui/ctl-burst'), eject: artUrl('ui/ctl-eject'), dash: artUrl('ui/ctl-dash') }
const beamAct = computed(() => (riding.value ? 'punch' : 'beam') as 'punch' | 'beam')
const burstAct = computed(() => (riding.value ? 'eject' : 'burst') as 'eject' | 'burst')
// a long word in some language ("SALTAR") must not run out of the hexagon: shrink the label until it fits the middle of the button
const vFit: Directive<HTMLElement> = {
  mounted: (el) => { fit(el); void document.fonts?.ready.then(() => fit(el)); new ResizeObserver(() => fit(el)).observe(el) }, updated: (el) => fit(el)
}
const fit = (el: HTMLElement): void => {
  if (!el.clientWidth) return
  el.style.fontSize = ''
  const room = el.clientWidth * 0.5
  const r = document.createRange(); r.selectNodeContents(el)
  let size = parseFloat(getComputedStyle(el).fontSize)
  for (let i = 0; i < 24 && size > 6 && r.getBoundingClientRect().width > room; i++) { size -= 0.5; el.style.fontSize = size + 'px' }
}

</script>

<template lang="pug">
  .touch-controls
    .stick-zone(
      @pointerdown="stickDown" @pointermove="stickMove" @pointerup="stickUp" @pointercancel="stickUp"
    )
      .stick(
        ref="stickEl"
        data-coach="right"
        :data-coaching="tutor.coach === 'right' || tutor.coach === 'jump' ? 'on' : undefined"
        :class="{ 'is-held': knob.on, 'is-near': near, 'is-up': knob.up }"
        :style="baseStyle"
        role="slider"
        :aria-label="t('ui.forward')"
      )
        //- the jump zone at the top of the base: a chevron that lights while the stick is up and pops on every flick
        .stick-up(:key="knob.pop" :class="{ 'is-lit': knob.up, 'is-pop': knob.pop > 0 }")
        .stick-knob(:class="{ 'is-on': knob.on }" :style="{ transform: `translate(${knob.x}px, ${knob.y}px)` }")
    .actions(ref="actsEl")
      //- the quarter-circle arc the two skill buttons sit on, drawn faintly around the main one
      .act-arc(aria-hidden="true")
      button.act.is-beam(:class="{ 'is-near': nearAct.beam, 'is-foe': foeAct.beam }" v-fit data-coach="beam" :data-coaching="tutor.coach === 'beam' ? 'on' : undefined" :aria-label="t(`volt.touch.${beamAct}`)" @pointerdown="hold('beam', true, $event)" @pointerup="hold('beam', false, $event)" @pointercancel="hold('beam', false, $event)")
        span.act-face(v-if="ICON[beamAct]")
          img.act-icon(:class="`i-${beamAct}`" :src="ICON[beamAct]" alt="" aria-hidden="true" draggable="false")
        template(v-else) {{ t(`volt.touch.${beamAct}`) }}
      button.act.is-burst(:class="{ 'is-near': nearAct.radial, 'is-foe': foeAct.radial }" v-fit data-coach="radial" :data-coaching="tutor.coach === 'radial' ? 'on' : undefined" :aria-label="t(`volt.touch.${burstAct}`)" @pointerdown="hold('radial', true, $event)" @pointerup="hold('radial', false, $event)" @pointercancel="hold('radial', false, $event)")
        span.act-face(v-if="ICON[burstAct]")
          img.act-icon(:class="`i-${burstAct}`" :src="ICON[burstAct]" alt="" aria-hidden="true" draggable="false")
        template(v-else) {{ t(`volt.touch.${burstAct}`) }}
      button.act.is-dash(:class="{ 'is-near': nearAct.dash, 'is-foe': foeAct.dash }" v-fit data-coach="dash" :data-coaching="tutor.coach === 'dash' ? 'on' : undefined" :aria-label="t('volt.touch.dash')" @pointerdown="tap('dash', $event)")
        span.act-face(v-if="ICON.dash")
          img.act-icon.i-dash(:src="ICON.dash" alt="" aria-hidden="true" draggable="false")
        template(v-else) {{ t('volt.touch.dash') }}
</template>

<style scoped lang="sass">
@use '@/assets/css/tech' as *

.touch-controls
  // THE SKILL ARC (owner, 3 Dec 2026, "like other action mobile games"): the three buttons stand on ONE quarter circle around
  // the screen's bottom-right corner — the dash at its lower-left end, the big charged shot in its MIDDLE, the discharge at its
  // upper-right end — so the right thumb, resting in the corner, reaches each by the same swing.
  // a skill button · the charged shot · the arc's radius: the shot (in the middle, 45° from either end) clears both neighbours,
  // whose centres are 2·R·sin(22.5°) = 0.765·R from it (no comment after a custom property: Sass keeps it in the value)
  --act-w: clamp(5.2rem, 17.6vmin, 7.9rem)
  --act-main: clamp(6.6rem, 23vmin, 10.4rem)
  --arc: calc((var(--act-main) + var(--act-w)) * 0.6536 + 3.2vmin)
  // the whole cluster's width: the stick zone ends where it begins (playtest-2: in portrait the dash button reached 13 px into
  // the zone, so a left thumb pressed dash)
  --acts-w: calc(var(--arc) + var(--act-w))
  position: absolute
  inset: auto 0 0 0
  z-index: 12
  display: none
  justify-content: space-between
  align-items: flex-end
  padding: 2vmin calc(2vmin + env(safe-area-inset-right)) calc(2.2vmin + env(safe-area-inset-bottom)) calc(2vmin + env(safe-area-inset-left))
  pointer-events: none
  touch-action: none
  user-select: none
  -webkit-user-select: none
  button
    pointer-events: auto
    font-family: inherit // not the `font` shorthand: it would reset each button's own font-size
    touch-action: none

@media (pointer: coarse)
  .touch-controls
    display: flex

// A NARROW PORTRAIT PHONE (0.7.1 playtest, Mali-G57 phone at 384 css px wide): the arc's rem floors made the cluster 219 px wide,
// so the dash button stood right against the stick and the lesson's lit ring around it. In portrait the buttons are also capped
// by the screen's WIDTH (18 % and 23 % of it): on a 384 px phone the cluster starts 33 px right of the stick (still over 4 rem a
// button: thumb-sized).
@media (max-aspect-ratio: 1/1)
  .touch-controls
    --act-w: min(clamp(5.2rem, 17.6vmin, 7.9rem), 18vw)
    --act-main: min(clamp(6.6rem, 23vmin, 10.4rem), 23vw)

// the left half of the screen below the top bar takes the thumb; the base is only drawn
.stick-zone
  position: fixed
  left: 0
  bottom: 0
  width: min(50vw, calc(100vw - var(--acts-w) - 2vmin - env(safe-area-inset-right) - 0.75rem))
  height: 78vh
  pointer-events: auto
  touch-action: none
.stick
  position: fixed
  left: calc(9vmin + env(safe-area-inset-left)) // away from the edge: the left thumb of a phone held in landscape reaches it
  bottom: calc(11vmin + env(safe-area-inset-bottom))
  width: clamp(7.5rem, 29vmin, 11.5rem)
  aspect-ratio: 1
  border-radius: 50%
  background: radial-gradient(circle, rgba(10, 18, 36, 0.35) 0 58%, rgba(77, 232, 255, 0.16) 60% 100%)
  border: var(--ui-rim-w) solid color-mix(in srgb, var(--ui-cyan) 70%, transparent)
  box-shadow: inset 0 0 1.2rem rgba(77, 232, 255, 0.18)
  pointer-events: none
  opacity: 0.8
  transition: opacity 0.2s ease-out
  &.is-held
    opacity: 1
  // the hero is close by: the stick steps aside (held or not)
  &.is-near
    opacity: 0.4
.stick-up
  position: absolute
  left: 50%
  top: 9%
  width: 26%
  height: 13%
  transform: translateX(-50%)
  clip-path: polygon(50% 0, 100% 70%, 82% 100%, 50% 45%, 18% 100%, 0 70%)
  background: color-mix(in srgb, var(--ui-cyan-hi) 45%, transparent)
  pointer-events: none
  transition: background 0.12s ease-out
  &.is-lit
    background: #ffffff
    filter: drop-shadow(0 0 0.35rem var(--ui-cyan-hi))
  &.is-pop
    animation: stick-up-pop 0.28s ease-out
@keyframes stick-up-pop
  0%
    transform: translateX(-50%) translateY(0) scale(1)
  40%
    transform: translateX(-50%) translateY(-28%) scale(1.35)
  100%
    transform: translateX(-50%) translateY(0) scale(1)
@media (prefers-reduced-motion: reduce)
  .stick-up.is-pop
    animation: none
.stick-knob
  position: absolute
  inset: 50% auto auto 50%
  width: 46%
  aspect-ratio: 1
  margin: -23% 0 0 -23%
  border-radius: 50%
  background: radial-gradient(circle at 50% 35%, var(--ui-cyan-hi), #1f6f9c)
  border: var(--ui-rim-w) solid #e8fbff
  box-shadow: 0 0.2rem 0.8rem rgba(0, 0, 0, 0.5)
  pointer-events: none
  &.is-on
    filter: brightness(1.25)

// a painted action icon sits in a window the shape of the socket's inner face: what reaches past it (the beam's cut-off end)
// disappears at the rim, as if it ran on under the frame. Never steals the press from the button.
.act-face
  position: absolute
  inset: 13% 10.5%
  clip-path: polygon(25% 0, 75% 0, 100% 50%, 75% 100%, 25% 100%, 0 50%)
  display: flex
  align-items: center
  justify-content: center
  pointer-events: none
.act-icon
  flex: 0 0 auto
  width: 80%
  height: 80%
  object-fit: contain
  pointer-events: none
  user-select: none
  -webkit-user-drag: none
  filter: drop-shadow(0 0.12rem 0 rgba(10, 8, 18, 0.55))
  // the charged shot: bigger and pushed right, its cut-off end runs on under the frame (owner, 2026-12-02)
  &.i-beam
    width: 118%
    height: 92%
    transform: translateX(17%)
  // the dash and the discharge read small in their sockets: 25 % bigger
  &.i-dash, &.i-burst
    width: 100%
    height: 100%

// the first-play coach points at this button: it breathes (the ring and the finger are
// drawn by TutorialLayer over it, so a class churn here can never clobber them)
[data-coaching]
  animation: coach-breathe 0.9s ease-in-out infinite
@keyframes coach-breathe
  0%, 100%
    transform: scale(1)
    filter: brightness(1)
  50%
    transform: scale(1.1)
    filter: brightness(1.35)
@media (prefers-reduced-motion: reduce)
  [data-coaching]
    animation: none
    filter: brightness(1.3)

.actions
  // jump lives on the stick: three buttons on an arc centred half a skill button in from the corner (angles: dash 180°, the
  // charged shot 135°, discharge 90°)
  margin-left: auto
  position: relative
  width: var(--acts-w)
  height: calc(var(--arc) + var(--act-w) * 0.866)
  flex: 0 0 auto
  .act
    position: absolute
.act-arc
  position: absolute
  right: calc(var(--act-w) * 0.5 - var(--arc))
  bottom: calc(var(--act-w) * 0.433 - var(--arc))
  width: calc(var(--arc) * 2)
  height: calc(var(--arc) * 2)
  border-radius: 50%
  border: 0.22rem solid color-mix(in srgb, var(--ui-cyan) 28%, transparent)
  // only its upper-left quarter: the line the two skills sit on
  clip-path: polygon(0 0, 50% 0, 50% 50%, 0 50%)
  pointer-events: none
.is-beam
  right: calc(var(--act-w) * 0.5 + var(--arc) * 0.7071 - var(--act-main) * 0.5)
  bottom: calc(var(--act-w) * 0.433 + var(--arc) * 0.7071 - var(--act-main) * 0.433)
  width: var(--act-main) !important
.is-dash
  right: var(--arc)
  bottom: 0
.is-burst
  right: 0
  bottom: var(--arc)

.act
  position: relative
  width: var(--act-w)
  aspect-ratio: 1.1547
  display: flex
  align-items: center
  justify-content: center
  // the hexagon narrows toward its points: the label keeps to the middle 60 %
  font-size: clamp(0.8rem, 2.4vmin, 1.1rem)
  letter-spacing: 0
  padding: 0 18%
  text-transform: uppercase
  white-space: nowrap
  color: var(--ui-ink)
  // 80 % at rest, so the play behind shows through (owner, 3 Dec 2026); a pressed button is solid
  opacity: 0.8
  transition: opacity 0.3s ease-out
  &.is-on, &:active
    transform: scale(0.92)
    filter: brightness(1.3)
    opacity: 1
  // a foe is behind it: fade further so it can be seen (and back once the area is clear)
  &.is-foe:not(.is-on)
    opacity: 0.6
  // the hero is under it: it steps aside, as the stick does (still pressable)
  &.is-near:not(.is-on)
    opacity: 0.4
.is-dash
  +tech-hex(#efe6ff, radial-gradient(circle at 50% 35%, #c9b4ff, #6a3fd0), var(--ui-rim-w))
.is-beam
  +tech-hex(#fff6c8, radial-gradient(circle at 50% 35%, var(--ui-gold-hi), #d9a400), var(--ui-rim-w))
.is-burst
  +tech-hex(#efe6ff, radial-gradient(circle at 50% 35%, #b08bff, #7a3fd0), var(--ui-rim-w))
</style>
