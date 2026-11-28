// ─── The first-play coach's record inside the one save blob ──────────────────
//
// `volt_tutorial` is one key of `volt_ball_state` (never a localStorage key of its
// own), so every portal's cloud save carries it and a returning player on a new
// device is not coached again once their save lands.
//
// Who gets the coach (casual-game-onboarding Step 0):
//   • a record exists          → it decides (lessons done, run over or not);
//   • no record, progress past stage 1 → a veteran from before the coach existed:
//                                 retired at once and written, so it never asks again;
//   • neither                  → a first-timer.
// The shell awaits the SaveManager's hydrate before the scene mounts, so this reads
// the hydrated blob. A cloud save that lands LATER and shows progress retires the run
// (VoltScene's saveDataVersion watcher → `isVeteran`). Unlike difficulty relief, the
// coach changes nothing about the stage, so a false "new" costs a skippable few
// seconds and a false "returning" would cost a stranger the lessons: when the read is
// unknown we coach, and stand down the moment the save proves otherwise.

import { ref } from 'vue'
import { getState, removeState, setState } from '@/use/useGameState'
import { loadVoltProgress } from './progress'

export const TUTORIAL_KEY = 'volt_tutorial'

export interface TutorialRecord { v: 1; done: string[]; over: boolean }

const isRecord = (v: unknown): v is TutorialRecord =>
  !!v && typeof v === 'object' && !Array.isArray(v) && Array.isArray((v as TutorialRecord).done)

export const loadTutorial = (): TutorialRecord | null => {
  const v = getState<unknown>(TUTORIAL_KEY, null)
  if (!isRecord(v)) return null
  return { v: 1, done: v.done.filter((x): x is string => typeof x === 'string').slice(0, 32), over: !!v.over }
}

export const saveTutorial = (r: TutorialRecord): void => {
  // lessons learned only ever grow, and a finished run stays finished (a stale write
  // from a second tab must not re-open it) — except through `replayTutorial`
  const prev = loadTutorial()
  const done = [...new Set([...(prev?.done ?? []), ...r.done])]
  setState(TUTORIAL_KEY, { v: 1, done: r.done.length === 0 ? [] : done, over: r.over })
}

/** Progress that proves this player has played before. */
export const isVeteran = (): boolean => {
  const p = loadVoltProgress()
  return !!p && ((p.unlockedCount ?? 1) > 1 || (p.currentLevel ?? 0) > 0)
}

/** Decide at boot, BEFORE the engine writes its first progress record. */
export const classifyTutorial = (): TutorialRecord => {
  const rec = loadTutorial()
  if (rec) return rec
  if (isVeteran()) {
    const r: TutorialRecord = { v: 1, done: [], over: true }
    setState(TUTORIAL_KEY, r)
    return r
  }
  return { v: 1, done: [], over: false }
}

export const forgetTutorial = (): void => removeState(TUTORIAL_KEY)

// The later mechanics' one-time tips (tips.js): their own key, the ids already shown.
export const TIPS_KEY = 'volt_tips'
export const loadTips = (): string[] => {
  const v = getState<unknown>(TIPS_KEY, null)
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 32) : []
}
export const saveTips = (ids: string[]): void => { setState(TIPS_KEY, ids) }

/** Options → "Replay tutorial": the scene watches this and restarts stage 1 with the coach. */
export const replayTutorialRequest = ref(0)
export const requestTutorialReplay = (): void => { replayTutorialRequest.value++ }
