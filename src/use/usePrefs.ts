// Player preferences that are not volumes (those live in useUser): haptics and reduced motion. One small payload in the
// single `volt_ball_state` blob, re-read when the cloud save lands.
import { reactive, watch } from 'vue'
import { getState, setState } from '@/use/useGameState'
import { saveDataVersion } from '@/use/useSaveStatus'

export const PREFS_KEY = 'tof_prefs'

export interface Prefs {
  haptics: boolean
  /** Calms the camera shake, hit-stop and screen flashes (also follows the OS setting on first run). */
  reduceMotion: boolean
  /** Adds a pattern to every die chip (hatch = attack, dots = defence, stripes = hand) on top of its shape and colour. */
  colourBlind: boolean
  /** How hard the stages hit back: easy (the shipped balance), medium, hard, challenger. */
  difficulty: 'easy' | 'medium' | 'hard' | 'challenger'
  /** Effects: Auto picks by device and frame rate; the two others force a tier. */
  graphics: 'auto' | 'full' | 'lite'
  /** Set when this device measured slow under Auto. */
  autoLite: boolean
  /** Set when it was still under 20 fps with reduced effects: the canvas is then capped at 2x. */
  autoLowRes: boolean
  /** The lowest resolution step this device needed (quality.js RES_CAPS: 1 = 2x, 2 = 1.5x, 3 = 1x). */
  autoRes: number
  /** Still under 12 fps at its lowest resolution: the minimum tier. */
  autoMinimal: boolean
  /** Race the pale hero of your fastest clear. */
  ghost: boolean
  /** The golden hero (unlocked by the first golden core of a B-side room). */
  golden: boolean
}

const osReducedMotion = (): boolean => {
  try {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

export const sanitizePrefs = (raw: unknown): Prefs => {
  const r = raw && typeof raw === 'object' ? (raw as Partial<Prefs>) : {}
  return {
    haptics: typeof r.haptics === 'boolean' ? r.haptics : true,
    reduceMotion: typeof r.reduceMotion === 'boolean' ? r.reduceMotion : osReducedMotion(),
    colourBlind: typeof r.colourBlind === 'boolean' ? r.colourBlind : false,
    difficulty: r.difficulty === 'medium' || r.difficulty === 'hard' || r.difficulty === 'challenger' ? r.difficulty : 'easy',
    graphics: r.graphics === 'full' || r.graphics === 'lite' ? r.graphics : 'auto',
    autoLite: r.autoLite === true,
    autoLowRes: r.autoLowRes === true,
    autoRes: typeof r.autoRes === 'number' && r.autoRes >= 0 && r.autoRes <= 3 ? Math.round(r.autoRes) : r.autoLowRes === true ? 1 : 0,
    autoMinimal: r.autoMinimal === true,
    ghost: r.ghost !== false,
    golden: r.golden === true
  }
}

export const prefs = reactive<Prefs>(sanitizePrefs(getState(PREFS_KEY, null)))

export const setPref = <K extends keyof Prefs>(key: K, value: Prefs[K]): void => {
  prefs[key] = value
  setState(PREFS_KEY, { ...prefs })
}

watch(saveDataVersion, () => Object.assign(prefs, sanitizePrefs(getState(PREFS_KEY, null))))
