// The earliest moment the stage to enter is known (the save has hydrated): ask for
// the paintings it needs at once. The scene asks for the same list again and joins these
// requests (art.js caches per key). The far-off art is left out: asked for here, it
// downloaded alongside the must-haves and the loader waited behind it.
import { loadArt } from './art.js'
import { lateArt, stageArt } from './assetPlan.js'
import { LEVELS } from './levels.js'
import { loadVoltProgress } from './progress'
import { unlockedWeapons } from './weapons.js'

export const primeStageArt = (): void => {
  const p = loadVoltProgress()
  const levels = LEVELS as unknown as Record<string, unknown>[]
  const at = Math.max(0, Math.min(levels.length - 1, p?.currentLevel ?? 0))
  const late = new Set(lateArt(levels[at]!))
  void loadArt(stageArt(levels[at]!, { weapons: unlockedWeapons(p?.unlockedCount ?? 1).length, tanks: p?.tanks ?? 0 }).filter((k) => !late.has(k)))
}
