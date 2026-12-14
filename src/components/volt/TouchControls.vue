<script setup lang="ts">
/**
 * Touch pad for phones and tablets: the stick under the left thumb only MOVES; under the right thumb a big JUMP button in the
 * corner and three hexagons on the arc around it — the charged shot, the discharge and the dash (owner, 4 Dec 2026: the flick-up
 * jump on the stick failed most phone players in the Poki recordings, a wall jump could not be steered with it).
 *
 * THE LOCKED CHARGE (touchCharge.js): beam and burst are a TAP for the quick shot; held past a beat the charge LOCKS, the thumb
 * lifts and is free to jump, the button fills and shows TAP, and the next tap fires it. So "charge, jump, fire at the top"
 * is one thumb, never a chord. Pointer events with capture, so a thumb that slides off still lets go. Hidden on fine-pointer
 * devices. (The fallback scheme, should this not work out: mega-man-touch-controls.md.)
 */
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch, type Directive } from 'vue'
import { useI18n } from 'vue-i18n'
import { flyingShip, riding, skillsUi, tipState, tutor, voltGame } from '@/game/volt/host'
import { tipCoach } from '@/game/volt/tips.js'
import { artUrl } from '@/game/volt/art.js'
import { TUNING } from '@/game/volt/tuning.js'

const { t } = useI18n()
const pressed = new Set<string>()

// The joystick is FLOATING: a thumb landing anywhere in the left half of the screen (below the top bar) plants the stick under itself, so
// nobody has to find a small base in the corner. The knob follows the thumb, and the game gets -1 / 0 / 1: a dead zone in the middle keeps a
// resting thumb from walking the hero, pushing past it runs. The base waits near the corner, away from the screen edge, until it is used.
const DEAD = 0.28
const knob = reactive({ x: 0, y: 0, on: false, cx: -1, cy: -1 })
const haptic = (): void => { try { navigator.vibrate?.(9) } catch { /* not allowed here: the jump is felt on screen */ } }
let stickId = -1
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
/** A tip pointing at the dash (Gap Run's charged field) flashes its button, as the jump coach does (0.10.3 report, action D). */
const tipDash = computed(() => tipCoach(tipState.id) === 'dash')
const nearAct = reactive({ jump: false, beam: false, radial: false, dash: false } as Record<string, boolean>)
// ...and a foe behind a button (owner, 3 Dec 2026): the buttons stand at 80 % and drop to 60 % while a live foe (or the boss) is
// under one, so the player sees what is coming; back to 80 % once the area is clear
const foeAct = reactive({ jump: false, beam: false, radial: false, dash: false } as Record<string, boolean>)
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
onBeforeUnmount(() => { if (nearTimer) clearInterval(nearTimer); cancelAnimationFrame(chargeRaf); window.clearTimeout(arrivedTimer) })
const baseStyle = computed(() => (knob.cx < 0 ? undefined : { left: `${knob.cx}px`, top: `${knob.cy}px`, bottom: 'auto', transform: 'translate(-50%, -50%)' }))
const hold = (which: 'beam' | 'radial', on: boolean, e: PointerEvent): void => {
  e.preventDefault()
  if (on === pressed.has(which)) return
  if (on) pressed.add(which); else pressed.delete(which)
  const el = e.currentTarget as HTMLElement
  el.classList.toggle('is-on', on)
  if (on) el.setPointerCapture?.(e.pointerId)
  voltGame.value?.setTouchHold(which, on)
  watchCharge()
}
const tap = (which: 'jump' | 'dash', e: PointerEvent): void => {
  e.preventDefault()
  if (which === 'jump') voltGame.value?.touchJump(); else voltGame.value?.touchDash()
}
// THE JUMP BUTTON: a press jumps (again in the air: the double jump; at a wall: the wall jump), and while it is held the
// airship climbs
const jumpDown = (e: PointerEvent): void => {
  e.preventDefault()
  ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  voltGame.value?.touchJump(); voltGame.value?.setTouchRise(true); haptic()
}
const jumpUp = (e: PointerEvent): void => { e.preventDefault(); voltGame.value?.setTouchRise(false) }

// THE LOCKED CHARGE ON THE BUTTON: while a charge runs (held past the lock, or locked with the thumb off) the button's ring
// fills with it, and a locked one shows TAP and breathes. Written straight onto the elements from one rAF loop that runs only
// while a charge does (no per-frame Vue update).
const beamEl = ref<HTMLElement | null>(null)
const burstEl = ref<HTMLElement | null>(null)
const locked = reactive({ beam: false, radial: false })
let chargeRaf = 0
interface ChargeGame { touchCharge?: { charging: (k: string) => boolean, locked: (k: string) => boolean }, skills?: { beamCharge: number, radialCharge: number } }
const chargeFrame = (): void => {
  chargeRaf = 0
  const g = voltGame.value as ChargeGame | null
  const tc = g?.touchCharge, sk = g?.skills
  let any = false
  for (const [k, el, f] of [['beam', beamEl.value, sk ? sk.beamCharge / TUNING.beamMaxHold : 0], ['radial', burstEl.value, sk ? sk.radialCharge / TUNING.radialMaxHold : 0]] as const) {
    const on = !riding.value && !!tc?.charging(k), lock = !riding.value && !!tc?.locked(k) // (aboard the robot nothing charges)
    if (locked[k] !== lock) locked[k] = lock
    el?.style.setProperty('--charge', on ? String(Math.min(1, Math.max(0, f))) : '0')
    el?.classList.toggle('is-charging', on)
    any ||= on || pressed.has(k)
  }
  if (any) chargeRaf = requestAnimationFrame(chargeFrame)
}
const watchCharge = (): void => { if (!chargeRaf) chargeRaf = requestAnimationFrame(chargeFrame) }
// THE PAINTED ICONS (owner, 2026-12-02: "SUPER CLEARLY" what each button does; control-icons sheet). Each button shows its
// action's icon, and its word becomes the accessible name; with the art layer off or a painting missing, the word shows as before.
// (the jump and the airship's rise: their painted icons from the control-icons sheet, shipped again with the jump button)
const ICON = { beam: artUrl('ui/ctl-beam'), punch: artUrl('ui/ctl-punch'), burst: artUrl('ui/ctl-burst'), eject: artUrl('ui/ctl-eject'), dash: artUrl('ui/ctl-dash'), jump: artUrl('ui/ctl-jump'), rise: artUrl('ui/ctl-rise') }
// the stick's painted base and knob (stick-ui sheet; art-todo 4c), over the CSS ring and ball they replace when shipped
const STICK = { base: artUrl('ui/stick-base'), knob: artUrl('ui/stick-knob') }
const stickArt = STICK.base && STICK.knob ? { '--stick-base': `url("${STICK.base}")`, '--stick-knob': `url("${STICK.knob}")` } : null
// THE SKILL BUTTONS ARRIVE WITH THEIR LESSON (owner, 5 Dec 2026): the dash and the burst are not on the pad until Gap Run's charged
// field and vault introduce them (game.js skillsShown); the one that has just arrived pops in with a ring of sparks and keeps the
// coach's breathing for a few seconds, so the eye goes to it
const arrived = reactive({ dash: false, radial: false } as Record<'dash' | 'radial', boolean>)
let arrivedTimer = 0
watch(() => skillsUi.freshTick, () => {
  const k = skillsUi.fresh
  if (!k) return
  arrived.dash = k === 'dash'; arrived.radial = k === 'radial'
  window.clearTimeout(arrivedTimer)
  arrivedTimer = window.setTimeout(() => { arrived.dash = arrived.radial = false }, ARRIVE_MS)
})
/** How long a just-arrived skill button keeps its welcome (the pop, then the breathing). */
const ARRIVE_MS = 4200
const jumpAct = computed(() => (flyingShip.value ? 'rise' : 'jump') as 'rise' | 'jump')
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
        :data-coaching="tutor.coach === 'right' || tutor.coach === 'left' ? 'on' : undefined"
        :class="{ 'is-held': knob.on, 'is-near': near, 'is-painted': !!stickArt }"
        :style="[baseStyle, stickArt || {}]"
        role="slider"
        :aria-label="t('ui.forward')"
      )
        .stick-knob(:class="{ 'is-on': knob.on }" :style="{ transform: `translate(${knob.x}px, ${knob.y}px)` }")
    .actions(ref="actsEl")
      //- the quarter-circle arc the two skill buttons sit on, drawn faintly around the main one
      .act-arc(aria-hidden="true")
      button.act.is-jump(:class="{ 'is-near': nearAct.jump, 'is-foe': foeAct.jump }" v-fit data-coach="jump" :data-coaching="tutor.coach === 'jump' ? 'flash' : undefined" :aria-label="t(`volt.touch.${jumpAct}`)" @pointerdown="jumpDown" @pointerup="jumpUp" @pointercancel="jumpUp")
        span.act-face(v-if="ICON[jumpAct]")
          img.act-icon(:class="`i-${jumpAct}`" :src="ICON[jumpAct]" alt="" aria-hidden="true" draggable="false")
        template(v-else) {{ t(`volt.touch.${jumpAct}`) }}
      button.act.is-beam(ref="beamEl" :class="{ 'is-near': nearAct.beam, 'is-foe': foeAct.beam, 'is-locked': locked.beam }" v-fit data-coach="beam" :data-coaching="tutor.coach === 'beam' ? 'on' : undefined" :aria-label="t(`volt.touch.${beamAct}`)" @pointerdown="hold('beam', true, $event)" @pointerup="hold('beam', false, $event)" @pointercancel="hold('beam', false, $event)")
        span.act-face(v-if="ICON[beamAct]")
          img.act-icon(:class="`i-${beamAct}`" :src="ICON[beamAct]" alt="" aria-hidden="true" draggable="false")
        template(v-else) {{ t(`volt.touch.${beamAct}`) }}
        span.act-tap(v-if="locked.beam" aria-hidden="true") {{ t('volt.tut.tap') }}
      button.act.is-burst(v-show="skillsUi.radial || riding" ref="burstEl" :class="{ 'is-near': nearAct.radial, 'is-foe': foeAct.radial, 'is-locked': locked.radial, 'is-arrived': arrived.radial }" v-fit data-coach="radial" :data-coaching="tutor.coach === 'radial' || arrived.radial ? 'on' : undefined" :aria-label="t(`volt.touch.${burstAct}`)" @pointerdown="hold('radial', true, $event)" @pointerup="hold('radial', false, $event)" @pointercancel="hold('radial', false, $event)")
        span.act-face(v-if="ICON[burstAct]")
          img.act-icon(:class="`i-${burstAct}`" :src="ICON[burstAct]" alt="" aria-hidden="true" draggable="false")
        template(v-else) {{ t(`volt.touch.${burstAct}`) }}
        span.act-tap(v-if="locked.radial" aria-hidden="true") {{ t('volt.tut.tap') }}
      button.act.is-dash(v-show="skillsUi.dash || riding" :class="{ 'is-near': nearAct.dash, 'is-foe': foeAct.dash, 'is-arrived': arrived.dash }" v-fit data-coach="dash" :data-coaching="tutor.coach === 'dash' || tipDash ? 'flash' : arrived.dash ? 'on' : undefined" :aria-label="t('volt.touch.dash')" @pointerdown="tap('dash', $event)")
        span.act-face(v-if="ICON.dash")
          img.act-icon.i-dash(:src="ICON.dash" alt="" aria-hidden="true" draggable="false")
        template(v-else) {{ t('volt.touch.dash') }}
</template>

<style scoped lang="sass">
@use '@/assets/css/tech' as *

.touch-controls
  // THE SKILL ARC (owner, 3 Dec 2026, "like other action mobile games"; 4 Dec 2026: jump is a button again): the big JUMP sits
  // in the screen's bottom-right corner where the right thumb rests, and the three skills stand on ONE quarter circle around it
  // — the dash at its lower-left end, the big charged shot in its MIDDLE, the discharge at its upper end — so the thumb reaches
  // each by the same swing from the jump.
  // a skill button · the charged shot · the jump · the arc's radius: the shot (in the middle, 45° from either end) clears both
  // neighbours, whose centres are 2·R·sin(22.5°) = 0.765·R from it, and every one clears the jump at the centre
  // (no comment after a custom property: Sass keeps it in the value)
  --act-w: clamp(5.2rem, 17.6vmin, 7.9rem)
  --act-main: clamp(6.6rem, 23vmin, 10.4rem)
  --act-jump: var(--act-main)
  --arc: calc((var(--act-main) + var(--act-w)) * 0.6536 + 3.2vmin)
  // the jump's centre, from the cluster's right and bottom edges (the arc's centre)
  --jx: calc(var(--act-jump) * 0.5)
  --jy: calc(var(--act-jump) * 0.433)
  // the whole cluster's width: the stick zone ends where it begins (playtest-2: in portrait the dash button reached 13 px into
  // the zone, so a left thumb pressed dash)
  --acts-w: calc(var(--jx) + var(--arc) + var(--act-w) * 0.5)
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
    --act-jump: min(clamp(6.6rem, 23vmin, 10.4rem), 23vw)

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
  &.is-painted
    background: var(--stick-base) center / 100% 100% no-repeat
    border: none
    box-shadow: none
    .stick-knob
      background: var(--stick-knob) center / 100% 100% no-repeat
      border: none
      box-shadow: none
      filter: drop-shadow(0 0.2rem 0.4rem rgba(0, 0, 0, 0.5))
      &.is-on
        filter: drop-shadow(0 0.2rem 0.4rem rgba(0, 0, 0, 0.5)) brightness(1.2)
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
  // the jump and the rise: tall icons, the whole height of their window
  &.i-jump, &.i-rise
    width: 90%
    height: 100%

// a skill button that has just arrived (skillsUi.fresh): it pops in from nothing, overshoots with a white flash, then breathes like
// a coached button for a few seconds (the hexagon is clipped: nothing can be drawn round its outside, so the pop and the flash say it)
.act.is-dash.is-arrived, .act.is-burst.is-arrived
  animation: arrive-pop 0.7s cubic-bezier(0.2, 1.6, 0.4, 1) both, coach-breathe 0.9s ease-in-out 0.7s infinite
@keyframes arrive-pop
  0%
    transform: scale(0) rotate(-30deg)
    filter: brightness(3)
    opacity: 0
  60%
    transform: scale(1.3) rotate(4deg)
    filter: brightness(2)
    opacity: 1
  100%
    transform: scale(1) rotate(0)
    filter: brightness(1)
    opacity: 1
@media (prefers-reduced-motion: reduce)
  .act.is-dash.is-arrived, .act.is-burst.is-arrived
    animation: none
    filter: brightness(1.3)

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
// ...and the JUMP, the first button a phone player has to find (0.10.3 report: one in ten pushed against Spark's first block
// without it): it flashes white, bigger, twice a beat, not a breath
[data-coaching="flash"]
  animation: coach-flash 0.55s ease-out infinite
@keyframes coach-flash
  0%
    transform: scale(1.18)
    filter: brightness(2.3) drop-shadow(0 0 14px rgba(255, 255, 255, 0.95))
  60%, 100%
    transform: scale(1)
    filter: brightness(1.1) drop-shadow(0 0 2px rgba(255, 255, 255, 0.3))
@media (prefers-reduced-motion: reduce)
  [data-coaching]
    animation: none
    filter: brightness(1.3)

.actions
  // the jump in the corner, three buttons on an arc centred on it (angles: dash 180°, the charged shot 135°, discharge 90°)
  // PINNED to the corner, not pushed there by flex (`margin-left: auto`): Poki's playtest recorder films the DOM through a
  // clone that lost the flex push, and its videos showed the whole cluster at the LEFT, over the stick (roadmap #12; probe:
  // tools/poki-recorder/probe.mjs --profile phone)
  position: absolute
  right: calc(2vmin + env(safe-area-inset-right))
  bottom: calc(2.2vmin + env(safe-area-inset-bottom))
  width: var(--acts-w)
  height: calc(var(--jy) + max(var(--arc) + var(--act-w) * 0.433, var(--arc) * 0.7071 + var(--act-main) * 0.433))
  flex: 0 0 auto
  .act
    position: absolute
.act-arc
  position: absolute
  right: calc(var(--jx) - var(--arc))
  bottom: calc(var(--jy) - var(--arc))
  width: calc(var(--arc) * 2)
  height: calc(var(--arc) * 2)
  border-radius: 50%
  border: 0.22rem solid color-mix(in srgb, var(--ui-cyan) 28%, transparent)
  // only its upper-left quarter: the line the two skills sit on
  clip-path: polygon(0 0, 50% 0, 50% 50%, 0 50%)
  pointer-events: none
.is-jump
  right: 0
  bottom: 0
  width: var(--act-jump) !important
.is-beam
  right: calc(var(--jx) + var(--arc) * 0.7071 - var(--act-main) * 0.5)
  bottom: calc(var(--jy) + var(--arc) * 0.7071 - var(--act-main) * 0.433)
  width: var(--act-main) !important
.is-dash
  right: calc(var(--jx) + var(--arc) - var(--act-w) * 0.5)
  bottom: calc(var(--jy) - var(--act-w) * 0.433)
.is-burst
  right: calc(var(--jx) - var(--act-w) * 0.5)
  bottom: calc(var(--jy) + var(--arc) - var(--act-w) * 0.433)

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
.is-jump
  +tech-hex(#e8fbff, radial-gradient(circle at 50% 35%, var(--ui-cyan-hi), #1f6f9c), var(--ui-rim-w))
.is-dash
  +tech-hex(#efe6ff, radial-gradient(circle at 50% 35%, #c9b4ff, #6a3fd0), var(--ui-rim-w))
.is-beam
  +tech-hex(#fff6c8, radial-gradient(circle at 50% 35%, var(--ui-gold-hi), #d9a400), var(--ui-rim-w))
.is-burst
  +tech-hex(#efe6ff, radial-gradient(circle at 50% 35%, #b08bff, #7a3fd0), var(--ui-rim-w))
// THE CHARGE ON ITS BUTTON (touchCharge.js): a bright band rises up the hexagon's face as the charge grows (--charge 0..1, set
// per frame by chargeFrame), and a LOCKED charge breathes and carries a TAP chip: the next tap fires it
.is-beam, .is-burst
  &::after
    content: ''
    position: absolute
    // the face window inside the painted frame (as .act-face): the charge never spills over the rim
    inset: 13% 10.5%
    clip-path: polygon(25% 0, 75% 0, 100% 50%, 75% 100%, 25% 100%, 0 50%)
    background: linear-gradient(to top, rgba(255, 210, 58, 0.5) calc(var(--charge, 0) * 100%), transparent calc(var(--charge, 0) * 100%))
    pointer-events: none
    opacity: 0
    transition: opacity 0.12s ease-out
  &.is-charging::after
    opacity: 1
  &.is-locked
    opacity: 1
    animation: charge-locked 0.7s ease-in-out infinite
// a glow that breathes around the button (no strong brightness: it washed the icon and the chip out)
@keyframes charge-locked
  0%, 100%
    filter: brightness(1.08) drop-shadow(0 0 0.15rem rgba(255, 210, 58, 0.6))
  50%
    filter: brightness(1.15) drop-shadow(0 0 0.7rem rgba(255, 210, 58, 1))
@media (prefers-reduced-motion: reduce)
  .is-beam.is-locked, .is-burst.is-locked
    animation: none
    filter: brightness(1.1) drop-shadow(0 0 0.5rem rgba(255, 210, 58, 0.9))
.act-tap
  position: absolute
  // inside the hexagon (the button is clipped to it): low on its face, under the icon
  left: 50%
  bottom: 5%
  transform: translateX(-50%)
  padding: 0.05rem 0.45rem
  border-radius: 0.4rem
  // a fixed size: the label fitting (v-fit) shrinks the button's own font, never this chip
  font-size: 0.85rem
  line-height: 1.2
  letter-spacing: 0.04em
  color: #120e1a
  background: #ffd23a
  border: 0.15rem solid #120e1a
  text-shadow: none
  pointer-events: none
  white-space: nowrap
</style>
