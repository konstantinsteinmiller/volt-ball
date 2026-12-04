// @ts-nocheck
// Gameplay events for Poki's playtests (roadmap #Analytics-1): the tracker's labels, and the engine feeding it.
import { describe, expect, it } from 'vitest'
import { Analytics, IDLE_S, STUCK_S, countBucket, fpsBucket, inputBucket, lv, tens, timeBucket } from '@/game/volt/analytics.js'
import { TUT_LESSONS } from '@/game/volt/tutorial.js'
import { TIP_IDS } from '@/game/volt/tips.js'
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
      for (let f = 0; f <= 1.0001; f += 0.05) { an.play(12, true, f, false); an.play(31, true, f, true) } // prog, idle, stuck at every tenth
      for (const cause of ['enemy', 'trap', 'hazard', 'volt']) an.revive(cause, 0.66)
      an.tip(TIP_IDS[id % TIP_IDS.length]); an.focus('prompt'); an.focus('gained')
      an.levelEnd(id % 2 ? 'complete' : 'fail')
    }
    for (const id of TIP_IDS) { an.levelStart(3, []); an.tip(id) }
    for (const id of TUT_LESSONS) for (const what of ['shown', 'done', 'early', 'skip']) an.lesson(id, what)
    for (const mood of ['idle', 'stuck', 'dying', 'moving', 'none']) { sent.push(['leave_as', mood, 'S15']); sent.push(['quit_as', mood, 'S15']) }
    for (const r of ['none', 'software-gpu', 'weak-gpu', 'webgl1-only', 'low-memory', 'basic-chromebook']) an.perf('boot', r)
    for (const r of ['lite', 'res2', 'res15', 'res1', 'minimal']) an.perf('tier', r)
    for (const fps of [1, 4, 6, 11, 17, 22, 27, 40, 50, 60, 144]) for (const what of ['fps', 'fpslate']) sent.push(['perf', what, fpsBucket(fps)])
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
      'session/start/desktop', 'level/S04/start', 'reach/S04/first', 'first_input/S04/i2',
      'played/s15/S04', 'played/s30/S04', // (the first minute in 15 s steps, live)
      'idle/S04/p0', 'stuck/S04/p0', // (40 s with no press and no step forward: both said once, live, where it happened)
      'death/S04/fall',
      'played/s45/S04', 'played/m1/S04', // (72 s of active play: the first minute mark goes out live)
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
    expect(ev.filter((e) => e.startsWith('played/'))).toEqual(['played/s15/S01', 'played/s30/S01', 'played/s45/S01', 'played/m1/S01', 'played/m2/S02', 'played/m3/S02', 'played/m5/S02'])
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
      expect(ev.slice(0, 4)).toEqual(['session/start/desktop', 'session/first/yes', 'level/S01/start', 'reach/S01/first'])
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

// 0.6.1 fit test: 309 of 573 players left Spark uncleared and left no trace — the SDK relays measure() through the poki.com page,
// so what is sent while the tab closes is lost with it. Where a session ended, and in what state, is sent LIVE instead.
describe('where and how a session ends, sent live (3 Dec 2026)', () => {
  it('prog: the first time each tenth of a stage is reached, once per session — the last one is where the session ended', () => {
    const { ev, emit } = spy(); const an = new Analytics(emit)
    an.levelStart(1, [])
    for (const f of [0.02, 0.12, 0.08, 0.31, 0.29]) an.play(0.5, true, f, true)
    an.levelStart(1, []); an.play(0.5, true, 0.12, true); an.play(0.5, true, 0.42, true) // a new attempt does not repeat a tenth
    expect(ev.filter((e) => e.startsWith('prog/'))).toEqual(['prog/S01/p10', 'prog/S01/p30', 'prog/S01/p40'])
  })
  it(`idle: ${IDLE_S} s without a press, where it happened; a press ends it; once per stage and place`, () => {
    const { ev, emit } = spy(); const an = new Analytics(emit)
    an.levelStart(2, [])
    for (let i = 0; i < 25; i++) an.play(0.5, false, 0.2, false) // (a lesson holding the world still: idle counts real time)
    an.input(); for (let i = 0; i < 25; i++) an.play(0.5, false, 0.2, false) // pressed, then idle again in the same place: no repeat
    an.input(); for (let i = 0; i < 25; i++) an.play(0.5, true, 0.5, false) // ...somewhere new: said again
    expect(ev.filter((e) => e.startsWith('idle/'))).toEqual(['idle/S02/p20', 'idle/S02/p50'])
  })
  it(`stuck: ${STUCK_S} s of active play without getting further; a frozen world does not count`, () => {
    const { ev, emit } = spy(); const an = new Analytics(emit)
    an.levelStart(3, []); an.play(1, true, 0.4, true)
    for (let i = 0; i < 40; i++) an.play(1, false, 0.4, true) // frozen: no
    expect(ev.some((e) => e.startsWith('stuck/'))).toBe(false)
    for (let i = 0; i < 31; i++) an.play(1, true, i % 2 ? 0.36 : 0.42, true) // back and forth, never past the tenth already reached
    expect(ev.filter((e) => e.startsWith('stuck/'))).toEqual(['stuck/S03/p40'])
  })
  it('leave and quit say the state the player was in: idle (boring) apart from dying and stuck (too hard)', () => {
    const at = (setup) => { const { ev, emit } = spy(); const an = new Analytics(emit); an.levelStart(4, []); an.play(0.5, true, 0.5, true); setup(an); an.leave(0.5); an.quit(0.5, 'playing'); return ev.filter((e) => /^(leave_as|quit_as)\//.test(e)) }
    expect(at((an) => { for (let i = 0; i < 12; i++) an.play(1, true, 0.5, false) })).toEqual(['leave_as/idle/S04', 'quit_as/idle/S04'])
    expect(at((an) => { an.death('enemy', 0.52); an.death('enemy', 0.48) })).toEqual(['leave_as/dying/S04', 'quit_as/dying/S04'])
    expect(at((an) => { for (let i = 0; i < 31; i++) an.play(1, true, 0.5, true) })).toEqual(['leave_as/stuck/S04', 'quit_as/stuck/S04'])
    expect(at(() => {})).toEqual(['leave_as/moving/S04', 'quit_as/moving/S04'])
  })
  it('a revive on stage 1 is not a death; lessons, tips and the focus prompt are reported', () => {
    const { ev, emit } = spy(); const an = new Analytics(emit)
    an.levelStart(1, []); an.revive('volt', 0.37); an.lesson('double', 'shown'); an.lesson('double', 'done'); an.tip('zap'); an.tip('zap')
    an.focus('prompt'); an.focus('gained')
    expect(ev.slice(2)).toEqual(['revive/S01/volt', 'revive_at/S01/p40', 'lesson/double/shown', 'lesson/double/done', 'tip/zap/S01', 'focus/prompt/S01', 'focus/gained/S01'])
    expect(ev.some((e) => e.startsWith('death'))).toBe(false)
  })
  it('the engine reports where the hero stands on the stage, with nothing pressed', () => {
    const { ev, emit } = spy()
    const g = makeGame(0, 1, undefined, { analytics: emit })
    const x0 = g.world.spawn.x, x1 = g.world.exit.x + g.world.exit.w / 2
    g.player.x = x0 + (x1 - x0) * 0.33 - g.player.w / 2
    g.an.play(11, true, g._anWhere().progress, g._anyInput()) // (what game.js _tick sends every playing frame)
    expect(ev).toContain('prog/S01/p30')
    expect(ev).toContain('idle/S01/p30')
  })
})

// #perf-3: how many players are on devices like the 3–11 fps Mali-G71 phone, and what the game did for them
describe('the frame rate players see, and the graphics steps taken', () => {
  it('fps buckets are letter-first lower edges', () => {
    expect([3, 5, 9, 14, 19, 24, 29, 44, 54, 60, 120].map(fpsBucket)).toEqual(['f0', 'f5', 'f5', 'f10', 'f15', 'f20', 'f25', 'f30', 'f45', 'f55', 'f55'])
  })
  it('the median DRAWN frame rate goes out after 30 s and after 2 min of active play, once each', () => {
    const { ev, emit } = spy(); const an = new Analytics(emit)
    an.levelStart(1, [])
    let t = 0
    for (let i = 0; i < 400; i++) { t += 111; an.drew(t); an.play(0.111, true, 0.1, true) } // 9 fps for 44 s
    an.drew(t + 5000) // a pause is not a frame
    for (let i = 0; i < 1200; i++) { t += 33; an.drew(t); an.play(0.1, true, 0.1, true) } // then 30 fps
    expect(ev.filter((e) => e.startsWith('perf/'))).toEqual(['perf/fps/f5', 'perf/fpslate/f30'])
  })
  it('each graphics step is reported once a session', () => {
    const { ev, emit } = spy(); const an = new Analytics(emit)
    an.perf('boot', 'weak-gpu'); an.perf('boot', 'weak-gpu'); an.perf('tier', 'lite'); an.perf('tier', 'res15'); an.perf('tier', 'res15')
    expect(ev).toEqual(['perf/boot/weak-gpu', 'perf/tier/lite', 'perf/tier/res15'])
  })
})

