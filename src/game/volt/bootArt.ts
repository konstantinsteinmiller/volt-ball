// The earliest moment the stage to enter is known (the save has hydrated): ask for
// its paintings at once. The scene asks for the same list again and joins these
// requests (art.js caches per key).
import { loadArt } from './art.js'
import { stageArt } from './assetPlan.js'
import { LEVELS } from './levels.js'
import { loadVoltProgress } from './progress'
import { unlockedWeapons } from './weapons.js'

export const primeStageArt = (): void => {
  const p = loadVoltProgress()
  const levels = LEVELS as unknown as Record<string, unknown>[]
  const at = Math.max(0, Math.min(levels.length - 1, p?.currentLevel ?? 0))
  void loadArt(stageArt(levels[at]!, { weapons: unlockedWeapons(p?.unlockedCount ?? 1).length, tanks: p?.tanks ?? 0 }))
}
