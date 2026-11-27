// Where every painted bitmap lives, in ONE place: the runtime seam (paintedArt.ts), the manifest (game/artSheet.ts) and the
// Node tools (scripts/art/tof) all read these, so a file can never be cut to a path nobody probes.
// Pure data and string functions: no Vue, no `import.meta.env`, importable from plain Node.
import type { GodId } from '../contract/types'
import type { OpponentId } from '../story/opponents'

export type PaintedMood = 'idle' | 'smug' | 'hurt' | 'defeated'
export const PAINTED_MOODS: readonly PaintedMood[] = ['idle', 'smug', 'hurt', 'defeated']

/** Public-relative paths (no leading slash), the same string `publicAssetExists` and the slicer use. */
export const portraitPath = (id: OpponentId, mood: PaintedMood): string => `images/portraits/${id}-${mood}.webp`
export const emblemPath = (god: GodId): string => `images/emblems/${god}.webp`
/** A god-stone: an upright carved tablet with the god engraved on it (keyed, tall). */
export const stonePath = (god: GodId): string => `images/stones/${god}.webp`
/** A die-face symbol painted as a keyed icon (axe, arrow, helm, shield, hand, void). */
export const glyphPath = (sym: string): string => `images/glyphs/${sym}.webp`
/** A UI icon painted as a keyed icon (faith, stone, star, ...). */
export const uiIconPath = (name: string): string => `images/ui/${name}.webp`
export const actCardPath =(act: 1 | 2 | 3): string => `images/story/act-${act}.webp`
export const mapBackdropPath = (): string => 'images/story/journey-map.webp'
export const tablePath = (name: 'sand' | 'felt' | 'tray' | 'gem'): string => `images/table/${name}.webp`
/** A panel ornament painted as a keyed piece (corner, crest, finial, divider, plaque, ribbon). */
export const ornamentPath = (name: 'corner' | 'crest' | 'finial' | 'divider' | 'plaque' | 'ribbon'): string => `images/ornament/${name}.webp`

/** The prologue's three panels: a full-bleed painted background plate (1 marsh, 2 night, 3 gates) and the keyed foreground pieces that drift in front of it. */
export type IntroBg = 1 | 2 | 3
export type IntroFg = 'reeds' | 'lotus' | 'kep' | 'pillar' | 'brazier' | 'boat'
export const INTRO_FG: readonly IntroFg[] = ['reeds', 'lotus', 'kep', 'pillar', 'brazier', 'boat']
export const introBgPath = (n: IntroBg): string => `images/story/intro-bg-${n}.webp`
export const introFgPath = (key: IntroFg): string => `images/story/intro-fg-${key}.webp`
