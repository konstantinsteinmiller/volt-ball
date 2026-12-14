// @ts-nocheck — drives engine internals the JS modules do not type
// The first-play coach (src/game/volt/tutorial.js) through the REAL engine:
// a bot that only reacts to what the coach shows learns every lesson, the
// lessons complete on the action (never on a timer), a careless player is never
// dead-locked, skip retires everything, it is shown once, and every ghost demo
// actually performs its move with the real physics.
import { describe, expect, it } from 'vitest'
import { makeGame } from './bossBot'
import { DEMOS, JUMP_STEP, JUMP_WAIT, MOVE_WAIT, MOVE_WAIT_KEYS, TUT_CORE, TUT_LESSONS } from '@/game/volt/tutorial.js'
import { LEVELS, SPARK_OPEN as SO } from '@/game/volt/levels.js'
import { SPARK } from '@/game/volt/firstHour.js'
import { TUNING } from '@/game/volt/tuning.js'

const FRAME = 1 / 60
const GAP_AT = LEVELS.findIndex((l) => l.id === 14), YARD_AT = LEVELS.findIndex((l) => l.id === 15), FIRST_BOSS = LEVELS.findIndex((l) => l.boss)
const memStore = (rec = { v: 1, done: [], over: false }) => {
  const box = { rec, writes: 0 }
  return { box, store: { load: () => box.rec, save: (r) => { box.rec = r; box.writes++ } } }
}
const makeGameAt = (level, done) => tutGame(level, { v: 1, done: [...done], over: false })
const tutGame = (level = 0, rec?) => {
  const { box, store } = memStore(rec)
  const g = makeGame(level, 1, undefined, { tutorial: store })
  g.introT = 0
  return { g, box }
}

/** One rendered frame the way Game._frame runs it: the coach on real time, the sim on scaled time. */
const frame = (g, input) => {
  g._view = g.computeView()
  g.uiMove = input.move || 0
  g.dbgHold.beam = !!input.beam
  if (input.jump) g._jumpInput()
  if (input.dash) g._dashInput()
  g.tut.frame(FRAME)
  g.acc = (g.acc || 0) + FRAME * g.tut.timeScale
  while (g.acc >= 1 / 120) { if (g.phase === 'playing') g._step(1 / 120); g.acc -= 1 / 120 }
}

/** Let a freeze-frame lesson's countdown run out (a press before that does not count). */
export const waitCountdown = (g) => { for (let i = 0; i < 60 * 5 && g.tut.render.cd > 0; i++) frame(g, {}) }

/** A stranger who does exactly what the coach shows, and otherwise just runs right. */
export const obedient = (g, st) => {
  const p = g.player, R = g.tut.render, c = g.tut.cur
  st.t = (st.t || 0) + FRAME
  // a stranger stands still until the coach shows them how to move (stage 1 only)
  if (g.tut.level === 0 && !st.moved && !g.tut.done.has('move')) { if (R.coach === 'right') st.moved = true; else return {} }
  const out = { move: 1 }
  const tap = (k) => { if (!st[k]) { st[k] = true; out[k] = true } }
  // Spark's opening (roadmap #12): plain hops over the block and the slabs, a jump every half second
  if (g.tut.level === 0 && p.x < SO - 40 && p.onGround && Math.abs(p.vx) < 30) out.jump = (st.hop = (st.hop || 0) + 1) % 8 === 0 // blocked: hop
  if (g.tut.level === 0 && p.onGround && p.x + p.w > SO + 575 && p.x + p.w <= SO + 600) out.jump = true // the low gate (a live coach: nothing taps it for them)
  if (!(c && c.phase === 'freeze' && R.coach === 'jump')) st.jump = false
  if (c && R.coach === 'beam') { out.move = 0; st.charging = true }
  if (st.charging) {
    out.move = 0
    if (R.holdProg < 1 && !st.fired) out.beam = true
    else { st.charging = false; st.fired = true }
    return out
  }
  if (c && c.phase === 'freeze' && R.coach === 'jump' && R.cd <= 0) tap('jump')
  if (c && c.phase === 'freeze' && R.coach === 'dash' && R.cd <= 0) tap('dash')
  // the low gate (110 high at 1600): jump, and jump AGAIN at the top (a stranger's habit: one would do)
  if (g.tut.level === 0 && (!c || (c.id === 'double' && c.phase === 'live'))) {
    if (p.onGround) st.dj = false
    const gate = p.x + p.w > SO + 540 && p.x + p.w <= SO + 600 // (up against the gate counts: the slow-down into the lesson may carry them there)
    const second = !p.onGround && p.vy > -60 && p.y + p.h > 492 && p.x > SO && p.x < SO + 700 && !st.dj
    if (second) { st.dj = true; out.jump = true }
    else if (p.onGround && gate) out.jump = true
  }
  // the route: the pit's lip, and out of the shallow pit
  if (g.tut.level === 0 && p.onGround && p.y + p.h > 700 && p.x + p.w > SO + 680 && p.x < SO + 700) out.jump = !st.lip && (st.lip = true)
  if (g.tut.level === 0 && p.onGround && p.y + p.h > 800 && p.x > SO + 700 && p.x < SO + 860) out.jump = (st.pit = (st.pit || 0) + 1) % 2 === 0 // out of the shallow pit
  return out
}

const run = (g, policy, maxT, until = () => false) => {
  const st = {}
  for (let t = 0; t < maxT; t += FRAME) {
    frame(g, policy(g, st))
    if (until(g)) return t
  }
  return maxT
}

describe('first-play coach', () => {
  it('is off for a host without a tutorial record (every older harness, every returning player)', () => {
    const g = makeGame(0)
    expect(g.tut.active).toBe(false)
    frame(g, { move: 1 })
    expect(g.tut.cur).toBe(null)
    expect(g.tut.timeScale).toBe(1)
  })

  // (0.8.6: the double jump has no lesson any more — owner, 5 Dec 2026: "let the player find it on his own"; the first jump is
  // learned by the first jump, and only a ball stuck against a step it could hop gets the jump coach)
  // (the wall jump has no lesson on Spark since the first-hour redesign: its shaft is a side way on Generator Yard, below)
  it('a stranger who only follows the coach learns move, the jump and energy on stage 1 — and the shot the coach shows shatters the crystal across the way', () => {
    const { g, box } = tutGame(0)
    const seen = new Set()
    let held = 0 // real seconds the coach slowed or stopped the clock: the tutorial's overhead
    run(g, (gg, st) => { if (gg.tut.cur) seen.add(gg.tut.cur.id); if (gg.tut.timeScale < 0.99) held += FRAME; return obedient(gg, st) }, 50, (gg) => gg.tut.done.has('energy') && gg.player.x > SPARK.plug + 150)
    // roadmap #12: move and the jump never stop the world — only the bar's birth does
    expect(held).toBeLessThan(10)
    const where = `x=${g.player.x.toFixed(0)} y=${g.player.y.toFixed(0)} cur=${g.tut.cur?.id}/${g.tut.cur?.phase} done=${[...g.tut.done]} alive=${g.player.alive}`
    for (const id of ['move', 'jump', 'energy']) expect(g.tut.done.has(id), id + ' ' + where).toBe(true)
    for (const id of ['move', 'energy']) expect(seen.has(id), `${id} showed`).toBe(true)
    expect(seen.has('double'), 'no double-jump lesson').toBe(false)
    expect(seen.has('walljump'), 'no wall-jump lesson on Spark').toBe(false)
    expect(box.rec.done).toEqual(expect.arrayContaining(['move', 'jump', 'energy']))
    expect(g.world.breakables.find((b) => b.x === SPARK.plug).alive, 'the crystal ' + where).toBe(false)
    expect(g.player.x, where).toBeGreaterThan(SPARK.plug + 150)
    expect(g.player.alive).toBe(true)
  })

  it('the energy lesson: the bar is hidden until it is born, the world holds while charging, the shot completes it', () => {
    const { g } = tutGame(0)
    const ui = []
    g.ui.tutor = (p) => ui.push({ ...p })
    g.player.x = SO + 890; g.player.y = 678; g.player.onGround = true
    g.tut.done.add('move'); g.tut.done.add('double')
    frame(g, {}); frame(g, {})
    expect(g.tut.cur?.id).toBe('energy')
    expect(ui.some((p) => p.bar === 'birth')).toBe(true)
    // birth is a full freeze: the sim does not advance
    for (let i = 0; i < 46; i++) frame(g, {}) // the slow-down into the freeze (tutorial.js RAMP, 0.75 s)
    const t0 = g.time
    for (let i = 0; i < 30; i++) frame(g, {})
    expect(g.time).toBeCloseTo(t0, 5)
    waitCountdown(g) // a press before the countdown ends is ignored
    // the first press moves on to the charge: the world holds (the walker stands still) while the hero charges
    const walker = g.world.enemies.find((e) => e.type === 'patrol' && e.x > SO + 900)
    for (let i = 0; i < 40; i++) frame(g, { beam: true })
    expect(g.tut.cur?.phase).toBe('charge')
    const wx = walker.x
    for (let i = 0; i < 60; i++) frame(g, { beam: true })
    expect(walker.x).toBe(wx)
    expect(g.skills.beamActive).toBe(true)
    const v0 = g.player.volt
    frame(g, { beam: false }); frame(g, {})
    expect(g.tut.done.has('energy')).toBe(true)
    expect(g.player.volt).toBeLessThan(v0) // the shot came out of the same bar
    expect(g.tut.fx.some((f) => f.kind === 'tear')).toBe(true)
    expect(ui.at(-1).bar).toBe('shown')
  })

  it('never dead-locks: a player who touches nothing is released from every freeze within seconds', () => {
    const { g } = tutGame(0)
    // stand at each trigger and do nothing: the freeze must give the clock back (the double jump no longer freezes: roadmap #12)
    // (the bar's birth is the one place Spark stops the world: the wall jump's coach is live, on Generator Yard)
    for (const [x, y] of [[SO + 890, 678]]) {
      g.player.x = x; g.player.y = y; g.player.vx = 0; g.player.onGround = true
      g.tut.done.add('move')
      let frozen = 0, released = false
      for (let i = 0; i < 60 * 12; i++) {
        frame(g, {})
        if (g.tut.timeScale < 0.01) frozen++
        else if (frozen > 0) { released = true; break }
      }
      expect(frozen, `froze at ${x}`).toBeGreaterThan(0)
      expect(released, `released at ${x}`).toBe(true)
      expect(frozen / 60, `held at ${x}`).toBeLessThan(TUNING.beamMaxHold + 11)
      g.tut._end()
    }
  })

  // (the frozen lesson these two are played on is the first boss's: Spark's only freeze, the bar's birth, runs on its own clock)
  const atBoss = () => {
    const { g } = makeGameAt(FIRST_BOSS, ['move', 'double', 'energy', 'walljump', 'hurt', 'low', 'dash'])
    g.introT = TUNING.bossIntroTime
    for (let i = 0; i < 170; i++) frame(g, {}) // the name plate, then the 0.75 s slow-down
    expect(g.tut.cur?.id).toBe('armor')
    expect(g.tut.timeScale).toBeLessThan(0.01)
    return g
  }
  it('three clicks in a row skip the countdown of a frozen lesson', () => {
    const g = atBoss()
    g.tut.click(); frame(g, {}); g.tut.click(); frame(g, {})
    expect(g.tut.render.cd).toBeGreaterThan(0)
    g.tut.click(); frame(g, {})
    expect(g.tut.timeScale).toBe(1)
    expect(g.tut.cur?.phase).toBe('live') // the hint stays until the plate cracks
  })

  it('any input of any kind ends a freeze (not only the taught one)', () => {
    const g = atBoss()
    frame(g, { jump: true }); frame(g, {}) // a stray press during the countdown: nothing happens
    expect(g.tut.timeScale).toBeLessThan(0.01)
    expect(g.tut.render.cd).toBeGreaterThan(0)
    waitCountdown(g)
    frame(g, { jump: true }) // a wrong button
    frame(g, {})
    expect(g.tut.timeScale).toBe(1)
    expect(g.tut.cur?.phase).toBe('live') // the hint stays until the plate cracks
    expect(g.tut.done.has('armor')).toBe(false)
  })

  it("the wall jump's coach is live: in Generator Yard's side shaft it comes to a ball that JUMPS there (not to one walking through under it), shows without stopping the world, rests when the ball leaves, and two kicks (or the ledge) finish it", () => {
    const { g } = makeGameAt(YARD_AT, ['move', 'energy', 'hurt', 'low', 'dash'])
    g.world.enemies = []
    const ch = g.world.level.chimney, p = g.player
    // the shaft stands over the path: a ball that only walks under it is left alone
    p.reset((ch.x0 + ch.x1) / 2 - p.w / 2, 678, 1); p.onGround = true
    for (let i = 0; i < 30; i++) frame(g, {})
    expect(g.tut.cur).toBe(null)
    // one jump in it: the coach
    frame(g, { jump: true })
    for (let i = 0; i < 6; i++) frame(g, {})
    expect(g.tut.cur?.id).toBe('walljump')
    // ...and it stays once the ball is back on the shaft's floor
    for (let i = 0; i < 60; i++) frame(g, {})
    expect(p.onGround).toBe(true)
    expect(g.tut.cur?.id).toBe('walljump')
    expect(g.tut.cur?.phase).toBe('live')
    expect(g.tut.timeScale).toBe(1)
    // walks on: the coach rests, and nothing is held against the player
    for (let i = 0; i < 90; i++) frame(g, { move: 1 })
    expect(g.tut.cur).toBe(null)
    expect(g.tut.done.has('walljump')).toBe(false)
    // back in the shaft, kicking off a wall twice: learned
    p.reset(ch.x0 + 26, 678, 1); p.onGround = true
    let kicks = 0, prev = false
    for (let i = 0; i < 60 * 6 && !g.tut.done.has('walljump'); i++) {
      const jump = p.onGround ? i % 20 === 0 : (p.wallDir !== 0 && !prev)
      if (jump && !p.onGround) kicks++
      frame(g, { move: p.onGround ? 1 : (p.wallDir !== 0 ? -p.wallDir : (p.vx > 0 ? 1 : -1)), jump })
      prev = jump
    }
    expect(g.tut.done.has('walljump')).toBe(true)
    expect(kicks).toBeGreaterThanOrEqual(2)
  })

  it('roadmap #12: the first two lessons never stop or dim the world — move waits for a still player, the jump coach waits for a stuck one', () => {
    // on a touch screen: a few seconds to find the controls alone
    const touch = tutGame(0).g
    touch.touchPlay = true
    for (let i = 0; i < 60 * (MOVE_WAIT - 1); i++) frame(touch, {})
    expect(touch.tut.cur).toBe(null)
    for (let i = 0; i < 60 * 2; i++) frame(touch, {})
    expect(touch.tut.cur?.id).toBe('move')
    // on a keyboard the keys show sooner (0.8.6 fit test: 24 % of the desktop players never left the spawn)
    expect(MOVE_WAIT_KEYS).toBeLessThan(MOVE_WAIT)
    const { g } = tutGame(0)
    for (let i = 0; i < 60 * (MOVE_WAIT_KEYS - 0.4); i++) frame(g, {})
    expect(g.tut.cur).toBe(null)
    for (let i = 0; i < 60; i++) frame(g, {})
    expect(g.tut.cur?.id).toBe('move')
    expect(g.tut.cur?.phase).toBe('live')
    expect(g.tut.timeScale).toBe(1)
    expect(g.tut.render.dim).toBeLessThan(0.01)
    g.tut._end(); g.tut.done.add('move')
    // pushed against the low gate (110 high: one jump clears it), never having jumped (the hop step before it is gone: 0.10.3 report, C)
    g.player.x = SO + 600 - g.player.w - 1; g.player.y = 678; g.player.onGround = true; g.player.volt = 100
    for (let i = 0; i < 60 * (JUMP_WAIT - 0.3); i++) frame(g, { move: 1 })
    expect(g.tut.cur).toBe(null) // a moment to try the jump alone
    for (let i = 0; i < 60; i++) frame(g, { move: 1 })
    expect(g.tut.cur?.id).toBe('jump')
    expect(g.tut.cur?.phase).toBe('live')
    expect(g.tut.render.coach).toBe('jump')
    expect(g.tut.timeScale).toBe(1)
    frame(g, { move: 1, jump: true })
    for (let i = 0; i < 4; i++) frame(g, { move: 1 })
    expect(g.tut.done.has('jump')).toBe(true)
    expect(g.tut.cur).toBe(null)
  })
  it('the jump coach never shows at a wall one jump does not clear, and never once a jump was made', () => {
    expect(JUMP_STEP).toBeLessThan(TUNING.jumpHeight ?? 149)
    const { g } = tutGame(0)
    g.tut.done.add('move')
    g.player.x = SO + 600 - g.player.w - 1; g.player.y = 678; g.player.onGround = true
    frame(g, { move: 1, jump: true }) // a jump first...
    for (let i = 0; i < 60 * 2; i++) frame(g, { move: 1 })
    expect(g.tut.done.has('jump')).toBe(true)
    expect(g.tut.cur?.id).not.toBe('jump')
  })

  it('a move done before its lesson shows counts as learned (no lesson for it)', () => {
    const { g } = tutGame(0)
    for (let i = 0; i < 30; i++) frame(g, {}) // settle on the floor
    const seen = new Set()
    let t = 0 // a jump at spawn, before any step
    run(g, (gg) => { if (gg.tut.cur) seen.add(gg.tut.cur.id); t++; return { move: t > 20 ? 1 : 0, jump: t === 1 } }, 1.8)
    expect(g.tut.done.has('jump')).toBe(true)
    expect(seen.has('jump')).toBe(false)
  })

  it('skip retires every lesson, restores the clock and the bar, and is saved', () => {
    const { g, box } = tutGame(0)
    const ui = []
    g.ui.tutor = (p) => ui.push({ ...p })
    g.player.x = SO + 890; g.player.y = 678; g.player.onGround = true // the bar's birth: Spark's one freeze
    for (const k of ['move', 'double']) g.tut.done.add(k)
    for (let i = 0; i < 50; i++) frame(g, {})
    expect(g.tut.timeScale).toBeLessThan(0.01)
    g.tut.retire()
    frame(g, {})
    expect(g.tut.active).toBe(false)
    expect(g.tut.timeScale).toBe(1)
    expect(g.tut.cur).toBe(null)
    expect(box.rec.over).toBe(true)
    expect(ui.at(-1)).toMatchObject({ active: false, bar: 'shown', lesson: null })
  })

  it('is shown once: a finished record keeps it off, a learned lesson never shows again', () => {
    const off = tutGame(0, { v: 1, done: [...TUT_CORE], over: true }).g
    expect(off.tut.active).toBe(false)
    run(off, () => ({ move: 1 }), 2)
    expect(off.tut.cur).toBe(null)
    const { g } = tutGame(0, { v: 1, done: ['move', 'double'], over: false })
    const seen = new Set()
    run(g, (gg) => { if (gg.tut.cur) seen.add(gg.tut.cur.id); return { move: 1 } }, 2.5)
    expect(seen.has('move')).toBe(false)
    expect(seen.has('double')).toBe(false)
  })

  // (owner, 12 Dec 2026: "show helping instructions through the helper post signs" — the dash has no lesson that stops the world:
  // its post sign, the soft field and the live ghost at the field teach it, firstHour.js / tips.js)
  it('Gap Run never stops the world for the dash: the first dash past Spark is the lesson learned, quietly', () => {
    const { g, box } = tutGame(GAP_AT, { v: 1, done: ['move', 'double', 'energy', 'hurt', 'low'], over: false })
    const seen = new Set()
    let held = 0
    run(g, (gg) => { if (gg.tut.cur) seen.add(gg.tut.cur.id); if (gg.tut.timeScale < 0.99) held += FRAME; return { move: 1 } }, 4)
    expect(seen.has('dash')).toBe(false)
    expect(held).toBe(0)
    expect(g.tut.done.has('dash')).toBe(false)
    frame(g, { move: 1, dash: true })
    for (let i = 0; i < 20; i++) frame(g, { move: 1 })
    expect(g.tut.done.has('dash')).toBe(true)
    expect(box.rec.done).toContain('dash')
    expect(g.tut.active).toBe(true) // the armor lesson at the first boss is still ahead
  })

  const ALL_BUT_ARMOR = ['move', 'double', 'energy', 'walljump', 'hurt', 'low', 'dash']

  it('the first boss: after the name plate it freezes on the boss, and only a cracked plate completes it', () => {
    const { g, box } = makeGameAt(FIRST_BOSS, ALL_BUT_ARMOR)
    g.introT = TUNING.bossIntroTime // the name plate is up: no lesson under it
    for (let i = 0; i < 30; i++) frame(g, {})
    expect(g.tut.cur).toBe(null)
    for (let i = 0; i < 140; i++) frame(g, {}) // (+ the 0.75 s slow-down)
    expect(g.tut.cur?.id).toBe('armor')
    expect(g.tut.timeScale).toBeLessThan(0.01)
    expect(g.tut.render.demo?.kind).toBe('armor')
    expect(g.tut.render.coach).toBe('beam')
    // a tap fires a partial shot: the freeze gives way, but the lesson is NOT learned
    waitCountdown(g) // past the minimum show
    frame(g, { beam: true }); for (let i = 0; i < 10; i++) frame(g, { beam: true }); frame(g, {}); frame(g, {})
    expect(g.tut.cur?.phase).toBe('live')
    expect(g.tut.done.has('armor')).toBe(false)
    // a full charge's crack (the boss loses exactly one plate) is the confirmation beat
    const a0 = g.world.boss.armor
    g.world.boss.armor = a0 - 1
    frame(g, {})
    expect(g.tut.done.has('armor')).toBe(true)
    expect(g.tut.fx.some((f) => f.kind === 'crack')).toBe(true)
    expect(box.rec.done).toContain('armor')
  })

  it('the boss lesson never dead-locks: a player who touches nothing gets the clock back', () => {
    const { g } = makeGameAt(FIRST_BOSS, ALL_BUT_ARMOR)
    let frozen = 0
    for (let i = 0; i < 60 * 12; i++) { frame(g, {}); if (g.tut.timeScale < 0.01) frozen++ }
    expect(frozen).toBeGreaterThan(0)
    expect(frozen / 60).toBeLessThan(13)
    expect(g.tut.timeScale).toBe(1)
  })

  it('beating the first boss ends the run for good', () => {
    const { g, box } = makeGameAt(FIRST_BOSS, ALL_BUT_ARMOR)
    g._win(true)
    expect(g.tut.active).toBe(false)
    expect(box.rec.over).toBe(true)
  })

  it('the hurt and low panels show once, on the event, and give the clock back', () => {
    const { g } = tutGame(0, { v: 1, done: ['move', 'double', 'energy', 'walljump'], over: false })
    g.player.x = 2400; g.player.y = 678
    frame(g, {})
    g.player.hit(TUNING.enemyContactDrain)
    frame(g, {})
    expect(g.tut.cur?.id).toBe('hurt')
    for (let i = 0; i < 60 * 5; i++) frame(g, {})
    expect(g.tut.cur).toBe(null)
    expect(g.tut.timeScale).toBe(1)
    g.player.volt = 20; g.player.invuln = 0
    frame(g, {}); frame(g, {})
    expect(g.tut.cur?.id).toBe('low')
    for (let i = 0; i < 60 * 5; i++) frame(g, {})
    expect(g.tut.cur).toBe(null)
    expect(g.tut.done.has('hurt') && g.tut.done.has('low')).toBe(true)
  })

  it('every ghost demo performs its move with the real physics', () => {
    const lv0 = makeGame(0), yard = makeGame(YARD_AT)
    const at = (x, y, extra = {}) => ({ x, y, w: 34, h: 42, vx: 0, vy: 0, facing: 1, airJumps: 1, onGround: true, ...extra, get cx() { return this.x + 17 } })
    expect(DEMOS.move(lv0.world, at(SO + 110, 678)).ok).toBe(true)
    expect(DEMOS.walljump(lv0.world).ok).toBe(false) // (no shaft on Spark: no ghost)
    const wj = DEMOS.walljump(yard.world)
    expect(wj.ok).toBe(true)
    expect(wj.frames.filter((f) => f.press === 'jump').length).toBeGreaterThanOrEqual(3) // floor jump + at least two wall kicks
    expect(wj.frames.some((f) => f.s)).toBe(true) // it slides on a wall on the way
    expect(DEMOS.dash).toBeUndefined() // (the dash is shown by its post sign and the field's own live ghost: tips.js)
  })

  it('knows every lesson it lists', () => {
    expect(TUT_CORE.every((id) => TUT_LESSONS.includes(id))).toBe(true)
  })
})

// playtest-flaws run 2 (3 Dec 2026)
describe('run 2: the lessons keep their distance, and the arrows show up', () => {
  it('a core lesson within 10 s of another freeze comes as a live coach; the bar waits out the gap', () => {
    const { g } = tutGame(0)
    g.tut.done.add('move')
    g._freezeAt = g.tut.clock // something just held the world
    const step0 = g.world.platforms.find((q) => q.x >= SO + 560 && q.x <= SO + 640 && q.y < 678)
    g.player.reset((step0?.x ?? SO + 600) - 360, 678 - g.player.h + 42 - 42, 1); g.player.onGround = true
    frame(g, {}); frame(g, {})
    if (g.tut.cur?.id === 'double') { expect(g.tut.cur.phase).toBe('live'); expect(g.tut.timeScale).toBe(1) }
    // the energy lesson does not arm inside the gap...
    g.tut._end(); g.tut.done.add('double'); g._freezeAt = g.tut.clock
    g.player.x = SO + 890; g.player.y = 678; g.player.onGround = true
    frame(g, {}); frame(g, {})
    expect(g.tut.cur?.id).not.toBe('energy')
    // ...and does once it is over
    g._freezeAt = g.tut.clock - 11
    frame(g, {}); frame(g, {})
    expect(g.tut.cur?.id).toBe('energy')
  })
  it('a shot fired while the bar is being born does not end the energy lesson: "hold to charge" still comes', () => {
    const { g } = tutGame(0)
    g.player.x = SO + 890; g.player.y = 678; g.player.onGround = true
    g.tut.done.add('move'); g.tut.done.add('double')
    frame(g, {}); frame(g, {})
    expect(g.tut.cur?.phase).toBe('birth')
    g.world.beamBlast = { x: 0, y: 0, w: 10, h: 10 } // a stray shot lands
    frame(g, {})
    expect(g.tut.done.has('energy')).toBe(false)
    expect(g.tut.cur?.id).toBe('energy')
  })
  it('a boss retry after the second death shows the perch arrow', () => {
    const { g } = tutGame(FIRST_BOSS)
    g.deathLevel = FIRST_BOSS; g.deathsHere = 2
    g.loadLevel(FIRST_BOSS)
    expect(g.tut.guideT).toBeGreaterThan(5)
    expect(g.tut.guideKind).toBe('perch')
  })
  it('a shot through a shield never takes more than a third of the foe\'s health', () => {
    // (no shielded foe stands before the Gunner any more: the first is on a later stage)
    const at = LEVELS.findIndex((l) => (l.enemies || []).some((o) => o.type === 'shielded' && !o.guardian && !o.bside))
    expect(at).toBeGreaterThan(FIRST_BOSS)
    const g = makeGame(at)
    const e = g.world.enemies.find((o) => o.type === 'shielded' && o.shield && !o.guardian)
    const hp = e.hp
    g.world.damageEnemy(e, 1000, 'beam')
    expect(e.alive).toBe(true)
    expect(hp - e.hp).toBeLessThanOrEqual(e.maxHp / 3 + 0.01)
  })
})
