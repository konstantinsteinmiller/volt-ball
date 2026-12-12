// Volt progress lives as ONE key of the shell's single save blob
// (`volt_ball_state`) — the record every portal's cloud save mirrors — and
// unlocks may only ever grow.
import { beforeEach, describe, expect, it, vi } from 'vitest'

beforeEach(() => {
  window.localStorage.clear()
  vi.resetModules()
})

const load = async () => {
  const state = await import('@/use/useGameState')
  state.__resetGameState()
  const progress = await import('@/game/volt/progress')
  const signals = await import('@/use/useProgressSignals')
  return { state, progress, signals }
}

describe('volt progress in the save blob', () => {
  it('a save from before the rename (volt_flicker_state) is carried over once', async () => {
    window.localStorage.setItem('volt_flicker_state', JSON.stringify({ volt_progress: { version: 1, currentLevel: 4, unlockedCount: 5 } }))
    const progress = await import('@/game/volt/progress') // the first import of the state module runs the migration
    expect(progress.loadVoltProgress()?.unlockedCount).toBe(7) // ...and read with the airship stage and the split of stage 1 counted in, less the stage that left (layout 4)
    expect(window.localStorage.getItem('volt_flicker_state')).toBeNull()
    expect(JSON.parse(window.localStorage.getItem('volt_ball_state') ?? '{}').volt_progress.currentLevel).toBe(4)
  })

  it('a save from before the airship stage keeps its place: positions from the fifth stage on move one along', async () => {
    const { state, progress } = await load()
    const read = (currentLevel: number, unlockedCount: number) => {
      state.setState(progress.PROGRESS_KEY, { version: 1, currentLevel, unlockedCount })
      const p = progress.loadVoltProgress()!
      return [p.currentLevel, p.unlockedCount]
    }
    // (a save this old is from before the split of stage 1 too: everything past stage 1 moves two further along — and one back
    // again past Conductor, which left the run with the three-stage first hour)
    expect(read(2, 3)).toEqual([3, 4]) // before the airship stage: on the Gunner, as it was
    expect(read(3, 4)).toEqual([4, 5]) // on stage 4: clearing it opens the airship stage
    expect(read(4, 5)).toEqual([6, 7]) // on the old stage 5: still there, and the new ones open
    expect(read(11, 12)).toEqual([13, 14])
    state.setState(progress.PROGRESS_KEY, { version: 1, layout: progress.LAYOUT, currentLevel: 4, unlockedCount: 5 })
    expect(progress.loadVoltProgress()).toMatchObject({ currentLevel: 4, unlockedCount: 5 }) // once, never twice
  })

  it('a save from before the split of stage 1 (layout 2) keeps its place, and finds the two new stages open', async () => {
    const { state, progress } = await load()
    const read = (currentLevel: number, unlockedCount: number) => {
      state.setState(progress.PROGRESS_KEY, { version: 1, layout: 2, currentLevel, unlockedCount })
      const p = progress.loadVoltProgress()!
      return [p.currentLevel, p.unlockedCount]
    }
    expect(read(0, 1)).toEqual([0, 1]) // never cleared the old stage 1: starts the new one
    expect(read(0, 2)).toEqual([0, 4]) // cleared it, replaying it: the stages it became are open too (up to the Gunner)
    expect(read(1, 2)).toEqual([3, 4]) // on Conductor, which left the run: on the Gunner, where it led
    expect(read(5, 6)).toEqual([6, 7])
  })

  it('a save from before the first hour was cut to three stages (layout 3) keeps its place: positions past Conductor move one back', async () => {
    const { state, progress } = await load()
    const read = (currentLevel: number, unlockedCount: number) => {
      state.setState(progress.PROGRESS_KEY, { version: 1, layout: 3, currentLevel, unlockedCount })
      const p = progress.loadVoltProgress()!
      return [p.currentLevel, p.unlockedCount]
    }
    expect(read(2, 3)).toEqual([2, 3]) // on Generator Yard: untouched
    expect(read(3, 4)).toEqual([3, 4]) // on Conductor: on the Gunner now
    expect(read(4, 5)).toEqual([3, 4]) // on the Gunner: still on the Gunner
    expect(read(5, 6)).toEqual([4, 5]) // on Threshold: still on Threshold
    expect(read(14, 15)).toEqual([13, 14])
  })

  it('a fresh player has no progress record', async () => {
    const { progress } = await load()
    expect(progress.loadVoltProgress()).toBeNull()
  })

  it('saves into the one blob key and nowhere else', async () => {
    const { state, progress } = await load()
    progress.saveVoltProgress({ version: 1, currentLevel: 2, unlockedCount: 3 })
    state.flushPersist()
    const blob = JSON.parse(window.localStorage.getItem('volt_ball_state') ?? '{}')
    expect(blob.volt_progress).toEqual({ version: 1, layout: 4, currentLevel: 2, unlockedCount: 3, tanks: 0, found: [] })
    const keys = Array.from({ length: window.localStorage.length }, (_, i) => window.localStorage.key(i) as string)
    expect(keys.filter((k) => k !== 'volt_ball_state' && !k.startsWith('__save'))).toEqual([])
  })

  it('unlocks never shrink (a stale write cannot take a stage away)', async () => {
    const { progress } = await load()
    progress.saveVoltProgress({ version: 1, currentLevel: 5, unlockedCount: 6 })
    progress.saveVoltProgress({ version: 1, currentLevel: 0, unlockedCount: 1 })
    expect(progress.loadVoltProgress()).toEqual({ currentLevel: 0, unlockedCount: 6, tanks: 0, found: [] })
  })

  it('found energy tanks only grow; the carried count follows the engine', async () => {
    const { progress } = await load()
    progress.saveVoltProgress({ version: 1, currentLevel: 0, unlockedCount: 2, tanks: 2, found: ['s1', 's4'] })
    progress.saveVoltProgress({ version: 1, currentLevel: 0, unlockedCount: 2, tanks: 1, found: ['s5'] })
    const p = progress.loadVoltProgress()
    expect(p.found.sort()).toEqual(['s1', 's4', 's5'])
    expect(p.tanks).toBe(1)
  })

  it('drops malformed fields instead of trusting them', async () => {
    const { state, progress } = await load()
    state.setState('volt_progress', { currentLevel: -3, unlockedCount: 'lots' })
    expect(progress.loadVoltProgress()).toEqual({})
  })

  it('feeds the portal progress signals', async () => {
    const { progress, signals } = await load()
    progress.saveVoltProgress({ version: 1, currentLevel: 3, unlockedCount: 4 })
    expect(signals.maxStageReached.value).toBe(3)
  })

  it('reset wipes the record', async () => {
    const { progress } = await load()
    progress.saveVoltProgress({ version: 1, currentLevel: 3, unlockedCount: 4 })
    progress.resetVoltProgress()
    expect(progress.loadVoltProgress()).toBeNull()
  })
})

describe('personal bests per stage', () => {
  it('the first clear sets the bests without calling anything new', async () => {
    const { progress } = await load()
    const r = progress.recordVoltBest(1, { time: 60, volt: 40, hits: 3 })
    expect(r.first).toBe(true)
    expect(r.improved).toEqual({ time: false, volt: false, hits: false })
    expect(progress.loadVoltBests()['1']).toEqual({ time: 60, volt: 40, hits: 3 })
  })
  it('each stat keeps its own best', async () => {
    const { progress } = await load()
    progress.recordVoltBest(1, { time: 60, volt: 40, hits: 3 })
    const r = progress.recordVoltBest(1, { time: 50, volt: 20, hits: 5 })
    expect(r.improved).toEqual({ time: true, volt: false, hits: false })
    expect(r.best).toEqual({ time: 50, volt: 40, hits: 3 })
  })
  it('reset wipes the bests too', async () => {
    const { progress } = await load()
    progress.recordVoltBest(2, { time: 10, volt: 10, hits: 0 })
    progress.resetVoltProgress()
    expect(progress.loadVoltBests()).toEqual({})
  })
})

describe('medals', () => {
  it('derive from a run and the stage par', async () => {
    const { progress } = await load()
    expect(progress.medalsFor({ time: 50, volt: 70, hits: 0 }, 60)).toEqual({ speed: true, power: true, untouched: true })
    expect(progress.medalsFor({ time: 61, volt: 59, hits: 1 }, 60)).toEqual({ speed: false, power: false, untouched: false })
    expect(progress.medalsFor(undefined, 60)).toEqual({ speed: false, power: false, untouched: false })
  })
  it('every stage has a par', async () => {
    const { LEVELS, PAR } = await import('@/game/volt/levels.js')
    for (const lv of LEVELS) expect(PAR[lv.id], `stage ${lv.id}`).toBeGreaterThan(0)
  })
})
