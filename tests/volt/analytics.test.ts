// @ts-nocheck
// Gameplay events for Poki's playtests (roadmap #Analytics-1): the tracker's labels, and the engine feeding it.
import { describe, expect, it } from 'vitest'
import { Analytics, countBucket, inputBucket, lv, tens, timeBucket } from '@/game/volt/analytics.js'
import { measureProblem } from '@/utils/pokiMeasureRule'
import { makeGame } from './bossBot'

const spy = () => { const ev: string[] = []; return { ev, emit: (c, w, a) => ev.push(`${c}/${w}/${a}`) } }

describe('the labels', () => {
  it('are stage-keyed, bucketed and free of the characters Poki refuses', () => {
    expect(lv(7)).toBe('S07'); expect(lv(15)).toBe('S15')
    expect([0, 14.9, 15, 59, 60, 479, 480, 9999].map(timeBucket)).toEqual(['s0', 's0', 's15', 's30', 's60', 's240', 's480', 's480'])
    expect([0.4, 1, 3.9, 4, 30].map(inputBucket)).toEqual(['i0', 'i1', 'i2', 'i4', 'i8'])
    expect([0, 0.04, 0.5, 0.96, 1, 1.2].map(tens)).toEqual(['0', '0', '50', '100', '100', '100'])
    expect([0, 5, 20, 21, 99].map(countBucket)).toEqual(['n0', 'n5', 'n20', 'n20+', 'n20+'])
  })
  it('every label the tracker can send passes the Poki SDK own checks (0.5.1: three digit runs, refused on 69 % of loads)', () => {
    expect(measureProblem('time', 'L07', '60-120')).toMatch(/digits/) // the rule itself, on what 0.5.1 sent
    expect(measureProblem('a', 'b/c', 'd')).toMatch(/allowed/)
    const sent: string[][] = []
    const an = new Analytics((c, w, a) => sent.push([c, w, a]))
    an.sessionStart(true, true); an.sessionStart(false, false)
    for (let id = 1; id <= 20; id++) {
      an.levelStart(id, [{ taken: true }, { taken: false }])
      an.play(1000); an.input()
      for (const cause of ['enemy', 'boss', 'trap', 'hazard', 'fall', 'volt']) an.death(cause, 1)
      an.death('enemy', 0.05); an.tank('manual'); an.tank('auto'); an.leave(0.37)
      an.levelEnd(id % 2 ? 'complete' : 'fail')
    }
    for (const phase of ['playing', 'paused', 'down', 'won']) { an.levelStart(16, []); an.closed = false; an.deaths = an.attempts = 99; an.quit(1, phase) }
    for (const b of ['0-2', '2-4', '4-6', '6-8', '8-12', '12-20', '20+']) sent.push(['load', 'splash_s', b])
    for (const t of ['visible', 'hidden_at_start', 'hidden_during']) sent.push(['load', 'tab', t])
    for (const k of ['dark-reader', 'night-eye', 'unknown']) sent.push(['forceddark', k, 'interact'])
    expect(sent.length).toBeGreaterThan(300)
    expect(sent.filter((e) => measureProblem(...e)).map((e) => e.join('/'))).toEqual([])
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
      'session/start/desktop', 'level/S04/start', 'reach/S04/first', 'first_input/S04/i2', 'death/S04/fall',
      'played/m1/S04', // (72 s of active play: the first minute mark goes out live)
      'time/S04/s60', 'capsules/S04/c50', 'level/S04/complete'
    ])
  })
  it('every start is followed by exactly one complete or fail, a restart included', () => {
    const { ev, emit } = spy(); const an = new Analytics(emit)
    an.levelStart(1, []); an.levelStart(1, []); an.levelEnd('complete'); an.levelEnd('fail') // the second end finds nothing
    const lv1 = ev.filter((e) => e.startsWith('level/'))
    expect(lv1).toEqual(['level/S01/start', 'level/S01/fail', 'level/S01/start', 'level/S01/complete'])
  })
  it('an attempt that never got a press says so; reaching a stage is reported once', () => {
    const { ev, emit } = spy(); const an = new Analytics(emit)
    an.levelStart(2, []); an.levelEnd('fail'); an.levelStart(2, [])
    expect(ev.filter((e) => e.startsWith('reach/'))).toEqual(['reach/S02/first'])
    expect(ev).toContain('first_input/S02/never')
  })
  it('the page closing sends where, what was on screen, and the session in numbers, once', () => {
    const { ev, emit } = spy(); const an = new Analytics(emit)
    an.levelStart(3, []); an.levelStart(5, []); an.death('enemy'); an.death('boss'); an.play(100)
    an.leave(0.31)
    an.quit(0.42, 'playing'); an.quit(0.9, 'paused')
    expect(ev).toContain('leave/S05/p30')
    expect(ev.filter((e) => e.startsWith('quit/'))).toEqual(['quit/S05/p40'])
    expect(ev).toContain('quit_in/playing/S05')
    expect(ev).toContain('level/S05/fail')
    expect(ev.slice(-4)).toEqual(['summary/maxlevel/S05', 'summary/deaths/n2', 'summary/attempts/n2', 'summary/seconds/s60'])
  })
  it('every bucket label starts with a letter (the digit-first ones never reached P4D in the 0.5.1 fit test)', () => {
    const { ev, emit } = spy(); const an = new Analytics(emit)
    an.sessionStart(true, true); an.levelStart(3, [{ taken: true }]); an.play(3); an.input(); an.death('enemy', 0.42); an.tank('auto'); an.play(700)
    an.levelEnd('fail'); an.quit(0.5, 'playing')
    for (const e of ev) expect(e.split('/')[2], e).toMatch(/^[a-z]/i)
  })
  it('a death says how far along the stage it was; a tank says who drank it', () => {
    const { ev, emit } = spy(); const an = new Analytics(emit)
    an.levelStart(2, []); an.death('volt', 0.37); an.death('fall'); an.tank('manual')
    expect(ev).toEqual(['level/S02/start', 'reach/S02/first', 'death/S02/volt', 'death_at/S02/p40', 'death/S02/fall', 'tank/S02/manual'])
  })
  it('the minute marks of active play are sent live, once each, with the stage they were reached on', () => {
    const { ev, emit } = spy(); const an = new Analytics(emit)
    an.levelStart(1, []); for (let i = 0; i < 100; i++) an.play(1)
    an.play(50, false) // a frozen lesson: the world did not move, the clock does not count it
    an.levelStart(2, []); for (let i = 0; i < 200; i++) an.play(1)
    expect(ev.filter((e) => e.startsWith('played/'))).toEqual(['played/m1/S01', 'played/m2/S02', 'played/m3/S02', 'played/m5/S02'])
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
      expect(ev.slice(0, 3)).toEqual(['session/start/desktop', 'level/S01/start', 'reach/S01/first'])
      g.player.y = g.world.h + 300 // below the world's edge
      g._die()
      expect(ev).toContain('death/S01/fall')
      // a hit from a trap, then the Volt runs out: the trap gets the blame
      const g2 = makeGame(0, 1, undefined, { analytics: emit })
      g2.player.hit(10, 'trap'); g2.player.alive = false; g2._die()
      expect(ev).toContain('death/S01/trap')
      g2.player.lastHitAt = 0; g2.player.alive = false; g2._die() // (long ago: nobody to blame)
      g.loadLevel(0) // restarting ends the attempt as a fail and starts the next
      expect(ev).toContain('level/S01/fail')
      g._win(false)
      expect(ev).toContain('level/S01/complete')
      window.dispatchEvent(new Event('pagehide'))
      expect(ev.some((e) => e.startsWith('quit_in/'))).toBe(true)
      expect(ev).toContain('summary/maxlevel/S01')
    } finally { g._ac.abort() }
  })
  it('sends nothing when the host asks for no analytics', () => {
    const g = makeGame(0)
    expect(g.an).toBeNull()
  })
})
