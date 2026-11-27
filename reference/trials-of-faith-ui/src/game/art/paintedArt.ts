// The art-override seam: hand-painted bitmaps stand IN FRONT of the code-painted SVG art and every miss falls back to it.
//
// A painted file is used only when it SHIPPED in this build (`publicAssetExists`, the build-time manifest of public/), so an
// unpainted slot is never requested: no 404 in a portal's console, and the drawing in portraits.ts / emblems.ts keeps drawing.
//
// The switch has three layers, most specific first (art-generation-pipeline, LOADING.md):
//   URL      ?art=off | ?art=on          remembered on this device, so the parameter can be dropped
//   console  __art.off() / on() / status()   live, no reload: every portrait and stone re-renders
//   build    VITE_ENABLE_ART_OVERRIDES=false  the kill switch for a whole build (painted art ships ON by default)
//
// Cache contract: nothing here bakes a decision. The flag lives in a Vue ref that `paintedPortrait` / `paintedEmblem` read, so
// every computed that rendered a drawing (or a painting) re-renders when the flag flips or `refresh()` bumps the generation.
import { ref } from 'vue'
import { publicAssetExists } from '@/use/usePublicManifest'
import { prependBaseUrl } from '@/utils/function'
import type { GodId } from '../contract/types'
import type { OpponentId } from '../story/opponents'
import { actCardPath, emblemPath, glyphPath, introBgPath, introFgPath, uiIconPath, mapBackdropPath, portraitPath, stonePath, tablePath, type IntroBg, type IntroFg, type PaintedMood } from './artPaths'

const KEY = 'tof_art'

const readStored = (): boolean | null => {
  try {
    const v = globalThis.localStorage?.getItem(KEY)
    return v === 'on' ? true : v === 'off' ? false : null
  } catch {
    return null
  }
}
const writeStored = (on: boolean | null): void => {
  try {
    if (on === null) globalThis.localStorage?.removeItem(KEY)
    else globalThis.localStorage?.setItem(KEY, on ? 'on' : 'off')
  } catch { /* private window: the flag simply is not remembered */ }
}

const fromUrl = (): boolean | null => {
  try {
    const v = new URLSearchParams(globalThis.location?.search ?? '').get('art')
    if (v === 'on' || v === 'off') {
      writeStored(v === 'on')
      return v === 'on'
    }
  } catch { /* no location (tests, workers) */ }
  return null
}

const buildOn = (): boolean => {
  try {
    return String(import.meta.env?.VITE_ENABLE_ART_OVERRIDES ?? 'true') !== 'false'
  } catch {
    return true
  }
}

const enabled = ref<boolean>(fromUrl() ?? readStored() ?? buildOn())
/** Bumped by `refresh()`: lets a caller re-read after a new painting landed on disk (dev). */
const generation = ref(0)

const exists = (rel: string): boolean => enabled.value && publicAssetExists(rel)
const url = (rel: string): string => {
  const base = prependBaseUrl(`/${rel}`)
  return generation.value > 0 ? `${base}?v=${generation.value}` : base
}

/** The painted portrait's URL, or null (flag off, or no file shipped): draw the SVG then. */
export const paintedPortrait = (id: OpponentId, mood: PaintedMood): string | null => {
  void generation.value
  const rel = portraitPath(id, mood)
  return exists(rel) ? url(rel) : null
}

export const paintedEmblem = (god: GodId): string | null => {
  void generation.value
  const rel = emblemPath(god)
  return exists(rel) ? url(rel) : null
}

/** The painted god stone (an upright carved tablet with the god engraved), or null: the drawn tablet is used then. */
export const paintedStone = (god: GodId): string | null => {
  void generation.value
  const rel = stonePath(god)
  return exists(rel) ? url(rel) : null
}

/** A painted die-face symbol (keyed webp), or null: the code-drawn glyph is used then. */
export const paintedGlyph = (sym: string): string | null => {
  void generation.value
  const rel = glyphPath(sym)
  return exists(rel) ? url(rel) : null
}

/** A painted UI icon (faith, stone, star ...), or null. */
export const paintedUi = (name: string): string | null => {
  void generation.value
  const rel = uiIconPath(name)
  return exists(rel) ? url(rel) : null
}

export const paintedActCard =(act: 1 | 2 | 3): string | null => {
  void generation.value
  const rel = actCardPath(act)
  return exists(rel) ? url(rel) : null
}

/** A painted background plate of the prologue (1 marsh, 2 night, 3 gates), or null. */
export const paintedIntroBg = (n: IntroBg): string | null => {
  void generation.value
  const rel = introBgPath(n)
  return exists(rel) ? url(rel) : null
}

/** A painted foreground cut-out of the prologue (keyed webp with real alpha), or null. */
export const paintedIntroFg = (key: IntroFg): string | null => {
  void generation.value
  const rel = introFgPath(key)
  return exists(rel) ? url(rel) : null
}

export const paintedMapBackdrop = (): string | null => {
  void generation.value
  const rel = mapBackdropPath()
  return exists(rel) ? url(rel) : null
}

/** A painted table swatch (sandstone top, lapis felt) for the 3D table's canvas texture, or null. */
export const paintedTable = (name: 'sand' | 'felt' | 'tray' | 'gem'): string | null => {
  void generation.value
  const rel = tablePath(name)
  return exists(rel) ? url(rel) : null
}

/** An SVG body (viewBox 0 0 100 100) that shows a painted bitmap full-bleed; used where a component renders `v-html` SVG. */
export const svgImage = (href: string): string =>
  `<image href="${href}" x="0" y="0" width="100" height="100" preserveAspectRatio="xMidYMid slice"/>`

export const artOverridesOn = (): boolean => enabled.value
/** Flip the flag live (the dev lab's A/B button); remembered on this device like the URL parameter. */
export const setArtOverrides = (on: boolean): void => { enabled.value = on; writeStored(on) }

// ─── console switch ─────────────────────────────────────────────────────────
const api = {
  on: (): void => { enabled.value = true; writeStored(true) },
  off: (): void => { enabled.value = false; writeStored(false) },
  /** Forget the remembered choice and fall back to the build default. */
  reset: (): void => { writeStored(null); enabled.value = buildOn() },
  /** Re-read every painting (cache-buster) after a new file landed on disk. */
  refresh: (): void => { generation.value++ },
  status: (): { on: boolean; build: boolean; generation: number } => ({ on: enabled.value, build: buildOn(), generation: generation.value })
}
if (typeof window !== 'undefined') (window as unknown as { __art?: typeof api }).__art = api
