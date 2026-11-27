/**
 * ─── The painted pieces of the Rune & Gold UI kit (roadmap #11) ─────────────
 *
 * Painted with the Art Desk from `art-sheets/PROMPTS-UI.md` (text-only, magenta
 * key) and cut by `python scripts/art/ui-cut.py` into `src/assets/ui-kit/`. The
 * four corners are ONE painting mirrored by the cutter, so they always match,
 * and the red defeat ribbon is the same painting with its cloth re-dyed.
 * Small files (112 kB for the lot), bundled by Vite with hashed names, and staged
 * (roadmap #8): a returning player's loader waits for the WINDOW parts (the
 * Welcome Back card can be the first screen), everyone else gets the kit right
 * after the level's own art, and the late pieces after that.
 */
import ribbon from '@/assets/ui-kit/ribbon.webp'
import ribbonThreat from '@/assets/ui-kit/ribbon-threat.webp'
import crest from '@/assets/ui-kit/crest.webp'
import close from '@/assets/ui-kit/close.webp'
import stud from '@/assets/ui-kit/stud.webp'
import sprig from '@/assets/ui-kit/sprig.webp'
import finial from '@/assets/ui-kit/finial.webp'
import plaque from '@/assets/ui-kit/plaque.webp'
import medallion from '@/assets/ui-kit/medallion.webp'
import divider from '@/assets/ui-kit/divider.webp'
import stone from '@/assets/ui-kit/stone.webp'
import cornerTl from '@/assets/ui-kit/corner-tl.webp'
import cornerTr from '@/assets/ui-kit/corner-tr.webp'
import cornerBl from '@/assets/ui-kit/corner-bl.webp'
import cornerBr from '@/assets/ui-kit/corner-br.webp'
import cornerSTl from '@/assets/ui-kit/corner-s-tl.webp'
import cornerSTr from '@/assets/ui-kit/corner-s-tr.webp'
import cornerSBl from '@/assets/ui-kit/corner-s-bl.webp'
import cornerSBr from '@/assets/ui-kit/corner-s-br.webp'

export const UI_ART = {
  ribbon, ribbonThreat, crest, close, stud, sprig, medallion, divider, stone, finial, plaque,
  corner: { tl: cornerTl, tr: cornerTr, bl: cornerBl, br: cornerBr },
  /** The silver twins of the corners (the second tier of cards), painted on their own. */
  cornerSilver: { tl: cornerSTl, tr: cornerSTr, bl: cornerSBl, br: cornerSBr }
} as const

/** The parts a WINDOW is built from: what the Welcome Back card needs when it is the first thing a returning player sees. */
export const UI_WINDOW_SET: readonly string[] = [ribbon, crest, close, stud, sprig, stone, finial, cornerTl, cornerTr, cornerBl, cornerBr, cornerSTl, cornerSTr, cornerSBl, cornerSBr]
/** On screen within the first second for EVERY player: the divider under the biome title that opens each area. */
export const UI_BOOT_SET: readonly string[] = [divider]
/** Everything else (the boss medallion, the defeat ribbon): needed minutes into a session, never at boot. */
export const UI_LATE_SET: readonly string[] = [ribbonThreat, medallion, plaque]

const decoded = new Map<string, Promise<void>>()
const decode = (src: string): Promise<void> => {
  let p = decoded.get(src)
  if (p) return p
  p = new Promise<void>((resolve) => {
    if (typeof Image === 'undefined') return resolve()
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => { void (img.decode?.().catch(() => undefined) ?? Promise.resolve()).then(() => resolve()) }
    img.onerror = () => resolve()
    img.src = src
  })
  decoded.set(src, p)
  return p
}

/** The four painted corner pieces as CSS custom properties, for the card mixin in assets/css/_tof-ui.sass (a background layer each). */
const applyCorners = (): void => {
  if (typeof document === 'undefined') return
  const st = document.documentElement.style
  const abs = (u: string): string => { try { return new URL(u, document.baseURI).href } catch { return u } }
  for (const k of ['tl', 'tr', 'bl', 'br'] as const) st.setProperty('--orn-' + k, 'url("' + abs(UI_ART.corner[k]) + '")')
  for (const k of ['tl', 'tr', 'bl', 'br'] as const) st.setProperty('--orn-s-' + k, 'url("' + abs(UI_ART.cornerSilver[k]) + '")')
  st.setProperty('--orn-plaque', 'url("' + abs(UI_ART.plaque) + '")')
  st.setProperty('--orn-stud', 'url("' + abs(UI_ART.stud) + '")')
}
applyCorners()

let stoneSet = false
/** The panel mixin layers the painted stone under its gradient once `--rk-stone` exists (a gradient-only panel before). */
const applyStone = (): void => {
  if (stoneSet || typeof document === 'undefined') return
  stoneSet = true
  document.documentElement.style.setProperty('--rk-stone', 'url("' + new URL(stone, document.baseURI).href + '")')
}

/** Decode the boot parts (the biome title's divider). Idempotent. */
export const loadUiBootSet = (): Promise<void> => Promise.all(UI_BOOT_SET.map(decode)).then(() => undefined)

/** Decode the window parts (resolves when all have settled; never rejects). Idempotent. */
export const loadUiWindowSet = (): Promise<void> => {
  applyStone()
  return Promise.all(UI_WINDOW_SET.map(decode)).then(() => undefined)
}

/** Decode the whole kit (window parts first). Idempotent. */
export const warmUiKit = (): Promise<void> =>
  Promise.all([loadUiBootSet(), loadUiWindowSet()]).then(() => Promise.all(UI_LATE_SET.map(decode))).then(() => undefined)
