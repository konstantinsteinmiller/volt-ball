// legendRule.ts — WHEN THE KEY LEGEND LEAVES (KeyLegend.vue draws; this counts).
//
// The legend with the movement keys (stage 1: the W A S D cluster, the jump key, the shot) stays until the player has pressed
// every key in it TWICE (owner, 13 Dec 2026: "hide the helpers after the player pressed all buttons twice"); it used to leave
// with the first press of each once the ball was half way along the stage. A later stage's legend names one or two skills:
// one press of each is enough there.
//
// A press is a rising edge of the engine's `active` map (game.js `ui.setActive`), so every way to do an action counts: the
// arrows for A and D, Space for W, the mouse for the shot.

import type { ActiveMap, LegendId } from './host'

export type ActiveKey = keyof ActiveMap
export type Presses = Partial<Record<ActiveKey, number>>

/** The presses an entry waits for. `down` is drawn in the cluster and lights, but on foot it does nothing: it is never waited for. */
export const LEGEND_KEYS: Record<LegendId, ActiveKey[]> = {
  move: ['left', 'right', 'jump'],
  jump: ['jump'],
  dash: ['dash'],
  beam: ['beam'],
  radial: ['radial'],
  punch: ['beam'],
  eject: ['radial']
}

/** How often each key must be pressed before this legend may leave. */
export const pressesNeeded = (legend: readonly LegendId[]): number => (legend.includes('move') ? 2 : 1)

/** Adds one to every key that went down between `was` and `now`. */
export const countPresses = (counts: Presses, was: Partial<ActiveMap> | undefined, now: ActiveMap): Presses => {
  for (const k of Object.keys(now) as ActiveKey[]) if (now[k] && !was?.[k]) counts[k] = (counts[k] ?? 0) + 1
  return counts
}

/** Has every key of this entry been pressed often enough? (its label turns green) */
export const entryDone = (id: LegendId, counts: Presses, need: number): boolean => LEGEND_KEYS[id].every((k) => (counts[k] ?? 0) >= need)

/** May the legend leave? */
export const legendDone = (legend: readonly LegendId[], counts: Presses): boolean => {
  const need = pressesNeeded(legend)
  return legend.every((id) => entryDone(id, counts, need))
}
