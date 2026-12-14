<script setup lang="ts">
/**
 * The first-play coach's overlay (src/game/volt/tutorial.js decides; this draws).
 *
 * One canvas over the whole scene, ABOVE the HUD and the touch pad, so its lightbox
 * dims them too and cuts out exactly what the lesson is about: the ball, the step,
 * the chimney, the Volt bar, the touch button to press. It never takes input
 * (pointer-events: none): the real buttons under it stay live, and any press of
 * any of them is the answer. Only the skip button takes a tap.
 *
 * Drawn per frame from the engine's `tut.render` (positions in world units →
 * screen with the frame's camera) and its `tut.fx` queue (flights between the
 * ball and the bar). DOM parts: the ♥ LIFE = ⚡ AMMO badge under the bar and the
 * skip button. The input device decides every glyph: keycaps (+ the mouse) on a
 * keyboard, the face buttons on a pad, a copy of the real touch button and an
 * inked finger on it on a phone.
 */
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { riding, tipState, tutor, voltGame } from '@/game/volt/host'
import { CANVAS_FONT, TUT_TEXT, HINT_MODE, drawChargeGauge, chargeLoop } from '@/game/volt/render.js'
import { prefs } from '@/use/usePrefs'
import { artUrl } from '@/game/volt/art.js'
import { primaryCode, type Action } from '@/game/volt/keyBindings'
import { keyLabel, type KeyWords } from '@/game/volt/keyLabels'
import { MIN_FREEZE } from '@/game/volt/tutorial.js'
import {
  COL, FINGER_DOWN, countdownRadius, countdownSpot, fingerDist, drawCheck, drawCountdown, drawPointer, drawCross, drawDim, drawPlateCrack, drawFinger, drawGhost, drawGlyph, drawHoldRing, drawSeq, drawMark, drawTag, easeOutBack, inkBolt,
  type GhostFrame, type GlyphText, type Hole, type InputMode, type RectHole
} from './tutorialDraw'

const { t } = useI18n()
const cv = ref<HTMLCanvasElement | null>(null)
const f0 = ref<HTMLCanvasElement | null>(null)
const f1 = ref<HTMLCanvasElement | null>(null)
const badgeBox = ref<HTMLElement | null>(null)
const skipBox = ref<HTMLElement | null>(null)
/** The pump rhythm of the exit charge-up: one shot press and one discharge press every this many seconds. */
const PUMP_PAIR = 0.7
/** The countdown stands just left of the skip button (owner, 3 Dec 2026); without one, in the clearest spot of the screen. */
const cdAt = (W: number, H: number, holes: { x: number; y: number; r: number }[], top: number): { x: number; y: number } => {
  const s = skipBox.value?.getBoundingClientRect()
  if (s && s.width > 0) { const r = countdownRadius() * 1.3; return { x: s.left - 10 - r, y: s.top + s.height / 2 } }
  return countdownSpot(W, H, holes, top)
}
const cardBox = ref<HTMLElement | null>(null)

let raf = 0, last = 0, clock = 0, dpr = 1, W = 0, H = 0
let mode: InputMode = 'keys'
let touchShown = false, touchCheckT = 0, keysSeen = false
// the caps carry the player's own keys, in the letters of this keyboard (refreshed every frame: a rebinding shows at once)
const keyText: Record<string, string> = { left: 'A', right: 'D', beam: 'E', radial: 'Shift', dash: 'R', weapon: 'Q', tank: 'T', jump: '' }
const refreshKeys = (): void => {
  const kt = (a: Action): string => keyLabel(primaryCode(a), t as KeyWords)
  keyText.left = kt('left'); keyText.right = kt('right'); keyText.beam = kt('beam'); keyText.radial = kt('radial'); keyText.dash = kt('dash'); keyText.weapon = kt('weapon'); keyText.tank = kt('tank')
  keyText.jump = primaryCode('jump') === 'Space' ? '' : kt('jump') // '' draws the space bar itself
}

interface Flight { kind: string; t0: number; amount: number; from?: { x: number; y: number } }
const flights: Flight[] = []
const pops: { kind: string; x: number; y: number; t0: number }[] = []
let ghostRef: unknown = null, lastIdx = -1
let lastSeg: { x: number; y: number; w: number; h: number } | null = null

/** The overlay's pixel ratio: the game canvas's own (it follows the resolution steps of a slow device: quality.js). At the
 *  screen's full ratio over a game stepped down to 1x, a lesson's overlay painted 3x the game's pixels (Adreno 506 at 1.75,
 *  the 0.8.1 playtest: 16-20 fps fell to 2-5 at the double-jump lesson). */
const overlayDpr = (): number => Math.min((voltGame.value as any)?.dpr || window.devicePixelRatio || 1, 3)
const resize = (): void => {
  const c = cv.value; if (!c) return
  dpr = overlayDpr()
  W = window.innerWidth; H = window.innerHeight
  c.width = Math.round(W * dpr); c.height = Math.round(H * dpr)
  c.style.width = `${W}px`; c.style.height = `${H}px`
}

// the device the player is using right now decides every glyph
const onKey = (): void => { mode = 'keys'; keysSeen = true }
const onPointer = (e: PointerEvent): void => { mode = e.pointerType === 'touch' || e.pointerType === 'pen' ? 'touch' : 'keys' }

const rectOf = (sel: string): DOMRect | null => {
  const el = document.querySelector(sel)
  if (!el) return null
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0 ? r : null
}

// a tip whose words name an input says it the touch pad's way on a touch screen: the wall jump (the kick carries the ball across:
// keep tapping jump), and a charge (it LOCKS once held: a tap fires it — touchCharge.js)
const TOUCH_TIP: Record<string, string> = { walljump: 'walljumpTouch', charge: 'chargeTouch', burst: 'burstTouch' }
const tipText = (id: string): string => (touchShown && TOUCH_TIP[id] ? TOUCH_TIP[id]! : id)
const glyphText = (): GlyphText => {
  refreshKeys()
  return {
  keys: keyText,
  // aboard the robot the two skill buttons carry its words (as the touch pad does)
  touch: { jump: t('volt.touch.jump'), beam: t(riding.value ? 'volt.touch.punch' : 'volt.touch.beam'), dash: t('volt.touch.dash'), radial: t(riding.value ? 'volt.touch.eject' : 'volt.touch.burst') },
  hold: TUT_TEXT.hold,
  // the touch buttons' painted icons (control-icons sheet): a coach glyph on a touch screen shows the icon, not a word
  icons: { beam: riding.value ? 'ui/ctl-punch' : 'ui/ctl-beam', radial: riding.value ? 'ui/ctl-eject' : 'ui/ctl-burst', dash: 'ui/ctl-dash', jump: 'ui/ctl-jump' }
  }
}

const frame = (now: number): void => {
  raf = requestAnimationFrame(frame)
  const dt = Math.min(0.05, last ? (now - last) / 1000 : 0); last = now; clock += dt
  const c = cv.value, ctx = c?.getContext('2d')
  if (!c || !ctx) return
  if (c.width !== Math.round(window.innerWidth * overlayDpr())) resize()
  const g = voltGame.value as any
  const T = g?.tut, v = g?._view
  // which device: a touch phone whose pad is on screen, a pad in use, else keys (the world's own hints read it too)
  touchCheckT -= dt
  if (touchCheckT <= 0) {
    touchCheckT = 1
    const tc = document.querySelector('.touch-controls')
    touchShown = !!tc && getComputedStyle(tc).display !== 'none'
    if (touchShown && mode === 'keys' && !keysSeen) mode = 'touch'
  }
  HINT_MODE.touch = mode === 'touch' && touchShown
  if (touchCheckT === 1) { refreshKeys(); HINT_MODE.keys.beam = keyText.beam ?? "E"; HINT_MODE.keys.radial = keyText.radial ?? "Shift"; HINT_MODE.keys.dash = keyText.dash ?? "R"; HINT_MODE.keys.right = keyText.right ?? "D"; HINT_MODE.keys.jump = keyText.jump ?? "" } // the world's keycaps
  placeDom()
  const tip = g?.tips?.render
  const R = T?.render
  // nothing to show: the overlay leaves the compositor (a full-screen transparent layer costs a weak device real time)
  const charging = g?.extraction?.phase === 'charge'
  const idle = !g || !T || !v || (!charging && !tip && !(R.dim > 0) && !(R.cd > 0) && !R.ghost && !R.coach && !R.charge && !R.arrow && !R.demo && !R.bar && !R.pips && !R.spots?.length && !pops.length && !flights.length && !T.fx.length)
  if (idle) {
    if (c.style.visibility !== 'hidden') c.style.visibility = 'hidden'
    if (g) g.overlayDraw = null
    hideFingers(0)
    return
  }
  // #perf-6 (perf-30fps-guide.md step 3): WHERE it draws. With a lightbox up, or charge flying to or from the HUD's bar, the
  // overlay needs its own layer over the HUD: this canvas. Otherwise the coach
  // (glyphs, ghosts, pointers, countdowns) is drawn into the game canvas at the end of the game's frame, and this full-screen
  // layer leaves the compositor; a finger on a touch button gets a small canvas of its own over that button.
  const dimUp = R.dim > 0.01 || !!tip?.frozen
  const own = !OVERLAY.inGame || dimUp || !!R.charge || flights.length > 0 || T.fx.length > 0
  if (own) {
    g.overlayDraw = null
    if (c.style.visibility === 'hidden') c.style.visibility = ''
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, W, H)
    paint(ctx, true)
  } else {
    if (c.style.visibility !== 'hidden') c.style.visibility = 'hidden'
    g.overlayDraw = paintInGame
  }
}

/** #perf-6: the switch the weak-phone probe turns off (the coach then always draws on the overlay canvas, as before). A dim as a CSS
 *  layer was measured and dropped: the rings round its holes keep this canvas up anyway, so it only added a second full-screen
 *  layer (perf-30fps-guide.md). */
const OVERLAY = { inGame: true }
;(globalThis as any).__voltOverlay = OVERLAY

/** The game's frame calls this at its end (game.js render) while the coach draws in the game canvas. */
const paintInGame = (gctx: CanvasRenderingContext2D): void => {
  const g = voltGame.value as any
  const r = gctx.canvas.getBoundingClientRect(), gd = g?.dpr || 1
  gctx.save()
  gctx.setTransform(gd, 0, 0, gd, -r.left * gd, -r.top * gd)
  paint(gctx, false)
  gctx.restore()
}

let ownNow = true, fingerN = 0
/** The inked finger on a touch button: on the overlay canvas, or (coach in the game canvas) on a small canvas over the button. */
const finger = (ctx: CanvasRenderingContext2D, rect: DOMRect, time: number, hold: boolean, prog: number, beat?: { cycle: number; at: number }): void => {
  if (ownNow) { drawFinger(ctx, rect, time, hold, prog, beat); return }
  const el = [f0, f1][fingerN]?.value
  if (!el) return
  fingerN++
  const s = Math.max(rect.width, rect.height) * 2.6, side = rect.left + rect.width / 2 > window.innerWidth * 0.6 ? -1 : 1
  const left = Math.round(side > 0 ? rect.left - s * 0.15 : rect.right - s + s * 0.15), top = Math.round(rect.top - s * 0.1)
  const d = overlayDpr(), px = Math.round(s * d)
  if (el.width !== px) { el.width = px; el.height = px; el.style.width = `${s}px`; el.style.height = `${s}px`; el.style.display = 'block' } // (out of layout until sized: never a 300x150 default stretched)
  el.style.transform = `translate(${left}px, ${top}px)`
  const x = el.getContext('2d')
  if (!x) return
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, px, px)
  x.setTransform(d, 0, 0, d, -left * d, -top * d)
  drawFinger(x, rect, time, hold, prog, beat)
  if (el.style.visibility !== 'visible') el.style.visibility = 'visible'
}
const hideFingers = (from: number): void => {
  for (let i = from; i < 2; i++) { const el = [f0, f1][i]?.value; if (el && el.style.visibility !== 'hidden') el.style.visibility = 'hidden' }
}

/** One frame of the coach into `ctx` (screen coordinates, CSS px): the overlay canvas (`own`) or the game canvas. */
const paint = (ctx: CanvasRenderingContext2D, own: boolean): void => {
  const g = voltGame.value as any
  const T = g?.tut, v = g?._view
  if (!g || !T || !v) return
  const tip = g?.tips?.render
  const R = T.render
  const charging = g?.extraction?.phase === 'charge'
  ownNow = own; fingerN = 0
  const font = CANVAS_FONT.stack
  const calm = prefs.reduceMotion
  const S = (x: number, y: number): { x: number; y: number } => ({ x: (x - v.camX) * v.scale, y: (y - v.camY) * v.scale })
  const p = g.player
  const ballR = p.h * 0.64 * v.scale
  const ball = S(p.cx, p.y + p.h * (1 - 0.64))

  if (g.pad?.active && (g.pad.move || g.pad.beam || g.pad.radial || g.pad.prevJump || g.pad.prevDash)) mode = 'pad'
  const m: InputMode = mode === 'touch' && !touchShown ? 'keys' : mode
  // on a touch screen the coach points at the real control: a button (the jump too), or the stick for a move
  const btn = R.coach && m === 'touch' ? rectOf(`.touch-controls [data-coach="${R.coach}"]`) : null
  // a charge LOCKED on its touch button (touchCharge.js): the coach says TAP and the finger taps it, the charge is running
  const tapNow = m === 'touch' && (R.coach === 'beam' || R.coach === 'radial') && !!g.touchCharge?.locked(R.coach)
  const bar = rectOf('.volt-track')

  // the extraction: the two inputs that pump it, alternately lit (and a finger on each touch button)
  if (charging) {
    // one rhythm: the shot is pressed, then the discharge while the shot comes back up, and so on (owner, 3 Dec 2026: "as if
    // both buttons are pressed in turn"). A pair every PUMP_PAIR s; each glyph sinks exactly while its finger is down.
    const cycle = calm ? 0.25 : (clock / PUMP_PAIR) % 1
    const beat = fingerDist(cycle, 0.25) < FINGER_DOWN, beat2 = fingerDist(cycle, 0.75) < FINGER_DOWN
    const gy = Math.max(120, ball.y - 150 * v.scale), s = 22
    // the pair stays whole on screen (the dynamo stands at the stage's end, against the right edge) and makes room for the
    // icon glyphs' bigger size
    // (run 2: the 30 % bigger icons left the right one cut at a phone's edge, and on a tablet it played behind the shot button: on
    // touch the pair keeps left of the button arc whenever it hangs down into the arc's height)
    const half = 90 + s * 2.4
    let right = W - 12
    if (m === 'touch') for (const k of ['beam', 'radial', 'dash']) { const b = rectOf(`.touch-controls [data-coach="${k}"]`); if (b && gy + s * 2.4 > b.top) right = Math.min(right, b.left - 8) }
    const cx = Math.max(half, Math.min(ball.x, right - half))
    drawGlyph(ctx, m, 'beam', cx - 90, gy, s, beat, glyphText(), font)
    drawGlyph(ctx, m, 'radial', cx + 90, gy, s, beat2, glyphText(), font)
    if (m === 'touch') for (const [k, at] of [['beam', 0.25], ['radial', 0.75]] as const) { const b = rectOf(`.touch-controls [data-coach="${k}"]`); if (b) finger(ctx, b, clock * 2, false, 0, { cycle, at }) }
  }

  // ── the lightbox ──
  const holes: (Hole | RectHole)[] = (R.spots || []).map((s: { x: number; y: number; r: number }) => {
    const q = S(s.x, s.y); return { kind: 'circle' as const, x: q.x, y: q.y, r: Math.max(44, s.r * v.scale) }
  })
  if (R.bar && bar && tutor.bar !== 'hidden') holes.push({ kind: 'rect', x: bar.left - 8, y: bar.top - 8, w: bar.width + 16, h: bar.height + 16 })
  if (btn) holes.push({ kind: 'circle', x: btn.left + btn.width / 2, y: btn.top + btn.height / 2, r: Math.max(btn.width, btn.height) * 0.66 })
  const pips = R.pips ? rectOf('.boss-bar .pips') : null
  if (pips) holes.push({ kind: 'rect', x: pips.left - 8, y: pips.top - 8, w: pips.width + 16, h: pips.height + 16 })
  drawDim(ctx, W, H, R.dim, holes, calm ? 0 : clock)
  const hudB = rectOf('.volt-hud')?.bottom ?? 0
  const circles = (h: (Hole | RectHole)[]): { x: number; y: number; r: number }[] => h.map((q) => (q.kind === 'rect' ? { x: q.x + q.w / 2, y: q.y + q.h / 2, r: Math.max(q.w, q.h) / 2 } : q))
  if (R.cd > 0 && !tip) { const c = cdAt(W, H, circles(holes), hudB); drawCountdown(ctx, c.x, c.y, R.cd, R.cdMax || MIN_FREEZE, font, calm) }
  // the painted pointer on what the lesson is about: the Volt bar, the touch control to use, or the spot that is not the ball
  if (R.lesson && R.phase !== 'live' && R.lesson !== 'move') {
    const sub = R.bar && bar ? { x: bar.left + bar.width / 2, y: bar.bottom + 4, r: bar.height } : lessonSubject(R.spots || [], S, v, ball)
    if (sub) drawPointer(ctx, sub.x, sub.y, sub.r, W, H, calm ? 0 : clock)
  }

  // ── the ghost of the ball, and the keys it presses popping over it ──
  if (R.ghost) {
    const G = R.ghost, frames = G.frames as GhostFrame[], n = frames.length
    const period = n + 40 // a breath between loops (the ghost fades back in at its start)
    const idx = Math.floor(G.t / G.dt) % period
    if (G !== ghostRef) { ghostRef = G; lastIdx = -1 }
    if (idx < lastIdx) lastIdx = -1
    for (let i = lastIdx + 1; i <= Math.min(idx, n - 1); i++) {
      const f = frames[i]!
      // (a press popping right where the coach already shows that same input is drawn once: two DASH badges stacked over the
      // hero on a phone — playtest-flaws)
      if (f.press) { const q = S(f.x, f.y - p.h * 1.5); if (!(R.coach === f.press && Math.hypot(q.x - ball.x, q.y - (ball.y - 70)) < 90)) pops.push({ kind: f.press, x: q.x, y: q.y, t0: clock }) }
    }
    lastIdx = idx
    // between loops the ghost fades back in at its start, ready to go again (never an empty beat)
    const ga = R.phase === 'live' ? 0.65 : 1
    if (idx < n) drawGhost(ctx, frames, idx, S, ballR, ga, calm ? 0 : clock)
    else drawGhost(ctx, frames, 0, S, ballR, ga * Math.min(1, (idx - n) / 30), calm ? 0 : clock)
  } else { ghostRef = null; lastIdx = -1 }
  const gt = glyphText()
  for (let i = pops.length - 1; i >= 0; i--) {
    const q = pops[i]!, a = (clock - q.t0) / 0.75
    if (a >= 1) { pops.splice(i, 1); continue }
    ctx.save(); ctx.globalAlpha = a < 0.7 ? 1 : 1 - (a - 0.7) / 0.3
    drawGlyph(ctx, m, q.kind, q.x, q.y - a * 28, 15 * Math.max(0, easeOutBack(Math.min(1, a * 4))), true, gt, font)
    ctx.restore()
  }

  // ── the first boss: a partial shot bounces off (✗), a FULL charge cracks exactly one plate (−1) ──
  const boss = g.world.boss
  if (R.demo && R.demo.kind === 'armor' && boss) drawArmorDemo(ctx, R.demo, boss, S, v, ballR, font, calm)

  // ── the coach: the input to use, over the ball (and an inked finger on the real touch button) ──
  if (R.coach) {
    const pulse = calm ? 0.5 : 0.5 + 0.5 * Math.sin(clock * (R.urgent ? 14 : 6))
    const s = 22 * Math.max(0.8, Math.min(1.3, v.scale * 1.1)) * (1 + (R.urgent ? 0.18 : 0.06) * pulse)
    const hudBottom = rectOf('.volt-hud')?.bottom ?? 0
    const gx = Math.max(70, Math.min(W - 70, ball.x)), gy = Math.max(hudBottom + s * (R.hold ? 3.4 : 1.8), ball.y - ballR - s * (R.hold ? 3 : 2.6))
    if (R.hold) {
      if (R.coach === 'beam') drawChargeGauge(ctx, gx, gy, s * 2, R.holdProg > 0 ? R.holdProg : chargeLoop(clock), calm ? 0 : clock)
      else drawHoldRing(ctx, gx, gy, s * 2, R.holdProg, clock)
      drawTag(ctx, tapNow ? TUT_TEXT.tap : gt.hold, gx, gy - s * 2 - 14, tapNow ? COL.SULFUR : COL.CREAM, font, Math.round(s * 0.7)) // above the ring: never over the ball
    }
    // the wall jump is THREE inputs (owner, 3 Dec 2026: "nothing teaches that wall jumps are possible by jumping and sticking to the
    // wall with the controls"): jump › toward the wall (Spark's block is to the right) › jump, each lit in turn
    if (R.lesson === 'walljump') drawSeq(ctx, m, ['jump', 'right', 'jump'], gx, gy, s * 1.05, calm ? 0 : clock, gt, font)
    else drawGlyph(ctx, m, R.coach, gx, gy, s, pulse > 0.6 || R.holdProg > 0, gt, font)
    if (btn) finger(ctx, btn, calm ? 0.3 : clock, !!R.hold && !tapNow, tapNow ? 0 : R.holdProg)
  }

  // ── THE ONE BAR: the charge pours out of the bar into the ball ──
  if (R.charge && bar) {
    const vf = Math.max(0, Math.min(100, p.volt)), lo = Math.max(0, p.volt - R.charge.amount)
    const x0 = bar.left + (bar.width * lo) / 100, x1 = bar.left + (bar.width * vf) / 100
    lastSeg = { x: x0, y: bar.top, w: Math.max(4, x1 - x0), h: bar.height }
    const sx = (x0 + x1) / 2, sy = bar.bottom
    const N = 7
    for (let k = 0; k < N; k++) {
      const ph = ((calm ? 0.3 : clock) * 1.7 + k / N) % 1
      // a quadratic curve from the bar down to the ball, bowed outward
      const mx = (sx + ball.x) / 2 + (ball.x > sx ? -60 : 60), my = Math.min(sy, ball.y) + Math.abs(ball.y - sy) * 0.15
      const q = (u: number): { x: number; y: number } => ({ x: (1 - u) * (1 - u) * sx + 2 * u * (1 - u) * mx + u * u * ball.x, y: (1 - u) * (1 - u) * sy + 2 * u * (1 - u) * my + u * u * ball.y })
      const a = q(ph), b = q(Math.min(1, ph + 0.07))
      ctx.globalAlpha = Math.min(1, ph * 5) * (1 - ph * 0.3)
      inkBolt(ctx, a.x, a.y, b.x, b.y, k * 7 + ((clock * 20) | 0), COL.SULFUR, 2.2)
    }
    ctx.globalAlpha = 1
    drawTag(ctx, `−${Math.round(R.charge.amount)}%`, sx, bar.bottom + 18, p.volt - R.charge.amount < 0 ? COL.RUST : COL.SULFUR, font, 17)
  }

  // ── flights between the ball and the bar ──
  for (const f of T.fx.splice(0)) flights.push({ kind: f.kind, t0: clock, amount: f.amount || 0, from: lastSeg ? { x: lastSeg.x + lastSeg.w / 2, y: lastSeg.y + lastSeg.h / 2 } : undefined })
  for (let i = flights.length - 1; i >= 0; i--) {
    const f = flights[i]!, age = clock - f.t0
    if (f.kind === 'tink' || f.kind === 'crack') {
      // the real answer on the real boss: ✗ for a shot that is not a full charge, −1 plate for one that is
      if (age > 1.1 || !boss) { flights.splice(i, 1); continue }
      const q = S(boss.x + boss.w / 2, boss.y + boss.h / 2)
      if (f.kind === 'tink') drawCross(ctx, q.x, q.y, 22 * easeOutBack(Math.min(1, age * 6)), age < 0.8 ? 1 : 1 - (age - 0.8) / 0.3)
      else drawPlateCrack(ctx, q.x, q.y - boss.h * 0.5 * v.scale - 20, 18, Math.min(1, age / 0.9), font)
      continue
    }
    if (f.kind === 'done') {
      if (age > 0.9) { flights.splice(i, 1); continue }
      drawCheck(ctx, ball.x, ball.y - ballR - 30 - age * 20, 26 * Math.max(0.05, easeOutBack(Math.min(1, age * 5))), age < 0.6 ? 1 : 1 - (age - 0.6) / 0.3)
      continue
    }
    const dur = f.kind === 'tear' ? 0.32 : 0.45
    if (age > dur + 0.5 || !bar) { flights.splice(i, 1); continue }
    const end = { x: bar.left + (bar.width * Math.max(0, Math.min(100, p.volt))) / 100, y: bar.top + bar.height / 2 }
    const from = f.kind === 'tear' ? (f.from ?? end) : ball, to = f.kind === 'tear' ? ball : end
    const u = Math.min(1, age / dur), e = u * u * (3 - 2 * u)
    const x = from.x + (to.x - from.x) * e, y = from.y + (to.y - from.y) * e - Math.sin(u * Math.PI) * 50
    const col = f.kind === 'bite' ? COL.RUST : COL.SULFUR
    if (u < 1) {
      ctx.save()
      ctx.fillStyle = COL.INK; ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill()
      inkBolt(ctx, x, y, x - (to.x - from.x) * 0.08, y - (to.y - from.y) * 0.08 + 12, (clock * 30) | 0, col, 1.6)
      ctx.restore()
    } else { // arrival: a ring snaps out where it lands, with its number
      const k = (age - dur) / 0.5
      ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = col; ctx.lineWidth = 4
      ctx.beginPath(); ctx.arc(to.x, to.y, 10 + k * 40, 0, Math.PI * 2); ctx.stroke(); ctx.restore()
      if (f.kind === 'gain') drawTag(ctx, '+', to.x, to.y + 26 - k * 10, COL.SULFUR, font, 20)
    }
  }

  if (R.arrow) { const q = S(R.arrow.x, R.arrow.y); drawPointer(ctx, q.x, q.y, Math.max(18, (R.arrow.r || 24) * v.scale), W, H, calm ? 0 : clock) }
  if (tip) drawTip(ctx, tip, S, v, ball, m, font, calm ? 0 : clock, ballR, clock)
  if (tip && tip.frozen && tip.cd > 0) {
    const ts = (tip.spots || []).map((s: { x: number; y: number; r: number }) => { const q = S(s.x, s.y); return { x: q.x, y: q.y, r: Math.max(44, s.r * v.scale) } })
    const c = cdAt(W, H, ts, hudB); drawCountdown(ctx, c.x, c.y, tip.cd, tip.cdMax || MIN_FREEZE, font, calm)
  }
  hideFingers(fingerN)
}

/** The spot a lesson is about: of its lit circles, the one farthest from the ball (the ball itself is never the subject). */
const lessonSubject = (spots: { x: number; y: number; r: number }[], S: (x: number, y: number) => { x: number; y: number }, v: { scale: number }, ball: { x: number; y: number }): { x: number; y: number; r: number } | null => {
  let best: { x: number; y: number; r: number } | null = null, bd = 60
  for (const s of spots) {
    const q = S(s.x, s.y), d = Math.hypot(q.x - ball.x, q.y - ball.y)
    if (d > bd) { bd = d; best = { x: q.x, y: q.y, r: Math.max(40, s.r * v.scale) } }
  }
  return best
}

/** A mechanic tip (tips.js): the lightbox on the thing, its drawn marks, and the chip or button that answers it. */
const drawTip = (ctx: CanvasRenderingContext2D, tip: any, S: (x: number, y: number) => { x: number; y: number }, v: { scale: number }, ball: { x: number; y: number }, m: InputMode, font: string, time: number, ballR: number, clock: number): void => {
  const chip = tip.coach === 'weapon' ? rectOf('.weapon-chip') : tip.coach === 'tank' ? rectOf('.tank-chip') : null
  const btn = (tip.coach === 'beam' || tip.coach === 'dash' || tip.coach === 'radial') && m === 'touch' ? rectOf(`.touch-controls [data-coach="${tip.coach}"]`) : chip
  const shown = tip.frozen || tip.live // a frozen tip, or one that never stops the world: its marks and its pointer are up
  if (tip.frozen) {
    const holes: (Hole | RectHole)[] = tip.spots.map((s: { x: number; y: number; r: number }) => {
      const q = S(s.x, s.y); return { kind: 'circle' as const, x: q.x, y: q.y, r: Math.max(40, s.r * v.scale) }
    })
    if (chip) holes.push({ kind: 'rect', x: chip.left - 6, y: chip.top - 6, w: chip.width + 12, h: chip.height + 12 })
    // the lightbox darkens as the world slows (RAMP), never as a cut
    drawDim(ctx, W, H, Math.min(0.55, tip.t * 0.9), holes, time)
  }
  if (shown) {
    ctx.save(); ctx.globalAlpha = tip.frozen ? 1 : 0.85
    for (const k of tip.marks) {
      const a = S(k.x, k.y), b = k.x2 == null ? a : S(k.x2, k.y2)
      drawMark(ctx, k.k, a, b, (k.lift || 0) * v.scale, time)
    }
    ctx.restore()
    // a tip's ghost (the charged field: the ball dashing through it), on a loop with a breath between runs
    if (tip.ghost) {
      const G = tip.ghost, frames = G.frames as GhostFrame[], n = frames.length, period = n + 40
      G.t0 ??= clock
      const idx = Math.floor((clock - G.t0) / G.dt) % period
      if (idx < n) drawGhost(ctx, frames, idx, S, ballR, 1, time)
      else drawGhost(ctx, frames, 0, S, ballR, Math.min(1, (idx - n) / 30), time)
    }
    if (tip.tag) { const q = S(tip.tag.x, tip.tag.y); drawTag(ctx, tip.tag.text, q.x, q.y, COL.SULFUR, font, 18) }
    const sub = chip ? { x: chip.left + chip.width / 2, y: chip.bottom, r: chip.height * 0.6 } : lessonSubject(tip.spots || [], S, v, ball)
    if (sub && !tip.ghost) drawPointer(ctx, sub.x, sub.y, sub.r, W, H, time) // (a ghost shows the move itself: no big arrow — roadmap #12)
  }
  if (tip.seq && shown) { // a move made of several presses (the dash gap: jump, jump, dash; the wall jump): all of them in a row over the ball
    if (tip.seq.length === 1 && tip.seq[0] === 'beam') drawChargeGauge(ctx, ball.x, ball.y - 120, 50, chargeLoop(clock), time)
    drawSeq(ctx, m, tip.seq, ball.x, ball.y - 120, 22, time, glyphText(), font)
  }
  if (chip) { // the HUD chip that answers it: a finger on it, and its key on a keyboard or pad
    finger(ctx, chip, time, false, 0)
    if (m !== 'touch') drawGlyph(ctx, m, tip.coach, chip.left + chip.width / 2, chip.bottom + 34, 20, true, glyphText(), font)
  } else if ((tip.coach === 'beam' || tip.coach === 'dash' || tip.coach === 'radial') && !tip.seq) {
    if (tip.coach === 'beam') drawChargeGauge(ctx, ball.x, ball.y - 90, 46, chargeLoop(clock), time)
    drawGlyph(ctx, m, tip.coach, ball.x, ball.y - 90, 20, true, glyphText(), font)
    if (btn) finger(ctx, btn, time, false, 0)
  }
}

/**
 * The armor demo, looped (3.6 s): a ghost of the ball on the high perch nearest the boss.
 * 0.0–1.3  a short charge, a thin beam — it tinks off the boss: a red ✗
 * 1.5–2.8  the charge ring fills all the way (it flashes when full)
 * 2.8–3.2  the fat full-charge band reaches the boss — one plate cracks off: −1
 */
const drawArmorDemo = (ctx: CanvasRenderingContext2D, d: { t: number; perch: { x: number; y: number } }, b: { x: number; y: number; w: number; h: number }, S: (x: number, y: number) => { x: number; y: number }, v: { scale: number; h: number }, R: number, font: string, calm: boolean): void => {
  const t = d.t % 3.6
  const gc = S(d.perch.x, d.perch.y - R / v.scale) // the ghost's centre, sitting on the perch
  const bc = S(b.x + b.w / 2, b.y + b.h / 2)
  const dir = bc.x >= gc.x ? 1 : -1
  const edge = dir > 0 ? S(b.x, 0).x : S(b.x + b.w, 0).x
  // the ghost
  drawGhost(ctx, [{ x: d.perch.x, y: d.perch.y, s: 0, d: 0, f: dir, press: null }], 0, S, R, 1, calm ? 0 : d.t)
  // its charge ring: a sliver for the short shot, all the way round for the full one
  const ring = t < 0.4 ? t / 0.4 * 0.18 : t < 0.6 ? 0.18 : t > 1.5 && t < 2.8 ? Math.min(1, (t - 1.5) / 1.2) : t >= 2.8 && t < 2.9 ? 1 : 0
  if (ring > 0) drawChargeGauge(ctx, gc.x, gc.y, R * 1.55, ring, calm ? 0 : d.t) // (the hero's own ring: six cells, light blue when full)
  // WHAT IT HOLDS, over its head (owner, 13 Dec 2026: "display it above the hologram's head"): the shot's input as this device
  // shows it — on a keyboard the key (E) beside the mouse button — sunk while the ghost is charging, up while it is not
  const gs = 22, held = t < 0.4 || (t > 1.5 && t < 2.8)
  drawGlyph(ctx, mode, 'beam', gc.x, Math.max(gs * 1.6, gc.y - R * 1.55 - gs * 1.5), gs, held, glyphText(), font)
  // the short shot and its ✗
  if (t >= 0.4 && t < 0.6) inkBolt(ctx, gc.x + dir * R, gc.y, edge, gc.y, ((d.t * 30) | 0), COL.SULFUR, 3)
  if (t >= 0.55 && t < 1.35) { const k = (t - 0.55) / 0.8; drawCross(ctx, bc.x, bc.y, 24 * easeOutBack(Math.min(1, k * 4)), k < 0.75 ? 1 : 1 - (k - 0.75) / 0.25) }
  // the full band and the plate it cracks
  if (t >= 2.8 && t < 3.2) {
    const a = 1 - (t - 2.8) / 0.4, hh = 0.55 * v.h * v.scale / 2
    ctx.save(); ctx.globalAlpha = 0.5 * a
    ctx.fillStyle = COL.SULFUR; ctx.fillRect(Math.min(gc.x, edge), gc.y - hh, Math.abs(edge - gc.x), hh * 2)
    ctx.globalAlpha = a; ctx.strokeStyle = COL.INK; ctx.lineWidth = 4; ctx.strokeRect(Math.min(gc.x, edge), gc.y - hh, Math.abs(edge - gc.x), hh * 2)
    ctx.restore()
    for (let k = 0; k < 3; k++) inkBolt(ctx, gc.x + dir * R, gc.y + (k - 1) * hh * 0.5, edge, gc.y + (k - 1) * hh * 0.4, k * 13 + ((d.t * 30) | 0), COL.SULFUR, 4)
  }
  if (t >= 2.9) drawPlateCrack(ctx, bc.x, bc.y - (b.h / 2) * v.scale - 20, 18, Math.min(1, (t - 2.9) / 0.6), font)
}

/** The badge hangs under the bar; the skip button under the HUD's right end. */
const placeDom = (): void => {
  const b = badgeBox.value
  if (b) {
    const bar = rectOf('.volt-track')
    if (bar) { b.style.left = `${Math.round(bar.left + bar.width / 2)}px`; b.style.top = `${Math.round(bar.bottom + 10)}px` }
  }
  const c = cardBox.value
  if (c) { const hud = rectOf('.volt-hud'); c.style.top = `${Math.round((hud?.bottom ?? 0) + 14)}px` }
  const s = skipBox.value
  if (s) { const hud = rectOf('.volt-hud'); s.style.top = `${Math.round((hud?.bottom ?? 0) + 8)}px` }
}

// the skip button's own painted plate and icon (lesson-ui sheet): a button of its own, not the usual frame (owner, 3 Dec 2026)
const skipArt = { plate: artUrl('ui/skip-frame'), icon: artUrl('ui/skip-icon') }
const skipAll = (): void => { const g = voltGame.value as any; if (tipState.id) g?.tips?.retire(); else g?.tut?.retire() }

onMounted(() => {
  resize()
  window.addEventListener('resize', resize)
  window.addEventListener('keydown', onKey, true)
  window.addEventListener('pointerdown', onPointer, true)
  raf = requestAnimationFrame(frame)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  const g = voltGame.value as any
  if (g) g.overlayDraw = null
  window.removeEventListener('resize', resize)
  window.removeEventListener('keydown', onKey, true)
  window.removeEventListener('pointerdown', onPointer, true)
})
</script>

<template lang="pug">
  .tutorial-layer
    canvas.tut-canvas(ref="cv" data-rec-layer="tutorial")
    //- (the finger canvases are recording layers too: Poki's video leaves every canvas out of its DOM snapshot, and the phone probe
    //- found the coach's hand missing from the playtest frames)
    canvas.tut-finger(ref="f0" data-rec-layer="finger")
    canvas.tut-finger(ref="f1" data-rec-layer="finger")
    .tut-badge(v-if="tutor.badge" ref="badgeBox" :key="tutor.badge" :class="`is-${tutor.badge}`")
      span.side.is-life
        svg(viewBox="0 0 24 24" aria-hidden="true")
          path(d="M12 21s-7.5-4.6-9.6-9.2A5.4 5.4 0 0 1 12 6.1a5.4 5.4 0 0 1 9.6 5.7C19.5 16.4 12 21 12 21z")
        span.word {{ t('volt.tut.life') }}
      span.eq =
      span.side.is-ammo
        svg(viewBox="0 0 24 24" aria-hidden="true")
          path(d="M13.5 1.5 4 13.5h6.2L9 22.5l10-12.6h-6.4z")
        span.word {{ t('volt.tut.ammo') }}
    //- (a tip that a signpost in the stage already says is a pointer and nothing to read: tips.js WORDLESS)
    .tip-card(v-if="tipState.id && tipState.words" ref="cardBox" :key="tipState.id" role="status") {{ t(`volt.tip.${tipText(tipState.id)}`) }}
    button.tut-skip(
      v-if="(tutor.active && tutor.lesson) || (tipState.id && tipState.frozen)"
      ref="skipBox"
      type="button"
      :class="{ 'is-painted': !!skipArt.plate }"
      :style="skipArt.plate ? { backgroundImage: `url(${skipArt.plate})` } : undefined"
      :aria-label="t('volt.tut.skip')"
      :title="t('volt.tut.skip')"
      @pointerdown.stop
      @click="skipAll"
    )
      img.skip-icon(v-if="skipArt.icon" :src="skipArt.icon" alt="" aria-hidden="true" draggable="false")
      svg(v-else viewBox="0 0 24 24" aria-hidden="true")
        path(d="M3 5.5v13l8.5-6.5zM11.5 5.5v13L20 12z")
        rect(x="20" y="5.5" width="2.4" height="13" rx="0.6")
</template>

<style scoped lang="sass">
$ink: #120e1a
$cream: #fffdf2
$sulfur: #ffd23a
$rust: #e8562a

.tutorial-layer
  position: absolute
  inset: 0
  z-index: 25 // over the HUD (20) and the pad (12), under every modal (110+)
  pointer-events: none

.tut-canvas
  position: absolute
  inset: 0
  display: block
  pointer-events: none

// a finger on a touch button while the coach draws in the game canvas (TutorialLayer finger)
.tut-finger
  display: none
  position: absolute
  left: 0
  top: 0
  visibility: hidden
  pointer-events: none

// ♥ LIFE = ⚡ AMMO: an ink caption stamped under the bar
.tut-badge
  position: fixed
  transform: translateX(-50%) rotate(-2deg)
  display: flex
  align-items: center
  gap: 0.5em
  padding: 0.3em 0.8em
  background: $cream
  color: $ink
  border: 3px solid $ink
  box-shadow: 4px 4px 0 $ink
  font-size: clamp(0.75rem, 2.4vmin, 1.05rem)
  letter-spacing: 0.06em
  text-transform: uppercase
  white-space: nowrap
  animation: stamp 0.32s cubic-bezier(0.2, 1.5, 0.4, 1) both
  .side
    display: flex
    align-items: center
    gap: 0.3em
  svg
    width: 1.4em
    height: 1.4em
    stroke: $ink
    stroke-width: 2.2
    stroke-linejoin: round
  .is-life svg
    fill: $rust
  .is-ammo svg
    fill: $sulfur
  .eq
    font-size: 1.3em
    line-height: 1
  &.is-life .is-life svg, &.is-ammo .is-ammo svg
    animation: beat 0.45s ease-in-out infinite
  &.is-life .is-ammo, &.is-ammo .is-life
    opacity: 0.45

@keyframes stamp
  0%
    transform: translateX(-50%) rotate(-8deg) scale(1.9)
    opacity: 0
  100%
    transform: translateX(-50%) rotate(-2deg) scale(1)
    opacity: 1
@keyframes beat
  0%, 100%
    transform: scale(1)
  40%
    transform: scale(1.3)

// a mechanic tip's few words: the same stamped ink caption as the badge
.tip-card
  position: fixed
  left: 50%
  transform: translateX(-50%) rotate(-1.5deg)
  width: max-content
  max-width: min(74vw, 30rem)
  padding: 0.45em 1em
  background: $cream
  color: $ink
  border: 3px solid $ink
  box-shadow: 4px 4px 0 $ink
  font-size: clamp(0.85rem, 2.9vmin, 1.3rem)
  line-height: 1.25
  text-align: center
  text-transform: uppercase
  letter-spacing: 0.04em
  animation: stamp 0.32s cubic-bezier(0.2, 1.5, 0.4, 1) both

.tut-skip
  position: fixed
  right: calc(1.8vmin + env(safe-area-inset-right))
  top: 4rem
  width: clamp(2.4rem, 7vmin, 3rem)
  height: clamp(2.4rem, 7vmin, 3rem)
  display: flex
  align-items: center
  justify-content: center
  padding: 0
  pointer-events: auto
  cursor: pointer
  background: $cream
  border: 3px solid $ink
  box-shadow: 3px 3px 0 $ink
  svg
    width: 62%
    height: 62%
    fill: $ink
  &:active
    transform: translate(2px, 2px)
    box-shadow: 1px 1px 0 $ink
  // the painted plate replaces the drawn box
  &.is-painted
    width: clamp(2.8rem, 8vmin, 3.5rem)
    height: clamp(2.8rem, 8vmin, 3.5rem)
    background: center / contain no-repeat
    border: 0
    box-shadow: none
    filter: drop-shadow(0.15rem 0.2rem 0 rgba(18, 14, 26, 0.6))
    &:active
      transform: translate(1px, 2px) scale(0.95)
  .skip-icon
    width: 56%
    height: 56%
    object-fit: contain
    pointer-events: none

@media (prefers-reduced-motion: reduce)
  .tut-badge, .tut-badge svg, .tip-card
    animation: none !important
</style>
