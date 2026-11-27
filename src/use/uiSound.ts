/**
 * ─── UI interaction sounds (roadmap #12) ────────────────────────────────────
 *
 * The Rune & Gold UI set: real-instrument one-shots (marimba, kalimba,
 * glockenspiel, celesta, harp, cello pizzicato, wood block, hand drum)
 * rendered by scripts/sfx/render-ui-sounds.mjs into public/audio/sfx/ui-*.ogg.
 *
 * Every UI call plays at ONE gain: each sound's weight is mastered into the
 * file (see the TARGETS table in the renderer), so a tap, a window and a
 * reward keep their balance wherever they are played from. Gameplay sounds
 * (merges, hits, the gate) do not go through here.
 */
import useSounds from '@/use/useSound'

export type UiSound =
  | 'ui-tap' | 'ui-confirm' | 'ui-back' | 'ui-open' | 'ui-tab' | 'ui-tick'
  | 'ui-refuse' | 'ui-reward' | 'ui-notify' | 'ui-star' | 'ui-card' | 'ui-select'

export const UI_SOUNDS: readonly UiSound[] = [
  'ui-tap', 'ui-confirm', 'ui-back', 'ui-open', 'ui-tab', 'ui-tick',
  'ui-refuse', 'ui-reward', 'ui-notify', 'ui-star', 'ui-card', 'ui-select'
]

/** −26 dB: the one call-site gain of the UI set. */
export const UI_SFX_GAIN = 0.05

let sounds: ReturnType<typeof useSounds> | null = null
const play = (): ReturnType<typeof useSounds> => (sounds ??= useSounds())

/** Play a UI sound; `pitch` is a playback-rate multiplier (1 = as rendered). */
export const uiSound = (name: UiSound, pitch = 1): void => {
  play().playSound(name, UI_SFX_GAIN, pitch)
}

let lastTick = 0
/** Slider steps: a tick at most every 55 ms, its pitch following the value (0..1). */
export const uiTick = (value01: number): void => {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
  if (now - lastTick < 55) return
  lastTick = now
  uiSound('ui-tick', 0.8 + Math.max(0, Math.min(1, value01)) * 0.6)
}

/** The rating stars: one ding per earned star, rising (root, major third, fifth), on the stars' own pop times. */
export const STAR_PITCH = [1, 1.26, 1.5] as const
