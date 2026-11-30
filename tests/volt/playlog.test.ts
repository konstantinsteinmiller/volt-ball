// @ts-nocheck
import { describe, expect, it } from 'vitest'
import { createPlaylog, playlogOn } from '@/game/volt/playlog.js'

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) } }

describe('the tester log', () => {
  it('is off unless asked for', () => {
    expect(playlogOn('')).toBe(false)
    expect(playlogOn('?lite=1')).toBe(false)
    expect(playlogOn('?playlog=1')).toBe(true)
  })
  it('keeps deaths, clears and quits per stage across reloads', () => {
    const store = mem()
    let t = 0
    const a = createPlaylog(store, () => (t += 1000))
    a.add('stage', { stage: 3 }); a.add('death', { stage: 3 }); a.add('death', { stage: 3 }); a.add('quit', { stage: 3 })
    const b = createPlaylog(store, () => (t += 1000))
    b.add('stage', { stage: 3 }); b.add('clear', { stage: 3, time: 41 })
    expect(b.summary()[3]).toEqual({ entered: 2, cleared: 1, deaths: 2, seconds: 41, quitHere: 1 })
    b.clear()
    expect(b.events).toEqual([])
  })
})
