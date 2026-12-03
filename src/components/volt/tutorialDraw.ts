// The first-play coach's overlay, drawn on its own canvas ABOVE the HUD (so the
// lightbox can dim the HUD too and cut the Volt bar or a touch button out of it).
// Storm Ink look: an ink-slate dim with halftone, hand-inked rings round each
// spotlight, a cream ghost of the ball with an ink contour, keycaps and button
// copies in cream/sulfur with thick ink outlines. Everything is screen space (css px).

import { heroGhostCanvas } from '@/game/volt/render.js'
import { sprite } from '@/game/volt/art.js'

/** The painted mark (fx/check, fx/cross), centred on x, y and `w` wide; false until it is in, then the inked strokes below stand in. */
const paintedMark = (ctx: CanvasRenderingContext2D, key: string, x: number, y: number, w: number, a: number): boolean => {
  const e = sprite(key) as { img: CanvasImageSource, meta: { w: number, h: number } } | null
  if (!e) return false
  const h = w * e.meta.h / e.meta.w
  ctx.save(); ctx.globalAlpha = a; ctx.drawImage(e.img, x - w / 2, y - h / 2, w, h); ctx.restore()
  return true
}

export const INK = '#120e1a'
const CREAM = '#fffdf2'
const SULFUR = '#ffd23a'
const TEAL = '#1fb3a6'
const RUST = '#e8562a'
const SLATE = '18,14,26'

export type InputMode = 'keys' | 'touch' | 'pad'
export interface Hole { kind: 'circle'; x: number; y: number; r: number }
export interface RectHole { kind: 'rect'; x: number; y: number; w: number; h: number }

const TAU = Math.PI * 2
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v))
export const easeOutBack = (t: number): number => { const c = 1.7; const u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u }

const roundRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void => {
  r = Math.max(0, Math.min(r, w / 2, h / 2)); w = Math.max(0, w); h = Math.max(0, h)
  ctx.beginPath()
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath()
}

let _dots: CanvasPattern | null = null
const halftone = (ctx: CanvasRenderingContext2D): CanvasPattern | null => {
  if (_dots) return _dots
  const c = document.createElement('canvas'); c.width = c.height = 8
  const x = c.getContext('2d'); if (!x) return null
  x.fillStyle = 'rgba(0,0,0,0.5)'; x.beginPath(); x.arc(4, 4, 1.6, 0, TAU); x.fill()
  _dots = ctx.createPattern(c, 'repeat')
  return _dots
}

/** The lightbox: everything dims to ink-slate except the holes, each ringed in ink. */
export const drawDim = (ctx: CanvasRenderingContext2D, W: number, H: number, k: number, holes: (Hole | RectHole)[], time: number): void => {
  if (k <= 0.01) return
  ctx.save()
  ctx.fillStyle = `rgba(${SLATE},${0.72 * k})`
  ctx.fillRect(0, 0, W, H)
  const ht = halftone(ctx)
  if (ht) { ctx.globalAlpha = k; ctx.fillStyle = ht; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1 }
  // cut the holes, feathered
  ctx.globalCompositeOperation = 'destination-out'
  ctx.shadowColor = 'rgba(0,0,0,1)'; ctx.shadowBlur = 22
  ctx.fillStyle = '#000'
  for (const h of holes) {
    if (h.kind === 'circle') { ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, TAU); ctx.fill() }
    else { roundRect(ctx, h.x, h.y, h.w, h.h, 10); ctx.fill() }
  }
  ctx.restore()
  // the inked rings (a thick ink stroke, a thin cream dash that crawls round)
  ctx.save()
  ctx.globalAlpha = clamp(k * 1.6, 0, 1)
  for (const h of holes) {
    ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.setLineDash([])
    if (h.kind === 'circle') { ctx.beginPath(); ctx.arc(h.x, h.y, h.r + 2, 0, TAU); ctx.stroke() }
    else { roundRect(ctx, h.x - 2, h.y - 2, h.w + 4, h.h + 4, 12); ctx.stroke() }
    ctx.lineWidth = 1.8; ctx.strokeStyle = CREAM; ctx.setLineDash([10, 7]); ctx.lineDashOffset = -time * 30
    if (h.kind === 'circle') { ctx.beginPath(); ctx.arc(h.x, h.y, h.r + 2, 0, TAU); ctx.stroke() }
    else { roundRect(ctx, h.x - 2, h.y - 2, h.w + 4, h.h + 4, 12); ctx.stroke() }
  }
  ctx.restore()
}

/** A small hand-inked lightning stroke between two points (deterministic per seed). */
export const inkBolt = (ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, seed: number, col: string, w = 2): void => {
  let s = (seed * 9301 + 49297) % 233280
  const rnd = (): number => { s = (s * 9301 + 49297) % 233280; return s / 233280 }
  const n = 5, dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len
  ctx.beginPath(); ctx.moveTo(x0, y0)
  for (let i = 1; i < n; i++) { const t = i / n, o = (rnd() - 0.5) * len * 0.25; ctx.lineTo(x0 + dx * t + nx * o, y0 + dy * t + ny * o) }
  ctx.lineTo(x1, y1)
  ctx.lineJoin = 'miter'; ctx.lineCap = 'round'
  ctx.strokeStyle = INK; ctx.lineWidth = w + 2.5; ctx.stroke()
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke()
  ctx.strokeStyle = CREAM; ctx.lineWidth = Math.max(0.8, w * 0.4); ctx.stroke()
}

export interface GhostFrame { x: number; y: number; s: number; d: number; f: number; press: string | null }

/** The ghost of the ball: its whole path as inked dots, then the ball itself with a trail. */
export const drawGhost = (ctx: CanvasRenderingContext2D, frames: GhostFrame[], idx: number, toScreen: (x: number, y: number) => { x: number; y: number }, R: number, alpha: number, time: number): void => {
  if (!frames.length) return
  ctx.save()
  // the path, so the arc reads at a glance
  ctx.globalAlpha = 0.75 * alpha
  for (let i = 0; i < frames.length; i += 3) {
    const fi = frames[i]!
    const p = toScreen(fi.x, fi.y - R)
    const big = fi.press ? 1 : 0
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(p.x, p.y, 3.6 + big * 2, 0, TAU); ctx.fill()
    ctx.fillStyle = big ? SULFUR : CREAM; ctx.beginPath(); ctx.arc(p.x, p.y, 2 + big * 2, 0, TAU); ctx.fill()
  }
  if (idx < 0 || idx >= frames.length) { ctx.restore(); return }
  // the ghost IS the hero (same drawing, paler and see-through), with fading afterimages behind it
  const cur = frames[idx]!
  const img = heroGhostCanvas(R, cur.f, time, !!cur.s)
  for (const back of [9, 6, 3, 0]) {
    const f = frames[Math.max(0, idx - back)]!
    const p = toScreen(f.x, f.y - R)
    ctx.globalAlpha = (back === 0 ? 0.62 : 0.1 + (9 - back) * 0.02) * alpha
    ctx.drawImage(img, p.x - img.width / 2, p.y - img.height / 2)
    if (back === 0 && f.d) { // dashing: speed lines
      ctx.globalAlpha = alpha; ctx.strokeStyle = INK; ctx.lineWidth = 3
      for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(p.x - f.f * R * 1.3, p.y + k * R * 0.45); ctx.lineTo(p.x - f.f * R * 3, p.y + k * R * 0.45); ctx.stroke() }
    }
  }
  ctx.restore()
}

// ── input glyphs ──────────────────────────────────────────────────────────
export interface GlyphText { keys: Record<string, string>; touch: Record<string, string>; hold: string; icons?: Record<string, string> }

const cap = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, lit: boolean): void => {
  roundRect(ctx, x - w / 2, y - h / 2 + 3, w, h, 7); ctx.fillStyle = INK; ctx.fill()
  roundRect(ctx, x - w / 2, y - h / 2, w, h, 7); ctx.fillStyle = lit ? SULFUR : CREAM; ctx.fill()
  ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke()
}
const label = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, font: string, col = INK): void => {
  ctx.font = `${size}px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillStyle = col; ctx.fillText(text, x, y + 1)
}
const arrow = (ctx: CanvasRenderingContext2D, x: number, y: number, s: number, col = INK, dir = 1): void => {
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x + s * dir, y); ctx.lineTo(x - s * 0.6 * dir, y - s * 0.8); ctx.lineTo(x - s * 0.6 * dir, y + s * 0.8); ctx.closePath(); ctx.fill()
}
const mouse = (ctx: CanvasRenderingContext2D, x: number, y: number, s: number, lit: boolean, right = false): void => {
  const w = s * 0.8, h = s * 1.15
  const ps = sprite(right ? 'ui/mouse-right' : 'ui/mouse-left') as { img: CanvasImageSource, meta: { w: number, h: number } } | null
  if (ps) { // the painted mouse: its pressed button glows; lit adds a flash on top
    const ph = h * 1.35, pw = ph * ps.meta.w / ps.meta.h
    ctx.save(); ctx.drawImage(ps.img, x - pw / 2, y - ph / 2, pw, ph)
    if (lit) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35; ctx.drawImage(ps.img, x - pw / 2, y - ph / 2, pw, ph) }
    ctx.restore(); return
  }
  roundRect(ctx, x - w / 2, y - h / 2, w, h, w / 2); ctx.fillStyle = CREAM; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke()
  ctx.save(); roundRect(ctx, x - w / 2, y - h / 2, w, h, w / 2); ctx.clip()
  ctx.fillStyle = lit ? SULFUR : '#e8dcc0'; ctx.fillRect(right ? x : x - w / 2, y - h / 2, w / 2, h * 0.42); ctx.restore()
  ctx.beginPath(); ctx.moveTo(x, y - h / 2); ctx.lineTo(x, y - h / 2 + h * 0.42); ctx.moveTo(x - w / 2, y - h / 2 + h * 0.42); ctx.lineTo(x + w / 2, y - h / 2 + h * 0.42); ctx.lineWidth = 2.5; ctx.stroke()
}
const hexPath = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void => {
  ctx.beginPath()
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * 0.866; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py) }
  ctx.closePath()
}
const TOUCH_TONE: Record<string, [string, string]> = { jump: ['#7fe9ff', '#2a9fd0'], beam: ['#ffe680', '#d9a400'], dash: ['#c9b4ff', '#6a3fd0'], radial: ['#8fffe0', '#12b79c'] }
/** The real touch buttons' look (TouchControls.vue: .is-beam / .is-burst / .is-dash, tokens.sass): body gradient and rim. */
const BUTTON_LOOK: Record<string, { hi: string; lo: string; edge: string }> = {
  beam: { hi: '#ffe98f', lo: '#d9a400', edge: '#fff6c8' },
  radial: { hi: '#b08bff', lo: '#7a3fd0', edge: '#efe6ff' },
  dash: { hi: '#c9b4ff', lo: '#6a3fd0', edge: '#efe6ff' }
}
const PAD: Record<string, [string, string]> ={ left: ['◀', '#6a6f80'], weapon: ['LB', '#6a6f80'], tank: ['Y', '#e0b93b'], jump: ['A', '#5fc36b'], beam: ['X', '#3b8fe0'], dash: ['RB', '#6a6f80'], radial: ['B', '#e0643b'], right: ['▶', '#6a6f80'] }

type StickArt = { base: Spr; knob: Spr; arrow: Spr | null }
/** The painted thumbstick's pieces, or null while the base or the knob is not in (the drawn glyph stands in). */
const paintedStick = (): StickArt | null => {
  const base = sprite('ui/stick-base') as Spr | null, knob = sprite('ui/stick-knob') as Spr | null
  return base && knob ? { base, knob, arrow: sprite('ui/stick-arrow') as Spr | null } : null
}
/** One flick a little over every second: rest (0–.2), push up (.2–.42), hold at the top (.42–.72), spring back (.72–1). */
export const flickPhase = (t: number): number => {
  const c = (t * 0.9) % 1
  if (c < 0.2) return 0
  if (c < 0.42) { const k = (c - 0.2) / 0.22; return 1 - (1 - k) * (1 - k) }
  if (c < 0.72) return 1
  const k = (c - 0.72) / 0.28; return 1 - k * k
}
/** The flick-up helper's opacity (painted or drawn). */
export const STICK_HELPER_ALPHA = 0.8
const drawPaintedStick = (ctx: CanvasRenderingContext2D, a: StickArt, x: number, y: number, s: number, lit: boolean): void => {
  const k = flickPhase(performance.now() / 1000)
  const a0 = ctx.globalAlpha
  const D = s * 1.75 // the base's width: the size of the drawn glyph's disc
  const bh = D * a.base.meta.h / a.base.meta.w
  ctx.drawImage(a.base.img, x - D / 2, y - bh / 2, D, bh)
  // the knob: half the base, pushed up toward the base's top notch (a quarter of the base at the top of the flick)
  const kw = D * 0.5, kh = kw * a.knob.meta.h / a.knob.meta.w
  ctx.drawImage(a.knob.img, x - kw / 2, y - kh / 2 - k * D * 0.24, kw, kh)
  if (a.arrow) { // the arrow above the base: it swells and brightens as the knob reaches the top
    const aw = s * (0.85 + 0.25 * k), ah = aw * a.arrow.meta.h / a.arrow.meta.w
    ctx.globalAlpha = a0 * (lit ? 1 : 0.55 + 0.45 * k)
    ctx.drawImage(a.arrow.img, x - aw / 2, y - bh / 2 - ah - s * 0.08 - k * s * 0.12, aw, ah)
    ctx.globalAlpha = a0
  } else upArrow(ctx, x, y - s * 1.2, s * 0.42, lit ? SULFUR : CREAM)
}

/**
 * The input for `coach` as the player's own device shows it: a keycap (and the mouse
 * for the shot) on a keyboard, the pad's face button, or a small COPY of the touch
 * button (shape + colour + label, touch-button-language). Centred at x, y.
 */
export const drawGlyph = (ctx: CanvasRenderingContext2D, mode: InputMode, coach: string, x: number, y: number, s: number, lit: boolean, txt: GlyphText, font: string): void => {
  if (!(s > 2)) return // a pop still easing in from nothing
  ctx.save()
  if (mode === 'touch') {
    const stick = coach === 'jump' ? paintedStick() : null
    // the flick-up helper stands at 80 %, as the touch buttons do (owner, 3 Dec 2026: the play behind it shows through)
    if (coach === 'jump') ctx.globalAlpha *= STICK_HELPER_ALPHA
    if (stick) { // THE PAINTED THUMBSTICK (stick-ui sheet; owner, 3 Dec 2026): its knob flicks up inside its base, the arrow pulses above
      drawPaintedStick(ctx, stick, x, y, s, lit)
    } else if (coach === 'jump') { // jump lives on the stick: its base, the knob pushed up, and a fat up arrow (no word)
      ctx.beginPath(); ctx.arc(x, y + 3, s * 0.85, 0, TAU); ctx.fillStyle = INK; ctx.fill()
      ctx.beginPath(); ctx.arc(x, y, s * 0.85, 0, TAU); ctx.fillStyle = lit ? '#2a6f9c' : '#1d3f63'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke()
      ctx.beginPath(); ctx.arc(x, y - s * 0.32, s * 0.4, 0, TAU); ctx.fillStyle = lit ? '#9ff3ff' : '#4fc3e8'; ctx.fill(); ctx.lineWidth = 3; ctx.stroke()
      upArrow(ctx, x, y - s * 1.2, s * 0.42, lit ? SULFUR : CREAM)
    } else if (coach === 'right' || coach === 'left') { // the stick pushed that way (the wall jump: toward the wall)
      const d = coach === 'left' ? -1 : 1
      roundRect(ctx, x - s * 0.75, y - s * 0.75 + 3, s * 1.5, s * 1.5, 8); ctx.fillStyle = INK; ctx.fill()
      roundRect(ctx, x - s * 0.75, y - s * 0.75, s * 1.5, s * 1.5, 8); ctx.fillStyle = lit ? '#9ff3ff' : '#4a7fb8'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke()
      arrow(ctx, x + s * 0.05 * d, y, s * 0.38, lit ? INK : CREAM, d)
    } else {
      // THE BUTTON'S OWN ICON (owner, 3 Dec 2026: a word in a hexagon — "SPRINTEN" — was hard to read; the real buttons show
      // painted icons): a copy of the touch button, 30 % bigger, its dark socket and the painted icon; the word only while the
      // icon is not loaded
      const icon = txt.icons?.[coach] ? sprite(txt.icons[coach]!) as Spr | null : null
      const [hi, lo] = TOUCH_TONE[coach] ?? TOUCH_TONE.jump!
      const S = icon ? s * 1.3 : s
      hexPath(ctx, x, y + 3, S * 0.95); ctx.fillStyle = INK; ctx.fill()
      hexPath(ctx, x, y, S * 0.95)
      if (icon) {
        // ...drawn as the REAL button looks (TouchControls.vue .act, tech-hex): its own colour body, a thin light rim, and the
        // icon in the face window, the shot's beam running on under the frame (owner, 3 Dec 2026: a dark socket "is not the
        // player's button"). `lit` = pressed: it sinks to 92 % and brightens, as the real one does.
        const B = BUTTON_LOOK[coach] ?? BUTTON_LOOK.dash!
        const R = S * 0.95 * (lit ? 0.92 : 1)
        hexPath(ctx, x, y, R)
        const g = ctx.createRadialGradient(x, y - R * 0.52, R * 0.05, x, y - R * 0.2, R * 1.1)
        g.addColorStop(0, B.hi); g.addColorStop(1, B.lo)
        ctx.fillStyle = g; ctx.fill()
        if (lit) { ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fill() }
        ctx.lineWidth = Math.max(2.5, R * 0.07); ctx.strokeStyle = B.edge; ctx.stroke()
        hexPath(ctx, x, y, R + 1.5); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke()
        // the face window: the hexagon inset 10.5 % across and 13 % down (.act-face), the icon 80 % of it (the shot 118 x 92 %,
        // 17 % to the right; the dash and the discharge 100 %)
        const fw = R * 2 * 0.79, fh = R * 1.732 * 0.74
        ctx.save(); hexPath(ctx, x, y, fw / 2); ctx.clip()
        const [sw, sh, dx] = coach === 'beam' ? [1.18, 0.92, 0.17] : coach === 'dash' || coach === 'radial' ? [1, 1, 0] : [0.8, 0.8, 0]
        const bw = fw * sw, bh = fh * sh, k = Math.min(bw / icon.meta.w, bh / icon.meta.h), iw = icon.meta.w * k, ih = icon.meta.h * k
        ctx.shadowColor = 'rgba(10,8,18,0.55)'; ctx.shadowOffsetY = Math.max(1, R * 0.05)
        ctx.drawImage(icon.img, x + bw * dx - iw / 2, y - ih / 2, iw, ih)
        ctx.restore()
      } else {
        const g = ctx.createRadialGradient(x, y - s * 0.3, s * 0.1, x, y, s)
        g.addColorStop(0, lit ? CREAM : hi); g.addColorStop(1, lo)
        ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke()
        const t = (txt.touch[coach] || '').toUpperCase()
        label(ctx, t, x, y, Math.max(9, Math.min(s * 0.36, (s * 1.5) / Math.max(1, t.length) * 1.6)), font)
      }
    }
  } else if (mode === 'pad') {
    const [t, col] = PAD[coach] ?? PAD.jump!
    ctx.beginPath(); ctx.arc(x, y + 3, s * 0.72, 0, TAU); ctx.fillStyle = INK; ctx.fill()
    ctx.beginPath(); ctx.arc(x, y, s * 0.72, 0, TAU); ctx.fillStyle = lit ? SULFUR : col; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke()
    label(ctx, t, x, y, s * (t.length > 1 ? 0.5 : 0.72), font, lit ? INK : CREAM)
  } else if (coach === 'jump' && txt.keys.jump) { // jump moved off the space bar: a plain cap with its letter
    cap(ctx, x, y, Math.max(s * 1.15, s * 0.5 + txt.keys.jump.length * s * 0.4), s * 1.15, lit); label(ctx, txt.keys.jump, x, y, s * 0.6, font)
  } else if (coach === 'jump') { // the space bar: a wide cap with the ⎵ mark drawn (no word)
    cap(ctx, x, y, s * 2.6, s * 1.15, lit)
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(x - s * 0.6, y - s * 0.12); ctx.lineTo(x - s * 0.6, y + s * 0.16); ctx.lineTo(x + s * 0.6, y + s * 0.16); ctx.lineTo(x + s * 0.6, y - s * 0.12); ctx.stroke()
  } else if (coach === 'right') {
    cap(ctx, x - s * 0.7, y, s * 1.15, s * 1.15, lit); label(ctx, txt.keys.right || 'D', x - s * 0.7, y, s * 0.6, font)
    cap(ctx, x + s * 0.7, y, s * 1.15, s * 1.15, lit); arrow(ctx, x + s * 0.72, y, s * 0.3)
  } else if (coach === 'left') { // the mirror: ← and the key that moves left
    cap(ctx, x - s * 0.7, y, s * 1.15, s * 1.15, lit); arrow(ctx, x - s * 0.72, y, s * 0.3, INK, -1)
    cap(ctx, x + s * 0.7, y, s * 1.15, s * 1.15, lit); label(ctx, txt.keys.left || 'A', x + s * 0.7, y, s * 0.6, font)
  } else if (coach === 'beam' || coach === 'radial') {
    cap(ctx, x - s * 0.62, y, s * 1.15, s * 1.15, lit); label(ctx, txt.keys[coach] || (coach === 'radial' ? 'K' : 'J'), x - s * 0.62, y, s * 0.6, font)
    mouse(ctx, x + s * 0.68, y, s * 1.15, lit, coach === 'radial')
  } else {
    cap(ctx, x, y, s * 1.15, s * 1.15, lit); label(ctx, txt.keys[coach] || coach.toUpperCase(), x, y, s * 0.6, font)
  }
  ctx.restore()
}

/** The hold ring around a glyph: fills while the input is held (the charge), cream → sulfur. */
export const drawHoldRing = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, prog: number, time: number): void => {
  ctx.save()
  ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke()
  ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(232,220,192,0.45)'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke()
  if (prog > 0) {
    ctx.strokeStyle = prog >= 1 ? (Math.sin(time * 30) > 0 ? CREAM : SULFUR) : SULFUR
    ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + prog * TAU); ctx.stroke()
  }
  ctx.restore()
}

/** A fat inked arrow pointing up, its tip at (x, y - h). */
const upArrow = (ctx: CanvasRenderingContext2D, x: number, y: number, h: number, fill: string): void => {
  ctx.beginPath()
  ctx.moveTo(x, y - h); ctx.lineTo(x + h * 0.8, y); ctx.lineTo(x + h * 0.34, y); ctx.lineTo(x + h * 0.34, y + h * 0.75)
  ctx.lineTo(x - h * 0.34, y + h * 0.75); ctx.lineTo(x - h * 0.34, y); ctx.lineTo(x - h * 0.8, y); ctx.closePath()
  ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.stroke()
}

/**
 * The jump lesson on a touch screen: a finger lands on the stick and FLICKS it up, again and again, with an arrow growing
 * along the flick (jump moved from a button onto the stick: owner, 2026-12-02). `rect` is the stick's base.
 */
export const drawFlick = (ctx: CanvasRenderingContext2D, rect: DOMRect, time: number): void => {
  const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2, R = Math.min(rect.width, rect.height) / 2
  const cyc = (time * 0.9) % 1
  // land (0–.18), flick up (.18–.42), hold at the top (.42–.7), lift away (.7–1)
  const k = cyc < 0.18 ? 0 : cyc < 0.42 ? (cyc - 0.18) / 0.24 : 1
  const ease = 1 - (1 - k) * (1 - k)
  const lift = cyc < 0.18 ? 16 * (1 - cyc / 0.18) : cyc > 0.7 ? 16 * ((cyc - 0.7) / 0.3) : 0
  const fx = cx, fy = cy - ease * R * 0.62
  ctx.save()
  // the trail of the flick, and the arrow it grows into
  if (k > 0 && cyc <= 0.86) {
    ctx.globalAlpha = cyc > 0.7 ? 1 - (cyc - 0.7) / 0.16 : 1
    ctx.strokeStyle = SULFUR; ctx.lineWidth = 6; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(fx, fy); ctx.stroke()
    upArrow(ctx, cx, fy - R * 0.12, R * 0.34 * (0.6 + 0.4 * ease), SULFUR)
    ctx.globalAlpha = 1
  }
  // the press ring where the thumb lands
  const pr = cyc < 0.3 ? cyc / 0.3 : 1
  ctx.globalAlpha = 1 - pr; ctx.strokeStyle = SULFUR; ctx.lineWidth = 4
  ctx.beginPath(); ctx.arc(cx, cy, R * (0.35 + pr * 0.4), 0, TAU); ctx.stroke()
  ctx.globalAlpha = 1
  // the finger (the painted hand when it is in), coming up from below the stick
  const hand = sprite('ui/finger') as { img: CanvasImageSource, meta: { w: number, h: number } } | null
  if (hand) {
    const hh = R * 2 * 1.35, hw = hh * hand.meta.w / hand.meta.h
    ctx.translate(fx + lift * 0.4, fy + lift)
    ctx.drawImage(hand.img, -hw * 0.2, -hh * 0.06, hw, hh)
    ctx.restore(); return
  }
  const L = R * 1.5, W = Math.max(14, R * 0.4), x0 = fx + lift * 0.4, y0 = fy + lift
  ctx.lineCap = 'round'
  ctx.strokeStyle = INK; ctx.lineWidth = W + 6; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + L * 0.35, y0 + L); ctx.stroke()
  ctx.strokeStyle = CREAM; ctx.lineWidth = W; ctx.stroke()
  ctx.restore()
}

/** An inked finger over a real touch button: taps (or presses and stays, for a hold). */
/** In a rhythm of presses (`fingerDown`): is the finger whose turn is centred at `at` (0..1 of the cycle) on its button? */
export const fingerDist = (cycle: number, at: number): number => { const d = Math.abs(((cycle - at) % 1 + 1.5) % 1 - 0.5); return d }
export const FINGER_DOWN = 0.2

export const drawFinger = (ctx: CanvasRenderingContext2D, rect: DOMRect, time: number, hold: boolean, prog: number, beat?: { cycle: number; at: number }): void => {
  // the hand comes in from the side with room (a button at the right edge gets it from the left)
  const side = rect.left + rect.width / 2 > window.innerWidth * 0.6 ? -1 : 1
  const cx = rect.left + rect.width * (side > 0 ? 0.62 : 0.38), cy = rect.top + rect.height * 0.62
  const cyc = hold ? 0 : (time * 1.4) % 1
  // `beat`: one press per cycle, centred at `at` — two hands at 0.25 and 0.75 press their buttons in turn, one lifting as the other lands
  const bd = beat ? fingerDist(beat.cycle, beat.at) : 0
  const lift = beat ? (bd < FINGER_DOWN ? 0 : 18 * Math.min(1, (bd - FINGER_DOWN) / 0.18))
    : hold ? (prog > 0 ? 0 : 6 + 6 * Math.sin(time * 5)) : cyc < 0.35 ? 18 * (1 - cyc / 0.35) : cyc < 0.55 ? 0 : 18 * ((cyc - 0.55) / 0.45)
  ctx.save()
  // (no yellow press ring around the button any more: the hand is the attention driver — owner, 3 Dec 2026. Instead the hand
  // gives a small bounce as its fingertip lands: it swells ~10 % and settles)
  const land = beat ? (bd < FINGER_DOWN ? Math.cos((bd / FINGER_DOWN) * Math.PI / 2) : 0) : hold ? 0 : Math.sin(clamp((cyc - 0.3) / 0.3, 0, 1) * Math.PI)
  const bounce = 1 + 0.1 * land
  // the finger: a rounded cream stroke with an ink contour, coming in from the lower right
  const fx = cx + side * lift * 0.6, fy = cy + lift
  const hand = sprite('ui/finger') as { img: CanvasImageSource, meta: { w: number, h: number } } | null
  if (hand) { // the painted hand: its fingertip (top left of the picture) lands on the button, mirrored when it comes from the left
    const hh = Math.max(rect.width, rect.height) * 1.35, hw = hh * hand.meta.w / hand.meta.h
    ctx.translate(fx, fy); ctx.scale(side * bounce, bounce)
    ctx.drawImage(hand.img, -hw * 0.2, -hh * 0.06, hw, hh)
    ctx.restore(); return
  }
  const L = Math.max(rect.width, rect.height) * 0.75, W = Math.max(14, rect.width * 0.2)
  ctx.lineCap = 'round'
  ctx.strokeStyle = INK; ctx.lineWidth = W + 6; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + side * L * 0.55, fy + L); ctx.stroke()
  ctx.strokeStyle = CREAM; ctx.lineWidth = W; ctx.stroke()
  ctx.fillStyle = '#e8dcc0'; ctx.beginPath(); ctx.ellipse(fx + side * W * 0.05, fy + W * 0.15, W * 0.28, W * 0.36, -0.5 * side, 0, TAU); ctx.fill() // the nail
  ctx.restore()
}

/** A number tag in ink (the cost of the shot being charged, a refill): language-free. */
export const drawTag = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, col: string, font: string, size = 16): void => {
  ctx.save()
  ctx.font = `${size}px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.strokeText(text, x, y)
  ctx.fillStyle = col; ctx.fillText(text, x, y)
  ctx.restore()
}

/** A check stamp: a lesson learned. */
export const drawCheck = (ctx: CanvasRenderingContext2D, x: number, y: number, s: number, a: number): void => {
  if (paintedMark(ctx, 'fx/check', x, y, s * 2.3, a)) return
  ctx.save(); ctx.globalAlpha = a; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  const path = (): void => { ctx.beginPath(); ctx.moveTo(x - s * 0.5, y); ctx.lineTo(x - s * 0.12, y + s * 0.38); ctx.lineTo(x + s * 0.55, y - s * 0.42) }
  path(); ctx.strokeStyle = INK; ctx.lineWidth = s * 0.34; ctx.stroke()
  path(); ctx.strokeStyle = SULFUR; ctx.lineWidth = s * 0.18; ctx.stroke()
  ctx.restore()
}

type Spr = { img: CanvasImageSource, meta: { w: number, h: number } }
/**
 * PAINTED ARROWS EVERYWHERE (owner, 3 Dec 2026: "use painted arrows everywhere instead of procedurally drawn ones"). A straight
 * pointer uses the painted straight arrow (ui/arrow-straight) and, until that is painted, the hint-arrows sheet's arrow; an arc
 * (a jump, a hop) uses the hint arrow, whose painting bulges upward from tail to head. The head lands on (x1, y1). Returns false
 * only when no painting is loaded (the caller then inks its own).
 */
export const paintedArrow = (ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, arc: boolean, time: number): boolean => {
  const lit = ((time * 2.4) | 0) % 2 === 1
  const spr = ((!arc && sprite('ui/arrow-straight')) || sprite(lit ? 'ui/hint-arrow-lit' : 'ui/hint-arrow')) as Spr | null
  if (!spr) return false
  const L = Math.hypot(x1 - x0, y1 - y0)
  if (L < 20) return true
  const h = Math.min(spr.meta.h * (L / spr.meta.w), 90), flip = x1 < x0 ? -1 : 1
  ctx.save(); ctx.translate(x0, y0); ctx.rotate(Math.atan2(y1 - y0, x1 - x0)); ctx.scale(1, flip)
  ctx.drawImage(spr.img, 0, -h / 2, L, h); ctx.restore()
  return true
}

/** An arrow from the ball to what it should go and get (painted; a dashed ink one only while no painting is loaded). */
export const drawArrow = (ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, time: number): void => {
  const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy)
  if (d < 60) return
  const ux = dx / d, uy = dy / d
  const sx = x0 + ux * 40, sy = y0 + uy * 40, ex = x1 - ux * 34, ey = y1 - uy * 34
  if (paintedArrow(ctx, sx, sy, ex + ux * 10, ey + uy * 10, false, time)) return
  ctx.save(); ctx.lineCap = 'round'
  ctx.setLineDash([14, 10]); ctx.lineDashOffset = -time * 60
  ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke()
  ctx.strokeStyle = SULFUR; ctx.lineWidth = 4; ctx.stroke()
  ctx.setLineDash([])
  const a = Math.atan2(uy, ux), hs = 18
  ctx.beginPath(); ctx.moveTo(ex + ux * 8, ey + uy * 8); ctx.lineTo(ex - Math.cos(a - 0.55) * hs, ey - Math.sin(a - 0.55) * hs); ctx.lineTo(ex - Math.cos(a + 0.55) * hs, ey - Math.sin(a + 0.55) * hs); ctx.closePath()
  ctx.fillStyle = SULFUR; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke()
  ctx.restore()
}

export const COL = { INK, CREAM, SULFUR, TEAL, RUST }

/** A tip's drawn mark (screen space): a straight or arcing inked arrow, a big check, a big cross. */
export const drawMark = (ctx: CanvasRenderingContext2D, kind: 'arc' | 'arrow' | 'check' | 'cross' | 'wave', a: { x: number; y: number }, b: { x: number; y: number }, lift: number, time: number): void => {
  const pulse = 1 + 0.08 * Math.sin(time * 7)
  if (kind === 'check') { drawCheck(ctx, a.x, a.y, 24 * pulse, 1); return }
  if (kind === 'cross') { drawCross(ctx, a.x, a.y, 22 * pulse, 1); return }
  if (kind === 'wave') { drawWaveMark(ctx, a, b, time); return }
  if (paintedArrow(ctx, a.x, a.y, b.x, b.y, kind === 'arc', time)) return
  const c = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - (kind === 'arc' ? lift : 0) }
  if (kind === 'arrow') c.y = (a.y + b.y) / 2
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  const path = (): void => { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(c.x, c.y, b.x, b.y) }
  const ang = Math.atan2(b.y - c.y, b.x - c.x)
  const head = (): void => {
    ctx.beginPath(); ctx.moveTo(b.x + Math.cos(ang) * 14, b.y + Math.sin(ang) * 14)
    ctx.lineTo(b.x + Math.cos(ang + 2.4) * 15, b.y + Math.sin(ang + 2.4) * 15)
    ctx.lineTo(b.x + Math.cos(ang - 2.4) * 15, b.y + Math.sin(ang - 2.4) * 15); ctx.closePath()
  }
  ctx.setLineDash([14, 10]); ctx.lineDashOffset = -time * 60
  ctx.strokeStyle = INK; ctx.lineWidth = 10; path(); ctx.stroke()
  ctx.strokeStyle = SULFUR; ctx.lineWidth = 5; path(); ctx.stroke()
  ctx.setLineDash([])
  head(); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke(); ctx.fillStyle = SULFUR; ctx.fill()
  ctx.restore()
}

/** A red inked ✗: the boss shrugs off a shot that is not a full charge. */
export const drawCross = (ctx: CanvasRenderingContext2D, x: number, y: number, s: number, a: number): void => {
  if (!(s > 1)) return
  if (paintedMark(ctx, 'fx/cross', x, y, s * 2.4, a)) return
  ctx.save(); ctx.globalAlpha = a; ctx.lineCap = 'round'
  const path = (): void => { ctx.beginPath(); ctx.moveTo(x - s, y - s); ctx.lineTo(x + s, y + s); ctx.moveTo(x + s, y - s); ctx.lineTo(x - s, y + s) }
  path(); ctx.strokeStyle = INK; ctx.lineWidth = s * 0.62; ctx.stroke()
  path(); ctx.strokeStyle = RUST; ctx.lineWidth = s * 0.34; ctx.stroke()
  ctx.restore()
}

/**
 * One armor plate (the boss gauge's pip, inked): `k` 0 = whole, 0..1 = cracking apart.
 * Drawn with the "−1" beside it: a full charge takes exactly one.
 */
export const drawPlateCrack = (ctx: CanvasRenderingContext2D, x: number, y: number, s: number, k: number, font: string): void => {
  if (!(s > 1)) return
  ctx.save()
  const half = (side: number): void => {
    ctx.save()
    ctx.translate(x + side * k * s * 0.9, y + k * k * s * 1.4); ctx.rotate(side * k * 0.7)
    ctx.beginPath()
    // a hexagonal plate, split down a zigzag
    ctx.moveTo(0, -s); ctx.lineTo(side * s * 0.87, -s * 0.5); ctx.lineTo(side * s * 0.87, s * 0.5); ctx.lineTo(0, s)
    ctx.lineTo(side * s * 0.12, s * 0.35); ctx.lineTo(-side * s * 0.1, 0); ctx.lineTo(side * s * 0.12, -s * 0.4); ctx.closePath()
    ctx.fillStyle = '#3f5aa8'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke()
    ctx.restore()
  }
  ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3
  half(-1); half(1)
  ctx.restore()
  // the −1 goes on the side with room (a boss at the screen edge would push it off)
  const tx = x + s * 2.1 > window.innerWidth - s * 2 ? x - s * 2.1 : x + s * 2.1
  if (k > 0.05) drawTag(ctx, '−1', Math.max(s * 2, tx), Math.max(s * 2, y - s * 0.4 - k * 10), SULFUR, font, Math.round(s * 1.3))
}

/**
 * The countdown on a lesson that has stopped the world: a big inked number that pops large and shrinks back every second
 * (growing in with a little overshoot), inside a ring that drains. `left` = seconds remaining (float), `total` = the whole span.
 * When it reaches zero the caller stops drawing it: the lesson can now be answered.
 */
export const RING_ALPHA = 0.4

/**
 * Where the countdown goes: of a few places in the upper part of the screen, the one farthest from every lit spot (and the
 * pointer that sits on the subject's rim). Playtest-flaws run 2: on a phone the ring sat on the lesson's own step, on desktop
 * the armor lesson's ring covered the boss's face.
 */
export const countdownSpot = (W: number, H: number, holes: { x: number; y: number; r: number }[], top = 0): { x: number; y: number } => {
  const y0 = Math.max(top + 70, Math.min(Math.max(200, H * 0.3), H - 90)), RING = 70
  const cands = [{ x: W / 2, y: y0 }, { x: W * 0.25, y: y0 }, { x: W * 0.75, y: y0 }, { x: W * 0.25, y: H * 0.62 }, { x: W * 0.75, y: H * 0.62 }, { x: W / 2, y: H * 0.62 }]
  let best = cands[0]!, bd = -Infinity
  for (const [i, c] of cands.entries()) {
    // the clearance to the nearest spot (its pointer stands up to ~1.6 radii out), a small preference for the usual top centre
    let d = Infinity
    for (const h of holes) d = Math.min(d, Math.hypot(c.x - h.x, c.y - h.y) - h.r * 1.6 - RING)
    const score = Math.min(d, 400) - i * 6
    if (score > bd) { bd = score; best = c }
  }
  return best
}

/** The countdown's size against the one first drawn (owner, 3 Dec 2026: 35 % smaller, beside the skip button). */
export const COUNTDOWN_SCALE = 0.65
/** Its outer radius at rest (no pop), in CSS px: what the caller leaves room for. */
export const countdownRadius = (scale = COUNTDOWN_SCALE): number => 46 * scale * 1.18
/** The painted track's band, as a share of the painting's half width (measured on ui/countdown-ring): the lit ring is cut to it. */
const TRACK_BAND: [number, number] = [0.645, 0.945]
let numCanvas: HTMLCanvasElement | null = null

export const drawCountdown = (ctx: CanvasRenderingContext2D, x: number, y: number, left: number, total: number, font: string, calm: boolean, scale = COUNTDOWN_SCALE): void => {
  if (left <= 0) return
  const n = Math.ceil(left)
  const frac = clamp(left === n ? 1 : left - Math.floor(left), 0, 1) // 1 at the start of this number's second, 0 at the end
  const pop = calm ? 1 : 1 + 0.3 * Math.pow(frac, 3) - 0.05 * (1 - frac) // starts big, settles, dips a little before the next
  const R = 46 * pop * scale
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round'; ctx.lineCap = 'round'
  const k = clamp(left / total, 0, 1)
  // THE PAINTED RING (countdown sheet, Art Desk): the empty track, and the lit ring cut to the time left as a wedge from 12 o'clock
  const track = sprite('ui/countdown-ring') as { img: CanvasImageSource, meta: { w: number, h: number } } | null
  const lit = sprite('ui/countdown-ring-lit') as { img: CanvasImageSource, meta: { w: number, h: number } } | null
  // (ring and number at 0.4 opacity: the countdown must not cover the field — owner, 3 Dec 2026)
  ctx.globalAlpha = RING_ALPHA
  if (track && lit) {
    const D = R * 2 * 1.18 // the painting's ring runs a little inside its frame
    ctx.drawImage(track.img, -D / 2, -D / 2, D, D)
    // the lit painting glows past its band and its hole is ~2 % smaller: cut to the track's own band (and the wedge), so the lit
    // ring lies exactly inside the empty one's borders
    ctx.save(); ctx.beginPath()
    ctx.arc(0, 0, (D / 2) * TRACK_BAND[1], -Math.PI / 2, -Math.PI / 2 + TAU * k)
    ctx.arc(0, 0, (D / 2) * TRACK_BAND[0], -Math.PI / 2 + TAU * k, -Math.PI / 2, true)
    ctx.closePath(); ctx.clip()
    ctx.drawImage(lit.img, -D / 2, -D / 2, D, D); ctx.restore()
  } else {
    // the ring: a track and the time left
    ctx.lineWidth = 12 * scale; ctx.strokeStyle = INK
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke()
    ctx.lineWidth = 7 * scale; ctx.strokeStyle = 'rgba(255,253,242,0.25)'
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke()
    ctx.strokeStyle = SULFUR
    ctx.beginPath(); ctx.arc(0, 0, R, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke()
  }
  // the number, centred on its INK (a font's middle baseline sat it high and off to one side), drawn whole on its own layer and
  // laid on at 0.4 — stroked and filled straight onto the field at 0.4 the contour would show through the fill
  const size = Math.round(64 * pop * scale), pad = Math.ceil(size * 0.3), side = size + pad * 2
  numCanvas ??= document.createElement('canvas')
  const dpr = Math.max(1, ctx.getTransform().a)
  const nc = numCanvas; if (nc.width !== Math.ceil(side * dpr)) { nc.width = nc.height = Math.ceil(side * dpr) }
  const nx = nc.getContext('2d')!
  nx.setTransform(dpr, 0, 0, dpr, 0, 0); nx.clearRect(0, 0, side, side)
  nx.font = `${size}px ${font}`; nx.textAlign = 'left'; nx.textBaseline = 'alphabetic'; nx.lineJoin = 'round'
  const txt = String(n), m = nx.measureText(txt)
  const ox = side / 2 - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2
  const oy = side / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2
  nx.lineWidth = Math.max(3, 9 * scale); nx.strokeStyle = INK; nx.strokeText(txt, ox, oy)
  nx.fillStyle = CREAM; nx.fillText(txt, ox, oy)
  ctx.drawImage(nc, -side / 2, -side / 2, side, side)
  ctx.restore()
}

/**
 * The burst's wave, drawn as the lesson: teal inked rings swell out of the ball, pass straight through whatever stands
 * between, and the last ring snaps over the switch (with a spark). Loops every 1.6 s.
 */
export const drawWaveMark = (ctx: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }, time: number): void => {
  const reach = Math.hypot(b.x - a.x, b.y - a.y) + 30
  ctx.save(); ctx.lineCap = 'round'
  for (let i = 0; i < 3; i++) {
    const u = ((time * 0.62) + i / 3) % 1, r = u * reach
    ctx.globalAlpha = Math.sin(u * Math.PI) * 0.95
    ctx.lineWidth = 13 * (1 - u * 0.5); ctx.strokeStyle = INK; ctx.beginPath(); ctx.arc(a.x, a.y, Math.max(2, r), 0, TAU); ctx.stroke()
    ctx.lineWidth = 7 * (1 - u * 0.5); ctx.strokeStyle = '#1fd3b6'; ctx.beginPath(); ctx.arc(a.x, a.y, Math.max(2, r), 0, TAU); ctx.stroke()
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#c8fff0'; ctx.beginPath(); ctx.arc(a.x, a.y, Math.max(2, r + 2), 0, TAU); ctx.stroke()
  }
  ctx.globalAlpha = 1
  // a bolt on the line to the switch, so the eye follows it through the wall
  ctx.setLineDash([10, 12]); ctx.lineDashOffset = -time * 80; ctx.lineWidth = 6; ctx.strokeStyle = INK
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke()
  ctx.lineWidth = 3; ctx.strokeStyle = SULFUR; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([])
  ctx.restore()
}

/**
 * THE PAINTED POINTER (playtest-flaws, owner 3 Dec 2026: a lesson pulled out of play is hard to read fast enough — point at the
 * thing). The hint-arrows sheet's painted arrow, curving in from the screen's middle side and above, its head stopping just short
 * of the target circle (tx, ty, r); it bobs toward it. Falls back to the inked arrow.
 */
export const drawPointer = (ctx: CanvasRenderingContext2D, tx: number, ty: number, r: number, W: number, H: number, time: number, alpha = 1): void => {
  const side = tx > W * 0.5 ? -1 : 1 // come in from the middle of the screen
  const len = clamp(Math.min(W, H) * 0.2, 90, 170)
  // the direction it comes from: from above and the middle side (from below when there is no room above); the tail sits `len`
  // out from the target circle's EDGE, so a big lit circle never swallows the arrow
  let ux = side * 0.75, uy = -0.66
  if (ty - (r + len) * 0.66 < 70) uy = 0.66
  const n = Math.hypot(ux, uy); ux /= n; uy /= n
  const bob = Math.sin(time * 6) * 7
  const sx = clamp(tx + ux * (r + len), 24, W - 24), sy = clamp(ty + uy * (r + len), 24, H - 24)
  const ex = tx + ux * (r + 8 + bob), ey = ty + uy * (r + 8 + bob)
  const bx = sx + ux * bob * 0.4, by = sy + uy * bob * 0.4
  if (Math.hypot(ex - bx, ey - by) < 30) return
  ctx.save(); ctx.globalAlpha *= alpha
  if (!paintedArrow(ctx, bx, by, ex, ey, true, time)) drawArrow(ctx, bx, by, ex, ey, time)
  ctx.restore()
}

/**
 * A move made of several inputs in a row (the wall jump: jump › toward the wall › jump), centred at x, y: each glyph lights in turn,
 * a › between two. Shared by the wall-jump lesson (TutorialLayer coach) and the tips' `seq`.
 */
export const drawSeq = (ctx: CanvasRenderingContext2D, mode: InputMode, seq: string[], x: number, y: number, s: number, time: number, txt: GlyphText, font: string): void => {
  // each glyph's own width (a keyboard's space bar and its key + arrow pair are wide), with room for a › between two
  const wide = (k: string): number => mode === 'keys' ? (k === 'jump' && !txt.keys.jump ? 2.6 : k === 'right' || k === 'left' || k === 'beam' || k === 'radial' ? 2.6 : 1.3) * s
    : mode === 'touch' ? 1.8 * s : 1.5 * s
  const ws = seq.map(wide), sep = s * 1.1
  const total = ws.reduce((a, w) => a + w, 0) + sep * (seq.length - 1)
  let cx = x - total / 2
  seq.forEach((kind, i) => {
    const w = ws[i]!
    drawGlyph(ctx, mode, kind, cx + w / 2, y, s, ((time * 1.6) | 0) % seq.length === i, txt, font)
    if (i < seq.length - 1) label(ctx, '›', cx + w + sep / 2, y, s * 0.9, font, CREAM)
    cx += w + sep
  })
}

