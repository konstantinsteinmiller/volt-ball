// ─── The golden cores of the B-side rooms (bsides.js), inside the one save blob ───
// A core is kept per stage id; they only ever grow (a stale write from a second tab cannot take one away). The first one
// unlocks the golden hero (Options).
import { getState, removeState, setState } from '@/use/useGameState'

export const CORES_KEY = 'volt_cores'

export const loadCores = (): number[] => {
  const v = getState<unknown>(CORES_KEY, null)
  return Array.isArray(v) ? [...new Set(v.filter((x): x is number => typeof x === 'number'))].slice(0, 32) : []
}
export const saveCore = (stage: number): void => { setState(CORES_KEY, [...new Set([...loadCores(), stage])]) }
export const forgetCores = (): void => removeState(CORES_KEY)
