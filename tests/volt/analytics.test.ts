// @ts-nocheck
// Gameplay events for Poki's playtests (roadmap #Analytics-1): the tracker's labels, and the engine feeding it.
import { describe, expect, it } from 'vitest'
import { Analytics, countBucket, inputBucket, lv, tens, timeBucket } from '@/game/volt/analytics.js'
import { makeGame } from './bossBot'

const spy = () => { const ev: string[] = []; return { ev, emit: (c, w, a) => ev.push(`${c}/${w}/${a}`) } }

describe('the labels', () => {
  it('are stage-keyed, bucketed and free of the characters Poki refuses', () => {
    expect(lv(7)).toBe('L07'); expect(lv(13)).toBe('L13')
    expect([0, 14.9, 15, 59, 60, 479, 480, 9999].map(timeBucket)).toEqual(['0-15', '0-15', '15-30', '30-60', '60-120', '240-480', '480+', '480+'])
    expect([0.4, 1, 3.9, 4, 30].map(inputBucket)).toEqual(['0-1', '1-2', '2-4', '4-8', '8+'])
    expect([0, 0.04, 0.5, 0.96, 1, 1.2].map(tens)).toEqual(['0', '0', '50', '100', '100', '100'])
    expect([0, 5, 20, 21, 99].map(countBucket)).toEqual(['n0', 'n5', 'n20', 'n20+', 'n20+'])
  })
})

describe('an attempt', () => {
  it('start → first input → death → complete, with its time and capsule share', () => {
    const { ev, emit } = spy(); const an = new Analytics(emit)
    const caps = [{ taken: true }, { taken: true }, { taken: false }, { taken: false }]
    an.sessionStart(false)
    an.levelStart(4, caps)
    an.play(2.5); an.input(); an.input() // once only
    an.play(40); an.death('fall'); an.play(30)
    an.levelEnd('complete')
    expect(ev).toEqual([
      'session/start/desktop', 'level/L04/start', 'reach/L04/first', 'first_input/L04/2-4', 'death/L04/fall',
      'time/L04/60-120', 'capsules/L04/c50', 'level/L04/complete'
    ])
  })
  it('every start is followed by exactly one complete or fail, a restart included', () => {
    const { ev, emit } = spy(); const an = new Analytics(emit)
    an.levelStart(1, []); an.levelStart(1, []); an.levelEnd('complete'); an.levelEnd('fail') // the second end finds nothing
    const lv1 = ev.filter((e) => e.startsWith('level/'))
    expect(lv1).toEqual(['level/L01/start', 'level/L01/fail', 'level/L01/start', 'level/L01/complete'])
  })
  it('an attempt that never got a press says so; reaching a stage is reported once', () => {
    const { ev, emit } = spy(); const an = new Analytics(emit)
    an.levelStart(2, []); an.levelEnd('fail'); an.levelStart(2, [])
    expect(ev.filter((e) => e.startsWith('reach/'))).toEqual(['reach/L02/first'])
    expect(ev).toContain('first_input/L02/never')
  })
  it('the page closing sends where, what was on screen, and the session in numbers, once', () => {
    const { ev, emit } = spy(); const an = new Analytics(emit)
    an.levelStart(3, []); an.levelStart(5, []); an.death('enemy'); an.death('boss'); an.play(100)
    an.leave(0.31)
    an.quit(0.42, 'playing'); an.quit(0.9, 'paused')
    expect(ev).toContain('leave/L05/p30')
    expect(ev.filter((e) => e.startsWith('quit/'))).toEqual(['quit/L05/p40'])
    expect(ev).toContain('quit_in/playing/L05')
    expect(ev).toContain('level/L05/fail')
    expect(ev.slice(-4)).toEqual(['summary/maxlevel/L05', 'summary/deaths/n2', 'summary/attempts/n2', 'summary/seconds/60-120'])
  })
  it('no label holds a character the SDK refuses', () => {
    const { ev, emit } = spy(); const an = new Analytics(emit)
    an.sessionStart(true, true); an.levelStart(12, [{ taken: true }]); an.input(); an.death('trap'); an.leave(0.2); an.quit(1, 'won')
    for (const e of ev) expect(e, e).not.toMatch(/\^|[^/]\/\/|^\/|\/$/)
    for (const e of ev) expect(e.split('/').length, e).toBe(3)
  })
})

describe('the engine feeds it', () => {
  it('reports the session and the stage, how a life ended, the clear, and the page closing', () => {
    const { ev, emit } = spy()
    const g = makeGame(0, 1, undefined, { analytics: emit })
    g._bindInput()
    try {
      expect(ev.slice(0, 3)).toEqual(['session/start/desktop', 'level/L01/start', 'reach/L01/first'])
      g.player.y = g.world.h + 300 // below the world's edge
      g._die()
      expect(ev).toContain('death/L01/fall')
      // a hit from a trap, then the Volt runs out: the trap gets the blame
      const g2 = makeGame(0, 1, undefined, { analytics: emit })
      g2.player.hit(10, 'trap'); g2.player.alive = false; g2._die()
      expect(ev).toContain('death/L01/trap')
      g2.player.lastHitAt = 0; g2.player.alive = false; g2._die() // (long ago: nobody to blame)
      g.loadLevel(0) // restarting ends the attempt as a fail and starts the next
      expect(ev).toContain('level/L01/fail')
      g._win(false)
      expect(ev).toContain('level/L01/complete')
      window.dispatchEvent(new Event('pagehide'))
      expect(ev.some((e) => e.startsWith('quit_in/'))).toBe(true)
      expect(ev).toContain('summary/maxlevel/L01')
    } finally { g._ac.abort() }
  })
  it('sends nothing when the host asks for no analytics', () => {
    const g = makeGame(0)
    expect(g.an).toBeNull()
  })
})
