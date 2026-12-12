// ─── Volt Ball progress inside the one save blob ─────────────────────────
//
// The engine's progress record (current stage, stages unlocked) is one key of
// the shell's single `volt_ball_state` blob — the record SaveManager mirrors
// to every portal's cloud save. The engine never touches localStorage itself.

import { getState, removeState, setState, flushPersist } from '@/use/useGameState'
import { gamesPlayedTotal, maxStageReached } from '@/use/useProgressSignals'

export const PROGRESS_KEY = 'volt_progress'

export interface VoltProgress { version: 1; currentLevel: number; unlockedCount: number; tanks?: number; found?: string[]; layout?: number }

/** Which stage order the saved positions refer to. 2: the airship stage went in at position 5 (index 4).
 *  3: stage 1 was split in three (fit test 0.5.1): two stages went in right after it, at indexes 1 and 2.
 *  4: three stages before the first boss (0.9.3 fit test): the fourth, Conductor at index 3, left the run. */
export const LAYOUT = 4
const ADDED_AT = 4
const SPLIT_AFTER = 0, SPLIT_ADDED = 2
const REMOVED_AT = 3

const isProgress = (v: unknown): v is Partial<VoltProgress> => !!v && typeof v === 'object' && !Array.isArray(v)

export const loadVoltProgress = (): Partial<VoltProgress> | null => {
  const v = getState<unknown>(PROGRESS_KEY, null)
  if (!isProgress(v)) return null
  const out: Partial<VoltProgress> = {}
  if (Number.isInteger(v.currentLevel) && (v.currentLevel as number) >= 0) out.currentLevel = v.currentLevel
  if (Number.isInteger(v.unlockedCount) && (v.unlockedCount as number) >= 1) out.unlockedCount = v.unlockedCount
  if (Number.isInteger(v.tanks) && (v.tanks as number) >= 0) out.tanks = Math.min(4, v.tanks as number)
  if (Array.isArray(v.found)) out.found = (v.found as unknown[]).filter((x): x is string => typeof x === 'string').slice(0, 64)
  // a save from before the airship stage: the positions at and past it moved one along. A player who had already got past
  // it keeps every stage they had open, and finds the new one open too.
  const layout = (v as { layout?: number }).layout ?? 1
  if (layout < 2) {
    if ((out.currentLevel ?? 0) >= ADDED_AT) out.currentLevel! += 1
    if ((out.unlockedCount ?? 1) > ADDED_AT) out.unlockedCount! += 1
  }
  // a save from before the split: a player who had cleared the old stage 1 keeps every stage they had, and finds the two new
  // ones open; one who never cleared it starts the new, shorter stage 1
  if (layout < 3) {
    if ((out.currentLevel ?? 0) > SPLIT_AFTER) out.currentLevel! += SPLIT_ADDED
    if ((out.unlockedCount ?? 1) > SPLIT_AFTER + 1) out.unlockedCount! += SPLIT_ADDED
  }
  // a save from before the first hour was cut to three stages: every position past the stage that left moves one back. A player
  // who stood ON it (or had it open) finds the Gunner there, which is where that stage led
  if (layout < 4) {
    if ((out.currentLevel ?? 0) > REMOVED_AT) out.currentLevel! -= 1
    if ((out.unlockedCount ?? 1) > REMOVED_AT + 1) out.unlockedCount! -= 1
  }
  return out
}

export const saveVoltProgress = (p: VoltProgress): void => {
  const prev = loadVoltProgress()
  // Unlocks only ever grow — a stale write (two tabs, a late cloud echo) must
  // never take a stage away from the player.
  const unlockedCount = Math.max(p.unlockedCount, prev?.unlockedCount ?? 1)
  // found tanks only ever grow too (a found tank is gone from its stage for good);
  // the carried count follows the engine (spending one lowers it)
  const found = [...new Set([...(prev?.found ?? []), ...(p.found ?? [])])]
  setState(PROGRESS_KEY, { version: 1, layout: LAYOUT, currentLevel: p.currentLevel, unlockedCount, tanks: p.tanks ?? prev?.tanks ?? 0, found })
  // portal-facing signals (GamePix level updates, leaderboards) read these, never the game
  maxStageReached.value = Math.max(1, unlockedCount - 1)
  gamesPlayedTotal.value = unlockedCount - 1
}

// ─── Personal bests per stage ────────────────────────────────────────────────
// Its own key of the same blob. Each stat keeps its own best (fastest time, most
// Volt left, fewest hits), so a careful run and a speed run both count.

export const BEST_KEY = 'volt_best'

export interface StageRun { time: number; volt: number; hits: number }
export interface BestResult { best: StageRun; improved: { time: boolean; volt: boolean; hits: boolean }; first: boolean }

const isStat = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0
const isRun = (v: unknown): v is StageRun => {
  if (!v || typeof v !== 'object') return false
  const r = v as Record<string, unknown>
  return isStat(r.time) && isStat(r.volt) && isStat(r.hits)
}

export const loadVoltBests = (): Record<string, StageRun> => {
  const v = getState<unknown>(BEST_KEY, null)
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {}
  const out: Record<string, StageRun> = {}
  for (const [k, r] of Object.entries(v as Record<string, unknown>)) if (isRun(r)) out[k] = { time: r.time, volt: r.volt, hits: r.hits }
  return out
}

/** Record a cleared run; returns the stage's best after it and which stats improved. */
export const recordVoltBest = (levelId: number, run: StageRun): BestResult => {
  const all = loadVoltBests()
  const prev = all[String(levelId)]
  const best: StageRun = prev
    ? { time: Math.min(prev.time, run.time), volt: Math.max(prev.volt, run.volt), hits: Math.min(prev.hits, run.hits) }
    : { ...run }
  const improved = prev
    ? { time: run.time < prev.time, volt: run.volt > prev.volt, hits: run.hits < prev.hits }
    : { time: false, volt: false, hits: false }
  all[String(levelId)] = best
  setState(BEST_KEY, all)
  return { best, improved, first: !prev }
}

// ─── Boss rush: one best time ────────────────────────────────────────────────
export const RUSH_KEY = 'volt_rush'
export const loadRushBest = (): number | null => {
  const v = getState<unknown>(RUSH_KEY, null)
  return isStat(v) ? v : null
}
/** Record a finished rush; returns the best after it and whether it beat an earlier one. */
export const recordRushBest = (time: number): { best: number, improved: boolean } => {
  const prev = loadRushBest()
  const best = prev == null ? time : Math.min(prev, time)
  setState(RUSH_KEY, best)
  return { best, improved: prev != null && time < prev }
}

// ─── Medals (roadmap Phase 5) ────────────────────────────────────────────────
// Derived from the bests, so they need no save field of their own and can never
// be lost: SPEED (best time at or under par), POWER (60 %+ Volt left at the gate),
// UNTOUCHED (a run without a hit).
export const MEDAL_POWER_VOLT = 60
export interface Medals { speed: boolean; power: boolean; untouched: boolean }
export const medalsFor = (run: StageRun | undefined | null, par: number): Medals => ({
  speed: !!run && run.time <= par,
  power: !!run && run.volt >= MEDAL_POWER_VOLT,
  untouched: !!run && run.hits === 0
})

export const resetVoltProgress = (): void => {
  removeState(PROGRESS_KEY)
  removeState(BEST_KEY)
  removeState(RUSH_KEY)
  removeState('volt_tips')
  removeState('volt_cores') // cores.ts: the golden cores go with the rest
  removeState('volt_bolt') // ...and Bolt must be freed again
  removeState('volt_tutorial') // tutorialSave.TUTORIAL_KEY: a fresh start is coached again
  flushPersist()
}
